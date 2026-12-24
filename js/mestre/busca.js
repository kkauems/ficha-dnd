// Busca do modo mestre: a campanha inteira (combate, grupo, mundo, sessões, diário) e a consulta
// (criaturas, armadilhas, itens, condições, regras e magias). A janela é a mesma da ficha (js/busca/janela.js).

import { CONDICOES, EXAUSTAO } from '../regras.js';
import { SECOES } from '../guia.js';
import { REGRAS_RESUMO, corpoRegra } from '../guia-regras.js';
import { MAGIAS } from '../nucleo/catalogo.js';
import { filtrarFontes, itemLigado, livroLigado, TASHA, ASTRAL, RICHTEN } from '../nucleo/fontes.js';
import { ARMADILHAS, ITENS_MAGICOS } from '../dados/referencia-mestre.js';
import { CONVERSAS, PATRONOS, PERIGOS, REGIOES } from '../dados/mestre-tasha.js';
import { M } from './estado.js';
import { TIPOS_MUNDO } from './dados.js';
import { ordenados } from './entradas.js';
import { abrirFolha, carregarMonstros, fracao } from './folha.js';
import { irPara, abrirRegistro } from './desenho.js';
import { abrirArmadilha, abrirItemMagico, abrirTasha, abrirDominio, abrirNave } from './referencia.js';
import { DOMINIOS } from './referencia-richten.js';
import { NAVES } from './referencia-astral.js';
import { limparFiltroMundo } from './mundo.js';

export const GRUPOS_BUSCA = ['Combate', 'Grupo', 'Mundo', 'Sessões', 'Diário', 'Criaturas', 'Condições', 'Regras', 'Magias', 'Armadilhas', 'Itens mágicos', 'Tabelas'];

const textoPuro = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s+/g, ' ').trim(); };

/** Entradas no formato de js/busca/indice.js. Aqui todas levam a algum lugar por `depois`. */
export function indiceBusca() {
  const L = [];
  const add = (grupo, titulo, textos, depois, alt = '') => L.push({ grupo, titulo: String(titulo || ''), aba: '', campos: textos.filter((t) => String(t ?? '').trim()).map((t) => ['', t]), depois, alt });
  const c = M.camp;

  for (const x of ordenados()) add('Combate', x.nome, [x.tipo === 'mon' ? `CA ${x.ca || '–'}, PV ${x.pv} de ${x.pvMax}` : 'Personagem no combate'], () => { irPara('combate'); if (M.larga) { M.sel = x.uid; M.ctx.render(); } else abrirFolha({ tipo: 'comb', uid: x.uid }); });
  for (const p of c.pjs) add('Grupo', p.nome || 'Sem nome', [[p.classe, p.jogador].filter(Boolean).join(', '), p.notas], () => abrirRegistro('grupo', 'pj', p.uid));
  for (const x of c.mundo) add('Mundo', x.nome || 'Sem nome', [x.texto, [TIPOS_MUNDO.find(([k]) => k === x.tipo)[1], x.etiquetas].filter(Boolean).join(': ')], () => { limparFiltroMundo(); abrirRegistro('mundo', 'mun', x.uid); });
  for (const x of c.sessoes) {
    add('Sessões', x.titulo || 'Sessão', [x.objetivo, ...x.cenas.map((y) => `${y.t} ${y.notas}`), ...x.encontros.map((e) => `${e.nome}: ${e.inimigos.map((i) => i.nome).join(', ')}`), x.tesouros], () => abrirRegistro('preparo', 'ses', x.uid));
  }
  for (const d of c.diario) add('Diário', d.titulo || 'Sessão', [d.resumo, ...d.fatos.map((f) => f.texto), d.tesouros], () => abrirRegistro('diario', 'dia', d.uid));

  for (const m of (M.monstros || []).filter(itemLigado)) add('Criaturas', m.nome, [`${m.proprio ? 'Próprio, ' : ''}CA ${m.ca}, PV ${m.pv}, ND ${fracao(m.nd)}, ${m.tipo}`], () => abrirFolha({ tipo: 'criatura', id: m.id, qtd: 1 }), m.en);
  for (const x of CONDICOES) add('Condições', x.nome, [textoPuro(x.regra.join(' '))], () => M.ctx.abrirRegraCondicao(x.id));
  add('Condições', 'Exaustão', [EXAUSTAO.slice(1).join(' ')], () => M.ctx.abrirRegraCondicao());
  for (const r of REGRAS_RESUMO) add('Regras', r.titulo, [textoPuro(corpoRegra(r))], () => abrirFolha({ tipo: 'texto', titulo: r.titulo, html: corpoRegra(r) }));
  for (const [, titulo, html] of SECOES) add('Regras', titulo, [textoPuro(html)], () => abrirFolha({ tipo: 'texto', titulo, html }));
  for (const s of filtrarFontes(MAGIAS, [])) add('Magias', s.nome, [`${s.nivel ? `${s.nivel}º nível` : 'Truque'}, ${s.escola}`], () => M.ctx.abrirMagia(s), s.en);
  for (const a of filtrarFontes(ARMADILHAS, [])) add('Armadilhas', a.nome, [`${a.gatilho} ${a.efeito}`], () => abrirArmadilha(a.id));
  for (const i of filtrarFontes(ITENS_MAGICOS, [])) add('Itens mágicos', i.nome, [i.resumo], () => abrirItemMagico(i.nome), i.en);
  if (livroLigado(TASHA)) {
    for (const [cartao, campo, lista, titulo] of [['conversa', 'conversa', CONVERSAS, 'Conversar com '], ['patronos', 'patrono', PATRONOS, 'Patrono: '], ['perigos', 'perigo', PERIGOS, ''], ['regioes', 'regiao', REGIOES, 'Região: ']]) {
      for (const x of lista) add('Tabelas', `${titulo}${titulo ? x.nome.toLowerCase() : x.nome}`, [x.resumo || (x.quer || x.regra).join(' ')], () => abrirTasha(cartao, campo, x.id), x.en);
    }
  }
  if (livroLigado(ASTRAL)) for (const n of NAVES) add('Tabelas', n.nome, [`CA ${n.ca}, PV ${n.pv}, ${n.armas}`], () => abrirNave(n.id), n.en);
  if (livroLigado(RICHTEN)) for (const d of DOMINIOS) add('Tabelas', d.nome, [`${d.lorde}. ${d.resumo}`], () => abrirDominio(d.id), d.en);
  return L;
}

/** As criaturas vêm sob demanda; devolve true se a lista mudou e a busca precisa ser refeita. */
export async function prepararBusca() {
  if (M.monstros) return false;
  await carregarMonstros();
  return true;
}
