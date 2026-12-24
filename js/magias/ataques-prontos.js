// Ataques prontos: armas da lista, magias que causam dano (SRD e Livro do Jogador) e a Arma de Sopro.
import { novoUid } from '../regras.js';
import { ARMAS, ATAQUES_MAGIA_SRD } from '../dados/carregar.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { MAGIAS, magiaPorId } from '../nucleo/catalogo.js';
import { $, nomeAtr } from '../nucleo/utilidades.js';
import { get } from '../nucleo/calculos.js';
import { abrirEscolha, itemEscolha, registrarLista } from '../nucleo/janela-escolha.js';
import { ancestralDraconato } from '../abas/escolhas.js';
import { porItemProprio } from '../proprio/uso.js';
import { linhaCriar } from '../proprio/marcas.js';

/** Magias do Livro do Jogador que causam dano (fora do SRD): só os números, para montar o ataque. */
const ATAQUES_LIVRO = {
  'phb-thorn-whip': { tipo: 'perfurante', ataque: 'corpo', porNivel: { 1: '1d6' } },
  'phb-witch-bolt': { tipo: 'elétrico', ataque: 'distancia', dano: '1d12' },
  'phb-chromatic-orb': { tipo: 'à escolha', ataque: 'distancia', dano: '3d8' },
  'phb-ray-of-sickness': { tipo: 'veneno', ataque: 'distancia', dano: '2d8' },
  'phb-arms-of-hadar': { tipo: 'necrótico', resist: 'for', dano: '2d6' },
  'phb-dissonant-whispers': { tipo: 'psíquico', resist: 'sab', dano: '3d6' },
  'phb-hail-of-thorns': { tipo: 'perfurante', resist: 'des', dano: '1d10' },
  'phb-searing-smite': { tipo: 'fogo', dano: '1d6' },
  'phb-thunderous-smite': { tipo: 'trovão', dano: '2d6' },
  'phb-wrathful-smite': { tipo: 'psíquico', dano: '1d6' },
  'phb-hex': { tipo: 'necrótico', dano: '1d6' },
  'phb-cloud-of-daggers': { tipo: 'cortante', dano: '4d4' },
  'phb-hunger-of-hadar': { tipo: 'frio', dano: '2d6' },
  'phb-lightning-arrow': { tipo: 'elétrico', ataque: 'distancia', dano: '4d8' },
  'phb-blinding-smite': { tipo: 'radiante', dano: '3d8' },
  'phb-crusader-s-mantle': { tipo: 'radiante', dano: '1d4' },
  'phb-elemental-weapon': { tipo: 'à escolha', dano: '1d4' },
  'phb-conjure-barrage': { tipo: 'da arma', resist: 'des', dano: '3d8' },
  'phb-staggering-smite': { tipo: 'psíquico', dano: '4d6' },
  'phb-destructive-wave': { tipo: 'trovão', resist: 'con', dano: '5d6' },
  'phb-banishing-smite': { tipo: 'força', dano: '5d10' },
  'phb-conjure-volley': { tipo: 'da arma', resist: 'des', dano: '8d8' },
  'phb-tsunami': { tipo: 'contundente', resist: 'for', dano: '6d10' },
};
export const ataqueDeMagia = (id) => ATAQUES_MAGIA_SRD[id] || ATAQUES_LIVRO[id] || magiaPorId.get(id)?.ataque;
const CLASSES_MARCIAIS = new Set(['barbaro', 'guerreiro', 'paladino', 'patrulheiro']);
// Classes sem todas as armas marciais, mas com algumas delas (Livro do Jogador).
const MARCIAIS_POR_CLASSE = {
  ladino: ['besta-mao', 'espada-longa', 'rapieira', 'espada-curta'],
  bardo: ['besta-mao', 'espada-longa', 'rapieira', 'espada-curta'],
  monge: ['espada-curta'],
  druida: ['cimitarra'],
};

// Quem não tem todas as armas simples (Livro do Jogador).
const DO_CONJURADOR = ['adaga', 'dardo', 'funda', 'bordao', 'besta-leve'];
const SIMPLES_POR_CLASSE = {
  mago: DO_CONJURADOR, feiticeiro: DO_CONJURADOR,
  druida: ['clava', 'adaga', 'dardo', 'azagaia', 'maca', 'bordao', 'foice-curta', 'funda', 'lanca'],
};
const SUBCLASSES_MARCIAIS = new Set(['guerra', 'tempestade', 'hexblade']);
const ELFICAS = ['espada-longa', 'espada-curta', 'arco-curto', 'arco-longo'];
const ANAS = ['machado-batalha', 'machadinha', 'martelo-leve', 'martelo-guerra'];
const POR_RACA = { 'alto-elfo': ELFICAS, 'elfo-floresta': ELFICAS, drow: ['rapieira', 'espada-curta', 'besta-mao'], 'anao-colina': ANAS, 'anao-montanha': ANAS };

