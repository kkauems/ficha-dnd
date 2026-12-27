// Aba História: foto do personagem (escolher, recortar, remover), aparência, personalidade e história.
import { ic } from '../icones.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { $, esc } from '../nucleo/utilidades.js';
import { campo, texto } from '../nucleo/campos.js';
import { registrar } from '../nucleo/acoes.js';
import { toast, confirmar, destacar } from '../interface.js';
import { recortarFoto } from '../recorte.js';
import { cartaoOrigens } from './origens.js';
import { sugestoesPersonalidade } from './personalidade.js';
import { ErroApp, IMAGEM_RUIM } from '../nucleo/erros.js';
import { avisarErro } from '../ui/erros.js';

const TAMANHO_FOTO = 1600; // maior lado da imagem usada no recorte, em pixels

/** Lê a imagem escolhida, reduz para no máximo 1600 px e devolve um JPEG em data URL. */
async function reduzirImagem(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new ErroApp(IMAGEM_RUIM));
      i.src = url;
    });
    const escala = Math.min(1, TAMANHO_FOTO / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * escala);
    canvas.height = Math.round(img.naturalHeight * escala);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#17141c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.9);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function aoEscolherFoto(ev) {
  const arquivo = ev.target.files?.[0];
  ev.target.value = '';
  if (!arquivo) return;
  if (!arquivo.type.startsWith('image/')) {
    toast('Escolha um arquivo de imagem.', 'erro');
    return;
  }
  try {
    await enquadrarFoto(await reduzirImagem(arquivo));
  } catch (e) {
    avisarErro('usar essa imagem', e);
  }
}

/** Abre o recorte e, se o jogador salvar, guarda a foto recortada. */
async function enquadrarFoto(src) {
  const recortada = await recortarFoto(src);
  if (!recortada) return;
  ficha.historia.foto = recortada;
  salvarAgora(ficha);
  desenhar();
  destacar($('.foto-personagem'), 'anim-novo');
  toast('Foto atualizada', 'sucesso');
}

export function abaHistoria() {
  const h = ficha.historia;
  const foto = /^data:image\//.test(h.foto) ? h.foto : '';
  return `
    <section class="cartao cartao-foto">
      <h2>Foto</h2>
      <button class="foto-personagem ${foto ? '' : 'vazia'}" data-acao="escolher-foto" aria-label="${foto ? 'Trocar foto' : 'Adicionar foto do personagem'}">
        ${foto ? `<img src="${foto}" alt="Foto de ${esc(ficha.nome || 'personagem')}">` : `<span>${ic('mais')}<small>Foto do personagem</small></span>`}
      </button>
      <div class="foto-acoes">
        <button class="botao" data-acao="escolher-foto">${foto ? 'Trocar' : 'Escolher foto'}</button>
        ${foto ? '<button class="botao" data-acao="ajustar-foto">Ajustar</button>' : ''}
        ${foto ? '<button class="botao perigo" data-acao="remover-foto">Excluir foto</button>' : ''}
      </div>
      <input id="arquivo-foto" type="file" accept="image/*" hidden>
    </section>

    <section class="cartao">
      <h2>Aparência</h2>
      <div class="grade-3">
        ${campo('historia.idade', { rotulo: 'Idade' })}
        ${campo('historia.altura', { rotulo: 'Altura' })}
        ${campo('historia.peso', { rotulo: 'Peso' })}
        ${campo('historia.olhos', { rotulo: 'Olhos' })}
        ${campo('historia.pele', { rotulo: 'Pele' })}
        ${campo('historia.cabelo', { rotulo: 'Cabelo' })}
      </div>
      <div class="espaco">${texto('historia.aparencia', 'Descrição da aparência', 3)}</div>
    </section>

    <section class="cartao">
      <h2>Personalidade</h2>
      ${sugestoesPersonalidade()}
      ${texto('historia.personalidade', 'Traços de personalidade', 3)}
      ${texto('historia.ideais', 'Ideais', 2)}
      ${texto('historia.vinculos', 'Vínculos', 2)}
      ${texto('historia.defeitos', 'Defeitos', 2)}
    </section>

    <section class="cartao">
      <h2>História do personagem</h2>
      ${texto('historia.historia', 'De onde veio, o que viveu, o que busca', 10)}
    </section>

    <section class="cartao">
      <h2>Aliados e tesouros</h2>
      ${texto('historia.aliados', 'Aliados e organizações', 4)}
      ${texto('historia.tesouros', 'Tesouros', 3)}
    </section>
    ${cartaoOrigens()}`;
}

document.addEventListener('change', (ev) => {
  if (ev.target.id === 'arquivo-foto') aoEscolherFoto(ev);
});

registrar('escolher-foto', () => $('#arquivo-foto')?.click());

registrar('ajustar-foto', async () => {
  try {
    await enquadrarFoto(ficha.historia.foto);
  } catch (e) {
    avisarErro('abrir a foto', e);
  }
});

registrar('remover-foto', async () => {
  const ok = await confirmar({ titulo: 'Excluir a foto do personagem?' });
  if (!ok) return;
  const antiga = ficha.historia.foto;
  ficha.historia.foto = '';
  salvarAgora(ficha);
  desenhar();
  toast('Foto removida', 'sucesso', {
    acao: { texto: 'Desfazer', aoClicar: () => { ficha.historia.foto = antiga; salvarAgora(ficha); desenhar(); } },
  });
});
