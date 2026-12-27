// Cartão de cada personagem no Grupo: a ficha do jogador, quando há, e o que é só do mestre (jogador, notas, contadores).
// Com ficha ligada, os números são os dela e não se editam aqui; sem ficha, o mestre preenche à mão.
import { confirmar, toast } from '../interface.js';
import { pontoCor } from '../nucleo/cor.js';
import { haQuanto } from '../nucleo/utilidades.js';
import { esc, M, acao, editor, pjPorUid } from './estado.js';
import { mudou } from './dados.js';
import { tirarDoCombate } from './combate.js';
import { fichaDoCartao, tirar } from './convite.js';
import { apagarCopia, botaoAbrirFicha, contaDoCartao, guardarCopia, lerCopia, segueFicha, temFicha } from './fichas-grupo.js';
import { htmlUsosDoCartao } from './usos.js';

const CAMPOS_PJ = [['ca', 'CA'], ['pvMax', 'PV máximo'], ['cd', 'CD de magia'], ['perc', 'Percepção passiva'], ['intu', 'Intuição passiva'], ['inv', 'Investigação passiva']];

const campo = (p, k, nome, extra = '') => `<label class="campo"><span>${nome}</span><input data-m-pj="${p.uid}" data-k="${k}" value="${esc(p[k])}" autocomplete="off" ${extra}></label>`;

/** PV de agora, quando a ficha está ligada à campanha. */
const pvDe = (p) => {
  const r = M.aoVivo?.(p.uid) || fichaDoCartao(p.uid)?.resumo;
  return r ? `PV ${r.pv}/${r.pvMax}` : '';
};

function numeros(p) {
  if (!segueFicha(p)) {
    return `
      ${campo(p, 'classe', 'Classe e nível', 'placeholder="Ex.: Guerreiro 5"').replace('class="campo"', 'class="campo m-espaco"')}
      <div class="grade-3 m-espaco">${CAMPOS_PJ.map(([k, n]) => campo(p, k, n, 'inputmode="numeric"')).join('')}</div>`;
  }
  const linha = [p.ca && `CA ${esc(p.ca)}`, p.pvMax && `PV máximo ${esc(p.pvMax)}`, p.perc && `Percepção ${esc(p.perc)}`, p.intu && `Intuição ${esc(p.intu)}`, p.inv && `Investigação ${esc(p.inv)}`, p.cd && `CD ${esc(p.cd)}`].filter(Boolean).join(' · ');
  return linha ? `<p class="dica m-dados">${linha}</p>` : '';
}

/** De onde vem a ficha e de quando ela é. */
function origem(p) {
  if (contaDoCartao(p)) {
    const f = fichaDoCartao(p.uid);
    return f ? `Ligada à campanha. Última mudança: ${haQuanto(f.em)}.` : 'Ligada à campanha.';
  }
  const copia = lerCopia(p.uid);
  if (p.link) return copia ? `Veio por link e se atualiza sozinha. Última mudança: ${haQuanto(copia.em)}.` : 'Veio por link e se atualiza sozinha.';
  return p.atualizado ? `Copiado da ficha em ${esc(p.atualizado)}.` : '';
}

/** Ficha que chegou com outro nome: une ao cartão que o mestre já tinha. */
function juntarCom(p) {
  const livres = temFicha(p) ? M.camp.pjs.filter((x) => x !== p && !temFicha(x)) : [];
  return livres.length ? `
      <label class="campo m-espaco"><span>Você já tinha um cartão deste personagem?</span>
        <select data-m-juntar="${p.uid}"><option value="">Não, é outro personagem</option>${livres.map((x) => `<option value="${x.uid}">Juntar com ${esc(x.nome || 'Sem nome')}</option>`).join('')}</select></label>` : '';
}

export function cartaoPersonagem(p) {
  const de = origem(p);
  return `
    <section class="cartao m-pj m-reg" id="pj-${p.uid}">
      <details data-chave="pj:${p.uid}" ${M.abertas.has(p.uid) ? 'open' : ''}>
      <summary><b class="h2-titulo">${pontoCor(p.cor)}${esc(p.nome || 'Sem nome')}</b><small>${[esc(p.classe), esc(p.jogador), pvDe(p)].filter(Boolean).join(' · ')}</small></summary>
      ${botaoAbrirFicha(p, 'botao largo destaque')}
      ${de ? `<p class="dica">${de}</p>` : ''}
      ${segueFicha(p) ? numeros(p) : ''}
      <div class="grade-2">${campo(p, 'nome', 'Personagem')}${campo(p, 'jogador', 'Jogador')}</div>
      ${segueFicha(p) ? '' : numeros(p)}
      <label class="campo m-espaco"><span>Notas (idiomas, vínculos, segredos)</span><textarea data-m-pj="${p.uid}" data-k="notas" rows="2">${esc(p.notas)}</textarea></label>
      ${htmlUsosDoCartao(p)}
      ${juntarCom(p)}
      <div class="mv-acoes m-espaco">
        ${temFicha(p) ? `<button type="button" class="link" data-m="ficha-soltar" data-uid="${p.uid}">Desligar a ficha</button>` : ''}
        <button type="button" class="link perigo-texto" data-m="excluir-pj" data-uid="${p.uid}">Excluir</button>
      </div>
      </details>
    </section>`;
}

