// Janela de receber bônus de outro jogador (magia, Inspiração de Bardo, Ação Ajudar...).
import { rodadasDe, tempoRestante, resumoEfeito } from '../efeitos.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, $$, esc } from '../nucleo/utilidades.js';
import { urlSegura } from '../nucleo/ids.js';
import { idiomaAtual } from '../idioma/preferencia.js';
import { anunciarContagem } from '../ui/anunciar.js';
import { procurarBonus, acharBonus, detalheBonus } from './busca-bonus.js';
import { catEfeito, criarEfeito, nomeAlvo } from './efeitos-ativos.js';

// ---------- receber bônus de outro jogador ----------

const DURACOES_BONUS = [[1, '1 rodada'], [10, '1 minuto'], [100, '10 minutos'], [600, '1 hora (acaba no descanso curto)'], [4800, '8 horas (acaba no descanso longo)'], [0, 'Sem limite (tire à mão)']];

function abrirBonus() {
  const chip = (acao, id, rot, on = false) => `<button type="button" class="tag todas" data-acao="${acao}" data-id="${esc(id)}" aria-pressed="${on}">${esc(rot)}</button>`;
  $('#bn-corpo').innerHTML = `
    <p class="dica">Entra na sua ficha e nas rolagens enquanto durar.</p>
    <label class="campo"><span>Magia ou nome do bônus</span><input id="bn-nome" placeholder="Ex.: Bênção, Inspiração de Bardo" autocomplete="off" enterkeyhint="search"></label>
    <div id="bn-achados" hidden></div>
    <div class="bn-auto" id="bn-auto" tabindex="-1" hidden></div>
    <label class="campo"><span>O que ele faz</span><textarea id="bn-texto" rows="2" placeholder="Ex.: posso rolar de novo um teste"></textarea></label>
    <label class="campo"><span>Link</span><input id="bn-link" inputmode="url" autocapitalize="none" spellcheck="false" placeholder="https://..." autocomplete="off"></label>
    <div class="grade-2 bn-grade">
      <label class="campo"><span>CA</span><input id="bn-ca" type="number" inputmode="numeric" placeholder="0"></label>
      <label class="campo"><span>Deslocamento (m)</span><input id="bn-desloc" type="number" step="any" inputmode="decimal" placeholder="0"></label>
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
  const nome = $('#bn-nome');
  nome.addEventListener('input', () => { mostrarAchados(); preencherBonus(acharBonus(nome.value)); });
  nome.addEventListener('focus', () => { if (!nome.value.trim()) mostrarAchados(); });
  // Enter escolhe o primeiro da lista (sozinho, ele fecharia a janela).
  nome.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return;
    ev.preventDefault();
    if (nome.value.trim() && achados.length) escolherBonus(achados[0]);
  });
  // Nome fora da lista: ao seguir para outro campo, os resultados saem da frente.
  for (const c of $$('#bn-corpo :is(input, textarea, select)')) if (c !== nome) c.addEventListener('focus', () => { $('#bn-achados').hidden = true; });
  const dlg = $('#bonus');
  if (!dlg.open) dlg.showModal();
}

let achados = [];
/** A lista embaixo do nome: o que o app conhece com aquele pedaço de nome. */
function mostrarAchados() {
  const busca = $('#bn-nome').value.trim();
  const todos = procurarBonus(busca, Infinity);
  achados = todos.slice(0, 8);
  const caixa = $('#bn-achados');
  caixa.hidden = false;
  caixa.innerHTML = achados.length ? `
    <ul class="bn-lista" aria-label="Bônus encontrados">${achados.map((x, k) => `
      <li><button type="button" class="bs-item" data-acao="bn-escolher" data-k="${k}">
        <b ${x.magia?.proprio ? 'data-sem-traducao' : ''}>${esc(x.nome)}</b><span>${esc(detalheBonus(x))}</span>
      </button></li>`).join('')}</ul>
    ${todos.length > achados.length ? `<p class="dica">Mais ${todos.length - achados.length}. Escreva mais do nome.</p>` : ''}`
    : '<p class="dica">Nenhuma magia com esse nome. Você pode receber assim mesmo.</p>';
  if (busca) anunciarContagem(todos.length);
}

function escolherBonus(x) {
  $('#bn-nome').value = idiomaAtual() === 'en' && x.en ? x.en : x.nome;
  $('#bn-achados').hidden = true;
  preencherBonus(x);
  $('#bn-auto').focus({ preventScroll: true }); // o botão tocado sumiu: a leitura segue daqui
}

/** Preenche os campos com o que o bônus conhecido faz. */
function preencherBonus(x) {
  if (!x) { $('#bn-auto').hidden = true; return; }
  const s = x.magia;
  const cat = x.efeito || {};
  const pvTemp = typeof cat.pvTemp === 'function' ? '' : cat.pvTemp || '';
  const campos = { ca: cat.ca || '', desloc: cat.desloc || '', ataque: cat.ataque || '', dano: cat.dano || '', resist: cat.resist || '', teste: cat.teste || '', temp: pvTemp };
  for (const [k, v] of Object.entries(campos)) $(`#bn-${k}`).value = v;
  const v = cat.vant || {};
  for (const b of $$('[data-acao="bn-van"]')) b.setAttribute('aria-pressed', String(Boolean(v[b.dataset.id])));
  $('#bn-umavez').checked = Boolean(cat.umaVez);
  const rodadas = s ? rodadasDe(s.duracao) : x.rodadas;
  const sel = $('#bn-duracao');
  if (![...sel.options].some((o) => Number(o.value) === rodadas)) sel.insertAdjacentHTML('beforeend', `<option value="${rodadas}">${esc(s?.duracao || tempoRestante(rodadas))}</option>`);
  sel.value = String(rodadas);
  const extra = s ? resumoEfeito(cat).filter((x) => /CA mínima|13 \+ DES|PV máximo|invisível/.test(x)) : [];
  const dica = s ? [s.duracao, extra.join(', '), cat.nota].filter(Boolean).join('. ') : x.dica;
  $('#bn-auto').innerHTML = `
    <p class="dica">${esc(dica)}</p>
    ${x.efeito ? '' : '<p class="dica">O app não tem os números desta magia. Preencha o que ela muda.</p>'}
    ${s ? `<button type="button" class="link" data-acao="info-srd" data-id="${esc(s.id)}">Ver descrição</button>` : ''}`;
  $('#bn-auto').hidden = false;
}

