// Ficha do combatente, na coluna da Mesa do computador ou na janela do celular: PV, ataques, condições e, nos personagens, o que o mestre consulta.

import { textoForma } from './cartao-sessao.js';
import { CONDICOES } from '../regras.js';
import { esc, M, pjPorUid } from './estado.js';
import { fracao, htmlFicha, carregarMonstros, botoesNatural } from './folha.js';
import { fichaDe, htmlResumo } from './ficha-criatura.js';
import { entradaDe, fora } from './entradas.js';
import { retrato } from './retrato.js';
import { nivelDoPj } from './encontros.js';
import { htmlParaJogadores } from './cartao-sessao.js';
import { htmlPvDoJogador } from './ao-vivo-pedidos.js';
import { htmlLado } from './ficha-enviada.js';
import { htmlUsos } from './usos.js';
import { htmlAtacar } from './atacar.js';
import { criaturaDe } from './editar-combatente.js';
import { botaoVerFicha } from './cartao-convite.js';
import { htmlFichaJogador } from './ficha-jogador.js';
import { htmlOrdem } from './ordem.js';

const numero = (valor, rotulo) => `<div class="mm-num"><b>${valor}</b><small>${rotulo}</small></div>`;

const condicoes = (x) => `
  <h3>Condições</h3>
  <div class="tags condicoes">${CONDICOES.map((c) => `<button type="button" class="tag cond" data-m="cond-alternar" data-id="${c.id}" aria-pressed="${x.cond.includes(c.id)}">${c.nome}</button>`).join('')}</div>`;

/** Os outros do mesmo grupo, para trocar de um para o outro sem voltar à lista. */
function irmaos(x) {
  const membros = entradaDe(x.uid)?.membros || [];
  if (membros.length < 2) return '';
  return `<div class="mm-irmaos" role="group" aria-label="Do mesmo grupo">${membros.map((y) => `<button type="button" class="${fora(y) ? 'fora' : ''}" data-m="painel" data-uid="${y.uid}" aria-pressed="${y.uid === x.uid}" aria-label="${esc(y.nome)}, PV ${y.pv}">${esc(y.nome.match(/\d+$/)?.[0] || y.nome)}</button>`).join('')}</div>`;
}

function painelInimigo(x) {
  if (x.srd && !M.monstros) carregarMonstros();
  const m = criaturaDe(x);
  const ficha = fichaDe(m);
  const fichaHtml = m ? htmlFicha(m, ficha ? htmlResumo(ficha) : '').replace('class="pers-secao"', '') : '';
  const completa = ficha && M.verFicha; // a ficha inteira é longa: as condições sobem para continuar à mão
  const sub = !m ? 'Criatura à mão' : (m.ficha ? [m.tipo, 'Ficha'] : [m.tipo, `ND ${fracao(m.nd)}`, `${m.xp.toLocaleString('pt-BR')} XP`]).join(' · ');
  return `
    <header class="mm-ficha-topo">${retrato(x)}<div><h2>${esc(x.nome)}</h2><p class="dica">${esc(sub)}</p></div></header>
    ${irmaos(x)}
    <button type="button" class="botao largo" data-m="editar-comb" data-uid="${x.uid}">Editar ficha</button>
    <div class="mm-nums">
      ${numero(x.pvMax ? `${x.pv}<i>/${x.pvMax}</i>` : '–', 'PV')}
      ${numero(esc(x.ca) || '–', 'CA')}
      ${numero(`${x.desIni >= 0 ? '+' : '−'}${Math.abs(x.desIni)}`, 'Iniciativa')}
    </div>
    ${x.pvMax ? `
    <div class="mm-pv">
      <button type="button" class="botao perigo" data-m="pv-aplicar" data-t="dano">− Dano</button>
      <input id="mf-qtd" data-de="${x.uid}" type="number" inputmode="numeric" min="0" placeholder="1" aria-label="Quanto (vazio vale 1)">
      <button type="button" class="botao sucesso" data-m="pv-aplicar" data-t="cura">+ Cura</button>
    </div>` : ''}
    ${htmlAtacar(x).replace('class="pers-secao"', '')}
    ${htmlUsos(x).replace('class="pers-secao"', '')}
    ${htmlOrdem(x)}
    ${completa ? condicoes(x) + fichaHtml : fichaHtml + condicoes(x)}
    ${htmlLado(x).replace('class="pers-secao"', '')}
    ${htmlParaJogadores(x).replace('class="pers-secao"', '')}
    <div class="mm-links">${botoesNatural(x)}</div>
    <div class="mm-links">
      ${x.pvMax && x.pv < x.pvMax ? '<button type="button" class="link" data-m="pv-cheio">Voltar ao PV cheio</button>' : ''}
      <button type="button" class="link perigo" data-m="tirar" data-uid="${x.uid}">Tirar do combate</button>
    </div>`;
}

/** `x` é o combatente; fora do combate, vem só o cartão do Grupo (`p`). */
function painelPersonagem(x, p = pjPorUid(x.ref)) {
  const vivo = p && M.aoVivo?.(p.uid);
  const pv = vivo ? numero(`${vivo.pv}<i>/${vivo.pvMax}</i>`, vivo.temp ? `PV, +${vivo.temp} temp.` : 'PV') : numero(esc(p?.pvMax) || '–', 'PV máximo');
  return `
    <header class="mm-ficha-topo">${retrato(x || p)}<div><h2>${esc(x?.nome || p?.nome || 'Sem nome')}</h2><p class="dica">${esc([p?.classe, p?.jogador].filter(Boolean).join(' · ')) || 'Personagem'}</p></div></header>
    ${p ? `
    <div class="mm-nums">${pv}${numero(esc(vivo?.ca || p.ca) || '–', 'CA')}${numero(esc(p.cd) || '–', 'CD de magia')}</div>
    ${vivo?.forma ? `<p class="dica">${textoForma(vivo.forma)}</p>` : ''}
    ${htmlPvDoJogador(p.uid, 'mm-pv')}
    <h3>Passivas</h3>
    <div class="mm-nums">${numero(esc(p.perc) || '–', 'Percepção')}${numero(esc(p.intu) || '–', 'Intuição')}${numero(esc(p.inv) || '–', 'Investigação')}</div>` : ''}
    ${x ? htmlUsos(x).replace('class="pers-secao"', '') : ''}
    ${x ? htmlOrdem(x) : ''}
    ${x ? condicoes(x) : ''}
    ${p ? htmlFichaJogador(p) : ''}
    ${p?.notas.trim() ? `<h3>Notas</h3><p class="mm-notas">${esc(p.notas.trim())}</p>` : ''}
    ${x ? `<div class="mm-links">${botoesNatural(x)}</div>` : ''}
    <div class="mm-links">
      ${p ? `${botaoVerFicha(p.uid)}<button type="button" class="link" data-m="retrato-escolher" data-uid="${p.uid}">${p.foto ? 'Trocar retrato' : 'Escolher retrato'}</button>
      ${p.foto ? `<button type="button" class="link" data-m="retrato-tirar" data-uid="${p.uid}">Excluir retrato</button>` : ''}
      <button type="button" class="link" data-m="abrir-pj" data-uid="${p.uid}">Editar cartão${nivelDoPj(p) ? '' : ' (falta o nível)'}</button>` : ''}
      ${x ? `<button type="button" class="link perigo" data-m="tirar" data-uid="${x.uid}">Tirar do combate</button>` : ''}
    </div>`;
}

export const htmlPainelDoGrupo = (p) => painelPersonagem(null, p);
export const htmlPainel = (x) => (x.tipo === 'pj' ? painelPersonagem(x) : painelInimigo(x));
