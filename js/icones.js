// Ícones desenhados (SVG, traço na cor do texto), no lugar dos emojis, que mudam de cara em cada aparelho.

const TRACOS = {
  dado: '<path d="M12 2 21 7v10l-9 5-9-5V7z"/><path d="M12 22V12"/><path d="m21 7-9 5-9-5"/>',
  lupa: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  lapis: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  livro: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M8 7h8"/>',
  olho: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  'olho-fechado': '<path d="m3 3 18 18"/><path d="M10.6 5.1Q11.3 5 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2"/><path d="M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  caveira: '<path d="M12 3a8 8 0 0 0-8 8c0 2.6 1.3 4.5 3 5.6V21h10v-4.4c1.7-1.1 3-3 3-5.6a8 8 0 0 0-8-8z"/><circle cx="9" cy="11.5" r="1.6"/><circle cx="15" cy="11.5" r="1.6"/><path d="M10.5 21v-2.5M13.5 21v-2.5"/>',
  escudo: '<path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6z"/>',
  coracao: '<path d="M12 21s-7.5-4.6-9.3-9.4C1.3 7.9 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.7 3.4 4.3 7.1C19.5 16.4 12 21 12 21z"/>',
  alerta: '<path d="M12 3 2 20.5h20z"/><path d="M12 10v4.5"/><path d="M12 17.5h.01"/>',
  menos: '<path d="M5 12h14"/>',
  mais: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  lixeira: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="m6 7 1 13h10l1-13"/><path d="M10 11v5M14 11v5"/>',
  arquivo: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9"/><path d="M12 12v5M9.5 14.5 12 17l2.5-2.5"/>',
  desarquivar: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9"/><path d="M12 17v-5M9.5 14.5 12 12l2.5 2.5"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  'seta-cima': '<path d="m6 15 6-6 6 6"/>',
  'seta-baixo': '<path d="m6 9 6 6 6-6"/>',
  subir: '<path d="M12 20V5"/><path d="m5 11.5 7-7 7 7"/>',
};
// Ícones cheios (a forma toda na cor do texto).
const CHEIOS = {
  brilho: '<path d="M12 2.5c.7 5 3 7.6 8 8.5-5 .9-7.3 3.5-8 8.5-.7-5-3-7.6-8-8.5 5-.9 7.3-3.5 8-8.5z"/>',
  estrela: '<path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z"/>',
};

/** O ícone como HTML, para pôr dentro de botões e textos. */
export function ic(nome, classe = '') {
  if (CHEIOS[nome]) return `<svg class="ic ic-cheio ${classe}" viewBox="0 0 24 24" aria-hidden="true">${CHEIOS[nome]}</svg>`;
  return `<svg class="ic ${classe}" viewBox="0 0 24 24" aria-hidden="true">${TRACOS[nome] || ''}</svg>`;
}
