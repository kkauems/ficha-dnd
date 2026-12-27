// Pedidos aos jogadores na sessão ao vivo (teste, dano, cura, PV temporários, entregas, descanso) e as cartas e pistas
// mostradas. Guarda o que foi mandado, manda a cada um só o dele e anota as respostas. A CD fica aqui: quem compara é
// o aparelho do mestre. As janelas ficam em pedidos-folha.js e entregas-folha.js; a lista, em ao-vivo-rolagens.js.
import { ic } from '../icones.js';
import { CONDICOES } from '../regras.js';
import { anotar } from './feito.js';
import { toast } from '../interface.js';
import { detalheDoPedido, fraseDoPedido, resultadoDoPedido, textoDosPedidos } from '../sessao/pedidos.js';
import { esc, M, novoId, acao, redesenhar } from './estado.js';
import { definirIniciativa } from './entradas.js';
import { salvarCamp } from './dados.js';
import { AV, contaDoCartao } from './ao-vivo.js';
import { avisarErro } from '../ui/erros.js';

const GUARDADOS = 120;
const PISTAS = 10; // o que cabe em lerPistas()
let sessao = null; // { sess (a de ao-vivo.js: pedidos = [{ id, g: grupo, conta, nome, cd, resp, fora (tirado), ...pedido }], pistas = [{ id, t, x, img, em, para: 'todos' | [contas], vistas: [contas] }]), guardar(), enviar(conta, texto), imagem(id, dados), tirarImagem(id) }
const esperas = new Map(); // conta → timer

const pedidos = () => sessao?.sess.pedidos || [];
export const pedidoDaqui = (id) => pedidos().some((p) => p.id === id);
export const pistasMostradas = () => sessao?.sess.pistas || [];
const ve = (pista, conta) => pista.para === 'todos' || pista.para.includes(conta);
const destinos = (para) => (para === 'todos' ? AV.participantes.map((p) => p.conta) : para);

export function abrirPedidos(nova) { sessao = nova; }
export function esquecerPedidos() {
  esperas.forEach((t) => clearTimeout(t));
  esperas.clear();
  sessao = null;
}

const resultadosDe = (conta) => (sessao?.sess.acoes || []).filter((a) => a.conta === conta && a.res).map((a) => ({ id: a.id, t: a.res }));
const lidosDe = (conta) => (sessao?.sess.recados || []).filter((r) => r.conta === conta && r.lido).map((r) => r.id);

/** O documento do jogador só leva o que ainda espera resposta: quem sai e entra de novo não vê os antigos. */
export async function avisar(conta) {
  clearTimeout(esperas.get(conta));
  esperas.delete(conta);
  try {
    await sessao?.enviar(conta, textoDosPedidos(pedidos().filter((p) => p.conta === conta && !p.resp && !p.fora), pistasMostradas().filter((p) => ve(p, conta)), resultadosDe(conta), lidosDe(conta)));
    return true;
  } catch (e) {
    avisarErro('mandar o pedido ao jogador', e, { tentar: () => avisar(conta) });
    return false;
  }
}

/** Dano, cura e condição que o mestre manda aparecem na "Última ação" da mesa. */
function anotarPedido(para, base) {
  if (base.tipo === 'cond') {
    const nome = CONDICOES.find((c) => c.id === base.cond)?.nome || base.cond;
    anotar({ a: para.map((x) => x.nome).join(', '), r: `${base.on ? 'Condição' : 'Saiu a condição'}: ${nome}` });
  } else if (base.tipo === 'desc') {
    anotar({ a: para.map((x) => x.nome).join(', '), r: fraseDoPedido(base) });
  } else if (base.tipo === 'dano' || base.tipo === 'cura') {
    for (const x of para) anotar({ a: x.nome, r: `${base.tipo === 'cura' ? 'Curou' : 'Dano'}: ${x.qtd ?? base.qtd}` });
  }
}

