// Lista de magias da aba Magias: cada magia, níveis recolhidos, cartão por classe e a ordem manual.
import { ic } from '../icones.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { classePorUid, nomeClasse } from '../nucleo/calculos.js';
import { campo, texto, selecao, organizando } from '../nucleo/campos.js';
import { filtroEtiqueta, limparFiltroEtiqueta, etiquetaPorId, chipEtiqueta } from './etiquetas.js';
import { linkMagia } from './seletor.js';

const NIVEIS_MAGIA = [['0', 'Truque'], ...Array.from({ length: 9 }, (_, i) => [String(i + 1), `${i + 1}º nível`])];

// Classes de magias conhecidas: tudo o que sabem está sempre pronto, sem preparo.
export const CLASSES_SEM_PREPARO = new Set(['bruxo', 'feiticeiro', 'bardo', 'patrulheiro']);
export const classeSemPreparo = (m) => CLASSES_SEM_PREPARO.has(classePorUid(m.classeUid)?.classe);
/** Pronta para usar na mesa: truque, preparada, de classe sem preparo ou sem classe ligada. */
export const magiaPronta = (m) => Number(m.nivel) === 0 || m.preparada || classeSemPreparo(m) || !classePorUid(m.classeUid);

function itemMagia(m, i, modoOrganizar, primeiro, ultimo) {
  const opcoesClasse = [
    ...ficha.classes.filter((c) => c.conj !== 'nenhuma' || c.uid === m.classeUid)
      .map((c) => [c.uid, nomeClasse(c)]),
    ['', 'Sem classe'],
  ];
  const etiquetas = (m.tags || []).map(etiquetaPorId).filter(Boolean);
  const controles = modoOrganizar ? `
      <div class="controles-ordem">
        <button class="icone" data-acao="mover-magia" data-i="${i}" data-dir="-1" ${primeiro ? 'disabled' : ''} aria-label="Subir">↑</button>
        <button class="icone" data-acao="mover-magia" data-i="${i}" data-dir="1" ${ultimo ? 'disabled' : ''} aria-label="Descer">↓</button>
        <button class="icone ${m.oculta ? 'ativo' : ''}" data-acao="ocultar-magia" data-i="${i}" aria-label="${m.oculta ? 'Mostrar magia' : 'Ocultar magia'}" aria-pressed="${m.oculta}">${ic(m.oculta ? 'olho-fechado' : 'olho')}</button>
      </div>` : '';
  const seletorEtiquetas = ficha.etiquetas.map((e) => chipEtiqueta(e,
    `role="button" tabindex="0" data-acao="etiqueta-magia" data-i="${i}" data-tag="${e.id}" aria-pressed="${(m.tags || []).includes(e.id)}"`)).join('');

  return `
    <li class="magia ${m.oculta ? 'oculta' : ''}">
      <div class="magia-topo">
        ${campo(`magia.lista.${i}.nome`, { placeholder: 'Nome da magia' })}
        ${!modoOrganizar ? `<button class="icone livro" data-acao="info-magia" data-i="${i}" aria-label="Ver magia">${ic('livro')}</button>` : ''}
        ${Number(m.nivel) > 0 && !modoOrganizar && !classeSemPreparo(m) ? `<label class="prep"><input type="checkbox" data-campo="magia.lista.${i}.preparada" data-tipo="bool" ${m.preparada ? 'checked' : ''}><small>Prep.</small></label>` : ''}
        ${controles}
      </div>
      ${etiquetas.length ? `<div class="tags">${etiquetas.map((e) => chipEtiqueta(e)).join('')}</div>` : ''}
      <details data-chave="magia-${m.uid}">
        <summary>Detalhes</summary>
        <div class="grade-2">
          ${selecao(`magia.lista.${i}.nivel`, NIVEIS_MAGIA, { rotulo: 'Nível', rerender: true })}
          ${selecao(`magia.lista.${i}.classeUid`, opcoesClasse, { rotulo: 'Classe', rerender: true })}
        </div>
        <div class="campo"><span>Etiquetas</span><div class="tags seletor">${seletorEtiquetas || '<small class="dica">Crie etiquetas no fim da página.</small>'}</div></div>
        ${texto(`magia.lista.${i}.notas`, 'Notas (alcance, duração, efeito)', 3)}
        ${m.nome ? `<p class="dica abaixo"><a href="${esc(linkMagia(m.nome, m.nomeEn))}" target="_blank" rel="noopener">Ver descrição de ${esc(m.nome)} ↗</a></p>` : ''}
        <div class="botoes-detalhe">
          <button class="botao" data-acao="ocultar-magia" data-i="${i}">${m.oculta ? 'Mostrar magia' : 'Ocultar magia'}</button>
          <button class="botao perigo" data-acao="remover" data-lista="magia.lista" data-i="${i}">Remover</button>
        </div>
      </details>
    </li>`;
}

// Níveis recolhidos na aba Magias: só muda a tela, a magia continua pronta na Mesa.
const CHAVE_RECOLHIDOS = 'ficha-dnd:recolhidos';
const recolhidos = new Set((() => { try { return JSON.parse(localStorage.getItem(CHAVE_RECOLHIDOS)) || []; } catch { return []; } })());
const chaveRecolhido = (chave, nivel) => `${ficha.id}:${chave}:${nivel}`;
export const estaRecolhido = (chave, nivel) => recolhidos.has(chaveRecolhido(chave, nivel));
export const chaveDeRecolher = chaveRecolhido;
function alternarRecolhido(k) {
  if (recolhidos.has(k)) recolhidos.delete(k); else recolhidos.add(k);
  try { localStorage.setItem(CHAVE_RECOLHIDOS, JSON.stringify([...recolhidos])); } catch { /* sem espaço */ }
}

