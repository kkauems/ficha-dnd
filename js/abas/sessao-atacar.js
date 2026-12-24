// Ataque com alvo na sessão ao vivo: o botão "Alvo" dos ataques da Mesa, a janela de escolher em quem e com que
// números, e o cartão "Suas ações". Os números podem vir do app ou do dado da mesa, e podem ficar em branco.
import { ic } from '../icones.js';
import * as Mestre from '../mestre.js';
import { ficha, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, $$, esc, nomeAtr } from '../nucleo/utilidades.js';
import { get, ataquePorUid, ehDeMagia } from '../nucleo/calculos.js';
import { abrirRolagem, limiteCritico } from '../dados-rolagem/rolagem.js';
import { aoRolar } from '../dados-rolagem/mesa.js';
import { toast } from '../interface.js';
import { S } from '../sessao/jogador.js';
import { acoesEnviadas, mandarAcao } from '../sessao/acoes-jogador.js';
import { fraseDoPedido } from '../sessao/pedidos.js';
import { responderTeste } from '../sessao/pedidos-jogador.js';
import { minhaAgora, turnoAtual, mudarTurno } from '../sessao/turno-jogador.js';

let atual = null; // { uid do ataque, alvo, natural, critico }

/** Quem dá para atacar: a ordem de iniciativa que o mestre mostra, sem a própria pessoa e sem os caídos. */
const alvos = () => (S.mesa?.lista || []).filter((x) => x.conta !== S.conta && !(x.tipo === 'mon' && x.estado === 'caido'));
const jogando = () => S.fase === 'dentro' && !Mestre.ativo() && ficha.id === S.dados.ficha;

/** Só em combate numa sessão. */
export function botaoAtacar(a) {
  if (!jogando() || !alvos().length) return '';
  return `<button class="botao pequeno destaque" data-acao="atacar" data-uid="${a.uid}">${ic('brilho')} Alvo</button>`;
}

const chip = (acao, v, rotulo, ligado) => `<button type="button" class="tag todas" data-acao="${acao}" data-v="${esc(v)}" aria-pressed="${ligado}">${esc(rotulo)}</button>`;
const numero = (id, rotulo, rolar) => `
  <div class="at-numero">
    <label class="campo"><span>${rotulo}</span><input id="${id}" type="number" inputmode="numeric" placeholder="Do dado ou em branco"></label>
    <button type="button" class="botao" data-acao="${rolar}">${ic('dado')} Rolar</button>
  </div>`;

/** `pedido`: o mestre pediu uma rolagem de acerto ou de dano; o alvo, se houver, é o dele. */
export function abrir(uid, pedido = null, { expr = '' } = {}) {
  const a = ataquePorUid(uid);
  if (!a || !jogando()) return;
  const lista = alvos();
  const parte = pedido?.q || '';
  // Ataque que pede resistência pode pegar vários: o teste é de cada alvo, e quem decide é o mestre.
  const resist = !pedido && a.modo === 'resist';
  atual = { uid, pedido, expr, natural: 0, resist, certo: parte === 'dano' || a.modo === 'auto', alvo: pedido ? pedido.alvo || '' : lista.length === 1 ? lista[0].id : '' };
  atual.alvos = new Set(atual.alvo ? [atual.alvo] : []);
  const acerto = !atual.certo && !resist && parte !== 'dano';
  $('#at-titulo').textContent = a.nome || 'Ataque';
  $('#at-corpo').innerHTML = `
    ${pedido ? `<p class="dica">${esc(fraseDoPedido(pedido))}.</p>` : `<div class="cj-alvos"><b>Em quem?${resist ? ' <small>pode marcar vários</small>' : ''}</b>
      <div class="tags" role="group" aria-label="Alvo">${lista.map((x) => chip('at-alvo', x.id, x.nome, x.id === atual.alvo)).join('')}</div></div>`}
    ${atual.certo && !pedido ? '<p class="dica">Acerta sempre.</p>' : ''}
    ${resist ? `<p class="dica">Resistência de ${esc(nomeAtr(a.resistAtr))}, CD ${esc(String(get('cdAtaque', uid)))}.</p>` : ''}
    ${acerto ? `${numero('at-acerto', 'Total do ataque', 'at-rolar')}
    <div class="tags" role="group" aria-label="Dado natural">${chip('at-natural', 20, '20 natural', false)}${chip('at-natural', 1, '1 natural', false)}</div>` : ''}
    ${parte === 'acerto' ? '' : numero('at-dano', 'Dano', 'at-rolar-dano')}
    <button type="button" class="botao largo destaque" data-acao="at-mandar">Mandar ao mestre</button>
    <p class="dica">${pedido ? 'O mestre vê o resultado.' : 'Só o mestre vê os números. Em branco, vocês resolvem na conversa.'}</p>`;
  if (!$('#atacar').open) $('#atacar').showModal();
}

