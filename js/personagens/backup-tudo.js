// Backup de tudo num arquivo só: todas as fichas, as campanhas do mestre e o conteúdo próprio.
// Na volta, nada é sobrescrito: fichas e campanhas entram como novas, e o conteúdo se junta ao que já há.
import { toast } from '../interface.js';
import { registrar } from '../nucleo/acoes.js';
import { desenhar } from '../nucleo/estado.js';
import { baixarArquivo } from '../nucleo/utilidades.js';
import { listarPersonagens, adicionarPersonagem, importarJSON, marcarBackup } from '../armazenamento.js';
import { textoAcervo, restaurarAcervo } from '../proprio/acervo.js';
import { indice, chCamp, gravarCamp, normalizarCamp } from '../mestre/dados.js';
import { novoId } from '../mestre/estado.js';

const TIPO = 'ficha-dnd-tudo';

export function pacoteDeTudo() {
  const ler = (chave) => { try { return JSON.parse(localStorage.getItem(chave)); } catch { return null; } };
  return { tipo: TIPO, fichas: listarPersonagens(), campanhas: indice().map((id) => ler(chCamp(id))).filter(Boolean), proprio: textoAcervo() };
}

/** Se o arquivo é um backup de tudo, importa e devolve true. */
export async function importarSeTudo(arquivo) {
  if (!/\.json$/i.test(arquivo.name)) return false;
  let dados;
  try { dados = JSON.parse(await arquivo.text()); } catch { return false; }
  if (dados?.tipo !== TIPO) return false;
  if (dados.proprio) restaurarAcervo(dados.proprio);
  let fichas = 0;
  for (const f of Array.isArray(dados.fichas) ? dados.fichas : []) {
    adicionarPersonagem(await importarJSON(new Blob([JSON.stringify(f)])));
    fichas++;
  }
  let campanhas = 0;
  for (const c of Array.isArray(dados.campanhas) ? dados.campanhas : []) {
    if (!gravarCamp(normalizarCamp({ ...c, id: novoId() }))) break;
    campanhas++;
  }
  desenhar();
  toast(`Importadas ${fichas} fichas e ${campanhas} campanhas`, 'sucesso', { duracao: 6000, essencial: true });
  return true;
}

registrar('exportar-tudo', () => {
  const tudo = pacoteDeTudo();
  baixarArquivo(`ficha-dnd-tudo-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(tudo));
  for (const f of tudo.fichas) marcarBackup(f.id);
  toast('Backup de tudo baixado', 'sucesso');
});
