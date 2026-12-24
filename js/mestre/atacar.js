// Criatura atacando pela ficha dela: escolher a ação e os alvos, rolar (ou digitar o dado da mesa) e aplicar.
// O dano em personagem que está na sessão entra direto na ficha do jogador; em criatura, muda aqui.
import { comSinal } from '../regras.js';
import { toast } from '../interface.js';
import { rolarExpressao } from '../dados-rolagem/sorteio.js';
import { julgarAtaque } from '../sessao/acoes.js';
import { $, $$, esc, M, combPorUid, pjPorUid, acao } from './estado.js';
import { abrirFolha, fecharFolha } from './folha.js';
import { fichaDe } from './ficha-criatura.js';
import { criaturaDe } from './editar-combatente.js';
import { fora } from './entradas.js';
import { aplicarComAviso } from './area.js';
import { anotar, nomeNaMesa } from './feito.js';
import { contaDoCartao } from './ao-vivo.js';
import { pedir } from './ao-vivo-pedidos.js';

/** As ações da ficha que têm número: acerto, dano ou teste de resistência. */
export const acoesComNumero = (ficha) => (ficha?.acoes || []).filter((a) => a.acerto != null || a.dano || a.cd);

/** Quem este combatente pode atacar: inimigo mira o grupo e os aliados; aliado mira os inimigos de pé. */
export const alvosDe = (x, lista) => lista.filter((y) => y.uid !== x.uid && (x.aliado
  ? y.tipo === 'mon' && !y.aliado && !fora(y)
  : y.tipo === 'pj' || (y.aliado && !fora(y))));

const fichaDoCombatente = (x) => x.ed || fichaDe(criaturaDe(x));
const resumo = (a) => [a.acerto != null && comSinal(a.acerto), a.dano, a.cd && `CD ${a.cd}`].filter(Boolean).join(' · ');

export function htmlAtacar(x) {
  if (x.tipo !== 'mon' || fora(x)) return '';
  const acoes = acoesComNumero(fichaDoCombatente(x));
  if (!acoes.length || !alvosDe(x, M.camp.combate.lista).length) return '';
  return `
    <h3 class="pers-secao">Atacar</h3>
    <div class="m-atacar">${acoes.map((a, i) => `<button type="button" class="botao pequeno" data-m="atacar-abrir" data-uid="${x.uid}" data-i="${i}"${a.acerto != null ? ' data-acerto' : ''}><b>${esc(a.n)}</b> <small>${esc(resumo(a))}</small></button>`).join('')}</div>`;
}

let atual = null; // { uid, a (a ação), alvos: Set, natural }

const caDe = (y) => (y.tipo === 'pj' ? M.aoVivo?.(y.ref)?.ca || pjPorUid(y.ref)?.ca || '' : y.ca);
const marcados = () => [...atual.alvos].map(combPorUid).filter(Boolean);

/** "Lia: acertou (CA 15)", uma linha por alvo marcado. */
function juizo() {
  const acerto = $('#ma-acerto')?.value ?? '';
  return marcados().map((y) => {
    const ca = caDe(y);
    const r = julgarAtaque({ acerto: acerto === '' ? null : Number(acerto), natural: atual.natural, certo: false }, ca);
    const fora_ = y.tipo === 'pj' && !M.aoVivo?.(y.ref) ? ' Não está na sessão: o jogador anota o dano.' : '';
    return `<p class="mv-juizo ${r || ''}">${esc(y.nome)}${r ? `: ${r}` : ''}${ca ? ` <small>CA ${esc(ca)}</small>` : ''}${fora_ ? `<small>${fora_}</small>` : ''}</p>`;
  }).join('');
}
const refazerJuizo = () => { const el = $('#ma-juizo'); if (el) el.innerHTML = juizo(); };

const campo = (id, rotulo, rolar) => `
  <div class="at-numero"><label class="campo"><span>${rotulo}</span><input id="${id}" type="number" inputmode="numeric" min="0"></label>
    ${rolar ? `<button type="button" class="botao" data-m="atacar-rolar" data-v="${id}">Rolar</button>` : ''}</div>`;
const botao = (t, rotulo, classe = '') => `<button type="button" class="botao ${classe}" data-m="atacar-aplicar" data-t="${t}">${rotulo}</button>`;

