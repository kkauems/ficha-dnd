// Cartão "Ferramentas" da aba Perícias: proficiências em ferramentas, atributo, bônus e atividades especiais.
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { get } from '../nucleo/calculos.js';
import { filtrarFontes, mostrarCartao } from '../nucleo/fontes.js';
import { selecao } from '../nucleo/campos.js';
import { registrarLista, abrirEscolha, itemEscolha } from '../nucleo/janela-escolha.js';
import { ATRIBUTOS } from '../regras.js';
import { toast } from '../interface.js';
import { abrirRolagem } from '../dados-rolagem/rolagem.js';
import {
  FERRAMENTAS, ferramentaPorId, adicionarFerramenta, alternarEspecialista, removerFerramenta, atrDaFerramenta, bonusFerramenta,
} from '../nucleo/ferramentas.js';

const sinal = (n) => (n >= 0 ? `+${n}` : `${n}`);
const OPCOES_ATR = ATRIBUTOS.map((a) => [a.id, a.nome]);

export function cartaoFerramentas() {
  if (!mostrarCartao('Guia de Xanathar', ficha.ferramentas.length)) return '';
  const itens = ficha.ferramentas.map((x, i) => {
    const t = ferramentaPorId(x.id);
    if (!t) return '';
    const bonus = bonusFerramenta(ficha, x, get('nivelTotal'));
    return `
      <li class="magia hab">
        <div class="magia-topo">
          <b>${esc(t.nome)}</b>
          <button class="botao" data-acao="ferramenta-rolar" data-uid="${x.uid}" aria-label="Rolar ${esc(t.nome)}">${sinal(bonus)}</button>
          <button class="icone perigo" data-acao="ferramenta-remover" data-uid="${x.uid}" aria-label="Remover ${esc(t.nome)}">✕</button>
        </div>
        <p class="hab-resumo nota">${esc(t.resumo)}</p>
        <ul class="nota">${t.atividades.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
        <div class="tags">
          <button class="botao ${x.nivel === 2 ? 'destaque' : ''}" data-acao="ferramenta-especialista" data-uid="${x.uid}" aria-pressed="${x.nivel === 2}">${x.nivel === 2 ? '◆ Especialista' : '● Proficiente'}</button>
          ${selecao(`ferramentas.${i}.atr`, [['', `Atributo sugerido (${atrDaFerramenta({ id: x.id, atr: '' }).toUpperCase()})`], ...OPCOES_ATR], { rerender: true })}
        </div>
        <textarea data-campo="ferramentas.${i}.nota" rows="2" placeholder="Anotações (usos combinados com o mestre...)">${esc(x.nota)}</textarea>
      </li>`;
  }).join('');
  return `
    <section class="cartao">
      <h2>Ferramentas <small>Guia de Xanathar</small></h2>
      <ul class="lista-magias">${itens || '<li class="vazio">Nenhuma ferramenta. Adicione as proficiências do seu personagem.</li>'}</ul>
      <button class="botao largo" data-acao="abrir-ferramentas">+ Adicionar ferramenta</button>
    </section>`;
}

registrarLista('ferramenta', (confere) => {
  const minhas = ficha.ferramentas.map((x) => x.id);
  return filtrarFontes(FERRAMENTAS, minhas).filter((t) => confere(t.nome, t.en, t.resumo)).map((t) => itemEscolha(
    'es-ferramenta', t.id, t.nome, t.resumo, { feito: minhas.includes(t.id) })).join('');
});

registrar('abrir-ferramentas', () => abrirEscolha('ferramenta', {
  titulo: 'Ferramenta', sub: 'Proficiência em ferramentas: resumo do que cada uma dá e as atividades especiais.',
}));
registrar('es-ferramenta', (alvo) => {
  const x = adicionarFerramenta(ficha, alvo.dataset.id);
  if (!x) return;
  salvarAgora(ficha);
  desenhar();
  document.querySelector('#escolha')?.close();
  toast(`${ferramentaPorId(x.id).nome} adicionada`, 'sucesso');
});
registrar('ferramenta-especialista', (alvo) => {
  if (alternarEspecialista(ficha, alvo.dataset.uid)) { salvarAgora(ficha); desenhar(); }
});
registrar('ferramenta-remover', (alvo) => {
  removerFerramenta(ficha, alvo.dataset.uid);
  salvarAgora(ficha);
  desenhar();
});
registrar('ferramenta-rolar', (alvo) => {
  const x = ficha.ferramentas.find((y) => y.uid === alvo.dataset.uid);
  const t = x && ferramentaPorId(x.id);
  if (t) abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: t.nome, bonus: bonusFerramenta(ficha, x, get('nivelTotal')) });
});
