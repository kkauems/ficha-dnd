// Recursos de classe e raça (usos e recarga) e a Fonte de Magia do feiticeiro.
import { novoUid, RECURSOS_CLASSE, FONTE_CRIAR } from '../regras.js';
import { RECURSOS_RACA } from '../dados/opcoes.js';
import { toast, destacar } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { contador } from '../nucleo/botoes.js';
import { get, calc, classePorUid, presetDe, presetAtivo, maxRecurso, maximoAutomatico, recargaDe, recursoIlimitado } from '../nucleo/calculos.js';
import { campo, texto, selecao, ordenavel, pipsEspacos } from '../nucleo/campos.js';
import { linha, leitura, maisCampos, fimDetalhe, excluirDaLista, adicionar, vazio, botaoVazio } from '../nucleo/linha.js';
import { infoHabilidade } from '../nucleo/habilidades.js';
import { listaCaracteristicas, chaveCarac } from '../abas/caracteristicas.js';

export const TEXTO_RECARGA = { curto: 'descanso curto', longo: 'descanso longo', nenhum: 'sem recarga' };

export function controleRecurso(r, i) {
  if (recursoIlimitado(r)) return '<span class="pips"><small class="dica">Ilimitado</small></span>';
  const max = maxRecurso(r);
  const usados = Math.min(Math.max(0, r.usados), max);
  if (max <= 12) {
    return `<span class="pips">${max ? pipsEspacos(max, usados, 'recurso', `data-i="${i}"`, esc(r.nome || 'Uso')) : '<small class="dica">Sem usos</small>'}</span>`;
  }
  return contador([`data-acao="recurso-delta" data-i="${i}" data-delta="-1"`, 'Gastar 1'],
    `<input type="number" inputmode="numeric" min="0" max="${max}" value="${max - usados}" data-restam="${i}" aria-label="Restam">`,
    [`data-acao="recurso-delta" data-i="${i}" data-delta="1"`, 'Recuperar 1']);
}

/** Uso ligado a uma característica própria (aba Características): fica separado dos recursos de classe e raça. */
export const ehUsoDeCaracteristica = (r) => Boolean(r.hab) && !r.preset && !r.hab.includes('|');

/** "1 de 3 · descanso longo". */
export function apoioRecurso(r) {
  if (recursoIlimitado(r)) return 'Usos ilimitados';
  const max = maxRecurso(r);
  return `${max - Math.min(Math.max(0, r.usados), max)} de ${max} · ${TEXTO_RECARGA[recargaDe(r)]}`;
}
/** "Usar" na linha gasta um uso; devolver é no detalhe. */
export function botaoGastar(r, i) {
  const max = maxRecurso(r);
  if (recursoIlimitado(r) || !max) return '';
  return `<button type="button" class="botao pequeno" data-acao="recurso-delta" data-i="${i}" data-delta="-1" aria-label="Usar ${esc(r.nome || 'recurso')}" ${r.usados >= max ? 'disabled' : ''}>Usar</button>`;
}

