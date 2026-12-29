// Vários personagens: janela de fichas, abrir, criar, duplicar, arquivar, excluir (com desfazer) e importar.
import { ic } from '../icones.js';
import { fichaNova, classePorId } from '../regras.js';
import { toast, confirmar, destacar } from '../interface.js';
import * as Mestre from '../mestre.js';
import {
  importarJSON, listarPersonagens, lerPersonagem, definirAtual, adicionarPersonagem, excluirPersonagem,
  restaurarPersonagem, lerBackup, marcarArquivada, primeiraDaLista,
} from '../armazenamento.js';
import { ficha, definirFicha, salvarAgora, desenhar, irPara, avisarTrocaDeFicha } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, $$, esc } from '../nucleo/utilidades.js';
import { get } from '../nucleo/calculos.js';
import { organizando } from '../nucleo/campos.js';
import { caEfetiva } from '../combate/efeitos-ativos.js';
import { limparFiltroEtiqueta } from '../magias/etiquetas.js';
import { esquecerRolagemDaJanela } from '../ui/folhas.js';
import { lembrarFoco, prepararAbas } from '../ui/foco.js';
import { diasDesdeBackup } from './backup.js';
import { abrirGuiaCriacao } from './guia-criacao.js';
import { importarSePacote } from '../proprio/trocas.js';
import { importarSeTudo } from './backup-tudo.js';
import { lerCor, corDeNova } from '../nucleo/cor.js';
import { ErroApp, SEM_ESPACO } from '../nucleo/erros.js';
import { avisarErro } from '../ui/erros.js';

/** O que o mestre consulta de uma ficha: calcula com as regras da ficha, sem mudar a ficha aberta. */
export function resumoParaMestre(f) {
  const antes = ficha;
  definirFicha(f);
  try {
    const cds = [...new Set(f.classes.filter((c) => c.conj !== 'nenhuma').map((c) => get('cdMagia', c.uid)))];
    const txt = (v) => (v === undefined || v === null ? '' : String(v));
    return {
      nome: f.nome || '',
      classe: f.classes.map((c) => `${c.nome || classePorId(c.classe)?.nome || 'Classe'} ${c.nivel}`).join(' / '),
      ca: txt(caEfetiva()), pvMax: txt(f.pv.max),
      perc: txt(10 + get('pericia', 'percepcao')), intu: txt(10 + get('pericia', 'intuicao')), inv: txt(10 + get('pericia', 'investigacao')),
      cd: cds.join(' / '),
      cor: lerCor(f.cor),
    };
  } finally {
    definirFicha(antes);
  }
}

function resumoPersonagem(f) {
  const classes = f.classes.map((c) => `${c.nome || classePorId(c.classe)?.nome || 'Classe'} ${c.nivel}`).join(' / ');
  return [f.raca, classes].filter(Boolean).join(' · ');
}

function linhaPersonagem(f) {
  const foto = /^data:image\//.test(f.historia.foto) ? f.historia.foto : '';
  const inicial = esc((f.nome || '?').trim().charAt(0).toUpperCase() || '?');
  const nome = esc(f.nome || 'personagem');
  const atual = f.id === ficha.id && !Mestre.ativo();
  const d = diasDesdeBackup(f.id);
  return `
      <li class="personagem ${atual ? 'atual' : ''}">
        <button type="button" class="pers-abrir" data-acao="abrir-personagem" data-id="${f.id}" ${atual ? 'aria-current="true"' : ''}>
          ${foto ? `<img src="${foto}" alt="">` : `<span class="pers-inicial">${inicial}</span>`}
          <span class="pers-texto">
            <strong${f.nome ? ' data-sem-traducao' : ''}>${esc(f.nome || 'Sem nome')}</strong>
            <small>${esc(resumoPersonagem(f))}</small>
            <small>${atual ? '<span>Aberto agora</span> · ' : ''}<span>PV ${f.pv.atual}/${f.pv.max}</span> · backup ${d === null ? 'nunca' : d === 0 ? 'hoje' : `há ${d} d`}</small>
          </span>
        </button>
        <div class="pers-acoes">
          ${f.arquivada
    ? `<button type="button" class="icone" data-acao="desarquivar-personagem" data-id="${f.id}" aria-label="Tirar ${nome} do arquivo" title="Tirar do arquivo">${ic('desarquivar')}</button>`
    : `<button type="button" class="icone" data-acao="arquivar-personagem" data-id="${f.id}" aria-label="Arquivar ${nome}" title="Arquivar">${ic('arquivo')}</button>
          <button type="button" class="icone" data-acao="duplicar-personagem" data-id="${f.id}" aria-label="Duplicar ${nome}" title="Duplicar">${ic('copiar')}</button>`}
          <button type="button" class="icone perigo" data-acao="excluir-personagem" data-id="${f.id}" aria-label="Excluir ${nome}" title="Excluir">${ic('lixeira')}</button>
        </div>
      </li>`;
}

