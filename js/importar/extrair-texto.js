// Lê uma ficha padrão de D&D 5e em PDF "achatado" (sem campos): a partir dos pedaços de texto
// com posição ({p, t, x, y, w, h}; y cresce para baixo) acha os rótulos impressos na ficha
// (NOME DO PERSONAGEM, RAÇA, FORÇA...) e pega o que está escrito junto de cada um.
// Devolve um objeto "dados" neutro, que js/importar/montar.js transforma em ficha.
import { norm, juntarFragmentos, numero, ehNumero, linhasDe, textoDe } from './geometria.js';
import { ROTULOS, LEGENDAS, PERICIAS_NOMES, ATRIBUTOS_NOMES } from './rotulos.js';

const ATRS = ['for', 'des', 'con', 'int', 'sab', 'car'];
const ehMaiuscula = (t) => t === t.toUpperCase();

/** Acha o nº da esquerda na mesma linha de um item (valor de perícia ou salvaguarda). */
function numeroAEsquerda(it, itens) {
  let melhor = null;
  for (const n of itens) {
    if (n === it || n.p !== it.p || !ehNumero(n.t)) continue;
    const folga = it.x - (n.x + n.w);
    if (Math.abs(n.y - it.y) > 4 || folga < -2 || folga > 30) continue;
    if (!melhor || folga < it.x - (melhor.x + melhor.w)) melhor = n;
  }
  return melhor;
}

function acharNumeros(itens, consumidos) {
  const dados = { atr: {}, resist: {}, pericias: {} };
  // Linhas "valor + nome": salvaguardas (nome em maiúsculas e minúsculas) e perícias.
  for (const it of itens) {
    if (ehNumero(it.t) || ehMaiuscula(it.t)) continue;
    const n = norm(it.t);
    const atr = ATRIBUTOS_NOMES.find(([, nomes]) => nomes.includes(n));
    const per = PERICIAS_NOMES.find(([, nomes]) => nomes.some((a) => n === a || n.startsWith(`${a} `)));
    if (!atr && !per) continue;
    const num = numeroAEsquerda(it, itens);
    if (!num || consumidos.has(num)) continue;
    consumidos.add(num); consumidos.add(it);
    if (atr) dados.resist[atr[0]] = numero(num.t);
    else dados.pericias[per[0]] = numero(num.t);
  }
  // Blocos de atributo: rótulo em maiúsculas com dois números embaixo (valor e modificador).
  for (const [id, nomes] of ATRIBUTOS_NOMES) {
    const r = itens.find((i) => ehMaiuscula(i.t) && nomes.includes(norm(i.t)));
    if (!r) continue;
    consumidos.add(r);
    const nums = itens.filter((n) => n.p === r.p && ehNumero(n.t) && !consumidos.has(n)
      && n.y > r.y && n.y - r.y < 90 && Math.abs((n.x + n.w / 2) - (r.x + r.w / 2)) < 25)
      .sort((a, b) => a.y - b.y).slice(0, 2);
    if (nums.length < 2) continue;
    nums.forEach((n) => consumidos.add(n));
    const [a, b] = nums.map((n) => numero(n.t));
    const mod = (s) => Math.floor((s - 10) / 2);
    // Na ficha padrão o número grande é o modificador; aqui vale o par que fecha a conta.
    let score = null;
    if (mod(a) === b) score = a;
    else if (mod(b) === a) score = b;
    else score = Math.max(a, b) >= 1 && Math.max(a, b) <= 30 ? Math.max(a, b) : null;
    if (score !== null) dados.atr[id] = score;
  }
  return dados;
}

/** Rótulos impressos: cada um com seus sinônimos; o 2º "CLASSE" da página 1 é o da CA. */
function acharRotulos(itens) {
  const achados = [];
  const classes = itens.filter((i) => norm(i.t) === 'classe').sort((a, b) => a.p - b.p || a.y - b.y);
  for (const [chave, sinonimos] of Object.entries(ROTULOS)) {
    for (const it of itens) {
      if (ehNumero(it.t)) continue;
      const n = norm(it.t);
      if (!sinonimos.includes(n)) continue;
      if (chave === 'classe' && it !== classes[0]) continue;
      achados.push({ chave, it });
    }
  }
  if (classes[1] && !achados.some((a) => a.chave === 'ca')) achados.push({ chave: 'ca', it: classes[1] });
  return achados;
}

