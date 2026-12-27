// Botões genéricos das listas da ficha: adicionar, remover (com desfazer), organizar e mover.
// Os botões indicam a lista em data-lista (caminho dentro da ficha, ex.: "magia.lista").
import { novaClasse, novoUid, bonusVazio } from '../regras.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, lerCaminho } from '../nucleo/utilidades.js';
import { nomeClasse, calc } from '../nucleo/calculos.js';
import { organizando } from '../nucleo/campos.js';
import { destacar } from '../interface.js';
import { abrirCartaoDe } from './cartoes.js';
import { excluirComDesfazer } from './desfazer.js';
import { mostrarNivel } from '../magias/lista.js';
import { filtroEtiqueta } from '../magias/etiquetas.js';

// Itens novos de listas cujo modelo mora em outro módulo (ex.: companheiros, diário).
const fabricas = new Map();
/** Registra como nasce um item novo da lista (fn recebe o botão clicado). */
export const registrarNovoItem = (lista, fn) => fabricas.set(lista, fn);

/** Ao tirar um ataque ou classe da ficha, tira também os valores personalizados dele. */
function limparSobrescritas(uid) {
  if (!uid) return;
  for (const k of Object.keys(ficha.sobrescritas)) {
    if (k.endsWith(`:${uid}`)) Reflect.deleteProperty(ficha.sobrescritas, k);
  }
}

/** O aviso depois de excluir, para cada lista. */
const FEITO = {
  ataques: 'Ataque excluído', 'magia.lista': 'Magia excluída', caAlt: 'CA excluída', inventario: 'Item excluído', etiquetas: 'Etiqueta excluída',
  'ajuda.links': 'Link excluído', recursos: 'Recurso excluído', caracteristicas: 'Característica excluída', companheiros: 'Companheiro excluído',
  'diario.sessoes': 'Sessão excluída', 'diario.missoes': 'Missão excluída', 'diario.npcs': 'NPC excluído',
};
const avisoDe = (lista, item) => (lista !== 'classes' ? FEITO[lista] || 'Excluído'
  : `${nomeClasse(item)} removida${ficha.magia.lista.some((m) => m.classeUid === item.uid) ? '. As magias dela estão em “Outras magias”' : ''}`);

function novoItem(lista, alvo) {
  if (fabricas.has(lista)) return fabricas.get(lista)(alvo);
  if (lista === 'classes') return novaClasse('');
  if (lista === 'ataques') return { uid: novoUid(), nome: '', atr: 'for', prof: true, bonus: 0, dano: '', tipoDano: '', somarMod: true, bonusDano: 0, descricao: '' };
  if (lista === 'ajuda.links') return { titulo: '', url: '' };
  if (lista === 'caracteristicas') return { uid: novoUid(), nome: '', origem: '', tipo: 'P', descricao: '' };
  if (lista === 'recursos') return { uid: novoUid(), nome: '', preset: '', classeUid: '', max: 1, usados: 0, recarga: 'longo', descricao: '', hab: '' };
  if (lista === 'etiquetas') return { id: novoUid(), nome: '', cor: '#7f8cff' };
  if (lista === 'caAlt') return { uid: novoUid(), nome: '', valor: (Number(ficha.ca) || 10) + 2 };
  if (lista === 'magia.lista') {
    const classeUid = alvo?.dataset.classe || '';
    // Paladino e Patrulheiro não têm truques: a magia nova já começa no 1º nível.
    const nivel = calc.classe(classeUid)?.conj === 'meia' ? 1 : 0;
    return { uid: novoUid(), nome: '', nivel, preparada: false, notas: '', classeUid, oculta: false, tags: [] };
  }
  return { uid: novoUid(), nome: '', qtd: 1, peso: 0, descricao: '', magico: false, sintonia: false, sintonizado: false, bonus: bonusVazio() };
}

registrar('adicionar', (alvo) => {
  const lista = lerCaminho(ficha, alvo.dataset.lista);
  const item = novoItem(alvo.dataset.lista, alvo);
  lista.push(item);
  if (alvo.dataset.lista === 'magia.lista') {
    // A magia nova (em branco) precisa aparecer: abre o nível dela se estiver recolhido
    // e, com um filtro de etiqueta ligado, já nasce com essa etiqueta.
    mostrarNivel(item.nivel);
    if (filtroEtiqueta) item.tags = [filtroEtiqueta];
  }
  salvarAgora(ficha);
  desenhar();
  const novo = $(`[data-campo="${alvo.dataset.lista}.${lista.length - 1}.nome"], [data-campo="${alvo.dataset.lista}.${lista.length - 1}.classe"], [data-campo="${alvo.dataset.lista}.${lista.length - 1}.titulo"]`);
  abrirCartaoDe(novo);
  // Abre a linha nova e os campos dela; o painel ao lado (js/ui/lateral.js) leva o foco junto.
  for (let d = novo?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
  destacar(novo?.closest('li'));
  novo?.focus();
});

registrar('remover', (alvo) => {
  const nomeLista = alvo.dataset.lista;
  const idx = Number(alvo.dataset.i);
  const item = lerCaminho(ficha, nomeLista)[idx];
  if (!item) return;
  excluirComDesfazer(alvo, avisoDe(nomeLista, item), () => {
    lerCaminho(ficha, nomeLista).splice(idx, 1);
    limparSobrescritas(item.uid);
    if (nomeLista === 'etiquetas') {
      for (const m of ficha.magia.lista) m.tags = (m.tags || []).filter((t) => t !== item.id);
    }
  });
});

registrar('organizar', (alvo) => {
  const chave = alvo.dataset.chave;
  if (organizando.has(chave)) organizando.delete(chave);
  else organizando.add(chave);
  desenhar();
  // O botão fica no fim da lista, e a lista muda de altura: ele continua à vista.
  $(`[data-acao="organizar"][data-chave="${CSS.escape(chave)}"]`)?.scrollIntoView({ block: 'nearest' });
});

registrar('mover', (alvo) => {
  const arr = lerCaminho(ficha, alvo.dataset.lista);
  const i = Number(alvo.dataset.i);
  const j = i + Number(alvo.dataset.dir);
  if (!Array.isArray(arr) || j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  salvarAgora(ficha);
  desenhar();
});
