// Aba Magias: espaços em bolinhas e ajuste, filtro por etiqueta e um cartão de magias por classe (escolher e preparar).
// Conjurar e a Fonte de Magia ficam na Mesa.
import { termo } from '../nucleo/termo.js';
import { ATRIBUTOS } from '../regras.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { subclasseDe } from '../nucleo/catalogo.js';
import { esc } from '../nucleo/utilidades.js';
import { calc, nomeClasse } from '../nucleo/calculos.js';
import { campo, marcador } from '../nucleo/campos.js';
import { maisCampos } from '../nucleo/linha.js';
import { registrarOrigens, adicionarDe, vazioDe } from '../nucleo/adicionar.js';
import { filtroEtiqueta, limparFiltroEtiqueta, chipEtiqueta, cartaoEtiquetas } from '../magias/etiquetas.js';
import { CLASSES_SEM_PREPARO, cartaoMagias } from '../magias/lista.js';
import { incluirMagia, magiasSempreFaltando } from '../magias/seletor.js';
import { linhasEspacos, mesaEspacos } from './mesa.js';

const conjuradorasDaFicha = () => ficha.classes.filter((c) => c.conj !== 'nenhuma');

/** Espaços com o ajuste dos totais. No computador largo mora só na coluna da direita (js/abas/lados.js). */
export function cartaoEspacos() {
  const compartilham = conjuradorasDaFicha().filter((c) => c.conj !== 'pacto');
  if (!compartilham.length && ficha.magia.espacosAuto && !linhasEspacos().length) return '';
  const manual = ficha.magia.espacos.map((_, i) =>
    campo(`magia.espacos.${i}.total`, { rotulo: `${i + 1}º`, tipo: 'number', min: 0, max: 9, modo: 'numeric', rerender: true })).join('');
  return mesaEspacos({ semEspacos: '<p>Nenhum espaço de magia neste nível.</p>', fim: `
      ${ficha.magia.espacosAuto ? `<p class="dica abaixo">Nível de conjurador <b data-calc="nivelConjurador"></b>${compartilham.length > 1 ? ', pela regra de multiclasse' : ''}.</p>` : ''}
      ${maisCampos('espacos', 'Ajustar espaços', `
        ${marcador('magia.espacosAuto', 'Calcular automaticamente pelas classes')}
        ${ficha.magia.espacosAuto ? '' : `<div class="grade-espacos">${manual}</div>`}`)}` });
}

registrarOrigens('magia.lista', (alvo) => {
  const uid = alvo.dataset.classe;
  const c = calc.classe(uid);
  const faltam = c ? magiasSempreFaltando(c).length : 0;
  return ['Adicionar magia', [
    [`data-acao="abrir-seletor" data-classe="${uid}"`, 'Da lista', c ? `As magias de ${nomeClasse(c)} e as de outras classes.` : 'Todas as magias do app.'],
    ...(faltam ? [[`data-acao="magias-subclasse" data-classe="${uid}"`, `Magias de ${subclasseDe(c).nome}`, `${faltam} sempre preparada${faltam > 1 ? 's' : ''}, de uma vez.`]] : []),
    [`data-acao="adicionar" data-lista="magia.lista" data-classe="${uid}"`, 'Em branco', 'Você escreve o nome, o nível e as notas.'],
    ['data-acao="proprio-criar" data-cat="magia"', 'Criar magia própria', 'Fica guardada em Conteúdo próprio e aparece na lista.'],
  ]];
});

