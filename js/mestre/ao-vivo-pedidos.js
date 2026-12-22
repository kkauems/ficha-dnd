// Pedidos aos jogadores na sessão ao vivo: teste, dano, cura e PV temporários. Guarda o que foi pedido, manda a
// cada um só o dele e anota as respostas. A CD fica aqui: quem compara é o aparelho do mestre.
// As janelas de pedir ficam em pedidos-folha.js; a lista, no cartão Rolagens (ao-vivo-rolagens.js).
import { toast } from '../interface.js';
import { detalheDoPedido, fraseDoPedido, resultadoDoPedido, textoDosPedidos } from '../sessao/pedidos.js';
import { esc, M, novoId, acao, redesenhar } from './estado.js';
import { salvarCamp } from './dados.js';
import { contaDoCartao } from './ao-vivo.js';

const GUARDADOS = 40;
let sessao = null; // { sess (a de ao-vivo.js: pedidos = [{ id, g: grupo, conta, nome, cd, resp, fora (tirado), ...pedido }]), guardar(), enviar(conta, texto) }
const esperas = new Map(); // conta → timer

const pedidos = () => sessao?.sess.pedidos || [];
export const pedidoDaqui = (id) => pedidos().some((p) => p.id === id);

export function abrirPedidos(nova) { sessao = nova; }
export function esquecerPedidos() {
  esperas.forEach((t) => clearTimeout(t));
  esperas.clear();
  sessao = null;
}

/** O documento do jogador só leva o que ainda espera resposta: quem sai e entra de novo não vê os antigos. */
async function mandar(conta) {
  clearTimeout(esperas.get(conta));
  esperas.delete(conta);
  try {
    await sessao?.enviar(conta, textoDosPedidos(pedidos().filter((p) => p.conta === conta && !p.resp && !p.fora)));
    return true;
  } catch {
    toast('O pedido não chegou ao jogador. Confira a internet e tente de novo.', 'erro');
    return false;
  }
}

/** para: [{ conta, nome, ...o que muda para esta pessoa }]; base: { tipo, q, modo, seg, cd } ou { tipo, qtd, dt }. */
export function pedir(para, base) {
  if (!sessao || !para.length) return;
  const g = novoId();
  const em = Date.now();
  const novos = para.map((x, i) => ({ ...base, ...x, id: `${g}${i}`, g, em }));
  sessao.sess.pedidos = [...pedidos(), ...novos].slice(-GUARDADOS);
  sessao.guardar();
  for (const p of novos) mandar(p.conta);
  redesenhar();
}

/** Respostas de uma pessoa: anota as que são dela. Devolve as frases das novas. */
export function receberRespostas(conta, respostas) {
  const frases = [];
  for (const { id, ...resp } of respostas) {
    const p = pedidos().find((x) => x.id === id && x.conta === conta);
    if (!p || JSON.stringify(p.resp) === JSON.stringify(resp)) continue;
    const primeira = !p.resp;
    p.resp = resp;
    if (p.q === 'iniciativa' && resp.f === 'sim') porIniciativa(conta, Number(resp.v));
    if (primeira) { clearTimeout(esperas.get(conta)); esperas.set(conta, setTimeout(mandar, 1500, conta)); }
    const r = resultadoDoPedido(p);
    frases.push(`${p.nome}: ${fraseDoPedido(p)}, ${[p.tipo === 'teste' ? r.valor : r.texto, p.tipo === 'teste' ? r.texto : r.valor].filter(Boolean).join(' ')}`);
  }
  if (frases.length) sessao.guardar();
  return frases;
}

/** A iniciativa que o mestre pediu entra sozinha na ordem do combate. */
function porIniciativa(conta, valor) {
  if (!Number.isFinite(valor) || M.camp?.id !== sessao.sess.camp) return;
  const x = M.camp.combate.lista.find((c) => c.tipo === 'pj' && contaDoCartao(c.ref) === conta);
  if (!x || x.ini === valor) return;
  x.ini = valor;
  salvarCamp();
}

/** Campo de dano e cura na ficha do personagem que está na sessão. */
export function htmlPvDoJogador(ref, classe) {
  if (!M.aoVivo?.(ref)) return '';
  return `
    <div class="${classe}">
      <input id="vp-ja" type="number" inputmode="numeric" min="1" placeholder="0" aria-label="Quanto mandar ao jogador">
      <button type="button" class="botao perigo" data-m="vivo-pv-ja" data-t="dano" data-ref="${ref}">Dano</button>
      <button type="button" class="botao sucesso" data-m="vivo-pv-ja" data-t="cura" data-ref="${ref}">Cura</button>
    </div>
    <p class="dica abaixo">Vai para o jogador, que confirma na ficha dele.</p>`;
}

/** Os pedidos feitos juntos, do mais novo para o mais antigo: [{ g, em, lista }]. */
export function gruposDePedidos() {
  const grupos = new Map();
  for (const p of pedidos()) if (!p.fora) grupos.set(p.g, [...(grupos.get(p.g) || []), p]);
  return [...grupos].map(([g, lista]) => ({ g, em: lista[0].em, lista })).reverse();
}

function linha(p) {
  const r = resultadoDoPedido(p);
  const classe = r.passou === null ? '' : r.passou ? 'passou' : 'falhou';
  const valor = r.valor ? `<b>${esc(r.valor)}</b>` : '';
  return `<li class="${classe}"><span>${esc(p.nome)}${p.tipo === 'dano' && p.metade ? ' <small>metade</small>' : ''}</span><span>${p.tipo === 'teste' ? `${valor} ${r.texto}` : `${r.texto} ${valor}`}</span></li>`;
}
/** Um pedido e o que cada pessoa respondeu, como linha da lista de rolagens. */
export function htmlGrupo({ g, lista }) {
  const [p] = lista;
  const nome = fraseDoPedido({ ...p, qtd: Math.max(...lista.map((x) => x.qtd || 0)) });
  const respondeu = lista.some((x) => x.resp?.f === 'sim');
  return `
    <li class="mv-pedido">
      <div class="mv-pedido-topo"><span><b>${esc(nome)}</b>${p.cd ? ` CD ${p.cd}` : ''}${detalheDoPedido(p) ? ` <small>${detalheDoPedido(p)}</small>` : ''}</span>
        <button type="button" class="icone" data-m="vivo-tirar-pedido" data-g="${g}" aria-label="Tirar o pedido: ${esc(nome)}">✕</button></div>
      <ul>${lista.map(linha).join('')}</ul>
      ${p.q?.startsWith('resist:') && respondeu ? `<button type="button" class="link" data-m="vivo-pv" data-g="${g}">Mandar o dano</button>` : ''}
    </li>`;
}

acao('vivo-tirar-pedido', (alvo) => {
  const doGrupo = pedidos().filter((p) => p.g === alvo.dataset.g);
  const contas = new Set(doGrupo.filter((p) => !p.resp).map((p) => p.conta));
  for (const p of doGrupo) p.fora = true; // fica guardado para a rolagem dele não voltar como solta
  sessao.guardar();
  contas.forEach(mandar);
  redesenhar();
});
