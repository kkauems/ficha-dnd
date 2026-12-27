// Aba Companheiros: familiares, montarias, companheiros animais e invocações,
// cada um numa linha (companheiro-linha.js); lista de criaturas na janela de escolher.
import { ATRIBUTOS, modificador, novoUid } from '../regras.js';
import { CRIATURAS, CRIATURAS_FORMULA } from '../dados/carregar.js';
import { toast } from '../interface.js';
import { ficha, salvar, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { companheiroPorUid } from '../nucleo/calculos.js';
import { criaturaPorId, comFormula, ataquesDaCriatura, atualizarEscala } from '../nucleo/criaturas.js';
import { livroLigado } from '../nucleo/fontes.js';
import { magiaPorId } from '../nucleo/catalogo.js';
import { ordenavel } from '../nucleo/campos.js';
import { vazio } from '../nucleo/linha.js';
import { registrarOrigens, adicionarDe, vazioDe } from '../nucleo/adicionar.js';
import { registrarLista, abrirEscolha, itemEscolha } from '../nucleo/janela-escolha.js';
import { abrirRolagem } from '../dados-rolagem/rolagem.js';
import { registrarNovoItem } from '../ui/listas.js';
import { linhaCriar } from '../proprio/marcas.js';
import { excluirComDesfazer } from '../ui/desfazer.js';
import { linhaCompanheiro, nomeND } from './companheiro-linha.js';

const PAPEL_DO_GRUPO = { familiar: 'familiar', pacto: 'familiar', montaria: 'montaria', besta: 'companheiro', espirito: 'invocacao', classe: 'invocacao' };
const temPactoCorrente = () => ficha.classes.some((c) => Object.values(c.escolhas || {}).flat().includes('corrente'));

export function novoCompanheiro(cr) {
  const base = {
    uid: novoUid(), criatura: '', nome: '', papel: 'companheiro', ca: 10, pvMax: 4, pv: 4, desloc: '9 m',
    atr: { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 }, sentidos: '', acoes: [], notas: '',
  };
  if (!cr) return base;
  if (comFormula(cr.id)) {
    const cp = { ...base, criatura: cr.id, nome: comFormula(cr.id).nome, papel: cr.tipo === 'besta' && !cr.magia ? 'companheiro' : PAPEL_DO_GRUPO[cr.grupo], sentidos: cr.sentidos };
    if (cr.magia) cp.circulo = cr.circulo;
    atualizarEscala(cp);
    return cp;
  }
  return {
    ...base, criatura: cr.id, nome: cr.nome, papel: PAPEL_DO_GRUPO[cr.grupo] || 'companheiro',
    ca: cr.ca, pvMax: cr.pv, pv: cr.pv, desloc: cr.desloc, atr: { ...cr.atr },
    sentidos: [cr.sentidos, cr.pericias].filter(Boolean).join(' · '),
    acoes: ataquesDaCriatura(cr),
  };
}

registrarNovoItem('companheiros', () => novoCompanheiro(null));

export function abaCompanheiros() {
  if (ficha.companheiros.filter(atualizarEscala).length) salvar();
  const lista = ficha.companheiros.map(linhaCompanheiro).join('');
  return `
    <section class="cartao">
      <h2>Familiares e companheiros <small>${ficha.companheiros.length || ''}</small>${adicionarDe('companheiros', 'companheiro')}</h2>
      ${ordenavel('companheiros', lista ? `<ul class="lista">${lista}</ul>` : vazio('Familiar, montaria, companheiro animal ou invocação, cada um com CA, PV e ataques para rolar.', vazioDe('companheiros', 'Adicionar companheiro')))}
    </section>`;
}

registrarOrigens('companheiros', () => ['Adicionar companheiro', [
  ['data-acao="escolher-criatura"', 'Da lista', 'Familiares, montarias, bestas e invocações, com os números prontos.'],
  ['data-acao="adicionar" data-lista="companheiros"', 'Em branco', 'Você escreve o nome, a CA, os PV e os ataques.'],
  ['data-acao="proprio-criar" data-cat="monstro"', 'Criar criatura própria', 'Fica guardada em Conteúdo próprio e aparece na lista.'],
]]);

function linhasCriaturas(confere) {
  const grupos = [
    ['proprio', 'Próprios', ''],
    ['familiar', 'Encontrar Familiar', ''],
    ['pacto', 'Pacto da Corrente', temPactoCorrente() ? '' : 'Só bruxos com o Pacto da Corrente.'],
    ['montaria', 'Encontrar Montaria', ''],
    ['besta', 'Bestas (companheiro animal, montaria comum, Metamorfose)', ''],
  ];
  let html = '';
  for (const [g, titulo, aviso] of grupos) {
    const itens = CRIATURAS.filter((c) => c.grupo === g && confere(c.nome, c.en));
    if (!itens.length) continue;
    html += `<li class="subtitulo"><span>${titulo}</span></li>`;
    if (aviso) html += `<li class="vazio">${aviso}</li>`;
    html += itens.map((c) => itemEscolha('es-criatura', c.id, c.nome,
      `${c.tamanho} ${c.tipo} · ND ${nomeND(c.nd)} · CA ${c.ca} · ${c.pv} PV · ${c.desloc}`)).join('');
  }
  for (const [g, titulo] of [['espirito', 'Magias Invocar… (Caldeirão de Tasha)'], ['classe', 'Companheiros de classe (Caldeirão de Tasha)']]) {
    const itens = CRIATURAS_FORMULA.filter((c) => c.grupo === g && livroLigado(c.fonte)
      && confere(c.nome, c.en, c.quem, magiaPorId.get(c.magia)?.nome, ...(c.formas || []).map((f) => f.nome)));
    if (!itens.length) continue;
    html += `<li class="subtitulo"><span>${titulo}</span></li>`;
    html += itens.map((c) => {
      const pronta = criaturaPorId(c.id);
      const de = c.quem || `${magiaPorId.get(c.magia)?.nome}, ${c.circulo}º círculo`;
      return itemEscolha('es-criatura', c.id, c.nome, `${de} · CA ${pronta.ca} · ${pronta.pv} PV${c.formas ? ` · ${c.formas.map((f) => f.nome).join(', ')}` : ''}`);
    }).join('');
  }
  return html + linhaCriar('monstro', 'Criar criatura própria');
}

function adicionarCriatura(id) {
  const cr = criaturaPorId(id);
  if (!cr) return;
  ficha.companheiros.push(novoCompanheiro(cr));
  salvarAgora(ficha);
  $('#escolha').close();
  desenhar();
  toast(`${cr.nome} adicionado`, 'sucesso');
}

function rolarCompanheiro(tipo, uid, arg) {
  const cp = companheiroPorUid(uid);
  if (!cp) return;
  const nome = cp.nome || 'Companheiro';
  if (tipo === 'teste') {
    const a = ATRIBUTOS.find((x) => x.id === arg);
    return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: `${nome}: teste de ${a.nome}`, bonus: modificador(Number(cp.atr[arg]) || 10), compUid: uid });
  }
  const at = cp.acoes[Number(arg)];
  if (!at) return;
  if (tipo === 'acerto') {
    return abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: `${nome}: ${at.n || 'ataque'}`, bonus: Number(at.acerto) || 0, compUid: uid, danoExpr: at.dano ? `${at.dano} ${at.tipo || ''}`.trim() : '', danoTitulo: `Dano: ${at.n || 'ataque'} (${nome})` });
  }
  return abrirRolagem({ tipo: 'dano', titulo: `Dano: ${at.n || 'ataque'} (${nome})`, expr: `${at.dano} ${at.tipo || ''}`.trim(), modo: 'normal', compUid: uid });
}

