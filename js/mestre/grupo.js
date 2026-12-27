// Grupo do modo mestre: cartões dos personagens com o que o mestre consulta na mesa.

import { toast, confirmar } from '../interface.js';
import { pontoCor } from '../nucleo/cor.js';
import { $, esc, M, pjPorUid, acao, editor, desenhos } from './estado.js';
import { pjNovo, salvarCamp, mudou } from './dados.js';
import { abrirFolha, fecharFolha } from './folha.js';
import { tirarDoCombate } from './combate.js';
import { copiarFoto } from './retrato.js';
import { statDaFicha } from './ficha-jogador.js';
import { cartaoConvite, botaoVerFicha } from './cartao-convite.js';
import { htmlUsosDoCartao, editarUso } from './usos.js';

const CAMPOS_PJ = [['ca', 'CA'], ['pvMax', 'PV máximo'], ['cd', 'CD de magia'], ['perc', 'Percepção passiva'], ['intu', 'Intuição passiva'], ['inv', 'Investigação passiva']];

function abaGrupo() {
  const pjs = M.camp.pjs;
  return `
    <section class="cartao">
      <h2>Grupo ${pjs.length ? `<small>${pjs.length}</small>` : ''}</h2>
      ${pjs.length ? `<div class="m-tabela-rolar"><table class="m-tabela">
        <thead><tr><th>Personagem</th><th>CA</th><th>Perc.</th><th>Intu.</th><th>Inv.</th><th>CD</th></tr></thead>
        <tbody>${pjs.map((p) => `<tr><td><button type="button" class="link m-ver-pj" data-m="ver-pj" data-uid="${p.uid}">${pontoCor(p.cor)}${esc(p.nome || 'Sem nome')}</button>${p.jogador ? `<small>${esc(p.jogador)}</small>` : ''}</td><td>${esc(p.ca) || '–'}</td><td>${esc(p.perc) || '–'}</td><td>${esc(p.intu) || '–'}</td><td>${esc(p.inv) || '–'}</td><td>${esc(p.cd) || '–'}</td></tr>`).join('')}</tbody>
      </table></div>`
        : '<p class="dica">Cadastre cada personagem com o que você costuma consultar na mesa. Leva menos de um minuto e só muda quando alguém sobe de nível.</p>'}
      <div class="botoes">
        <button type="button" class="botao destaque" data-m="novo-pj">+ Personagem</button>
        <button type="button" class="botao" data-m="pj-local">Copiar de uma ficha</button>
      </div>
      <p class="dica abaixo">Quem não quer ligar a ficha à campanha pode mandar uma vez só, pelo link de "Compartilhar ficha". Aberto aqui, o link deixa pôr a ficha no grupo.</p>
    </section>
    ${cartaoConvite()}
    ${pjs.map((p) => `
    <section class="cartao m-pj m-reg" id="pj-${p.uid}">
      <details data-chave="pj:${p.uid}" ${M.abertas.has(p.uid) ? 'open' : ''}>
      <summary><b class="h2-titulo">${pontoCor(p.cor)}${esc(p.nome || 'Sem nome')}</b><small>${[p.classe && esc(p.classe), p.jogador && esc(p.jogador)].filter(Boolean).join(' · ')}</small></summary>
      <div class="grade-2">
        <label class="campo"><span>Personagem</span><input data-m-pj="${p.uid}" data-k="nome" value="${esc(p.nome)}" autocomplete="off"></label>
        <label class="campo"><span>Jogador</span><input data-m-pj="${p.uid}" data-k="jogador" value="${esc(p.jogador)}" autocomplete="off"></label>
      </div>
      <label class="campo m-espaco"><span>Classe e nível</span><input data-m-pj="${p.uid}" data-k="classe" value="${esc(p.classe)}" autocomplete="off" placeholder="Ex.: Guerreiro 5"></label>
      <div class="grade-3 m-espaco">
        ${CAMPOS_PJ.map(([k, n]) => `<label class="campo"><span>${n}</span><input data-m-pj="${p.uid}" data-k="${k}" value="${esc(p[k])}" inputmode="numeric" autocomplete="off"></label>`).join('')}
      </div>
      <label class="campo m-espaco"><span>Notas (idiomas, vínculos, segredos)</span><textarea data-m-pj="${p.uid}" data-k="notas" rows="2">${esc(p.notas)}</textarea></label>
      ${htmlUsosDoCartao(p)}
      ${p.atualizado ? `<p class="dica abaixo">Copiado da ficha em ${esc(p.atualizado)}.</p>` : ''}
      <div class="mv-acoes m-espaco">${botaoVerFicha(p.uid)}<button type="button" class="link perigo-texto" data-m="excluir-pj" data-uid="${p.uid}">Excluir</button></div>
      </details>
    </section>`).join('')}`;
}