/** para: [{ conta, nome, ...o que muda para esta pessoa }]; base: { tipo, q, modo, seg, cd } ou { tipo, qtd, dt }. */
export function pedir(para, { daAcao = false, ...base }) {
  if (!sessao || !para.length) return;
  if (!daAcao) anotarPedido(para, base);
  const g = novoId();
  const em = Date.now();
  const novos = para.map((x, i) => ({ ...base, ...x, id: `${g}${i}`, g, em }));
  sessao.sess.pedidos = [...pedidos(), ...novos].slice(-GUARDADOS);
  sessao.guardar();
  for (const p of novos) avisar(p.conta);
  redesenhar();
}

/** Quem entrou recebe o que é dele: o que foi mostrado à mesa toda e o que foi mandado sem chegar (mestre sem
 *  internet que fechou o app antes de ela voltar). */
export function entraram(contas) {
  const todos = pistasMostradas().some((p) => p.para === 'todos');
  contas.filter((c) => todos || resultadosDe(c).length || lidosDe(c).length || pedidos().some((p) => p.conta === c) || pistasMostradas().some((p) => ve(p, c))).forEach(avisar);
}

/** Mostra uma carta ou pista. para: 'todos' ou [contas]; imagem: data URL JPEG ou ''. Devolve false se não foi. */
export async function mostrarPista(para, { t, x, imagem }) {
  if (!sessao) return false;
  const pista = { id: novoId(), t, x, img: Boolean(imagem), em: Date.now(), para, vistas: [] };
  try {
    if (imagem) await sessao.imagem(`pista-${pista.id}`, { nome: t, dados: imagem, para: para === 'todos' ? ['todos'] : para });
  } catch (e) {
    avisarErro('enviar a imagem', e);
    return false;
  }
  const lista = [...pistasMostradas(), pista];
  for (const velha of lista.slice(0, -PISTAS)) if (velha.img) sessao.tirarImagem(`pista-${velha.id}`).catch(() => {});
  sessao.sess.pistas = lista.slice(-PISTAS);
  sessao.guardar();
  destinos(para).forEach(avisar);
  redesenhar();
  return true;
}

/** Respostas de uma pessoa: anota as que são dela. Devolve as frases das novas. */
export function receberRespostas(conta, respostas) {
  const frases = [];
  let viu = false;
  for (const { id, ...resp } of respostas) {
    const pista = pistasMostradas().find((x) => x.id === id);
    if (pista) {
      if (ve(pista, conta) && !pista.vistas.includes(conta)) { pista.vistas.push(conta); viu = true; }
      continue;
    }
    const p = pedidos().find((x) => x.id === id && x.conta === conta);
    if (!p || JSON.stringify(p.resp) === JSON.stringify(resp)) continue;
    const primeira = !p.resp;
    p.resp = resp;
    if (p.q === 'iniciativa' && resp.f === 'sim') porIniciativa(conta, Number(resp.v));
    if (primeira) { clearTimeout(esperas.get(conta)); esperas.set(conta, setTimeout(avisar, 1500, conta)); }
    const r = resultadoDoPedido(p);
    frases.push(`${p.nome}: ${fraseDoPedido(p)}, ${[p.tipo === 'teste' ? r.valor : r.texto, p.tipo === 'teste' ? r.texto : r.valor].filter(Boolean).join(' ')}`);
  }
  if (frases.length || viu) sessao.guardar();
  return frases;
}

/** A iniciativa que o mestre pediu entra sozinha na ordem do combate. */
function porIniciativa(conta, valor) {
  if (!Number.isFinite(valor) || M.camp?.id !== sessao.sess.camp) return;
  const x = M.camp.combate.lista.find((c) => c.tipo === 'pj' && contaDoCartao(c.ref) === conta);
  if (!x || x.ini === valor) return;
  definirIniciativa([x.uid], valor); // como a digitada: desfaz a troca de ordem de quem ganhou número novo
  salvarCamp();
}

/** Condição posta ou tirada no combate também muda na ficha de quem está na sessão. */
export function condicaoAoVivo(ref, nome, cond, on, daAcao = false) {
  if (M.aoVivo?.(ref)) pedir([{ conta: contaDoCartao(ref), nome }], { tipo: 'cond', cond, on, daAcao });
}