/** O personagem tem proficiência nesta arma (pela classe, subclasse ou raça)? */
export function proficienteComArma(w, classes, raca = '') {
  if (POR_RACA[raca]?.includes(w.id)) return true;
  return classes.some((c) => CLASSES_MARCIAIS.has(c.classe) || SUBCLASSES_MARCIAIS.has(c.subclasse)
    || MARCIAIS_POR_CLASSE[c.classe]?.includes(w.id)
    || (w.simples && (!SIMPLES_POR_CLASSE[c.classe] || SIMPLES_POR_CLASSE[c.classe].includes(w.id))))
    || (!classes.length && Boolean(w.simples));
}

/** Artes Marciais: espada curta e armas simples corpo a corpo, sem as pesadas nem as de duas mãos. */
function armaDeMonge(w) {
  if (w.id === 'espada-curta') return true;
  return Boolean(w.simples) && !w.distancia && !(w.props || []).includes('2');
}

registrarLista('arma', (confere) => {
  let html = '';
  const grupos = [['Próprias', (a) => a.proprio], ['Armas simples', (a) => a.simples && !a.proprio], ['Armas marciais', (a) => !a.simples && !a.proprio]];
  for (const [titulo, filtro] of grupos) {
    const itens = ARMAS.filter((a) => filtro(a) && confere(a.nome, a.tipo, a.id === 'bordao' ? 'Cajado' : ''));
    if (!itens.length) continue;
    html += `<li class="subtitulo"><span>${titulo}</span></li>`;
    html += itens.map((a) => itemEscolha('es-arma', a.id, a.nome,
      `${a.dano}${a.versatil ? ` (${a.versatil} com as duas mãos)` : ''} ${a.tipo}${a.propriedades ? ` · ${a.propriedades}` : ''}`)).join('');
  }
  return html + linhaCriar('item', 'Criar arma própria', 'Arma');
});

registrarLista('magia', (confere, busca) => {
  let html = '';
  if (ficha.racaId === 'draconato' && confere('Arma de Sopro', 'sopro')) {
    const anc = ancestralDraconato();
    html += '<li class="subtitulo"><span>Raça</span></li>';
    html += itemEscolha('es-magia', 'sopro', 'Arma de Sopro',
      anc ? anc.efeito : 'Escolha sua ancestralidade dracônica na aba Características.',
      { feito: ficha.ataques.some((a) => a.origem === 'sopro') });
  }
  if (ficha.racaId === 'dhampir' && confere('Mordida Vampírica', 'mordida')) {
    html += '<li class="subtitulo"><span>Raça</span></li>';
    html += itemEscolha('es-magia', 'mordida', 'Mordida Vampírica', '1d4 perfurante, com Constituição.',
      { feito: ficha.ataques.some((a) => a.origem === 'mordida') });
  }
  const jaTem = new Set(ficha.ataques.map((a) => a.origem));
  const minhas = ficha.magia.lista.filter((m) => m.srd && ataqueDeMagia(m.srd));
  const idsMinhas = new Set(minhas.map((m) => m.srd));
  const linha = (s) => {
    const d = ataqueDeMagia(s.id);
    const modo = d.ataque ? `ataque ${d.ataque === 'corpo' ? 'corpo a corpo' : 'à distância'}` : d.resist ? `resistência de ${nomeAtr(d.resist)}` : 'dano extra';
    const dano = d.porNivel ? d.porNivel[1] : d.dano;
    return itemEscolha('es-magia', s.id, s.nome, `${s.nivel === 0 ? 'Truque' : `${s.nivel}º nível`} · ${dano} ${d.tipo} · ${modo}`, { feito: jaTem.has(`magia:${s.id}`) });
  };
  const suas = MAGIAS.filter((s) => idsMinhas.has(s.id) && confere(s.nome, s.en, s.alt));
  if (suas.length) html += `<li class="subtitulo"><span>Suas magias</span></li>${suas.map(linha).join('')}`;
  const outras = busca ? MAGIAS.filter((s) => !idsMinhas.has(s.id) && ataqueDeMagia(s.id) && confere(s.nome, s.en, s.alt)) : [];
  if (outras.length) html += `<li class="subtitulo"><span>Outras magias</span></li>${outras.map(linha).join('')}`;
  if (!busca) html += '<li class="vazio">Busque para ver outras magias de dano.</li>';
  return html;
});

