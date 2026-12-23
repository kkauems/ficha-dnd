// Janela de receber bônus de outro jogador (magia, Inspiração de Bardo, Ação Ajudar...).
import { EFEITOS_MAGIA, rodadasDe, tempoRestante, resumoEfeito } from '../efeitos.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, $$, esc } from '../nucleo/utilidades.js';
import { MAGIAS, magiaPorId } from '../nucleo/catalogo.js';
import { catEfeito, criarEfeito, nomeAlvo } from './efeitos-ativos.js';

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

/** As resistências que o bônus conhecido cobre (Velocidade: só Destreza); digitado à mão vale para todas. */
function resistDoCatalogo(nome) {
  const igual = (n) => n.toLowerCase() === nome.toLowerCase();
  const comum = Object.entries(BONUS_COMUNS).find(([n]) => igual(n))?.[1].custom;
  const magia = MAGIAS.find((x) => igual(x.nome) && EFEITOS_MAGIA[x.id]);
  return (comum || (magia && EFEITOS_MAGIA[magia.id]))?.vant?.resist || 'todas';
}

function receberBonus() {
  const nome = $('#bn-nome').value.trim();
  if (!nome) return toast('Dê um nome ao bônus', 'aviso');
  const val = (id) => $(`#bn-${id}`).value.trim().replace(/^\+/, '');
  const vant = {};
  for (const b of $$('[data-acao="bn-van"][aria-pressed="true"]')) vant[b.dataset.id] = b.dataset.id === 'resist' ? resistDoCatalogo(nome) : true;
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
  desenhar();
  const partes = resumoEfeito(catEfeito(ef), ef.aplicado.pvMax);
  toast(`${ef.nome} em ${alvos.map(nomeAlvo).join(', ')}${partes.length ? `: ${partes.join(', ')}` : ''}${ef.aplicado.temp ? `. +${ef.aplicado.temp} PV temporários` : ''}.`, 'sucesso', { duracao: 6000 });
}

// ---------- ações ----------

registrar('abrir-bonus', () => abrirBonus());

// Chips de vantagem e de alvo: liga e desliga, sem salvar.
const alternar = (alvo) => alvo.setAttribute('aria-pressed', String(alvo.getAttribute('aria-pressed') !== 'true'));
registrar('bn-van', alternar);
registrar('bn-alvo', alternar);

registrar('bn-receber', () => receberBonus());
