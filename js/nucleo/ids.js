// Ids que vêm de arquivos, links e da nuvem entram em atributos do HTML (data-uid, data-id...).
// Aqui eles perdem os caracteres que fechariam o atributo; o app nunca usa nenhum deles num id.
const DA_FICHA = new Set(['uid', 'id', 'classeUid', 'ataqueUid', 'ataques', 'ref', 'srd', 'preset', 'criatura', 'racaId', 'racaBonusAplicado',
  'caAtiva', 'classe', 'subclasse', 'conj', 'atrConj', 'dv', 'atr', 'resistAtr', 'tags', 'cor', 'vez', 'pericia', 'atividade', 'tabela']);
export const DA_CAMPANHA = new Set(['uid', 'id', 'ref', 'srd', 'vez', 'sessao', 'sessaoAtual', 'encontro', 'cena', 'npcs']);
const PROIBIDOS = /["'<>&`]/g;

const limpar = (v) => (typeof v === 'string' ? v.replace(PROIBIDOS, '') : Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? limpar(x) : x)) : v);

/** Foto guardada na ficha ou na campanha: só imagem embutida em base64; qualquer outra coisa vira ''. */
export const fotoSegura = (v) => (typeof v === 'string' && /^data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]*$/.test(v) ? v : '');

/** Endereço da web: só http e https; qualquer outra coisa vira ''. `completar`: "site.com/x" ganha https://. */
export function urlSegura(v, completar = false) {
  const u = String(v ?? '').trim();
  if (/^https?:\/\/\S+$/i.test(u)) return u;
  return completar && /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(u) ? `https://${u}` : '';
}

const NUMEROS = new Set(['ca', 'caMin', 'desloc', 'deslocX', 'pvMax', 'pvTemp', 'temp']);
/** Bônus escritos à mão num efeito ativo (js/combate/bonus-recebido.js): números, dados, vantagens, texto e link. */
export function bonusSeguro(c) {
  const saida = {};
  for (const [k, v] of Object.entries(c)) {
    if (k === 'vant') {
      const r = v?.resist;
      saida.vant = { ataque: Boolean(v?.ataque), teste: Boolean(v?.teste), resist: r === 'todas' ? r : Array.isArray(r) ? limpar(r) : '' };
    } else if (k === 'texto') saida.texto = String(v ?? ''); // texto livre: quem mostra passa por esc()
    else if (k === 'link') saida.link = urlSegura(v);
    else if (NUMEROS.has(k)) saida[k] = Number(v) || 0;
    else if (typeof v === 'string') saida[k] = limpar(v);
    else if (typeof v === 'number' || typeof v === 'boolean') saida[k] = v;
  }
  return saida;
}

/** Limpa, no próprio objeto, os ids de um dado que veio de fora. Referências iguais continuam iguais. */
export function limparIds(obj, chaves = DA_FICHA, nivel = 0) {
  if (!obj || typeof obj !== 'object' || nivel > 12) return obj;
  if (Array.isArray(obj)) { for (const x of obj) limparIds(x, chaves, nivel + 1); return obj; }
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object') limparIds(v, chaves, nivel + 1);
    if (chaves.has(k)) obj[k] = limpar(v);
  }
  return obj;
}
