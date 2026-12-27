// Cenas preparadas, na aba Preparação: ordem, anotações, registros do Mundo, encontro e mapa de cada uma.

import { novoUid } from '../regras.js';
import { toast, confirmar } from '../interface.js';
import { ic } from '../icones.js';
import { novoMapa, redimensionar } from '../mapa/regras.js';
import { imagemAberta, reduzirImagem, guardarImagem } from '../mapa/imagem.js';
import { $, esc, M, sessaoPorUid, acao, editor } from './estado.js';
import { TIPOS_MUNDO, salvarCamp, mudou } from './dados.js';
import { abrirRegistro } from './desenho.js';
import { cenaPorUid, moverCena, abrirMapaDaCena } from './cenas-regras.js';
import { soltarImagens } from './imagens.js';
import { mostrarMapa } from './mapa.js';
import { avisarErro } from '../ui/erros.js';

const tipoDe = (r) => TIPOS_MUNDO.find(([k]) => k === r.tipo)?.[1] || '';
/** Nome digitado pela pessoa (fica fora da tradução), ou o texto padrão. */
export const nomeDe = (t, padrao) => (String(t).trim() ? `<span data-sem-traducao>${esc(t)}</span>` : padrao);
export const registrosDe = (cena) => cena.npcs.map((uid) => M.camp.mundo.find((r) => r.uid === uid)).filter(Boolean);
export const encontroDe = (sessao, cena) => sessao.encontros.find((e) => e.uid === cena.encontro) || null;
const resumoDe = (x, c) => {
  const n = registrosDe(c).length;
  return [c.notas.trim() && 'anotações', n && `${n} do Mundo`, encontroDe(x, c) && 'encontro', c.mapa && 'mapa'].filter(Boolean).map((t) => `<span>${t}</span>`).join(' · ');
};

