// Cartão "Sessão ao vivo" do mestre: código, quem entrou, o que os jogadores veem. Também o trecho
// "Para os jogadores" na ficha de cada inimigo. A conexão fica em js/mestre/ao-vivo.js.
import { CONDICOES } from '../regras.js';
import { toast, confirmar } from '../interface.js';
import { nuvemConfigurada } from '../nuvem/config.js';
import { contaAtiva, aoMudarConta } from '../nuvem/conta.js';
import { QUANDO_MAPA, mapaAparece, naNevoa } from '../sessao/mapa.js';
import { pintarNevoa } from '../mapa/regras.js';
import { mapaVisto, temPendencia } from '../mapa/rascunho.js';
import { linhaEnvio } from './mapa-envio.js';
import { esc, M, combPorUid, acao, editor, redesenhar } from './estado.js';
import { mudou, salvarCamp } from './dados.js';
import { AV, sessaoDaqui, abrir, encerrar, mudarEntrada, remover, mudarOpcao, ligar, linkDaSessao, conferir } from './ao-vivo.js';
import { htmlLigar } from './ligacoes.js';

const nomeCond = (k) => CONDICOES.find((c) => c.id === k)?.nome || k;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** PV, condições e concentração de quem está na sessão, em uma linha. */
export function linhaAoVivo(r) {
  const nivel = r.pv <= 0 ? 'zero' : r.pv <= r.pvMax / 2 ? 'meio' : '';
  const forma = r.forma ? ` · ${textoForma(r.forma)}` : '';
  return `PV <b class="${nivel}">${r.pv}</b>/${r.pvMax}${r.temp ? ` +${r.temp} temp.` : ''}${forma}`;
}

/** Druida na Forma Selvagem: em quem virou, com os PV e a CA da fera. */
export const textoForma = (f) => `<b class="sinal-forma">Transformado em ${esc(f.nome)}</b> (PV ${f.pv}/${f.max}, CA ${f.ca})`;

function participante(p) {
  const { resumo: r, conta } = p;
  const estado = [r.morto && 'Morto', ...r.cond.map(nomeCond), r.exaustao && `Exaustão ${r.exaustao}`, r.conc && `Concentrado: ${r.conc}`].filter(Boolean).join(', ');
  return `
    <li class="mv-pessoa">
      <div class="mv-quem"><b>${esc(r.nome || 'Sem nome')}</b><small>${[r.ca && `CA ${esc(r.ca)}`, linhaAoVivo(r)].filter(Boolean).join(' · ')}</small>${estado ? `<small>${esc(estado)}</small>` : ''}</div>
      <button type="button" class="icone perigo" data-m="vivo-remover" data-conta="${esc(conta)}" aria-label="Tirar ${esc(r.nome || 'esta pessoa')} da sessão">✕</button>${htmlLigar(AV.sess.ligacoes, p, 'data-m-vivo')}
    </li>`;
}

/** Quem os jogadores não estão vendo, e o botão para mostrar. */
function escondidos() {
  const { combate } = M.camp;
  const n = combate.lista.filter((x) => x.oculto).length;
  const antes = combate.vez ? 0 : combate.lista.filter((x) => x.tipo === 'mon' && !x.aliado && !x.oculto).length;
  const nevoa = mapaAparece(combate, AV.sess.opcoes.mapa) && (combate.vez || combate.aVista) ? combate.lista.filter((x) => !x.oculto && naNevoa(combate.mapa, x)).length : 0;
  const aviso = (texto, acao, nome) => `<p class="mv-escondidos">${texto} <button type="button" class="link" data-m="${acao}">${nome}</button></p>`;
  return [
    n && aviso(`${plural(n, 'criatura escondida', 'criaturas escondidas')} dos jogadores.`, 'vivo-mostrar', 'Mostrar'),
    antes && (combate.aVista
      ? aviso('Os jogadores já veem os inimigos, antes do combate.', 'vivo-antes', 'Esconder')
      : aviso(`Os jogadores ainda não veem ${antes === 1 ? 'o inimigo' : `os ${antes} inimigos`}: o combate não começou.`, 'vivo-antes', 'Mostrar já')),
    nevoa && aviso(`${plural(nevoa, 'inimigo está', 'inimigos estão')} na névoa do mapa e os jogadores não ${nevoa === 1 ? 'o veem' : 'os veem'}.`, 'vivo-revelar', 'Revelar no mapa'),
  ].filter(Boolean).join('');
}

/** Para o cartão do alto da Mesa: o que os jogadores não estão vendo, com a sessão aberta. */
export const avisosAoVivo = () => (AV.fase === 'aberta' && sessaoDaqui() ? escondidos() : '');

