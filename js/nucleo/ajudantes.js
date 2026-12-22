// Ajudantes do Caldeirão de Tasha: uma criatura de ND até 1/2 que ganha níveis numa classe própria.
// Os dados ficam em data/ajudantes.json; aqui, o que vale em cada nível e o texto usado na ficha e no modo mestre.
import { carregarDados } from '../dados/carregar.js';
import { bonusProficiencia, comSinal, espacosPorNivel } from '../regras.js';
import { esc } from './utilidades.js';

export const AJUDANTES = await carregarDados('ajudantes');
export const ND_AJUDANTE = 0.5;
export const ajudantePorId = (id) => AJUDANTES.find((a) => a.id === id) || null;

/** O ajudante num nível de 1 a 20: a mesma característica em dois níveis fica só com a versão mais nova. */
export function ajudanteNoNivel(id, nivel) {
  const def = ajudantePorId(id);
  if (!def) return null;
  const n = Math.min(20, Math.max(1, Math.floor(Number(nivel) || 1)));
  const caracs = new Map();
  for (const [desde, nome, texto] of def.caracs) if (desde <= n) caracs.set(nome, { desde, nome, texto });
  return {
    def, nivel: n, prof: bonusProficiencia(n),
    aumentos: def.asi.filter((x) => x <= n),
    caracs: [...caracs.values()],
    // Conjurador: espaços de meio conjurador, arredondando para cima.
    magias: def.truques ? { truques: def.truques[n - 1], conhecidas: def.conhecidas[n - 1], espacos: espacosPorNivel(Math.ceil(n / 2)).filter(Boolean) } : null,
  };
}

/** "3 truques, 4 magias conhecidas, espaços: 4 de 1º, 2 de 2º". */
export const magiasDoAjudante = (m) => `${m.truques} truques, ${m.conhecidas} ${m.conhecidas === 1 ? 'magia conhecida' : 'magias conhecidas'}, espaços: ${m.espacos.map((t, i) => `${t} de ${i + 1}º`).join(', ')}`;

/** Características até o nível, para o cartão do companheiro e para as Tabelas do mestre. */
export function htmlAjudante(id, nivel) {
  const a = ajudanteNoNivel(id, nivel);
  if (!a) return '';
  return `
    <p><b>Proficiência ${comSinal(a.prof)}.</b> ${esc(a.def.profs)}</p>
    ${a.def.papeis ? `<p><b>Papéis.</b> ${a.def.papeis.map(([n, t]) => `${esc(n)} (${esc(t)})`).join(' · ')}</p>` : ''}
    ${a.magias ? `<p><b>Magias.</b> ${magiasDoAjudante(a.magias)}</p>` : ''}
    ${a.caracs.map((c) => `<p><b>${esc(c.nome)} (${c.desde}º).</b> ${esc(c.texto)}</p>`).join('')}
    ${a.aumentos.length ? `<p><b>Aumento de atributo.</b> ${a.aumentos.length} até agora (${a.aumentos.map((n) => `${n}º`).join(', ')}): +2 em um atributo ou +1 em dois, até 20.</p>` : ''}`;
}

/** O que muda no bloco da criatura a cada nível (vale para as três classes). */
export const DICA_AJUDANTE = 'A cada nível, ganha um Dado de Vida do tipo da criatura mais o modificador de CON. Quando a proficiência sobe, sobem também os ataques, perícias e CDs em que ela entra.';
