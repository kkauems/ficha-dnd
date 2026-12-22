// O conteúdo próprio dentro das fichas: pôr um item na mochila, levar para as fichas o que mudou
// no editor e excluir sem estragar a ficha que usa.
import { ATRIBUTOS, novoUid } from '../regras.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { $ } from '../nucleo/utilidades.js';
import { idsPersonagens, lerPersonagem } from '../armazenamento.js';
import { textoCA } from '../dados/equipamento.js';
import { chaveCarac } from '../abas/caracteristicas.js';
import { novoCompanheiro } from '../abas/companheiros.js';
import { notasBaseMagia } from '../magias/seletor.js';
import { ataqueDaArma, ataqueDaMagia } from '../magias/ataques-prontos.js';
import { nomeConteudo } from './formato.js';
import { conteudoPorId, emprestar, paraArma, paraCriatura, paraMagia, paraRaca } from './catalogo.js';
import { idsUsados } from './usados.js';

/** Item de inventário a partir de um item próprio (sem uid). */
export function itemDaMochila(x) {
  const linha = [
    x.tipo !== 'Equipamento' ? x.tipo : '', x.raridade.toLowerCase(),
    x.tipo === 'Armadura' ? `CA ${textoCA({ cat: 'armadura', ca: x.armadura.ca, dex: x.armadura.dex })}` : '',
    x.tipo === 'Armadura' && x.armadura.furt ? 'desvantagem em Furtividade' : '',
    x.tipo === 'Arma' && x.arma.dano ? `${x.arma.dano} ${x.arma.tipo}` : '', x.preco,
  ].filter(Boolean).join(' · ');
  const b = x.bonus;
  return {
    nome: nomeConteudo(x), peso: x.peso, descricao: [linha, x.descricao.trim()].filter(Boolean).join('\n'),
    magico: x.magico || x.sintonia || Boolean(b.ca || b.desloc || b.ataque || b.dano || b.resist), sintonia: x.sintonia,
    bonus: { ...b, alcance: x.tipo === 'Arma' && x.arma.dano ? 'alguns' : 'todos', ataques: [] },
  };
}

/** Põe o item próprio no inventário. A arma entra também nos ataques, com os bônus dela só nela. */
export function porItemProprio(id) {
  const x = conteudoPorId(id);
  if (x?.categoria !== 'item') return;
  const it = { uid: novoUid(), qtd: 1, sintonizado: false, proprio: x.id, ...itemDaMochila(x) };
  const arma = x.tipo === 'Arma' && x.arma.dano;
  if (arma) {
    const uid = novoUid();
    ficha.ataques.push({ uid, ...ataqueDaArma(paraArma(x)) });
    it.bonus.ataques = [uid];
  }
  ficha.inventario.push(it);
  salvarAgora(ficha);
  desenhar();
  $('#escolha')?.close();
  toast(`${it.nome} no inventário${arma ? ' e nos ataques' : ''}${it.sintonia ? '. Sintonize para os bônus valerem' : ''}`, 'sucesso');
}

// ---------- o que mudou no editor vai para as fichas ----------

const mesmo = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Troca em `alvo` o que ainda está como o conteúdo antigo deixou. O que a pessoa mudou na ficha fica. */
function acompanhar(alvo, de, para, chaves) {
  for (const k of chaves) if (mesmo(alvo[k], de[k])) alvo[k] = structuredClone(para[k]);
}

function mudarRaca(f, antes, depois) {
  if (f.racaId !== depois.id) return;
  const a = paraRaca(antes), d = paraRaca(depois);
  if (f.raca === a.nome) f.raca = d.nome;
  if (f.deslocamento === a.desloc) f.deslocamento = d.desloc;
  if (f.racaBonusAplicado === depois.id) {
    for (const { id } of ATRIBUTOS) f.atr[id] = (Number(f.atr[id]) || 0) + (d.bonus[id] || 0) - (a.bonus[id] || 0);
  }
  for (const t of depois.tracos) {
    const velho = antes.tracos.find((v) => v.t === t.t);
    if (!velho || velho.n === t.n) continue;
    const de = chaveCarac('raca', depois.id, velho.n), para = chaveCarac('raca', depois.id, t.n);
    if (f.notasCarac[de] && !f.notasCarac[para]) { f.notasCarac[para] = f.notasCarac[de]; Reflect.deleteProperty(f.notasCarac, de); }
    for (const r of f.recursos) if (r.preset === `${depois.id}-${t.t}` && r.nome === velho.n) r.nome = t.n;
  }
}

const DO_ATAQUE = ['nome', 'dano', 'tipoDano', 'distancia', 'descricao', 'modo', 'resistAtr', 'escala'];
function mudarMagia(f, antes, depois) {
  const a = paraMagia(antes), d = paraMagia(depois);
  const base = notasBaseMagia(a);
  for (const m of f.magia.lista) {
    if (m.srd !== depois.id) continue;
    acompanhar(m, a, d, ['nome', 'nivel']);
    if (m.notas?.startsWith(base)) m.notas = notasBaseMagia(d) + m.notas.slice(base.length);
  }
}
function mudarAtaques(f, origem, de, para) {
  if (de && para) for (const at of f.ataques) if (at.origem === origem) acompanhar(at, de, para, DO_ATAQUE);
}

/** Leva para a ficha `f` o que mudou de `antes` para `depois`. Não salva. */
export function levarMudanca(f, antes, depois) {
  if (depois.categoria === 'raca') mudarRaca(f, antes, depois);
  else if (depois.categoria === 'magia') {
    mudarMagia(f, antes, depois);
    mudarAtaques(f, `magia:${depois.id}`, ataqueDaMagia(paraMagia(antes)), ataqueDaMagia(paraMagia(depois)));
  } else if (depois.categoria === 'item') {
    const a = itemDaMochila(antes), d = itemDaMochila(depois);
    for (const it of f.inventario) {
      if (it.proprio !== depois.id) continue;
      acompanhar(it, a, d, ['nome', 'peso', 'descricao', 'magico', 'sintonia']);
      acompanhar(it.bonus, a.bonus, d.bonus, ['ca', 'desloc', 'ataque', 'dano', 'resist']);
    }
    mudarAtaques(f, `arma:${depois.id}`, ataqueDaArma(paraArma(antes)), ataqueDaArma(paraArma(depois)));
  } else {
    const a = novoCompanheiro(paraCriatura(antes)), d = novoCompanheiro(paraCriatura(depois));
    for (const c of f.companheiros) if (c.criatura === depois.id) acompanhar(c, a, d, ['nome', 'ca', 'pvMax', 'desloc', 'atr', 'sentidos', 'acoes']);
  }
}

/** Leva a mudança a todas as fichas deste aparelho que usam o conteúdo. Devolve quantas eram. */
export function atualizarFichas(antes, depois) {
  salvarAgora(ficha); // grava já o que estava para ser salvo na ficha aberta
  let quantas = 0;
  for (const id of idsPersonagens()) {
    const f = id === ficha.id ? ficha : lerPersonagem(id);
    if (!f || !idsUsados(f).includes(depois.id)) continue;
    levarMudanca(f, antes, depois);
    salvarAgora(f);
    quantas++;
  }
  return quantas;
}

// O que a ficha aberta usa e saiu do acervo (aqui ou em outro aparelho) continua valendo nela.
if (typeof window !== 'undefined') window.addEventListener?.('acervo-mudou', () => emprestar('ficha', ficha?.proprio));
