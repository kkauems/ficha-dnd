// Partes do modo de visualização feitas de números: o alto, testes, ataques, recursos, magias e companheiros.
// Só lê `ficha` e as contas do app; nenhum campo e nenhuma rolagem.
import { ATRIBUTOS, PERICIAS, CONDICOES, racaPorId } from '../regras.js';
import { ficha } from '../nucleo/estado.js';
import { subclasseDe, srdDaMagia } from '../nucleo/catalogo.js';
import { esc, nomeAtr } from '../nucleo/utilidades.js';
import { nomeClasse, get, formatar, calc } from '../nucleo/calculos.js';
import { termo } from '../nucleo/termo.js';
import { sinalPV } from '../nucleo/sinais.js';
import { juntar } from '../nucleo/linha.js';
import { ferramentaPorId, bonusFerramenta } from '../nucleo/ferramentas.js';
import { resumoEfeito } from '../efeitos.js';
import { estadoVida, pvMaxEfetivo } from '../combate/vida.js';
import { catEfeito, caEfetiva, deslocEfetivo } from '../combate/efeitos-ativos.js';
import { apoioRecurso } from '../combate/recursos.js';
import { magiaPronta } from '../magias/lista.js';

/** Item de lista: nome (que abre a descrição, se `abrir` traz os atributos da ação), valor à direita, apoio e texto. */
export function item({ nome, abrir = '', valor = '', apoio = '', texto = '', classe = '' }) {
  const rotulo = abrir ? `<button type="button" class="nome-ver" ${abrir}><b>${nome}</b></button>` : `<b class="vis-nome">${nome}</b>`;
  return `<li class="vis-item ${classe}"><div class="vis-linha">${rotulo}${valor ? `<span class="vis-valor">${valor}</span>` : ''}</div>${apoio ? `<small>${apoio}</small>` : ''}${texto ? `<p class="leitura">${texto}</p>` : ''}</li>`;
}
export const lista = (itens, classe = '') => (itens.length ? `<ul class="vis-lista ${classe}">${itens.join('')}</ul>` : '');
/** Nome digitado pela pessoa: não se traduz. */
export const digitado = (nome, reserva) => (String(nome || '').trim() ? `<span data-sem-traducao>${esc(nome)}</span>` : reserva);
export const texto = (t) => (String(t || '').trim() ? `<span data-sem-traducao>${esc(String(t).trim())}</span>` : '');

const numero = (valor, rotulo) => `<div class="vis-num"><b>${valor}</b><small>${rotulo}</small></div>`;

/** Magia: classes com os mesmos números aparecem juntas. */
function numerosDeMagia() {
  const grupos = new Map();
  for (const c of ficha.classes.filter((x) => x.conj !== 'nenhuma')) {
    const chave = `${get('cdMagia', c.uid)}|${formatar('ataqueMagia', get('ataqueMagia', c.uid))}`;
    grupos.set(chave, [...(grupos.get(chave) || []), nomeClasse(c)]);
  }
  return [...grupos].map(([chave, nomes]) => {
    const [cd, ataque] = chave.split('|');
    const de = grupos.size > 1 ? ` <span>${esc(nomes.join(' e '))}</span>` : '';
    return numero(esc(cd), termo('cdMagia', 'CD de magia') + de) + numero(esc(ataque), termo('ataqueMagia', 'Ataque mágico') + de);
  }).join('');
}

