// Regras de sincronização das fichas com a nuvem. Não conhece Firebase nem localStorage:
// recebe `local` e `remoto` (adaptadores), por isso é testável sem rede.
//
// Princípio: nenhuma ficha é apagada ou sobrescrita sem cópia. Se os dois lados mudaram, a
// versão deste aparelho fica com o id original e a da nuvem vira uma ficha nova ("cópia").
//
// local:  ids(), ler(id) -> texto|null, gravar(id, texto), apagar(id), meta(id) -> {r,h}|null,
//         definirMeta(id, m|null), metaIds(), copiar(texto) -> id novo,
//         mesclar(id, texto) -> texto com os dois lados, ou null se vira cópia (opcional)
// remoto: listar() -> [{id, rev, dados, excluido}], obter(id) -> doc|null,
//         enviar(id, texto, revEsperada) -> rev nova (lança ErroRev se a nuvem mudou),
//         excluir(id, revEsperada)

export class ErroRev extends Error {}

/** Texto da ficha para o link de leitura: sem foto e sem o diário (quem lê não precisa deles). */
export function fichaPublica(ficha) {
  const c = structuredClone(ficha);
  delete c.id;
  delete c.diario;
  delete c.arquivada;
  if (c.historia) c.historia.foto = '';
  return JSON.stringify(c);
}

/** Resumo numérico (cyrb53) do texto da ficha: diz se ela mudou desde a última sincronização. */
export function resumo(texto) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return String(4294967296 * (2097151 & h2) + (h1 >>> 0));
}

async function uma(id, { local, remoto, somente, r }) {
  const l = local.ler(id);
  const m = local.meta(id);
  const lh = l === null ? null : resumo(l);
  const localMudou = l !== null && (!m || m.h !== lh);
  // Só mudanças locais pedidas: ficha que não mudou não precisa nem consultar a nuvem.
  if (somente && l !== null && m && !localMudou) return;
  const doc = r !== undefined ? r : await remoto.obter(id);

  if (l !== null) {
    if (!doc || doc.excluido) {
      if (doc?.excluido && m && !localMudou) { local.apagar(id); local.definirMeta(id, null); return 'apagada'; }
      const rev = await remoto.enviar(id, l, doc ? doc.rev : 0);
      local.definirMeta(id, { r: rev, h: lh });
      return 'enviada';
    }
    if (m && doc.rev === m.r) {
      if (!localMudou) return;
      local.definirMeta(id, { r: await remoto.enviar(id, l, doc.rev), h: lh });
      return 'enviada';
    }
    if (doc.dados === l) { local.definirMeta(id, { r: doc.rev, h: lh }); return; }
    if (m && !localMudou) {
      if (local.ler(id) !== l) throw new ErroRev(); // editada enquanto a nuvem respondia: compara de novo
      local.gravar(id, doc.dados);
      local.definirMeta(id, { r: doc.rev, h: resumo(local.ler(id)) });
      return 'baixada';
    }
    const junto = local.mesclar?.(id, doc.dados);
    if (junto) {
      local.definirMeta(id, { r: junto === doc.dados ? doc.rev : await remoto.enviar(id, junto, doc.rev), h: resumo(junto) });
      return 'baixada';
    }
    // Os dois lados mudaram: a nuvem vira cópia, este aparelho continua com o original.
    // Se o envio falhar, a marca `copiou` evita outra cópia da mesma versão na próxima tentativa.
    const copia = m?.copiou === doc.rev ? null : local.copiar(doc.dados);
    if (copia) local.definirMeta(id, { r: m?.r ?? -1, h: m?.h ?? '', copiou: doc.rev });
    local.definirMeta(id, { r: await remoto.enviar(id, l, doc.rev), h: lh });
    return copia ? { conflito: copia } : 'enviada';
  }

  if (!doc || doc.excluido) { if (m) local.definirMeta(id, null); return; }
  if (m && m.r === doc.rev) {
    // Estava sincronizada e sumiu daqui: foi excluída neste aparelho.
    await remoto.excluir(id, doc.rev);
    local.definirMeta(id, null);
    return 'excluida';
  }
  local.gravar(id, doc.dados);
  local.definirMeta(id, { r: doc.rev, h: resumo(local.ler(id)) });
  return 'baixada';
}

/**
 * Sincroniza tudo (ou só `somente`, uma lista de ids que mudaram aqui).
 * Devolve { enviadas, baixadas, excluidas, apagadas, conflitos, erros }, listas de ids.
 */
export async function sincronizar({ local, remoto, somente = null }) {
  const rel = { enviadas: [], baixadas: [], excluidas: [], apagadas: [], conflitos: [], erros: [] };
  const nuvem = new Map();
  let ids;
  if (somente) ids = [...new Set(somente)];
  else {
    for (const d of await remoto.listar()) nuvem.set(d.id, d);
    ids = [...new Set([...local.ids(), ...local.metaIds(), ...nuvem.keys()])];
  }
  const fila = [...ids];
  for (let i = 0; i < fila.length; i++) {
    const id = fila[i];
    for (let tentativa = 0; tentativa < 2; tentativa++) {
      try {
        const r = somente ? undefined : (nuvem.get(id) ?? null);
        const res = await uma(id, { local, remoto, somente: Boolean(somente), r: tentativa ? undefined : r });
        if (res === 'enviada') rel.enviadas.push(id);
        else if (res === 'baixada') rel.baixadas.push(id);
        else if (res === 'excluida') rel.excluidas.push(id);
        else if (res === 'apagada') rel.apagadas.push(id);
        else if (res?.conflito) {
          rel.conflitos.push(id);
          fila.push(res.conflito);
        }
        break;
      } catch (e) {
        if (e instanceof ErroRev && tentativa === 0) continue; // a nuvem mudou no meio: lê de novo
        rel.erros.push({ id, erro: e });
        break;
      }
    }
  }
  return rel;
}
