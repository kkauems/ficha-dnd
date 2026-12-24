// A ficha completa de uma criatura, no arranjo do livro: defesas, atributos, traços e ações.
// Desenha qualquer criatura no formato de js/proprio/formato.js (monstro), venha de onde vier.
// Tudo passa por esc(): a criatura pode ter vindo do arquivo de outra pessoa.
// As do SRD vêm de data/monstros-fichas.json (gerado por ferramentas/gerar_fichas.py).
import { ATRIBUTOS, comSinal, modificador } from '../regras.js';
import { textoND, xpDoND } from '../dados/xp-nd.js';
import { magiaPorId } from '../nucleo/catalogo.js';
import { esc, nomeAtr } from '../nucleo/utilidades.js';
import { carregarDados } from '../dados/carregar.js';
import { idiomaAtual } from '../idioma/preferencia.js';
import { conteudoPorId } from '../proprio/catalogo.js';
import { M } from './estado.js';

const linhas = (t) => esc(t.trim()).replace(/\n+/g, '<br>');
const bloco = (x, extra = '') => (x.n.trim() || x.d.trim() || extra
  ? `<p><b>${esc(x.n.trim() || 'Sem nome')}${x.rec ? ` (recarga ${esc(x.rec)})` : ''}.</b> ${[extra, x.d.trim() ? linhas(x.d) : ''].filter(Boolean).join(' ')}</p>` : '');

/** "+5 para acertar, 1d8+3 cortante, CD 13 de DES": o resumo dos números da ação. */
export function numerosDaAcao(a) {
  const p = [
    a.acerto !== null && a.acerto !== undefined ? `${comSinal(a.acerto)} para acertar` : '',
    a.dano ? `${a.dano} ${a.tipo || ''}`.trim() : '',
    a.cd ? `CD ${a.cd}${a.salva ? ` de ${nomeAtr(a.salva)}` : ''}` : '',
  ].filter(Boolean);
  return p.length ? `${esc(p.join(', '))}.` : '';
}
/** O texto do livro já traz os números ("+4 para acertar"): só se escreve o resumo quando ele não os tem. */
const resumoSeFalta = (a) => (/para acertar|to hit|\b(CD|DC) \d/i.test(a.d) ? '' : numerosDaAcao(a));

const secao = (titulo, html, aviso = '') => (html ? `<h4>${titulo}</h4>${aviso ? `<p>${aviso}</p>` : ''}${html}` : '');

const FEMININOS = /^(aberração|besta|fada|monstruosidade|planta)/i;
const noFeminino = (t) => t.replace(/\bmau\b/g, 'má').replace(/\bbom\b/g, 'boa').replace(/\b(neutr|caótic|Médi|Miúd|Pequen|Imens)o\b/g, '$1a');
/** "Humanoide Pequeno (goblinoide), neutro e mau": tipo e tamanho na ordem e no gênero do português. */
export function linhaTipo(x) {
  // ficha em inglês (data/monstros-fichas-en.json): "Small humanoid (goblinoid), neutral evil"
  if (/^(Tiny|Small|Medium|Large|Huge|Gargantuan)$/.test(x.tamanho)) return `${x.tamanho} ${x.tipo}, ${x.tendencia}`;
  const [tipo, ...resto] = (x.tipo || '').split(' ');
  const inicio = [tipo, x.tamanho].filter(Boolean).join(' ');
  const t = [inicio && inicio[0].toUpperCase() + inicio.slice(1), ...resto].filter(Boolean).join(' ') + (x.tendencia ? `, ${x.tendencia}` : '');
  return FEMININOS.test(tipo) ? noFeminino(t) : t;
}

function conjuracao(c, abrirMagia) {
  if (!c) return '';
  const nome = (m) => (abrirMagia ? `<button type="button" class="link cr-magia" data-m="ver-magia" data-id="${esc(m.id)}">${esc(m.nome)}</button>` : esc(m.nome));
  const nomes = (ids) => ids.map((id) => magiaPorId.get(id)).filter(Boolean).map(nome).join(', ');
  const partes = [
    [`Atributo ${nomeAtr(c.atr)}`, c.cd ? `CD ${c.cd}` : '', c.acerto !== null ? `${comSinal(c.acerto)} para acertar` : '', c.nivel ? `conjurador de ${c.nivel}º nível` : ''].filter(Boolean).join(', '),
    c.nota.trim() ? linhas(c.nota) : '',
    c.aVontade.length ? `<b>À vontade:</b> ${nomes(c.aVontade)}` : '',
    ...c.porDia.map((d) => (d.m.length ? `<b>${d.n}/dia cada:</b> ${nomes(d.m)}` : '')),
    ...c.espacos.map(([qtd, ids], i) => (ids.length ? `<b>${i + 1}º nível (${qtd} espaço${qtd === 1 ? '' : 's'}):</b> ${nomes(ids)}` : '')),
  ].filter(Boolean);
  return partes.map((p) => `<p>${p}</p>`).join('');
}