/** O que está acontecendo com o personagem agora: vida, condições, concentração, efeitos. */
function estado() {
  const vida = { morto: 'Morto', estavel: 'Estável', caido: 'Caído' }[estadoVida()];
  const f = ficha;
  return [
    vida ? `<span class="selo aviso">${vida}</span>` : '',
    f.forma ? `<span class="selo destaque"><span>Forma Selvagem</span>: ${esc(f.forma.nome || '')} · PV ${esc(f.forma.pv)}</span>` : '',
    f.concentracao ? `<span class="selo destaque"><span>Concentração</span>: ${esc(f.concentracao)}</span>` : '',
    ...CONDICOES.filter((c) => f.condicoes.includes(c.id)).map((c) => `<button type="button" class="tag todas aviso" data-acao="regra-condicao" data-id="${c.id}">${esc(c.nome)}</button>`),
    f.exaustao ? `<span class="selo aviso">Exaustão ${esc(f.exaustao)}</span>` : '',
    ...(f.efeitos || []).map((ef) => {
      const resumo = resumoEfeito(catEfeito(ef)).join(', ');
      return `<span class="selo"><span>${esc(ef.nome)}</span>${resumo ? `: ${esc(resumo)}` : ''}${ef.custom?.texto ? `<span data-sem-traducao> (${esc(ef.custom.texto)})</span>` : ''}</span>`;
    }),
    Number(f.inspiracao) ? `<span class="selo destaque">Inspiração ${esc(f.inspiracao)}</span>` : '',
  ].filter(Boolean).join('');
}

export function alto() {
  const f = ficha;
  const { pv } = f;
  const max = pvMaxEfetivo();
  const classes = f.classes.filter((c) => c.classe || c.nome).map((c) => {
    const sub = subclasseDe(c)?.nome || c.subclasseNome;
    return `<span>${esc(nomeClasse(c))} ${esc(c.nivel)}</span>${sub ? ` (<span>${esc(sub)}</span>)` : ''}`;
  }).join(' / ');
  const quem = [racaPorId(f.racaId)?.nome || f.raca, f.antecedente, f.alinhamento].filter(Boolean).map((x) => `<span>${esc(x)}</span>`);
  const agora = estado();
  return `
    <header class="vis-alto">
      <h1 ${f.nome ? 'data-sem-traducao' : ''}>${esc(f.nome || 'Sem nome')}</h1>
      <p>${juntar(classes, ...quem)}</p>
      <div class="vis-numeros">
        <div class="vis-num"><b>${esc(pv.atual)}<span>/${esc(max)}</span></b><small>PV${pv.temp > 0 ? ` <span>+${esc(pv.temp)} temp.</span>` : ''}</small>${sinalPV(pv.atual, max)}</div>
        ${numero(esc(caEfetiva()), termo('ca', 'CA'))}
        ${numero(esc(formatar('iniciativa', get('iniciativa'))), termo('iniciativa', 'Iniciativa'))}
        ${numero(esc(deslocEfetivo()), termo('deslocamento', 'Deslocamento'))}
        ${numero(esc(formatar('prof', get('prof'))), termo('prof', 'Proficiência'))}
        ${numero(esc(get('passiva')), termo('passiva', 'Percepção passiva'))}
        ${numerosDeMagia()}
      </div>
      ${agora ? `<div class="tags vis-estado">${agora}</div>` : ''}
    </header>`;
}

const GRAU = ['', 'proficiente', 'especialista'];
const bolinha = (grau) => `<i class="vis-grau g${grau}" aria-hidden="true"></i>`;
const emPalavras = (grau) => (grau ? `<span class="so-leitor">, ${GRAU[grau]}</span>` : '');

export function testes() {
  const f = ficha;
  const atributos = ATRIBUTOS.map((a) => {
    const prof = f.resist[a.id] ? 1 : 0;
    return `<div class="vis-atr"><small>${a.nome}</small><b>${esc(formatar('mod', get('mod', a.id)))}</b><small>${esc(f.atr[a.id])}</small>
      <span class="vis-resist">${bolinha(prof)}<span>Resist.</span> <b>${esc(formatar('resist', get('resist', a.id)))}</b>${emPalavras(prof)}</span></div>`;
  }).join('');
  const pericias = PERICIAS.map((p) => {
    const grau = Number(f.pericias[p.id]) || 0;
    return `<li class="${grau ? 'prof' : ''}">${bolinha(grau)}<span>${p.nome}</span>${emPalavras(grau)}<b>${esc(formatar('pericia', get('pericia', p.id)))}</b></li>`;
  }).join('');
  const nivel = get('nivelTotal');
  const ferramentas = (f.ferramentas || []).map((x) => {
    const t = ferramentaPorId(x.id);
    return t ? item({ nome: esc(t.nome), valor: esc(formatar('pericia', bonusFerramenta(f, x, nivel))), apoio: x.nivel === 2 ? 'especialista' : '', texto: texto(x.nota) }) : '';
  }).filter(Boolean);
  return `
    <div class="vis-atributos">${atributos}</div>
    <ul class="vis-pericias">${pericias}</ul>
    ${ferramentas.length ? `<h3>Ferramentas</h3>${lista(ferramentas)}` : ''}
    ${String(f.proficiencias || '').trim() ? `<h3>Outras proficiências e idiomas</h3><p class="leitura">${texto(f.proficiencias)}</p>` : ''}`;
}

