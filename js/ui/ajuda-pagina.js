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
import { blocosPaginas, bloco, itens } from '../ajuda/secoes.js';
import { irPara } from './navegacao.js';

/** O conteúdo da janela para a página aberta. Exportado para os testes. */
export function htmlAjuda(textos, id, en) {
  const [nome, resumo, partes] = textos.PAGINAS[id] || Object.values(textos.PAGINAS)[0];
  const outras = blocosPaginas(textos, id, en);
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
