// Busca na ficha inteira: o índice do que dá para procurar no personagem aberto e a pontuação dos resultados.
import { ATRIBUTOS, PERICIAS, comSinal, racaPorId } from '../regras.js';
import { SECOES as SECOES_GUIA } from '../guia.js';
import { REGRAS_RESUMO, corpoRegra } from '../guia-regras.js';
import { resumoEfeito } from '../efeitos.js';
import { ficha } from '../nucleo/estado.js';
import { MAGIAS, subclasseDe, srdDaMagia } from '../nucleo/catalogo.js';
import { esc, nomeAtr } from '../nucleo/utilidades.js';
import { nomeClasse, get } from '../nucleo/calculos.js';
import { listaCaracteristicas, chaveCarac } from '../abas/caracteristicas.js';
import { dataCurta } from '../abas/diario.js';
import { infoHabilidade } from '../nucleo/habilidades.js';
import { catEfeito } from '../combate/efeitos-ativos.js';
import { textoDaMagia, textoRico, abrirInfoMagia } from '../magias/descricao.js';
import { livroLigado } from '../nucleo/fontes.js';
import { talentoPorId } from '../nucleo/talentos.js';
import { ferramentaPorId } from '../nucleo/ferramentas.js';
import { executar } from '../nucleo/acoes.js';
import { nomeConteudo } from '../proprio/formato.js';
import { listarProprios } from '../proprio/acervo.js';
import { resumoConteudo } from '../proprio/detalhes.js';
import { tabelaPorId, atividadePorId } from '../nucleo/origens.js';

/** Grupos de resultado, na ordem em que a janela os mostra. */
export const GRUPOS_BUSCA = ['Ficha', 'Características', 'Magias', 'Combate', 'Itens', 'Diário', 'História', 'Companheiros', 'Regras', 'Guia rápido', 'Magias que você pode aprender', 'Conteúdo próprio'];

/** Tira acentos e maiúsculas sem mudar o tamanho do texto (para destacar no lugar certo). */
export const semAcento = (t) => [...String(t ?? '')].map((c) => (c.normalize('NFD')[0] || c).toLowerCase());
/** O mesmo, no texto inteiro de uma vez: bem mais rápido, para comparar textos longos. */
export const semAcentoRapido = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const textoPuro = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s+/g, ' ').trim(); };

/**
 * Tudo o que dá para procurar no personagem aberto. Cada entrada:
 * { grupo, titulo, campos: [[seletor, texto]], aba, depois? } — o seletor diz aonde ir quando o texto bate ali.
 * Montar é a parte cara: quem procura a cada letra monta uma vez e passa a lista para procurar().
 */
