// Aba Mesa (menu Mesa, sub-aba Jogar): tudo o que está acontecendo agora e o que dá para fazer com o personagem.
// PV, números, espaços e recursos também formam a coluna de estado do computador (js/abas/lados.js);
// lá, os cartões com data-lado saem desta aba para não aparecerem duas vezes.
import { termo } from '../nucleo/termo.js';
import { CONDICOES } from '../regras.js';
import { ic } from '../icones.js';
import { ficha } from '../nucleo/estado.js';
import { MAGIAS } from '../nucleo/catalogo.js';
import { esc, nomeAtr } from '../nucleo/utilidades.js';
import { contador } from '../nucleo/botoes.js';
import { sinal, sinalPV } from '../nucleo/sinais.js';
import { nomeClasse, get, formatar, calc, maxRecurso } from '../nucleo/calculos.js';
import { campo, pipsEspacos } from '../nucleo/campos.js';
import { vazio } from '../nucleo/linha.js';
import { vazioDe } from '../nucleo/adicionar.js';
import { cartaoEstado } from '../combate/condicoes.js';
import { secaoMorte, avisoCaido, pvMaxEfetivo } from '../combate/vida.js';
import { caBase, chipsCA, caEfetiva, deslocEfetivo, cartaoEfeitos } from '../combate/efeitos-ativos.js';
import { controleRecurso, ehUsoDeCaracteristica, cartaoFonteMagia } from '../combate/recursos.js';
import { magiaPronta } from '../magias/lista.js';
import { podeConjurar } from '../magias/conjurar.js';
import { cartaoForma } from '../combate/forma-selvagem.js';
import { mesaFavoritos } from './mesa-favoritos.js';
import { atalhosMesa, cartaoTestes, cartaoHabilidades, cartaoMochila, cartaoCompanheirosMesa } from './mesa-mais.js';
import './descricao-item.js';

export function mesaPV(ajuste = '') {
  const pv = ficha.pv;
  const max = pvMaxEfetivo();
  const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((pv.atual / max) * 100))) : 0;
  const estadoPV = pv.atual <= 0 ? 'critico' : pct <= 25 ? 'critico' : pct <= 50 ? 'baixo' : '';
  return `
    <section class="cartao mesa-pv ${estadoPV}" data-lado>
      <h2>Pontos de vida</h2>
      <div class="mesa-pv-topo">
        <div class="pv-placar"><span class="pv-atual">${pv.atual}</span><span class="pv-max">/ ${max}</span>
          ${pv.temp > 0 ? `<span class="pv-temp">+${pv.temp} temp.</span>` : ''}${sinalPV(pv.atual, max)}</div>
      </div>
      <div class="mesa-barra"><span style="width:${pct}%"></span></div>
      <div class="pv-acoes">
        <button class="botao perigo" data-acao="dano">− Dano</button>
        <input id="pv-qtd" type="number" inputmode="numeric" min="0" placeholder="1" aria-label="Quantidade">
        <button class="botao sucesso" data-acao="cura">+ Cura</button>
      </div>${ajuste}
    </section>`;
}

