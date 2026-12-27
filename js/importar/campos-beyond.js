// O que só o PDF exportado pelo D&D Beyond tem: marca de proficiência, itens com quantidade e peso,
// características numa caixa de texto e magias numa tabela, com o círculo num título acima delas.
const SAVES = { for: 'strprof', des: 'dexprof', con: 'conprof', int: 'intprof', sab: 'wisprof', car: 'chaprof' };
const PERICIAS = { acrobacia: 'acrobatics', adestrar: 'animalhandling', arcanismo: 'arcana', atletismo: 'athletics', atuacao: 'performance', enganacao: 'deception',
  furtividade: 'stealth', historia: 'history', intimidacao: 'intimidation', intuicao: 'insight', investigacao: 'investigation', medicina: 'medicine', natureza: 'nature',
  percepcao: 'perception', persuasao: 'persuasion', prestidigitacao: 'sleightofhand', religiao: 'religion', sobrevivencia: 'survival' };

/** "* Nome • PHB 91" seguido do texto: uma característica por asterisco; os títulos "=== ... ===" saem. */
function caracteristicas(texto) {
  const saida = [];
  for (const linha of texto.split('\n')) {
    if (/^\s*===/.test(linha)) continue;
    const m = linha.match(/^\s*\*\s*(.+)$/);
    if (m) saida.push({ nome: m[1].split('•')[0].trim(), descricao: '' });
    else if (saida.length) saida.at(-1).descricao += `${linha}\n`;
  }
  return saida.map((c) => ({ ...c, descricao: c.descricao.trim() }));
}

function magias(dados, lista, chave) {
  const daTabela = lista.map((c) => ({ ...c, k: chave(c.campo) })).filter((c) => c.t && /^spell(name|header|prepared)\d+$/.test(c.k)).sort((a, b) => a.p - b.p || a.y - b.y);
  const preparo = new Map(daTabela.filter((c) => c.k.startsWith('spellprepared')).map((c) => [c.k.replace(/\D/g, ''), c.t]));
  const alguma = [...preparo.values()].includes('P'); // classe que não prepara vem toda com "O"
  let circulo = '?';
  dados.naoPreparadas = [];
  for (const c of daTabela) {
    if (c.k.startsWith('spellheader')) circulo = /cantrip/i.test(c.t) ? 0 : Number(c.t.match(/\d/)?.[0] ?? 0) || '?';
    if (!c.k.startsWith('spellname')) continue;
    const nome = c.t.replace(/\[[^\]]*\]/g, '').trim();
    (dados.magias[circulo] ||= []).push(nome);
    if (alguma && circulo !== 0 && preparo.get(c.k.replace(/\D/g, '')) === 'O') dados.naoPreparadas.push(nome);
  }
}

/** Completa `dados` (extrair-campos.js). `mapa`: chave do campo → valor; `lista`: campos com posição. */
export function completarBeyond(dados, mapa, lista, chave) {
  const t = (k) => String(mapa.get(k) || '').trim();
  const nivelDe = (v) => (/^e/i.test(v) ? 2 : v && v !== 'O' ? 1 : 0);
  dados.marcas = { resist: {}, pericias: {} };
  for (const [destino, nomes] of [['resist', SAVES], ['pericias', PERICIAS]]) {
    if (!Object.values(nomes).some((k) => t(destino === 'resist' ? k : `${k}prof`))) continue;
    for (const [id, k] of Object.entries(nomes)) dados.marcas[destino][id] = nivelDe(t(destino === 'resist' ? k : `${k}prof`));
  }
  dados.itens = [];
  for (const [k, v] of mapa) {
    const m = k.match(/^(eq|attuned)name(\d+)$/);
    if (!m || !v) continue;
    const qtd = parseInt(t(`${m[1]}qty${m[2]}`), 10) || 1;
    const libras = parseFloat(t(`${m[1]}weight${m[2]}`)) || 0; // peso da pilha inteira; o app usa meio quilo por libra
    dados.itens.push({ nome: String(v).trim().slice(0, 80), qtd, peso: Math.round((libras * 500) / qtd) / 1000 });
  }
  const partes = [...mapa].filter(([k, v]) => /^featurestraits\d+$/.test(k) && v).sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true })).map(([, v]) => v);
  dados.caracteristicasLista = caracteristicas(partes.join('\n'));
  dados.proficiencias = dados.proficiencias.replace(/^\s*=+\s*(.*?)\s*=+\s*$/gm, '$1');
  magias(dados, lista, chave);
}
