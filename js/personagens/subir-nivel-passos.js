// Subir de nível: o HTML de cada passo. O estado (`s`) e as regras ficam em subir-nivel.js e nucleo/nivel-regras.js.
import { ATRIBUTOS, PERICIAS } from '../regras.js';
import { esc } from '../nucleo/utilidades.js';
import { ic } from '../icones.js';
import { ficha } from '../nucleo/estado.js';
import { nomeClasse, get } from '../nucleo/calculos.js';
import { filtrarFontes } from '../nucleo/fontes.js';
import { TALENTOS, bloqueioTalento, talentoPorId } from '../nucleo/talentos.js';
import { LIMITE_ATRIBUTO, folga } from '../nucleo/nivel-regras.js';

const botao = (acao, dados, texto, ativo, extra = '') => `<button type="button" class="tag todas" data-acao="${acao}" ${Object.entries(dados).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} aria-pressed="${ativo}">${texto}${extra}</button>`;

export function passoClasse(s) {
  return `<p class="dica">Em qual classe você sobe de nível?</p><div class="tags nv-opcoes">${ficha.classes.map((x) => botao('nv-classe', { uid: x.uid }, `${esc(nomeClasse(x))} ${esc(x.nivel)}`, x.uid === s.uid)).join('')}</div>`;
}

export function passoPV(s, c, faces, ganho, extras) {
  const con = get('mod', 'con');
  const media = Math.floor(faces / 2) + 1;
  const textoExtras = extras.map(([n, v]) => ` + ${v} (${n})`).join('');
  const resumo = ganho === null ? 'Role ou digite os PV.'
    : s.modo === 'manual' ? `+<b>${ganho}</b> PV → máximo <b>${ficha.pv.max + ganho}</b>`
      : `${s.modo === 'media' ? media : s.rolado} ${con < 0 ? `− ${-con}` : `+ ${con}`} (CON)${textoExtras} = <b>+${ganho}</b> PV → máximo <b>${ficha.pv.max + ganho}</b>`;
  return `<div class="tags nv-opcoes">
      ${botao('nv-modo', { modo: 'media' }, `Média (${media})`, s.modo === 'media')}
      ${botao('nv-modo', { modo: 'rolar' }, `Rolar 1d${faces}`, s.modo === 'rolar')}
      ${botao('nv-modo', { modo: 'manual' }, 'Digitar', s.modo === 'manual')}</div>
    ${s.modo === 'rolar' ? `<button type="button" class="botao largo" data-acao="nv-rolar">${s.rolado ? `${ic('dado')} Saiu ${s.rolado}. Rolar de novo` : `${ic('dado')} Rolar 1d${faces}`}</button>` : ''}
    ${s.modo === 'manual' ? `<label class="campo"><span>PV ganhos neste nível (total, já com CON)</span><input id="nv-manual" type="number" inputmode="numeric" min="0" value="${esc(s.manual)}"></label>` : ''}
    <p class="nv-pv">${resumo}</p>`;
}

export function passoSubclasse(s, opcoes, termo) {
  return `<p class="dica">Neste nível você escolhe ${esc(termo)}. Pode deixar para depois e escolher no cartão da classe.</p>
    <div class="tags nv-opcoes">${opcoes.map((o) => botao('nv-sub', { id: o.id }, esc(o.nome), s.subclasse === o.id)).join('')}</div>
    ${s.subclasse ? `<div class="gc-info"><ul class="lista-simples">${(opcoes.find((o) => o.id === s.subclasse)?.caracteristicas || []).filter(([n]) => n <= s.nivelNovo).map(([n, nome]) => `<li><small>${n}</small> ${esc(nome)}</li>`).join('')}</ul></div>` : ''}`;
}

