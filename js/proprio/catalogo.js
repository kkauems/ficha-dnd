// Põe o conteúdo próprio nos catálogos do app (raças, magias, armas, equipamento, criaturas, monstros),
// no mesmo formato do que vem dos livros. Assim as listas, os guias, a busca, a ficha e o PDF o mostram
// sem saber de onde veio; `proprio: true` serve para a marca "Próprio".
// Entram o acervo da pessoa e os emprestados: o que veio dentro da ficha aberta e não está no acervo.
import { RACAS } from '../regras.js';
import { ARMAS, CRIATURAS, completarDados } from '../dados/carregar.js';
import { EQUIPAMENTO } from '../dados/equipamento.js';
import { RECURSOS_RACA } from '../dados/opcoes.js';
import { xpDoND } from '../dados/xp-nd.js';
import { MAGIAS, magiaPorId, ordenarMagias } from '../nucleo/catalogo.js';
import { nomeConteudo, normalizarLista } from './formato.js';
import { listarProprios, proprioPorId } from './acervo.js';

export const FONTE = 'Próprio';
const marca = { proprio: true, fonte: FONTE };
const linhas = (t) => (t.trim() ? t.trim().split('\n') : []);

// ---------- cada categoria no formato do catálogo ----------

const RECARGA = { curto: 'c', longo: 'l' };
export function paraRaca(x) {
  const tracos = x.tracos.filter((t) => t.n.trim());
  return {
    id: x.id, nome: nomeConteudo(x), desloc: x.desloc, bonus: { ...x.bonus }, ...(x.escolha ? { escolha: x.escolha } : {}),
    idiomas: x.idiomas, descricao: x.descricao, tracos: tracos.map((t) => t.n),
    detalhes: new Map(tracos.map((t) => [t.n, { tipo: t.tipo, recarga: t.usos ? RECARGA[t.recarga] : '', resumo: t.d.trim() }])),
    ...marca,
  };
}
const recursosDaRaca = (x) => x.tracos.filter((t) => t.usos && t.n.trim())
  .map((t) => ({ id: `${x.id}-${t.t}`, raca: x.id, nome: t.n, min: t.min, max: () => t.usos, recarga: () => t.recarga, proprio: true }));

/** Multiplica os dados: ("1d8+2", 3) → "3d8+2". É como o dano dos truques cresce nos níveis 5, 11 e 17. */
export const vezesDados = (dano, n) => dano.replace(/(\d+)d/g, (_, q) => `${Number(q) * n}d`);

export function paraMagia(x) {
  const a = x.ataque;
  const crescente = x.nivel === 0 && a.cresce;
  return {
    id: x.id, nome: nomeConteudo(x), en: '', nivel: x.nivel, escola: x.escola, classes: x.classes,
    tempo: x.tempo, alcance: x.alcance, comp: x.comp, duracao: x.duracao, ...(x.conc ? { conc: true } : {}), ...(x.ritual ? { ritual: true } : {}),
    texto: { d: linhas(x.descricao), h: linhas(x.superior) },
    ...(a.modo && a.dano ? {
      ataque: {
        tipo: a.tipo, ...(a.modo === 'corpo' || a.modo === 'distancia' ? { ataque: a.modo } : {}), ...(a.modo === 'resist' ? { resist: a.resist } : {}),
        ...(crescente ? { porNivel: { 1: a.dano, 5: vezesDados(a.dano, 2), 11: vezesDados(a.dano, 3), 17: vezesDados(a.dano, 4) } } : { dano: a.dano }),
      },
      ...(x.nivel && a.sobe ? { sobe: { dado: a.sobe } } : {}),
    } : {}),
    ...marca,
  };
}

const PROPS = (a) => [a.versatil ? 'v' : '', /duas m[ãa]os/i.test(a.propriedades) ? '2' : ''].filter(Boolean);
export const paraArma = (x) => ({
  id: x.id, nome: nomeConteudo(x), dano: x.arma.dano, tipo: x.arma.tipo, simples: !x.arma.marcial, distancia: x.arma.distancia, acuidade: x.arma.acuidade,
  versatil: x.arma.versatil, props: PROPS(x.arma), propriedades: [x.arma.acuidade ? 'Acuidade' : '', x.arma.propriedades].filter(Boolean).join(', '), ...marca,
});
/** Item na janela de equipamento. O item completo (bônus, sintonia) entra na mochila por js/proprio/itens.js. */
export const paraEquipamento = (x) => ({
  id: x.id, nome: nomeConteudo(x), en: '', cat: 'proprio', tipo: x.tipo, peso: x.peso, preco: x.preco,
  raridade: x.raridade, magico: x.magico, sintonia: x.sintonia, resumo: x.descricao.trim().split('\n')[0], ...marca,
});

