// Janela de rolagem: testes, ataques, dano, teste contra a morte e rolagem livre,
// com vantagem/desvantagem automática, extras dos efeitos ativos e o histórico da sessão.
import { ATRIBUTOS, PERICIAS } from '../regras.js';
import { ajusteForma } from '../nucleo/forma.js';
import { ic } from '../icones.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc, nomeAtr } from '../nucleo/utilidades.js';
import { segmentado } from '../nucleo/botoes.js';
import { get, ataquePorUid, expressaoDano, usaArmasGrandes, ehDeMagia, UM_RAIO } from '../nucleo/calculos.js';
import { sinalExpr, extrasDaRolagem, vantagemPorEfeito, rolarExtras, consumirUmaVez } from '../combate/efeitos-rolagem.js';
import { ajustarQueda } from '../combate/vida.js';
import { dado, rolarExpressao } from './sorteio.js';
import { vibrar, prefDados, salvarPrefDados } from './preferencias.js';
import { modoManual, registrarJanela, dadosDigitados, htmlCampos, lerCampos } from './manual.js';
import { animarDados } from './animacao.js';
import { mandarRolagem, desenharQuemVe } from './mesa.js';
import { toast } from '../interface.js';
import { anunciar } from '../ui/anunciar.js';

/** Menor resultado natural que é crítico num ataque: 20, ou 19 / 18 com o Crítico Aprimorado / Superior do Campeão. */
export function limiteCritico() {
  const campeao = ficha.classes.find((c) => c.subclasse === 'campeao');
  const n = Number(campeao?.nivel) || 0;
  return n >= 15 ? 18 : n >= 3 ? 19 : 20;
}
// O Crítico Aprimorado é só de arma do próprio personagem: não vale para magia, companheiro nem fera.
const foiCritico = (r) => {
  const limite = r.categoria === 'ataque' && !r.compUid && !r.daForma && !(r.uid && ehDeMagia(r.uid)) ? limiteCritico() : 20;
  return (r.naturais || []).some((v) => v === 20 || (r.categoria === 'ataque' && v >= limite));
};

let rolagem = null; // { tipo: 'd20' | 'dano' | 'livre' | 'morte' | 'pedir', titulo, bonus, uid, vezes, modo, nota }
let campos = []; // o que falta digitar, quando a pessoa usa os próprios dados
const historicoRolagens = [];

/** Desvantagem automática por exaustão e condições. */
function desvantagemPadrao(r) {
  const cond = new Set(ficha.condicoes || []);
  const exaustao = Number(ficha.exaustao) || 0;
  const teste = r.categoria === 'teste';
  const ataque = r.categoria === 'ataque';
  const resist = r.categoria === 'resist';
  if (teste && exaustao >= 1) return `Exaustão ${exaustao}: desvantagem em testes de atributo.`;
  if ((ataque || resist) && exaustao >= 3) return `Exaustão ${exaustao}: desvantagem em ataques e resistências.`;
  if ((ataque || teste) && cond.has('envenenado')) return 'Envenenado: desvantagem em ataques e testes de atributo.';
  if (ataque && (cond.has('cego') || cond.has('caido') || cond.has('contido'))) return 'Sua condição dá desvantagem nos ataques.';
  if (resist && r.atr === 'des' && cond.has('contido')) return 'Contido: desvantagem em resistências de Destreza.';
  return '';
}

let escolhido = ''; // vantagem ou desvantagem pedida ao segurar o botão do ataque
/** Faz o que `fn` faz (tocar num botão de ataque) com a rolagem em vantagem ('van') ou desvantagem ('des'). */
export function comModo(modo, fn) {
  escolhido = modo;
  try { fn(); } finally { escolhido = ''; }
}

