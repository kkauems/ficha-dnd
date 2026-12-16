// Assistente para subir de nível: PV (média, rolar ou digitar) e o que a classe ganha no nível novo.
import { circuloMaximo } from '../regras.js';
import { SUBCLASSES, TERMO_SUBCLASSE } from '../dados/subclasses.js';
import { toast } from '../interface.js';
import { ic } from '../icones.js';
import { ficha, definirFicha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { subclasseDe } from '../nucleo/catalogo.js';
import { $, esc } from '../nucleo/utilidades.js';
import { classePorUid, nomeClasse, maxRecurso, recursoIlimitado, degrauTruque, get, calc } from '../nucleo/calculos.js';
import { listaCaracteristicas } from '../abas/caracteristicas.js';
import { gruposDaClasse, grupoPorId } from '../abas/escolhas.js';
import { ajustarQueda } from '../combate/vida.js';
import { CLASSES_SEM_PREPARO } from '../magias/lista.js';
import { dado } from '../dados-rolagem/sorteio.js';

let subida = null; // { uid, modo: 'media' | 'rolar' | 'manual', rolado, manual }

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

function nivelSubclasse(classe) {
  const lista = SUBCLASSES[classe];
  if (!lista?.length) return 0;
  return Math.min(...lista[0].caracteristicas.map(([n]) => n));
}

function dadoVidaFaces(c) {
  return Number(String(c.dv || 'd8').replace(/\D/g, '')) || 8;
}

/** PV extras por nível vindos da raça ou da subclasse. */
function pvExtraPorNivel(c) {
  const extras = [];
  if (ficha.racaId === 'anao-colina') extras.push(['Tenacidade Anã', 1]);
  if (c.classe === 'feiticeiro' && c.subclasse === 'draconica') extras.push(['Resiliência Dracônica', 1]);
  return extras;
}

function ganhoPV(c) {
  const faces = dadoVidaFaces(c);
  const con = get('mod', 'con');
  const extra = pvExtraPorNivel(c).reduce((s, [, v]) => s + v, 0);
  let base = null;
  if (subida.modo === 'media') base = Math.floor(faces / 2) + 1;
  else if (subida.modo === 'rolar') base = subida.rolado;
  else base = subida.manual === '' ? null : Math.floor(Number(subida.manual)) || 0;
  if (base === null) return null;
  return subida.modo === 'manual' ? Math.max(0, base) : Math.max(1, base + con + extra);
}

function abrirSubida(uid) {
  const c = classePorUid(uid) || ficha.classes[0];
  if (!c) return toast('Adicione uma classe primeiro.', 'aviso');
  subida = { uid: c.uid, modo: 'media', rolado: null, manual: '' };
  desenharSubida();
  $('#nivel').returnValue = '';
  $('#nivel').showModal();
}

function desenharSubida() {
  const c = classePorUid(subida.uid);
  const nivel = Number(c.nivel) || 0;
  const corpo = $('#nv-corpo');
  if (nivel >= 20) {
    corpo.innerHTML = `<p class="dica">${esc(nomeClasse(c))} já está no nível 20.</p>`;
    $('#nv-confirmar').disabled = true;
    return;
  }
  const antes = fotoNivel(c);
  c.nivel = nivel + 1;
  const depois = fotoNivel(c);
  const novas = listaCaracteristicas(c).filter(([n]) => n === nivel + 1);
  c.nivel = nivel;

  const novidades = [];
  if (depois.prof !== antes.prof) novidades.push(`Bônus de proficiência vai para <b>+${depois.prof}</b>.`);
  const sub = subclasseDe(c);
  const nSub = nivelSubclasse(c.classe);
  if (!sub && nSub && nivel + 1 >= nSub && c.subclasse !== 'outra') novidades.push(`Escolha sua subclasse (${esc(TERMO_SUBCLASSE[c.classe] || 'subclasse')}) no cartão da classe.`);
  if (depois.circulo > antes.circulo) novidades.push(`Agora conjura magias de <b>${depois.circulo}º nível</b>.`);
  const espacos = depois.espacos.map((v, i) => (v > antes.espacos[i] ? `${v - antes.espacos[i]} de ${i + 1}º` : '')).filter(Boolean);
  if (espacos.length) novidades.push(`Espaços de magia novos: ${espacos.join(', ')}.`);
  if (depois.pacto.total > antes.pacto.total) novidades.push(`Espaços de pacto: <b>${depois.pacto.total}</b>.`);
  if (depois.pacto.circulo > antes.pacto.circulo) novidades.push(`Espaços de pacto sobem para o <b>${depois.pacto.circulo}º círculo</b>.`);
  if (depois.truque > antes.truque) novidades.push('Seus truques de dano ganham mais um dado.');
  ficha.recursos.forEach((r, i) => {
    if (depois.recursos[i] !== antes.recursos[i]) novidades.push(`${esc(r.nome)}: ${antes.recursos[i]} → <b>${depois.recursos[i]}</b>.`);
  });
  for (const [id, q] of Object.entries(depois.grupos)) {
    const g = grupoPorId(id);
    const a = antes.grupos[id] || 0;
    if (q > a) novidades.push(`${esc(g.nome)}: ${q - a === 1 ? 'mais uma escolha' : `mais ${q - a} escolhas`} (aba Características).`);
  }
  if (CLASSES_SEM_PREPARO.has(c.classe) || ['mago'].includes(c.classe)) {
    if (depois.circulo || antes.circulo) novidades.push(c.classe === 'mago' ? 'Adicione duas magias novas ao grimório.' : 'Veja se aprende uma magia nova (tabela da classe).');
  }

  const faces = dadoVidaFaces(c);
  const con = get('mod', 'con');
  const extras = pvExtraPorNivel(c);
  const textoExtras = extras.map(([n, v]) => ` + ${v} (${n})`).join('');
  const ganho = ganhoPV(c);

  const opcoesClasse = ficha.classes.length > 1 ? `
    <div class="tags nv-classes">${ficha.classes.map((x) => `<button type="button" class="tag todas" data-acao="nv-classe" data-uid="${x.uid}" aria-pressed="${x.uid === c.uid}">${esc(nomeClasse(x))} ${esc(x.nivel)}</button>`).join('')}</div>` : '';

  corpo.innerHTML = `
    ${opcoesClasse}
    <p class="nv-titulo">${esc(nomeClasse(c))} <b>${nivel}</b> → <b>${nivel + 1}</b> <small>(nível total ${get('nivelTotal') + 1})</small></p>

    <h3>Pontos de vida</h3>
    <div class="tags nv-modos">
      <button type="button" class="tag todas" data-acao="nv-modo" data-modo="media" aria-pressed="${subida.modo === 'media'}">Média (${Math.floor(faces / 2) + 1})</button>
      <button type="button" class="tag todas" data-acao="nv-modo" data-modo="rolar" aria-pressed="${subida.modo === 'rolar'}">Rolar 1d${faces}</button>
      <button type="button" class="tag todas" data-acao="nv-modo" data-modo="manual" aria-pressed="${subida.modo === 'manual'}">Digitar</button>
    </div>
    ${subida.modo === 'rolar' ? `<button type="button" class="botao largo" data-acao="nv-rolar">${subida.rolado ? `${ic('dado')} Saiu ${subida.rolado}. Rolar de novo` : `${ic('dado')} Rolar 1d${faces}`}</button>` : ''}
    ${subida.modo === 'manual' ? `<label class="campo"><span>PV ganhos neste nível (total, já com CON)</span><input id="nv-manual" type="number" inputmode="numeric" min="0" value="${esc(subida.manual)}"></label>` : ''}
    <p class="nv-pv">${ganho === null ? 'Role ou digite os PV.' : subida.modo === 'manual'
      ? `+<b>${ganho}</b> PV → máximo <b>${ficha.pv.max + ganho}</b>`
      : `${subida.modo === 'media' ? Math.floor(faces / 2) + 1 : subida.rolado} ${con < 0 ? `− ${-con}` : `+ ${con}`} (CON)${textoExtras} = <b>+${ganho}</b> PV → máximo <b>${ficha.pv.max + ganho}</b>`}</p>

    <h3>O que você ganha</h3>
    ${novas.length ? `<ul class="lista-caracteristicas">${novas.map(([n, nome, ehSub]) => `<li class="${ehSub ? 'da-sub' : ''}"><small>${n}</small>${esc(nome)}</li>`).join('')}</ul>` : '<p class="dica">Nenhuma característica nova da classe neste nível.</p>'}
    ${novidades.length ? `<ul class="nv-novidades">${novidades.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}`;
  $('#nv-confirmar').disabled = ganho === null;
}

function confirmarSubida() {
  const c = classePorUid(subida.uid);
  const ganho = ganhoPV(c);
  if (ganho === null) return;
  const copia = structuredClone(ficha);
  c.nivel = (Number(c.nivel) || 0) + 1;
  ficha.pv.max = (Number(ficha.pv.max) || 0) + ganho;
  const pvAntesNivel = Number(ficha.pv.atual) || 0;
  ficha.pv.atual = pvAntesNivel + ganho;
  ajustarQueda(pvAntesNivel);
  salvarAgora(ficha);
  desenhar();
  $('#nivel').close();
  toast(`${nomeClasse(c)} nível ${c.nivel}! +${ganho} PV`, 'sucesso', {
    acao: { texto: 'Desfazer', aoClicar: () => { definirFicha(copia); salvarAgora(ficha); desenhar(); } },
  });
}

registrar('subir-nivel', (alvo) => abrirSubida(alvo.dataset.uid));
registrar('nv-classe', (alvo) => {
  subida = { uid: alvo.dataset.uid, modo: subida.modo, rolado: null, manual: '' };
  desenharSubida();
});
registrar('nv-modo', (alvo) => {
  subida.modo = alvo.dataset.modo;
  if (subida.modo === 'rolar' && !subida.rolado) subida.rolado = dado(dadoVidaFaces(classePorUid(subida.uid)));
  desenharSubida();
});
registrar('nv-rolar', () => {
  subida.rolado = dado(dadoVidaFaces(classePorUid(subida.uid)));
  desenharSubida();
});

$('#nivel').addEventListener('input', (ev) => {
  if (ev.target.id !== 'nv-manual') return;
  subida.manual = ev.target.value;
  const c = classePorUid(subida.uid);
  const g = ganhoPV(c);
  $('.nv-pv').innerHTML = g === null ? 'Role ou digite os PV.' : `+<b>${g}</b> PV → máximo <b>${ficha.pv.max + g}</b>`;
  $('#nv-confirmar').disabled = g === null;
});
$('#nivel').addEventListener('close', () => {
  if ($('#nivel').returnValue === 'ok') confirmarSubida();
});
