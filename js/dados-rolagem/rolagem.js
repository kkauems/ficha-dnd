// Janela de rolagem: testes, ataques, dano, teste contra a morte e rolagem livre,
// com vantagem/desvantagem automática, extras dos efeitos ativos e o histórico da sessão.
import { ATRIBUTOS, PERICIAS } from '../regras.js';
import { ic } from '../icones.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc, nomeAtr } from '../nucleo/utilidades.js';
import { get, ataquePorUid, expressaoDano, usaArmasGrandes } from '../nucleo/calculos.js';
import { sinalExpr, extrasDaRolagem, vantagemPorEfeito, rolarExtras, consumirUmaVez } from '../combate/efeitos-rolagem.js';
import { ajustarQueda } from '../combate/vida.js';
import { dado, rolarExpressao } from './sorteio.js';
import { vibrar } from './preferencias.js';
import { animarDados } from './animacao.js';
import { mandarRolagem } from './mesa.js';
import { anunciar } from '../ui/anunciar.js';

/** Menor resultado natural que é crítico num ataque: 20, ou 19 / 18 com o Crítico Aprimorado / Superior do Campeão. */
export function limiteCritico() {
  const campeao = ficha.classes.find((c) => c.subclasse === 'campeao');
  const n = Number(campeao?.nivel) || 0;
  return n >= 15 ? 18 : n >= 3 ? 19 : 20;
}
const foiCritico = (r) => (r.naturais || []).some((v) => v === 20 || (r.categoria === 'ataque' && v >= limiteCritico()));

let rolagem = null; // { tipo: 'd20' | 'dano' | 'morte', titulo, bonus, uid, vezes, modo, nota }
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

export function abrirRolagem(r) {
  rolagem = { modo: 'normal', vezes: 1, ...r };
  if (rolagem.tipo === 'd20' && !r.modo) {
    const contra = [r.compUid ? '' : desvantagemPadrao(rolagem), r.doMestre === 'des' ? 'O mestre pediu com desvantagem.' : ''].filter(Boolean).join(' ');
    const van = vantagemPorEfeito(rolagem);
    const aFavor = [van?.texto, r.doMestre === 'van' ? 'O mestre pediu com vantagem.' : ''].filter(Boolean).join(' ');
    if (contra && aFavor) rolagem.motivo = `${contra} ${aFavor} Vantagem e desvantagem se anulam.`;
    else if (contra) { rolagem.modo = 'des'; rolagem.motivo = contra; }
    else if (aFavor) { rolagem.modo = 'van'; rolagem.motivo = aFavor; rolagem.vantEf = van?.uid; }
  }
  rolagem.extras = extrasDaRolagem(rolagem);
  rolagem.extrasOff = new Set();
  rolagem.consumido = false;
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
  if (r.tipo === 'dano' || r.tipo === 'livre') {
    // Usa o texto do dano (já com a escala e o valor que a pessoa digitou por cima, se houver).
    let texto = r.expr != null ? String(r.expr) : String(get('dano', r.uid));
    let vezes = 1;
    const mv = texto.match(/^(\d+)×\s*/);
    if (mv) { vezes = Number(mv[1]); texto = texto.slice(mv[0].length); }
    let soma = 0;
    for (let k = 0; k < vezes; k++) {
      const res = rolarExpressao(texto, r.modo === 'critico', r.tipo === 'dano' && r.uid && usaArmasGrandes(ataquePorUid(r.uid)));
      const ex = rolarExtras(r, r.modo === 'critico');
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
    totais.push(r.resultado);
    linhas.push(`d20 [${r.resultado}]`);
    nota = r.texto;
  } else {
    for (let k = 0; k < r.vezes; k++) {
      const a = dado(20);
      const b = dado(20);
      const usa = r.modo === 'van' ? Math.max(a, b) : r.modo === 'des' ? Math.min(a, b) : a;
      r.naturais.push(usa);
      const ex = rolarExtras(r, false);
      totais.push(usa + r.bonus + ex.total);
      const sinal = r.bonus < 0 ? `− ${-r.bonus}` : `+ ${r.bonus}`;
      linhas.push(`${r.vezes > 1 ? `Raio ${k + 1}: ` : ''}${r.modo === 'normal' ? `d20 [${a}]` : `2d20 [${a}, ${b}] → ${usa}`} ${sinal}${ex.texto} = ${usa + r.bonus + ex.total}`);
    }
    if (foiCritico(r)) nota = r.categoria === 'ataque' ? 'Acerto crítico! O dano rola com os dados dobrados.' : '20 natural!';
    else if (r.naturais.includes(1) && r.vezes === 1) nota = r.categoria === 'ataque' ? 'Falha crítica: o ataque erra.' : '1 natural.';
    if (r.motivo && !nota.includes(r.motivo)) nota = [r.motivo, nota].filter(Boolean).join(' ');
  }

  const classeNat = (k) => (r.tipo !== 'dano' && r.tipo !== 'morte' ? (r.naturais[k] === 20 ? 'nat20' : r.naturais[k] === 1 ? 'nat1' : '') : '');
  animarDados(totais, totais.map((_, k) => classeNat(k)), r);
  $('#rl-detalhe').innerHTML = linhas.map(esc).join('<br>');
  $('#rl-nota').textContent = nota;
  $('#rl-nota').hidden = !nota;
  anunciar(`${r.titulo}: ${totais.join(', ')}. ${nota}`);

  const modos = r.tipo === 'd20'
    ? [['des', 'Desvantagem'], ['normal', 'Normal'], ['van', 'Vantagem']]
    : r.tipo === 'dano' ? [['normal', 'Normal'], ['critico', 'Crítico']] : [];
  $('#rl-modos').innerHTML = modos.map(([id, nome]) =>
    `<button type="button" class="tag todas" data-acao="rl-modo" data-modo="${id}" aria-pressed="${r.modo === id}">${nome}</button>`).join('');
  $('#rl-extras').innerHTML = (r.extras || []).map((x) =>
    `<button type="button" class="tag todas" data-acao="rl-extra" data-uid="${x.uid}" aria-pressed="${!r.extrasOff.has(x.uid)}">${esc(sinalExpr(x.expr))} ${esc(x.nome)}</button>`).join('');
  $('#rl-extras').hidden = !(r.extras || []).length;
  consumirUmaVez(r);
  mandarRolagem(r, totais, linhas);
  $('#rl-de-novo').hidden = r.tipo === 'morte';
  $('#rl-dano').hidden = !(r.tipo === 'd20' && (r.uid || r.danoExpr));
  $('#rl-dano').innerHTML = `${ic('dado')} ${foiCritico(r) ? 'Dano crítico' : 'Dano'}`;

  historicoRolagens.unshift({ titulo: r.titulo, texto: totais.join(' · ') + (r.modo === 'van' ? ' (vantagem)' : r.modo === 'des' ? ' (desvantagem)' : r.modo === 'critico' ? ' (crítico)' : '') });
  historicoRolagens.length = Math.min(historicoRolagens.length, 12);
  $('#rl-historico').innerHTML = historicoRolagens.slice(1).map((h) => `<li><span>${esc(h.titulo)}</span><b>${esc(h.texto)}</b></li>`).join('')
    || '<li class="vazio">As rolagens anteriores aparecem aqui.</li>';
}

/** Teste contra a morte: rola e já marca na ficha. */
function rolarMorte() {
  const n = dado(20);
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
  } else if (n >= 10) {
    m.sucessos = Math.min(3, m.sucessos + 1);
    texto = m.sucessos >= 3 ? 'Sucesso. Três sucessos: você está estável.' : `Sucesso (${m.sucessos} de 3).`;
  } else {
    m.falhas = Math.min(3, m.falhas + 1);
    texto = `Falha (${m.falhas} de 3).`;
  }
  if (n !== 20 && m.falhas >= 3) texto += ' Três falhas: o personagem morreu.';
  if (n === 20) vibrar([40, 60, 40, 60, 160]);
  salvarAgora(ficha);
  desenhar();
  abrirRolagem({ tipo: 'morte', titulo: 'Teste contra a morte', resultado: n, texto });
}