export function abrirRolagem(r) {
  rolagem = { modo: 'normal', vezes: 1, ...r };
  if (rolagem.tipo === 'morte' && ficha.exaustao >= 3) Object.assign(rolagem, { modo: 'des', motivo: `Exaustão ${ficha.exaustao}: desvantagem em resistências.` });
  if (rolagem.tipo === 'd20' && !r.modo) {
    const contra = [r.compUid ? '' : desvantagemPadrao(rolagem), r.doMestre === 'des' ? 'O mestre pediu com desvantagem.' : '', escolhido === 'des' ? 'Você escolheu desvantagem.' : ''].filter(Boolean).join(' ');
    const van = vantagemPorEfeito(rolagem);
    const aFavor = [van?.texto, r.doMestre === 'van' ? 'O mestre pediu com vantagem.' : '', escolhido === 'van' ? 'Você escolheu vantagem.' : ''].filter(Boolean).join(' ');
    if (contra && aFavor) rolagem.motivo = `${contra} ${aFavor} Vantagem e desvantagem se anulam.`;
    else if (contra) { rolagem.modo = 'des'; rolagem.motivo = contra; }
    else if (aFavor) { rolagem.modo = 'van'; rolagem.motivo = aFavor; rolagem.vantEf = van?.uid; }
  }
  rolagem.extras = extrasDaRolagem(rolagem);
  // Bônus de uma vez (Inspiração, Orientação) começam desligados: a pessoa decide depois de ver o dado.
  rolagem.extrasOff = new Set(rolagem.extras.filter((x) => x.umaVez).map((x) => x.uid));
  rolagem.guardados = {};
  rolagem.consumidos = new Set();
  $('#rl-titulo').textContent = rolagem.titulo;
  rolarAgora();
  const dlg = $('#rolagem');
  if (!dlg.open) dlg.showModal();
}

