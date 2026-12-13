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
import { recortarFoto } from './recorte.js';
import {
  carregar, salvar, salvarAgora, exportarJSON, importarJSON, pedirArmazenamentoPersistente,
  listarPersonagens, lerPersonagem, definirAtual, adicionarPersonagem, excluirPersonagem,
  restaurarPersonagem, lerBackup, marcarBackup,
} from './armazenamento.js';

let ficha = carregar();
let abaAtual = sessionStorage.getItem('ficha-dnd:aba') || 'ficha';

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
  if (a.atr === 'acuidade') return Math.max(get('mod', 'for'), get('mod', 'des'));
  return get('mod', a.atr);
}

const recursoPorUid = (uid) => ficha.recursos.find((r) => r.uid === uid);

/** Máximo automático de um recurso de classe (ou o valor digitado, se for um recurso seu). */
function maxAutoRecurso(r) {
  const p = recursoPreset(r.preset);
  const c = classePorUid(r.classeUid);
  if (p && c) return p.max(c, (atr) => get('mod', atr));
  return Number(r.max) || 0;
}

const maxRecurso = (r) => Math.max(0, Math.floor(get('recursoMax', r.uid)) || 0);

/** Em qual descanso o recurso volta: curto, longo ou nenhum. */
function recargaDe(r) {
  if (r.recarga !== 'auto') return r.recarga;
  const p = recursoPreset(r.preset);
  const c = classePorUid(r.classeUid);
  return p && c ? p.recarga(c) : 'longo';
}

const nivelBruxo = () => ficha.classes
  .filter((c) => c.conj === 'pacto')
  .reduce((s, c) => s + (Number(c.nivel) || 0), 0);

