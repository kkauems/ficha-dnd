// Imagens de mapa no aparelho: só são apagadas quando nenhuma mesa ou cena, de nenhuma campanha, usa.

import { apagarImagem } from '../mapa/imagem.js';
import { M } from './estado.js';
import { listarCampanhas } from './dados.js';
import { imagensDe } from './cenas-regras.js';

/** Apaga as imagens dadas que ficaram sem uso. `fora`: campanha que está sendo excluída. */
export function soltarImagens(ids, fora = '') {
  const camps = listarCampanhas().filter((c) => c.id !== fora && c.id !== M.camp?.id);
  if (M.camp && M.camp.id !== fora) camps.push(M.camp); // a aberta vale como está na memória
  const usadas = new Set(camps.flatMap(imagensDe));
  for (const id of ids) if (id && !usadas.has(id)) apagarImagem(id);
}