function rolarAgora() {
  const r = rolagem;
  const totais = [];
  const linhas = [];
  let nota = r.motivo || '';
  r.naturais = [];
  // 'pedir' só existe para digitar; o teste contra a morte já marcado não se repete.
  r.digitado = r.tipo === 'pedir' || (modoManual() && !r.feito);
  const meus = r.digitado ? dadosDigitados(r.valores) : null;
  // O que já saiu fica guardado: ligar um extra depois não rola o resto de novo.
  const guardado = (chave, rolar) => (meus ? rolar() : (r.guardados[chave] ??= rolar()));
  const d20 = (rotulo) => (meus ? meus.d20(rotulo) : guardado(rotulo, () => dado(20)));
  if (r.tipo === 'pedir') {
    const res = rolarExpressao(r.expr, false, false, meus.grupo(''));
    if (!r.valores) return pedirDados(r, meus.campos);
    $('#rolagem').close();
    return r.aoResultado(res.total);
  }
  if (r.tipo === 'dano' || r.tipo === 'livre') {
    // Usa o texto do dano (já com a escala e o valor que a pessoa digitou por cima, se houver).
    let texto = (r.expr != null ? String(r.expr) : String(get('dano', r.uid))).replace(UM_RAIO, ''); // entra pelos extras
    let vezes = 1;
    const mv = texto.match(/^(\d+)×\s*/);
    if (mv) { vezes = Number(mv[1]); texto = texto.slice(mv[0].length); }
    let soma = 0;
    for (let k = 0; k < vezes; k++) {
      const raio = vezes > 1 ? ` (raio ${k + 1})` : '';
      const res = guardado(`dano${k}`, () => rolarExpressao(texto, r.modo === 'critico', r.tipo === 'dano' && r.uid && usaArmasGrandes(ataquePorUid(r.uid)), meus?.grupo(raio)));
      const ex = rolarExtras(r, r.modo === 'critico', meus, k);
      const total = Math.max(0, res.total + ex.total);
      soma += total;
      linhas.push(`${vezes > 1 ? `Raio ${k + 1}: ` : ''}${res.detalhe}${ex.texto} = ${total}`);
      if (vezes > 1) totais.push(total);
    }
    if (vezes > 1) linhas.push(`Se todos acertarem: ${soma}`);
    else totais.push(soma);
    const tipo = texto.replace(/[\d+\-−dD×\s]+/g, ' ').trim();
    if (r.tipo === 'livre') nota = '';
    else if (tipo) nota = `Dano ${tipo}${r.modo === 'critico' ? ', crítico (dados dobrados)' : ''}.`;
    else if (r.modo === 'critico') nota = 'Crítico: dados dobrados.';
  } else if (r.tipo === 'morte') {
    const des = r.modo === 'des';
    const a = r.resultado ?? d20(des ? 'Primeiro d20' : 'O que saiu no d20');
    const b = r.resultado ?? (des ? d20('Segundo d20') : a);
    const ex = r.feito ? r.ex : rolarExtras(r, false, meus);
    if (meus && !r.valores) return pedirDados(r, meus.campos);
    if (!r.feito) {
      const n = Math.min(a, b);
      Object.assign(r, { resultado: n, ex, linha: `${des ? `2d20 [${a}, ${b}] → ${n}` : `d20 [${n}]`}${ex.texto}`, texto: marcarMorte(n, n + ex.total), feito: true });
    }
    totais.push(r.resultado + r.ex.total);
    linhas.push(r.linha);
    nota = [r.motivo, r.texto].filter(Boolean).join(' ');
  } else {
    for (let k = 0; k < r.vezes; k++) {
      const raio = r.vezes > 1 ? ` (raio ${k + 1})` : '';
      const dois = r.modo !== 'normal';
      const a = d20(`${dois ? 'Primeiro d20' : 'O que saiu no d20'}${raio}`);
      const b = meus && !dois ? a : d20(`Segundo d20${raio}`);
      const usa = r.modo === 'van' ? Math.max(a, b) : r.modo === 'des' ? Math.min(a, b) : a;
      r.naturais.push(usa);
      const ex = rolarExtras(r, false, meus, k);
      totais.push(usa + r.bonus + ex.total);
      const sinal = r.bonus < 0 ? `− ${-r.bonus}` : `+ ${r.bonus}`;
      linhas.push(`${r.vezes > 1 ? `Raio ${k + 1}: ` : ''}${r.modo === 'normal' ? `d20 [${a}]` : `2d20 [${a}, ${b}] → ${usa}`} ${sinal}${ex.texto} = ${usa + r.bonus + ex.total}`);
    }
    if (foiCritico(r)) nota = r.categoria === 'ataque' ? 'Acerto crítico! O dano rola com os dados dobrados.' : '20 natural!';
    else if (r.naturais.includes(1) && r.vezes === 1) nota = r.categoria === 'ataque' ? 'Falha crítica: o ataque erra.' : '1 natural.';
    if (r.motivo && !nota.includes(r.motivo)) nota = [r.motivo, nota].filter(Boolean).join(' ');
  }

  if (meus && !r.valores && meus.campos.length) return pedirDados(r, meus.campos);
  if (r.tipo === 'dano' && meus && r.uid && usaArmasGrandes(ataquePorUid(r.uid))) nota = [nota, 'Armas grandes: role de novo os 1 e 2 antes de somar.'].filter(Boolean).join(' ');

  mostrarCampos(false);
  const classeNat = (k) => (r.tipo !== 'dano' && r.tipo !== 'morte' ? (r.naturais[k] === 20 ? 'nat20' : r.naturais[k] === 1 ? 'nat1' : '') : '');
  animarDados(totais, totais.map((_, k) => classeNat(k)), r);
  $('#rl-detalhe').innerHTML = linhas.map(esc).join('<br>');
  $('#rl-nota').textContent = nota;
  $('#rl-nota').hidden = !nota;
  anunciar(`${r.titulo}: ${totais.join(', ')}. ${nota}`);

  desenharOpcoes(r);
  consumirUmaVez(r);
  mandarRolagem(r, totais, linhas);
  r.depois?.();
  $('#rl-de-novo').hidden = r.tipo === 'morte';
  $('#rl-dano').hidden = !(r.tipo === 'd20' && (r.uid || r.danoExpr));
  $('#rl-dano').innerHTML = `${ic('dado')} ${foiCritico(r) ? 'Dano crítico' : 'Dano'}`;

  historicoRolagens.unshift({ titulo: r.titulo, texto: totais.join(' · ') + (r.modo === 'van' ? ' (vantagem)' : r.modo === 'des' ? ' (desvantagem)' : r.modo === 'critico' ? ' (crítico)' : '') });
  historicoRolagens.length = Math.min(historicoRolagens.length, 12);
  $('#rl-historico').innerHTML = historicoRolagens.slice(1).map((h) => `<li><span>${esc(h.titulo)}</span><b>${esc(h.texto)}</b></li>`).join('')
    || '<li class="vazio">As rolagens anteriores aparecem aqui.</li>';
}

