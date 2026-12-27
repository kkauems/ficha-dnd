// Atualiza a versão do app: a lista de arquivos com a marca do conteúdo de cada um (sw.js) e a
// lista do que é pedido de uma vez na primeira visita (js/antecipar.js).
// Rode depois de mudar, criar ou apagar qualquer arquivo do app: node ferramentas/versao.js
// O service worker abre o app pelo que está guardado no aparelho, então um arquivo com a marca velha
// nunca chegaria a quem já usa o app. testes/versao.test.js confere isso.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ANTECIPAR = 'js/antecipar.js';
const ler = (arquivo) => readFileSync(join(RAIZ, arquivo), 'utf8');

/** Só baixam quando alguém usa (PDF, sessão ao vivo). Depois de usados, também ficam guardados. */
const SOB_DEMANDA = [
  'js/vendor/firebase-vivo.js', 'js/vendor/jspdf.umd.min.js', 'fontes/pdf/sans.ttf', 'fontes/pdf/sans-bold.ttf', 'fontes/pdf/serif-bold.ttf',
  'js/vendor/pdf.min.js', 'js/vendor/pdf.worker.min.js', 'icons/icon-maskable-512.png',
  'data/idioma/en-conteudo.json', 'data/idioma/en-magias-srd.json',
  'data/monstros-fichas-en.json', 'data/monstros-fichas-livros-en.json', 'data/idioma/en-monstros.json', 'data/idioma/en-mestre.json', 'js/guia-en.js',
];

function arquivosDoApp() {
  const lista = ['index.html', 'manifest.webmanifest'];
  for (const [pasta, tipos] of [['css', /\.css$/], ['js', /\.js$/], ['data', /\.json$/], ['fontes', /\.woff2$/], ['icons', /\.(png|svg)$/]]) {
    for (const f of readdirSync(join(RAIZ, pasta), { recursive: true })) {
      if (tipos.test(f)) lista.push(posix.join(pasta, f.replaceAll('\\', '/')));
    }
  }
  return lista.sort();
}

/** Módulos que js/app.js puxa logo ao abrir (sem os de import() sob demanda). */
export function modulosDoInicio(entrada = 'js/app.js', vistos = new Set()) {
  vistos.add(entrada);
  for (const [, alvo] of ler(entrada).matchAll(/^\s*(?:import|export)\s(?:[^'";]*?\sfrom\s*)?'(\.[^']+)'/gm)) {
    const f = posix.join(posix.dirname(entrada), alvo);
    if (!vistos.has(f)) modulosDoInicio(f, vistos);
  }
  return [...vistos];
}

/** data/*.json que esses módulos esperam para rodar (await fora de função) e a lista de js/dados/carregar.js. */
export function dadosDoInicio(modulos = modulosDoInicio()) {
  const nomes = new Set();
  for (const m of modulos) {
    const codigo = ler(m);
    for (const linha of codigo.split('\n')) {
      if (/^\s|^\/\/|^ ?\*/.test(linha)) continue;
      for (const [, nome] of linha.matchAll(/await carregarDados\('([\w-]+)'\)/g)) nomes.add(nome);
    }
    const lista = m === 'js/dados/carregar.js' && codigo.match(/\[([^[\]]+)\]\.map\(carregarDados\)/);
    if (lista) for (const [, nome] of lista[1].matchAll(/'([\w-]+)'/g)) nomes.add(nome);
  }
  return [...nomes].map((n) => `data/${n}.json`);
}

const trocarTrecho = (texto, inicio, fim, novo) => {
  const a = texto.indexOf(inicio), b = texto.indexOf(fim);
  if (a < 0 || b < a) throw new Error(`Não achei as marcas "${inicio}" e "${fim}".`);
  return texto.slice(0, a + inicio.length) + novo + texto.slice(b);
};

/** Nomes entre aspas, com quebra de linha, para a lista ficar legível. */
const emLinhas = (nomes) => `${nomes.map((n) => `'${n}',`).join(' ').replace(/(.{1,110})(?: |$)/g, '    $1\n')}`;

/** O js/antecipar.js e o sw.js como deveriam estar agora. */
export function gerar() {
  const modulos = modulosDoInicio();
  const nomes = (lista) => emLinhas(lista.map((f) => f.replace(/^(js|data)\/|\.(js|json)$/g, '')));
  let antecipar = trocarTrecho(ler(ANTECIPAR), 'const MODULOS = [\n', '  ]; // fim de MODULOS', nomes(modulos));
  antecipar = trocarTrecho(antecipar, 'const DADOS = [\n', '  ]; // fim de DADOS', nomes(dadosDoInicio(modulos)));
  const marca = (f) => createHash('sha256').update(f === ANTECIPAR ? antecipar : readFileSync(join(RAIZ, f))).digest('hex').slice(0, 10);
  const linhas = (lista) => lista.map((f) => `  './${f}': '${marca(f)}',`).join('\n');
  const todos = arquivosDoApp();
  let sw = trocarTrecho(ler('sw.js'), 'const ARQUIVOS = {\n', '}; // fim de ARQUIVOS', `${linhas(todos.filter((f) => !SOB_DEMANDA.includes(f)))}\n`);
  sw = trocarTrecho(sw, 'const SOB_DEMANDA = {\n', '}; // fim de SOB_DEMANDA', `${linhas(SOB_DEMANDA)}\n`);
  return { [ANTECIPAR]: antecipar, 'sw.js': sw };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mudou = Object.entries(gerar()).filter(([f, texto]) => texto !== ler(f));
  for (const [f, texto] of mudou) writeFileSync(join(RAIZ, f), texto);
  console.log(mudou.length ? `Atualizado: ${mudou.map(([f]) => f).join(', ')}` : 'Já estava em dia.');
}
