// Aba Companheiros: familiares, montarias, companheiros animais e invocações,
// cada um com CA, PV e ataques para rolar; lista de criaturas na janela de escolher.
import { ATRIBUTOS, modificador, comSinal, novoUid } from '../regras.js';
import { CRIATURAS, CRIATURAS_FORMULA } from '../dados/carregar.js';
import { tempoRestante, resumoEfeito } from '../efeitos.js';
import { toast } from '../interface.js';
import { ic } from '../icones.js';
import { ficha, salvar, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { sinal } from '../nucleo/sinais.js';
import { companheiroPorUid } from '../nucleo/calculos.js';
import { criaturaPorId, comFormula, formasDe, contextoDaCriatura, ataquesDaCriatura, atualizarEscala } from '../nucleo/criaturas.js';
import { livroLigado } from '../nucleo/fontes.js';
import { magiaPorId } from '../nucleo/catalogo.js';
import { campo, texto, selecao, ordenavel } from '../nucleo/campos.js';
import { registrarLista, abrirEscolha, itemEscolha } from '../nucleo/janela-escolha.js';
import { catEfeito, efeitosDe, caEfetiva, deslocEfetivo } from '../combate/efeitos-ativos.js';
import { abrirRolagem } from '../dados-rolagem/rolagem.js';
import { registrarNovoItem } from '../ui/listas.js';
import { fichaDe, htmlCriatura } from '../mestre/ficha-criatura.js';
import { linhaCriar, seloProprio } from '../proprio/marcas.js';
import { camposAjudante, tracosAjudante, resumoAjudante } from './ajudante.js';

const PAPEIS = [['familiar', 'Familiar'], ['montaria', 'Montaria'], ['companheiro', 'Companheiro animal'], ['invocacao', 'Invocação'], ['outro', 'Outro']];
const PAPEL_DO_GRUPO = { familiar: 'familiar', pacto: 'familiar', montaria: 'montaria', besta: 'companheiro', espirito: 'invocacao', classe: 'invocacao' };
const temPactoCorrente = () => ficha.classes.some((c) => Object.values(c.escolhas || {}).flat().includes('corrente'));

function nomeND(nd) {
  return { 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' }[nd] || String(nd);
}

export function novoCompanheiro(cr) {
  const base = {
    uid: novoUid(), criatura: '', nome: '', papel: 'companheiro', ca: 10, pvMax: 4, pv: 4, desloc: '9 m',
    atr: { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 }, sentidos: '', acoes: [], notas: '',
  };
  if (!cr) return base;
  if (comFormula(cr.id)) {
    const cp = { ...base, criatura: cr.id, nome: comFormula(cr.id).nome, papel: cr.tipo === 'besta' && !cr.magia ? 'companheiro' : PAPEL_DO_GRUPO[cr.grupo], sentidos: cr.sentidos };
    if (cr.magia) cp.circulo = cr.circulo;
    atualizarEscala(cp);
    return cp;
  }
  return {
    ...base, criatura: cr.id, nome: cr.nome, papel: PAPEL_DO_GRUPO[cr.grupo] || 'companheiro',
    ca: cr.ca, pvMax: cr.pv, pv: cr.pv, desloc: cr.desloc, atr: { ...cr.atr },
    sentidos: [cr.sentidos, cr.pericias].filter(Boolean).join(' · '),
    acoes: ataquesDaCriatura(cr),
  };
}

registrarNovoItem('companheiros', () => novoCompanheiro(null));

/** Forma e círculo do espaço dos companheiros que seguem o personagem. */
function escolhasDeEscala(cp, i, base) {
  if (!base || (!base.formas && !base.magia)) return '';
  const circulos = base.magia ? Array.from({ length: 10 - base.circulo }, (_, k) => [String(base.circulo + k), `${base.circulo + k}º`]) : [];
  return `<div class="grade-2">
        ${base.formas ? selecao(`companheiros.${i}.criatura`, formasDe(base), { rotulo: 'Forma', rerender: true }) : ''}
        ${base.magia ? selecao(`companheiros.${i}.circulo`, circulos, { rotulo: 'Espaço usado', rerender: true }) : ''}
      </div>`;
}

export function abaCompanheiros() {
  if (ficha.companheiros.filter(atualizarEscala).length) salvar();
  const lista = ficha.companheiros.map((cp, i) => {
    const cr = criaturaPorId(cp.criatura, cp.circulo);
    const base = comFormula(cp.criatura);
    const papel = PAPEIS.find(([v]) => v === cp.papel)?.[1] || '';
    const pct = cp.pvMax > 0 ? Math.max(0, Math.min(100, Math.round((cp.pv / cp.pvMax) * 100))) : 0;
    const atrs = ATRIBUTOS.map((a) => {
      const v = Number(cp.atr[a.id]) || 10;
      return `<button type="button" class="comp-atr" data-acao="comp-teste" data-uid="${cp.uid}" data-atr="${a.id}" aria-label="Teste de ${a.nome}"><small>${a.sigla}</small><b>${v}</b><span>${comSinal(modificador(v))}</span></button>`;
    }).join('');
    const ataques = cp.acoes.map((a, k) => `
      <li class="comp-ataque">
        <span class="comp-ataque-nome">${esc(a.n || 'Ataque')}</span>
        ${a.semAcerto ? '' : `<button type="button" class="botao pequeno" data-acao="comp-acerto" data-uid="${cp.uid}" data-k="${k}">${ic('dado')} ${comSinal(Number(a.acerto) || 0)}</button>`}
        ${a.dano ? `<button type="button" class="botao pequeno" data-acao="comp-dano" data-uid="${cp.uid}" data-k="${k}">${esc(a.dano)}${a.tipo ? ` <small>${esc(a.tipo)}</small>` : ''}</button>` : ''}
      </li>`).join('');
    const editarAtaques = cp.acoes.map((a, k) => `
      <div class="comp-ed-ataque">
        ${campo(`companheiros.${i}.acoes.${k}.n`, { rotulo: 'Ataque', classe: 'largo', rerender: true })}
        ${campo(`companheiros.${i}.acoes.${k}.acerto`, { rotulo: 'Acerto', tipo: 'number', modo: 'numeric', rerender: true })}
        ${campo(`companheiros.${i}.acoes.${k}.dano`, { rotulo: 'Dano', placeholder: '1d6+2', rerender: true })}
        ${campo(`companheiros.${i}.acoes.${k}.tipo`, { rotulo: 'Tipo', placeholder: 'perfurante', rerender: true })}
        <button type="button" class="link perigo" data-acao="comp-tirar-ataque" data-uid="${cp.uid}" data-k="${k}">Tirar ataque</button>
      </div>`).join('');
    return `
    <li class="comp ${cp.pv <= 0 ? 'caido' : ''}">
      <div class="comp-topo">
        <div class="comp-nome">
          ${campo(`companheiros.${i}.nome`, { placeholder: 'Nome', aria: 'Nome do companheiro', rerender: true })}
          <small>${esc([papel, cr && cr.nome !== cp.nome ? cr.nome : '', cr ? `${cr.tamanho} ${cr.tipo}` : '', resumoAjudante(cp)].filter(Boolean).join(' · '))}${cr?.proprio ? ` ${seloProprio()}` : ''}</small>
        </div>
        ${cp.pv <= 0 ? sinal('Caído', 'sinal-caido') : ''}<div class="comp-ca ${caEfetiva(cp.uid) !== (Number(cp.ca) || 0) ? 'com-efeito' : ''}"><small>CA</small><b>${caEfetiva(cp.uid)}</b></div>
      </div>
      <div class="comp-pv">
        <button type="button" class="botao" data-acao="comp-pv" data-uid="${cp.uid}" data-d="-1" aria-label="Tirar 1 PV">−</button>
        <label class="comp-pv-num"><small>PV</small>${campo(`companheiros.${i}.pv`, { tipo: 'number', modo: 'numeric', rerender: true })}<span>/ ${esc(cp.pvMax)}</span></label>
        <button type="button" class="botao" data-acao="comp-pv" data-uid="${cp.uid}" data-d="1" aria-label="Dar 1 PV">+</button>
        <div class="comp-barra"><i style="width:${pct}%"></i></div>
      </div>
      ${escolhasDeEscala(cp, i, base)}
      ${efeitosDe(cp.uid).length ? `<div class="tags comp-efeitos">${efeitosDe(cp.uid).map((ef) => `<span class="tag todas" title="${esc(resumoEfeito(catEfeito(ef)).join(', '))}">${ic('brilho')} ${esc(ef.nome)} · ${esc(tempoRestante(ef.restam))}</span>`).join('')}</div>` : ''}
      <p class="dica comp-linha"><b>Deslocamento:</b> ${esc(deslocEfetivo(cp.uid) || '—')}${cp.sentidos ? ` · ${esc(cp.sentidos)}` : ''}</p>
      <div class="comp-atrs">${atrs}</div>
      ${ataques ? `<ul class="comp-ataques">${ataques}</ul>` : ''}
      ${cr ? `
      <details data-chave="comp-texto-${cp.uid}">
        <summary>Traços e ações de ${esc(cr.nome)}</summary>
        ${cr.proprio ? htmlCriatura(fichaDe(cr)) : `<div class="im-texto">
          ${cr.tracos.map((t) => `<p><b>${esc(t.n)}.</b> ${esc(t.d)}</p>`).join('')}
          ${cr.acoes.length ? '<h4>Ações</h4>' : ''}
          ${cr.acoes.map((a) => `<p><b>${esc(a.n)}.</b> ${esc(a.d)}</p>`).join('')}
          <p class="dica">${base ? `Os números seguem seu personagem. Sua CD de magia: ${contextoDaCriatura(base).cd}.` : `Nível de desafio ${nomeND(cr.nd)} · Dados de Vida ${esc(cr.dv)}`}</p>
        </div>`}
      </details>` : ''}
      ${tracosAjudante(cp)}
      ${cp.notas.trim() ? `<p class="desc-ataque">${esc(cp.notas.trim())}</p>` : ''}
      <details data-chave="comp-editar-${cp.uid}">
        <summary>Editar ficha</summary>
        <div class="comp-editar">
          <div class="grade-2">
            ${selecao(`companheiros.${i}.papel`, PAPEIS, { rotulo: 'Papel', rerender: true })}
            ${campo(`companheiros.${i}.ca`, { rotulo: 'CA', tipo: 'number', modo: 'numeric', rerender: true })}
            ${campo(`companheiros.${i}.pvMax`, { rotulo: 'PV máximo', tipo: 'number', modo: 'numeric', rerender: true })}
            ${campo(`companheiros.${i}.desloc`, { rotulo: 'Deslocamento', rerender: true })}
          </div>
          ${base ? '' : camposAjudante(cp, i, cr)}
          <div class="comp-ed-atrs">${ATRIBUTOS.map((a) => campo(`companheiros.${i}.atr.${a.id}`, { rotulo: a.sigla, tipo: 'number', modo: 'numeric', rerender: true })).join('')}</div>
          ${campo(`companheiros.${i}.sentidos`, { rotulo: 'Sentidos e perícias', rerender: true })}
          ${editarAtaques}
          <button type="button" class="botao" data-acao="comp-novo-ataque" data-uid="${cp.uid}">+ Ataque</button>
          ${texto(`companheiros.${i}.notas`, 'Notas (truques, comandos, de onde veio)', 3)}
          <button type="button" class="link perigo" data-acao="remover" data-lista="companheiros" data-i="${i}">Excluir companheiro</button>
        </div>
      </details>
    </li>`;
  }).join('');

  return `
    <section class="cartao">
      <h2>Familiares e companheiros</h2>
      <p class="dica">Familiar, montaria, companheiro animal ou invocação, cada um com CA, PV e ataques para rolar.</p>
      ${ordenavel('companheiros', `<ul class="lista-comp">${lista || '<li class="vazio">Nenhum companheiro ainda.</li>'}</ul>`)}
      <div class="botoes">
        <button class="botao destaque" data-acao="escolher-criatura">+ Da lista</button>
        <button class="botao" data-acao="adicionar" data-lista="companheiros">+ Personalizado</button>
      </div>
    </section>`;
}

function linhasCriaturas(confere) {
  const grupos = [
    ['proprio', 'Próprios', ''],
    ['familiar', 'Encontrar Familiar', ''],
    ['pacto', 'Pacto da Corrente', temPactoCorrente() ? '' : 'Só bruxos com o Pacto da Corrente.'],
    ['montaria', 'Encontrar Montaria', ''],
    ['besta', 'Bestas (companheiro animal, montaria comum, Metamorfose)', ''],
  ];
  let html = '';
  for (const [g, titulo, aviso] of grupos) {
    const itens = CRIATURAS.filter((c) => c.grupo === g && confere(c.nome, c.en));
    if (!itens.length) continue;
    html += `<li class="subtitulo"><span>${titulo}</span></li>`;
    if (aviso) html += `<li class="vazio">${aviso}</li>`;
    html += itens.map((c) => itemEscolha('es-criatura', c.id, c.nome,
      `${c.tamanho} ${c.tipo} · ND ${nomeND(c.nd)} · CA ${c.ca} · ${c.pv} PV · ${c.desloc}`)).join('');
  }
  for (const [g, titulo] of [['espirito', 'Magias Invocar… (Caldeirão de Tasha)'], ['classe', 'Companheiros de classe (Caldeirão de Tasha)']]) {
    const itens = CRIATURAS_FORMULA.filter((c) => c.grupo === g && livroLigado(c.fonte)
      && confere(c.nome, c.en, c.quem, magiaPorId.get(c.magia)?.nome, ...(c.formas || []).map((f) => f.nome)));
    if (!itens.length) continue;
    html += `<li class="subtitulo"><span>${titulo}</span></li>`;
    html += itens.map((c) => {
      const pronta = criaturaPorId(c.id);
      const de = c.quem || `${magiaPorId.get(c.magia)?.nome}, ${c.circulo}º círculo`;
      return itemEscolha('es-criatura', c.id, c.nome, `${de} · CA ${pronta.ca} · ${pronta.pv} PV${c.formas ? ` · ${c.formas.map((f) => f.nome).join(', ')}` : ''}`);
    }).join('');
  }
  return html + linhaCriar('monstro', 'Criar criatura própria');
}

function adicionarCriatura(id) {
  const cr = criaturaPorId(id);
  if (!cr) return;
  ficha.companheiros.push(novoCompanheiro(cr));
  salvarAgora(ficha);
  $('#escolha').close();
  desenhar();
  toast(`${cr.nome} adicionado`, 'sucesso');
}

function rolarCompanheiro(tipo, uid, arg) {
  const cp = companheiroPorUid(uid);
  if (!cp) return;
  const nome = cp.nome || 'Companheiro';
  if (tipo === 'teste') {
    const a = ATRIBUTOS.find((x) => x.id === arg);
    return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: `${nome}: teste de ${a.nome}`, bonus: modificador(Number(cp.atr[arg]) || 10), compUid: uid });
  }
  const at = cp.acoes[Number(arg)];
  if (!at) return;
  if (tipo === 'acerto') {
    return abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: `${nome}: ${at.n || 'ataque'}`, bonus: Number(at.acerto) || 0, compUid: uid, danoExpr: at.dano ? `${at.dano} ${at.tipo || ''}`.trim() : '', danoTitulo: `Dano: ${at.n || 'ataque'} (${nome})` });
  }
  return abrirRolagem({ tipo: 'dano', titulo: `Dano: ${at.n || 'ataque'} (${nome})`, expr: `${at.dano} ${at.tipo || ''}`.trim(), modo: 'normal', compUid: uid });
}

