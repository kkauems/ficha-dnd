// Editor de um conteúdo próprio. Salva sozinho enquanto a pessoa escreve; não há botão de salvar.
// O rascunho guarda o que foi digitado; o que vai para o acervo é a versão limpa por normalizarConteudo().
import { toast, confirmar } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, $$, gravarCaminho, lerCaminho } from '../nucleo/utilidades.js';
import { ajustarAltura } from '../nucleo/campos.js';
import { categoriaPorId, iguais, nomeConteudo, normalizarConteudo, novoConteudo, novoIdProprio } from './formato.js';
import { excluirProprios, guardarProprio, guardarProprios, proprioPorId } from './acervo.js';
import { emprestar } from './catalogo.js';
import { FORMULARIOS } from './formularios.js';
import { desenharJanela, focarPrimeiro, irParaTela, registrarTela, telaAtual } from './janela.js';
import { atualizarFichas } from './uso.js';

let E = null; // { x: rascunho, antes: como estava ao abrir (null se é novo), mexeu, daLista }
let espera = null;

function abrir(x, antes) {
  const daLista = telaAtual() !== '';
  E = { x: structuredClone(x), antes, mexeu: false, daLista };
  mostrar(antes);
}

/** Mostra um rascunho lido de um arquivo. Só é guardado se a pessoa confirmar; fechar descarta. */
export function conferirRascunho(x, { botao, confirmar: aoConfirmar, sub, extra }) {
  E = { x: structuredClone(x), antes: null, mexeu: false, daLista: false, conferir: { botao, aoConfirmar, sub, extra } };
  mostrar(true);
}

function mostrar(antes) {
  irParaTela('editor');
  for (const t of $$('#pp-corpo textarea')) ajustarAltura(t);
  if (!antes) focarPrimeiro();
}

function gravar() {
  clearTimeout(espera);
  if (!E?.mexeu || E.conferir) return;
  E.mexeu = false;
  const erro = guardarProprio(E.x);
  if (erro) toast(erro, 'erro', { duracao: 7000 });
}
function mudou() {
  E.mexeu = true;
  clearTimeout(espera);
  espera = setTimeout(gravar, 400);
}

/** Ao sair do editor, o que mudou vai para as fichas que usam este conteúdo. */
function sair() {
  if (!E) return;
  if (E.conferir) { E = null; return; }
  gravar();
  const { antes, x } = E;
  E = null;
  const depois = proprioPorId(x.id);
  if (!antes || !depois || iguais(antes, depois)) return;
  const n = atualizarFichas(antes, depois);
  if (n) toast(`${nomeConteudo(depois)} atualizado em ${n} ficha${n > 1 ? 's' : ''}`, 'info');
}

registrarTela('editor', {
  titulo: () => (E.antes || E.x.nome ? nomeConteudo(E.x) : categoriaPorId(E.x.categoria).nova),
  sub: () => (E.conferir ? E.conferir.sub || 'A leitura do arquivo pode errar: confira e corrija antes de guardar.' : 'Salva sozinho enquanto você escreve.'),
  corpo: () => `
    ${FORMULARIOS[E.x.categoria](E.x)}
    ${E.conferir ? '' : `<div class="pp-fim">
      <button type="button" class="link" data-acao="pp-duplicar">Duplicar</button>
      <button type="button" class="link perigo" data-acao="pp-excluir">Excluir</button>
    </div>`}`,
  rodape: () => `${E.conferir?.extra ? `<button type="button" class="botao" data-acao="pp-concluir-extra">${E.conferir.extra.botao}</button>` : ''}<button type="button" class="botao destaque" data-acao="pp-concluir">${E.conferir ? E.conferir.botao : 'Concluir'}</button>`,
  aoSair: sair,
});

// ---------- campos ----------

const vazioConj = () => ({ atr: 'int', cd: null, acerto: null, nivel: 0, nota: '', aVontade: [], porDia: [], espacos: [] });

/** Avisa, embaixo do campo, que o dano escrito não dá para rolar. */
function avisarDado(el, invalido) {
  el.toggleAttribute('aria-invalid', invalido);
  const caixa = el.closest('.campo');
  $('.pp-erro', caixa)?.remove();
  if (invalido) caixa.insertAdjacentHTML('beforeend', '<small class="pp-erro" role="alert">Use dados e números, como 2d6+3.</small>');
}

