// Guia opcional de criação: nome, raça, classe, atributos (conjunto padrão), antecedente, perícias, equipamento, nível e PV.
// Nada muda na ficha até o último passo; "Pular" deixa a ficha em branco.
import { guardarBonusDoGuia } from '../nucleo/origem.js';
import { ATRIBUTOS, CLASSES, RACAS, PERICIAS, racaPorId, classePorId, novaClasse, novoUid, bonusVazio, modificador, comSinal } from '../regras.js';
import { carregarDados, ARMAS } from '../dados/carregar.js';
import { ataqueDaArma } from '../magias/ataques-prontos.js';
import { aplicarRaca, aplicarPresetClasse, aplicarSubclasseConjuradora } from '../abas/ficha.js';
import { descricaoRegra, descricaoAntecedente } from '../dados/descricoes-regras.js';
import { MAGIAS } from '../nucleo/catalogo.js';
import { filtrarFontes } from '../nucleo/fontes.js';
import { adicionarTalento } from '../nucleo/talentos.js';
import { incluirMagia } from '../magias/seletor.js';
import { nivelSubclasse, subclassesDe, pontosAumento, limitesMagia, calcularCA, magiasDisponiveis, listaDeMagias, conjuracaoDe, cabeMagia, htmlSubclasse, htmlAumentos, htmlMagias } from './guia-extras.js';
import { toast, confirmar } from '../interface.js';
import { ficha, salvarAgora, desenhar, irPara } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { focarDeNovo } from '../ui/foco.js';
import { quandoFecharProprio } from '../proprio/janela.js';
import { seloProprio } from '../proprio/marcas.js';

const CONJUNTO = [15, 14, 13, 12, 10, 8];
const BASE = { nome: 1, raca: 1, classe: 1, nivel: 1, atributos: 1, aumentos: 0, subclasse: 0, antecedente: 1, pericias: 1, magias: 0, equipamento: 1, resumo: 1 };
const ORDEM = Object.keys(BASE);
const TITULOS = { nome: 'Quem é o personagem?', raca: 'Escolha a raça', classe: 'Escolha a classe', nivel: 'Qual o nível?', atributos: 'Distribua os atributos', aumentos: 'Aumentos de atributo', subclasse: 'Escolha a subclasse', magias: 'Escolha as magias', antecedente: 'Escolha o antecedente', pericias: 'Escolha as perícias', equipamento: 'Equipamento inicial', resumo: 'Confira e termine' };

let dados = []; // data/guia-criacao.json: classes (perícias, equipamento) e antecedentes
let g = null; // { passo, nome, racaId, classe, atr: {id: valor|''}, extras: [ids] }

const dadosClasse = () => dados.find((d) => d.tipo === 'classe' && d.id === g.classe);
const antecedentes = () => filtrarFontes(dados.filter((d) => d.tipo === 'antecedente'));
const dadosAnt = () => antecedentes().find((a) => a.nome === g.antecedente);
const infoAnt = () => { const a = dadosAnt(); return a ? `${a.ferramentas ? ` <b>Ferramentas:</b> ${esc(a.ferramentas)}.` : ''}${a.idiomas ? ` <b>Idiomas:</b> ${a.idiomas} à escolha.` : ''}` : ''; };
const caracAnt = () => { const c = dadosAnt()?.caracteristica; return c ? `<p class="dica"><b>${esc(c[0])}:</b> ${esc(c[1])}</p>` : ''; };
const periciasAnt = () => antecedentes().find((a) => a.nome === g.antecedente)?.pericias || [];
const periciasOpcoes = () => {
  const o = dadosClasse()?.pericias || [];
  return (o.length ? o : PERICIAS.map((p) => p.id)).filter((id) => !periciasAnt().includes(id));
};
const nomePericia = (id) => PERICIAS.find((p) => p.id === id)?.nome || id;

const classesLista = () => filtrarFontes(CLASSES).filter((c) => c.id !== 'outra');
const racasLista = () => filtrarFontes(RACAS).filter((r) => r.id !== 'outra');
// Bônus à escolha: +1, ou +2 na Linhagem Personalizada. Nas raças `livre`, o 1º é +2 e o 2º +1, ou +1 em três.
const valorExtra = (r, k = 0) => (r?.livre ? (!g.tres && k === 0 ? 2 : 1) : r?.valorEscolha || 1);
const quantos = (r) => (r?.livre ? (g.tres ? 3 : 2) : r?.escolha || 0);

