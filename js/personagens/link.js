// Compartilhar a ficha por link ou QR code, e abrir uma ficha recebida por link.
// O link em si (compactar, QR) fica em js/compartilhar.js, carregado só quando precisa.
import { toast, confirmar } from '../interface.js';
import * as Mestre from '../mestre.js';
import { importarJSON, exportarJSON, nomeDoArquivo } from '../armazenamento.js';
import { ficha, salvarAgora, irPara } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { magiaPorId } from '../nucleo/catalogo.js';
import { $, esc } from '../nucleo/utilidades.js';
import { notasBaseMagia } from '../magias/seletor.js';
import { trocarPara } from './lista.js';
import { desenharLinkNuvem, receberVisao } from './link-nuvem.js';
import { receberPacoteDoLink } from '../proprio/trocas.js';
import { ErroApp, falha, SEM_ESPACO } from '../nucleo/erros.js';
import { avisarErro } from '../ui/erros.js';

let linkAtual = '';

// No link, as magias da lista só levam o que mudou em relação aos dados do app; ao abrir, o resto volta.
const MARCA_NOTAS = '\u0001';

function compactarMagias(f) {
  const c = structuredClone(f);
  c.magia.lista = c.magia.lista.map((m) => {
    const s = m.srd && magiaPorId.get(m.srd);
    if (!s || s.proprio) return m; // a magia própria só entra no catálogo de lá depois que a ficha abre
    const x = { ...m };
    if (x.nome === s.nome) delete x.nome;
    if (x.nomeEn === s.en) delete x.nomeEn;
    if (x.nivel === s.nivel) delete x.nivel;
    if (!x.preparada) delete x.preparada;
    if (!x.oculta) delete x.oculta;
    if (!x.tags?.length) delete x.tags;
    const base = notasBaseMagia(s);
    if (x.notas === base) delete x.notas;
    else if (x.notas?.startsWith(base)) x.notas = MARCA_NOTAS + x.notas.slice(base.length);
    return x;
  });
  return c;
}

function expandirMagias(dados) {
  for (const m of dados?.magia?.lista || []) {
    const s = m.srd && magiaPorId.get(m.srd);
    if (!s) continue;
    m.nome ??= s.nome;
    m.nomeEn ??= s.en;
    m.nivel ??= s.nivel;
    m.preparada ??= false;
    const base = notasBaseMagia(s);
    if (m.notas == null) m.notas = base;
    else if (m.notas.startsWith(MARCA_NOTAS)) m.notas = base + m.notas.slice(1);
  }
  return dados;
}

async function gerarCompartilhamento() {
  const { criarLink, qrSVG } = await import('../compartilhar.js');
  linkAtual = await criarLink(compactarMagias(ficha), { diario: $('#cp-diario').checked });
  const svg = qrSVG(linkAtual);
  $('#cp-qr').innerHTML = svg
    ? `${svg}<p class="dica">Aponte a câmera do outro celular para o código.</p>`
    : '<p class="dica">Esta ficha é grande demais para caber num QR code. Use “Copiar link” ou “Enviar…”.' + ($('#cp-diario').checked ? ' Sem o diário ela pode caber.' : '') + '</p>';
}

const enderecoDoApp = () => `${location.origin}${location.pathname}`;

/** O navegador deixa mandar o JSON pelo menu de compartilhar? O Chrome não deixa: aí o arquivo é baixado. */
const arquivoDaFicha = () => new File([JSON.stringify(ficha, null, 2)], nomeDoArquivo(ficha), { type: 'application/json' });
const podeEnviarArquivo = () => Boolean(navigator.canShare?.({ files: [arquivoDaFicha()] }));