/** Lista de magias de um cartão, agrupada por nível, na ordem escolhida pelo jogador. */
export function listaMagias(itens, modoOrganizar, chave = '') {
  const filtrados = itens
    .filter(({ m }) => !filtroEtiqueta || (m.tags || []).includes(filtroEtiqueta))
    .sort((a, b) => Number(a.m.nivel) - Number(b.m.nivel)); // sort estável: mantém a ordem manual
  const niveis = [...new Set(filtrados.map(({ m }) => Number(m.nivel)))];

  return niveis.map((nivel) => {
    const doNivel = filtrados.filter(({ m }) => Number(m.nivel) === nivel);
    const kRec = chaveRecolhido(chave, nivel);
    const recolhido = !modoOrganizar && recolhidos.has(kRec);
    const visiveis = recolhido ? [] : doNivel.filter(({ m }) => modoOrganizar || !m.oculta);
    const contagem = String(doNivel.length);
    const cab = `
      <li class="subtitulo">
        <span>${nivel === 0 ? 'Truques' : `${nivel}º nível`}</span>
        <small>${contagem}</small>
        ${modoOrganizar ? '' : `<button class="olho" data-acao="recolher-nivel" data-k="${esc(kRec)}"
          aria-label="${recolhido ? 'Mostrar' : 'Recolher'} magias deste nível" aria-expanded="${!recolhido}">
          ${recolhido ? 'Mostrar' : 'Recolher'}</button>`}
      </li>`;
    return cab + visiveis.map(({ m, i }, k) =>
      itemMagia(m, i, modoOrganizar, k === 0, k === visiveis.length - 1)).join('');
  }).join('');
}

export function cartaoMagias({ chave, titulo, subtitulo = '', topo = '', itens, botaoAdicionar }) {
  const modo = organizando.has(chave);
  const ocultas = itens.filter(({ m }) => m.oculta).length;
  const lista = listaMagias(itens, modo, chave);
  const vazio = itens.length
    ? (filtroEtiqueta ? '<li class="vazio">Nenhuma magia com esta etiqueta.</li>' : '<li class="vazio">Todas as magias estão ocultas.</li>')
    : '<li class="vazio">Nenhuma magia ainda.</li>';
  return `
    <section class="cartao">
      <h2>${titulo} <small>${subtitulo}</small></h2>
      ${topo}
      <div class="barra-lista">
        <span class="dica">${ocultas && !modo ? `${ocultas} oculta${ocultas > 1 ? 's' : ''} · <button class="link" data-acao="mostrar-ocultas">mostrar</button>` : ''}</span>
        ${itens.length ? `<button class="link" data-acao="organizar" data-chave="${chave}">${modo ? 'Concluir' : 'Organizar'}</button>` : ''}
      </div>
      ${modo ? `<p class="dica">Use ↑ ↓ para mudar a ordem dentro do nível e ${ic('olho')} para ocultar ou mostrar.</p>` : ''}
      <ul class="lista-magias">${lista || vazio}</ul>
      ${botaoAdicionar}
    </section>`;
}

/** A magia nova (em branco) precisa aparecer: abre o nível dela se estiver recolhido. */
export function mostrarNivel(nivel) {
  for (const k of [...recolhidos]) if (k.startsWith(`${ficha.id}:`) && k.endsWith(`:${nivel}`)) alternarRecolhido(k);
}

/** A busca vai até a magia: se ela não aparece na lista, passa a aparecer. */
export function revelarMagia(uid) {
  const m = ficha.magia.lista.find((x) => x.uid === uid);
  if (!m) return;
  if (filtroEtiqueta && !(m.tags || []).includes(filtroEtiqueta)) limparFiltroEtiqueta();
  mostrarNivel(Number(m.nivel));
  if (!m.oculta) return;
  m.oculta = false;
  salvarAgora(ficha);
  toast('Magia oculta voltou a aparecer', 'sucesso');
}

/** Troca a magia de lugar com a vizinha da mesma classe e do mesmo nível. */
function moverMagia(i, dir) {
  const lista = ficha.magia.lista;
  const m = lista[i];
  const grupo = lista
    .map((x, j) => ({ x, j }))
    .filter(({ x }) => x.classeUid === m.classeUid && String(x.nivel) === String(m.nivel));
  const pos = grupo.findIndex(({ j }) => j === i);
  const vizinho = grupo[pos + dir];
  if (!vizinho) return;
  [lista[i], lista[vizinho.j]] = [lista[vizinho.j], lista[i]];
}

// ---------- ações ----------

const salvarEDesenhar = () => { salvarAgora(ficha); desenhar(); };

registrar('mover-magia', (alvo) => {
  moverMagia(Number(alvo.dataset.i), Number(alvo.dataset.dir));
  salvarEDesenhar();
});
registrar('recolher-nivel', (alvo) => {
  alternarRecolhido(alvo.dataset.k);
  desenhar();
});
registrar('mostrar-ocultas', () => {
  for (const m of ficha.magia.lista) m.oculta = false;
  toast('Magias ocultas voltaram a aparecer', 'sucesso');
  salvarEDesenhar();
});
registrar('ocultar-nivel', (alvo) => {
  const magias = alvo.dataset.is.split(',').map((j) => ficha.magia.lista[Number(j)]).filter(Boolean);
  const ocultar = magias.some((m) => !m.oculta);
  for (const m of magias) m.oculta = ocultar;
  salvarEDesenhar();
});
registrar('ocultar-magia', (alvo) => {
  const m = ficha.magia.lista[Number(alvo.dataset.i)];
  m.oculta = !m.oculta;
  salvarEDesenhar();
});