function htmlPreparo(x, c, i) {
  const ligados = registrosDe(c);
  const outros = M.camp.mundo.filter((r) => !c.npcs.includes(r.uid));
  const resumo = resumoDe(x, c);
  return `
    <li class="m-cena">
      <div class="m-cena-topo">
        <label class="marcador"><input type="checkbox" data-m-cena="${c.uid}" ${c.feita ? 'checked' : ''} aria-label="Cena feita"></label>
        <input data-m-cena="${c.uid}" value="${esc(c.t)}" placeholder="O que acontece" autocomplete="off">
        <button type="button" class="icone" data-m="tirar-cena" data-uid="${c.uid}" aria-label="Tirar cena">✕</button>
      </div>
      <details data-chave="cen:${c.uid}" ${M.abertas.has(c.uid) ? 'open' : ''}>
        <summary>Preparar a cena${resumo ? ` <small>${resumo}</small>` : ''}</summary>
        <label class="campo"><span>Anotações da cena</span><textarea data-m-cenan="${c.uid}" rows="3" placeholder="O que ler ou contar, pistas, o que os NPCs querem">${esc(c.notas)}</textarea></label>
        <h4>NPCs, lugares e outros do Mundo</h4>
        ${ligados.length ? `<div class="tags">${ligados.map((r) => `<span class="tag todas com-x"><button type="button" data-m="cena-abrir-reg" data-uid="${r.uid}">${nomeDe(r.nome, 'Sem nome')}</button><button type="button" data-m="cena-tirar-reg" data-uid="${c.uid}" data-reg="${r.uid}" aria-label="Tirar ${esc(r.nome || 'Sem nome')} da cena">${ic('fechar')}</button></span>`).join('')}</div>` : ''}
        ${outros.length ? `<label class="campo"><span>Juntar do Mundo</span><select data-m-cenareg="${c.uid}"><option value="">Escolher…</option>${outros.map((r) => `<option value="${r.uid}">${esc(r.nome || 'Sem nome')} (${tipoDe(r)})</option>`).join('')}</select></label>` : ''}
        <button type="button" class="link" data-m="cena-npc" data-uid="${c.uid}">+ NPC novo</button>
        <h4>Encontro</h4>
        ${x.encontros.length ? `<label class="campo"><span>Encontro desta cena</span><select data-m-cenaenc="${c.uid}"><option value="">Nenhum</option>${x.encontros.map((e) => `<option value="${e.uid}" ${e.uid === c.encontro ? 'selected' : ''}>${esc(e.nome || 'Encontro')}</option>`).join('')}</select></label>` : ''}
        <button type="button" class="link" data-m="cena-encontro" data-uid="${c.uid}">+ Encontro novo</button>
        <h4>Mapa</h4>
        ${c.mapa ? `
          <p class="dica"><b>${c.mapa.col} × ${c.mapa.lin} quadrados</b>${c.mapa.fundo ? '<span>, com imagem</span>' : ''}${c.mapa.nevoa !== null ? '<span>, com névoa</span>' : ''}</p>
          <p class="dica">Para ajustar o tamanho e a névoa, abra na mesa (no computador): o que mudar lá fica guardado na cena.</p>
          <div class="botoes">
            <button type="button" class="botao" data-m="cena-mapa-abrir" data-uid="${c.uid}">Abrir na mesa</button>
            <button type="button" class="botao perigo" data-m="cena-mapa-tirar" data-uid="${c.uid}">Tirar mapa</button>
          </div>` : `
          <div class="botoes">
            <button type="button" class="botao" data-m="cena-mapa-imagem" data-uid="${c.uid}">Usar uma imagem</button>
            <button type="button" class="botao" data-m="cena-mapa-branco" data-uid="${c.uid}">Mapa em branco</button>
          </div>
          ${M.camp.combate.mapa ? `<button type="button" class="link" data-m="cena-mapa-mesa" data-uid="${c.uid}">Usar o mapa que está na mesa</button>` : ''}`}
        <div class="m-cena-ordem">
          <button type="button" class="botao pequeno" data-m="cena-mover" data-uid="${c.uid}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>↑ Antes</button>
          <button type="button" class="botao pequeno" data-m="cena-mover" data-uid="${c.uid}" data-dir="1" ${i === x.cenas.length - 1 ? 'disabled' : ''}>↓ Depois</button>
        </div>
      </details>
    </li>`;
}
export const htmlCenas = (x) => (x.cenas.length ? `<ol class="m-cenas">${x.cenas.map((c, i) => htmlPreparo(x, c, i)).join('')}</ol>` : '');

const sessaoDaCena = (uid) => M.camp.sessoes.find((x) => x.cenas.some((c) => c.uid === uid));
/** Troca o mapa da cena. Se o dela está na mesa, a mesa acompanha. */
function porMapa(cena, mapa) {
  const antigo = cena.mapa?.fundo;
  const naMesa = M.camp.combate.mapa?.cena === cena.uid;
  if (naMesa) delete M.camp.combate.mapa.cena;
  cena.mapa = mapa;
  M.abertas.add(cena.uid);
  mudou();
  soltarImagens([antigo]);
}

