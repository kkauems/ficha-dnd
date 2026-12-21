// Guia opcional de criação: nome, raça, classe, atributos (conjunto padrão) e PV do 1º nível.
// Nada muda na ficha até o último passo; "Pular" deixa a ficha em branco.
import { ATRIBUTOS, CLASSES, RACAS, racaPorId, classePorId, novaClasse, modificador, comSinal } from '../regras.js';
import { aplicarRaca, aplicarPresetClasse } from '../abas/ficha.js';
import { descricaoRegra } from '../dados/descricoes-regras.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar, irPara } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';

const CONJUNTO = [15, 14, 13, 12, 10, 8];
const PASSOS = ['nome', 'raca', 'classe', 'atributos', 'resumo'];
const TITULOS = { nome: 'Quem é o personagem?', raca: 'Escolha a raça', classe: 'Escolha a classe', atributos: 'Distribua os atributos', resumo: 'Confira e termine' };

let g = null; // { passo, nome, racaId, classe, atr: {id: valor|''}, extras: [ids] }

const classesLista = () => CLASSES.filter((c) => c.id !== 'outra');
const racasLista = () => RACAS.filter((r) => r.id !== 'outra');

function bonusRaca() {
  const r = racaPorId(g.racaId);
  const b = { ...(r?.bonus || {}) };
  for (const a of g.extras) b[a] = (b[a] || 0) + 1;
  return b;
}
const valorFinal = (a) => (Number(g.atr[a]) || 10) + (bonusRaca()[a] || 0);

function pvInicial() {
  const c = classePorId(g.classe);
  const faces = Number(String(c?.dv || 'd8').replace(/\D/g, '')) || 8;
  return Math.max(1, faces + modificador(valorFinal('con')) + (g.racaId === 'anao-colina' ? 1 : 0));
}

function podeAvancar() {
  if (g.passo === 'raca') return !!g.racaId && g.extras.length === (racaPorId(g.racaId)?.escolha || 0);
  if (g.passo === 'classe') return !!g.classe;
  if (g.passo === 'atributos') return Object.values(g.atr).every((v) => v !== '');
  return true;
}

