// Backup: exportar a ficha em JSON e lembrar de exportar quando o último backup é antigo.
import { toast } from '../interface.js';
import { exportarJSON, fichasDanificadas, lerBackup, marcarBackup } from '../armazenamento.js';
import { ficha, abaAtual, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { baixarArquivo } from '../nucleo/utilidades.js';
import { avisarErro } from '../ui/erros.js';

const DIAS_LEMBRETE = 7;

export function diasDesdeBackup(id = ficha.id) {
  const t = Number(lerBackup(id));
  return t ? Math.floor((Date.now() - t) / 86400000) : null;
}

export function textoUltimoBackup() {
  const d = diasDesdeBackup();
  if (d === null) return 'nenhum ainda';
  if (d === 0) return 'último: hoje';
  return `último: há ${d} dia${d > 1 ? 's' : ''}`;
}

/** Ao abrir o app, lembra de exportar se a ficha tem conteúdo e o último backup é antigo. */
export function lembrarBackup() {
  const d = diasDesdeBackup();
  const temConteudo = ficha.nome || ficha.magia.lista.length || ficha.ataques.length || ficha.inventario.length;
  if (!temConteudo || (d !== null && d < DIAS_LEMBRETE)) return;
  // No iPhone o app instalado zera a sessão a cada abertura: guarda quando lembrou e
  // só lembra de novo depois de 3 dias.
  const chave = `ficha-dnd:lembrouBackup:${ficha.id}`;
  if (Date.now() - (Number(localStorage.getItem(chave)) || 0) < 3 * 864e5) return;
  try { localStorage.setItem(chave, String(Date.now())); } catch { /* sem espaço */ }
  setTimeout(() => !document.querySelector('dialog[open]') && toast(d === null ? 'Esta ficha ainda não tem backup.' : `Último backup há ${d} dias.`, 'info', {
    duracao: 6000,
    acao: { texto: 'Exportar', aoClicar: () => exportarComAviso() },
  }), 1500);
}

/** Ao abrir o app: uma ficha que não abre some da lista; sem este aviso, pareceria apagada. */
export function avisarDanificadas() {
  const lista = fichasDanificadas();
  if (!lista.length) return;
  toast(`${lista.length > 1 ? `${lista.length} fichas estão danificadas e não abriram.` : 'Uma ficha está danificada e não abriu.'} Os dados continuam neste aparelho: baixe o arquivo e guarde.`, 'erro', {
    acao: { texto: 'Baixar', aoClicar: () => lista.forEach(({ id, texto }) => baixarArquivo(new File([texto], `ficha-danificada-${id}.json`, { type: 'application/json' }))) },
  });
}

function exportarComAviso() {
  try {
    exportarJSON(ficha);
    marcarBackup(ficha.id);
    toast('Backup baixado', 'sucesso');
    if (abaAtual === 'ajustes') desenhar();
  } catch (e) {
    avisarErro('exportar', e);
  }
}

registrar('exportar', () => exportarComAviso());
