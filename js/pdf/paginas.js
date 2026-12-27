// Cabe o HTML do PDF em páginas A4: leva o texto que não cabe para a continuação
// e reparte listas longas (continuação, descrição das magias) em páginas de duas colunas.
import { ficha } from '../nucleo/estado.js';
import { $, $$, esc } from '../nucleo/utilidades.js';
import { srdDaMagia } from '../nucleo/catalogo.js';
import { notasBaseMagia } from '../magias/seletor.js';
import { textoDaMagia, textoRico } from '../magias/descricao.js';

const ALTURA_A4 = 1103; // 780 px de largura na proporção do A4

/**
 * Faz cada página caber no A4: tira da coluna mais alta o texto de uma caixa e o leva
 * inteiro para a página de continuação; na caixa fica só "Texto completo na pág. X".
 * Prefere a menor caixa que resolve sozinha, para mexer no mínimo. Devolve [{ k, titulo, html }].
 */
export function ajustarPaginas(area) {
  const continuacao = [];
  for (const pagina of $$('.im-pagina', area)) {
    pagina.classList.add('medindo');
    for (let guarda = 0; guarda < 30 && pagina.scrollHeight > ALTURA_A4 + 1; guarda++) {
      const excesso = pagina.scrollHeight - ALTURA_A4;
      const colunas = $$('.pd-col', pagina);
      if (!colunas.length) break;
      const alta = colunas.reduce((a, b) => (b.offsetHeight > a.offsetHeight ? b : a));
      const blocos = $$('[data-cortavel]:not([data-movido])', alta)
        // .pd-movel marca a parte que sai (no Equipamento, as moedas ficam na caixa).
        .map((b) => ({ b, c: $('.pd-movel', b) || $('.pd-bloco-c', b) }))
        .filter(({ c }) => c && c.offsetHeight > 45 && c.textContent.trim());
      if (!blocos.length) break;
      // Caixas .pd-fica (a tabela de ataques) só saem se tirar as outras não bastar.
      const outras = blocos.filter(({ b }) => !b.classList.contains('pd-fica'));
      if (outras.length) blocos.splice(0, blocos.length, ...outras);
      const resolve = blocos.filter(({ c }) => c.offsetHeight - 30 >= excesso);
      const { b, c } = resolve.length
        ? resolve.reduce((x, y) => (y.c.offsetHeight < x.c.offsetHeight ? y : x))
        : blocos.reduce((x, y) => (y.c.offsetHeight > x.c.offsetHeight ? y : x));
      const k = String(continuacao.length);
      b.dataset.movido = k;
      continuacao.push({ k, titulo: b.dataset.cortavel, html: htmlContinuacao(c) });
      c.innerHTML = `<p class="pd-continua">Texto completo na <b data-cont-ref="${k}">continuação</b></p>`;
    }
    pagina.classList.remove('medindo');
  }
  return continuacao;
}

/** O texto inteiro de uma caixa, em parágrafos que podem ser divididos entre colunas. */
function htmlContinuacao(c) {
  const filhos = [...c.children].filter((x) => !x.classList.contains('pd-livre'));
  const so = filhos.length === 1 && filhos[0].classList.contains('pd-texto') ? filhos[0] : null;
  if (so) return so.textContent.split('\n').map((l) => (l.trim() ? `<p>${esc(l)}</p>` : '<p class="pd-vazio">&nbsp;</p>')).join('');
  const copia = c.cloneNode(true);
  for (const x of $$('.pd-livre', copia)) x.remove();
  for (const x of $$('.pd-texto', copia)) x.style.minHeight = '0';
  return `<div class="pd-cont-livre">${copia.innerHTML}</div>`;
}

/**
 * Cria páginas A4 de duas colunas com os itens (HTML). Item que não cabe vai para a
 * próxima coluna; item maior que uma coluna é dividido pelos filhos (parágrafos, tabelas).
 */