export function abaMagias() {
  const conjuradoras = conjuradorasDaFicha();
  limparFiltroEtiqueta(true);
  const filtro = ficha.etiquetas.length && ficha.magia.lista.length ? `
    <div class="tags filtro" role="group" aria-label="Filtrar por etiqueta">
      <button type="button" class="tag todas" data-acao="filtrar" data-tag="" aria-pressed="${!filtroEtiqueta}">Todas</button>
      ${ficha.etiquetas.map((e) => chipEtiqueta(e, `data-acao="filtrar" data-tag="${e.id}" aria-pressed="${filtroEtiqueta === e.id}"`)).join('')}
    </div>` : '';

  const todas = ficha.magia.lista.map((m, i) => ({ m, i }));
  const cartoesClasse = conjuradoras.map((c) => {
    const nome = nomeClasse(c);
    const atr = ATRIBUTOS.find((a) => a.id === c.atrConj);
    return cartaoMagias({
      chave: c.uid,
      titulo: esc(nome),
      subtitulo: esc(atr?.nome || ''),
      topo: `
        <div class="destaque-linha" ${conjuradoras.length === 1 ? 'data-lado' : ''}>
          <div class="numero-grande"><span data-calc="cdMagia:${c.uid}"></span><small>${termo('cdMagia', 'CD de resistência')}</small></div>
          <div class="numero-grande"><span data-calc="ataqueMagia:${c.uid}"></span><small>${termo('ataqueMagia', 'Ataque mágico')}</small></div>
        </div>
        ${CLASSES_SEM_PREPARO.has(c.classe) ? '' : '<p class="dica">Ligue “Prep.” nas magias preparadas. Truques estão sempre prontos.</p>'}`,
      itens: todas.filter(({ m }) => m.classeUid === c.uid),
      adicionar: adicionarDe('magia.lista', `magia de ${nome}`, `data-classe="${c.uid}"`),
      botaoVazio: vazioDe('magia.lista', 'Adicionar magia', `data-classe="${c.uid}"`),
    });
  }).join('');

  const uidsConj = new Set(conjuradoras.map((c) => c.uid));
  const soltas = todas.filter(({ m }) => !uidsConj.has(m.classeUid));
  const cartaoSoltas = soltas.length || !conjuradoras.length ? cartaoMagias({
    chave: 'soltas',
    titulo: conjuradoras.length ? 'Outras magias' : 'Magias',
    topo: conjuradoras.length ? '<p class="dica">Magias de raça, talento ou item. Mude a classe em “Editar magia”.</p>'
      : '<p class="dica">Nenhuma classe conjura. Para conjurar por classe, ajuste a conjuração da classe na aba Ficha.</p>',
    itens: soltas,
    adicionar: adicionarDe('magia.lista', 'magia', 'data-classe=""'),
    botaoVazio: vazioDe('magia.lista', 'Adicionar magia', 'data-classe=""'),
  }) : '';

  return `${filtro}${cartaoEspacos()}${cartoesClasse}${cartaoSoltas}${cartaoEtiquetas()}`;
}

// ---------- ações ----------

registrar('espaco', (alvo) => {
  const n = Number(alvo.dataset.nivel);
  const e = ficha.magia.espacos[n];
  const k = Number(alvo.dataset.k);
  const usados = Math.min(e.usados, calc.espaco(n));
  e.usados = k < usados ? k : k + 1;
  salvarAgora(ficha);
  desenhar();
});

registrar('pacto', (alvo) => {
  const k = Number(alvo.dataset.k);
  const usados = Math.min(ficha.magia.pactoUsados, calc.pacto().total);
  ficha.magia.pactoUsados = k < usados ? k : k + 1;
  salvarAgora(ficha);
  desenhar();
});

registrar('recuperar-espacos', () => {
  for (const e of ficha.magia.espacos) e.usados = 0;
  toast('Espaços de magia recuperados', 'sucesso');
  salvarAgora(ficha);
  desenhar();
});

registrar('recuperar-pacto', () => {
  ficha.magia.pactoUsados = 0;
  toast('Espaços de pacto recuperados', 'sucesso');
  salvarAgora(ficha);
  desenhar();
});

registrar('magias-subclasse', (alvo) => {
  const c = calc.classe(alvo.dataset.classe);
  const faltam = c ? magiasSempreFaltando(c) : [];
  for (const m of faltam) incluirMagia(m, c.uid);
  toast(`${faltam.length} magia${faltam.length > 1 ? 's' : ''} de ${subclasseDe(c)?.nome} adicionada${faltam.length > 1 ? 's' : ''}, já preparadas`, 'sucesso');
  salvarAgora(ficha);
  desenhar();
});