export function indiceBusca() {
  const L = [];
  const add = (grupo, titulo, aba, campos, extra = {}) => L.push({ grupo, titulo: String(titulo || ''), aba, campos: campos.filter(([, t]) => String(t ?? '').trim()), ...extra });
  const c = (caminho) => `[data-campo="${caminho}"]`;

  for (const a of ATRIBUTOS) add('Ficha', `Resistência de ${a.nome}`, 'ficha', [[`[data-tipo="resist"][data-arg="${a.id}"]`, comSinal(get('resist', a.id))]]);
  for (const p of PERICIAS) add('Ficha', p.nome, 'pericias', [[`.linha-pericia[data-id="${p.id}"]`, `${comSinal(get('pericia', p.id))} ${nomeAtr(p.atr)}`]]);
  add('Ficha', 'Outras proficiências e idiomas', 'ficha', [[c('proficiencias'), ficha.proficiencias]]);

  const r = racaPorId(ficha.racaId);
  if (r) for (const t of r.tracos) { const k = chaveCarac('raca', r.id, t); add('Características', t, 'caracteristicas', [[`details[data-chave="${CSS.escape(`carac-${k}`)}"]`, ficha.notasCarac[k] || r.nome]], { hab: infoHabilidade(t).tipo }); }
  for (const cl of ficha.classes) {
    const sub = subclasseDe(cl);
    for (const [, nome, ehSub] of listaCaracteristicas(cl)) {
      const k = chaveCarac(ehSub ? 'sub' : 'classe', cl.classe, ehSub ? sub.id : '', nome);
      add('Características', nome, 'caracteristicas', [[`details[data-chave="${CSS.escape(`carac-${k}`)}"]`, ficha.notasCarac[k] || nomeClasse(cl)]], { hab: infoHabilidade(nome).tipo });
    }
  }
  ficha.caracteristicas.forEach((x, i) => add('Características', x.nome || 'Característica', 'caracteristicas', [[c(`caracteristicas.${i}.nome`), x.nome], [c(`caracteristicas.${i}.descricao`), x.descricao]], { hab: x.tipo || 'P' }));

  ficha.magia.lista.forEach((m, i) => {
    if (!(m.nome || '').trim()) return;
    const sv = srdDaMagia(m);
    const desc = textoDaMagia(sv);
    add('Magias', m.nome, 'magias', [[c(`magia.lista.${i}.nome`), m.nome], [c(`magia.lista.${i}.notas`), m.notas], [c(`magia.lista.${i}.nome`), desc ? textoPuro(textoRico([...desc.d, ...(desc.h || [])])) : '']],
      { magia: m.uid, depois: () => abrirInfoMagia(sv, m) });
  });

  ficha.ataques.forEach((a, i) => add('Combate', a.nome || 'Ataque', 'combate', [[c(`ataques.${i}.nome`), `${a.nome} ${get('dano', a.uid)}`], [c(`ataques.${i}.descricao`), a.descricao]]));
  ficha.recursos.forEach((x, i) => add('Combate', x.nome || 'Recurso', 'combate', [[c(`recursos.${i}.nome`), x.nome], [c(`recursos.${i}.descricao`), x.descricao]]));
  for (const ef of ficha.efeitos || []) add('Combate', `Efeito: ${ef.nome}`, 'mesa', [['.efeitos-cartao', [resumoEfeito(catEfeito(ef)).join(', '), ef.custom?.texto].filter(Boolean).join(' · ') || ef.nome]]);
  ficha.inventario.forEach((it, i) => add('Itens', it.nome || 'Item', 'itens', [[c(`inventario.${i}.nome`), it.nome], [c(`inventario.${i}.descricao`), it.descricao]]));

  const d = ficha.diario;
  add('Diário', 'Campanha', 'diario', [[c('diario.campanha'), d.campanha], [c('diario.mestre'), d.mestre]]);
  add('Diário', 'Anotações gerais', 'diario', [[c('notas'), ficha.notas]]);
  d.sessoes.forEach((x, i) => add('Diário', x.titulo || `Sessão ${dataCurta(x.data) || i + 1}`, 'diario', [[c(`diario.sessoes.${i}.titulo`), x.titulo], [c(`diario.sessoes.${i}.resumo`), x.resumo], [c(`diario.sessoes.${i}.loot`), x.loot]]));
  d.missoes.forEach((x, i) => add('Diário', x.titulo || 'Missão', 'diario', [[c(`diario.missoes.${i}.titulo`), x.titulo], [c(`diario.missoes.${i}.quem`), x.quem], [c(`diario.missoes.${i}.notas`), x.notas]]));
  d.npcs.forEach((x, i) => add('Diário', x.nome || 'NPC', 'diario', [[c(`diario.npcs.${i}.nome`), x.nome], [c(`diario.npcs.${i}.papel`), x.papel], [c(`diario.npcs.${i}.local`), x.local], [c(`diario.npcs.${i}.notas`), x.notas]]));

  d.tempoLivre.forEach((x, i) => { const at = atividadePorId(x.atividade); add('Diário', at?.nome || 'Tempo livre', 'diario', [[c(`diario.tempoLivre.${i}.resultado`), `${at?.resumo || ''} ${x.complicacao} ${x.resultado}`]]); });
  d.treinos.forEach((x, i) => add('Diário', x.alvo || 'Treinamento', 'diario', [[c(`diario.treinos.${i}.alvo`), `Treinamento ${x.alvo}`]]));

  ficha.talentos.forEach((x, i) => { const t = talentoPorId(x.id); if (t) add('Características', t.nome, 'caracteristicas', [[c(`talentos.${i}.nota`), `${t.en} ${t.resumo} ${x.nota}`]]); });
  ficha.ferramentas.forEach((x, i) => { const t = ferramentaPorId(x.id); if (t) add('Ficha', t.nome, 'pericias', [[c(`ferramentas.${i}.nota`), `${t.en} ${t.resumo} ${x.nota}`]]); });
  ficha.historia.origem.forEach((x, i) => { const t = tabelaPorId(x.tabela); if (t) add('História', `Origem: ${t.nome}`, 'historia', [[c(`historia.origem.${i}.nota`), `${x.texto} ${x.nota}`]]); });

  const h = ficha.historia;
  for (const [k, rot] of [['aparencia', 'Aparência'], ['personalidade', 'Traços de personalidade'], ['ideais', 'Ideais'], ['vinculos', 'Vínculos'], ['defeitos', 'Defeitos'], ['historia', 'História do personagem'], ['aliados', 'Aliados e organizações'], ['tesouros', 'Tesouros']]) {
    add('História', rot, 'historia', [[c(`historia.${k}`), h[k]]]);
  }
  add('História', 'Antecedente e alinhamento', 'ficha', [[c('antecedente'), ficha.antecedente], [c('alinhamento'), ficha.alinhamento]]);

  ficha.companheiros.forEach((x, i) => add('Companheiros', x.nome || 'Companheiro', 'companheiros', [[c(`companheiros.${i}.nome`), `${x.nome} ${x.acoes.map((a) => a.n).join(' ')}`], [c(`companheiros.${i}.notas`), x.notas]]));

  for (const [id, titulo, html] of SECOES_GUIA) add('Guia rápido', titulo, 'guia', [[`details[data-chave="guia-${id}"]`, textoPuro(html)]]);
  for (const r of REGRAS_RESUMO) add('Regras', r.titulo, 'guia', [[`details[data-chave="guia-${r.id}"]`, textoPuro(corpoRegra(r))]]);

  const minhas = new Set(ficha.magia.lista.map((m) => m.srd).filter(Boolean));
  for (const sv of MAGIAS) {
    if (minhas.has(sv.id) || !livroLigado(sv.fonte)) continue;
    const desc = textoDaMagia(sv);
    add('Magias que você pode aprender', sv.nome, '', [['', `${sv.nivel ? `${sv.nivel}º nível` : 'Truque'} ${sv.escola} ${sv.proprio ? 'própria ' : ''}${desc ? textoPuro(textoRico(desc.d)) : ''}`]], { depois: () => abrirInfoMagia(sv, null), alt: [sv.en, ...(Array.isArray(sv.alt) ? sv.alt : [sv.alt])].filter(Boolean).join(' ') });
  }
  for (const x of listarProprios()) {
    if (x.categoria === 'magia') continue; // as magias já estão nos grupos acima
    add('Conteúdo próprio', nomeConteudo(x), '', [['', `${resumoConteudo(x)}. ${x.descricao || ''}`]], { depois: () => executar('proprio-editar', { dataset: { id: x.id } }) });
  }
  return L;
}

