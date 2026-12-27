// A ficha lida de um PDF enquanto a pessoa confere (tela em conferir-tela.js, janela em conferir.js).
// Guarda o que faltou, o que ela já decidiu e os itens que não vão entrar. Sem tela aqui: dá para testar.
import { novaClasse, ATRIBUTOS, RACAS } from '../regras.js';
import { normalizar } from '../armazenamento.js';
import { magiaPeloNome } from './indice.js';
import { montarFicha } from './montar.js';
import { aplicarNumeros } from './montar-numeros.js';
import { idDaRaca } from './identidade.js';
import { norm } from './geometria.js';

/** Listas em que a pessoa escolhe o que entra. */
export const LISTAS = ['ataques', 'magias', 'inventario', 'caracteristicas'];
const NUMEROS = { ca: [1, 40, 10], 'pv.max': [1, 999, 10], 'pv.atual': [0, 999, 10] };

export function criarRascunho(d) {
  const { ficha, avisos } = montarFicha(d);
  const faltas = new Set();
  const falta = (id, sim) => { if (sim) faltas.add(id); };
  falta('nome', !ficha.nome);
  falta('classes.0.classe', !ficha.classes[0].classe);
  falta('classes.0.nivel', !/\d/.test(`${d.classe || ''}${d.nivel || ''}`));
  falta('raca', !ficha.raca);
  falta('antecedente', !ficha.antecedente);
  for (const a of ATRIBUTOS) falta(`atr.${a.id}`, !Number.isFinite(d.atr?.[a.id]));
  falta('pv.max', !(Number(d.pvMax) > 0));
  falta('ca', !/\d/.test(d.ca || ''));
  falta('deslocamento', !d.desloc);
  return { d, ficha, avisos, faltas, tocadas: new Set(), fora: Object.fromEntries(LISTAS.map((l) => [l, new Set()])), pvAtualLido: Number.isFinite(parseInt(d.pvAtual, 10)) };
}

function trocarClasse(r, i, id) {
  const antiga = r.ficha.classes[i];
  r.ficha.classes[i] = { ...novaClasse(id), uid: antiga.uid, nivel: antiga.nivel, ...(id ? {} : { nome: antiga.nome }) };
}

/** Muda um valor. `caminho`: nome, raca, antecedente, classes.N.classe, atr.for, pericias.x, fora.ataques.N (falso tira)... */
export function mudar(r, caminho, valor) {
  const f = r.ficha;
  const [raiz, a, b] = caminho.split('.');
  const texto = String(valor ?? '').trim();
  const numero = (min, max, padrao) => (/^-?\d+/.test(texto) ? Math.min(max, Math.max(min, parseInt(texto, 10))) : padrao);
  if (raiz === 'fora') { r.fora[a][valor ? 'delete' : 'add'](Number(b)); return; }
  if (raiz === 'resist' || raiz === 'pericias') { f[raiz][a] = valor; r.tocadas.add(caminho); return; }
  r.faltas[texto ? 'delete' : 'add'](caminho);
  if (raiz === 'classes') {
    if (b === 'classe') trocarClasse(r, Number(a), texto);
    else if (b === 'nivel') f.classes[a].nivel = numero(1, 20, 1);
    else { f.classes[a][b] = texto; if (!texto) r.faltas.delete(caminho); }
  } else if (raiz === 'atr') f.atr[a] = numero(1, 30, 10);
  else if (caminho in NUMEROS) {
    const n = numero(...NUMEROS[caminho]);
    if (raiz === 'pv') f.pv[a] = n; else f[raiz] = n;
    if (caminho === 'pv.atual') { r.pvAtualLido = Boolean(texto); r.faltas.delete(caminho); }
  } else f[raiz] = texto;
  if (raiz === 'raca') {
    f.racaId = RACAS.find((x) => norm(x.nome) === norm(texto))?.id || idDaRaca(texto);
    f.racaBonusAplicado = f.racaId;
  }
  if (raiz === 'atr' || raiz === 'classes') aplicarNumeros(f, r.d, r.tocadas);
}

/** A ficha pronta, sem o que a pessoa tirou. */
export function concluir(r) {
  const f = structuredClone(r.ficha);
  const ficam = (lista, chave) => lista.filter((_, i) => !r.fora[chave].has(i));
  f.ataques = ficam(f.ataques, 'ataques');
  f.inventario = ficam(f.inventario, 'inventario');
  f.caracteristicas = ficam(f.caracteristicas, 'caracteristicas');
  const conj = f.classes.find((c) => c.conj !== 'nenhuma');
  f.magia.lista = ficam(f.magia.lista, 'magias').map((m) => ({ ...m, classeUid: conj?.uid || '' }));
  f.pv.atual = r.pvAtualLido ? Math.min(f.pv.atual, f.pv.max) : f.pv.max;
  const id = f.id;
  const ficha = normalizar(f);
  ficha.id = id;
  return ficha;
}

/** A magia está na lista do app? As outras entram só com o nome. */
export const magiaConhecida = (m) => Boolean(m.srd || magiaPeloNome(m.nome));