function desenharPersonagens() {
  const todas = listarPersonagens();
  const arquivo = todas.filter((f) => f.arquivada);
  const lista = todas.filter((f) => !f.arquivada);
  const devolverFoco = lembrarFoco();
  $('#pers-lista').innerHTML = lista.map(linhaPersonagem).join('') || '<li class="dica">Todas as fichas estão no arquivo.</li>';
  $('#pers-arquivadas').innerHTML = arquivo.map(linhaPersonagem).join('') || '<li class="dica">Nenhuma ficha no arquivo ainda.</li>';
  $('#pers-arquivo-total').textContent = arquivo.length || '';
  devolverFoco();
}

/** Põe no arquivo ou tira de lá. A ficha aberta continua aberta: o arquivo só arruma a lista. */
function mudarArquivo(id, sim) {
  salvarAgora(ficha);
  const f = id === ficha.id ? ficha : lerPersonagem(id);
  const deu = Boolean(f) && marcarArquivada(f, sim);
  if ($('#personagens').open) desenharPersonagens();
  return deu ? f.nome || 'Sem nome' : '';
}

function arquivar(id, sim) {
  const nome = mudarArquivo(id, sim);
  if (!nome) return;
  toast(sim ? `${nome} foi para o arquivo` : `${nome} saiu do arquivo`, 'sucesso', {
    acao: { texto: 'Desfazer', aoClicar: () => mudarArquivo(id, !sim) },
  });
}

export function abrirPersonagens() {
  salvarAgora(ficha);
  desenharPersonagens();
  $('#pers-arquivo').open = Boolean(ficha.arquivada) && !Mestre.ativo(); // a aberta sempre à vista
  $('#pers-campanhas').innerHTML = Mestre.htmlCampanhas();
  mostrarSecaoPers(Mestre.ativo() ? 'campanhas' : 'fichas');
  $('#personagens').showModal();
}

/** Seletor Fichas | Campanhas da janela de personagens. */
export function mostrarSecaoPers(qual) {
  for (const b of document.querySelectorAll('#personagens [data-pers]')) b.setAttribute('aria-selected', String(b.dataset.pers === qual));
  prepararAbas(document.getElementById('personagens'));
  $('#pers-fichas').hidden = qual !== 'fichas';
  $('#pers-campanhas').hidden = qual !== 'campanhas';
}

/** Troca a ficha aberta. */
export function trocarPara(nova) {
  salvarAgora(ficha);
  definirFicha(nova);
  definirAtual(ficha.id);
  organizando.clear();
  limparFiltroEtiqueta();
  avisarTrocaDeFicha();
  esquecerRolagemDaJanela();
  desenhar();
  window.scrollTo(0, 0);
  destacar($('#painel'), 'anim-aba');
}