/** Título e textos da entrada já sem acento, guardados nela para a próxima letra digitada. */
function paraComparar(e) {
  if (!e.comparar) {
    const tit = semAcentoRapido(`${e.titulo} ${e.alt || ''}`);
    const textos = e.campos.map(([, t]) => semAcentoRapido(t));
    e.comparar = { tit, textos, tudo: `${tit} ${textos.join(' ')}` };
  }
  return e.comparar;
}

/** Procura todos os termos na lista (a ficha, ou a do modo mestre); título vale mais que o texto. Devolve os resultados com o trecho para mostrar. */
export function procurar(termo, lista = indiceBusca()) {
  const termos = semAcento(termo.trim()).join('').split(/\s+/).filter((t) => t.length > 0);
  if (!termos.length) return [];
  const res = [];
  for (const e of lista) {
    const { tit, textos, tudo } = paraComparar(e);
    if (!termos.every((t) => tudo.includes(t))) continue;
    let pontos = termos.filter((t) => tit.includes(t)).length * 10;
    if (tit.startsWith(termos[0])) pontos += 5;
    if (tit.trim() === termos.join(' ')) pontos += 100; // o nome exato vem primeiro
    const k = textos.findIndex((t) => termos.some((x) => t.includes(x)));
    // O trecho só é montado para os resultados que a janela mostra.
    res.push({ e, pontos, campo: k >= 0 ? k : 0, get trecho() { return k >= 0 ? trechoBusca(e.campos[k][1], termos) : ''; } });
  }
  return res.sort((a, b) => b.pontos - a.pontos);
}

/** Até ~110 caracteres em volta do primeiro termo achado, com os termos marcados. */
export function trechoBusca(texto, termos) {
  const chars = [...String(texto).replace(/\s+/g, ' ')];
  const norm = semAcento(chars.join(''));
  const n = norm.join('');
  const pos = Math.min(...termos.map((t) => { const p = n.indexOf(t); return p < 0 ? Infinity : p; }));
  if (!Number.isFinite(pos)) return esc(chars.slice(0, 110).join(''));
  const ini = Math.max(0, pos - 40);
  const fim = Math.min(chars.length, ini + 110);
  const marcado = new Array(chars.length).fill(false);
  for (const t of termos) {
    let p = n.indexOf(t);
    while (p >= 0) { for (let j = p; j < p + t.length; j++) marcado[j] = true; p = n.indexOf(t, p + t.length); }
  }
  let html = ini > 0 ? '…' : '';
  let dentro = false;
  for (let j = ini; j < fim; j++) {
    if (marcado[j] && !dentro) { html += '<mark>'; dentro = true; }
    if (!marcado[j] && dentro) { html += '</mark>'; dentro = false; }
    html += esc(chars[j]);
  }
  if (dentro) html += '</mark>';
  return html + (fim < chars.length ? '…' : '');
}
