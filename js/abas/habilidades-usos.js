// Usos por descanso das habilidades: ligam a habilidade a um recurso (o mesmo da aba Combate) e abrem a janela de detalhes.
import { ic } from '../icones.js';
import { toast } from '../interface.js';
import { novoUid } from '../regras.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { get, classePorUid, presetDe, presetAtivo, maxRecurso, maximoAutomatico, recargaDe, recursoIlimitado } from '../nucleo/calculos.js';
import { campo, selecao } from '../nucleo/campos.js';
import { controleRecurso, apoioRecurso, botaoGastar, TEXTO_RECARGA } from '../combate/recursos.js';
import { RECURSOS_RACA } from '../dados/opcoes.js';
import { TIPOS_HAB, RECARGAS_HAB, infoHabilidade } from '../nucleo/habilidades.js';

/** Habilidades que já têm recurso pronto (usos e máximo pelo nível): nome → ids dos recursos. */
export const PRESET_POR_HAB = {
  'Fúria': ['furia'], 'Inspiração de Bardo': ['inspiracao-bardo'], 'Forma Selvagem': ['forma-selvagem'],
  'Canalizar Divindade': ['canalizar-clerigo', 'canalizar-paladino'], 'Retomar o Fôlego': ['retomar-folego'],
  'Surto de Ação': ['surto-acao'], 'Indomável': ['indomavel'], 'Ki': ['ki'], 'Recuperação Arcana': ['recuperacao-arcana'],
  'Cura pelas Mãos': ['cura-maos'], 'Sentido Divino': ['sentido-divino'], 'Fonte de Magia': ['pontos-feiticaria'],
  'Arma de Sopro': ['arma-sopro'], 'Resistência Implacável': ['resistencia-implacavel'],
};
const nomeBase = (n) => String(n).replace(/\s*\(.*\)\s*$/, '').replace(/^(Canalizar Divindade):.*/, '$1').trim();
const RECARGA_PADRAO = { c: 'curto', l: 'longo', cl: 'curto' };

/** O preset do recurso desta habilidade para a classe (ou raça) dona dela, se houver. */
export function presetDaHab(nome, classeUid) {
  const c = classePorUid(classeUid);
  const daRaca = !classeUid && RECURSOS_RACA.find((p) => p.proprio && p.raca === ficha.racaId && p.nome === nome);
  if (daRaca) return daRaca;
  return (PRESET_POR_HAB[nomeBase(nome)] || []).map(presetDe)
    .find((p) => p && (p.raca ? !classeUid && p.raca === ficha.racaId : c && p.classe === c.classe));
}

/** Posição do recurso ligado a esta habilidade em ficha.recursos, ou -1. */
export function recursoDaHab(chave, nome, classeUid) {
  const p = presetDaHab(nome, classeUid);
  return ficha.recursos.findIndex((r) => (p ? r.preset === p.id && (p.raca || r.classeUid === classeUid) : r.hab === chave));
}

const dadosHab = (chave, nome, nivel, contexto, classeUid) =>
  `data-chave="${esc(chave)}" data-nome="${esc(nome)}" data-nivel="${nivel ?? ''}" data-ctx="${esc(contexto)}" data-classe="${esc(classeUid || '')}"`;

export function botaoLivro(chave, nome, nivel, contexto, classeUid) {
  return `<button type="button" class="icone livro" data-acao="info-hab" ${dadosHab(chave, nome, nivel, contexto, classeUid)} aria-label="Ver ${esc(nome)}">${ic('livro')}</button>`;
}

/** Quadradinhos de usos da habilidade, ou o botão para começar a controlar os usos. '' se ela não tem recarga. */
export function usosHab(chave, nome, nivel, contexto, classeUid, sempre = false) {
  const info = infoHabilidade(nome);
  const i = recursoDaHab(chave, nome, classeUid);
  if (i < 0) {
    if (!sempre && !info.recarga && !presetDaHab(nome, classeUid)) return '';
    if (sempre && !String(nome).trim()) return ''; // característica sem nome: nada para controlar ainda
    return `<button type="button" class="botao pequeno" data-acao="hab-usos" ${dadosHab(chave, nome, nivel, contexto, classeUid)}>Controlar usos</button>`;
  }
  const r = ficha.recursos[i];
  if (sempre && nome.trim() && r.nome !== nome) r.nome = nome; // o recurso acompanha o nome da característica
  if (!maxRecurso(r) && !recursoIlimitado(r)) return ''; // sem usos: não mostra nada (o máximo se ajusta no detalhe)
  return `
    <div class="recurso-uso">
      ${controleRecurso(r, i)}
      <small class="restam">${apoioRecurso(r)}</small>
    </div>`;
}

/** Na linha: quantos usos restam e o botão que gasta um. */
export function usoNaLinha(chave, nome, classeUid) {
  const i = recursoDaHab(chave, nome, classeUid);
  const r = ficha.recursos[i];
  return r && (maxRecurso(r) || recursoIlimitado(r)) ? { apoio: apoioRecurso(r), acao: botaoGastar(r, i) } : { apoio: '', acao: '' };
}

