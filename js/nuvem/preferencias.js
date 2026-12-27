// As escolhas dos Ajustes na conta Google: aparência, acessibilidade, dados, livros, idioma e PDF.
// Vão num documento só (pasta `conteudo`). Quem muda uma preferência dispara `preferencia-mudou`.
// A mesma pasta leva a organização das páginas (organizacao.js), em outro documento.
import { toast } from '../interface.js';
import { desenhar, salvarAgora } from '../nucleo/estado.js';
import { prefDados, salvarPrefDados } from '../dados-rolagem/preferencias.js';
import { LIVROS, livroLigado, ligarLivro } from '../nucleo/fontes.js';
import { idiomaAtual, guardarIdioma } from '../idioma/preferencia.js';
import { pdfComDescricoes, guardarPdfComDescricoes } from '../pdf/preferencia.js';
import { conta, metaCom, registrarPasta, agendar } from './conta.js';
import { anotar, juntar, paraTexto, deTexto } from './preferencias-regras.js';
import {
  ID_ORG, atualizarOrganizacao, receberOrganizacao, textoOrganizacao, organizacaoChegou,
} from './organizacao.js';

const ID = 'preferencias';
const CHAVE = 'ficha-dnd:prefs'; // o que já foi escolhido neste aparelho, com a data de cada escolha

const TEMA = { modo: 'escuro', cor: 'ouro', corMestre: 'ouro', ultima: '', letra: 'normal', sinais: false, avisos: false, semConfirmacoes: false, detalhes: 'lado' };
const DADOS = { manual: false, anim: true, vibrar: true, estilo: '', cor: '' };
const PADRAO = {
  ...Object.fromEntries(Object.entries(TEMA).map(([k, v]) => [`tema.${k}`, v])),
  ...Object.fromEntries(Object.entries(DADOS).map(([k, v]) => [`dados.${k}`, v])),
  ...Object.fromEntries(LIVROS.map((l) => [`livro.${l.fonte}`, false])),
  idioma: 'pt',
  'pdf.descricoes': true,
};

function atual() {
  const tema = window.FichaTema.ler();
  const dados = prefDados();
  return Object.fromEntries(Object.keys(PADRAO).map((k) => {
    const [grupo, nome] = k.split('.');
    let v = PADRAO[k];
    if (grupo === 'tema') v = tema[nome];
    else if (grupo === 'dados') v = dados[nome] === undefined ? PADRAO[k] : dados[nome];
    else if (grupo === 'livro') v = livroLigado(nome);
    else if (grupo === 'idioma') v = idiomaAtual();
    else v = pdfComDescricoes();
    return [k, v];
  }));
}

function ler() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; }
}
function guardar(sombra) {
  try { localStorage.setItem(CHAVE, JSON.stringify(sombra)); } catch { /* sem espaço */ }
}
function atualizar(semSombra) {
  const sombra = anotar(ler(), atual(), PADRAO, Date.now(), semSombra);
  guardar(sombra);
  return sombra;
}

let aplicando = false;
let mudouTela = false;
let mudouIdioma = false;
/** Põe neste aparelho o que ficou valendo depois de juntar com a nuvem. */
function aplicar(sombra) {
  const antes = atual();
  const novos = Object.entries(sombra).filter(([k, x]) => antes[k] !== x.v);
  guardar(sombra);
  if (!novos.length) return;
  aplicando = true;
  try {
    const tema = {};
    const dados = {};
    for (const [k, { v }] of novos) {
      const [grupo, nome] = k.split('.');
      if (grupo === 'tema') tema[nome] = v;
      else if (grupo === 'dados') dados[nome] = v;
      else if (grupo === 'livro') ligarLivro(nome, v);
      else if (grupo === 'idioma') { guardarIdioma(v); mudouIdioma = true; } else guardarPdfComDescricoes(v);
    }
    if (Object.keys(tema).length) window.FichaTema.salvar({ ...window.FichaTema.ler(), ...tema });
    if (Object.keys(dados).length) salvarPrefDados({ ...prefDados(), ...dados });
    mudouTela = true;
  } finally { aplicando = false; }
}

const receber = (texto) => {
  const sombra = juntar(atualizar(), deTexto(texto, PADRAO));
  aplicar(sombra);
  return paraTexto(sombra);
};
const texto = () => {
  const sombra = atualizar();
  return Object.keys(sombra).length ? paraTexto(sombra) : null;
};

const DOCS = { [ID]: { texto, receber }, [ID_ORG]: { texto: textoOrganizacao, receber: receberOrganizacao } };
const meta = metaCom('ficha-dnd:sync-pref:');
export const local = {
  ids: () => Object.keys(DOCS).filter((id) => DOCS[id].texto()),
  ler: (id) => DOCS[id]?.texto() ?? null,
  gravar: (id, t) => { DOCS[id]?.receber(t); },
  mesclar: (id, t) => DOCS[id]?.receber(t) ?? null,
  apagar: () => {},
  ...meta,
  meta: (id) => (DOCS[id]?.texto() ? meta.meta(id) : null), // nada escolhido aqui nunca é pedido para excluir o da nuvem
  copiar: () => null,
};

function depois() {
  const organizou = organizacaoChegou();
  if (!mudouTela && !organizou) return;
  mudouTela = false;
  window.dispatchEvent(new Event('resize')); // a altura do topo e as colunas mudam com a letra
  desenhar();
  if (mudouIdioma) {
    mudouIdioma = false;
    toast('O idioma da sua conta é outro. Recarregue para trocar.', 'info', {
      essencial: true, duracao: 10000, acao: { texto: 'Recarregar', aoClicar: () => { salvarAgora(); location.reload(); } },
    });
  }
}

/** Erro da sincronização das preferências, para o cartão da conta ('' se está tudo certo). */
export function erroDasPreferencias() {
  const e = conta.erros.conteudo;
  if (!e) return '';
  return `Os Ajustes não estão indo para a sua conta: ${e.code === 'permission-denied' ? 'as regras novas do Firestore ainda não foram publicadas no Firebase' : e.message}.`;
}

registrarPasta({ tipo: 'conteudo', local, remoto: (fb) => fb.conteudo, espera: 3000, depois });
// Só na página: nos testes em Node não há tema nem janela.
if (globalThis.window?.FichaTema) {
  atualizar(1); // escolhas feitas antes de existir esta data entram como antigas
  window.addEventListener('preferencia-mudou', () => {
    if (aplicando) return;
    atualizar();
    agendar('conteudo', ID);
  });
  atualizarOrganizacao(1);
  // Recolher cartões é um toque frequente: espera mais para gastar menos gravações.
  window.addEventListener('organizacao-mudou', () => {
    atualizarOrganizacao();
    agendar('conteudo', ID_ORG, 30000);
  });
}
