// Link de leitura: o dono (com login Google) publica a ficha e recebe um link; quem abre vê a ficha
// só para leitura, sem conta, e pode salvar uma cópia. O dono atualiza ou desliga o link quando quiser.
// Dados em compartilhadas/{token} (js/nuvem/firebase.js `links`; regras em firestore.rules).
import { toast, confirmar } from '../interface.js';
import * as Mestre from '../mestre.js';
import { normalizar, importarJSON, exportarJSON } from '../armazenamento.js';
import { ficha, definirFicha, salvarAgora, irPara } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { nuvemConfigurada } from '../nuvem/config.js';
import { conta, aoMudarConta } from '../nuvem/conta.js';
import { fichaPublica } from '../nuvem/sincronia.js';
import { trocarPara } from './lista.js';
import { imprimirOutra } from '../pdf/gerar.js';

const PREFIXO = '#ver=';
let meu = null; // {token, em} do link da ficha aberta, se houver
let outros = []; // links ligados de outras fichas (inclusive de fichas já excluídas), para poder desligar
let consultou = false;
let carregando = false;
let erro = '';

const urlDe = (token) => `${location.origin}${location.pathname}${PREFIXO}${token}`;
const FB = () => import('../nuvem/firebase.js');
const quando = (ms) => new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const motivo = (e) => (e.code === 'permission-denied' ? 'as regras novas do Firestore ainda não foram publicadas no Firebase'
  : e.code === 'unavailable' || !navigator.onLine ? 'sem internet' : e.message);

async function carregarMeu() {
  carregando = true; erro = '';
  try {
    const fb = await FB();
    await fb.iniciar();
    const todos = await fb.links.listar();
    meu = todos.find((l) => l.ficha === ficha.id) || null;
    outros = todos.filter((l) => l !== meu);
    consultou = true;
  } catch (e) {
    erro = `Não consegui consultar seus links: ${motivo(e)}.`;
  }
  carregando = false;
  desenharLinkNuvem();
}

/** Bloco "Link de leitura" dentro da janela Compartilhar. Chamado ao abrir a janela. */
export function desenharLinkNuvem(recarregar = false) {
  const el = $('#cp-nuvem');
  if (!el) return;
  if (!nuvemConfigurada()) { el.innerHTML = ''; return; }
  if (conta.estado === 'saiu' || conta.estado === 'entrando') {
    el.innerHTML = '<h3>Link de leitura</h3><p class="dica">Entre com sua conta Google nos Ajustes para criar um link que mostra esta ficha, só para leitura, a quem você mandar. Quem abre não precisa de conta.</p>';
    return;
  }
  if (recarregar) { meu = null; outros = []; consultou = false; carregarMeu(); }
  const corpo = !consultou || (carregando && !meu)
    ? (carregando ? '<p class="dica">Aguarde…</p>' : '')
    : meu
      ? `<p class="dica">Ficha publicada em ${quando(meu.em)}. Quem tiver o link vê a ficha como estava nesse momento, sem poder editar. Se mudar a ficha, use “Atualizar”.</p>
         <input class="campo" id="cp-link-nuvem" readonly value="${esc(urlDe(meu.token))}" aria-label="Link de leitura">
         <div class="botoes">
           <button type="button" class="botao" data-acao="ln-copiar">Copiar link</button>
           <button type="button" class="botao" data-acao="ln-atualizar">Atualizar</button>
         </div>
         <button type="button" class="link perigo-texto cp-desligar" data-acao="ln-desligar" data-token="${esc(meu.token)}">Desligar link</button>`
      : `<p class="dica">Cria um link para ver esta ficha só para leitura, sem conta. Sem foto nem diário. Quem tiver o link consegue ver a ficha: mande só a quem você confia. Você pode desligar quando quiser.</p>
         <button type="button" class="botao largo" data-acao="ln-criar">Criar link de leitura</button>`;
  el.innerHTML = `<h3>Link de leitura</h3>${erro ? `<p class="dica erro" role="alert">${esc(erro)}</p>` : ''}${corpo}${outros.length ? `<h3>Outros links ligados</h3>${outros.map((l) => `
    <div class="cp-outro"><span>${esc(l.nome || 'Sem nome')} <small>${quando(l.em)}</small></span>
    <button type="button" class="link perigo-texto" data-acao="ln-desligar" data-token="${esc(l.token)}">Desligar</button></div>`).join('')}` : ''}`;
}

async function gravar(token) {
  carregando = true; erro = '';
  desenharLinkNuvem();
  try {
    const fb = await FB();
    meu = await fb.links.gravar(ficha.id, fichaPublica(ficha), token);
    toast(token ? 'Link atualizado' : 'Link criado', 'sucesso');
  } catch (e) {
    erro = `Não consegui publicar: ${motivo(e)}.`;
    if (e.desligado) meu = null;
  }
  carregando = false;
  desenharLinkNuvem();
}