/** CA, iniciativa, deslocamento, magia e as condições ativas. `comTestes`: proficiência e percepção passiva. */
export function mesaNumeros({ comTestes = true, comEstado = true, extra = '' } = {}) {
  const conjuradoras = ficha.classes.filter((c) => c.conj !== 'nenhuma');
  // Classes com a mesma CD e o mesmo ataque mágico aparecem juntas, sem repetir os números.
  const gruposConj = [];
  for (const c of conjuradoras) {
    const chave = `${get('cdMagia', c.uid)}|${get('ataqueMagia', c.uid)}`;
    const g = gruposConj.find((x) => x.chave === chave);
    if (g) g.classes.push(c); else gruposConj.push({ chave, classes: [c] });
  }
  const cds = gruposConj.map(({ classes }) => {
    const c = classes[0];
    const nomes = gruposConj.length > 1 ? ` ${esc(classes.map(nomeClasse).join(' e '))}` : ' de magia';
    return `
    <div class="mesa-num"><b data-calc="cdMagia:${c.uid}"></b><small>${termo('cdMagia', `CD${nomes}`)}</small></div>
    <div class="mesa-num"><b data-calc="ataqueMagia:${c.uid}"></b><small>${termo('ataqueMagia', `Ataque mágico${gruposConj.length > 1 ? nomes : ''}`)}</small></div>`;
  }).join('');

  const ativas = CONDICOES.filter((c) => ficha.condicoes.includes(c.id));
  const estado = [
    ficha.concentracao ? `<span class="tag todas com-x mesa-conc">Concentrado: ${esc(ficha.concentracao)} <button type="button" data-acao="fim-concentracao" aria-label="Encerrar concentração">${ic('fechar')}</button></span>` : '',
    ...ativas.map((c) => `<button type="button" class="tag todas aviso" data-acao="regra-condicao" data-id="${c.id}" title="${esc(c.efeito)}">${esc(c.nome)}</button>`),
    ficha.exaustao ? `<span class="selo aviso">Exaustão ${ficha.exaustao}</span>` : '',
  ].filter(Boolean).join('');

  return `
    <section class="cartao" data-lado>
      <h2>Números da mesa</h2>
      <div class="mesa-nums">
        <div class="mesa-num ${caEfetiva() !== caBase() ? 'com-efeito' : ''}"><b>${caEfetiva()}</b><small>${termo('ca', 'CA')}</small>${caEfetiva() !== caBase() ? sinal('com efeito') : ''}</div>
        <button class="mesa-num" data-acao="rolar" data-tipo="iniciativa"><b>${esc(formatar('iniciativa', get('iniciativa')))}</b><small>Iniciativa ${ic('dado')}</small></button>
        <div class="mesa-num ${deslocEfetivo() !== ficha.deslocamento ? 'com-efeito' : ''}"><b>${esc(deslocEfetivo())}</b><small>${termo('deslocamento', 'Deslocamento')}</small>${deslocEfetivo() !== ficha.deslocamento ? sinal('com efeito') : ''}</div>
        ${comTestes ? `<div class="mesa-num"><b data-calc="prof"></b><small>${termo('prof', 'Proficiência')}</small></div>
        <div class="mesa-num"><b data-calc="passiva"></b><small>${termo('passiva', 'Percepção passiva')}</small></div>` : ''}
        ${cds}
      </div>
      <div class="campo mesa-inspiracao"><span>${termo('inspiracao', 'Pontos de inspiração')}</span>
        ${contador(['data-acao="inspiracao" data-delta="-1"', 'Usar inspiração'],
          campo('inspiracao', { tipo: 'number', min: 0, modo: 'numeric', aria: 'Pontos de inspiração' }),
          ['data-acao="inspiracao" data-delta="1"', 'Ganhar inspiração'])}
      </div>
      ${chipsCA()}
      ${comEstado && estado ? `<div class="tags mesa-estado">${estado}</div>` : ''}${extra}
    </section>`;
}

/** Uma linha de bolinhas por nível, com o pacto no fim. */
export function linhasEspacos() {
  const linhas = Array.from({ length: 9 }, (_, i) => ({ total: calc.espaco(i), i })).filter((e) => e.total > 0)
    .map(({ total, i }) => {
      const usados = Math.min(ficha.magia.espacos[i].usados, total);
      return `<li><span class="nivel">${i + 1}º</span><span class="pips">${pipsEspacos(total, usados, 'espaco', `data-nivel="${i}"`, `Espaço de ${i + 1}º nível`)}</span><span class="restam">${total - usados}</span></li>`;
    });
  const pacto = calc.pacto();
  if (pacto.total > 0) {
    const usados = Math.min(ficha.magia.pactoUsados, pacto.total);
    linhas.push(`<li><span class="nivel">P${pacto.circulo || ''}</span><span class="pips">${pipsEspacos(pacto.total, usados, 'pacto', '', 'Espaço de pacto')}</span><span class="restam">${pacto.total - usados}</span></li>`);
  }
  return linhas;
}

