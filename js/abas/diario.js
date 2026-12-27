// Aba Diário: campanha, anotações gerais, missões, sessões e NPCs (com busca).
import { novoUid } from '../regras.js';
import { ficha } from '../nucleo/estado.js';
import { $$, esc } from '../nucleo/utilidades.js';
import { campo, selecao, texto } from '../nucleo/campos.js';
import { linha, juntar, maisCampos, fimDetalhe, excluirDaLista, adicionar, vazio, botaoVazio } from '../nucleo/linha.js';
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

const digitado = (t) => (t ? `<span data-sem-traducao>${esc(t)}</span>` : '');
let buscaNPC = ''; // o filtro continua ligado quando a tela é redesenhada

export function abaDiario() {
  const d = ficha.diario;
  if (d.npcs.length <= 5) buscaNPC = '';

  // Sessões: a mais recente primeiro.
  const sessoes = d.sessoes.map((s, i) => ({ s, i })).reverse().map(({ s, i }) => linha({
    chave: `sessao-${s.uid}`, nome: esc(s.titulo.trim() || `Sessão ${i + 1}`), digitado: Boolean(s.titulo.trim()),
    apoio: juntar(s.titulo.trim() ? `Sessão ${i + 1}` : '', dataCurta(s.data), digitado(s.resumo.trim().slice(0, 80))),
    corpo: `
      <div class="grade-2">
        ${campo(`diario.sessoes.${i}.titulo`, { rotulo: 'Título', placeholder: 'Ex.: A emboscada na estrada', classe: 'largo', rerender: true })}
        ${campo(`diario.sessoes.${i}.data`, { rotulo: 'Data', tipo: 'date', rerender: true })}
      </div>
      ${texto(`diario.sessoes.${i}.resumo`, 'O que aconteceu', 6)}
      ${texto(`diario.sessoes.${i}.loot`, 'Tesouros, XP e itens ganhos', 2)}
      ${fimDetalhe('', excluirDaLista('diario.sessoes', i, 'Excluir sessão'))}`,
  })).join('');

  // Missões: abertas no topo, concluídas recolhidas embaixo.
  const missao = (m, i) => linha({
    chave: `missao-${m.uid}`, classe: m.feita ? 'feita' : '', nome: esc(m.titulo.trim() || 'Missão sem nome'), digitado: Boolean(m.titulo.trim()),
    apoio: digitado(m.quem.trim() || m.notas.trim().slice(0, 80)),
    acoes: `<label class="marcador prep"><input type="checkbox" data-campo="diario.missoes.${i}.feita" data-tipo="bool" data-rerender aria-label="Missão concluída: ${esc(m.titulo.trim() || 'sem nome')}" ${m.feita ? 'checked' : ''}><small>Feita</small></label>`,
    corpo: `
      ${campo(`diario.missoes.${i}.titulo`, { rotulo: 'Missão', placeholder: 'Ex.: Resgatar o ferreiro', rerender: true })}
      ${campo(`diario.missoes.${i}.quem`, { rotulo: 'Quem pediu / recompensa', placeholder: 'Ex.: Prefeita Lia, 50 po', rerender: true })}
      ${texto(`diario.missoes.${i}.notas`, 'Pistas e próximos passos', 3)}
      ${fimDetalhe('', excluirDaLista('diario.missoes', i, 'Excluir missão'))}`,
  });
  const abertas = d.missoes.map((m, i) => (m.feita ? '' : missao(m, i))).join('');
  const feitas = d.missoes.map((m, i) => (m.feita ? missao(m, i) : '')).join('');
  const nFeitas = d.missoes.filter((m) => m.feita).length;

  // NPCs em ordem alfabética, com busca.
  const npcs = d.npcs.map((n, i) => ({ n, i }))
    .sort((a, b) => a.n.nome.localeCompare(b.n.nome, 'pt-BR'))
    .map(({ n, i }) => {
      const busca = `${n.nome} ${n.papel} ${n.local} ${n.notas}`.toLowerCase();
      return linha({
        chave: `npc-${n.uid}`, classe: 'npc', atributos: `data-busca="${esc(busca)}" ${buscaNPC && !busca.includes(buscaNPC) ? 'hidden' : ''}`,
        nome: esc(n.nome.trim() || 'NPC sem nome'), digitado: Boolean(n.nome.trim()),
        apoio: juntar(n.atitude ? `<span class="selo ponto atitude ${n.atitude}">${esc(ATITUDES.find(([v]) => v === n.atitude)?.[1] || '')}</span>` : '', digitado(n.papel.trim()), digitado(n.local.trim())),
        corpo: `
          <div class="grade-2">
            ${campo(`diario.npcs.${i}.nome`, { rotulo: 'Nome', classe: 'largo', rerender: true })}
            ${selecao(`diario.npcs.${i}.atitude`, ATITUDES, { rotulo: 'Atitude', rerender: true })}
          </div>
          <div class="grade-2">
            ${campo(`diario.npcs.${i}.papel`, { rotulo: 'Quem é', placeholder: 'Ex.: Taverneiro', rerender: true })}
            ${campo(`diario.npcs.${i}.local`, { rotulo: 'Onde encontrar', placeholder: 'Ex.: Vila Pedra-Funda', rerender: true })}
          </div>
          ${texto(`diario.npcs.${i}.notas`, 'O que sabemos', 3)}
          ${fimDetalhe('', excluirDaLista('diario.npcs', i, 'Excluir NPC'))}`,
      });
    }).join('');
  const novo = (lista) => `data-acao="adicionar" data-lista="diario.${lista}"`;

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
      <h2>Missões abertas <small>${d.missoes.length - nFeitas}</small>${adicionar(novo('missoes'), 'missão')}</h2>
      ${abertas ? `<ul class="lista">${abertas}</ul>` : vazio('Nenhuma missão aberta.', botaoVazio(novo('missoes'), 'Adicionar missão'))}
      ${nFeitas ? `<div class="depois-da-lista">${maisCampos('missoes-feitas', `Concluídas (${nFeitas})`, `<ul class="lista">${feitas}</ul>`)}</div>` : ''}
    </section>
    <section class="cartao">
      <h2>Sessões <small>${d.sessoes.length}</small>${adicionar(novo('sessoes'), 'sessão')}</h2>
      ${sessoes ? `<ul class="lista">${sessoes}</ul>` : vazio('Anote aqui o resumo de cada sessão de jogo.', botaoVazio(novo('sessoes'), 'Adicionar sessão'))}
    </section>
    <section class="cartao">
      <h2>NPCs conhecidos <small>${d.npcs.length}</small>${adicionar(novo('npcs'), 'NPC')}</h2>
      ${d.npcs.length > 5 ? `<input type="search" id="busca-npc" class="busca" value="${esc(buscaNPC)}" placeholder="Buscar NPC por nome, lugar ou nota" autocomplete="off">` : ''}
      ${npcs ? `<ul class="lista" id="lista-npcs">${npcs}</ul>` : vazio('Ninguém anotado ainda.', botaoVazio(novo('npcs'), 'Adicionar NPC'))}
    </section>
    ${cartaoTempoLivre()}
    ${cartaoTreinamento()}`;
}

function filtrarNPCs(termo) {
  buscaNPC = termo.trim().toLowerCase();
  for (const li of $$('#lista-npcs .npc')) li.hidden = Boolean(buscaNPC) && !li.dataset.busca.includes(buscaNPC);
}

document.addEventListener('input', (ev) => {
  if (ev.target.id === 'busca-npc') filtrarNPCs(ev.target.value);
});
