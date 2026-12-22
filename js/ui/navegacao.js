// Navegação e cliques: troca de aba (sub-abas, rolagem guardada, animação), atalhos do topo,
// editor de números calculados e botões data-acao do registro de ações (js/nucleo/acoes.js).
import * as Mestre from '../mestre.js';
import { destacar } from '../interface.js';
import { abaAtual, definirAba } from '../nucleo/estado.js';
import { temAcao, executar } from '../nucleo/acoes.js';
import { $ } from '../nucleo/utilidades.js';
import { AUTO } from '../nucleo/calculos.js';
import { abrirDados } from '../dados-rolagem/bandeja.js';
import { abrirPersonagens, mostrarSecaoPers } from '../personagens/lista.js';
import { esquecerRolagemDaJanela } from './folhas.js';
import { subsDe, grupoDaAba } from './ordem.js';
import { abrirNota } from './nota-rapida.js';
import { abrirEditor } from './editor-valor.js';
import { render } from './tela.js';
import { lembrarFoco } from './foco.js';
import { anunciar } from './anunciar.js';


// Grupos do menu, sub-abas e ordem salva: js/ui/ordem.js.
const ultimaAbaDoGrupo = JSON.parse(sessionStorage.getItem('ficha-dnd:ultimas') || '{}');
if (ultimaAbaDoGrupo.mais === 'notas') ultimaAbaDoGrupo.mais = 'ajustes';
// Onde cada aba estava rolada, para voltar ao mesmo ponto (só nesta sessão).
const rolagemDasAbas = {};

export function irPara(aba) {
  const antes = abaAtual;
  const mudou = aba !== antes;
  if (mudou) rolagemDasAbas[antes] = window.scrollY;
  esquecerRolagemDaJanela();
  definirAba(aba);
  sessionStorage.setItem('ficha-dnd:aba', aba);
  ultimaAbaDoGrupo[grupoDaAba(aba)] = aba;
  sessionStorage.setItem('ficha-dnd:ultimas', JSON.stringify(ultimaAbaDoGrupo));
  render();
  if (!mudou) return window.scrollTo(0, 0);
  // Sem pular para o topo se a barra de sub-abas já está grudada: volta onde a aba estava.
  window.scrollTo(0, rolagemDasAbas[aba] || 0);
  const g = grupoDaAba(aba);
  const ordem = subsDe(g).map(([id]) => id);
  const mesmoGrupo = g === grupoDaAba(antes);
  if (!mesmoGrupo) anunciar(`${subsDe(g).find(([id]) => id === aba)?.[1] || aba}, aberta`);
  const classe = !mesmoGrupo ? 'anim-aba' : ordem.indexOf(aba) > ordem.indexOf(antes) ? 'anim-vem-dir' : 'anim-vem-esq';
  destacar($('#painel'), classe);
}

async function aoClicar(ev) {
  const numero = ev.target.closest('[data-calc]');
  if (numero && AUTO[numero.dataset.calc.split(':')[0]]) {
    ev.preventDefault();
    return abrirEditor(numero.dataset.calc);
  }
  const secaoPers = ev.target.closest('[data-pers]');
  if (secaoPers) return mostrarSecaoPers(secaoPers.dataset.pers);
  if (Mestre.ativo() && ev.target.closest('#topo-retrato, #chip-pv, #chip-ca')) return;
  if (ev.target.closest('#topo-retrato')) return irPara(grupoDaAba(abaAtual) === 'personagem' ? 'ficha' : (ultimaAbaDoGrupo.personagem || 'ficha'));
  if (ev.target.closest('#chip-ca')) return irPara('combate');
  if (ev.target.closest('#chip-dados')) return abrirDados();
  if (ev.target.closest('#chip-nota')) return abrirNota();
  if (ev.target.closest('#topo-trocar')) return abrirPersonagens();
  const alvo = ev.target.closest('[data-acao], [data-aba], [data-grupo], #chip-pv');
  if (!alvo) return;
  if (alvo.id === 'chip-pv') return irPara('combate');
  if (alvo.dataset.aba) return irPara(alvo.dataset.aba);
  if (alvo.dataset.grupo) {
    const g = alvo.dataset.grupo;
    return irPara(grupoDaAba(abaAtual) === g ? abaAtual : (ultimaAbaDoGrupo[g] || subsDe(g)[0][0]));
  }
  const { acao } = alvo.dataset;
  if (!temAcao(acao)) return;
  const devolverFoco = lembrarFoco(); // a ação pode redesenhar a janela ou a lista onde está o botão
  const feito = executar(acao, alvo, ev);
  devolverFoco();
  return feito;
}

document.addEventListener('click', aoClicar);
