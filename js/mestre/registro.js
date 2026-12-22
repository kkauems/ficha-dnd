// Registro da sessão no Diário de hoje: a janela de encerrar o combate (o que aconteceu, saque e XP)
// e as rolagens marcantes. Os textos vêm de js/mestre/registro-texto.js.

import { toast, confirmar } from '../interface.js';
import { $, esc, M, combPorUid, acao, editor } from './estado.js';
import { salvarCamp, mudou } from './dados.js';
import { esvaziarCombate } from './combate.js';
import { abrirDiarioDeHoje, sessaoDeHoje } from './diario.js';
import { abrirFolha, fecharFolha } from './folha.js';
import { sessaoDaMesa } from './mesa.js';
import { fatoNovo, houveCombate, mudarFatos, notarQuedas, textoDaRolagem, textoDoCombate, xpDoCombate } from './registro-texto.js';

const umaLinha = (t) => t.trim().replace(/\s*\n\s*/g, '; ');
const somar = (...partes) => partes.map(umaLinha).filter(Boolean).join('; ');

/** Tesouros da sessão planejada que ainda não estão no Diário de hoje. */
function saquePlanejado() {
  const planejado = umaLinha(sessaoDaMesa()?.tesouros || '');
  return planejado && !(sessaoDeHoje(false)?.tesouros || '').includes(planejado) ? planejado : '';
}

function htmlFim(cb) {
  const planejado = saquePlanejado();
  const n = M.camp.pjs.length;
  return `
    <p class="dica">Todos saem da lista e a contagem volta para a rodada 1. O que está aqui vai para o Diário de hoje.</p>
    <label class="campo"><span>O que aconteceu</span><textarea id="fc-texto" rows="3">${esc(textoDoCombate(cb))}</textarea></label>
    <label class="campo m-espaco"><span>Saque</span><input id="fc-saque" autocomplete="off" placeholder="Ex.: 120 po, poção de cura"></label>
    ${planejado ? `<p class="dica">Planejado: ${esc(planejado)}. <button type="button" class="link" data-m="saque-planejado">Usar</button></p>` : ''}
    ${M.camp.progressao === 'xp' ? `
    <label class="campo m-espaco"><span>XP do combate${n > 1 ? `, dividido por ${n}` : ''}</span><input id="fc-xp" type="number" inputmode="numeric" min="0" value="${xpDoCombate(cb) || ''}" placeholder="0"></label>` : ''}
    <div class="botoes m-espaco">
      <button type="button" class="botao" data-m="encerrar-sem-anotar">Encerrar sem anotar</button>
      <button type="button" class="botao destaque" data-m="encerrar-anotando">Encerrar e anotar</button>
    </div>`;
}

/** Leva o combate ao Diário de hoje. Devolve o registro. */
export function registrarCombate({ texto, saque = '', xp = 0 }) {
  const d = sessaoDeHoje(true);
  if (texto.trim() || xp) mudarFatos(d, [...d.fatos, fatoNovo('combate', texto.trim(), Math.max(0, Math.round(Number(xp)) || 0))]);
  d.tesouros = somar(d.tesouros, saque);
  return d;
}

/**
 * Guarda um 20 ou 1 natural no Diário de hoje; outra rolagem, ou uma secreta, não entra. Devolve o fato ou null.
 * Só salva: quem chama decide quando redesenhar.
 */
export function anotarRolagem({ nome, titulo = '', natural, total, secreta = false }) {
  if (!M.camp || secreta || (natural !== 20 && natural !== 1)) return null;
  const d = sessaoDeHoje(true);
  const fato = fatoNovo('rolagem', textoDaRolagem({ nome, titulo, natural, total }));
  mudarFatos(d, [...d.fatos, fato]);
  salvarCamp();
  return fato;
}

const registroDoFato = (uid) => M.camp.diario.find((d) => d.fatos.some((f) => f.uid === uid));
function tirarFato(uid) {
  const d = registroDoFato(uid);
  if (!d) return;
  mudarFatos(d, d.fatos.filter((f) => f.uid !== uid));
  mudou();
}
const verNoDiario = { texto: 'Ver', aoClicar: abrirDiarioDeHoje };

acao('encerrar', async () => {
  const cb = M.camp.combate;
  if (houveCombate(cb)) {
    if (notarQuedas()) salvarCamp();
    return abrirFolha({ tipo: 'texto', titulo: 'Encerrar combate', curta: true, html: htmlFim(cb) });
  }
  const ok = await confirmar({ titulo: 'Encerrar o combate?', texto: 'Todos saem da lista de iniciativa e a contagem volta para a rodada 1.', botao: 'Encerrar' });
  if (!ok) return;
  esvaziarCombate();
  mudou();
});
acao('encerrar-sem-anotar', () => {
  fecharFolha();
  esvaziarCombate();
  mudou();
});
acao('encerrar-anotando', () => {
  registrarCombate({ texto: $('#fc-texto').value, saque: $('#fc-saque').value, xp: $('#fc-xp')?.value });
  fecharFolha();
  esvaziarCombate();
  mudou();
  toast('Combate no Diário de hoje', 'sucesso', { acao: verNoDiario });
});
// Enter nos campos de uma linha encerra e anota; sem isto, fecharia a janela.
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || ev.isComposing || !['fc-saque', 'fc-xp'].includes(ev.target.id)) return;
  ev.preventDefault();
  $('[data-m="encerrar-anotando"]')?.click();
});
acao('saque-planejado', () => {
  const campo = $('#fc-saque');
  const planejado = saquePlanejado();
  if (!campo.value.includes(planejado)) campo.value = somar(campo.value, planejado);
  campo.focus();
});
acao('natural', (alvo, uid) => {
  const x = combPorUid(uid);
  if (!x) return;
  const fato = anotarRolagem({ nome: x.apelido || x.nome, natural: Number(alvo.dataset.v) });
  M.ctx.render();
  toast(`${fato.texto}, no Diário de hoje`, 'sucesso', { acao: { texto: 'Desfazer', aoClicar: () => M.camp && tirarFato(fato.uid) } });
});
acao('excluir-fato', (alvo, uid) => tirarFato(uid));

editor((el) => {
  const uid = el.dataset?.mFato;
  if (!uid) return false;
  const fato = registroDoFato(uid)?.fatos.find((f) => f.uid === uid);
  if (fato) { fato.texto = el.value; salvarCamp(); }
  return true;
});
