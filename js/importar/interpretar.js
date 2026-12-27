// Decide como ler o que saiu do PDF ({ itens, campos } de js/importar/pdf.js) e junta as leituras:
// nomes de campo conhecidos (ficha oficial, D&D Beyond), modelo padrão achatado e, no resto, a leitura geral por nome.
import { extrairDeTexto } from './extrair-texto.js';
import { extrairDeCampos } from './extrair-campos.js';
import { extrairGeral } from './geral.js';
import { juntarFragmentos } from './geometria.js';
import { lerClasses } from './identidade.js';

const vazio = (v) => v === undefined || v === null || v === '' || (typeof v === 'object' && !Object.keys(v).length);
/** Completa `a` com o que só `b` tem (nos grupos, chave por chave). */
function completar(a, b) {
  const r = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (vazio(r[k])) r[k] = v;
    else if (['atr', 'resist', 'pericias', 'moedas'].includes(k)) r[k] = { ...v, ...Object.fromEntries(Object.entries(r[k]).filter(([, x]) => x !== undefined)) };
  }
  return r;
}

const qtd = (o) => Object.values(o || {}).filter((v) => v !== undefined).length;
/** Quantas informações de ficha de personagem foram achadas: separa uma ficha de um documento qualquer. */
export function contarLidos(d) {
  const uma = ['nome', 'raca', 'antecedente', 'alinhamento', 'pvMax', 'ca', 'desloc', 'iniciativa'].filter((k) => !vazio(d[k])).length;
  return uma + (lerClasses(d.classe).some((c) => c.id) || lerClasses(`${d.classe} ${d.nivel || 1}`).some((c) => c.id) ? 1 : 0)
    + Math.floor(qtd(d.atr) / 2) + Math.floor(qtd(d.pericias) / 4);
}

const pares = (campos) => {
  const r = {};
  for (const c of campos) {
    const v = 'marcado' in c ? c.marcado : c.t;
    if (!(c.campo in r) || (v && !r[c.campo])) r[c.campo] = v;
  }
  return r;
};

/** O modelo padrão tem o rótulo "NOME DO PERSONAGEM" com os valores em cima; confirma pelos atributos lidos. */
const ehPadrao = (itens, d) => itens.some((i) => /^(nome do personagem|character name)$/i.test(i.t.trim())) && qtd(d.atr) >= 5 && lerClasses(d.classe).length > 0;

/** Monstro também tem CA, PV e atributos; só personagem tem classe com nível ou a lista toda de perícias. */
const ehPersonagem = (d) => lerClasses(`${d.classe || ''}`).some((c) => c.id) || Boolean(d.classe && d.nivel) || qtd(d.pericias) >= 10;

/** Devolve `dados` (formato de extrair-texto.js) com `lidos`, a conta do que foi achado, e `personagem`. */
export function interpretar({ itens, campos }) {
  const comTexto = campos.filter((c) => c.t);
  const marcas = campos.filter((c) => 'marcado' in c);
  const geral = () => extrairGeral([...juntarFragmentos(itens), ...campos.filter((c) => !('marcado' in c)).map((c) => ({ ...c }))], marcas);
  let d;
  if (comTexto.length >= 5) {
    d = extrairDeCampos(pares(campos), campos);
    if (contarLidos(d) < 5) d = completar(geral(), d);
  } else {
    d = extrairDeTexto(itens);
    if (!ehPadrao(itens, d)) d = geral();
  }
  return { ...d, lidos: contarLidos(d), personagem: ehPersonagem(d) };
}
