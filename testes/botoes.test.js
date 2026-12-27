// Botões: só as peças do design system, sinal sempre em desenho e um verbo para cada coisa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const raiz = new URL('../', import.meta.url);
const ler = (f) => readFileSync(new URL(f, raiz), 'utf8');
const arquivos = [...readdirSync(new URL('js/', raiz), { recursive: true }).map((f) => `js/${String(f).replaceAll('\\', '/')}`)
  .filter((f) => f.endsWith('.js') && !/^js\/(lib|vendor)\//.test(f)), 'index.html'];

// Peças comuns (design system, "Botões"). Botão novo usa uma delas.
const PECAS = ['botao', 'icone', 'link', 'tag', 'fechar-x', 'aba', 'opcao-linha'];
// Peças de jogo: números que se rolam, linhas que se abrem e o que é próprio do topo e do mapa. A lista só diminui.
const DE_JOGO = ['topo-retrato', 'topo-nome', 'status-pv', 'status-ca', 'status-rodada', 'fab-dados', 'cor', 'mapa-cor', 'comp-atr', 'dado',
  'foto-personagem', 'lt-mod', 'lt-resist', 'linha-pericia', 'mt-pericia', 'mesa-num', 'nome-ver', 'mesa-magia', 'mesa-conjurar', 'cj-opcao',
  'sv-pista', 'bs-item', 'efeito-regra', 'pip', 'dd-dado', 'pers-abrir', 'm-info', 'mm-card', 'mm-turno', 'termo', 'termo-i'];

const botoes = arquivos.flatMap((onde) => [...ler(onde).matchAll(/<button\b((?:\$\{(?:[^{}]|\{[^{}]*\})*\}|"[^"]*"|[^>"])*)>([\s\S]*?)<\/button>/g)]
  .map(([, atributos, dentro]) => ({ onde, classe: atributos.match(/class="([^"$ ]+)/)?.[1], dentro })));

test('o leitor de botões acha os botões do app', () => {
  assert.ok(botoes.length > 250, `só ${botoes.length}`);
});

test('todo botão é uma peça do design system', () => {
  assert.deepEqual(botoes.filter((b) => b.classe && ![...PECAS, ...DE_JOGO].includes(b.classe)).map((b) => `${b.onde}: ${b.classe}`), []);
});

test('tom de perigo é sempre a classe perigo', () => {
  assert.deepEqual(arquivos.filter((f) => ler(f).includes('perigo-texto')), []);
});

test('sinal de botão é desenho de icones.js, nunca letra ou emoji', () => {
  assert.deepEqual(botoes.filter((b) => /[✕✖⧉🎲🗑↑↓＋‹›]/u.test(b.dentro)).map((b) => `${b.onde}: ${b.dentro.trim().slice(0, 60)}`), []);
});

test('nada que se toca é span ou div fingindo de botão', () => {
  assert.deepEqual(arquivos.filter((f) => /<(?:span|div|li|p)\b[^>]*role="button"/.test(ler(f))), []);
});

test('o botão usa o verbo do vocabulário', () => {
  const trocas = { Apagar: 'Excluir ou Limpar', Remover: 'Excluir ou Tirar de', Guardar: 'Salvar', Mandar: 'Enviar', Nova: '+ Coisa', Novo: '+ Coisa' };
  const permitidos = ['Novo código']; // troca o código, não acrescenta outro
  const achados = botoes.map((b) => ({ ...b, texto: b.dentro.replace(/\$\{ic\([^)]*\)\}/g, '').replace(/^[\s+]+|\s+$/g, '') }))
    .filter((b) => !permitidos.includes(b.texto) && trocas[b.texto.split(' ')[0]]);
  assert.deepEqual(achados.map((b) => `${b.onde}: "${b.texto}" (use ${trocas[b.texto.split(' ')[0]]})`), []);
});

test('o botão que confirma repete o verbo da pergunta', () => {
  // Sem `botao`, confirmar() escreve "Excluir": só serve para pergunta que começa com Excluir.
  const erradas = arquivos.filter((f) => f !== 'js/interface.js').flatMap((onde) => [...ler(onde).matchAll(/confirmar\(\{([\s\S]*?)\}\)/g)]
    .filter(([, x]) => !/\bbotao\b/.test(x) && !/titulo:\s*['"`]Excluir /.test(x)).map(([, x]) => `${onde}: ${x.trim().slice(0, 60)}`));
  assert.deepEqual(erradas, []);
});
