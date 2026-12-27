// Edição dos campos da ficha (data-campo): grava o valor no caminho, aplica as regras que dependem
// da troca (raça, classe, espaços de magia, queda, concentração) e redesenha ou só recalcula.
import { espacosPorNivel } from '../regras.js';
import { ficha, salvar, salvarAgora } from '../nucleo/estado.js';
import { lerCaminho, gravarCaminho, limitarNumero } from '../nucleo/utilidades.js';
import { maxRecurso, get } from '../nucleo/calculos.js';
import { aplicarRaca, aplicarPresetClasse, aplicarSubclasseConjuradora } from '../abas/ficha.js';
import { editarNotaCarac } from '../abas/caracteristicas.js';
import { ajustarQueda } from '../combate/vida.js';
import { render, atualizarCalculos } from './tela.js';

// Sair do campo com um clique (no X, em Excluir) termina a edição antes de o clique acontecer:
// redesenhar no meio dele trocaria o botão de lugar e o clique se perderia.
let apertado = false;
document.addEventListener('pointerdown', () => { apertado = true; }, true);
for (const fim of ['pointerup', 'pointercancel']) document.addEventListener(fim, () => { apertado = false; }, true);
function redesenharDepois() {
  if (!apertado) return setTimeout(render, 0);
  document.addEventListener('pointerup', () => setTimeout(render, 0), { once: true });
}

function aoEditar(ev) {
  const el = ev.target;
  if (editarNotaCarac(el)) return;
  if (el.dataset?.restam !== undefined) {
    // Contador de recurso grande: o campo mostra quanto resta.
    if (ev.type !== 'change' || el.value === '') return;
    const r = ficha.recursos[Number(el.dataset.restam)];
    const max = maxRecurso(r);
    r.usados = max - Math.min(max, Math.max(0, Math.floor(Number(el.value) || 0)));
    salvarAgora(ficha);
    return render();
  }
  const caminho = el.dataset?.campo;
  if (!caminho) return;
  let valor;
  if (el.dataset.tipo === 'bool') valor = el.checked;
  else if (el.dataset.tipo === 'num') {
    if (el.value === '') return; // espera o usuário terminar de digitar
    valor = Number(el.value);
    if (!Number.isFinite(valor)) return;
    valor = limitarNumero(valor, { min: el.min, max: el.max, inteiro: el.inputMode === 'numeric' }, ev.type === 'change');
    if (valor === null) return; // fora dos limites: espera terminar de digitar
    if (ev.type === 'change' && String(valor) !== el.value) el.value = valor;
  } else valor = el.value;
  const anterior = lerCaminho(ficha, caminho);
  gravarCaminho(ficha, caminho, valor);
  if (caminho === 'magia.espacosAuto' && !valor) {
    // Ao passar para o modo manual, começa dos valores automáticos atuais.
    espacosPorNivel(get('nivelConjurador')).forEach((t, i) => { ficha.magia.espacos[i].total = t; });
  }
  if (caminho === 'racaId') aplicarRaca(anterior);
  if (caminho === 'pv.atual' && ev.type === 'change') ajustarQueda(Number(anterior) || 0);
  if (caminho === 'concentracao' && valor !== anterior) ficha.concRodada = 1;
  const troca = caminho.match(/^classes\.(\d+)\.classe$/);
  if (troca) aplicarPresetClasse(ficha.classes[Number(troca[1])], anterior);
  const sub = caminho.match(/^classes\.(\d+)\.subclasse$/);
  if (sub) aplicarSubclasseConjuradora(ficha.classes[Number(sub[1])]);
  salvar(ficha);
  const redesenhar = el.hasAttribute('data-rerender') || caminho === 'magia.espacosAuto';
  // Campo de texto: redesenha depois que o foco passou para o próximo, para Tab não se perder.
  if (ev.type === 'change' && redesenhar) { if (el.matches('select, [type="checkbox"]')) render(); else redesenharDepois(); }
  else atualizarCalculos();
}

// Campos com tratamento próprio: importar ficha e diário (js/personagens/), foto (js/abas/historia.js),
// preferências dos dados e cor livre do tema (js/abas/ajustes.js).
const CAMPOS_PROPRIOS = ['arquivo-importar', 'cp-diario', 'arquivo-foto', 'pref-anim', 'pref-vibrar', 'tema-cor-livre'];

document.addEventListener('input', aoEditar);
document.addEventListener('change', (ev) => {
  if (CAMPOS_PROPRIOS.includes(ev.target.id)) return;
  aoEditar(ev);
});
