// Janela "Confira a ficha": mostra o que foi lido de um PDF e o que faltou, antes de criar o personagem.
import { registrar } from '../nucleo/acoes.js';
import { $ } from '../nucleo/utilidades.js';
import { lembrarFoco } from '../ui/foco.js';
import { anunciar } from '../ui/anunciar.js';
import { criarRascunho, mudar, concluir } from './rascunho.js';
import { htmlConferencia, htmlFaltas, htmlProficiencias, contagem } from './conferir-tela.js';

let r = null; // o rascunho aberto
let responder = null;

/** Abre a conferência. Devolve a ficha pronta, ou null se a pessoa desistir. */
export function conferirFicha(dados) {
  r = criarRascunho(dados);
  $('#cf-corpo').innerHTML = htmlConferencia(r);
  $('#conferir-ficha').showModal();
  $('#cf-corpo').scrollTop = 0;
  return new Promise((ok) => { responder = ok; });
}

function terminar(ficha) {
  const fn = responder;
  responder = null;
  r = null;
  fn?.(ficha);
}

$('#conferir-ficha').addEventListener('close', () => terminar(null));
registrar('cf-criar', () => {
  if (!r) return;
  const ficha = concluir(r);
  terminar(ficha);
  $('#conferir-ficha').close();
});
registrar('cf-ir', (alvo) => {
  const el = $(`#cf-corpo [data-cf="${alvo.dataset.campoCf}"]`);
  el?.scrollIntoView({ block: 'center' });
  el?.focus();
});

function redesenharProficiencias() {
  const devolver = lembrarFoco();
  $('#cf-prof').innerHTML = htmlProficiencias(r);
  devolver();
}
const PALAVRA = ['sem proficiência', 'proficiente', 'especialista'];
registrar('cf-prof', (alvo) => {
  if (!r) return;
  const { tipo, id } = alvo.dataset;
  const atual = Number(r.ficha[tipo][id]) || 0;
  const novo = tipo === 'resist' ? 1 - atual : (atual + 1) % 3;
  mudar(r, `${tipo}.${id}`, tipo === 'resist' ? novo > 0 : novo);
  redesenharProficiencias();
  anunciar(PALAVRA[novo]);
});

$('#cf-corpo').addEventListener('input', (ev) => {
  const caminho = ev.target.dataset?.cf;
  if (!r || !caminho) return;
  if (caminho.startsWith('fora.')) {
    mudar(r, caminho, ev.target.checked);
    const chave = caminho.split('.')[1];
    $(`[data-cf-grupo="${chave}"] summary small`).textContent = contagem(r, chave);
    return;
  }
  mudar(r, caminho, ev.target.value);
  $('#cf-faltas').innerHTML = htmlFaltas(r);
  // Outra classe tem outras subclasses.
  if (caminho.endsWith('.classe')) {
    const abertos = [...document.querySelectorAll('[data-cf-grupo][open]')].map((d) => d.dataset.cfGrupo);
    const devolver = lembrarFoco();
    $('#cf-corpo').innerHTML = htmlConferencia(r);
    for (const d of document.querySelectorAll('[data-cf-grupo]')) d.open = abertos.includes(d.dataset.cfGrupo);
    devolver();
  } else if (caminho.startsWith('atr.') || caminho.startsWith('classes.')) redesenharProficiencias();
});
