// Nota rápida da sessão (botão de lápis).
import { novoUid } from '../regras.js';
import { toast } from '../interface.js';
import * as Mestre from '../mestre.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { $, esc, horaAgora } from '../nucleo/utilidades.js';
import { hojeISO } from '../abas/diario.js';

// Uma linha com o horário no resumo da sessão de hoje (do Diário da ficha, ou do Diário da campanha no modo mestre).

/** A sessão de hoje no Diário da ficha; cria uma se ainda não houver. */
function sessaoDeHoje(criar) {
  const hoje = hojeISO();
  let x = [...ficha.diario.sessoes].reverse().find((s2) => s2.data === hoje);
  if (!x && criar) {
    x = { uid: novoUid(), titulo: `Sessão ${ficha.diario.sessoes.length + 1}`, data: hoje, resumo: '', loot: '' };
    ficha.diario.sessoes.push(x);
  }
  return x;
}

export function abrirNota() {
  const alvo = Mestre.ativo() ? Mestre.sessaoDeHoje(false) : sessaoDeHoje(false);
  $('#nt-onde').textContent = alvo
    ? `Entra no Diário, em ${alvo.titulo || 'Sessão de hoje'}, com o horário.`
    : 'Entra no Diário, numa sessão nova com a data de hoje, com o horário.';
  const linhas = (alvo?.resumo || '').split('\n').filter((l) => /^\[\d\d:\d\d\]/.test(l)).slice(-3).reverse();
  $('#nt-ultimas').innerHTML = linhas.map((l) => `<li>${esc(l)}</li>`).join('');
  $('#nt-texto').value = '';
  $('#nota').showModal();
  setTimeout(() => $('#nt-texto').focus(), 300);
}

/** Põe o texto no fim da sessão de hoje do Diário da ficha. Devolve o título dela. */
export function anotarNaFicha(linha) {
  const x = sessaoDeHoje(true);
  x.resumo = x.resumo.trim() ? `${x.resumo.replace(/\s+$/, '')}\n${linha}` : linha;
  salvarAgora(ficha);
  desenhar();
  return x.titulo || 'Sessão de hoje';
}

function salvarNota() {
  const texto = $('#nt-texto').value.trim();
  if (!texto) { $('#nt-texto').focus(); return; }
  const linha = `[${horaAgora()}] ${texto}`;
  let titulo;
  if (Mestre.ativo()) titulo = Mestre.anotar(linha);
  else {
    titulo = anotarNaFicha(linha);
  }
  $('#nota').close();
  toast(`Nota salva em ${titulo}`, 'sucesso');
}

$('#nt-salvar').addEventListener('click', salvarNota);
$('#nt-texto').addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); salvarNota(); } });
