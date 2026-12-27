// Cartão "Conta" nos Ajustes e as ações de entrar, sincronizar, sair e apagar.
import * as Mestre from '../mestre.js';
import { abaAtual, desenhar, irPara } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc, haQuanto } from '../nucleo/utilidades.js';
import { toast, confirmar } from '../interface.js';
import { conta, contaDisponivel, aoMudarConta, aoReceber, entrar, sair, sincronizarAgora, apagarTudo, iniciarConta } from './conta.js';
import { erroDasPreferencias } from './preferencias.js';

const trocaDeConta = () => confirmar({
  titulo: 'Entrar com outra conta?',
  texto: 'As fichas, as campanhas e o conteúdo próprio deste aparelho estavam ligados a outra conta Google. Se continuar, eles serão enviados para esta conta nova. Nada é apagado deste aparelho.',
  botao: 'Continuar', perigo: false,
});

const quando = (ms) => (ms ? haQuanto(ms) : 'ainda não sincronizou');

const STATUS = {
  entrando: 'Entrando…', sincronizando: 'Sincronizando…', offline: 'Sem internet', erro: 'Erro ao sincronizar',
};

export function cartaoConta() {
  if (!contaDisponivel()) return '';
  const { estado, email, msg, ultima } = conta;
  if (estado === 'saiu' || estado === 'entrando') {
    return `
    <section class="cartao">
      <h2>Conta Google <small>opcional</small></h2>
      <p class="dica">Entre para guardar suas fichas, suas campanhas, seu conteúdo próprio, seus Ajustes e a organização das páginas na sua conta Google e abrir tudo em outro aparelho. Sem entrar, tudo continua como hoje: salvo só neste aparelho, e funciona sem internet. Só você lê o que é seu.</p>
      ${msg ? `<p class="dica erro" role="alert">${esc(msg)}</p>` : ''}
      <button class="botao largo" data-acao="nuvem-entrar" ${estado === 'entrando' ? 'disabled' : ''}>${estado === 'entrando' ? 'Entrando…' : 'Entrar com Google'}</button>
    </section>`;
  }
  return `
    <section class="cartao">
      <h2>Conta Google <small>${esc(STATUS[estado] || 'Sincronizada')}</small></h2>
      <p class="dica">Conectada como <strong>${esc(email)}</strong>. Última sincronização: ${quando(ultima)}.</p>
      ${msg ? `<p class="dica erro" role="alert">${esc(msg)}</p>` : ''}
      ${erroDasPreferencias() ? `<p class="dica erro" role="alert">${esc(erroDasPreferencias())}</p>` : ''}
      <div class="botoes">
        <button class="botao" data-acao="nuvem-sincronizar" ${estado === 'sincronizando' ? 'disabled' : ''}>Sincronizar agora</button>
        <button class="botao" data-acao="nuvem-sair">Sair</button>
      </div>
      <p class="dica abaixo">Ao sair, fichas e campanhas continuam neste aparelho. Se dois aparelhos mudarem a mesma ficha, a versão deste aparelho fica e a outra vira uma ficha “cópia da nuvem”: nada se perde.</p>
      <button class="botao largo perigo" data-acao="nuvem-apagar">Apagar minha conta e os dados da nuvem</button>
    </section>`;
}

registrar('nuvem-entrar', () => entrar(trocaDeConta));
registrar('nuvem-sincronizar', async () => {
  const rel = await sincronizarAgora();
  if (rel) toast('Fichas e campanhas sincronizadas', 'sucesso');
});
registrar('nuvem-sair', () => sair());
registrar('nuvem-apagar', async () => {
  const ok = await confirmar({
    titulo: 'Apagar conta e dados da nuvem?',
    texto: 'Todas as suas fichas, as campanhas e o conteúdo próprio guardados na nuvem e o seu login serão apagados para sempre. O que está neste aparelho continua nele. Pode pedir para entrar com o Google de novo para confirmar.',
    botao: 'Apagar tudo da nuvem',
  });
  if (ok && await apagarTudo()) toast('Conta e dados da nuvem apagados', 'sucesso');
});

// Redesenha os Ajustes quando o estado da conta muda, e a tela quando chegam fichas.
let avisada = ''; // a mesma falha avisa uma vez, até a sincronização dar certo
aoMudarConta(({ estado, msg }) => {
  if (abaAtual === 'ajustes') desenhar();
  if (estado === 'ok') avisada = '';
  if (estado !== 'erro' || !msg || msg === avisada) return;
  avisada = msg;
  // O cartão da conta já mostra; fora dele, ninguém saberia que as fichas pararam de ir para a nuvem.
  if (abaAtual !== 'ajustes' || Mestre.ativo()) toast(msg, 'aviso', Mestre.ativo() ? {} : { acao: { texto: 'Ver', aoClicar: () => irPara('ajustes') } });
});
aoReceber((rel) => {
  desenhar(); // a ficha aberta já foi relida (js/ui/outras-abas.js)
  if (rel.conflitos.length) toast('Uma ficha mudou nos dois aparelhos. A versão da nuvem ficou como “cópia da nuvem”.', 'info', { duracao: 8000, essencial: true });
});

export const iniciarNuvem = () => iniciarConta(trocaDeConta);
