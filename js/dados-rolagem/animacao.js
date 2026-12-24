// Dados animados na janela de rolagem: números trocando, pouso e vibração curta.
import { $, $$ } from '../nucleo/utilidades.js';
import { prefDados, vibrar } from './preferencias.js';
import { atributosDado } from './estilo.js';

let animacaoDados = 0;

/** Mostra os resultados com dados girando, números trocando e uma vibração curta. */
export function animarDados(totais, classes, r) {
  const caixa = $('#rl-total');
  const resultado = caixa.closest('.rl-resultado');
  const forma = r.tipo === 'dano' ? 'dano' : 'd20';
  const pequeno = totais.length > 2 ? ' pequeno' : '';
  const aparencia = atributosDado();
  caixa.innerHTML = totais.map((t, k) => `<b class="dado-anim ${forma}${pequeno} ${classes[k]}" ${aparencia}><span>${t}</span></b>`).join('');
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nat20 = classes.includes('nat20');
  const nat1 = classes.includes('nat1');
  const id = ++animacaoDados;
  const final = () => {
    resultado.classList.remove('rolando');
    caixa.classList.add('pousou');
    if (nat20) vibrar([40, 60, 40, 60, 160]);
    else if (nat1) vibrar(300);
    else vibrar(25);
  };
  caixa.classList.remove('pousou');
  if (!prefDados().anim || reduzir || r.digitado) return final();

  resultado.classList.add('rolando');
  const numeros = $$('.dado-anim span', caixa);
  const teto = (t) => (r.tipo === 'dano' ? Math.max(4, Math.round(t * 1.6)) : 20 + Math.max(0, r.bonus || 0));
  const inicio = performance.now();
  const duracao = 650;
  let ultimoTique = 0;
  vibrar([12, 50, 12, 50, 12]);
  const passo = (agora) => {
    if (id !== animacaoDados) return;
    const fim = agora - inicio >= duracao;
    // Os números trocam rápido no começo e vão desacelerando.
    if (!fim && agora - ultimoTique > 40 + ((agora - inicio) / duracao) * 90) {
      ultimoTique = agora;
      numeros.forEach((n, k) => { n.textContent = String(1 + Math.floor(Math.random() * teto(totais[k]))); });
    }
    if (fim) {
      numeros.forEach((n, k) => { n.textContent = String(totais[k]); });
      return final();
    }
    requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}
