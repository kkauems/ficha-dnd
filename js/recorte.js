// Recorte da foto do personagem: arrastar para posicionar, pinça ou controle para dar zoom.
// Abre a janela #recorte e devolve uma Promise com o JPEG recortado (data URL) ou null se cancelar.
import { ErroApp, IMAGEM_RUIM } from './nucleo/erros.js';

const SAIDA = 512; // lado da imagem final, em pixels
const ZOOM_MAX = 4; // até 4x o zoom mínimo

export function recortarFoto(src) {
  const dlg = document.getElementById('recorte');
  const area = dlg.querySelector('.recorte-area');
  const img = dlg.querySelector('.recorte-img');
  const zoom = dlg.querySelector('#recorte-zoom');

  return new Promise((resolve, reject) => {
    const fonte = new Image();
    fonte.onerror = () => reject(new ErroApp(IMAGEM_RUIM));
    fonte.onload = () => {
      img.src = src;
      dlg.returnValue = '';
      dlg.showModal();
      iniciar();
    };
    fonte.src = src;

    let V = 0; // lado da área visível, em px de tela
    let escalaMin = 1;
    let s = 1; // escala atual
    let x = 0; // deslocamento do centro da imagem em relação ao centro da área
    let y = 0;
    const toques = new Map();
    let inicioPinca = null;

    function limitar() {
      s = Math.min(Math.max(s, escalaMin), escalaMin * ZOOM_MAX);
      const folgaX = Math.max(0, (fonte.naturalWidth * s - V) / 2);
      const folgaY = Math.max(0, (fonte.naturalHeight * s - V) / 2);
      x = Math.min(folgaX, Math.max(-folgaX, x));
      y = Math.min(folgaY, Math.max(-folgaY, y));
    }

    function desenhar() {
      limitar();
      img.style.width = `${fonte.naturalWidth}px`;
      img.style.height = `${fonte.naturalHeight}px`;
      img.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${s})`;
      zoom.value = String(Math.round(((s / escalaMin) - 1) / (ZOOM_MAX - 1) * 100));
    }

    function iniciar() {
      V = area.clientWidth;
      escalaMin = V / Math.min(fonte.naturalWidth, fonte.naturalHeight); // a imagem sempre cobre o círculo
      s = escalaMin;
      x = 0;
      y = 0;
      desenhar();
    }

    function zoomEm(novaEscala, cx = 0, cy = 0) {
      // mantém fixo o ponto (cx, cy), relativo ao centro da área, enquanto aproxima
      const antes = s;
      s = Math.min(Math.max(novaEscala, escalaMin), escalaMin * ZOOM_MAX);
      const k = s / antes;
      x = cx - (cx - x) * k;
      y = cy - (cy - y) * k;
      desenhar();
    }

    const relativo = (ev) => {
      const r = area.getBoundingClientRect();
      return [ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2];
    };

    function aoPressionar(ev) {
      area.setPointerCapture(ev.pointerId);
      toques.set(ev.pointerId, relativo(ev));
      if (toques.size === 2) {
        const [a, b] = [...toques.values()];
        inicioPinca = { dist: Math.hypot(a[0] - b[0], a[1] - b[1]), s };
      }
    }

    function aoMover(ev) {
      if (!toques.has(ev.pointerId)) return;
      const anterior = toques.get(ev.pointerId);
      const atual = relativo(ev);
      toques.set(ev.pointerId, atual);
      if (toques.size === 1) {
        x += atual[0] - anterior[0];
        y += atual[1] - anterior[1];
        desenhar();
      } else if (toques.size === 2 && inicioPinca) {
        const [a, b] = [...toques.values()];
        const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
        zoomEm(inicioPinca.s * (dist / inicioPinca.dist), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      }
    }

    function aoSoltar(ev) {
      toques.delete(ev.pointerId);
      if (toques.size < 2) inicioPinca = null;
    }

    function aoRolar(ev) {
      ev.preventDefault();
      const [cx, cy] = relativo(ev);
      zoomEm(s * (ev.deltaY < 0 ? 1.1 : 1 / 1.1), cx, cy);
    }

    function aoZoom() {
      zoomEm(escalaMin * (1 + (Number(zoom.value) / 100) * (ZOOM_MAX - 1)));
    }

    function recortar() {
      const canvas = document.createElement('canvas');
      canvas.width = SAIDA;
      canvas.height = SAIDA;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#17141c';
      ctx.fillRect(0, 0, SAIDA, SAIDA);
      const k = SAIDA / V;
      const w = fonte.naturalWidth * s * k;
      const h = fonte.naturalHeight * s * k;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(fonte, SAIDA / 2 + x * k - w / 2, SAIDA / 2 + y * k - h / 2, w, h);
      return canvas.toDataURL('image/jpeg', 0.85);
    }

    area.addEventListener('pointerdown', aoPressionar);
    area.addEventListener('pointermove', aoMover);
    area.addEventListener('pointerup', aoSoltar);
    area.addEventListener('pointercancel', aoSoltar);
    area.addEventListener('wheel', aoRolar, { passive: false });
    zoom.addEventListener('input', aoZoom);

    dlg.addEventListener('close', () => {
      area.removeEventListener('pointerdown', aoPressionar);
      area.removeEventListener('pointermove', aoMover);
      area.removeEventListener('pointerup', aoSoltar);
      area.removeEventListener('pointercancel', aoSoltar);
      area.removeEventListener('wheel', aoRolar);
      zoom.removeEventListener('input', aoZoom);
      resolve(dlg.returnValue === 'salvar' ? recortar() : null);
    }, { once: true });
  });
}
