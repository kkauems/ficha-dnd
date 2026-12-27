// O que o Diário guarda sozinho durante a sessão, como texto que o mestre pode corrigir: cada combate
// encerrado e as rolagens marcantes. Só contas e desenho; os botões ficam em js/mestre/registro.js.
// Este texto pode ir para o grupo: inimigo escondido não entra, e quem tem apelido entra com ele.

import { ic } from '../icones.js';
import { novoUid } from '../regras.js';
import { horaAgora } from '../nucleo/utilidades.js';
import { esc, M } from './estado.js';
import { baseDoNome, fora } from './entradas.js';
import { xpDaSessao } from './encontros.js';

const juntar = (nomes) => new Intl.ListFormat('pt-BR').format(nomes);
const nomePublico = (x) => baseDoNome(x.apelido || x.nome);
const inimigo = (x) => x.tipo === 'mon' && !x.aliado;

/** Houve luta? Pôr e tirar gente da lista sem começar não vira registro. */
export function houveCombate(cb) {
  const mons = cb.lista.filter(inimigo);
  return Boolean(cb.derrotados.length || mons.some(fora) || (cb.vez && mons.length));
}

/** Guarda quem do grupo está com 0 PV (ao vivo) ou Inconsciente. Devolve true se alguém novo caiu. */
export function notarQuedas() {
  const cb = M.camp?.combate;
  if (!cb?.vez) return false;
  let mudou = false;
  for (const x of cb.lista) {
    if (x.tipo !== 'pj' || cb.quedas.includes(x.nome)) continue;
    const vivo = M.aoVivo?.(x.ref);
    const caiu = x.cond.includes('inconsciente') || (vivo && (vivo.morto || vivo.cond.includes('inconsciente') || (vivo.pvMax > 0 && vivo.pv <= 0)));
    if (caiu) { cb.quedas.push(x.nome); mudou = true; }
  }
  return mudou;
}
/** Inimigo caído que o mestre tira da lista antes do fim continua contando. */
export function notarDerrotado(x) {
  if (x && fora(x) && !x.aliado) M.camp.combate.derrotados.push({ nome: x.oculto ? '' : nomePublico(x), xp: x.xp });
}

/** "4× Goblin (3 caíram) e Bugbear, 3 rodadas. No grupo, caiu Lia." */
export function textoDoCombate(cb) {
  const grupos = new Map();
  const contar = (nome, caiu) => {
    const g = grupos.get(nome) || { qtd: 0, caidos: 0 };
    grupos.set(nome, { qtd: g.qtd + 1, caidos: g.caidos + (caiu ? 1 : 0) });
  };
  for (const x of cb.derrotados) if (x.nome) contar(x.nome, true);
  for (const x of cb.lista) if (inimigo(x) && !x.oculto) contar(nomePublico(x), fora(x));
  const total = [...grupos.values()].reduce((t, g) => t + g.qtd, 0);
  const todos = total > 0 && [...grupos.values()].every((g) => g.caidos === g.qtd);
  const parte = ({ qtd, caidos }) => (todos || !caidos ? '' : caidos === 1 ? (qtd === 1 ? ' (caiu)' : ' (1 caiu)') : ` (${caidos === qtd ? '' : `${caidos} `}caíram)`);
  const contra = juntar([...grupos].map(([nome, g]) => `${g.qtd > 1 ? `${g.qtd}× ` : ''}${nome}${parte(g)}`));
  const rodadas = `${cb.rodada} ${cb.rodada === 1 ? 'rodada' : 'rodadas'}`;
  return [
    contra ? `${contra}, ${rodadas}.` : `Combate de ${rodadas}.`,
    todos && (total === 1 ? 'O inimigo caiu.' : 'Todos os inimigos caíram.'),
    cb.quedas.length && `No grupo, ${cb.quedas.length === 1 ? 'caiu' : 'caíram'} ${juntar(cb.quedas)}.`,
  ].filter(Boolean).join(' ');
}
/** XP de quem caiu, escondido ou não: o número não conta quem era. */
export const xpDoCombate = (cb) => [...cb.derrotados, ...cb.lista.filter((x) => inimigo(x) && fora(x))].reduce((t, x) => t + (x.xp || 0), 0);

/** "Lia: 20 natural em Furtividade, total 27" */
export const textoDaRolagem = ({ nome, titulo, natural, total }) => `${nome || 'Alguém'}: ${natural} natural${titulo ? ` em ${titulo}` : ''}${Number.isFinite(total) ? `, total ${total}` : ''}`;

export const fatoNovo = (tipo, texto, xp = 0) => ({ uid: novoUid(), tipo, hora: horaAgora(), texto, xp });

const porPersonagem = (xp) => Math.floor(xp / Math.max(1, M.camp.pjs.length));
function xpPlanejado(uid) {
  const x = M.camp.sessoes.find((s) => s.uid === uid);
  return x ? porPersonagem(xpDaSessao(x)) : 0;
}
const xpDeCadaUm = (d) => porPersonagem(d.fatos.reduce((t, f) => t + f.xp, 0));
/** Muda os fatos do registro e, na campanha por XP, refaz a soma de cada um se ninguém a trocou à mão. */
export function mudarFatos(d, fatos) {
  const antes = xpDeCadaUm(d);
  d.fatos = fatos;
  const agora = xpDeCadaUm(d);
  // O XP que veio de "Sessão jogada" é só o planejado: o dos combates de verdade toma o lugar dele.
  const planejado = !antes && d.sessao && d.xp.trim() === String(xpPlanejado(d.sessao));
  if (M.camp.progressao === 'xp' && agora !== antes && (planejado || d.xp.trim() === (antes ? String(antes) : ''))) d.xp = agora ? String(agora) : '';
}

const TIPOS = [['combate', 'Combates', 'combate', 'combates'], ['rolagem', 'Rolagens marcantes', 'rolagem', 'rolagens']];
const doTipo = (d, tipo) => d.fatos.filter((f) => f.tipo === tipo);

/** No registro aberto: cada fato num campo que dá para corrigir, com a lixeira ao lado. */
export const htmlFatos = (d) => TIPOS.map(([tipo, titulo]) => {
  const lista = doTipo(d, tipo);
  return lista.length ? `
        <h3 class="pers-secao m-espaco">${titulo}</h3>
        <ul class="m-fatos">${lista.map((f) => `
          <li><small>${esc(f.hora)}</small>
            <textarea data-m-fato="${f.uid}" data-de="${d.uid}" rows="${tipo === 'combate' ? 2 : 1}" aria-label="${titulo}, ${esc(f.hora)}">${esc(f.texto)}</textarea>
            <button type="button" class="icone perigo" data-m="excluir-fato" data-uid="${f.uid}" aria-label="Tirar do registro">${ic('lixeira')}</button></li>`).join('')}</ul>` : '';
}).join('');

/** "2 combates, 1 rolagem", ao lado da data. */
export const contarFatos = (d) => TIPOS.map(([tipo, , um, varios]) => { const n = doTipo(d, tipo).length; return n ? `${n} ${n === 1 ? um : varios}` : ''; }).filter(Boolean).join(', ');

/** Os blocos do resumo que vai para o grupo. */
export const fatosParaEnviar = (d) => TIPOS.map(([tipo, titulo]) => {
  const linhas = doTipo(d, tipo).filter((f) => f.texto.trim()).map((f) => `• ${f.texto.trim()}`);
  return linhas.length ? `*${titulo}*\n${linhas.join('\n')}` : '';
});