function aoDigitar(ev) {
  const el = ev.target;
  const caminho = el.dataset?.pp;
  if (!E || !caminho || !el.closest('#pp-corpo')) return;
  const fim = ev.type === 'change';
  if (caminho === 'conjura') {
    if (!fim) return;
    E.x.conj = el.checked ? vazioConj() : null;
  } else gravarCaminho(E.x, caminho, el.type === 'checkbox' ? el.checked : el.type === 'number' && el.value === '' ? null : el.value);
  mudou();
  if (!fim) { if (caminho === 'nome') $('#pp-titulo').textContent = nomeConteudo({ ...E.x, nome: el.value.trim() }); return; }
  // Ao terminar o campo, ele mostra o valor que ficou (número no limite, dado reconhecido).
  if (el.type !== 'checkbox' && el.tagName === 'INPUT') {
    const limpo = lerCaminho(normalizarConteudo(E.x), caminho);
    const invalido = 'ppDado' in el.dataset && el.value.trim() !== '' && limpo === '' && !/^[+-]?0+$/.test(el.value.trim());
    if ('ppDado' in el.dataset) avisarDado(el, invalido);
    if (!invalido && el.value !== '') { el.value = limpo ?? ''; gravarCaminho(E.x, caminho, limpo); }
  }
  if ('ppRedesenha' in el.dataset) desenharJanela({ manter: true });
}
document.addEventListener('input', aoDigitar);
document.addEventListener('change', aoDigitar);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') gravar(); });
globalThis.window?.addEventListener('pagehide', gravar);

registrar('pp-etiqueta', (alvo) => {
  const { caminho, valor } = alvo.dataset;
  const lista = new Set(lerCaminho(E.x, caminho));
  if (!lista.delete(valor)) lista.add(valor);
  gravarCaminho(E.x, caminho, [...lista]);
  alvo.setAttribute('aria-pressed', String(lista.has(valor)));
  mudou();
});
/** Um bloco novo (traço, ação) já com os campos do molde: sai do filtro com os valores padrão. */
function blocoNovo(caminho) {
  return normalizarConteudo({ ...E.x, [caminho]: [{}] })[caminho][0];
}
registrar('pp-mais', (alvo) => {
  const { caminho } = alvo.dataset;
  const lista = lerCaminho(E.x, caminho);
  if (lista.length >= 30) return toast('O limite é de 30 por lista.', 'aviso');
  lista.push(blocoNovo(caminho));
  mudou();
  desenharJanela({ manter: true });
  $(`[data-pp="${caminho}.${lista.length - 1}.n"]`)?.focus();
});
registrar('pp-tirar', (alvo) => {
  const { caminho, i } = alvo.dataset;
  const [tirado] = lerCaminho(E.x, caminho).splice(Number(i), 1);
  mudou();
  desenharJanela({ manter: true });
  if (!tirado.n.trim() && !tirado.d.trim()) return;
  const id = E.x.id;
  toast(`${tirado.n || 'Item'} excluído`, 'sucesso', { acao: { texto: 'Desfazer', aoClicar: () => {
    if (E?.x.id !== id) return;
    lerCaminho(E.x, caminho).splice(Number(i), 0, tirado);
    mudou();
    desenharJanela({ manter: true });
  } } });
});

// ---------- criar, duplicar, excluir ----------

registrar('proprio-criar', (alvo) => {
  const x = novoConteudo(alvo.dataset.cat);
  if (alvo.dataset.tipo) x.tipo = alvo.dataset.tipo;
  abrir(x, null);
});
registrar('proprio-editar', (alvo) => {
  const x = proprioPorId(alvo.dataset.id);
  if (!x) return toast('Este conteúdo veio com a ficha. Guarde no seu conteúdo para poder editar.', 'aviso', { acao: { texto: 'Ver', aoClicar: () => irParaTela('lista') } });
  abrir(x, x);
});
function concluir(extra) {
  if (E?.conferir) {
    const aoConfirmar = extra === true ? E.conferir.extra.confirmar : E.conferir.aoConfirmar;
    const x = normalizarConteudo(E.x);
    $('#proprio').close();
    return aoConfirmar(x);
  }
  const daLista = E?.daLista;
  if (daLista) irParaTela('lista'); else $('#proprio').close();
}
registrar('pp-concluir', () => concluir());
registrar('pp-concluir-extra', () => concluir(true));
registrar('pp-duplicar', () => {
  E.mexeu = true;
  gravar();
  const x = { ...normalizarConteudo(E.x), id: novoIdProprio(), nome: `${nomeConteudo(E.x)} (cópia)`, autor: '', pacote: '' };
  const { daLista } = E;
  const erro = guardarProprio(x);
  if (erro) return toast(erro, 'erro');
  sair();
  abrir(proprioPorId(x.id), proprioPorId(x.id));
  E.daLista = daLista;
  toast(`${x.nome} criado`, 'sucesso');
});
registrar('pp-excluir', async () => {
  gravar();
  const x = proprioPorId(E.x.id);
  const { daLista } = E;
  if (x) {
    const ok = await confirmar({ titulo: `Excluir “${nomeConteudo(x)}”?`, texto: 'Sai do seu conteúdo e das listas. As fichas que já usam continuam com uma cópia.' });
    if (!ok || !E) return;
    salvarAgora(ficha); // a ficha aberta guarda a cópia antes de o original sair
    excluirProprios([x.id]);
    emprestar('ficha', ficha.proprio);
  }
  E = null;
  if (daLista) irParaTela('lista'); else $('#proprio').close();
  desenhar();
  if (x) toast(`${nomeConteudo(x)} excluído`, 'sucesso', { acao: { texto: 'Desfazer', aoClicar: () => { guardarProprios([x]); desenhar(); if (telaAtual() === 'lista') desenharJanela(); } } });
});