/** Rolagem de acerto ou dano pedida pelo mestre: primeiro, com qual ataque ou magia. */
export function atacarPorPedido(pedido) {
  if (!pedido || !jogando()) return;
  const lista = ficha.ataques.filter((a) => (pedido.q === 'dano' ? true : a.modo !== 'resist' && a.modo !== 'auto'));
  if (lista.length === 1) return abrir(lista[0].uid, pedido);
  atual = { pedido };
  $('#at-titulo').textContent = fraseDoPedido(pedido);
  $('#at-corpo').innerHTML = `
    ${lista.map((a) => `<button type="button" class="cj-opcao" data-acao="at-com" data-uid="${a.uid}"><b>${esc(a.nome || 'Ataque')}</b></button>`).join('')}
    ${lista.length ? '' : '<p class="dica">Sua ficha não tem ataque para isso. Role o dado da mesa e mande o total no cartão.</p>'}`;
  $('#atacar').showModal();
}

function marcarNatural(n) {
  atual.natural = n;
  $$('[data-acao="at-natural"]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === n)));
}

// O que sair na janela de rolagem para este ataque entra nos campos.
aoRolar((r, totais) => {
  if (!atual?.uid || !$('#atacar')?.open || r.uid !== atual.uid) return;
  if (r.tipo === 'dano') { if ($('#at-dano')) $('#at-dano').value = totais[totais.length - 1]; return; }
  if (r.categoria !== 'ataque' || !$('#at-acerto')) return;
  $('#at-acerto').value = totais[0];
  const n = r.naturais[0];
  marcarNatural(n === 20 || n >= (ehDeMagia(atual.uid) ? 20 : limiteCritico()) ? 20 : n === 1 ? 1 : 0);
});

registrar('atacar', (alvo) => abrir(alvo.dataset.uid));
registrar('at-com', (alvo) => abrir(alvo.dataset.uid, atual.pedido));
registrar('at-alvo', (alvo) => {
  const v = alvo.dataset.v;
  if (atual.resist) {
    if (atual.alvos.has(v)) atual.alvos.delete(v); else atual.alvos.add(v);
    return alvo.setAttribute('aria-pressed', String(atual.alvos.has(v)));
  }
  atual.alvo = v;
  $$('[data-acao="at-alvo"]').forEach((b) => b.setAttribute('aria-pressed', String(b === alvo)));
});
registrar('at-natural', (alvo) => marcarNatural(atual.natural === Number(alvo.dataset.v) ? 0 : Number(alvo.dataset.v)));
registrar('at-rolar', () => {
  const a = ataquePorUid(atual.uid);
  abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: `Ataque: ${a.nome || 'ataque'}`, bonus: get('acerto', a.uid), uid: a.uid });
});
registrar('at-rolar-dano', () => {
  const a = ataquePorUid(atual.uid);
  // Um raio por vez: cada um é um ataque com o seu alvo.
  abrirRolagem({ tipo: 'dano', titulo: `Dano: ${a.nome || 'ataque'}`, uid: a.uid, expr: String(atual.expr || get('dano', a.uid)).replace(/^\d+×\s*/, ''), modo: atual.natural === 20 ? 'critico' : 'normal' });
});
registrar('at-mandar', () => {
  const { pedido } = atual;
  const marcados = pedido ? (pedido.alvo ? [{ id: pedido.alvo, nome: pedido.alvoNome }] : [])
    : alvos().filter((y) => (atual.resist ? atual.alvos.has(y.id) : y.id === atual.alvo));
  if (!marcados.length && !pedido) return toast('Escolha o alvo.', 'aviso');
  const a = ataquePorUid(atual.uid);
  const acerto = $('#at-acerto')?.value ?? '';
  const dano = $('#at-dano')?.value ?? '';
  if (pedido) {
    const valor = pedido.q === 'acerto' ? acerto : dano;
    if (valor === '') return toast('Role ou digite o resultado.', 'aviso');
    responderTeste(pedido.id, valor, atual.natural);
  }
  const resist = atual.resist ? { cd: get('cdAtaque', a.uid), atr: a.resistAtr } : {};
  for (const x of marcados) mandarAcao({ alvo: x.id, alvoNome: x.nome, nome: a.nome || 'Ataque', dt: a.tipoDano || '', certo: atual.certo, acerto, natural: atual.natural, dano, ...resist });
  if (marcados.length && minhaAgora() && !turnoAtual().acao) mudarTurno({ acao: 'ação' });
  atual = null;
  $('#atacar').close();
  desenhar();
  const nomes = marcados.map((x) => x.nome).join(', ');
  toast(nomes ? `Mandado ao mestre: ${a.nome || 'ataque'} em ${nomes}` : 'Resultado mandado ao mestre', 'sucesso');
});

/** O que foi mandado ao mestre e o que ele respondeu. */
export function cartaoAcoesEnviadas() {
  const lista = jogando() ? acoesEnviadas().filter((a) => a.tipo !== 'mover' && a.tipo !== 'fim').slice(0, 5) : [];
  if (!lista.length) return '';
  return `
    <section class="cartao">
      <h2>Suas ações</h2>
      <ul class="sv-acoes">${lista.map((a) => `<li><span>${esc(a.nome)} em ${esc(a.alvoNome)}</span>${a.res ? `<b>${esc(a.res)}</b>` : '<small>esperando o mestre</small>'}</li>`).join('')}</ul>
    </section>`;
}
