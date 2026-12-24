// A lista de criaturas da janela de adicionar (SRD e próprias), filtrada pela busca.
import { esc, semAcento, M } from './estado.js';
import { itemLigado } from '../nucleo/fontes.js';
import { seloProprio } from '../proprio/marcas.js';
import { fracao } from './folha.js';

export function listaMonstros() {
  const termo = semAcento(M.folha.busca || '').trim();
  const achados = (M.monstros || []).filter((m) => itemLigado(m)).filter((m) => !termo || semAcento(m.nome).includes(termo) || semAcento(m.en).includes(termo));
  if (!M.monstros) return '<p class="dica">Carregando monstros…</p>';
  if (!achados.length) return '<p class="dica">Nenhuma criatura com esse nome. Crie um monstro seu ou use "Criatura à mão", para um NPC rápido.</p>';
  return `<ul class="lista-magias">${achados.slice(0, 60).map((m) => `
    <li class="sel-item">
      <div class="sel-texto"><b>${esc(m.nome)}${m.proprio ? ` ${seloProprio()}` : ''}</b><small>${m.ficha ? 'Ficha' : `ND ${fracao(m.nd)}`} · CA ${m.ca} · PV ${m.pv}${m.dv ? ` (${esc(m.dv)})` : ''} · ${esc(m.tipo)}</small>
        <button type="button" class="link" data-m="ver-criatura" data-id="${m.id}" aria-label="Ver a ficha de ${esc(m.nome)}">Ver ficha</button></div>
      <button type="button" class="botao destaque" data-m="pegar-monstro" data-id="${m.id}" aria-label="Adicionar ${esc(m.nome)}">+</button>
    </li>`).join('')}</ul>${achados.length > 60 ? `<p class="dica">Mais ${achados.length - 60}: escreva mais do nome.</p>` : ''}`;
}