/** Só números e o que vem da ficha; o cartão do mestre guarda o resto. */
const DA_FICHA = ['nome', 'classe', 'ca', 'pvMax', 'perc', 'intu', 'inv', 'cd', 'cor', 'link', 'stat', 'atualizado'];

/** Une o cartão que chegou com a ficha (`de`) ao que o mestre já tinha (`para`): fica o segundo, com a ficha do primeiro. */
export function juntar(de, para) {
  const { camp } = M;
  for (const k of DA_FICHA) para[k] = de[k];
  para.jogador ||= de.jogador;
  para.foto ||= de.foto;
  para.notas = [para.notas, de.notas].filter((t) => t.trim()).join('\n');
  if (de.usos?.length) para.usos = [...(para.usos || []), ...de.usos];
  const ligacoes = camp.mesa?.ligacoes || {};
  for (const [conta, uid] of Object.entries(ligacoes)) if (uid === de.uid) ligacoes[conta] = para.uid;
  const { lista } = camp.combate;
  const jaEsta = lista.some((x) => x.ref === para.uid);
  for (const x of lista.filter((c) => c.ref === de.uid)) if (jaEsta) tirarDoCombate(x.uid, true); else x.ref = para.uid;
  for (const x of lista) if (x.ref === para.uid) x.nome = para.nome || 'Sem nome';
  const copia = lerCopia(de.uid);
  if (copia) guardarCopia(para.uid, copia);
  camp.pjs = camp.pjs.filter((x) => x !== de);
  apagarCopia(de.uid);
}

/** Para de receber a ficha. Devolve false se a campanha não respondeu (e aí nada muda). */
async function soltar(p) {
  const conta = contaDoCartao(p);
  if (conta && !(await tirar(conta))) {
    toast('Não consegui desligar a ficha agora. Confira a internet e tente de novo.', 'erro');
    return false;
  }
  p.link = '';
  apagarCopia(p.uid);
  return true;
}
const SEM_VOLTA = ' Você deixa de receber a ficha, e a pessoa não consegue voltar por este convite.';

acao('ficha-soltar', async (alvo, uid) => {
  const p = pjPorUid(uid);
  if (!p) return;
  const ok = await confirmar({ titulo: `Desligar a ficha de ${p.nome || 'Sem nome'}?`, texto: `O cartão continua no grupo, com os últimos números e as suas notas. A ficha do jogador não muda.${contaDoCartao(p) ? SEM_VOLTA : ''}`, botao: 'Desligar' });
  if (ok && await soltar(p)) mudou();
});

acao('excluir-pj', async (alvo, uid) => {
  const p = pjPorUid(uid);
  if (!p) return;
  const ok = await confirmar({ titulo: `Tirar ${p.nome || 'este personagem'} do grupo?`, texto: `O cartão é apagado, com as suas notas. A ficha do jogador não muda.${contaDoCartao(p) ? SEM_VOLTA : ''}`, botao: 'Tirar' });
  if (!ok || !(await soltar(p))) return;
  M.camp.pjs = M.camp.pjs.filter((x) => x.uid !== uid);
  for (const x of M.camp.combate.lista.filter((c) => c.ref === uid)) tirarDoCombate(x.uid, M.larga);
  mudou();
});

editor((el, ev) => {
  if (!el.dataset?.mJuntar) return false;
  if (ev.type !== 'change' || !el.value) return true;
  const [de, para] = [pjPorUid(el.dataset.mJuntar), pjPorUid(el.value)];
  el.value = '';
  if (!de || !para) return true;
  confirmar({
    titulo: `Juntar com ${para.nome || 'Sem nome'}?`,
    texto: `Fica um cartão só: o nome e os números da ficha de ${de.nome || 'Sem nome'}, com o jogador, as notas, os contadores e o retrato que você já tinha.`,
    botao: 'Juntar',
    perigo: false,
  }).then((ok) => {
    if (!ok || !M.camp.pjs.includes(de) || !M.camp.pjs.includes(para)) return;
    juntar(de, para);
    M.abertas.delete(de.uid);
    M.abertas.add(para.uid);
    mudou();
    toast(`${para.nome || 'Personagem'}: ficha e cartão juntos`, 'sucesso');
  });
  return true;
});
