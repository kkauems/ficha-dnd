// Cartão da Forma Selvagem (Combate e Mesa): escolher a fera, jogar com a ficha dela e voltar ao normal.
// A ficha do druida não muda; as regras ficam em js/nucleo/forma.js.
import { ATRIBUTOS, comSinal, modificador, novoUid } from '../regras.js';
import { CRIATURAS } from '../dados/carregar.js';
import { ic } from '../icones.js';
import { toast, confirmar } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { get, maxRecurso, presetDe, recursoIlimitado } from '../nucleo/calculos.js';
import { registrarLista, abrirEscolha, itemEscolha } from '../nucleo/janela-escolha.js';
import { limitesForma, motivoForma, criarForma, ehElemental } from '../nucleo/forma.js';
import { abrirRolagem } from '../dados-rolagem/rolagem.js';
import { estadoVida, INCAPACITAM } from './vida.js';
import { M } from '../mestre/estado.js';
import { carregarFichas, fichaDe, htmlCriatura } from '../mestre/ficha-criatura.js';

const ND = { 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' };
const textoNd = (n) => ND[n] || String(n);

/** Bestas e elementais do SRD mais as bestas próprias. */
const candidatas = () => [
  ...CRIATURAS.filter((c) => c.grupo === 'proprio').map((c) => fichaDe({ ...c, proprio: true })),
  ...Object.values(M.fichas || {}),
].filter((c) => c && (c.tipo === 'besta' || c.tipo === 'beast' || ehElemental(c.id)));

function recursoDaForma(lim) {
  return ficha.recursos.find((r) => r.preset === 'forma-selvagem' && r.classeUid === lim.classe.uid);
}

function textoUsos(lim) {
  const r = recursoDaForma(lim);
  if (lim.nivel >= 20) return 'Usos ilimitados';
  if (!r) return '2 usos por descanso';
  const max = maxRecurso(r);
  return `${max - Math.min(max, Math.max(0, r.usados))} de ${max} usos`;
}

const botaoRolar = (tipo, arg, texto) => `<button type="button" class="botao pequeno" data-acao="forma-${tipo}" data-arg="${arg}">${texto}</button>`;

function cartaoNaForma(f) {
  const pct = Math.max(0, Math.min(100, Math.round((f.pv / f.pvMax) * 100)));
  const atrs = ATRIBUTOS.map((a) => `<button type="button" class="comp-atr" data-acao="forma-teste" data-arg="${a.id}" aria-label="Teste de ${a.nome}"><small>${a.sigla}</small><b>${atrDaForma(f, a.id)}</b><span>${comSinal(modificador(atrDaForma(f, a.id)))}</span></button>`).join('');
  const ataques = f.acoes.map((a, k) => `
    <li class="comp-ataque">
      <span class="comp-ataque-nome">${esc(a.n)}</span>
      ${a.semAcerto ? '' : botaoRolar('acerto', k, `${ic('dado')} ${comSinal(a.acerto)}`)}
      ${a.dano ? botaoRolar('dano', k, `${esc(a.dano)}${a.tipo ? ` <small>${esc(a.tipo)}</small>` : ''}`) : ''}
    </li>`).join('');
  const completa = M.fichas?.[f.id] || fichaDe({ id: f.id, proprio: true });
  if (!M.fichas) carregarFichas().then((chegou) => chegou && desenhar());
  return `
    <section class="cartao forma-selvagem ativa">
      <h2>Na forma de ${esc(f.nome)} <small>Forma Selvagem</small></h2>
      <div class="comp-topo">
        <p class="dica">Sua ficha continua igual. Dano e cura vão para a fera; a 0 PV você volta ao normal e o excesso passa para você.</p>
        <div class="comp-ca"><small>CA</small><b>${f.ca}</b></div>
      </div>
      <div class="comp-pv">
        <button type="button" class="botao" data-acao="forma-pv" data-arg="-1" aria-label="Tirar 1 PV da fera">−</button>
        <span class="comp-pv-num"><small>PV</small><b>${f.pv}</b><span>/ ${f.pvMax}</span></span>
        <button type="button" class="botao" data-acao="forma-pv" data-arg="1" aria-label="Dar 1 PV à fera">+</button>
        <div class="comp-barra"><i style="width:${pct}%"></i></div>
      </div>
      <p class="dica comp-linha"><b>Deslocamento:</b> ${esc(f.desloc || '—')}${f.sentidos ? ` · ${esc(f.sentidos)}` : ''}</p>
      <div class="comp-atrs">${atrs}</div>
      ${ataques ? `<ul class="comp-ataques">${ataques}</ul>` : ''}
      ${completa ? `<details data-chave="forma-ficha"><summary>Ficha completa de ${esc(f.nome)}</summary>${htmlCriatura(completa)}</details>` : ''}
      <button type="button" class="botao destaque largo" data-acao="forma-voltar">Voltar à forma normal</button>
    </section>`;
}

/** FOR, DES e CON são da fera; INT, SAB e CAR continuam os do druida. */
const atrDaForma = (f, id) => (['int', 'sab', 'car'].includes(id) ? Number(ficha.atr[id]) || 10 : f.atr[id]);

export function cartaoForma() {
  if (ficha.forma) return cartaoNaForma(ficha.forma);
  const lim = limitesForma(ficha);
  if (!lim) return '';
  return `
    <section class="cartao forma-selvagem">
      <h2>Forma Selvagem <small>${textoUsos(lim)}</small></h2>
      <p class="dica">Bestas de ND até ${textoNd(lim.ndMax)}${lim.voo ? '' : lim.nado ? ', sem voo' : ', sem voo nem natação'}${lim.elementais ? ', ou um elemental (gasta 2 usos)' : ''}. Dura até ${lim.horas} h.</p>
      <button type="button" class="botao largo" data-acao="forma-escolher">${ic('brilho')} Transformar em criatura</button>
    </section>`;
}

registrarLista('forma', (confere) => {
  const lim = limitesForma(ficha);
  if (!lim) return '';
  const itens = candidatas().filter((c) => !motivoForma(c, lim) && confere(c.nome, c.en))
    .sort((a, b) => b.nd - a.nd || a.nome.localeCompare(b.nome, 'pt-BR'));
  return itens.map((c) => itemEscolha('es-forma', c.id, c.nome, `ND ${textoNd(c.nd)} · CA ${c.ca} · ${c.pv} PV · ${c.desloc}`)).join('');
});

registrar('forma-escolher', async () => {
  await carregarFichas();
  if (!M.fichas) toast('Não deu para carregar as criaturas. Tente com internet uma vez.', 'aviso');
  abrirEscolha('forma', { titulo: 'Forma Selvagem', sub: 'Escolha uma criatura que você já viu.' });
});

/** Gasta os usos (criando o contador se preciso). Devolve false se a pessoa desistiu. */
async function gastarUsos(lim, qtd) {
  let r = recursoDaForma(lim);
  if (!r) {
    const p = presetDe('forma-selvagem');
    r = { uid: novoUid(), nome: p.nome, preset: p.id, classeUid: lim.classe.uid, max: p.max(lim.classe), usados: 0, recarga: 'auto', descricao: p.descricao || '' };
    ficha.recursos.push(r);
  }
  if (recursoIlimitado(r)) return true;
  if (maxRecurso(r) - r.usados < qtd) {
    const ok = await confirmar({ titulo: 'Sem usos de Forma Selvagem', texto: 'Um descanso curto recupera. Transformar mesmo assim?', botao: 'Transformar', perigo: false });
    if (!ok) return false;
  }
  r.usados = Math.min(maxRecurso(r), r.usados + qtd);
  return true;
}

registrar('es-forma', async (alvo) => {
  const lim = limitesForma(ficha);
  const cr = candidatas().find((c) => c.id === alvo.dataset.id);
  if (!lim || !cr || motivoForma(cr, lim)) return;
  $('#escolha').close();
  if (estadoVida() !== 'ok' || ficha.condicoes.some((c) => INCAPACITAM.includes(c))) return toast('Caído ou incapacitado, não dá para se transformar.', 'aviso');
  if (!(await gastarUsos(lim, ehElemental(cr.id) ? 2 : 1))) return;
  ficha.forma = criarForma(cr);
  salvarAgora(ficha);
  desenhar();
  toast(`Você virou ${cr.nome}`, 'sucesso');
});

registrar('forma-voltar', () => {
  ficha.forma = null;
  salvarAgora(ficha);
  desenhar();
  toast('De volta à forma normal', 'info');
});

registrar('forma-pv', (alvo) => {
  const f = ficha.forma;
  if (!f) return;
  f.pv = Math.min(f.pvMax, f.pv + Number(alvo.dataset.arg));
  if (f.pv <= 0) { ficha.forma = null; toast('A forma caiu: você voltou ao normal.', 'aviso'); }
  salvarAgora(ficha);
  desenhar();
});

registrar('forma-teste', (alvo) => {
  const a = ATRIBUTOS.find((x) => x.id === alvo.dataset.arg);
  if (!ficha.forma || !a) return;
  abrirRolagem({ tipo: 'd20', categoria: 'teste', daForma: true, titulo: `${ficha.forma.nome}: teste de ${a.nome}`, bonus: modificador(atrDaForma(ficha.forma, a.id)) });
});

function atacar(alvo, dano) {
  const a = ficha.forma?.acoes[Number(alvo.dataset.arg)];
  if (!a) return;
  const nome = ficha.forma.nome;
  const expr = `${a.dano} ${a.tipo}`.trim();
  if (dano) return abrirRolagem({ tipo: 'dano', daForma: true, titulo: `Dano: ${a.n} (${nome})`, expr, modo: 'normal' });
  abrirRolagem({ tipo: 'd20', categoria: 'ataque', daForma: true, titulo: `${nome}: ${a.n}`, bonus: a.acerto, danoExpr: a.dano ? expr : '', danoTitulo: `Dano: ${a.n} (${nome})` });
}
registrar('forma-acerto', (alvo) => atacar(alvo, false));
registrar('forma-dano', (alvo) => atacar(alvo, true));
