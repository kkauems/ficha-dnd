// Aba Perícias: proficiência (nenhuma, proficiente, especialista), percepção passiva e idiomas.
import { termo } from '../nucleo/termo.js';
import { toast } from '../interface.js';
import { PERICIAS } from '../regras.js';
import { ic } from '../icones.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { nomeAtr } from '../nucleo/utilidades.js';
import { texto } from '../nucleo/campos.js';
import { cartaoFerramentas } from './ferramentas.js';

const SIMBOLO_PROF = ['○', '●', '◆'];
const TITULO_PROF = ['Sem proficiência', 'Proficiente', 'Especialista (dobro)'];

export function abaPericias() {
  const linhas = PERICIAS.map((p) => {
    const nivel = ficha.pericias[p.id] || 0;
    return `
      <li>
        <button class="linha-pericia nivel-${nivel}" data-acao="ciclar-pericia" data-id="${p.id}">
          <span class="simbolo" aria-hidden="true">${SIMBOLO_PROF[nivel]}</span>
          <span class="nome">${p.nome} <small>${nomeAtr(p.atr)}</small><span class="so-leitor">: ${TITULO_PROF[nivel]}</span></span>
        </button>
        <span class="bonus" data-calc="pericia:${p.id}"></span>
        <button class="dado" data-acao="rolar" data-tipo="pericia" data-arg="${p.id}" aria-label="Rolar ${p.nome}">${ic('dado')}</button>
      </li>`;
  }).join('');

  return `
    <section class="cartao destaque-linha">
      <h2>Percepção e proficiência</h2>
      <div class="numero-grande"><span data-calc="passiva"></span><small>${termo('passiva', 'Percepção passiva')}</small></div>
      <div class="numero-grande"><span data-calc="prof"></span><small>${termo('prof', 'Proficiência')}</small></div>
    </section>
    <section class="cartao">
      <h2>Perícias</h2>
      <p class="dica">Toque para alternar: ○ nenhuma · ● proficiente · ◆ especialista</p>
      <ul class="lista-pericias">${linhas}</ul>
    </section>
    ${cartaoFerramentas()}
    <section class="cartao">
      <h2>Outras proficiências e idiomas</h2>
      ${texto('proficiencias', '<span class="so-leitor">Outras proficiências e idiomas</span>', 4)}
    </section>`;
}

registrar('ciclar-pericia', (alvo) => {
  const id = alvo.dataset.id;
  const dono = ficha.id;
  const antes = ficha.pericias[id] || 0;
  ficha.pericias[id] = (antes + 1) % 3;
  salvarAgora(ficha);
  desenhar();
  const nome = PERICIAS.find((p) => p.id === id)?.nome || id;
  toast(`${nome}: ${TITULO_PROF[ficha.pericias[id]].toLowerCase()}`, 'info', { acao: { texto: 'Desfazer', aoClicar: () => {
    if (ficha.id !== dono) return;
    ficha.pericias[id] = antes;
    salvarAgora(ficha);
    desenhar();
  } } });
});
