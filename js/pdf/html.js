// HTML das páginas do PDF, no estilo da ficha oficial: página 1 (atributos, combate, características),
// página 2 (história, aparência, recursos) e página 3 (magias).
import { ATRIBUTOS, PERICIAS, MOEDAS, racaPorId } from '../regras.js';
import { caComEfeitos, deslocComEfeitos, resumoEfeito } from '../efeitos.js';
import { ficha } from '../nucleo/estado.js';
import { MAGIAS, subclasseDe } from '../nucleo/catalogo.js';
import { esc, nomeAtr } from '../nucleo/utilidades.js';
import {
  nomeClasse, maxRecurso, recursoIlimitado, recargaDe, get, formatar, calc, catDoItem, efeitosItens, temEstilo,
} from '../nucleo/calculos.js';
import { listaCaracteristicas, chaveCarac } from '../abas/caracteristicas.js';
import { gruposDaClasse, gruposDaRaca, gruposGerais, textoEscolhas } from '../abas/escolhas.js';
import { TEXTO_RECARGA } from '../combate/recursos.js';
import { infoHabilidade, TIPOS_HAB, RECARGAS_HAB } from '../nucleo/habilidades.js';
const TIPOS_CARAC_PDF = { A: 'ação', B: 'ação bônus', R: 'reação', E: 'ativa', M: 'escolha' }; // passiva fica sem rótulo
import { classeSemPreparo } from '../magias/lista.js';
import { talentosPDF, ferramentasPDF, origemPDF, tempoLivrePDF, treinamentoPDF } from './extras.js';

// Espaço duro (comum em texto colado) não quebra linha e faz o texto vazar da caixa.
// Sem texto, a caixa vira um campo para preencher no leitor de PDF.
const pdTexto = (v, linhas = 3, campo = '') => {
  const t = String(v || '').replace(/[\u00a0\u2007\u202f]/g, ' ').trim();
  return t || !campo ? `<div class="pd-texto" style="min-height:${linhas * 15}px">${esc(t)}</div>` : pdEscrever(campo, linhas);
};
/** Campo de várias linhas; `linhas` é a altura mínima, e ele cresce com a sobra da caixa. */
const pdEscrever = (campo, linhas = 0) => `<div class="pd-livre" data-pdf-campo="${campo}" data-multi style="min-height:${linhas * 15}px"></div>`;
const pdEntrada = (campo, v = '', cls = '') => `<div class="pd-entrada ${cls}" data-pdf-campo="${campo}">${esc(v ?? '')}</div>`;
const pdCampo = (rot, v, campo = '') => `<div class="pd-campo">${campo && !v ? pdEntrada(campo, '', 'pd-campo-v') : `<div class="pd-campo-v">${esc(v ?? '')}</div>`}<div class="pd-rot">${rot}</div></div>`;
/** Caixa da ficha. Se o texto não couber na página, ele vai inteiro para a página de continuação. */
const pdBloco = (rot, conteudo, cls = '', cortavel = true) => `<section class="pd-bloco ${cls}" ${cortavel ? `data-cortavel="${esc(rot)}"` : ''}><div class="pd-rot">${rot}</div><div class="pd-bloco-c">${conteudo}</div></section>`;
const pdCaixa = (rot, v, cls = '') => `<div class="pd-caixa ${cls}"><div class="pd-rot">${rot}</div><div class="pd-caixa-v">${esc(v ?? '')}</div></div>`;
const pdCaixaCampo = (rot, campo) => `<div class="pd-caixa"><div class="pd-rot">${rot}</div>${pdEntrada(campo, '', 'pd-caixa-v')}</div>`;
/** Marcadores que se clicam no PDF: os `marcados` primeiros já vêm ligados. */
const pdMarcas = (campo, n, marcados = 0, forma = 'pd-quad') => Array.from({ length: n }, (_, k) => `<span class="${forma}" data-pdf-marca="${campo}" ${k < marcados ? 'data-marcada="1"' : ''}></span>`).join('');