acao('atacar-abrir', (alvo, uid) => {
  const x = combPorUid(uid);
  const a = acoesComNumero(fichaDoCombatente(x))[Number(alvo.dataset.i)];
  if (!a) return;
  const alvos = alvosDe(x, M.camp.combate.lista);
  atual = { uid, a, natural: 0, alvos: new Set(alvos.length === 1 ? [alvos[0].uid] : []) };
  const resist = a.acerto == null && a.cd;
  abrirFolha({
    tipo: 'texto', titulo: `${x.nome}: ${a.n}`, html: `
    <p class="dica">${esc(a.d)}</p>
    <div class="cj-alvos"><b>Em quem?</b>
      <div class="tags" role="group" aria-label="Alvos">${alvos.map((y) => `<button type="button" class="tag todas" data-m="atacar-alvo" data-uid="${y.uid}" aria-pressed="${atual.alvos.has(y.uid)}">${esc(y.nome)}</button>`).join('')}</div></div>
    ${a.acerto != null ? campo('ma-acerto', `Ataque (${comSinal(a.acerto)})`, true) : ''}
    ${campo('ma-dano', a.dano ? `Dano (${esc(a.dano)}${a.tipo ? ` ${esc(a.tipo)}` : ''})` : 'Dano', Boolean(a.dano))}
    <div id="ma-juizo" aria-live="polite"></div>
    <div class="botoes">${resist ? `${botao('dano', 'Falhou', 'perigo')}${botao('metade', 'Passou: metade')}` : `${botao('dano', 'Aplicar dano', 'perigo')}${botao('metade', 'Metade')}${botao('errou', 'Errou')}`}</div>`,
  });
  refazerJuizo();
});

acao('atacar-alvo', (alvo, uid) => {
  if (atual.alvos.has(uid)) atual.alvos.delete(uid); else atual.alvos.add(uid);
  alvo.setAttribute('aria-pressed', String(atual.alvos.has(uid)));
  refazerJuizo();
});

acao('atacar-rolar', (alvo) => {
  if (alvo.dataset.v === 'ma-acerto') {
    const um = () => rolarExpressao('1d20').total;
    const { vantagem } = alvo.dataset; // posta por quem segurou o botão (js/ui/gestos-abas.js)
    delete alvo.dataset.vantagem;
    const dados = vantagem ? [um(), um()] : [um()];
    const d = vantagem === 'des' ? Math.min(...dados) : Math.max(...dados);
    if (vantagem) toast(`${vantagem === 'van' ? 'Vantagem' : 'Desvantagem'}: ${dados.join(' e ')}`, 'sucesso');
    atual.natural = d === 20 || d === 1 ? d : 0;
    $('#ma-acerto').value = d + atual.a.acerto;
    refazerJuizo();
  } else {
    $('#ma-dano').value = Math.max(0, rolarExpressao(atual.a.dano, atual.natural === 20).total);
  }
});
document.addEventListener('input', (ev) => {
  if (ev.target.id !== 'ma-acerto' || !atual) return;
  atual.natural = 0; // digitado: o 20 natural não se sabe
  refazerJuizo();
});

acao('atacar-aplicar', (alvo) => {
  const x = combPorUid(atual.uid);
  const alvos = marcados();
  const t = alvo.dataset.t;
  if (!alvos.length) return toast('Escolha o alvo.', 'aviso');
  const qtd = Math.max(0, Math.floor(Number($('#ma-dano').value) || 0));
  if (t !== 'errou' && !qtd) { $('#ma-dano').focus(); return toast('Role ou digite o dano.', 'aviso'); }
  const valor = t === 'metade' ? Math.floor(qtd / 2) : qtd;
  const tirar = anotar({ q: x && nomeNaMesa(x.uid), o: atual.a.n, a: alvos.map((y) => nomeNaMesa(y.uid)).join(', '), r: t === 'errou' ? 'Errou' : `Dano: ${valor}` }, [atual.uid, ...atual.alvos]);
  if (t !== 'errou') {
    aplicarComAviso(alvos.filter((y) => y.tipo === 'mon').map((y) => y.uid), t, qtd, tirar);
    const pessoas = alvos.filter((y) => y.tipo === 'pj' && M.aoVivo?.(y.ref)).map((y) => ({ conta: contaDoCartao(y.ref), nome: y.nome }));
    if (valor && pessoas.length) {
      pedir(pessoas, { tipo: 'dano', qtd: valor, dt: atual.a.tipo || '', daAcao: true });
      toast(`${valor} de dano em ${pessoas.map((p) => p.nome).join(', ')}`, 'sucesso');
    }
  }
  if (atual.a.acerto != null) return fecharFolha();
  // Ação com resistência: o mestre marca os que falharam, aplica, e depois os que passaram.
  atual.alvos.clear();
  $$('[data-m="atacar-alvo"]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  refazerJuizo();
});
