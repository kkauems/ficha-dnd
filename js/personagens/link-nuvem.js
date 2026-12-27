// Link de leitura: o dono (com login Google) publica a ficha e recebe um link; quem abre vê a ficha
// só para leitura, sem conta, e pode salvar uma cópia. O link se atualiza sozinho (link-auto.js); o dono desliga quando quiser.
// Dados em compartilhadas/{token} (js/nuvem/firebase.js `links`; regras em firestore.rules).
import { toast, confirmar } from '../interface.js';
import * as Mestre from '../mestre.js';
import { normalizar, importarJSON, exportarJSON, lerPersonagem } from '../armazenamento.js';
import { criarLinkAuto } from './link-auto.js';
import { ficha, salvarAgora, irPara } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { nuvemConfigurada } from '../nuvem/config.js';
import { conta, aoMudarConta } from '../nuvem/conta.js';
import { fichaPublica } from '../nuvem/sincronia.js';
import { trocarPara } from './lista.js';
import { imprimirOutra } from '../pdf/gerar.js';
import { abrirFichaNoApp, fecharFichaNoApp } from './visor-app.js';
import { segmentado } from '../nucleo/botoes.js';
import { falha } from '../nucleo/erros.js';
import { avisarErro } from '../ui/erros.js';

const PREFIXO = '#ver=';
let meu = null; // {token, em} do link da ficha aberta, se houver
let outros = []; // links ligados de outras fichas (inclusive de fichas já excluídas), para poder desligar
let consultou = false;
let carregando = false;
let erro = '';

const urlDe = (token) => `${location.origin}${location.pathname}${PREFIXO}${token}`;
const FB = () => import('../nuvem/firebase.js');
let sdk = null; // o módulo do Firebase já carregado
const carregarFB = async () => { sdk = await FB(); await sdk.iniciar(); return sdk; };

const auto = criarLinkAuto({
  texto: (id) => { const f = id === ficha.id ? ficha : lerPersonagem(id); return f ? fichaPublica(f) : null; },
  usuario: () => sdk?.usuarioAtual()?.uid || '',
  links: { atualizar: async (token, dados) => (await carregarFB()).links.atualizar(token, dados) },
  publicado(id, em) {
    if (id !== ficha.id || !meu) return;
    meu.em = em;
    if ($('#compartilhar')?.open) desenharLinkNuvem();
  },
});
const quando = (ms) => new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

async function carregarMeu() {
  carregando = true; erro = '';
  try {
    const fb = await carregarFB();
    const todos = await fb.links.listar();
    auto.conferir(todos);
    meu = todos.find((l) => l.ficha === ficha.id) || null;
    outros = todos.filter((l) => l !== meu);
    consultou = true;
  } catch (e) {
    erro = falha('consultar seus links', e);
  }
  carregando = false;
  desenharLinkNuvem();
}

const campoCopia = () => `<label class="marcador"><input type="checkbox" id="cp-permitir"${ficha.semCopia ? '' : ' checked'}><span>Permitir que salvem uma cópia</span></label>`;

async function desenharQR() {
  const { qrSVG } = await import('../compartilhar.js');
  const el = $('#cp-qr-ver');
  if (el && meu) el.innerHTML = qrSVG(urlDe(meu.token));
}

/** Parte "Link da ficha" da janela Compartilhar. Sem conta (ou sem a nuvem), sobra o link com a ficha dentro (#cp-copia). */
export function desenharLinkNuvem(recarregar = false) {
  const el = $('#cp-nuvem');
  if (!el) return;
  const semConta = !nuvemConfigurada() || conta.estado === 'saiu' || conta.estado === 'entrando';
  if (semConta) {
    $('#cp-copia').hidden = false;
    el.innerHTML = nuvemConfigurada()
      ? '<p class="dica">Entre com sua conta Google nos Ajustes para ter um link que se atualiza sozinho. Quem abre não precisa de conta.</p>'
      : '';
    return;
  }
  if (recarregar) { meu = null; outros = []; consultou = false; carregarMeu(); }
  $('#cp-copia').hidden = !(erro && !meu);
  const corpo = !consultou || (carregando && !meu)
    ? (carregando ? '<p class="dica">Aguarde…</p>' : '')
    : meu
      ? `<p class="dica">Publicada em ${quando(meu.em)}. As mudanças chegam cerca de um minuto depois.</p>
         <div id="cp-qr-ver" class="cp-qr"></div>
         <input class="campo" id="cp-link-nuvem" readonly value="${esc(urlDe(meu.token))}" aria-label="Link da ficha">
         <div class="botoes">
           <button type="button" class="botao" data-acao="ln-copiar">Copiar link</button>
           ${navigator.share ? '<button type="button" class="botao destaque" data-acao="ln-enviar">Enviar…</button>' : ''}
         </div>
         ${campoCopia()}
         ${auto.pendente(ficha.id) ? '<button type="button" class="botao largo" data-acao="ln-atualizar">Atualizar agora</button>' : ''}
         <button type="button" class="link perigo cp-desligar" data-acao="ln-desligar" data-token="${esc(meu.token)}">Desligar link</button>`
      : `<p class="dica">Qualquer pessoa com o link vê a ficha sempre atualizada, sem a foto e o diário, e não pode editar. Dá para desligar quando quiser.</p>
         ${campoCopia()}
         <button type="button" class="botao largo destaque" data-acao="ln-criar">Criar link</button>`;
  el.innerHTML = `${erro ? `<p class="dica erro" role="alert">${esc(erro)}</p>` : ''}${corpo}${outros.length ? `<h3>Outros links ligados</h3>${outros.map((l) => `
    <div class="cp-outro"><span>${esc(l.nome || 'Sem nome')} <small>${quando(l.em)}</small></span>
    <button type="button" class="link perigo" data-acao="ln-desligar" data-token="${esc(l.token)}">Desligar</button></div>`).join('')}` : ''}`;
  if (meu) desenharQR();
}