/** Espaços de magia e de pacto. A aba Magias põe embaixo o ajuste dos totais (`fim`) e o que dizer sem espaços (`semEspacos`). */
export function mesaEspacos({ semEspacos = '', fim = '' } = {}) {
  const linhas = linhasEspacos();
  const pacto = calc.pacto();
  const extras = ficha.magia.extras.reduce((n, x) => n + (x || 0), 0);
  const recuperar = [
    ficha.magia.espacos.some((e) => e.usados > 0) ? '<button class="link" data-acao="recuperar-espacos">Recuperar todos</button>' : '',
    pacto.total > 0 && ficha.magia.pactoUsados > 0 ? '<button class="link" data-acao="recuperar-pacto">Recuperar pacto</button>' : '',
  ].join(' ');
  return linhas.length || semEspacos ? `<section class="cartao" data-lado><h2>Espaços de magia ${extras ? `<small>${extras} criado${extras > 1 ? 's' : ''}</small>` : ''} ${recuperar}</h2>${linhas.length ? `<ul class="lista-espacos">${linhas.join('')}</ul>` : semEspacos}${fim}</section>` : '';
}

/** Recursos de classe e raça e usos das características. */
export function mesaRecursos() {
  const linhaRecurso = (r, i) => `
    <li class="mesa-recurso"><span>${esc(r.nome || 'Recurso')}</span>${controleRecurso(r, i)}</li>`;
  const recursos = ficha.recursos.map((r, i) => (ehUsoDeCaracteristica(r) ? '' : linhaRecurso(r, i))).join('');
  const usosCarac = ficha.recursos.map((r, i) => (ehUsoDeCaracteristica(r) && maxRecurso(r) > 0 ? linhaRecurso(r, i) : '')).join('');
  return `
    ${recursos ? `<section class="cartao" data-lado><h2>Recursos</h2><ul class="mesa-recursos">${recursos}</ul></section>` : ''}
    ${usosCarac ? `<section class="cartao" data-lado><h2>Usos das características</h2><ul class="mesa-recursos">${usosCarac}</ul></section>` : ''}`;
}

/** Ataque que vem de uma magia de círculo gasta espaço: o botão de conjurar fica junto. */
function conjurarDoAtaque(a) {
  const k = a.origem?.startsWith('magia:') ? ficha.magia.lista.findIndex((m) => m.srd === a.origem.slice(6) && Number(m.nivel) > 0) : -1;
  return k >= 0 ? `<button class="botao pequeno" data-acao="conjurar" data-i="${k}">${ic('brilho')} Conjurar</button>` : '';
}

