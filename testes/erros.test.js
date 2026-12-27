// Erros conhecidos: cada um vira um motivo claro em português, com tradução; o resto não mostra texto de máquina.
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import './apoio/fetch-local.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { criarTradutor } from '../js/idioma/traduzir.js';

const { ErroApp, CONHECIDOS, SEM_INTERNET, SEM_ESPACO, IMAGEM_RUIM, motivo, falha, ehSemInternet, ehDesistencia } = await import('../js/nucleo/erros.js');
const { textoDoInesperado } = await import('../js/ui/erros.js');
const { tempoDoAviso } = await import('../js/interface.js');
const A = await import('../js/armazenamento.js');
const { lerLink } = await import('../js/compartilhar.js');

const erro = (code, message = 'Some english text.') => Object.assign(new Error(message), { code });
const comNome = (name, message = 'x') => Object.assign(new Error(message), { name });
function comRede(ligada, fn) {
  const antes = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: ligada }, configurable: true });
  try { return fn(); } finally { Object.defineProperty(globalThis, 'navigator', antes); }
}

test('os erros conhecidos da nuvem, do navegador e do leitor de PDF dizem o que fazer', () => {
  comRede(true, () => {
    assert.equal(motivo(erro('auth/network-request-failed')), SEM_INTERNET);
    assert.equal(motivo(new TypeError('Failed to fetch')), SEM_INTERNET);
    assert.equal(motivo(comNome('QuotaExceededError')), SEM_ESPACO);
    assert.match(motivo(erro('permission-denied')), /não aceitou/);
    assert.match(motivo(erro('resource-exhausted')), /limite de uso/);
    assert.match(motivo(erro('auth/popup-blocked')), /Permita janelas/);
    assert.match(motivo(comNome('PasswordException')), /senha/);
    assert.match(motivo(comNome('InvalidPDFException')), /danificado/);
    assert.match(motivo(new TypeError('Failed to fetch dynamically imported module: x.js')), /Recarregue o app/);
  });
});

test('erro desconhecido não mostra o texto em inglês, só o código', () => {
  const t = falha('importar', new TypeError("Cannot read properties of null (reading 'atr')"));
  assert.equal(t, 'Não consegui importar: algo inesperado aconteceu. Tente de novo (código: TypeError).');
  assert.match(falha('', erro('algo-novo')), /^Não consegui: .*algo-novo/);
});

test('erro do próprio app passa como está, com um ponto só', () => {
  assert.equal(falha('importar', new ErroApp('este arquivo não é uma ficha.')), 'Não consegui importar: este arquivo não é uma ficha.');
  assert.equal(motivo(new ErroApp('Não há mais espaço.')), 'não há mais espaço');
  assert.equal(motivo(new ErroApp('PDF sem texto')), 'PDF sem texto');
});

test('sem internet só quando é mesmo falta de rede', () => {
  comRede(false, () => {
    assert.equal(ehSemInternet(new TypeError('Importing a module script failed.')), true);
    assert.equal(ehSemInternet(erro('deadline-exceeded')), true);
    assert.equal(ehSemInternet(new ErroApp(SEM_ESPACO)), false);
    assert.equal(ehSemInternet(new TypeError('x is not a function')), false); // defeito com o aparelho fora do ar
  });
  comRede(true, () => assert.equal(ehSemInternet(erro('permission-denied')), false));
});

test('desistir não é erro, e falha da nuvem por trás fica quieta', () => {
  assert.ok(ehDesistencia(comNome('AbortError')));
  assert.ok(ehDesistencia(erro('auth/popup-closed-by-user')));
  assert.equal(textoDoInesperado(comNome('AbortError'), true), '');
  assert.equal(textoDoInesperado(erro('unavailable'), false), '');
  assert.match(textoDoInesperado(erro('unavailable'), true), /sem internet/);
  assert.match(textoDoInesperado(new TypeError('x'), false), /^Algo deu errado/);
  assert.match(textoDoInesperado(comNome('QuotaExceededError'), false), /falta espaço/);
});

test('o aviso de erro fica tempo para ler', () => {
  assert.equal(tempoDoAviso('Link copiado', 'sucesso'), 2600);
  assert.equal(tempoDoAviso('Digite um número.', 'erro'), 4500);
  assert.equal(tempoDoAviso('x'.repeat(150), 'erro'), 10500);
  assert.equal(tempoDoAviso('Curto', 'erro', 1), 8000);
});

test('link cortado e arquivo errado têm motivo próprio', async () => {
  await assert.rejects(lerLink('#ficha=2.abc'), (e) => e instanceof ErroApp && /cortado/.test(e.message));
  await assert.rejects(lerLink('#ficha=2.@@@'), (e) => e instanceof ErroApp && /cortado/.test(e.message));
  await assert.rejects(A.importarJSON(new Blob(['{"a":'])), (e) => e instanceof ErroApp && /danificado/.test(e.message));
  await assert.rejects(A.importarJSON(new Blob(['{"a":1}'])), (e) => e instanceof ErroApp && /não é uma ficha/.test(e.message));
});

test('uma ficha danificada não impede o app de abrir, e o texto dela continua guardado', () => {
  const boa = A.adicionarPersonagem({ ...A.carregar(), nome: 'Boa' });
  const ruim = A.adicionarPersonagem({ ...A.carregar(), nome: 'Ruim' });
  localStorage.setItem(A.chavePersonagem(ruim.id), '{"nome":"Ruim","atr":');
  A.definirAtual(ruim.id);
  assert.ok(A.carregar().id !== ruim.id);
  assert.ok(A.listarPersonagens().some((f) => f.id === boa.id));
  assert.deepEqual(A.fichasDanificadas(), [{ id: ruim.id, texto: '{"nome":"Ruim","atr":' }]);
  A.apagarPersonagemLocal(ruim.id);
});

test('toda mensagem de erro tem tradução', () => {
  const ler = (n) => JSON.parse(readFileSync(new URL(`../data/idioma/en-${n}.json`, import.meta.url), 'utf8'));
  const t = criarTradutor({ ...ler('jogo'), ...ler('mestre'), ...ler('interface') }, ler('padroes'));
  const motivos = [...CONHECIDOS.map((x) => x[1]), IMAGEM_RUIM, motivo(new Error('x')), motivo({})];
  const verbos = new Set(['']);
  // Os verbos e os motivos escritos no código: falha('abrir a foto', e), new ErroApp('...').
  for (const arq of readdirSync(new URL('../js/', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.js') && !/^(vendor|lib)/.test(f))) {
    const s = readFileSync(new URL(`../js/${arq}`, import.meta.url), 'utf8');
    for (const [, v] of s.matchAll(/(?:falha|avisarErro)\('([^']*)', /g)) verbos.add(v);
    for (const [, m] of s.matchAll(/new ErroApp\('([^']*)'/g)) motivos.push(motivo(new ErroApp(m)));
  }
  verbos.add('sincronizar').add('sincronizar “Ana”');
  assert.ok(verbos.size > 25 && motivos.length > 40);
  for (const m of motivos) assert.notEqual(t(m), m, m);
  for (const v of verbos) {
    const s = t(`Não consegui${v ? ` ${v}` : ''}: ${SEM_INTERNET}.`);
    assert.ok(s.startsWith('Couldn\'t') && s.endsWith(`${t(SEM_INTERNET)}.`), `${v} → ${s}`);
  }
});