registrar('ln-criar', () => gravar());
registrar('ln-atualizar', () => gravar(meu?.token));
registrar('ln-copiar', async () => {
  try { await navigator.clipboard.writeText(urlDe(meu.token)); toast('Link copiado', 'sucesso'); } catch { $('#cp-link-nuvem')?.select(); toast('Selecione e copie o link.', 'info', { essencial: true }); }
});
registrar('ln-desligar', async (el) => {
  const { token } = el.dataset;
  const ok = await confirmar({ titulo: 'Desligar o link?', texto: 'Quem tiver o link deixa de ver a ficha. Você pode criar outro depois.', botao: 'Desligar' });
  if (!ok) return;
  try {
    await (await FB()).links.desligar(token);
    if (meu?.token === token) meu = null;
    outros = outros.filter((l) => l.token !== token);
    erro = '';
    toast('Link desligado', 'sucesso');
  } catch (e) { erro = `Não consegui desligar: ${motivo(e)}.`; }
  desenharLinkNuvem();
});
aoMudarConta(() => { if ($('#compartilhar')?.open) desenharLinkNuvem(true); });

// ---------------- quem abre o link ----------------

/** Desenha as páginas da ficha recebida (as mesmas do PDF) sem mexer na ficha aberta. */
export async function desenharPaginas(dados) {
  const { prepararPaginas } = await import('../pdf/preparar.js');
  const original = ficha;
  const area = document.createElement('div'); // área própria: a do PDF pode estar em uso
  area.className = 'impressao';
  document.body.append(area);
  const visita = normalizar(structuredClone(dados));
  visita.historia.foto = ''; // sem imagem não há espera, e a ficha aberta volta antes de qualquer toque ou gravação
  try {
    definirFicha(visita);
    await prepararPaginas(area, { descricoes: false });
    $('#visor-paginas').replaceChildren(...area.childNodes);
  } finally {
    definirFicha(original);
    area.remove();
  }
}

let ampliado = false; // página inteira na tela ou tamanho de leitura, rolando para os lados
function ajustarZoom() {
  const largura = $('.visor-rolagem').clientWidth - 16; // tira a margem interna
  $('#visor-paginas').style.zoom = String(ampliado ? 1 : Math.min(1, largura / 780));
  $('[data-acao="visor-zoom"]').textContent = ampliado ? 'Página inteira' : 'Ampliar';
}

let dadosVisor = null;

/** A ficha do visor completada, sem a foto, pronta para o PDF ou para o arquivo. */
function fichaDoVisor() {
  const f = normalizar(structuredClone(dadosVisor));
  f.historia.foto = '';
  return f;
}

/** Mostra uma ficha recebida no visor, só para leitura. `copia`: oferece guardar uma cópia; `baixar`: PDF e arquivo. */
export async function abrirVisor(dados, { titulo, em, copia = true, baixar = false }) {
  dadosVisor = dados;
  $('#visor-titulo').textContent = titulo;
  $('#visor-info').textContent = `Só leitura, como estava em ${quando(em)}.`;
  $('[data-acao="visor-copia"]').textContent = Mestre.ativo() ? 'Adicionar ao grupo' : 'Salvar uma cópia';
  $('[data-acao="visor-copia"]').hidden = !copia;
  $('#visor-baixar').hidden = !baixar;
  await desenharPaginas(dadosVisor);
  ampliado = false;
  if (!$('#visor').open) $('#visor').showModal();
  ajustarZoom();
}

/** Se o app abriu por um link de leitura (#ver=código), mostra a ficha. Devolve true se tratou. */
export async function receberVisao() {
  if (!location.hash.startsWith(PREFIXO)) return false;
  const token = location.hash.slice(PREFIXO.length).replace(/[^\w-]/g, '');
  history.replaceState(null, '', location.pathname + location.search);
  if (!nuvemConfigurada() || token.length < 20) { toast('Link inválido.', 'erro'); return true; }
  try {
    const fb = await FB();
    const r = await fb.links.ler(token);
    if (!r) { toast('Este link foi desligado ou não existe.', 'erro', { duracao: 6000 }); return true; }
    await abrirVisor(JSON.parse(r.dados), { titulo: r.nome ? `Ficha de ${r.nome}` : 'Ficha compartilhada', em: r.em });
  } catch (e) {
    toast(`Não consegui abrir a ficha do link: ${motivo(e)}.`, 'erro', { duracao: 6000 });
  }
  return true;
}

registrar('visor-pdf', (botao) => dadosVisor && imprimirOutra(fichaDoVisor(), botao));
registrar('visor-arquivo', () => {
  if (!dadosVisor) return;
  try {
    exportarJSON(fichaDoVisor());
    toast('Arquivo da ficha baixado', 'sucesso');
  } catch (e) { toast(`Não consegui exportar: ${e.message}`, 'erro'); }
});
registrar('visor-zoom', () => { ampliado = !ampliado; ajustarZoom(); });
registrar('visor-copia', async () => {
  if (!dadosVisor) return;
  const blob = new Blob([JSON.stringify(dadosVisor)]);
  $('#visor').close();
  if (Mestre.ativo()) {
    Mestre.adicionarFicha(await importarJSON(blob));
    return;
  }
  const nova = await importarJSON(blob);
  salvarAgora(ficha);
  if (!salvarAgora(nova)) return; // o aviso de falta de espaço já apareceu
  trocarPara(nova);
  irPara('ficha');
  toast(`Cópia de ${nova.nome || 'ficha'} salva neste aparelho`, 'sucesso');
});
window.addEventListener('resize', () => { if ($('#visor')?.open) ajustarZoom(); });