/** Agrupa pedaços vizinhos (linhas seguidas que se sobrepõem na horizontal) em blocos de texto. */
function blocos(itens) {
  const pai = itens.map((_, i) => i);
  const raiz = (i) => (pai[i] === i ? i : (pai[i] = raiz(pai[i])));
  for (let i = 0; i < itens.length; i++) {
    for (let j = i + 1; j < itens.length; j++) {
      const a = itens[i]; const b = itens[j];
      if (a.p !== b.p || Math.abs(a.y - b.y) > 18) continue;
      if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 2) pai[raiz(i)] = raiz(j);
    }
  }
  const mapa = new Map();
  itens.forEach((it, i) => { const r = raiz(i); if (!mapa.has(r)) mapa.set(r, []); mapa.get(r).push(it); });
  return [...mapa.values()];
}

/** Cada bloco de texto pertence ao rótulo logo abaixo dele que se alinha na horizontal (o valor fica acima do rótulo). */
function repartir(itens, rotulos, consumidos) {
  const grupos = new Map(rotulos.map((r) => [r, []]));
  const todos = new Set(rotulos.map((r) => r.it));
  const livres = itens.filter((it) => !consumidos.has(it) && !todos.has(it) && !LEGENDAS.has(norm(it.t)));
  for (const bl of blocos(livres)) {
    const x0 = Math.min(...bl.map((i) => i.x)); const x1 = Math.max(...bl.map((i) => i.x + i.w));
    const y1 = Math.max(...bl.map((i) => i.y));
    let melhor = null; let dist = Infinity;
    for (const r of rotulos) {
      const l = r.it;
      if (l.p !== bl[0].p || l.y < y1 - 3 || l.y - y1 > 450) continue;
      const tol = l.w < 60 ? 10 : 40;
      if (x1 < l.x - tol || x0 > l.x + l.w + tol) continue;
      if (l.y - y1 < dist) { dist = l.y - y1; melhor = r; }
    }
    if (melhor) grupos.get(melhor).push(...bl);
  }
  return grupos;
}

const unico = (itens) => itens.sort((a, b) => a.y - b.y || a.x - b.x).map((i) => i.t).join(' ').trim();

function lerTabela(itens, rotulos, consumidos, ataques) {
  const atq = rotulos.find((r) => r.chave === 'ataques')?.it;
  if (!atq) return;
  const cab = itens.filter((i) => i.p === atq.p && norm(i.t) === 'nome' && i.y < atq.y && atq.y - i.y < 260).sort((a, b) => b.y - a.y)[0];
  if (!cab) return;
  const dano = itens.find((i) => i.p === atq.p && /^dano/.test(norm(i.t)) && Math.abs(i.y - cab.y) < 4);
  const limite = (dano ? dano.x + dano.w : cab.x + 260) + 10;
  const rotuloTxt = new Set(rotulos.map((r) => r.it));
  const dentro = itens.filter((i) => i.p === atq.p && i.y > cab.y + 4 && i.y < atq.y - 2 && i.x >= cab.x - 8 && i.x < limite
    && !rotuloTxt.has(i) && !consumidos.has(i));
  dentro.forEach((i) => consumidos.add(i));
  for (const l of linhasDe(dentro)) ataques.push(l.map((c) => c.t));
}

function lerMagias(itens, consumidos) {
  const trq = itens.find((i) => ['truques', 'cantrips'].includes(norm(i.t)));
  const out = {};
  if (!trq) return out;
  const pg = itens.filter((i) => i.p === trq.p);
  const niveis = (n) => pg.filter((i) => i.t === String(n) && i.h >= 10);
  const col0 = niveis(0)[0]; const col3 = niveis(3)[0]; const col6 = niveis(6)[0];
  const colunas = [col0, col3, col6].filter(Boolean).map((i) => i.x);
  if (!colunas.length) return out;
  const marcas = [];
  for (let n = 0; n <= 9; n++) {
    const it = niveis(n).find((i) => colunas.some((x) => Math.abs(i.x - x) < 4));
    if (it) marcas.push({ n, it, x: colunas.find((x) => Math.abs(it.x - x) < 4) });
  }
  for (const m of marcas) {
    const proximo = marcas.filter((o) => o.x === m.x && o.it.y > m.it.y).sort((a, b) => a.it.y - b.it.y)[0];
    const fim = proximo ? proximo.it.y - 2 : m.it.y + 330;
    const doNivel = pg.filter((i) => i.h >= 8.5 && i.y > m.it.y + 3 && i.y < fim && i.x >= m.x && i.x < m.x + 180 && !ehNumero(i.t))
      .sort((a, b) => a.y - b.y || a.x - b.x);
    doNivel.forEach((i) => consumidos.add(i));
    consumidos.add(m.it);
    const nomes = doNivel.map((i) => i.t.trim()).filter(Boolean);
    if (nomes.length) out[m.n] = nomes;
  }
  return out;
}

