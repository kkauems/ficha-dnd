// Cartão da raça na aba Ficha: traços, idiomas e em que atributo entra cada bônus.
import { ATRIBUTOS, racaPorId, comSinal } from '../regras.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc, nomeAtr } from '../nucleo/utilidades.js';
import { TASHA, livroLigado } from '../nucleo/fontes.js';
import {
  parcelasDaRaca, podeMoverBonus, ondeEntram, parcelaEscondida, faltaEscolher, moverBonus, aplicarBonusDaRaca, dividirBonus, emTres,
} from '../nucleo/origem.js';
import { descricaoRegra } from '../dados/descricoes-regras.js';
import { seloProprio } from '../proprio/marcas.js';

/** Uma linha por bônus, com os atributos em que ele pode entrar. */
function linhasDeBonus(r, em, mostrar, atributos) {
  return parcelasDaRaca(r, ficha).map((p, k) => (!mostrar(p) || parcelaEscondida(em[k]) ? '' : `
      <p class="dica abaixo">${comSinal(p.valor)} em:</p>
      <div class="tags" role="group" aria-label="Atributo do bônus ${comSinal(p.valor)}">${atributos.map((a) => `<button type="button" class="tag todas" data-acao="raca-bonus-em" data-k="${k}" data-atr="${a.id}" aria-label="${comSinal(p.valor)} em ${a.nome}" aria-pressed="${em[k] === a.id}">${a.sigla}</button>`).join('')}</div>`)).join('');
}

function origemPersonalizada(r, em) {
  if (!podeMoverBonus(r) || (!livroLigado(TASHA) && ficha.racaBonusEm?.raca !== r.id)) return '';
  return `
      <details data-chave="origem-personalizada">
        <summary>Personalizar a origem (${TASHA})</summary>
        <p class="dica">Cada bônus da raça pode ir para outro atributo, um em cada. ${ficha.racaBonusAplicado === r.id ? 'Os atributos mudam na hora.' : ''}</p>
        ${linhasDeBonus(r, em, (p) => p.padrao, ATRIBUTOS)}
        <p class="dica abaixo">Também dá para trocar cada idioma da raça por outro, cada perícia por outra perícia, e proficiências com armas, armaduras ou ferramentas por outras armas simples ou marciais ou ferramentas. Anote as trocas em Proficiências e idiomas.</p>
      </details>`;
}

export function cartaoRaca() {
  const r = racaPorId(ficha.racaId);
  if (!r) return '';
  const em = ondeEntram(ficha, r);
  const bonus = parcelasDaRaca(r, ficha).map((p, k) => `${comSinal(p.valor)} ${em[k] && !parcelaEscondida(em[k]) ? nomeAtr(em[k]) : 'à sua escolha'}`).join(', ');
  const aplicado = ficha.racaBonusAplicado === r.id;
  const falta = faltaEscolher(ficha, r);
  const livres = ATRIBUTOS.filter((a) => !(a.id in r.bonus) || livroLigado(TASHA));
  return `
    <section class="cartao">
      <h2>${esc(r.nome)} <small>${r.proprio ? `${seloProprio('Própria')} ` : ''}${esc(r.desloc)}</small></h2>
      ${descricaoRegra('raca', r.id) ? `<p class="dica">${esc(descricaoRegra('raca', r.id))}</p>` : ''}
      ${bonus ? `<p class="dica"><b>Atributos:</b> ${esc(bonus)}</p>` : ''}
      ${r.tracos.length ? `<ul class="lista-simples">${r.tracos.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <p class="dica"><b>Idiomas:</b> ${esc(r.idiomas)}</p>
      ${r.valores ? `<div class="tags" role="group" aria-label="Como dividir o bônus de atributo">${[[false, '+2 e +1'], [true, '+1 em três']].map(([tres, nome]) => `<button type="button" class="tag todas" data-acao="raca-dividir" data-tres="${tres ? 1 : ''}" aria-pressed="${emTres(ficha, r) === tres}">${nome}</button>`).join('')}</div>` : ''}
      ${linhasDeBonus(r, em, (p) => !p.padrao, livres)}
      ${origemPersonalizada(r, em)}
      ${bonus ? `<button class="botao largo" data-acao="bonus-raca" ${aplicado || falta ? 'disabled' : ''}>
        ${aplicado ? 'Bônus já somados aos atributos' : falta ? 'Escolha os atributos do bônus' : 'Somar bônus aos atributos'}</button>` : ''}
      ${r.proprio ? `<button type="button" class="link" data-acao="proprio-editar" data-id="${r.id}">Editar raça</button>` : ''}
    </section>`;
}

registrar('raca-bonus-em', (alvo) => {
  if (!moverBonus(ficha, racaPorId(ficha.racaId), Number(alvo.dataset.k), alvo.dataset.atr)) return;
  salvarAgora(ficha);
  desenhar();
});

registrar('bonus-raca', () => {
  const r = racaPorId(ficha.racaId);
  if (!r || !aplicarBonusDaRaca(ficha, r)) return;
  toast(`Bônus de ${r.nome} somados aos atributos`, 'sucesso');
  salvarAgora(ficha);
  desenhar();
});

registrar('raca-dividir', (alvo) => {
  if (!dividirBonus(ficha, racaPorId(ficha.racaId), Boolean(alvo.dataset.tres))) return;
  salvarAgora(ficha);
  desenhar();
});