/** Campo de dano e cura na ficha do personagem que está na sessão. */
export function htmlPvDoJogador(ref, classe) {
  if (!M.aoVivo?.(ref)) return '';
  return `
    <div class="${classe}">
      <button type="button" class="botao perigo" data-m="vivo-pv-ja" data-t="dano" data-ref="${ref}">− Dano</button>
      <input id="vp-ja" type="number" inputmode="numeric" min="1" placeholder="0" aria-label="Quanto mandar ao jogador">
      <button type="button" class="botao sucesso" data-m="vivo-pv-ja" data-t="cura" data-ref="${ref}">+ Cura</button>
    </div>
    <p class="dica abaixo">Entra direto na ficha do jogador.</p>`;
}

/** Os pedidos feitos juntos, do mais novo para o mais antigo: [{ g, em, lista }]. */
export function gruposDePedidos() {
  const grupos = new Map();
  for (const p of pedidos()) if (!p.fora && p.tipo !== 'desfaz') grupos.set(p.g, [...(grupos.get(p.g) || []), p]);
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
        <button type="button" class="icone perigo" data-m="vivo-tirar-pedido" data-g="${g}" aria-label="Tirar o pedido: ${esc(nome)}">${ic('lixeira')}</button></div>
      <ul>${lista.map(linha).join('')}</ul>
      ${p.tipo === 'teste' ? '' : `<button type="button" class="link" data-m="vivo-desfazer" data-g="${g}">Desfazer</button>`}
      ${p.q?.startsWith('resist:') && respondeu ? `<button type="button" class="link" data-m="vivo-pv" data-g="${g}">Enviar o dano</button>` : ''}
    </li>`;
}

/** Tira o grupo da lista. `desfaz`: quem já recebeu volta atrás, e quem ainda não recebeu não recebe. */
function tirar(g, desfaz) {
  const doGrupo = pedidos().filter((p) => p.g === g);
  const contas = new Set(doGrupo.filter((p) => !p.resp || desfaz(p)).map((p) => p.conta));
  const voltas = doGrupo.filter((p) => p.tipo !== 'teste' && desfaz(p)).map((p) => ({ tipo: 'desfaz', ref: p.id, conta: p.conta, nome: p.nome, id: `${p.id}x`, g: '', em: Date.now() }));
  for (const p of doGrupo) p.fora = true; // fica guardado para a rolagem dele não voltar como solta
  sessao.sess.pedidos = [...pedidos(), ...voltas].slice(-GUARDADOS);
  sessao.guardar();
  contas.forEach(avisar);
  redesenhar();
}
// Tirar da lista não desfaz o que já entrou; o que ainda não chegou é cancelado.
acao('vivo-tirar-pedido', (alvo) => tirar(alvo.dataset.g, (p) => !p.resp));
acao('vivo-desfazer', (alvo) => {
  tirar(alvo.dataset.g, () => true);
  toast('Desfeito nas fichas dos jogadores', 'info');
});

/** Uma carta ou pista e quem já abriu, como linha da lista de rolagens. */
export function htmlPista(p) {
  const nomes = AV.participantes.filter((x) => ve(p, x.conta)).map((x) => ({ nome: x.resumo.nome || 'Sem nome', viu: p.vistas.includes(x.conta) }));
  return `
    <li class="mv-pedido">
      <div class="mv-pedido-topo"><span><b>${esc(p.t)}</b> <small>${p.img ? 'pista com imagem' : 'pista'}</small></span>
        <button type="button" class="icone perigo" data-m="vivo-tirar-pista" data-id="${esc(p.id)}" aria-label="Tirar a pista: ${esc(p.t)}">${ic('lixeira')}</button></div>
      <ul>${nomes.map((x) => `<li class="${x.viu ? 'passou' : ''}"><span>${esc(x.nome)}</span><span>${x.viu ? 'abriu' : 'não abriu'}</span></li>`).join('')}</ul>
    </li>`;
}
acao('vivo-tirar-pista', (alvo) => {
  const p = pistasMostradas().find((x) => x.id === alvo.dataset.id);
  if (!p) return;
  sessao.sess.pistas = pistasMostradas().filter((x) => x !== p);
  sessao.guardar();
  if (p.img) sessao.tirarImagem(`pista-${p.id}`).catch(() => {});
  destinos(p.para).forEach(avisar);
  redesenhar();
});
