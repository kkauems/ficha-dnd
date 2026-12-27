// Partes de texto de uma ficha de modelo qualquer: equipamento, características, personalidade, magias...
// Cada pedaço de texto pertence ao título logo acima dele, na mesma coluna. Título que o app não conhece
// (mesma letra dos conhecidos) vira uma característica com aquele nome, para nada se perder.
import { norm, linhasDe, textoDe } from './geometria.js';
import { SECOES, PARADAS, SOBRAS } from './rotulos-gerais.js';
import { dobrar } from './localizar.js';
import { lerMagiasDaSecao } from './magias-gerais.js';

const CIRCULO = /^(?:(\d)\s*(?:st|nd|rd|th|[ºo°ª])?\s*(?:circulo|nivel|level)|(?:circulo|nivel|level)\s*(\d))(?:\s*(?:spells?|magias?))?(?:\s*\([^)]*\))?\s*(?::|$)/;
const estilo = (i) => `${i.f}|${Math.round(i.h * 5)}`;

/** Textos soltos com a letra dos títulos conhecidos e que ninguém reconheceu. */
function titulosDesconhecidos(ctx, conhecidos, corpo) {
  const estilos = new Map();
  for (const t of conhecidos) if (t.i.f && !t.resto) estilos.set(estilo(t.i), (estilos.get(estilo(t.i)) || 0) + 1);
  const deTitulo = new Set([...estilos.keys()].filter((e) => {
    const iguais = corpo.filter((i) => estilo(i) === e);
    return iguais.every((i) => i.t.length < 60) && iguais.length <= estilos.get(e) * 3 + 2;
  }));
  return corpo.filter((i) => i.corte === undefined && i.f && deTitulo.has(estilo(i)) && /^\p{Lu}/u.test(i.t) && !/[.:,;]$/.test(i.t.trim()))
    .map((i) => ({ i, chave: 'outra', titulo: i.t.trim() }));
}

/** Reparte o texto entre os títulos. */
function repartir(titulos, corpo) {
  for (const t of titulos) { t.itens = []; t.fim = t.i.y; }
  for (const i of [...corpo].sort((a, b) => a.p - b.p || a.y - b.y || a.x - b.x)) {
    const acima = titulos.filter((t) => t.i.p === i.p && t.i.y <= i.y + 2 && t.i.x <= i.x + 12 && t.i !== i);
    // Da coluna mais perto para a mais longe; em cada uma, o último título. Coluna que já acabou não conta.
    acima.sort((a, b) => b.i.x - a.i.x);
    let escolhido = null;
    for (const t of acima) {
      const dono = acima.filter((o) => Math.abs(o.i.x - t.i.x) <= 15).sort((a, b) => b.i.y - a.i.y)[0];
      if (i.y - dono.fim <= 48) { escolhido = dono; break; }
    }
    if (!escolhido) continue;
    escolhido.itens.push(i);
    escolhido.fim = Math.max(escolhido.fim, i.y + (i.campo ? String(i.t).split('\n').length * 12 : 0));
  }
}

const semBolinha = (t) => t.replace(/^\s*[•▪■◆*–—-]\s+/, '').trim();
/** Uma linha por item da lista; linha com bolinha começa item, e a seguinte sem bolinha continua o anterior. */
function linhasDaLista(itens) {
  const linhas = linhasDe(itens).flatMap((l) => l.map((i) => i.t.trim()).join(' ').split('\n')).map((l) => l.trim()).filter(Boolean);
  const comBolinha = linhas.some((l) => /^[•▪■◆*–—-]\s/.test(l));
  const saida = [];
  for (const l of linhas) {
    if (comBolinha && saida.length && !/^[•▪■◆*–—-]\s/.test(l)) saida[saida.length - 1] += ` ${l}`;
    else saida.push(semBolinha(l));
  }
  return saida;
}

function equipamento(itens) {
  const linhas = linhasDaLista(itens);
  // Tudo numa frase só, separado por vírgulas.
  if (linhas.length <= 6 && linhas.some((l) => (l.match(/,/g) || []).length >= 2)) return linhas.join(' ').replace(/\.$/, '').split(/\s*[,;]\s*/).filter(Boolean);
  return linhas;
}