const AUTO = {
  nivelTotal: () => nivelTotal(ficha.classes),
  prof: () => bonusProficiencia(get('nivelTotal')),
  mod: (atr) => modificador(ficha.atr[atr]),
  resist: (atr) => get('mod', atr) + (ficha.resist[atr] ? get('prof') : 0),
  pericia(id) {
    const p = PERICIAS.find((x) => x.id === id);
    return get('mod', p.atr) + (ficha.pericias[id] || 0) * get('prof');
  },
  passiva: () => 10 + get('pericia', 'percepcao'),
  iniciativa: () => get('mod', 'des') + (Number(ficha.iniciativaBonus) || 0),
  acerto(uid) {
    const a = ataquePorUid(uid);
    return a ? modAtaque(a) + (a.prof ? get('prof') : 0) + (Number(a.bonus) || 0) : 0;
  },
  dano(uid) {
    const a = ataquePorUid(uid);
    if (!a) return '—';
    const mod = (a.somarMod ? modAtaque(a) : 0) + (Number(a.bonusDano) || 0);
    const dados = (a.dano || '').trim();
    const parte = mod === 0 ? '' : mod > 0 ? `+${mod}` : `−${Math.abs(mod)}`;
    const base = dados ? `${dados}${parte}` : (mod ? String(mod) : '—');
    return `${base}${a.tipoDano ? ` ${a.tipoDano}` : ''}`;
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
  setTimeout(() => input.focus(), 50);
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
  const sub = ficha.classes
    .map((c) => `${c.nome || classePorId(c.classe)?.nome || 'Classe'} ${c.nivel}`)
    .join(' / ');
  $('#topo-sub').textContent = sub;
  const pv = ficha.pv;
  $('#topo-pv').textContent = `${pv.atual}${pv.temp > 0 ? `+${pv.temp}` : ''}/${pv.max}`;
  $('#topo-ca').textContent = ficha.ca;
  const insp = Number(ficha.inspiracao) || 0;
  $('#topo-insp').hidden = insp <= 0;
  $('#topo-insp b').textContent = insp;
  const pct = pv.max > 0 ? pv.atual / pv.max : 1;
  const chip = $('#chip-pv');
  chip.classList.toggle('baixo', pct <= 0.5 && pct > 0.25);
  chip.classList.toggle('critico', pct <= 0.25);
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
  ['int', 'INT'], ['sab', 'SAB'], ['car', 'CAR'], ['nenhum', 'Nenhum'],
];

function abaCombate() {
  const ataques = ficha.ataques.map((a, i) => `
    <li class="ataque">
      <div class="ataque-topo">
        ${campo(`ataques.${i}.nome`, { placeholder: 'Nome da arma ou ataque', classe: 'largo' })}
        <button class="icone perigo" data-acao="remover" data-lista="ataques" data-i="${i}" aria-label="Remover ataque">✕</button>
      </div>
      <div class="resumo-ataque">
        <span>Acerto <b data-calc="acerto:${a.uid}"></b></span>
        <span>Dano <b data-calc="dano:${a.uid}"></b></span>
      </div>
      ${a.descricao?.trim() ? `<p class="desc-ataque">${esc(a.descricao.trim())}</p>` : ''}
      <details data-chave="ataque-${i}">
        <summary>Editar</summary>
        <div class="grade-2">
          ${selecao(`ataques.${i}.atr`, OPCOES_ATR_ATAQUE, { rotulo: 'Atributo' })}
          ${campo(`ataques.${i}.bonus`, { rotulo: 'Bônus extra no acerto', tipo: 'number' })}
          ${campo(`ataques.${i}.dano`, { rotulo: 'Dados de dano', placeholder: '1d8' })}
          ${campo(`ataques.${i}.tipoDano`, { rotulo: 'Tipo de dano', placeholder: 'cortante' })}
          ${campo(`ataques.${i}.bonusDano`, { rotulo: 'Bônus extra no dano', tipo: 'number' })}
        </div>
        <div class="marcadores">
          ${marcador(`ataques.${i}.prof`, 'Proficiente')}
          ${marcador(`ataques.${i}.somarMod`, 'Somar modificador ao dano')}
        </div>
        ${texto(`ataques.${i}.descricao`, 'Descrição (arma mágica, propriedades, efeitos)', 3)}
      </details>
    </li>`).join('');

  return `
    <section class="cartao pv">
      <h2>Pontos de vida</h2>
      <div class="pv-placar">
        <span class="pv-atual">${ficha.pv.atual}</span><span class="pv-max">/ ${ficha.pv.max}</span>
        ${ficha.pv.temp > 0 ? `<span class="pv-temp">+${ficha.pv.temp} temp.</span>` : ''}
      </div>
      <div class="pv-acoes">
        <button class="botao perigo" data-acao="dano">− Dano</button>
        <input id="pv-qtd" type="number" inputmode="numeric" min="0" placeholder="0" aria-label="Quantidade">
        <button class="botao sucesso" data-acao="cura">+ Cura</button>
      </div>
      <button class="botao fantasma largo botao-temp" data-acao="temp">+ PV temporários</button>
      ${secaoMorte()}
      <div class="grade-3">
        ${campo('pv.atual', { rotulo: 'Atual', tipo: 'number', rerender: true })}
        ${campo('pv.max', { rotulo: 'Máximo', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
        ${campo('pv.temp', { rotulo: 'Temporário', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
      </div>
    </section>

    <section class="cartao">
      <div class="grade-3 estatisticas">
        <label class="estat">${campo('ca', { tipo: 'number', min: 0, modo: 'numeric' })}<small>CA</small></label>
        <div class="estat"><b data-calc="iniciativa"></b><small>Iniciativa</small></div>
        <label class="estat">${campo('deslocamento', {})}<small>Deslocamento</small></label>
      </div>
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
    ${cartaoRecursos()}

    <section class="cartao">
      <h2>Ataques</h2>
      <ul class="lista-ataques">${ataques || '<li class="vazio">Nenhum ataque ainda.</li>'}</ul>
      <button class="botao largo" data-acao="adicionar" data-lista="ataques">+ Adicionar ataque</button>
    </section>`;
}

// ---------- combate: morte, condições, concentração, recursos e descansos ----------

function pipsMorte(tipo, marcados) {
  return Array.from({ length: 3 }, (_, k) => `
    <button class="pip pip-morte ${tipo} ${k < marcados ? 'marcado' : ''}" data-acao="morte" data-tipo="${tipo}" data-k="${k}"
      aria-label="${tipo === 'sucessos' ? 'Sucesso' : 'Falha'} ${k + 1}: ${k < marcados ? 'marcado' : 'vazio'}"></button>`).join('');
}

/** Testes contra a morte: aparecem com 0 PV (ou enquanto houver marcas). */
function secaoMorte() {
  const { sucessos, falhas } = ficha.morte;
  if (ficha.pv.atual > 0 && !sucessos && !falhas) return '';
  return `
    <div class="morte">
      <h3>Testes contra a morte ${sucessos || falhas ? '<button class="link" data-acao="morte-limpar">Limpar</button>' : ''}</h3>
      <div class="linha-morte"><span>Sucessos</span><span class="pips">${pipsMorte('sucessos', sucessos)}</span></div>
      <div class="linha-morte"><span>Falhas</span><span class="pips">${pipsMorte('falhas', falhas)}</span></div>
      <p class="dica">Role 1d20 no início do turno: 10 ou mais é sucesso, 1 conta duas falhas, 20 volta com 1 PV.</p>
    </div>`;
}

function cartaoEstado() {
  const ativas = CONDICOES.filter((c) => ficha.condicoes.includes(c.id));
  const nomesMagias = [...new Set(ficha.magia.lista.map((m) => (m.nome || '').trim()).filter(Boolean))];
  const ex = ficha.exaustao;
  return `
    <section class="cartao">
      <h2>Concentração</h2>
      <div class="concentracao ${ficha.concentracao ? 'ativa' : ''}">
        <input data-campo="concentracao" data-rerender list="lista-concentracao" value="${esc(ficha.concentracao)}"
          placeholder="Nenhuma magia" autocomplete="off" aria-label="Magia em concentração">
        ${ficha.concentracao ? '<button class="botao" data-acao="encerrar-concentracao">Encerrar</button>' : ''}
      </div>
      <datalist id="lista-concentracao">${nomesMagias.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <p class="dica abaixo">Ao levar dano concentrado, o app lembra do teste de Constituição (CD 10 ou metade do dano).</p>

      <h3>Condições</h3>
      <div class="tags condicoes">
        ${CONDICOES.map((c) => `<span class="tag cond" role="button" tabindex="0" data-acao="condicao" data-id="${c.id}" aria-pressed="${ficha.condicoes.includes(c.id)}">${c.nome}</span>`).join('')}
      </div>
      ${ativas.length ? `<ul class="efeitos">${ativas.map((c) => `<li><b>${c.nome}:</b> ${c.efeito}</li>`).join('')}</ul>` : ''}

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
    const temPreset = Boolean(recursoPreset(r.preset) && classePorUid(r.classeUid));
    const recargaPreset = temPreset ? recursoPreset(r.preset).recarga(classePorUid(r.classeUid)) : '';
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
        <details data-chave="recurso-${r.uid}">
          <summary>Editar</summary>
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

  return `
    <section class="cartao">
      <h2>Recursos de classe</h2>
      <ul class="lista-recursos">${itens || '<li class="vazio">Nenhum recurso ainda. Use as sugestões da sua classe ou crie um.</li>'}</ul>
      ${sugestoes.length ? `<p class="dica abaixo">Da sua classe:</p><div class="tags">${sugestoes.join('')}</div>` : ''}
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
let filtroEtiqueta = '';

const corValida = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888888');
const etiquetaPorId = (id) => ficha.etiquetas.find((e) => e.id === id);

function chipEtiqueta(e, extra = '') {
  return `<span class="tag" style="--cor:${corValida(e.cor)}" ${extra}>${esc(e.nome || 'Etiqueta')}</span>`;
}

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
        <button class="icone ${m.oculta ? 'ativo' : ''}" data-acao="ocultar-magia" data-i="${i}" aria-label="${m.oculta ? 'Mostrar magia' : 'Ocultar magia'}" aria-pressed="${m.oculta}">${m.oculta ? '🙈' : '👁'}</button>
      </div>` : '';
  const seletorEtiquetas = ficha.etiquetas.map((e) => chipEtiqueta(e,
    `role="button" tabindex="0" data-acao="etiqueta-magia" data-i="${i}" data-tag="${e.id}" aria-pressed="${(m.tags || []).includes(e.id)}"`)).join('');

  return `
    <li class="magia ${m.oculta ? 'oculta' : ''}">
      <div class="magia-topo">
        ${campo(`magia.lista.${i}.nome`, { placeholder: 'Nome da magia' })}
        ${Number(m.nivel) > 0 && !modoOrganizar ? `<label class="prep"><input type="checkbox" data-campo="magia.lista.${i}.preparada" data-tipo="bool" ${m.preparada ? 'checked' : ''}><small>Prep.</small></label>` : ''}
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

/** Lista de magias de um cartão, agrupada por nível, na ordem escolhida pelo jogador. */
function listaMagias(itens, modoOrganizar) {
  const filtrados = itens
    .filter(({ m }) => !filtroEtiqueta || (m.tags || []).includes(filtroEtiqueta))
    .sort((a, b) => Number(a.m.nivel) - Number(b.m.nivel)); // sort estável: mantém a ordem manual
  const niveis = [...new Set(filtrados.map(({ m }) => Number(m.nivel)))];

  return niveis.map((nivel) => {
    const doNivel = filtrados.filter(({ m }) => Number(m.nivel) === nivel);
    const visiveis = doNivel.filter(({ m }) => modoOrganizar || !m.oculta);
    const algumaVisivel = doNivel.some(({ m }) => !m.oculta);
    const contagem = String(doNivel.length);
    const cab = `
      <li class="subtitulo">
        <span>${nivel === 0 ? 'Truques' : `${nivel}º nível`}</span>
        <small>${contagem}</small>
        <button class="olho" data-acao="ocultar-nivel" data-is="${doNivel.map(({ i }) => i).join(',')}"
          aria-label="${algumaVisivel ? 'Ocultar' : 'Mostrar'} magias deste nível" aria-pressed="${!algumaVisivel}">
          ${algumaVisivel ? 'Ocultar' : 'Mostrar'}</button>
      </li>`;
    return cab + visiveis.map(({ m, i }, k) =>
      itemMagia(m, i, modoOrganizar, k === 0, k === visiveis.length - 1)).join('');
  }).join('');
}

function cartaoMagias({ chave, titulo, subtitulo = '', topo = '', itens, botaoAdicionar }) {
  const modo = organizando.has(chave);
  const ocultas = itens.filter(({ m }) => m.oculta).length;
  const lista = listaMagias(itens, modo);
  const vazio = itens.length
    ? (filtroEtiqueta ? '<li class="vazio">Nenhuma magia com esta etiqueta.</li>' : '<li class="vazio">Todas as magias estão ocultas.</li>')
    : '<li class="vazio">Nenhuma magia ainda.</li>';
  return `
    <section class="cartao">
      <h2>${titulo} <small>${subtitulo}</small></h2>
      ${topo}
      <div class="barra-lista">
        <span class="dica">${ocultas && !modo ? `${ocultas} oculta${ocultas > 1 ? 's' : ''}` : ''}</span>
        ${itens.length ? `<button class="link" data-acao="organizar" data-chave="${chave}">${modo ? 'Concluir' : 'Organizar'}</button>` : ''}
      </div>
      ${modo ? '<p class="dica">Use ↑ ↓ para mudar a ordem dentro do nível e 👁 para ocultar ou mostrar.</p>' : ''}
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
      <h2>Magia de pacto <small><b data-calc="pactoTotal"></b> espaços</small> <button class="link" data-acao="recuperar-pacto">Descanso curto</button></h2>
      <ul class="lista-espacos"><li>
        <span class="nivel"><span data-calc="pactoCirculo"></span>º</span>
        <span class="pips">${pipsEspacos(pacto.total, Math.min(ficha.magia.pactoUsados, pacto.total), 'pacto', '', 'Espaço de pacto')}</span>
        <span class="restam">${pacto.total - Math.min(ficha.magia.pactoUsados, pacto.total)} livres</span>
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
    <p class="dica fora">Marque “Prep.” nas magias preparadas.</p>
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

  const itens = ficha.inventario.map((it, i) => `
    <li class="item">
      ${campo(`inventario.${i}.nome`, { placeholder: 'Item', classe: 'largo' })}
      <label class="mini"><small>Qtd</small>${campo(`inventario.${i}.qtd`, { tipo: 'number', min: 0, modo: 'numeric' })}</label>
      <label class="mini"><small>kg</small>${campo(`inventario.${i}.peso`, { tipo: 'number', min: 0, modo: 'decimal' })}</label>
      <button class="icone perigo" data-acao="remover" data-lista="inventario" data-i="${i}" aria-label="Remover item">✕</button>
      <div class="item-desc">
        ${it.descricao?.trim() ? `<p class="desc-ataque">${esc(it.descricao.trim())}</p>` : ''}
        <details data-chave="item-${i}">
          <summary>${it.descricao?.trim() ? 'Editar descrição' : 'Adicionar descrição'}</summary>
          ${texto(`inventario.${i}.descricao`, 'Descrição (propriedades, efeitos, cargas, valor)', 3)}
        </details>
      </div>
    </li>`).join('');

  return `
    <section class="cartao">
      <h2>Moedas</h2>
      <div class="moedas">${moedas}</div>
    </section>
    <section class="cartao">
      <h2>Inventário <small><span data-calc="peso"></span> de <span data-calc="carga"></span></small></h2>
      <ul class="lista-itens">${itens || '<li class="vazio">Mochila vazia.</li>'}</ul>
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
  if (sessionStorage.getItem('ficha-dnd:lembrouBackup')) return;
  sessionStorage.setItem('ficha-dnd:lembrouBackup', '1');
  toast(d === null ? 'Você ainda não fez backup desta ficha.' : `Último backup há ${d} dias.`, 'aviso', {
    duracao: 7000,
    acao: { texto: 'Exportar', aoClicar: () => exportarComAviso() },
  });
}

function exportarComAviso() {
  try {
    exportarJSON(ficha);
    marcarBackup(ficha.id);
    toast('Backup baixado', 'sucesso');
    if (abaAtual === 'notas') render();
  } catch (e) {
    toast(`Não consegui exportar: ${e.message}`, 'erro');
  }
}

// ---------- impressão / PDF (no estilo da ficha oficial) ----------

const pdTexto = (v, linhas = 3) => (String(v || '').trim()
  ? `<div class="pd-texto">${esc(String(v).trim())}</div>`
  : `<div class="pd-linhas">${'<i></i>'.repeat(linhas)}</div>`);
const pdCampo = (rot, v) => `<div class="pd-campo"><div class="pd-campo-v">${esc(v ?? '')}</div><div class="pd-rot">${rot}</div></div>`;
const pdBloco = (rot, conteudo, cls = '') => `<section class="pd-bloco ${cls}"><div class="pd-bloco-c">${conteudo}</div><div class="pd-rot">${rot}</div></section>`;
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

  const linhasAtaque = f.ataques.map((a) => `<tr><td>${esc(a.nome)}</td><td>${esc(formatar('acerto', get('acerto', a.uid)))}</td><td>${esc(get('dano', a.uid))}</td></tr>`
    + (a.descricao?.trim() ? `<tr class="pd-sub-linha"><td colspan="3">${esc(a.descricao.trim())}</td></tr>` : ''));
  while (linhasAtaque.length < 4) linhasAtaque.push('<tr><td>&nbsp;</td><td></td><td></td></tr>');
  const conj = f.classes.filter((c) => c.conj !== 'nenhuma');
  const resumoConj = conj.map((c) => `${esc(nomeClasse(c))}: CD ${get('cdMagia', c.uid)}, ataque ${formatar('ataqueMagia', get('ataqueMagia', c.uid))}`).join(' · ');
  const ataques = `
    <table class="pd-tabela"><tr><th>Nome</th><th>Bônus</th><th>Dano/Tipo</th></tr>${linhasAtaque.join('')}</table>
    ${resumoConj ? `<p class="pd-peq">${resumoConj}</p>` : '<div class="pd-linhas"><i></i><i></i></div>'}`;

  const moedas = MOEDAS.map((m) => `<div class="pd-moeda"><small>${m.nome}</small><b>${esc(f.moedas[m.id] || 0)}</b></div>`).join('');
  const itens = f.inventario.length
    ? `<ul class="pd-itens">${f.inventario.map((i) => `<li>${Number(i.qtd) !== 1 ? `${esc(i.qtd)}× ` : ''}${esc(i.nome)}${i.descricao?.trim() ? ` <small>— ${esc(i.descricao.trim())}</small>` : ''}</li>`).join('')}</ul>`
    : '<div class="pd-linhas">' + '<i></i>'.repeat(8) + '</div>';

  const r = racaPorId(f.racaId);
  const itemCarac = (chave, nome, nivel) => {
    const nota = f.notasCarac[chave];
    return `<li>${nivel !== null ? `<small>${nivel}</small> ` : ''}<b>${esc(nome)}</b>${nota ? `<span> — ${esc(nota)}</span>` : ''}</li>`;
  };
  let carac = '';
  if (r) carac += `<h5>${esc(r.nome)}</h5><ul class="pd-carac">${r.tracos.map((t) => itemCarac(chaveCarac('raca', r.id, t), t, null)).join('')}</ul>`;
  for (const c of f.classes) {
    const sub = subclasseDe(c);
    const lista = listaCaracteristicas(c);
    if (!lista.length) continue;
    carac += `<h5>${esc(nomeClasse(c))} ${esc(c.nivel)}${sub ? ` · ${esc(sub.nome)}` : ''}</h5><ul class="pd-carac">${lista.map(([n, nome, ehSub]) =>
      itemCarac(chaveCarac(ehSub ? 'sub' : 'classe', c.classe, ehSub ? sub.id : '', nome), nome, n)).join('')}</ul>`;
  }
  const h = f.historia;
  const dv = f.classes.map((c) => `${esc(c.nivel)}${esc(c.dv)}`).join(' + ');
  const dvUsados = f.classes.reduce((s, c) => s + (Number(c.dvUsados) || 0), 0);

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
              <div class="pd-linha-caixa"><span class="pd-mini">${esc(f.inspiracao || 0)}</span><span class="pd-rot">Inspiração</span></div>
              <div class="pd-linha-caixa"><span class="pd-mini">${esc(formatar('prof', get('prof')))}</span><span class="pd-rot">Bônus de proficiência</span></div>
              ${pdBloco('Testes de resistência', `<ul class="pd-prof">${resist}</ul>`)}
              ${pdBloco('Perícias', `<ul class="pd-prof">${pericias}</ul>`)}
            </div>
          </div>
          <div class="pd-linha-caixa"><span class="pd-mini">${esc(get('passiva'))}</span><span class="pd-rot">Sabedoria passiva (percepção)</span></div>
          ${pdBloco('Outras proficiências e idiomas', pdTexto(f.proficiencias, 6), 'pd-crescer')}
        </div>
        <div class="pd-col">
          <div class="pd-caixas-3">
            ${pdCaixa('Classe de armadura', f.ca, 'escudo')}${pdCaixa('Iniciativa', formatar('iniciativa', get('iniciativa')))}${pdCaixa('Deslocamento', f.deslocamento)}
          </div>
          <section class="pd-bloco pd-pv">
            <p class="pd-peq">Pontos de vida máximos: <b>${esc(f.pv.max)}</b></p>
            <div class="pd-pv-atual">${esc(f.pv.atual)}</div>
            <div class="pd-rot">Pontos de vida atuais</div>
          </section>
          ${pdBloco('Pontos de vida temporários', `<div class="pd-pv-temp">${f.pv.temp ? esc(f.pv.temp) : ''}</div>`)}
          <div class="pd-caixas-2">
            ${pdBloco('Dados de vida', `<p class="pd-peq">Total: <b>${dv}</b></p><div class="pd-centro">${dvUsados ? `${dvUsados} usado${dvUsados > 1 ? 's' : ''}` : '&nbsp;'}</div>`)}
            ${pdBloco('Testes contra a morte', `<p class="pd-morte">Sucessos ${pdCirculos(3, f.morte.sucessos)}</p><p class="pd-morte">Falhas ${pdCirculos(3, f.morte.falhas)}</p>`)}
          </div>
          ${pdBloco('Ataques e conjuração', ataques, 'pd-crescer')}
          ${pdBloco('Equipamento', `<div class="pd-equip"><div class="pd-moedas">${moedas}</div>${itens}</div>`, 'pd-crescer')}
        </div>
        <div class="pd-col">
          <div class="pd-grupo">
            ${pdBloco('Traços de personalidade', pdTexto(h.personalidade, 3))}
            ${pdBloco('Ideais', pdTexto(h.ideais, 2))}
            ${pdBloco('Vínculos', pdTexto(h.vinculos, 2))}
            ${pdBloco('Defeitos', pdTexto(h.defeitos, 2))}
          </div>
          ${pdBloco('Características e talentos', carac || '<div class="pd-linhas">' + '<i></i>'.repeat(16) + '</div>', 'pd-crescer')}
        </div>
      </div>
    </div>`;

  // ----- página 2 -----
  const foto = /^data:image\//.test(h.foto) ? `<img class="pd-foto" src="${h.foto}" alt="">` : '';
  const suas = f.caracteristicas.map((x) => `<li><b>${esc(x.nome)}</b>${x.origem ? ` <small>(${esc(x.origem)})</small>` : ''}${x.descricao ? ` — ${esc(x.descricao)}` : ''}</li>`).join('');
  const recursos = f.recursos.map((rc) => `<li><b>${esc(rc.nome)}</b> <small>(${TEXTO_RECARGA[recargaDe(rc)]})</small> ${maxRecurso(rc) <= 20 ? pdQuadrados(maxRecurso(rc)) : `máx. ${maxRecurso(rc)}`}</li>`).join('');
  const condicoes = CONDICOES.filter((c) => f.condicoes.includes(c.id)).map((c) => c.nome).join(', ');
  const pagina2 = `
    <div class="im-pagina">
      ${pdCabecalho(f, [
        pdCampo('Idade', h.idade), pdCampo('Altura', h.altura), pdCampo('Peso', h.peso),
        pdCampo('Olhos', h.olhos), pdCampo('Pele', h.pele), pdCampo('Cabelo', h.cabelo),
      ].join(''))}
      <div class="pd-colunas pd-2">
        <div class="pd-col">
          ${pdBloco('Aparência do personagem', `${foto ? `<div class="pd-foto-area">${foto}</div>` : ''}${pdTexto(h.aparencia, foto ? 3 : 10)}`)}
          ${pdBloco('História do personagem', pdTexto(h.historia, 20), 'pd-crescer')}
        </div>
        <div class="pd-col">
          ${pdBloco('Aliados e organizações', pdTexto(h.aliados, 7))}
          ${pdBloco('Características e talentos adicionais', `${suas ? `<ul class="pd-carac">${suas}</ul>` : ''}${pdTexto(f.tracos, suas ? 2 : 7)}`)}
          ${pdBloco('Recursos de classe', recursos ? `<ul class="pd-carac">${recursos}</ul>` : '<div class="pd-linhas"><i></i><i></i><i></i></div>')}
          ${pdBloco('Estado', `<p class="pd-peq">Exaustão: <b>${esc(f.exaustao)}</b> · Concentração: <b>${esc(f.concentracao || '—')}</b></p><p class="pd-peq">Condições: ${esc(condicoes || '—')}</p>`)}
          ${pdBloco('Tesouros', pdTexto(h.tesouros, 6))}
          ${pdBloco('Anotações', pdTexto(f.notas, 6), 'pd-crescer')}
        </div>
      </div>
    </div>`;

  // ----- página 3: magias -----
  let pagina3 = '';
  if (conj.length || f.magia.lista.length) {
    const visiveis = f.magia.lista.filter((m) => !m.oculta);
    const pacto = calc.pacto();
    const nivelBox = (n) => {
      const magias = visiveis.filter((m) => Number(m.nivel) === n);
      const total = n ? calc.espaco(n - 1) : 0;
      const usados = n ? Math.min(f.magia.espacos[n - 1].usados, total) : 0;
      const minimo = n === 0 ? 12 : n <= 2 ? 19 : n <= 5 ? 17 : 11; // linhas em branco para preencher à mão
      const linhas = magias.map((m) => `<li>${n ? `<span class="pd-bola ${m.preparada ? 'cheia' : ''}"></span>` : ''}${esc(m.nome)}${pdMagiaTags(m)}</li>`);
      while (linhas.length < minimo) linhas.push(`<li>${n ? '<span class="pd-bola"></span>' : ''}&nbsp;</li>`);
      return `
        <section class="pd-nivel">
          <div class="pd-nivel-cab">
            <span class="pd-nivel-n">${n}</span>
            ${n ? `<span class="pd-nivel-esp"><b>${total || ''}</b><small>Espaços</small></span><span class="pd-nivel-esp"><b>${usados || ''}</b><small>Gastos</small></span>` : '<span class="pd-nivel-tit">Truques</span>'}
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

/** Desenha cada página da ficha e monta um PDF A4 (uma imagem por página). */
async function gerarPDF() {
  await carregarScript('js/vendor/html2canvas.min.js');
  await carregarScript('js/vendor/jspdf.umd.min.js');
  const area = $('#impressao');
  area.innerHTML = htmlImpressao();
  area.classList.add('renderizando');
  try {
    await Promise.all($$('img', area).map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; }))));
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const margem = 8;
    const larguraMax = 210 - 2 * margem;
    const alturaMax = 297 - 2 * margem;
    const paginas = $$('.im-pagina', area);
    for (const [k, pagina] of paginas.entries()) {
      const canvas = await window.html2canvas(pagina, { scale: 2, backgroundColor: '#ffffff', logging: false });
      // Se a página cresceu além do A4 (muito texto), ela é reduzida para caber.
      const proporcao = canvas.height / canvas.width;
      let largura = larguraMax;
      let altura = largura * proporcao;
      if (altura > alturaMax) {
        altura = alturaMax;
        largura = altura / proporcao;
      }
      if (k > 0) pdf.addPage();
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', margem + (larguraMax - largura) / 2, margem, largura, altura);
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
    const blob = await gerarPDF();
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

function abaNotas() {
  return `
    <section class="cartao">
      ${texto('notas', 'Anotações', 8)}
    </section>
    <section class="cartao">
      <h2>Imprimir</h2>
      <p class="dica">Gera um PDF da ficha em folha A4, pronto para imprimir, salvar em Arquivos ou mandar para alguém.</p>
      <button class="botao largo" data-acao="imprimir">Gerar PDF</button>
    </section>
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
      <h2>Instalar no celular</h2>
      <p class="dica" id="dica-instalar">No Android (Chrome), use o menu ⋮ e “Instalar app”. No iPhone (Safari), toque em Compartilhar e “Adicionar à Tela de Início”.</p>
      <button class="botao largo" data-acao="instalar" id="botao-instalar" hidden>Instalar app</button>
    </section>
    <section class="cartao">
      <h2>Personagens</h2>
      <p class="dica">Você pode ter vários personagens neste aparelho. Toque no nome lá em cima para trocar.</p>
      <button class="botao largo" data-acao="personagens">Trocar ou criar personagem</button>
    </section>`;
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
  if (r && r.tracos.length) {
    blocos.push(`
      <section class="cartao">
        <h2>${esc(r.nome)} <small>Raça</small></h2>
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
      <ul class="lista-carac-suas">${suas || '<li class="vazio">Talentos, dons, traços de antecedente, itens...</li>'}</ul>
      <button class="botao largo" data-acao="adicionar" data-lista="caracteristicas">+ Adicionar característica</button>
    </section>
    <section class="cartao">
      ${texto('tracos', 'Outras anotações de características', 5)}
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
          <a href="${esc(linkMagia(m.nome, m.en))}" target="_blank" rel="noopener">Ver descrição ↗</a>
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
    && (!busca || m.nome.toLowerCase().includes(busca) || m.en.toLowerCase().includes(busca));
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
      s.escola,
      `Tempo: ${s.tempo}`,
      `Alcance: ${s.alcance}`,
      s.comp ? `Componentes: ${s.comp}` : '',
      `Duração: ${s.duracao}`,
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
      <ul class="lista-links">${links || '<li class="vazio">Nenhum link ainda. Adicione regras, mapas, grupos da mesa…</li>'}</ul>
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
  combate: [['combate', 'Combate']],
  magias: [['magias', 'Magias']],
  itens: [['itens', 'Itens']],
  mais: [['notas', 'Notas e backup'], ['ajuda', 'Ajuda']],
};
const grupoDaAba = (aba) => Object.keys(GRUPOS).find((g) => GRUPOS[g].some(([id]) => id === aba));
const ultimaAbaDoGrupo = JSON.parse(sessionStorage.getItem('ficha-dnd:ultimas') || '{}');

function subAbas() {
  const abas = GRUPOS[grupoDaAba(abaAtual)];
  if (!abas || abas.length < 2) return '';
  return `
    <div class="sub-abas" role="tablist">
      ${abas.map(([id, nome]) => `<button role="tab" data-aba="${id}" aria-selected="${id === abaAtual}">${nome}</button>`).join('')}
    </div>`;
}

const ABAS = {
  ficha: abaFicha, pericias: abaPericias, caracteristicas: abaCaracteristicas, historia: abaHistoria, combate: abaCombate, magias: abaMagias, itens: abaItens, notas: abaNotas, ajuda: abaAjuda,
};

function render() {
  const main = $('#conteudo');
  const rolagem = window.scrollY;
  const abertos = new Set($$('details[open][data-chave]', main).map((d) => d.dataset.chave));
  main.innerHTML = subAbas() + ABAS[abaAtual]();
  for (const d of $$('details[data-chave]', main)) if (abertos.has(d.dataset.chave)) d.open = true;
  const grupo = grupoDaAba(abaAtual);
  for (const b of $$('.aba')) b.setAttribute('aria-current', b.dataset.grupo === grupo ? 'page' : 'false');
  atualizarCalculos();
  window.scrollTo(0, rolagem);
  if (abaAtual === 'notas' && eventoInstalar) $('#botao-instalar').hidden = false;
}

function irPara(aba) {
  const mudou = aba !== abaAtual;
  abaAtual = aba;
  sessionStorage.setItem('ficha-dnd:aba', aba);
  ultimaAbaDoGrupo[grupoDaAba(aba)] = aba;
  sessionStorage.setItem('ficha-dnd:ultimas', JSON.stringify(ultimaAbaDoGrupo));
  render();
  window.scrollTo(0, 0);
  if (mudou) destacar($('#conteudo'), 'anim-aba');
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
    case 'inventario': return { titulo: `Excluir${aspas || ' o item'} do inventário?`, feito: 'Item excluído' };
    case 'etiquetas': return { titulo: `Excluir a etiqueta${aspas}?`, texto: 'Ela sai de todas as magias.', feito: 'Etiqueta excluída' };
    case 'ajuda.links': return { titulo: `Excluir o link${aspas}?`, feito: 'Link excluído' };
    case 'recursos': return { titulo: `Excluir o recurso${aspas}?`, feito: 'Recurso excluído' };
    case 'caracteristicas': return { titulo: `Excluir${aspas || ' a característica'}?`, feito: 'Característica excluída' };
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
  if (lista === 'caracteristicas') return { uid: novoUid(), nome: '', origem: '', descricao: '' };
  if (lista === 'recursos') return { uid: novoUid(), nome: '', preset: '', classeUid: '', max: 1, usados: 0, recarga: 'longo' };
  if (lista === 'etiquetas') return { id: novoUid(), nome: '', cor: '#7f8cff' };
  if (lista === 'ataques') return { nome: '', atr: 'for', prof: true, bonus: 0, dano: '', tipoDano: '', somarMod: true, bonusDano: 0 };
  if (lista === 'magia.lista') {
    const classeUid = alvo?.dataset.classe || '';
    // Paladino e Patrulheiro não têm truques: a magia nova já começa no 1º nível.
    const nivel = calc.classe(classeUid)?.conj === 'meia' ? 1 : 0;
    return { uid: novoUid(), nome: '', nivel, preparada: false, notas: '', classeUid, oculta: false, tags: [] };
  }
  return { nome: '', qtd: 1, peso: 0, descricao: '' };
}

function aplicarPV(tipo) {
  const qtd = Math.max(0, Math.floor(Number($('#pv-qtd').value) || 0));
  if (!qtd) {
    const nome = { dano: 'dano', cura: 'cura', temp: 'PV temporários' }[tipo];
    toast(`Digite quanto de ${nome} aplicar.`, 'aviso');
    $('#pv-qtd').focus();
    return;
  }
  const pv = ficha.pv;
  const antes = pv.atual;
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
      ficha.morte.falhas = Math.min(3, ficha.morte.falhas + 1);
      avisos.push('Dano com 0 PV: +1 falha (crítico conta 2)');
      tipoToast = 'erro';
    } else if (pv.atual === 0 && antes > 0) {
      const massivo = resto - antes >= pv.max;
      avisos.push(massivo ? 'Dano massivo: morte instantânea.' : '0 PV: hora dos testes contra a morte.');
      tipoToast = 'erro';
    } else {
      avisos.push(`−${qtd} PV${absorvido ? ` (${absorvido} nos temporários)` : ''}`);
    }
    if (ficha.concentracao) {
      if (pv.atual === 0) {
        avisos.push(`Concentração em ${ficha.concentracao} perdida.`);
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
    pv.atual = Math.min(pv.max, pv.atual + qtd);
    const voltou = antes === 0 && pv.atual > 0;
    if (voltou) ficha.morte = { sucessos: 0, falhas: 0 };
    salvarAgora(ficha);
    render();
    destacar($('.pv-atual'), 'pulso-cura');
    const curado = pv.atual - antes;
    toast(curado ? `+${curado} PV${voltou ? ' (de pé de novo)' : ''}` : 'PV já está no máximo', curado ? 'sucesso' : 'aviso');
  }
  navigator.vibrate?.(15);
}

// ---------- descansos ----------

const tamanhoDado = (dv) => Number(String(dv).replace(/\D/g, '')) || 8;
let gastoDescanso = {}; // dados de vida marcados para gastar no descanso curto (por classe)

function desenharDescanso() {
  const con = get('mod', 'con');
  $('#dc-dados').innerHTML = ficha.classes.map((c) => {
    const livres = Math.max(0, (Number(c.nivel) || 0) - (Number(c.dvUsados) || 0));
    const k = gastoDescanso[c.uid] || 0;
    const bonus = k * con;
    const rolagem = k ? `Role ${k}${esc(c.dv)}${bonus ? (bonus > 0 ? ` + ${bonus}` : ` − ${Math.abs(bonus)}`) : ''}` : `${livres} disponíve${livres === 1 ? 'l' : 'is'}`;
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

function abrirDescansoCurto() {
  gastoDescanso = {};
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
  if (antes === 0 && pv.atual > 0) ficha.morte = { sucessos: 0, falhas: 0 };
  ficha.magia.pactoUsados = 0;
  for (const r of ficha.recursos) if (recargaDe(r) === 'curto') r.usados = 0;
  salvarAgora(ficha);
  render();
  const partes = ['Descanso curto feito'];
  if (pv.atual > antes) partes.push(`+${pv.atual - antes} PV`);
  if (dados) partes.push(`${dados} dado${dados > 1 ? 's' : ''} de vida gasto${dados > 1 ? 's' : ''}`);
  toastDescanso(partes.join(' · '), copia);
}

async function descansoLongo() {
  const ok = await confirmar({
    titulo: 'Fazer um descanso longo?',
    texto: 'Recupera PV, espaços de magia, recursos e metade dos dados de vida. Tira 1 de exaustão.',
    botao: 'Descansar',
    perigo: false,
  });
  if (!ok) return;
  const copia = structuredClone(ficha);
  ficha.pv.atual = ficha.pv.max;
  ficha.pv.temp = 0;
  ficha.morte = { sucessos: 0, falhas: 0 };
  ficha.concentracao = '';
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
  toastDescanso(`Descanso longo feito${dados ? ` · ${dados} dado${dados > 1 ? 's' : ''} de vida de volta` : ''}`, copia);
}

// ---------- vários personagens ----------

function resumoPersonagem(f) {
  const classes = f.classes.map((c) => `${c.nome || classePorId(c.classe)?.nome || 'Classe'} ${c.nivel}`).join(' / ');
  return [f.raca, classes].filter(Boolean).join(' · ');
}

function desenharPersonagens() {
  const lista = listarPersonagens();
  $('#pers-lista').innerHTML = lista.map((f) => {
    const foto = /^data:image\//.test(f.historia.foto) ? f.historia.foto : '';
    const inicial = esc((f.nome || '?').trim().charAt(0).toUpperCase() || '?');
    const atual = f.id === ficha.id;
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

function abrirPersonagens() {
  salvarAgora(ficha);
  desenharPersonagens();
  $('#personagens').showModal();
}

/** Troca a ficha aberta. */
function trocarPara(nova) {
  salvarAgora(ficha);
  ficha = nova;
  definirAtual(ficha.id);
  organizando.clear();
  filtroEtiqueta = '';
  estavaAcimaDaCarga = null;
  render();
  window.scrollTo(0, 0);
  destacar($('#conteudo'), 'anim-aba');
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

let eventoInstalar = null;

async function aoClicar(ev) {
  const numero = ev.target.closest('[data-calc]');
  if (numero && AUTO[numero.dataset.calc.split(':')[0]]) {
    ev.preventDefault();
    return abrirEditor(numero.dataset.calc);
  }
  if (ev.target.closest('#topo-foto')) return irPara('historia');
  if (ev.target.closest('#topo-trocar')) return abrirPersonagens();
  const alvo = ev.target.closest('[data-acao], [data-aba], [data-grupo], #chip-pv');
  if (!alvo) return;
  if (alvo.id === 'chip-pv') return irPara('combate');
  if (alvo.dataset.aba) return irPara(alvo.dataset.aba);
  if (alvo.dataset.grupo) {
    const g = alvo.dataset.grupo;
    return irPara(grupoDaAba(abaAtual) === g ? abaAtual : (ultimaAbaDoGrupo[g] || GRUPOS[g][0][0]));
  }

  const { acao } = alvo.dataset;
  switch (acao) {
    case 'ciclar-pericia': {
      const id = alvo.dataset.id;
      ficha.pericias[id] = ((ficha.pericias[id] || 0) + 1) % 3;
      break;
    }
    case 'adicionar': {
      const lista = lerCaminho(ficha, alvo.dataset.lista);
      lista.push(novoItem(alvo.dataset.lista, alvo));
      salvarAgora(ficha);
      render();
      const novo = $(`[data-campo="${alvo.dataset.lista}.${lista.length - 1}.nome"], [data-campo="${alvo.dataset.lista}.${lista.length - 1}.classe"], [data-campo="${alvo.dataset.lista}.${lista.length - 1}.titulo"]`);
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
    case 'condicao': {
      const id = alvo.dataset.id;
      const tinha = ficha.condicoes.includes(id);
      ficha.condicoes = tinha ? ficha.condicoes.filter((c) => c !== id) : [...ficha.condicoes, id];
      break;
    }
    case 'exaustao': {
      const antes = ficha.exaustao;
      ficha.exaustao = Math.min(6, Math.max(0, antes + Number(alvo.dataset.delta)));
      if (ficha.exaustao === antes) return;
      if (ficha.exaustao > antes) toast(`Exaustão ${ficha.exaustao}: ${EXAUSTAO[ficha.exaustao]}`, ficha.exaustao >= 6 ? 'erro' : 'aviso');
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
      const p = recursoPreset(alvo.dataset.preset);
      const c = classePorUid(alvo.dataset.classe);
      if (!p || !c) return;
      ficha.recursos.push({
        uid: novoUid(), nome: p.nome, preset: p.id, classeUid: c.uid,
        max: p.max(c, (atr) => get('mod', atr)), usados: 0, recarga: 'auto',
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
      gastoDescanso[c.uid] = Math.min(livres, Math.max(0, (gastoDescanso[c.uid] || 0) + Number(alvo.dataset.delta)));
      return desenharDescanso();
    }
    case 'personagens':
      return abrirPersonagens();
    case 'imprimir':
      return imprimir();
    case 'abrir-personagem': {
      const id = alvo.dataset.id;
      $('#personagens').close();
      if (id === ficha.id) return;
      const f = lerPersonagem(id);
      if (!f) return toast('Não encontrei esse personagem', 'erro');
      trocarPara(f);
      toast(`${f.nome || 'Personagem'} aberto`, 'info');
      return;
    }
    case 'novo-personagem': {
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
    case 'mover-magia':
      moverMagia(Number(alvo.dataset.i), Number(alvo.dataset.dir));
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

// ---------- início ----------

document.addEventListener('input', aoEditar);
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'arquivo-importar') return aoEscolherArquivo(ev);
  if (ev.target.id === 'arquivo-foto') return aoEscolherFoto(ev);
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
if (!ABAS[abaAtual]) abaAtual = 'ficha';
render();
setTimeout(lembrarBackup, 1500);