async function excluirDaLista(id) {
  salvarAgora(ficha);
  const alvo = lerPersonagem(id);
  if (!alvo) return;
  const nome = alvo.nome || 'sem nome';
  const ok = await confirmar({
    titulo: `Excluir ${nome}?`,
    texto: 'A ficha será apagada deste aparelho. Exporte um backup antes se quiser guardar.',
  });
  if (!ok) return;
  const backup = lerBackup(id);
  const eraAtual = id === ficha.id;
  const pos = excluirPersonagem(id);
  let criada = '';
  if (id === ficha.id) {
    const outro = primeiraDaLista();
    if (outro) definirFicha(outro);
    else {
      definirFicha(adicionarPersonagem({ ...fichaNova(), cor: corDeNova() }));
      criada = ficha.id;
    }
    definirAtual(ficha.id);
    desenhar();
  }
  if ($('#personagens').open) desenharPersonagens();
  toast(`${nome} excluído`, 'sucesso', {
    acao: {
      texto: 'Desfazer',
      aoClicar: () => {
        restaurarPersonagem(alvo, pos, backup);
        if (criada) excluirPersonagem(criada);
        if (eraAtual) {
          definirFicha(alvo);
          definirAtual(ficha.id);
        }
        desenhar();
        if ($('#personagens').open) desenharPersonagens();
        toast('Exclusão desfeita', 'info');
      },
    },
  });
}

async function aoEscolherArquivo(ev) {
  const arquivo = ev.target.files?.[0];
  if (!arquivo) return;
  try {
    if (await importarSeTudo(arquivo)) return; // o backup de tudo (js/personagens/backup-tudo.js)
    if (await importarSePacote(arquivo)) return; // um pacote de conteúdo próprio, não uma ficha
    const ehPDF = /\.pdf$/i.test(arquivo.name) || arquivo.type === 'application/pdf';
    let nova;
    if (ehPDF) {
      toast('Lendo o PDF…', 'info', { essencial: true });
      ({ ficha: nova } = await (await import('../importar/pdf.js')).importarPDF(arquivo));
      if (!nova) return; // desistiu na conferência
    } else nova = await importarJSON(arquivo);
    salvarAgora(ficha);
    if (!salvarAgora(nova)) throw new ErroApp(SEM_ESPACO);
    if ($('#personagens').open) $('#personagens').close();
    trocarPara(nova);
    irPara('ficha');
    toast(`Ficha${nova.nome ? ` de ${nova.nome}` : ''} importada como personagem novo`, 'sucesso');
  } catch (e) {
    avisarErro('importar', e);
  } finally {
    ev.target.value = '';
  }
}

registrar('personagens', () => abrirPersonagens());
registrar('abrir-personagem', (alvo) => {
  const id = alvo.dataset.id;
  $('#personagens').close();
  if (Mestre.ativo()) {
    Mestre.sair();
    if (id === ficha.id) { desenhar(); window.scrollTo(0, 0); toast(`${ficha.nome || 'Personagem'} aberto`, 'info'); return; }
  }
  if (id === ficha.id) return;
  const f = lerPersonagem(id);
  if (!f) return toast('Não encontrei esse personagem', 'erro');
  trocarPara(f);
  toast(`${f.nome || 'Personagem'} aberto`, 'info');
});
const emBranco = (f) => !f.nome && !f.racaId && !f.classes.some((c) => c.classe || c.nome) && !f.inventario.length
  && !f.ataques.length && !f.magia.lista.length;
registrar('novo-personagem', () => {
  if (Mestre.ativo()) Mestre.sair();
  salvarAgora(ficha);
  $('#personagens').close();
  if (!emBranco(ficha)) trocarPara(adicionarPersonagem({ ...fichaNova(), cor: corDeNova() })); // a que está vazia serve
  else if (corDeNova()) { ficha.cor = corDeNova(); salvarAgora(ficha); }
  irPara('ficha');
  abrirGuiaCriacao();
});
registrar('duplicar-personagem', (alvo) => {
  salvarAgora(ficha);
  const f = lerPersonagem(alvo.dataset.id);
  if (!f) return;
  f.nome = `${f.nome || 'Sem nome'} (cópia)`;
  adicionarPersonagem(f);
  desenharPersonagens();
  destacar($$('#pers-lista li').at(-1));
  toast(`${f.nome} criado`, 'sucesso');
});
registrar('arquivar-personagem', (alvo) => arquivar(alvo.dataset.id, true));
registrar('desarquivar-personagem', (alvo) => arquivar(alvo.dataset.id, false));
registrar('excluir-personagem', (alvo) => excluirDaLista(alvo.dataset.id));
registrar('importar', () => $('#arquivo-importar').click());

document.addEventListener('change', (ev) => {
  if (ev.target.id === 'arquivo-importar') aoEscolherArquivo(ev);
});
