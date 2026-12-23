// Mundo do modo mestre: NPCs, lugares, facções, missões e ganchos, com busca, filtro e etiquetas que ligam registros.

import { novoUid } from '../regras.js';
import { confirmar, toast } from '../interface.js';
import { $, esc, semAcento, M, acao, editor, desenhos } from './estado.js';
import { TIPOS_MUNDO, salvarCamp, mudou } from './dados.js';
import { emColunasMestre } from './colunas-mestre.js';
import { lateralMestre } from './lateral.js';

let filtroMundo = '';
let buscaMundo = '';

function etiquetasDe(x) {
  return x.etiquetas.split(',').map((t) => t.trim()).filter(Boolean);
}
function listaMundo() {
  const termo = semAcento(buscaMundo).trim();
  const itens = M.camp.mundo.filter((x) => (!filtroMundo || x.tipo === filtroMundo)
    && (!termo || semAcento(`${x.nome} ${x.texto} ${x.etiquetas}`).includes(termo)));
  if (!itens.length) return `<p class="dica">${M.camp.mundo.length ? 'Nada encontrado.' : 'Guarde aqui o que o grupo já conheceu e o que você está preparando.'}</p>`;
  return itens.map((x) => {
    const tipo = TIPOS_MUNDO.find(([k]) => k === x.tipo);
    const tags = etiquetasDe(x);
    const ligados = M.camp.mundo.filter((o) => o.uid !== x.uid && o.nome.trim() && (tags.some((t) => semAcento(o.nome) === semAcento(t)) || etiquetasDe(o).some((t) => semAcento(t) === semAcento(x.nome))));
    return `
    <section class="cartao m-reg ${x.tipo === 'missao' && x.feita ? 'jogada' : ''}">
      <details data-chave="mun:${x.uid}" ${M.abertas.has(x.uid) ? 'open' : ''}>
        <summary><span class="m-tipo">${tipo[1]}</span><b>${esc(x.nome || 'Sem nome')}</b>${x.tipo === 'missao' && x.feita ? '<small>concluída</small>' : ''}</summary>
        <div class="grade-2">
          <label class="campo"><span>Nome</span><input data-m-mundo="${x.uid}" data-k="nome" value="${esc(x.nome)}" autocomplete="off"></label>
          <label class="campo"><span>Tipo</span><select data-m-mundo="${x.uid}" data-k="tipo">${TIPOS_MUNDO.map(([k, n]) => `<option value="${k}" ${k === x.tipo ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        </div>
        <label class="campo m-espaco"><span>Anotações</span><textarea data-m-mundo="${x.uid}" data-k="texto" rows="3">${esc(x.texto)}</textarea></label>
        <label class="campo m-espaco"><span>Etiquetas (separadas por vírgula; o nome de outro registro liga os dois)</span><input data-m-mundo="${x.uid}" data-k="etiquetas" value="${esc(x.etiquetas)}" autocomplete="off"></label>
        ${x.tipo === 'missao' ? `<label class="linha-check m-espaco"><input type="checkbox" data-m-mundo="${x.uid}" ${x.feita ? 'checked' : ''}> Missão concluída</label>` : ''}
        <button type="button" class="link perigo-texto m-espaco" data-m="excluir-mundo" data-uid="${x.uid}">Excluir</button>
      </details>
      ${tags.length || ligados.length ? `<div class="tags m-tags">${tags.map((t) => `<button type="button" class="tag todas" data-m="etiqueta" data-id="${esc(t)}">${esc(t)}</button>`).join('')}${ligados.filter((o) => !tags.some((t) => semAcento(t) === semAcento(o.nome))).map((o) => `<button type="button" class="tag todas m-ligado" data-m="etiqueta" data-id="${esc(o.nome)}">↔ ${esc(o.nome)}</button>`).join('')}</div>` : ''}
    </section>`;
  }).join('');
}

function abaMundo() {
  return `
    <section class="cartao">
      <h2>Mundo <small>${M.camp.mundo.length}</small></h2>
      <div class="tags">${TIPOS_MUNDO.map(([k, , plural]) => `<button type="button" class="tag todas" data-m="filtro-mundo" data-id="${k}" aria-pressed="${filtroMundo === k}">${plural} ${M.camp.mundo.filter((x) => x.tipo === k).length || ''}</button>`).join('')}</div>
      <div class="m-busca-linha m-espaco">
        <input id="m-busca-mundo" type="search" value="${esc(buscaMundo)}" placeholder="Buscar em nomes, anotações e etiquetas" autocomplete="off">
        ${buscaMundo ? '<button type="button" class="link" data-m="limpar-busca">Limpar</button>' : ''}
      </div>
      <button type="button" class="botao largo destaque" data-m="novo-mundo">+ ${filtroMundo ? TIPOS_MUNDO.find(([k]) => k === filtroMundo)[1] : 'Registro'}</button>
    </section>
    <div id="m-lista-mundo" class="m-lista">${listaMundo()}</div>`;
}

desenhos.mundo = abaMundo;
/** Para a busca geral abrir um registro que o filtro da aba esconderia. */
export function limparFiltroMundo() { filtroMundo = ''; buscaMundo = ''; }
/** Guarda no Mundo algo tirado das Tabelas. */
export function guardarNoMundo(nome, texto, etiquetas, tipo = 'gancho') {
  M.camp.mundo.unshift({ uid: novoUid(), tipo, nome, texto, etiquetas, feita: false });
  mudou();
  toast('Guardado no Mundo', 'sucesso');
}

acao('filtro-mundo', (alvo) => {
  filtroMundo = filtroMundo === alvo.dataset.id ? '' : alvo.dataset.id;
  M.ctx.render();
});
acao('etiqueta', (alvo) => {
  buscaMundo = alvo.dataset.id;
  M.ctx.render();
});
acao('limpar-busca', () => {
  buscaMundo = '';
  M.ctx.render();
});
acao('novo-mundo', () => {
  const x = { uid: novoUid(), tipo: filtroMundo || 'npc', nome: '', texto: '', etiquetas: '', feita: false };
  M.camp.mundo.unshift(x);
  M.abertas.add(x.uid);
  buscaMundo = '';
  mudou();
  setTimeout(() => $(`[data-m-mundo="${x.uid}"][data-k="nome"]`)?.focus(), 50);
});
acao('excluir-mundo', async (alvo, uid) => {
  const x = M.camp.mundo.find((m) => m.uid === uid);
  const ok = await confirmar({ titulo: `Excluir ${x?.nome || 'este registro'}?`, texto: 'Ele sai do mundo da campanha.' });
  if (!ok) return;
  M.camp.mundo = M.camp.mundo.filter((m) => m.uid !== uid);
  mudou();
});

editor((el, ev) => {
  if (!el.dataset?.mMundo) return false;
  const x = M.camp.mundo.find((m) => m.uid === el.dataset.mMundo);
  if (!x) return true;
  if (el.type === 'checkbox') x.feita = el.checked; else x[el.dataset.k] = el.value;
  salvarCamp();
  if (ev.type === 'change' && (el.dataset.k !== 'texto')) M.ctx.render();
  return true;
});
editor((el, ev) => {
  if (el.id !== 'm-busca-mundo') return false;
  if (ev?.type === 'change') return true; // ao sair do campo: redesenhar aqui perderia o toque num resultado
  buscaMundo = el.value;
  const lista = $('#m-lista-mundo');
  if (lista) { lista.innerHTML = listaMundo(); lateralMestre(lista.closest('main'), lista, false); emColunasMestre(lista); }
  return true;
});
