// Diário da campanha: o que aconteceu em cada sessão, resumo para o WhatsApp e a nota rápida do dia.

import { novoUid } from '../regras.js';
import { toast, confirmar } from '../interface.js';
import { horaAgora } from '../nucleo/utilidades.js';
import { esc, M, acao, editor, desenhos } from './estado.js';
import { salvarCamp, mudou } from './dados.js';
import { irPara } from './desenho.js';
import { xpDaSessao } from './encontros.js';
import { contarFatos, fatosParaEnviar, htmlFatos } from './registro-texto.js';

export function textoWhatsApp(d) {
  const data = d.data ? new Date(`${d.data}T12:00`).toLocaleDateString('pt-BR') : '';
  return [
    `*${d.titulo || 'Sessão'}*${data ? ` (${data})` : ''}`,
    d.resumo.trim(),
    ...fatosParaEnviar(d),
    d.xp.trim() ? `${M.camp.progressao === 'xp' ? 'XP' : 'Progresso'}: ${d.xp.trim()}` : '',
    d.tesouros.trim() ? `Tesouros: ${d.tesouros.trim()}` : '',
  ].filter(Boolean).join('\n\n');
}

function abaDiario() {
  return `
    <section class="cartao">
      <h2>Diário <small>${M.camp.diario.length}</small></h2>
      <p class="dica">O que aconteceu em cada sessão. O combate encerrado e os 20 e 1 naturais que você anotar entram sozinhos no registro do dia. O botão Enviar monta um resumo pronto para o grupo do WhatsApp.</p>
      <button type="button" class="botao largo destaque" data-m="novo-diario">+ Registrar sessão</button>
    </section>
    ${M.camp.diario.map((d) => `
    <section class="cartao m-reg">
      <details data-chave="dia:${d.uid}" ${M.abertas.has(d.uid) ? 'open' : ''}>
        <summary><b>${esc(d.titulo || 'Sessão')}</b><small>${d.data ? new Date(`${d.data}T12:00`).toLocaleDateString('pt-BR') : ''}${contarFatos(d) ? ` · ${contarFatos(d)}` : ''}</small></summary>
        <div class="grade-2">
          <label class="campo"><span>Título</span><input data-m-diario="${d.uid}" data-k="titulo" value="${esc(d.titulo)}" autocomplete="off"></label>
          <label class="campo"><span>Data</span><input type="date" data-m-diario="${d.uid}" data-k="data" value="${esc(d.data)}"></label>
        </div>
        <label class="campo m-espaco"><span>Resumo</span><textarea data-m-diario="${d.uid}" data-k="resumo" rows="4" placeholder="O que o grupo fez, quem conheceu, o que ficou em aberto">${esc(d.resumo)}</textarea></label>
        ${htmlFatos(d)}
        <div class="grade-2 m-espaco">
          <label class="campo"><span>${M.camp.progressao === 'xp' ? 'XP de cada um' : 'Marco'}</span><input data-m-diario="${d.uid}" data-k="xp" value="${esc(d.xp)}" autocomplete="off" placeholder="${M.camp.progressao === 'xp' ? 'Ex.: 300' : 'Ex.: sobem para o nível 4'}"></label>
          <label class="campo"><span>Tesouros entregues</span><input data-m-diario="${d.uid}" data-k="tesouros" value="${esc(d.tesouros)}" autocomplete="off"></label>
        </div>
        <div class="botoes m-espaco">
          <button type="button" class="botao perigo" data-m="excluir-diario" data-uid="${d.uid}">Excluir</button>
          <button type="button" class="botao destaque" data-m="enviar-diario" data-uid="${d.uid}">Enviar resumo</button>
        </div>
      </details>
      ${d.resumo.trim() && !M.abertas.has(d.uid) ? `<p class="m-resumo">${esc(d.resumo.trim().slice(0, 220))}${d.resumo.trim().length > 220 ? '…' : ''}</p>` : ''}
    </section>`).join('')}`;
}

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hojeISO = () => iso(new Date());
export const registroNovo = (x = {}) => ({ uid: novoUid(), data: hojeISO(), titulo: `Sessão ${M.camp.diario.length + 1}`, resumo: '', xp: '', tesouros: '', sessao: '', fatos: [], ...x });
/**
 * A entrada de hoje no Diário da campanha; cria uma se ainda não houver. Até as 5 da manhã, a de ontem
 * continua valendo: a sessão que passa da meia-noite é uma só.
 */
