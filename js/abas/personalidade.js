// Sugestões de personalidade do antecedente na aba História: sortear ou escolher da lista.
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { toast } from '../interface.js';
import { ic } from '../icones.js';
import { CAMPOS_PERSONALIDADE, sugestoesDoAntecedente, sortearSugestao, usarSugestao } from '../nucleo/personalidade.js';

export function sugestoesPersonalidade() {
  const sug = sugestoesDoAntecedente(ficha.antecedente);
  if (!sug) return '<p class="dica">Escolha um antecedente da lista na aba Ficha para ver sugestões de traços, ideais, vínculos e defeitos.</p>';
  const tipos = Object.entries(CAMPOS_PERSONALIDADE);
  return `
    <details class="sugestoes-personalidade" data-chave="sugestoes">
      <summary>Sugestões do antecedente ${esc(sug.antecedente)}</summary>
      <div class="tags">${tipos.map(([t, [, nome]]) => `<button type="button" class="botao pequeno" data-acao="pers-sortear" data-tipo="${t}">${ic('dado')} ${nome}</button>`).join('')}</div>
      ${tipos.map(([t, [, nome]]) => `
        <p class="dica"><b>${nome}s</b> (toque para acrescentar)</p>
        <ul class="lista-simples">${sug[t].map((x, i) => `<li><button type="button" class="botao pequeno" data-acao="pers-usar" data-tipo="${t}" data-i="${i}">${esc(x)}</button></li>`).join('')}</ul>`).join('')}
    </details>`;
}

const gravar = (texto, tipo) => {
  if (!texto) { toast('Nada novo para acrescentar', 'aviso'); return; }
  salvarAgora(ficha);
  desenhar();
  toast(`${CAMPOS_PERSONALIDADE[tipo][1]} acrescentado`, 'sucesso');
};
registrar('pers-sortear', (alvo) => gravar(sortearSugestao(ficha, alvo.dataset.tipo), alvo.dataset.tipo));
registrar('pers-usar', (alvo) => gravar(usarSugestao(ficha, alvo.dataset.tipo, Number(alvo.dataset.i)), alvo.dataset.tipo));
