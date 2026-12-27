// Aba Diário: campanha, anotações gerais, missões, sessões e NPCs (com busca).
import { novoUid } from '../regras.js';
import { ficha } from '../nucleo/estado.js';
import { $$, esc } from '../nucleo/utilidades.js';
import { campo, selecao, texto } from '../nucleo/campos.js';
import { registrarNovoItem } from '../ui/listas.js';
import { cartaoTempoLivre, cartaoTreinamento } from './tempo-livre.js';
import { cartaoLinks } from './diario-links.js';

const ATITUDES = [['', 'Não sei'], ['aliado', 'Aliado'], ['neutro', 'Neutro'], ['hostil', 'Hostil']];

export const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
registrarNovoItem('diario.sessoes', () => ({ uid: novoUid(), titulo: '', data: hojeISO(), resumo: '', loot: '' }));
registrarNovoItem('diario.missoes', () => ({ uid: novoUid(), titulo: '', quem: '', notas: '', feita: false }));
registrarNovoItem('diario.npcs', () => ({ uid: novoUid(), nome: '', papel: '', local: '', atitude: '', notas: '' }));

export function dataCurta(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

export function abaDiario() {
  const d = ficha.diario;

  // Sessões: a mais recente primeiro.
  const sessoes = d.sessoes.map((s, i) => ({ s, i })).reverse().map(({ s, i }) => `
    <li class="diario-item">
      <details data-chave="sessao-${s.uid}">
        <summary>
          <b>Sessão ${i + 1}</b>${s.data ? ` <small>${dataCurta(s.data)}</small>` : ''}
          <span class="diario-resumo">${esc(s.titulo.trim() || (s.resumo.trim() ? s.resumo.trim().slice(0, 60) : 'Sem título'))}</span>
        </summary>
        <div class="diario-corpo">
          <div class="grade-2">
            ${campo(`diario.sessoes.${i}.titulo`, { rotulo: 'Título', placeholder: 'Ex.: A emboscada na estrada', classe: 'largo', rerender: true })}
            ${campo(`diario.sessoes.${i}.data`, { rotulo: 'Data', tipo: 'date', rerender: true })}
          </div>
          ${texto(`diario.sessoes.${i}.resumo`, 'O que aconteceu', 6)}
          ${texto(`diario.sessoes.${i}.loot`, 'Tesouros, XP e itens ganhos', 2)}
          <button class="link perigo" data-acao="remover" data-lista="diario.sessoes" data-i="${i}">Excluir sessão</button>
        </div>
      </details>
    </li>`).join('');

  // Missões: abertas no topo, concluídas recolhidas embaixo.
  const missao = (m, i) => `
    <li class="diario-item${m.feita ? ' feita' : ''}">
      <label class="marcador diario-check" title="${m.feita ? 'Reabrir missão' : 'Marcar como concluída'}">
        <input type="checkbox" data-campo="diario.missoes.${i}.feita" data-tipo="bool" data-rerender ${m.feita ? 'checked' : ''}>
        <span class="so-leitor">Concluída</span>
      </label>
      <details data-chave="missao-${m.uid}">
        <summary>
          <span class="diario-resumo">${esc(m.titulo.trim() || 'Missão sem nome')}</span>
          ${m.quem.trim() ? `<small>${esc(m.quem.trim())}</small>` : ''}
        </summary>
        <div class="diario-corpo">
          ${campo(`diario.missoes.${i}.titulo`, { rotulo: 'Missão', placeholder: 'Ex.: Resgatar o ferreiro', rerender: true })}
          ${campo(`diario.missoes.${i}.quem`, { rotulo: 'Quem pediu / recompensa', placeholder: 'Ex.: Prefeita Lia, 50 po', rerender: true })}
          ${texto(`diario.missoes.${i}.notas`, 'Pistas e próximos passos', 3)}
          <button class="link perigo" data-acao="remover" data-lista="diario.missoes" data-i="${i}">Excluir missão</button>
        </div>
      </details>
    </li>`;
  const abertas = d.missoes.map((m, i) => (m.feita ? '' : missao(m, i))).join('');
  const feitas = d.missoes.map((m, i) => (m.feita ? missao(m, i) : '')).join('');
  const nFeitas = d.missoes.filter((m) => m.feita).length;

  // NPCs em ordem alfabética, com busca.
  const npcs = d.npcs.map((n, i) => ({ n, i }))
    .sort((a, b) => a.n.nome.localeCompare(b.n.nome, 'pt-BR'))
    .map(({ n, i }) => `
    <li class="diario-item npc" data-busca="${esc(`${n.nome} ${n.papel} ${n.local} ${n.notas}`.toLowerCase())}">
      <details data-chave="npc-${n.uid}">
        <summary>
          <span class="diario-resumo">${esc(n.nome.trim() || 'Sem nome')}</span>
          ${n.papel.trim() ? `<small>${esc(n.papel.trim())}</small>` : ''}
          ${n.atitude ? `<span class="selo ponto atitude ${n.atitude}">${esc(ATITUDES.find(([v]) => v === n.atitude)?.[1] || '')}</span>` : ''}
        </summary>
        <div class="diario-corpo">
          <div class="grade-2">
            ${campo(`diario.npcs.${i}.nome`, { rotulo: 'Nome', classe: 'largo', rerender: true })}
            ${selecao(`diario.npcs.${i}.atitude`, ATITUDES, { rotulo: 'Atitude', rerender: true })}
          </div>
          <div class="grade-2">
            ${campo(`diario.npcs.${i}.papel`, { rotulo: 'Quem é', placeholder: 'Ex.: Taverneiro', rerender: true })}
            ${campo(`diario.npcs.${i}.local`, { rotulo: 'Onde encontrar', placeholder: 'Ex.: Vila Pedra-Funda', rerender: true })}
          </div>
          ${texto(`diario.npcs.${i}.notas`, 'O que sabemos', 3)}
          <button class="link perigo" data-acao="remover" data-lista="diario.npcs" data-i="${i}">Excluir NPC</button>
        </div>
      </details>
    </li>`).join('');

  return `
    <section class="cartao">
      <h2>Campanha</h2>
      <div class="grade-2">
        ${campo('diario.campanha', { rotulo: 'Nome da campanha', placeholder: 'Ex.: A Mina Perdida', classe: 'largo' })}
        ${campo('diario.mestre', { rotulo: 'Mestre', placeholder: 'Quem mestra' })}
      </div>
    </section>
    <section class="cartao">
      <h2>Anotações gerais</h2>
      ${texto('notas', '<span class="so-leitor">Anotações gerais</span>', 6)}
    </section>
    ${cartaoLinks()}
    <section class="cartao">
      <h2>Missões abertas <small>${d.missoes.length - nFeitas}</small></h2>
      <ul class="diario-lista">${abertas || '<li class="vazio">Nenhuma missão aberta.</li>'}</ul>
      <button class="botao largo" data-acao="adicionar" data-lista="diario.missoes">+ Nova missão</button>
      ${nFeitas ? `<details class="diario-feitas" data-chave="missoes-feitas"><summary>Concluídas (${nFeitas})</summary><ul class="diario-lista">${feitas}</ul></details>` : ''}
    </section>
    <section class="cartao">
      <h2>Sessões <small>${d.sessoes.length}</small></h2>
      <button class="botao largo destaque" data-acao="adicionar" data-lista="diario.sessoes">+ Nova sessão</button>
      <ul class="diario-lista">${sessoes || '<li class="vazio">Anote aqui o resumo de cada sessão de jogo.</li>'}</ul>
    </section>
    <section class="cartao">
      <h2>NPCs conhecidos <small>${d.npcs.length}</small></h2>
      ${d.npcs.length > 5 ? '<input type="search" id="busca-npc" class="busca" placeholder="Buscar NPC por nome, lugar ou nota" autocomplete="off">' : ''}
      <ul class="diario-lista" id="lista-npcs">${npcs || '<li class="vazio">Ninguém anotado ainda.</li>'}</ul>
      <button class="botao largo" data-acao="adicionar" data-lista="diario.npcs">+ Novo NPC</button>
    </section>
    ${cartaoTempoLivre()}
    ${cartaoTreinamento()}`;
}

function filtrarNPCs(termo) {
  const t = termo.trim().toLowerCase();
  for (const li of $$('#lista-npcs .npc')) li.hidden = Boolean(t) && !li.dataset.busca.includes(t);
}

document.addEventListener('input', (ev) => {
  if (ev.target.id === 'busca-npc') filtrarNPCs(ev.target.value);
});
