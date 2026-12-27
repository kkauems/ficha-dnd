// Partes do modo de visualização feitas de texto: características, itens e história.
import { MOEDAS, racaPorId } from '../regras.js';
import { ficha } from '../nucleo/estado.js';
import { subclasseDe } from '../nucleo/catalogo.js';
import { esc } from '../nucleo/utilidades.js';
import { nomeClasse, get, formatar, catDoItem, itemAtivo } from '../nucleo/calculos.js';
import { juntar } from '../nucleo/linha.js';
import { infoHabilidade, TIPOS_HAB, RECARGAS_HAB } from '../nucleo/habilidades.js';
import { resumoEfeito } from '../efeitos.js';
import { listaCaracteristicas, chaveCarac } from '../abas/caracteristicas.js';
import { gruposDaClasse, gruposDaRaca, gruposGerais, textoEscolhas } from '../abas/escolhas.js';
import { descricaoItem } from '../abas/descricao-item.js';
import { talentosPDF, origemPDF } from '../pdf/extras.js';
import { item, lista, digitado, texto } from './vista-partes.js';

/** Uma habilidade automática, com o resumo do app e a anotação da pessoa. */
function habilidade(chave, nome) {
  const info = infoHabilidade(nome);
  const tipo = info.tipo === 'P' || info.tipo === 'M' ? '' : TIPOS_HAB[info.tipo];
  const nota = texto(ficha.notasCarac[chave]);
  return item({
    nome: esc(nome),
    apoio: juntar(...[tipo, RECARGAS_HAB[info.recarga]].filter(Boolean).map((x) => `<span>${esc(x)}</span>`)),
    texto: [info.tipo !== 'M' && info.resumo ? `<span>${esc(info.resumo)}</span>` : '', nota].filter(Boolean).join('\n'),
  });
}

export function caracteristicas() {
  const f = ficha;
  const blocos = [];
  const bloco = (titulo, escolhas, itens) => {
    if (escolhas || itens.length) blocos.push(`<h3>${titulo}</h3>${escolhas ? `<ul class="vis-escolhas">${escolhas}</ul>` : ''}${lista(itens)}`);
  };
  for (const c of f.classes) {
    const sub = subclasseDe(c);
    bloco(`<span>${esc(nomeClasse(c))} ${esc(c.nivel)}</span>${sub ? ` · <span>${esc(sub.nome)}</span>` : ''}`, textoEscolhas(gruposDaClasse(c), c),
      listaCaracteristicas(c).map(([, nome, ehSub]) => habilidade(chaveCarac(ehSub ? 'sub' : 'classe', c.classe, ehSub ? sub.id : '', nome), nome)));
  }
  const raca = racaPorId(f.racaId);
  if (raca) bloco(esc(raca.nome), textoEscolhas(gruposDaRaca(), null), raca.tracos.map((t) => habilidade(chaveCarac('raca', raca.id, t), t)));
  bloco('Talentos e outras', textoEscolhas(gruposGerais(), null) + talentosPDF(f).join(''), f.caracteristicas.map((x) => item({
    nome: digitado(x.nome, 'Característica sem nome'),
    apoio: juntar(x.tipo && x.tipo !== 'P' ? `<span>${esc(TIPOS_HAB[x.tipo] || '')}</span>` : '', texto(x.origem)),
    texto: texto(x.descricao),
  })));
  return blocos.join('');
}

export function itens() {
  const f = ficha;
  const moedas = MOEDAS.filter((m) => Number(f.moedas?.[m.id])).map((m) => `<span class="selo"><b>${esc(f.moedas[m.id])}</b> ${m.nome}</span>`).join('');
  const linhas = f.inventario.map((it) => {
    const bonus = it.magico && itemAtivo(it) ? resumoEfeito(catDoItem(it)).join(' · ') : '';
    return item({
      nome: digitado(it.nome, 'Item sem nome'), valor: Number(it.qtd) === 1 ? '' : `× ${esc(it.qtd || 0)}`,
      apoio: juntar(it.magico ? '<span>mágico</span>' : '', it.magico && it.sintonia ? `<span>${it.sintonizado ? 'sintonizado' : 'sem sintonia'}</span>` : '', bonus ? `<span>${esc(bonus)}</span>` : ''),
      texto: descricaoItem(it).split('\n').filter((l) => l.trim()).map((l) => `<span>${esc(l)}</span>`).join('\n'),
    });
  });
  if (!moedas && !linhas.length) return '';
  return `${moedas ? `<div class="tags">${moedas}</div>` : ''}${lista(linhas)}
    ${linhas.length ? `<p class="dica"><span>Peso</span>: ${esc(formatar('peso', get('peso')))} / ${esc(formatar('carga', get('carga')))}</p>` : ''}`;
}

const FISICO = [['idade', 'Idade'], ['altura', 'Altura'], ['peso', 'Peso'], ['olhos', 'Olhos'], ['pele', 'Pele'], ['cabelo', 'Cabelo']];
const TEXTOS = [['personalidade', 'Traços de personalidade'], ['ideais', 'Ideais'], ['vinculos', 'Vínculos'], ['defeitos', 'Defeitos'], ['aparencia', 'Aparência'], ['historia', 'História do personagem'], ['aliados', 'Aliados e organizações'], ['tesouros', 'Tesouros']];

export function historia() {
  const h = ficha.historia;
  const fisico = FISICO.filter(([k]) => String(h[k] || '').trim()).map(([k, nome]) => `<span class="selo"><span>${nome}</span>: ${texto(h[k])}</span>`).join('');
  const trechos = [...TEXTOS.map(([k, nome]) => [nome, h[k]]), ['Anotações', ficha.notas]].filter(([, t]) => String(t || '').trim());
  const origem = origemPDF(ficha);
  return `${fisico ? `<div class="tags">${fisico}</div>` : ''}
    ${trechos.map(([nome, t]) => `<h3>${nome}</h3><p class="leitura">${texto(t)}</p>`).join('')}
    ${origem ? `<h3>Origem do personagem</h3><div class="vis-escolhas">${origem}</div>` : ''}`;
}
