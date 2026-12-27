// Grupo do modo mestre: cartões dos personagens com o que o mestre consulta na mesa.

import { toast } from '../interface.js';
import { pontoCor } from '../nucleo/cor.js';
import { $, esc, M, pjPorUid, acao, editor, desenhos } from './estado.js';
import { pjNovo, salvarCamp, mudou } from './dados.js';
import { abrirFolha, fecharFolha } from './folha.js';
import { copiarFoto } from './retrato.js';
import { cartaoConvite } from './cartao-convite.js';
import { cartaoPersonagem } from './cartao-personagem.js';
import { conferirLinks, guardarFicha, porNoCartao } from './fichas-grupo.js';
import { prepararPrevias } from './previa-ficha.js';
import { editarUso } from './usos.js';

function abaGrupo() {
  const pjs = M.camp.pjs;
  queueMicrotask(() => { prepararPrevias(); conferirLinks(); });
  return `
    <section class="cartao">
      <h2>Grupo ${pjs.length ? `<small>${pjs.length}</small>` : ''}</h2>
      ${pjs.length ? `<div class="m-tabela-rolar"><table class="m-tabela">
        <thead><tr><th>Personagem</th><th>CA</th><th>Perc.</th><th>Intu.</th><th>Inv.</th><th>CD</th></tr></thead>
        <tbody>${pjs.map((p) => `<tr><td><button type="button" class="link m-ver-pj" data-m="ver-pj" data-uid="${p.uid}">${pontoCor(p.cor)}${esc(p.nome || 'Sem nome')}</button>${p.jogador ? `<small>${esc(p.jogador)}</small>` : ''}</td><td>${esc(p.ca) || '–'}</td><td>${esc(p.perc) || '–'}</td><td>${esc(p.intu) || '–'}</td><td>${esc(p.inv) || '–'}</td><td>${esc(p.cd) || '–'}</td></tr>`).join('')}</tbody>
      </table></div>`
        : '<p class="dica">Convide os jogadores e cada ficha vira um personagem aqui. Quem não usa o app, cadastre à mão.</p>'}
      <div class="botoes">
        <button type="button" class="botao destaque" data-m="novo-pj">+ Personagem</button>
        <button type="button" class="botao" data-m="pj-local">Copiar de uma ficha</button>
      </div>
      <p class="dica abaixo">Link de ficha aberto no modo mestre também entra no grupo.</p>
    </section>
    ${pjs.map(cartaoPersonagem).join('')}
    ${cartaoConvite()}`;
}

/**
 * Recebe uma ficha (do link ou deste aparelho) e cria ou atualiza o cartão dela: o do mesmo link ou o de mesmo nome.
 * `link`: código do link de leitura, para o cartão seguir a ficha; `em`: de quando ela é.
 */
export function adicionarFicha(ficha, { link = '', em = Date.now() } = {}) {
  if (!M.camp) return;
  const { nome } = M.ctx.resumirFicha(ficha);
  let pj = (link && M.camp.pjs.find((p) => p.link === link))
    || M.camp.pjs.find((p) => nome.trim() && p.nome.trim().toLowerCase() === nome.trim().toLowerCase());
  const igual = Boolean(pj);
  if (!igual) M.camp.pjs.push(pj = pjNovo());
  porNoCartao(pj, ficha);
  if (link) pj.link = link;
  guardarFicha(pj, ficha, em);
  M.abertas.add(pj.uid);
  salvarCamp();
  copiarFoto(pj, ficha.historia?.foto);
  M.aba = 'grupo';
  sessionStorage.setItem('ficha-dnd:abaMestre', M.aba);
  M.ctx.render();
  toast(`${nome || 'Personagem'} ${igual ? 'atualizado' : 'entrou'} no grupo`, 'sucesso');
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
