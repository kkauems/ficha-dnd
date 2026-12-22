// Cartão "Conta" nos Ajustes e as ações de entrar, sincronizar, sair e apagar.
import { ficha, abaAtual, desenhar, definirFicha, avisarTrocaDeFicha } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { toast, confirmar } from '../interface.js';
import { lerPersonagem } from '../armazenamento.js';
import { conta, contaDisponivel, aoMudarConta, aoReceber, entrar, sair, sincronizarAgora, apagarTudo, iniciarConta } from './conta.js';

const trocaDeConta = () => confirmar({
  titulo: 'Entrar com outra conta?',
  texto: 'As fichas e o conteúdo próprio deste aparelho estavam ligados a outra conta Google. Se continuar, eles serão enviados para esta conta nova. Nada é apagado deste aparelho.',
  botao: 'Continuar', perigo: false,
});

function quando(ms) {
  if (!ms) return 'ainda não sincronizou';
  const min = Math.round((Date.now() - ms) / 60000);
  return min < 1 ? 'agora há pouco' : min < 60 ? `há ${min} min` : new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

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
      <p class="dica">Entre para guardar suas fichas e seu conteúdo próprio na sua conta Google e abrir tudo em outro aparelho. Sem entrar, tudo continua como hoje: salvo só neste aparelho, e funciona sem internet. Só você lê as suas fichas.</p>
      ${msg ? `<p class="dica erro" role="alert">${esc(msg)}</p>` : ''}
      <button class="botao largo" data-acao="nuvem-entrar" ${estado === 'entrando' ? 'disabled' : ''}>${estado === 'entrando' ? 'Entrando…' : 'Entrar com Google'}</button>
    </section>`;
  }
  return `
    <section class="cartao">
      <h2>Conta Google <small>${esc(STATUS[estado] || 'Sincronizada')}</small></h2>
      <p class="dica">Conectada como <strong>${esc(email)}</strong>. Última sincronização: ${quando(ultima)}.</p>
      ${msg ? `<p class="dica erro" role="alert">${esc(msg)}</p>` : ''}
      <div class="botoes">
        <button class="botao" data-acao="nuvem-sincronizar" ${estado === 'sincronizando' ? 'disabled' : ''}>Sincronizar agora</button>
        <button class="botao" data-acao="nuvem-sair">Sair</button>
      </div>
      <p class="dica abaixo">Ao sair, as fichas continuam neste aparelho. Se dois aparelhos mudarem a mesma ficha, a versão deste aparelho fica e a outra vira uma ficha “cópia da nuvem”: nada se perde.</p>
      <button class="botao largo perigo" data-acao="nuvem-apagar">Apagar minha conta e os dados da nuvem</button>
    </section>`;
}

registrar('nuvem-entrar', () => entrar(trocaDeConta));
registrar('nuvem-sincronizar', async () => {
  const rel = await sincronizarAgora();
  if (rel) toast('Fichas sincronizadas', 'sucesso');
});
registrar('nuvem-sair', () => sair());
registrar('nuvem-apagar', async () => {
  const ok = await confirmar({
    titulo: 'Apagar conta e dados da nuvem?',
    texto: 'Todas as suas fichas e o conteúdo próprio guardados na nuvem e o seu login serão apagados para sempre. O que está neste aparelho continua nele. Pode pedir para entrar com o Google de novo para confirmar.',
    botao: 'Apagar tudo da nuvem',
  });
  if (ok && await apagarTudo()) toast('Conta e dados da nuvem apagados', 'sucesso');
});

// Redesenha os Ajustes quando o estado da conta muda, e reabre a ficha se ela chegou da nuvem.
aoMudarConta(() => { if (abaAtual === 'ajustes') desenhar(); });
aoReceber((rel) => {
  const aberta = [...rel.baixadas, ...rel.apagadas].includes(ficha.id);
  if (aberta) {
    const nova = lerPersonagem(ficha.id);
    if (nova) { definirFicha(nova); avisarTrocaDeFicha(); }
  }
  desenhar();
  if (rel.conflitos.length) toast('Uma ficha mudou nos dois aparelhos. A versão da nuvem ficou como “cópia da nuvem”.', 'info', { duracao: 8000 });
});

export const iniciarNuvem = () => iniciarConta(trocaDeConta);
