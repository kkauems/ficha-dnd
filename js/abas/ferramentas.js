// Cartão "Ferramentas" da aba Perícias: proficiências em ferramentas, atributo, bônus e atividades especiais.
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { get } from '../nucleo/calculos.js';
import { filtrarFontes, mostrarCartao } from '../nucleo/fontes.js';
import { selecao, texto } from '../nucleo/campos.js';
import { segmentado } from '../nucleo/botoes.js';
import { linha, juntar, leitura, fimDetalhe, linkExcluir, adicionar, vazio, botaoVazio } from '../nucleo/linha.js';
import { excluirComDesfazer } from '../ui/desfazer.js';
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
    return linha({
      chave: `ferramenta-${x.uid}`, nome: esc(t.nome),
      apoio: juntar(x.nivel === 2 ? 'especialista' : 'proficiente', atrDaFerramenta(x).toUpperCase(), esc(t.resumo)),
      acoes: `<button type="button" class="botao pequeno" data-acao="ferramenta-rolar" data-uid="${x.uid}" aria-label="Rolar ${esc(t.nome)}">${sinal(bonus)}</button>`,
      corpo: `
        ${leitura(t.resumo)}
        <ul class="nota">${t.atividades.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
        <div class="campo"><span>Proficiência</span>${segmentado('Proficiência', [1, 2].map((n) => [`data-acao="ferramenta-especialista" data-uid="${x.uid}" data-nivel="${n}"`, n === 2 ? '◆ Especialista' : '● Proficiente', (x.nivel === 2) === (n === 2)]))}</div>
        ${selecao(`ferramentas.${i}.atr`, [['', `Atributo sugerido (${atrDaFerramenta({ id: x.id, atr: '' }).toUpperCase()})`], ...OPCOES_ATR], { rotulo: 'Atributo', rerender: true })}
        ${texto(`ferramentas.${i}.nota`, 'Anotações (usos combinados com o mestre...)', 2)}
        ${fimDetalhe('', linkExcluir(`data-acao="ferramenta-remover" data-uid="${x.uid}"`, 'Excluir ferramenta'))}`,
    });
  }).join('');
  return `
    <section class="cartao">
      <h2>Ferramentas <small>${ficha.ferramentas.length || ''}</small>${adicionar('data-acao="abrir-ferramentas"', 'ferramenta')}</h2>
      ${itens ? `<ul class="lista">${itens}</ul>` : vazio('Nenhuma ferramenta. Adicione as proficiências do seu personagem.', botaoVazio('data-acao="abrir-ferramentas"', 'Adicionar ferramenta'))}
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
  const x = ficha.ferramentas.find((y) => y.uid === alvo.dataset.uid);
  if (!x || (x.nivel === 2) === (alvo.dataset.nivel === '2')) return;
  if (alternarEspecialista(ficha, alvo.dataset.uid)) { salvarAgora(ficha); desenhar(); }
});
registrar('ferramenta-remover', (alvo) => {
  const x = ficha.ferramentas.find((y) => y.uid === alvo.dataset.uid);
  if (x) excluirComDesfazer(alvo, `${ferramentaPorId(x.id)?.nome || 'Ferramenta'} excluída`, () => removerFerramenta(ficha, x.uid));
});
registrar('ferramenta-rolar', (alvo) => {
  const x = ficha.ferramentas.find((y) => y.uid === alvo.dataset.uid);
  const t = x && ferramentaPorId(x.id);
  if (t) abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: t.nome, bonus: bonusFerramenta(ficha, x, get('nivelTotal')) });
});
