// Registro de ações: cada módulo registra o que faz um botão com data-acao="nome",
// e o clique do app procura aqui antes do switch antigo do app.js (que vai encolhendo).
//   registrar('recuperar-espacos', (alvo, ev) => { ... });

const acoes = new Map();

/** Registra a função de uma ação. Nome repetido é erro de programação. */
export function registrar(nome, fn) {
  if (acoes.has(nome)) throw new Error(`Ação registrada duas vezes: ${nome}`);
  acoes.set(nome, fn);
}

export const temAcao = (nome) => acoes.has(nome);

/** Executa a ação do elemento clicado e devolve o que a função devolver (pode ser uma promessa). */
export function executar(nome, alvo, ev) {
  const fn = acoes.get(nome);
  if (!fn) throw new Error(`Ação não registrada: ${nome}`);
  return fn(alvo, ev);
}
