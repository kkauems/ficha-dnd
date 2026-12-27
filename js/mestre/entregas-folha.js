// Janelas do mestre para entregar moedas e itens e para mostrar uma carta, imagem ou pista a quem está na sessão.
// O envio fica em ao-vivo-pedidos.js; o que vai e volta, em js/sessao/entregas.js.
import { MOEDAS } from '../regras.js';
import { toast } from '../interface.js';
import { EQUIPAMENTO, novoItemEquip } from '../dados/equipamento.js';
import { ITENS_MAGICOS, novoItemMagico } from '../dados/referencia-mestre.js';
import { conteudoPorId } from '../proprio/catalogo.js';
import { itemDaMochila } from '../proprio/uso.js';
import { reduzirImagem, paraTexto } from '../mapa/imagem.js';
import { TEXTO_PISTA, dividirMoedas, fraseDaEntrega, lerEntrega } from '../sessao/entregas.js';
import { $, $$, esc, acao } from './estado.js';
import { AV } from './ao-vivo.js';
import { mostrarPista, pedir } from './ao-vivo-pedidos.js';
import { abrirFolha, fecharFolha } from './folha.js';
import { avisarErro } from '../ui/erros.js';

const pessoas = () => AV.participantes.map((p) => ({ conta: p.conta, nome: p.resumo.nome || 'Sem nome' }));
const listar = (nomes) => new Intl.ListFormat('pt-BR').format(nomes);
const chips = (marcados) => `<div class="tags" role="group" aria-label="Quem recebe">${pessoas().map((p) => `<button type="button" class="tag todas" data-m="vivo-quem" data-conta="${esc(p.conta)}" aria-pressed="${marcados}">${esc(p.nome)}</button>`).join('')}</div>`;
const escolhidos = () => {
  const contas = new Set($$('[data-m="vivo-quem"][aria-pressed="true"]').map((b) => b.dataset.conta));
  return pessoas().filter((p) => contas.has(p.conta));
};
const alguem = () => { if (pessoas().length) return true; toast('Ninguém entrou na sessão ainda.', 'aviso'); return false; };

/** Nome em minúsculas → como fazer o item. Os seus vêm por cima, depois os mágicos. */
function catalogo() {
  const mapa = new Map();
  const por = (nome, fazer) => mapa.set(nome.toLowerCase(), { nome, fazer });
  for (const e of EQUIPAMENTO) if (!e.proprio) por(e.nome, () => novoItemEquip(e));
  for (const d of ITENS_MAGICOS) por(d.nome, () => novoItemMagico(d));
  for (const e of EQUIPAMENTO) if (e.proprio) por(e.nome, () => { const x = conteudoPorId(e.id); return { nome: e.nome, ...itemDaMochila(x) }; });
  return mapa;
}

function abrirEntrega() {
  abrirFolha({
    tipo: 'texto', titulo: 'Entregar',
    html: `
      ${chips(pessoas().length === 1)}
      <h3 class="pers-secao">Dinheiro</h3>
      <div class="mv-moedas">${[...MOEDAS].reverse().map((m) => `<label class="campo"><span>${m.nome}</span><input id="ve-${m.id}" type="number" inputmode="numeric" min="0" placeholder="0" aria-label="${m.titulo}"></label>`).join('')}</div>
      <label class="marcador"><input type="checkbox" id="ve-dividir" checked><span>Dividir o dinheiro entre quem recebe</span></label>
      <h3 class="pers-secao">Item</h3>
      <div class="mv-item">
        <label class="campo"><span>Nome</span><input id="ve-item" list="ve-itens" autocomplete="off" placeholder="Da lista ou o que quiser"></label>
        <label class="campo"><span>Qtd</span><input id="ve-qtd" type="number" inputmode="numeric" min="1" placeholder="1"></label>
      </div>
      <datalist id="ve-itens">${[...catalogo().values()].map((x) => `<option value="${esc(x.nome)}"></option>`).join('')}</datalist>
      <label class="campo m-espaco"><span>Descrição, se não for da lista</span><textarea id="ve-desc" rows="2" maxlength="1500"></textarea></label>
      <button type="button" class="botao largo destaque m-espaco" data-m="vivo-mandar-entrega">Entregar</button>
      <p class="dica abaixo">Cada pessoa marcada recebe o item. Ela põe na mochila quando tocar no botão.</p>`,
  });
}

