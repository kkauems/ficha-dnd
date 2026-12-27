// Contas puras da organização das páginas na conta. Mesmo formato das preferências: cada campo é
// {v, em}, e entre dois aparelhos vale o mais novo (juntar, em preferencias-regras.js).
// Campos: "ficha.cartoes.mesa" e "mestre.subs.mundo" (lista em texto; '' é a ordem original)
// e "recolhido.aba:Título" (verdadeiro ou falso).

export const FORMATO = 'ficha-dnd-organizacao';
const ORDEM = /^(ficha|mestre)\.(cartoes|subs)\.(.+)$/;
const RECOLHIDO = /^recolhido\.(.+)$/;

/** O que está guardado no aparelho, como {campo: valor}. */
export function deLocal(org) {
  const campos = {};
  for (const modo of ['ficha', 'mestre']) {
    for (const parte of ['cartoes', 'subs']) {
      for (const [nome, lista] of Object.entries(org[modo][parte])) campos[`${modo}.${parte}.${nome}`] = JSON.stringify(lista);
    }
  }
  for (const [chave, v] of Object.entries(org.recolhidos)) campos[`recolhido.${chave}`] = Boolean(v);
  return campos;
}

/** Põe os campos da conta em `org` (no próprio objeto). */
export function paraLocal(sombra, org) {
  for (const [campo, { v }] of Object.entries(sombra)) {
    const o = campo.match(ORDEM);
    if (!o) org.recolhidos[campo.match(RECOLHIDO)[1]] = v;
    else if (v) org[o[1]][o[2]][o[3]] = JSON.parse(v);
    else Reflect.deleteProperty(org[o[1]][o[2]], o[3]);
  }
}

/** Anota em `sombra` o que mudou; uma ordem que sumiu do aparelho voltou à original. */
export function anotarOrganizacao(sombra, atual, data) {
  const nova = { ...sombra };
  for (const [k, v] of Object.entries(atual)) if (nova[k]?.v !== v) nova[k] = { v, em: data };
  for (const [k, x] of Object.entries(nova)) if (ORDEM.test(k) && !(k in atual) && x.v !== '') nova[k] = { v: '', em: data };
  return nova;
}

export function textoDe(sombra) {
  const campos = Object.fromEntries(Object.keys(sombra).sort().map((k) => [k, { v: sombra[k].v, em: sombra[k].em }]));
  return JSON.stringify({ nome: 'Organização das páginas', formato: FORMATO, campos });
}

const listaDeNomes = (v) => {
  if (v === '') return true;
  try { const l = JSON.parse(v); return Array.isArray(l) && l.every((x) => typeof x === 'string'); } catch { return false; }
};
const valido = (k, v) => (ORDEM.test(k) ? typeof v === 'string' && listaDeNomes(v) : RECOLHIDO.test(k) && typeof v === 'boolean');

/** Os campos de um texto da nuvem; o que não tem data ou o formato esperado fica de fora. */
export function camposDe(texto) {
  let campos;
  try { campos = JSON.parse(texto)?.campos; } catch { return {}; }
  return Object.fromEntries(Object.entries(campos || {})
    .filter(([k, x]) => x && Number.isFinite(x.em) && valido(k, x.v))
    .map(([k, x]) => [k, { v: x.v, em: x.em }]));
}