function bonusRaca() {
  const r = racaPorId(g.racaId);
  const b = { ...(r?.bonus || {}) };
  g.extras.forEach((a, k) => { b[a] = (b[a] || 0) + valorExtra(r, k); });
  return b;
}
const valorBase = (a) => (Number(g.atr[a]) || 10) + (bonusRaca()[a] || 0);
const valorFinal = (a) => valorBase(a) + (g.asi[a] || 0);

/** Passos que valem para este personagem (aumentos, subclasse e magias dependem de classe e nível). */
function passos() {
  const sub = nivelSubclasse(g.classe);
  return ORDEM.filter((p) => BASE[p]
    || (p === 'aumentos' && pontosAumento(g.classe, g.nivel) > 0)
    || (p === 'subclasse' && sub > 0 && g.nivel >= sub)
    || (p === 'magias' && (limites().truques || limites().magias)));
}

function limites() {
  const { id, c } = conjuracaoDe(g, classePorId(g.classe));
  return limitesMagia(dados.find((d) => d.tipo === 'conjuracao' && d.id === id), c, g.nivel, modificador(valorFinal(c?.atrConj || 'int')));
}

/** Mantém as escolhas coerentes quando algo anterior muda (classe, nível, atributos). */
function ajustar() {
  const total = pontosAumento(g.classe, g.nivel);
  let usados = 0;
  for (const a of ATRIBUTOS) {
    g.asi[a.id] = Math.max(0, Math.min(g.asi[a.id] || 0, total - usados, 20 - valorBase(a.id)));
    usados += g.asi[a.id];
  }
  if (g.subclasse && (g.nivel < nivelSubclasse(g.classe) || !subclassesDe(g.classe).some((x) => x.id === g.subclasse))) g.subclasse = '';
  const lim = limites();
  const ok = new Set(magiasDisponiveis(listaDeMagias(g), lim.circulo).map((m) => m.id));
  const nv = (id) => MAGIAS.find((m) => m.id === id)?.nivel;
  let t = 0;
  let m = 0;
  g.magiasEsc = g.magiasEsc.filter((id) => ok.has(id) && (nv(id) === 0 ? ++t <= lim.truques : ++m <= lim.magias));
  const abas = [...(lim.truques ? [0] : []), ...(lim.magias ? Array.from({ length: lim.circulo }, (_, i) => i + 1) : [])];
  if (abas.length && !abas.includes(g.circuloVer)) g.circuloVer = abas[0];
}

function pvInicial() {
  const c = classePorId(g.classe);
  const faces = Number(String(c?.dv || 'd8').replace(/\D/g, '')) || 8;
  // Tenacidade Anã e Resiliência Dracônica: +1 PV por nível cada.
  const extra = (g.racaId === 'anao-colina' ? 1 : 0) + (g.classe === 'feiticeiro' && g.subclasse === 'draconica' ? 1 : 0);
  const con = modificador(valorFinal('con'));
  const subidas = (g.nivel - 1) * Math.max(1, Math.floor(faces / 2) + 1 + con + extra); // média por nível acima do 1º
  return Math.max(1, faces + con + extra) + subidas;
}

function podeAvancar() {
  if (g.passo === 'raca') return !!g.racaId && g.extras.length === quantos(racaPorId(g.racaId));
  if (g.passo === 'classe') return !!g.classe;
  if (g.passo === 'atributos') return Object.values(g.atr).every((v) => v !== '');
  if (g.passo === 'pericias') return g.pericias.length === (dadosClasse()?.qtd || 0);
  return true;
}