/** Campos de máximo e recarga do recurso ligado (no detalhe da linha). */
export function ajusteUsosHab(chave, nome, classeUid) {
  const i = recursoDaHab(chave, nome, classeUid);
  if (i < 0) return '';
  const r = ficha.recursos[i];
  const preset = Boolean(presetAtivo(r));
  const auto = maximoAutomatico(r);
  const opcoes = [...(preset ? [['auto', 'Automática']] : []), ['curto', 'Descanso curto'], ['longo', 'Descanso longo'], ['nenhum', 'Sem recarga']];
  return `
    <div class="grade-2">
      ${auto ? '' : campo(`recursos.${i}.max`, { rotulo: 'Usos máximos', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
      ${selecao(`recursos.${i}.recarga`, opcoes, { rotulo: 'Recupera no', rerender: true })}
    </div>
    ${auto ? '<p class="dica">O máximo segue o nível. Para outro valor, toque no máximo do recurso, na aba Combate.</p>' : ''}`;
}

registrar('hab-usos', (alvo) => {
  const { chave, nome, classe } = alvo.dataset;
  const p = presetDaHab(nome, classe);
  const c = classePorUid(classe);
  if (p) {
    ficha.recursos.push({
      uid: novoUid(), nome: p.nome, preset: p.id, classeUid: c?.uid || '', hab: chave,
      max: p.max(c, (atr) => get('mod', atr)), usados: 0, recarga: 'auto', descricao: p.descricao || '',
    });
  } else {
    const { recarga, usos } = infoHabilidade(nome);
    ficha.recursos.push({
      uid: novoUid(), nome, preset: '', classeUid: usos ? c?.uid || '' : '', hab: chave, max: 1, usados: 0,
      recarga: RECARGA_PADRAO[recarga] || 'longo', descricao: '', ...(usos ? { usos } : {}),
    });
  }
  salvarAgora(ficha);
  desenhar();
  toast(`Usos de ${nome} adicionados`, 'sucesso');
});

registrar('info-hab', (alvo) => {
  const { chave, nome, nivel, ctx } = alvo.dataset;
  const info = infoHabilidade(nome);
  const nota = ficha.notasCarac[chave] || '';
  const dlg = $('#info-magia');
  $('#im-titulo').textContent = nome;
  const meta = [['Tipo', TIPOS_HAB[info.tipo]], ['Recarga', RECARGAS_HAB[info.recarga]], ['Origem', ctx], ['Nível', nivel]].filter(([, v]) => v);
  $('#im-meta').innerHTML = `<dl class="im-dados">${meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    ${nota.trim() ? `<p class="im-notas"><b>Suas notas:</b> ${esc(nota.trim())}</p>` : ''}`;
  $('#im-acoes').innerHTML = info.proprio ? '' : `<a class="botao" href="https://www.google.com/search?q=${encodeURIComponent(`${nome} ${ctx} D&D 5e`)}" target="_blank" rel="noopener">Buscar descrição ↗</a>`;
  if (info.proprio) $('#im-texto').innerHTML = info.resumo ? `<p class="texto-livre">${esc(info.resumo)}</p>` : '<p class="dica">Sem descrição.</p>';
  else $('#im-texto').innerHTML = info.resumo
    ? `<p>${esc(info.resumo)}</p><p class="dica im-fonte">Resumo curto escrito para o app; confira o texto completo no livro.</p>`
    : '<p class="dica">Sem resumo no app. Use o botão de busca ou escreva sua anotação na aba Características.</p>';
  if (!dlg.open) dlg.showModal();
});

/** "Suas características e talentos": livro de detalhes com a descrição digitada. */
registrar('info-carac', (alvo) => {
  const x = ficha.caracteristicas[Number(alvo.dataset.i)];
  if (!x) return;
  const i = recursoDaHab(x.uid, x.nome, '');
  const r = i >= 0 ? ficha.recursos[i] : null;
  const meta = [['Tipo', TIPOS_HAB[x.tipo] || TIPOS_HAB.P], ['Origem', x.origem], ['Usos', r ? `${maxRecurso(r)} (${TEXTO_RECARGA[recargaDe(r)]})` : '']].filter(([, v]) => v);
  const dlg = $('#info-magia');
  $('#im-titulo').textContent = x.nome || 'Característica';
  $('#im-meta').innerHTML = `<dl class="im-dados">${meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  $('#im-acoes').innerHTML = x.nome
    ? `<a class="botao" href="https://www.google.com/search?q=${encodeURIComponent(`${x.nome} D&D 5e`)}" target="_blank" rel="noopener">Buscar descrição ↗</a>` : '';
  $('#im-texto').innerHTML = x.descricao?.trim()
    ? `<p style="white-space:pre-line">${esc(x.descricao.trim())}</p>`
    : '<p class="dica">Sem descrição. Escreva o que ela faz na aba Características.</p>';
  if (!dlg.open) dlg.showModal();
});