registrarLista('criatura', linhasCriaturas);

/** Muda a ficha de um companheiro, salva e redesenha. */
function mudarCompanheiro(uid, fn) {
  const cp = companheiroPorUid(uid);
  fn(cp);
  salvarAgora(ficha);
  desenhar();
}

registrar('escolher-criatura', () => abrirEscolha('criatura'));
registrar('es-criatura', (alvo) => adicionarCriatura(alvo.dataset.id));
registrar('comp-teste', (alvo) => rolarCompanheiro('teste', alvo.dataset.uid, alvo.dataset.atr));
registrar('comp-acerto', (alvo) => rolarCompanheiro('acerto', alvo.dataset.uid, alvo.dataset.k));
registrar('comp-dano', (alvo) => rolarCompanheiro('dano', alvo.dataset.uid, alvo.dataset.k));
registrar('comp-pv', (alvo) => {
  const cp = companheiroPorUid(alvo.dataset.uid);
  if (!cp) return;
  cp.pv = Math.max(0, Math.min(Number(cp.pvMax) || 0, (Number(cp.pv) || 0) + Number(alvo.dataset.d)));
  if (cp.pv === 0) toast(`${cp.nome || 'O companheiro'} caiu a 0 PV`, 'aviso');
  salvarAgora(ficha);
  desenhar();
});
registrar('comp-novo-ataque', (alvo) => mudarCompanheiro(alvo.dataset.uid, (cp) => cp?.acoes.push({ n: '', acerto: 0, dano: '', tipo: '' })));
registrar('comp-tirar-ataque', (alvo) => {
  const { uid, k } = alvo.dataset;
  excluirComDesfazer(alvo, 'Ataque excluído', () => companheiroPorUid(uid)?.acoes.splice(Number(k), 1));
});
