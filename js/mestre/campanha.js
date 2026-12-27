// Campanha: entrar e sair do modo mestre, aba Campanha, lista de campanhas, backup e exclusão.

import { contaAtiva } from '../nuvem/conta.js';
import { toast, confirmar, destacar } from '../interface.js';
import { ic } from '../icones.js';
import { $, esc, novoId, M, acao, editor, desenhos } from './estado.js';
import { CH_ATUAL, CH_MODO, normalizarCamp, gravarCamp, apagarCamp, salvarCamp, lerCamp, listarCampanhas, criarCampanha } from './dados.js';
import { nivelMedio } from './encontros.js';
import { emprestar } from '../proprio/catalogo.js';
import { abaAjustesMestre } from '../abas/ajustes.js';
import { cartaoCreditos } from '../abas/ajuda.js';
import { guiaHTML } from '../guia.js';
import { guardarTexto, textoDaImagem } from '../mapa/imagem.js';
import { soltarImagem, textoDaConta } from './conta.js';
import { cenasDe, imagensDe } from './cenas-regras.js';
import { apagarSalaDe } from './convite.js';
import { ErroApp } from '../nucleo/erros.js';
import { avisarErro } from '../ui/erros.js';

export const ativo = () => Boolean(M.camp);
export const nomeCampanha = () => M.camp?.nome || '';

export function entrar(id) {
  const c = lerCamp(id);
  if (!c) return toast('Não encontrei essa campanha', 'erro');
  M.camp = c;
  emprestar('campanha', c.proprio); // monstros próprios que vieram com a campanha
  M.sel = null;
  M.area = null;
  localStorage.setItem(CH_MODO, 'mestre');
  localStorage.setItem(CH_ATUAL, c.id);
  M.ctx.render();
  window.scrollTo(0, 0);
  destacar($('#painel'), 'anim-aba');
}

export function sair() {
  salvarCamp();
  M.camp = null;
  emprestar('campanha', []);
  localStorage.removeItem(CH_MODO);
  M.sel = null;
  M.area = null;
  document.body.classList.remove('modo-mestre', 'mestre-largo', 'mestre-mesa');
  if ($('#topo-mestre')) { $('#topo-mestre').innerHTML = ''; $('#topo-mestre').hidden = true; }
  $('#chip-rodada').hidden = true;
  $('.topo-status').hidden = false;
  if (M.navOriginal) { $('.abas').innerHTML = M.navOriginal; M.navOriginal = ''; }
  const barra = $('#barra-sub');
  if (barra) { barra.innerHTML = ''; delete barra.dataset.grupo; }
}

function abaCampanha() {
  return `
    <section class="cartao">
      <h2>Campanha</h2>
      <label class="campo"><span>Nome</span><input data-m-camp="nome" value="${esc(M.camp.nome)}" autocomplete="off"></label>
      <label class="campo m-espaco"><span>Progressão</span>
        <select data-m-camp="progressao">
          <option value="marcos" ${M.camp.progressao === 'marcos' ? 'selected' : ''}>Por marcos</option>
          <option value="xp" ${M.camp.progressao === 'xp' ? 'selected' : ''}>Por XP</option>
        </select></label>
      <label class="campo m-espaco"><span>Nível do grupo (vazio: soma os níveis escritos nos cartões)</span><input data-m-camp="nivelGrupo" value="${esc(M.camp.nivelGrupo)}" inputmode="numeric" placeholder="${nivelMedio() || 'Ex.: 3'}"></label>
      <button type="button" class="botao largo" data-m="regras">${ic('livro')} Regras das condições</button>
    </section>
    <section class="cartao">
      <h2>Conteúdo próprio</h2>
      <p class="dica">Crie monstros, itens, magias e raças da sua mesa. Os monstros aparecem em “+ Criatura”. Para passar o resto aos jogadores, exporte um pacote e mande o arquivo ou o link.</p>
      <button type="button" class="botao largo" data-acao="proprio-abrir">Abrir conteúdo próprio</button>
    </section>
    <section class="cartao">
      <h2>Onde a campanha fica guardada</h2>
      ${textoDaConta()}
      <div class="botoes">
        <button type="button" class="botao" data-m="exportar">Exportar</button>
        <button type="button" class="botao" data-m="importar">Importar</button>
      </div>
    </section>
    <section class="cartao">
      <h2>Sair do modo mestre</h2>
      <button type="button" class="botao largo destaque" data-m="sair">Voltar para as fichas</button>
      <button type="button" class="botao largo perigo" data-m="excluir-campanha">Excluir esta campanha</button>
    </section>`;
}

