// Botão flutuante "?": explica a página aberta (o que tem e como usar) e, recolhidas, as demais.
// Os textos estão em js/ajuda/, um arquivo por modo e idioma.
import * as ficha from '../ajuda/ficha-pt.js';
import * as fichaEn from '../ajuda/ficha-en.js';
import * as mestre from '../ajuda/mestre-pt.js';
import * as mestreEn from '../ajuda/mestre-en.js';
import * as Mestre from '../mestre.js';
import { idiomaAtual } from '../idioma/preferencia.js';
import { registrar, executar } from '../nucleo/acoes.js';
import { abaAtual } from '../nucleo/estado.js';
import { $, esc } from '../nucleo/utilidades.js';
import { irPara } from './navegacao.js';

const itens = (lista) => `<dl class="ajuda-itens">${lista.map(([nome, texto]) => `<dt>${esc(nome)}</dt><dd>${esc(texto)}</dd>`).join('')}</dl>`;

/** O conteúdo da janela para a página aberta. Exportado para os testes. */
export function htmlAjuda(textos, id, en) {
  const [nome, resumo, partes] = textos.PAGINAS[id] || Object.values(textos.PAGINAS)[0];
  const bloco = (titulo, corpo) => `<details class="guia-secao"><summary>${esc(titulo)}</summary><div class="guia-corpo">${corpo}</div></details>`;
  const outras = Object.entries(textos.PAGINAS).filter(([k]) => k !== id).map(([k, [n, r, p]]) => bloco(n,
    `<p class="dica">${esc(r)}</p>${itens(p)}<button type="button" class="botao largo" data-acao="ajuda-ir" data-pagina="${k}">${en ? 'Go to this page' : 'Ir para esta página'}</button>`)).join('');
  return {
    titulo: `${en ? 'Help' : 'Ajuda'}: ${nome}`,
    corpo: `<p class="dica">${esc(resumo)}</p>${itens(partes)}
      ${bloco(en ? 'On every page' : 'Em todas as páginas', itens(textos.GERAL))}
      <h3>${en ? 'Other pages' : 'Outras páginas'}</h3>${outras}`,
  };
}

function abrir() {
  const noMestre = Mestre.ativo();
  const en = idiomaAtual() === 'en';
  const textos = noMestre ? (en ? mestreEn : mestre) : (en ? fichaEn : ficha);
  const id = noMestre ? Mestre.abaAberta() : abaAtual;
  const { titulo, corpo } = htmlAjuda(textos, id, en);
  $('#aj-titulo').textContent = titulo;
  $('#aj-corpo').innerHTML = corpo;
  $('#aj-tour').hidden = noMestre;
  $('#ajuda-pagina').showModal();
  $('#aj-corpo').scrollTop = 0;
}

function ir(pagina) {
  $('#ajuda-pagina').close();
  if (Mestre.ativo()) Mestre.irParaPagina(pagina); else irPara(pagina);
}

registrar('ajuda-pagina', abrir);
registrar('ajuda-ir', (alvo) => ir(alvo.dataset.pagina));
registrar('ajuda-guia', () => ir('guia'));
registrar('ajuda-tour', (alvo, ev) => { $('#ajuda-pagina').close(); executar('tour', alvo, ev); });