const mod = (v) => Math.floor((v - 10) / 2);
export const paraCriatura = (x) => ({ ...structuredClone(x), nome: nomeConteudo(x), grupo: 'proprio', xp: xpDoND(x.nd), ...marca });
const ataqueCurto = (a) => ({
  n: a.n, ...(a.acerto !== null ? { a: a.acerto } : {}), ...(a.dano ? { d: `${a.dano} ${a.tipo}`.trim() } : {}),
  ...(a.cd !== null ? { cd: `${a.cd}${a.salva ? ` ${a.salva.toUpperCase()}` : ''}` } : {}), ...(a.rec ? { r: a.rec } : {}),
});
/** Registro curto, como em data/monstros.json: serve à lista de inimigos, à busca e ao combate do mestre. */
export const paraMonstro = (x) => ({
  id: x.id, nome: nomeConteudo(x), en: x.en, nd: x.nd, xp: xpDoND(x.nd), ca: x.ca, pv: x.pv, dv: x.dv, des: mod(x.atr.des), tam: x.tamanho, tipo: x.tipo,
  at: x.acoes.filter((a) => a.n.trim() && (a.acerto !== null || a.dano || a.cd !== null)).map(ataqueCurto),
  ...(x.acoes.some((a) => /ataques? m[úu]ltiplos?/i.test(a.n)) ? { multi: 1 } : {}), ...(x.lendarias.length ? { lend: 1 } : {}), ...(x.pacote === 'Ficha importada' ? { ficha: true } : {}), ...marca,
});

// ---------- pôr e tirar dos catálogos ----------

const emprestados = new Map(); // origem ('ficha', 'campanha') → { chave, itens }
let monstros = null; // data/monstros.json, quando o mestre já carregou

/** Tudo o que vale agora: o acervo e os emprestados que não estão nele. */
export function conteudoAtivo() {
  const todos = new Map(listarProprios().map((x) => [x.id, x]));
  for (const { itens } of emprestados.values()) for (const x of itens) if (!todos.has(x.id)) todos.set(x.id, x);
  return [...todos.values()];
}
export const conteudoPorId = (id) => proprioPorId(id) || conteudoAtivo().find((x) => x.id === id) || null;

/** Troca, na mesma lista, os próprios antigos pelos novos (as listas são compartilhadas pelo app inteiro). */
function trocar(lista, novos, noComeco = false) {
  const livros = lista.filter((x) => !x.proprio);
  lista.splice(0, lista.length, ...(noComeco ? [...novos, ...livros] : [...livros, ...novos]));
}

/** Refaz os catálogos com o conteúdo que vale agora. Chamado ao abrir o app e a cada mudança do acervo. */
export function aplicarConteudo() {
  const ativos = conteudoAtivo().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const de = (categoria) => ativos.filter((x) => x.categoria === categoria);
  trocar(RACAS, de('raca').map(paraRaca));
  trocar(RECURSOS_RACA, de('raca').flatMap(recursosDaRaca));
  trocar(MAGIAS, de('magia').map(paraMagia));
  ordenarMagias();
  for (const id of [...magiaPorId.keys()]) if (magiaPorId.get(id).proprio) magiaPorId.delete(id);
  for (const m of MAGIAS) if (m.proprio) magiaPorId.set(m.id, m);
  trocar(ARMAS, de('item').filter((x) => x.tipo === 'Arma' && x.arma.dano).map(paraArma));
  trocar(EQUIPAMENTO, de('item').map(paraEquipamento), true);
  trocar(CRIATURAS, de('monstro').map(paraCriatura), true);
  if (monstros) trocar(monstros, de('monstro').map(paraMonstro), true);
}

completarDados('monstros', (lista) => {
  monstros = lista;
  trocar(lista, conteudoAtivo().filter((x) => x.categoria === 'monstro').map(paraMonstro), true);
});

/**
 * Empresta conteúdo que não é da pessoa: vale enquanto estiver emprestado e não entra no acervo.
 * A ficha aberta usa a origem 'ficha'; a campanha ao vivo pode usar outra. Lista vazia desfaz.
 */
export function emprestar(origem, lista) {
  const itens = normalizarLista(lista);
  const chave = itens.map((x) => `${x.id}:${x.em}`).join();
  if ((emprestados.get(origem)?.chave || '') === chave) return;
  if (itens.length) emprestados.set(origem, { chave, itens }); else emprestados.delete(origem);
  aplicarConteudo();
}
/** Conteúdos que vieram com a ficha aberta (ou com a campanha) e ainda não estão no acervo. */
export const listarEmprestados = () => conteudoAtivo().filter((x) => !proprioPorId(x.id));

aplicarConteudo();
if (typeof window !== 'undefined') window.addEventListener?.('acervo-mudou', aplicarConteudo);
