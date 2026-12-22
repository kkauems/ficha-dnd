// Rolagens na sessão ao vivo, lado do jogador: manda as da ficha que está na sessão e junta as da mesa.
// A lista aparece na aba Sessão (js/abas/sessao.js).
import * as Mestre from '../mestre.js';
import { ficha } from '../nucleo/estado.js';
import { registrarLado } from '../dados-rolagem/mesa.js';
import { criarMinhas } from './minhas-rolagens.js';
import { fraseDa, juntarRolagens, lerRolagens } from './rolagens.js';

/** lista: a de todos, com as secretas da própria pessoa; secreta: a escolha para as próximas (volta a "mesa toda" ao reabrir o app). */
export const ROL = { lista: [], secreta: false, todas: false };
export const minhas = criarMinhas('ficha-dnd:sessao-rolagens');
let sessao = null; // { sala, conta, ficha(): id da ficha que está na sessão, enviar(nome, textos) }
let outros = [];
let recebeu = false;
let vistas = new Map();
let ouvinte = () => {};
/** fn(frases novas dos outros) */
export const aoMudarRolagens = (fn) => { ouvinte = fn; };

function juntar(primeira = false) {
  const eu = { conta: sessao.conta, nome: ficha.nome || 'Sem nome' };
  const proprias = (secreta) => ({ ...eu, secreta, r: minhas.lista().filter((r) => Boolean(r.s) === secreta) });
  const antes = new Set(ROL.lista.map((r) => r.id));
  ROL.lista = juntarRolagens([proprias(false), proprias(true), ...outros], vistas, { primeira });
  ouvinte(primeira ? [] : ROL.lista.filter((r) => r.conta !== sessao.conta && !antes.has(r.id)).map(fraseDa));
}

export function abrirRolagens(nova) {
  sessao = nova;
  minhas.abrir({ sala: nova.sala, enviar: (textos) => nova.enviar((ficha.nome || 'Sem nome'), textos) });
  recebeu = false;
}
/** docs: [{ conta, nome, dados }] de todos que rolaram à vista da mesa. */
export function receberRolagens(docs) {
  if (!sessao) return;
  outros = docs.filter((d) => d.conta !== sessao.conta).map((d) => ({ conta: d.conta, nome: d.nome || 'Sem nome', secreta: false, r: lerRolagens(d.dados) }));
  const primeira = !recebeu;
  recebeu = true;
  juntar(primeira);
}
export function esquecerRolagens() {
  minhas.fechar();
  sessao = null;
  outros = [];
  vistas = new Map();
  Object.assign(ROL, { lista: [], secreta: false, todas: false });
}

registrarLado({
  ativo: () => Boolean(sessao) && !Mestre.ativo() && ficha.id === sessao.ficha(),
  segredo: 'Só o mestre',
  secreta: () => ROL.secreta,
  nova(r) {
    minhas.nova(r, r.secreta || ROL.secreta);
    if (r.pedido) minhas.responder(r.pedido, 'sim', { v: r.valor, n: r.natural });
    juntar();
  },
  mudar(secreta, aDaTela) {
    ROL.secreta = secreta;
    if (aDaTela) { minhas.trocarUltima(secreta); juntar(); }
  },
});
