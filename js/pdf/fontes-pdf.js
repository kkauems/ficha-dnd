// Fontes do app (Alegreya e Alegreya Sans) em TTF, o formato que o jsPDF aceita, para o PDF
// sair com as mesmas letras da tela. Baixadas só na hora de gerar.
import { ErroApp, SEM_INTERNET } from '../nucleo/erros.js';

export const SANS = 'FichaSans';
export const SERIFA = 'FichaSerifa';

const ARQUIVOS = [
  ['fontes/pdf/sans.ttf', SANS, 'normal'],
  ['fontes/pdf/sans-bold.ttf', SANS, 'bold'],
  ['fontes/pdf/serif-bold.ttf', SERIFA, 'bold'],
];

let prontas = null;
async function baixar() {
  return Promise.all(ARQUIVOS.map(async ([url]) => {
    const r = await fetch(url);
    if (!r.ok) throw new ErroApp(SEM_INTERNET);
    const bytes = new Uint8Array(await r.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(bin);
  }));
}

export async function registrarFontes(pdf) {
  prontas ||= baixar().catch((e) => { prontas = null; throw e; });
  const dados = await prontas;
  ARQUIVOS.forEach(([url, nome, estilo], i) => {
    const arquivo = url.split('/').pop();
    pdf.addFileToVFS(arquivo, dados[i]);
    pdf.addFont(arquivo, nome, estilo);
  });
}
