// Um companheiro na aba Companheiros: a linha (CA, PV e o ataque) e o detalhe, com PV, atributos, ataques, traços e a ficha.
import { ATRIBUTOS, modificador, comSinal } from '../regras.js';
import { tempoRestante, resumoEfeito } from '../efeitos.js';
import { ic } from '../icones.js';
import { esc } from '../nucleo/utilidades.js';
import { contador } from '../nucleo/botoes.js';
import { criaturaPorId, comFormula, formasDe, contextoDaCriatura } from '../nucleo/criaturas.js';
import { campo, texto, selecao } from '../nucleo/campos.js';
import { linha, juntar, leitura, maisCampos, fimDetalhe, excluirDaLista } from '../nucleo/linha.js';
import { catEfeito, efeitosDe, caEfetiva, deslocEfetivo } from '../combate/efeitos-ativos.js';
import { fichaDe, htmlCriatura } from '../mestre/ficha-criatura.js';
import { seloProprio } from '../proprio/marcas.js';
import { camposAjudante, tracosAjudante, resumoAjudante } from './ajudante.js';

const PAPEIS = [['familiar', 'Familiar'], ['montaria', 'Montaria'], ['companheiro', 'Companheiro animal'], ['invocacao', 'Invocação'], ['outro', 'Outro']];