export function paginar(area, titulo, itens) {
  let pagina;
  let cols;
  let c;
  const nova = () => {
    pagina = document.createElement('div');
    pagina.className = 'im-pagina pd-extra';
    pagina.innerHTML = `<header class="pd-extra-cab"><b>${esc(ficha.nome || '')}</b><span>${esc(titulo)}</span></header><div class="pd-extra-cols"><div class="pd-extra-col"></div><div class="pd-extra-col"></div></div>`;
    area.appendChild(pagina);
    cols = $$('.pd-extra-col', pagina);
    c = 0;
  };
  const cabe = () => pagina.scrollHeight <= ALTURA_A4 + 1;
  const avancar = () => { if (c === 0) c = 1; else nova(); };
  nova();
  for (const html of itens) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html.trim();
    let el = tpl.content.firstElementChild;
    for (let guarda = 0; el && guarda < 200; guarda++) {
      cols[c].appendChild(el);
      if (cabe()) break;
      el.remove();
      if (cols[c].children.length) { avancar(); continue; }
      // Coluna vazia e o item ainda não cabe: divide pelos filhos.
      const filhos = [...el.children];
      const parte = el.cloneNode(false);
      cols[c].appendChild(parte);
      for (const f of filhos) {
        parte.appendChild(f);
        if (!cabe()) { f.remove(); break; }
      }
      if (!parte.children.length) { parte.appendChild(filhos[0]); } // nem um filho cabe: vai assim mesmo
      const resto = el.cloneNode(false);
      resto.classList.add('pd-segue');
      for (const f of filhos) if (!parte.contains(f)) resto.appendChild(f);
      if (!resto.children.length) break;
      el = resto;
      avancar();
    }
  }
  if (!cols[0].children.length) pagina.remove();
}

/** Uma seção por magia da lista, na ordem de nível e nome. */
export function itensDescricaoMagias() {
  const lista = ficha.magia.lista
    .filter((m) => (m.nome || '').trim())
    .map((m) => ({ m, s: srdDaMagia(m) }))
    .sort((a, b) => (Number(a.m.nivel) - Number(b.m.nivel)) || a.m.nome.localeCompare(b.m.nome));
  const vistos = new Set();
  return lista.filter(({ m }) => {
    const k = m.nome.trim().toLowerCase();
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  }).map(({ m, s }) => {
    const nivel = Number(m.nivel) || 0;
    const tipo = s ? (s.nivel === 0 ? `Truque de ${s.escola.toLowerCase()}` : `${s.nivel}º nível, ${s.escola.toLowerCase()}`) : (nivel ? `${nivel}º nível` : 'Truque');
    const tags = s ? [s.conc ? 'concentração' : '', s.ritual ? 'ritual' : ''].filter(Boolean).join(', ') : '';
    const meta = s ? [['Tempo', s.tempo], ['Alcance', s.alcance], ['Componentes', s.comp], ['Duração', s.duracao]].filter(([, v]) => v) : [];
    const info = textoDaMagia(s);
    const texto = info
      ? `${textoRico(info.d)}${info.h?.length ? `<h5>Em níveis superiores</h5>${textoRico(info.h)}` : ''}${info.m ? `<p class="pd-desc-mat">Material: ${esc(info.m)}</p>` : ''}`
      : `<p class="pd-desc-mat">${s?.livro ? 'Magia do Livro do Jogador: o texto não vem no app.' : 'Magia digitada por você.'}</p>`;
    const notas = (m.notas || '').trim() && !(s && m.notas.trim() === notasBaseMagia(s).trim()) ? `<p class="pd-desc-notas"><b>Suas notas:</b> ${esc(m.notas.trim())}</p>` : '';
    return `
      <section class="pd-desc">
        <h4>${esc(m.nome.trim())} <small>${esc(tipo)}${tags ? ` · ${tags}` : ''}</small></h4>
        ${meta.length ? `<p class="pd-desc-meta">${meta.map(([k, v]) => `<b>${k}:</b> ${esc(v)}`).join(' · ')}</p>` : ''}
        ${texto}${notas}
      </section>`;
  });
}