async function gravar(token) {
  carregando = true; erro = '';
  desenharLinkNuvem();
  try {
    const fb = await carregarFB();
    const id = ficha.id;
    const dados = fichaPublica(ficha);
    meu = await fb.links.gravar(id, dados, token);
    auto.ligado(id, meu.token, dados);
    toast(token ? 'Link atualizado' : 'Link criado', 'sucesso');
  } catch (e) {
    erro = falha('publicar', e);
    if (e.desligado) { meu = null; auto.desligado(token); }
  }
  carregando = false;
  desenharLinkNuvem();
}

registrar('ln-criar', () => gravar());
registrar('ln-atualizar', () => gravar(meu?.token));
registrar('ln-copiar', async () => {
  try { await navigator.clipboard.writeText(urlDe(meu.token)); toast('Link copiado', 'sucesso'); } catch { $('#cp-link-nuvem')?.select(); toast('Selecione e copie o link.', 'info', { essencial: true }); }
});
registrar('ln-enviar', async () => {
  try { await navigator.share({ title: `Ficha de ${ficha.nome || 'personagem'}`, url: urlDe(meu.token) }); } catch (e) {
    if (e.name !== 'AbortError') toast('Não consegui abrir o compartilhamento.', 'erro');
  }
});
// A escolha mora na própria ficha (`semCopia`): vai junto para os outros aparelhos e para quem abre o link.
document.addEventListener('change', (ev) => {
  if (ev.target.id !== 'cp-permitir') return;
  if (ev.target.checked) delete ficha.semCopia; else ficha.semCopia = true;
  salvarAgora(ficha);
  if (meu) gravar(meu.token);
});
registrar('ln-desligar', async (el) => {
  const { token } = el.dataset;
  const ok = await confirmar({ titulo: 'Desligar o link?', texto: 'Quem tiver o link deixa de ver a ficha. Você pode criar outro depois.', botao: 'Desligar' });
  if (!ok) return;
  try {
    await (await FB()).links.desligar(token);
    auto.desligado(token);
    if (meu?.token === token) meu = null;
    outros = outros.filter((l) => l.token !== token);
    erro = '';
    toast('Link desligado', 'sucesso');
  } catch (e) { erro = falha('desligar', e); }
  desenharLinkNuvem();
});
aoMudarConta(() => { if ($('#compartilhar')?.open) desenharLinkNuvem(true); });

// Uma consulta por abertura do app, para conhecer os links já ligados; depois, só o que mudar é enviado.
let conferiu = false;
async function acompanhar() {
  if (conta.estado !== 'ok') return;
  auto.retomar();
  if (conferiu) return;
  conferiu = true;
  try {
    const fb = await carregarFB();
    auto.conferir(await fb.links.listar());
    auto.retomar();
  } catch { conferiu = false; }
}
aoMudarConta(acompanhar);
window.addEventListener('ficha-gravada', (ev) => auto.mudou(ev.detail));
window.addEventListener('online', () => auto.retomar());
window.addEventListener('conta-trocada', () => { auto.esquecer(); conferiu = false; });
window.addEventListener('conta-apagada', () => { auto.esquecer(); conferiu = false; });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') auto.adiantar(); });

// ---------------- quem abre o link ----------------

/** Desenha as páginas da ficha recebida (as mesmas do PDF) sem mexer na ficha aberta. */
async function desenharPaginas(dados) {
  const { paginasDe } = await import('../pdf/preparar.js');
  $('#visor-paginas').replaceChildren(...await paginasDe(dados));
}

let ampliado = false; // página inteira na tela ou tamanho de leitura, rolando para os lados
function ajustarZoom() {
  const largura = $('.visor-rolagem').clientWidth - 16; // tira a margem interna
  $('#visor-paginas').style.zoom = String(ampliado ? 1 : Math.min(1, largura / 780));
  $('[data-acao="visor-zoom"]').textContent = ampliado ? 'Página inteira' : 'Ampliar';
}

let dadosVisor = null;
let linkVisor = {}; // {link, em} da ficha do visor, para o grupo do mestre poder segui-la

/** A ficha do visor completada, sem a foto, pronta para o PDF ou para o arquivo. */
function fichaDoVisor() {
  const f = normalizar(structuredClone(dadosVisor));
  f.historia.foto = '';
  return f;
}

