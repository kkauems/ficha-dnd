// Aba Sessão: o convite para ligar a ficha a uma campanha e a lista das campanhas em que a pessoa está.
// A conversa com a nuvem fica em js/sessao/campanhas.js; aqui só o desenho e os botões.
import { registrar } from '../nucleo/acoes.js';
import { ficha } from '../nucleo/estado.js';
import { esc, haQuanto } from '../nucleo/utilidades.js';
import { confirmar } from '../interface.js';
import { lerPersonagem } from '../armazenamento.js';
import { S } from '../sessao/jogador.js';
import { C, aceitar, conferirSessoes, daSala, entrarNaSessao, esperandoEnvio, recusar, sairDaCampanha, trocarFicha } from '../sessao/campanhas.js';

const nomeDe = (id) => (id === ficha.id ? ficha : lerPersonagem(id))?.nome || '';
const msg = () => (C.msg ? `<p class="dica erro" role="alert">${esc(C.msg)}</p>` : '');

export function cartaoConviteCampanha() {
  if (!C.convite) return '';
  const { sala, nome } = C.convite;
  const eu = ficha.nome || 'seu personagem';
  const ja = daSala(sala);
  return `
    <section class="cartao sv-convite">
      <h2>Convite: ${esc(nome)}</h2>
      <p class="dica">O mestre passa a ver a ficha inteira de <strong>${esc(eu)}</strong>, sem a foto e o diário, e recebe as mudanças quando você salvar. Fora da sessão ao vivo ele não muda nada nela, e você pode sair quando quiser.${ja && ja.ficha !== ficha.id && nomeDe(ja.ficha) ? ` Ela entra no lugar de ${esc(nomeDe(ja.ficha))}.` : ''}</p>
      ${msg()}
      <button type="button" class="botao largo destaque" data-acao="campanha-aceitar" ${C.ocupado ? 'disabled' : ''}>${C.ocupado ? 'Mandando…' : `Mandar a ficha de ${esc(eu)}`}</button>
      <button type="button" class="botao largo" data-acao="campanha-recusar">Agora não</button>
      <p class="dica abaixo">Para mandar outra ficha, abra-a pelo nome no alto da tela e volte aqui.</p>
    </section>`;
}

function campanha(m) {
  const nome = nomeDe(m.ficha);
  const estado = !nome ? 'A ficha não está mais neste aparelho' : C.erros[m.sala] ? `Não consegui mandar: ${C.erros[m.sala]}.` : m.em ? `Ficha de ${nome} entregue ao mestre ${haQuanto(m.em)}.` : `Ficha de ${nome} ainda não enviada deste aparelho.`;
  return `
      <li class="sv-campanha">
        <div class="mv-quem"><b>${esc(m.nome)}</b><small>${esc(estado)}</small>${nome && esperandoEnvio(m.ficha) ? '<small>Há mudanças esperando o envio.</small>' : ''}</div>
        <div class="mv-acoes">
          ${m.ficha !== ficha.id ? `<button type="button" class="link" data-acao="campanha-trocar" data-sala="${m.sala}">Mandar ${esc(ficha.nome || 'a ficha aberta')} no lugar</button>` : ''}
          <button type="button" class="link perigo-texto" data-acao="campanha-sair" data-sala="${m.sala}">Sair da campanha</button>
        </div>
      </li>`;
}

/** Uma sessão aberta por campanha, para entrar sem código. Vai no alto da aba Sessão e da Mesa. */
export function cartaoSessaoAberta() {
  if (S.fase !== 'fora') return '';
  return C.lista.filter((m) => C.abertas[m.sala] && nomeDe(m.ficha)).map((m, i) => `
    <section class="cartao sv-aberta">
      <h2>${esc(m.nome)} está com sessão aberta</h2>
      <p class="dica">Com a ficha de ${esc(nomeDe(m.ficha))}.</p>
      <button type="button" class="botao largo ${i ? '' : 'destaque'}" data-acao="campanha-sessao" data-sala="${m.sala}">Entrar na sessão</button>
    </section>`).join('');
}

export function cartaoCampanhas() {
  if (!C.lista.length) return '';
  queueMicrotask(() => conferirSessoes());
  return `
    <section class="cartao">
      <h2>Suas campanhas</h2>
      ${C.convite ? '' : msg()}
      <ul class="mv-lista">${C.lista.map(campanha).join('')}</ul>
    </section>`;
}

registrar('campanha-aceitar', () => aceitar());
registrar('campanha-recusar', () => recusar());
registrar('campanha-sessao', (alvo) => entrarNaSessao(alvo.dataset.sala));
registrar('campanha-trocar', (alvo) => trocarFicha(alvo.dataset.sala));
registrar('campanha-sair', async (alvo) => {
  const m = daSala(alvo.dataset.sala);
  if (await confirmar({ titulo: `Sair de ${m.nome}?`, texto: 'O mestre deixa de receber a sua ficha, e a que ele tinha sai da nuvem. A ficha neste aparelho não muda. Para voltar, use o convite de novo.', botao: 'Sair' })) return sairDaCampanha(m.sala);
});
