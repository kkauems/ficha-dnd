// Aba Magias: espaços de magia e de pacto, filtro por etiqueta e um cartão de magias por classe.
import { ATRIBUTOS } from '../regras.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { subclasseDe } from '../nucleo/catalogo.js';
import { esc } from '../nucleo/utilidades.js';
import { calc, nomeClasse } from '../nucleo/calculos.js';
import { campo, marcador, pipsEspacos } from '../nucleo/campos.js';
import { cartaoFonteMagia } from '../combate/recursos.js';
import { filtroEtiqueta, limparFiltroEtiqueta, chipEtiqueta, cartaoEtiquetas } from '../magias/etiquetas.js';
import { CLASSES_SEM_PREPARO, cartaoMagias } from '../magias/lista.js';
import { incluirMagia, magiasSempreFaltando } from '../magias/seletor.js';

export function abaMagias() {
  const conjuradoras = ficha.classes.filter((c) => c.conj !== 'nenhuma');
  const ativos = Array.from({ length: 9 }, (_, i) => ({ total: calc.espaco(i), i })).filter((e) => e.total > 0);
  const pacto = calc.pacto();

  const linhasEspacos = ativos.map(({ total, i }) => {
    const usados = Math.min(ficha.magia.espacos[i].usados, total);
    const extras = ficha.magia.extras[i] || 0;
    return `<li><span class="nivel">${i + 1}º</span><span class="pips">${pipsEspacos(total, usados, 'espaco', `data-nivel="${i}"`, `Espaço de ${i + 1}º nível`)}</span><span class="restam">${total - usados} livre${total - usados === 1 ? '' : 's'}${extras ? `<br><small>${extras} criado${extras > 1 ? 's' : ''}</small>` : ''}</span></li>`;
  }).join('');

  const manual = ficha.magia.espacos.map((_, i) =>
    campo(`magia.espacos.${i}.total`, { rotulo: `${i + 1}º`, tipo: 'number', min: 0, max: 9, modo: 'numeric', rerender: true })).join('');

  const temCompartilhados = conjuradoras.some((c) => c.conj !== 'pacto') || !ficha.magia.espacosAuto;
  const cartaoEspacos = temCompartilhados ? `
    <section class="cartao">
      <h2>Espaços de magia ${ativos.length ? '<button class="link" data-acao="recuperar-espacos">Recuperar todos</button>' : ''}</h2>
      ${ficha.magia.espacosAuto ? `<p class="dica">Nível de conjurador <b data-calc="nivelConjurador"></b>${conjuradoras.filter((c) => c.conj !== 'pacto').length > 1 ? ', pela regra de multiclasse' : ''}.</p>` : ''}
      ${linhasEspacos ? `<ul class="lista-espacos">${linhasEspacos}</ul>` : '<p class="dica">Nenhum espaço de magia neste nível.</p>'}
      <details data-chave="espacos">
        <summary>Ajustar espaços</summary>
        ${marcador('magia.espacosAuto', 'Calcular automaticamente pelas classes')}
        ${ficha.magia.espacosAuto ? '' : `<div class="grade-espacos">${manual}</div>`}
      </details>
    </section>` : '';

  const cartaoPacto = pacto.total > 0 ? `
    <section class="cartao">
      <h2>Magia de pacto <small><b data-calc="pactoTotal"></b> espaço${pacto.total === 1 ? '' : 's'}</small> <button class="link" data-acao="recuperar-pacto">Descanso curto</button></h2>
      <ul class="lista-espacos"><li>
        <span class="nivel"><span data-calc="pactoCirculo"></span>º</span>
        <span class="pips">${pipsEspacos(pacto.total, Math.min(ficha.magia.pactoUsados, pacto.total), 'pacto', '', 'Espaço de pacto')}</span>
        <span class="restam">${(() => { const n = pacto.total - Math.min(ficha.magia.pactoUsados, pacto.total); return `${n} livre${n === 1 ? '' : 's'}`; })()}</span>
      </li></ul>
    </section>` : '';

  limparFiltroEtiqueta(true);
  const filtro = ficha.etiquetas.length && ficha.magia.lista.length ? `
    <div class="tags filtro" role="group" aria-label="Filtrar por etiqueta">
      <span class="tag todas" role="button" tabindex="0" data-acao="filtrar" data-tag="" aria-pressed="${!filtroEtiqueta}">Todas</span>
      ${ficha.etiquetas.map((e) => chipEtiqueta(e, `role="button" tabindex="0" data-acao="filtrar" data-tag="${e.id}" aria-pressed="${filtroEtiqueta === e.id}"`)).join('')}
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
        <div class="destaque-linha">
          <div class="numero-grande"><span data-calc="cdMagia:${c.uid}"></span><small>CD de resistência</small></div>
          <div class="numero-grande"><span data-calc="ataqueMagia:${c.uid}"></span><small>Ataque mágico</small></div>
        </div>`,
      itens: todas.filter(({ m }) => m.classeUid === c.uid),
      botaoAdicionar: `
        <div class="botoes">
          <button class="botao destaque" data-acao="abrir-seletor" data-classe="${c.uid}">Escolher da lista</button>
          <button class="botao" data-acao="adicionar" data-lista="magia.lista" data-classe="${c.uid}">+ Digitar magia</button>
        </div>
        ${magiasSempreFaltando(c).length ? `<button class="botao largo" data-acao="magias-subclasse" data-classe="${c.uid}">+ Magias de ${esc(subclasseDe(c).nome)} (${magiasSempreFaltando(c).length})</button>` : ''}`,
    });
  }).join('');

  const uidsConj = new Set(conjuradoras.map((c) => c.uid));
  const soltas = todas.filter(({ m }) => !uidsConj.has(m.classeUid));
  const cartaoSoltas = soltas.length || !conjuradoras.length ? cartaoMagias({
    chave: 'soltas',
    titulo: conjuradoras.length ? 'Outras magias' : 'Magias',
    topo: conjuradoras.length ? '<p class="dica">Magias de raça, talento ou item. Mude a classe em Detalhes.</p>'
      : '<p class="dica">Nenhuma classe conjura. Para conjurar por classe, ajuste a conjuração da classe na aba Ficha.</p>',
    itens: soltas,
    botaoAdicionar: `
      <div class="botoes">
        <button class="botao" data-acao="abrir-seletor" data-classe="">Escolher da lista</button>
        <button class="botao" data-acao="adicionar" data-lista="magia.lista" data-classe="">+ Digitar magia</button>
      </div>`,
  }) : '';

  return `
    ${conjuradoras.some((c) => !CLASSES_SEM_PREPARO.has(c.classe)) ? `<p class="dica fora">Marque “Prep.” nas magias preparadas.${conjuradoras.some((c) => CLASSES_SEM_PREPARO.has(c.classe)) ? ' Magias de feiticeiro, bruxo, bardo e patrulheiro estão sempre prontas.' : ''}</p>` : ''}
    ${cartaoEspacos}${cartaoPacto}${cartaoFonteMagia()}${filtro}${cartoesClasse}${cartaoSoltas}${cartaoEtiquetas()}`;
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