acao('nova-cena', (alvo, uid) => {
  const c = { uid: novoUid(), t: '', feita: false, notas: '', npcs: [], encontro: '', mapa: null };
  sessaoPorUid(uid).cenas.push(c);
  mudou();
  setTimeout(() => $(`[data-m-cena="${c.uid}"]:not([type="checkbox"])`)?.focus(), 50);
});
acao('tirar-cena', async (alvo, uid) => {
  const x = sessaoDaCena(uid);
  const c = cenaPorUid(M.camp, uid);
  if (!c) return;
  if (c.notas.trim() || c.mapa) {
    const ok = await confirmar({ titulo: `Tirar ${c.t.trim() || 'esta cena'}?`, texto: 'As anotações e o mapa guardados nela saem. Os registros do Mundo e os encontros continuam.' });
    if (!ok) return;
  }
  if (M.camp.combate.mapa?.cena === uid) delete M.camp.combate.mapa.cena;
  x.cenas = x.cenas.filter((y) => y.uid !== uid);
  mudou();
  soltarImagens([c.mapa?.fundo]);
});
acao('cena-mover', (alvo, uid) => { if (moverCena(sessaoDaCena(uid), uid, Number(alvo.dataset.dir))) mudou(); });
acao('cena-abrir-reg', (alvo, uid) => abrirRegistro('mundo', 'mun', uid));
acao('cena-tirar-reg', (alvo, uid) => {
  const c = cenaPorUid(M.camp, uid);
  c.npcs = c.npcs.filter((r) => r !== alvo.dataset.reg);
  mudou();
});
acao('cena-npc', (alvo, uid) => {
  const r = { uid: novoUid(), tipo: 'npc', nome: '', texto: '', etiquetas: '', feita: false };
  M.camp.mundo.unshift(r);
  cenaPorUid(M.camp, uid).npcs.push(r.uid);
  salvarCamp();
  abrirRegistro('mundo', 'mun', r.uid);
  setTimeout(() => $(`[data-m-mundo="${r.uid}"][data-k="nome"]`)?.focus(), 120);
});
acao('cena-encontro', (alvo, uid) => {
  const x = sessaoDaCena(uid);
  const c = cenaPorUid(M.camp, uid);
  const e = { uid: novoUid(), nome: c.t.trim() || `Encontro ${x.encontros.length + 1}`, inimigos: [] };
  x.encontros.push(e);
  c.encontro = e.uid;
  mudou();
  toast('Encontro criado. Junte os inimigos logo abaixo, em Encontros.', 'info', { duracao: 5000 });
});
acao('cena-mapa-branco', (alvo, uid) => porMapa(cenaPorUid(M.camp, uid), novoMapa(20, 18)));
acao('cena-mapa-mesa', (alvo, uid) => {
  const c = cenaPorUid(M.camp, uid);
  const mesa = M.camp.combate.mapa;
  mesa.cena = uid; // ao salvar, a cena guarda a cópia
  M.abertas.add(uid);
  c.mapa = structuredClone(mesa);
  delete c.mapa.cena;
  mudou();
});
acao('cena-mapa-tirar', (alvo, uid) => porMapa(cenaPorUid(M.camp, uid), null));
acao('cena-mapa-imagem', (alvo, uid) => {
  const entrada = document.createElement('input');
  entrada.type = 'file';
  entrada.accept = 'image/*';
  entrada.onchange = async () => {
    const arquivo = entrada.files[0];
    if (!arquivo) return;
    const { camp } = M;
    try {
      const fundo = await guardarImagem(await reduzirImagem(arquivo));
      const mapa = { ...novoMapa(), fundo };
      await new Promise((pronto) => { if (imagemAberta(fundo, pronto)) pronto(); });
      const img = imagemAberta(fundo);
      if (img) redimensionar(mapa, mapa.col, Math.round((mapa.col * img.h) / img.w));
      const cena = M.camp === camp && cenaPorUid(camp, uid);
      if (cena) porMapa(cena, mapa); else soltarImagens([fundo]);
    } catch (e) {
      avisarErro('usar a imagem', e);
    }
  };
  entrada.click();
});

/** Põe o mapa da cena na mesa (e, com sessão ao vivo, para os jogadores). */
export function abrirMapa(uid) {
  if (!abrirMapaDaCena(M.camp, cenaPorUid(M.camp, uid))) return false;
  return true;
}
acao('cena-mapa-abrir', (alvo, uid) => {
  if (!abrirMapa(uid)) return;
  mudou();
  mostrarMapa();
  toast(M.larga ? 'Mapa na mesa' : 'Mapa aberto. Para ver e mexer nele, use o computador.', 'sucesso', { essencial: !M.larga });
});

editor((el, ev) => {
  const { mCenan, mCenareg, mCenaenc } = el.dataset || {};
  if (mCenan) {
    const c = cenaPorUid(M.camp, mCenan);
    if (c) c.notas = el.value;
    salvarCamp();
    return true;
  }
  if (!(mCenareg || mCenaenc)) return false;
  if (ev.type !== 'change') return true;
  const c = cenaPorUid(M.camp, mCenareg || mCenaenc);
  if (mCenaenc) c.encontro = el.value;
  else if (el.value && !c.npcs.includes(el.value)) c.npcs.push(el.value);
  mudou();
  return true;
});