/** Características: nome em destaque no começo da linha ("Fúria. ...") ou uma por linha, quando são só nomes. */
function caracteristicas(titulo, itens) {
  const linhas = linhasDe(itens);
  const nomeDe = (l) => { const i = l[0]; const n = i.corte ? i.t.slice(0, i.corte).trim() : ''; return n.length <= 60 && /[.:]$/.test(n) ? n : ''; };
  if (linhas.some(nomeDe)) {
    const saida = [];
    let grupo = null;
    for (const l of linhas) {
      const nome = nomeDe(l);
      if (nome || !grupo) {
        grupo = { nome: nome ? nome.replace(/[.:]$/, '') : titulo, itens: [] };
        saida.push(grupo);
      }
      grupo.itens.push(...(nome ? [{ ...l[0], t: l[0].t.slice(l[0].corte).trim() }, ...l.slice(1)] : l).filter((i) => i.t));
    }
    return saida.map((g) => ({ nome: g.nome, descricao: textoDe(g.itens) }));
  }
  const soltas = linhasDaLista(itens);
  if (soltas.length && soltas.every((l) => l.length <= 60 && !/[a-zà-ú],?$/.test(l.length > 50 ? l : ''))) return soltas.map((l) => ({ nome: l.replace(/\.$/, ''), descricao: '' }));
  return [{ nome: titulo, descricao: itens.some((i) => i.campo) ? itens.map((i) => i.t).join('\n') : textoDe(itens) }];
}

export function lerSecoes(ctx, d) {
  // "…construtor naval. Idiomas: Comum" vira dois pedaços: o fim de uma parte e o começo de outra.
  const extras = [];
  const largura = (i, n) => (i.w * n) / Math.max(1, i.t.length);
  const doTexto = ctx.titulos.map(({ i, chave, resto, ini }) => {
    const antes = i.t.slice(0, ini).trim();
    const lugar = { ...i, corte: undefined };
    if (antes && !ctx.usados.has(i)) extras.push({ ...i, t: antes, w: largura(i, ini) });
    ctx.usar(i);
    // Em proficiências o nome fica: "Idiomas: Comum".
    return { i: lugar, chave, resto: chave === 'proficiencias' ? i.t.slice(ini, i.t.indexOf(resto, ini)).trim() + ` ${resto}` : resto };
  });
  const daPagina = ctx.soltos.filter((r) => r.chave.startsWith('sec:') && !ctx.usados.has(r.i)).map((r) => ({ i: r.i, chave: r.chave.slice(4), titulo: r.i.t.replace(/\s*:$/, '').trim() }));
  const conhecidos = [...doTexto, ...daPagina].filter((t) => t.chave in SECOES || t.chave in PARADAS);
  const comMagias = new Set(conhecidos.filter((t) => ['magias', 'truques'].includes(t.chave)).map((t) => t.i.p));
  const circulos = [];
  for (const i of ctx.itens) {
    const m = comMagias.has(i.p) && !ctx.rotulo.has(i) && !(i.campo) && dobrar(i.t).match(CIRCULO);
    if (!m) continue;
    circulos.push({ i, chave: 'magias', nivel: Number(m[1] || m[2]), resto: i.t.slice(m[0].length).trim() });
    ctx.usar(i);
  }
  const corpo = [...ctx.vivos, ...extras].filter((i) => i.t && !ctx.rotulo.has(i) && !SOBRAS.has(norm(i.t)) && !/^[○◯◌□☐⚪●◉]$/.test(i.t));
  const novos = titulosDesconhecidos(ctx, conhecidos, corpo);
  const ehTitulo = new Set(novos.map((t) => t.i));
  const titulos = [...conhecidos, ...circulos, ...novos];
  repartir(titulos, corpo.filter((i) => !ehTitulo.has(i)));

  d.caracteristicasLista = [];
  for (const t of titulos.sort((a, b) => a.i.p - b.i.p || a.i.y - b.i.y)) {
    const itens = [...(t.resto ? [{ ...t.i, t: t.resto, corte: undefined }] : []), ...t.itens];
    if (!itens.length) continue;
    const campos = itens.some((i) => i.campo && i.t.includes('\n'));
    const texto = () => (campos ? itens.map((i) => i.t).join('\n') : textoDe(itens));
    if (t.chave === 'magias' || t.chave === 'truques') lerMagiasDaSecao(d.magias, itens, t.chave === 'truques' ? 0 : t.nivel);
    else if (t.chave === 'equipamento') d.equipamento = [d.equipamento, ...equipamento(itens)].filter(Boolean).join('\n');
    else if (t.chave === 'caracteristicas') d.caracteristicasLista.push(...caracteristicas(t.titulo || 'Características', itens));
    else if (t.chave === 'outra') d.caracteristicasLista.push({ nome: t.titulo, descricao: texto() });
    else if (t.chave === 'ataques') notasDosAtaques(d.ataques, itens);
    else if (t.chave === 'conjuracao') d.atrConj ||= itens[0].t;
    else if (t.chave in SECOES) d[t.chave] = [d[t.chave], texto()].filter(Boolean).join('\n');
  }
}

/** Linha solta embaixo de um ataque ("Arremesso 9/36 m") é a observação dele. */
function notasDosAtaques(ataques, itens) {
  for (const l of linhasDe(itens)) {
    const dono = ataques.filter((a) => a.i.p === l[0].p && a.i.y < l[0].y && l[0].y - a.i.y < 40).at(-1);
    if (dono) dono.nota = [dono.nota, l.map((i) => i.t.trim()).join(' ')].filter(Boolean).join(' ');
  }
}