let imagem = ''; // data URL da imagem escolhida para a pista
function previa() {
  const el = $('#vp-previa');
  if (el) el.innerHTML = imagem ? `<img src="${imagem}" alt="Imagem escolhida"><button type="button" class="link perigo-texto" data-m="vivo-sem-imagem">Tirar a imagem</button>` : '';
}
function abrirPistaNova() {
  imagem = '';
  abrirFolha({
    tipo: 'texto', titulo: 'Mostrar pista',
    html: `
      ${chips(true)}
      <label class="campo m-espaco"><span>Título</span><input id="vp-titulo" maxlength="100" autocomplete="off" placeholder="Ex.: Carta amassada"></label>
      <label class="campo m-espaco"><span>Texto</span><textarea id="vp-texto" rows="5" maxlength="${TEXTO_PISTA}"></textarea></label>
      <button type="button" class="botao largo m-espaco" data-m="vivo-imagem">Escolher imagem</button>
      <div id="vp-previa" class="mv-previa"></div>
      <button type="button" class="botao largo destaque m-espaco" data-m="vivo-mandar-pista">Mostrar</button>`,
  });
}

acao('vivo-entregar', () => { if (alguem()) abrirEntrega(); });
acao('vivo-pista', () => { if (alguem()) abrirPistaNova(); });
acao('vivo-imagem', () => {
  const entrada = document.createElement('input');
  entrada.type = 'file';
  entrada.accept = 'image/*';
  entrada.onchange = async () => {
    try {
      imagem = await paraTexto(await reduzirImagem(entrada.files[0], { lado: 1600, limite: 450_000 }));
      previa();
    } catch (e) { avisarErro('usar a imagem', e); }
  };
  entrada.click();
});
acao('vivo-sem-imagem', () => { imagem = ''; previa(); });

acao('vivo-mandar-entrega', () => {
  const para = escolhidos();
  if (!para.length) return toast('Escolha quem recebe.', 'aviso');
  const nome = $('#ve-item').value.trim();
  const achado = catalogo().get(nome.toLowerCase());
  const item = !nome ? null : { ...(achado ? achado.fazer() : { nome, descricao: $('#ve-desc').value.trim() }), qtd: $('#ve-qtd').value || 1 };
  const moedas = Object.fromEntries(MOEDAS.map((m) => [m.id, $(`#ve-${m.id}`).value]));
  const { cada, sobra } = dividirMoedas(moedas, $('#ve-dividir').checked ? para.length : 1);
  const entrega = lerEntrega({ moedas: cada, itens: item ? [item] : [] });
  if (!entrega) return toast('Diga quanto dinheiro ou qual item.', 'aviso');
  fecharFolha();
  pedir(para, { tipo: 'item', ...entrega });
  const resto = Object.values(sobra).some(Boolean) ? ` Sobraram ${fraseDaEntrega({ moedas: sobra, itens: [] })}.` : '';
  return toast(`Mandado a ${listar(para.map((p) => p.nome))}: ${fraseDaEntrega(entrega)}.${resto}`, 'sucesso', resto ? { duracao: 8000, essencial: true } : {});
});
acao('vivo-mandar-pista', async () => {
  const para = escolhidos();
  if (!para.length) return toast('Escolha quem vê.', 'aviso');
  const x = $('#vp-texto').value.trim();
  if (!x && !imagem) return toast('Escreva a pista ou escolha uma imagem.', 'aviso');
  const t = $('#vp-titulo').value.trim() || 'Pista';
  const todos = para.length === pessoas().length;
  const foto = imagem;
  fecharFolha();
  if (await mostrarPista(todos ? 'todos' : para.map((p) => p.conta), { t, x, imagem: foto })) toast(`Mostrado a ${listar(para.map((p) => p.nome))}: ${t}`, 'sucesso');
});
