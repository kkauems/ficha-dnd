// Liga quem mandou a ficha (na sessão ao vivo ou na campanha) aos cartões do Grupo e mantém os números em dia.
// ligacoes = {conta: uid do cartão}; pessoa = {conta, resumo, em}. O caminho é só da ficha para o cartão.
import { M, esc } from './estado.js';
import { pjNovo } from './dados.js';

const DO_CARTAO = ['classe', 'ca', 'perc', 'intu', 'inv', 'cd', 'cor'];
const mesmo = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const cartaoDe = (ligacoes, conta) => M.camp.pjs.find((x) => x.uid === ligacoes[conta]);

export const contaDe = (ligacoes, pjUid) => Object.entries(ligacoes || {}).find(([, pj]) => pj === pjUid)?.[0] || '';

function atualizarCartao(ligacoes, { conta, resumo }) {
  const pj = cartaoDe(ligacoes, conta);
  if (!pj) return false;
  const novo = { ...Object.fromEntries(DO_CARTAO.map((k) => [k, resumo[k]])), pvMax: String(resumo.pvMax) };
  if (Object.entries(novo).every(([k, v]) => pj[k] === v)) return false;
  Object.assign(pj, novo, { atualizado: new Date().toLocaleDateString('pt-BR') });
  return true;
}

/** Liga cada pessoa ao cartão de mesmo nome e atualiza os números. Devolve true se algum cartão mudou. */
export function ligarPessoas(ligacoes, pessoas) {
  let mudou = false;
  for (const p of pessoas) {
    if (!cartaoDe(ligacoes, p.conta)) {
      delete ligacoes[p.conta];
      const livre = M.camp.pjs.find((x) => p.resumo.nome.trim() && mesmo(x.nome, p.resumo.nome) && !contaDe(ligacoes, x.uid));
      if (livre) ligacoes[p.conta] = livre.uid;
    }
    mudou = atualizarCartao(ligacoes, p) || mudou;
  }
  return mudou;
}

/** Escolha do mestre: `pjUid` é um cartão do Grupo, 'novo' (cria um) ou '' (ninguém). */
export function ligarA(ligacoes, pessoa, pjUid) {
  let uid = pjUid;
  if (uid === 'novo') {
    const pj = pjNovo({ nome: pessoa.resumo.nome });
    M.camp.pjs.push(pj);
    uid = pj.uid;
  }
  for (const [c, pj] of Object.entries(ligacoes)) if (pj === uid) delete ligacoes[c];
  if (uid) ligacoes[pessoa.conta] = uid; else delete ligacoes[pessoa.conta];
  atualizarCartao(ligacoes, pessoa);
}

/** "No Grupo, é": só aparece quando o nome da ficha não bate com o do cartão. `campo` = atributo do select. */
export function htmlLigar(ligacoes, { conta, resumo }, campo) {
  const ligado = cartaoDe(ligacoes, conta);
  if (ligado && mesmo(ligado.nome, resumo.nome)) return '';
  const livres = M.camp.pjs.filter((x) => x === ligado || !Object.values(ligacoes).includes(x.uid));
  return `
      <label class="campo"><span>No Grupo, é</span>
        <select ${campo}="ligar" data-conta="${esc(conta)}">
          <option value="">Ninguém ainda</option>
          ${livres.map((x) => `<option value="${x.uid}" ${x === ligado ? 'selected' : ''}>${esc(x.nome || 'Sem nome')}</option>`).join('')}
          <option value="novo">+ Cartão novo no Grupo</option>
        </select></label>`;
}
