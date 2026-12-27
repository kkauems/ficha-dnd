// Escolhas de classe e raça (invocações, metamagia, estilos de luta, ancestralidade...)
// mostradas na aba Características, e a escolha delas na janela de escolher (abrir-opcoes, es-opcao).
import { GRUPOS_OPCOES, ANCESTRAIS } from '../dados/opcoes.js';
import { subclassePorId } from '../dados/subclasses.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { classePorUid, nomeClasse, get } from '../nucleo/calculos.js';
import { $, esc } from '../nucleo/utilidades.js';
import { escolha, abrirEscolha, itemEscolha, desenharEscolha, registrarLista } from '../nucleo/janela-escolha.js';
import { filtrarFontes, mostrarCartao } from '../nucleo/fontes.js';
import { grupoTrocado } from '../nucleo/opcionais.js';
import { linha, juntar, leitura, fimDetalhe, linkExcluir } from '../nucleo/linha.js';
import { excluirComDesfazer } from '../ui/desfazer.js';
import { usosHab, usoNaLinha } from './habilidades-usos.js';

/** Grupos de escolha que valem para uma classe da ficha agora. */
export function gruposDaClasse(c) {
  const n = Number(c.nivel) || 0;
  return GRUPOS_OPCOES.filter((g) => g.classe === c.classe && (!g.sub || g.sub === c.subclasse) && g.qtd(n, c) > 0
    && (!g.requer || (c.escolhas?.[g.requer[0]] || []).includes(g.requer[1]))
    && mostrarCartao(g.fonte, c.escolhas?.[g.id]?.length) && !grupoTrocado(c, g.id));
}
export const gruposDaRaca = () => GRUPOS_OPCOES.filter((g) => g.raca && g.raca === ficha.racaId);
/** Grupos que não dependem de classe nem raça (Presente Sombrio), se o livro estiver ligado ou já houver escolha. */
export const gruposGerais = () => GRUPOS_OPCOES.filter((g) => g.geral && mostrarCartao(g.fonte, ficha.escolhasRaca?.[g.id]?.length));
export const grupoPorId = (id) => GRUPOS_OPCOES.find((g) => g.id === id);

export function escolhasDe(grupo, classeUid) {
  const dono = classeUid ? classePorUid(classeUid)?.escolhas : ficha.escolhasRaca;
  return dono?.[grupo.id] || [];
}

/** Por que uma opção ainda não pode ser escolhida (ou '' se pode). */
export function bloqueioOpcao(x, c) {
  if (!c) return '';
  const n = Number(c.nivel) || 0;
  if (x.sub && c.subclasse !== x.sub) return `Requer ${subclassePorId(c.classe, x.sub)?.nome || 'outra subclasse'}.`;
  if (x.nivel && n < x.nivel) return `Requer ${nomeClasse(c)} nível ${x.nivel}.`;
  if (x.pacto && !(c.escolhas?.pacto || []).includes(x.pacto)) {
    const p = grupoPorId('pacto').itens.find((i) => i.id === x.pacto);
    return `Requer ${p?.nome || 'Dádiva do Pacto'}.`;
  }
  if (x.rajada && !ficha.magia.lista.some((m) => m.srd === 'eldritch-blast')) return 'Requer o truque Rajada Mística.';
  return '';
}

function linhaOpcao(g, x, uid, aviso) {
  const uso = x.usos ? usoNaLinha(`presente|${x.id}`, x.nome, '') : { apoio: '', acao: '' };
  return linha({
    chave: `opcao-${g.id}-${x.id}`, nome: esc(x.nome), apoio: juntar(aviso ? `<span class="aviso-lista">${esc(aviso)}</span>` : '', uso.apoio, x.custo ? `${x.custo} PF` : '', esc(x.efeito)), acoes: uso.acao,
    corpo: `
      ${aviso ? `<p class="aviso-lista">${esc(aviso)}</p>` : ''}
      ${leitura(x.efeito)}
      ${x.custo ? `<p>${x.custo === 1 ? 'Custa 1 ponto de feitiçaria.' : `Custa ${x.custo} pontos de feitiçaria.`}</p>` : ''}
      ${x.usos ? usosHab(`presente|${x.id}`, x.nome, '', g.nome, '') : ''}
      ${fimDetalhe('', linkExcluir(`data-acao="tirar-opcao" data-g="${g.id}" data-classe="${uid}" data-id="${x.id}"`, 'Excluir escolha'))}`,
  });
}

export function blocoEscolhas(grupos, c) {
  if (!grupos.length) return '';
  return grupos.map((g) => {
    const uid = c?.uid || '';
    const qtd = c ? g.qtd(Number(c.nivel) || 0, c) : g.qtd(get('nivelTotal'));
    const atuais = escolhasDe(g, uid);
    const itens = atuais.map((id) => g.itens.find((x) => x.id === id)).filter(Boolean);
    const invalidos = itens.filter((x) => bloqueioOpcao(x, c));
    const falta = qtd - itens.length;
    const rotulo = g.opcional ? 'Escolher característica opcional' : (g.botao || `Escolher: ${g.nome}`).replace(/^\+ /, '');
    return `
      <div class="escolhas" data-g="${g.id}">
        <div class="sub-titulo"><h3>${esc(g.nome)} <small class="${falta < 0 ? 'excesso' : ''}">${g.opcional ? esc(g.fonte) : `${itens.length}/${qtd}`}</small></h3>
          ${falta > 0 ? `<button type="button" class="link" data-acao="abrir-opcoes" data-g="${g.id}" data-classe="${uid}" aria-label="${esc(rotulo)}">+ Escolher</button>` : ''}</div>
        ${g.opcional && !itens.length ? '<p class="dica">Regras a mais ou no lugar das originais. Combine com o mestre antes de usar.</p>' : ''}
        ${falta < 0 ? `<p class="dica">Você tem ${-falta} a mais do que o nível permite.</p>` : ''}
        ${itens.length ? `<ul class="lista">${itens.map((x) => linhaOpcao(g, x, uid, invalidos.includes(x) ? bloqueioOpcao(x, c) : '')).join('')}</ul>` : ''}
      </div>`;
  }).join('');
}

