// Editar um aliado ou inimigo que já está no combate. A mudança fica numa cópia da criatura dentro do
// próprio combatente (x.ed): vale só para ele. PV atual, condições, iniciativa e mapa continuam.
import { toast } from '../interface.js';
import { normalizarConteudo, novoConteudo, novoIdProprio } from '../proprio/formato.js';
import { guardarProprio, proprioPorId } from '../proprio/acervo.js';
import { paraMonstro } from '../proprio/catalogo.js';
import { conferirRascunho } from '../proprio/editor.js';
import { xpDoND } from '../dados/xp-nd.js';
import { M, combPorUid, acao } from './estado.js';
import { mudou } from './dados.js';
import { baseDoNome } from './entradas.js';
import { carregarFichas, fichaDe } from './ficha-criatura.js';
import { abrirFolha, carregarMonstros } from './folha.js';
import { sugerirUsos } from './usos.js';

/** Registro curto da criatura de um combatente: a cópia editada ou a da lista de monstros. */
export function criaturaDe(x) {
  if (x.ed) return { ...paraMonstro(x.ed), copia: x.ed };
  return (x.srd && M.monstros?.find((m) => m.id === x.srd)) || null;
}

/** O que o editor mostra ao abrir: a ficha que o combatente já tem, com nome, CA e PV do combate. */
export function rascunhoDe(x, ficha) {
  const base = ficha || { ...novoConteudo('monstro'), atr: { ...novoConteudo('monstro').atr, des: 10 + 2 * x.desIni } };
  return normalizarConteudo({
    ...(x.ed ? base : sugerirUsos(base)), id: novoIdProprio(), categoria: 'monstro', nome: x.nome, pacote: '', autor: '', em: Date.now(),
    ca: x.ca === '' ? base.ca : parseInt(x.ca, 10) || base.ca, pv: x.pvMax || base.pv,
  });
}

/** Leva ao combatente só o que mudou no editor, sem apagar o que já aconteceu na luta. */
export function aplicarEdicao(x, antes, depois) {
  if (depois.nome && depois.nome !== antes.nome) x.nome = depois.nome;
  if (depois.ca !== antes.ca) x.ca = String(depois.ca);
  if (depois.pv !== antes.pv) {
    // Quem estava inteiro continua inteiro; quem estava ferido fica com o PV que tinha, até o novo máximo.
    x.pv = x.pv >= x.pvMax ? depois.pv : Math.min(x.pv, depois.pv);
    x.pvMax = depois.pv;
  }
  if (depois.atr.des !== antes.atr.des) x.desIni = Math.floor((depois.atr.des - 10) / 2);
  if (depois.nd !== antes.nd && !x.aliado) x.xp = xpDoND(depois.nd);
  x.ed = { ...depois, nome: x.nome };
}

async function editar(uid) {
  let x = combPorUid(uid);
  if (!x) return;
  if (!x.ed && x.srd) await Promise.all([carregarMonstros(), carregarFichas()]);
  x = combPorUid(uid);
  if (!x) return;
  const ficha = x.ed || fichaDe(criaturaDe(x));
  if (!ficha && x.srd) return toast('Não consegui carregar a ficha desta criatura. Tente de novo.', 'erro');
  const antes = rascunhoDe(x, ficha);
  const salvar = (depois) => {
    const atual = combPorUid(uid);
    if (!atual) return false;
    aplicarEdicao(atual, antes, depois);
    mudou();
    return true;
  };
  conferirRascunho(antes, {
    sub: 'Vale só para esta criatura neste combate. Nada muda até você salvar.',
    botao: 'Salvar neste combate',
    confirmar: (depois) => { if (salvar(depois)) toast('Criatura atualizada', 'sucesso'); },
    extra: {
      botao: 'Salvar também na lista',
      confirmar: (depois) => {
        if (!salvar(depois)) return;
        const erro = guardarProprio({ ...depois, id: novoIdProprio(), nome: baseDoNome(depois.nome) });
        toast(erro || 'Criatura atualizada e guardada na sua lista', erro ? 'erro' : 'sucesso');
      },
    },
  });
}

acao('editar-comb', (alvo, uid) => editar(uid));

/** Botão da ficha aberta pela lista: a criatura própria é editada direto; a do livro vira uma cópia. */
export const botaoEditarDaLista = (id) => (proprioPorId(id)
  ? `<button type="button" class="botao largo m-espaco" data-acao="proprio-editar" data-id="${id}">Editar ficha</button>`
  : `<button type="button" class="botao largo m-espaco" data-m="editar-criatura" data-id="${id}">Editar uma cópia</button>`);

async function editarCopia(id) {
  await Promise.all([carregarMonstros(), carregarFichas()]);
  const ficha = fichaDe(M.monstros?.find((m) => m.id === id));
  if (!ficha) return toast('Não consegui carregar a ficha desta criatura. Tente de novo.', 'erro');
  conferirRascunho(normalizarConteudo({ ...sugerirUsos(ficha), id: novoIdProprio(), categoria: 'monstro', pacote: '', autor: '', em: Date.now() }), {
    sub: 'A criatura do livro continua igual: a sua cópia entra na lista quando você salvar.',
    botao: 'Salvar minha cópia',
    confirmar: (x) => {
      const erro = guardarProprio(x);
      if (erro) return toast(erro, 'erro');
      if (M.folha?.tipo === 'criatura') abrirFolha({ ...M.folha, id: x.id });
      mudou();
      toast('Cópia guardada na sua lista', 'sucesso');
    },
  });
}
acao('editar-criatura', (alvo) => editarCopia(alvo.dataset.id));