export function passoAumento(s) {
  const a = s.aum;
  const chips = (acao, atual, extra = {}) => ATRIBUTOS.map((x) => {
    const cheio = folga(ficha, x.id) < 1;
    return `<button type="button" class="tag todas" data-acao="${acao}" data-id="${x.id}" ${cheio ? 'disabled' : ''} aria-pressed="${atual.includes(x.id)}">${x.sigla} ${ficha.atr[x.id]}${extra[x.id] ? ` → ${extra[x.id]}` : ''}</button>`;
  }).join('');
  const tipo = `<div class="tags nv-opcoes">
    ${botao('nv-aum-tipo', { tipo: 'atr' }, 'Aumentar atributos', a.tipo === 'atr')}
    ${botao('nv-aum-tipo', { tipo: 'talento' }, 'Talento', a.tipo === 'talento')}
    ${botao('nv-aum-tipo', { tipo: 'depois' }, 'Decidir depois', a.tipo === 'depois')}</div>`;
  if (a.tipo === 'atr') {
    const alvos = a.modo === 'dois' ? [a.a] : [a.a, a.b];
    const prev = Object.fromEntries(alvos.filter(Boolean).map((id, i, l) => [id, Math.min(LIMITE_ATRIBUTO, (Number(ficha.atr[id]) || 0) + (a.modo === 'dois' ? 2 : 1))]));
    return `${tipo}<div class="tags nv-opcoes">${botao('nv-aum-modo', { modo: 'dois' }, '+2 em um', a.modo === 'dois')}${botao('nv-aum-modo', { modo: 'um-um' }, '+1 em dois', a.modo === 'um-um')}</div>
      <p class="dica">${a.modo === 'dois' ? 'Escolha o atributo que sobe 2.' : 'Escolha dois atributos diferentes, +1 em cada.'} O máximo é ${LIMITE_ATRIBUTO}.</p>
      <div class="tags nv-opcoes">${chips('nv-aum-atr', alvos.filter(Boolean), prev)}</div>`;
  }
  if (a.tipo === 'talento') {
    const lista = filtrarFontes(TALENTOS, ficha.talentos.map((x) => x.id)).filter((t) => !ficha.talentos.some((x) => x.id === t.id) && !bloqueioTalento(t, ficha));
    const t = talentoPorId(a.talento);
    return `${tipo}${lista.length ? `<div class="tags nv-opcoes">${lista.map((x) => botao('nv-talento', { id: x.id }, esc(x.nome), a.talento === x.id)).join('')}</div>` : '<p class="dica">Nenhum talento do app serve para esta ficha. Digite o nome de um talento do livro abaixo.</p>'}
      ${t ? `<div class="gc-info"><p>${esc(t.resumo)}</p>
        ${t.atr?.length ? `<p class="dica">+1 em:</p><div class="tags nv-opcoes">${t.atr.map((id) => botao('nv-talento-atr', { id }, id.toUpperCase(), a.tAtr === id)).join('')}</div>` : ''}
        ${t.pericias?.length ? `<p class="dica">Proficiência em:</p><div class="tags nv-opcoes">${t.pericias.map((id) => botao('nv-talento-pericia', { id }, esc(PERICIAS.find((p) => p.id === id)?.nome || id), a.tPericia === id)).join('')}</div>` : ''}</div>` : ''}
      <label class="campo"><span>Ou outro talento (nome, vira uma característica sua)</span><input id="nv-talento-nome" type="text" value="${esc(a.nomeLivre)}" autocomplete="off"></label>`;
  }
  return `${tipo}<p class="dica">Nada muda agora. Você pode aumentar os atributos na aba Ficha e adicionar talentos na aba Características quando decidir.</p>`;
}

export function passoMagias(s, nova, listas) {
  const bloco = (titulo, chave, qtd, ids) => qtd ? `<h3>${titulo} (${s[chave].length}/${qtd})</h3>
    ${ids.length ? Object.entries(ids.reduce((g, m) => ((g[m.nivel] ||= []).push(m), g), {})).map(([n, ms]) => `${Number(n) ? `<p class="dica">${n}º círculo</p>` : ''}<div class="tags nv-opcoes">${ms.map((m) => botao('nv-magia', { chave, id: m.id }, esc(m.nome), s[chave].includes(m.id))).join('')}</div>`).join('') : '<p class="dica">Nenhuma magia disponível na lista desta classe. Adicione à mão na aba Magias.</p>'}` : '';
  return `<p class="dica">Escolha agora ou deixe para depois no seletor da aba Magias. Pode escolher menos que o máximo.</p>
    ${bloco('Truques novos', 'truques', nova.truques, listas.truques)}
    ${bloco('Magias novas', 'magias', nova.magias, listas.magias)}
    ${bloco('Magias para o grimório', 'grimorio', nova.grimorio, listas.magias)}`;
}

export function passoResumo(c, nivel, ganho, novas, novidades, escolhas, prof) {
  return `<p class="nv-titulo">${esc(nomeClasse(c))} <b>${nivel}</b> → <b>${nivel + 1}</b> <small>(nível total ${get('nivelTotal') + 1})</small></p>
    <div class="gc-numeros"><div class="gc-numero"><small>PV</small><b>+${ganho}</b><small>máx. ${ficha.pv.max + ganho}</small></div>
      <div class="gc-numero"><small>Prof.</small><b>+${prof}</b><small>bônus</small></div>
      <div class="gc-numero"><small>Nível</small><b>${get('nivelTotal') + 1}</b><small>total</small></div></div>
    ${escolhas.length ? `<div class="gc-info"><ul class="lista-simples">${escolhas.map((x) => `<li>${x}</li>`).join('')}</ul></div>` : ''}
    <h3>O que você ganha</h3>
    ${novas.length ? `<ul class="lista-caracteristicas">${novas.map(([n, nome, ehSub]) => `<li class="${ehSub ? 'da-sub' : ''}"><small>${n}</small>${esc(nome)}</li>`).join('')}</ul>` : '<p class="dica">Nenhuma característica nova da classe neste nível.</p>'}
    ${novidades.length ? `<ul class="nv-novidades">${novidades.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}`;
}