let ofereceBaixar = false;

/** Troca o que o visor mostra: as páginas do PDF ou a ficha no app, em modo de visualização. */
async function mostrarVista(vista) {
  const noApp = vista === 'app';
  $('#visor-vista').innerHTML = Mestre.ativo() ? segmentado('Como ver a ficha', [['data-acao="visor-vista" data-vista="pdf"', 'PDF', !noApp], ['data-acao="visor-vista" data-vista="app"', 'No app', noApp]]) : '';
  $('[data-acao="visor-zoom"]').hidden = noApp;
  $('#visor-topo').hidden = noApp && $('[data-acao="visor-copia"]').hidden;
  $('#visor-baixar').hidden = noApp || !ofereceBaixar;
  $('#visor').classList.toggle('no-app', noApp);
  $('#visor-app').hidden = !noApp;
  $('.visor-rolagem').hidden = noApp;
  if (noApp) {
    if (!$('#visor').open) $('#visor').showModal();
    abrirFichaNoApp(fichaDoVisor());
    return;
  }
  fecharFichaNoApp();
  await desenharPaginas(dadosVisor);
  ampliado = false;
  if (!$('#visor').open) $('#visor').showModal();
  ajustarZoom();
}
registrar('visor-vista', (alvo) => {
  const { vista } = alvo.dataset;
  if (alvo.getAttribute('aria-pressed') === 'true') return undefined;
  return mostrarVista(vista).then(() => $(`[data-acao="visor-vista"][data-vista="${vista}"]`)?.focus({ preventScroll: true }));
});

/**
 * Mostra uma ficha recebida no visor, só para leitura, nas páginas do PDF. No modo mestre dá para trocar pelo app.
 * `copia`: oferece guardar uma cópia; `baixar`: PDF e arquivo; `link`: o código, se ela veio de um link.
 */
export async function abrirVisor(dados, { titulo, em, copia = true, baixar = false, link = '', vista = 'pdf' }) {
  dadosVisor = dados;
  linkVisor = { link, em };
  ofereceBaixar = baixar;
  $('#visor-titulo').textContent = titulo;
  $('#visor-info').textContent = `Só leitura, como estava em ${quando(em)}.`;
  $('[data-acao="visor-copia"]').textContent = Mestre.ativo() ? 'Adicionar ao grupo' : 'Salvar uma cópia';
  $('[data-acao="visor-copia"]').hidden = !copia;
  if (!copia && dados.semCopia) $('#visor-info').textContent += ' O dono não liberou cópias.';
  await mostrarVista(vista);
}

/** Se o app abriu por um link de leitura (#ver=código), mostra a ficha. Devolve true se tratou. */
export async function receberVisao() {
  if (!location.hash.startsWith(PREFIXO)) return false;
  const token = location.hash.slice(PREFIXO.length).replace(/[^\w-]/g, '');
  history.replaceState(null, '', location.pathname + location.search);
  if (!nuvemConfigurada() || token.length < 20) { toast('Este link está cortado. Peça para mandarem de novo.', 'erro'); return true; }
  try {
    const fb = await FB();
    const r = await fb.links.ler(token);
    if (!r) { toast('Este link foi desligado ou não existe. Peça outro a quem mandou.', 'erro'); return true; }
    const dados = JSON.parse(r.dados);
    // No modo mestre o botão só põe os números no grupo, não faz cópia da ficha.
    await abrirVisor(dados, { titulo: r.nome ? `Ficha de ${r.nome}` : 'Ficha compartilhada', em: r.em, copia: !dados.semCopia || Mestre.ativo(), link: token });
  } catch (e) {
    avisarErro('abrir a ficha do link', e, { tentar: () => { location.hash = `${PREFIXO}${token}`; } });
  }
  return true;
}

registrar('visor-pdf', (botao) => dadosVisor && imprimirOutra(fichaDoVisor(), botao));
registrar('visor-arquivo', () => {
  if (!dadosVisor) return;
  try {
    exportarJSON(fichaDoVisor());
    toast('Arquivo da ficha baixado', 'sucesso');
  } catch (e) { avisarErro('exportar', e); }
});
registrar('visor-zoom', () => { ampliado = !ampliado; ajustarZoom(); });
registrar('visor-copia', async () => {
  if (!dadosVisor) return;
  const blob = new Blob([JSON.stringify(dadosVisor)]);
  $('#visor').close();
  if (Mestre.ativo()) {
    Mestre.adicionarFicha(await importarJSON(blob), linkVisor);
    return;
  }
  const nova = await importarJSON(blob);
  delete nova.semCopia; // a escolha era do dono
  salvarAgora(ficha);
  if (!salvarAgora(nova)) return; // o aviso de falta de espaço já apareceu
  trocarPara(nova);
  irPara('ficha');
  toast(`Cópia de ${nova.nome || 'ficha'} salva neste aparelho`, 'sucesso');
});
window.addEventListener('resize', () => { if ($('#visor')?.open) ajustarZoom(); });
