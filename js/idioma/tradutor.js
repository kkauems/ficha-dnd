// Traduz o que aparece na tela: observa a página e troca textos e rótulos, sem mexer nos dados.
// Não toca no que a pessoa digita (caixas de texto) nem no que está marcado com data-sem-traducao.
import { criarTradutor } from './traduzir.js';

const ARQUIVOS = ['interface', 'jogo', 'padroes'];
const ATRIBUTOS = ['placeholder', 'aria-label', 'title', 'alt', 'label'];
const PULAR = 'script, style, textarea, [contenteditable], [data-sem-traducao]';

async function ler(nome) {
  const r = await fetch(new URL(`../../data/idioma/en-${nome}.json`, import.meta.url));
  if (!r.ok) throw new Error(`en-${nome}.json: ${r.status}`);
  return r.json();
}

export async function ligarTraducao() {
  // As descrições do jogo (en-conteudo) são o arquivo grande: sem ele, a tela segue em inglês.
  // Monstros e modo mestre também são opcionais. Nomes de monstro têm a menor prioridade.
  const [tela, jogo, padroes, conteudo, mestre, monstros] = await Promise.all(
    [...ARQUIVOS.map(ler), ...['conteudo', 'mestre', 'monstros'].map((n) => ler(n).catch(() => ({})))]);
  const traduzir = criarTradutor({ ...monstros, ...conteudo, ...jogo, ...mestre, ...tela }, padroes);
  const feitos = new WeakMap(); // nó de texto -> o que escrevemos nele

  const pulado = (el) => !el || el.closest(PULAR);

  function texto(no) {
    if (feitos.get(no) === no.data || pulado(no.parentElement)) return;
    const novo = traduzir(no.data);
    if (novo === no.data) return;
    // <option> sem value usa o texto como valor: guarda o original antes de trocar.
    const op = no.parentElement;
    if (op.tagName === 'OPTION' && !op.hasAttribute('value')) op.setAttribute('value', op.value);
    feitos.set(no, novo);
    no.traducao = { pt: no.data, en: novo }; // ver original.js
    no.data = novo;
  }

  function atributo(el, nome) {
    const atual = el.getAttribute(nome);
    if (!atual || el.closest('[data-sem-traducao]')) return;
    const novo = traduzir(atual);
    if (novo !== atual) el.setAttribute(nome, novo);
  }

  function percorrer(no) {
    if (no.nodeType === Node.TEXT_NODE) return texto(no);
    if (no.nodeType !== Node.ELEMENT_NODE) return;
    ATRIBUTOS.forEach((a) => atributo(no, a));
    no.childNodes.forEach(percorrer);
  }

  const observador = new MutationObserver((mudancas) => {
    for (const m of mudancas) {
      if (m.type === 'characterData') texto(m.target);
      else if (m.type === 'attributes') atributo(m.target, m.attributeName);
      else m.addedNodes.forEach(percorrer);
    }
  });
  const observar = (doc) => observador.observe(doc.documentElement, {
    subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS,
  });
  observar(document);
  // Janelas que o app abre (mapa dos jogadores) também são traduzidas.
  globalThis.traduzirDocumento = (doc) => {
    observar(doc);
    percorrer(doc.head);
    percorrer(doc.body);
  };

  document.documentElement.lang = 'en';
  percorrer(document.head.querySelector('title'));
  percorrer(document.body);
}
