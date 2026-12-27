// Retrato redondo de cada combatente: a foto do personagem ou a inicial do nome (com o número, nos inimigos).

import { toast } from '../interface.js';
import { corHex } from '../nucleo/cor.js';
import { recortarFoto } from '../recorte.js';
import { esc, pjPorUid, acao } from './estado.js';
import { mudou } from './dados.js';
import { ErroApp, IMAGEM_RUIM } from '../nucleo/erros.js';
import { avisarErro } from '../ui/erros.js';

const LADO = 160; // a foto fica pequena: vai junto com a campanha no aparelho

/** Aro azul para personagem, vermelho para inimigo. `x` é um combatente ou um cartão do Grupo. */
export function retrato(x) {
  const pj = x.tipo === 'pj' ? pjPorUid(x.ref) : x.tipo ? null : x;
  const nome = (x.nome || '?').trim();
  const numero = !pj && nome.match(/ (\d+)$/)?.[1];
  const dentro = pj?.foto ? `<img src="${esc(pj.foto)}" alt="">` : `${esc([...nome][0]?.toUpperCase() || '?')}${numero ? `<small>${numero}</small>` : ''}`;
  const cor = corHex(pj?.cor);
  return `<span class="mm-retrato ${pj ? 'pj' : 'mon'}"${cor ? ` style="--cor-pj:${cor}"` : ''} aria-hidden="true">${dentro}</span>`;
}

/** Reduz a foto (data URL) para o tamanho do retrato. */
export function reduzirFoto(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new ErroApp(IMAGEM_RUIM));
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = LADO; c.height = LADO;
      const lado = Math.min(img.naturalWidth, img.naturalHeight);
      c.getContext('2d').drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2, lado, lado, 0, 0, LADO, LADO);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.src = src;
  });
}

/** Põe no cartão a foto da ficha copiada, se houver. */
export async function copiarFoto(pj, foto) {
  if (!foto) return;
  try { pj.foto = await reduzirFoto(foto); mudou(); } catch { /* sem foto: fica a inicial */ }
}

acao('retrato-escolher', (alvo, uid) => {
  const pj = pjPorUid(uid);
  const entrada = document.createElement('input');
  entrada.type = 'file';
  entrada.accept = 'image/*';
  entrada.onchange = async () => {
    const url = URL.createObjectURL(entrada.files[0]);
    try {
      const recorte = await recortarFoto(url);
      if (recorte) { pj.foto = await reduzirFoto(recorte); mudou(); }
    } catch (e) {
      avisarErro('abrir a foto', e);
    } finally { URL.revokeObjectURL(url); }
  };
  entrada.click();
});
acao('retrato-tirar', (alvo, uid) => {
  const pj = pjPorUid(uid);
  const antiga = pj.foto;
  pj.foto = '';
  mudou();
  toast('Retrato removido', 'sucesso', { acao: { texto: 'Desfazer', aoClicar: () => { pj.foto = antiga; mudou(); } } });
});