function pdCabecalho(f, extras, foto = '') {
  return `
    <header class="pd-cabecalho">
      <div class="pd-quem">${foto}<div class="pd-nome"><div class="pd-nome-v">${esc(f.nome || '')}</div><div class="pd-rot">Nome do personagem</div></div></div>
      <div class="pd-cab-campos">${extras}</div>
    </header>`;
}

function pdMagiaTags(m) {
  const s = MAGIAS.find((x) => x.id === m.srd);
  const t = [s?.conc ? 'C' : '', s?.ritual ? 'R' : ''].filter(Boolean).join(' ');
  return t ? ` <small>${t}</small>` : '';
}

export function htmlImpressao() {
  const f = ficha;
  const raca = racaPorId(f.racaId)?.nome || f.raca;
  const classes = f.classes.map((c) => {
    const sub = subclasseDe(c)?.nome || c.subclasseNome;
    return `${nomeClasse(c)} ${c.nivel}${sub ? ` (${sub})` : ''}`;
  }).join(' / ');

  // ----- página 1 -----
  const atributos = ATRIBUTOS.map((a) => `
    <div class="pd-atr"><div class="pd-rot">${a.nome}</div><div class="pd-atr-mod">${esc(formatar('mod', get('mod', a.id)))}</div><div class="pd-atr-valor">${esc(f.atr[a.id])}</div></div>`).join('');
  const linhaProf = (nivel, valor, nome, extra = '') => `<li><span class="pd-bola ${nivel ? 'cheia' : ''} ${nivel === 2 ? 'dupla' : ''}"></span><b>${esc(valor)}</b><span>${nome}${extra}</span></li>`;
  const resist = ATRIBUTOS.map((a) => linhaProf(f.resist[a.id] ? 1 : 0, formatar('resist', get('resist', a.id)), a.nome)).join('');
  const pericias = PERICIAS.map((p) => linhaProf(f.pericias[p.id] || 0, formatar('pericia', get('pericia', p.id)), p.nome, ` <small>(${nomeAtr(p.atr)})</small>`)).join('');

  const bonusPDF = (a) => (a.modo === 'resist' ? `CD ${get('cdAtaque', a.uid)} ${nomeAtr(a.resistAtr)}` : a.modo === 'auto' ? '—' : formatar('acerto', get('acerto', a.uid)));
  const linhasAtaque = f.ataques.map((a) => `<tr><td>${esc(a.nome)}</td><td>${esc(bonusPDF(a))}</td><td>${esc(get('dano', a.uid))}</td></tr>`
    + (a.descricao?.trim() ? `<tr class="pd-sub-linha"><td colspan="3">${esc(a.descricao.trim())}</td></tr>` : ''));
  while (linhasAtaque.length < 3) linhasAtaque.push(`<tr class="pd-vaga">${['ataque_nome', 'ataque_bonus', 'ataque_dano'].map((c) => `<td>${pdEntrada(c)}</td>`).join('')}</tr>`);
  const conj = f.classes.filter((c) => c.conj !== 'nenhuma');
  const resumoConj = conj.map((c) => `${esc(nomeClasse(c))}: CD ${get('cdMagia', c.uid)}, ataque ${formatar('ataqueMagia', get('ataqueMagia', c.uid))}`).join(' · ');
  const ataques = `
    <table class="pd-tabela"><tr><th>Nome</th><th>Bônus</th><th>Dano/Tipo</th></tr>${linhasAtaque.join('')}</table>
    ${resumoConj ? `<p class="pd-peq">${resumoConj}</p>` : ''}`;

  // CA e deslocamento permanentes: itens mágicos ativos e estilo Defesa entram; magias não (passam).
  const catsItens = efeitosItens().map((e) => e.cat);
  const caPDF = (valor) => caComEfeitos(Number(valor) + (temEstilo('defesa') ? 1 : 0), catsItens, get('mod', 'des'));
  const caPrincipal = caPDF(f.ca);
  const casAlt = (f.caAlt || []).filter((x) => (x.nome || '').trim() || Number(x.valor));
  const linhaCAs = casAlt.length
    ? `<p class="pd-peq pd-ca-alt">CA ${esc(caPrincipal)} normal · ${casAlt.map((x) => `${esc(x.nome || 'Alternativa')}: <b>${esc(caPDF(x.valor))}</b>`).join(' · ')}</p>`
    : '';
  const moedas = MOEDAS.map((m) => `<div class="pd-moeda"><small>${m.nome}</small>${pdEntrada(`moedas_${m.id}`, Number(f.moedas?.[m.id]) ? f.moedas[m.id] : '')}</div>`).join('');
  const itens = f.inventario.length
    ? `<ul class="pd-itens">${f.inventario.map((i) => {
      const bon = i.magico ? resumoEfeito(catDoItem(i)) : [];
      const marca = i.magico ? ` <small class="pd-magico">(${i.sintonia ? (i.sintonizado ? 'mágico, sintonizado' : 'mágico, exige sintonia') : 'mágico'}${bon.length ? `: ${esc(bon.join(', '))}` : ''})</small>` : '';
      return `<li>${Number(i.qtd) !== 1 ? `${esc(i.qtd)}× ` : ''}${esc(i.nome)}${marca}${i.descricao?.trim() ? ` <small>— ${esc(i.descricao.trim())}</small>` : ''}</li>`;
    }).join('')}</ul>`
    : '';

  const r = racaPorId(f.racaId);
  const ativas = []; // características com ação, reação ou usos vão para a página de talentos, com o texto
  const itemCarac = (chave, nome, nivel, origem = '') => {
    const nota = f.notasCarac[chave];
    const info = infoHabilidade(nome);
    const resumo = info.tipo === 'M' ? '' : info.resumo; // "Escolha" só aponta para outra lista: sem texto
    const como = [info.tipo !== 'P' && info.tipo !== 'M' ? TIPOS_HAB[info.tipo].toLowerCase() : '', RECARGAS_HAB[info.recarga]?.toLowerCase()].filter(Boolean).join(', ');
    const texto = `${resumo ? ` — <span>${esc(resumo)}</span>` : ''}${nota ? ` — <span data-sem-traducao>${esc(nota)}</span>` : ''}`;
    if (['A', 'B', 'R', 'E'].includes(info.tipo)) {
      const rotulo = [origem, TIPOS_HAB[info.tipo].toLowerCase(), RECARGAS_HAB[info.recarga]?.toLowerCase()].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join(' · ');
      ativas.push(`<li><b>${esc(nome)}</b> <small>(${rotulo})</small>${texto}</li>`);
      return '';
    }
    return `<li>${nivel !== null ? `<small>${nivel}</small> ` : ''}<b>${esc(nome)}</b>${como ? ` <small>(${como.split(', ').map((x) => `<span>${esc(x)}</span>`).join(', ')})</small>` : ''}${texto}</li>`;
  };
  let carac = textoEscolhas(gruposGerais(), null) ? `<ul class="pd-carac">${textoEscolhas(gruposGerais(), null)}</ul>` : '';
  if (r) carac += `<h5>${esc(r.nome)}</h5><ul class="pd-carac">${textoEscolhas(gruposDaRaca(), null)}${r.tracos.map((t) => itemCarac(chaveCarac('raca', r.id, t), t, null, r.nome)).join('')}</ul>`;
  for (const c of f.classes) {
    const sub = subclasseDe(c);
    const lista = listaCaracteristicas(c);
    if (!lista.length) continue;
    carac += `<h5>${esc(nomeClasse(c))} ${esc(c.nivel)}${sub ? ` · ${esc(sub.nome)}` : ''}</h5><ul class="pd-carac">${textoEscolhas(gruposDaClasse(c), c)}${lista.map(([n, nome, ehSub]) =>
      itemCarac(chaveCarac(ehSub ? 'sub' : 'classe', c.classe, ehSub ? sub.id : '', nome), nome, n, ehSub ? sub.nome : nomeClasse(c))).join('')}</ul>`;
  }
  const h = f.historia;
  const dv = f.classes.map((c) => `${esc(c.nivel)}${esc(c.dv)}`).join(' + ');

  const foto = /^data:image\//.test(h.foto) ? `<img class="pd-foto" src="${esc(h.foto)}" alt="">` : '';
  const marcasDe = (rc) => (recursoIlimitado(rc) ? 'ilimitado' : maxRecurso(rc) <= 20 ? pdMarcas('uso', maxRecurso(rc), Number(rc.usados) || 0) : `máx. ${maxRecurso(rc)}`);
  const nomeUsos = (rc) => `<small>(${TEXTO_RECARGA[recargaDe(rc)]})</small> ${marcasDe(rc)}`;
  // Usos de uma característica sua aparecem junto dela, e não entre os recursos de classe e raça.
  const dosUsos = new Set(f.caracteristicas.map((x) => x.uid));
  const usosDe = (x) => f.recursos.find((rc) => rc.hab === x.uid && maxRecurso(rc) > 0);
  const suas = f.caracteristicas.map((x) => {
    const rc = usosDe(x);
    const info = [x.origem, TIPOS_CARAC_PDF[x.tipo]].filter(Boolean).map(esc).join(' · ');
    return `<li><b>${esc(x.nome)}</b>${info ? ` <small>(${info})</small>` : ''}${x.descricao ? ` — ${esc(x.descricao)}` : ''}${rc ? ` ${nomeUsos(rc)}` : ''}</li>`;
  }).join('');
  const talentos = talentosPDF(f);
  const ferramentas = ferramentasPDF(f);
  const origem = origemPDF(f);
  const tempoLivre = tempoLivrePDF(f);
  const treinamento = treinamentoPDF(f);
  const recursos = f.recursos.filter((rc) => !dosUsos.has(rc.hab)).map((rc) => `<li><b>${esc(rc.nome)}</b><span class="pd-usos">${marcasDe(rc)}</span><small>${TEXTO_RECARGA[recargaDe(rc)]}</small></li>`).join('');
  const pagina1 = `
    <div class="im-pagina">
      ${pdCabecalho(f, [
        pdCampo('Classe e nível', classes), pdCampo('Antecedente', f.antecedente), pdCampo('Nome do jogador', '', 'jogador'),
        pdCampo('Raça', raca), pdCampo('Alinhamento', f.alinhamento), pdCampo('Pontos de experiência', f.xp),
      ].join(''), foto)}
      <div class="pd-colunas">
        <div class="pd-col">
          <div class="pd-atr-area">
            <div class="pd-atributos">${atributos}</div>
            <div class="pd-col-estreita">
              <div class="pd-linha-caixa">${pdEntrada('inspiracao', Number(f.inspiracao) ? f.inspiracao : '', 'pd-mini')}<span class="pd-rot">Inspiração</span></div>
              <div class="pd-linha-caixa"><span class="pd-mini">${esc(formatar('prof', get('prof')))}</span><span class="pd-rot">Bônus de proficiência</span></div>
              ${pdBloco('Testes de resistência', `<ul class="pd-prof">${resist}</ul>`, '', false)}
              ${pdBloco('Perícias', `<ul class="pd-prof">${pericias}</ul>`, 'pd-crescer', false)}
            </div>
          </div>
          <div class="pd-linha-caixa"><span class="pd-mini">${esc(get('passiva'))}</span><span class="pd-rot">Sabedoria passiva (percepção)</span></div>
          ${pdBloco('Outras proficiências e idiomas', pdTexto(f.proficiencias, 6, 'proficiencias'), 'pd-crescer')}
        </div>
        <div class="pd-col">
          <div class="pd-caixas-3">
            ${pdCaixa('Classe de armadura', caPrincipal, 'escudo')}${pdCaixa('Iniciativa', formatar('iniciativa', get('iniciativa')))}${pdCaixa('Deslocamento', deslocComEfeitos(f.deslocamento, catsItens))}
          </div>
          ${linhaCAs}
          <div class="pd-caixas-3">
            ${pdCaixa('PV máximos', f.pv.max)}${pdCaixaCampo('PV atuais', 'pv_atuais')}${pdCaixaCampo('PV temporários', 'pv_temporarios')}
          </div>
          <div class="pd-caixas-2">
            ${pdBloco('Dados de vida', `<p class="pd-peq">Total: <b>${dv}</b></p>${pdEntrada('dados_de_vida_usados', '', 'pd-dv-usados')}<small>usados</small>`, '', false)}
            ${pdBloco('Testes contra a morte', `<div class="pd-morte"><span>Sucessos</span><span>${pdMarcas('morte_sucesso', 3, f.morte?.sucessos, 'pd-bola')}</span><span>Falhas</span><span>${pdMarcas('morte_falha', 3, f.morte?.falhas, 'pd-bola')}</span></div>`, '', false)}
          </div>
          ${pdBloco('Ataques e conjuração', ataques, 'pd-fica')}
          ${recursos ? pdBloco('Recursos de classe', `<ul class="pd-recursos">${recursos}</ul>`, 'pd-fica') : ''}
          ${pdBloco('Equipamento', `<div class="pd-equip"><div class="pd-moedas">${moedas}</div><div class="pd-pauta"><div class="pd-movel">${itens}</div>${pdEscrever('equipamento_extra')}</div></div>`, 'pd-crescer')}
        </div>
        <div class="pd-col">
          <div class="pd-grupo">
            ${pdBloco('Traços de personalidade', pdTexto(h.personalidade, 3, 'personalidade'))}
            ${pdBloco('Ideais', pdTexto(h.ideais, 2, 'ideais'))}
            ${pdBloco('Vínculos', pdTexto(h.vinculos, 2, 'vinculos'))}
            ${pdBloco('Defeitos', pdTexto(h.defeitos, 2, 'defeitos'))}
          </div>
          ${pdBloco('Características e talentos', carac, 'pd-crescer')}
        </div>
      </div>
    </div>`;

  // ----- página 2 -----
  const pagina2 = `
    <div class="im-pagina">
      ${pdCabecalho(f, [
        pdCampo('Idade', h.idade, 'idade'), pdCampo('Altura', h.altura, 'altura'), pdCampo('Peso', h.peso, 'peso'),
        pdCampo('Olhos', h.olhos, 'olhos'), pdCampo('Pele', h.pele, 'pele'), pdCampo('Cabelo', h.cabelo, 'cabelo'),
      ].join(''))}
      <div class="pd-colunas pd-2">
        <div class="pd-col">
          ${pdBloco('Aparência do personagem', pdTexto(h.aparencia, 5, 'aparencia'))}
          ${origem ? pdBloco('Origem do personagem', origem) : ''}
          ${tempoLivre ? pdBloco('Tempo livre', tempoLivre) : ''}
          ${treinamento ? pdBloco('Treinamento', treinamento) : ''}
          ${pdBloco('História do personagem', `${pdTexto(h.historia, String(h.historia || '').trim() ? 0 : 12, 'historia')}${String(h.historia || '').trim() ? pdEscrever('historia_extra') : ''}`, 'pd-crescer')}
        </div>
        <div class="pd-col">
          ${pdBloco('Aliados e organizações', pdTexto(h.aliados, 6, 'aliados'))}
          ${pdBloco('Características e talentos adicionais', `${ativas.length + suas.length + talentos.length ? `<ul class="pd-carac">${ativas.join('')}${talentos.join('')}${suas}</ul>` : pdEscrever('talentos_extra', 8)}`)}
          ${ferramentas ? pdBloco('Ferramentas', ferramentas) : ''}
          ${pdBloco('Tesouros', pdTexto(h.tesouros, 5, 'tesouros'))}
          ${pdBloco('Anotações', `${pdTexto(f.notas, String(f.notas || '').trim() ? 0 : 6, 'anotacoes')}${String(f.notas || '').trim() ? pdEscrever('anotacoes_extra') : ''}`, 'pd-crescer')}
        </div>
      </div>
    </div>`;

  // ----- página 3: magias -----
  let pagina3 = '';
  if (conj.length || f.magia.lista.length) {
    const visiveis = f.magia.lista; // no papel vão todas, inclusive as ocultas no app
    const pacto = calc.pacto();
    const nivelBox = (n) => {
      const magias = visiveis.filter((m) => Number(m.nivel) === n);
      const total = n ? calc.espaco(n - 1) : 0;
      const minimo = n === 0 ? 12 : n <= 2 ? 19 : n <= 5 ? 17 : 11; // linhas em branco para preencher à mão
      const linhas = magias.map((m) => `<li>${n ? pdMarcas('preparada', 1, m.preparada || classeSemPreparo(m) ? 1 : 0, 'pd-bola') : ''}${esc(m.nome)}${pdMagiaTags(m)}</li>`);
      while (linhas.length < minimo) linhas.push(`<li>${n ? pdMarcas('preparada', 1, 0, 'pd-bola') : ''}${pdEntrada(`magia_${n}`)}</li>`);
      return `
        <section class="pd-nivel">
          <div class="pd-nivel-cab">
            <span class="pd-nivel-n">${n}</span>
            ${n ? `<span class="pd-nivel-esp"><b>${total || ''}</b><small>Espaços</small></span><span class="pd-nivel-esp">${pdEntrada(`espacos_gastos_${n}`, '', 'pd-gastos')}<small>Gastos</small></span>` : '<span class="pd-nivel-tit">Truques</span>'}
          </div>
          <ul class="pd-magias">${linhas.join('')}</ul>
        </section>`;
    };
    const cabConj = conj.length ? conj.map((c) => [
      pdCampo('Classe conjuradora', nomeClasse(c)),
      pdCampo('Atributo de conjuração', ATRIBUTOS.find((a) => a.id === c.atrConj)?.nome || ''),
      pdCampo('CD de resistência', get('cdMagia', c.uid)),
      pdCampo('Bônus de ataque mágico', formatar('ataqueMagia', get('ataqueMagia', c.uid))),
    ].join('')).join('') : [pdCampo('Classe conjuradora', ''), pdCampo('Atributo de conjuração', ''), pdCampo('CD de resistência', ''), pdCampo('Bônus de ataque mágico', '')].join('');
    pagina3 = `
      <div class="im-pagina">
        <header class="pd-cabecalho pd-cab-magia">
          <div class="pd-nome"><div class="pd-nome-v">${esc(f.nome || '')}</div><div class="pd-rot">Nome do personagem</div></div>
          <div class="pd-cab-campos pd-4">${cabConj}</div>
        </header>
        ${pacto.total > 0 ? `<p class="pd-peq pd-pacto">Magia de pacto: ${pacto.total} espaço${pacto.total > 1 ? 's' : ''} de ${pacto.circulo}º círculo ${pdMarcas('pacto', pacto.total)} (voltam no descanso curto)</p>` : ''}
        <div class="pd-colunas pd-magias-col">
          <div class="pd-col">${[0, 1, 2].map(nivelBox).join('')}</div>
          <div class="pd-col">${[3, 4, 5].map(nivelBox).join('')}</div>
          <div class="pd-col">${[6, 7, 8, 9].map(nivelBox).join('')}</div>
        </div>
        <p class="pd-peq pd-legenda">círculo marcado: preparada · C concentração · R ritual</p>
      </div>`;
  }
  return pagina1 + pagina2 + pagina3;
}