/** Bloco da janela de personagens: as campanhas e o botão de criar. */
export function htmlCampanhas() {
  const lista = listarCampanhas();
  return `
    <p class="dica">Modo mestre: iniciativa, inimigos e o grupo à vista. Os jogadores não precisam do app.</p>
    ${lista.length ? `<ul class="lista-personagens">${lista.map((c) => `
      <li class="personagem ${M.camp?.id === c.id ? 'atual' : ''}">
        <button type="button" class="pers-abrir" data-m="abrir-campanha" data-id="${c.id}" ${M.camp?.id === c.id ? 'aria-current="true"' : ''}>
          <span class="pers-inicial">${ic('escudo')}</span>
          <span class="pers-texto"><strong>${esc(c.nome)}</strong><small>${M.camp?.id === c.id ? 'Aberta agora · ' : ''}${c.pjs.length} personage${c.pjs.length === 1 ? 'm' : 'ns'}</small></span>
        </button>
      </li>`).join('')}</ul>` : ''}
    <button type="button" class="botao largo" data-m="nova-campanha">+ Nova campanha</button>`;
}

desenhos.campanha = abaCampanha;
// O “Mais” é o mesmo da ficha, sem o que é de um personagem.
desenhos.ajustes = abaAjustesMestre;
desenhos.guia = () => guiaHTML() + cartaoCreditos();

acao('nova-campanha', () => {
  const c = criarCampanha(`Campanha ${listarCampanhas().length + 1}`);
  $('#personagens')?.open && $('#personagens').close();
  M.aba = 'grupo';
  sessionStorage.setItem('ficha-dnd:abaMestre', M.aba);
  entrar(c.id);
  toast('Campanha criada. Dê um nome a ela na aba Campanha.', 'sucesso', { duracao: 5000 });
});
acao('abrir-campanha', (alvo) => {
  $('#personagens')?.open && $('#personagens').close();
  if (M.camp?.id === alvo.dataset.id) return;
  salvarCamp();
  entrar(alvo.dataset.id);
});
acao('sair', () => {
  sair();
  M.ctx.render();
  window.scrollTo(0, 0);
  toast('De volta às fichas', 'info');
});
acao('regras', () => M.ctx.abrirRegraCondicao());
acao('regra', (alvo) => M.ctx.abrirRegraCondicao(alvo.dataset.id));
acao('excluir-campanha', async () => {
  const ok = await confirmar({ titulo: `Excluir ${M.camp.nome}?`, texto: `Grupo, combate, preparação, mapas, Mundo e Diário desta campanha serão apagados deste aparelho${contaAtiva() ? ' e da sua conta Google' : ''}. Exporte antes se quiser guardar.${M.camp.mesa ? ' As fichas que os jogadores ligaram a ela saem da nuvem; as deles não mudam.' : ''}` });
  if (!ok) return;
  const { id } = M.camp;
  soltarImagem(M.camp);
  apagarSalaDe(M.camp);
  sair();
  apagarCamp(id);
  M.ctx.render();
  toast('Campanha excluída', 'info');
});
acao('exportar', async () => {
  const imagens = {}; // as imagens dos mapas (mesa e cenas) ficam fora da campanha
  for (const id of imagensDe(M.camp)) { const texto = await textoDaImagem(id); if (texto) imagens[id] = texto; }
  const nome = `campanha-${M.camp.nome.trim().replace(/[^\p{L}\p{N}_-]+/gu, '-')}.json`;
  return M.ctx.baixarArquivo(new File([JSON.stringify({ tipo: 'campanha-ficha-dnd', ...M.camp, ...(Object.keys(imagens).length && { imagens }) }, null, 2)], nome, { type: 'application/json' }));
});
/** Guarda as imagens do arquivo com ids novos: cada campanha com a sua cópia. */
async function trazerImagens(c, dados) {
  const novos = new Map();
  for (const mapa of [c.combate.mapa, c.combate.publicado, ...cenasDe(c).map((x) => x.mapa)].filter((m) => m?.fundo)) {
    // `mapaImagem`: backups de antes das cenas, só com o mapa da mesa.
    const texto = dados.imagens?.[mapa.fundo] || (mapa === c.combate.mapa ? dados.mapaImagem : '');
    if (!novos.has(mapa.fundo)) novos.set(mapa.fundo, await guardarTexto(texto));
    mapa.fundo = novos.get(mapa.fundo);
  }
}
acao('importar', () => {
  const entrada = document.createElement('input');
  entrada.type = 'file';
  entrada.accept = '.json,application/json';
  entrada.onchange = async () => {
    try {
      const dados = JSON.parse(await entrada.files[0].text());
      if (dados?.tipo !== 'campanha-ficha-dnd') throw new ErroApp('este arquivo não é uma campanha. Use o arquivo de campanha baixado pelo app');
      const c = normalizarCamp({ ...dados, id: novoId() });
      await trazerImagens(c, dados);
      if (!gravarCamp(c)) return; // o aviso de falta de espaço já apareceu
      salvarCamp();
      entrar(c.id);
      toast(`${c.nome} importada`, 'sucesso');
    } catch (e) {
      avisarErro('importar', e);
    }
  };
  entrada.click();
});

editor((el, ev) => {
  if (!el.dataset?.mCamp) return false;
  M.camp[el.dataset.mCamp] = el.value;
  salvarCamp();
  if (el.dataset.mCamp === 'nome') $('#topo-nome').textContent = el.value || 'Campanha';
  if (ev.type === 'change') { if (!M.camp.nome.trim()) M.camp.nome = 'Campanha'; salvarCamp(); M.ctx.render(); }
  return true;
});