async function abrirCompartilhar() {
  const comprime = 'CompressionStream' in window;
  $('#cp-qr').innerHTML = `<p class="dica">${comprime ? 'Gerando…' : 'Este navegador não consegue criar este link. Use o arquivo, logo abaixo.'}</p>`;
  $('#cp-copia .botoes').hidden = !comprime;
  $('#cp-enviar').hidden = !navigator.share;
  $('#cp-app-enviar').hidden = !navigator.share;
  $('#cp-arquivo').textContent = podeEnviarArquivo() ? 'Enviar arquivo' : 'Baixar arquivo';
  $('#compartilhar').showModal();
  desenharLinkNuvem(true);
  if (!comprime) return;
  try {
    await gerarCompartilhamento();
  } catch (e) {
    $('#cp-qr').innerHTML = `<p class="dica erro">${esc(falha('gerar o link', e))}</p>`;
  }
}

async function copiar(url) {
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copiado', 'sucesso');
  } catch {
    toast('Não consegui copiar. Use “Enviar…”.', 'erro');
  }
}

async function enviar(dados) {
  try {
    await navigator.share(dados);
  } catch (e) {
    if (e.name !== 'AbortError') toast('Não consegui abrir o compartilhamento.', 'erro');
  }
}

async function enviarArquivo() {
  if (podeEnviarArquivo()) return enviar({ files: [arquivoDaFicha()] });
  try {
    exportarJSON(ficha);
    toast('Arquivo da ficha baixado', 'sucesso');
  } catch (e) { avisarErro('exportar', e); }
}

/** Se o app foi aberto por um link de ficha, oferece importar como personagem novo. */
export async function receberFichaDoLink() {
  if (await receberVisao()) return; // #ver=código: ficha de leitura (link-nuvem.js)
  if (await receberPacoteDoLink()) return; // #conteudo=: pacote de conteúdo próprio (js/proprio/trocas.js)
  if (!location.hash.startsWith('#ficha=')) return;
  const hash = location.hash;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const { lerLink } = await import('../compartilhar.js');
    const dados = expandirMagias(await lerLink(hash));
    const nome = String(dados?.nome || '').trim();
    if (Mestre.ativo()) {
      const noGrupo = await confirmar({
        titulo: `Adicionar ${nome || 'esta ficha'} ao grupo?`,
        texto: `O cartão de ${Mestre.nomeCampanha()} pega CA, PV, passivas e CD. Se já houver alguém com esse nome, os números dele são atualizados.`,
        botao: 'Adicionar ao grupo',
        perigo: false,
      });
      if (noGrupo) Mestre.adicionarFicha(await importarJSON(new Blob([JSON.stringify(dados)])));
      return;
    }
    const ok = await confirmar({
      titulo: `Importar a ficha${nome ? ` de ${nome}` : ''}?`,
      texto: 'Ela entra como um personagem novo neste aparelho, sem apagar nenhum.',
      botao: 'Importar',
      perigo: false,
    });
    if (!ok) return;
    const nova = await importarJSON(new Blob([JSON.stringify(dados)]));
    salvarAgora(ficha);
    if (!salvarAgora(nova)) throw new ErroApp(SEM_ESPACO);
    trocarPara(nova);
    irPara('ficha');
    toast(`Ficha${nova.nome ? ` de ${nova.nome}` : ''} importada`, 'sucesso');
  } catch (e) {
    avisarErro('abrir a ficha do link', e);
  }
}

registrar('compartilhar', () => abrirCompartilhar());
registrar('cp-copiar', () => copiar(linkAtual));
registrar('cp-enviar', () => enviar({ title: `Ficha de ${ficha.nome || 'personagem'}`, url: linkAtual }));
registrar('cp-arquivo', () => enviarArquivo());
registrar('cp-app-copiar', () => copiar(enderecoDoApp()));
registrar('cp-app-enviar', () => enviar({ title: 'Ficha D&D', url: enderecoDoApp() }));

document.addEventListener('change', (ev) => {
  if (ev.target.id === 'cp-diario') gerarCompartilhamento();
});
window.addEventListener('hashchange', receberFichaDoLink);
