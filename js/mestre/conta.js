// Campanhas na conta Google: a mesma campanha no computador e no celular do mestre, com a imagem do mapa.
// As regras de quem vence são as das fichas (js/nuvem/sincronia.js): nada é sobrescrito sem cópia.
import { toast } from '../interface.js';
import { haQuanto } from '../nucleo/utilidades.js';
import { nuvemConfigurada } from '../nuvem/config.js';
import { conta, contaAtiva, metaCom, registrarPasta, agendar, aoMudarConta } from '../nuvem/conta.js';
import { guardarTexto, textoDaImagem } from '../mapa/imagem.js';
import { emprestar } from '../proprio/catalogo.js';
import { imagensDe } from './cenas-regras.js';
import { soltarImagens } from './imagens.js';
import { M, esc, novoId, redesenhar } from './estado.js';
import { apagarCamp, chCamp, gravarCamp, indice, lerCamp, lerJSON, gravar, listarCampanhas, normalizarCamp } from './dados.js';

const CH_IMAGENS = 'ficha-dnd:mapas-na-conta'; // imagens que já estão na nuvem
let recebendo = false; // o que chega da nuvem não volta para ela

const local = {
  ids: indice,
  ler: (id) => localStorage.getItem(chCamp(id)),
  // Guarda já no formato atual: abrir a campanha não pode parecer uma mudança.
  gravar: (id, texto) => semDevolver(() => guardar({ ...normalizarCamp(JSON.parse(texto)), id })),
  apagar: (id) => semDevolver(() => { soltarImagem(lerCamp(id)); apagarCamp(id); }),
  ...metaCom('ficha-dnd:sync-campanha:'),
  copiar(texto) {
    const c = normalizarCamp({ ...JSON.parse(texto), id: novoId() });
    c.nome = `${c.nome} (cópia da nuvem)`;
    semDevolver(() => guardar(c));
    return c.id;
  },
};
/** Sem espaço, a sincronização precisa saber que não guardou (senão destruiria a versão da nuvem). */
function guardar(c) {
  if (!gravarCamp(c)) throw new Error('Sem espaço neste aparelho para guardar a campanha da nuvem.');
}
function semDevolver(fn) {
  recebendo = true;
  try { fn(); } finally { recebendo = false; }
}

/** Apaga as imagens de mapa da campanha excluída, se nenhuma outra usa (a "cópia da nuvem" usa). */
export function soltarImagem(camp) {
  if (camp) soltarImagens(imagensDe(camp), camp.id);
}

/** Manda as imagens de mapa que faltam na nuvem, traz as que faltam aqui e apaga as que ninguém usa mais. */
async function acertarImagens({ imagens }) {
  const naConta = new Set(lerJSON(CH_IMAGENS) || []);
  const usadas = new Set(listarCampanhas().flatMap(imagensDe));
  let chegou = false;
  for (const id of usadas) {
    const aqui = await textoDaImagem(id);
    if (aqui && !naConta.has(id)) await imagens.gravar(id, aqui);
    else if (!aqui) {
      const texto = await imagens.ler(id);
      if (!texto) continue; // ainda não subiu do outro aparelho
      await guardarTexto(texto, id);
      chegou = true;
    }
    naConta.add(id);
  }
  for (const id of naConta) if (!usadas.has(id)) { await imagens.apagar(id); naConta.delete(id); }
  gravar(CH_IMAGENS, [...naConta]);
  if (chegou) redesenhar();
}

async function depois(rel, fb) {
  const aberta = M.camp?.id;
  if (aberta && (rel.baixadas.includes(aberta) || rel.apagadas.includes(aberta))) await relerAberta();
  if (rel.conflitos.length) toast('A campanha mudou nos dois aparelhos. A versão da nuvem ficou como “cópia da nuvem”.', 'info', { duracao: 8000, essencial: true });
  await acertarImagens(fb);
}

/** A campanha aberta mudou por fora (nuvem ou outra aba): relê, para não gravar a versão velha por cima. */
async function relerAberta() {
  const nova = lerCamp(M.camp.id);
  if (nova) {
    M.camp = nova;
    emprestar('campanha', M.camp.proprio); // monstros próprios que vieram com ela
    redesenhar();
    return;
  }
  const { nome } = M.camp;
  M.camp = null; // antes de sair: sair() gravaria a campanha de novo
  const { sair } = await import('./campanha.js');
  sair();
  M.ctx.render();
  toast(`${nome} foi excluída em outro aparelho`, 'info', { duracao: 6000, essencial: true });
}
globalThis.window?.addEventListener('storage', (ev) => { if (M.camp && ev.key === chCamp(M.camp.id)) relerAberta(); });

registrarPasta({ tipo: 'campanhas', local, remoto: (fb) => fb.campanhas, espera: 15000, depois });
globalThis.window?.addEventListener('campanha-gravada', (ev) => { if (!recebendo) agendar('campanhas', ev.detail); });
// A lista vale para uma conta só: noutra, ou depois de apagada, as imagens precisam subir de novo.
for (const ev of ['conta-apagada', 'conta-trocada']) globalThis.window?.addEventListener(ev, () => localStorage.removeItem(CH_IMAGENS));
aoMudarConta(() => { if (M.aba === 'campanha' || M.aba === 'ajustes') redesenhar(); });

/** Na aba Campanha: onde ela está guardada. */
export function textoDaConta() {
  if (!nuvemConfigurada()) return '<p class="dica">A campanha fica salva só neste aparelho, separada das fichas. Guarde uma cópia de vez em quando.</p>';
  if (!contaAtiva()) {
    return `<p class="dica">Só neste aparelho, separada das fichas. Com a sua conta Google, ela abre também no outro aparelho em que você mestra.</p>
      <button type="button" class="botao largo" data-acao="nuvem-entrar">Entrar com Google</button>`;
  }
  const e = conta.erros.campanhas;
  if (e) return `<p class="dica erro" role="alert">A campanha não está indo para a sua conta: ${esc(e.code === 'permission-denied' ? 'as regras novas do Firestore ainda não foram publicadas no Firebase' : e.message)}. Por enquanto, ela fica só neste aparelho.</p>`;
  return `<p class="dica">Neste aparelho e na sua conta Google${conta.ultima ? `. Última sincronização: ${haQuanto(conta.ultima)}` : ''}. Para abrir em outro aparelho, entre lá com a mesma conta.</p>
      <button type="button" class="botao largo" data-acao="nuvem-sincronizar">Sincronizar agora</button>`;
}