/** Recebe uma ficha (do link ou deste aparelho) e cria ou atualiza o cartão de mesmo nome. */
export function adicionarFicha(ficha) {
  if (!M.camp) return;
  const r = M.ctx.resumirFicha(ficha);
  const hoje = new Date().toLocaleDateString('pt-BR');
  let pj = M.camp.pjs.find((p) => p.nome.trim().toLowerCase() === r.nome.trim().toLowerCase() && r.nome.trim());
  const igual = Boolean(pj);
  if (igual) Object.assign(pj, { ...r, jogador: pj.jogador, notas: pj.notas, atualizado: hoje });
  else M.camp.pjs.push(pj = pjNovo({ ...r, atualizado: hoje }));
  pj.stat = statDaFicha(ficha);
  salvarCamp();
  copiarFoto(pj, ficha.historia?.foto);
  M.aba = 'grupo';
  sessionStorage.setItem('ficha-dnd:abaMestre', M.aba);
  M.ctx.render();
  toast(`${r.nome || 'Personagem'} ${igual ? 'atualizado' : 'entrou'} no grupo`, 'sucesso');
}

desenhos.grupo = abaGrupo;

acao('ver-pj', (alvo, uid) => {
  M.abertas.add(uid);
  const d = $(`#pj-${uid} details`);
  if (d) { d.open = true; d.closest('section').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
});
acao('novo-pj', () => {
  const p = pjNovo();
  M.camp.pjs.push(p);
  M.abertas.add(p.uid);
  mudou();
  const el = $(`#pj-${p.uid}`);
  el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => $(`[data-m-pj="${p.uid}"][data-k="nome"]`)?.focus(), 350);
});
acao('excluir-pj', async (alvo, uid) => {
  const p = pjPorUid(uid);
  const ok = await confirmar({ titulo: `Tirar ${p?.nome || 'este personagem'} do grupo?`, texto: 'Só o cartão do modo mestre é apagado. A ficha do jogador não muda.', botao: 'Tirar' });
  if (!ok) return;
  M.camp.pjs = M.camp.pjs.filter((x) => x.uid !== uid);
  for (const x of M.camp.combate.lista.filter((c) => c.ref === uid)) tirarDoCombate(x.uid, M.larga);
  mudou();
});
acao('pj-local', () => abrirFolha({ tipo: 'pj-local' }));
acao('pegar-ficha', (alvo) => {
  const f = M.ctx.listarFichas().find((x) => x.id === alvo.dataset.id);
  fecharFolha();
  if (f) adicionarFicha(f);
});

editor((el, ev) => {
  if (!el.dataset?.mPj) return false;
  const p = pjPorUid(el.dataset.mPj);
  if (!p) return true;
  if (el.dataset.uso) {
    editarUso(p, el.dataset.uso, el.dataset.k, el.value);
    salvarCamp();
    // Sem redesenhar: trocaria o campo em que a pessoa acabou de tocar. Só o número volta ao limite.
    if (ev.type === 'change' && el.dataset.k === 'max') el.value = p.usos.find((u) => u.id === el.dataset.uso)?.max || '';
    return true;
  }
  p[el.dataset.k] = el.value;
  if (el.dataset.k === 'nome') {
    for (const x of M.camp.combate.lista) if (x.ref === p.uid) x.nome = el.value || 'Sem nome';
    const h = el.closest('section')?.querySelector('.h2-titulo');
    if (h) h.textContent = el.value || 'Sem nome';
  }
  salvarCamp();
  if (ev.type === 'change') M.ctx.render();
  return true;
});