const acerto = (a) => (a.modo === 'auto' ? '<span>Acerta sempre</span>'
  : a.modo === 'resist' ? `<span>CD ${esc(get('cdAtaque', a.uid))} ${esc(nomeAtr(a.resistAtr) || '')}</span>` : esc(formatar('acerto', get('acerto', a.uid))));

export const ataques = () => lista(ficha.ataques.map((a) => item({
  nome: digitado(a.nome, 'Ataque sem nome'), valor: acerto(a), apoio: `<span>${esc(get('dano', a.uid))}</span>`, texto: texto(a.descricao),
})));

export const recursos = () => lista(ficha.recursos.map((r) => {
  const [quanto, recarga] = apoioRecurso(r).split(' · ');
  return item({ nome: esc(r.nome || 'Recurso sem nome'), valor: esc(quanto), apoio: recarga ? esc(recarga) : '' });
}));

/** Espaços que restam no nível, já com o pacto do bruxo. */
function espacos(n) {
  const total = calc.espaco(n - 1);
  const pacto = calc.pacto();
  return [
    total > 0 ? `<span>${total - Math.min(ficha.magia.espacos[n - 1].usados, total)} de ${total} espaços</span>` : '',
    pacto.total > 0 && Number(pacto.circulo) === n ? `<span>${pacto.total - Math.min(ficha.magia.pactoUsados, pacto.total)} de ${pacto.total} de pacto</span>` : '',
  ].filter(Boolean).join(' · ');
}

export function magias() {
  const todas = ficha.magia.lista.map((m, i) => ({ m, i })).filter(({ m }) => (m.nome || '').trim());
  return Array.from({ length: 10 }, (_, n) => {
    const doNivel = todas.filter(({ m }) => Number(m.nivel) === n);
    const resta = n ? espacos(n) : '';
    if (!doNivel.length && !resta) return '';
    const itens = doNivel.map(({ m, i }) => {
      const s = srdDaMagia(m);
      return item({
        nome: s ? esc(m.nome) : digitado(m.nome, ''), abrir: `data-acao="info-magia" data-i="${i}"`, classe: magiaPronta(m) ? '' : 'apagada',
        apoio: juntar(magiaPronta(m) ? '' : '<span>não preparada</span>', s ? `<span>${esc(s.tempo)}</span>` : '', s?.conc ? '<span>concentração</span>' : '', s?.ritual ? '<span>ritual</span>' : ''),
      });
    });
    return `<h3>${n ? `${n}º nível` : 'Truques'}${resta ? ` <small>${resta}</small>` : ''}</h3>${lista(itens)}`;
  }).join('');
}

export const companheiros = () => lista(ficha.companheiros.map((cp) => item({
  nome: digitado(cp.nome, 'Companheiro sem nome'), valor: `PV ${esc(cp.pv)}/${esc(cp.pvMax)}`,
  apoio: juntar(`<span>CA ${esc(caEfetiva(cp.uid))}</span>`, `<span>${esc(deslocEfetivo(cp.uid) || '')}</span>`,
    ...cp.acoes.map((a) => `<span>${esc(a.n || '')}${a.semAcerto ? '' : ` ${Number(a.acerto) < 0 ? '−' : '+'}${Math.abs(Number(a.acerto) || 0)}`}${a.dano ? `, ${esc(a.dano)}` : ''}</span>`)),
  texto: texto(cp.notas),
})));