function htmlPasso() {
  if (g.passo === 'nome') {
    return `<label class="campo"><span>Nome (pode deixar para depois)</span><input id="gc-nome" type="text" value="${esc(g.nome)}" autocomplete="off"></label>`;
  }
  if (g.passo === 'raca') {
    const r = racaPorId(g.racaId);
    const extra = r?.escolha ? `<p class="dica">Escolha ${r.escolha} atributos para +1:</p><div class="tags">${ATRIBUTOS.filter((a) => !(a.id in r.bonus)).map((a) => `<button type="button" class="tag todas" data-acao="gc-extra" data-id="${a.id}" aria-pressed="${g.extras.includes(a.id)}">${a.sigla}</button>`).join('')}</div>` : '';
    return `<div class="tags">${racasLista().map((x) => `<button type="button" class="tag todas" data-acao="gc-raca" data-id="${x.id}" aria-pressed="${x.id === g.racaId}">${esc(x.nome)}</button>`).join('')}</div>
      ${r ? `<p class="dica">${esc(descricaoRegra('raca', r.id))}</p><p class="dica"><b>Atributos:</b> ${Object.entries(r.bonus).map(([a, v]) => `${comSinal(v)} ${a.toUpperCase()}`).join(', ')}${r.escolha ? ` e +1 em ${r.escolha} à escolha` : ''}. <b>Deslocamento:</b> ${esc(r.desloc)}.</p><ul class="lista-simples">${r.tracos.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>${extra}` : ''}`;
  }
  if (g.passo === 'classe') {
    const c = classePorId(g.classe);
    return `<div class="tags">${classesLista().map((x) => `<button type="button" class="tag todas" data-acao="gc-classe" data-id="${x.id}" aria-pressed="${x.id === g.classe}">${esc(x.nome)}</button>`).join('')}</div>
      ${c ? `<p class="dica">${esc(descricaoRegra('classe', c.id))}</p><p class="dica">Dado de vida <b>${esc(c.dv)}</b>${c.conj !== 'nenhuma' ? ' · conjuradora' : ''}. Resistências: ${(c.resist || []).map((a) => a.toUpperCase()).join(', ') || '—'}.</p>` : ''}`;
  }
  if (g.passo === 'atributos') {
    const usados = Object.values(g.atr).filter((v) => v !== '').map(Number);
    return `<p class="dica">Conjunto padrão: 15, 14, 13, 12, 10 e 8, um para cada atributo. O bônus da raça é somado depois.</p>
      ${ATRIBUTOS.map((a) => {
        const dispo = CONJUNTO.filter((v) => !usados.includes(v) || Number(g.atr[a.id]) === v);
        return `<label class="campo"><span>${a.nome} ${bonusRaca()[a.id] ? `(${comSinal(bonusRaca()[a.id])} da raça)` : ''}</span>
          <select data-gc-atr="${a.id}"><option value="">—</option>${dispo.map((v) => `<option value="${v}" ${Number(g.atr[a.id]) === v && g.atr[a.id] !== '' ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
      }).join('')}`;
  }
  const r = racaPorId(g.racaId);
  const c = classePorId(g.classe);
  return `<p class="nv-titulo">${esc(g.nome || 'Sem nome')} — ${esc(r?.nome || '')} ${esc(c?.nome || '')} 1</p>
    <ul class="lista-simples">${ATRIBUTOS.map((a) => `<li>${a.sigla} <b>${valorFinal(a.id)}</b> (${comSinal(modificador(valorFinal(a.id)))})</li>`).join('')}</ul>
    <p class="nv-pv">PV no 1º nível: <b>${pvInicial()}</b></p>
    <p class="dica">Depois, na ficha: marque as perícias da classe e do antecedente, adicione equipamento e magias.</p>`;
}

function desenharGuia() {
  const i = PASSOS.indexOf(g.passo);
  const ultimo = i === PASSOS.length - 1;
  $('#gc-titulo').textContent = `${TITULOS[g.passo]} (${i + 1}/${PASSOS.length})`;
  $('#gc-corpo').innerHTML = htmlPasso();
  $('#gc-voltar').hidden = i === 0;
  const prox = $('#gc-proximo');
  prox.textContent = ultimo ? 'Criar ficha' : 'Avançar';
  prox.disabled = !podeAvancar();
}

function terminar() {
  const c = ficha.classes[0] || (ficha.classes[0] = novaClasse());
  ficha.nome = g.nome.trim();
  ficha.racaId = g.racaId;
  aplicarRaca('');
  c.classe = g.classe;
  aplicarPresetClasse(c, '');
  for (const a of ATRIBUTOS) ficha.atr[a.id] = valorFinal(a.id);
  ficha.racaBonusAplicado = g.racaId;
  ficha.pv.max = pvInicial();
  ficha.pv.atual = ficha.pv.max;
  salvarAgora(ficha);
  desenhar();
  irPara('ficha');
  toast('Ficha criada pelo guia', 'sucesso');
}

export function abrirGuiaCriacao() {
  g = { passo: 'nome', nome: ficha.nome || '', racaId: '', classe: '', atr: Object.fromEntries(ATRIBUTOS.map((a) => [a.id, ''])), extras: [] };
  desenharGuia();
  $('#guia-criacao').showModal();
}

registrar('guia-criacao', abrirGuiaCriacao);
registrar('gc-pular', () => $('#guia-criacao').close());
registrar('gc-voltar', () => { g.passo = PASSOS[Math.max(0, PASSOS.indexOf(g.passo) - 1)]; desenharGuia(); });
registrar('gc-proximo', () => {
  if (!podeAvancar()) return;
  if (g.passo === 'resumo') { $('#guia-criacao').close(); terminar(); return; }
  g.passo = PASSOS[PASSOS.indexOf(g.passo) + 1];
  desenharGuia();
});
registrar('gc-raca', (alvo) => { g.racaId = alvo.dataset.id; g.extras = []; desenharGuia(); });
registrar('gc-extra', (alvo) => {
  const id = alvo.dataset.id;
  const max = racaPorId(g.racaId)?.escolha || 0;
  if (g.extras.includes(id)) g.extras = g.extras.filter((x) => x !== id);
  else if (g.extras.length < max) g.extras.push(id);
  desenharGuia();
});
registrar('gc-classe', (alvo) => { g.classe = alvo.dataset.id; desenharGuia(); });

const dlg = $('#guia-criacao');
dlg.addEventListener('input', (ev) => {
  if (ev.target.id === 'gc-nome') g.nome = ev.target.value;
});
dlg.addEventListener('change', (ev) => {
  const a = ev.target.dataset?.gcAtr;
  if (!a) return;
  g.atr[a] = ev.target.value;
  desenharGuia();
});
