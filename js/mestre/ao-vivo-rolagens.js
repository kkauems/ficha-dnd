// Rolagens na sessão ao vivo, lado do mestre: recebe as da mesa e as secretas dos jogadores, e manda as dele
// só quando ele escolhe "Mesa toda". A secreta do mestre nunca sai do aparelho.
import { toast } from '../interface.js';
import { anunciar } from '../ui/anunciar.js';
import { registrarLado } from '../dados-rolagem/mesa.js';
import { criarMinhas } from '../sessao/minhas-rolagens.js';
import { fraseDa, juntarRolagens, lerRespostas, lerRolagens, linhaDaRolagem } from '../sessao/rolagens.js';
import { M, acao, redesenhar } from './estado.js';
import { anotarRolagem } from './anotar-rolagem.js';
import { lerAcoes } from '../sessao/acoes.js';
import { lerRecados } from '../sessao/recados.js';
import { abrirRecados, esquecerRecados, receberRecados } from './ao-vivo-recados.js';
import { abrirAcoes, esquecerAcoes, receberAcoes } from './ao-vivo-acoes.js';
import { gruposDePedidos, htmlGrupo, htmlPista, pedidoDaqui, pistasMostradas, receberRespostas } from './ao-vivo-pedidos.js';

const POUCAS = 5;
const minhas = criarMinhas('ficha-dnd:sessao-mestre-rolagens');
let sessao = null; // { sess (a de ao-vivo.js), conta, guardar(), enviar(textos) }
let porTipo = {}; // { mesa: [pessoas], segredos: [pessoas] }
let vistas = new Map();
let lista = [];
let todas = false;

function juntar(primeira = false) {
  const eu = { conta: sessao.conta, nome: 'Mestre' };
  const proprias = (secreta) => ({ ...eu, secreta, r: minhas.lista().filter((r) => Boolean(r.s) === secreta) });
  lista = juntarRolagens([proprias(false), proprias(true), ...(porTipo.mesa || []), ...(porTipo.segredos || [])], vistas, { primeira });
}

/** O 20 e o 1 natural dos jogadores entram no Diário uma vez só, mesmo reabrindo o app (com vários raios, sem o total). Devolve as que são novas. */
function notarNovas() {
  const { sess } = sessao;
  const chave = (r) => r.id + (r.secreta ? '!' : '');
  const recebidas = lista.filter((r) => r.conta !== sessao.conta);
  const conhecidas = sess.rolagens && new Set(sess.rolagens);
  const novas = conhecidas ? recebidas.filter((r) => !conhecidas.has(chave(r))) : [];
  if (conhecidas && !novas.length) return [];
  sess.rolagens = [...recebidas.map(chave), ...(sess.rolagens || [])].filter((c, i, l) => l.indexOf(c) === i).slice(0, 300);
  sessao.guardar();
  if (M.camp?.id === sess.camp) for (const r of novas) if (r.n) anotarRolagem({ nome: r.nome, titulo: r.t, natural: r.n, total: Number(r.v), secreta: r.secreta });
  return novas;
}

