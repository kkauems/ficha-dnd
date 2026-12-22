// Consulta do mestre vinda do Caldeirão de Tasha (data/mestre-tasha.json, resumos próprios): conversa com
// criaturas, patronos do grupo, perigos, regiões e sessão zero. Sem tela: o desenho fica em js/mestre/referencia-tasha.js.
import { carregarDados } from './carregar.js';

const TUDO = await carregarDados('mestre-tasha');
const doGrupo = (g) => TUDO.filter((x) => x.grupo === g);

export const CONVERSAS = doGrupo('conversa'), PATRONOS = doGrupo('patrono'), PERIGOS = doGrupo('perigo');
/** Perigo natural resolvido com as regras de uma magia (`magia` é o id no catálogo). */
export const EQUIVALENTES = doGrupo('equivalente');
export const REGIOES = doGrupo('regiao'), FENOMENOS = doGrupo('fenomeno'), SESSAO_ZERO = doGrupo('sessao-zero');

/** CD para lembrar ou pesquisar o que uma criatura quer: 10 + ND (as frações não contam). */
export const cdPesquisa = (nd) => 10 + Math.floor(Math.max(0, Number(nd) || 0));

/** Roteiro da sessão zero em texto, para preencher no Diário. */
export const roteiroSessaoZero = () => SESSAO_ZERO.map((s) => `${s.nome.toUpperCase()}\n${s.itens.map((i) => `- ${i}: `).join('\n')}`).join('\n\n');
