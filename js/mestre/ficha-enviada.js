// Janela de adicionar criatura: o lado (aliado ou inimigo) e o envio de uma ficha de personagem
// (PDF ou arquivo do app). A ficha vira um monstro do conteúdo próprio, que fica na lista para as
// próximas vezes e vai junto no backup da campanha.

import { xpDoND } from '../dados/xp-nd.js';
import { toast } from '../interface.js';
import { importarJSON } from '../armazenamento.js';
import { guardarProprio, listarProprios } from '../proprio/acervo.js';
import { importarSePacote } from '../proprio/trocas.js';
import { criaturaDaFicha, PACOTE_FICHA } from '../personagens/ficha-monstro.js';
import { M, combPorUid, acao, editor } from './estado.js';
import { salvarCamp, mudou } from './dados.js';
import { adicionarMonstros } from './combate.js';
import { adicionarAoEncontro } from './encontros.js';
import { fecharFolha, carregarMonstros, desenharFolha } from './folha.js';
import { receberMonstros } from './monstro-enviado.js';
import { ErroApp } from '../nucleo/erros.js';
import { avisarErro } from '../ui/erros.js';

const tag = (acaoDe, valor, texto, marcado, extra = '') => `<button type="button" class="tag todas" data-m="${acaoDe}" data-v="${valor}"${extra} aria-pressed="${marcado}">${texto}</button>`;
const lados = (acaoDe, aliado, extra) => `<div class="tags" role="group" aria-label="Lado">${tag(acaoDe, 'inimigo', 'Inimigo', !aliado, extra)}${tag(acaoDe, 'aliado', 'Aliado', aliado, extra)}</div>`;

/** Topo da janela de adicionar. No encontro planejado só entram inimigos. */
export const htmlEnvio = (f) => `
  ${f.encontro ? '' : lados('lado-novo', f.lado === 'aliado')}
  <label class="botao largo m-espaco">Enviar ficha (PDF ou arquivo)<input id="mf-arquivo" class="so-leitor" type="file" accept="application/json,.json,application/pdf,.pdf"></label>`;

/** Na ficha do combatente: troca de lado. */
export const htmlLado = (x) => `
  <h3 class="pers-secao">Lado</h3>
  ${lados('lado', x.aliado, ` data-uid="${x.uid}"`)}`;

acao('lado-novo', (alvo) => {
  M.folha.lado = alvo.dataset.v;
  for (const b of alvo.parentElement.children) b.setAttribute('aria-pressed', b === alvo);
});
acao('lado', (alvo, uid) => {
  const x = combPorUid(uid);
  x.aliado = alvo.dataset.v === 'aliado';
  // Aliado caído não vale XP; de volta a inimigo, o valor vem de novo da lista.
  x.xp = x.aliado ? 0 : x.ed ? xpDoND(x.ed.nd) : M.monstros?.find((m) => m.id === x.srd && !m.ficha)?.xp || 0;
  salvarCamp();
  M.ctx.render();
  if (M.folha?.tipo === 'comb') desenharFolha();
});

/** Lê o arquivo e devolve a ficha e os avisos da leitura. */
async function lerFicha(arquivo) {
  if (/\.pdf$/i.test(arquivo.name) || arquivo.type === 'application/pdf') return (await import('../importar/pdf.js')).importarPDF(arquivo, { aceitaMonstros: true });
  return { ficha: await importarJSON(arquivo), avisos: [] };
}

/** Guarda a ficha como monstro próprio. Enviar de novo a de mesmo nome atualiza a que já existe. */
export function guardarFicha(ficha) {
  const nome = (ficha.nome || '').trim();
  const antiga = nome && listarProprios('monstro').find((x) => x.pacote === PACOTE_FICHA && x.nome === nome);
  const r = criaturaDaFicha(ficha, antiga?.id);
  const erro = guardarProprio(r.criatura);
  if (erro) throw new ErroApp(erro);
  return r;
}

async function enviar(arquivo) {
  const folha = M.folha;
  try {
    if (await importarSePacote(arquivo)) return;
    toast('Lendo a ficha…', 'info', { essencial: true });
    const { ficha, avisos, monstros } = await lerFicha(arquivo);
    await carregarMonstros();
    if (monstros) return receberMonstros(monstros, folha);
    const { criatura: c, iniciativa } = guardarFicha(ficha);
    const dados = { srd: c.id, nome: c.nome, ca: String(c.ca), pv: c.pv, des: iniciativa, xp: 0 };
    if (folha.encontro) adicionarAoEncontro(folha.encontro, dados, folha.qtd);
    else adicionarMonstros(dados, folha.qtd, folha.lado === 'aliado');
    fecharFolha();
    mudou();
    if (avisos.length) setTimeout(() => toast(`Confira: ${avisos.join(' ')}`, 'info', { essencial: true }), 1800);
  } catch (e) {
    avisarErro('importar', e);
  }
}

editor((el, ev) => {
  if (el.id !== 'mf-arquivo') return false;
  const arquivo = el.files?.[0];
  if (ev.type === 'change' && arquivo && M.folha) enviar(arquivo).finally(() => { el.value = ''; });
  return true;
});
