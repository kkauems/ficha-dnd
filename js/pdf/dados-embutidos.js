// A ficha vai escondida nas propriedades do PDF que o app gera, para importar de volta sem ler o texto.
// O PDF é feito para entregar a outras pessoas: só vai o que as páginas mostram ou o que as contas
// precisam. Campo novo na ficha fica de fora até entrar nesta lista.
export const MARCA = 'ficha-dnd:';

const CAMPOS = [
  'versao', 'nome', 'cor', 'classes', 'racaId', 'raca', 'racaBonusAplicado', 'racaBonusEm', 'antecedente', 'alinhamento', 'xp',
  'atr', 'resist', 'pericias', 'inspiracao', 'pv', 'morte', 'condicoes', 'exaustao', 'escolhasRaca', 'concentracao', 'concRodada',
  'recursos', 'ca', 'caAlt', 'caAtiva', 'iniciativaBonus', 'deslocamento', 'ataques', 'magia', 'inventario', 'proprio', 'moedas',
  'etiquetas', 'sobrescritas', 'proficiencias', 'caracteristicas', 'talentos', 'ferramentas', 'notasCarac', 'notas', 'efeitos',
];
const HISTORIA = ['idade', 'altura', 'peso', 'olhos', 'pele', 'cabelo', 'aparencia', 'personalidade', 'ideais', 'vinculos', 'defeitos', 'historia', 'aliados', 'tesouros', 'origem'];
const so = (obj, chaves) => Object.fromEntries(chaves.filter((k) => obj?.[k] !== undefined).map((k) => [k, obj[k]]));

/** `descricoes`: se o PDF leva as descrições das magias, que é onde as anotações delas aparecem. */
export function dadosPublicos(ficha, { descricoes = true } = {}) {
  const f = so(ficha, CAMPOS);
  f.historia = so(ficha.historia, HISTORIA);
  if (!descricoes && f.magia) f.magia = { ...f.magia, lista: f.magia.lista.map((m) => ({ ...m, notas: '' })) };
  // Dos efeitos ficam os que mexem nos números; o nome de quem mais foi alvo não vai.
  if (f.efeitos) f.efeitos = f.efeitos.map((e) => ({ ...e, alvos: (e.alvos || []).map((a) => (a.tipo === 'eu' ? a : { ...a, nome: '' })) }));
  return f;
}

export function embutirFicha(ficha, opcoes) {
  const bytes = new TextEncoder().encode(JSON.stringify(dadosPublicos(ficha, opcoes)));
  return MARCA + btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
}

/** O texto JSON da ficha, ou '' se o PDF não foi gerado pelo app. */
export function fichaEmbutida(texto) {
  const t = String(texto || '');
  if (!t.startsWith(MARCA)) return '';
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(t.slice(MARCA.length)), (c) => c.charCodeAt(0)));
  } catch { return ''; }
}