/** O ataque desta arma para a ficha aberta (sem uid). */
export function ataqueDaArma(w) {
  const monge = armaDeMonge(w) ? Number(ficha.classes.find((c) => c.classe === 'monge')?.nivel) || 0 : 0;
  const usaDes = w.distancia || ((w.acuidade || monge) && get('mod', 'des') > get('mod', 'for'));
  const prof = proficienteComArma(w, ficha.classes, ficha.racaId);
  const marcial = monge ? (monge >= 17 ? 10 : monge >= 11 ? 8 : monge >= 5 ? 6 : 4) : 0;
  const dano = marcial > Number(String(w.dano).split('d')[1] || 0) ? `1d${marcial}` : w.dano;
  return {
    nome: w.nome, origem: `arma:${w.id}`, atr: usaDes ? 'des' : 'for', prof, bonus: 0,
    dano, tipoDano: w.tipo, somarMod: true, bonusDano: 0, distancia: w.distancia,
    descricao: [w.propriedades, w.versatil ? `Versátil: ${w.versatil} com as duas mãos` : ''].filter(Boolean).join('. '),
  };
}

function adicionarArma(id) {
  const w = ARMAS.find((a) => a.id === id);
  if (!w) return;
  if (w.proprio) return porItemProprio(w.id); // arma própria: entra também no inventário, com os bônus
  ficha.ataques.push({ uid: novoUid(), ...ataqueDaArma(w) });
  salvarAgora(ficha);
  desenhar();
  $('#escolha').close();
  toast(`${w.nome} adicionada aos ataques`, 'sucesso');
}

/** O ataque desta magia para a ficha aberta (sem uid), ou null se ela não causa dano. */
export function ataqueDaMagia(s) {
  const d = s?.proprio ? s.ataque : ataqueDeMagia(s?.id);
  if (!d) return null;
  const minha = ficha.magia.lista.find((m) => m.srd === s.id);
  const conj = ficha.classes.find((c) => c.uid === minha?.classeUid) || ficha.classes.find((c) => c.conj !== 'nenhuma') || ficha.classes[0];
  const valores = d.porNivel ? Object.values(d.porNivel) : [];
  const raios = valores.length > 1 && new Set(valores).size === 1;
  const ataque = d.ataque || (s.id === 'scorching-ray' ? 'distancia' : '');
  return {
    nome: s.nome, origem: `magia:${s.id}`, classeUid: conj?.uid || '', atr: 'conj', prof: true, bonus: 0,
    modo: ataque ? 'ataque' : d.resist ? 'resist' : 'auto', resistAtr: d.resist || 'des',
    escala: d.porNivel ? (raios ? 'raios' : 'truque') : '', vezes: s.id === 'scorching-ray' ? 3 : 1,
    dano: d.porNivel ? d.porNivel[1] : d.dano, tipoDano: d.tipo, somarMod: false, bonusDano: 0, distancia: ataque === 'distancia',
    descricao: [s.alcance ? `Alcance ${s.alcance}` : '', s.nivel > 0 ? 'Dano no nível mais baixo; veja a descrição para conjurar em nível maior' : ''].filter(Boolean).join('. '),
  };
}

function adicionarAtaqueMagia(id) {
  if (id === 'sopro') {
    const anc = ancestralDraconato();
    ficha.ataques.push({
      uid: novoUid(), nome: `Arma de Sopro${anc ? ` (${anc.nome})` : ''}`, origem: 'sopro', atr: 'nenhum', prof: false, bonus: 0,
      modo: 'resist', resistAtr: anc?.resist || 'des', escala: 'sopro', dano: '2d6', tipoDano: anc?.dano || '',
      somarMod: false, bonusDano: 0,
      descricao: `${anc ? (anc.forma === 'linha' ? 'Linha de 1,5 × 9 m' : 'Cone de 4,5 m') : 'Escolha a ancestralidade na aba Características'}. Metade do dano se passar na resistência. Uma vez por descanso curto ou longo.`,
    });
  } else if (id === 'mordida') {
    ficha.ataques.push({
      uid: novoUid(), nome: 'Mordida Vampírica', origem: 'mordida', atr: 'con', prof: true, bonus: 0,
      dano: '1d4', tipoDano: 'perfurante', somarMod: true, bonusDano: 0,
      descricao: 'Vantagem com metade dos PV ou menos.',
    });
  } else {
    const novo = ataqueDaMagia(MAGIAS.find((m) => m.id === id));
    if (!novo) return;
    ficha.ataques.push({ uid: novoUid(), ...novo });
  }
  salvarAgora(ficha);
  desenhar();
  $('#escolha').close();
  toast('Ataque adicionado', 'sucesso');
}

// ---------- ações ----------

registrar('escolher-arma', () => abrirEscolha('arma'));
registrar('escolher-ataque-magia', () => abrirEscolha('magia'));
registrar('es-arma', (alvo) => adicionarArma(alvo.dataset.id));
registrar('es-magia', (alvo) => adicionarAtaqueMagia(alvo.dataset.id));
registrar('es-magia-info', (alvo) => {
  adicionarAtaqueMagia(alvo.dataset.id);
  return $('#info-magia').close();
});