export function cartaoRecursos() {
  const itensDe = (r, i) => ({ r, i });
  const itens = ficha.recursos.map(itensDe).filter(({ r }) => !ehUsoDeCaracteristica(r)).map(({ r, i }) => {
    const temPreset = Boolean(presetAtivo(r));
    const auto = maximoAutomatico(r);
    const recargaPreset = temPreset ? presetAtivo(r).recarga(classePorUid(r.classeUid)) : '';
    const opcoes = [
      ...(temPreset ? [['auto', `Automática (${TEXTO_RECARGA[recargaPreset]})`]] : []),
      ['curto', 'Descanso curto'], ['longo', 'Descanso longo'], ['nenhum', 'Sem recarga'],
    ];
    return linha({
      chave: `recurso-${r.uid}`, nome: esc(r.nome || 'Recurso sem nome'), digitado: Boolean(r.nome) && !temPreset,
      apoio: apoioRecurso(r), acoes: botaoGastar(r, i),
      corpo: `
        <div class="recurso-uso">${controleRecurso(r, i)}${auto ? `<small class="restam">Máximo <b data-calc="recursoMax:${r.uid}"></b></small>` : ''}</div>
        ${leitura(r.descricao)}
        ${maisCampos(`mais-recurso-${r.uid}`, 'Editar recurso', `
          ${campo(`recursos.${i}.nome`, { rotulo: 'Nome', rerender: true })}
          ${texto(`recursos.${i}.descricao`, 'Descrição (o que faz, como usar, custo)', 3).replace('<textarea', '<textarea data-rerender')}
          <div class="grade-2">
            ${auto ? '' : campo(`recursos.${i}.max`, { rotulo: 'Usos máximos', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
            ${selecao(`recursos.${i}.recarga`, opcoes, { rotulo: 'Recupera no', rerender: true })}
          </div>
          ${auto ? '<p class="dica">O máximo segue o nível da classe. Toque no número para colocar um valor seu.</p>' : ''}`, !r.nome)}
        ${fimDetalhe('', excluirDaLista('recursos', i, 'Excluir recurso'))}`,
    });
  }).join('');

  const sugestoes = [];
  for (const c of ficha.classes) {
    for (const p of RECURSOS_CLASSE) {
      if (p.classe !== c.classe || (Number(c.nivel) || 0) < p.min) continue;
      if (ficha.recursos.some((r) => r.preset === p.id && r.classeUid === c.uid)) continue;
      sugestoes.push(`<button class="tag sugestao" data-acao="adicionar-recurso" data-preset="${p.id}" data-classe="${c.uid}">+ ${esc(p.nome)}</button>`);
    }
    // Habilidades da classe e da subclasse com máximo por fórmula (data/habilidades.json).
    for (const [n, nome, ehSub] of listaCaracteristicas(c)) {
      const chave = chaveCarac(ehSub ? 'sub' : 'classe', c.classe, ehSub ? c.subclasse : '', nome);
      if (!infoHabilidade(nome).usos || ficha.recursos.some((r) => r.hab === chave)) continue;
      sugestoes.push(`<button class="tag sugestao" data-acao="hab-usos" data-chave="${esc(chave)}" data-nome="${esc(nome)}" data-nivel="${n}" data-classe="${c.uid}">+ ${esc(nome)}</button>`);
    }
  }
  for (const p of RECURSOS_RACA) {
    if (p.raca !== ficha.racaId || get('nivelTotal') < p.min) continue;
    if (ficha.recursos.some((r) => r.preset === p.id)) continue;
    sugestoes.push(`<button class="tag sugestao" data-acao="adicionar-recurso" data-preset="${p.id}" data-classe="">+ ${esc(p.nome)}</button>`);
  }

  return `
    <section class="cartao">
      <h2>Recursos de classe e raça <small>${itens ? ficha.recursos.filter((r) => !ehUsoDeCaracteristica(r)).length : ''}</small>${adicionar('data-acao="adicionar" data-lista="recursos"', 'recurso')}</h2>
      ${ordenavel('recursos', itens ? `<ul class="lista">${itens}</ul>` : vazio(sugestoes.length ? 'Nenhum recurso ainda. Use as sugestões da sua classe ou crie um.' : 'Nenhum recurso ainda.', sugestoes.length ? '' : botaoVazio('data-acao="adicionar" data-lista="recursos"', 'Adicionar recurso')))}
      ${sugestoes.length ? `<div class="sub-titulo"><h3>Sugestões da sua classe e raça</h3></div><div class="tags">${sugestoes.join('')}</div>` : ''}
    </section>${cartaoUsosCaracteristicas()}`;
}

/** Usos das características próprias (talentos, traços de raça, condições...), separados dos recursos de classe. */
function cartaoUsosCaracteristicas() {
  const linhas = ficha.recursos.map((r, i) => ({ r, i })).filter(({ r }) => ehUsoDeCaracteristica(r) && maxRecurso(r) > 0).map(({ r, i }) => {
    return linha({
      chave: `recurso-${r.uid}`, nome: esc(r.nome || 'Característica'), digitado: Boolean(r.nome), apoio: apoioRecurso(r), acoes: botaoGastar(r, i),
      corpo: `<div class="recurso-uso">${controleRecurso(r, i)}</div><p class="dica">O máximo e a recarga ficam na característica, na aba Características.</p>`,
    });
  }).join('');
  return linhas ? `
    <section class="cartao">
      <h2>Usos das características</h2>
      <ul class="lista">${linhas}</ul>
    </section>` : '';
}

/** Fonte de Magia do feiticeiro: troca espaços de magia por pontos de feitiçaria e vice-versa. */
export function cartaoFonteMagia() {
  const feiticeiro = ficha.classes.find((c) => c.classe === 'feiticeiro' && (Number(c.nivel) || 0) >= 2);
  if (!feiticeiro) return '';
  const r = ficha.recursos.find((x) => x.preset === 'pontos-feiticaria');
  if (!r) {
    return `
      <section class="cartao">
        <h2>Fonte de Magia</h2>
        <p class="dica">Adicione o contador de pontos de feitiçaria para trocar pontos e espaços de magia.</p>
        <button class="botao largo" data-acao="adicionar-recurso" data-preset="pontos-feiticaria" data-classe="${feiticeiro.uid}">+ Pontos de feitiçaria</button>
      </section>`;
  }
  const i = ficha.recursos.indexOf(r);
  const max = maxRecurso(r);
  const pontos = max - Math.min(Math.max(0, r.usados), max);
  const converter = Array.from({ length: 9 }, (_, n) => n)
    .filter((n) => calc.espaco(n) - Math.min(ficha.magia.espacos[n].usados, calc.espaco(n)) > 0)
    .map((n) => `<button class="botao pequeno" data-acao="fonte-converter" data-nivel="${n}" ${pontos >= max ? 'disabled' : ''}>${n + 1}º → +${n + 1}</button>`)
    .join('');
  const criar = FONTE_CRIAR.filter((f) => (Number(feiticeiro.nivel) || 0) >= f.nivelMin)
    .map((f) => `<button class="botao pequeno" data-acao="fonte-criar" data-nivel="${f.circulo - 1}" ${pontos < f.custo ? 'disabled' : ''}>${f.custo} → ${f.circulo}º</button>`)
    .join('');
  return `
    <section class="cartao">
      <h2>Fonte de Magia <small><b>${pontos}</b> de ${max} pontos</small></h2>
      <div class="recurso-uso">${controleRecurso(r, i)}</div>
      <h3>Gastar espaço e ganhar pontos</h3>
      <div class="botoes-fonte">${converter || '<small class="dica">Sem espaços livres.</small>'}</div>
      <h3>Gastar pontos e criar espaço</h3>
      <div class="botoes-fonte">${criar}</div>
      <p class="dica abaixo">Espaços criados somem no descanso longo.</p>
    </section>`;
}

// ---------- ações ----------

registrar('recurso', (alvo) => {
  const r = ficha.recursos[Number(alvo.dataset.i)];
  const k = Number(alvo.dataset.k);
  const usados = Math.min(Math.max(0, r.usados), maxRecurso(r));
  r.usados = k < usados ? k : k + 1;
  salvarAgora(ficha);
  desenhar();
});

registrar('recurso-delta', (alvo) => {
  const r = ficha.recursos[Number(alvo.dataset.i)];
  const max = maxRecurso(r);
  const usados = Math.min(Math.max(0, r.usados), max);
  r.usados = Math.min(max, Math.max(0, usados - Number(alvo.dataset.delta)));
  salvarAgora(ficha);
  desenhar();
});

registrar('adicionar-recurso', (alvo) => {
  const p = presetDe(alvo.dataset.preset);
  const c = classePorUid(alvo.dataset.classe);
  if (!p || (!c && !p.raca)) return;
  ficha.recursos.push({
    uid: novoUid(), nome: p.nome, preset: p.id, classeUid: c?.uid || '',
    max: p.max(c, (atr) => get('mod', atr)), usados: 0, recarga: 'auto', descricao: p.descricao || '',
  });
  salvarAgora(ficha);
  desenhar();
  destacar($(`[data-chave="recurso-${ficha.recursos.at(-1).uid}"]`)?.closest('li'));
  toast(`${p.nome} adicionado`, 'sucesso');
});

registrar('fonte-converter', (alvo) => {
  const n = Number(alvo.dataset.nivel);
  const r = ficha.recursos.find((x) => x.preset === 'pontos-feiticaria');
  const e = ficha.magia.espacos[n];
  if (!r || Math.min(e.usados, calc.espaco(n)) >= calc.espaco(n)) return;
  const max = maxRecurso(r);
  const usados = Math.min(Math.max(0, r.usados), max);
  const ganho = Math.min(n + 1, usados);
  if (!ganho) return toast('Pontos de feitiçaria já estão no máximo', 'aviso');
  e.usados = Math.min(e.usados, calc.espaco(n)) + 1;
  r.usados = usados - ganho;
  toast(`Espaço de ${n + 1}º gasto: +${ganho} ponto${ganho > 1 ? 's' : ''}${ganho < n + 1 ? ' (chegou ao máximo)' : ''}`, 'sucesso');
  salvarAgora(ficha);
  desenhar();
});

registrar('fonte-criar', (alvo) => {
  const n = Number(alvo.dataset.nivel);
  const f = FONTE_CRIAR.find((x) => x.circulo === n + 1);
  const r = ficha.recursos.find((x) => x.preset === 'pontos-feiticaria');
  if (!f || !r) return;
  const max = maxRecurso(r);
  const usados = Math.min(Math.max(0, r.usados), max);
  if (max - usados < f.custo) return toast(`Precisa de ${f.custo} pontos`, 'aviso');
  r.usados = usados + f.custo;
  const e = ficha.magia.espacos[n];
  const gastos = Math.min(e.usados, calc.espaco(n));
  if (gastos > 0) e.usados = gastos - 1;
  else ficha.magia.extras[n] += 1;
  toast(`Espaço de ${n + 1}º criado (−${f.custo} pontos)`, 'sucesso');
  salvarAgora(ficha);
  desenhar();
});
