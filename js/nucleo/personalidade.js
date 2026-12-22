// Sugestões de personalidade por antecedente (data/personalidade.json): traços, ideais, vínculos e defeitos.
import { carregarDados } from '../dados/carregar.js';

export const PERSONALIDADE = await carregarDados('personalidade');

/** Tipo da lista → campo de ficha.historia. */
export const CAMPOS_PERSONALIDADE = {
  tracos: ['personalidade', 'Traço'], ideais: ['ideais', 'Ideal'], vinculos: ['vinculos', 'Vínculo'], defeitos: ['defeitos', 'Defeito'],
};

/** Variantes do Livro do Jogador usam as sugestões do antecedente de origem. */
const VARIANTES = { espiao: 'Criminoso', cavaleiro: 'Nobre', pirata: 'Marinheiro' };

const norm = (s) => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Sugestões do antecedente pelo nome (ignora maiúsculas e acentos), ou null. */
export const sugestoesDoAntecedente = (nome) => {
  const n = norm(VARIANTES[norm(nome)] || nome);
  return PERSONALIDADE.find((p) => norm(p.antecedente) === n) || null;
};

/** Acrescenta (numa linha nova) uma sugestão sorteada que a ficha ainda não tem. Devolve o texto ou ''. */
export function sortearSugestao(f, tipo, sorteio = (n) => 1 + Math.floor(Math.random() * n)) {
  const sug = sugestoesDoAntecedente(f.antecedente);
  const campo = CAMPOS_PERSONALIDADE[tipo]?.[0];
  if (!sug || !campo) return '';
  const atual = String(f.historia[campo] || '');
  const livres = sug[tipo].filter((t) => !atual.includes(t));
  if (!livres.length) return '';
  const texto = livres[sorteio(livres.length) - 1];
  f.historia[campo] = atual.trim() ? `${atual.replace(/\s+$/, '')}\n${texto}` : texto;
  return texto;
}

/** Acrescenta uma sugestão escolhida da lista (ignora se já está no campo). */
export function usarSugestao(f, tipo, indice) {
  const sug = sugestoesDoAntecedente(f.antecedente);
  const campo = CAMPOS_PERSONALIDADE[tipo]?.[0];
  const texto = sug?.[tipo]?.[indice];
  if (!texto || String(f.historia[campo] || '').includes(texto)) return '';
  const atual = String(f.historia[campo] || '');
  f.historia[campo] = atual.trim() ? `${atual.replace(/\s+$/, '')}\n${texto}` : texto;
  return texto;
}
