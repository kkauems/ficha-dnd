// Janela dos jogadores: o mapa publicado, para pôr noutro monitor. Quem desenha nela é a própria janela do mestre,
// então não há versão diferente do app, nem precisa de sessão ao vivo ou internet.
import { toast } from '../interface.js';
import { htmlMapa } from '../mapa/desenho.js';
import { imagemPublica } from '../mapa/imagem.js';
import { mapaVisto } from '../mapa/rascunho.js';
import { comNevoa, lerMapa, montarMapa } from '../sessao/mapa.js';
import { M, acao, combPorUid, pjPorUid } from './estado.js';
import { ordenados } from './entradas.js';

let janela = null;
let relogio = 0;
let desenhado = '';
let imagem = { chave: '', base: '', url: '' };

export const janelaAberta = () => Boolean(janela && !janela.closed);

/** O que a janela mostra agora: o mesmo recorte que vai para os jogadores na sessão ao vivo. */
function conteudo() {
  const combate = M.camp?.combate;
  const mapa = combate && mapaVisto(combate);
  if (!mapa) return null;
  const emCombate = Boolean(combate.vez);
  const dados = lerMapa(JSON.stringify(montarMapa({ mapa, ordem: comNevoa(mapa, ordenados(), combate.mapa), emCombate, aVista: combate.aVista, contaDoCartao: () => '', img: 0 })));
  return dados && { ...dados, origem: structuredClone(mapa), vez: emCombate ? combate.vez : '' };
}
const foto = (x) => { const c = combPorUid(x.uid); return (c?.tipo === 'pj' && pjPorUid(c.ref)?.foto) || ''; };
const cor = (x) => { const c = combPorUid(x.uid); return (c?.tipo === 'pj' && pjPorUid(c.ref)?.cor) || ''; };

async function atualizar() {
  if (!janelaAberta()) return parar();
  const c = conteudo();
  const chave = c?.origem.fundo ? [c.origem.fundo, c.origem.col, c.origem.lin, c.origem.nevoa].join('|') : '';
  if (chave !== imagem.chave) {
    // Outra imagem: a antiga sai já. A mesma com névoa nova fica até a nova chegar (a névoa de cima já cobre).
    imagem = { chave, base: c?.origem.fundo || '', url: imagem.base === c?.origem.fundo ? imagem.url : '' };
    if (chave) imagemPublica(c.origem, { lado: 2000, limite: 2_000_000 }).then((url) => { if (imagem.chave === chave) { imagem.url = url; atualizar(); } });
  }
  const marca = JSON.stringify(c && [c.mapa, c.quem, c.vez, c.quem.map(foto).map((f) => f.length), c.quem.map(cor)]) + imagem.url.length + chave;
  if (marca === desenhado) return;
  desenhado = marca;
  const alvo = janela.document.getElementById('quadro');
  if (!alvo) return;
  if (!c) { alvo.innerHTML = '<p class="janela-vazia">O mestre ainda não mostrou o mapa.</p>'; return; }
  const html = htmlMapa(c.mapa, c.quem, { leitura: true, url: imagem.url, vez: c.vez, foto, cor });
  const novo = janela.document.createRange().createContextualFragment(html).firstElementChild;
  const [velha, nova] = [alvo.querySelector('.mapa-fundo'), novo.querySelector('.mapa-fundo')];
  if (velha && nova && velha.getAttribute('src') === nova.getAttribute('src')) nova.replaceWith(velha); // não pisca
  alvo.replaceChildren(novo);
}

function parar() {
  clearInterval(relogio);
  relogio = 0;
  janela = null;
  desenhado = '';
  imagem = { chave: '', base: '', url: '' };
  if (M.camp) M.ctx.render(); // a faixa de "não enviado" some junto
}

/** Os mesmos estilos do app, que o service worker já guarda: funciona sem internet. */
function montar(doc) {
  doc.open();
  doc.write('<!doctype html><meta charset="utf-8"><title>Mapa dos jogadores</title>'); // sem isto, o modo antigo do navegador
  doc.close();
  for (const folha of document.querySelectorAll('link[rel="stylesheet"]')) {
    const link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = folha.href;
    doc.head.append(link);
  }
  for (const a of document.documentElement.attributes) doc.documentElement.setAttribute(a.name, a.value);
  doc.body.className = 'janela-jogadores';
  doc.body.innerHTML = `
    <div id="quadro" class="janela-quadro"></div>
    <div class="janela-barra">
      <button type="button" class="botao pequeno" id="nomes" aria-pressed="false">Nomes</button>
      <button type="button" class="botao pequeno" id="cheia">Tela cheia</button>
    </div>`;
  doc.getElementById('nomes').onclick = (ev) => ev.currentTarget.setAttribute('aria-pressed', doc.getElementById('quadro').classList.toggle('com-nomes'));
  doc.getElementById('cheia').onclick = () => { (doc.fullscreenElement ? doc.exitFullscreen() : doc.documentElement.requestFullscreen())?.catch(() => {}); };
  globalThis.traduzirDocumento?.(doc);
}

export function abrirJanela() {
  if (!janelaAberta()) {
    janela = window.open('', 'ficha-mapa-jogadores', 'popup,width=1100,height=750');
    if (!janela) return toast('O navegador bloqueou a janela. Permita janelas para este site e tente de novo.', 'erro');
    montar(janela.document);
    desenhado = '';
    relogio ||= setInterval(atualizar, 500); // pega também o que não grava a campanha (trocar ou sair dela)
  }
  janela.focus();
  atualizar();
}
acao('mapa-janela', () => { abrirJanela(); M.ctx.render(); });

globalThis.window?.addEventListener('campanha-gravada', () => { if (janela) atualizar(); });
globalThis.window?.addEventListener('pagehide', () => janela?.close()); // sem quem desenhe, ficaria parada
