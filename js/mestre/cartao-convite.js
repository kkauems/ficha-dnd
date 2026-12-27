// Cartão "Convite dos jogadores", no Grupo. Cada ficha que chega aparece no cartão do personagem (cartao-personagem.js);
// a conversa com a nuvem fica em convite.js.
import { toast, confirmar } from '../interface.js';
import { nuvemConfigurada } from '../nuvem/config.js';
import { contaAtiva, aoMudarConta } from '../nuvem/conta.js';
import { esc, M, acao, editor, redesenhar } from './estado.js';
import { CV, daCampanha, mesaDaqui, atualizar, convidar, novoCodigo, mudarEntrada, desligar, esquecer, linkDoConvite } from './convite.js';

const est = { convite: false };

function convite(mesa) {
  const vale = mesa.vence > Date.now();
  return `
      <details data-chave="convite" ${est.convite || !CV.pessoas.length ? 'open' : ''}>
        <summary>Convidar jogadores</summary>
        ${vale ? `
        <p class="mv-codigo" aria-label="Código ${[...mesa.codigo].join(' ')}">${esc(mesa.codigo)}</p>
        <p class="dica">Eles digitam em Mesa, depois Sessão. O código vale até ${new Date(mesa.vence).toLocaleString('pt-BR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}; o link não vence.</p>`
        : '<p class="dica">O código de 4 letras venceu. O link do convite continua valendo.</p>'}
        <div class="botoes">
          ${vale ? '' : '<button type="button" class="botao" data-m="convite-codigo">Novo código</button>'}
          <button type="button" class="botao" data-m="convite-copiar">Copiar link</button>
          ${navigator.share ? '<button type="button" class="botao" data-m="convite-enviar">Enviar…</button>' : ''}
        </div>
        <label class="marcador"><input type="checkbox" data-m-convite="entrada" ${mesa.entrada ? 'checked' : ''}><span>Aceitar novos jogadores</span></label>
        <button type="button" class="botao largo perigo" data-m="convite-desligar">Parar de receber as fichas</button>
      </details>`;
}

export function cartaoConvite() {
  if (!nuvemConfigurada()) return '';
  daCampanha();
  const mesa = mesaDaqui();
  const msg = CV.msg ? `<p class="dica erro" role="alert">${esc(CV.msg)}</p>` : '';
  if (!mesa || !contaAtiva()) {
    return `
    <section class="cartao mv">
      <h2>Convite dos jogadores</h2>
      <p class="dica">${mesa ? 'Entre com a sua conta Google para ver as fichas ligadas a esta campanha.' : 'Convide uma vez, e a ficha de cada jogador chega ao personagem dele sempre que for salva. Você abre a ficha inteira e não muda nada nela.'}</p>
      ${msg}
      ${contaAtiva()
        ? `<button type="button" class="botao largo" data-m="convite-criar" ${CV.ocupado ? 'disabled' : ''}>${CV.ocupado ? 'Criando o convite…' : 'Convidar jogadores'}</button>`
        : '<button type="button" class="botao largo" data-acao="nuvem-entrar">Entrar com Google</button><p class="dica abaixo">Só o mestre precisa de conta.</p>'}
    </section>`;
  }
  queueMicrotask(() => atualizar()); // lê de novo se já faz tempo, sem travar o desenho
  const n = CV.pessoas.length;
  return `
    <section class="cartao mv">
      <h2>Convite dos jogadores</h2>
      ${msg}
      ${CV.perdida ? '<button type="button" class="botao largo" data-m="convite-esquecer">Começar um convite novo</button>' : `
      <p class="dica">${n ? `${n === 1 ? '1 ficha ligada' : `${n} fichas ligadas`}. Cada uma está no cartão do personagem.` : CV.chegou ? 'Ninguém mandou a ficha ainda. Quando chegar, o personagem aparece no grupo sozinho.' : 'Procurando as fichas…'}</p>
      <button type="button" class="link" data-m="convite-atualizar" ${CV.ocupado ? 'disabled' : ''}>${CV.ocupado ? 'Atualizando…' : 'Atualizar agora'}</button>
      ${convite(mesa)}`}
    </section>`;
}

acao('convite-criar', () => { est.convite = true; return convidar(); });
acao('convite-codigo', () => novoCodigo());
acao('convite-atualizar', () => atualizar(true));
acao('convite-esquecer', () => esquecer());
acao('convite-desligar', async () => {
  if (await confirmar({ titulo: 'Parar de receber as fichas?', texto: 'As fichas que chegaram saem da nuvem e o convite deixa de valer. Os cartões do Grupo e as fichas dos jogadores continuam como estão.', botao: 'Parar' })) return desligar();
});
acao('convite-copiar', async () => {
  try { await navigator.clipboard.writeText(linkDoConvite()); toast('Link do convite copiado', 'sucesso'); } catch { toast('Não consegui copiar. Passe o código de 4 letras.', 'aviso'); }
});
acao('convite-enviar', async () => {
  try { await navigator.share({ title: M.camp.nome, text: `Ligue a sua ficha à campanha ${M.camp.nome}`, url: linkDoConvite() }); } catch (e) { if (e.name !== 'AbortError') toast('Não consegui abrir o compartilhamento.', 'erro'); }
});
editor((el, ev) => {
  const campo = el.dataset?.mConvite;
  if (!campo) return false;
  if (ev.type !== 'change') return true;
  if (campo === 'entrada') mudarEntrada(el.checked);
  return true;
});
document.addEventListener('toggle', (ev) => { if (ev.target.dataset?.chave === 'convite') est.convite = ev.target.open; }, true);
aoMudarConta(() => { if (M.aba === 'grupo') redesenhar(); });
