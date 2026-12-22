// Rolagens na sessão ao vivo, lado do mestre: recebe as da mesa e as secretas dos jogadores, e manda as dele
// só quando ele escolhe "Mesa toda". A secreta do mestre nunca sai do aparelho.
import { toast } from '../interface.js';
import { anunciar } from '../ui/anunciar.js';
import { registrarLado } from '../dados-rolagem/mesa.js';
import { criarMinhas } from '../sessao/minhas-rolagens.js';
import { fraseDa, htmlRolagens, juntarRolagens, lerRolagens } from '../sessao/rolagens.js';
import { M, acao, redesenhar } from './estado.js';
import { anotarRolagem } from './anotar-rolagem.js';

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
  minhas.abrir({ sala: nova.sess.sala, enviar: ({ mesa }) => (mesa === undefined ? null : nova.enviar({ mesa })) });
}
/** docs: [{ conta, nome, dados }]; secretas: vieram dos documentos que só o mestre lê. */
export function receberRolagens(docs, secretas) {
  if (!sessao) return;
  const tipo = secretas ? 'segredos' : 'mesa';
  const primeira = !porTipo[tipo];
  porTipo[tipo] = docs.filter((d) => d.conta !== sessao.conta).map((d) => ({ conta: d.conta, nome: d.nome || 'Sem nome', secreta: secretas, r: lerRolagens(d.dados) }));
  juntar(primeira);
  const novas = notarNovas();
  if (!primeira && novas.length && M.camp?.id === sessao.sess.camp) {
    const frase = novas.map((r) => `${fraseDa(r)}${r.secreta ? ' (secreta)' : ''}`).join('. ');
    // Com a lista na tela, só o leitor de tela precisa do aviso; no mapa e nas outras abas ele aparece.
    if (document.querySelector('#mv-rolagens')) anunciar(frase); else toast(frase, 'info', { duracao: 5000 });
  }
  redesenhar();
}
export function esquecerRolagens() {
  minhas.fechar();
  sessao = null;
  porTipo = {};
  vistas = new Map();
  lista = [];
}

/** Cartão "Rolagens" do Combate; sem rolagem nenhuma ele não ocupa a tela. */
export function cartaoRolagens() {
  if (!sessao || M.camp?.id !== sessao.sess.camp || !lista.length) return '';
  const mais = lista.length - POUCAS;
  return `
    <section class="cartao" id="mv-rolagens">
      <h2>Rolagens</h2>
      ${htmlRolagens(lista, { eu: sessao.conta, quantas: todas ? lista.length : POUCAS })}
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