function receberBonus() {
  const nome = $('#bn-nome').value.trim();
  if (!nome) return toast('Dê um nome ao bônus', 'aviso');
  const conhecido = acharBonus(nome);
  const link = urlSegura($('#bn-link').value, true);
  if (!link && $('#bn-link').value.trim()) return toast('Confira o link: ele precisa ser um endereço, como https://site.com', 'aviso');
  const val = (id) => $(`#bn-${id}`).value.trim().replace(/^\+/, '');
  const vant = {}; // a vantagem em resistências do bônus conhecido pode ser só de um atributo (Velocidade: Destreza)
  for (const b of $$('[data-acao="bn-van"][aria-pressed="true"]')) vant[b.dataset.id] = b.dataset.id === 'resist' ? conhecido?.efeito?.vant?.resist || 'todas' : true;
  const custom = {
    ca: Number(val('ca')) || 0, desloc: Number(val('desloc')) || 0,
    ataque: val('ataque'), dano: val('dano'), resist: val('resist'), teste: val('teste'),
    vant, umaVez: $('#bn-umavez').checked, pvTemp: Number(val('temp')) || 0,
    texto: $('#bn-texto').value.trim(), link,
  };
  const alvos = $$('[data-acao="bn-alvo"][aria-pressed="true"]').map((b) => (b.dataset.id === 'eu' ? { tipo: 'eu' } : { tipo: 'comp', uid: b.dataset.id }));
  if (!alvos.length) return toast('Escolha quem recebe o bônus', 'aviso');
  const s = conhecido?.magia;
  const ef = criarEfeito({ nome: conhecido?.nome || nome, srd: s?.id || '', alvos, nivel: s?.nivel || 0, proprio: false, rodadas: Number($('#bn-duracao').value) || 0, custom });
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

registrar('bn-escolher', (alvo) => escolherBonus(achados[Number(alvo.dataset.k)]));
registrar('bn-receber', () => receberBonus());
