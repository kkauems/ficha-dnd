// Monstros lidos de um PDF: o mestre escolhe (se vierem vários), confere no editor de monstro e só
// então eles são guardados no conteúdo próprio e entram no combate ou no encontro.
import { toast } from '../interface.js';
import { normalizarConteudo, novoIdProprio } from '../proprio/formato.js';
import { guardarProprio, listarProprios } from '../proprio/acervo.js';
import { conferirRascunho } from '../proprio/editor.js';
import { textoND, xpDoND } from '../dados/xp-nd.js';
import { esc, acao } from './estado.js';
import { mudou } from './dados.js';
import { adicionarMonstros } from './combate.js';
import { sugerirUsos } from './usos.js';
import { adicionarAoEncontro } from './encontros.js';
import { abrirFolha, fecharFolha, carregarMonstros } from './folha.js';

const PACOTE = 'Monstro de PDF';
let lidos = []; // [{ x: rascunho, posto }]
let destino = null; // a janela de onde o PDF veio: encontro ou combate, lado e quantos

function rascunho(m) {
  const antigo = listarProprios('monstro').find((x) => x.pacote === PACOTE && x.nome === m.nome);
  return normalizarConteudo({ ...sugerirUsos(m), id: antigo?.id || novoIdProprio(), categoria: 'monstro', pacote: PACOTE, em: Date.now() });
}

async function adicionar(x, item) {
  const erro = guardarProprio(x);
  if (erro) return toast(erro, 'erro');
  await carregarMonstros();
  const m = { srd: x.id, nome: x.nome, ca: String(x.ca), pv: x.pv, des: Math.floor((x.atr.des - 10) / 2), xp: xpDoND(x.nd) };
  if (destino.encontro) adicionarAoEncontro(destino.encontro, m, destino.qtd);
  else adicionarMonstros(m, destino.qtd, destino.lado === 'aliado');
  item.posto = true;
  item.x = x;
  if (lidos.length > 1) abrirLista(); else fecharFolha();
  mudou();
}

function conferir(i) {
  const item = lidos[i];
  conferirRascunho(item.x, { botao: destino.encontro ? 'Guardar e pôr no encontro' : 'Guardar e pôr no combate', confirmar: (x) => adicionar(x, item) });
}

function abrirLista() {
  abrirFolha({
    tipo: 'texto', titulo: 'Monstros no PDF',
    html: `<p class="dica">Toque em um para conferir e adicionar.</p>
      <ul class="lista-magias">${lidos.map(({ x, posto }, i) => `
        <li class="sel-item"><div class="sel-texto"><b>${esc(x.nome)}</b><small>ND ${textoND(x.nd)} · CA ${x.ca} · PV ${x.pv}${posto ? ' · adicionado' : ''}</small></div>
        <button type="button" class="botao destaque" data-m="pdf-monstro" data-i="${i}" aria-label="Conferir ${esc(x.nome)}">Conferir</button></li>`).join('')}</ul>`,
  });
}

export function receberMonstros(monstros, folha) {
  destino = { encontro: folha.encontro, lado: folha.lado, qtd: folha.qtd };
  lidos = monstros.map((m) => ({ x: rascunho(m), posto: false }));
  if (lidos.length === 1) return conferir(0);
  return abrirLista();
}

acao('pdf-monstro', (alvo) => conferir(Number(alvo.dataset.i)));