function htmlPasso() {
  if (g.passo === 'nome') {
    return `<label class="campo"><span>Nome (pode deixar para depois)</span><input id="gc-nome" type="text" value="${esc(g.nome)}" autocomplete="off" enterkeyhint="next"></label>
      <p class="dica">O guia é opcional: toque no X para pular e preencher a ficha à mão. Nada muda na ficha antes do último passo.</p>`;
  }
  if (g.passo === 'raca') {
    const r = racaPorId(g.racaId);
    const pede = !r?.escolha ? '' : r.livre
      ? `<div class="tags" role="group" aria-label="Como dividir o bônus"><button type="button" class="tag todas" data-acao="gc-modo" data-tres="" aria-pressed="${!g.tres}">+2 e +1</button><button type="button" class="tag todas" data-acao="gc-modo" data-tres="1" aria-pressed="${!!g.tres}">+1 em três</button></div><p class="dica">${g.tres ? 'Escolha três atributos.' : 'Toque primeiro no atributo do +2, depois no do +1.'}</p>`
      : `<p class="dica">Escolha ${r.escolha} ${r.escolha > 1 ? 'atributos' : 'atributo'} para +${valorExtra(r)}:</p>`;
    const extra = r?.escolha ? `${pede}<div class="tags">${ATRIBUTOS.filter((a) => !(a.id in r.bonus)).map((a) => `<button type="button" class="tag todas" data-acao="gc-extra" data-id="${a.id}" aria-pressed="${g.extras.includes(a.id)}">${a.sigla}</button>`).join('')}</div>` : '';
    return `<div class="tags gc-lista">${racasLista().map((x) => `<button type="button" class="tag todas" data-acao="gc-raca" data-id="${x.id}" aria-pressed="${x.id === g.racaId}">${esc(x.nome)}${x.proprio ? ` ${seloProprio('Própria')}` : ''}</button>`).join('')}</div>
      <button type="button" class="link" data-acao="proprio-criar" data-cat="raca">Criar raça própria</button>
      ${r ? `<div class="gc-info"><p>${esc(descricaoRegra('raca', r.id))}</p><p class="dica"><b>Atributos:</b> ${Object.entries(r.bonus).map(([a, v]) => `${comSinal(v)} ${a.toUpperCase()}`).join(', ')}${r.livre ? '+2 e +1, ou +1 em três, à escolha' : r.escolha ? `${Object.keys(r.bonus).length ? ' e ' : ''}+${valorExtra(r)} em ${r.escolha} à escolha` : ''}. <b>Deslocamento:</b> ${esc(r.desloc)}.</p><ul class="lista-simples">${r.tracos.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>${extra}</div>` : ''}`;
  }
  if (g.passo === 'classe') {
    const c = classePorId(g.classe);
    return `<div class="tags gc-lista">${classesLista().map((x) => `<button type="button" class="tag todas" data-acao="gc-classe" data-id="${x.id}" aria-pressed="${x.id === g.classe}">${esc(x.nome)}</button>`).join('')}</div>
      ${c ? `<div class="gc-info"><p>${esc(descricaoRegra('classe', c.id))}</p><p class="dica">Dado de vida <b>${esc(c.dv)}</b>${c.conj !== 'nenhuma' ? ' · conjuradora' : ''}. Resistências: ${(c.resist || []).map((a) => a.toUpperCase()).join(', ') || '—'}.</p></div>` : ''}`;
  }
  if (g.passo === 'nivel') {
    return `<p class="dica">Para começar do 1º nível, deixe 1. Os PV usam a média do dado de vida em cada nível.</p>
      <div class="tags gc-niveis">${Array.from({ length: 20 }, (_, i) => i + 1).map((n) => `<button type="button" class="tag todas" data-acao="gc-nivel" data-n="${n}" aria-pressed="${n === g.nivel}">${n}</button>`).join('')}</div>
      ${g.nivel >= 4 ? '<p class="dica">Aumentos de atributo, talentos e subclasse dos níveis mais altos você completa depois nas abas Ficha e Características.</p>' : ''}`;
  }
  if (g.passo === 'atributos') {
    const usados = Object.values(g.atr).filter((v) => v !== '').map(Number);
    return `<p class="dica">Conjunto padrão: 15, 14, 13, 12, 10 e 8, um para cada atributo. O bônus da raça é somado depois.</p>
      <div class="gc-atrs">${ATRIBUTOS.map((a) => {
        const dispo = CONJUNTO.filter((v) => !usados.includes(v) || Number(g.atr[a.id]) === v);
        return `<label class="campo"><span>${a.nome}${bonusRaca()[a.id] ? ` <small>${comSinal(bonusRaca()[a.id])} da raça</small>` : ''}</span>
          <select data-gc-atr="${a.id}"><option value="">—</option>${dispo.map((v) => `<option value="${v}" ${Number(g.atr[a.id]) === v && g.atr[a.id] !== '' ? 'selected' : ''}>${v}</option>`).join('')}</select>${g.atr[a.id] !== '' ? `<small>Total ${valorFinal(a.id)} (${comSinal(modificador(valorFinal(a.id)))})</small>` : ''}</label>`;
      }).join('')}</div>`;
  }
  if (g.passo === 'aumentos') return htmlAumentos(g, valorBase);
  if (g.passo === 'subclasse') return htmlSubclasse(g, classePorId(g.classe)?.nome || '');
  if (g.passo === 'magias') return htmlMagias(g, limites());
  if (g.passo === 'antecedente') {
    return `<p class="dica">Dá duas perícias. Pode pular e preencher depois.</p><div class="tags gc-lista">${antecedentes().map((a) => `<button type="button" class="tag todas" data-acao="gc-antecedente" data-nome="${esc(a.nome)}" aria-pressed="${a.nome === g.antecedente}">${esc(a.nome)}</button>`).join('')}</div>
      ${g.antecedente ? `<div class="gc-info"><p>${esc(descricaoAntecedente(g.antecedente))}</p><p class="dica"><b>Perícias:</b> ${periciasAnt().map(nomePericia).join(', ')}.${infoAnt()}</p>${caracAnt()}</div>` : ''}`;
  }
  if (g.passo === 'pericias') {
    const qtd = dadosClasse()?.qtd || 0;
    return `<p class="dica">Escolha ${qtd} da classe (${g.pericias.length}/${qtd}).${periciasAnt().length ? ` Do antecedente você já tem ${periciasAnt().map(nomePericia).join(' e ')}.` : ''}</p>
      <div class="tags gc-lista">${periciasOpcoes().map((id) => `<button type="button" class="tag todas" data-acao="gc-pericia" data-id="${id}" aria-pressed="${g.pericias.includes(id)}">${esc(nomePericia(id))}</button>`).join('')}</div>`;
  }
  if (g.passo === 'equipamento') {
    const itens = dadosClasse()?.equip || [];
    return `<p class="dica">Kit comum da classe, para começar rápido. Você pode editar tudo na aba Itens.</p>
      <label class="marcador"><input type="checkbox" id="gc-equip" ${g.equip ? 'checked' : ''}> <span>Adicionar este equipamento ao inventário</span></label>
      <div class="gc-info"><ul class="lista-simples">${itens.map(([n, q]) => `<li>${q > 1 ? `${q}× ` : ''}${esc(n)}</li>`).join('')}</ul></div>`;
  }
  const r = racaPorId(g.racaId);
  const c = classePorId(g.classe);
  return `<p class="nv-titulo">${esc(g.nome || 'Sem nome')} — ${esc(r?.nome || '')} ${esc(c?.nome || '')} ${g.nivel}</p>
    <div class="gc-numeros">${ATRIBUTOS.map((a) => `<div class="gc-numero"><small>${a.sigla}</small><b>${valorFinal(a.id)}</b><small>${comSinal(modificador(valorFinal(a.id)))}</small></div>`).join('')}
      <div class="gc-numero"><small>PV</small><b>${pvInicial()}</b><small>nível ${g.nivel}</small></div></div>
    <div class="gc-info">
    ${g.subclasse ? `<p><b>Subclasse:</b> ${esc(subclassesDe(g.classe).find((x) => x.id === g.subclasse)?.nome || '')}</p>` : ''}
    ${g.magiasEsc.length ? `<p><b>Magias:</b> ${g.magiasEsc.map((id) => esc(MAGIAS.find((m) => m.id === id)?.nome || id)).join(', ')}</p>` : ''}
    ${g.antecedente ? `<p><b>Antecedente:</b> ${esc(g.antecedente)}</p>` : ''}
    <p><b>Perícias:</b> ${[...periciasAnt(), ...g.pericias].map(nomePericia).join(', ') || '—'}</p>
    <p class="dica">${g.equip ? 'Equipamento do kit será adicionado.' : 'Sem equipamento inicial.'} Magias e detalhes você completa depois na ficha.</p></div>`;
}

/** O que falta para o botão Avançar liberar, em linguagem de gente. */
function faltaTexto() {
  if (podeAvancar()) return '';
  if (g.passo === 'raca') return g.racaId ? `Escolha mais ${quantos(racaPorId(g.racaId)) - g.extras.length} atributo(s) para o bônus.` : 'Escolha uma raça para continuar.';
  if (g.passo === 'classe') return 'Escolha uma classe para continuar.';
  if (g.passo === 'atributos') return `Faltam ${Object.values(g.atr).filter((v) => v === '').length} atributo(s) sem valor.`;
  return `Escolha mais ${(dadosClasse()?.qtd || 0) - g.pericias.length} perícia(s).`;
}

function chaveFoco() {
  const el = document.activeElement;
  if (!el || !$('#gc-corpo').contains(el)) return null;
  if (el.id) return `#${el.id}`;
  const { acao, id, nome, n } = el.dataset;
  const attr = (k, v) => (v === undefined ? '' : `[data-${k}="${CSS.escape(v)}"]`);
  return acao ? `[data-acao="${acao}"]${attr('id', id)}${attr('nome', nome)}${attr('n', n)}` : (el.dataset.gcAtr ? `[data-gc-atr="${el.dataset.gcAtr}"]` : null);
}

function desenharGuia() {
  ajustar();
  const lista = passos();
  const i = lista.indexOf(g.passo);
  const ultimo = i === lista.length - 1;
  const corpo = $('#gc-corpo');
  const foco = chaveFoco();
  const mudouPasso = corpo.dataset.passo !== g.passo;
  corpo.dataset.passo = g.passo;
  $('#gc-titulo').textContent = TITULOS[g.passo];
  $('#gc-passo').textContent = `Passo ${i + 1} de ${lista.length}`;
  $('#gc-barra').style.width = `${((i + 1) / lista.length) * 100}%`;
  corpo.innerHTML = htmlPasso();
  if (mudouPasso) corpo.scrollTop = 0;
  else if (foco) focarDeNovo(corpo.querySelector(foco), { preventScroll: true });
  if (mudouPasso && g.passo === 'nome') $('#gc-nome')?.focus();
  $('#gc-voltar').hidden = i === 0;
  const prox = $('#gc-proximo');
  prox.textContent = ultimo ? 'Criar ficha' : 'Avançar';
  prox.disabled = !podeAvancar();
  $('#gc-falta').textContent = faltaTexto();
}

function terminar() {
  const c = ficha.classes[0] || (ficha.classes[0] = novaClasse());
  ficha.nome = g.nome.trim();
  ficha.racaId = g.racaId;
  aplicarRaca('');
  c.classe = g.classe;
  aplicarPresetClasse(c, '');
  for (const a of ATRIBUTOS) ficha.atr[a.id] = valorFinal(a.id);
  guardarBonusDoGuia(ficha, racaPorId(g.racaId), g.extras);
  c.nivel = g.nivel;
  if (g.subclasse) c.subclasse = g.subclasse;
  aplicarSubclasseConjuradora(c);
  ficha.antecedente = g.antecedente;
  for (const id of [...periciasAnt(), ...g.pericias]) ficha.pericias[id] = 1;
  const ant = dadosAnt();
  if (ant?.caracteristica) ficha.caracteristicas.push({ uid: novoUid(), nome: ant.caracteristica[0], origem: `Antecedente: ${ant.nome}`, tipo: 'P', descricao: ant.caracteristica[1] });
  if (g.equip) {
    if (ant?.po) ficha.moedas.po = (ficha.moedas.po || 0) + ant.po;
    for (const [nome, qtd, peso, descricao] of [...(dadosClasse()?.equip || []), ...(ant?.equip || [])]) {
      ficha.inventario.push({ uid: novoUid(), nome, qtd, peso, descricao, magico: false, sintonia: false, sintonizado: false, bonus: bonusVazio() });
    }
  }
  for (const id of g.magiasEsc) {
    const m = MAGIAS.find((x) => x.id === id);
    if (!m) continue;
    incluirMagia(m, c.uid);
    if (limites().modo === 'preparadas' && m.nivel > 0) ficha.magia.lista.at(-1).preparada = true;
  }
  // As armas do kit já entram nos ataques da Mesa.
  if (g.equip) {
    const nomes = new Set([...(dadosClasse()?.equip || []), ...(dadosAnt()?.equip || [])].map(([n]) => n.toLowerCase()));
    for (const w of ARMAS.filter((a) => nomes.has(a.nome.toLowerCase()))) ficha.ataques.push({ uid: novoUid(), ...ataqueDaArma(w) });
  }
  ficha.ca = calcularCA(g.classe, g.equip ? dadosClasse()?.equip : [], Object.fromEntries(ATRIBUTOS.map((x) => [x.id, modificador(valorFinal(x.id))])), g.subclasse, racaPorId(g.racaId)?.caBase);
  ficha.pv.max = pvInicial();
  ficha.pv.atual = ficha.pv.max;
  if (ant?.talento) adicionarTalento(ficha, ant.talento); // depois dos PV: o Vigoroso soma em cima deles
  salvarAgora(ficha);
  desenhar();
  irPara('ficha');
  toast('Ficha criada pelo guia', 'sucesso');
}

export async function abrirGuiaCriacao() {
  try { dados = await carregarDados('guia-criacao'); } catch { dados = []; }
  g = { passo: 'nome', nivel: 1, subclasse: '', asi: Object.fromEntries(ATRIBUTOS.map((a) => [a.id, 0])), magiasEsc: [], circuloVer: 0, antecedente: '', pericias: [], equip: true, nome: ficha.nome || '', racaId: '', classe: '', atr: Object.fromEntries(ATRIBUTOS.map((a) => [a.id, ''])), extras: [] };
  $('#gc-corpo').dataset.passo = '';
  $('#guia-criacao').showModal();
  desenharGuia();
}

registrar('guia-criacao', abrirGuiaCriacao);
/** Fecha o guia; com escolhas feitas, pergunta antes de jogar fora. */
async function sairDoGuia() {
  if ((g?.racaId || g?.classe || g?.nome !== (ficha.nome || ''))
    && !await confirmar({ titulo: 'Sair do guia?', texto: 'As escolhas feitas até aqui se perdem.', botao: 'Sair' })) return;
  $('#guia-criacao').close();
}
registrar('gc-pular', sairDoGuia);
// Esc e o botão voltar passam pela mesma pergunta (antes do fechamento padrão das janelas).
window.addEventListener('cancel', (ev) => {
  if (ev.target.id !== 'guia-criacao') return;
  ev.preventDefault();
  sairDoGuia();
}, true);
registrar('gc-voltar', () => { const l = passos(); g.passo = l[Math.max(0, l.indexOf(g.passo) - 1)]; desenharGuia(); });
registrar('gc-proximo', () => {
  if (!podeAvancar()) return;
  if (g.passo === 'resumo') { $('#guia-criacao').close(); terminar(); return; }
  const l = passos();
  g.passo = l[l.indexOf(g.passo) + 1];
  desenharGuia();
});
quandoFecharProprio(() => { if (g && $('#guia-criacao')?.open && g.passo === 'raca') desenharGuia(); }); // raça criada pelo botão do passo
registrar('gc-raca', (alvo) => { g.racaId = alvo.dataset.id; g.extras = []; desenharGuia(); });
registrar('gc-modo', (alvo) => { g.tres = Boolean(alvo.dataset.tres); g.extras = []; desenharGuia(); });
registrar('gc-extra', (alvo) => {
  const id = alvo.dataset.id;
  const max = quantos(racaPorId(g.racaId));
  if (g.extras.includes(id)) g.extras = g.extras.filter((x) => x !== id);
  else if (g.extras.length < max) g.extras.push(id);
  desenharGuia();
});
registrar('gc-subclasse', (alvo) => { g.subclasse = g.subclasse === alvo.dataset.id ? '' : alvo.dataset.id; desenharGuia(); });
registrar('gc-asi', (alvo) => { g.asi[alvo.dataset.id] += Number(alvo.dataset.d); desenharGuia(); });
registrar('gc-circulo', (alvo) => { g.circuloVer = Number(alvo.dataset.n); desenharGuia(); });
registrar('gc-magia', (alvo) => {
  const id = alvo.dataset.id;
  if (g.magiasEsc.includes(id)) g.magiasEsc = g.magiasEsc.filter((x) => x !== id);
  else if (cabeMagia(g, limites(), id)) g.magiasEsc.push(id);
  desenharGuia();
});
registrar('gc-nivel', (alvo) => { g.nivel = Number(alvo.dataset.n); desenharGuia(); });
registrar('gc-classe', (alvo) => { g.classe = alvo.dataset.id; g.pericias = []; desenharGuia(); });
registrar('gc-antecedente', (alvo) => {
  g.antecedente = g.antecedente === alvo.dataset.nome ? '' : alvo.dataset.nome;
  g.pericias = g.pericias.filter((id) => !periciasAnt().includes(id));
  desenharGuia();
});
registrar('gc-pericia', (alvo) => {
  const id = alvo.dataset.id;
  if (g.pericias.includes(id)) g.pericias = g.pericias.filter((x) => x !== id);
  else if (g.pericias.length < (dadosClasse()?.qtd || 0)) g.pericias.push(id);
  desenharGuia();
});

const dlg = $('#guia-criacao');
dlg.addEventListener('input', (ev) => {
  if (ev.target.id === 'gc-nome') g.nome = ev.target.value;
  if (ev.target.id === 'gc-equip') g.equip = ev.target.checked;
});
dlg.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.id === 'gc-nome') { ev.preventDefault(); $('#gc-proximo').click(); }
});
dlg.addEventListener('change', (ev) => {
  const a = ev.target.dataset?.gcAtr;
  if (!a) return;
  g.atr[a] = ev.target.value;
  desenharGuia();
});
