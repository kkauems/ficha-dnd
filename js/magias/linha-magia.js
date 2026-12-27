// Uma magia na aba Magias: a linha (Prep. e conjurar) e o detalhe, com o texto da magia, os campos e o fim.
import { ic } from '../icones.js';
import { ficha } from '../nucleo/estado.js';
import { srdDaMagia } from '../nucleo/catalogo.js';
import { $$, esc } from '../nucleo/utilidades.js';
import { setasDeOrdem } from '../nucleo/botoes.js';
import { nomeClasse } from '../nucleo/calculos.js';
import { campo, texto, selecao } from '../nucleo/campos.js';
import { linha, juntar, maisCampos, fimDetalhe, excluirDaLista } from '../nucleo/linha.js';
import { seloProprio } from '../proprio/marcas.js';
import { etiquetaPorId, chipEtiqueta } from './etiquetas.js';
import { linkMagia } from './seletor.js';
import { podeConjurar } from './conjurar.js';
import { ataqueDeMagia } from './ataques-prontos.js';
import { descricoesSRD, carregarDescricoes, textoDaMagia, textoRico } from './descricao.js';

const NIVEIS_MAGIA = [['0', 'Truque'], ...Array.from({ length: 9 }, (_, i) => [String(i + 1), `${i + 1}º nível`])];

// ---------- o texto da magia, lido só quando o detalhe abre ----------

const abertas = new Set(); // uid das que já abriram: elas são redesenhadas com o texto pronto

function htmlTexto(s) {
  const info = textoDaMagia(s);
  if (!info) return '<p class="dica">Sem descrição. Use o link de busca.</p>';
  return `${textoRico(info.d)}${info.h?.length ? `<h4>Em níveis superiores</h4>${textoRico(info.h)}` : ''}${info.m ? `<p class="dica">Material: ${esc(info.m)}</p>` : ''}
    ${s.resumo ? `<p class="dica">Resumo próprio (${esc(s.fonte || 'Livro do Jogador')}); o texto completo está no livro.</p>` : ''}`;
}
const pronta = (s) => Boolean(s.texto || s.resumo || s.livro || descricoesSRD);

function lerTexto(m, s) {
  if (!s) return m.nome ? '<p class="dica">Magia digitada por você.</p>' : '';
  return `<div class="magia-texto" data-texto-magia="${esc(s.id)}">${abertas.has(m.uid) && pronta(s) ? htmlTexto(s) : '<p class="dica">Carregando descrição…</p>'}</div>`;
}

document.addEventListener('toggle', async (ev) => {
  const chave = ev.target.dataset?.chave;
  if (!ev.target.open || !chave?.startsWith('magia-')) return;
  abertas.add(chave.slice(6));
  const vazias = $$('[data-texto-magia]', ev.target);
  if (!vazias.length) return;
  try { await carregarDescricoes(); } catch { /* sem internet: fica o aviso */ }
  // A tela pode ter sido redesenhada no meio: procura de novo.
  for (const x of $$('details[open] [data-texto-magia]')) x.innerHTML = htmlTexto(srdDaMagia({ srd: x.dataset.textoMagia }));
}, true);

// ---------- a linha ----------