/** As escolhas do alto: como rolar, vantagem ou crítico, e os extras dos efeitos. */
function desenharOpcoes(r) {
  $('#rl-como').innerHTML = r.tipo === 'pedir' || r.feito ? ''
    : segmentado('Como rolar', [['data-acao="rl-como" data-v="app"', 'Rolar no app', !r.digitado], ['data-acao="rl-como" data-v="meus"', 'Digitar meus dados', r.digitado]]);
  const modos = r.tipo === 'd20'
    ? [['des', 'Desvantagem'], ['normal', 'Normal'], ['van', 'Vantagem']]
    : r.tipo === 'dano' ? [['normal', 'Normal'], ['critico', 'Crítico']] : [];
  $('#rl-modos').innerHTML = modos.length ? segmentado('Vantagem ou crítico', modos.map(([id, nome]) => [`data-acao="rl-modo" data-modo="${id}"`, nome, r.modo === id])) : '';
  $('#rl-extras').innerHTML = (r.extras || []).map((x) =>
    `<button type="button" class="tag todas" data-acao="rl-extra" data-uid="${x.uid}" aria-pressed="${!r.extrasOff.has(x.uid)}">${esc(sinalExpr(x.expr))} ${esc(x.nome)}</button>`).join('');
  $('#rl-extras').hidden = !(r.extras || []).length;
}

/** Troca o resultado pelos campos de digitar (ou volta). */
function mostrarCampos(sim) {
  $('#rl-manual').hidden = !sim;
  if (!sim) $('#rl-manual').innerHTML = '';
  $('#rl-resultado').hidden = sim;
}

/** Mostra o que falta digitar; a rolagem só conta (histórico, sessão, efeitos) depois de confirmada. */
function pedirDados(r, pedidos) {
  campos = pedidos;
  desenharOpcoes(r);
  mostrarCampos(true);
  $('#rl-manual').innerHTML = htmlCampos(campos);
  $('#rl-de-novo').hidden = true;
  $('#rl-dano').hidden = true;
  if (r.tipo === 'pedir') { $('#rl-quem').innerHTML = ''; $('#rl-quem').hidden = true; } else desenharQuemVe();
  setTimeout(() => $('#rl-manual').querySelector?.('input')?.focus(), 30);
}

function confirmar() {
  const entradas = [...$('#rl-manual').querySelectorAll('input')];
  const { valores, erro } = lerCampos(campos, entradas.map((e) => e.value));
  if (!valores) {
    const c = campos[erro];
    toast(`Digite um número de ${c.min} a ${c.max}.`, 'aviso');
    entradas[erro]?.focus();
    return;
  }
  rolagem.valores = valores;
  rolarAgora();
}

/** Pede os dados outra vez (outro modo, outro extra, "Rolar de novo"). */
function refazer() {
  rolagem.valores = null;
  return rolarAgora();
}

/** Teste contra a morte: marca o resultado na ficha e devolve o texto. */
function marcarMorte(n, total = n) {
  const m = ficha.morte;
  let texto;
  if (n === 20) {
    const antes = Number(ficha.pv.atual) || 0;
    ficha.pv.atual = Math.max(1, antes);
    ajustarQueda(antes);
    texto = '20 natural! Você recupera 1 PV e acorda (ainda caído).';
  } else if (n === 1) {
    m.falhas = Math.min(3, m.falhas + 2);
    texto = '1 natural: contam duas falhas.';
  } else if (total >= 10) {
    m.sucessos = Math.min(3, m.sucessos + 1);
    if (m.sucessos >= 3) m.falhas = 0;
    texto = m.sucessos >= 3 ? 'Sucesso. Três sucessos: você está estável.' : `Sucesso (${m.sucessos} de 3).`;
  } else {
    m.falhas = Math.min(3, m.falhas + 1);
    texto = `Falha (${m.falhas} de 3).`;
  }
  if (n !== 20 && m.falhas >= 3) texto += ' Três falhas: o personagem morreu.';
  if (n === 20) vibrar([40, 60, 40, 60, 160]);
  salvarAgora(ficha);
  desenhar();
  return texto;
}