export function nomeND(nd) {
  return { 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' }[nd] || String(nd);
}

/** Forma e círculo do espaço dos companheiros que seguem o personagem. */
function escolhasDeEscala(cp, i, base) {
  if (!base || (!base.formas && !base.magia)) return '';
  const circulos = base.magia ? Array.from({ length: 10 - base.circulo }, (_, k) => [String(base.circulo + k), `${base.circulo + k}º`]) : [];
  return `<div class="grade-2">
        ${base.formas ? selecao(`companheiros.${i}.criatura`, formasDe(base), { rotulo: 'Forma', rerender: true }) : ''}
        ${base.magia ? selecao(`companheiros.${i}.circulo`, circulos, { rotulo: 'Espaço usado', rerender: true }) : ''}
      </div>`;
}

function botoesDoAtaque(cp, a, k, naLinha) {
  const nome = a.n || 'ataque';
  const bt = (acao, rotulo, html) => `<button type="button" class="botao pequeno" data-acao="${acao}" data-uid="${cp.uid}" data-k="${k}" aria-label="${esc(`${rotulo}: ${nome} (${cp.nome || 'companheiro'})`)}">${html}</button>`;
  return `${a.semAcerto ? '' : bt('comp-acerto', 'Rolar ataque', naLinha ? 'Ataque' : `${ic('dado')} ${comSinal(Number(a.acerto) || 0)}`)}${a.dano
    ? bt('comp-dano', 'Rolar dano', naLinha ? 'Dano' : `${esc(a.dano)}${a.tipo ? ` <small>${esc(a.tipo)}</small>` : ''}`) : ''}`;
}

/** Pontos de vida com − e +, e a barra. */
function pvDoCompanheiro(cp, i) {
  const pct = cp.pvMax > 0 ? Math.max(0, Math.min(100, Math.round((cp.pv / cp.pvMax) * 100))) : 0;
  return `<div class="comp-pv">
    ${contador([`data-acao="comp-pv" data-uid="${cp.uid}" data-d="-1"`, 'Tirar 1 PV'],
    `<label class="comp-pv-num"><small>PV</small>${campo(`companheiros.${i}.pv`, { tipo: 'number', modo: 'numeric', rerender: true })}<span>/ ${esc(cp.pvMax)}</span></label>`,
    [`data-acao="comp-pv" data-uid="${cp.uid}" data-d="1"`, 'Dar 1 PV'])}
    <div class="comp-barra"><i style="width:${pct}%"></i></div>
  </div>`;
}

function editarFicha(cp, i, cr, base) {
  const ataques = cp.acoes.map((a, k) => `
    <div class="comp-ed-ataque">
      ${campo(`companheiros.${i}.acoes.${k}.n`, { rotulo: 'Ataque', classe: 'largo', rerender: true })}
      ${campo(`companheiros.${i}.acoes.${k}.acerto`, { rotulo: 'Acerto', tipo: 'number', modo: 'numeric', rerender: true })}
      ${campo(`companheiros.${i}.acoes.${k}.dano`, { rotulo: 'Dano', placeholder: '1d6+2', rerender: true })}
      ${campo(`companheiros.${i}.acoes.${k}.tipo`, { rotulo: 'Tipo', placeholder: 'perfurante', rerender: true })}
      <button type="button" class="link perigo" data-acao="comp-tirar-ataque" data-uid="${cp.uid}" data-k="${k}">Excluir ataque</button>
    </div>`).join('');
  return `
    ${campo(`companheiros.${i}.nome`, { rotulo: 'Nome', rerender: true })}
    <div class="grade-2">
      ${selecao(`companheiros.${i}.papel`, PAPEIS, { rotulo: 'Papel', rerender: true })}
      ${campo(`companheiros.${i}.ca`, { rotulo: 'CA', tipo: 'number', modo: 'numeric', rerender: true })}
      ${campo(`companheiros.${i}.pvMax`, { rotulo: 'PV máximo', tipo: 'number', modo: 'numeric', rerender: true })}
      ${campo(`companheiros.${i}.desloc`, { rotulo: 'Deslocamento', rerender: true })}
    </div>
    ${base ? '' : camposAjudante(cp, i, cr)}
    <div class="comp-ed-atrs">${ATRIBUTOS.map((a) => campo(`companheiros.${i}.atr.${a.id}`, { rotulo: a.sigla, tipo: 'number', modo: 'numeric', rerender: true })).join('')}</div>
    ${campo(`companheiros.${i}.sentidos`, { rotulo: 'Sentidos e perícias', rerender: true })}
    <div class="sub-titulo"><h3>Ataques</h3><button type="button" class="link" data-acao="comp-novo-ataque" data-uid="${cp.uid}" aria-label="Adicionar ataque">+ Adicionar</button></div>
    ${ataques}
    ${texto(`companheiros.${i}.notas`, 'Notas (truques, comandos, de onde veio)', 3).replace('<textarea', '<textarea data-rerender')}`;
}

const textoDaCriatura = (cr, base) => (cr.proprio ? htmlCriatura(fichaDe(cr)) : `<div class="im-texto">
  ${cr.tracos.map((t) => `<p><b>${esc(t.n)}.</b> ${esc(t.d)}</p>`).join('')}
  ${cr.acoes.length ? '<h4>Ações</h4>' : ''}
  ${cr.acoes.map((a) => `<p><b>${esc(a.n)}.</b> ${esc(a.d)}</p>`).join('')}
  <p class="dica">${base ? `Os números seguem seu personagem. Sua CD de magia: ${contextoDaCriatura(base).cd}.` : `Nível de desafio ${nomeND(cr.nd)} · Dados de Vida ${esc(cr.dv)}`}</p>
</div>`);

export function linhaCompanheiro(cp, i) {
  const cr = criaturaPorId(cp.criatura, cp.circulo);
  const base = comFormula(cp.criatura);
  const papel = PAPEIS.find(([v]) => v === cp.papel)?.[1] || '';
  const ca = caEfetiva(cp.uid);
  const caido = cp.pv <= 0;
  const atrs = ATRIBUTOS.map((a) => {
    const v = Number(cp.atr[a.id]) || 10;
    return `<button type="button" class="comp-atr" data-acao="comp-teste" data-uid="${cp.uid}" data-atr="${a.id}" aria-label="Teste de ${a.nome}"><small>${a.sigla}</small><b>${v}</b><span>${comSinal(modificador(v))}</span></button>`;
  }).join('');
  const ataques = cp.acoes.map((a, k) => `
    <li class="comp-ataque"><span class="comp-ataque-nome">${esc(a.n || 'Ataque')}</span>${botoesDoAtaque(cp, a, k, false)}</li>`).join('');
  const efeitos = efeitosDe(cp.uid);
  return linha({
    chave: `comp-${cp.uid}`, classe: caido ? 'caido' : '', nome: esc(cp.nome || 'Companheiro sem nome'), digitado: Boolean(cp.nome) && cp.nome !== cr?.nome,
    apoio: juntar(caido ? 'Caído' : '', papel, resumoAjudante(cp), `CA ${ca}`, `PV ${esc(cp.pv)}/${esc(cp.pvMax)}`),
    acoes: cp.acoes.length === 1 ? botoesDoAtaque(cp, cp.acoes[0], 0, true) : '',
    corpo: `
      ${cr ? `<p class="selos">${cr.proprio ? seloProprio() : ''}<span class="dica">${esc([cr.nome !== cp.nome ? cr.nome : '', `${cr.tamanho} ${cr.tipo}`].filter(Boolean).join(' · '))}</span></p>` : ''}
      ${pvDoCompanheiro(cp, i)}
      ${escolhasDeEscala(cp, i, base)}
      ${efeitos.length ? `<p class="selos">${efeitos.map((ef) => `<span class="selo" title="${esc(resumoEfeito(catEfeito(ef)).join(', '))}">${ic('brilho')} ${esc(ef.nome)} · ${esc(tempoRestante(ef.restam))}</span>`).join('')}</p>` : ''}
      <p class="dica"><b>Deslocamento:</b> ${esc(deslocEfetivo(cp.uid) || '—')}${cp.sentidos ? ` · ${esc(cp.sentidos)}` : ''}</p>
      <div class="comp-atrs">${atrs}</div>
      ${ataques ? `<ul class="comp-ataques">${ataques}</ul>` : ''}
      ${leitura(cp.notas)}
      ${cr ? maisCampos(`mais-comp-texto-${cp.uid}`, `Traços e ações de ${esc(cr.nome)}`, textoDaCriatura(cr, base)) : ''}
      ${tracosAjudante(cp)}
      ${maisCampos(`mais-comp-${cp.uid}`, 'Editar ficha', editarFicha(cp, i, cr, base), !cp.nome)}
      ${fimDetalhe('', excluirDaLista('companheiros', i, 'Excluir companheiro'))}`,
  });
}