/** `doPedido`: { pedido: id, doMestre: 'van' | 'des' | '', segredo } quando o mestre pediu o teste na sessão ao vivo. */
export function rolarTeste(tipo, arg, doPedido = {}) {
  const atr = ATRIBUTOS.find((a) => a.id === arg);
  if (tipo === 'pericia') {
    const p = PERICIAS.find((x) => x.id === arg);
    return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: `${p?.nome || 'Perícia'} (${nomeAtr(p?.atr)})`, bonus: get('pericia', arg), ...doPedido });
  }
  if (tipo === 'resist') return abrirRolagem({ tipo: 'd20', categoria: 'resist', atr: arg, titulo: `Resistência de ${atr?.nome || ''}`, bonus: get('resist', arg), ...doPedido });
  if (tipo === 'iniciativa') return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: 'Iniciativa', bonus: get('iniciativa'), ...doPedido });
  return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: `Teste de ${atr?.nome || ''}`, bonus: get('mod', arg), ...doPedido });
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
  return rolarAgora();
});
registrar('rl-de-novo', () => rolarAgora());
registrar('rl-extra', (alvo) => {
  const u = alvo.dataset.uid;
  if (rolagem.extrasOff.has(u)) rolagem.extrasOff.delete(u); else rolagem.extrasOff.add(u);
  return rolarAgora();
});
registrar('rl-dano', () => {
  const critico = foiCritico(rolagem);
  if (rolagem.danoExpr) return abrirRolagem({ tipo: 'dano', titulo: rolagem.danoTitulo || 'Dano', expr: rolagem.danoExpr, uid: rolagem.uid, modo: critico ? 'critico' : 'normal', compUid: rolagem.compUid });
  const a = ataquePorUid(rolagem.uid);
  return abrirRolagem({ tipo: 'dano', titulo: `Dano: ${a?.nome || 'ataque'}`, uid: rolagem.uid, modo: critico ? 'critico' : 'normal' });
});
registrar('rolar-morte', () => rolarMorte());