const daFera = (atr) => (ficha.forma && ['for', 'des', 'con'].includes(atr) ? ` (${ficha.forma.nome})` : '');

/** `doPedido`: { pedido: id, doMestre: 'van' | 'des' | '', segredo } quando o mestre pediu o teste na sessão ao vivo. */
export function rolarTeste(tipo, arg, doPedido = {}) {
  const atr = ATRIBUTOS.find((a) => a.id === arg);
  if (tipo === 'pericia') {
    const p = PERICIAS.find((x) => x.id === arg);
    return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: `${p?.nome || 'Perícia'} (${nomeAtr(p?.atr)})${daFera(p?.atr)}`, bonus: get('pericia', arg) + ajusteForma(ficha, p?.atr), ...doPedido });
  }
  if (tipo === 'resist') return abrirRolagem({ tipo: 'd20', categoria: 'resist', atr: arg, titulo: `Resistência de ${atr?.nome || ''}${daFera(arg)}`, bonus: get('resist', arg) + ajusteForma(ficha, arg), ...doPedido });
  if (tipo === 'iniciativa') return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: `Iniciativa${daFera('des')}`, bonus: get('iniciativa') + ajusteForma(ficha, 'des'), ...doPedido });
  return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: `Teste de ${atr?.nome || ''}${daFera(arg)}`, bonus: get('mod', arg) + ajusteForma(ficha, arg), ...doPedido });
}

registrar('rolar', (alvo) => rolarTeste(alvo.dataset.tipo, alvo.dataset.arg));
registrar('rolar-ataque', (alvo) => {
  const a = ataquePorUid(alvo.dataset.uid);
  if (!a) return;
  return abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: `Ataque: ${a.nome || 'ataque'}`, bonus: get('acerto', a.uid), uid: a.uid, vezes: expressaoDano(a).vezes });
});
registrar('rolar-dano', (alvo) => {
  const a = ataquePorUid(alvo.dataset.uid);
  if (!a) return;
  return abrirRolagem({ tipo: 'dano', titulo: `Dano: ${a.nome || 'ataque'}`, uid: a.uid });
});
registrar('rl-modo', (alvo) => {
  rolagem.modo = alvo.dataset.modo;
  rolagem.motivo = '';
  rolagem.guardados = {};
  return refazer();
});
registrar('rl-de-novo', () => { rolagem.guardados = {}; return refazer(); });
registrar('rl-confirmar', () => confirmar());
registrar('rl-como', (alvo) => {
  const manual = alvo.dataset.v === 'meus';
  if (manual === modoManual()) return;
  salvarPrefDados({ ...prefDados(), manual });
  return refazer();
});
registrar('rl-extra', (alvo) => {
  const u = alvo.dataset.uid;
  if (rolagem.extrasOff.has(u)) rolagem.extrasOff.delete(u); else rolagem.extrasOff.add(u);
  return refazer();
});
registrar('rl-dano', () => {
  const critico = foiCritico(rolagem);
  if (rolagem.danoExpr) return abrirRolagem({ tipo: 'dano', titulo: rolagem.danoTitulo || 'Dano', expr: rolagem.danoExpr, uid: rolagem.uid, modo: critico ? 'critico' : 'normal', compUid: rolagem.compUid });
  const a = ataquePorUid(rolagem.uid);
  return abrirRolagem({ tipo: 'dano', titulo: `Dano: ${a?.nome || 'ataque'}`, uid: rolagem.uid, modo: critico ? 'critico' : 'normal' });
});
registrar('rolar-morte', () => abrirRolagem({ tipo: 'morte', titulo: 'Teste contra a morte' }));

// Enter nos campos confirma, em vez de fechar a janela.
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || !ev.target.closest?.('#rl-manual')) return;
  ev.preventDefault();
  confirmar();
});
registrarJanela(abrirRolagem);
