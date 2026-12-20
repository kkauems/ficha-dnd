// Botões genéricos das listas da ficha: adicionar, remover (com desfazer), organizar e mover.
// Os botões indicam a lista em data-lista (caminho dentro da ficha, ex.: "magia.lista").
import { novaClasse, novoUid } from '../regras.js';
import { ficha, definirFicha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, lerCaminho } from '../nucleo/utilidades.js';
import { nomeClasse, calc } from '../nucleo/calculos.js';
import { organizando } from '../nucleo/campos.js';
import { toast, confirmar, animarSaida, destacar } from '../interface.js';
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

/** Textos da confirmação de exclusão para cada tipo de item. */
function textoExclusao(lista, item) {
  const nome = (item.nome || item.titulo || '').trim();
  const aspas = nome ? ` “${nome}”` : '';
  switch (lista) {
    case 'classes': {
      const n = nomeClasse(item);
      const temMagias = ficha.magia.lista.some((m) => m.classeUid === item.uid);
      return { titulo: `Remover a classe ${n}?`, texto: temMagias ? 'As magias dela vão para “Outras magias”.' : 'O nível dela sai do nível total.', botao: 'Remover', feito: `${n} removida` };
    }
    case 'ataques': return { titulo: `Excluir o ataque${aspas}?`, feito: 'Ataque excluído' };
    case 'magia.lista': return { titulo: `Excluir a magia${aspas}?`, texto: 'Se quiser só tirar da lista, use “Ocultar magia”.', feito: 'Magia excluída' };
    case 'caAlt': return { titulo: `Excluir a CA${aspas}?`, feito: 'CA excluída' };
    case 'inventario': return { titulo: `Excluir${aspas || ' o item'} do inventário?`, feito: 'Item excluído' };
    case 'etiquetas': return { titulo: `Excluir a etiqueta${aspas}?`, texto: 'Ela sai de todas as magias.', feito: 'Etiqueta excluída' };
    case 'ajuda.links': return { titulo: `Excluir o link${aspas}?`, feito: 'Link excluído' };
    case 'recursos': return { titulo: `Excluir o recurso${aspas}?`, feito: 'Recurso excluído' };
    case 'caracteristicas': return { titulo: `Excluir${aspas || ' a característica'}?`, feito: 'Característica excluída' };
    case 'diario.sessoes': return { titulo: `Excluir a sessão${aspas}?`, texto: 'O resumo dela será apagado.', feito: 'Sessão excluída' };
    case 'diario.missoes': return { titulo: `Excluir a missão${aspas}?`, texto: 'Se ela terminou, você pode só marcar como concluída.', feito: 'Missão excluída' };
    case 'companheiros': return { titulo: `Excluir${aspas || ' o companheiro'}?`, feito: 'Companheiro excluído' };
    case 'diario.npcs': return { titulo: `Excluir${aspas || ' o NPC'}?`, feito: 'NPC excluído' };
    default: return { titulo: 'Excluir este item?', feito: 'Excluído' };
  }
}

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
  return { uid: novoUid(), nome: '', qtd: 1, peso: 0, descricao: '', magico: false, sintonia: false, sintonizado: false, bonus: { ca: 0, ataque: '', dano: '', resist: '', desloc: 0, alcance: 'todos', ataques: [] } };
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
  const caixa = novo?.closest('details');
  if (caixa) caixa.open = true;
  destacar(novo?.closest('li'));
  novo?.focus();
});

registrar('remover', async (alvo) => {
  const nomeLista = alvo.dataset.lista;
  const idx = Number(alvo.dataset.i);
  const lista = lerCaminho(ficha, nomeLista);
  const item = lista[idx];
  if (!item) return;
  const pergunta = textoExclusao(nomeLista, item);
  if (!(await confirmar(pergunta))) return;
  const copia = structuredClone(ficha);
  animarSaida(alvo.closest('li') || alvo, () => {
    lista.splice(idx, 1);
    limparSobrescritas(item.uid);
    if (nomeLista === 'etiquetas') {
      for (const m of ficha.magia.lista) m.tags = (m.tags || []).filter((t) => t !== item.id);
    }
    salvarAgora(ficha);
    desenhar();
    toast(pergunta.feito, 'sucesso', {
      acao: {
        texto: 'Desfazer',
        aoClicar: () => {
          definirFicha(copia);
          salvarAgora(ficha);
          desenhar();
          toast('Exclusão desfeita', 'info');
        },
      },
    });
  });
});

registrar('organizar', (alvo) => {
  const chave = alvo.dataset.chave;
  if (organizando.has(chave)) organizando.delete(chave);
  else organizando.add(chave);
  desenhar();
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
