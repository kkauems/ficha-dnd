// Com a tela em inglês, o texto visível não serve de chave. Estas funções devolvem o texto
// em português de antes da tradução (ou o próprio texto, se nada foi trocado).
export function textoDoNo(no) {
  const t = no.traducao;
  return t && t.en === no.data ? t.pt : no.textContent;
}

export function textoOriginal(el) {
  return el.nodeType === 3 ? textoDoNo(el) : [...el.childNodes].map(textoOriginal).join('');
}