registrarLista('criatura', linhasCriaturas);

/** Muda a ficha de um companheiro, salva e redesenha. */
function mudarCompanheiro(uid, fn) {
  const cp = companheiroPorUid(uid);
  fn(cp);
  salvarAgora(ficha);
  desenhar();
}

registrar('escolher-criatura', () => abrirEscolha('criatura'));
registrar('es-criatura', (alvo) => adicionarCriatura(alvo.dataset.id));
registrar('comp-teste', (alvo) => rolarCompanheiro('teste', alvo.dataset.uid, alvo.dataset.atr));
registrar('comp-acerto', (alvo) => rolarCompanheiro('acerto', alvo.dataset.uid, alvo.dataset.k));
registrar('comp-dano', (alvo) => rolarCompanheiro('dano', alvo.dataset.uid, alvo.dataset.k));
registrar('comp-pv', (alvo) => {
  const cp = companheiroPorUid(alvo.dataset.uid);
  if (!cp) return;
  cp.pv = Math.max(0, Math.min(Number(cp.pvMax) || 0, (Number(cp.pv) || 0) + Number(alvo.dataset.d)));
  if (cp.pv === 0) toast(`${cp.nome || 'O companheiro'} caiu a 0 PV`, 'aviso');
  salvarAgora(ficha);
  desenhar();
});
registrar('comp-novo-ataque', (alvo) => mudarCompanheiro(alvo.dataset.uid, (cp) => cp?.acoes.push({ n: '', acerto: 0, dano: '', tipo: '' })));
registrar('comp-tirar-ataque', (alvo) => mudarCompanheiro(alvo.dataset.uid, (cp) => cp?.acoes.splice(Number(alvo.dataset.k), 1)));
