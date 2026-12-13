import {
  ATRIBUTOS, PERICIAS, MOEDAS, DADOS_VIDA,
  modificador, bonusProficiencia, comSinal, fichaNova,
} from './regras.js';
import {
  carregar, salvar, salvarAgora, exportarJSON, importarJSON, pedirArmazenamentoPersistente,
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

const calc = {
  prof: () => bonusProficiencia(ficha.nivel),
  mod: (atr) => modificador(ficha.atr[atr]),
  resist: (atr) => calc.mod(atr) + (ficha.resist[atr] ? calc.prof() : 0),
  pericia(id) {
    const p = PERICIAS.find((x) => x.id === id);
    return calc.mod(p.atr) + (ficha.pericias[id] || 0) * calc.prof();
  },
  passiva: () => 10 + calc.pericia('percepcao'),
  iniciativa: () => calc.mod('des') + (Number(ficha.iniciativaBonus) || 0),
  modAtaque(a) {
    if (a.atr === 'nenhum') return 0;
    if (a.atr === 'acuidade') return Math.max(calc.mod('for'), calc.mod('des'));
    return calc.mod(a.atr);
  },
  acerto: (a) => calc.modAtaque(a) + (a.prof ? calc.prof() : 0) + (Number(a.bonus) || 0),
  dano(a) {
    const mod = a.somarMod ? calc.modAtaque(a) + (Number(a.bonusDano) || 0) : Number(a.bonusDano) || 0;
    const dados = (a.dano || '').trim();
    const parte = mod === 0 ? '' : mod > 0 ? `+${mod}` : `−${Math.abs(mod)}`;
    const base = dados ? `${dados}${parte}` : (mod ? String(mod) : '—');
    return `${base}${a.tipoDano ? ` ${a.tipoDano}` : ''}`;
  },
  cdMagia: () => 8 + calc.prof() + calc.mod(ficha.magia.atr),
  ataqueMagia: () => calc.prof() + calc.mod(ficha.magia.atr),
  pesoTotal: () => ficha.inventario.reduce(
    (s, i) => s + (Number(i.qtd) || 0) * (Number(i.peso) || 0), 0),
  carga: () => (Number(ficha.atr.for) || 0) * 7.5,
};

const fmtKg = (n) => `${(Math.round(n * 10) / 10).toLocaleString('pt-BR')} kg`;

/** Atualiza só os números calculados, sem redesenhar os campos (mantém o foco). */
function atualizarCalculos() {
  for (const el of $$('[data-calc]')) {
    const [tipo, arg] = el.dataset.calc.split(':');
    let v;
    switch (tipo) {
      case 'prof': v = comSinal(calc.prof()); break;
      case 'mod': v = comSinal(calc.mod(arg)); break;
      case 'resist': v = comSinal(calc.resist(arg)); break;
      case 'pericia': v = comSinal(calc.pericia(arg)); break;
      case 'passiva': v = calc.passiva(); break;
      case 'iniciativa': v = comSinal(calc.iniciativa()); break;
      case 'acerto': v = comSinal(calc.acerto(ficha.ataques[arg])); break;
      case 'dano': v = calc.dano(ficha.ataques[arg]); break;
      case 'cdMagia': v = calc.cdMagia(); break;
      case 'ataqueMagia': v = comSinal(calc.ataqueMagia()); break;
      case 'peso': v = fmtKg(calc.pesoTotal()); break;
      case 'carga': v = fmtKg(calc.carga()); break;
      case 'nivelDV': v = ficha.nivel; break;
      default: continue;
    }
    el.textContent = v;
  }
  const pesoEl = $('[data-calc="peso"]');
  if (pesoEl) pesoEl.classList.toggle('alerta', calc.pesoTotal() > calc.carga());
  atualizarTopo();
}

function atualizarTopo() {
  $('#topo-nome').textContent = ficha.nome || 'Novo personagem';
  const sub = [ficha.classe, ficha.nivel ? `nível ${ficha.nivel}` : ''].filter(Boolean).join(' · ');
  $('#topo-sub').textContent = sub;
  const pv = ficha.pv;
  $('#topo-pv').textContent = `${pv.atual}${pv.temp > 0 ? `+${pv.temp}` : ''}/${pv.max}`;
  $('#topo-ca').textContent = ficha.ca;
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
        ${campo('classe', { rotulo: 'Classe' })}
        ${campo('nivel', { rotulo: 'Nível', tipo: 'number', min: 1, max: 20, modo: 'numeric' })}
        ${campo('raca', { rotulo: 'Raça' })}
        ${campo('antecedente', { rotulo: 'Antecedente' })}
        ${campo('alinhamento', { rotulo: 'Alinhamento' })}
        ${campo('xp', { rotulo: 'Experiência (XP)', tipo: 'number', min: 0, modo: 'numeric' })}
      </div>
    </section>

    <section class="cartao">
      <h2>Atributos <small>Proficiência <b data-calc="prof"></b></small></h2>
      <div class="atributos">${atributos}</div>
    </section>

    <section class="cartao">
      <h2>Testes de resistência</h2>
      <ul class="lista-prof">${resist}</ul>
    </section>`;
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
        <span>Acerto <b data-calc="acerto:${i}"></b></span>
        <span>Dano <b data-calc="dano:${i}"></b></span>
      </div>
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
        ${selecao('dadosVida.tipo', DADOS_VIDA.map((d) => [d, d]), { rotulo: 'Dado de vida' })}
        <label class="campo"><span>Dados de vida usados (de <b data-calc="nivelDV"></b>)</span>
          <input data-campo="dadosVida.usados" type="number" min="0" inputmode="numeric" data-tipo="num" value="${ficha.dadosVida.usados}"></label>
        <div class="campo"><span>Inspiração</span>${marcador('inspiracao', 'Tenho inspiração')}</div>
      </div>
    </section>

    <section class="cartao">
      <h2>Ataques</h2>
      <ul class="lista-ataques">${ataques || '<li class="vazio">Nenhum ataque ainda.</li>'}</ul>
      <button class="botao largo" data-acao="adicionar" data-lista="ataques">+ Adicionar ataque</button>
    </section>`;
}

const NIVEIS_MAGIA = [['0', 'Truque'], ...Array.from({ length: 9 }, (_, i) => [String(i + 1), `${i + 1}º nível`])];

function abaMagias() {
  const espacosAtivos = ficha.magia.espacos
    .map((e, i) => ({ ...e, nivel: i + 1 }))
    .filter((e) => e.total > 0);

  const pips = espacosAtivos.map((e) => {
    const bolinhas = Array.from({ length: e.total }, (_, k) => `
      <button class="pip ${k < e.usados ? 'usado' : ''}" data-acao="espaco" data-nivel="${e.nivel - 1}" data-k="${k}"
        aria-label="Espaço ${k + 1} de ${e.nivel}º nível ${k < e.usados ? 'usado' : 'livre'}"></button>`).join('');
    return `<li><span class="nivel">${e.nivel}º</span><span class="pips">${bolinhas}</span><span class="restam">${e.total - e.usados} livres</span></li>`;
  }).join('');

  const totais = ficha.magia.espacos.map((_, i) =>
    campo(`magia.espacos.${i}.total`, { rotulo: `${i + 1}º`, tipo: 'number', min: 0, max: 9, modo: 'numeric', rerender: true })).join('');

  const ordenadas = ficha.magia.lista
    .map((m, i) => ({ m, i }))
    .sort((a, b) => Number(a.m.nivel) - Number(b.m.nivel));

  let nivelAnterior = null;
  const lista = ordenadas.map(({ m, i }) => {
    const cabecalho = String(m.nivel) !== nivelAnterior
      ? `<li class="subtitulo">${Number(m.nivel) === 0 ? 'Truques' : `${m.nivel}º nível`}</li>` : '';
    nivelAnterior = String(m.nivel);
    return `${cabecalho}
      <li class="magia">
        <div class="ataque-topo">
          ${Number(m.nivel) > 0 ? `<input type="checkbox" class="preparada" data-campo="magia.lista.${i}.preparada" data-tipo="bool" ${m.preparada ? 'checked' : ''} aria-label="Preparada">` : '<span class="preparada-vazio"></span>'}
          ${campo(`magia.lista.${i}.nome`, { placeholder: 'Nome da magia', classe: 'largo' })}
          <button class="icone perigo" data-acao="remover" data-lista="magia.lista" data-i="${i}" aria-label="Remover magia">✕</button>
        </div>
        <details data-chave="magia-${i}">
          <summary>Detalhes</summary>
          ${selecao(`magia.lista.${i}.nivel`, NIVEIS_MAGIA, { rotulo: 'Nível', rerender: true })}
          ${texto(`magia.lista.${i}.notas`, 'Notas (alcance, duração, efeito)', 3)}
        </details>
      </li>`;
  }).join('');

  return `
    <section class="cartao">
      ${selecao('magia.atr', ATRIBUTOS.filter((a) => ['int', 'sab', 'car'].includes(a.id)).map((a) => [a.id, a.nome]), { rotulo: 'Atributo de conjuração' })}
      <div class="destaque-linha">
        <div class="numero-grande"><span data-calc="cdMagia"></span><small>CD de resistência</small></div>
        <div class="numero-grande"><span data-calc="ataqueMagia"></span><small>Ataque mágico</small></div>
      </div>
    </section>

    <section class="cartao">
      <h2>Espaços de magia ${espacosAtivos.length ? '<button class="link" data-acao="recuperar-espacos">Recuperar todos</button>' : ''}</h2>
      ${pips ? `<ul class="lista-espacos">${pips}</ul>` : '<p class="dica">Defina quantos espaços você tem por nível abaixo.</p>'}
      <details data-chave="espacos" ${pips ? '' : 'open'}>
        <summary>Quantidade de espaços por nível</summary>
        <div class="grade-espacos">${totais}</div>
      </details>
    </section>

    <section class="cartao">
      <h2>Magias</h2>
      <p class="dica">Marque a caixa para magias preparadas.</p>
      <ul class="lista-magias">${lista || '<li class="vazio">Nenhuma magia ainda.</li>'}</ul>
      <button class="botao largo" data-acao="adicionar" data-lista="magia.lista">+ Adicionar magia</button>
    </section>`;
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

function abaNotas() {
  return `
    <section class="cartao">
      ${texto('tracos', 'Características e talentos', 6)}
      ${texto('notas', 'Anotações', 8)}
    </section>
    <section class="cartao">
      <h2>Backup</h2>
      <p class="dica">A ficha fica salva só neste aparelho. Exporte um arquivo de vez em quando para não perder nada ou para levar a ficha a outro aparelho.</p>
      <div class="botoes">
        <button class="botao" data-acao="exportar">Exportar ficha</button>
        <button class="botao" data-acao="importar">Importar ficha</button>
      </div>
      <input id="arquivo-importar" type="file" accept="application/json,.json" hidden>
    </section>
    <section class="cartao">
      <h2>Instalar no celular</h2>
      <p class="dica" id="dica-instalar">No Android (Chrome), use o menu ⋮ e “Instalar app”. No iPhone (Safari), toque em Compartilhar e “Adicionar à Tela de Início”.</p>
      <button class="botao largo" data-acao="instalar" id="botao-instalar" hidden>Instalar app</button>
    </section>
    <section class="cartao">
      <button class="botao perigo largo" data-acao="nova-ficha">Começar ficha nova</button>
    </section>`;
}

const ABAS = { ficha: abaFicha, pericias: abaPericias, combate: abaCombate, magias: abaMagias, itens: abaItens, notas: abaNotas };

function render() {
  const main = $('#conteudo');
  const rolagem = window.scrollY;
  const abertos = new Set($$('details[open][data-chave]', main).map((d) => d.dataset.chave));
  main.innerHTML = ABAS[abaAtual]();
  for (const d of $$('details[data-chave]', main)) if (abertos.has(d.dataset.chave)) d.open = true;
  for (const b of $$('.aba')) b.setAttribute('aria-current', b.dataset.aba === abaAtual ? 'page' : 'false');
  atualizarCalculos();
  window.scrollTo(0, rolagem);
  if (abaAtual === 'notas' && eventoInstalar) $('#botao-instalar').hidden = false;
}

function irPara(aba) {
  abaAtual = aba;
  sessionStorage.setItem('ficha-dnd:aba', aba);
  render();
  window.scrollTo(0, 0);
}

// ---------- eventos ----------

function aoEditar(ev) {
  const el = ev.target;
  const caminho = el.dataset?.campo;
  if (!caminho) return;
  let valor;
  if (el.dataset.tipo === 'bool') valor = el.checked;
  else if (el.dataset.tipo === 'num') {
    if (el.value === '') return; // espera o usuário terminar de digitar
    valor = Number(el.value);
    if (!Number.isFinite(valor)) return;
  } else valor = el.value;
  gravarCaminho(ficha, caminho, valor);
  if (caminho.startsWith('magia.espacos.')) {
    const i = Number(caminho.split('.')[2]);
    const e = ficha.magia.espacos[i];
    e.usados = Math.min(e.usados, e.total);
  }
  salvar(ficha);
  if (ev.type === 'change' && el.hasAttribute('data-rerender')) render();
  else atualizarCalculos();
}

function novoItem(lista) {
  if (lista === 'ataques') return { nome: '', atr: 'for', prof: true, bonus: 0, dano: '', tipoDano: '', somarMod: true, bonusDano: 0 };
  if (lista === 'magia.lista') return { nome: '', nivel: 0, preparada: false, notas: '' };
  return { nome: '', qtd: 1, peso: 0 };
}

function aplicarPV(tipo) {
  const qtd = Math.max(0, Math.floor(Number($('#pv-qtd').value) || 0));
  if (!qtd) { $('#pv-qtd').focus(); return; }
  const pv = ficha.pv;
  if (tipo === 'dano') {
    const absorvido = Math.min(pv.temp, qtd);
    pv.temp -= absorvido;
    pv.atual = Math.max(0, pv.atual - (qtd - absorvido));
  } else {
    pv.atual = Math.min(pv.max, pv.atual + qtd);
  }
  salvarAgora(ficha);
  render();
  navigator.vibrate?.(15);
}

let eventoInstalar = null;

async function aoClicar(ev) {
  const alvo = ev.target.closest('[data-acao], [data-aba], #chip-pv');
  if (!alvo) return;
  if (alvo.id === 'chip-pv') return irPara('combate');
  if (alvo.dataset.aba) return irPara(alvo.dataset.aba);

  const { acao } = alvo.dataset;
  switch (acao) {
    case 'ciclar-pericia': {
      const id = alvo.dataset.id;
      ficha.pericias[id] = ((ficha.pericias[id] || 0) + 1) % 3;
      break;
    }
    case 'adicionar': {
      const lista = lerCaminho(ficha, alvo.dataset.lista);
      lista.push(novoItem(alvo.dataset.lista));
      salvarAgora(ficha);
      render();
      const campos = $$(`[data-campo^="${alvo.dataset.lista}.${lista.length - 1}.nome"]`);
      campos[0]?.focus();
      return;
    }
    case 'remover': {
      const lista = lerCaminho(ficha, alvo.dataset.lista);
      const item = lista[Number(alvo.dataset.i)];
      if (item?.nome && !confirm(`Remover “${item.nome}”?`)) return;
      lista.splice(Number(alvo.dataset.i), 1);
      break;
    }
    case 'dano':
    case 'cura':
      return aplicarPV(acao);
    case 'espaco': {
      const e = ficha.magia.espacos[Number(alvo.dataset.nivel)];
      const k = Number(alvo.dataset.k);
      e.usados = k < e.usados ? k : k + 1;
      break;
    }
    case 'recuperar-espacos':
      for (const e of ficha.magia.espacos) e.usados = 0;
      break;
    case 'exportar':
      return exportarJSON(ficha);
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
    case 'nova-ficha':
      if (!confirm('Apagar esta ficha e começar outra? Exporte um backup antes se quiser guardar.')) return;
      ficha = fichaNova();
      salvarAgora(ficha);
      return irPara('ficha');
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
    if (!confirm(`Substituir a ficha atual por “${nova.nome || 'sem nome'}”?`)) return;
    ficha = nova;
    salvarAgora(ficha);
    irPara('ficha');
  } catch (e) {
    alert(`Não consegui importar: ${e.message}`);
  } finally {
    ev.target.value = '';
  }
}

// ---------- início ----------

document.addEventListener('input', aoEditar);
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'arquivo-importar') return aoEscolherArquivo(ev);
  aoEditar(ev);
});
document.addEventListener('click', aoClicar);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') salvarAgora(ficha);
});
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  eventoInstalar = e;
  const botao = $('#botao-instalar');
  if (botao) botao.hidden = false;
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW falhou', e));
}
pedirArmazenamentoPersistente();
if (!ABAS[abaAtual]) abaAtual = 'ficha';
render();