export function cartaoAoVivo() {
  if (!nuvemConfigurada()) return '';
  conferir();
  const s = sessaoDaqui();
  const msg = AV.msg ? `<p class="dica erro" role="alert">${esc(AV.msg)}</p>` : '';
  if (!s || AV.fase === 'fechada') {
    const outra = AV.sess && !s ? `<p class="dica">A sessão ${esc(AV.sess.codigo)}, de outra campanha, está aberta. Abrir uma aqui encerra aquela.</p>` : '';
    return `
    <section class="cartao mv">
      <h2>Sessão ao vivo</h2>
      <p class="dica">Os jogadores entram com um código de 4 letras e acompanham o combate no celular. Você vê PV, CA e condições deles. Quem joga no papel continua igual.</p>
      ${outra}${msg}
      ${contaAtiva()
        ? '<button type="button" class="botao largo" data-m="vivo-abrir">Abrir sessão</button>'
        : '<button type="button" class="botao largo" data-acao="nuvem-entrar">Entrar com Google</button><p class="dica abaixo">Só o mestre precisa de conta para abrir a sessão.</p>'}
    </section>`;
  }
  if (AV.fase === 'abrindo') return `<section class="cartao mv"><h2>Sessão ao vivo ${s ? `<small>${s.codigo}</small>` : ''}</h2><p class="dica">Conectando…</p></section>`;
  const lista = AV.participantes;
  return `
    <section class="cartao mv">
      <h2>Sessão ao vivo <small>${s.codigo} · ${plural(lista.length, 'jogador', 'jogadores')}</small></h2>
      ${AV.semRede ? '<p class="dica erro">Sem internet. Os jogadores veem o que mudar quando a conexão voltar.</p>' : msg}
      ${M.larga || !M.camp.combate.mapa || !temPendencia(M.camp.combate) ? '' : linhaEnvio() /* no celular não há cartão do mapa */}
      <details data-chave="vivo" ${AV.aberto ? 'open' : ''}>
        <summary>Código, jogadores e opções</summary>
        <p class="mv-codigo" aria-label="Código ${[...s.codigo].join(' ')}">${s.codigo}</p>
        <div class="botoes">
          <button type="button" class="botao" data-m="vivo-copiar">Copiar link</button>
          ${navigator.share ? '<button type="button" class="botao" data-m="vivo-enviar">Enviar…</button>' : ''}
        </div>
        ${lista.length ? `<ul class="mv-lista">${lista.map(participante).join('')}</ul>` : '<p class="dica">Ninguém entrou ainda. No app deles: Aventura, depois Sessão.</p>'}
        <label class="marcador"><input type="checkbox" data-m-vivo="entrada" ${s.entrada ? 'checked' : ''}><span>Aceitar novos jogadores</span></label>
        <div class="grade-2 m-espaco">
          <label class="campo"><span>PV do grupo, para os jogadores</span><select data-m-vivo="grupo">
            <option value="exato" ${s.opcoes.grupo === 'exato' ? 'selected' : ''}>Números exatos</option>
            <option value="aprox" ${s.opcoes.grupo === 'aprox' ? 'selected' : ''}>Só ferido ou caído</option></select></label>
          <label class="campo"><span>Inimigos, para os jogadores</span><select data-m-vivo="inimigos">
            <option value="aprox" ${s.opcoes.inimigos === 'aprox' ? 'selected' : ''}>Ferido ou caído</option>
            <option value="nada" ${s.opcoes.inimigos === 'nada' ? 'selected' : ''}>Só quando caem</option></select></label>
          <label class="campo"><span>Mapa, para os jogadores</span><select data-m-vivo="mapa">
            ${Object.entries(QUANDO_MAPA).map(([v, nome]) => `<option value="${v}" ${(s.opcoes.mapa || 'combate') === v ? 'selected' : ''}>${nome}</option>`).join('')}</select></label>
          <label class="campo"><span>Ataques dos jogadores</span><select data-m-vivo="acoes">
            <option value="confirmar" ${s.opcoes.acoes !== 'auto' ? 'selected' : ''}>Eu confirmo o dano</option>
            <option value="auto" ${s.opcoes.acoes === 'auto' ? 'selected' : ''}>Dano entra sozinho</option></select></label>
          <label class="campo"><span>Movimento dos jogadores, no mapa</span><select data-m-vivo="movimento">
            <option value="livre" ${s.opcoes.movimento !== 'travado' ? 'selected' : ''}>Na vez, sem perguntar</option>
            <option value="travado" ${s.opcoes.movimento === 'travado' ? 'selected' : ''}>Travado</option></select></label>
        </div>
        <p class="dica abaixo">PV e CA dos inimigos nunca são enviados. Eles aparecem para os jogadores com “Começar combate” ou “Mostrar já”.</p>
        <p class="dica">Aliados aparecem desde já, mesmo na névoa, com o estado (ferido, caído) e sem os números.</p>
        <button type="button" class="botao largo perigo" data-m="vivo-encerrar">Encerrar sessão</button>
      </details>
    </section>`;
}

