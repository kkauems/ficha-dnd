import {
  ATRIBUTOS, PERICIAS, MOEDAS, DADOS_VIDA, CLASSES, TIPOS_CONJURACAO,
  modificador, bonusProficiencia, comSinal, fichaNova, nivelTotal,
  nivelConjurador, espacosPorNivel, espacosPacto, novaClasse, classePorId, novoUid,
  RACAS, racaPorId, RESISTENCIAS_CLASSE, circuloMaximo, listaDaClasse,
  RECURSOS_CLASSE, recursoPreset, FONTE_CRIAR, CONDICOES, EXAUSTAO,
} from './regras.js';
import { MAGIAS_SRD, CARACTERISTICAS_SRD } from './dados/srd.js';
import { MAGIAS_LIVRO } from './dados/livro.js';
import { SUBCLASSES, TERMO_SUBCLASSE, subclassePorId } from './dados/subclasses.js';
import { ARMAS } from './dados/armas.js';
import { guiaHTML, SECOES as SECOES_GUIA } from './guia.js';
import { GRUPOS_OPCOES, ANCESTRAIS, RECURSOS_RACA } from './dados/opcoes.js';
import { ATAQUES_MAGIA_SRD } from './dados/ataques-magia.js';
import { CRIATURAS } from './dados/criaturas.js';
import { EFEITOS_MAGIA, rodadasDe, ehInstantanea, tempoRestante, resumoEfeito, caComEfeitos, deslocComEfeitos } from './efeitos.js';

// Lista de magias do seletor: SRD mais as do Livro do Jogador que faltam, por nível e nome.
const enSRD = new Set(MAGIAS_SRD.map((m) => m.en.toLowerCase()));
const MAGIAS = [...MAGIAS_SRD, ...MAGIAS_LIVRO.filter((m) => !enSRD.has(m.en.toLowerCase()))]
  .sort((a, b) => a.nivel - b.nivel || a.nome.localeCompare(b.nome, 'pt-BR'));
const magiaPorEn = new Map(MAGIAS.map((m) => [m.en.toLowerCase(), m]));

const subclasseDe = (c) => (c ? subclassePorId(c.classe, c.subclasse) : null);

/** Magias extras da subclasse (patrono, domínio, juramento) até o círculo que a classe conjura. */
function magiasDaSubclasse(c) {
  const sub = subclasseDe(c);
  if (!sub?.magias) return [];
  const max = circuloMaximo(c);
  return sub.magias.map((n) => magiaPorEn.get(n.toLowerCase())).filter((m) => m && m.nivel <= max);
}
import { toast, confirmar, animarSaida, destacar } from './interface.js';
import { ic } from './icones.js';
import * as Mestre from './mestre.js';
import { recortarFoto } from './recorte.js';
import {
  carregar, salvar, salvarAgora, exportarJSON, importarJSON, pedirArmazenamentoPersistente,
  listarPersonagens, lerPersonagem, definirAtual, adicionarPersonagem, excluirPersonagem,
  restaurarPersonagem, lerBackup, marcarBackup,
} from './armazenamento.js';

let ficha = carregar();
let abaAtual = sessionStorage.getItem('ficha-dnd:aba') || 'ficha';
if (abaAtual === 'notas') abaAtual = 'ajustes'; // Backup virou parte de Ajustes

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

// ---------- utilidades ----------

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function lerCaminho(obj, caminho) {
  return caminho.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
}

function gravarCaminho(obj, caminho, valor) {
  const partes = caminho.split('.');
  const ultimo = partes.pop();
  const alvo = partes.reduce((o, k) => o[k], obj);
  alvo[ultimo] = valor;
}

const nomeAtr = (id) => ATRIBUTOS.find((a) => a.id === id)?.sigla ?? '';

// ---------- cálculos ----------
// Todo número calculado tem um valor automático (AUTO) e pode ser personalizado:
// o valor personalizado fica em ficha.sobrescritas e vale até o jogador voltar ao automático.
// Os cálculos leem uns aos outros por get(), então um valor personalizado entra nos demais.

const ataquePorUid = (uid) => ficha.ataques.find((a) => a.uid === uid);
const classePorUid = (uid) => ficha.classes.find((c) => c.uid === uid);
const nomeClasse = (c) => c?.nome || classePorId(c?.classe)?.nome || 'Classe';

function modAtaque(a) {
  if (a.atr === 'nenhum') return 0;
  if (a.atr === 'conj') return get('mod', classePorUid(a.classeUid)?.atrConj || 'int');
  if (a.atr === 'acuidade') return Math.max(get('mod', 'for'), get('mod', 'des'));
  return get('mod', a.atr);
}

const recursoPorUid = (uid) => ficha.recursos.find((r) => r.uid === uid);

/** Máximo automático de um recurso de classe (ou o valor digitado, se for um recurso seu). */
const presetDe = (id) => recursoPreset(id) || RECURSOS_RACA.find((x) => x.id === id);
/** Preset do recurso, se a classe (ou a raça) dele ainda existe na ficha. */
function presetAtivo(r) {
  const p = presetDe(r.preset);
  if (!p) return null;
  return p.raca ? (ficha.racaId === p.raca ? p : null) : (classePorUid(r.classeUid) ? p : null);
}

function maxAutoRecurso(r) {
  const p = presetAtivo(r);
  if (p) return p.max(classePorUid(r.classeUid), (atr) => get('mod', atr));
  return Number(r.max) || 0;
}

const maxRecurso = (r) => Math.max(0, Math.floor(get('recursoMax', r.uid)) || 0);

/** Em qual descanso o recurso volta: curto, longo ou nenhum. */
function recargaDe(r) {
  if (r.recarga !== 'auto') return r.recarga;
  const p = presetAtivo(r);
  return p ? p.recarga(classePorUid(r.classeUid)) : 'longo';
}

const nivelBruxo = () => ficha.classes
  .filter((c) => c.conj === 'pacto')
  .reduce((s, c) => s + (Number(c.nivel) || 0), 0);

const AUTO = {
  nivelTotal: () => nivelTotal(ficha.classes),
  prof: () => bonusProficiencia(get('nivelTotal')),
  mod: (atr) => modificador(ficha.atr[atr]),
  resist: (atr) => get('mod', atr) + (ficha.resist[atr] ? get('prof') : 0) + bonusFixoItens('resist'),
  pericia(id) {
    const p = PERICIAS.find((x) => x.id === id);
    return get('mod', p.atr) + (ficha.pericias[id] || 0) * get('prof');
  },
  passiva: () => 10 + get('pericia', 'percepcao'),
  iniciativa: () => get('mod', 'des') + (Number(ficha.iniciativaBonus) || 0),
  acerto(uid) {
    const a = ataquePorUid(uid);
    if (!a) return 0;
    if (a.origem?.startsWith('magia:')) return get('ataqueMagia', a.classeUid) + (Number(a.bonus) || 0) + bonusFixoItens('ataque', uid);
    const arquearia = a.distancia && ['estilo-guerreiro', 'estilo-paladino', 'estilo-patrulheiro'].some((g) => temEscolha(g, 'arquearia')) ? 2 : 0;
    return modAtaque(a) + (a.prof ? get('prof') : 0) + (Number(a.bonus) || 0) + arquearia + bonusFixoItens('ataque', uid);
  },
  cdAtaque(uid) {
    const a = ataquePorUid(uid);
    if (!a) return 0;
    if (a.origem === 'sopro') return 8 + get('mod', 'con') + get('prof');
    return get('cdMagia', a.classeUid) + (Number(a.bonus) || 0);
  },
  dano(uid) {
    const a = ataquePorUid(uid);
    if (!a) return '—';
    return textoDano(expressaoDano(a));
  },
  cdMagia: (uid) => 8 + get('prof') + get('mod', classePorUid(uid)?.atrConj || 'int'),
  ataqueMagia: (uid) => get('prof') + get('mod', classePorUid(uid)?.atrConj || 'int'),
  nivelConjurador: () => nivelConjurador(ficha.classes),
  pactoTotal: () => espacosPacto(nivelBruxo()).total,
  pactoCirculo: () => espacosPacto(nivelBruxo()).circulo,
  peso: () => ficha.inventario.reduce((s, i) => s + (Number(i.qtd) || 0) * (Number(i.peso) || 0), 0),
  carga: () => (Number(ficha.atr.for) || 0) * 7.5,
  recursoMax: (uid) => { const r = recursoPorUid(uid); return r ? maxAutoRecurso(r) : 0; },
};

const TEXTO = new Set(['dano']);

/** Quantos degraus de truque o personagem tem (níveis 5, 11 e 17 aumentam). */
const degrauTruque = () => { const n = get('nivelTotal'); return 1 + (n >= 5) + (n >= 11) + (n >= 17); };
const temEscolha = (grupo, item) => ficha.classes.some((c) => (c.escolhas?.[grupo] || []).includes(item))
  || (ficha.escolhasRaca?.[grupo] || []).includes(item);

/** Dados de dano de um ataque, já com a escala por nível: { vezes, dados, mod, tipo }. */
function expressaoDano(a) {
  let dados = String(a.dano || '').trim();
  let vezes = Math.max(1, Number(a.vezes) || 1);
  const n = get('nivelTotal');
  if (a.escala === 'truque') dados = dados.replace(/^(\d*)d(\d+)/, (_, q, f) => `${(Number(q) || 1) * degrauTruque()}d${f}`);
  if (a.escala === 'raios') vezes = degrauTruque();
  if (a.escala === 'sopro') dados = `${2 + (n >= 6) + (n >= 11) + (n >= 16)}d6`;
  let mod = (a.somarMod ? modAtaque(a) : 0) + (Number(a.bonusDano) || 0);
  if (/\bMOD\b/.test(dados)) {
    dados = dados.replace(/\s*\+\s*MOD\b/, '').trim();
    mod += get('mod', classePorUid(a.classeUid)?.atrConj || 'int');
  }
  if (a.origem === 'magia:eldritch-blast' && !a.somarMod && temEscolha('invocacoes', 'agonizante')) mod += get('mod', 'car');
  mod += bonusDanoCaracteristicas(a);
  mod += bonusFixoItens('dano', a.uid);
  return { vezes, dados, mod, tipo: a.tipoDano || '' };
}

function textoDano({ vezes, dados, mod, tipo }) {
  const parte = mod === 0 ? '' : mod > 0 ? `+${mod}` : `−${Math.abs(mod)}`;
  const base = dados ? `${dados}${parte}` : (mod ? String(mod) : '—');
  return `${vezes > 1 ? `${vezes}× ` : ''}${base}${tipo ? ` ${tipo}` : ''}`;
}
const COM_SINAL = new Set(['prof', 'mod', 'resist', 'pericia', 'iniciativa', 'acerto', 'ataqueMagia']);
const KG = new Set(['peso', 'carga']);

const chaveDe = (tipo, arg) => (arg === undefined || arg === '' ? tipo : `${tipo}:${arg}`);

function personalizado(tipo, arg) {
  const v = ficha.sobrescritas[chaveDe(tipo, arg)];
  return v !== undefined && v !== null && v !== '';
}

function get(tipo, arg) {
  if (personalizado(tipo, arg)) {
    const v = ficha.sobrescritas[chaveDe(tipo, arg)];
    return TEXTO.has(tipo) ? String(v) : Number(v);
  }
  return AUTO[tipo](arg);
}

const fmtKg = (n) => `${(Math.round(n * 10) / 10).toLocaleString('pt-BR')} kg`;

function formatar(tipo, v) {
  if (COM_SINAL.has(tipo)) return comSinal(v);
  if (KG.has(tipo)) return fmtKg(v);
  return String(v);
}

function rotulo(tipo, arg) {
  const atr = ATRIBUTOS.find((a) => a.id === arg)?.nome;
  switch (tipo) {
    case 'nivelTotal': return 'Nível total';
    case 'prof': return 'Bônus de proficiência';
    case 'mod': return `Modificador de ${atr}`;
    case 'resist': return `Teste de resistência de ${atr}`;
    case 'pericia': return PERICIAS.find((p) => p.id === arg)?.nome ?? 'Perícia';
    case 'passiva': return 'Percepção passiva';
    case 'iniciativa': return 'Iniciativa';
    case 'acerto': return `Acerto: ${ataquePorUid(arg)?.nome || 'ataque'}`;
    case 'dano': return `Dano: ${ataquePorUid(arg)?.nome || 'ataque'}`;
    case 'cdAtaque': return `CD: ${ataquePorUid(arg)?.nome || 'ataque'}`;
    case 'cdMagia': return `CD de magia: ${nomeClasse(classePorUid(arg))}`;
    case 'ataqueMagia': return `Ataque mágico: ${nomeClasse(classePorUid(arg))}`;
    case 'nivelConjurador': return 'Nível de conjurador';
    case 'pactoTotal': return 'Espaços de pacto';
    case 'pactoCirculo': return 'Círculo dos espaços de pacto';
    case 'peso': return 'Peso carregado (kg)';
    case 'carga': return 'Capacidade de carga (kg)';
    case 'recursoMax': return `Usos de ${recursoPorUid(arg)?.nome || 'recurso'}`;
    default: return 'Valor';
  }
}

const calc = {
  nivel: () => get('nivelTotal'),
  prof: () => get('prof'),
  nivelConjurador: () => get('nivelConjurador'),
  /** Totais de espaços do 1º ao 9º círculo (automático ou definidos à mão). */
  espacosTotais: () => (ficha.magia.espacosAuto
    ? espacosPorNivel(get('nivelConjurador'))
    : ficha.magia.espacos.map((e) => Number(e.total) || 0)),
  pacto: () => ({ total: Math.max(0, get('pactoTotal')), circulo: get('pactoCirculo') }),
  classe: classePorUid,
  /** Espaços do círculo i+1, somando os criados com Fonte de Magia. */
  espaco: (i) => calc.espacosTotais()[i] + (ficha.magia.extras[i] || 0),
};

let estavaAcimaDaCarga = null;

/** Atualiza só os números calculados, sem redesenhar os campos (mantém o foco). */
function atualizarCalculos() {
  for (const el of $$('[data-calc]')) {
    const [tipo, arg] = el.dataset.calc.split(':');
    if (!AUTO[tipo]) continue;
    el.textContent = formatar(tipo, get(tipo, arg));
    el.classList.toggle('personalizado', personalizado(tipo, arg));
  }
  const pesoEl = $('[data-calc="peso"]');
  const acima = get('peso') > get('carga');
  if (pesoEl) pesoEl.classList.toggle('alerta', acima);
  if (acima && !estavaAcimaDaCarga && pesoEl) toast('Peso acima da capacidade de carga', 'aviso');
  estavaAcimaDaCarga = acima;
  atualizarTopo();
}

// ---------- editor de valores personalizados ----------

function abrirEditor(chave) {
  const [tipo, arg] = chave.split(':');
  const dlg = $('#editor');
  const input = $('#ed-valor');
  dlg.dataset.chave = chave;
  $('#ed-titulo').textContent = rotulo(tipo, arg);
  $('#ed-auto').textContent = formatar(tipo, AUTO[tipo](arg));
  input.type = TEXTO.has(tipo) ? 'text' : 'number';
  input.step = KG.has(tipo) ? '0.1' : '1';
  input.value = personalizado(tipo, arg) ? ficha.sobrescritas[chave] : '';
  input.placeholder = String(AUTO[tipo](arg));
  $('#ed-limpar').hidden = !personalizado(tipo, arg);
  dlg.showModal();
  setTimeout(() => input.focus({ preventScroll: true }), 50);
}

function fecharEditor(acao) {
  const dlg = $('#editor');
  const chave = dlg.dataset.chave;
  const [tipo] = chave.split(':');
  const bruto = $('#ed-valor').value.trim();
  if (acao === 'auto' || (acao === 'salvar' && bruto === '')) {
    Reflect.deleteProperty(ficha.sobrescritas, chave);
  } else if (acao === 'salvar') {
    if (TEXTO.has(tipo)) ficha.sobrescritas[chave] = bruto;
    else {
      const n = Number(bruto.replace(',', '.').replace('−', '-'));
      if (!Number.isFinite(n)) {
        toast('Digite um número.', 'erro');
        return;
      }
      ficha.sobrescritas[chave] = n;
    }
  }
  dlg.close();
  if (acao !== 'cancelar') {
    salvarAgora(ficha);
    render();
    const voltou = acao === 'auto' || bruto === '';
    toast(voltou ? 'Voltou ao valor automático' : 'Valor personalizado salvo', voltou ? 'info' : 'sucesso');
    for (const el of $$(`[data-calc="${chave}"]`)) destacar(el, 'anim-pop');
  }
}

/** Ao tirar um ataque ou classe da ficha, tira também os valores personalizados dele. */
function limparSobrescritas(uid) {
  if (!uid) return;
  for (const k of Object.keys(ficha.sobrescritas)) {
    if (k.endsWith(`:${uid}`)) Reflect.deleteProperty(ficha.sobrescritas, k);
  }
}

function atualizarTopo() {
  $('#topo-nome').textContent = ficha.nome || 'Novo personagem';
  const foto = /^data:image\//.test(ficha.historia.foto) ? ficha.historia.foto : '';
  const avatar = $('#topo-foto');
  avatar.hidden = !foto;
  if (foto && avatar.getAttribute('src') !== foto) avatar.src = foto;
  $('#topo-inicial').hidden = Boolean(foto);
  $('#topo-inicial').textContent = (ficha.nome.trim()[0] || '?').toUpperCase();
  const sub = ficha.classes
    .map((c) => `${c.nome || classePorId(c.classe)?.nome || 'Classe'} ${c.nivel}`)
    .join(' / ');
  $('#topo-sub').textContent = sub;
  const pv = ficha.pv;
  $('#topo-pv').textContent = `${pv.atual}${pv.temp > 0 ? `+${pv.temp}` : ''}/${pv.max}`;
  const caAgora = caEfetiva();
  $('#topo-ca').textContent = caAgora;
  $('#chip-ca').classList.toggle('com-efeito', caAgora !== caBase());
  const insp = Number(ficha.inspiracao) || 0;
  $('#topo-insp').hidden = insp <= 0;
  $('#topo-insp').innerHTML = `${ic('estrela')}${insp > 1 ? insp : ''}`;
  const pct = pv.max > 0 ? pv.atual / pv.max : 1;
  const chip = $('#chip-pv');
  const vida = estadoVida();
  chip.classList.toggle('baixo', pct <= 0.5 && pct > 0.25);
  chip.classList.toggle('critico', pct <= 0.25);
  chip.classList.toggle('caido', vida !== 'ok');
  $('#topo-pv-icone').innerHTML = vida === 'morto' ? ic('caveira') : vida === 'ok' ? '' : ic('alerta');
  $('#topo-pv-icone').hidden = vida === 'ok';
}

// ---------- campos ----------

function campo(caminho, { rotulo, tipo = 'text', min, max, classe = '', placeholder = '', modo, rerender } = {}) {
  const valor = lerCaminho(ficha, caminho);
  const attrs = [
    `data-campo="${caminho}"`,
    `type="${tipo}"`,
    `value="${esc(valor)}"`,
    placeholder ? `placeholder="${esc(placeholder)}"` : '',
    min !== undefined ? `min="${min}"` : '',
    max !== undefined ? `max="${max}"` : '',
    modo ? `inputmode="${modo}"` : '',
    tipo === 'number' ? 'data-tipo="num"' : '',
    rerender ? 'data-rerender' : '',
    'autocomplete="off"',
  ].filter(Boolean).join(' ');
  const input = `<input ${attrs}>`;
  return rotulo ? `<label class="campo ${classe}"><span>${rotulo}</span>${input}</label>` : input;
}

/** A caixa cresce com o texto (até 60% da tela; depois rola por dentro). */
function ajustarAltura(t) {
  if (!t.offsetParent) return;
  t.style.height = 'auto';
  const max = Math.round(window.innerHeight * 0.6);
  const alvo = t.scrollHeight + 2;
  t.style.height = `${Math.min(alvo, max)}px`;
  t.classList.toggle('rolando', alvo > max);
}

function texto(caminho, rotulo, linhas = 5) {
  return `<label class="campo"><span>${rotulo}</span><textarea data-campo="${caminho}" rows="${linhas}">${esc(lerCaminho(ficha, caminho))}</textarea></label>`;
}

function selecao(caminho, opcoes, { rotulo, rerender } = {}) {
  const atual = String(lerCaminho(ficha, caminho));
  const ops = opcoes.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === atual ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const sel = `<select data-campo="${caminho}" ${rerender ? 'data-rerender' : ''}>${ops}</select>`;
  return rotulo ? `<label class="campo"><span>${rotulo}</span>${sel}</label>` : sel;
}

function marcador(caminho, rotulo) {
  const v = lerCaminho(ficha, caminho);
  return `<label class="marcador"><input type="checkbox" data-campo="${caminho}" data-tipo="bool" ${v ? 'checked' : ''}><span>${rotulo}</span></label>`;
}

// ---------- abas ----------

function abaFicha() {
  const atributos = ATRIBUTOS.map((a) => `
    <div class="atributo">
      <span class="sigla" title="${a.nome}">${a.sigla}</span>
      <button class="dado dado-atr" data-acao="rolar" data-tipo="mod" data-arg="${a.id}" aria-label="Rolar teste de ${a.nome}">${ic('dado')}</button>
      <span class="mod" data-calc="mod:${a.id}"></span>
      ${campo(`atr.${a.id}`, { tipo: 'number', min: 1, max: 30, modo: 'numeric', classe: 'valor' })}
    </div>`).join('');

  const resist = ATRIBUTOS.map((a) => `
    <li>
      <label class="linha-prof">
        <input type="checkbox" data-campo="resist.${a.id}" data-tipo="bool" ${ficha.resist[a.id] ? 'checked' : ''}>
        <span class="nome">${a.nome}</span>
        <span class="bonus" data-calc="resist:${a.id}"></span>
      </label>
      <button class="dado" data-acao="rolar" data-tipo="resist" data-arg="${a.id}" aria-label="Rolar resistência de ${a.nome}">${ic('dado')}</button>
    </li>`).join('');

  return `
    <section class="cartao">
      <div class="grade-2">
        ${campo('nome', { rotulo: 'Nome do personagem', classe: 'largo' })}
        ${selecao('racaId', [['', 'Escolha a raça'], ...RACAS.map((r) => [r.id, r.nome]), ['outra', 'Outra']], { rotulo: 'Raça', rerender: true })}
        ${ficha.racaId === 'outra' ? campo('raca', { rotulo: 'Nome da raça' }) : ''}
        ${campo('antecedente', { rotulo: 'Antecedente' })}
        ${campo('alinhamento', { rotulo: 'Alinhamento' })}
        ${campo('xp', { rotulo: 'Experiência (XP)', tipo: 'number', min: 0, modo: 'numeric' })}
      </div>
    </section>

    ${cartaoRaca()}

    <section class="cartao">
      <h2>Classes <small>Nível total <b data-calc="nivelTotal"></b></small></h2>
      <ul class="lista-classes">${ficha.classes.map(cartaoClasse).join('')}</ul>
      <button class="botao destaque largo" data-acao="subir-nivel">${ic('subir')} Subir de nível</button>
      <button class="botao largo" data-acao="adicionar" data-lista="classes">+ Adicionar classe (multiclasse)</button>
    </section>

    <section class="cartao">
      <h2>Atributos <small>Proficiência <b data-calc="prof"></b></small></h2>
      <div class="atributos">${atributos}</div>
      <p class="dica abaixo">Toque em qualquer número calculado para colocar um valor seu. Números em dourado estão personalizados.</p>
    </section>

    <section class="cartao">
      <h2>Testes de resistência</h2>
      <ul class="lista-prof">${resist}</ul>
    </section>`;
}

const OPCOES_CLASSE = [['', 'Escolha a classe'], ...CLASSES.map((c) => [c.id, c.nome])];
const OPCOES_ATR_CONJ = ATRIBUTOS.map((a) => [a.id, a.nome]);

function cartaoClasse(c, i) {
  const podeRemover = ficha.classes.length > 1;
  return `
    <li class="classe">
      <div class="classe-topo">
        ${selecao(`classes.${i}.classe`, OPCOES_CLASSE, { rerender: true })}
        <label class="mini"><small>Nível</small>${campo(`classes.${i}.nivel`, { tipo: 'number', min: 1, max: 20, modo: 'numeric', rerender: true })}</label>
        ${podeRemover ? `<button class="icone perigo" data-acao="remover" data-lista="classes" data-i="${i}" aria-label="Remover classe">✕</button>` : ''}
      </div>
      ${campoSubclasse(c, i)}
      <details data-chave="classe-${c.uid}">
        <summary>Dado de vida, conjuração e características</summary>
        <div class="grade-2">
          ${campo(`classes.${i}.nome`, { rotulo: 'Nome exibido (ex.: Mago Evocador)', classe: 'largo' })}
          ${selecao(`classes.${i}.dv`, DADOS_VIDA.map((d) => [d, d]), { rotulo: 'Dado de vida' })}
          ${selecao(`classes.${i}.atrConj`, OPCOES_ATR_CONJ, { rotulo: 'Atributo de conjuração' })}
          <div class="largo">${selecao(`classes.${i}.conj`, TIPOS_CONJURACAO, { rotulo: 'Conjuração', rerender: true })}</div>
        </div>
        ${caracteristicasClasse(c)}
      </details>
    </li>`;
}

function campoSubclasse(c, i) {
  const opcoes = SUBCLASSES[c.classe];
  if (!opcoes) {
    return c.classe ? `<div class="classe-sub">${campo(`classes.${i}.subclasseNome`, { rotulo: 'Subclasse', placeholder: 'Nome da subclasse' })}</div>` : '';
  }
  const lista = [['', 'Ainda não escolhida'], ...opcoes.map((s) => [s.id, s.fonte ? `${s.nome} (${s.fonte})` : s.nome]), ['outra', 'Outra (digitar)']];
  return `
    <div class="classe-sub">
      ${selecao(`classes.${i}.subclasse`, lista, { rotulo: TERMO_SUBCLASSE[c.classe] || 'Subclasse', rerender: true })}
      ${c.subclasse === 'outra' ? campo(`classes.${i}.subclasseNome`, { rotulo: 'Nome da subclasse' }) : ''}
    </div>`;
}

const SIMBOLO_PROF = ['○', '●', '◆'];
const TITULO_PROF = ['Sem proficiência', 'Proficiente', 'Especialista (dobro)'];

function abaPericias() {
  const linhas = PERICIAS.map((p) => {
    const nivel = ficha.pericias[p.id] || 0;
    return `
      <li>
        <button class="linha-pericia nivel-${nivel}" data-acao="ciclar-pericia" data-id="${p.id}" aria-label="${p.nome}: ${TITULO_PROF[nivel]}">
          <span class="simbolo">${SIMBOLO_PROF[nivel]}</span>
          <span class="nome">${p.nome} <small>${nomeAtr(p.atr)}</small></span>
          <span class="bonus" data-calc="pericia:${p.id}"></span>
        </button>
        <button class="dado" data-acao="rolar" data-tipo="pericia" data-arg="${p.id}" aria-label="Rolar ${p.nome}">${ic('dado')}</button>
      </li>`;
  }).join('');

  return `
    <section class="cartao destaque-linha">
      <div class="numero-grande"><span data-calc="passiva"></span><small>Percepção passiva</small></div>
      <div class="numero-grande"><span data-calc="prof"></span><small>Proficiência</small></div>
    </section>
    <section class="cartao">
      <h2>Perícias</h2>
      <p class="dica">Toque para alternar: ○ nenhuma · ● proficiente · ◆ especialista</p>
      <ul class="lista-pericias">${linhas}</ul>
    </section>
    <section class="cartao">
      ${texto('proficiencias', 'Outras proficiências e idiomas', 4)}
    </section>`;
}

const OPCOES_ATR_ATAQUE = [
  ['for', 'FOR'], ['des', 'DES'], ['acuidade', 'FOR ou DES (acuidade)'],
  ['int', 'INT'], ['sab', 'SAB'], ['car', 'CAR'], ['conj', 'Atributo de conjuração'], ['nenhum', 'Nenhum'],
];
const OPCOES_MODO_ATAQUE = [['ataque', 'Jogada de ataque'], ['resist', 'Teste de resistência do alvo'], ['auto', 'Acerta sempre']];
const OPCOES_ESCALA = [['', 'Fixo'], ['truque', 'Truque (mais dados nos níveis 5, 11 e 17)'], ['raios', 'Raios (Rajada Mística)'], ['sopro', 'Arma de Sopro']];

function abaCombate() {
  const ataques = ficha.ataques.map((a, i) => `
    <li class="ataque">
      <div class="ataque-topo">
        ${campo(`ataques.${i}.nome`, { placeholder: 'Nome da arma ou ataque', classe: 'largo' })}
        <button class="icone perigo" data-acao="remover" data-lista="ataques" data-i="${i}" aria-label="Remover ataque">✕</button>
      </div>
      <div class="resumo-ataque">
        ${resumoAcerto(a)}
        <span>Dano <b data-calc="dano:${a.uid}"></b></span>
        ${usaDuelismo(a) ? '<small class="tag-estilo">Duelismo +2</small>' : ''}${usaArmasGrandes(a) ? '<small class="tag-estilo">Armas Grandes</small>' : ''}${a.distancia && temEstilo('arquearia') ? '<small class="tag-estilo">Arquearia +2</small>' : ''}
      </div>
      <div class="botoes-rolar">
        ${a.modo === 'resist' || a.modo === 'auto' ? '' : `<button class="botao pequeno" data-acao="rolar-ataque" data-uid="${a.uid}">${ic('dado')} Ataque</button>`}
        <button class="botao pequeno" data-acao="rolar-dano" data-uid="${a.uid}">${ic('dado')} Dano</button>
        ${(() => {
          const k = a.origem?.startsWith('magia:') ? ficha.magia.lista.findIndex((m) => m.srd === a.origem.slice(6) && Number(m.nivel) > 0) : -1;
          return k >= 0 ? `<button class="botao pequeno conjurar-ataque" data-acao="conjurar" data-i="${k}">${ic('brilho')} Conjurar</button>` : '';
        })()}
      </div>
      ${a.descricao?.trim() ? `<p class="desc-ataque">${esc(a.descricao.trim())}</p>` : ''}
      <details data-chave="ataque-${i}">
        <summary>Editar</summary>
        ${a.origem?.startsWith('magia:') || a.origem === 'sopro' ? `<div class="grade-2">
          ${a.origem === 'sopro' ? '' : selecao(`ataques.${i}.classeUid`, ficha.classes.map((c) => [c.uid, nomeClasse(c)]), { rotulo: 'Classe que conjura', rerender: true })}
          ${selecao(`ataques.${i}.modo`, OPCOES_MODO_ATAQUE, { rotulo: 'Como acerta', rerender: true })}
          ${a.modo === 'resist' ? selecao(`ataques.${i}.resistAtr`, ATRIBUTOS.map((x) => [x.id, x.nome]), { rotulo: 'Resistência do alvo', rerender: true }) : ''}
          ${selecao(`ataques.${i}.escala`, OPCOES_ESCALA, { rotulo: 'Dano por nível', rerender: true })}
        </div>` : ''}
        <div class="grade-2">
          ${selecao(`ataques.${i}.atr`, OPCOES_ATR_ATAQUE, { rotulo: 'Atributo' })}
          ${campo(`ataques.${i}.bonus`, { rotulo: 'Bônus extra no acerto', tipo: 'number' })}
          ${campo(`ataques.${i}.dano`, { rotulo: 'Dados de dano', placeholder: '1d8' })}
          ${campo(`ataques.${i}.tipoDano`, { rotulo: 'Tipo de dano', placeholder: 'cortante' })}
          ${campo(`ataques.${i}.bonusDano`, { rotulo: 'Bônus extra no dano', tipo: 'number' })}
        </div>
        <div class="marcadores">
          ${marcador(`ataques.${i}.prof`, 'Proficiente')}
          ${(temEstilo('duelismo') || temEstilo('armas-grandes')) && ataqueDeArmaCorpo(a) ? marcador(`ataques.${i}.semEstilo`, 'Não usar o estilo de luta neste ataque').replace('data-tipo="bool"', 'data-tipo="bool" data-rerender') : ''}
          ${marcador(`ataques.${i}.somarMod`, 'Somar modificador ao dano')}
        </div>
        ${itensNoAtaque(a)}
        ${texto(`ataques.${i}.descricao`, 'Descrição (arma mágica, propriedades, efeitos)', 3)}
      </details>
    </li>`).join('');

  return `
    ${secaoMorte()}
    ${avisoCaido()}
    <section class="cartao pv">
      <h2>Pontos de vida</h2>
      <div class="pv-placar">
        <span class="pv-atual">${ficha.pv.atual}</span><span class="pv-max">/ ${ficha.pv.max}</span>
        ${ficha.pv.temp > 0 ? `<span class="pv-temp">+${ficha.pv.temp} temp.</span>` : ''}
      </div>
      <div class="pv-acoes">
        <button class="botao perigo" data-acao="dano">− Dano</button>
        <input id="pv-qtd" type="number" inputmode="numeric" min="0" placeholder="1" aria-label="Quantidade">
        <button class="botao sucesso" data-acao="cura">+ Cura</button>
      </div>
      <button class="botao fantasma largo botao-temp" data-acao="temp">+ PV temporários</button>
      <div class="grade-3">
        ${campo('pv.atual', { rotulo: 'Atual', tipo: 'number', rerender: true })}
        ${campo('pv.max', { rotulo: 'Máximo', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
        ${campo('pv.temp', { rotulo: 'Temporário', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
      </div>
    </section>

    <section class="cartao">
      <div class="grade-3 estatisticas">
        <label class="estat">${campo('ca', { tipo: 'number', min: 0, modo: 'numeric', rerender: true })}<small>${ficha.caAlt?.length ? 'CA base' : 'CA'}${caEfetiva() !== (Number(ficha.ca) || 0) ? ` <b class="ef-mod">→ ${caEfetiva()}</b>` : ''}</small></label>
        <div class="estat"><b data-calc="iniciativa"></b><small>Iniciativa <button class="dado" data-acao="rolar" data-tipo="iniciativa" aria-label="Rolar iniciativa">${ic('dado')}</button></small></div>
        <label class="estat">${campo('deslocamento', { rerender: true })}<small>Deslocamento${deslocEfetivo() !== ficha.deslocamento ? ` <b class="ef-mod">→ ${esc(deslocEfetivo())}</b>` : ''}</small></label>
      </div>
      ${chipsCA()}
      ${temEstilo('defesa') ? `<label class="marcador"><input type="checkbox" data-campo="semArmadura" data-tipo="bool" data-rerender ${ficha.semArmadura ? 'checked' : ''}><span>Estou sem armadura agora (o +1 de Defesa não soma)</span></label>` : ''}
      <details data-chave="ca-alt">
        <summary>${ficha.caAlt?.length ? 'Editar CAs alternativas' : 'CA alternativa (com escudo, sem armadura...)'}</summary>
        ${ordenavel('caAlt', `<ul class="lista-ca-alt">${(ficha.caAlt || []).map((x, i) => `
          <li>
            ${campo(`caAlt.${i}.nome`, { placeholder: 'Com escudo', classe: 'largo', rerender: true })}
            <label class="mini"><small>CA</small>${campo(`caAlt.${i}.valor`, { tipo: 'number', min: 0, modo: 'numeric', rerender: true })}</label>
            <button class="icone perigo" data-acao="remover" data-lista="caAlt" data-i="${i}" aria-label="Remover CA alternativa">✕</button>
          </li>`).join('')}</ul>`)}
        <button class="botao largo" data-acao="adicionar" data-lista="caAlt">+ Adicionar CA alternativa</button>
        <p class="dica abaixo">Toque numa CA para usá-la. Efeitos de magias e itens somam por cima da que estiver escolhida.</p>
      </details>
      <div class="grade-2">
        ${campo('iniciativaBonus', { rotulo: 'Bônus extra de iniciativa', tipo: 'number' })}
        <div class="campo"><span>Pontos de inspiração</span>
          <div class="contador">
            <button class="icone" data-acao="inspiracao" data-delta="-1" aria-label="Usar inspiração">−</button>
            ${campo('inspiracao', { tipo: 'number', min: 0, modo: 'numeric' })}
            <button class="icone" data-acao="inspiracao" data-delta="1" aria-label="Ganhar inspiração">+</button>
          </div>
        </div>
      </div>
      <h3>Dados de vida usados</h3>
      <ul class="lista-dv">${ficha.classes.map((c, i) => `
        <li>
          <span>${esc(c.nome || classePorId(c.classe)?.nome || 'Classe')} <small>${esc(c.dv)}</small></span>
          ${campo(`classes.${i}.dvUsados`, { tipo: 'number', min: 0, max: c.nivel, modo: 'numeric' })}
          <small>de ${esc(c.nivel)}</small>
        </li>`).join('')}
      </ul>
    </section>

    <section class="cartao">
      <h2>Descanso</h2>
      <div class="botoes">
        <button class="botao" data-acao="descanso-curto">Descanso curto</button>
        <button class="botao destaque" data-acao="descanso-longo">Descanso longo</button>
      </div>
    </section>

    ${cartaoEstado()}
    ${cartaoEfeitos()}
    ${cartaoRecursos()}

    <section class="cartao">
      <h2>Ataques</h2>
      ${ordenavel('ataques', `<ul class="lista-ataques">${ataques || '<li class="vazio">Nenhum ataque ainda.</li>'}</ul>`)}
      <div class="botoes">
        <button class="botao destaque" data-acao="escolher-arma">Arma da lista</button>
        <button class="botao destaque" data-acao="escolher-ataque-magia">Magia ou sopro</button>
      </div>
      <button class="botao largo" data-acao="adicionar" data-lista="ataques">+ Ataque personalizado</button>
    </section>`;
}

// ---------- combate: morte, condições, concentração, recursos e descansos ----------

function pipsMorte(tipo, marcados) {
  return Array.from({ length: 3 }, (_, k) => `
    <button class="pip pip-morte ${tipo} ${k < marcados ? 'marcado' : ''}" data-acao="morte" data-tipo="${tipo}" data-k="${k}"
      aria-label="${tipo === 'sucessos' ? 'Sucesso' : 'Falha'} ${k + 1}: ${k < marcados ? 'marcado' : 'vazio'}"></button>`).join('');
}

/** Situação do personagem: de pé, caído a 0 PV, estável ou morto. */
function estadoVida() {
  const { sucessos, falhas } = ficha.morte;
  if (falhas >= 3) return 'morto';
  if ((Number(ficha.pv.atual) || 0) > 0) return 'ok';
  return sucessos >= 3 ? 'estavel' : 'caido';
}

const tirarCondicao = (id) => { ficha.condicoes = ficha.condicoes.filter((c) => c !== id); };
const porCondicao = (id) => { if (!ficha.condicoes.includes(id)) ficha.condicoes = [...ficha.condicoes, id]; };

/** Chame depois de mudar os PV: cair a 0 deixa inconsciente e caído; voltar acima de 0 acorda. */
function ajustarQueda(antes, { massivo = false } = {}) {
  const agora = Number(ficha.pv.atual) || 0;
  if (antes > 0 && agora <= 0) {
    ficha.morte = { sucessos: 0, falhas: massivo ? 3 : 0 };
    porCondicao('inconsciente');
    porCondicao('caido');
    ficha.concentracao = '';
    vibrar([80, 60, 200]);
    return 'caiu';
  }
  if (antes <= 0 && agora > 0) {
    ficha.morte = { sucessos: 0, falhas: 0 };
    tirarCondicao('inconsciente');
    return 'acordou';
  }
  return '';
}

/** Cartão dos testes contra a morte: aparece no topo do Combate e do Modo mesa com 0 PV. */
function secaoMorte() {
  const { sucessos, falhas } = ficha.morte;
  const estado = estadoVida();
  if (estado === 'ok' && !sucessos && !falhas) return '';
  const titulos = {
    caido: ['Você caiu!', 'Inconsciente com 0 PV. No início de cada turno seu, role um teste contra a morte.'],
    estavel: ['Estável', 'Três sucessos: você não morre, mas segue inconsciente com 0 PV. Recupera 1 PV em 1d4 horas, ou antes com cura.'],
    morto: ['Morto', 'Três falhas. Só magia como Revivificar traz o personagem de volta.'],
    ok: ['Testes contra a morte', 'Marcas que sobraram de quando você caiu.'],
  };
  const [titulo, texto] = titulos[estado];
  return `
    <section class="cartao morte estado-${estado}">
      <div class="morte-topo">
        <span class="morte-icone" aria-hidden="true">${ic(estado === 'morto' ? 'caveira' : estado === 'estavel' ? 'escudo' : estado === 'ok' ? 'coracao' : 'alerta')}</span>
        <div><h2>${titulo}</h2><p class="dica">${texto}</p></div>
      </div>
      <div class="linha-morte"><span>Sucessos</span><span class="pips">${pipsMorte('sucessos', sucessos)}</span></div>
      <div class="linha-morte"><span>Falhas</span><span class="pips">${pipsMorte('falhas', falhas)}</span></div>
      ${estado === 'caido' ? `
        <button class="botao destaque largo morte-rolar" data-acao="rolar-morte">${ic('dado')} Rolar teste contra a morte</button>
        <p class="dica">10 ou mais é sucesso, 1 conta duas falhas e 20 faz você voltar com 1 PV. Dano enquanto caído conta uma falha (duas se for crítico). Cura de qualquer valor acorda você.</p>
        <div class="botoes">
          <button class="botao" data-acao="morte-dano" data-n="1">Levei dano (+1)</button>
          <button class="botao" data-acao="morte-dano" data-n="2">Crítico (+2)</button>
        </div>
        <button class="botao fantasma largo" data-acao="estabilizar">Fui estabilizado</button>
        <p class="dica">Alguém passou em Medicina CD 10 ou usou Poupar os Moribundos? Toque em “Fui estabilizado”.</p>` : ''}
      ${estado === 'morto' || estado === 'estavel' || estado === 'ok' ? '<button class="botao fantasma largo" data-acao="morte-limpar">Limpar marcas</button>' : ''}
    </section>`;
}

/** Dados SRD/livro de uma magia da ficha. */
const srdDaMagia = (m) => (m?.srd ? magiaPorId.get(m.srd) : null)
  || MAGIAS.find((x) => x.nome.toLowerCase() === (m?.nome || '').trim().toLowerCase()) || null;

/** Truques só têm botão de conjurar se exigirem concentração. */
// Truque ganha o ✦ quando tem algo a fazer: concentração, duração para contar ou um ataque para rolar.
const podeConjurar = (m) => {
  if (!(m?.nome || '').trim()) return false;
  if (Number(m.nivel) > 0) return true;
  const s = srdDaMagia(m);
  return Boolean(s && (s.conc || !ehInstantanea(s.duracao) || ficha.ataques.some((a) => a.origem === `magia:${s.id}`)));
};

/** Abre a escolha de espaço para conjurar a magia i da lista. */
function abrirConjurar(i) {
  const m = ficha.magia.lista[i];
  if (!m) return;
  const s = srdDaMagia(m);
  const nivel = Number(m.nivel) || 0;
  const durar = s && !ehInstantanea(s.duracao);
  const cat = s && EFEITOS_MAGIA[s.id];
  const pessoal = /pessoal/i.test(s?.alcance || '');
  const outroPadrao = cat?.padrao === 'outro' && !pessoal;
  conjAlvo = { eu: !outroPadrao, comps: new Set(), outro: outroPadrao };
  if (nivel === 0 && (!durar || pessoal)) return conjurar(i, 'livre');
  const chipAlvo = (id, rotulo, ligado) => `<button type="button" class="tag todas" data-acao="cj-alvo" data-alvo="${esc(id)}" aria-pressed="${ligado}">${esc(rotulo)}</button>`;
  const blocoAlvo = !durar ? '' : pessoal ? '<p class="dica cj-alvo-fixo">Alvo: você (alcance pessoal).</p>' : `
    <div class="cj-alvos">
      <b>Em quem?</b>
      <div class="tags">
        ${chipAlvo('eu', 'Você', conjAlvo.eu)}
        ${ficha.companheiros.map((cp) => chipAlvo(cp.uid, cp.nome || 'Companheiro', false)).join('')}
        ${chipAlvo('outro', 'Outra criatura', conjAlvo.outro)}
      </div>
      <input id="cj-outro" placeholder="Quem? (opcional)" autocomplete="off" ${conjAlvo.outro ? '' : 'hidden'}>
      <p class="dica">${cat?.paraConjurador ? 'O dano extra entra nos seus ataques; marque em quem você lançou.' : cat ? 'Os bônus entram na sua ficha e na dos companheiros marcados. Em outra criatura, o app só conta a duração.' : 'O app conta a duração para você acompanhar.'}</p>
    </div>`;
  const opcoes = [];
  for (let n = nivel - 1; nivel > 0 && n < 9; n++) {
    const total = calc.espaco(n);
    if (!total) continue;
    const livres = total - Math.min(ficha.magia.espacos[n].usados, total);
    opcoes.push({ fonte: `e${n}`, rotulo: `Espaço de ${n + 1}º nível`, livres, sobe: n + 1 > nivel });
  }
  const pacto = calc.pacto();
  if (nivel > 0 && pacto.total > 0 && pacto.circulo >= nivel) {
    const livres = pacto.total - Math.min(ficha.magia.pactoUsados, pacto.total);
    opcoes.push({ fonte: 'pacto', rotulo: `Espaço de pacto (${pacto.circulo}º)`, livres, sobe: pacto.circulo > nivel });
  }
  const botoes = opcoes.map((o) => `
    <button type="button" class="cj-opcao" data-acao="conjurar-com" data-i="${i}" data-fonte="${o.fonte}" ${o.livres ? '' : 'disabled'}>
      <b>${o.rotulo}</b><small>${o.livres ? `${o.livres} livre${o.livres > 1 ? 's' : ''}` : 'sem espaços livres'}${o.sobe && o.livres ? ' · nível superior' : ''}</small>
    </button>`).join('');
  $('#cj-titulo').textContent = `Conjurar ${m.nome.trim()}`;
  $('#cj-corpo').innerHTML = `
    <p class="dica">${nivel ? `${nivel}º nível` : 'Truque'}${s?.conc ? ' · <b>Concentração</b>: começa a contar ao conjurar' : ''}${s?.ritual ? ' · Ritual' : ''}</p>
    ${blocoAlvo}
    ${nivel === 0 ? '' : botoes || '<p class="dica">Você não tem espaços deste nível ou maiores.</p>'}
    <button type="button" class="cj-opcao ${nivel === 0 ? '' : 'fantasma'}" data-acao="conjurar-com" data-i="${i}" data-fonte="livre">
      <b>${nivel === 0 ? 'Conjurar' : s?.ritual ? 'Como ritual, sem gastar espaço' : 'Sem gastar espaço'}</b><small>${nivel === 0 ? 'truque, sem espaço' : s?.ritual ? '+10 minutos de conjuração' : 'por um item, talento ou característica'}</small>
    </button>`;
  const dlg = $('#conjurar');
  if (!dlg.open) dlg.showModal();
}

/** Gasta o espaço escolhido e, se for de concentração, inicia a concentração. */
// Dano extra ao conjurar magias do SRD 5.1 com espaço acima do círculo delas.
// dado: o que soma por passo; cada: quantos círculos por passo; fixo: valor somado por passo; raios: ataques extras.
const DANO_ACIMA = {
  'acid-arrow': { dado: '1d4' }, 'burning-hands': { dado: '1d6' }, 'thunderwave': { dado: '1d8' },
  'magic-missile': { dado: '1d4', fixo: 1 }, 'guiding-bolt': { dado: '1d6' }, 'inflict-wounds': { dado: '1d10' },
  'hellish-rebuke': { dado: '1d10' }, 'sleep': { dado: '2d8' }, 'shatter': { dado: '1d8' },
  'scorching-ray': { raios: 1 }, 'flaming-sphere': { dado: '1d6' }, 'spiritual-weapon': { dado: '1d8', cada: 2 },
  'flame-blade': { dado: '1d6', cada: 2 }, 'heat-metal': { dado: '1d8' }, 'moonbeam': { dado: '1d10' },
  'branding-smite': { dado: '1d6' }, 'fireball': { dado: '1d6' }, 'lightning-bolt': { dado: '1d6' },
  'call-lightning': { dado: '1d10' }, 'vampiric-touch': { dado: '1d6' }, 'blight': { dado: '1d8' },
  'ice-storm': { dado: '1d8' }, 'wall-of-fire': { dado: '1d8' }, 'phantasmal-killer': { dado: '1d10' },
  'cone-of-cold': { dado: '1d8' }, 'flame-strike': { dado: '1d6' }, 'cloudkill': { dado: '1d8' },
  'insect-plague': { dado: '1d10' }, 'freezing-sphere': { dado: '1d6' }, 'circle-of-death': { dado: '2d6' },
  'disintegrate': { dado: '3d6' }, 'wall-of-ice': { dado: '2d6' }, 'wall-of-thorns': { dado: '1d8' },
  'delayed-blast-fireball': { dado: '1d6' },
};

/** Texto do dano de um ataque de magia conjurada num círculo acima do dela, ou null se não muda. */
function danoNoCirculo(at, s, circulo) {
  const sobe = DANO_ACIMA[s?.id];
  const base = Number(s?.nivel) || 0;
  if (!sobe || !base || !at || circulo <= base) return null;
  const passos = Math.floor((circulo - base) / (sobe.cada || 1));
  if (passos < 1) return null;
  let texto = String(get('dano', at.uid));
  if (sobe.raios) {
    const m = texto.match(/^(\d+)×\s*/);
    return `${(m ? Number(m[1]) : 1) + passos * sobe.raios}× ${m ? texto.slice(m[0].length) : texto}`;
  }
  const [, q, f] = sobe.dado.match(/^(\d+)d(\d+)$/);
  const extra = Number(q) * passos;
  let feito = false;
  texto = texto.replace(/(\d*)d(\d+)/, (todo, qq, ff) => {
    feito = true;
    return ff === f ? `${(Number(qq) || 1) + extra}d${ff}` : `${todo}+${extra}d${f}`;
  });
  if (!feito) texto = `${extra}d${f} ${texto}`;
  if (sobe.fixo) texto = texto.replace(/\d+d\d+(?:\s*[+\-−]\s*\d+(?!d))*/, (t) => `${t}+${sobe.fixo * passos}`);
  return texto;
}

function conjurar(i, fonte) {
  const m = ficha.magia.lista[i];
  if (!m) return;
  const s = srdDaMagia(m);
  const nome = m.nome.trim();
  let espaco = '';
  let nivelUsado = Number(m.nivel) || 0;
  if (fonte === 'pacto') {
    const pacto = calc.pacto();
    const usados = Math.min(ficha.magia.pactoUsados, pacto.total);
    if (usados >= pacto.total) return toast('Sem espaços de pacto livres', 'aviso');
    ficha.magia.pactoUsados = usados + 1;
    nivelUsado = pacto.circulo;
    espaco = ` com espaço de pacto (${pacto.circulo}º)`;
  } else if (fonte.startsWith('e')) {
    const n = Number(fonte.slice(1));
    const e = ficha.magia.espacos[n];
    const total = calc.espaco(n);
    const usados = Math.min(e.usados, total);
    if (usados >= total) return toast(`Sem espaços de ${n + 1}º livres`, 'aviso');
    e.usados = usados + 1;
    nivelUsado = n + 1;
    espaco = ` com espaço de ${n + 1}º`;
  }
  let extra = '';
  if (s?.conc) {
    const antes = ficha.concentracao.trim();
    for (const ef of ficha.efeitos.filter((e) => e.conc && e.proprio && e.nome.toLowerCase() !== nome.toLowerCase())) encerrarEfeito(ef, { manterConc: true });
    ficha.concentracao = nome;
    ficha.concRodada = 1;
    extra = antes && antes.toLowerCase() !== nome.toLowerCase()
      ? ` ${antes} encerrada; concentração agora em ${nome}.`
      : ' Concentração iniciada.';
  }
  if (s && !ehInstantanea(s.duracao)) {
    const pessoal = /pessoal/i.test(s.alcance || '');
    const sel = conjAlvo || { eu: true, comps: new Set(), outro: false };
    const alvos = [];
    if (pessoal || sel.eu) alvos.push({ tipo: 'eu' });
    if (!pessoal) {
      for (const uid of sel.comps) if (companheiroPorUid(uid)) alvos.push({ tipo: 'comp', uid });
      if (sel.outro || !alvos.length) alvos.push({ tipo: 'outro', nome: ($('#cj-outro')?.value || '').trim() });
    }
    const ef = criarEfeito({ nome, srd: s.id, alvos, nivel: nivelUsado, conc: s.conc, proprio: true, duracao: s.duracao });
    const partes = resumoEfeito(catEfeito(ef), ef.aplicado.pvMax);
    const aplica = valeParaMim(ef) || alvos.some((a) => a.tipo === 'comp');
    extra += ` Em ${alvos.map(nomeAlvo).join(', ')}${partes.length && aplica ? `: ${partes.join(', ')}` : ''}.`;
    if (ef.aplicado.temp) extra += ` +${ef.aplicado.temp} PV temporários.`;
  }
  conjAlvo = null;
  $('#conjurar')?.open && $('#conjurar').close();
  $('#info-magia')?.open && $('#info-magia').close();
  salvarAgora(ficha);
  render();
  const at = s && ficha.ataques.find((a) => a.origem === `magia:${s.id}`);
  const acima = at && danoNoCirculo(at, s, nivelUsado);
  const noCirculo = acima ? ` (${nivelUsado}º círculo)` : '';
  if (acima) extra += ` Dano no ${nivelUsado}º círculo: ${acima}.`;
  const rolar = at && { texto: at.modo === 'resist' || at.modo === 'auto' ? 'Rolar dano' : 'Rolar ataque', aoClicar: () => (at.modo === 'resist' || at.modo === 'auto'
    ? abrirRolagem({ tipo: 'dano', titulo: `Dano: ${at.nome}${noCirculo}`, uid: at.uid, ...(acima ? { expr: acima } : {}) })
    : abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: `Ataque: ${at.nome}${noCirculo}`, bonus: get('acerto', at.uid), uid: at.uid, vezes: acima ? Number(acima.match(/^(\d+)×/)?.[1] || 1) : expressaoDano(at).vezes, ...(acima ? { danoExpr: acima, danoTitulo: `Dano: ${at.nome}${noCirculo}` } : {}) })) };
  toast(`${nome} conjurada${espaco}.${extra}`, 'sucesso', rolar ? { acao: rolar, duracao: 9000 } : undefined);
}

// ---------- efeitos ativos de magias ----------

let conjAlvo = null; // alvos marcados no diálogo de conjurar: { eu, comps: Set, outro }

/** O que o efeito faz: do item, da magia do catálogo e/ou do que foi digitado ao receber. */
const catEfeito = (ef) => ef?.cat || (ef?.custom ? { ...(EFEITOS_MAGIA[ef.srd] || {}), ...ef.custom } : EFEITOS_MAGIA[ef?.srd] || null);

// Itens mágicos: viram efeitos permanentes enquanto estiverem ativos.
const itemAtivo = (it) => Boolean(it?.magico) && (!it.sintonia || Boolean(it.sintonizado));
function catDoItem(it) {
  const b = it.bonus || {};
  const cat = {};
  if (Number(b.ca)) cat.ca = Number(b.ca);
  if (Number(b.desloc)) cat.desloc = Number(b.desloc);
  for (const k of ['ataque', 'dano', 'resist']) {
    const v = String(b[k] ?? '').trim().replace(/^\+/, '');
    if (v && v !== '0') cat[k] = v;
  }
  return cat;
}
const ehNumero = (v) => /^[+-]?\d+$/.test(String(v ?? '').trim());
/** Bônus fixos (números) dos itens ativos: já entram no acerto, no dano e nas resistências mostrados. */
/** Itens mágicos com bônus de ataque/dano: marcar ou desmarcar aqui muda a mesma escolha do item. */
function itensNoAtaque(a) {
  const itens = ficha.inventario.map((it, k) => ({ it, k })).filter(({ it }) => it.magico && (String(it.bonus.ataque).trim() || String(it.bonus.dano).trim()));
  if (!itens.length) return '';
  return `<div class="marcadores item-ataques"><small>Bônus de itens mágicos neste ataque</small>${itens.map(({ it, k }) => {
    const vale = valeNoAtaque({ item: true, alcance: it.bonus.alcance, ataques: it.bonus.ataques }, a.uid);
    const det = [it.bonus.ataque && `${it.bonus.ataque} no acerto`, it.bonus.dano && `${it.bonus.dano} no dano`].filter(Boolean).join(', ');
    return `<label class="marcador"><input type="checkbox" data-acao="ataque-item" data-item="${k}" data-uid="${esc(a.uid)}" ${vale ? 'checked' : ''}><span>${esc(it.nome || 'Item mágico')} <small>(${esc(det)}${itemAtivo(it) ? '' : ', sem efeito até sintonizar'})</small></span></label>`;
  }).join('')}</div>`;
}

/** Se o bônus de ataque/dano de um item vale neste ataque: em todos, em nenhum ou só nos marcados. */
function valeNoAtaque(ef, ataqueUid) {
  if (!ef.item) return !ef.ataqueUid || ef.ataqueUid === ataqueUid;
  if (ef.alcance === 'nenhum') return false;
  if (ef.alcance === 'alguns') return Boolean(ataqueUid) && ef.ataques.includes(ataqueUid);
  return true;
}
function bonusFixoItens(campo, ataqueUid) {
  return efeitosItens().reduce((soma, ef) => {
    if (!ehNumero(ef.cat[campo])) return soma;
    if ((campo === 'ataque' || campo === 'dano') && !valeNoAtaque(ef, ataqueUid)) return soma;
    return soma + Number(ef.cat[campo]);
  }, 0);
}
const efeitosItens = () => ficha.inventario.filter(itemAtivo)
  .map((it) => ({ uid: `item:${it.uid}`, nome: it.nome || 'Item mágico', alvos: [{ tipo: 'eu' }], proprio: true, item: true, alcance: it.bonus?.alcance || 'todos', ataques: it.bonus?.ataques || [], cat: catDoItem(it) }))
  .filter((ef) => Object.keys(ef.cat).length);
const nomeAlvo = (a) => (a.tipo === 'eu' ? 'você' : a.tipo === 'comp' ? (companheiroPorUid(a.uid)?.nome || 'companheiro') : (a.nome || 'outra criatura'));
/** O efeito vale para você: você é alvo, ou o bônus é de quem conjurou (Bruxaria, Marca do Caçador). */
const valeParaMim = (ef) => ef.alvos.some((a) => a.tipo === 'eu') || (ef.proprio && Boolean(catEfeito(ef)?.paraConjurador));
const valeParaComp = (ef, uid) => ef.alvos.some((a) => a.tipo === 'comp' && a.uid === uid);
const efeitosDe = (compUid) => [
  ...(ficha.efeitos || []).filter((ef) => (compUid ? valeParaComp(ef, compUid) : valeParaMim(ef))),
  ...(compUid ? [] : efeitosItens()),
];
/** Efeitos no corpo do alvo (CA, deslocamento): só quem foi alvo de verdade. */
const catsCorpo = (compUid) => [
  ...(ficha.efeitos || []).filter((ef) => (compUid ? valeParaComp(ef, compUid) : ef.alvos.some((a) => a.tipo === 'eu'))),
  ...(compUid ? [] : efeitosItens()),
].map(catEfeito).filter(Boolean);

/** CA escolhida agora: a base (campo CA) ou uma alternativa, como "Com escudo". */
function caBase() {
  const alt = (ficha.caAlt || []).find((x) => x.uid === ficha.caAtiva);
  return alt ? Number(alt.valor) || 0 : Number(ficha.ca) || 0;
}

/** Botões para trocar de CA com um toque. */
function chipsCA() {
  if (!ficha.caAlt?.length) return '';
  const ativa = (ficha.caAlt || []).some((x) => x.uid === ficha.caAtiva) ? ficha.caAtiva : '';
  const chip = (uid, nome, v) => `<button type="button" class="tag todas" data-acao="ca-alt" data-uid="${uid}" aria-pressed="${ativa === uid}">${esc(nome)} <b>${esc(v)}</b></button>`;
  return `<div class="tags ca-alt" role="group" aria-label="Escolher a CA">${chip('', 'Base', ficha.ca)}${ficha.caAlt.map((x) => chip(x.uid, x.nome || 'Alternativa', x.valor)).join('')}</div>`;
}

function caEfetiva(compUid) {
  const cp = compUid && companheiroPorUid(compUid);
  return caComEfeitos(cp ? cp.ca : caBase() + (defesaAtiva() ? 1 : 0), catsCorpo(compUid), cp ? modificador(Number(cp.atr.des) || 10) : get('mod', 'des'));
}
function deslocEfetivo(compUid) {
  const cp = compUid && companheiroPorUid(compUid);
  return deslocComEfeitos(cp ? cp.desloc : ficha.deslocamento, catsCorpo(compUid));
}

/** Cria o efeito e aplica o que muda a ficha na hora (PV máximo, PV temporários, condição). */
function criarEfeito({ nome, srd = '', alvos, nivel = 0, conc = false, proprio = true, duracao = '', rodadas = null, custom = null }) {
  ficha.efeitos ||= [];
  for (const velho of ficha.efeitos.filter((e) => e.proprio === proprio && e.nome.toLowerCase() === nome.toLowerCase())) encerrarEfeito(velho, { manterConc: true });
  const cat = catEfeito({ srd, custom });
  const total = rodadas ?? rodadasDe(duracao);
  const ef = { uid: novoUid(), nome, srd, alvos, nivel, conc: Boolean(conc), proprio, total, restam: total, aplicado: { pvMax: 0, comp: {}, cond: '', temp: 0 } };
  if (custom) ef.custom = custom;
  const euAlvo = alvos.some((a) => a.tipo === 'eu');
  if (cat?.pvMax) {
    const n = cat.pvMax(nivel);
    if (euAlvo) { ficha.pv.max += n; ficha.pv.atual += n; ef.aplicado.pvMax = n; }
    for (const a of alvos) {
      const cp = a.tipo === 'comp' && companheiroPorUid(a.uid);
      if (cp) { cp.pvMax += n; cp.pv += n; ef.aplicado.comp[cp.uid] = n; }
    }
  }
  if (cat?.pvTemp && euAlvo) {
    const t = typeof cat.pvTemp === 'function' ? rolarExpressao(cat.pvTemp(nivel)).total : Number(cat.pvTemp) || 0;
    if (t > (Number(ficha.pv.temp) || 0)) ficha.pv.temp = t;
    ef.aplicado.temp = t;
  }
  if (cat?.cond && euAlvo && !ficha.condicoes.includes(cat.cond)) {
    ficha.condicoes.push(cat.cond);
    ef.aplicado.cond = cat.cond;
  }
  ficha.efeitos.push(ef);
  return ef;
}

/** Tira o efeito, desfaz o que ele mudou e devolve o aviso. */
function encerrarEfeito(ef, { manterConc = false } = {}) {
  const i = ficha.efeitos.indexOf(ef);
  if (i < 0) return '';
  ficha.efeitos.splice(i, 1);
  const ap = ef.aplicado || {};
  if (ap.pvMax) {
    ficha.pv.max = Math.max(1, ficha.pv.max - ap.pvMax);
    ficha.pv.atual = Math.min(ficha.pv.atual, ficha.pv.max);
  }
  for (const [uid, n] of Object.entries(ap.comp || {})) {
    const cp = companheiroPorUid(uid);
    if (cp) { cp.pvMax = Math.max(1, cp.pvMax - n); cp.pv = Math.min(cp.pv, cp.pvMax); }
  }
  if (ap.cond && !ficha.efeitos.some((e) => e.aplicado?.cond === ap.cond)) {
    ficha.condicoes = ficha.condicoes.filter((c) => c !== ap.cond);
  }
  if (!manterConc && ef.conc && ef.proprio && ficha.concentracao.trim().toLowerCase() === ef.nome.toLowerCase()) {
    ficha.concentracao = '';
  }
  const cat = catEfeito(ef);
  const sentido = valeParaMim(ef) || ef.alvos.some((a) => a.tipo === 'comp');
  return `${ef.nome} terminou.${cat?.aoAcabar && sentido ? ` ${cat.aoAcabar}` : ''}`;
}

/** Concentração mudou ou acabou: os efeitos que dependiam dela terminam. */
function sincronizarEfeitos() {
  ficha.efeitos ||= [];
  const conc = ficha.concentracao.trim().toLowerCase();
  const fim = ficha.efeitos.filter((ef) => ef.conc && ef.proprio && ef.nome.toLowerCase() !== conc).map((ef) => encerrarEfeito(ef));
  if (fim.length) {
    salvarAgora(ficha);
    toast(fim.join(' '), 'info', { duracao: 7000 });
  }
}

/** Passa (ou volta) rodadas: 10 = 1 minuto, 600 = 1 hora. Devolve os avisos do que terminou. */
function avancarTempo(rodadas) {
  const fim = [];
  for (const ef of [...(ficha.efeitos || [])]) {
    if (!ef.total) continue;
    ef.restam = Math.min(ef.total, ef.restam - rodadas);
    if (ef.restam <= 0) fim.push(encerrarEfeito(ef));
  }
  return fim;
}

const sinalExpr = (e) => (String(e).trim().startsWith('-') ? `−${String(e).trim().slice(1)}` : `+${String(e).trim()}`);

/** Dados e bônus que os efeitos somam nesta rolagem. */
function extrasDaRolagem(r) {
  if (r.tipo === 'livre' || r.tipo === 'morte') return [];
  if (r.tipo === 'dano' && !r.uid && !r.expr) return [];
  const campo = r.tipo === 'dano' ? 'dano' : r.categoria;
  if (!campo) return [];
  return efeitosDe(r.compUid).flatMap((ef) => {
    const cat = catEfeito(ef);
    if ((campo === 'ataque' || campo === 'dano') && !valeNoAtaque(ef, r.uid)) return [];
    if (ef.item && ehNumero(cat?.[campo]) && (campo === 'resist' || r.uid)) return []; // já está no número
    return cat?.[campo] ? [{ uid: ef.uid, nome: ef.nome, expr: cat[campo], umaVez: Boolean(cat.umaVez) }] : [];
  });
}

/** Vantagem que algum efeito dá nesta rolagem. */
function vantagemPorEfeito(r) {
  for (const ef of efeitosDe(r.compUid)) {
    const v = catEfeito(ef)?.vant;
    if (!v) continue;
    const ok = (r.categoria === 'ataque' && v.ataque) || (r.categoria === 'teste' && v.teste)
      || (r.categoria === 'resist' && (v.resist === 'todas' || (Array.isArray(v.resist) && v.resist.includes(r.atr))));
    if (ok) return { uid: ef.uid, texto: `${ef.nome}: vantagem.` };
  }
  return null;
}

/** Rola os extras ligados. Devolve o total e o texto para a linha da rolagem. */
function rolarExtras(r, critico) {
  let total = 0;
  let texto = '';
  for (const x of r.extras || []) {
    if (r.extrasOff?.has(x.uid)) continue;
    const neg = String(x.expr).trim().startsWith('-');
    const res = rolarExpressao(String(x.expr).trim().replace(/^-/, ''), critico);
    total += neg ? -res.total : res.total;
    texto += ` ${neg ? '−' : '+'} ${res.detalhe} (${x.nome})`;
  }
  return { total, texto };
}

/** Orientação, Resistência e Ataque Certeiro valem uma vez: acabam depois da rolagem. */
function consumirUmaVez(r) {
  if (r.consumido) return;
  const usados = (r.extras || []).filter((x) => x.umaVez && !r.extrasOff.has(x.uid)).map((x) => x.uid);
  if (r.vantEf && r.modo === 'van' && catEfeito(ficha.efeitos.find((e) => e.uid === r.vantEf))?.umaVez) usados.push(r.vantEf);
  if (!usados.length) return;
  r.consumido = true;
  const fim = [...new Set(usados)].map((u) => ficha.efeitos.find((e) => e.uid === u)).filter(Boolean).map((ef) => encerrarEfeito(ef));
  salvarAgora(ficha);
  render();
  if (fim.length) toast(fim.join(' '), 'info');
}

// ---------- receber bônus de outro jogador ----------

// Bônus comuns que não são magia (o jogador ajusta os números).
const BONUS_COMUNS = {
  'Inspiração de Bardo': { custom: { ataque: '1d6', resist: '1d6', teste: '1d6', umaVez: true }, rodadas: 100, dica: 'Um uso: some o dado num ataque, teste ou resistência. O dado cresce com o nível do bardo (d8, d10, d12).' },
  'Aura de Proteção (paladino)': { custom: { resist: '' }, rodadas: 0, dica: 'Escreva em Resistências o modificador de Carisma do paladino. Vale enquanto você estiver a até 3 m dele.' },
  'Ação Ajudar': { custom: { vant: { ataque: true, teste: true }, umaVez: true }, rodadas: 1, dica: 'Vantagem no próximo ataque ou teste.' },
  'Inspiração Heroica / do mestre': { custom: { vant: { ataque: true, teste: true, resist: 'todas' }, umaVez: true }, rodadas: 0, dica: 'Vantagem numa rolagem à sua escolha.' },
};
const DURACOES_BONUS = [[1, '1 rodada'], [10, '1 minuto'], [100, '10 minutos'], [600, '1 hora (acaba no descanso curto)'], [4800, '8 horas (acaba no descanso longo)'], [0, 'Sem limite (tire à mão)']];

function abrirBonus() {
  const nomesMagias = [...new Set(Object.keys(EFEITOS_MAGIA).map((id) => magiaPorId.get(id)?.nome).filter(Boolean))];
  const opcoes = [...Object.keys(BONUS_COMUNS), ...nomesMagias.sort((a, b) => a.localeCompare(b))];
  const chip = (acao, id, rot, on = false) => `<button type="button" class="tag todas" data-acao="${acao}" data-id="${esc(id)}" aria-pressed="${on}">${esc(rot)}</button>`;
  $('#bn-corpo').innerHTML = `
    <p class="dica">De uma magia, traço de raça, característica de classe ou item de outro jogador. Os números entram na sua ficha e nas rolagens enquanto o bônus durar.</p>
    <label class="campo"><span>Nome do bônus</span><input id="bn-nome" list="bn-lista" placeholder="Ex.: Bênção, Inspiração de Bardo" autocomplete="off"></label>
    <datalist id="bn-lista">${opcoes.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    <p class="dica bn-auto" id="bn-auto" hidden></p>
    <div class="grade-2 bn-grade">
      <label class="campo"><span>CA</span><input id="bn-ca" type="number" inputmode="numeric" placeholder="0"></label>
      <label class="campo"><span>Deslocamento (m)</span><input id="bn-desloc" type="number" inputmode="decimal" placeholder="0"></label>
      <label class="campo"><span>Ataques</span><input id="bn-ataque" placeholder="1 ou 1d4"></label>
      <label class="campo"><span>Dano</span><input id="bn-dano" placeholder="1d6"></label>
      <label class="campo"><span>Resistências</span><input id="bn-resist" placeholder="1 ou 1d4"></label>
      <label class="campo"><span>Testes de atributo</span><input id="bn-teste" placeholder="1d4"></label>
      <label class="campo"><span>PV temporários</span><input id="bn-temp" type="number" inputmode="numeric" placeholder="0"></label>
      <label class="campo"><span>Duração</span><select id="bn-duracao">${DURACOES_BONUS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
    </div>
    <div class="campo"><span>Vantagem em</span><div class="tags">${chip('bn-van', 'ataque', 'Ataques')}${chip('bn-van', 'resist', 'Resistências')}${chip('bn-van', 'teste', 'Testes')}</div></div>
    <label class="marcador"><input type="checkbox" id="bn-umavez"><span>Vale uma vez só (acaba depois da rolagem em que for usado)</span></label>
    <div class="campo"><span>Em quem</span><div class="tags">${chip('bn-alvo', 'eu', 'Você', true)}${ficha.companheiros.map((cp) => chip('bn-alvo', cp.uid, cp.nome || 'Companheiro')).join('')}</div></div>
    <button type="button" class="botao destaque largo" data-acao="bn-receber">Receber bônus</button>`;
  $('#bn-nome').addEventListener('input', preencherBonus);
  const dlg = $('#bonus');
  if (!dlg.open) dlg.showModal();
}

/** Ao escolher um nome conhecido, preenche os campos com o que ele faz. */
function preencherBonus() {
  const nome = $('#bn-nome').value.trim().toLowerCase();
  const comum = Object.entries(BONUS_COMUNS).find(([n]) => n.toLowerCase() === nome);
  const s = !comum && MAGIAS.find((x) => x.nome.toLowerCase() === nome && EFEITOS_MAGIA[x.id]);
  if (!comum && !s) { $('#bn-auto').hidden = true; return; }
  const cat = comum ? comum[1].custom : EFEITOS_MAGIA[s.id];
  const pvTemp = typeof cat.pvTemp === 'function' ? '' : cat.pvTemp || '';
  const campos = { ca: cat.ca || '', desloc: cat.desloc || '', ataque: cat.ataque || '', dano: cat.dano || '', resist: cat.resist || '', teste: cat.teste || '', temp: pvTemp };
  for (const [k, v] of Object.entries(campos)) $(`#bn-${k}`).value = v;
  const v = cat.vant || {};
  for (const b of $$('[data-acao="bn-van"]')) b.setAttribute('aria-pressed', String(Boolean(v[b.dataset.id])));
  $('#bn-umavez').checked = Boolean(cat.umaVez);
  let rodadas = comum ? comum[1].rodadas : rodadasDe(s.duracao);
  const sel = $('#bn-duracao');
  if (![...sel.options].some((o) => Number(o.value) === rodadas)) sel.insertAdjacentHTML('beforeend', `<option value="${rodadas}">${esc(s?.duracao || tempoRestante(rodadas))}</option>`);
  sel.value = String(rodadas);
  const extra = s ? resumoEfeito(cat).filter((x) => /CA mínima|13 \+ DES|PV máximo|invisível/.test(x)) : [];
  const dica = comum ? comum[1].dica : [s.duracao, extra.join(', '), cat.nota].filter(Boolean).join('. ');
  $('#bn-auto').textContent = dica;
  $('#bn-auto').hidden = !dica;
}

function receberBonus() {
  const nome = $('#bn-nome').value.trim();
  if (!nome) return toast('Dê um nome ao bônus', 'aviso');
  const val = (id) => $(`#bn-${id}`).value.trim().replace(/^\+/, '');
  const vant = {};
  for (const b of $$('[data-acao="bn-van"][aria-pressed="true"]')) vant[b.dataset.id] = b.dataset.id === 'resist' ? 'todas' : true;
  const custom = {
    ca: Number(val('ca')) || 0, desloc: Number(val('desloc')) || 0,
    ataque: val('ataque'), dano: val('dano'), resist: val('resist'), teste: val('teste'),
    vant, umaVez: $('#bn-umavez').checked, pvTemp: Number(val('temp')) || 0,
  };
  const alvos = $$('[data-acao="bn-alvo"][aria-pressed="true"]').map((b) => (b.dataset.id === 'eu' ? { tipo: 'eu' } : { tipo: 'comp', uid: b.dataset.id }));
  if (!alvos.length) return toast('Escolha quem recebe o bônus', 'aviso');
  const s = MAGIAS.find((x) => x.nome.toLowerCase() === nome.toLowerCase());
  const ef = criarEfeito({ nome: s?.nome || nome, srd: s && EFEITOS_MAGIA[s.id] ? s.id : '', alvos, nivel: s?.nivel || 0, proprio: false, rodadas: Number($('#bn-duracao').value) || 0, custom });
  $('#bonus').close();
  salvarAgora(ficha);
  render();
  const partes = resumoEfeito(catEfeito(ef), ef.aplicado.pvMax);
  toast(`${ef.nome} em ${alvos.map(nomeAlvo).join(', ')}${partes.length ? `: ${partes.join(', ')}` : ''}${ef.aplicado.temp ? `. +${ef.aplicado.temp} PV temporários` : ''}.`, 'sucesso', { duracao: 6000 });
}

function cartaoEfeitos(mesa = false) {
  const efs = ficha.efeitos || [];
  const linhas = efs.map((ef) => {
    const cat = catEfeito(ef);
    const partes = resumoEfeito(cat, ef.aplicado?.pvMax || 0);
    const aplica = valeParaMim(ef) || ef.alvos.some((a) => a.tipo === 'comp');
    const soOutro = !aplica;
    return `
      <li class="efeito">
        <div class="ef-topo">
          <b>${esc(ef.nome)}</b>${ef.conc ? '<span class="ef-c" title="Concentração">C</span>' : ''}
          <span class="ef-tempo">${esc(tempoRestante(ef.restam))}</span>
          <button type="button" class="icone" data-acao="encerrar-efeito" data-uid="${ef.uid}" aria-label="Encerrar ${esc(ef.nome)}">✕</button>
        </div>
        <small class="ef-alvos">${ef.proprio ? 'Em' : 'Recebido, em'} ${esc(ef.alvos.map(nomeAlvo).join(', '))}${soOutro ? ' · só a duração' : ''}</small>
        ${partes.length && aplica ? `<div class="ef-partes">${partes.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
        ${cat?.nota && aplica ? `<p class="dica">${esc(cat.nota)}</p>` : ''}
      </li>`;
  }).join('');
  const itensAtivos = efeitosItens();
  return `
    <section class="cartao efeitos-cartao">
      <h2>Efeitos ativos ${efs.some((e) => e.total) ? '<button class="link" data-acao="conc-rodada" data-d="1">Passar rodada ›</button>' : ''}</h2>
      ${linhas ? `<ul class="lista-efeitos">${linhas}</ul>` : '<p class="dica">Nenhum efeito agora. Magias que você conjura com duração e bônus que você recebe aparecem aqui, e os números já entram na ficha.</p>'}
      ${itensAtivos.length ? `<p class="dica ef-itens">De itens: ${itensAtivos.map((ef) => `<b>${esc(ef.nome)}</b> (${esc(resumoEfeito(ef.cat).join(', '))})`).join(' · ')}</p>` : ''}
      <button type="button" class="botao largo" data-acao="abrir-bonus">+ Receber bônus de outro jogador</button>
    </section>`;
}

/** Magia em concentração: a da lista da ficha com esse nome, se houver. */
function magiaConcentrada() {
  const nome = ficha.concentracao.trim().toLowerCase();
  if (!nome) return null;
  const m = ficha.magia.lista.find((x) => (x.nome || '').trim().toLowerCase() === nome);
  return m?.srd ? magiaPorId.get(m.srd) : MAGIAS.find((x) => x.nome.toLowerCase() === nome) || null;
}

/** Quantas rodadas (6 s) cabem na duração: "até 1 minuto" = 10. */
const rodadasDaDuracao = rodadasDe;

function cartaoConcentracao() {
  const ativa = ficha.concentracao.trim();
  const s = magiaConcentrada();
  const total = rodadasDaDuracao(s?.duracao);
  const rodada = Number(ficha.concRodada) || 1;
  const nomes = [...new Set(ficha.magia.lista.map((m) => (m.nome || '').trim()).filter(Boolean))];
  const deConc = ficha.magia.lista
    .filter((m) => !m.oculta && m.srd && magiaPorId.get(m.srd)?.conc)
    .map((m) => m.nome.trim()).filter((n, i, a) => n && a.indexOf(n) === i);
  if (ativa) {
    const passou = total && rodada > total;
    return `
    <section class="cartao conc-cartao ativa">
      <h2>Concentração</h2>
      <div class="conc-ativa">
        <span class="conc-icone" aria-hidden="true">${ic('brilho')}</span>
        <div class="conc-nome">
          <b>${esc(ativa)}</b>
          <small>${esc(s?.duracao || 'Duração não informada')}</small>
        </div>
      </div>
      <div class="conc-rodadas">
        <span>Rodada <b>${rodada}</b>${total && total <= 100 ? ` de ${total}` : ''}${passou ? ' · <em>a duração acabou</em>' : ''}</span>
        <button class="botao pequeno" data-acao="conc-rodada" data-d="-1" aria-label="Voltar uma rodada" ${rodada <= 1 ? 'disabled' : ''}>−</button>
        <button class="botao pequeno" data-acao="conc-rodada" data-d="1">+1 rodada</button>
      </div>
      <div class="botoes">
        <button class="botao" data-acao="rolar" data-tipo="resist" data-arg="con">${ic('dado')} Teste CON <small data-calc="resist:con"></small></button>
        <button class="botao perigo" data-acao="encerrar-concentracao">Encerrar</button>
      </div>
      <p class="dica abaixo">Levou dano? A CD é 10 ou metade do dano, o que for maior. Cair a 0 PV ou ficar incapacitado encerra a concentração.</p>
    </section>`;
  }
  return `
    <section class="cartao conc-cartao">
      <h2>Concentração</h2>
      <p class="dica">Você não está concentrado em nenhuma magia.${deConc.length ? ` Conjure pela aba Magias (botão ${ic('brilho')} Conjurar) ou marque aqui sem gastar espaço:` : ''}</p>
      ${deConc.length ? `<div class="tags conc-opcoes">${deConc.map((n) => `<button class="tag todas" data-acao="concentrar" data-nome="${esc(n)}">${ic('brilho')} ${esc(n)}</button>`).join('')}</div>` : ''}
      <details class="conc-outra" data-chave="conc-outra">
        <summary>Outra magia</summary>
        <div class="concentracao">
          <input data-campo="concentracao" data-rerender list="lista-concentracao" value="" placeholder="Nome da magia" autocomplete="off" aria-label="Magia em concentração">
        </div>
        <datalist id="lista-concentracao">${nomes.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      </details>
    </section>`;
}

/** Acordou caído: um aviso com o botão de levantar. */
function avisoCaido() {
  if (!ficha.condicoes.includes('caido') || estadoVida() !== 'ok') return '';
  return `
    <section class="cartao aviso-caido">
      <div>
        <b>Você está caído</b>
        <small>Levantar gasta metade do seu deslocamento (${esc(deslocEfetivo())}). Até lá, ataques corpo a corpo contra você têm vantagem.</small>
      </div>
      <button class="botao destaque" data-acao="levantar">Levantar</button>
    </section>`;
}

let regraAberta = null; // id da condição mostrada na folha de regras, ou null para todas

function abrirRegraCondicao(id) {
  regraAberta = CONDICOES.some((c) => c.id === id) ? id : null;
  desenharRegra();
  const dlg = $('#regra');
  if (!dlg.open) dlg.showModal();
}

function desenharRegra() {
  const lista = regraAberta ? CONDICOES.filter((c) => c.id === regraAberta) : CONDICOES;
  const regras = (c) => `<ul>${c.regra.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  $('#rg-titulo').textContent = regraAberta ? lista[0].nome : 'Regras das condições';
  $('#rg-texto').innerHTML = regraAberta
    ? regras(lista[0])
    : `${lista.map((c) => `<h3>${c.nome}${ficha.condicoes.includes(c.id) && !Mestre.ativo() ? ' <small class="ativa">ativa</small>' : ''}</h3>${regras(c)}`).join('')}
      <h3>Exaustão</h3><p>Os efeitos somam: cada nível traz o seu e os dos níveis abaixo. Um descanso longo, com comida e água, tira 1 nível.</p>
      <ol>${EXAUSTAO.slice(1).map((x) => `<li>${x}</li>`).join('')}</ol>`;
  const tem = regraAberta && ficha.condicoes.includes(regraAberta);
  $('#rg-acoes').innerHTML = regraAberta && Mestre.ativo()
    ? '<button type="button" class="botao largo" data-acao="regra-condicao">Ver todas</button>'
    : regraAberta
    ? `<button type="button" class="botao ${tem ? '' : 'destaque'}" data-acao="condicao" data-id="${regraAberta}">${tem ? 'Tirar condição' : 'Marcar condição'}</button>
       <button type="button" class="botao" data-acao="regra-condicao">Ver todas</button>`
    : '';
}

function cartaoEstado() {
  const ativas = CONDICOES.filter((c) => ficha.condicoes.includes(c.id));
  const ex = ficha.exaustao;
  return `
    ${cartaoConcentracao()}
    <section class="cartao">
      <h2>Condições ${ativas.length ? `<small>${ativas.length} ativa${ativas.length > 1 ? 's' : ''}</small>` : ''} <button class="link" data-acao="regra-condicao">Ver regras</button></h2>
      <div class="tags condicoes">
        ${CONDICOES.map((c) => `<span class="tag cond" role="button" tabindex="0" data-acao="condicao" data-id="${c.id}" aria-pressed="${ficha.condicoes.includes(c.id)}">${c.nome}</span>`).join('')}
      </div>
      ${ativas.length ? `<ul class="efeitos">${ativas.map((c) => `<li><button class="efeito-regra" data-acao="regra-condicao" data-id="${c.id}"><b>${c.nome}:</b> ${c.efeito} <span class="ver-regra">ver regra</span></button></li>`).join('')}</ul>` : ''}

      <h3>Exaustão</h3>
      <div class="linha-exaustao">
        <div class="contador">
          <button class="icone" data-acao="exaustao" data-delta="-1" aria-label="Diminuir exaustão">−</button>
          <b class="valor-exaustao ${ex ? 'alerta' : ''}">${ex}</b>
          <button class="icone" data-acao="exaustao" data-delta="1" aria-label="Aumentar exaustão">+</button>
        </div>
        <p class="dica">${ex ? EXAUSTAO.slice(1, ex + 1).join(' ') : EXAUSTAO[0]}</p>
      </div>
    </section>`;
}

const TEXTO_RECARGA = { curto: 'descanso curto', longo: 'descanso longo', nenhum: 'sem recarga' };

function controleRecurso(r, i) {
  const max = maxRecurso(r);
  const usados = Math.min(Math.max(0, r.usados), max);
  if (max <= 12) {
    return `<span class="pips">${max ? pipsEspacos(max, usados, 'recurso', `data-i="${i}"`, esc(r.nome || 'Uso')) : '<small class="dica">Sem usos</small>'}</span>`;
  }
  return `
    <div class="contador">
      <button class="icone" data-acao="recurso-delta" data-i="${i}" data-delta="-1" aria-label="Gastar 1">−</button>
      <input type="number" inputmode="numeric" min="0" max="${max}" value="${max - usados}" data-restam="${i}" aria-label="Restam">
      <button class="icone" data-acao="recurso-delta" data-i="${i}" data-delta="1" aria-label="Recuperar 1">+</button>
    </div>`;
}

function cartaoRecursos() {
  const itens = ficha.recursos.map((r, i) => {
    const max = maxRecurso(r);
    const livres = max - Math.min(Math.max(0, r.usados), max);
    const temPreset = Boolean(presetAtivo(r));
    const recargaPreset = temPreset ? presetAtivo(r).recarga(classePorUid(r.classeUid)) : '';
    const opcoes = [
      ...(temPreset ? [['auto', `Automática (${TEXTO_RECARGA[recargaPreset]})`]] : []),
      ['curto', 'Descanso curto'], ['longo', 'Descanso longo'], ['nenhum', 'Sem recarga'],
    ];
    return `
      <li class="recurso">
        <div class="ataque-topo">
          ${campo(`recursos.${i}.nome`, { placeholder: 'Nome do recurso', classe: 'largo' })}
          <button class="icone perigo" data-acao="remover" data-lista="recursos" data-i="${i}" aria-label="Remover recurso">✕</button>
        </div>
        <div class="recurso-uso">
          ${controleRecurso(r, i)}
          <small class="restam">${livres} de ${temPreset ? `<b data-calc="recursoMax:${r.uid}"></b>` : max} · ${TEXTO_RECARGA[recargaDe(r)]}</small>
        </div>
        ${r.descricao?.trim() ? `<p class="desc-ataque">${esc(r.descricao.trim())}</p>` : ''}
        <details data-chave="recurso-${r.uid}">
          <summary>${r.descricao?.trim() ? 'Editar' : 'Editar ou adicionar descrição'}</summary>
          ${texto(`recursos.${i}.descricao`, 'Descrição (o que faz, como usar, custo)', 3)}
          <div class="grade-2">
            ${temPreset ? '' : campo(`recursos.${i}.max`, { rotulo: 'Usos máximos', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
            ${selecao(`recursos.${i}.recarga`, opcoes, { rotulo: 'Recupera no', rerender: true })}
          </div>
          ${temPreset ? '<p class="dica">O máximo segue o nível da classe. Toque no número para colocar um valor seu.</p>' : ''}
        </details>
      </li>`;
  }).join('');

  const sugestoes = [];
  for (const c of ficha.classes) {
    for (const p of RECURSOS_CLASSE) {
      if (p.classe !== c.classe || (Number(c.nivel) || 0) < p.min) continue;
      if (ficha.recursos.some((r) => r.preset === p.id && r.classeUid === c.uid)) continue;
      sugestoes.push(`<button class="tag sugestao" data-acao="adicionar-recurso" data-preset="${p.id}" data-classe="${c.uid}">+ ${p.nome}</button>`);
    }
  }
  for (const p of RECURSOS_RACA) {
    if (p.raca !== ficha.racaId || get('nivelTotal') < p.min) continue;
    if (ficha.recursos.some((r) => r.preset === p.id)) continue;
    sugestoes.push(`<button class="tag sugestao" data-acao="adicionar-recurso" data-preset="${p.id}" data-classe="">+ ${p.nome}</button>`);
  }

  return `
    <section class="cartao">
      <h2>Recursos de classe e raça</h2>
      ${ordenavel('recursos', `<ul class="lista-recursos">${itens || '<li class="vazio">Nenhum recurso ainda. Use as sugestões da sua classe ou crie um.</li>'}</ul>`)}
      ${sugestoes.length ? `<p class="dica abaixo">Sugestões da sua classe e raça:</p><div class="tags">${sugestoes.join('')}</div>` : ''}
      <button class="botao largo" data-acao="adicionar" data-lista="recursos">+ Recurso personalizado</button>
    </section>`;
}

/** Fonte de Magia do feiticeiro: troca espaços de magia por pontos de feitiçaria e vice-versa. */
function cartaoFonteMagia() {
  const feiticeiro = ficha.classes.find((c) => c.classe === 'feiticeiro' && (Number(c.nivel) || 0) >= 2);
  if (!feiticeiro) return '';
  const r = ficha.recursos.find((x) => x.preset === 'pontos-feiticaria');
  if (!r) {
    return `
      <section class="cartao">
        <h2>Fonte de Magia</h2>
        <p class="dica">Adicione o contador de pontos de feitiçaria para trocar pontos e espaços de magia.</p>
        <button class="botao largo" data-acao="adicionar-recurso" data-preset="pontos-feiticaria" data-classe="${feiticeiro.uid}">+ Pontos de feitiçaria</button>
      </section>`;
  }
  const i = ficha.recursos.indexOf(r);
  const max = maxRecurso(r);
  const pontos = max - Math.min(Math.max(0, r.usados), max);
  const converter = Array.from({ length: 9 }, (_, n) => n)
    .filter((n) => calc.espaco(n) - Math.min(ficha.magia.espacos[n].usados, calc.espaco(n)) > 0)
    .map((n) => `<button class="botao pequeno" data-acao="fonte-converter" data-nivel="${n}" ${pontos >= max ? 'disabled' : ''}>${n + 1}º → +${n + 1}</button>`)
    .join('');
  const criar = FONTE_CRIAR.filter((f) => (Number(feiticeiro.nivel) || 0) >= f.nivelMin)
    .map((f) => `<button class="botao pequeno" data-acao="fonte-criar" data-nivel="${f.circulo - 1}" ${pontos < f.custo ? 'disabled' : ''}>${f.custo} → ${f.circulo}º</button>`)
    .join('');
  return `
    <section class="cartao">
      <h2>Fonte de Magia <small><b>${pontos}</b> de ${max} pontos</small></h2>
      <div class="recurso-uso">${controleRecurso(r, i)}</div>
      <h3>Gastar espaço e ganhar pontos</h3>
      <div class="botoes-fonte">${converter || '<small class="dica">Sem espaços livres.</small>'}</div>
      <h3>Gastar pontos e criar espaço</h3>
      <div class="botoes-fonte">${criar}</div>
      <p class="dica abaixo">Espaços criados somem no descanso longo.</p>
    </section>`;
}

const NIVEIS_MAGIA = [['0', 'Truque'], ...Array.from({ length: 9 }, (_, i) => [String(i + 1), `${i + 1}º nível`])];

function pipsEspacos(total, usados, acao, extra, rotulo) {
  return Array.from({ length: total }, (_, k) => `
    <button class="pip ${k < usados ? 'usado' : ''}" data-acao="${acao}" ${extra} data-k="${k}"
      aria-label="${rotulo} ${k + 1}: ${k < usados ? 'usado' : 'livre'}"></button>`).join('');
}

// Estado só da tela (não vai para o backup): cartões em modo de organizar e filtro de etiqueta.
const organizando = new Set();
// Descrições longas que a pessoa abriu ("ver mais"), para continuarem abertas ao redesenhar.
const descAbertas = new Set();

// ---------- cartões recolhíveis: toque no título mostra ou esconde o conteúdo ----------
const CHAVE_CARTOES = 'ficha-dnd:cartoes';
const estadoCartoes = (() => { try { return JSON.parse(localStorage.getItem(CHAVE_CARTOES)) || {}; } catch { return {}; } })();
const tituloCartao = (h2) => [...h2.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();

/** Cartões que começam fechados: informação de consulta, longa ou pouco usada. */
function comecaRecolhido(aba, titulo, sec) {
  if (aba === 'caracteristicas') return titulo !== 'Suas características e talentos' && !/faltam/i.test(sec.textContent);
  if (aba === 'ficha') return Boolean(sec.querySelector('h2 small')) && /\d+\s*m$/.test(sec.querySelector('h2 small').textContent.trim()); // raça
  if (aba === 'combate' && titulo === 'Condições') return !sec.querySelector('[aria-pressed="true"]');
  if (aba === 'diario' && (titulo === 'Sessões' || titulo === 'NPCs conhecidos')) return Number(sec.querySelector('h2 small')?.textContent) > 3;
  if (aba === 'ajustes' && titulo === 'Instalar no celular') return true;
  return false;
}

/** Reordena os cartões do painel pela ordem salva. Outros elementos ficam onde estão. */
/** Nome de cada cartão para a ordem: o título ou, sem título, os rótulos de dentro (ex.: "CA, Iniciativa"). */
function marcarCartoes(painel) {
  let semTitulo = 0;
  for (const sec of $$(':scope > section.cartao', painel)) {
    const titulo = sec.dataset.cartao ? $(':scope > h2 > .h2-titulo', sec)?.textContent.trim() || sec.dataset.cartao.slice(abaAtual.length + 1) : '';
    sec.dataset.ordem = sec.dataset.cartao ? sec.dataset.cartao.slice(abaAtual.length + 1) : `sem-titulo-${semTitulo++}`;
    const rotulos = $$('small, .campo > span', sec).map((e) => e.firstChild?.textContent?.trim()).filter(Boolean).slice(0, 3);
    sec.dataset.nomeOrdem = titulo || (rotulos.length ? rotulos.join(', ') : 'Cartão sem título');
  }
}

function ordenarCartoes(painel) {
  marcarCartoes(painel);
  const secs = $$(':scope > section.cartao', painel);
  const salva = ordemSalva.cartoes[abaAtual];
  if (!salva?.length || secs.length < 2) return;
  const novas = ordenarPor(secs, (s) => s.dataset.ordem, salva);
  const marcas = secs.map((s) => { const m = document.createComment(''); s.replaceWith(m); return m; });
  marcas.forEach((m, i) => m.replaceWith(novas[i]));
}

function prepararCartoes(painel) {
  if (!painel) return;
  for (const sec of $$(':scope > section.cartao, :scope > .grade-cartoes > section.cartao', painel)) {
    const h2 = $(':scope > h2', sec);
    const titulo = h2 && tituloCartao(h2);
    if (!titulo) continue;
    // O título vira um elemento próprio, para os números e links ao lado quebrarem
    // para a linha de baixo inteiros, em vez de empilhar palavra por palavra.
    if (!$(':scope > .h2-titulo', h2)) {
      const span = document.createElement('span');
      span.className = 'h2-titulo';
      for (const n of [...h2.childNodes]) { if (n.nodeType === 3 || (n.nodeType === 1 && !n.matches('small, button, a'))) span.appendChild(n); else break; }
      h2.prepend(span);
    }
    const chave = `${abaAtual}:${titulo}`;
    const fechado = chave in estadoCartoes ? estadoCartoes[chave] : comecaRecolhido(abaAtual, titulo, sec);
    sec.classList.add('recolhivel');
    sec.classList.toggle('recolhido', fechado);
    sec.dataset.cartao = chave;
    h2.setAttribute('role', 'button');
    h2.setAttribute('tabindex', '0');
    h2.setAttribute('aria-expanded', String(!fechado));
  }
}

function alternarCartao(sec, abrir = sec.classList.contains('recolhido')) {
  sec.classList.toggle('recolhido', !abrir);
  $(':scope > h2', sec)?.setAttribute('aria-expanded', String(abrir));
  if (abrir) destacar(sec, 'anim-cartao');
  estadoCartoes[sec.dataset.cartao] = !abrir;
  try { localStorage.setItem(CHAVE_CARTOES, JSON.stringify(estadoCartoes)); } catch { /* sem espaço */ }
  for (const t of $$('textarea', sec)) ajustarAltura(t);
}

document.addEventListener('click', (ev) => {
  const h2 = ev.target.closest('section.recolhivel > h2');
  if (!h2 || ev.target.closest('button, a, input, select, label, [data-calc]')) return;
  alternarCartao(h2.parentElement);
});
document.addEventListener('keydown', (ev) => {
  const h2 = ev.target.closest?.('section.recolhivel > h2');
  if (h2 && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); alternarCartao(h2.parentElement); }
});

/**
 * Lista que pode mudar de ordem: mostra "Organizar" e, nesse modo, troca a lista pela
 * versão compacta (só o nome, com ↑ ↓). A ordem é a mesma em todo o app e no PDF.
 */
function ordenavel(lista, html) {
  const itens = lerCaminho(ficha, lista) || [];
  if (itens.length < 2) { organizando.delete(lista); return html; }
  const modo = organizando.has(lista);
  const nome = (x) => x.nome || x.titulo || x.url || 'Sem nome';
  const barra = `<div class="barra-lista"><span class="dica">${modo ? 'Use ↑ ↓ para mudar a ordem.' : ''}</span><button class="link" data-acao="organizar" data-chave="${esc(lista)}">${modo ? 'Concluir' : 'Organizar'}</button></div>`;
  if (!modo) return barra + html;
  return `${barra}<ul class="lista-ordem">${itens.map((x, i) => `
    <li><span>${esc(nome(x))}</span>
      <div class="controles-ordem">
        <button class="icone" data-acao="mover" data-lista="${esc(lista)}" data-i="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button>
        <button class="icone" data-acao="mover" data-lista="${esc(lista)}" data-i="${i}" data-dir="1" ${i === itens.length - 1 ? 'disabled' : ''} aria-label="Descer">↓</button>
      </div></li>`).join('')}</ul>`;
}
let filtroEtiqueta = '';

const corValida = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888888');
const etiquetaPorId = (id) => ficha.etiquetas.find((e) => e.id === id);

function chipEtiqueta(e, extra = '') {
  return `<span class="tag" style="--cor:${corValida(e.cor)}" ${extra}>${esc(e.nome || 'Etiqueta')}</span>`;
}

// Classes de magias conhecidas: tudo o que sabem está sempre pronto, sem preparo.
const CLASSES_SEM_PREPARO = new Set(['bruxo', 'feiticeiro', 'bardo', 'patrulheiro']);
const classeSemPreparo = (m) => CLASSES_SEM_PREPARO.has(classePorUid(m.classeUid)?.classe);
/** Pronta para usar na mesa: truque, preparada, de classe sem preparo ou sem classe ligada. */
const magiaPronta = (m) => Number(m.nivel) === 0 || m.preparada || classeSemPreparo(m) || !classePorUid(m.classeUid);

function itemMagia(m, i, modoOrganizar, primeiro, ultimo) {
  const opcoesClasse = [
    ...ficha.classes.filter((c) => c.conj !== 'nenhuma' || c.uid === m.classeUid)
      .map((c) => [c.uid, nomeClasse(c)]),
    ['', 'Sem classe'],
  ];
  const etiquetas = (m.tags || []).map(etiquetaPorId).filter(Boolean);
  const controles = modoOrganizar ? `
      <div class="controles-ordem">
        <button class="icone" data-acao="mover-magia" data-i="${i}" data-dir="-1" ${primeiro ? 'disabled' : ''} aria-label="Subir">↑</button>
        <button class="icone" data-acao="mover-magia" data-i="${i}" data-dir="1" ${ultimo ? 'disabled' : ''} aria-label="Descer">↓</button>
        <button class="icone ${m.oculta ? 'ativo' : ''}" data-acao="ocultar-magia" data-i="${i}" aria-label="${m.oculta ? 'Mostrar magia' : 'Ocultar magia'}" aria-pressed="${m.oculta}">${ic(m.oculta ? 'olho-fechado' : 'olho')}</button>
      </div>` : '';
  const seletorEtiquetas = ficha.etiquetas.map((e) => chipEtiqueta(e,
    `role="button" tabindex="0" data-acao="etiqueta-magia" data-i="${i}" data-tag="${e.id}" aria-pressed="${(m.tags || []).includes(e.id)}"`)).join('');

  return `
    <li class="magia ${m.oculta ? 'oculta' : ''}">
      <div class="magia-topo">
        ${campo(`magia.lista.${i}.nome`, { placeholder: 'Nome da magia' })}
        ${!modoOrganizar && podeConjurar(m) ? `<button class="icone conjurar" data-acao="conjurar" data-i="${i}" aria-label="Conjurar ${esc(m.nome || 'magia')}" title="Conjurar">${ic('brilho')}</button>` : ''}
        ${!modoOrganizar ? `<button class="icone livro" data-acao="info-magia" data-i="${i}" aria-label="Ver magia">${ic('livro')}</button>` : ''}
        ${Number(m.nivel) > 0 && !modoOrganizar && !classeSemPreparo(m) ? `<label class="prep"><input type="checkbox" data-campo="magia.lista.${i}.preparada" data-tipo="bool" ${m.preparada ? 'checked' : ''}><small>Prep.</small></label>` : ''}
        ${controles}
      </div>
      ${etiquetas.length ? `<div class="tags">${etiquetas.map((e) => chipEtiqueta(e)).join('')}</div>` : ''}
      <details data-chave="magia-${m.uid}">
        <summary>Detalhes</summary>
        <div class="grade-2">
          ${selecao(`magia.lista.${i}.nivel`, NIVEIS_MAGIA, { rotulo: 'Nível', rerender: true })}
          ${selecao(`magia.lista.${i}.classeUid`, opcoesClasse, { rotulo: 'Classe', rerender: true })}
        </div>
        <div class="campo"><span>Etiquetas</span><div class="tags seletor">${seletorEtiquetas || '<small class="dica">Crie etiquetas no fim da página.</small>'}</div></div>
        ${texto(`magia.lista.${i}.notas`, 'Notas (alcance, duração, efeito)', 3)}
        ${m.nome ? `<p class="dica abaixo"><a href="${esc(linkMagia(m.nome, m.nomeEn))}" target="_blank" rel="noopener">Ver descrição de ${esc(m.nome)} ↗</a></p>` : ''}
        <div class="botoes-detalhe">
          <button class="botao" data-acao="ocultar-magia" data-i="${i}">${m.oculta ? 'Mostrar magia' : 'Ocultar magia'}</button>
          <button class="botao perigo" data-acao="remover" data-lista="magia.lista" data-i="${i}">Remover</button>
        </div>
      </details>
    </li>`;
}

// Níveis recolhidos na aba Magias: só muda a tela, a magia continua pronta na Mesa.
const CHAVE_RECOLHIDOS = 'ficha-dnd:recolhidos';
const recolhidos = new Set((() => { try { return JSON.parse(localStorage.getItem(CHAVE_RECOLHIDOS)) || []; } catch { return []; } })());
const chaveRecolhido = (chave, nivel) => `${ficha.id}:${chave}:${nivel}`;
function alternarRecolhido(k) {
  if (recolhidos.has(k)) recolhidos.delete(k); else recolhidos.add(k);
  try { localStorage.setItem(CHAVE_RECOLHIDOS, JSON.stringify([...recolhidos])); } catch { /* sem espaço */ }
}

/** Lista de magias de um cartão, agrupada por nível, na ordem escolhida pelo jogador. */
function listaMagias(itens, modoOrganizar, chave = '') {
  const filtrados = itens
    .filter(({ m }) => !filtroEtiqueta || (m.tags || []).includes(filtroEtiqueta))
    .sort((a, b) => Number(a.m.nivel) - Number(b.m.nivel)); // sort estável: mantém a ordem manual
  const niveis = [...new Set(filtrados.map(({ m }) => Number(m.nivel)))];

  return niveis.map((nivel) => {
    const doNivel = filtrados.filter(({ m }) => Number(m.nivel) === nivel);
    const kRec = chaveRecolhido(chave, nivel);
    const recolhido = !modoOrganizar && recolhidos.has(kRec);
    const visiveis = recolhido ? [] : doNivel.filter(({ m }) => modoOrganizar || !m.oculta);
    const contagem = String(doNivel.length);
    const cab = `
      <li class="subtitulo">
        <span>${nivel === 0 ? 'Truques' : `${nivel}º nível`}</span>
        <small>${contagem}</small>
        ${modoOrganizar ? '' : `<button class="olho" data-acao="recolher-nivel" data-k="${esc(kRec)}"
          aria-label="${recolhido ? 'Mostrar' : 'Recolher'} magias deste nível" aria-expanded="${!recolhido}">
          ${recolhido ? 'Mostrar' : 'Recolher'}</button>`}
      </li>`;
    return cab + visiveis.map(({ m, i }, k) =>
      itemMagia(m, i, modoOrganizar, k === 0, k === visiveis.length - 1)).join('');
  }).join('');
}

function cartaoMagias({ chave, titulo, subtitulo = '', topo = '', itens, botaoAdicionar }) {
  const modo = organizando.has(chave);
  const ocultas = itens.filter(({ m }) => m.oculta).length;
  const lista = listaMagias(itens, modo, chave);
  const vazio = itens.length
    ? (filtroEtiqueta ? '<li class="vazio">Nenhuma magia com esta etiqueta.</li>' : '<li class="vazio">Todas as magias estão ocultas.</li>')
    : '<li class="vazio">Nenhuma magia ainda.</li>';
  return `
    <section class="cartao">
      <h2>${titulo} <small>${subtitulo}</small></h2>
      ${topo}
      <div class="barra-lista">
        <span class="dica">${ocultas && !modo ? `${ocultas} oculta${ocultas > 1 ? 's' : ''} · <button class="link" data-acao="mostrar-ocultas">mostrar</button>` : ''}</span>
        ${itens.length ? `<button class="link" data-acao="organizar" data-chave="${chave}">${modo ? 'Concluir' : 'Organizar'}</button>` : ''}
      </div>
      ${modo ? `<p class="dica">Use ↑ ↓ para mudar a ordem dentro do nível e ${ic('olho')} para ocultar ou mostrar.</p>` : ''}
      <ul class="lista-magias">${lista || vazio}</ul>
      ${botaoAdicionar}
    </section>`;
}

function cartaoEtiquetas() {
  const linhas = ficha.etiquetas.map((e, i) => `
    <li class="linha-etiqueta">
      <input type="color" data-campo="etiquetas.${i}.cor" value="${corValida(e.cor)}" data-rerender aria-label="Cor">
      ${campo(`etiquetas.${i}.nome`, { placeholder: 'Nome da etiqueta', rerender: true })}
      <button class="icone perigo" data-acao="remover" data-lista="etiquetas" data-i="${i}" aria-label="Remover etiqueta">✕</button>
    </li>`).join('');
  return `
    <section class="cartao">
      <details data-chave="etiquetas">
        <summary>Editar etiquetas</summary>
        <ul class="lista-etiquetas">${linhas}</ul>
        <button class="botao largo" data-acao="adicionar" data-lista="etiquetas">+ Nova etiqueta</button>
      </details>
    </section>`;
}

function abaMagias() {
  const conjuradoras = ficha.classes.filter((c) => c.conj !== 'nenhuma');
  const ativos = Array.from({ length: 9 }, (_, i) => ({ total: calc.espaco(i), i })).filter((e) => e.total > 0);
  const pacto = calc.pacto();

  const linhasEspacos = ativos.map(({ total, i }) => {
    const usados = Math.min(ficha.magia.espacos[i].usados, total);
    const extras = ficha.magia.extras[i] || 0;
    return `<li><span class="nivel">${i + 1}º</span><span class="pips">${pipsEspacos(total, usados, 'espaco', `data-nivel="${i}"`, `Espaço de ${i + 1}º nível`)}</span><span class="restam">${total - usados} livre${total - usados === 1 ? '' : 's'}${extras ? `<br><small>${extras} criado${extras > 1 ? 's' : ''}</small>` : ''}</span></li>`;
  }).join('');

  const manual = ficha.magia.espacos.map((_, i) =>
    campo(`magia.espacos.${i}.total`, { rotulo: `${i + 1}º`, tipo: 'number', min: 0, max: 9, modo: 'numeric', rerender: true })).join('');

  const temCompartilhados = conjuradoras.some((c) => c.conj !== 'pacto') || !ficha.magia.espacosAuto;
  const cartaoEspacos = temCompartilhados ? `
    <section class="cartao">
      <h2>Espaços de magia ${ativos.length ? '<button class="link" data-acao="recuperar-espacos">Recuperar todos</button>' : ''}</h2>
      ${ficha.magia.espacosAuto ? `<p class="dica">Nível de conjurador <b data-calc="nivelConjurador"></b>${conjuradoras.filter((c) => c.conj !== 'pacto').length > 1 ? ', pela regra de multiclasse' : ''}.</p>` : ''}
      ${linhasEspacos ? `<ul class="lista-espacos">${linhasEspacos}</ul>` : '<p class="dica">Nenhum espaço de magia neste nível.</p>'}
      <details data-chave="espacos">
        <summary>Ajustar espaços</summary>
        ${marcador('magia.espacosAuto', 'Calcular automaticamente pelas classes')}
        ${ficha.magia.espacosAuto ? '' : `<div class="grade-espacos">${manual}</div>`}
      </details>
    </section>` : '';

  const cartaoPacto = pacto.total > 0 ? `
    <section class="cartao">
      <h2>Magia de pacto <small><b data-calc="pactoTotal"></b> espaço${pacto.total === 1 ? '' : 's'}</small> <button class="link" data-acao="recuperar-pacto">Descanso curto</button></h2>
      <ul class="lista-espacos"><li>
        <span class="nivel"><span data-calc="pactoCirculo"></span>º</span>
        <span class="pips">${pipsEspacos(pacto.total, Math.min(ficha.magia.pactoUsados, pacto.total), 'pacto', '', 'Espaço de pacto')}</span>
        <span class="restam">${(() => { const n = pacto.total - Math.min(ficha.magia.pactoUsados, pacto.total); return `${n} livre${n === 1 ? '' : 's'}`; })()}</span>
      </li></ul>
    </section>` : '';

  if (filtroEtiqueta && !etiquetaPorId(filtroEtiqueta)) filtroEtiqueta = '';
  const filtro = ficha.etiquetas.length && ficha.magia.lista.length ? `
    <div class="tags filtro" role="group" aria-label="Filtrar por etiqueta">
      <span class="tag todas" role="button" tabindex="0" data-acao="filtrar" data-tag="" aria-pressed="${!filtroEtiqueta}">Todas</span>
      ${ficha.etiquetas.map((e) => chipEtiqueta(e, `role="button" tabindex="0" data-acao="filtrar" data-tag="${e.id}" aria-pressed="${filtroEtiqueta === e.id}"`)).join('')}
    </div>` : '';

  const todas = ficha.magia.lista.map((m, i) => ({ m, i }));
  const cartoesClasse = conjuradoras.map((c) => {
    const nome = nomeClasse(c);
    const atr = ATRIBUTOS.find((a) => a.id === c.atrConj);
    return cartaoMagias({
      chave: c.uid,
      titulo: esc(nome),
      subtitulo: esc(atr?.nome || ''),
      topo: `
        <div class="destaque-linha">
          <div class="numero-grande"><span data-calc="cdMagia:${c.uid}"></span><small>CD de resistência</small></div>
          <div class="numero-grande"><span data-calc="ataqueMagia:${c.uid}"></span><small>Ataque mágico</small></div>
        </div>`,
      itens: todas.filter(({ m }) => m.classeUid === c.uid),
      botaoAdicionar: `
        <div class="botoes">
          <button class="botao destaque" data-acao="abrir-seletor" data-classe="${c.uid}">Escolher da lista</button>
          <button class="botao" data-acao="adicionar" data-lista="magia.lista" data-classe="${c.uid}">+ Digitar magia</button>
        </div>
        ${magiasSempreFaltando(c).length ? `<button class="botao largo" data-acao="magias-subclasse" data-classe="${c.uid}">+ Magias de ${esc(subclasseDe(c).nome)} (${magiasSempreFaltando(c).length})</button>` : ''}`,
    });
  }).join('');

  const uidsConj = new Set(conjuradoras.map((c) => c.uid));
  const soltas = todas.filter(({ m }) => !uidsConj.has(m.classeUid));
  const cartaoSoltas = soltas.length || !conjuradoras.length ? cartaoMagias({
    chave: 'soltas',
    titulo: conjuradoras.length ? 'Outras magias' : 'Magias',
    topo: conjuradoras.length ? '<p class="dica">Magias de raça, talento ou item. Mude a classe em Detalhes.</p>'
      : '<p class="dica">Nenhuma classe conjura. Para conjurar por classe, ajuste a conjuração da classe na aba Ficha.</p>',
    itens: soltas,
    botaoAdicionar: `
      <div class="botoes">
        <button class="botao" data-acao="abrir-seletor" data-classe="">Escolher da lista</button>
        <button class="botao" data-acao="adicionar" data-lista="magia.lista" data-classe="">+ Digitar magia</button>
      </div>`,
  }) : '';

  return `
    ${conjuradoras.some((c) => !CLASSES_SEM_PREPARO.has(c.classe)) ? `<p class="dica fora">Marque “Prep.” nas magias preparadas.${conjuradoras.some((c) => CLASSES_SEM_PREPARO.has(c.classe)) ? ' Magias de feiticeiro, bruxo, bardo e patrulheiro estão sempre prontas.' : ''}</p>` : ''}
    ${cartaoEspacos}${cartaoPacto}${cartaoFonteMagia()}${filtro}${cartoesClasse}${cartaoSoltas}${cartaoEtiquetas()}`;
}

/** Troca a magia de lugar com a vizinha da mesma classe e do mesmo nível. */
function moverMagia(i, dir) {
  const lista = ficha.magia.lista;
  const m = lista[i];
  const grupo = lista
    .map((x, j) => ({ x, j }))
    .filter(({ x }) => x.classeUid === m.classeUid && String(x.nivel) === String(m.nivel));
  const pos = grupo.findIndex(({ j }) => j === i);
  const vizinho = grupo[pos + dir];
  if (!vizinho) return;
  [lista[i], lista[vizinho.j]] = [lista[vizinho.j], lista[i]];
}

function abaItens() {
  const moedas = MOEDAS.map((m) =>
    `<label class="moeda" title="${m.titulo}"><small>${m.nome}</small>${campo(`moedas.${m.id}`, { tipo: 'number', min: 0, modo: 'numeric' })}</label>`).join('');

  const sintonizados = ficha.inventario.filter((x) => x.magico && x.sintonia && x.sintonizado).length;
  const opcoesAlcance = [['todos', 'Todos os ataques'], ['alguns', 'Só nos ataques que eu marcar'], ['nenhum', 'Nenhum ataque']];
  const escolhaAtaques = (it, i) => (it.bonus.alcance !== 'alguns' ? '' : ficha.ataques.length
    ? `<div class="item-ataques">${ficha.ataques.map((a) => `<label class="marcador"><input type="checkbox" data-acao="item-ataque" data-i="${i}" data-uid="${esc(a.uid)}" ${it.bonus.ataques.includes(a.uid) ? 'checked' : ''}><span>${esc(a.nome || 'Ataque sem nome')}</span></label>`).join('')}</div>`
    : '<p class="dica">Você ainda não tem ataques em Combate.</p>');
  const itens = ficha.inventario.map((it, i) => {
    const bon = resumoEfeito(catDoItem(it));
    const ativo = itemAtivo(it);
    return `
    <li class="item ${it.magico ? 'magico' : ''}">
      ${campo(`inventario.${i}.nome`, { placeholder: 'Item', classe: 'largo' })}
      <label class="mini"><small>Qtd</small>${campo(`inventario.${i}.qtd`, { tipo: 'number', min: 0, modo: 'numeric' })}</label>
      <label class="mini"><small>kg</small>${campo(`inventario.${i}.peso`, { tipo: 'number', min: 0, modo: 'decimal' })}</label>
      <button class="icone perigo" data-acao="remover" data-lista="inventario" data-i="${i}" aria-label="Remover item">✕</button>
      <div class="item-desc">
        ${it.magico ? `<div class="item-magico">
          <span class="tag todas">${ic('brilho')} Mágico</span>
          ${it.sintonia ? `<button type="button" class="tag todas" data-acao="sintonizar" data-i="${i}" aria-pressed="${Boolean(it.sintonizado)}">${it.sintonizado ? '✓ Sintonizado' : 'Sintonizar'}</button>` : ''}
          ${bon.length ? `<small class="${ativo ? '' : 'inativo'}">${esc(bon.join(' · '))}${ativo ? '' : ' (sem efeito até sintonizar)'}</small>` : ''}
        </div>` : ''}
        ${it.descricao?.trim() ? `<p class="desc-ataque">${esc(it.descricao.trim())}</p>` : ''}
        <details data-chave="item-${i}">
          <summary>${it.descricao?.trim() || it.magico ? 'Editar detalhes' : 'Descrição e bônus mágicos'}</summary>
          ${texto(`inventario.${i}.descricao`, 'Descrição (propriedades, efeitos, cargas, valor)', 3)}
          ${marcador(`inventario.${i}.magico`, 'Item mágico ou especial (dá bônus)').replace('data-tipo="bool"', 'data-tipo="bool" data-rerender')}
          ${it.magico ? `
          ${marcador(`inventario.${i}.sintonia`, 'Exige sintonização (máximo de 3)').replace('data-tipo="bool"', 'data-tipo="bool" data-rerender')}
          <p class="dica">Bônus que somam sozinhos enquanto o item ${it.sintonia ? 'estiver sintonizado' : 'estiver com você'}. Ataque, dano e resistências aceitam número ou dado (1, 2, 1d4).</p>
          <div class="grade-2 item-bonus">
            ${campo(`inventario.${i}.bonus.ca`, { rotulo: 'CA', tipo: 'number', modo: 'numeric', rerender: true })}
            ${campo(`inventario.${i}.bonus.desloc`, { rotulo: 'Deslocamento (m)', tipo: 'number', modo: 'decimal', rerender: true })}
            ${campo(`inventario.${i}.bonus.ataque`, { rotulo: 'Ataque', placeholder: '1', rerender: true })}
            ${campo(`inventario.${i}.bonus.dano`, { rotulo: 'Dano', placeholder: '1', rerender: true })}
            ${campo(`inventario.${i}.bonus.resist`, { rotulo: 'Resistências', placeholder: '1', rerender: true })}
            ${selecao(`inventario.${i}.bonus.alcance`, opcoesAlcance, { rotulo: 'Ataque e dano valem em', rerender: true })}
          </div>
          ${escolhaAtaques(it, i)}` : ''}
        </details>
      </div>
    </li>`;
  }).join('');

  return `
    <section class="cartao">
      <h2>Moedas</h2>
      <div class="moedas">${moedas}</div>
    </section>
    <section class="cartao">
      <h2>Inventário <small><span data-calc="peso"></span> de <span data-calc="carga"></span></small></h2>
      ${ficha.inventario.some((x) => x.magico && x.sintonia) ? `<p class="dica sintonia-conta">Sintonizados: <b>${sintonizados} de 3</b></p>` : ''}
      ${ordenavel('inventario', `<ul class="lista-itens">${itens || '<li class="vazio">Mochila vazia.</li>'}</ul>`)}
      <button class="botao largo" data-acao="adicionar" data-lista="inventario">+ Adicionar item</button>
    </section>`;
}

// ---------- história e foto ----------

const TAMANHO_FOTO = 1600; // maior lado da imagem usada no recorte, em pixels

/** Lê a imagem escolhida, reduz para no máximo 1600 px e devolve um JPEG em data URL. */
async function reduzirImagem(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('formato de imagem não suportado'));
      i.src = url;
    });
    const escala = Math.min(1, TAMANHO_FOTO / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * escala);
    canvas.height = Math.round(img.naturalHeight * escala);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#17141c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.9);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function aoEscolherFoto(ev) {
  const arquivo = ev.target.files?.[0];
  ev.target.value = '';
  if (!arquivo) return;
  if (!arquivo.type.startsWith('image/')) {
    toast('Escolha um arquivo de imagem.', 'erro');
    return;
  }
  try {
    await enquadrarFoto(await reduzirImagem(arquivo));
  } catch (e) {
    toast(`Não consegui usar essa imagem: ${e.message}`, 'erro');
  }
}

/** Abre o recorte e, se o jogador salvar, guarda a foto recortada. */
async function enquadrarFoto(src) {
  const recortada = await recortarFoto(src);
  if (!recortada) return;
  ficha.historia.foto = recortada;
  salvarAgora(ficha);
  render();
  destacar($('.foto-personagem'), 'anim-novo');
  toast('Foto atualizada', 'sucesso');
}

function abaHistoria() {
  const h = ficha.historia;
  const foto = /^data:image\//.test(h.foto) ? h.foto : '';
  return `
    <section class="cartao cartao-foto">
      <button class="foto-personagem ${foto ? '' : 'vazia'}" data-acao="escolher-foto" aria-label="${foto ? 'Trocar foto' : 'Adicionar foto'}">
        ${foto ? `<img src="${foto}" alt="Foto de ${esc(ficha.nome || 'personagem')}">` : '<span>＋<small>Foto do personagem</small></span>'}
      </button>
      <div class="foto-acoes">
        <button class="botao" data-acao="escolher-foto">${foto ? 'Trocar' : 'Escolher foto'}</button>
        ${foto ? '<button class="botao" data-acao="ajustar-foto">Ajustar</button>' : ''}
        ${foto ? '<button class="botao perigo" data-acao="remover-foto">Remover</button>' : ''}
      </div>
      <input id="arquivo-foto" type="file" accept="image/*" hidden>
    </section>

    <section class="cartao">
      <h2>Aparência</h2>
      <div class="grade-3">
        ${campo('historia.idade', { rotulo: 'Idade' })}
        ${campo('historia.altura', { rotulo: 'Altura' })}
        ${campo('historia.peso', { rotulo: 'Peso' })}
        ${campo('historia.olhos', { rotulo: 'Olhos' })}
        ${campo('historia.pele', { rotulo: 'Pele' })}
        ${campo('historia.cabelo', { rotulo: 'Cabelo' })}
      </div>
      <div class="espaco">${texto('historia.aparencia', 'Descrição da aparência', 3)}</div>
    </section>

    <section class="cartao">
      <h2>Personalidade</h2>
      ${texto('historia.personalidade', 'Traços de personalidade', 3)}
      ${texto('historia.ideais', 'Ideais', 2)}
      ${texto('historia.vinculos', 'Vínculos', 2)}
      ${texto('historia.defeitos', 'Defeitos', 2)}
    </section>

    <section class="cartao">
      <h2>História do personagem</h2>
      ${texto('historia.historia', 'De onde veio, o que viveu, o que busca', 10)}
    </section>

    <section class="cartao">
      ${texto('historia.aliados', 'Aliados e organizações', 4)}
      ${texto('historia.tesouros', 'Tesouros', 3)}
    </section>`;
}

// ---------- lembrete de backup ----------
const DIAS_LEMBRETE = 7;

function diasDesdeBackup(id = ficha.id) {
  const t = Number(lerBackup(id));
  return t ? Math.floor((Date.now() - t) / 86400000) : null;
}

function textoUltimoBackup() {
  const d = diasDesdeBackup();
  if (d === null) return 'nenhum ainda';
  if (d === 0) return 'último: hoje';
  return `último: há ${d} dia${d > 1 ? 's' : ''}`;
}

/** Ao abrir o app, lembra de exportar se a ficha tem conteúdo e o último backup é antigo. */
function lembrarBackup() {
  const d = diasDesdeBackup();
  const temConteudo = ficha.nome || ficha.magia.lista.length || ficha.ataques.length || ficha.inventario.length;
  if (!temConteudo || (d !== null && d < DIAS_LEMBRETE)) return;
  // No iPhone o app instalado zera a sessão a cada abertura: guarda quando lembrou e
  // só lembra de novo depois de 3 dias.
  const chave = `ficha-dnd:lembrouBackup:${ficha.id}`;
  if (Date.now() - (Number(localStorage.getItem(chave)) || 0) < 3 * 864e5) return;
  try { localStorage.setItem(chave, String(Date.now())); } catch { /* sem espaço */ }
  setTimeout(() => toast(d === null ? 'Esta ficha ainda não tem backup.' : `Último backup há ${d} dias.`, 'info', {
    duracao: 6000,
    acao: { texto: 'Exportar', aoClicar: () => exportarComAviso() },
  }), 1500);
}

function exportarComAviso() {
  try {
    exportarJSON(ficha);
    marcarBackup(ficha.id);
    toast('Backup baixado', 'sucesso');
    if (abaAtual === 'ajustes') render();
  } catch (e) {
    toast(`Não consegui exportar: ${e.message}`, 'erro');
  }
}

// ---------- impressão / PDF (no estilo da ficha oficial) ----------

// Texto sobre linhas pautadas (o fundo do bloco tem as linhas para escrever à mão).
// Espaço duro (comum em texto colado) não quebra linha e faz o texto vazar da caixa.
const pdTexto = (v, linhas = 3) => `<div class="pd-texto" style="min-height:${linhas * 15}px">${esc(String(v || '').replace(/[\u00a0\u2007\u202f]/g, ' ').trim())}</div>`;
const pdCampo = (rot, v) => `<div class="pd-campo"><div class="pd-campo-v">${esc(v ?? '')}</div><div class="pd-rot">${rot}</div></div>`;
/** Caixa da ficha. Se o texto não couber na página, ele vai inteiro para a página de continuação. */
const pdBloco = (rot, conteudo, cls = 'pautado', cortavel = true) => `<section class="pd-bloco ${cls}" ${cortavel ? `data-cortavel="${esc(rot)}"` : ''}><div class="pd-bloco-c">${conteudo}</div><div class="pd-rot">${rot}</div></section>`;
const pdCaixa = (rot, v, cls = '') => `<div class="pd-caixa ${cls}"><div class="pd-caixa-v">${esc(v ?? '')}</div><div class="pd-rot">${rot}</div></div>`;
const pdCirculos = (n, marcados = 0) => Array.from({ length: n }, (_, k) => `<span class="pd-bola ${k < marcados ? 'cheia' : ''}"></span>`).join('');
const pdQuadrados = (n) => '<span class="pd-quad"></span>'.repeat(n);

function pdCabecalho(f, extras) {
  return `
    <header class="pd-cabecalho">
      <div class="pd-nome"><div class="pd-nome-v">${esc(f.nome || '')}</div><div class="pd-rot">Nome do personagem</div></div>
      <div class="pd-cab-campos">${extras}</div>
    </header>`;
}

function htmlImpressao() {
  const f = ficha;
  const raca = racaPorId(f.racaId)?.nome || f.raca;
  const classes = f.classes.map((c) => {
    const sub = subclasseDe(c)?.nome || c.subclasseNome;
    return `${nomeClasse(c)} ${c.nivel}${sub ? ` (${sub})` : ''}`;
  }).join(' / ');

  // ----- página 1 -----
  const atributos = ATRIBUTOS.map((a) => `
    <div class="pd-atr"><div class="pd-rot">${a.nome}</div><div class="pd-atr-mod">${esc(formatar('mod', get('mod', a.id)))}</div><div class="pd-atr-valor">${esc(f.atr[a.id])}</div></div>`).join('');
  const linhaProf = (nivel, valor, nome, extra = '') => `<li><span class="pd-bola ${nivel ? 'cheia' : ''} ${nivel === 2 ? 'dupla' : ''}"></span><b>${esc(valor)}</b><span>${nome}${extra}</span></li>`;
  const resist = ATRIBUTOS.map((a) => linhaProf(f.resist[a.id] ? 1 : 0, formatar('resist', get('resist', a.id)), a.nome)).join('');
  const pericias = PERICIAS.map((p) => linhaProf(f.pericias[p.id] || 0, formatar('pericia', get('pericia', p.id)), p.nome, ` <small>(${nomeAtr(p.atr)})</small>`)).join('');

  const bonusPDF = (a) => (a.modo === 'resist' ? `CD ${get('cdAtaque', a.uid)} ${nomeAtr(a.resistAtr)}` : a.modo === 'auto' ? '—' : formatar('acerto', get('acerto', a.uid)));
  const linhasAtaque = f.ataques.map((a) => `<tr><td>${esc(a.nome)}</td><td>${esc(bonusPDF(a))}</td><td>${esc(get('dano', a.uid))}</td></tr>`
    + (a.descricao?.trim() ? `<tr class="pd-sub-linha"><td colspan="3">${esc(a.descricao.trim())}</td></tr>` : ''));
  while (linhasAtaque.length < 5) linhasAtaque.push('<tr><td>&nbsp;</td><td></td><td></td></tr>');
  const conj = f.classes.filter((c) => c.conj !== 'nenhuma');
  const resumoConj = conj.map((c) => `${esc(nomeClasse(c))}: CD ${get('cdMagia', c.uid)}, ataque ${formatar('ataqueMagia', get('ataqueMagia', c.uid))}`).join(' · ');
  const ataques = `
    <table class="pd-tabela"><tr><th>Nome</th><th>Bônus</th><th>Dano/Tipo</th></tr>${linhasAtaque.join('')}</table>
    <div class="pd-pauta">${resumoConj ? `<p class="pd-peq">${resumoConj}</p>` : ''}</div>`;

  // CA e deslocamento permanentes: itens mágicos ativos e estilo Defesa entram; magias não (passam).
  const catsItens = efeitosItens().map((e) => e.cat);
  const caPDF = (valor) => caComEfeitos(Number(valor) + (temEstilo('defesa') ? 1 : 0), catsItens, get('mod', 'des'));
  const caPrincipal = caPDF(f.ca);
  const casAlt = (f.caAlt || []).filter((x) => (x.nome || '').trim() || Number(x.valor));
  const linhaCAs = casAlt.length
    ? `<p class="pd-peq pd-ca-alt">CA ${esc(caPrincipal)} normal · ${casAlt.map((x) => `${esc(x.nome || 'Alternativa')}: <b>${esc(caPDF(x.valor))}</b>`).join(' · ')}</p>`
    : '';
  const moedas = MOEDAS.map((m) => `<div class="pd-moeda"><small>${m.nome}</small><b>${Number(f.moedas?.[m.id]) ? esc(f.moedas[m.id]) : ''}</b></div>`).join('');
  const itens = f.inventario.length
    ? `<ul class="pd-itens">${f.inventario.map((i) => {
      const bon = i.magico ? resumoEfeito(catDoItem(i)) : [];
      const marca = i.magico ? ` <small class="pd-magico">(${i.sintonia ? (i.sintonizado ? 'mágico, sintonizado' : 'mágico, exige sintonia') : 'mágico'}${bon.length ? `: ${esc(bon.join(', '))}` : ''})</small>` : '';
      return `<li>${Number(i.qtd) !== 1 ? `${esc(i.qtd)}× ` : ''}${esc(i.nome)}${marca}${i.descricao?.trim() ? ` <small>— ${esc(i.descricao.trim())}</small>` : ''}</li>`;
    }).join('')}</ul>`
    : '';

  const r = racaPorId(f.racaId);
  const itemCarac = (chave, nome, nivel) => {
    const nota = f.notasCarac[chave];
    return `<li>${nivel !== null ? `<small>${nivel}</small> ` : ''}<b>${esc(nome)}</b>${nota ? `<span> — ${esc(nota)}</span>` : ''}</li>`;
  };
  let carac = '';
  if (r) carac += `<h5>${esc(r.nome)}</h5><ul class="pd-carac">${textoEscolhas(gruposDaRaca(), null)}${r.tracos.map((t) => itemCarac(chaveCarac('raca', r.id, t), t, null)).join('')}</ul>`;
  for (const c of f.classes) {
    const sub = subclasseDe(c);
    const lista = listaCaracteristicas(c);
    if (!lista.length) continue;
    carac += `<h5>${esc(nomeClasse(c))} ${esc(c.nivel)}${sub ? ` · ${esc(sub.nome)}` : ''}</h5><ul class="pd-carac">${textoEscolhas(gruposDaClasse(c), c)}${lista.map(([n, nome, ehSub]) =>
      itemCarac(chaveCarac(ehSub ? 'sub' : 'classe', c.classe, ehSub ? sub.id : '', nome), nome, n)).join('')}</ul>`;
  }
  const h = f.historia;
  const dv = f.classes.map((c) => `${esc(c.nivel)}${esc(c.dv)}`).join(' + ');

  const pagina1 = `
    <div class="im-pagina">
      ${pdCabecalho(f, [
        pdCampo('Classe e nível', classes), pdCampo('Antecedente', f.antecedente), pdCampo('Nome do jogador', ''),
        pdCampo('Raça', raca), pdCampo('Alinhamento', f.alinhamento), pdCampo('Pontos de experiência', f.xp),
      ].join(''))}
      <div class="pd-colunas">
        <div class="pd-col">
          <div class="pd-atr-area">
            <div class="pd-atributos">${atributos}</div>
            <div class="pd-col-estreita">
              <div class="pd-linha-caixa"><span class="pd-mini"></span><span class="pd-rot">Inspiração</span></div>
              <div class="pd-linha-caixa"><span class="pd-mini">${esc(formatar('prof', get('prof')))}</span><span class="pd-rot">Bônus de proficiência</span></div>
              ${pdBloco('Testes de resistência', `<ul class="pd-prof">${resist}</ul>`, 'pd-simples', false)}
              ${pdBloco('Perícias', `<ul class="pd-prof">${pericias}</ul>`, 'pd-simples pd-crescer', false)}
            </div>
          </div>
          <div class="pd-linha-caixa"><span class="pd-mini">${esc(get('passiva'))}</span><span class="pd-rot">Sabedoria passiva (percepção)</span></div>
          ${pdBloco('Outras proficiências e idiomas', pdTexto(f.proficiencias, 6), 'pautado pd-crescer')}
        </div>
        <div class="pd-col">
          <div class="pd-caixas-3">
            ${pdCaixa('Classe de armadura', caPrincipal, 'escudo')}${pdCaixa('Iniciativa', formatar('iniciativa', get('iniciativa')))}${pdCaixa('Deslocamento', deslocComEfeitos(f.deslocamento, catsItens))}
          </div>
          ${linhaCAs}
          <section class="pd-bloco pd-pv">
            <p class="pd-peq">Pontos de vida máximos: <b>${esc(f.pv.max)}</b></p>
            <div class="pd-pv-atual"></div>
            <div class="pd-rot">Pontos de vida atuais</div>
          </section>
          ${pdBloco('Pontos de vida temporários', '<div class="pd-pv-temp"></div>', 'pd-simples', false)}
          <div class="pd-caixas-2">
            ${pdBloco('Dados de vida', `<p class="pd-peq">Total: <b>${dv}</b></p><div class="pd-dv-usados"></div><small>usados</small>`, 'pd-simples', false)}
            ${pdBloco('Testes contra a morte', `<div class="pd-morte"><span>Sucessos</span><span>${pdCirculos(3)}</span><span>Falhas</span><span>${pdCirculos(3)}</span></div>`, 'pd-simples', false)}
          </div>
          ${pdBloco('Ataques e conjuração', ataques, 'pd-simples pd-crescer pd-fica')}
          ${pdBloco('Equipamento', `<div class="pd-equip"><div class="pd-moedas">${moedas}</div><div class="pd-pauta pd-movel">${itens}</div></div>`, 'pd-simples pd-crescer')}
        </div>
        <div class="pd-col">
          <div class="pd-grupo">
            ${pdBloco('Traços de personalidade', pdTexto(h.personalidade, 3))}
            ${pdBloco('Ideais', pdTexto(h.ideais, 2))}
            ${pdBloco('Vínculos', pdTexto(h.vinculos, 2))}
            ${pdBloco('Defeitos', pdTexto(h.defeitos, 2))}
          </div>
          ${pdBloco('Características e talentos', carac, 'pautado pd-crescer')}
        </div>
      </div>
    </div>`;

  // ----- página 2 -----
  const foto = /^data:image\//.test(h.foto) ? `<img class="pd-foto" src="${h.foto}" alt="">` : '';
  const suas = f.caracteristicas.map((x) => `<li><b>${esc(x.nome)}</b>${x.origem ? ` <small>(${esc(x.origem)})</small>` : ''}${x.descricao ? ` — ${esc(x.descricao)}` : ''}</li>`).join('');
  const recursos = f.recursos.map((rc) => `<li><b>${esc(rc.nome)}</b> <small>(${TEXTO_RECARGA[recargaDe(rc)]})</small> ${maxRecurso(rc) <= 20 ? pdQuadrados(maxRecurso(rc)) : `máx. ${maxRecurso(rc)}`}</li>`).join('');
  const pagina2 = `
    <div class="im-pagina">
      ${pdCabecalho(f, [
        pdCampo('Idade', h.idade), pdCampo('Altura', h.altura), pdCampo('Peso', h.peso),
        pdCampo('Olhos', h.olhos), pdCampo('Pele', h.pele), pdCampo('Cabelo', h.cabelo),
      ].join(''))}
      <div class="pd-colunas pd-2">
        <div class="pd-col">
          ${pdBloco('Aparência do personagem', `${foto ? `<div class="pd-foto-area">${foto}</div>` : ''}${pdTexto(h.aparencia, foto ? 3 : 10)}`)}
          ${pdBloco('História do personagem', pdTexto(h.historia, 20), 'pautado pd-crescer')}
        </div>
        <div class="pd-col">
          ${pdBloco('Aliados e organizações', pdTexto(h.aliados, 7))}
          ${pdBloco('Características e talentos adicionais', `${suas ? `<ul class="pd-carac">${suas}</ul>` : ''}${suas ? '' : pdTexto('', 8)}`)}
          ${pdBloco('Recursos de classe', `<ul class="pd-carac" style="min-height:60px">${recursos}</ul>`)}
          ${pdBloco('Tesouros', pdTexto(h.tesouros, 6))}
          ${pdBloco('Anotações', pdTexto(f.notas, 6), 'pautado pd-crescer')}
        </div>
      </div>
    </div>`;

  // ----- página 3: magias -----
  let pagina3 = '';
  if (conj.length || f.magia.lista.length) {
    const visiveis = f.magia.lista; // no papel vão todas, inclusive as ocultas no app
    const pacto = calc.pacto();
    const nivelBox = (n) => {
      const magias = visiveis.filter((m) => Number(m.nivel) === n);
      const total = n ? calc.espaco(n - 1) : 0;
      const minimo = n === 0 ? 12 : n <= 2 ? 19 : n <= 5 ? 17 : 11; // linhas em branco para preencher à mão
      const linhas = magias.map((m) => `<li>${n ? `<span class="pd-bola ${m.preparada || classeSemPreparo(m) ? 'cheia' : ''}"></span>` : ''}${esc(m.nome)}${pdMagiaTags(m)}</li>`);
      while (linhas.length < minimo) linhas.push(`<li>${n ? '<span class="pd-bola"></span>' : ''}&nbsp;</li>`);
      return `
        <section class="pd-nivel">
          <div class="pd-nivel-cab">
            <span class="pd-nivel-n">${n}</span>
            ${n ? `<span class="pd-nivel-esp"><b>${total || ''}</b><small>Espaços</small></span><span class="pd-nivel-esp"><b></b><small>Gastos</small></span>` : '<span class="pd-nivel-tit">Truques</span>'}
          </div>
          <ul class="pd-magias">${linhas.join('')}</ul>
        </section>`;
    };
    const cabConj = conj.length ? conj.map((c) => [
      pdCampo('Classe conjuradora', nomeClasse(c)),
      pdCampo('Atributo de conjuração', ATRIBUTOS.find((a) => a.id === c.atrConj)?.nome || ''),
      pdCampo('CD de resistência', get('cdMagia', c.uid)),
      pdCampo('Bônus de ataque mágico', formatar('ataqueMagia', get('ataqueMagia', c.uid))),
    ].join('')).join('') : [pdCampo('Classe conjuradora', ''), pdCampo('Atributo de conjuração', ''), pdCampo('CD de resistência', ''), pdCampo('Bônus de ataque mágico', '')].join('');
    pagina3 = `
      <div class="im-pagina">
        <header class="pd-cabecalho pd-cab-magia">
          <div class="pd-nome"><div class="pd-nome-v">${esc(f.nome || '')}</div><div class="pd-rot">Nome do personagem</div></div>
          <div class="pd-cab-campos pd-4">${cabConj}</div>
        </header>
        ${pacto.total > 0 ? `<p class="pd-peq pd-pacto">Magia de pacto: ${pacto.total} espaço${pacto.total > 1 ? 's' : ''} de ${pacto.circulo}º círculo ${pdQuadrados(pacto.total)} (voltam no descanso curto)</p>` : ''}
        <div class="pd-colunas pd-magias-col">
          <div class="pd-col">${[0, 1, 2].map(nivelBox).join('')}</div>
          <div class="pd-col">${[3, 4, 5].map(nivelBox).join('')}</div>
          <div class="pd-col">${[6, 7, 8, 9].map(nivelBox).join('')}</div>
        </div>
        <p class="pd-peq pd-legenda">● preparada · C concentração · R ritual</p>
      </div>`;
  }
  return pagina1 + pagina2 + pagina3;
}

const ALTURA_A4 = 1103; // 780 px de largura na proporção do A4

/**
 * Faz cada página caber no A4: tira da coluna mais alta o texto de uma caixa e o leva
 * inteiro para a página de continuação; na caixa fica só "Texto completo na pág. X".
 * Prefere a menor caixa que resolve sozinha, para mexer no mínimo. Devolve [{ k, titulo, html }].
 */
function ajustarPaginas(area) {
  const continuacao = [];
  for (const pagina of $$('.im-pagina', area)) {
    pagina.classList.add('medindo');
    for (let guarda = 0; guarda < 30 && pagina.scrollHeight > ALTURA_A4 + 1; guarda++) {
      const excesso = pagina.scrollHeight - ALTURA_A4;
      const colunas = $$('.pd-col', pagina);
      if (!colunas.length) break;
      const alta = colunas.reduce((a, b) => (b.offsetHeight > a.offsetHeight ? b : a));
      const blocos = $$('[data-cortavel]:not([data-movido])', alta)
        // .pd-movel marca a parte que sai (no Equipamento, as moedas ficam na caixa).
        .map((b) => ({ b, c: $('.pd-movel', b) || $('.pd-bloco-c', b) }))
        .filter(({ c }) => c && c.offsetHeight > 45 && c.textContent.trim());
      if (!blocos.length) break;
      // Caixas .pd-fica (a tabela de ataques) só saem se tirar as outras não bastar.
      const outras = blocos.filter(({ b }) => !b.classList.contains('pd-fica'));
      if (outras.length) blocos.splice(0, blocos.length, ...outras);
      const resolve = blocos.filter(({ c }) => c.offsetHeight - 30 >= excesso);
      const { b, c } = resolve.length
        ? resolve.reduce((x, y) => (y.c.offsetHeight < x.c.offsetHeight ? y : x))
        : blocos.reduce((x, y) => (y.c.offsetHeight > x.c.offsetHeight ? y : x));
      const k = String(continuacao.length);
      b.dataset.movido = k;
      continuacao.push({ k, titulo: b.dataset.cortavel, html: htmlContinuacao(c) });
      c.innerHTML = `<p class="pd-continua">Texto completo na <b data-cont-ref="${k}">continuação</b></p>`;
    }
    pagina.classList.remove('medindo');
  }
  return continuacao;
}

/** O texto inteiro de uma caixa, em parágrafos que podem ser divididos entre colunas. */
function htmlContinuacao(c) {
  const so = c.children.length === 1 && c.firstElementChild.classList.contains('pd-texto') ? c.firstElementChild : null;
  if (so) return so.textContent.split('\n').map((l) => (l.trim() ? `<p>${esc(l)}</p>` : '<p class="pd-vazio">&nbsp;</p>')).join('');
  const copia = c.cloneNode(true);
  for (const x of $$('.pd-texto', copia)) x.style.minHeight = '0';
  return `<div class="pd-cont-livre">${copia.innerHTML}</div>`;
}

/**
 * Cria páginas A4 de duas colunas com os itens (HTML). Item que não cabe vai para a
 * próxima coluna; item maior que uma coluna é dividido pelos filhos (parágrafos, tabelas).
 */
function paginar(area, titulo, itens) {
  let pagina;
  let cols;
  let c;
  const nova = () => {
    pagina = document.createElement('div');
    pagina.className = 'im-pagina pd-extra';
    pagina.innerHTML = `<header class="pd-extra-cab"><b>${esc(ficha.nome || '')}</b><span>${esc(titulo)}</span></header><div class="pd-extra-cols"><div class="pd-extra-col"></div><div class="pd-extra-col"></div></div>`;
    area.appendChild(pagina);
    cols = $$('.pd-extra-col', pagina);
    c = 0;
  };
  const cabe = () => pagina.scrollHeight <= ALTURA_A4 + 1;
  const avancar = () => { if (c === 0) c = 1; else nova(); };
  nova();
  for (const html of itens) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html.trim();
    let el = tpl.content.firstElementChild;
    for (let guarda = 0; el && guarda < 200; guarda++) {
      cols[c].appendChild(el);
      if (cabe()) break;
      el.remove();
      if (cols[c].children.length) { avancar(); continue; }
      // Coluna vazia e o item ainda não cabe: divide pelos filhos.
      const filhos = [...el.children];
      const parte = el.cloneNode(false);
      cols[c].appendChild(parte);
      for (const f of filhos) {
        parte.appendChild(f);
        if (!cabe()) { f.remove(); break; }
      }
      if (!parte.children.length) { parte.appendChild(filhos[0]); } // nem um filho cabe: vai assim mesmo
      const resto = el.cloneNode(false);
      resto.classList.add('pd-segue');
      for (const f of filhos) if (!parte.contains(f)) resto.appendChild(f);
      if (!resto.children.length) break;
      el = resto;
      avancar();
    }
  }
  if (!cols[0].children.length) pagina.remove();
}

/** Uma seção por magia da lista, na ordem de nível e nome. */
function itensDescricaoMagias() {
  const lista = ficha.magia.lista
    .filter((m) => (m.nome || '').trim())
    .map((m) => ({ m, s: srdDaMagia(m) }))
    .sort((a, b) => (Number(a.m.nivel) - Number(b.m.nivel)) || a.m.nome.localeCompare(b.m.nome));
  const vistos = new Set();
  return lista.filter(({ m }) => {
    const k = m.nome.trim().toLowerCase();
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  }).map(({ m, s }) => {
    const nivel = Number(m.nivel) || 0;
    const tipo = s ? (s.nivel === 0 ? `Truque de ${s.escola.toLowerCase()}` : `${s.nivel}º nível, ${s.escola.toLowerCase()}`) : (nivel ? `${nivel}º nível` : 'Truque');
    const tags = s ? [s.conc ? 'concentração' : '', s.ritual ? 'ritual' : ''].filter(Boolean).join(', ') : '';
    const meta = s ? [['Tempo', s.tempo], ['Alcance', s.alcance], ['Componentes', s.comp], ['Duração', s.duracao]].filter(([, v]) => v) : [];
    const info = s && !s.livro ? descricoesSRD?.[s.id] : null;
    const texto = info
      ? `${textoRico(info.d)}${info.h?.length ? `<h5>Em níveis superiores</h5>${textoRico(info.h)}` : ''}${info.m ? `<p class="pd-desc-mat">Material: ${esc(info.m)}</p>` : ''}`
      : `<p class="pd-desc-mat">${s?.livro ? 'Magia do Livro do Jogador: o texto não vem no app.' : 'Magia digitada por você.'}</p>`;
    const notas = (m.notas || '').trim() && !(s && m.notas.trim() === notasBaseMagia(s).trim()) ? `<p class="pd-desc-notas"><b>Suas notas:</b> ${esc(m.notas.trim())}</p>` : '';
    return `
      <section class="pd-desc">
        <h4>${esc(m.nome.trim())} <small>${esc(tipo)}${tags ? ` · ${tags}` : ''}</small></h4>
        ${meta.length ? `<p class="pd-desc-meta">${meta.map(([k, v]) => `<b>${k}:</b> ${esc(v)}`).join(' · ')}</p>` : ''}
        ${texto}${notas}
      </section>`;
  });
}

function pdMagiaTags(m) {
  const s = MAGIAS.find((x) => x.id === m.srd);
  const t = [s?.conc ? 'C' : '', s?.ritual ? 'R' : ''].filter(Boolean).join(' ');
  return t ? ` <small>${t}</small>` : '';
}

function carregarScript(src) {
  return new Promise((ok, falha) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const el = document.createElement('script');
    el.src = src;
    el.onload = () => ok();
    el.onerror = () => falha(new Error('sem internet para baixar o gerador de PDF'));
    document.head.appendChild(el);
  });
}

// A fonte embutida do PDF (Helvetica) só tem o alfabeto latino: o resto vira o parecido.
const TROCA_PDF = { '−': '-', '–': '-', '—': '-', '‘': "'", '’': "'", '“': '"', '”': '"', '…': '...', '•': '-', '✦': '*', '★': '*', '→': '->', '←': '<-', '≥': '>=', '≤': '<=' };
const textoPDF = (t) => [...t.normalize('NFC')].map((c) => (c.charCodeAt(0) < 256 ? c : TROCA_PDF[c] ?? '')).join('');

/**
 * Onde está cada linha de texto da página, em px a partir do canto dela.
 * Roda na cópia que o html2canvas desenha, então as posições batem com a imagem.
 */
function linhasDeTexto(pagina) {
  const base = pagina.getBoundingClientRect();
  const doc = pagina.ownerDocument;
  const linhas = [];
  const andar = doc.createTreeWalker(pagina, NodeFilter.SHOW_TEXT);
  const faixa = doc.createRange();
  for (let no = andar.nextNode(); no; no = andar.nextNode()) {
    const pai = no.parentElement;
    if (!pai || !no.data.trim()) continue;
    const estilo = doc.defaultView.getComputedStyle(pai);
    if (estilo.visibility === 'hidden' || Number(estilo.opacity) === 0) continue;
    const fonte = parseFloat(estilo.fontSize) || 12;
    let atual = null;
    for (const m of no.data.matchAll(/\S+/g)) {
      faixa.setStart(no, m.index);
      faixa.setEnd(no, m.index + m[0].length);
      const r = faixa.getClientRects()[0];
      if (!r || !r.width) continue;
      const x = r.left - base.left;
      const y = r.top - base.top;
      if (atual && Math.abs(atual.y - y) < 2 && x >= atual.x) {
        atual.texto += ` ${m[0]}`;
        atual.w = x + r.width - atual.x;
      } else {
        atual = { texto: m[0], x, y, w: r.width, h: r.height, fonte };
        linhas.push(atual);
      }
    }
  }
  return { linhas, largura: base.width, altura: base.height };
}

/** Escreve o texto invisível por cima da imagem: dá para selecionar, copiar e pesquisar. */
function textoInvisivel(pdf, medida, x0, y0, escala) {
  pdf.setFont('helvetica', 'normal');
  for (const l of medida.linhas) {
    const texto = textoPDF(l.texto);
    if (!texto.trim()) continue;
    const tamanho = (l.fonte * escala) / 0.3528; // mm para pt
    pdf.setFontSize(tamanho);
    const natural = pdf.getTextWidth(texto);
    if (!natural) continue;
    pdf.text(texto, x0 + l.x * escala, y0 + (l.y + l.h * 0.8) * escala, {
      renderingMode: 'invisible',
      horizontalScale: (l.w * escala) / natural,
    });
  }
}

/** Desenha cada página da ficha e monta um PDF A4: a imagem da página com o texto selecionável por cima. */
async function gerarPDF({ descricoes = true } = {}) {
  await carregarScript('js/vendor/html2canvas.min.js');
  await carregarScript('js/vendor/jspdf.umd.min.js');
  const area = $('#impressao');
  area.innerHTML = htmlImpressao();
  area.classList.add('renderizando');
  try {
    await Promise.all($$('img', area).map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; }))));
    const continuacao = ajustarPaginas(area);
    if (continuacao.length) {
      paginar(area, 'Continuação', continuacao.map((c) => `<section class="pd-desc" data-cont="${c.k}"><h4>${esc(c.titulo)}</h4>${c.html}</section>`));
      const paginas = $$('.im-pagina', area);
      for (const ref of $$('[data-cont-ref]', area)) {
        const alvo = $(`[data-cont="${ref.dataset.contRef}"]`, area);
        const n = paginas.findIndex((pg) => pg.contains(alvo));
        ref.textContent = n >= 0 ? `pág. ${n + 1}` : 'continuação';
      }
    }
    if (descricoes && ficha.magia.lista.some((m) => (m.nome || '').trim())) {
      descricoesSRD ||= (await import('./dados/descricoes-pt.js')).DESCRICOES_PT;
      paginar(area, 'Descrição das magias', itensDescricaoMagias());
    }
    const todas = $$('.im-pagina', area);
    for (const [k, pg] of todas.entries()) pg.insertAdjacentHTML('beforeend', `<footer class="pd-rodape">${esc(ficha.nome || '')} · pág. ${k + 1} de ${todas.length}</footer>`);
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const margem = 8;
    const larguraMax = 210 - 2 * margem;
    const alturaMax = 297 - 2 * margem;
    const paginas = $$('.im-pagina', area);
    for (const [k, pagina] of paginas.entries()) {
      let medida = null;
      pagina.dataset.pdfAtual = '1';
      const canvas = await window.html2canvas(pagina, {
        scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: 820,
        onclone: (doc) => { const copia = doc.querySelector('[data-pdf-atual]'); if (copia) medida = linhasDeTexto(copia); },
      });
      delete pagina.dataset.pdfAtual;
      // Se a página cresceu além do A4 (muito texto), ela é reduzida para caber.
      const proporcao = canvas.height / canvas.width;
      let largura = larguraMax;
      let altura = largura * proporcao;
      if (altura > alturaMax) {
        altura = alturaMax;
        largura = altura / proporcao;
      }
      if (k > 0) pdf.addPage();
      const x0 = margem + (larguraMax - largura) / 2;
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', x0, margem, largura, altura);
      if (medida?.largura) textoInvisivel(pdf, medida, x0, margem, largura / medida.largura);
    }
    return pdf.output('blob');
  } finally {
    area.classList.remove('renderizando');
  }
}

function baixarArquivo(arquivo) {
  const url = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = url;
  link.download = arquivo.name;
  document.body.appendChild(link);
  link.click();
  link.parentNode.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Compartilha (celular) ou baixa o PDF. Precisa ser chamado direto de um toque. */
async function entregarPDF(arquivo) {
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: arquivo.name });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  baixarArquivo(arquivo);
}

let gerandoPDF = false;
async function imprimir() {
  if (gerandoPDF) return;
  gerandoPDF = true;
  salvarAgora(ficha);
  const botao = $('[data-acao="imprimir"]');
  if (botao) { botao.disabled = true; botao.textContent = 'Gerando PDF...'; }
  try {
    const blob = await gerarPDF({ descricoes: $('#pdf-descricoes')?.checked ?? true });
    const nome = `ficha-${(ficha.nome || 'personagem').trim().replace(/[^\p{L}\p{N}_-]+/gu, '-')}.pdf`;
    const arquivo = new File([blob], nome, { type: 'application/pdf' });
    // O compartilhamento do iPhone só abre a partir de um toque, então o PDF pronto vira um botão.
    toast('PDF pronto', 'sucesso', { duracao: 15000, acao: { texto: 'Abrir', aoClicar: () => entregarPDF(arquivo) } });
  } catch (e) {
    toast(`Não consegui gerar o PDF: ${e.message}`, 'erro');
  } finally {
    gerandoPDF = false;
    if (botao) { botao.disabled = false; botao.textContent = 'Gerar PDF'; }
  }
}

function cartaoAparencia() {
  const t = window.FichaTema.ler();
  const p = window.FichaTema.PALETA;
  const livre = !p.some((x) => x.id === t.cor);
  const claro = document.documentElement.dataset.tema === 'claro';
  return `
    <section class="cartao">
      <h2>Aparência</h2>
      <div class="tags">
        ${[['escuro', 'Escuro'], ['claro', 'Claro'], ['auto', 'Igual ao aparelho']].map(([id, nome]) =>
          `<button class="tag todas" data-acao="tema-modo" data-modo="${id}" aria-pressed="${t.modo === id}">${nome}</button>`).join('')}
      </div>
      <p class="dica abaixo">Cor de destaque</p>
      <div class="cores">
        ${p.map((x) => `<button class="cor" style="--c:${claro ? x.claro : x.escuro}" data-acao="tema-cor" data-cor="${x.id}" aria-pressed="${t.cor === x.id}" aria-label="${x.nome}" title="${x.nome}"></button>`).join('')}
        <label class="cor cor-livre" aria-pressed="${livre}" title="Outra cor" style="--c:${livre ? esc(t.cor) : 'transparent'}">
          <input type="color" id="tema-cor-livre" value="${livre ? esc(t.cor) : '#e0b84f'}" aria-label="Escolher outra cor">
          <span aria-hidden="true">+</span>
        </label>
      </div>
      <p class="dica abaixo">Dados</p>
      <label class="marcador"><input type="checkbox" id="pref-anim" ${prefDados().anim ? 'checked' : ''}><span>Animar a rolagem dos dados</span></label>
      <label class="marcador"><input type="checkbox" id="pref-vibrar" ${prefDados().vibrar ? 'checked' : ''}><span>Vibrar ao rolar${navigator.vibrate ? '' : ' (o iPhone não deixa sites vibrarem)'}</span></label>
    </section>`;
}

function cartoesBackup() {
  return `
    <section class="cartao">
      <h2>Backup <small>${textoUltimoBackup()}</small></h2>
      <p class="dica">A ficha fica salva só neste app, neste aparelho. Apagar o app da tela inicial ou limpar os dados do navegador apaga a ficha. Exporte um arquivo de vez em quando e antes de reinstalar o app.</p>
      <div class="botoes">
        <button class="botao" data-acao="exportar">Exportar ficha</button>
        <button class="botao" data-acao="importar">Importar ficha</button>
      </div>
      <p class="dica abaixo">A ficha importada entra como um personagem novo, sem apagar nenhum.</p>
    </section>
    <section class="cartao">
      <h2>Compartilhar</h2>
      <p class="dica">Mande a ficha para o mestre ou para outro aparelho por link ou QR code.</p>
      <button class="botao largo" data-acao="compartilhar">Compartilhar ficha</button>
    </section>
    <section class="cartao">
      <h2>Imprimir</h2>
      <p class="dica">Gera um PDF da ficha em folha A4, pronto para imprimir, salvar em Arquivos ou mandar para alguém. Texto que não couber numa caixa continua numa página no fim.</p>
      <label class="marcador"><input type="checkbox" id="pdf-descricoes" checked><span>Incluir páginas com a descrição das magias</span></label>
      <button class="botao largo" data-acao="imprimir">Gerar PDF</button>
    </section>`;
}

function abaAjustes() {
  return `
    ${cartoesBackup()}
    ${cartaoAparencia()}
    <section class="cartao">
      <h2>Instalar no celular</h2>
      <p class="dica" id="dica-instalar">No Android (Chrome), use o menu ⋮ e “Instalar app”. No iPhone (Safari), toque em Compartilhar e “Adicionar à Tela de Início”.</p>
      <button class="botao largo" data-acao="instalar" id="botao-instalar" hidden>Instalar app</button>
    </section>`;
}

// ---------- diário de campanha: sessões, missões e NPCs ----------

const ATITUDES = [['', 'Não sei'], ['aliado', 'Aliado'], ['neutro', 'Neutro'], ['hostil', 'Hostil']];

const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function dataCurta(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

function abaDiario() {
  const d = ficha.diario;

  // Sessões: a mais recente primeiro.
  const sessoes = d.sessoes.map((s, i) => ({ s, i })).reverse().map(({ s, i }) => `
    <li class="diario-item">
      <details data-chave="sessao-${s.uid}">
        <summary>
          <b>Sessão ${i + 1}</b>${s.data ? ` <small>${dataCurta(s.data)}</small>` : ''}
          <span class="diario-resumo">${esc(s.titulo.trim() || (s.resumo.trim() ? s.resumo.trim().slice(0, 60) : 'Sem título'))}</span>
        </summary>
        <div class="diario-corpo">
          <div class="grade-2">
            ${campo(`diario.sessoes.${i}.titulo`, { rotulo: 'Título', placeholder: 'Ex.: A emboscada na estrada', classe: 'largo', rerender: true })}
            ${campo(`diario.sessoes.${i}.data`, { rotulo: 'Data', tipo: 'date', rerender: true })}
          </div>
          ${texto(`diario.sessoes.${i}.resumo`, 'O que aconteceu', 6)}
          ${texto(`diario.sessoes.${i}.loot`, 'Tesouros, XP e itens ganhos', 2)}
          <button class="link perigo" data-acao="remover" data-lista="diario.sessoes" data-i="${i}">Excluir sessão</button>
        </div>
      </details>
    </li>`).join('');

  // Missões: abertas no topo, concluídas recolhidas embaixo.
  const missao = (m, i) => `
    <li class="diario-item${m.feita ? ' feita' : ''}">
      <label class="marcador diario-check" title="${m.feita ? 'Reabrir missão' : 'Marcar como concluída'}">
        <input type="checkbox" data-campo="diario.missoes.${i}.feita" data-tipo="bool" data-rerender ${m.feita ? 'checked' : ''}>
        <span class="sr">Concluída</span>
      </label>
      <details data-chave="missao-${m.uid}">
        <summary>
          <span class="diario-resumo">${esc(m.titulo.trim() || 'Missão sem nome')}</span>
          ${m.quem.trim() ? `<small>${esc(m.quem.trim())}</small>` : ''}
        </summary>
        <div class="diario-corpo">
          ${campo(`diario.missoes.${i}.titulo`, { rotulo: 'Missão', placeholder: 'Ex.: Resgatar o ferreiro', rerender: true })}
          ${campo(`diario.missoes.${i}.quem`, { rotulo: 'Quem pediu / recompensa', placeholder: 'Ex.: Prefeita Lia, 50 po', rerender: true })}
          ${texto(`diario.missoes.${i}.notas`, 'Pistas e próximos passos', 3)}
          <button class="link perigo" data-acao="remover" data-lista="diario.missoes" data-i="${i}">Excluir missão</button>
        </div>
      </details>
    </li>`;
  const abertas = d.missoes.map((m, i) => (m.feita ? '' : missao(m, i))).join('');
  const feitas = d.missoes.map((m, i) => (m.feita ? missao(m, i) : '')).join('');
  const nFeitas = d.missoes.filter((m) => m.feita).length;

  // NPCs em ordem alfabética, com busca.
  const npcs = d.npcs.map((n, i) => ({ n, i }))
    .sort((a, b) => a.n.nome.localeCompare(b.n.nome, 'pt-BR'))
    .map(({ n, i }) => `
    <li class="diario-item npc" data-busca="${esc(`${n.nome} ${n.papel} ${n.local} ${n.notas}`.toLowerCase())}">
      <details data-chave="npc-${n.uid}">
        <summary>
          <span class="diario-resumo">${esc(n.nome.trim() || 'Sem nome')}</span>
          ${n.papel.trim() ? `<small>${esc(n.papel.trim())}</small>` : ''}
          ${n.atitude ? `<span class="tag atitude ${n.atitude}">${esc(ATITUDES.find(([v]) => v === n.atitude)?.[1] || '')}</span>` : ''}
        </summary>
        <div class="diario-corpo">
          <div class="grade-2">
            ${campo(`diario.npcs.${i}.nome`, { rotulo: 'Nome', classe: 'largo', rerender: true })}
            ${selecao(`diario.npcs.${i}.atitude`, ATITUDES, { rotulo: 'Atitude', rerender: true })}
          </div>
          <div class="grade-2">
            ${campo(`diario.npcs.${i}.papel`, { rotulo: 'Quem é', placeholder: 'Ex.: Taverneiro', rerender: true })}
            ${campo(`diario.npcs.${i}.local`, { rotulo: 'Onde encontrar', placeholder: 'Ex.: Vila Pedra-Funda', rerender: true })}
          </div>
          ${texto(`diario.npcs.${i}.notas`, 'O que sabemos', 3)}
          <button class="link perigo" data-acao="remover" data-lista="diario.npcs" data-i="${i}">Excluir NPC</button>
        </div>
      </details>
    </li>`).join('');

  return `
    <section class="cartao">
      <h2>Campanha</h2>
      <div class="grade-2">
        ${campo('diario.campanha', { rotulo: 'Nome da campanha', placeholder: 'Ex.: A Mina Perdida', classe: 'largo' })}
        ${campo('diario.mestre', { rotulo: 'Mestre', placeholder: 'Quem mestra' })}
      </div>
    </section>
    <section class="cartao">
      ${texto('notas', 'Anotações gerais', 6)}
    </section>
    <section class="cartao">
      <h2>Missões abertas <small>${d.missoes.length - nFeitas}</small></h2>
      <ul class="diario-lista">${abertas || '<li class="vazio">Nenhuma missão aberta.</li>'}</ul>
      <button class="botao largo" data-acao="adicionar" data-lista="diario.missoes">+ Nova missão</button>
      ${nFeitas ? `<details class="diario-feitas" data-chave="missoes-feitas"><summary>Concluídas (${nFeitas})</summary><ul class="diario-lista">${feitas}</ul></details>` : ''}
    </section>
    <section class="cartao">
      <h2>Sessões <small>${d.sessoes.length}</small></h2>
      <button class="botao largo destaque" data-acao="adicionar" data-lista="diario.sessoes">+ Nova sessão</button>
      <ul class="diario-lista">${sessoes || '<li class="vazio">Anote aqui o resumo de cada sessão de jogo.</li>'}</ul>
    </section>
    <section class="cartao">
      <h2>NPCs conhecidos <small>${d.npcs.length}</small></h2>
      ${d.npcs.length > 5 ? '<input type="search" id="busca-npc" class="busca" placeholder="Buscar NPC por nome, lugar ou nota" autocomplete="off">' : ''}
      <ul class="diario-lista" id="lista-npcs">${npcs || '<li class="vazio">Ninguém anotado ainda.</li>'}</ul>
      <button class="botao largo" data-acao="adicionar" data-lista="diario.npcs">+ Novo NPC</button>
    </section>`;
}

function filtrarNPCs(termo) {
  const t = termo.trim().toLowerCase();
  for (const li of $$('#lista-npcs .npc')) li.hidden = Boolean(t) && !li.dataset.busca.includes(t);
}

// ---------- familiares e companheiros ----------

const PAPEIS = [['familiar', 'Familiar'], ['montaria', 'Montaria'], ['companheiro', 'Companheiro animal'], ['invocacao', 'Invocação'], ['outro', 'Outro']];
const PAPEL_DO_GRUPO = { familiar: 'familiar', pacto: 'familiar', montaria: 'montaria', besta: 'companheiro' };
const criaturaPorId = (id) => CRIATURAS.find((c) => c.id === id);
const companheiroPorUid = (uid) => ficha.companheiros.find((c) => c.uid === uid);
const temPactoCorrente = () => ficha.classes.some((c) => Object.values(c.escolhas || {}).flat().includes('corrente'));

function nomeND(nd) {
  return { 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' }[nd] || String(nd);
}

function novoCompanheiro(cr) {
  const base = {
    uid: novoUid(), criatura: '', nome: '', papel: 'companheiro', ca: 10, pvMax: 4, pv: 4, desloc: '9 m',
    atr: { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 }, sentidos: '', acoes: [], notas: '',
  };
  if (!cr) return base;
  return {
    ...base, criatura: cr.id, nome: cr.nome, papel: PAPEL_DO_GRUPO[cr.grupo] || 'companheiro',
    ca: cr.ca, pvMax: cr.pv, pv: cr.pv, desloc: cr.desloc, atr: { ...cr.atr },
    sentidos: [cr.sentidos, cr.pericias].filter(Boolean).join(' · '),
    acoes: cr.acoes.filter((a) => a.acerto !== undefined).map((a) => ({ n: a.n, acerto: a.acerto, dano: a.dano, tipo: a.tipo })),
  };
}

function abaCompanheiros() {
  const lista = ficha.companheiros.map((cp, i) => {
    const cr = criaturaPorId(cp.criatura);
    const papel = PAPEIS.find(([v]) => v === cp.papel)?.[1] || '';
    const pct = cp.pvMax > 0 ? Math.max(0, Math.min(100, Math.round((cp.pv / cp.pvMax) * 100))) : 0;
    const atrs = ATRIBUTOS.map((a) => {
      const v = Number(cp.atr[a.id]) || 10;
      return `<button type="button" class="comp-atr" data-acao="comp-teste" data-uid="${cp.uid}" data-atr="${a.id}" aria-label="Teste de ${a.nome}"><small>${a.sigla}</small><b>${v}</b><span>${comSinal(modificador(v))}</span></button>`;
    }).join('');
    const ataques = cp.acoes.map((a, k) => `
      <li class="comp-ataque">
        <span class="comp-ataque-nome">${esc(a.n || 'Ataque')}</span>
        <button type="button" class="botao pequeno" data-acao="comp-acerto" data-uid="${cp.uid}" data-k="${k}">${ic('dado')} ${comSinal(Number(a.acerto) || 0)}</button>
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
          ${campo(`companheiros.${i}.nome`, { placeholder: 'Nome', rerender: true })}
          <small>${esc([papel, cr && cr.nome !== cp.nome ? cr.nome : '', cr ? `${cr.tamanho} ${cr.tipo}` : ''].filter(Boolean).join(' · '))}</small>
        </div>
        <div class="comp-ca ${caEfetiva(cp.uid) !== (Number(cp.ca) || 0) ? 'com-efeito' : ''}"><small>CA</small><b>${caEfetiva(cp.uid)}</b></div>
      </div>
      <div class="comp-pv">
        <button type="button" class="botao" data-acao="comp-pv" data-uid="${cp.uid}" data-d="-1" aria-label="Tirar 1 PV">−</button>
        <label class="comp-pv-num"><small>PV</small>${campo(`companheiros.${i}.pv`, { tipo: 'number', modo: 'numeric', rerender: true })}<span>/ ${esc(cp.pvMax)}</span></label>
        <button type="button" class="botao" data-acao="comp-pv" data-uid="${cp.uid}" data-d="1" aria-label="Dar 1 PV">+</button>
        <div class="comp-barra"><i style="width:${pct}%"></i></div>
      </div>
      ${efeitosDe(cp.uid).length ? `<div class="tags comp-efeitos">${efeitosDe(cp.uid).map((ef) => `<span class="tag todas" title="${esc(resumoEfeito(catEfeito(ef)).join(', '))}">${ic('brilho')} ${esc(ef.nome)} · ${esc(tempoRestante(ef.restam))}</span>`).join('')}</div>` : ''}
      <p class="dica comp-linha"><b>Deslocamento:</b> ${esc(deslocEfetivo(cp.uid) || '—')}${cp.sentidos ? ` · ${esc(cp.sentidos)}` : ''}</p>
      <div class="comp-atrs">${atrs}</div>
      ${ataques ? `<ul class="comp-ataques">${ataques}</ul>` : ''}
      ${cr ? `
      <details data-chave="comp-texto-${cp.uid}">
        <summary>Traços e ações de ${esc(cr.nome)}</summary>
        <div class="im-texto">
          ${cr.tracos.map((t) => `<p><b>${esc(t.n)}.</b> ${esc(t.d)}</p>`).join('')}
          ${cr.acoes.length ? '<h4>Ações</h4>' : ''}
          ${cr.acoes.map((a) => `<p><b>${esc(a.n)}.</b> ${esc(a.d)}</p>`).join('')}
          <p class="dica">Nível de desafio ${nomeND(cr.nd)} · Dados de Vida ${esc(cr.dv)}</p>
        </div>
      </details>` : ''}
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
  return html;
}

function adicionarCriatura(id) {
  const cr = criaturaPorId(id);
  if (!cr) return;
  ficha.companheiros.push(novoCompanheiro(cr));
  salvarAgora(ficha);
  $('#escolha').close();
  render();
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

// ---------- SRD: raça, características de classe, seletor de magias e ajuda ----------

const LINK_MAGIA_PADRAO = 'https://www.google.com/search?q={nome}+magia+D%26D+5e';

/** Link para a descrição de uma magia: o modelo da aba Ajuda, com {nome} e {en} trocados. */
function linkMagia(nome, nomeEn = '') {
  const modelo = (ficha.ajuda.linkMagia || '').trim() || LINK_MAGIA_PADRAO;
  return modelo
    .replaceAll('{nome}', encodeURIComponent(nome))
    .replaceAll('{en}', encodeURIComponent(nomeEn || nome));
}

const urlSegura = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '');

function cartaoRaca() {
  const r = racaPorId(ficha.racaId);
  if (!r) return '';
  const bonus = Object.entries(r.bonus)
    .map(([a, v]) => `${comSinal(v)} ${nomeAtr(a)}`).join(', ')
    + (r.escolha ? `, e +1 em ${r.escolha} outros à sua escolha` : '');
  const aplicado = ficha.racaBonusAplicado === r.id;
  return `
    <section class="cartao">
      <h2>${esc(r.nome)} <small>${esc(r.desloc)}</small></h2>
      <p class="dica"><b>Atributos:</b> ${esc(bonus)}</p>
      ${r.tracos.length ? `<ul class="lista-simples">${r.tracos.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <p class="dica"><b>Idiomas:</b> ${esc(r.idiomas)}</p>
      <button class="botao largo" data-acao="bonus-raca" ${aplicado ? 'disabled' : ''}>
        ${aplicado ? 'Bônus já somados aos atributos' : 'Somar bônus aos atributos'}</button>
    </section>`;
}

/** Características da classe (SRD) e da subclasse até o nível: [nível, nome, éDaSubclasse]. */
function listaCaracteristicas(c) {
  const sub = subclasseDe(c);
  const nivel = Number(c.nivel) || 0;
  // Com a subclasse escolhida, os itens genéricos "Característica do ..." dão lugar às dela.
  const base = (CARACTERISTICAS_SRD[c.classe] || [])
    .filter(([n, nome]) => n <= nivel && !(sub && /^Característica d/.test(nome)))
    .map(([n, nome]) => [n, nome, false]);
  const daSub = (sub?.caracteristicas || []).filter(([n]) => n <= nivel).map(([n, nome]) => [n, nome, true]);
  return [...base, ...daSub].sort((a, b) => a[0] - b[0]);
}

function caracteristicasClasse(c) {
  const sub = subclasseDe(c);
  const lista = listaCaracteristicas(c);
  if (!lista.length) return '';
  return `
    <div class="campo"><span>Características até o nível ${esc(c.nivel)}${sub ? ` (em dourado: ${esc(sub.nome)})` : ''}</span>
      <ul class="lista-caracteristicas">${lista.map(([n, nome, ehSub]) => `<li class="${ehSub ? 'da-sub' : ''}"><small>${n}</small>${esc(nome)}</li>`).join('')}</ul>
    </div>`;
}

// ---------- aba Características: raça, classe, subclasse e as suas ----------

const chaveCarac = (...partes) => partes.join('|').toLowerCase().replace(/"/g, '');
const linkCaracteristica = (nome, contexto) =>
  `https://www.google.com/search?q=${encodeURIComponent(`${nome.replace(/\s*\(.*\)$/, '')} ${contexto} D&D 5e`)}`;

function itemAuto(chave, nivel, nome, contexto, ehSub) {
  const nota = ficha.notasCarac[chave] || '';
  return `
    <li class="carac ${ehSub ? 'da-sub' : ''}">
      <details data-chave="carac-${esc(chave)}">
        <summary>${nivel !== null ? `<small class="carac-nivel">${nivel}</small>` : ''}<span class="carac-nome">${esc(nome)}</span>${nota ? '<span class="carac-tem-nota" aria-label="tem anotação">✎</span>' : ''}</summary>
        <label class="campo"><span>Sua anotação (o que faz, usos, detalhes)</span>
          <textarea data-nota-carac="${esc(chave)}" rows="3">${esc(nota)}</textarea></label>
        <a href="${esc(linkCaracteristica(nome, contexto))}" target="_blank" rel="noopener">Buscar descrição ↗</a>
      </details>
      ${nota ? `<p class="carac-nota">${esc(nota)}</p>` : ''}
    </li>`;
}

function abaCaracteristicas() {
  const blocos = [];
  const r = racaPorId(ficha.racaId);
  if (r && (r.tracos.length || gruposDaRaca().length)) {
    blocos.push(`
      <section class="cartao">
        <h2>${esc(r.nome)} <small>Raça</small></h2>
        ${blocoEscolhas(gruposDaRaca(), null)}
        <ul class="lista-carac">${r.tracos.map((t) => itemAuto(chaveCarac('raca', r.id, t), null, t, r.nome, false)).join('')}</ul>
      </section>`);
  }
  for (const c of ficha.classes) {
    const lista = listaCaracteristicas(c);
    if (!lista.length) continue;
    const base = classePorId(c.classe);
    const sub = subclasseDe(c);
    const nomeSub = sub?.nome || (c.subclasse === 'outra' || !SUBCLASSES[c.classe] ? c.subclasseNome : '');
    blocos.push(`
      <section class="cartao">
        <h2>${esc(nomeClasse(c))} ${esc(c.nivel)} <small>${esc(nomeSub || 'Classe')}</small></h2>
        ${blocoEscolhas(gruposDaClasse(c), c)}
        <ul class="lista-carac">${lista.map(([n, nome, ehSub]) =>
          itemAuto(chaveCarac(ehSub ? 'sub' : 'classe', c.classe, ehSub ? sub.id : '', nome), n, nome, ehSub ? sub.nome : (base?.nome || ''), ehSub)).join('')}</ul>
        ${sub ? '' : (SUBCLASSES[c.classe] ? '<p class="dica abaixo">Escolha a subclasse na aba Ficha para ver as características dela.</p>' : '')}
      </section>`);
  }

  const suas = ficha.caracteristicas.map((x, i) => `
    <li class="carac-sua">
      <div class="ataque-topo">
        ${campo(`caracteristicas.${i}.nome`, { placeholder: 'Nome (ex.: Talento Sortudo)', classe: 'largo' })}
        <button class="icone perigo" data-acao="remover" data-lista="caracteristicas" data-i="${i}" aria-label="Remover">✕</button>
      </div>
      ${campo(`caracteristicas.${i}.origem`, { placeholder: 'Origem (talento, item, antecedente...)' })}
      <textarea data-campo="caracteristicas.${i}.descricao" rows="2" placeholder="O que faz">${esc(x.descricao)}</textarea>
    </li>`).join('');

  return `
    ${blocos.join('') || '<p class="dica fora">Escolha a raça e a classe na aba Ficha para ver as características automáticas.</p>'}
    <section class="cartao">
      <h2>Suas características e talentos</h2>
      ${ordenavel('caracteristicas', `<ul class="lista-carac-suas">${suas || '<li class="vazio">Talentos, dons, traços de antecedente, itens...</li>'}</ul>`)}
      <button class="botao largo" data-acao="adicionar" data-lista="caracteristicas">+ Adicionar característica</button>
    </section>
    <p class="dica fora">Toque numa característica automática para escrever o que ela faz. As anotações ficam salvas mesmo se você mudar de nível.</p>`;
}

// Seletor de magias do SRD
let seletor = { classeUid: '', busca: '', nivel: 'todos' };

function magiasDisponiveis(c) {
  const lista = listaDaClasse(c);
  const max = c ? circuloMaximo(c) : 9;
  const daSub = new Set(magiasDaSubclasse(c).map((m) => m.id));
  return MAGIAS.filter((m) => ((!lista || m.classes.includes(lista)) && m.nivel <= max) || daSub.has(m.id));
}

function abrirSeletor(classeUid) {
  seletor = { classeUid, busca: '', nivel: 'todos' };
  const c = calc.classe(classeUid);
  const max = c ? circuloMaximo(c) : 9;
  $('#sel-titulo').textContent = c ? `Magias de ${nomeClasse(c)}` : 'Magias do SRD';
  $('#sel-sub').textContent = c
    ? (listaDaClasse(c)
      ? `Lista de ${nomeClasse({ classe: listaDaClasse(c) })}, até ${max === 0 ? 'truques' : `${max}º nível`}.`
      : `Sem lista própria no SRD: mostrando todas as magias até ${max}º nível.`)
    : 'Todas as magias.';
  $('#sel-busca').value = '';
  $('#sel-busca').placeholder = c && listaDaClasse(c)
    ? 'Buscar (também acha magias de outras listas)'
    : 'Buscar magia (português ou inglês)';
  desenharSeletor();
  $('#seletor').showModal();
}

function itemSeletor(m, jaTem, fora, daSub) {
  const tem = jaTem.has(m.id);
  const extras = [m.conc ? 'Concentração' : '', m.ritual ? 'Ritual' : '', m.livro ? 'Livro do Jogador' : ''].filter(Boolean).join(' · ');
  const selo = daSub ? `<small class="selo-sub">${esc(daSub)}</small>` : '';
  return `
      <li class="sel-item ${fora ? 'fora-lista' : ''}">
        <div class="sel-texto">
          <b>${esc(m.nome)}</b>
          ${selo}
          ${fora ? `<small class="aviso-lista">Não é da lista base: ${esc(fora)}</small>` : ''}
          <small>${esc(m.escola)} · ${esc(m.tempo)} · ${esc(m.alcance)}${extras ? ` · ${extras}` : ''}</small>
          <button type="button" class="link" data-acao="info-srd" data-id="${m.id}">Ver descrição</button>
        </div>
        <button type="button" class="botao ${tem ? '' : 'destaque'}" data-acao="sel-adicionar" data-id="${m.id}" ${tem ? 'disabled' : ''}>${tem ? '✓' : '+'}</button>
      </li>`;
}

/** Itens agrupados por nível, com um cabeçalho para cada nível. */
function listaPorNivel(magias, jaTem, fora, subs) {
  let nivelAnterior = null;
  return magias.map((m) => {
    const cab = m.nivel !== nivelAnterior ? `<li class="subtitulo"><span>${m.nivel === 0 ? 'Truques' : `${m.nivel}º nível`}</span></li>` : '';
    nivelAnterior = m.nivel;
    return cab + itemSeletor(m, jaTem, fora ? fora(m) : '', subs?.get(m.id));
  }).join('');
}

const NOMES_LISTA = Object.fromEntries(CLASSES.map((c) => [c.id, c.nome]));

function desenharSeletor() {
  const c = calc.classe(seletor.classeUid);
  const disponiveis = magiasDisponiveis(c);
  const niveis = [...new Set(disponiveis.map((m) => m.nivel))];
  const busca = seletor.busca.trim().toLowerCase();
  const jaTem = new Set(ficha.magia.lista.filter((m) => m.classeUid === seletor.classeUid && m.srd).map((m) => m.srd));
  const confere = (m) => (seletor.nivel === 'todos' || String(m.nivel) === seletor.nivel)
    && (!busca || m.nome.toLowerCase().includes(busca) || m.en.toLowerCase().includes(busca) || (m.alt || '').toLowerCase().includes(busca));
  const filtradas = disponiveis.filter(confere);

  // Ao pesquisar, mostra também magias de outras listas (patronos, domínios, talentos...), até o círculo que a classe conjura.
  const lista = c ? listaDaClasse(c) : null;
  let outras = [];
  if (busca && lista) {
    const max = circuloMaximo(c);
    outras = MAGIAS.filter((m) => !m.classes.includes(lista) && m.nivel <= max && confere(m) && !disponiveis.includes(m));
  }
  const sub = subclasseDe(c);
  const subs = new Map(magiasDaSubclasse(c).map((m) => [m.id, sub.tipoMagias === 'sempre' ? `${sub.nome} · sempre preparada` : `Lista expandida: ${sub.nome}`]));

  $('#sel-niveis').innerHTML = [['todos', 'Todos'], ...niveis.map((n) => [String(n), n === 0 ? 'Truques' : `${n}º`])]
    .map(([v, t]) => `<span class="tag todas" role="button" tabindex="0" data-acao="sel-nivel" data-nivel="${v}" aria-pressed="${seletor.nivel === v}">${t}</span>`).join('');

  const daClasse = listaPorNivel(filtradas, jaTem, null, subs);
  const deFora = outras.length ? `
      <li class="sel-separador">
        <b>De outras listas</b>
        <small>Não fazem parte da lista base de ${esc(NOMES_LISTA[lista] || 'sua classe')}. Use se sua subclasse, raça ou talento der acesso a elas.</small>
      </li>
      ${listaPorNivel(outras, jaTem, (m) => m.classes.map((x) => NOMES_LISTA[x] || x).join(', ') || 'sem classe')}` : '';
  $('#sel-lista').innerHTML = (daClasse + deFora) || '<li class="vazio">Nenhuma magia encontrada.</li>';
}

/** Primeiras linhas das notas de uma magia do SRD: escola, tempo, alcance, componentes e duração. */
function notasBaseMagia(s) {
  return [
    s.escola,
    `Tempo: ${s.tempo}`,
    `Alcance: ${s.alcance}`,
    s.comp ? `Componentes: ${s.comp}` : '',
    `Duração: ${s.duracao}`,
  ].filter(Boolean).join('\n');
}

/** Põe uma magia da lista na ficha, ligada à classe. */
function incluirMagia(s, classeUid) {
  const c = calc.classe(classeUid);
  const sub = subclasseDe(c);
  const daSub = magiasDaSubclasse(c).some((m) => m.id === s.id);
  const sempre = daSub && sub.tipoMagias === 'sempre';
  const tags = [];
  if (s.ritual && etiquetaPorId('ritual')) tags.push('ritual');
  ficha.magia.lista.push({
    uid: novoUid(),
    srd: s.id,
    nomeEn: s.en,
    nome: s.nome,
    nivel: s.nivel,
    preparada: sempre,
    classeUid,
    oculta: false,
    tags,
    notas: [
      notasBaseMagia(s),
      daSub ? (sempre ? `${sub.nome}: sempre preparada, não conta no limite` : `Lista expandida: ${sub.nome}`) : '',
      s.livro ? 'Fonte: Livro do Jogador' : '',
    ].filter(Boolean).join('\n'),
  });
}

function adicionarDoSRD(id) {
  const s = MAGIAS.find((m) => m.id === id);
  if (!s) return;
  incluirMagia(s, seletor.classeUid);
  salvarAgora(ficha);
  desenharSeletor();
  toast(`${s.nome} adicionada`, 'sucesso');
}

/** Magias de domínio/juramento que ainda faltam na ficha. */
function magiasSempreFaltando(c) {
  const sub = subclasseDe(c);
  if (sub?.tipoMagias !== 'sempre') return [];
  const tem = new Set(ficha.magia.lista.filter((m) => m.classeUid === c.uid).map((m) => m.srd));
  return magiasDaSubclasse(c).filter((m) => !tem.has(m.id));
}

function abaAjuda() {
  const links = ficha.ajuda.links.map((l, i) => {
    const url = urlSegura(l.url);
    return `
      <li class="link-ajuda">
        <div class="link-campos">
          ${campo(`ajuda.links.${i}.titulo`, { placeholder: 'Nome do link', rerender: true })}
          ${campo(`ajuda.links.${i}.url`, { tipo: 'url', placeholder: 'https://...', rerender: true })}
        </div>
        <div class="link-acoes">
          ${url ? `<a class="botao" href="${esc(url)}" target="_blank" rel="noopener" aria-label="Abrir">↗</a>` : ''}
          <button class="icone perigo" data-acao="remover" data-lista="ajuda.links" data-i="${i}" aria-label="Remover link">✕</button>
        </div>
      </li>`;
  }).join('');

  return `
    <section class="cartao">
      <h2>Links importantes</h2>
      ${ordenavel('ajuda.links', `<ul class="lista-links">${links || '<li class="vazio">Nenhum link ainda. Adicione regras, mapas, grupos da mesa…</li>'}</ul>`)}
      <button class="botao largo" data-acao="adicionar" data-lista="ajuda.links">+ Adicionar link</button>
    </section>

    <section class="cartao">
      <h2>Descrição das magias</h2>
      <p class="dica">Endereço aberto em “Ver descrição”. Use {nome} para o nome em português e {en} para o nome em inglês. Deixe vazio para usar uma busca no Google.</p>
      ${campo('ajuda.linkMagia', { tipo: 'url', placeholder: LINK_MAGIA_PADRAO })}
      <p class="dica abaixo">Teste: <a href="${esc(linkMagia('Bola de Fogo', 'Fireball'))}" target="_blank" rel="noopener">Bola de Fogo ↗</a></p>
    </section>

    <section class="cartao">
      <h2>Créditos</h2>
      <p class="dica">Esta ficha usa material do System Reference Document 5.1 (“SRD 5.1”) da Wizards of the Coast LLC, disponível em
        <a href="https://dnd.wizards.com/resources/systems-reference-document" target="_blank" rel="noopener">dnd.wizards.com</a>,
        sob a licença <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener">CC-BY-4.0</a>.
        Dados obtidos via 5e-bits/5e-database. Nomes traduzidos para o português por esta ficha; podem diferir da tradução oficial.</p>
    </section>`;
}

/** Botões do menu inferior. Grupos com mais de uma aba mostram sub-abas no topo da página. */
const GRUPOS = {
  personagem: [['ficha', 'Ficha'], ['pericias', 'Perícias'], ['caracteristicas', 'Características'], ['historia', 'História']],
  acoes: [['combate', 'Combate'], ['magias', 'Magias'], ['companheiros', 'Companheiros'], ['mesa', 'Mesa']],
  aventura: [['diario', 'Diário'], ['itens', 'Itens']],
  mais: [['ajustes', 'Ajustes e backup'], ['guia', 'Guia rápido'], ['ajuda', 'Ajuda']],
}
// Ordem escolhida pela pessoa (cartões de cada aba e sub-abas de cada grupo). Vale para o aparelho todo.
const CHAVE_ORDEM = 'ficha-dnd:ordem';
const ordemSalva = (() => { try { const o = JSON.parse(localStorage.getItem(CHAVE_ORDEM)) || {}; return { cartoes: o.cartoes || {}, subs: o.subs || {} }; } catch { return { cartoes: {}, subs: {} }; } })();
function salvarOrdem() { try { localStorage.setItem(CHAVE_ORDEM, JSON.stringify(ordemSalva)); } catch { /* sem espaço */ } }
/** Põe os itens na ordem salva; os que a ordem não conhece ficam logo depois do vizinho de antes. */
function ordenarPor(itens, chave, salva) {
  if (!salva?.length) return itens;
  let ultimo = -1;
  const pos = itens.map((x, i) => {
    const k = salva.indexOf(chave(x));
    ultimo = k >= 0 ? k : ultimo + 0.001;
    return { x, p: ultimo, i };
  });
  return pos.sort((a, b) => a.p - b.p || a.i - b.i).map((o) => o.x);
}
const subsDe = (g) => ordenarPor(GRUPOS[g] || [], ([id]) => id, ordemSalva.subs[g]);
const grupoDaAba = (aba) => Object.keys(GRUPOS).find((g) => GRUPOS[g].some(([id]) => id === aba));
const ultimaAbaDoGrupo = JSON.parse(sessionStorage.getItem('ficha-dnd:ultimas') || '{}');
if (ultimaAbaDoGrupo.mais === 'notas') ultimaAbaDoGrupo.mais = 'ajustes';

function subAbas() {
  const abas = subsDe(grupoDaAba(abaAtual));
  if (abas.length < 2) return '';
  return `
    <div class="sub-abas-fixas">
      <div class="sub-abas" role="tablist">
        <span class="sub-ind" aria-hidden="true"></span>
        ${abas.map(([id, nome]) => `<button role="tab" data-aba="${id}" aria-selected="${id === abaAtual}">${nome}</button>`).join('')}
      </div>
    </div>`;
}

/**
 * A barra de sub-abas fica na tela entre as trocas: só é refeita quando muda o grupo.
 * Dentro do grupo, só a marcação desliza até a aba escolhida.
 */
function atualizarSubAbas(barra) {
  const grupo = grupoDaAba(abaAtual);
  const nova = barra.dataset.grupo !== grupo;
  if (nova) {
    barra.innerHTML = subAbas();
    barra.dataset.grupo = grupo;
  }
  for (const b of $$('[role="tab"]', barra)) b.setAttribute('aria-selected', String(b.dataset.aba === abaAtual));
  moverIndicador(barra, !nova);
}
function moverIndicador(barra, animar) {
  const ind = $('.sub-ind', barra);
  const ativa = $('[aria-selected="true"]', barra);
  if (!ind || !ativa) return;
  if (!ativa.offsetWidth) { requestAnimationFrame(() => moverIndicador(barra, false)); return; }
  ind.classList.toggle('sem-anim', !animar);
  ind.style.width = `${ativa.offsetWidth}px`;
  ind.style.transform = `translateX(${ativa.offsetLeft}px)`;
  ind.classList.add('pronto');
  // Em tela estreita a barra rola de lado: mantém a aba escolhida à vista.
  const sa = ativa.parentElement;
  if (sa.scrollWidth > sa.clientWidth) {
    const alvo = Math.max(0, Math.min(ativa.offsetLeft - (sa.clientWidth - ativa.offsetWidth) / 2, sa.scrollWidth - sa.clientWidth));
    sa.scrollTo({ left: alvo, behavior: animar ? 'smooth' : 'auto' });
  }
}
window.addEventListener('resize', () => { const barra = $('#barra-sub'); if (barra) moverIndicador(barra, false); });

const ABAS = {
  ficha: abaFicha, pericias: abaPericias, caracteristicas: abaCaracteristicas, historia: abaHistoria, combate: abaCombate, mesa: abaMesa, companheiros: abaCompanheiros, magias: abaMagias, itens: abaItens, ajustes: abaAjustes, diario: abaDiario, guia: guiaHTML, ajuda: abaAjuda,
};

/** Magias salvas com o nome antigo passam a usar o nome da tradução oficial. */
const magiaPorId = new Map(MAGIAS.map((m) => [m.id, m]));
function atualizarNomesMagias() {
  for (const m of ficha.magia.lista) {
    const s = magiaPorId.get(m.srd);
    if (s?.alt && m.nome === s.alt) m.nome = s.nome;
  }
}

function render() {
  if (Mestre.ativo()) return Mestre.render($('#conteudo'));
  atualizarNomesMagias();
  sincronizarEfeitos();
  const main = $('#conteudo');
  const rolagem = window.scrollY;
  const abertos = new Set($$('details[open][data-chave]', main).map((d) => d.dataset.chave));
  if (!$('#painel', main)) main.innerHTML = '<div id="barra-sub"></div><div id="painel"></div>';
  atualizarSubAbas($('#barra-sub', main));
  $('#painel', main).innerHTML = ABAS[abaAtual]();
  for (const d of $$('details[data-chave]', main)) if (abertos.has(d.dataset.chave)) d.open = true;
  const grupo = grupoDaAba(abaAtual);
  for (const b of $$('.aba')) b.setAttribute('aria-current', b.dataset.grupo === grupo ? 'page' : 'false');
  $('#topo-retrato').classList.toggle('ativo', grupo === 'personagem');
  atualizarCalculos();
  for (const t of $$('textarea', main)) ajustarAltura(t);
  prepararCartoes($('#painel', main));
  ordenarCartoes($('#painel', main));
  if ($$(':scope > section.cartao', $('#painel', main)).length > 1 || subsDe(grupo).length > 1) {
    $('#painel', main).insertAdjacentHTML('beforeend', '<button type="button" class="link organizar-pagina" data-acao="organizar-pagina">Organizar esta página</button>');
  }
  // Descrições longas (itens, ataques, recursos) mostram 3 linhas; um toque abre o resto.
  for (const p of $$('.desc-ataque', main)) {
    const aberta = descAbertas.has(p.textContent);
    if (aberta) p.classList.add('aberta');
    if (aberta || p.scrollHeight > p.clientHeight + 2) p.insertAdjacentHTML('afterend', `<button type="button" class="link ver-mais">${aberta ? 'ver menos' : 'ver mais'}</button>`);
  }
  window.scrollTo(0, rolagem);
  if (abaAtual === 'ajustes' && eventoInstalar) $('#botao-instalar').hidden = false;
}

// Onde cada aba estava rolada, para voltar ao mesmo ponto (só nesta sessão).
const rolagemDasAbas = {};

function irPara(aba) {
  const antes = abaAtual;
  const mudou = aba !== antes;
  if (mudou) rolagemDasAbas[antes] = window.scrollY;
  rolagemAntesDaJanela = null; // mudou de lugar: não volta para a rolagem de antes da janela
  abaAtual = aba;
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
  const classe = !mesmoGrupo ? 'anim-aba' : ordem.indexOf(aba) > ordem.indexOf(antes) ? 'anim-vem-dir' : 'anim-vem-esq';
  destacar($('#painel'), classe);
}

// ---------- eventos ----------

function aoEditar(ev) {
  const el = ev.target;
  if (el.dataset?.notaCarac !== undefined) {
    const chave = el.dataset.notaCarac;
    const v = el.value;
    if (v.trim()) ficha.notasCarac[chave] = v;
    else Reflect.deleteProperty(ficha.notasCarac, chave);
    salvar(ficha);
    return;
  }
  if (el.dataset?.restam !== undefined) {
    // Contador de recurso grande: o campo mostra quanto resta.
    if (ev.type !== 'change' || el.value === '') return;
    const r = ficha.recursos[Number(el.dataset.restam)];
    const max = maxRecurso(r);
    r.usados = max - Math.min(max, Math.max(0, Math.floor(Number(el.value) || 0)));
    salvarAgora(ficha);
    return render();
  }
  const caminho = el.dataset?.campo;
  if (!caminho) return;
  let valor;
  if (el.dataset.tipo === 'bool') valor = el.checked;
  else if (el.dataset.tipo === 'num') {
    if (el.value === '') return; // espera o usuário terminar de digitar
    valor = Number(el.value);
    if (!Number.isFinite(valor)) return;
  } else valor = el.value;
  const anterior = lerCaminho(ficha, caminho);
  gravarCaminho(ficha, caminho, valor);
  if (caminho === 'magia.espacosAuto' && !valor) {
    // Ao passar para o modo manual, começa dos valores automáticos atuais.
    espacosPorNivel(get('nivelConjurador')).forEach((t, i) => { ficha.magia.espacos[i].total = t; });
  }
  if (caminho === 'racaId') aplicarRaca(anterior);
  if (caminho === 'pv.atual' && ev.type === 'change') ajustarQueda(Number(anterior) || 0);
  if (caminho === 'concentracao' && valor !== anterior) ficha.concRodada = 1;
  const troca = caminho.match(/^classes\.(\d+)\.classe$/);
  if (troca) aplicarPresetClasse(ficha.classes[Number(troca[1])], anterior);
  salvar(ficha);
  const redesenhar = el.hasAttribute('data-rerender') || caminho === 'magia.espacosAuto';
  if (ev.type === 'change' && redesenhar) render();
  else atualizarCalculos();
}

/** Textos da confirmação de exclusão para cada tipo de item. */
function textoExclusao(lista, item) {
  const nome = (item.nome || item.titulo || '').trim();
  const aspas = nome ? ` “${nome}”` : '';
  switch (lista) {
    case 'classes': {
      const n = nomeClasse(item);
      const temMagias = ficha.magia.lista.some((m) => m.classeUid === item.uid);
      return { titulo: `Remover a classe ${n}?`, texto: temMagias ? 'As magias dela vão para “Outras magias”.' : 'O nível dela sai do nível total.', botao: 'Remover', feito: `${n} removida` };
    }
    case 'ataques': return { titulo: `Excluir o ataque${aspas}?`, feito: 'Ataque excluído' };
    case 'magia.lista': return { titulo: `Excluir a magia${aspas}?`, texto: 'Se quiser só tirar da lista, use “Ocultar magia”.', feito: 'Magia excluída' };
    case 'caAlt': return { titulo: `Excluir a CA${aspas}?`, feito: 'CA excluída' };
    case 'inventario': return { titulo: `Excluir${aspas || ' o item'} do inventário?`, feito: 'Item excluído' };
    case 'etiquetas': return { titulo: `Excluir a etiqueta${aspas}?`, texto: 'Ela sai de todas as magias.', feito: 'Etiqueta excluída' };
    case 'ajuda.links': return { titulo: `Excluir o link${aspas}?`, feito: 'Link excluído' };
    case 'recursos': return { titulo: `Excluir o recurso${aspas}?`, feito: 'Recurso excluído' };
    case 'caracteristicas': return { titulo: `Excluir${aspas || ' a característica'}?`, feito: 'Característica excluída' };
    case 'diario.sessoes': return { titulo: `Excluir a sessão${aspas}?`, texto: 'O resumo dela será apagado.', feito: 'Sessão excluída' };
    case 'diario.missoes': return { titulo: `Excluir a missão${aspas}?`, texto: 'Se ela terminou, você pode só marcar como concluída.', feito: 'Missão excluída' };
    case 'companheiros': return { titulo: `Excluir${aspas || ' o companheiro'}?`, feito: 'Companheiro excluído' };
    case 'diario.npcs': return { titulo: `Excluir${aspas || ' o NPC'}?`, feito: 'NPC excluído' };
    default: return { titulo: 'Excluir este item?', feito: 'Excluído' };
  }
}

/** Ao escolher a raça, preenche nome e deslocamento (se você não tinha mudado o deslocamento). */
function aplicarRaca(idAnterior) {
  const r = racaPorId(ficha.racaId);
  const antes = racaPorId(idAnterior);
  ficha.raca = r ? r.nome : (ficha.racaId === 'outra' && antes ? '' : ficha.raca);
  const deslocPadrao = !ficha.deslocamento || ficha.deslocamento === '9 m' || ficha.deslocamento === antes?.desloc;
  if (r && deslocPadrao) ficha.deslocamento = r.desloc;
}

/** Ao escolher uma classe, preenche dado de vida e conjuração com os valores do livro. */
function aplicarPresetClasse(c, idAnterior) {
  const preset = classePorId(c.classe) || classePorId('outra');
  const nomeAnterior = classePorId(idAnterior)?.nome;
  if (!c.nome || c.nome === nomeAnterior) c.nome = c.classe ? preset.nome : '';
  if (c.classe !== idAnterior && c.subclasse !== 'outra') c.subclasse = '';
  c.dv = preset.dv;
  c.conj = preset.conj;
  c.atrConj = preset.atrConj;
  // A primeira classe dá proficiência em dois testes de resistência (se nenhum foi marcado ainda).
  const nenhumMarcado = Object.values(ficha.resist).every((v) => !v);
  if (c === ficha.classes[0] && nenhumMarcado && RESISTENCIAS_CLASSE[c.classe]) {
    for (const a of RESISTENCIAS_CLASSE[c.classe]) ficha.resist[a] = true;
  }
}

function novoItem(lista, alvo) {
  if (lista === 'classes') return novaClasse('');
  if (lista === 'ataques') return { uid: novoUid(), nome: '', atr: 'for', prof: true, bonus: 0, dano: '', tipoDano: '', somarMod: true, bonusDano: 0, descricao: '' };
  if (lista === 'ajuda.links') return { titulo: '', url: '' };
  if (lista === 'companheiros') return novoCompanheiro(null);
  if (lista === 'diario.sessoes') return { uid: novoUid(), titulo: '', data: hojeISO(), resumo: '', loot: '' };
  if (lista === 'diario.missoes') return { uid: novoUid(), titulo: '', quem: '', notas: '', feita: false };
  if (lista === 'diario.npcs') return { uid: novoUid(), nome: '', papel: '', local: '', atitude: '', notas: '' };
  if (lista === 'caracteristicas') return { uid: novoUid(), nome: '', origem: '', descricao: '' };
  if (lista === 'recursos') return { uid: novoUid(), nome: '', preset: '', classeUid: '', max: 1, usados: 0, recarga: 'longo', descricao: '' };
  if (lista === 'etiquetas') return { id: novoUid(), nome: '', cor: '#7f8cff' };
  if (lista === 'caAlt') return { uid: novoUid(), nome: '', valor: (Number(ficha.ca) || 10) + 2 };
  if (lista === 'ataques') return { nome: '', atr: 'for', prof: true, bonus: 0, dano: '', tipoDano: '', somarMod: true, bonusDano: 0 };
  if (lista === 'magia.lista') {
    const classeUid = alvo?.dataset.classe || '';
    // Paladino e Patrulheiro não têm truques: a magia nova já começa no 1º nível.
    const nivel = calc.classe(classeUid)?.conj === 'meia' ? 1 : 0;
    return { uid: novoUid(), nome: '', nivel, preparada: false, notas: '', classeUid, oculta: false, tags: [] };
  }
  return { uid: novoUid(), nome: '', qtd: 1, peso: 0, descricao: '', magico: false, sintonia: false, sintonizado: false, bonus: { ca: 0, ataque: '', dano: '', resist: '', desloc: 0, alcance: 'todos', ataques: [] } };
}

function aplicarPV(tipo) {
  // Campo vazio: dano e cura valem 1, para ajustar a vida de 1 em 1.
  const vazio = $('#pv-qtd').value.trim() === '' && tipo !== 'temp';
  const qtd = vazio ? 1 : Math.max(0, Math.floor(Number($('#pv-qtd').value) || 0));
  if (!qtd) {
    const nome = { dano: 'dano', cura: 'cura', temp: 'PV temporários' }[tipo];
    toast(`Digite quanto de ${nome} aplicar.`, 'aviso');
    $('#pv-qtd').focus();
    return;
  }
  const pv = ficha.pv;
  const antes = pv.atual;
  const concAntes = ficha.concentracao;
  if (tipo === 'temp') {
    // PV temporários não se somam: fica o maior.
    const anterior = pv.temp;
    pv.temp = Math.max(pv.temp, qtd);
    salvarAgora(ficha);
    render();
    toast(pv.temp > anterior ? `${pv.temp} PV temporários` : `Já tem ${anterior} temporários (não somam)`, pv.temp > anterior ? 'sucesso' : 'aviso');
    return;
  }
  if (tipo === 'dano') {
    const absorvido = Math.min(pv.temp, qtd);
    const resto = qtd - absorvido;
    pv.temp -= absorvido;
    pv.atual = Math.max(0, pv.atual - resto);
    const avisos = [];
    let tipoToast = 'info';
    let acao;
    if (antes === 0 && resto > 0) {
      ficha.morte.falhas = Math.min(3, ficha.morte.falhas + (resto >= pv.max ? 3 : 1));
      avisos.push(resto >= pv.max ? 'Dano massivo com 0 PV: morte instantânea.' : 'Dano com 0 PV: +1 falha. Se foi crítico, toque em “Crítico”.');
      if (resto < pv.max) {
        acao = { texto: 'Crítico', aoClicar: () => { ficha.morte.falhas = Math.min(3, ficha.morte.falhas + 1); salvarAgora(ficha); render(); } };
      }
      tipoToast = 'erro';
    } else if (pv.atual === 0 && antes > 0) {
      const massivo = resto - antes >= pv.max;
      ajustarQueda(antes, { massivo });
      avisos.push(massivo ? 'Dano massivo: morte instantânea.' : 'Você caiu: inconsciente com 0 PV. Role os testes contra a morte.');
      tipoToast = 'erro';
    } else {
      avisos.push(`−${qtd} PV${absorvido ? ` (${absorvido} nos temporários)` : ''}`);
    }
    if (concAntes) {
      if (pv.atual === 0) {
        avisos.push(`Concentração em ${concAntes} perdida.`);
        ficha.concentracao = '';
      } else {
        const cd = Math.max(10, Math.floor(qtd / 2));
        avisos.push(`Teste de CON para manter ${ficha.concentracao}: CD ${cd} (${comSinal(get('resist', 'con'))}).`);
        if (tipoToast === 'info') tipoToast = 'aviso';
        acao = {
          texto: 'Perdi',
          aoClicar: () => {
            ficha.concentracao = '';
            salvarAgora(ficha);
            render();
            toast('Concentração encerrada', 'info');
          },
        };
      }
    }
    salvarAgora(ficha);
    render();
    destacar($('.pv-atual'), 'pulso-dano');
    toast(avisos.join(' '), tipoToast, { acao, duracao: acao ? 9000 : undefined });
  } else {
    if (estadoVida() === 'morto') {
      toast('O personagem está morto: cura comum não traz de volta. Limpe as marcas se foi revivido.', 'erro', { duracao: 6000 });
      return;
    }
    pv.atual = Math.min(pv.max, pv.atual + qtd);
    const voltou = ajustarQueda(antes) === 'acordou';
    salvarAgora(ficha);
    render();
    destacar($('.pv-atual'), 'pulso-cura');
    const curado = pv.atual - antes;
    toast(curado ? `+${curado} PV${voltou ? '. Você acorda, ainda caído.' : ''}` : 'PV já está no máximo', curado ? 'sucesso' : 'aviso',
      voltou ? { duracao: 7000, acao: { texto: 'Levantar', aoClicar: () => { tirarCondicao('caido'); salvarAgora(ficha); render(); } } } : undefined);
  }
  navigator.vibrate?.(15);
}

// ---------- descansos ----------

const tamanhoDado = (dv) => Number(String(dv).replace(/\D/g, '')) || 8;
let gastoDescanso = {}; // dados de vida marcados para gastar no descanso curto (por classe)
let rolagensDescanso = {}; // o que cada dado gasto tirou, por classe

function desenharDescanso() {
  const con = get('mod', 'con');
  $('#dc-dados').innerHTML = ficha.classes.map((c) => {
    const livres = Math.max(0, (Number(c.nivel) || 0) - (Number(c.dvUsados) || 0));
    const k = gastoDescanso[c.uid] || 0;
    const tirados = rolagensDescanso[c.uid] || [];
    const rolagem = k
      ? `${tirados.map((x) => `<b>${x}</b>`).join(' + ')}${con ? ` ${con > 0 ? '+' : '−'} ${Math.abs(con)} cada` : ''} = <b>${somaDescanso(c.uid)}</b> PV`
      : `${livres} disponíve${livres === 1 ? 'l' : 'is'}`;
    return `
      <li>
        <span>${esc(nomeClasse(c))} <small>${esc(c.dv)}</small><br><small class="dica">${rolagem}</small></span>
        <div class="contador">
          <button type="button" class="icone" data-acao="dc-dado" data-classe="${c.uid}" data-delta="-1" aria-label="Gastar menos">−</button>
          <b>${k}</b>
          <button type="button" class="icone" data-acao="dc-dado" data-classe="${c.uid}" data-delta="1" aria-label="Gastar mais" ${k >= livres ? 'disabled' : ''}>+</button>
        </div>
      </li>`;
  }).join('');
  const volta = [];
  if (calc.pacto().total > 0) volta.push('espaços de pacto');
  for (const r of ficha.recursos) if (recargaDe(r) === 'curto') volta.push(r.nome || 'recurso');
  $('#dc-volta').textContent = volta.length ? `Também recupera: ${volta.join(', ')}.` : '';
}

/** Cura dos dados de vida rolados numa classe: cada dado soma a CON (nunca menos que 0). */
function somaDescanso(uid) {
  const con = get('mod', 'con');
  return (rolagensDescanso[uid] || []).reduce((t, x) => t + Math.max(0, x + con), 0);
}
function atualizarCuraDescanso() {
  const total = Object.keys(rolagensDescanso).reduce((t, uid) => t + somaDescanso(uid), 0);
  $('#dc-pv').value = total || '';
}

function abrirDescansoCurto() {
  gastoDescanso = {};
  rolagensDescanso = {};
  $('#dc-pv').value = '';
  desenharDescanso();
  $('#descanso').showModal();
}

/** Guarda a ficha antes do descanso para o botão Desfazer. */
function toastDescanso(texto, copia) {
  toast(texto, 'sucesso', {
    duracao: 6000,
    acao: { texto: 'Desfazer', aoClicar: () => { ficha = copia; salvarAgora(ficha); render(); toast('Descanso desfeito', 'info'); } },
  });
}

function concluirDescansoCurto() {
  const copia = structuredClone(ficha);
  let dados = 0;
  for (const c of ficha.classes) {
    const k = gastoDescanso[c.uid] || 0;
    c.dvUsados = Math.min(Number(c.nivel) || 0, (Number(c.dvUsados) || 0) + k);
    dados += k;
  }
  const pv = ficha.pv;
  const antes = pv.atual;
  const cura = Math.max(0, Math.floor(Number($('#dc-pv').value) || 0));
  pv.atual = Math.min(pv.max, pv.atual + cura);
  ajustarQueda(antes);
  ficha.magia.pactoUsados = 0;
  for (const r of ficha.recursos) if (recargaDe(r) === 'curto') r.usados = 0;
  const fimEfeitos = avancarTempo(600);
  salvarAgora(ficha);
  render();
  const partes = ['Descanso curto feito'];
  if (fimEfeitos.length) partes.push(fimEfeitos.join(' '));
  if (pv.atual > antes) partes.push(`+${pv.atual - antes} PV`);
  if (dados) partes.push(`${dados} dado${dados > 1 ? 's' : ''} de vida gasto${dados > 1 ? 's' : ''}`);
  toastDescanso(partes.join(' · '), copia);
}

async function descansoLongo() {
  const ok = await confirmar({
    titulo: 'Fazer um descanso longo?',
    texto: 'Recupera PV (seus e dos companheiros), espaços de magia, recursos e metade dos dados de vida. Tira 1 de exaustão.',
    botao: 'Descansar',
    perigo: false,
  });
  if (!ok) return;
  const copia = structuredClone(ficha);
  const fimEfeitos = avancarTempo(4800);
  const pvAntes = ficha.pv.atual;
  ficha.pv.atual = ficha.pv.max;
  ficha.pv.temp = 0;
  ajustarQueda(pvAntes);
  ficha.morte = { sucessos: 0, falhas: 0 };
  ficha.concentracao = '';
  // Companheiros também descansam.
  for (const cp of ficha.companheiros) cp.pv = Number(cp.pvMax) || cp.pv;
  for (const e of ficha.magia.espacos) e.usados = 0;
  ficha.magia.extras = Array(9).fill(0);
  ficha.magia.pactoUsados = 0;
  for (const r of ficha.recursos) if (recargaDe(r) !== 'nenhum') r.usados = 0;
  // Recupera metade do nível total em dados de vida (mínimo 1), começando pelos dados maiores.
  let recuperar = Math.max(1, Math.floor(get('nivelTotal') / 2));
  let dados = 0;
  for (const c of [...ficha.classes].sort((a, b) => tamanhoDado(b.dv) - tamanhoDado(a.dv))) {
    const volta = Math.min(recuperar, Math.max(0, Number(c.dvUsados) || 0));
    c.dvUsados -= volta;
    recuperar -= volta;
    dados += volta;
  }
  if (ficha.exaustao > 0) ficha.exaustao -= 1;
  salvarAgora(ficha);
  render();
  toastDescanso(`Descanso longo feito${dados ? ` · ${dados} dado${dados > 1 ? 's' : ''} de vida de volta` : ''}${fimEfeitos.length ? ` · ${fimEfeitos.length} efeito${fimEfeitos.length > 1 ? 's' : ''} terminou${fimEfeitos.length > 1 ? 'ram' : ''}` : ''}`, copia);
}

// ---------- vários personagens ----------

/** O que o mestre consulta de uma ficha: calcula com as regras da ficha, sem mudar a ficha aberta. */
function resumoParaMestre(f) {
  const antes = ficha;
  ficha = f;
  try {
    const cds = [...new Set(f.classes.filter((c) => c.conj !== 'nenhuma').map((c) => get('cdMagia', c.uid)))];
    const txt = (v) => (v === undefined || v === null ? '' : String(v));
    return {
      nome: f.nome || '',
      classe: f.classes.map((c) => `${c.nome || classePorId(c.classe)?.nome || 'Classe'} ${c.nivel}`).join(' / '),
      ca: txt(caEfetiva()), pvMax: txt(f.pv.max),
      perc: txt(10 + get('pericia', 'percepcao')), intu: txt(10 + get('pericia', 'intuicao')), inv: txt(10 + get('pericia', 'investigacao')),
      cd: cds.join(' / '),
    };
  } finally {
    ficha = antes;
  }
}

function resumoPersonagem(f) {
  const classes = f.classes.map((c) => `${c.nome || classePorId(c.classe)?.nome || 'Classe'} ${c.nivel}`).join(' / ');
  return [f.raca, classes].filter(Boolean).join(' · ');
}

function desenharPersonagens() {
  const lista = listarPersonagens();
  $('#pers-lista').innerHTML = lista.map((f) => {
    const foto = /^data:image\//.test(f.historia.foto) ? f.historia.foto : '';
    const inicial = esc((f.nome || '?').trim().charAt(0).toUpperCase() || '?');
    const atual = f.id === ficha.id && !Mestre.ativo();
    const d = diasDesdeBackup(f.id);
    return `
      <li class="personagem ${atual ? 'atual' : ''}">
        <button type="button" class="pers-abrir" data-acao="abrir-personagem" data-id="${f.id}" ${atual ? 'aria-current="true"' : ''}>
          ${foto ? `<img src="${foto}" alt="">` : `<span class="pers-inicial">${inicial}</span>`}
          <span class="pers-texto">
            <strong>${esc(f.nome || 'Sem nome')}</strong>
            <small>${esc(resumoPersonagem(f))}</small>
            <small>${atual ? 'Aberto agora · ' : ''}PV ${f.pv.atual}/${f.pv.max} · backup ${d === null ? 'nunca' : d === 0 ? 'hoje' : `há ${d} d`}</small>
          </span>
        </button>
        <button type="button" class="icone" data-acao="duplicar-personagem" data-id="${f.id}" aria-label="Duplicar ${esc(f.nome || 'personagem')}">⧉</button>
        <button type="button" class="icone perigo" data-acao="excluir-personagem" data-id="${f.id}" aria-label="Excluir ${esc(f.nome || 'personagem')}">✕</button>
      </li>`;
  }).join('');
}

// ---------- nota rápida da sessão ----------
// Uma linha com o horário no resumo da sessão de hoje (do Diário da ficha, ou do Diário da campanha no modo mestre).

const horaAgora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** A sessão de hoje no Diário da ficha; cria uma se ainda não houver. */
function sessaoDeHoje(criar) {
  const hoje = hojeISO();
  let x = [...ficha.diario.sessoes].reverse().find((s2) => s2.data === hoje);
  if (!x && criar) {
    x = { uid: novoUid(), titulo: `Sessão ${ficha.diario.sessoes.length + 1}`, data: hoje, resumo: '', loot: '' };
    ficha.diario.sessoes.push(x);
  }
  return x;
}

function abrirNota() {
  const alvo = Mestre.ativo() ? Mestre.sessaoDeHoje(false) : sessaoDeHoje(false);
  $('#nt-onde').textContent = alvo
    ? `Entra no Diário, em ${alvo.titulo || 'Sessão de hoje'}, com o horário.`
    : 'Entra no Diário, numa sessão nova com a data de hoje, com o horário.';
  const linhas = (alvo?.resumo || '').split('\n').filter((l) => /^\[\d\d:\d\d\]/.test(l)).slice(-3).reverse();
  $('#nt-ultimas').innerHTML = linhas.map((l) => `<li>${esc(l)}</li>`).join('');
  $('#nt-texto').value = '';
  $('#nota').showModal();
  setTimeout(() => $('#nt-texto').focus(), 300);
}

function salvarNota() {
  const texto = $('#nt-texto').value.trim();
  if (!texto) { $('#nt-texto').focus(); return; }
  const linha = `[${horaAgora()}] ${texto}`;
  let titulo;
  if (Mestre.ativo()) titulo = Mestre.anotar(linha);
  else {
    const x = sessaoDeHoje(true);
    x.resumo = x.resumo.trim() ? `${x.resumo.replace(/\s+$/, '')}\n${linha}` : linha;
    titulo = x.titulo || 'Sessão de hoje';
    salvarAgora(ficha);
    render();
  }
  $('#nota').close();
  toast(`Nota salva em ${titulo}`, 'sucesso');
}

function abrirPersonagens() {
  salvarAgora(ficha);
  desenharPersonagens();
  $('#pers-campanhas').innerHTML = Mestre.htmlCampanhas();
  mostrarSecaoPers(Mestre.ativo() ? 'campanhas' : 'fichas');
  $('#personagens').showModal();
}

/** Seletor Fichas | Campanhas da janela de personagens. */
function mostrarSecaoPers(qual) {
  for (const b of document.querySelectorAll('#personagens [data-pers]')) b.setAttribute('aria-selected', String(b.dataset.pers === qual));
  $('#pers-fichas').hidden = qual !== 'fichas';
  $('#pers-campanhas').hidden = qual !== 'campanhas';
}

/** Troca a ficha aberta. */
function trocarPara(nova) {
  salvarAgora(ficha);
  ficha = nova;
  definirAtual(ficha.id);
  organizando.clear();
  filtroEtiqueta = '';
  estavaAcimaDaCarga = null;
  rolagemAntesDaJanela = null;
  render();
  window.scrollTo(0, 0);
  destacar($('#painel'), 'anim-aba');
}

async function excluirDaLista(id) {
  salvarAgora(ficha);
  const alvo = lerPersonagem(id);
  if (!alvo) return;
  const nome = alvo.nome || 'sem nome';
  const ok = await confirmar({
    titulo: `Excluir ${nome}?`,
    texto: 'A ficha será apagada deste aparelho. Exporte um backup antes se quiser guardar.',
  });
  if (!ok) return;
  const backup = lerBackup(id);
  const eraAtual = id === ficha.id;
  const pos = excluirPersonagem(id);
  let criada = '';
  if (id === ficha.id) {
    const outro = listarPersonagens()[0];
    if (outro) ficha = outro;
    else {
      ficha = adicionarPersonagem(fichaNova());
      criada = ficha.id;
    }
    definirAtual(ficha.id);
    render();
  }
  if ($('#personagens').open) desenharPersonagens();
  toast(`${nome} excluído`, 'sucesso', {
    acao: {
      texto: 'Desfazer',
      aoClicar: () => {
        restaurarPersonagem(alvo, pos, backup);
        if (criada) excluirPersonagem(criada);
        if (eraAtual) {
          ficha = alvo;
          definirAtual(ficha.id);
        }
        render();
        if ($('#personagens').open) desenharPersonagens();
        toast('Exclusão desfeita', 'info');
      },
    },
  });
}

// ---------- organizar a página (ordem dos cartões e das sub-abas) ----------

function cartoesDaPagina() {
  return $$('#painel > section.cartao').map((sec) => ({ id: sec.dataset.ordem, nome: sec.dataset.nomeOrdem }));
}

function desenharOrdem() {
  const g = grupoDaAba(abaAtual);
  const cartoes = cartoesDaPagina();
  const subs = subsDe(g);
  const nomeAba = (GRUPOS[g].find(([id]) => id === abaAtual) || [, ''])[1];
  const linha = (tipo, nome, i, n) => `
    <li><span>${esc(nome)}</span>
      <div class="controles-ordem">
        <button type="button" class="icone" data-acao="or-mover" data-tipo="${tipo}" data-i="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir ${esc(nome)}">↑</button>
        <button type="button" class="icone" data-acao="or-mover" data-tipo="${tipo}" data-i="${i}" data-dir="1" ${i === n - 1 ? 'disabled' : ''} aria-label="Descer ${esc(nome)}">↓</button>
      </div></li>`;
  const mexido = (ordemSalva.cartoes[abaAtual]?.length) || (ordemSalva.subs[g]?.length);
  $('#or-corpo').innerHTML = `
    ${cartoes.length > 1 ? `<h3>Cartões de ${esc(nomeAba)}</h3>
    <ul class="lista-ordem">${cartoes.map((c, i) => linha('cartao', c.nome, i, cartoes.length)).join('')}</ul>` : ''}
    ${subs.length > 1 ? `<h3>Sub-abas</h3>
    <ul class="lista-ordem">${subs.map(([, nome], i) => linha('sub', nome, i, subs.length)).join('')}</ul>` : ''}
    ${mexido ? '<button type="button" class="link" data-acao="or-padrao">Voltar à ordem original desta página</button>' : ''}`;
}

function abrirOrdem() {
  desenharOrdem();
  const dlg = $('#ordem');
  if (!dlg.open) dlg.showModal();
}

function moverOrdem(tipo, i, dir) {
  const g = grupoDaAba(abaAtual);
  const lista = tipo === 'sub' ? subsDe(g).map(([id]) => id) : cartoesDaPagina().map((c) => c.id);
  const j = i + dir;
  if (j < 0 || j >= lista.length) return;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  if (tipo === 'sub') ordemSalva.subs[g] = lista;
  else ordemSalva.cartoes[abaAtual] = lista;
  salvarOrdem();
  const barra = $('#barra-sub');
  if (tipo === 'sub' && barra) delete barra.dataset.grupo; // refaz a barra na ordem nova
  render();
  desenharOrdem();
  // Mantém o foco no botão do item que andou, para dar vários toques seguidos.
  const alvo = $(`#or-corpo [data-acao="or-mover"][data-tipo="${tipo}"][data-i="${j}"][data-dir="${dir}"]`);
  (alvo && !alvo.disabled ? alvo : $(`#or-corpo [data-acao="or-mover"][data-tipo="${tipo}"][data-i="${j}"]:not([disabled])`))?.focus();
}

let eventoInstalar = null;

async function aoClicar(ev) {
  const numero = ev.target.closest('[data-calc]');
  if (numero && AUTO[numero.dataset.calc.split(':')[0]]) {
    ev.preventDefault();
    return abrirEditor(numero.dataset.calc);
  }
  const secaoPers = ev.target.closest('[data-pers]');
  if (secaoPers) return mostrarSecaoPers(secaoPers.dataset.pers);
  if (Mestre.ativo() && ev.target.closest('#topo-retrato, #chip-pv, #chip-ca, #chip-busca')) return;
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
  switch (acao) {
    case 'rolar':
      return rolarTeste(alvo.dataset.tipo, alvo.dataset.arg);
    case 'tema-modo':
      window.FichaTema.salvar({ ...window.FichaTema.ler(), modo: alvo.dataset.modo });
      return render();
    case 'tema-cor':
      window.FichaTema.salvar({ ...window.FichaTema.ler(), cor: alvo.dataset.cor });
      return render();
    case 'fim-concentracao':
      ficha.concentracao = '';
      toast('Concentração encerrada', 'info');
      break;
    case 'subir-nivel':
      return abrirSubida(alvo.dataset.uid);
    case 'nv-classe':
      subida = { uid: alvo.dataset.uid, modo: subida.modo, rolado: null, manual: '' };
      return desenharSubida();
    case 'nv-modo':
      subida.modo = alvo.dataset.modo;
      if (subida.modo === 'rolar' && !subida.rolado) subida.rolado = dado(dadoVidaFaces(classePorUid(subida.uid)));
      return desenharSubida();
    case 'nv-rolar':
      subida.rolado = dado(dadoVidaFaces(classePorUid(subida.uid)));
      return desenharSubida();
    case 'rolar-ataque': {
      const a = ataquePorUid(alvo.dataset.uid);
      if (!a) return;
      return abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: `Ataque: ${a.nome || 'ataque'}`, bonus: get('acerto', a.uid), uid: a.uid, vezes: expressaoDano(a).vezes });
    }
    case 'rolar-dano': {
      const a = ataquePorUid(alvo.dataset.uid);
      if (!a) return;
      return abrirRolagem({ tipo: 'dano', titulo: `Dano: ${a.nome || 'ataque'}`, uid: a.uid });
    }
    case 'rl-modo':
      rolagem.modo = alvo.dataset.modo;
      rolagem.motivo = '';
      return rolarAgora();
    case 'rl-de-novo':
      return rolarAgora();
    case 'ataque-item': {
      const it = ficha.inventario[Number(alvo.dataset.item)];
      if (!it) return;
      const b = it.bonus;
      const uid = alvo.dataset.uid;
      if (b.alcance === 'todos') b.ataques = ficha.ataques.map((x) => x.uid);
      if (b.alcance === 'nenhum') b.ataques = [];
      const lista = new Set(b.ataques);
      if (alvo.checked) lista.add(uid); else lista.delete(uid);
      b.ataques = [...lista];
      b.alcance = ficha.ataques.every((x) => lista.has(x.uid)) ? 'todos' : lista.size ? 'alguns' : 'nenhum';
      break;
    }
    case 'item-ataque': {
      const it = ficha.inventario[Number(alvo.dataset.i)];
      if (!it) return;
      const lista = new Set(it.bonus.ataques);
      if (alvo.checked) lista.add(alvo.dataset.uid); else lista.delete(alvo.dataset.uid);
      it.bonus.ataques = [...lista];
      break;
    }
    case 'sintonizar': {
      const it = ficha.inventario[Number(alvo.dataset.i)];
      if (!it) return;
      if (!it.sintonizado && ficha.inventario.filter((x) => x.magico && x.sintonia && x.sintonizado).length >= 3) {
        return toast('Você já tem 3 itens sintonizados. Desfaça a sintonia de um deles antes (leva um descanso curto).', 'aviso', { duracao: 6000 });
      }
      it.sintonizado = !it.sintonizado;
      toast(it.sintonizado ? `${it.nome || 'Item'} sintonizado: os bônus já valem` : `Sintonia com ${it.nome || 'o item'} desfeita`, it.sintonizado ? 'sucesso' : 'info');
      break;
    }
    case 'ca-alt': {
      ficha.caAtiva = alvo.dataset.uid;
      const alt = ficha.caAlt.find((x) => x.uid === ficha.caAtiva);
      toast(`CA ${alt ? `${alt.nome || 'alternativa'} (${alt.valor})` : `base (${ficha.ca})`}${caEfetiva() !== caBase() ? `, ${caEfetiva()} com efeitos` : ''}`, 'info');
      break;
    }
    case 'abrir-busca':
      return abrirBusca();
    case 'bs-ir': {
      const r = resultadosBusca[Number(alvo.dataset.k)];
      return r && irParaResultado(r);
    }
    case 'bs-mais':
      buscaAberta.mais.add(alvo.dataset.g);
      return desenharBusca();
    case 'bs-recente':
      $('#bs-texto').value = alvo.dataset.termo;
      buscaAberta.termo = alvo.dataset.termo;
      return desenharBusca();
    case 'abrir-bonus':
      return abrirBonus();
    case 'bn-van':
    case 'bn-alvo':
      alvo.setAttribute('aria-pressed', String(alvo.getAttribute('aria-pressed') !== 'true'));
      return;
    case 'bn-receber':
      return receberBonus();
    case 'rl-extra': {
      const u = alvo.dataset.uid;
      if (rolagem.extrasOff.has(u)) rolagem.extrasOff.delete(u); else rolagem.extrasOff.add(u);
      return rolarAgora();
    }
    case 'cj-alvo': {
      if (!conjAlvo) return;
      const a = alvo.dataset.alvo;
      if (a === 'eu') conjAlvo.eu = !conjAlvo.eu;
      else if (a === 'outro') conjAlvo.outro = !conjAlvo.outro;
      else if (conjAlvo.comps.has(a)) conjAlvo.comps.delete(a); else conjAlvo.comps.add(a);
      const ligado = a === 'eu' ? conjAlvo.eu : a === 'outro' ? conjAlvo.outro : conjAlvo.comps.has(a);
      alvo.setAttribute('aria-pressed', String(ligado));
      if (a === 'outro') { $('#cj-outro').hidden = !ligado; if (ligado) $('#cj-outro').focus(); }
      return;
    }
    case 'encerrar-efeito': {
      const ef = ficha.efeitos.find((x) => x.uid === alvo.dataset.uid);
      if (!ef) return;
      const msg = encerrarEfeito(ef);
      salvarAgora(ficha);
      render();
      toast(msg, 'info', { duracao: 6000 });
      return;
    }

    case 'rl-dano': {
      const critico = rolagem.naturais?.includes(20);
      if (rolagem.danoExpr) return abrirRolagem({ tipo: 'dano', titulo: rolagem.danoTitulo || 'Dano', expr: rolagem.danoExpr, uid: rolagem.uid, modo: critico ? 'critico' : 'normal', compUid: rolagem.compUid });
      const a = ataquePorUid(rolagem.uid);
      return abrirRolagem({ tipo: 'dano', titulo: `Dano: ${a?.nome || 'ataque'}`, uid: rolagem.uid, modo: critico ? 'critico' : 'normal' });
    }
    case 'rolar-morte':
      return rolarMorte();
    case 'escolher-arma':
      return abrirEscolha('arma');
    case 'escolher-ataque-magia':
      return abrirEscolha('magia');
    case 'dd-add':
      bandeja.dados[alvo.dataset.f] = (bandeja.dados[alvo.dataset.f] || 0) + 1;
      return desenharBandeja();
    case 'dd-mod':
      bandeja.mod += Number(alvo.dataset.d);
      return desenharBandeja();
    case 'dd-limpar':
      bandeja = { dados: {}, mod: 0 };
      return desenharBandeja();
    case 'dd-rolar':
      return rolarBandeja();
    case 'escolher-criatura':
      return abrirEscolha('criatura');
    case 'es-criatura':
      return adicionarCriatura(alvo.dataset.id);
    case 'comp-teste':
      return rolarCompanheiro('teste', alvo.dataset.uid, alvo.dataset.atr);
    case 'comp-acerto':
      return rolarCompanheiro('acerto', alvo.dataset.uid, alvo.dataset.k);
    case 'comp-dano':
      return rolarCompanheiro('dano', alvo.dataset.uid, alvo.dataset.k);
    case 'comp-pv': {
      const cp = companheiroPorUid(alvo.dataset.uid);
      if (!cp) return;
      cp.pv = Math.max(0, Math.min(Number(cp.pvMax) || 0, (Number(cp.pv) || 0) + Number(alvo.dataset.d)));
      if (cp.pv === 0) toast(`${cp.nome || 'O companheiro'} caiu a 0 PV`, 'aviso');
      break;
    }
    case 'comp-novo-ataque': {
      const cp = companheiroPorUid(alvo.dataset.uid);
      cp?.acoes.push({ n: '', acerto: 0, dano: '', tipo: '' });
      break;
    }
    case 'comp-tirar-ataque': {
      const cp = companheiroPorUid(alvo.dataset.uid);
      cp?.acoes.splice(Number(alvo.dataset.k), 1);
      break;
    }
    case 'es-arma':
      return adicionarArma(alvo.dataset.id);
    case 'es-magia':
      return adicionarAtaqueMagia(alvo.dataset.id);
    case 'es-magia-info':
      adicionarAtaqueMagia(alvo.dataset.id);
      return $('#info-magia').close();
    case 'info-magia': {
      const m = ficha.magia.lista[Number(alvo.dataset.i)];
      if (!m) return;
      return abrirInfoMagia(MAGIAS.find((x) => x.id === m.srd), m);
    }
    case 'conjurar':
      return abrirConjurar(Number(alvo.dataset.i));
    case 'conjurar-com':
      return conjurar(Number(alvo.dataset.i), alvo.dataset.fonte);
    case 'info-srd':
      return abrirInfoMagia(MAGIAS.find((x) => x.id === alvo.dataset.id), null);
    case 'abrir-opcoes': {
      const g = grupoPorId(alvo.dataset.g);
      if (!g) return;
      const c = classePorUid(alvo.dataset.classe);
      const qtd = c ? g.qtd(Number(c.nivel) || 0, c) : g.qtd(get('nivelTotal'));
      return abrirEscolha('opcao', {
        grupo: g, classeUid: alvo.dataset.classe || '', titulo: g.nome,
        sub: `${c ? `${nomeClasse(c)} nível ${c.nivel}` : 'Raça'}: ${qtd} ${qtd === 1 ? 'escolha' : 'escolhas'}. Opções sem o pré-requisito ficam bloqueadas.`,
      });
    }
    case 'es-opcao':
      return escolherOpcao(alvo.dataset.id);
    case 'tirar-opcao': {
      const c = classePorUid(alvo.dataset.classe);
      const dono = c ? c.escolhas : ficha.escolhasRaca;
      const lista = dono?.[alvo.dataset.g];
      if (!lista) return;
      dono[alvo.dataset.g] = lista.filter((x) => x !== alvo.dataset.id);
      break;
    }
    case 'ciclar-pericia': {
      const id = alvo.dataset.id;
      ficha.pericias[id] = ((ficha.pericias[id] || 0) + 1) % 3;
      break;
    }
    case 'adicionar': {
      const lista = lerCaminho(ficha, alvo.dataset.lista);
      const item = novoItem(alvo.dataset.lista, alvo);
      lista.push(item);
      if (alvo.dataset.lista === 'magia.lista') {
        // A magia nova (em branco) precisa aparecer: abre o nível dela se estiver recolhido
        // e, com um filtro de etiqueta ligado, já nasce com essa etiqueta.
        for (const k of [...recolhidos]) if (k.startsWith(`${ficha.id}:`) && k.endsWith(`:${item.nivel}`)) alternarRecolhido(k);
        if (filtroEtiqueta) item.tags = [filtroEtiqueta];
      }
      salvarAgora(ficha);
      render();
      const novo = $(`[data-campo="${alvo.dataset.lista}.${lista.length - 1}.nome"], [data-campo="${alvo.dataset.lista}.${lista.length - 1}.classe"], [data-campo="${alvo.dataset.lista}.${lista.length - 1}.titulo"]`);
      const caixa = novo?.closest('details');
      if (caixa) caixa.open = true;
      destacar(novo?.closest('li'));
      novo?.focus();
      return;
    }
    case 'remover': {
      const nomeLista = alvo.dataset.lista;
      const idx = Number(alvo.dataset.i);
      const lista = lerCaminho(ficha, nomeLista);
      const item = lista[idx];
      if (!item) return;
      const pergunta = textoExclusao(nomeLista, item);
      if (!(await confirmar(pergunta))) return;
      const copia = structuredClone(ficha);
      animarSaida(alvo.closest('li') || alvo, () => {
        lista.splice(idx, 1);
        limparSobrescritas(item.uid);
        if (nomeLista === 'etiquetas') {
          for (const m of ficha.magia.lista) m.tags = (m.tags || []).filter((t) => t !== item.id);
        }
        salvarAgora(ficha);
        render();
        toast(pergunta.feito, 'sucesso', {
          acao: {
            texto: 'Desfazer',
            aoClicar: () => {
              ficha = copia;
              salvarAgora(ficha);
              render();
              toast('Exclusão desfeita', 'info');
            },
          },
        });
      });
      return;
    }
    case 'dano':
    case 'cura':
    case 'temp':
      return aplicarPV(acao);
    case 'morte': {
      const tipo = alvo.dataset.tipo;
      const k = Number(alvo.dataset.k);
      const n = ficha.morte[tipo];
      ficha.morte[tipo] = k < n ? k : k + 1;
      if (ficha.morte[tipo] === 3 && n < 3) {
        if (tipo === 'sucessos') toast('Estabilizado: fica com 0 PV, inconsciente, mas não morre.', 'sucesso', { duracao: 5000 });
        else toast('Três falhas: o personagem morreu.', 'erro', { duracao: 5000 });
      }
      break;
    }
    case 'morte-limpar':
      ficha.morte = { sucessos: 0, falhas: 0 };
      break;
    case 'morte-dano':
      ficha.morte.falhas = Math.min(3, ficha.morte.falhas + Number(alvo.dataset.n));
      if (ficha.morte.falhas >= 3) toast('Três falhas: o personagem morreu.', 'erro', { duracao: 5000 });
      vibrar(120);
      break;
    case 'estabilizar':
      ficha.morte = { sucessos: 3, falhas: 0 };
      toast('Estável: inconsciente com 0 PV, mas fora de perigo.', 'sucesso');
      break;
    case 'condicao': {
      const id = alvo.dataset.id;
      const tinha = ficha.condicoes.includes(id);
      ficha.condicoes = tinha ? ficha.condicoes.filter((c) => c !== id) : [...ficha.condicoes, id];
      if ($('#regra').open) desenharRegra();
      break;
    }
    case 'regra-condicao':
      return abrirRegraCondicao(alvo.dataset.id);
    case 'exaustao': {
      const antes = ficha.exaustao;
      ficha.exaustao = Math.min(6, Math.max(0, antes + Number(alvo.dataset.delta)));
      if (ficha.exaustao === antes) return;
      if (ficha.exaustao > antes) toast(`Exaustão ${ficha.exaustao}: ${EXAUSTAO[ficha.exaustao]}`, ficha.exaustao >= 6 ? 'erro' : 'aviso');
      break;
    }
    case 'levantar':
      tirarCondicao('caido');
      toast('De pé!', 'sucesso');
      break;
    case 'concentrar': {
      const antes = ficha.concentracao.trim();
      ficha.concentracao = alvo.dataset.nome;
      ficha.concRodada = 1;
      if (antes && antes !== ficha.concentracao) toast(`${antes} encerrada: só dá para manter uma concentração.`, 'aviso');
      break;
    }
    case 'conc-rodada': {
      const d = Number(alvo.dataset.d);
      ficha.concRodada = Math.max(1, (Number(ficha.concRodada) || 1) + d);
      const fim = avancarTempo(d);
      if (fim.length) toast(fim.join(' '), 'info', { duracao: 7000 });
      break;
    }
    case 'encerrar-concentracao':
      toast(`Concentração em ${ficha.concentracao} encerrada`, 'info');
      ficha.concentracao = '';
      break;
    case 'recurso': {
      const r = ficha.recursos[Number(alvo.dataset.i)];
      const k = Number(alvo.dataset.k);
      const usados = Math.min(Math.max(0, r.usados), maxRecurso(r));
      r.usados = k < usados ? k : k + 1;
      break;
    }
    case 'recurso-delta': {
      const r = ficha.recursos[Number(alvo.dataset.i)];
      const max = maxRecurso(r);
      const usados = Math.min(Math.max(0, r.usados), max);
      r.usados = Math.min(max, Math.max(0, usados - Number(alvo.dataset.delta)));
      break;
    }
    case 'adicionar-recurso': {
      const p = presetDe(alvo.dataset.preset);
      const c = classePorUid(alvo.dataset.classe);
      if (!p || (!c && !p.raca)) return;
      ficha.recursos.push({
        uid: novoUid(), nome: p.nome, preset: p.id, classeUid: c?.uid || '',
        max: p.max(c, (atr) => get('mod', atr)), usados: 0, recarga: 'auto', descricao: p.descricao || '',
      });
      salvarAgora(ficha);
      render();
      destacar($$('.recurso').at(-1));
      toast(`${p.nome} adicionado`, 'sucesso');
      return;
    }
    case 'fonte-converter': {
      const n = Number(alvo.dataset.nivel);
      const r = ficha.recursos.find((x) => x.preset === 'pontos-feiticaria');
      const e = ficha.magia.espacos[n];
      if (!r || Math.min(e.usados, calc.espaco(n)) >= calc.espaco(n)) return;
      const max = maxRecurso(r);
      const usados = Math.min(Math.max(0, r.usados), max);
      const ganho = Math.min(n + 1, usados);
      if (!ganho) return toast('Pontos de feitiçaria já estão no máximo', 'aviso');
      e.usados = Math.min(e.usados, calc.espaco(n)) + 1;
      r.usados = usados - ganho;
      toast(`Espaço de ${n + 1}º gasto: +${ganho} ponto${ganho > 1 ? 's' : ''}${ganho < n + 1 ? ' (chegou ao máximo)' : ''}`, 'sucesso');
      break;
    }
    case 'fonte-criar': {
      const n = Number(alvo.dataset.nivel);
      const f = FONTE_CRIAR.find((x) => x.circulo === n + 1);
      const r = ficha.recursos.find((x) => x.preset === 'pontos-feiticaria');
      if (!f || !r) return;
      const max = maxRecurso(r);
      const usados = Math.min(Math.max(0, r.usados), max);
      if (max - usados < f.custo) return toast(`Precisa de ${f.custo} pontos`, 'aviso');
      r.usados = usados + f.custo;
      const e = ficha.magia.espacos[n];
      const gastos = Math.min(e.usados, calc.espaco(n));
      if (gastos > 0) e.usados = gastos - 1;
      else ficha.magia.extras[n] += 1;
      toast(`Espaço de ${n + 1}º criado (−${f.custo} pontos)`, 'sucesso');
      break;
    }
    case 'descanso-curto':
      return abrirDescansoCurto();
    case 'descanso-longo':
      return descansoLongo();
    case 'dc-dado': {
      const c = classePorUid(alvo.dataset.classe);
      if (!c) return;
      const livres = Math.max(0, (Number(c.nivel) || 0) - (Number(c.dvUsados) || 0));
      const antes = gastoDescanso[c.uid] || 0;
      gastoDescanso[c.uid] = Math.min(livres, Math.max(0, antes + Number(alvo.dataset.delta)));
      // Cada + gasta e já rola um dado; cada − desfaz o último.
      const lista = (rolagensDescanso[c.uid] ||= []);
      if (gastoDescanso[c.uid] > antes) lista.push(dado(tamanhoDado(c.dv)));
      else if (gastoDescanso[c.uid] < antes) lista.pop();
      atualizarCuraDescanso();
      if (gastoDescanso[c.uid] > antes) vibrar(15);
      return desenharDescanso();
    }
    case 'organizar-pagina': return abrirOrdem();
    case 'or-mover': return moverOrdem(alvo.dataset.tipo, Number(alvo.dataset.i), Number(alvo.dataset.dir));
    case 'or-padrao': {
      delete ordemSalva.cartoes[abaAtual];
      delete ordemSalva.subs[grupoDaAba(abaAtual)];
      salvarOrdem();
      const barra = $('#barra-sub');
      if (barra) delete barra.dataset.grupo;
      render();
      desenharOrdem();
      return toast('Ordem original de volta', 'sucesso');
    }
    case 'personagens':
      return abrirPersonagens();
    case 'imprimir':
      return imprimir();
    case 'abrir-personagem': {
      const id = alvo.dataset.id;
      $('#personagens').close();
      if (Mestre.ativo()) {
        Mestre.sair();
        if (id === ficha.id) { render(); window.scrollTo(0, 0); toast(`${ficha.nome || 'Personagem'} aberto`, 'info'); return; }
      }
      if (id === ficha.id) return;
      const f = lerPersonagem(id);
      if (!f) return toast('Não encontrei esse personagem', 'erro');
      trocarPara(f);
      toast(`${f.nome || 'Personagem'} aberto`, 'info');
      return;
    }
    case 'novo-personagem': {
      if (Mestre.ativo()) Mestre.sair();
      salvarAgora(ficha);
      $('#personagens').close();
      trocarPara(adicionarPersonagem(fichaNova()));
      irPara('ficha');
      toast('Personagem novo criado', 'sucesso');
      return;
    }
    case 'duplicar-personagem': {
      salvarAgora(ficha);
      const f = lerPersonagem(alvo.dataset.id);
      if (!f) return;
      f.nome = `${f.nome || 'Sem nome'} (cópia)`;
      adicionarPersonagem(f);
      desenharPersonagens();
      destacar($$('#pers-lista li').at(-1));
      toast(`${f.nome} criado`, 'sucesso');
      return;
    }
    case 'excluir-personagem':
      return excluirDaLista(alvo.dataset.id);
    case 'espaco': {
      const n = Number(alvo.dataset.nivel);
      const e = ficha.magia.espacos[n];
      const k = Number(alvo.dataset.k);
      const usados = Math.min(e.usados, calc.espaco(n));
      e.usados = k < usados ? k : k + 1;
      break;
    }
    case 'pacto': {
      const k = Number(alvo.dataset.k);
      const usados = Math.min(ficha.magia.pactoUsados, calc.pacto().total);
      ficha.magia.pactoUsados = k < usados ? k : k + 1;
      break;
    }
    case 'recuperar-espacos':
      for (const e of ficha.magia.espacos) e.usados = 0;
      toast('Espaços de magia recuperados', 'sucesso');
      break;
    case 'escolher-foto':
      return $('#arquivo-foto')?.click();
    case 'ajustar-foto':
      try {
        await enquadrarFoto(ficha.historia.foto);
      } catch (e) {
        toast(`Não consegui abrir a foto: ${e.message}`, 'erro');
      }
      return;
    case 'remover-foto': {
      const ok = await confirmar({ titulo: 'Remover a foto do personagem?' });
      if (!ok) return;
      const antiga = ficha.historia.foto;
      ficha.historia.foto = '';
      salvarAgora(ficha);
      render();
      toast('Foto removida', 'sucesso', {
        acao: { texto: 'Desfazer', aoClicar: () => { ficha.historia.foto = antiga; salvarAgora(ficha); render(); } },
      });
      return;
    }
    case 'inspiracao': {
      const delta = Number(alvo.dataset.delta);
      const atual = Math.max(0, Number(ficha.inspiracao) || 0);
      if (delta < 0 && atual === 0) {
        toast('Sem pontos de inspiração', 'aviso');
        return;
      }
      ficha.inspiracao = atual + delta;
      salvarAgora(ficha);
      render();
      destacar($('[data-campo="inspiracao"]'), 'anim-pop');
      toast(delta > 0 ? `Inspiração: ${ficha.inspiracao}` : `Inspiração usada (restam ${ficha.inspiracao})`, delta > 0 ? 'sucesso' : 'info');
      return;
    }
    case 'bonus-raca': {
      const r = racaPorId(ficha.racaId);
      if (!r || ficha.racaBonusAplicado === r.id) return;
      for (const [a, v] of Object.entries(r.bonus)) ficha.atr[a] = (Number(ficha.atr[a]) || 0) + v;
      ficha.racaBonusAplicado = r.id;
      toast(`Bônus de ${r.nome} somados aos atributos`, 'sucesso');
      break;
    }
    case 'magias-subclasse': {
      const c = calc.classe(alvo.dataset.classe);
      const faltam = c ? magiasSempreFaltando(c) : [];
      for (const m of faltam) incluirMagia(m, c.uid);
      toast(`${faltam.length} magia${faltam.length > 1 ? 's' : ''} de ${subclasseDe(c)?.nome} adicionada${faltam.length > 1 ? 's' : ''}, já preparadas`, 'sucesso');
      break;
    }
    case 'abrir-seletor':
      return abrirSeletor(alvo.dataset.classe || '');
    case 'sel-nivel':
      seletor.nivel = alvo.dataset.nivel;
      return desenharSeletor();
    case 'sel-adicionar':
      return adicionarDoSRD(alvo.dataset.id);
    case 'organizar': {
      const chave = alvo.dataset.chave;
      if (organizando.has(chave)) organizando.delete(chave);
      else organizando.add(chave);
      return render();
    }
    case 'mover': {
      const arr = lerCaminho(ficha, alvo.dataset.lista);
      const i = Number(alvo.dataset.i);
      const j = i + Number(alvo.dataset.dir);
      if (!Array.isArray(arr) || j < 0 || j >= arr.length) return;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      break;
    }
    case 'mover-magia':
      moverMagia(Number(alvo.dataset.i), Number(alvo.dataset.dir));
      break;
    case 'recolher-nivel':
      alternarRecolhido(alvo.dataset.k);
      return render();
    case 'mostrar-ocultas':
      for (const m of ficha.magia.lista) m.oculta = false;
      toast('Magias ocultas voltaram a aparecer', 'sucesso');
      break;
    case 'ocultar-nivel': {
      const magias = alvo.dataset.is.split(',').map((j) => ficha.magia.lista[Number(j)]).filter(Boolean);
      const ocultar = magias.some((m) => !m.oculta);
      for (const m of magias) m.oculta = ocultar;
      break;
    }
    case 'ocultar-magia': {
      const m = ficha.magia.lista[Number(alvo.dataset.i)];
      m.oculta = !m.oculta;
      break;
    }
    case 'etiqueta-magia': {
      const m = ficha.magia.lista[Number(alvo.dataset.i)];
      const tag = alvo.dataset.tag;
      m.tags = (m.tags || []).includes(tag) ? m.tags.filter((t) => t !== tag) : [...(m.tags || []), tag];
      break;
    }
    case 'filtrar':
      filtroEtiqueta = filtroEtiqueta === alvo.dataset.tag ? '' : alvo.dataset.tag;
      return render();
    case 'recuperar-pacto':
      ficha.magia.pactoUsados = 0;
      toast('Espaços de pacto recuperados', 'sucesso');
      break;
    case 'compartilhar':
      return abrirCompartilhar();
    case 'cp-copiar':
      return copiarLink();
    case 'cp-enviar':
      return enviarLink();
    case 'exportar':
      return exportarComAviso();
    case 'importar':
      return $('#arquivo-importar').click();
    case 'instalar':
      if (eventoInstalar) {
        eventoInstalar.prompt();
        await eventoInstalar.userChoice;
        eventoInstalar = null;
        alvo.hidden = true;
      }
      return;
    default:
      return;
  }
  salvarAgora(ficha);
  render();
}

async function aoEscolherArquivo(ev) {
  const arquivo = ev.target.files?.[0];
  if (!arquivo) return;
  try {
    const nova = await importarJSON(arquivo);
    salvarAgora(ficha);
    salvarAgora(nova);
    if ($('#personagens').open) $('#personagens').close();
    trocarPara(nova);
    irPara('ficha');
    toast(`Ficha${nova.nome ? ` de ${nova.nome}` : ''} importada como personagem novo`, 'sucesso');
  } catch (e) {
    toast(`Não consegui importar: ${e.message}`, 'erro');
  } finally {
    ev.target.value = '';
  }
}

// ---------- compartilhar por link ou QR code ----------

let linkAtual = '';

// No link, as magias da lista só levam o que mudou em relação aos dados do app; ao abrir, o resto volta.
const MARCA_NOTAS = '\u0001';

function compactarMagias(f) {
  const c = structuredClone(f);
  c.magia.lista = c.magia.lista.map((m) => {
    const s = m.srd && magiaPorId.get(m.srd);
    if (!s) return m;
    const x = { ...m };
    if (x.nome === s.nome) delete x.nome;
    if (x.nomeEn === s.en) delete x.nomeEn;
    if (x.nivel === s.nivel) delete x.nivel;
    if (!x.preparada) delete x.preparada;
    if (!x.oculta) delete x.oculta;
    if (!x.tags?.length) delete x.tags;
    const base = notasBaseMagia(s);
    if (x.notas === base) delete x.notas;
    else if (x.notas?.startsWith(base)) x.notas = MARCA_NOTAS + x.notas.slice(base.length);
    return x;
  });
  return c;
}

function expandirMagias(dados) {
  for (const m of dados?.magia?.lista || []) {
    const s = m.srd && magiaPorId.get(m.srd);
    if (!s) continue;
    m.nome ??= s.nome;
    m.nomeEn ??= s.en;
    m.nivel ??= s.nivel;
    m.preparada ??= false;
    const base = notasBaseMagia(s);
    if (m.notas == null) m.notas = base;
    else if (m.notas.startsWith(MARCA_NOTAS)) m.notas = base + m.notas.slice(1);
  }
  return dados;
}

async function gerarCompartilhamento() {
  const { criarLink, qrSVG } = await import('./compartilhar.js');
  linkAtual = await criarLink(compactarMagias(ficha), { diario: $('#cp-diario').checked });
  const svg = qrSVG(linkAtual);
  $('#cp-qr').innerHTML = svg
    ? `${svg}<p class="dica">Aponte a câmera do outro celular para o código.</p>`
    : '<p class="dica">Esta ficha é grande demais para caber num QR code. Use “Copiar link” ou “Enviar…”.' + ($('#cp-diario').checked ? ' Sem o diário ela pode caber.' : '') + '</p>';
}

async function abrirCompartilhar() {
  if (!('CompressionStream' in window)) {
    toast('Este navegador não consegue compartilhar por link. Use “Exportar ficha”.', 'erro');
    return;
  }
  $('#cp-qr').innerHTML = '<p class="dica">Gerando…</p>';
  $('#cp-enviar').hidden = !navigator.share;
  $('#compartilhar').showModal();
  try {
    await gerarCompartilhamento();
  } catch (e) {
    $('#cp-qr').innerHTML = `<p class="dica">Não consegui gerar o link: ${esc(e.message)}</p>`;
  }
}

async function copiarLink() {
  try {
    await navigator.clipboard.writeText(linkAtual);
    toast('Link copiado', 'sucesso');
  } catch {
    toast('Não consegui copiar. Use “Enviar…”.', 'erro');
  }
}

async function enviarLink() {
  try {
    await navigator.share({ title: `Ficha de ${ficha.nome || 'personagem'}`, url: linkAtual });
  } catch (e) {
    if (e.name !== 'AbortError') toast('Não consegui abrir o compartilhamento.', 'erro');
  }
}

/** Se o app foi aberto por um link de ficha, oferece importar como personagem novo. */
async function receberFichaDoLink() {
  if (!location.hash.startsWith('#ficha=')) return;
  const hash = location.hash;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const { lerLink } = await import('./compartilhar.js');
    const dados = expandirMagias(await lerLink(hash));
    const nome = String(dados?.nome || '').trim();
    if (Mestre.ativo()) {
      const noGrupo = await confirmar({
        titulo: `Adicionar ${nome || 'esta ficha'} ao grupo?`,
        texto: `O cartão de ${Mestre.nomeCampanha()} pega CA, PV, passivas e CD. Se já houver alguém com esse nome, os números dele são atualizados.`,
        botao: 'Adicionar ao grupo',
        perigo: false,
      });
      if (noGrupo) Mestre.adicionarFicha(await importarJSON(new Blob([JSON.stringify(dados)])));
      return;
    }
    const ok = await confirmar({
      titulo: `Importar a ficha${nome ? ` de ${nome}` : ''}?`,
      texto: 'Ela entra como um personagem novo neste aparelho, sem apagar nenhum.',
      botao: 'Importar',
      perigo: false,
    });
    if (!ok) return;
    const nova = await importarJSON(new Blob([JSON.stringify(dados)]));
    salvarAgora(ficha);
    salvarAgora(nova);
    trocarPara(nova);
    irPara('ficha');
    toast(`Ficha${nova.nome ? ` de ${nova.nome}` : ''} importada`, 'sucesso');
  } catch (e) {
    toast(`Não consegui abrir a ficha do link: ${e.message}`, 'erro', { duracao: 6000 });
  }
}

// ---------- rolagem de dados ----------

/** Um dado justo de N faces. */
function dado(faces) {
  const b = new Uint32Array(1);
  crypto.getRandomValues(b);
  return 1 + (b[0] % faces);
}

/** Rola uma expressão como "2d6+3" ou "1d8 + 1d6 − 1". No crítico, os dados dobram. */
function rolarExpressao(expr, critico = false, rerrolar12 = false) {
  const partes = [];
  let total = 0;
  const limpa = String(expr).replace(/−/g, '-').replace(/\s+/g, '');
  const re = /([+-]?)(\d*)d(\d+)|([+-]?)(\d+)/gi;
  let m;
  while ((m = re.exec(limpa))) {
    if (m[3]) {
      const sinal = m[1] === '-' ? -1 : 1;
      const qtd = Math.min(100, (Number(m[2]) || 1) * (critico ? 2 : 1));
      const faces = Number(m[3]);
      const rolados = Array.from({ length: qtd }, () => dado(faces));
      const trocas = [];
      if (rerrolar12) rolados.forEach((v, k) => { if (v <= 2) { rolados[k] = dado(faces); trocas.push(`${v}→${rolados[k]}`); } });
      total += sinal * rolados.reduce((s, x) => s + x, 0);
      partes.push(`${sinal < 0 ? '− ' : partes.length ? '+ ' : ''}${qtd}d${faces} [${rolados.join(', ')}]${trocas.length ? ` (rolou de novo ${trocas.join(', ')})` : ''}`);
    } else if (m[5]) {
      const v = (m[4] === '-' ? -1 : 1) * Number(m[5]);
      total += v;
      partes.push(v < 0 ? `− ${-v}` : `${partes.length ? '+ ' : ''}${v}`);
    }
  }
  return { total: Math.max(0, total), detalhe: partes.join(' ') };
}

let rolagem = null; // { tipo: 'd20' | 'dano' | 'morte', titulo, bonus, uid, vezes, modo, nota }
const historicoRolagens = [];

/** Desvantagem automática por exaustão e condições. */
function desvantagemPadrao(r) {
  const cond = new Set(ficha.condicoes || []);
  const exaustao = Number(ficha.exaustao) || 0;
  const teste = r.categoria === 'teste';
  const ataque = r.categoria === 'ataque';
  const resist = r.categoria === 'resist';
  if (teste && exaustao >= 1) return `Exaustão ${exaustao}: desvantagem em testes de atributo.`;
  if ((ataque || resist) && exaustao >= 3) return `Exaustão ${exaustao}: desvantagem em ataques e resistências.`;
  if ((ataque || teste) && cond.has('envenenado')) return 'Envenenado: desvantagem em ataques e testes de atributo.';
  if (ataque && (cond.has('cego') || cond.has('caido') || cond.has('contido'))) return 'Sua condição dá desvantagem nos ataques.';
  if (resist && r.atr === 'des' && cond.has('contido')) return 'Contido: desvantagem em resistências de Destreza.';
  return '';
}

function abrirRolagem(r) {
  rolagem = { modo: 'normal', vezes: 1, ...r };
  if (rolagem.tipo === 'd20' && !r.modo) {
    const motivo = r.compUid ? '' : desvantagemPadrao(rolagem);
    const van = vantagemPorEfeito(rolagem);
    if (motivo && van) rolagem.motivo = `${motivo} ${van.texto} Vantagem e desvantagem se anulam.`;
    else if (motivo) { rolagem.modo = 'des'; rolagem.motivo = motivo; }
    else if (van) { rolagem.modo = 'van'; rolagem.motivo = van.texto; rolagem.vantEf = van.uid; }
  }
  rolagem.extras = extrasDaRolagem(rolagem);
  rolagem.extrasOff = new Set();
  rolagem.consumido = false;
  $('#rl-titulo').textContent = rolagem.titulo;
  rolarAgora();
  const dlg = $('#rolagem');
  if (!dlg.open) dlg.showModal();
}

function rolarAgora() {
  const r = rolagem;
  const totais = [];
  const linhas = [];
  let nota = r.motivo || '';
  r.naturais = [];
  if (r.tipo === 'dano' || r.tipo === 'livre') {
    // Usa o texto do dano (já com a escala e o valor que a pessoa digitou por cima, se houver).
    let texto = r.expr != null ? String(r.expr) : String(get('dano', r.uid));
    let vezes = 1;
    const mv = texto.match(/^(\d+)×\s*/);
    if (mv) { vezes = Number(mv[1]); texto = texto.slice(mv[0].length); }
    let soma = 0;
    for (let k = 0; k < vezes; k++) {
      const res = rolarExpressao(texto, r.modo === 'critico', r.tipo === 'dano' && r.uid && usaArmasGrandes(ataquePorUid(r.uid)));
      const ex = rolarExtras(r, r.modo === 'critico');
      const total = Math.max(0, res.total + ex.total);
      soma += total;
      linhas.push(`${vezes > 1 ? `Raio ${k + 1}: ` : ''}${res.detalhe}${ex.texto} = ${total}`);
      if (vezes > 1) totais.push(total);
    }
    if (vezes > 1) linhas.push(`Se todos acertarem: ${soma}`);
    else totais.push(soma);
    const tipo = texto.replace(/[\d+\-−dD×\s]+/g, ' ').trim();
    if (r.tipo === 'livre') nota = '';
    else if (tipo) nota = `Dano ${tipo}${r.modo === 'critico' ? ', crítico (dados dobrados)' : ''}.`;
    else if (r.modo === 'critico') nota = 'Crítico: dados dobrados.';
  } else if (r.tipo === 'morte') {
    totais.push(r.resultado);
    linhas.push(`d20 [${r.resultado}]`);
    nota = r.texto;
  } else {
    for (let k = 0; k < r.vezes; k++) {
      const a = dado(20);
      const b = dado(20);
      const usa = r.modo === 'van' ? Math.max(a, b) : r.modo === 'des' ? Math.min(a, b) : a;
      r.naturais.push(usa);
      const ex = rolarExtras(r, false);
      totais.push(usa + r.bonus + ex.total);
      const sinal = r.bonus < 0 ? `− ${-r.bonus}` : `+ ${r.bonus}`;
      linhas.push(`${r.vezes > 1 ? `Raio ${k + 1}: ` : ''}${r.modo === 'normal' ? `d20 [${a}]` : `2d20 [${a}, ${b}] → ${usa}`} ${sinal}${ex.texto} = ${usa + r.bonus + ex.total}`);
    }
    if (r.naturais.includes(20)) nota = r.categoria === 'ataque' ? 'Acerto crítico! O dano rola com os dados dobrados.' : '20 natural!';
    else if (r.naturais.includes(1) && r.vezes === 1) nota = r.categoria === 'ataque' ? 'Falha crítica: o ataque erra.' : '1 natural.';
    if (r.motivo && !nota.includes(r.motivo)) nota = [r.motivo, nota].filter(Boolean).join(' ');
  }

  const classeNat = (k) => (r.tipo !== 'dano' && r.tipo !== 'morte' ? (r.naturais[k] === 20 ? 'nat20' : r.naturais[k] === 1 ? 'nat1' : '') : '');
  animarDados(totais, totais.map((_, k) => classeNat(k)), r);
  $('#rl-detalhe').innerHTML = linhas.map(esc).join('<br>');
  $('#rl-nota').textContent = nota;
  $('#rl-nota').hidden = !nota;

  const modos = r.tipo === 'd20'
    ? [['des', 'Desvantagem'], ['normal', 'Normal'], ['van', 'Vantagem']]
    : r.tipo === 'dano' ? [['normal', 'Normal'], ['critico', 'Crítico']] : [];
  $('#rl-modos').innerHTML = modos.map(([id, nome]) =>
    `<button type="button" class="tag todas" data-acao="rl-modo" data-modo="${id}" aria-pressed="${r.modo === id}">${nome}</button>`).join('');
  $('#rl-extras').innerHTML = (r.extras || []).map((x) =>
    `<button type="button" class="tag todas" data-acao="rl-extra" data-uid="${x.uid}" aria-pressed="${!r.extrasOff.has(x.uid)}">${esc(sinalExpr(x.expr))} ${esc(x.nome)}</button>`).join('');
  $('#rl-extras').hidden = !(r.extras || []).length;
  consumirUmaVez(r);
  $('#rl-de-novo').hidden = r.tipo === 'morte';
  $('#rl-dano').hidden = !(r.tipo === 'd20' && (r.uid || r.danoExpr));
  $('#rl-dano').innerHTML = `${ic('dado')} ${r.naturais.includes(20) ? 'Dano crítico' : 'Dano'}`;

  historicoRolagens.unshift({ titulo: r.titulo, texto: totais.join(' · ') + (r.modo === 'van' ? ' (vantagem)' : r.modo === 'des' ? ' (desvantagem)' : r.modo === 'critico' ? ' (crítico)' : '') });
  historicoRolagens.length = Math.min(historicoRolagens.length, 12);
  $('#rl-historico').innerHTML = historicoRolagens.slice(1).map((h) => `<li><span>${esc(h.titulo)}</span><b>${esc(h.texto)}</b></li>`).join('')
    || '<li class="vazio">As rolagens anteriores aparecem aqui.</li>';
}

// ---------- dados animados e vibração ----------

const CHAVE_PREF_DADOS = 'ficha-dnd:dados';
function prefDados() {
  try { return { anim: true, vibrar: true, ...JSON.parse(localStorage.getItem(CHAVE_PREF_DADOS) || '{}') }; } catch { return { anim: true, vibrar: true }; }
}
function salvarPrefDados(p) {
  try { localStorage.setItem(CHAVE_PREF_DADOS, JSON.stringify(p)); } catch { /* sem espaço: segue com o padrão */ }
}

function vibrar(padrao) {
  if (prefDados().vibrar && navigator.vibrate) {
    try { navigator.vibrate(padrao); } catch { /* aparelho sem vibração */ }
  }
}

let animacaoDados = 0;

/** Mostra os resultados com dados girando, números trocando e uma vibração curta. */
function animarDados(totais, classes, r) {
  const caixa = $('#rl-total');
  const resultado = caixa.closest('.rl-resultado');
  const forma = r.tipo === 'dano' ? 'dano' : 'd20';
  const pequeno = totais.length > 2 ? ' pequeno' : '';
  caixa.innerHTML = totais.map((t, k) => `<b class="dado-anim ${forma}${pequeno} ${classes[k]}"><span>${t}</span></b>`).join('');
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nat20 = classes.includes('nat20');
  const nat1 = classes.includes('nat1');
  const id = ++animacaoDados;
  const final = () => {
    resultado.classList.remove('rolando');
    caixa.classList.add('pousou');
    if (nat20) vibrar([40, 60, 40, 60, 160]);
    else if (nat1) vibrar(300);
    else vibrar(25);
  };
  caixa.classList.remove('pousou');
  if (!prefDados().anim || reduzir) return final();

  resultado.classList.add('rolando');
  const numeros = $$('.dado-anim span', caixa);
  const teto = (t) => (r.tipo === 'dano' ? Math.max(4, Math.round(t * 1.6)) : 20 + Math.max(0, r.bonus || 0));
  const inicio = performance.now();
  const duracao = 650;
  let ultimoTique = 0;
  vibrar([12, 50, 12, 50, 12]);
  const passo = (agora) => {
    if (id !== animacaoDados) return;
    const fim = agora - inicio >= duracao;
    // Os números trocam rápido no começo e vão desacelerando.
    if (!fim && agora - ultimoTique > 40 + ((agora - inicio) / duracao) * 90) {
      ultimoTique = agora;
      numeros.forEach((n, k) => { n.textContent = String(1 + Math.floor(Math.random() * teto(totais[k]))); });
    }
    if (fim) {
      numeros.forEach((n, k) => { n.textContent = String(totais[k]); });
      return final();
    }
    requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

// ---------- bandeja de dados livre ----------

const FACES = [4, 6, 8, 10, 12, 20, 100];
let bandeja = { dados: {}, mod: 0 };

function textoBandeja() {
  const partes = FACES.filter((f) => bandeja.dados[f]).map((f) => `${bandeja.dados[f]}d${f}`);
  if (bandeja.mod) partes.push(String(Math.abs(bandeja.mod)));
  let t = partes.join('+');
  if (bandeja.mod < 0) t = t.replace(/\+(\d+)$/, '-$1');
  return t;
}

function desenharBandeja() {
  $('#dd-dados').innerHTML = FACES.map((f) => `
    <button type="button" class="dd-dado ${f === 20 ? 'd20' : ''}" data-acao="dd-add" data-f="${f}">
      <b>d${f}</b>${bandeja.dados[f] ? `<span class="dd-qtd">${bandeja.dados[f]}</span>` : ''}
    </button>`).join('');
  $('#dd-expr').value = textoBandeja();
}

function abrirDados() {
  desenharBandeja();
  $('#dados').showModal();
}

function rolarBandeja() {
  const expr = $('#dd-expr').value.trim() || 'd20';
  if (!/\d*d\d+/i.test(expr) && !/^\s*[+-]?\d+/.test(expr)) {
    toast('Escreva algo como 2d6+3.', 'aviso');
    return;
  }
  $('#dados').close();
  abrirRolagem({ tipo: 'livre', titulo: `Rolagem: ${expr}`, expr, modo: 'normal' });
}

/** Teste contra a morte: rola e já marca na ficha. */
function rolarMorte() {
  const n = dado(20);
  const m = ficha.morte;
  let texto;
  if (n === 20) {
    const antes = Number(ficha.pv.atual) || 0;
    ficha.pv.atual = Math.max(1, antes);
    ajustarQueda(antes);
    texto = '20 natural! Você recupera 1 PV e acorda (ainda caído).';
  } else if (n === 1) {
    m.falhas = Math.min(3, m.falhas + 2);
    texto = '1 natural: contam duas falhas.';
  } else if (n >= 10) {
    m.sucessos = Math.min(3, m.sucessos + 1);
    texto = m.sucessos >= 3 ? 'Sucesso. Três sucessos: você está estável.' : `Sucesso (${m.sucessos} de 3).`;
  } else {
    m.falhas = Math.min(3, m.falhas + 1);
    texto = `Falha (${m.falhas} de 3).`;
  }
  if (n !== 20 && m.falhas >= 3) texto += ' Três falhas: o personagem morreu.';
  if (n === 20) vibrar([40, 60, 40, 60, 160]);
  salvarAgora(ficha);
  render();
  abrirRolagem({ tipo: 'morte', titulo: 'Teste contra a morte', resultado: n, texto });
}

function rolarTeste(tipo, arg) {
  const atr = ATRIBUTOS.find((a) => a.id === arg);
  if (tipo === 'pericia') {
    const p = PERICIAS.find((x) => x.id === arg);
    return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: `${p?.nome || 'Perícia'} (${nomeAtr(p?.atr)})`, bonus: get('pericia', arg) });
  }
  if (tipo === 'resist') return abrirRolagem({ tipo: 'd20', categoria: 'resist', atr: arg, titulo: `Resistência de ${atr?.nome || ''}`, bonus: get('resist', arg) });
  if (tipo === 'iniciativa') return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: 'Iniciativa', bonus: get('iniciativa') });
  return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: `Teste de ${atr?.nome || ''}`, bonus: get('mod', arg) });
}

function resumoAcerto(a) {
  if (a.modo === 'auto') return '<span>Acerta sempre</span>';
  if (a.modo === 'resist') return `<span>CD <b data-calc="cdAtaque:${a.uid}"></b> <small>${esc(nomeAtr(a.resistAtr) || '')}</small></span>`;
  return `<span>Acerto <b data-calc="acerto:${a.uid}"></b></span>`;
}

// ---------- ataques prontos: armas, magias e sopro ----------

/** Magias do Livro do Jogador que causam dano (fora do SRD): só os números, para montar o ataque. */
const ATAQUES_LIVRO = {
  'phb-thorn-whip': { tipo: 'perfurante', ataque: 'corpo', porNivel: { 1: '1d6' } },
  'phb-witch-bolt': { tipo: 'elétrico', ataque: 'distancia', dano: '1d12' },
  'phb-chromatic-orb': { tipo: 'à escolha', ataque: 'distancia', dano: '3d8' },
  'phb-ray-of-sickness': { tipo: 'veneno', ataque: 'distancia', dano: '2d8' },
  'phb-arms-of-hadar': { tipo: 'necrótico', resist: 'for', dano: '2d6' },
  'phb-dissonant-whispers': { tipo: 'psíquico', resist: 'sab', dano: '3d6' },
  'phb-hail-of-thorns': { tipo: 'perfurante', resist: 'des', dano: '1d10' },
  'phb-searing-smite': { tipo: 'fogo', dano: '1d6' },
  'phb-thunderous-smite': { tipo: 'trovão', dano: '2d6' },
  'phb-wrathful-smite': { tipo: 'psíquico', dano: '1d6' },
  'phb-hex': { tipo: 'necrótico', dano: '1d6' },
  'phb-cloud-of-daggers': { tipo: 'cortante', dano: '4d4' },
  'phb-hunger-of-hadar': { tipo: 'frio', dano: '2d6' },
  'phb-lightning-arrow': { tipo: 'elétrico', ataque: 'distancia', dano: '4d8' },
  'phb-blinding-smite': { tipo: 'radiante', dano: '3d8' },
  'phb-crusader-s-mantle': { tipo: 'radiante', dano: '1d4' },
  'phb-elemental-weapon': { tipo: 'à escolha', dano: '1d4' },
  'phb-conjure-barrage': { tipo: 'da arma', resist: 'des', dano: '3d8' },
  'phb-staggering-smite': { tipo: 'psíquico', dano: '4d6' },
  'phb-destructive-wave': { tipo: 'trovão', resist: 'con', dano: '5d6' },
  'phb-banishing-smite': { tipo: 'força', dano: '5d10' },
  'phb-conjure-volley': { tipo: 'da arma', resist: 'des', dano: '8d8' },
  'phb-tsunami': { tipo: 'contundente', resist: 'for', dano: '6d10' },
};
const ataqueDeMagia = (id) => ATAQUES_MAGIA_SRD[id] || ATAQUES_LIVRO[id];
const CLASSES_MARCIAIS = new Set(['barbaro', 'guerreiro', 'paladino', 'patrulheiro']);

let escolha = { tipo: '', busca: '' };

function abrirEscolha(tipo, extra = {}) {
  escolha = { tipo, busca: '', ...extra };
  const titulos = {
    arma: ['Arma da lista', 'Acerto e dano calculados com seus atributos e proficiência.'],
    magia: ['Magia ou sopro', 'Magias que causam dano. As suas aparecem primeiro.'],
    criatura: ['Familiar ou companheiro', 'Criaturas do SRD com CA, PV e ataques prontos. Você pode editar tudo depois.'],
  };
  const [t, s] = titulos[tipo] || [extra.titulo, extra.sub];
  $('#es-titulo').textContent = t;
  $('#es-sub').textContent = s || '';
  $('#es-busca').value = '';
  $('#es-busca').hidden = tipo === 'opcao' && (extra.grupo?.itens.length || 0) < 12;
  desenharEscolha();
  $('#escolha').showModal();
}

function itemEscolha(acao, id, nome, detalhe, { feito = false, bloqueio = '', extra = '' } = {}) {
  return `
    <li class="sel-item ${bloqueio ? 'bloqueado' : ''}">
      <div class="sel-texto">
        <b>${esc(nome)}</b>
        ${detalhe ? `<small>${esc(detalhe)}</small>` : ''}
        ${bloqueio ? `<small class="aviso-lista">${esc(bloqueio)}</small>` : ''}
        ${extra}
      </div>
      <button type="button" class="botao ${feito ? '' : 'destaque'}" data-acao="${acao}" data-id="${esc(id)}" ${feito || bloqueio ? 'disabled' : ''}>${feito ? '✓' : '+'}</button>
    </li>`;
}

function desenharEscolha() {
  const busca = escolha.busca.trim().toLowerCase();
  const confere = (...textos) => !busca || textos.some((t) => String(t || '').toLowerCase().includes(busca));
  let html = '';
  if (escolha.tipo === 'arma') {
    const grupos = [['Armas simples', (a) => a.simples], ['Armas marciais', (a) => !a.simples]];
    for (const [titulo, filtro] of grupos) {
      const itens = ARMAS.filter((a) => filtro(a) && confere(a.nome, a.tipo));
      if (!itens.length) continue;
      html += `<li class="subtitulo"><span>${titulo}</span></li>`;
      html += itens.map((a) => itemEscolha('es-arma', a.id, a.nome,
        `${a.dano}${a.versatil ? ` (${a.versatil} com as duas mãos)` : ''} ${a.tipo}${a.propriedades ? ` · ${a.propriedades}` : ''}`)).join('');
    }
  } else if (escolha.tipo === 'magia') {
    if (ficha.racaId === 'draconato' && confere('Arma de Sopro', 'sopro')) {
      const anc = ancestralDraconato();
      html += '<li class="subtitulo"><span>Raça</span></li>';
      html += itemEscolha('es-magia', 'sopro', 'Arma de Sopro',
        anc ? anc.efeito : 'Escolha sua ancestralidade dracônica na aba Características.',
        { feito: ficha.ataques.some((a) => a.origem === 'sopro') });
    }
    const jaTem = new Set(ficha.ataques.map((a) => a.origem));
    const minhas = ficha.magia.lista.filter((m) => m.srd && ataqueDeMagia(m.srd));
    const idsMinhas = new Set(minhas.map((m) => m.srd));
    const linha = (s) => {
      const d = ataqueDeMagia(s.id);
      const modo = d.ataque ? `ataque ${d.ataque === 'corpo' ? 'corpo a corpo' : 'à distância'}` : d.resist ? `resistência de ${nomeAtr(d.resist)}` : 'dano extra';
      const dano = d.porNivel ? d.porNivel[1] : d.dano;
      return itemEscolha('es-magia', s.id, s.nome, `${s.nivel === 0 ? 'Truque' : `${s.nivel}º nível`} · ${dano} ${d.tipo} · ${modo}`, { feito: jaTem.has(`magia:${s.id}`) });
    };
    const suas = MAGIAS.filter((s) => idsMinhas.has(s.id) && confere(s.nome, s.en, s.alt));
    if (suas.length) html += `<li class="subtitulo"><span>Suas magias</span></li>${suas.map(linha).join('')}`;
    const outras = busca ? MAGIAS.filter((s) => !idsMinhas.has(s.id) && ataqueDeMagia(s.id) && confere(s.nome, s.en, s.alt)) : [];
    if (outras.length) html += `<li class="subtitulo"><span>Outras magias</span></li>${outras.map(linha).join('')}`;
    if (!busca) html += '<li class="vazio">Busque para ver outras magias de dano.</li>';
  } else if (escolha.tipo === 'criatura') {
    html = linhasCriaturas(confere);
  } else if (escolha.tipo === 'opcao') {
    const { grupo, classeUid } = escolha;
    const c = classePorUid(classeUid);
    const atuais = escolhasDe(grupo, classeUid);
    html = grupo.itens.filter((x) => confere(x.nome, x.efeito)).map((x) => itemEscolha('es-opcao', x.id, x.nome,
      `${x.efeito}${x.custo ? ` (${x.custo} ${x.custo === 1 ? 'ponto' : 'pontos'} de feitiçaria)` : ''}`,
      { feito: atuais.includes(x.id), bloqueio: bloqueioOpcao(x, c) })).join('');
  }
  $('#es-lista').innerHTML = html || '<li class="vazio">Nada encontrado.</li>';
}

function adicionarArma(id) {
  const w = ARMAS.find((a) => a.id === id);
  if (!w) return;
  const usaDes = w.distancia || (w.acuidade && get('mod', 'des') > get('mod', 'for'));
  const prof = w.simples || ficha.classes.some((c) => CLASSES_MARCIAIS.has(c.classe));
  ficha.ataques.push({
    uid: novoUid(), nome: w.nome, origem: `arma:${w.id}`, atr: usaDes ? 'des' : 'for', prof, bonus: 0,
    dano: w.dano, tipoDano: w.tipo, somarMod: true, bonusDano: 0, distancia: w.distancia,
    descricao: [w.propriedades, w.versatil ? `Versátil: ${w.versatil} com as duas mãos` : ''].filter(Boolean).join('. '),
  });
  salvarAgora(ficha);
  render();
  $('#escolha').close();
  toast(`${w.nome} adicionada aos ataques`, 'sucesso');
}

function ancestralDraconato() {
  const id = ficha.escolhasRaca?.['ancestral-draconato']?.[0];
  return ANCESTRAIS.find((x) => x.id === id) || null;
}

function adicionarAtaqueMagia(id) {
  if (id === 'sopro') {
    const anc = ancestralDraconato();
    ficha.ataques.push({
      uid: novoUid(), nome: `Arma de Sopro${anc ? ` (${anc.nome})` : ''}`, origem: 'sopro', atr: 'nenhum', prof: false, bonus: 0,
      modo: 'resist', resistAtr: anc?.resist || 'des', escala: 'sopro', dano: '2d6', tipoDano: anc?.dano || '',
      somarMod: false, bonusDano: 0,
      descricao: `${anc ? (anc.forma === 'linha' ? 'Linha de 1,5 × 9 m' : 'Cone de 4,5 m') : 'Escolha a ancestralidade na aba Características'}. Metade do dano se passar na resistência. Uma vez por descanso curto ou longo.`,
    });
  } else {
    const s = MAGIAS.find((m) => m.id === id);
    const d = ataqueDeMagia(id);
    if (!s || !d) return;
    const minha = ficha.magia.lista.find((m) => m.srd === id);
    const conj = ficha.classes.find((c) => c.uid === minha?.classeUid) || ficha.classes.find((c) => c.conj !== 'nenhuma') || ficha.classes[0];
    const valores = d.porNivel ? Object.values(d.porNivel) : [];
    const raios = valores.length > 1 && new Set(valores).size === 1;
    const ataque = d.ataque || (id === 'scorching-ray' ? 'distancia' : '');
    ficha.ataques.push({
      uid: novoUid(), nome: s.nome, origem: `magia:${id}`, classeUid: conj?.uid || '', atr: 'conj', prof: true, bonus: 0,
      modo: ataque ? 'ataque' : d.resist ? 'resist' : 'auto', resistAtr: d.resist || 'des',
      escala: d.porNivel ? (raios ? 'raios' : 'truque') : '', vezes: id === 'scorching-ray' ? 3 : 1,
      dano: d.porNivel ? d.porNivel[1] : d.dano, tipoDano: d.tipo, somarMod: false, bonusDano: 0, distancia: ataque === 'distancia',
      descricao: [s.alcance ? `Alcance ${s.alcance}` : '', s.nivel > 0 ? 'Dano no nível mais baixo; veja a descrição para conjurar em nível maior' : ''].filter(Boolean).join('. '),
    });
  }
  salvarAgora(ficha);
  render();
  $('#escolha').close();
  toast('Ataque adicionado', 'sucesso');
}

// ---------- escolhas de classe e raça (invocações, metamagia, estilos...) ----------

/** Grupos de escolha que valem para uma classe da ficha agora. */
function gruposDaClasse(c) {
  const n = Number(c.nivel) || 0;
  return GRUPOS_OPCOES.filter((g) => g.classe === c.classe && (!g.sub || g.sub === c.subclasse) && g.qtd(n, c) > 0);
}
const gruposDaRaca = () => GRUPOS_OPCOES.filter((g) => g.raca && g.raca === ficha.racaId);
const grupoPorId = (id) => GRUPOS_OPCOES.find((g) => g.id === id);

function escolhasDe(grupo, classeUid) {
  const dono = classeUid ? classePorUid(classeUid)?.escolhas : ficha.escolhasRaca;
  return dono?.[grupo.id] || [];
}

/** Por que uma opção ainda não pode ser escolhida (ou '' se pode). */
function bloqueioOpcao(x, c) {
  if (!c) return '';
  const n = Number(c.nivel) || 0;
  if (x.nivel && n < x.nivel) return `Requer ${nomeClasse(c)} nível ${x.nivel}.`;
  if (x.pacto && !(c.escolhas?.pacto || []).includes(x.pacto)) {
    const p = grupoPorId('pacto').itens.find((i) => i.id === x.pacto);
    return `Requer ${p?.nome || 'Dádiva do Pacto'}.`;
  }
  if (x.rajada && !ficha.magia.lista.some((m) => m.srd === 'eldritch-blast')) return 'Requer o truque Rajada Mística.';
  return '';
}

function blocoEscolhas(grupos, c) {
  if (!grupos.length) return '';
  return grupos.map((g) => {
    const uid = c?.uid || '';
    const qtd = c ? g.qtd(Number(c.nivel) || 0, c) : g.qtd(get('nivelTotal'));
    const atuais = escolhasDe(g, uid);
    const itens = atuais.map((id) => g.itens.find((x) => x.id === id)).filter(Boolean);
    const invalidos = itens.filter((x) => bloqueioOpcao(x, c));
    const falta = qtd - itens.length;
    return `
      <div class="escolhas" data-g="${g.id}">
        <h3>${esc(g.nome)} <small class="${falta < 0 ? 'excesso' : ''}">${itens.length}/${qtd}</small></h3>
        <ul class="lista-escolhas">${itens.map((x) => `
          <li>
            <div><b>${esc(x.nome)}</b><small>${esc(x.efeito)}${x.custo ? ` · ${x.custo} PF` : ''}</small>
              ${invalidos.includes(x) ? `<small class="aviso-lista">${esc(bloqueioOpcao(x, c))}</small>` : ''}</div>
            <button class="icone perigo" data-acao="tirar-opcao" data-g="${g.id}" data-classe="${uid}" data-id="${x.id}" aria-label="Remover ${esc(x.nome)}">✕</button>
          </li>`).join('')}</ul>
        ${falta > 0 ? `<button class="botao largo" data-acao="abrir-opcoes" data-g="${g.id}" data-classe="${uid}">+ Escolher ${falta === 1 ? '' : `(faltam ${falta})`}</button>` : ''}
        ${falta < 0 ? `<p class="dica">Você tem ${-falta} a mais do que o nível permite.</p>` : ''}
      </div>`;
  }).join('');
}

function escolherOpcao(id) {
  const { grupo, classeUid } = escolha;
  const c = classePorUid(classeUid);
  const dono = c ? (c.escolhas ||= {}) : (ficha.escolhasRaca ||= {});
  const lista = dono[grupo.id] ||= [];
  const qtd = c ? grupo.qtd(Number(c.nivel) || 0, c) : grupo.qtd(get('nivelTotal'));
  if (lista.includes(id)) return;
  if (qtd === 1) lista.length = 0;
  else if (lista.length >= qtd) return toast(`Você já tem ${qtd}. Remova uma para trocar.`, 'aviso');
  lista.push(id);
  // A ancestralidade muda o tipo de dano e a resistência do sopro já adicionado.
  if (grupo.id === 'ancestral-draconato') {
    const anc = ancestralDraconato();
    for (const a of ficha.ataques.filter((x) => x.origem === 'sopro')) {
      a.nome = `Arma de Sopro (${anc.nome})`;
      a.tipoDano = anc.dano;
      a.resistAtr = anc.resist;
    }
  }
  salvarAgora(ficha);
  render();
  if (lista.length >= qtd) $('#escolha').close();
  else desenharEscolha();
  toast(`${grupo.itens.find((x) => x.id === id)?.nome || 'Opção'} escolhida`, 'sucesso');
}

/** Texto curto das escolhas, para o PDF. */
function textoEscolhas(grupos, c) {
  return grupos.map((g) => {
    const nomes = escolhasDe(g, c?.uid || '').map((id) => g.itens.find((x) => x.id === id)?.nome).filter(Boolean);
    return nomes.length ? `<li><b>${esc(g.nome)}:</b> ${esc(nomes.join(', '))}</li>` : '';
  }).join('');
}

/** Bônus de dano que vem de características (ex.: Alma Radiante, Afinidade Elemental). */
// ---------- estilos de luta (guerreiro, paladino, patrulheiro) ----------

const temEstilo = (id) => ['estilo-guerreiro', 'estilo-paladino', 'estilo-patrulheiro'].some((g) => temEscolha(g, id));
const armaDoAtaque = (a) => (a?.origem?.startsWith('arma:') ? ARMAS.find((w) => w.id === a.origem.slice(5)) : null);
const ataqueDeArmaCorpo = (a) => a && !a.distancia && !a.origem?.startsWith('magia:') && a.origem !== 'sopro';
/** Duelismo: +2 de dano com arma corpo a corpo de uma mão (não vale em armas de duas mãos). */
const usaDuelismo = (a) => temEstilo('duelismo') && !a.semEstilo && ataqueDeArmaCorpo(a) && !armaDoAtaque(a)?.props.includes('2');
/** Armas Grandes: rerrola 1 e 2 no dano de armas de duas mãos ou versáteis. */
const usaArmasGrandes = (a) => temEstilo('armas-grandes') && !a.semEstilo && ataqueDeArmaCorpo(a) && ['2', 'v'].some((x) => armaDoAtaque(a)?.props.includes(x));
const defesaAtiva = () => temEstilo('defesa') && !ficha.semArmadura;

function bonusDanoCaracteristicas(a) {
  if (usaDuelismo(a)) return 2;
  if (!a.origem?.startsWith('magia:')) return 0;
  const c = classePorUid(a.classeUid);
  if (!c) return 0;
  const n = Number(c.nivel) || 0;
  const id = a.origem.slice(6);
  const s = MAGIAS.find((m) => m.id === id);
  const tipo = String(a.tipoDano || '').toLowerCase();
  if (c.classe === 'bruxo' && c.subclasse === 'celestial' && n >= 6 && (tipo === 'radiante' || tipo === 'fogo')) return get('mod', 'car');
  if (c.classe === 'feiticeiro' && c.subclasse === 'draconica' && n >= 6) {
    const anc = ANCESTRAIS.find((x) => x.id === c.escolhas?.['ancestral-feiticeiro']?.[0]);
    if (anc && tipo === anc.dano) return get('mod', 'car');
  }
  if (c.classe === 'mago' && c.subclasse === 'evocacao' && n >= 10 && s?.escola === 'Evocação') return get('mod', 'int');
  if (c.classe === 'clerigo' && ['luz', 'conhecimento'].includes(c.subclasse) && n >= 8 && s?.nivel === 0) return get('mod', 'sab');
  return 0;
}

// ---------- descrição das magias ----------

let descricoesSRD = null;

// Formatação simples das descrições: **negrito**, listas (- ), tabelas (| a | b |) e títulos (#####).
function realcar(t) {
  return esc(t).replace(/\*\*\*(.+?)\*\*\*/g, '<b>$1</b>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
}

function textoRico(linhas) {
  const html = [];
  let i = 0;
  while (i < linhas.length) {
    const l = linhas[i];
    if (l.startsWith('|')) {
      const linhasTab = [];
      while (i < linhas.length && linhas[i].startsWith('|')) linhasTab.push(linhas[i++]);
      const celulas = (x) => x.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const [cab, ...resto] = linhasTab;
      const corpo = resto.filter((x) => !/^\|[\s|:-]+\|$/.test(x));
      html.push(`<div class="im-tabela"><table><thead><tr>${celulas(cab).map((c) => `<th>${realcar(c)}</th>`).join('')}</tr></thead><tbody>${corpo.map((x) => `<tr>${celulas(x).map((c) => `<td>${realcar(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else if (l.startsWith('- ')) {
      const itens = [];
      while (i < linhas.length && linhas[i].startsWith('- ')) itens.push(linhas[i++].slice(2));
      html.push(`<ul>${itens.map((x) => `<li>${realcar(x)}</li>`).join('')}</ul>`);
    } else {
      i++;
      if (!l.trim()) continue;
      const tit = l.match(/^#+\s*(.+)$/);
      html.push(tit ? `<h4>${realcar(tit[1])}</h4>` : `<p>${realcar(l)}</p>`);
    }
  }
  return html.join('');
}

async function abrirInfoMagia(s, minha) {
  const dlg = $('#info-magia');
  const nome = s?.nome || minha?.nome || 'Magia';
  $('#im-titulo').textContent = nome;
  const nivel = s ? (s.nivel === 0 ? `Truque de ${s.escola.toLowerCase()}` : `${s.nivel}º nível, ${s.escola.toLowerCase()}`) : '';
  const meta = s ? [
    ['Tempo', s.tempo], ['Alcance', s.alcance], ['Componentes', s.comp], ['Duração', s.duracao],
  ].filter(([, v]) => v) : [];
  const tags = s ? [s.conc ? 'Concentração' : '', s.ritual ? 'Ritual' : ''].filter(Boolean) : [];
  const d = s && ataqueDeMagia(s.id);
  $('#im-meta').innerHTML = `
    ${nivel ? `<p class="dica">${esc(nivel)}${tags.length ? ` · ${tags.join(' · ')}` : ''}</p>` : ''}
    ${meta.length ? `<dl class="im-dados">${meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
    ${minha?.notas?.trim() ? `<p class="im-notas"><b>Suas notas:</b> ${esc(minha.notas.trim())}</p>` : ''}`;
  const iMinha = minha ? ficha.magia.lista.indexOf(minha) : -1;
  $('#im-acoes').innerHTML = `
    ${iMinha >= 0 && podeConjurar(minha) ? `<button type="button" class="botao destaque" data-acao="conjurar" data-i="${iMinha}">${ic('brilho')} Conjurar</button>` : ''}
    ${d ? `<button type="button" class="botao destaque" data-acao="es-magia-info" data-id="${s.id}" ${ficha.ataques.some((a) => a.origem === `magia:${s.id}`) ? 'disabled' : ''}>${ficha.ataques.some((a) => a.origem === `magia:${s.id}`) ? '✓ Já está nos ataques' : '+ Pôr nos ataques'}</button>` : ''}
    <a class="botao" href="${esc(linkMagia(nome, s?.en || minha?.nomeEn || ''))}" target="_blank" rel="noopener">Buscar em português ↗</a>`;
  const texto = $('#im-texto');
  if (!s || s.livro) {
    texto.innerHTML = `<p class="dica">${s?.livro ? 'Esta magia é do Livro do Jogador e não está no SRD gratuito, então o texto não vem no app.' : 'Magia digitada por você.'} Use o botão de busca para ler a descrição.</p>`;
  } else {
    texto.innerHTML = '<p class="dica">Carregando descrição…</p>';
  }
  if (!dlg.open) dlg.showModal();
  if (!s || s.livro) return;
  try {
    descricoesSRD ||= (await import('./dados/descricoes-pt.js')).DESCRICOES_PT;
    const info = descricoesSRD[s.id];
    if (!info) throw new Error('sem texto');
    texto.innerHTML = `
      ${textoRico(info.d)}
      ${info.h?.length ? `<h3>Em níveis superiores</h3>${textoRico(info.h)}` : ''}
      ${info.m ? `<p class="dica">Material: ${esc(info.m)}</p>` : ''}
      <p class="dica im-fonte">Tradução livre do SRD 5.1 (licença CC-BY-4.0). Os nomes seguem a tradução oficial; o texto pode diferir do livro.</p>`;
  } catch {
    texto.innerHTML = '<p class="dica">Não consegui carregar a descrição. Use o botão de busca.</p>';
  }
}


// ---------- busca na ficha inteira ----------

const CHAVE_BUSCAS = 'ficha-dnd:buscas';
const GRUPOS_BUSCA = ['Ficha', 'Características', 'Magias', 'Combate', 'Itens', 'Diário', 'História', 'Companheiros', 'Guia rápido', 'Magias que você pode aprender'];
let buscaAberta = { termo: '', mais: new Set() };

/** Tira acentos e maiúsculas sem mudar o tamanho do texto (para destacar no lugar certo). */
const semAcento = (t) => [...String(t ?? '')].map((c) => (c.normalize('NFD')[0] || c).toLowerCase());
const textoPuro = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s+/g, ' ').trim(); };

/**
 * Tudo o que dá para procurar no personagem aberto. Cada entrada:
 * { grupo, titulo, campos: [[seletor, texto]], aba, depois? } — o seletor diz aonde ir quando o texto bate ali.
 */
function indiceBusca() {
  const L = [];
  const add = (grupo, titulo, aba, campos, extra = {}) => L.push({ grupo, titulo: String(titulo || ''), aba, campos: campos.filter(([, t]) => String(t ?? '').trim()), ...extra });
  const c = (caminho) => `[data-campo="${caminho}"]`;

  for (const a of ATRIBUTOS) add('Ficha', `Resistência de ${a.nome}`, 'ficha', [[`[data-tipo="resist"][data-arg="${a.id}"]`, comSinal(get('resist', a.id))]]);
  for (const p of PERICIAS) add('Ficha', p.nome, 'pericias', [[`.linha-pericia[data-id="${p.id}"]`, `${comSinal(get('pericia', p.id))} ${nomeAtr(p.atr)}`]]);
  add('Ficha', 'Outras proficiências e idiomas', 'ficha', [[c('proficiencias'), ficha.proficiencias]]);

  const r = racaPorId(ficha.racaId);
  if (r) for (const t of r.tracos) { const k = chaveCarac('raca', r.id, t); add('Características', t, 'caracteristicas', [[`details[data-chave="${CSS.escape(`carac-${k}`)}"]`, ficha.notasCarac[k] || r.nome]]); }
  for (const cl of ficha.classes) {
    const sub = subclasseDe(cl);
    for (const [, nome, ehSub] of listaCaracteristicas(cl)) {
      const k = chaveCarac(ehSub ? 'sub' : 'classe', cl.classe, ehSub ? sub.id : '', nome);
      add('Características', nome, 'caracteristicas', [[`details[data-chave="${CSS.escape(`carac-${k}`)}"]`, ficha.notasCarac[k] || nomeClasse(cl)]]);
    }
  }
  ficha.caracteristicas.forEach((x, i) => add('Características', x.nome || 'Característica', 'caracteristicas', [[c(`caracteristicas.${i}.nome`), x.nome], [c(`caracteristicas.${i}.descricao`), x.descricao]]));

  ficha.magia.lista.forEach((m, i) => {
    if (!(m.nome || '').trim()) return;
    const sv = srdDaMagia(m);
    const desc = sv && descricoesSRD?.[sv.id];
    add('Magias', m.nome, 'magias', [[c(`magia.lista.${i}.nome`), m.nome], [c(`magia.lista.${i}.notas`), m.notas], [c(`magia.lista.${i}.nome`), desc ? textoPuro(textoRico([...desc.d, ...(desc.h || [])])) : '']],
      { depois: () => abrirInfoMagia(sv, m) });
  });

  ficha.ataques.forEach((a, i) => add('Combate', a.nome || 'Ataque', 'combate', [[c(`ataques.${i}.nome`), `${a.nome} ${get('dano', a.uid)}`], [c(`ataques.${i}.descricao`), a.descricao]]));
  ficha.recursos.forEach((x, i) => add('Combate', x.nome || 'Recurso', 'combate', [[c(`recursos.${i}.nome`), x.nome], [c(`recursos.${i}.descricao`), x.descricao]]));
  for (const ef of ficha.efeitos || []) add('Combate', `Efeito: ${ef.nome}`, 'combate', [['.efeitos-cartao', resumoEfeito(catEfeito(ef)).join(', ') || ef.nome]]);
  ficha.inventario.forEach((it, i) => add('Itens', it.nome || 'Item', 'itens', [[c(`inventario.${i}.nome`), it.nome], [c(`inventario.${i}.descricao`), it.descricao]]));

  const d = ficha.diario;
  add('Diário', 'Campanha', 'diario', [[c('diario.campanha'), d.campanha], [c('diario.mestre'), d.mestre]]);
  add('Diário', 'Anotações gerais', 'diario', [[c('notas'), ficha.notas]]);
  d.sessoes.forEach((x, i) => add('Diário', x.titulo || `Sessão ${dataCurta(x.data) || i + 1}`, 'diario', [[c(`diario.sessoes.${i}.titulo`), x.titulo], [c(`diario.sessoes.${i}.resumo`), x.resumo], [c(`diario.sessoes.${i}.loot`), x.loot]]));
  d.missoes.forEach((x, i) => add('Diário', x.titulo || 'Missão', 'diario', [[c(`diario.missoes.${i}.titulo`), x.titulo], [c(`diario.missoes.${i}.quem`), x.quem], [c(`diario.missoes.${i}.notas`), x.notas]]));
  d.npcs.forEach((x, i) => add('Diário', x.nome || 'NPC', 'diario', [[c(`diario.npcs.${i}.nome`), x.nome], [c(`diario.npcs.${i}.papel`), x.papel], [c(`diario.npcs.${i}.local`), x.local], [c(`diario.npcs.${i}.notas`), x.notas]]));

  const h = ficha.historia;
  for (const [k, rot] of [['aparencia', 'Aparência'], ['personalidade', 'Traços de personalidade'], ['ideais', 'Ideais'], ['vinculos', 'Vínculos'], ['defeitos', 'Defeitos'], ['historia', 'História do personagem'], ['aliados', 'Aliados e organizações'], ['tesouros', 'Tesouros']]) {
    add('História', rot, 'historia', [[c(`historia.${k}`), h[k]]]);
  }
  add('História', 'Antecedente e alinhamento', 'ficha', [[c('antecedente'), ficha.antecedente], [c('alinhamento'), ficha.alinhamento]]);

  ficha.companheiros.forEach((x, i) => add('Companheiros', x.nome || 'Companheiro', 'companheiros', [[c(`companheiros.${i}.nome`), `${x.nome} ${x.acoes.map((a) => a.n).join(' ')}`], [c(`companheiros.${i}.notas`), x.notas]]));

  for (const [id, titulo, html] of SECOES_GUIA) add('Guia rápido', titulo, 'guia', [[`details[data-chave="guia-${id}"]`, textoPuro(html)]]);

  const minhas = new Set(ficha.magia.lista.map((m) => m.srd).filter(Boolean));
  for (const sv of MAGIAS) {
    if (minhas.has(sv.id)) continue;
    const desc = descricoesSRD?.[sv.id];
    add('Magias que você pode aprender', sv.nome, '', [['', `${sv.nivel ? `${sv.nivel}º nível` : 'Truque'} ${sv.escola} ${desc ? textoPuro(textoRico(desc.d)) : ''}`]], { depois: () => abrirInfoMagia(sv, null), alt: [sv.en, ...(Array.isArray(sv.alt) ? sv.alt : [sv.alt])].filter(Boolean).join(' ') });
  }
  return L;
}

/** Procura todos os termos; título vale mais que o texto. Devolve os resultados com o trecho para mostrar. */
function procurar(termo) {
  const termos = semAcento(termo.trim()).join('').split(/\s+/).filter((t) => t.length > 0);
  if (!termos.length) return [];
  const res = [];
  for (const e of indiceBusca()) {
    const tit = semAcento(`${e.titulo} ${e.alt || ''}`).join('');
    const textos = e.campos.map(([, t]) => semAcento(t).join(''));
    const tudo = `${tit} ${textos.join(' ')}`;
    if (!termos.every((t) => tudo.includes(t))) continue;
    let pontos = termos.filter((t) => tit.includes(t)).length * 10;
    if (tit.startsWith(termos[0])) pontos += 5;
    const k = textos.findIndex((t) => termos.some((x) => t.includes(x)));
    res.push({ e, pontos, campo: k >= 0 ? k : 0, trecho: k >= 0 ? trechoBusca(e.campos[k][1], termos) : '' });
  }
  return res.sort((a, b) => b.pontos - a.pontos);
}

/** Até ~110 caracteres em volta do primeiro termo achado, com os termos marcados. */
function trechoBusca(texto, termos) {
  const chars = [...String(texto).replace(/\s+/g, ' ')];
  const norm = semAcento(chars.join(''));
  const n = norm.join('');
  const pos = Math.min(...termos.map((t) => { const p = n.indexOf(t); return p < 0 ? Infinity : p; }));
  if (!Number.isFinite(pos)) return esc(chars.slice(0, 110).join(''));
  const ini = Math.max(0, pos - 40);
  const fim = Math.min(chars.length, ini + 110);
  const marcado = new Array(chars.length).fill(false);
  for (const t of termos) {
    let p = n.indexOf(t);
    while (p >= 0) { for (let j = p; j < p + t.length; j++) marcado[j] = true; p = n.indexOf(t, p + t.length); }
  }
  let html = ini > 0 ? '…' : '';
  let dentro = false;
  for (let j = ini; j < fim; j++) {
    if (marcado[j] && !dentro) { html += '<mark>'; dentro = true; }
    if (!marcado[j] && dentro) { html += '</mark>'; dentro = false; }
    html += esc(chars[j]);
  }
  if (dentro) html += '</mark>';
  return html + (fim < chars.length ? '…' : '');
}

let resultadosBusca = [];
function desenharBusca() {
  const termo = buscaAberta.termo;
  const caixa = $('#bs-resultados');
  if (!termo.trim()) {
    const recentes = (() => { try { return JSON.parse(localStorage.getItem(CHAVE_BUSCAS)) || []; } catch { return []; } })();
    caixa.innerHTML = recentes.length
      ? `<p class="dica">Buscas recentes</p><div class="tags">${recentes.map((t) => `<button type="button" class="tag todas" data-acao="bs-recente" data-termo="${esc(t)}">${esc(t)}</button>`).join('')}</div>`
      : '<p class="dica">Procure em tudo o que está no personagem: perícias, magias, itens, diário, NPCs, história e suas anotações. Sem acento também acha.</p>';
    return;
  }
  resultadosBusca = procurar(termo);
  if (!resultadosBusca.length) {
    caixa.innerHTML = `<p class="dica">Nada com “${esc(termo)}” neste personagem.</p>`;
    return;
  }
  caixa.innerHTML = GRUPOS_BUSCA.map((g) => {
    const doGrupo = resultadosBusca.map((r, k) => ({ r, k })).filter(({ r }) => r.e.grupo === g);
    if (!doGrupo.length) return '';
    const todos = buscaAberta.mais.has(g);
    const mostra = todos ? doGrupo : doGrupo.slice(0, 5);
    return `
      <section class="bs-grupo ${g === 'Magias que você pode aprender' ? 'bs-fora' : ''}">
        <h3>${esc(g)} <small>${doGrupo.length}</small></h3>
        <ul>${mostra.map(({ r, k }) => `
          <li><button type="button" class="bs-item" data-acao="bs-ir" data-k="${k}">
            <b>${trechoBusca(r.e.titulo, semAcento(termo).join('').split(/\s+/).filter(Boolean))}</b>
            ${r.trecho && semAcento(r.e.campos[r.campo]?.[1]).join('') !== semAcento(r.e.titulo).join('') ? `<span>${r.trecho}</span>` : ''}
          </button></li>`).join('')}</ul>
        ${doGrupo.length > 5 && !todos ? `<button type="button" class="link" data-acao="bs-mais" data-g="${esc(g)}">Ver mais ${doGrupo.length - 5}</button>` : ''}
      </section>`;
  }).join('');
}

async function abrirBusca() {
  const dlg = $('#busca');
  buscaAberta = { termo: '', mais: new Set() };
  $('#bs-texto').value = '';
  desenharBusca();
  ajustarBuscaAoTeclado();
  if (!dlg.open) dlg.showModal();
  // No iPhone, focar durante a animação de entrada faz o Safari rolar a tela para o lugar
  // onde o campo estava no meio do caminho, e a busca some. Foca só depois que ela parou.
  setTimeout(() => { if (dlg.open) $('#bs-texto').focus({ preventScroll: true }); }, 300);
  if (!descricoesSRD) {
    try {
      descricoesSRD = (await import('./dados/descricoes-pt.js')).DESCRICOES_PT;
      if (buscaAberta.termo) desenharBusca();
    } catch { /* sem as descrições, procura só nos nomes */ }
  }
}

/** A busca fica logo acima do teclado e encolhe para a parte da tela que ele deixa livre. */
function ajustarBuscaAoTeclado() {
  const vv = window.visualViewport;
  const dlg = $('#busca');
  if (!vv || !dlg) return;
  dlg.style.setProperty('--vv-altura', `${Math.round(vv.height)}px`);
  // Parte de baixo da tela coberta pelo teclado (no iPhone a página não encolhe sozinha).
  dlg.style.setProperty('--vv-baixo', `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`);
}
window.visualViewport?.addEventListener('resize', ajustarBuscaAoTeclado);
window.visualViewport?.addEventListener('scroll', ajustarBuscaAoTeclado);

function guardarBusca(termo) {
  try {
    const lista = [termo, ...(JSON.parse(localStorage.getItem(CHAVE_BUSCAS)) || []).filter((t) => t !== termo)].slice(0, 5);
    localStorage.setItem(CHAVE_BUSCAS, JSON.stringify(lista));
  } catch { /* sem espaço */ }
}

/** Vai até o resultado: troca de aba, abre a caixa onde ele está, rola até lá e pisca. */
function irParaResultado(r) {
  guardarBusca(buscaAberta.termo.trim());
  const dlg = $('#busca');
  // Espera a folha fechar de vez: com ela aberta a página não rola.
  if (dlg.open) { dlg.addEventListener('close', () => irParaResultado2(r), { once: true }); dlg.close(); return; }
  irParaResultado2(r);
}
function irParaResultado2(r) {
  const { e } = r;
  if (!e.aba) return e.depois?.();
  irPara(e.aba);
  const sel = e.campos[r.campo]?.[0] || e.campos[0]?.[0];
  const el = sel && $(sel, $('#conteudo'));
  if (el) {
    const cartao = el.closest('section.recolhido');
    if (cartao) alternarCartao(cartao, true);
    for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    if (el.tagName === 'DETAILS') el.open = true;
    if (el.tagName === 'TEXTAREA') ajustarAltura(el);
    // Depois do fechamento da folha e da troca de aba, que voltam a página para o topo.
    setTimeout(() => {
      el.scrollIntoView({ block: 'center' });
      destacar(el.closest('li, .carac, .cartao') || el, 'anim-busca');
    }, 80);
  }
  if (e.depois) setTimeout(e.depois, el ? 450 : 0);
}

// ---------- modo mesa: o essencial da sessão numa tela ----------


function abaMesa() {
  const pv = ficha.pv;
  const pct = pv.max > 0 ? Math.max(0, Math.min(100, Math.round((pv.atual / pv.max) * 100))) : 0;
  const estadoPV = pv.atual <= 0 ? 'critico' : pct <= 25 ? 'critico' : pct <= 50 ? 'baixo' : '';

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
    <div class="mesa-num"><b data-calc="cdMagia:${c.uid}"></b><small>CD${nomes}</small></div>
    <div class="mesa-num"><b data-calc="ataqueMagia:${c.uid}"></b><small>Ataque mágico${gruposConj.length > 1 ? nomes : ''}</small></div>`;
  }).join('');

  const ativas = CONDICOES.filter((c) => ficha.condicoes.includes(c.id));
  const estado = [
    ficha.concentracao ? `<span class="tag todas mesa-conc">Concentrado: ${esc(ficha.concentracao)} <button class="link" data-acao="fim-concentracao" aria-label="Encerrar concentração">✕</button></span>` : '',
    ...ativas.map((c) => `<button class="tag todas" data-acao="regra-condicao" data-id="${c.id}" title="${esc(c.efeito)}">${esc(c.nome)}</button>`),
    ficha.exaustao ? `<span class="tag todas">Exaustão ${ficha.exaustao}</span>` : '',
  ].filter(Boolean).join('');

  // Espaços de magia e de pacto
  const linhasEspacos = Array.from({ length: 9 }, (_, i) => ({ total: calc.espaco(i), i })).filter((e) => e.total > 0)
    .map(({ total, i }) => {
      const usados = Math.min(ficha.magia.espacos[i].usados, total);
      return `<li><span class="nivel">${i + 1}º</span><span class="pips">${pipsEspacos(total, usados, 'espaco', `data-nivel="${i}"`, `Espaço de ${i + 1}º nível`)}</span><span class="restam">${total - usados}</span></li>`;
    });
  const pacto = calc.pacto();
  if (pacto.total > 0) {
    const usados = Math.min(ficha.magia.pactoUsados, pacto.total);
    linhasEspacos.push(`<li><span class="nivel">P${pacto.circulo || ''}</span><span class="pips">${pipsEspacos(pacto.total, usados, 'pacto', '', 'Espaço de pacto')}</span><span class="restam">${pacto.total - usados}</span></li>`);
  }

  const recursos = ficha.recursos.map((r, i) => `
    <li class="mesa-recurso"><span>${esc(r.nome || 'Recurso')}</span>${controleRecurso(r, i)}</li>`).join('');

  const ataques = ficha.ataques.map((a) => `
    <li class="mesa-ataque">
      <div class="mesa-ataque-nome"><b>${esc(a.nome || 'Ataque')}</b>
        <small>${a.modo === 'resist' ? `CD <span data-calc="cdAtaque:${a.uid}"></span> ${esc(nomeAtr(a.resistAtr))}` : a.modo === 'auto' ? 'Acerta sempre' : `<span data-calc="acerto:${a.uid}"></span>`} · <span data-calc="dano:${a.uid}"></span></small></div>
      <div class="mesa-ataque-botoes">
        ${a.modo === 'resist' || a.modo === 'auto' ? '' : `<button class="botao pequeno" data-acao="rolar-ataque" data-uid="${a.uid}">${ic('dado')} Ataque</button>`}
        <button class="botao pequeno" data-acao="rolar-dano" data-uid="${a.uid}">${ic('dado')} Dano</button>
      </div>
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

  return `
    ${secaoMorte()}
    ${avisoCaido()}
    <section class="cartao mesa-pv ${estadoPV}">
      <div class="mesa-pv-topo">
        <div class="pv-placar"><span class="pv-atual">${pv.atual}</span><span class="pv-max">/ ${pv.max}</span>
          ${pv.temp > 0 ? `<span class="pv-temp">+${pv.temp} temp.</span>` : ''}</div>
      </div>
      <div class="mesa-barra"><span style="width:${pct}%"></span></div>
      <div class="pv-acoes">
        <button class="botao perigo" data-acao="dano">− Dano</button>
        <input id="pv-qtd" type="number" inputmode="numeric" min="0" placeholder="1" aria-label="Quantidade">
        <button class="botao sucesso" data-acao="cura">+ Cura</button>
      </div>
    </section>

    <section class="cartao">
      <div class="mesa-nums">
        <div class="mesa-num ${caEfetiva() !== caBase() ? 'com-efeito' : ''}"><b>${caEfetiva()}</b><small>CA</small></div>
        <button class="mesa-num" data-acao="rolar" data-tipo="iniciativa"><b>${esc(formatar('iniciativa', get('iniciativa')))}</b><small>Iniciativa ${ic('dado')}</small></button>
        <div class="mesa-num ${deslocEfetivo() !== ficha.deslocamento ? 'com-efeito' : ''}"><b>${esc(deslocEfetivo())}</b><small>Deslocamento</small></div>
        <div class="mesa-num"><b data-calc="prof"></b><small>Proficiência</small></div>
        <div class="mesa-num"><b data-calc="passiva"></b><small>Percepção passiva</small></div>
        <div class="mesa-num"><b>${esc(ficha.inspiracao)}</b><small>Inspiração</small></div>
        ${cds}
      </div>
      ${chipsCA()}
      ${estado ? `<div class="tags mesa-estado">${estado}</div>` : ''}
    </section>

    ${cartaoEfeitos(true)}

    ${ataques ? `<section class="cartao"><h2>Ataques</h2><ul class="mesa-ataques">${ataques}</ul></section>` : ''}

    ${linhasEspacos.length ? `<section class="cartao"><h2>Espaços de magia</h2><ul class="lista-espacos">${linhasEspacos.join('')}</ul></section>` : ''}

    ${recursos ? `<section class="cartao"><h2>Recursos</h2><ul class="mesa-recursos">${recursos}</ul></section>` : ''}

    ${listaMagias || ocultasProntas ? `<section class="cartao"><h2>Magias prontas</h2>${listaMagias ? `<ul class="mesa-magias">${listaMagias}</ul><p class="dica abaixo">Toque no nome para ver a descrição e em ${ic('brilho')} para conjurar.</p>` : ''}${ocultasProntas ? `<p class="dica abaixo">${ocultasProntas} magia${ocultasProntas > 1 ? 's estão ocultas' : ' está oculta'} na aba Magias e não aparece${ocultasProntas > 1 ? 'm' : ''} aqui. <button class="link" data-acao="mostrar-ocultas">Mostrar todas</button></p>` : ''}</section>` : ''}

    <section class="cartao">
      <div class="botoes">
        <button class="botao" data-acao="descanso-curto">Descanso curto</button>
        <button class="botao destaque" data-acao="descanso-longo">Descanso longo</button>
      </div>
    </section>`;
}

// ---------- assistente para subir de nível ----------

let subida = null; // { uid, modo: 'media' | 'rolar' | 'manual', rolado, manual }

/** Foto dos números que mudam com o nível, para comparar antes e depois. */
function fotoNivel(c) {
  return {
    prof: get('prof'),
    espacos: Array.from({ length: 9 }, (_, i) => calc.espaco(i)),
    pacto: calc.pacto(),
    truque: degrauTruque(),
    recursos: ficha.recursos.map((r) => maxRecurso(r)),
    grupos: Object.fromEntries(gruposDaClasse(c).map((g) => [g.id, g.qtd(Number(c.nivel) || 0, c)])),
    circulo: c.conj !== 'nenhuma' ? circuloMaximo(c) : 0,
  };
}

function nivelSubclasse(classe) {
  const lista = SUBCLASSES[classe];
  if (!lista?.length) return 0;
  return Math.min(...lista[0].caracteristicas.map(([n]) => n));
}

function dadoVidaFaces(c) {
  return Number(String(c.dv || 'd8').replace(/\D/g, '')) || 8;
}

/** PV extras por nível vindos da raça ou da subclasse. */
function pvExtraPorNivel(c) {
  const extras = [];
  if (ficha.racaId === 'anao-colina') extras.push(['Tenacidade Anã', 1]);
  if (c.classe === 'feiticeiro' && c.subclasse === 'draconica') extras.push(['Resiliência Dracônica', 1]);
  return extras;
}

function ganhoPV(c) {
  const faces = dadoVidaFaces(c);
  const con = get('mod', 'con');
  const extra = pvExtraPorNivel(c).reduce((s, [, v]) => s + v, 0);
  let base = null;
  if (subida.modo === 'media') base = Math.floor(faces / 2) + 1;
  else if (subida.modo === 'rolar') base = subida.rolado;
  else base = subida.manual === '' ? null : Math.floor(Number(subida.manual)) || 0;
  if (base === null) return null;
  return subida.modo === 'manual' ? Math.max(0, base) : Math.max(1, base + con + extra);
}

function abrirSubida(uid) {
  const c = classePorUid(uid) || ficha.classes[0];
  if (!c) return toast('Adicione uma classe primeiro.', 'aviso');
  subida = { uid: c.uid, modo: 'media', rolado: null, manual: '' };
  desenharSubida();
  $('#nivel').returnValue = '';
  $('#nivel').showModal();
}

function desenharSubida() {
  const c = classePorUid(subida.uid);
  const nivel = Number(c.nivel) || 0;
  const corpo = $('#nv-corpo');
  if (nivel >= 20) {
    corpo.innerHTML = `<p class="dica">${esc(nomeClasse(c))} já está no nível 20.</p>`;
    $('#nv-confirmar').disabled = true;
    return;
  }
  const antes = fotoNivel(c);
  c.nivel = nivel + 1;
  const depois = fotoNivel(c);
  const novas = listaCaracteristicas(c).filter(([n]) => n === nivel + 1);
  c.nivel = nivel;

  const novidades = [];
  if (depois.prof !== antes.prof) novidades.push(`Bônus de proficiência vai para <b>+${depois.prof}</b>.`);
  const sub = subclasseDe(c);
  const nSub = nivelSubclasse(c.classe);
  if (!sub && nSub && nivel + 1 >= nSub && c.subclasse !== 'outra') novidades.push(`Escolha sua subclasse (${esc(TERMO_SUBCLASSE[c.classe] || 'subclasse')}) no cartão da classe.`);
  if (depois.circulo > antes.circulo) novidades.push(`Agora conjura magias de <b>${depois.circulo}º nível</b>.`);
  const espacos = depois.espacos.map((v, i) => (v > antes.espacos[i] ? `${v - antes.espacos[i]} de ${i + 1}º` : '')).filter(Boolean);
  if (espacos.length) novidades.push(`Espaços de magia novos: ${espacos.join(', ')}.`);
  if (depois.pacto.total > antes.pacto.total) novidades.push(`Espaços de pacto: <b>${depois.pacto.total}</b>.`);
  if (depois.pacto.circulo > antes.pacto.circulo) novidades.push(`Espaços de pacto sobem para o <b>${depois.pacto.circulo}º círculo</b>.`);
  if (depois.truque > antes.truque) novidades.push('Seus truques de dano ganham mais um dado.');
  ficha.recursos.forEach((r, i) => {
    if (depois.recursos[i] !== antes.recursos[i]) novidades.push(`${esc(r.nome)}: ${antes.recursos[i]} → <b>${depois.recursos[i]}</b>.`);
  });
  for (const [id, q] of Object.entries(depois.grupos)) {
    const g = grupoPorId(id);
    const a = antes.grupos[id] || 0;
    if (q > a) novidades.push(`${esc(g.nome)}: ${q - a === 1 ? 'mais uma escolha' : `mais ${q - a} escolhas`} (aba Características).`);
  }
  if (CLASSES_SEM_PREPARO.has(c.classe) || ['mago'].includes(c.classe)) {
    if (depois.circulo || antes.circulo) novidades.push(c.classe === 'mago' ? 'Adicione duas magias novas ao grimório.' : 'Veja se aprende uma magia nova (tabela da classe).');
  }

  const faces = dadoVidaFaces(c);
  const con = get('mod', 'con');
  const extras = pvExtraPorNivel(c);
  const textoExtras = extras.map(([n, v]) => ` + ${v} (${n})`).join('');
  const ganho = ganhoPV(c);

  const opcoesClasse = ficha.classes.length > 1 ? `
    <div class="tags nv-classes">${ficha.classes.map((x) => `<button type="button" class="tag todas" data-acao="nv-classe" data-uid="${x.uid}" aria-pressed="${x.uid === c.uid}">${esc(nomeClasse(x))} ${esc(x.nivel)}</button>`).join('')}</div>` : '';

  corpo.innerHTML = `
    ${opcoesClasse}
    <p class="nv-titulo">${esc(nomeClasse(c))} <b>${nivel}</b> → <b>${nivel + 1}</b> <small>(nível total ${get('nivelTotal') + 1})</small></p>

    <h3>Pontos de vida</h3>
    <div class="tags nv-modos">
      <button type="button" class="tag todas" data-acao="nv-modo" data-modo="media" aria-pressed="${subida.modo === 'media'}">Média (${Math.floor(faces / 2) + 1})</button>
      <button type="button" class="tag todas" data-acao="nv-modo" data-modo="rolar" aria-pressed="${subida.modo === 'rolar'}">Rolar 1d${faces}</button>
      <button type="button" class="tag todas" data-acao="nv-modo" data-modo="manual" aria-pressed="${subida.modo === 'manual'}">Digitar</button>
    </div>
    ${subida.modo === 'rolar' ? `<button type="button" class="botao largo" data-acao="nv-rolar">${subida.rolado ? `${ic('dado')} Saiu ${subida.rolado}. Rolar de novo` : `${ic('dado')} Rolar 1d${faces}`}</button>` : ''}
    ${subida.modo === 'manual' ? `<label class="campo"><span>PV ganhos neste nível (total, já com CON)</span><input id="nv-manual" type="number" inputmode="numeric" min="0" value="${esc(subida.manual)}"></label>` : ''}
    <p class="nv-pv">${ganho === null ? 'Role ou digite os PV.' : subida.modo === 'manual'
      ? `+<b>${ganho}</b> PV → máximo <b>${ficha.pv.max + ganho}</b>`
      : `${subida.modo === 'media' ? Math.floor(faces / 2) + 1 : subida.rolado} ${con < 0 ? `− ${-con}` : `+ ${con}`} (CON)${textoExtras} = <b>+${ganho}</b> PV → máximo <b>${ficha.pv.max + ganho}</b>`}</p>

    <h3>O que você ganha</h3>
    ${novas.length ? `<ul class="lista-caracteristicas">${novas.map(([n, nome, ehSub]) => `<li class="${ehSub ? 'da-sub' : ''}"><small>${n}</small>${esc(nome)}</li>`).join('')}</ul>` : '<p class="dica">Nenhuma característica nova da classe neste nível.</p>'}
    ${novidades.length ? `<ul class="nv-novidades">${novidades.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}`;
  $('#nv-confirmar').disabled = ganho === null;
}

function confirmarSubida() {
  const c = classePorUid(subida.uid);
  const ganho = ganhoPV(c);
  if (ganho === null) return;
  const copia = structuredClone(ficha);
  c.nivel = (Number(c.nivel) || 0) + 1;
  ficha.pv.max = (Number(ficha.pv.max) || 0) + ganho;
  const pvAntesNivel = Number(ficha.pv.atual) || 0;
  ficha.pv.atual = pvAntesNivel + ganho;
  ajustarQueda(pvAntesNivel);
  salvarAgora(ficha);
  render();
  $('#nivel').close();
  toast(`${nomeClasse(c)} nível ${c.nivel}! +${ganho} PV`, 'sucesso', {
    acao: { texto: 'Desfazer', aoClicar: () => { ficha = copia; salvarAgora(ficha); render(); } },
  });
}

// ---------- início ----------

document.addEventListener('input', aoEditar);
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'arquivo-importar') return aoEscolherArquivo(ev);
  if (ev.target.id === 'arquivo-foto') return aoEscolherFoto(ev);
  if (ev.target.id === 'cp-diario') return gerarCompartilhamento();
  if (ev.target.id === 'pref-anim' || ev.target.id === 'pref-vibrar') {
    salvarPrefDados({ ...prefDados(), [ev.target.id === 'pref-anim' ? 'anim' : 'vibrar']: ev.target.checked });
    if (ev.target.id === 'pref-vibrar' && ev.target.checked) vibrar(30);
    return;
  }
  if (ev.target.id === 'tema-cor-livre') {
    window.FichaTema.salvar({ ...window.FichaTema.ler(), cor: ev.target.value });
    return render();
  }
  aoEditar(ev);
});
document.addEventListener('click', aoClicar);
window.addEventListener('ficha-erro', (ev) => toast(ev.detail, 'erro', { duracao: 6000 }));
document.addEventListener('keydown', (ev) => {
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('span[role="button"]')) {
    ev.preventDefault();
    ev.target.click();
  }
});
$('#editor').addEventListener('submit', (ev) => {
  ev.preventDefault();
  fecharEditor(ev.submitter?.value || 'salvar');
});
$('#editor').addEventListener('cancel', () => fecharEditor('cancelar'));
$('#seletor').addEventListener('close', () => render());
$('#descanso').addEventListener('submit', (ev) => {
  if (ev.submitter?.value === 'ok') concluirDescansoCurto();
});
$('#nivel').addEventListener('input', (ev) => {
  if (ev.target.id !== 'nv-manual') return;
  subida.manual = ev.target.value;
  const c = classePorUid(subida.uid);
  const g = ganhoPV(c);
  $('.nv-pv').innerHTML = g === null ? 'Role ou digite os PV.' : `+<b>${g}</b> PV → máximo <b>${ficha.pv.max + g}</b>`;
  $('#nv-confirmar').disabled = g === null;
});
$('#nivel').addEventListener('close', () => {
  if ($('#nivel').returnValue === 'ok') confirmarSubida();
});
let tempoBusca = 0;
document.addEventListener('keydown', (ev) => {
  if (ev.key !== '/' || ev.ctrlKey || ev.metaKey) return;
  const t = ev.target;
  if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || document.querySelector('dialog[open]')) return;
  ev.preventDefault();
  abrirBusca();
});
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'bs-texto') {
    buscaAberta.termo = ev.target.value;
    buscaAberta.mais.clear();
    clearTimeout(tempoBusca);
    tempoBusca = setTimeout(desenharBusca, 120);
  }
  if (ev.target.id === 'busca-npc') filtrarNPCs(ev.target.value);
  if (ev.target.tagName === 'TEXTAREA') ajustarAltura(ev.target);
});
// Texto colado com espaço duro (comum ao copiar de sites e notas) vira espaço normal.
document.addEventListener('paste', (ev) => {
  const el = ev.target;
  if (!(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement)) return;
  const t = ev.clipboardData?.getData('text/plain');
  if (!t || !/[\u00a0\u2007\u202f]/.test(t)) return;
  ev.preventDefault();
  document.execCommand('insertText', false, t.replace(/[\u00a0\u2007\u202f]/g, ' '));
});
// Ao abrir um <details>, as caixas de dentro ganham a altura certa.
document.addEventListener('toggle', (ev) => {
  if (ev.target.open) for (const t of $$('textarea', ev.target)) ajustarAltura(t);
}, true);
$('#es-busca').addEventListener('input', (ev) => {
  escolha.busca = ev.target.value;
  desenharEscolha();
});
$('#sel-busca').addEventListener('input', (ev) => {
  seletor.busca = ev.target.value;
  desenharSeletor();
});
$('#ed-valor').addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') {
    ev.preventDefault();
    fecharEditor('salvar');
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') salvarAgora(ficha);
});
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  eventoInstalar = e;
  const botao = $('#botao-instalar');
  if (botao) botao.hidden = false;
});

// iPhone: depois que o teclado fecha, o Safari às vezes deixa a tela deslocada e a barra inferior
// ganha um espaço extra embaixo. Rolar para a mesma posição força o Safari a recalcular a tela.
document.addEventListener('focusout', () => {
  setTimeout(() => {
    const el = document.activeElement;
    if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
    window.scrollTo(window.scrollX, window.scrollY);
  }, 100);
});

// ---------- atualização do app ----------
// O service worker busca os arquivos sempre na rede (sem o cache do navegador) quando há internet.
// Quando uma versão nova é instalada, aparece um aviso para recarregar.
function avisarNovaVersao() {
  if ($('#aviso-versao')) return;
  const aviso = document.createElement('button');
  aviso.id = 'aviso-versao';
  aviso.className = 'aviso-versao';
  aviso.textContent = 'Nova versão disponível. Toque para atualizar.';
  aviso.addEventListener('click', () => {
    salvarAgora(ficha);
    location.reload();
  });
  document.body.appendChild(aviso);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const tinhaControlador = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      // Procura atualização ao voltar para o app (no celular ele fica aberto em segundo plano).
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    })
    .catch((e) => console.warn('SW falhou', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (tinhaControlador) avisarNovaVersao();
  });
}
pedirArmazenamentoPersistente();
if (!ABAS[abaAtual] || !grupoDaAba(abaAtual)) abaAtual = 'ficha';
// ---------- janelas (folhas) descem ao fechar ----------
// O navegador fecha o <dialog> na hora; aqui ele desce animado e só então fecha de verdade.
const fecharNativo = HTMLDialogElement.prototype.close;
const abrirNativo = HTMLDialogElement.prototype.showModal;
const DURACAO_FECHAR = 200;
HTMLDialogElement.prototype.close = function fecharAnimado(valor) {
  if (!this.open) return;
  const semAnimacao = !this.classList.contains('folha') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (semAnimacao) return fecharNativo.call(this, valor);
  if (this._fechando) return;
  this.classList.add('fechando');
  this._fechando = setTimeout(() => {
    this._fechando = null;
    this.classList.remove('fechando');
    fecharNativo.call(this, valor);
  }, DURACAO_FECHAR);
};
HTMLDialogElement.prototype.showModal = function abrirAnimado() {
  if (this._fechando) {
    // Reaberta enquanto descia: cancela o fechamento e sobe de novo.
    clearTimeout(this._fechando);
    this._fechando = null;
    this.classList.remove('fechando');
    return;
  }
  // Guarda onde a página estava: no iPhone o teclado de um campo da janela rola a página por baixo.
  if (!document.querySelector('dialog[open]')) rolagemAntesDaJanela = window.scrollY;
  return abrirNativo.call(this);
};
// Ao fechar a última janela, a página volta para onde estava antes de abrir.
let rolagemAntesDaJanela = null;
document.addEventListener('close', (ev) => {
  if (!(ev.target instanceof HTMLDialogElement) || rolagemAntesDaJanela === null) return;
  if (document.querySelector('dialog[open]')) return;
  const y = rolagemAntesDaJanela;
  rolagemAntesDaJanela = null;
  if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);
}, true);
// Botões de formulário method="dialog" e a tecla Esc também passam pela animação.
document.addEventListener('submit', (ev) => {
  const form = ev.target;
  const dlg = form.closest?.('dialog.folha');
  if (ev.defaultPrevented || !dlg || form.getAttribute('method') !== 'dialog') return;
  ev.preventDefault();
  dlg.close(ev.submitter?.value ?? '');
});
document.addEventListener('cancel', (ev) => {
  const dlg = ev.target;
  if (ev.defaultPrevented || !dlg.matches?.('dialog.folha')) return;
  ev.preventDefault();
  dlg.close('');
}, true);

// As sub-abas grudam logo abaixo do topo; a altura do topo muda com a área segura do aparelho.
const medirTopo = () => document.documentElement.style.setProperty('--topo-h', `${$('.topo').offsetHeight}px`);
window.addEventListener('resize', medirTopo);
medirTopo();

// No fim da página o botão de dados some, para não cobrir o último card.
// Os botões flutuantes saem do caminho: somem ao rolar para baixo e no fim da página,
// e voltam assim que a pessoa rola para cima.
let rolagemAnterior = window.scrollY;
let fabsEscondidos = false;
const fabNoFim = () => {
  const y = window.scrollY;
  const fim = window.innerHeight + y >= document.documentElement.scrollHeight - 48;
  const rola = document.documentElement.scrollHeight > window.innerHeight + 4;
  if (y > rolagemAnterior + 6 && y > 80) fabsEscondidos = true;
  else if (y < rolagemAnterior - 6 || y <= 80) fabsEscondidos = false;
  if (Math.abs(y - rolagemAnterior) > 6) rolagemAnterior = y;
  const esconder = (fim && rola) || fabsEscondidos;
  $('#chip-dados')?.classList.toggle('no-fim', esconder);
  $('#chip-busca')?.classList.toggle('no-fim', esconder);
  $('#chip-nota')?.classList.toggle('no-fim', esconder);
};
window.addEventListener('scroll', fabNoFim, { passive: true });
document.addEventListener('click', (ev) => {
  const bt = ev.target.closest('.ver-mais');
  const p = bt?.previousElementSibling;
  if (!p?.classList.contains('desc-ataque')) return;
  const abrir = !p.classList.contains('aberta');
  p.classList.toggle('aberta', abrir);
  bt.textContent = abrir ? 'ver menos' : 'ver mais';
  if (abrir) descAbertas.add(p.textContent); else descAbertas.delete(p.textContent);
});
// Anima o conteúdo de um <details> só quando a pessoa o abre.
document.addEventListener('click', (ev) => {
  const sum = ev.target.closest('summary');
  const d = sum?.parentElement;
  if (!d || d.tagName !== 'DETAILS' || d.open) return;
  d.classList.add('abrindo');
  setTimeout(() => d.classList.remove('abrindo'), 260);
}, true);
window.addEventListener('resize', fabNoFim);
new MutationObserver(fabNoFim).observe($('main') || document.body, { childList: true, subtree: true });
$('#nt-salvar').addEventListener('click', salvarNota);
$('#nt-texto').addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); salvarNota(); } });
Mestre.iniciar({ render, abrirPersonagens, abrirRegraCondicao, resumirFicha: resumoParaMestre, listarFichas: listarPersonagens, baixarArquivo });
render();
setTimeout(lembrarBackup, 1500);
receberFichaDoLink();
window.addEventListener('hashchange', receberFichaDoLink);
