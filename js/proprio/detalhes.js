// Um conteúdo próprio para ler: resumo de uma linha (listas) e o texto inteiro (antes de importar).
import { ATRIBUTOS, classePorId, comSinal } from '../regras.js';
import { textoND } from '../dados/xp-nd.js';
import { esc, nomeAtr } from '../nucleo/utilidades.js';
import { TIPOS_HAB } from '../nucleo/habilidades.js';
import { htmlCriatura } from '../mestre/ficha-criatura.js';
import { categoriaPorId } from './formato.js';
import { itemDaMochila } from './uso.js';

const bonusRaca = (x) => [
  ...ATRIBUTOS.filter((a) => x.bonus[a.id]).map((a) => `${comSinal(x.bonus[a.id])} ${a.sigla}`),
  x.escolha ? `+1 em ${x.escolha} à escolha` : '',
].filter(Boolean).join(', ');
const nivelMagia = (x) => (x.nivel ? `${x.nivel}º nível` : 'Truque');

/** Resumo de uma linha: "Magia · 3º nível · Evocação". */
export function resumoConteudo(x) {
  const p = {
    raca: () => [bonusRaca(x), x.tracos.length ? `${x.tracos.length} traço${x.tracos.length > 1 ? 's' : ''}` : ''],
    magia: () => [nivelMagia(x), x.escola, x.ataque.modo && x.ataque.dano ? `${x.ataque.dano} ${x.ataque.tipo}`.trim() : ''],
    item: () => [x.tipo, x.raridade, x.sintonia ? 'sintonização' : ''],
    monstro: () => [`ND ${textoND(x.nd)}`, x.tipo, `CA ${x.ca}`, `${x.pv} PV`],
  }[x.categoria]();
  return [categoriaPorId(x.categoria).nome, ...p].filter(Boolean).join(' · ');
}

const paragrafos = (t) => t.trim().split(/\n+/).filter(Boolean).map((l) => `<p>${esc(l)}</p>`).join('');
const dados = (pares) => `<dl class="im-dados">${pares.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;

const TEXTOS = {
  raca: (x) => `${dados([['Atributos', bonusRaca(x)], ['Tamanho', x.tamanho], ['Deslocamento', x.desloc], ['Idiomas', x.idiomas]])}
    <div class="im-texto">${paragrafos(x.descricao)}
      ${x.tracos.map((t) => `<p><b>${esc(t.n || 'Traço')}${t.usos ? ` (${t.usos} por descanso ${t.recarga})` : ''}.</b> ${t.tipo !== 'P' ? `${TIPOS_HAB[t.tipo]}. ` : ''}${esc(t.d)}</p>`).join('')}</div>`,
  magia: (x) => `${dados([['Tempo', x.tempo], ['Alcance', x.alcance], ['Componentes', x.comp], ['Duração', x.duracao],
    ['Marcas', [x.conc ? 'Concentração' : '', x.ritual ? 'Ritual' : ''].filter(Boolean).join(', ')],
    ['Classes', x.classes.map((c) => classePorId(c)?.nome).filter(Boolean).join(', ')],
    ['Dano', x.ataque.modo && x.ataque.dano ? `${x.ataque.dano} ${x.ataque.tipo}${x.ataque.modo === 'resist' ? `, resistência de ${nomeAtr(x.ataque.resist)}` : ''}` : '']])}
    <div class="im-texto">${paragrafos(x.descricao)}${x.superior.trim() ? `<h4>Em níveis superiores</h4>${paragrafos(x.superior)}` : ''}</div>`,
  item: (x) => {
    const b = x.bonus;
    const soma = [b.ca ? `CA ${comSinal(b.ca)}` : '', b.desloc ? `deslocamento ${comSinal(b.desloc)} m` : '', b.ataque ? `ataque ${b.ataque}` : '', b.dano ? `dano ${b.dano}` : '', b.resist ? `resistências ${b.resist}` : '', b.ataqueMagia ? `ataque mágico ${comSinal(b.ataqueMagia)}` : '', b.cdMagia ? `CD de magia ${comSinal(b.cdMagia)}` : ''].filter(Boolean).join(', ');
    return `${dados([['Bônus', soma], ['Sintonização', x.sintonia ? 'Exige' : ''], ['Peso', x.peso ? `${String(x.peso).replace('.', ',')} kg` : '']])}
      <div class="im-texto">${paragrafos(itemDaMochila(x).descricao)}</div>`;
  },
  monstro: htmlCriatura,
};
/** O conteúdo inteiro, só para ler. */
export const htmlConteudo = (x) => TEXTOS[x.categoria](x);