const dado = (rotulo, v) => (v ? `<div><dt>${rotulo}</dt><dd>${esc(v)}</dd></div>` : '');
const htmlAtributos = (x) => `<div class="cr-atributos">${ATRIBUTOS.map((a) => `<div><small>${a.sigla}</small><b>${x.atr[a.id]}</b><span>${comSinal(modificador(x.atr[a.id]))}</span></div>`).join('')}</div>`;
const salvas = (x) => ATRIBUTOS.filter((a) => x.salv[a.id]).map((a) => `${a.sigla} ${comSinal(x.salv[a.id])}`).join(', ');
const defesas = (x) => `${dado('Vulnerável a', x.vulner)}${dado('Resiste a', x.resistencias)}${dado('Imune a', x.imunidades)}${dado('Imune às condições', x.imunCond)}`;

/** O que o mestre mais consulta no turno: atributos, resistências, defesas e deslocamento. */
export const htmlResumo = (x) => `
    ${htmlAtributos(x)}
    <dl class="cr-linhas">${dado('Testes de resistência', salvas(x))}${defesas(x)}${dado('Deslocamento', x.desloc)}${dado('Sentidos', x.sentidos)}</dl>`;

/**
 * HTML da ficha completa. Sem o nome: quem chama já o mostra no título.
 * op.semNumeros: sem CA, PV e desafio, quando já estão na tela. op.abrirMagia: nomes das magias viram botões data-m="ver-magia".
 * op.linha: texto no lugar de tipo e tamanho (personagem de jogador).
 */
export function htmlCriatura(x, op = {}) {
  return `
    <div class="cr-ficha">
      ${op.linha === '' ? '' : `<p class="dica">${esc(op.linha ?? linhaTipo(x))}</p>`}
      ${op.semNumeros ? '' : `<dl class="im-dados">
        ${dado('CA', `${x.ca}${x.caDesc ? ` (${x.caDesc})` : ''}`)}
        ${dado('PV', `${x.pv}${x.dv ? ` (${x.dv})` : ''}`)}
        ${dado('Deslocamento', x.desloc)}
        ${dado('Desafio', `${textoND(x.nd)} (${xpDoND(x.nd).toLocaleString('pt-BR')} XP)`)}
      </dl>`}
      ${htmlAtributos(x)}
      <dl class="cr-linhas">
        ${op.semNumeros ? dado('Deslocamento', x.desloc) : ''}${dado('Testes de resistência', salvas(x))}${dado('Perícias', x.pericias)}${defesas(x)}
        ${dado('Sentidos', x.sentidos)}${dado('Idiomas', x.idiomas)}
      </dl>
      <div class="im-texto">
        ${secao('Traços', x.tracos.map((t) => bloco(t)).join(''))}
        ${secao('Conjuração', conjuracao(x.conj, op.abrirMagia))}
        ${secao('Ações', x.acoes.map((a) => bloco(a, resumoSeFalta(a))).join(''))}
        ${secao('Ações bônus', x.bonus.map((t) => bloco(t)).join(''))}
        ${secao('Reações', x.reacoes.map((t) => bloco(t)).join(''))}
        ${secao('Ações lendárias', x.lendarias.map((t) => bloco(t)).join(''), x.lendN ? `${x.lendN} por rodada, no fim do turno de outra criatura.` : '')}
      </div>
    </div>`;
}

/** Ficha completa de um item de M.monstros (próprio ou do SRD), ou null se ainda não carregou ou não existe. */
export const fichaDe = (m) => m?.copia || (m?.proprio ? conteudoPorId(m.id) : m && M.fichas?.[m.id]) || null;

let carregando = null;
/** Busca as fichas do SRD uma vez. Devolve true quando elas acabaram de chegar e a tela precisa ser refeita. */
export function carregarFichas() {
  if (M.fichas) return Promise.resolve(false);
  const fim = idiomaAtual() === 'en' ? '-en' : '';
  carregando ||= Promise.all([carregarDados(`monstros-fichas${fim}`), carregarDados(`monstros-fichas-livros${fim}`)])
    .then(([srd, livros]) => { M.fichas = { ...srd, ...livros }; return true; })
    .catch(() => false) // sem internet e sem cache: a tela segue com o resumo de data/monstros.json
    .finally(() => { carregando = null; });
  return carregando;
}
