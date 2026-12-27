// Lista de magias da aba Magias (cada linha em linha-magia.js): níveis recolhidos, cartão por classe e a ordem manual.
import { ic } from '../icones.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { classePorUid } from '../nucleo/calculos.js';
import { organizando } from '../nucleo/campos.js';
import { tituloGrupo, vazio } from '../nucleo/linha.js';
import { filtroEtiqueta, limparFiltroEtiqueta } from './etiquetas.js';
import { linhaMagia, linhaDeOrdem } from './linha-magia.js';

// Classes de magias conhecidas: tudo o que sabem está sempre pronto, sem preparo.
export const CLASSES_SEM_PREPARO = new Set(['bruxo', 'feiticeiro', 'bardo', 'patrulheiro']);
export const classeSemPreparo = (m) => CLASSES_SEM_PREPARO.has(classePorUid(m.classeUid)?.classe);
/** Pronta para usar na mesa: truque, preparada, de classe sem preparo ou sem classe ligada. */
export const magiaPronta = (m) => Number(m.nivel) === 0 || m.preparada || classeSemPreparo(m) || !classePorUid(m.classeUid);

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
    const visiveis = recolhido ? [] : doNivel.filter(({ m }) => !m.oculta);
    const nome = nivel === 0 ? 'Truques' : `${nivel}º nível`;
    if (modoOrganizar) return `<li class="grupo"><h3>${nome}</h3></li>${doNivel.map(({ m, i }, k) => linhaDeOrdem(m, i, k === 0, k === doNivel.length - 1)).join('')}`;
    return tituloGrupo(`data-acao="recolher-nivel" data-k="${esc(kRec)}"`, nome, doNivel.length, !recolhido)
      + visiveis.map(({ m, i }) => linhaMagia(m, i, { sempreProntas: classeSemPreparo(m) })).join('');
  }).join('');
}

/** `adicionar`: o "+ Adicionar" do título; `botaoVazio`: o botão de quando não há magia nenhuma. */
export function cartaoMagias({ chave, titulo, subtitulo = '', topo = '', itens, adicionar, botaoVazio }) {
  const modo = organizando.has(chave);
  const ocultas = itens.filter(({ m }) => m.oculta).length;
  const lista = listaMagias(itens, modo, chave);
  const semNada = itens.length ? vazio('Nenhuma magia com esta etiqueta.') : vazio('Nenhuma magia ainda.', botaoVazio);
  return `
    <section class="cartao">
      <h2>${titulo} ${subtitulo ? `<small>${subtitulo}</small>` : ''}${adicionar}</h2>
      ${topo}
      ${itens.length ? `<div class="barra-lista">
        <span class="dica">${modo ? `Use ↑ ↓ para mudar a ordem no nível e ${ic('olho')} para ocultar.` : ocultas ? `${ocultas} oculta${ocultas > 1 ? 's' : ''} · <button class="link" data-acao="mostrar-ocultas">Mostrar</button>` : ''}</span>
        <button class="link" data-acao="organizar" data-chave="${chave}">${modo ? 'Concluir' : 'Organizar'}</button>
      </div>` : ''}
      ${lista ? `<ul class="lista">${lista}</ul>` : semNada}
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
