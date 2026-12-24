// Guia de subir de nível, em passos como o guia de criação: classe (se houver mais de uma), PV, subclasse,
// aumento de atributo ou talento, magias novas e resumo. Nada muda na ficha até o último passo (com Desfazer).
import { circuloMaximo, novoUid, listaDaClasse, modificador } from '../regras.js';
import { aplicarSubclasseConjuradora } from '../abas/ficha.js';
import { SUBCLASSES, TERMO_SUBCLASSE } from '../dados/subclasses.js';
import { toast } from '../interface.js';
import { ficha, definirFicha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { MAGIAS, subclasseDe } from '../nucleo/catalogo.js';
import { filtrarFontes } from '../nucleo/fontes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { focarDeNovo } from '../ui/foco.js';
import { classePorUid, nomeClasse, maxRecurso, recursoIlimitado, degrauTruque, get, calc } from '../nucleo/calculos.js';
import { dariaAumento, novasMagias, aplicarAumento, magiasDisponiveis } from '../nucleo/nivel-regras.js';
import { adicionarTalento, definirAtrTalento, definirPericiaTalento, talentoPorId } from '../nucleo/talentos.js';
import { listaCaracteristicas } from '../abas/caracteristicas.js';
import { gruposDaClasse, grupoPorId } from '../abas/escolhas.js';
import { ajustarQueda, pvMaxEfetivo } from '../combate/vida.js';
import { incluirMagia } from '../magias/seletor.js';
import { CLASSES_SEM_PREPARO } from '../magias/lista.js';
import { passoClasse, passoPV, passoSubclasse, passoAumento, passoMagias, passoResumo } from './subir-nivel-passos.js';
import { comDado } from '../dados-rolagem/manual.js';

const TITULOS = { classe: 'Qual classe sobe?', pv: 'Pontos de vida', subclasse: 'Escolha a subclasse', aumento: 'Atributos ou talento', magias: 'Magias novas', resumo: 'Confira e suba de nível' };
let s = null; // estado do guia (ver novoEstado)

const novoEstado = (uid, passo = '') => ({ uid, passo, modo: 'media', rolado: null, manual: '', subclasse: '', nivelNovo: 0, aum: { tipo: 'atr', modo: 'dois', a: '', b: '', talento: '', tAtr: '', tPericia: '', nomeLivre: '' }, truques: [], magias: [], grimorio: [] });

/** Foto dos números que mudam com o nível, para comparar antes e depois. */
function fotoNivel(c) {
  return {
    prof: get('prof'),
    espacos: Array.from({ length: 9 }, (_, i) => calc.espaco(i)),
    pacto: calc.pacto(),
    truque: degrauTruque(),
    recursos: ficha.recursos.map((r) => (recursoIlimitado(r) ? 'ilimitado' : maxRecurso(r))),
    grupos: Object.fromEntries(gruposDaClasse(c).map((g) => [g.id, g.qtd(Number(c.nivel) || 0, c)])),
    circulo: c.conj !== 'nenhuma' ? circuloMaximo(c) : 0,
  };
}

const nivelSubclasse = (classe) => {
  const lista = SUBCLASSES[classe];
  return lista?.length ? Math.min(...lista[0].caracteristicas.map(([n]) => n)) : 0;
};
const dadoVidaFaces = (c) => Number(String(c.dv || 'd8').replace(/\D/g, '')) || 8;

/** PV extras por nível vindos da raça ou da subclasse. */
function pvExtraPorNivel(c) {
  const extras = [];
  if (ficha.racaId === 'anao-colina') extras.push(['Tenacidade Anã', 1]);
  if (ficha.talentos.some((t) => t.id === 'phb-vigoroso')) extras.push(['Vigoroso', 2]);
  if (c.classe === 'feiticeiro' && (c.subclasse === 'draconica' || s?.subclasse === 'draconica')) extras.push(['Resiliência Dracônica', 1]);
  return extras;
}

function ganhoPV(c) {
  const faces = dadoVidaFaces(c);
  const con = get('mod', 'con');
  const extra = pvExtraPorNivel(c).reduce((t, [, v]) => t + v, 0);
  let base = null;
  if (s.modo === 'media') base = Math.floor(faces / 2) + 1;
  else if (s.modo === 'rolar') base = s.rolado;
  else base = s.manual === '' ? null : Math.floor(Number(s.manual)) || 0;
  if (base === null) return null;
  return s.modo === 'manual' ? Math.max(0, base) : Math.max(1, base + con + extra);
}

/** PV que a Constituição maior (aumento ou talento) dá aos níveis: o modificador vale para todos eles. */
function pvDaConMaior(antes, depois, niveis) {
  return Math.max(0, depois - antes) * niveis;
}
function conDepois() {
  const copia = structuredClone(ficha);
  if (aumentoEscolhido()) aplicarAumento(copia, s.aum);
  const talento = s.aum.tipo === 'talento' && s.aum.talento && s.aum.tAtr === 'con' ? 1 : 0;
  return (Number(copia.atr.con) || 10) + talento - (Number(ficha.atr.con) || 10);
}

/** Roda `fn` com a classe já no nível novo e a subclasse escolhida, e desfaz. */
function comNivelNovo(c, fn) {
  const { nivel, subclasse, conj, atrConj } = c;
  c.nivel = (Number(nivel) || 0) + 1;
  if (s.subclasse) c.subclasse = s.subclasse;
  aplicarSubclasseConjuradora(c); // Cavaleiro/Trapaceiro Arcano conjuram como um terço
  try { return fn(); } finally { c.nivel = nivel; c.subclasse = subclasse; c.conj = conj; c.atrConj = atrConj; }
}

/** Subclasse em vigor: a escolhida neste guia ou a que a classe já tem. */
const subDe = (c) => s?.subclasse || c.subclasse || '';

/** Passos que valem para esta subida, na ordem. */
function passosDe(c) {
  const nivel = Number(c.nivel) || 0;
  const nSub = nivelSubclasse(c.classe);
  const nova = novasMagias(c.classe, nivel, subDe(c));
  return [
    ficha.classes.length > 1 && 'classe',
    'pv',
    !subclasseDe(c) && nSub && nivel + 1 >= nSub && c.subclasse !== 'outra' && 'subclasse',
    dariaAumento(c.classe, nivel + 1) && 'aumento',
    (nova.truques || nova.magias || nova.grimorio) && 'magias',
    'resumo',
  ].filter(Boolean);
}

function listasMagia(c) {
  const jaTem = new Set(ficha.magia.lista.map((m) => m.srd));
  const { max, lista } = comNivelNovo(c, () => ({ max: c.conj === 'pacto' ? Math.min(5, circuloMaximo(c)) : circuloMaximo(c), lista: listaDaClasse(c) || c.classe }));
  const base = filtrarFontes(MAGIAS, []);
  return { truques: magiasDisponiveis(base, lista, max, jaTem, true), magias: magiasDisponiveis(base, lista, max, jaTem, false) };
}

const aumentoEscolhido = () => (s.aum.tipo === 'atr' && s.aum.a && (s.aum.modo === 'dois' || s.aum.b));
const talentoEscolhido = () => s.aum.tipo === 'talento' && (s.aum.talento || s.aum.nomeLivre.trim());

/** O que falta para o Avançar liberar. */
function faltaTexto(passo) {
  if (passo === 'aumento' && s.aum.tipo === 'atr' && !aumentoEscolhido()) return 'Escolha os atributos ou toque em “Decidir depois”.';
  if (passo === 'pv' && ganhoPV(classePorUid(s.uid)) === null) return s.modo === 'rolar' ? 'Role o dado para continuar.' : 'Digite os PV ganhos para continuar.';
  return '';
}

function escolhasTexto(c) {
  const t = [];
  if (s.subclasse) t.push(`${esc(TERMO_SUBCLASSE[c.classe] || 'Subclasse')}: <b>${esc(SUBCLASSES[c.classe].find((x) => x.id === s.subclasse)?.nome || '')}</b>`);
  if (aumentoEscolhido()) t.push(s.aum.modo === 'dois' ? `Atributo: <b>+2 ${s.aum.a.toUpperCase()}</b>` : `Atributos: <b>+1 ${s.aum.a.toUpperCase()}, +1 ${s.aum.b.toUpperCase()}</b>`);
  if (s.aum.tipo === 'talento' && talentoEscolhido()) t.push(`Talento: <b>${esc(talentoPorId(s.aum.talento)?.nome || s.aum.nomeLivre)}</b>`);
  const nomes = (chave) => [...MAGIAS.filter((m) => s[chave].includes(m.id))].map((m) => esc(m.nome)).join(', ');
  if (s.truques.length) t.push(`Truques: ${nomes('truques')}`);
  if (s.magias.length) t.push(`Magias: ${nomes('magias')}`);
  if (s.grimorio.length) t.push(`Grimório: ${nomes('grimorio')}`);
  return t;
}

/** Texto de "o que muda" e características novas, com o nível novo já aplicado. */
function novidadesDe(c) {
  const nivel = Number(c.nivel) || 0;
  const antes = fotoNivel(c);
  return comNivelNovo(c, () => {
    const depois = fotoNivel(c);
    const novas = listaCaracteristicas(c).filter(([n]) => n === nivel + 1);
    const nv = [];
    if (depois.prof !== antes.prof) nv.push(`Bônus de proficiência vai para <b>+${depois.prof}</b>.`);
    if (depois.circulo > antes.circulo) nv.push(`Agora conjura magias de <b>${depois.circulo}º nível</b>.`);
    const espacos = depois.espacos.map((v, i) => (v > antes.espacos[i] ? `${v - antes.espacos[i]} de ${i + 1}º` : '')).filter(Boolean);
    if (espacos.length) nv.push(`Espaços de magia novos: ${espacos.join(', ')}.`);
    if (depois.pacto.total > antes.pacto.total) nv.push(`Espaços de pacto: <b>${depois.pacto.total}</b>.`);
    if (depois.pacto.circulo > antes.pacto.circulo) nv.push(`Espaços de pacto sobem para o <b>${depois.pacto.circulo}º círculo</b>.`);
    if (depois.truque > antes.truque) nv.push('Seus truques de dano ganham mais um dado.');
    ficha.recursos.forEach((r, i) => {
      if (depois.recursos[i] !== antes.recursos[i]) nv.push(`${esc(r.nome)}: ${antes.recursos[i]} → <b>${depois.recursos[i]}</b>.`);
    });
    for (const [id, q] of Object.entries(depois.grupos)) {
      const a = antes.grupos[id] || 0;
      if (q > a) nv.push(`${esc(grupoPorId(id).nome)}: ${q - a === 1 ? 'mais uma escolha' : `mais ${q - a} escolhas`} (aba Características).`);
    }
    if (c.classe === 'mago' || CLASSES_SEM_PREPARO.has(c.classe)) {
      const nova = novasMagias(c.classe, nivel, subDe(c));
      if (!nova.magias && !nova.grimorio && (depois.circulo || antes.circulo)) nv.push('Veja se aprende uma magia nova (tabela da classe).');
    }
    return { novas, novidades: nv, prof: depois.prof };
  });
}

function corpoDoPasso(passo, c) {
  const nivel = Number(c.nivel) || 0;
  s.nivelNovo = nivel + 1;
  if (passo === 'classe') return passoClasse(s);
  if (passo === 'pv') return passoPV(s, c, dadoVidaFaces(c), ganhoPV(c), pvExtraPorNivel(c));
  if (passo === 'subclasse') return passoSubclasse(s, filtrarFontes(SUBCLASSES[c.classe], []), TERMO_SUBCLASSE[c.classe] || 'subclasse');
  if (passo === 'aumento') return passoAumento(s);
  if (passo === 'magias') return passoMagias(s, novasMagias(c.classe, nivel, subDe(c)), listasMagia(c));
  const { novas, novidades, prof } = novidadesDe(c);
  const base = Number(ficha.atr.con) || 10;
  const retro = pvDaConMaior(modificador(base), modificador(base + conDepois()), get('nivelTotal') + 1);
  return passoResumo(c, nivel, ganhoPV(c) + retro, novas, novidades, escolhasTexto(c), prof);
}

function desenharSubida() {
  const c = classePorUid(s.uid);
  const nivel = Number(c.nivel) || 0;
  if (nivel >= 20) {
    $('#nv-corpo').innerHTML = `<p class="dica">${esc(nomeClasse(c))} já está no nível 20.</p>`;
    $('#nv-proximo').disabled = true;
    $('#nv-voltar').hidden = true;
    return;
  }
  const passos = passosDe(c);
  if (!passos.includes(s.passo)) s.passo = passos[0];
  const i = passos.indexOf(s.passo);
  const corpo = $('#nv-corpo');
  const foco = document.activeElement?.id && corpo.contains(document.activeElement) ? `#${document.activeElement.id}` : null;
  const mudou = corpo.dataset.passo !== s.passo;
  corpo.dataset.passo = s.passo;
  $('#nv-h').textContent = TITULOS[s.passo];
  $('#nv-passo').textContent = `${nomeClasse(c)} ${nivel} → ${nivel + 1} · passo ${i + 1} de ${passos.length}`;
  $('#nv-barra').style.width = `${((i + 1) / passos.length) * 100}%`;
  corpo.innerHTML = corpoDoPasso(s.passo, c);
  if (mudou) corpo.scrollTop = 0;
  else if (foco) focarDeNovo(corpo.querySelector(foco), { preventScroll: true });
  $('#nv-voltar').hidden = i === 0;
  const falta = faltaTexto(s.passo);
  $('#nv-proximo').textContent = s.passo === 'resumo' ? 'Subir de nível' : 'Avançar';
  $('#nv-proximo').disabled = !!falta;
  $('#nv-falta').textContent = falta;
}

function abrirSubida(uid) {
  const c = classePorUid(uid) || ficha.classes[0];
  if (!c) return toast('Adicione uma classe primeiro.', 'aviso');
  s = novoEstado(c.uid);
  $('#nv-corpo').dataset.passo = '';
  desenharSubida();
  $('#nivel').showModal();
}

function confirmarSubida() {
  const c = classePorUid(s.uid);
  const ganho = ganhoPV(c);
  if (ganho === null) return;
  const copia = structuredClone(ficha);
  const conAntes = get('mod', 'con');
  if (s.subclasse) c.subclasse = s.subclasse;
  aplicarSubclasseConjuradora(c);
  c.nivel = (Number(c.nivel) || 0) + 1;
  if (aumentoEscolhido()) aplicarAumento(ficha, s.aum);
  const vigor = ficha.talentos.find((t) => t.id === 'phb-vigoroso');
  if (vigor?.pv) vigor.pv += 2; // o ganho deste nível já está no total
  if (s.aum.tipo === 'talento') {
    const x = s.aum.talento && adicionarTalento(ficha, s.aum.talento);
    if (x) { if (s.aum.tAtr) definirAtrTalento(ficha, x.uid, s.aum.tAtr); if (s.aum.tPericia) definirPericiaTalento(ficha, x.uid, s.aum.tPericia); }
    else if (s.aum.nomeLivre.trim()) ficha.caracteristicas.push({ uid: novoUid(), nome: s.aum.nomeLivre.trim(), origem: `Talento (${nomeClasse(c)} ${c.nivel})`, tipo: 'P', descricao: '' });
  }
  for (const id of [...s.truques, ...s.magias, ...s.grimorio]) {
    const m = MAGIAS.find((x) => x.id === id);
    if (m) incluirMagia(m, c.uid);
  }
  const total = ganho + pvDaConMaior(conAntes, get('mod', 'con'), get('nivelTotal'));
  ficha.pv.max = (Number(ficha.pv.max) || 0) + total;
  const pvAntesNivel = Number(ficha.pv.atual) || 0;
  ficha.pv.atual = Math.min(pvAntesNivel + total, Math.max(pvAntesNivel, pvMaxEfetivo()));
  ajustarQueda(pvAntesNivel);
  salvarAgora(ficha);
  desenhar();
  $('#nivel').close();
  toast(`${nomeClasse(c)} nível ${c.nivel}! +${total} PV`, 'sucesso', {
    acao: { texto: 'Desfazer', aoClicar: () => { definirFicha(copia); salvarAgora(ficha); desenhar(); } },
  });
}

const alternar = (lista, id, max) => (lista.includes(id) ? lista.filter((x) => x !== id) : lista.length < max ? [...lista, id] : lista);

registrar('subir-nivel', (alvo) => abrirSubida(alvo.dataset.uid));
registrar('nv-cancelar', () => $('#nivel').close());
registrar('nv-voltar', () => {
  const p = passosDe(classePorUid(s.uid));
  s.passo = p[Math.max(0, p.indexOf(s.passo) - 1)];
  desenharSubida();
});
registrar('nv-proximo', () => {
  const p = passosDe(classePorUid(s.uid));
  if (faltaTexto(s.passo)) return;
  if (s.passo === 'resumo') return confirmarSubida();
  s.passo = p[p.indexOf(s.passo) + 1];
  desenharSubida();
});
registrar('nv-classe', (alvo) => { s = { ...novoEstado(alvo.dataset.uid, 'classe'), modo: s.modo }; desenharSubida(); });
registrar('nv-modo', (alvo) => {
  s.modo = alvo.dataset.modo;
  if (s.modo === 'rolar' && !s.rolado) { desenharSubida(); return rolarDadoVida(); }
  desenharSubida();
});
function rolarDadoVida() {
  const faces = dadoVidaFaces(classePorUid(s.uid));
  const passo = s;
  return comDado(`Dado de vida d${faces}`, `1d${faces}`, (v) => { passo.rolado = v; desenharSubida(); });
}
registrar('nv-rolar', () => rolarDadoVida());
registrar('nv-sub', (alvo) => { s.subclasse = s.subclasse === alvo.dataset.id ? '' : alvo.dataset.id; desenharSubida(); });
registrar('nv-aum-tipo', (alvo) => { s.aum.tipo = alvo.dataset.tipo; desenharSubida(); });
registrar('nv-aum-modo', (alvo) => { s.aum.modo = alvo.dataset.modo; s.aum.a = ''; s.aum.b = ''; desenharSubida(); });
registrar('nv-aum-atr', (alvo) => {
  const id = alvo.dataset.id;
  if (s.aum.modo === 'dois') s.aum.a = s.aum.a === id ? '' : id;
  else if (s.aum.a === id) { s.aum.a = s.aum.b; s.aum.b = ''; }
  else if (s.aum.b === id) s.aum.b = '';
  else if (!s.aum.a) s.aum.a = id;
  else if (!s.aum.b) s.aum.b = id;
  else s.aum.b = id;
  desenharSubida();
});
registrar('nv-talento', (alvo) => {
  s.aum.talento = s.aum.talento === alvo.dataset.id ? '' : alvo.dataset.id;
  s.aum.tAtr = ''; s.aum.tPericia = ''; if (s.aum.talento) s.aum.nomeLivre = '';
  desenharSubida();
});
registrar('nv-talento-atr', (alvo) => { s.aum.tAtr = s.aum.tAtr === alvo.dataset.id ? '' : alvo.dataset.id; desenharSubida(); });
registrar('nv-talento-pericia', (alvo) => { s.aum.tPericia = s.aum.tPericia === alvo.dataset.id ? '' : alvo.dataset.id; desenharSubida(); });
registrar('nv-magia', (alvo) => {
  const { chave, id } = alvo.dataset;
  const nova = novasMagias(classePorUid(s.uid).classe, Number(classePorUid(s.uid).nivel) || 0, subDe(classePorUid(s.uid)));
  s[chave] = alternar(s[chave], id, nova[chave === 'grimorio' ? 'grimorio' : chave]);
  desenharSubida();
});

$('#nivel').addEventListener('input', (ev) => {
  if (ev.target.id === 'nv-manual') {
    s.manual = ev.target.value;
    const g = ganhoPV(classePorUid(s.uid));
    $('.nv-pv').innerHTML = g === null ? 'Role ou digite os PV.' : `+<b>${g}</b> PV → máximo <b>${ficha.pv.max + g}</b>`;
    $('#nv-proximo').disabled = g === null;
    $('#nv-falta').textContent = faltaTexto('pv');
  }
  if (ev.target.id === 'nv-talento-nome') { s.aum.nomeLivre = ev.target.value; if (ev.target.value) { s.aum.talento = ''; s.aum.tAtr = ''; s.aum.tPericia = ''; } }
});
