// No cartão do turno: o que dá para fazer com a ação, a ação bônus e a reação, com um toque para usar.
import { ficha } from '../nucleo/estado.js';
import { esc } from '../nucleo/utilidades.js';
import { racaPorId } from '../regras.js';
import { srdDaMagia } from '../nucleo/catalogo.js';
import { infoHabilidade } from '../nucleo/habilidades.js';
import { magiaPronta } from '../magias/lista.js';
import { podeConjurar } from '../magias/conjurar.js';
import { listaCaracteristicas } from './caracteristicas.js';
import { opcoesDoTurno } from '../sessao/opcoes-turno.js';
import { botaoAtacar } from './sessao-atacar.js';

const GRUPOS = [['acao', 'Com a ação'], ['bonus', 'Com a ação bônus'], ['reacao', 'Com a reação']];

function doPersonagem() {
  const nomes = [
    ...(racaPorId(ficha.racaId)?.tracos || []),
    ...ficha.classes.flatMap((c) => listaCaracteristicas(c).map(([, nome]) => nome)),
  ];
  return opcoesDoTurno({
    ataques: ficha.ataques,
    magias: ficha.magia.lista.map((m, i) => ({ i, nome: m.nome, tempo: srdDaMagia(m)?.tempo, pronta: !m.oculta && magiaPronta(m) })).filter((m) => m.pronta),
    habs: [
      ...nomes.map((nome) => ({ nome, tipo: infoHabilidade(nome).tipo })),
      ...ficha.caracteristicas.map((x) => ({ nome: x.nome, tipo: x.tipo })),
    ],
  });
}

function item(o) {
  if (o.tipo === 'hab') return `<li><span>${esc(o.nome)}</span></li>`;
  if (o.tipo === 'magia') {
    const pode = podeConjurar(ficha.magia.lista[o.i]);
    return `<li><button type="button" class="link" data-acao="info-magia" data-i="${o.i}">${esc(o.nome)}</button>${pode ? `<button type="button" class="botao pequeno" data-acao="conjurar" data-i="${o.i}">Conjurar</button>` : ''}</li>`;
  }
  const a = ficha.ataques.find((x) => x.uid === o.uid);
  return `<li><span data-sem-traducao>${esc(o.nome)}</span>${a ? botaoAtacar(a) : ''}</li>`;
}

/** `quais`: os grupos a mostrar (fora da vez, só a reação). */
export function htmlOpcoes(quais = ['acao', 'bonus', 'reacao']) {
  const opcoes = doPersonagem();
  return GRUPOS.filter(([id]) => quais.includes(id) && opcoes[id].length).map(([id, titulo]) => `
    <details class="sv-comuns sv-opcoes" data-chave="turno-${id}"><summary>${titulo} <small>${opcoes[id].length}</small></summary>
      <ul>${opcoes[id].map(item).join('')}</ul></details>`).join('');
}

/** Cartão "No seu turno" do Guia rápido: as mesmas opções, fora da sessão. Vazio se não há nenhuma. */
export function cartaoNoSeuTurno() {
  const opcoes = htmlOpcoes();
  return opcoes && `
    <section class="cartao guia-turno">
      <h2>No seu turno</h2>
      <p class="dica">O que o seu personagem pode fazer, além de se mover e das ações que todos têm.</p>${opcoes}
    </section>`;
}