/** `doAtaque(a)`: botão a mais em cada ataque (na sessão ao vivo, escolher o alvo). */
export function abaMesa({ topo = '', fim = '', doAtaque = () => '' } = {}) {
  const ataques = ficha.ataques.map((a) => `
    <li class="mesa-ataque">
      <div class="mesa-ataque-nome"><button type="button" class="nome-ver" data-acao="info-ataque" data-uid="${a.uid}"><b>${esc(a.nome || 'Ataque')}</b></button>
        <small>${a.modo === 'resist' ? `CD <span data-calc="cdAtaque:${a.uid}"></span> ${esc(nomeAtr(a.resistAtr))}` : a.modo === 'auto' ? 'Acerta sempre' : `<span data-calc="acerto:${a.uid}"></span>`} · <span data-calc="dano:${a.uid}"></span></small></div>
      <div class="mesa-ataque-botoes">
        ${doAtaque(a)}
        ${conjurarDoAtaque(a)}
        ${a.modo === 'resist' || a.modo === 'auto' ? '' : `<button class="botao pequeno" data-acao="rolar-ataque" data-uid="${a.uid}">${ic('dado')} Ataque</button>`}
        <button class="botao pequeno" data-acao="rolar-dano" data-uid="${a.uid}">${ic('dado')} Dano</button>
      </div>
      ${a.descricao?.trim() ? `<p class="desc-ataque">${esc(a.descricao.trim())}</p>` : ''}
    </li>`).join('');

  const magias = ficha.magia.lista.map((m, i) => ({ m, i })).filter(({ m }) => {
    if (m.oculta) return false;
    return magiaPronta(m);
  }).sort((x, y) => Number(x.m.nivel) - Number(y.m.nivel));
  const ocultasProntas = ficha.magia.lista.filter((m) => m.oculta && (m.nome || '').trim() && magiaPronta(m)).length;
  let nivelAnt = null;
  const listaMagias = magias.map(({ m, i }) => {
    const cab = Number(m.nivel) !== nivelAnt ? `<li class="subtitulo"><span>${Number(m.nivel) === 0 ? 'Truques' : `${m.nivel}º`}</span></li>` : '';
    nivelAnt = Number(m.nivel);
    const s = MAGIAS.find((x) => x.id === m.srd);
    return `${cab}<li class="mesa-magia-item"><button class="mesa-magia" data-acao="info-magia" data-i="${i}">${esc(m.nome || 'Magia')}${s?.conc ? ' <small>C</small>' : ''}</button>${podeConjurar(m) ? `<button class="mesa-conjurar" data-acao="conjurar" data-i="${i}" aria-label="Conjurar ${esc(m.nome || 'magia')}">${ic('brilho')}</button>` : ''}</li>`;
  }).join('');

  const temMagia = Boolean(listaMagias || ocultasProntas);
  return `
    ${topo}
    ${atalhosMesa(temMagia)}
    ${secaoMorte()}
    ${avisoCaido()}
    ${cartaoForma()}
    ${mesaPV('<button class="botao fantasma largo botao-temp" data-acao="temp">+ PV temporários</button>')}

    ${mesaNumeros()}

    ${mesaFavoritos({ doAtaque, conjurarDoAtaque })}

    <section class="cartao" data-secao="ataques"><h2>Ataques</h2>${ataques ? `<ul class="mesa-ataques">${ataques}</ul>`
      : vazio('Nenhum ataque ainda.', vazioDe('ataques', 'Adicionar ataque'))}</section>

    ${temMagia ? `<section class="cartao" data-secao="magias"><h2>Magias prontas</h2>${listaMagias ? `<ul class="mesa-magias">${listaMagias}</ul><p class="dica abaixo">Toque no nome para ver a descrição e em ${ic('brilho')} para conjurar.</p>` : ''}${ocultasProntas ? `<p class="dica abaixo">${ocultasProntas} magia${ocultasProntas > 1 ? 's estão ocultas' : ' está oculta'} na aba Magias e não aparece${ocultasProntas > 1 ? 'm' : ''} aqui. <button class="link" data-acao="mostrar-ocultas">Mostrar todas</button></p>` : ''}</section>` : ''}

    ${mesaEspacos()}
    ${cartaoFonteMagia()}
    ${mesaRecursos()}
    ${cartaoTestes()}
    ${cartaoHabilidades()}
    ${cartaoMochila()}
    ${cartaoCompanheirosMesa()}
    ${cartaoEstado()}
    ${cartaoEfeitos()}

    ${fim}

    <section class="cartao" data-secao="descanso">
      <h2>Descanso</h2>
      <div class="botoes">
        <button class="botao" data-acao="descanso-curto">Descanso curto</button>
        <button class="botao destaque" data-acao="descanso-longo">Descanso longo</button>
      </div>
    </section>`;
}