export function sessaoDeHoje(criar, agora = new Date()) {
  if (!M.camp) return null;
  const ontem = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 1);
  let d = M.camp.diario.find((x) => x.data === iso(agora)) || (agora.getHours() < 5 && M.camp.diario.find((x) => x.data === iso(ontem)));
  if (!d && criar) {
    d = registroNovo({ data: iso(agora) });
    M.camp.diario.unshift(d);
  }
  return d || null;
}
/** Vai ao Diário com a entrada de hoje aberta. */
export function abrirDiarioDeHoje() {
  const d = sessaoDeHoje(false);
  if (!d) return;
  M.abertas.add(d.uid);
  irPara('diario');
}
/**
 * Leva a sessão planejada ao Diário e devolve o registro. Aproveita o que já for dela ou o do dia
 * (o das notas rápidas) em vez de criar outro, e não troca nada que já foi escrito.
 */
export function registrarSessao(x) {
  const livre = (data) => data && M.camp.diario.find((d) => !d.sessao && d.data === data);
  let d = M.camp.diario.find((y) => y.sessao === x.uid) || livre(hojeISO()) || livre(sessaoDeHoje(false)?.data) || livre(x.data);
  if (!d) {
    d = registroNovo({ data: x.data || hojeISO(), titulo: '' });
    M.camp.diario.unshift(d);
  }
  d.sessao = x.uid;
  x.jogada = true;
  if (!d.titulo.trim() || /^Sessão \d+$/.test(d.titulo)) d.titulo = x.titulo || d.titulo;
  if (!d.tesouros.trim()) d.tesouros = x.tesouros;
  if (!d.xp.trim() && M.camp.progressao === 'xp' && xpDaSessao(x)) d.xp = String(Math.floor(xpDaSessao(x) / Math.max(1, M.camp.pjs.length)));
  return d;
}
/** Acrescenta uma linha ao resumo da sessão de hoje e devolve o título dela. */
export function anotar(linha) {
  const d = sessaoDeHoje(true);
  d.resumo = d.resumo.trim() ? `${d.resumo.replace(/\s+$/, '')}\n${linha}` : linha;
  salvarCamp();
  M.ctx.render();
  return d.titulo || 'Sessão de hoje';
}
/** O campo "Notas de hoje" da Mesa: guarda com o horário e esvazia. */
export function anotarDaMesa(campo) {
  const texto = campo.value.trim();
  if (!texto) return campo.focus();
  campo.value = '';
  anotar(`[${horaAgora()}] ${texto}`);
}

desenhos.diario = abaDiario;

acao('novo-diario', () => {
  const d = registroNovo();
  M.camp.diario.unshift(d);
  M.abertas.add(d.uid);
  mudou();
});
acao('excluir-diario', async (alvo, uid) => {
  const ok = await confirmar({ titulo: 'Excluir este registro?', texto: 'O resumo desta sessão sai do diário.' });
  if (!ok) return;
  M.camp.diario = M.camp.diario.filter((d) => d.uid !== uid);
  mudou();
});
acao('enviar-diario', async (alvo, uid) => {
  const d = M.camp.diario.find((x) => x.uid === uid);
  const texto = textoWhatsApp(d);
  if (navigator.share) {
    try { await navigator.share({ text: texto }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(texto); toast('Resumo copiado. É só colar no grupo.', 'sucesso'); } catch { toast('Não consegui copiar o resumo.', 'erro'); }
});

editor((el, ev) => {
  if (!el.dataset?.mDiario) return false;
  const d = M.camp.diario.find((x) => x.uid === el.dataset.mDiario);
  if (!d) return true;
  d[el.dataset.k] = el.value;
  salvarCamp();
  if (ev.type === 'change' && el.dataset.k === 'titulo') M.ctx.render();
  return true;
});