/** Texto curto das escolhas, para o PDF. */
export function textoEscolhas(grupos, c) {
  return grupos.filter((g) => !g.opcional).map((g) => {
    const nomes = escolhasDe(g, c?.uid || '').map((id) => g.itens.find((x) => x.id === id)?.nome).filter(Boolean);
    return nomes.length ? `<li><b>${esc(g.nome)}:</b> ${esc(nomes.join(', '))}</li>` : '';
  }).join('');
}

registrar('tirar-opcao', (alvo) => {
  const { g, id, classe } = alvo.dataset;
  const nome = grupoPorId(g)?.itens.find((x) => x.id === id)?.nome || 'Opção';
  excluirComDesfazer(alvo, `${nome}: escolha excluída`, () => {
    const c = classePorUid(classe);
    const dono = c ? c.escolhas : ficha.escolhasRaca;
    if (!dono?.[g]) return;
    dono[g] = dono[g].filter((x) => x !== id);
    if (grupoPorId(g)?.geral) ficha.recursos = ficha.recursos.filter((r) => r.hab !== `presente|${id}`);
  });
});

// ---------- janela de escolher opção ----------

export function ancestralDraconato() {
  const id = ficha.escolhasRaca?.['ancestral-draconato']?.[0];
  return ANCESTRAIS.find((x) => x.id === id) || null;
}

registrarLista('opcao', (confere, busca, { grupo, classeUid }) => {
  const c = classePorUid(classeUid);
  const atuais = escolhasDe(grupo, classeUid);
  return filtrarFontes(grupo.itens, atuais).filter((x) => confere(x.nome, x.efeito)).map((x) => itemEscolha('es-opcao', x.id, x.nome,
    `${x.efeito}${x.custo ? ` (${x.custo} ${x.custo === 1 ? 'ponto' : 'pontos'} de feitiçaria)` : ''}${x.fonte ? ` · ${x.fonte}` : ''}`,
    { feito: atuais.includes(x.id), bloqueio: bloqueioOpcao(x, c) })).join('');
});

function escolherOpcao(id) {
  const { grupo, classeUid } = escolha;
  const c = classePorUid(classeUid);
  const dono = c ? (c.escolhas ||= {}) : (ficha.escolhasRaca ||= {});
  const lista = dono[grupo.id] ||= [];
  const qtd = c ? grupo.qtd(Number(c.nivel) || 0, c) : grupo.qtd(get('nivelTotal'));
  if (lista.includes(id)) return;
  if (qtd === 1 && grupo.geral) ficha.recursos = ficha.recursos.filter((r) => r.hab !== `presente|${lista[0]}`);
  if (qtd === 1) lista.length = 0;
  else if (lista.length >= qtd) return toast(`Você já tem ${qtd}. Remova uma para trocar.`, 'aviso');
  lista.push(id);
  // A ancestralidade muda o tipo de dano e a resistência do sopro já adicionado.
  if (grupo.id === 'ancestral-draconato') {
    const anc = ancestralDraconato();
    for (const a of ficha.ataques.filter((x) => x.origem === 'sopro')) {
      a.nome = `Arma de Sopro (${anc.nome})`;
      a.tipoDano = anc.dano;
      a.resistAtr = anc.resist;
    }
  }
  salvarAgora(ficha);
  desenhar();
  if (lista.length >= qtd || (grupo.opcional && !grupo.itens.some((x) => !lista.includes(x.id) && !bloqueioOpcao(x, c)))) $('#escolha').close();
  else desenharEscolha();
  toast(`${grupo.itens.find((x) => x.id === id)?.nome || 'Opção'} escolhida`, 'sucesso');
}

registrar('abrir-opcoes', (alvo) => {
  const g = grupoPorId(alvo.dataset.g);
  if (!g) return;
  const c = classePorUid(alvo.dataset.classe);
  const qtd = c ? g.qtd(Number(c.nivel) || 0, c) : g.qtd(get('nivelTotal'));
  return abrirEscolha('opcao', {
    grupo: g, classeUid: alvo.dataset.classe || '', titulo: g.nome,
    sub: g.opcional ? `${g.fonte}. As que trocam uma característica original a tiram da lista; remover traz a original de volta.`
      : `${c ? `${nomeClasse(c)} nível ${c.nivel}` : g.geral ? g.fonte : 'Raça'}: ${qtd} ${qtd === 1 ? 'escolha' : 'escolhas'}. Opções sem o pré-requisito ficam bloqueadas.`,
  });
});
registrar('es-opcao', (alvo) => escolherOpcao(alvo.dataset.id));