export function abrirRolagens(nova) {
  sessao = nova;
  porTipo = {};
  abrirAcoes(nova);
  abrirRecados(nova);
  minhas.abrir({ sala: nova.sess.sala, enviar: ({ mesa }) => (mesa === undefined ? null : nova.enviar({ mesa })) });
}
/** docs: [{ conta, nome, dados }]; secretas: vieram dos documentos que só o mestre lê. */
export function receberRolagens(docs, secretas) {
  if (!sessao) return;
  const tipo = secretas ? 'segredos' : 'mesa';
  const primeira = !porTipo[tipo];
  porTipo[tipo] = docs.filter((d) => d.conta !== sessao.conta).map((d) => ({ conta: d.conta, nome: d.nome || 'Sem nome', secreta: secretas, r: lerRolagens(d.dados) }));
  juntar(primeira);
  const respostas = secretas ? docs.flatMap((d) => receberRespostas(d.conta, lerRespostas(d.dados))) : [];
  const agiram = secretas ? docs.filter((d) => d.conta !== sessao.conta).flatMap((d) => receberAcoes(d.conta, d.nome || 'Sem nome', lerAcoes(d.dados), primeira)) : [];
  if (secretas) docs.filter((d) => d.conta !== sessao.conta).forEach((d) => receberRecados(d.conta, d.nome || 'Sem nome', lerRecados(d.dados)));
  const soltas = notarNovas().filter((r) => !pedidoDaqui(r.p)); // a que responde a um pedido é avisada pela resposta
  const frases = [...agiram, ...respostas, ...(primeira ? [] : soltas.map((r) => `${fraseDa(r)}${r.secreta ? ' (secreta)' : ''}`))];
  if (frases.length && M.camp?.id === sessao.sess.camp) {
    const frase = frases.join('. ');
    // Com a lista na tela, só o leitor de tela precisa do aviso; no mapa e nas outras abas ele aparece.
    if (document.querySelector('#mv-rolagens')) anunciar(frase); else toast(frase, 'info', { duracao: 5000, essencial: true });
  }
  redesenhar();
}
export function esquecerRolagens() {
  minhas.fechar();
  esquecerAcoes();
  esquecerRecados();
  sessao = null;
  porTipo = {};
  vistas = new Map();
  lista = [];
}

/** Cartão do Combate: pedir teste, mandar dano ou cura, entregar, mostrar, e o que saiu, com as respostas no meio. */
export function cartaoRolagens() {
  if (!sessao || M.camp?.id !== sessao.sess.camp) return '';
  const linhas = [
    ...lista.filter((r) => !pedidoDaqui(r.p)).map((r) => ({ hora: r.hora, html: () => linhaDaRolagem(r, { eu: sessao.conta }) })),
    ...gruposDePedidos().map((g) => ({ hora: g.em, html: () => htmlGrupo(g) })),
    ...pistasMostradas().map((p) => ({ hora: p.em, html: () => htmlPista(p) })),
  ].sort((a, b) => b.hora - a.hora);
  const mais = linhas.length - POUCAS;
  return `
    <section class="cartao" id="mv-rolagens">
      <h2>Pedidos e rolagens</h2>
      <div class="botoes">
        <button type="button" class="botao" data-m="vivo-pedir">Pedir teste</button>
        <button type="button" class="botao" data-m="vivo-pv">Dano ou cura</button>
        <button type="button" class="botao" data-m="vivo-descanso">Descanso</button>
        <button type="button" class="botao" data-m="vivo-entregar">Entregar</button>
        <button type="button" class="botao" data-m="vivo-pista">Mostrar pista</button>
      </div>
      ${linhas.length ? `<ul class="sv-rolagens">${linhas.slice(0, todas ? linhas.length : POUCAS).map((x) => x.html()).join('')}</ul>` : '<p class="dica abaixo">O que os jogadores rolarem no app aparece aqui. O 20 e o 1 natural vão também para o Diário.</p>'}
      ${mais > 0 ? `<button type="button" class="link" data-m="vivo-rolagens" aria-expanded="${todas}">${todas ? 'Ver só as últimas' : `Ver mais ${mais}`}</button>` : ''}
    </section>`;
}
acao('vivo-rolagens', () => { todas = !todas; redesenhar(); });

registrarLado({
  ativo: () => Boolean(sessao) && M.camp?.id === sessao.sess.camp,
  segredo: 'Só eu',
  secreta: () => sessao.sess.opcoes.rolagens !== 'mesa',
  nova(r) { minhas.nova(r, sessao.sess.opcoes.rolagens !== 'mesa'); juntar(); redesenhar(); },
  mudar(secreta, aDaTela) {
    sessao.sess.opcoes.rolagens = secreta ? 'eu' : 'mesa';
    sessao.guardar();
    if (aDaTela) { minhas.trocarUltima(secreta); juntar(); redesenhar(); }
  },
});