export function linhaMagia(m, i, { sempreProntas }) {
  const s = srdDaMagia(m);
  const c = `magia.lista.${i}`;
  const nome = m.nome || 'Magia sem nome';
  const etiquetas = (m.tags || []).map(etiquetaPorId).filter(Boolean);
  const opcoesClasse = [...ficha.classes.filter((x) => x.conj !== 'nenhuma' || x.uid === m.classeUid).map((x) => [x.uid, nomeClasse(x)]), ['', 'Sem classe']];
  const daEtiqueta = ficha.etiquetas.map((e) => chipEtiqueta(e, `data-acao="etiqueta-magia" data-i="${i}" data-tag="${e.id}" aria-pressed="${(m.tags || []).includes(e.id)}"`)).join('');
  const nosAtaques = s && ficha.ataques.some((a) => a.origem === `magia:${s.id}`);
  const dados = s ? [['Tempo', s.tempo], ['Alcance', s.alcance], ['Componentes', s.comp], ['Duração', s.duracao]].filter(([, v]) => v) : [];
  return linha({
    chave: `magia-${m.uid}`, nome: esc(nome), digitado: Boolean(m.nome) && !s,
    apoio: juntar(...(s ? [esc(s.escola), esc(s.tempo), s.conc ? 'concentração' : '', s.ritual ? 'ritual' : ''] : [esc((m.notas || '').split('\n')[0])])),
    acoes: `
      ${Number(m.nivel) > 0 && !sempreProntas ? `<label class="marcador prep"><input type="checkbox" data-campo="${c}.preparada" data-tipo="bool" aria-label="Preparada: ${esc(nome)}" ${m.preparada ? 'checked' : ''}><small>Prep.</small></label>` : ''}
      ${podeConjurar(m) ? `<button type="button" class="icone" data-acao="conjurar" data-i="${i}" aria-label="Conjurar ${esc(nome)}" title="Conjurar">${ic('brilho')}</button>` : ''}`.trim(),
    corpo: `
      ${etiquetas.length || s?.proprio ? `<p class="selos">${s?.proprio ? seloProprio('Própria') : ''}${etiquetas.map((e) => chipEtiqueta(e)).join('')}</p>` : ''}
      ${dados.length ? `<dl class="im-dados">${dados.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
      ${lerTexto(m, s)}
      ${texto(`${c}.notas`, 'Suas notas', 2)}
      ${maisCampos(`mais-magia-${m.uid}`, 'Editar magia', `
        ${campo(`${c}.nome`, { rotulo: 'Nome', rerender: true })}
        <div class="grade-2">
          ${selecao(`${c}.nivel`, NIVEIS_MAGIA, { rotulo: 'Nível', rerender: true })}
          ${selecao(`${c}.classeUid`, opcoesClasse, { rotulo: 'Classe', rerender: true })}
        </div>
        <div class="campo"><span>Etiquetas</span><div class="tags seletor">${daEtiqueta || '<small class="dica">Crie etiquetas no cartão Etiquetas, nesta página.</small>'}</div></div>`, !m.nome)}
      ${fimDetalhe(`
        ${s && ataqueDeMagia(s.id) && !nosAtaques ? `<button type="button" class="link" data-acao="es-magia-info" data-id="${s.id}">Pôr nos ataques</button>` : ''}
        ${m.nome && !s?.proprio ? `<a href="${esc(linkMagia(m.nome, m.nomeEn))}" target="_blank" rel="noopener">Buscar em português ↗</a>` : ''}
        <button type="button" class="link" data-acao="ocultar-magia" data-i="${i}">${m.oculta ? 'Mostrar' : 'Ocultar'}</button>`, excluirDaLista('magia.lista', i, 'Excluir magia'))}`,
  });
}

/** No modo Organizar a linha não abre: só muda de lugar e aparece ou não na lista. */
export const linhaDeOrdem = (m, i, primeiro, ultimo) => `
  <li class="linha-ordem ${m.oculta ? 'apagada' : ''}"><b class="linha-nome">${esc(m.nome || 'Magia sem nome')}</b>
    <div class="controles-ordem">
      ${setasDeOrdem([`data-acao="mover-magia" data-i="${i}" data-dir="-1"`, `Subir ${m.nome}`, primeiro], [`data-acao="mover-magia" data-i="${i}" data-dir="1"`, `Descer ${m.nome}`, ultimo])}
      <button type="button" class="icone" data-acao="ocultar-magia" data-i="${i}" aria-label="${m.oculta ? 'Mostrar magia' : 'Ocultar magia'}" aria-pressed="${Boolean(m.oculta)}">${ic(m.oculta ? 'olho-fechado' : 'olho')}</button>
    </div></li>`;
