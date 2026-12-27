// Campos preenchíveis do PDF (AcroForm): o que a pessoa escreve ou marca depois, no leitor de PDF.
// Os campos de texto usam a Helvetica do próprio leitor, que só tem o alfabeto latino.

const TROCA = { '−': '-', '–': '-', '—': '-', '‘': "'", '’': "'", '“': '"', '”': '"', '…': '...', '•': '-', '✦': '*', '★': '*', '→': '->', '←': '<-', '≥': '>=', '≤': '<=' };
export const textoLatino = (t) => [...String(t).normalize('NFC')].map((c) => (c.charCodeAt(0) < 256 ? c : TROCA[c] ?? '')).join('');

/** Cria os campos de um PDF, com nomes que não se repetem. */
export function criarCampos(pdf) {
  const usados = new Map();
  const unico = (nome) => {
    const n = (usados.get(nome) || 0) + 1;
    usados.set(nome, n);
    return n > 1 ? `${nome}_${n}` : nome;
  };
  const { TextField, CheckBox, Appearance } = pdf.AcroForm;

  // A marca é desenhada por nós: a do jsPDF sai como um quadrado quebrado em alguns leitores.
  const forma = (desenho) => (campo) => {
    const x = Appearance.CheckBox.OffPushDown(campo);
    x.stream = desenho(Appearance.internal.getWidth(campo));
    return x;
  };
  const marcado = (redondo) => forma((w) => {
    const c = w / 2;
    if (!redondo) return `q 0.1 0.1 0.1 rg ${w * 0.18} ${w * 0.18} ${w * 0.64} ${w * 0.64} re f Q`;
    const r = w * 0.34;
    const k = r * 0.5523;
    return `q 0.1 0.1 0.1 rg ${c + r} ${c} m ${c + r} ${c + k} ${c + k} ${c + r} ${c} ${c + r} c ${c - k} ${c + r} ${c - r} ${c + k} ${c - r} ${c} c ${c - r} ${c - k} ${c - k} ${c - r} ${c} ${c - r} c ${c + k} ${c - r} ${c + r} ${c - k} ${c + r} ${c} c f Q`;
  });
  const vazio = forma(() => '');

  return {
    texto(nome, [x, y, w, h], { valor = '', varias = false, tamanho = 0, centro = false } = {}) {
      const c = new TextField();
      c.fieldName = unico(nome);
      c.Rect = [x, y, w, h];
      c.multiline = varias;
      c.fontSize = tamanho || (varias ? 9 : 0); // 0: o leitor ajusta à caixa
      if (centro) c.textAlign = 'center';
      pdf.addField(c);
      if (valor) c.value = c.defaultValue = textoLatino(valor);
    },
    marca(nome, [x, y, lado], { ligado = false, redondo = false } = {}) {
      const c = new CheckBox();
      c.fieldName = unico(nome);
      c.Rect = [x, y, lado, lado];
      pdf.addField(c);
      const on = marcado(redondo);
      c.appearanceStreamContent = { N: { On: on, Off: vazio }, D: { On: on, Off: vazio } };
      c.value = ligado ? 'On' : 'Off';
      c.appearanceState = c.value;
    },
  };
}