/** No cartão do mapa, com a sessão aberta: se os jogadores estão vendo este mapa, e o botão para mudar. */
export function linhaMapaAoVivo() {
  const s = AV.fase === 'aberta' && sessaoDaqui();
  if (!s) return '';
  const combate = { ...M.camp.combate, mapa: mapaVisto(M.camp.combate) };
  const botao = (v, nome) => `<button type="button" class="link" data-m="vivo-mapa" data-v="${v}">${nome}</button>`;
  if (mapaAparece(combate, s.opcoes.mapa)) return `<p class="dica mv-mapa">Os jogadores estão vendo este mapa${combate.mapa.nevoa === null ? '' : ', sem o que está na névoa'}. ${botao('nao', 'Esconder')}</p>`;
  if (s.opcoes.mapa === 'nao') return `<p class="dica mv-mapa">Os jogadores não veem este mapa. ${botao(combate.vez ? 'combate' : 'sempre', 'Mostrar')}</p>`;
  return `<p class="dica mv-mapa">Os jogadores vão ver este mapa quando o combate começar. ${botao('sempre', 'Mostrar já')} ${botao('nao', 'Não mostrar')}</p>`;
}

/** Na ficha do inimigo: esconder dos jogadores e o nome que eles veem. */
export function htmlParaJogadores(x) {
  if (x.tipo !== 'mon' || !(sessaoDaqui() || x.oculto || x.apelido)) return '';
  return `
    <h3 class="pers-secao">Para os jogadores</h3>
    <label class="marcador"><input type="checkbox" data-m-vivo="oculto" data-uid="${x.uid}" ${x.oculto ? 'checked' : ''}><span>Escondido na sessão ao vivo</span></label>
    <label class="campo m-espaco"><span>Nome que eles veem</span><input data-m-vivo="apelido" data-uid="${x.uid}" value="${esc(x.apelido || '')}" placeholder="${esc(x.nome)}" autocomplete="off"></label>`;
}

acao('vivo-abrir', async () => {
  if (AV.sess && !sessaoDaqui() && !(await confirmar({ titulo: 'Abrir a sessão aqui?', texto: `A sessão ${AV.sess.codigo}, de outra campanha, será encerrada e os jogadores saem dela.`, botao: 'Abrir aqui', perigo: false }))) return;
  return abrir();
});
acao('vivo-encerrar', async () => {
  if (await confirmar({ titulo: 'Encerrar a sessão?', texto: 'Os jogadores saem e o código deixa de valer. O combate, o grupo e as fichas continuam como estão.', botao: 'Encerrar' })) return encerrar();
});
acao('vivo-remover', async (alvo) => {
  const nome = AV.participantes.find((p) => p.conta === alvo.dataset.conta)?.resumo.nome || 'esta pessoa';
  if (await confirmar({ titulo: `Tirar ${nome} da sessão?`, texto: 'A pessoa deixa de ver a mesa e não consegue voltar com o mesmo código. A ficha dela não muda.', botao: 'Tirar' })) return remover(alvo.dataset.conta);
});
acao('vivo-mostrar', () => {
  for (const x of M.camp.combate.lista) x.oculto = false;
  mudou();
});
acao('vivo-antes', () => {
  const { combate } = M.camp;
  combate.aVista = !combate.aVista;
  mudou();
});
acao('vivo-revelar', () => {
  const { mapa, lista } = M.camp.combate;
  for (const x of lista.filter((c) => !c.oculto && naNevoa(mapa, c))) {
    const [a, b, l] = mapa.pecas[x.uid];
    pintarNevoa(mapa, [a, b], [a + l - 1, b + l - 1], true);
  }
  mudou();
});
acao('vivo-mapa', (alvo) => mudarOpcao('mapa', alvo.dataset.v));
acao('vivo-copiar', async () => {
  try { await navigator.clipboard.writeText(linkDaSessao()); toast('Link da sessão copiado', 'sucesso'); } catch { toast(`Passe o código ${AV.sess.codigo}`, 'info', { essencial: true }); }
});
acao('vivo-enviar', async () => {
  try { await navigator.share({ title: `Sessão ${AV.sess.codigo}`, text: `Entre na sessão com o código ${AV.sess.codigo}`, url: linkDaSessao() }); } catch (e) { if (e.name !== 'AbortError') toast('Não consegui abrir o compartilhamento.', 'erro'); }
});

editor((el, ev) => {
  const campo = el.dataset?.mVivo;
  if (!campo) return false;
  if (campo === 'oculto' || campo === 'apelido') {
    const x = combPorUid(el.dataset.uid);
    if (!x) return true;
    x[campo] = campo === 'oculto' ? el.checked : el.value;
    if (ev.type === 'change') mudou(); else if (campo === 'apelido') salvarCamp();
    return true;
  }
  if (ev.type !== 'change') return true;
  if (campo === 'entrada') mudarEntrada(el.checked);
  else if (campo === 'ligar') ligar(el.dataset.conta, el.value);
  else mudarOpcao(campo, el.value);
  return true;
});
document.addEventListener('toggle', (ev) => { if (ev.target.dataset?.chave === 'vivo') AV.aberto = ev.target.open; }, true);
aoMudarConta(redesenhar);
