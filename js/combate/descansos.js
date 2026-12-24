// Descanso curto (gastar dados de vida) e descanso longo, com Desfazer.
import { confirmar, toast } from '../interface.js';
import { ficha, definirFicha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { get, calc, classePorUid, nomeClasse, recargaDe } from '../nucleo/calculos.js';
import { comDado } from '../dados-rolagem/manual.js';
import { vibrar } from '../dados-rolagem/preferencias.js';
import { ajustarQueda, estadoVida, pvMaxEfetivo } from './vida.js';
import { avancarTempo } from './efeitos-ativos.js';

// ---------- descansos ----------

const tamanhoDado = (dv) => Number(String(dv).replace(/\D/g, '')) || 8;
let gastoDescanso = {}; // dados de vida marcados para gastar no descanso curto (por classe)
let rolagensDescanso = {}; // o que cada dado gasto tirou, por classe
let pedido = null; // descanso pedido pelo mestre: { feito(antes, texto, copia) }

function desenharDescanso() {
  const con = get('mod', 'con');
  $('#dc-dados').innerHTML = ficha.classes.map((c) => {
    const livres = Math.max(0, (Number(c.nivel) || 0) - (Number(c.dvUsados) || 0));
    const k = gastoDescanso[c.uid] || 0;
    const tirados = rolagensDescanso[c.uid] || [];
    const rolagem = k
      ? `${tirados.map((x) => `<b>${x}</b>`).join(' + ')}${con ? ` ${con > 0 ? '+' : '−'} ${Math.abs(con)} cada` : ''} = <b>${somaDescanso(c.uid)}</b> PV`
      : `${livres} disponíve${livres === 1 ? 'l' : 'is'}`;
    return `
      <li>
        <span>${esc(nomeClasse(c))} <small>${esc(c.dv)}</small><br><small class="dica">${rolagem}</small></span>
        <div class="contador">
          <button type="button" class="icone" data-acao="dc-dado" data-classe="${c.uid}" data-delta="-1" aria-label="Gastar menos">−</button>
          <b>${k}</b>
          <button type="button" class="icone" data-acao="dc-dado" data-classe="${c.uid}" data-delta="1" aria-label="Gastar mais" ${k >= livres ? 'disabled' : ''}>+</button>
        </div>
      </li>`;
  }).join('');
  const volta = [];
  if (calc.pacto().total > 0) volta.push('espaços de pacto');
  for (const r of ficha.recursos) if (recargaDe(r) === 'curto') volta.push(r.nome || 'recurso');
  $('#dc-volta').textContent = volta.length ? `Também recupera: ${volta.join(', ')}.` : '';
}

/** Cura dos dados de vida rolados numa classe: cada dado soma a CON (nunca menos que 0). */
function somaDescanso(uid) {
  const con = get('mod', 'con');
  return (rolagensDescanso[uid] || []).reduce((t, x) => t + Math.max(0, x + con), 0);
}
function atualizarCuraDescanso() {
  const total = Object.keys(rolagensDescanso).reduce((t, uid) => t + somaDescanso(uid), 0);
  $('#dc-pv').value = total || '';
}

/** `doMestre`: chamado ao concluir um descanso curto que o mestre pediu. */
export function abrirDescansoCurto(doMestre = null) {
  pedido = doMestre;
  gastoDescanso = {};
  rolagensDescanso = {};
  $('#dc-pv').value = '';
  desenharDescanso();
  $('#descanso').showModal();
}

/** Guarda a ficha antes do descanso para o botão Desfazer. */
function toastDescanso(texto, copia) {
  toast(texto, 'sucesso', {
    duracao: 6000,
    acao: { texto: 'Desfazer', aoClicar: () => { definirFicha(copia); salvarAgora(ficha); desenhar(); toast('Descanso desfeito', 'info'); } },
  });
}

export function concluirDescansoCurto() {
  if (estadoVida() === 'morto') { toast('O personagem está morto: descanso não traz de volta.', 'erro', { duracao: 6000 }); return; }
  const copia = structuredClone(ficha);
  let dados = 0;
  for (const c of ficha.classes) {
    const k = gastoDescanso[c.uid] || 0;
    c.dvUsados = Math.min(Number(c.nivel) || 0, (Number(c.dvUsados) || 0) + k);
    dados += k;
  }
  const pv = ficha.pv;
  const antes = pv.atual;
  const cura = Math.max(0, Math.floor(Number($('#dc-pv').value) || 0));
  pv.atual = Math.max(pv.atual, Math.min(pvMaxEfetivo(), pv.atual + cura));
  ajustarQueda(antes);
  ficha.magia.pactoUsados = 0;
  for (const r of ficha.recursos) if (recargaDe(r) === 'curto') r.usados = 0;
  const fimEfeitos = avancarTempo(600);
  salvarAgora(ficha);
  desenhar();
  const partes = ['Descanso curto feito'];
  if (fimEfeitos.length) partes.push(fimEfeitos.join(' '));
  if (pv.atual > antes) partes.push(`+${pv.atual - antes} PV`);
  if (dados) partes.push(`${dados} dado${dados > 1 ? 's' : ''} de vida gasto${dados > 1 ? 's' : ''}`);
  if (pedido) pedido.feito(partes.join(' · '), copia, Math.max(0, pv.atual - antes));
  else toastDescanso(partes.join(' · '), copia);
  pedido = null;
}

async function descansoLongo() {
  if (estadoVida() === 'morto') { toast('O personagem está morto: descanso não traz de volta.', 'erro', { duracao: 6000 }); return; }
  if ((Number(ficha.pv.atual) || 0) <= 0) {
    toast('Sem PV não há descanso longo: o livro exige ao menos 1 PV no início. Cure o personagem antes.', 'aviso', { duracao: 6000 });
    return;
  }
  const ok = await confirmar({
    titulo: 'Fazer um descanso longo?',
    texto: 'Recupera PV (seus e dos companheiros), espaços de magia, recursos e metade dos dados de vida. Tira 1 de exaustão.',
    botao: 'Descansar',
    perigo: false,
  });
  if (!ok) return;
  const copia = structuredClone(ficha);
  const texto = aplicarDescansoLongo();
  salvarAgora(ficha);
  desenhar();
  toastDescanso(texto, copia);
}

/** Por que o personagem não pode fazer um descanso longo agora; '' se pode. */
export function semDescansoLongo() {
  if (estadoVida() === 'morto') return 'O personagem está morto: descanso não traz de volta.';
  return (Number(ficha.pv.atual) || 0) <= 0 ? 'Sem PV não há descanso longo: o livro exige ao menos 1 PV no início.' : '';
}

/** Muda a ficha como um descanso longo e devolve a frase do que aconteceu. Quem chama salva e desenha. */
export function aplicarDescansoLongo() {
  const fimEfeitos = avancarTempo(4800);
  const pvAntes = ficha.pv.atual;
  if (ficha.exaustao > 0) ficha.exaustao -= 1; // antes dos PV: o máximo depende dela
  ficha.pv.atual = pvMaxEfetivo();
  ficha.pv.temp = 0;
  ajustarQueda(pvAntes);
  ficha.morte = { sucessos: 0, falhas: 0 };
  ficha.concentracao = '';
  ficha.forma = null;
  // Companheiros também descansam.
  for (const cp of ficha.companheiros) cp.pv = Number(cp.pvMax) || cp.pv;
  for (const e of ficha.magia.espacos) e.usados = 0;
  ficha.magia.extras = Array(9).fill(0);
  ficha.magia.pactoUsados = 0;
  for (const r of ficha.recursos) if (recargaDe(r) !== 'nenhum') r.usados = 0;
  // Recupera metade do nível total em dados de vida (mínimo 1), começando pelos dados maiores.
  let recuperar = Math.max(1, Math.floor(get('nivelTotal') / 2));
  let dados = 0;
  for (const c of [...ficha.classes].sort((a, b) => tamanhoDado(b.dv) - tamanhoDado(a.dv))) {
    const volta = Math.min(recuperar, Math.max(0, Number(c.dvUsados) || 0));
    c.dvUsados -= volta;
    recuperar -= volta;
    dados += volta;
  }
  return `Descanso longo feito${dados ? ` · ${dados} dado${dados > 1 ? 's' : ''} de vida de volta` : ''}${fimEfeitos.length ? ` · ${fimEfeitos.length} efeito${fimEfeitos.length > 1 ? 's' : ''} terminou${fimEfeitos.length > 1 ? 'ram' : ''}` : ''}`;
}

// ---------- ações ----------

registrar('descanso-curto', () => abrirDescansoCurto());

registrar('descanso-longo', () => descansoLongo());

registrar('dc-dado', (alvo) => {
  const c = classePorUid(alvo.dataset.classe);
  if (!c) return;
  const livres = Math.max(0, (Number(c.nivel) || 0) - (Number(c.dvUsados) || 0));
  const antes = gastoDescanso[c.uid] || 0;
  gastoDescanso[c.uid] = Math.min(livres, Math.max(0, antes + Number(alvo.dataset.delta)));
  // Cada + gasta e já rola um dado; cada − desfaz o último.
  const lista = (rolagensDescanso[c.uid] ||= []);
  const atualizar = () => { atualizarCuraDescanso(); desenharDescanso(); };
  if (gastoDescanso[c.uid] <= antes) {
    if (gastoDescanso[c.uid] < antes) lista.pop();
    return atualizar();
  }
  // Com os próprios dados, o gasto só conta quando o número é digitado.
  gastoDescanso[c.uid] = antes;
  return comDado(`Dado de vida d${tamanhoDado(c.dv)}`, `1d${tamanhoDado(c.dv)}`, (v) => {
    gastoDescanso[c.uid] = antes + 1;
    lista.push(v);
    vibrar(15);
    atualizar();
  });
});