/** Valor numérico impresso ao lado do rótulo (bônus de proficiência, sabedoria passiva): lê e tira da disputa. */
function consumirAoLado(itens, rotulos, chave, consumidos) {
  const r = rotulos.find((x) => x.chave === chave)?.it;
  const n = r && itens.filter((i) => i.p === r.p && ehNumero(i.t) && !consumidos.has(i) && Math.abs(i.y - r.y) < 12
    && i.x < r.x + r.w && r.x - i.x < 80).sort((a, b) => Math.abs(a.y - r.y) - Math.abs(b.y - r.y))[0];
  if (!n) return null;
  consumidos.add(n);
  return numero(n.t);
}

/** itens: pedaços de texto com posição. Devolve os dados lidos e o que não deu para ler. */
export function extrairDeTexto(itensBrutos) {
  const itens = juntarFragmentos(itensBrutos);
  const consumidos = new Set();
  const dados = acharNumeros(itens, consumidos);
  const rotulos = acharRotulos(itens);
  dados.prof = consumirAoLado(itens, rotulos, 'prof', consumidos);
  consumirAoLado(itens, rotulos, 'passiva', consumidos);
  const magias = lerMagias(itens, consumidos);
  const ataques = [];
  lerTabela(itens, rotulos, consumidos, ataques);
  // Total de PV: número na mesma linha, à direita do rótulo "PV Totais".
  const pvR = rotulos.find((r) => r.chave === 'pvMax')?.it;
  if (pvR) {
    const n = itens.find((i) => i.p === pvR.p && ehNumero(i.t) && Math.abs(i.y - pvR.y) < 8 && i.x > pvR.x && i.x - pvR.x < 140);
    if (n) { dados.pvMax = numero(n.t); consumidos.add(n); }
  }
  const grupos = repartir(itens, rotulos, consumidos);
  const por = (chave) => rotulos.filter((r) => r.chave === chave).map((r) => grupos.get(r));
  const um = (chave) => por(chave).map(unico).find(Boolean) || '';
  const bloco = (chave) => por(chave).map(textoDe).filter(Boolean).join('\n\n');
  for (const k of ['nome', 'classe', 'antecedente', 'jogador', 'raca', 'alinhamento', 'xp', 'idade', 'altura', 'peso', 'olhos', 'pele', 'cabelo',
    'ca', 'iniciativa', 'desloc', 'pvAtual', 'pvTemp', 'dv', 'inspiracao']) dados[k] = um(k);
  for (const k of ['personalidade', 'ideais', 'vinculos', 'defeitos', 'proficiencias', 'equipamento', 'caracteristicas', 'aparencia',
    'historia', 'aliados', 'tesouro', 'outras']) dados[k] = bloco(k);
  // Moedas: número à esquerda do rótulo PC/PP/PE/PO/PL.
  dados.moedas = {};
  for (const m of ['pc', 'pp', 'pe', 'po', 'pl']) {
    const r = itens.find((i) => norm(i.t) === m && i.t === i.t.toUpperCase() && i.h < 7 && itens.some((o) => o.p === i.p && o.t === 'PC'));
    const n = r && itens.find((i) => i.p === r.p && ehNumero(i.t) && Math.abs(i.y - r.y) < 6 && r.x - (i.x + i.w) < 40 && i.x < r.x);
    if (n) dados.moedas[m] = numero(n.t);
  }
  const hc = rotulos.find((r) => r.chave === 'habilidadeChave');
  dados.atrConj = hc ? unico(grupos.get(hc)) : '';
  dados.ataques = ataques;
  dados.magias = magias;
  return dados;
}
