// Descrição das magias: texto traduzido do SRD (carregado sob demanda), dados e botões da janela.
import { carregarDados } from '../dados/carregar.js';
import { ic } from '../icones.js';
import { idiomaAtual } from '../idioma/preferencia.js';
import { ficha } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { MAGIAS } from '../nucleo/catalogo.js';
import { $, esc } from '../nucleo/utilidades.js';
import { linkMagia } from './seletor.js';
import { podeConjurar } from './conjurar.js';
import { ataqueDeMagia } from './ataques-prontos.js';
import { falha, ehSemInternet } from '../nucleo/erros.js';

export let descricoesSRD = null;

/** Carrega (uma vez) as descrições do SRD no idioma da tela (o inglês é o texto original). */
export async function carregarDescricoes() {
  descricoesSRD ||= await carregarDados(idiomaAtual() === 'en' ? 'idioma/en-magias-srd' : 'descricoes-pt');
  return descricoesSRD;
}

/** Texto da magia: { d: linhas, h: em níveis superiores, m: material }. As próprias trazem o texto; as dos livros, o resumo; o SRD, só depois de carregado. */
export const textoDaMagia = (s) => s?.texto || (s?.resumo ? { d: [s.resumo] } : null) || (s && !s.livro ? descricoesSRD?.[s.id] : null) || null;

// Formatação simples das descrições: **negrito**, listas (- ), tabelas (| a | b |) e títulos (#####).
function realcar(t) {
  return esc(t).replace(/\*\*\*(.+?)\*\*\*/g, '<b>$1</b>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
}

export function textoRico(linhas) {
  const html = [];
  let i = 0;
  while (i < linhas.length) {
    const l = linhas[i];
    if (l.startsWith('|')) {
      const linhasTab = [];
      while (i < linhas.length && linhas[i].startsWith('|')) linhasTab.push(linhas[i++]);
      const celulas = (x) => x.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const [cab, ...resto] = linhasTab;
      const corpo = resto.filter((x) => !/^\|[\s|:-]+\|$/.test(x));
      html.push(`<div class="im-tabela"><table><thead><tr>${celulas(cab).map((c) => `<th>${realcar(c)}</th>`).join('')}</tr></thead><tbody>${corpo.map((x) => `<tr>${celulas(x).map((c) => `<td>${realcar(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else if (l.startsWith('- ')) {
      const itens = [];
      while (i < linhas.length && linhas[i].startsWith('- ')) itens.push(linhas[i++].slice(2));
      html.push(`<ul>${itens.map((x) => `<li>${realcar(x)}</li>`).join('')}</ul>`);
    } else {
      i++;
      if (!l.trim()) continue;
      const tit = l.match(/^#+\s*(.+)$/);
      html.push(tit ? `<h4>${realcar(tit[1])}</h4>` : `<p>${realcar(l)}</p>`);
    }
  }
  return html.join('');
}

export async function abrirInfoMagia(s, minha) {
  const dlg = $('#info-magia');
  const nome = s?.nome || minha?.nome || 'Magia';
  $('#im-titulo').textContent = nome;
  const nivel = s ? (s.nivel === 0 ? `Truque de ${s.escola.toLowerCase()}` : `${s.nivel}º nível, ${s.escola.toLowerCase()}`) : '';
  const meta = s ? [
    ['Tempo', s.tempo], ['Alcance', s.alcance], ['Componentes', s.comp], ['Duração', s.duracao],
  ].filter(([, v]) => v) : [];
  const tags = s ? [s.conc ? 'Concentração' : '', s.ritual ? 'Ritual' : ''].filter(Boolean) : [];
  const d = s && ataqueDeMagia(s.id);
  $('#im-meta').innerHTML = `
    ${nivel ? `<p class="dica">${esc(nivel)}${tags.length ? ` · ${tags.join(' · ')}` : ''}${s.proprio ? ' · Magia própria' : ''}</p>` : ''}
    ${meta.length ? `<dl class="im-dados">${meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
    ${minha?.notas?.trim() ? `<p class="im-notas"><b>Suas notas:</b> ${esc(minha.notas.trim())}</p>` : ''}`;
  const iMinha = minha ? ficha.magia.lista.indexOf(minha) : -1;
  $('#im-acoes').innerHTML = `
    ${iMinha >= 0 && podeConjurar(minha) ? `<button type="button" class="botao destaque" data-acao="conjurar" data-i="${iMinha}">${ic('brilho')} Conjurar</button>` : ''}
    ${d ? `<button type="button" class="botao destaque" data-acao="es-magia-info" data-id="${s.id}" ${ficha.ataques.some((a) => a.origem === `magia:${s.id}`) ? 'disabled' : ''}>${ficha.ataques.some((a) => a.origem === `magia:${s.id}`) ? '✓ Já está nos ataques' : '+ Pôr nos ataques'}</button>` : ''}
    ${s?.proprio ? '' : `<a class="botao" href="${esc(linkMagia(nome, s?.en || minha?.nomeEn || ''))}" target="_blank" rel="noopener">Buscar em português ↗</a>`}`;
  const texto = $('#im-texto');
  if (s?.resumo) {
    texto.innerHTML = `<p>${esc(s.resumo)}</p><p class="dica im-fonte">Resumo próprio (${esc(s.fonte || 'Livro do Jogador')}); o texto completo está no livro. Use o botão de busca para ler a descrição.</p>`;
  } else if (!s || s.livro) {
    texto.innerHTML = `<p class="dica">${s?.livro ? 'Esta magia é do Livro do Jogador e não está no SRD gratuito, então o texto não vem no app.' : 'Magia digitada por você.'} Use o botão de busca para ler a descrição.</p>`;
  } else {
    texto.innerHTML = '<p class="dica">Carregando descrição…</p>';
  }
  if (!dlg.open) dlg.showModal();
  if (!s || s.livro || s.resumo) return;
  try {
    if (!s.texto) await carregarDescricoes();
    const info = textoDaMagia(s);
    if (!info) throw new Error('sem texto');
    texto.innerHTML = `
      ${textoRico(info.d) || '<p class="dica">Sem descrição.</p>'}
      ${info.h?.length ? `<h3>Em níveis superiores</h3>${textoRico(info.h)}` : ''}
      ${info.m ? `<p class="dica">Material: ${esc(info.m)}</p>` : ''}
      ${s.proprio ? '' : `<p class="dica im-fonte">${idiomaAtual() === 'en'
    ? 'Text from the SRD 5.1 by Wizards of the Coast LLC, licensed under CC-BY-4.0.'
    : 'Tradução livre do SRD 5.1 (licença CC-BY-4.0). Os nomes seguem a tradução oficial; o texto pode diferir do livro.'}</p>`}`;
  } catch (e) {
    texto.innerHTML = `<p class="dica erro">${ehSemInternet(e) ? esc(falha('carregar a descrição', e)) : 'Não consegui carregar a descrição. Use o botão de busca.'}</p>`;
  }
}

// ---------- ações ----------

registrar('info-magia', (alvo) => {
  const m = ficha.magia.lista[Number(alvo.dataset.i)];
  if (!m) return;
  return abrirInfoMagia(MAGIAS.find((x) => x.id === m.srd), m);
});
registrar('info-srd', (alvo) => abrirInfoMagia(MAGIAS.find((x) => x.id === alvo.dataset.id), null));
