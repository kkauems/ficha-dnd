// Cartão "Favoritos" da Mesa e a janela de escolher o que fica nele.
import { ic } from '../icones.js';
import { racaPorId, classePorId } from '../regras.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc, nomeAtr } from '../nucleo/utilidades.js';
import { subclasseDe } from '../nucleo/catalogo.js';
import { talentoPorId } from '../nucleo/talentos.js';
import { registrarLista, abrirEscolha, desenharEscolha } from '../nucleo/janela-escolha.js';
import { chaveFavorito, tipoDoFavorito, idDoFavorito, ehFavorito, alternarFavorito } from '../nucleo/favoritos.js';
import { controleRecurso } from '../combate/recursos.js';
import { podeConjurar } from '../magias/conjurar.js';
import { listaCaracteristicas, chaveCarac } from './caracteristicas.js';
import { botaoLivro, recursoDaHab } from './habilidades-usos.js';

/** Habilidades de raça e classe: { chave, nome, nivel, contexto, classeUid }. */
function automaticas() {
  const r = racaPorId(ficha.racaId);
  const daRaca = (r?.tracos || []).map((t) => ({ chave: chaveCarac('raca', r.id, t), nome: t, nivel: null, contexto: r.nome, classeUid: '' }));
  const dasClasses = ficha.classes.flatMap((c) => {
    const sub = subclasseDe(c);
    return listaCaracteristicas(c).map(([nivel, nome, ehSub]) => ({
      chave: chaveCarac(ehSub ? 'sub' : 'classe', c.classe, ehSub ? sub.id : '', nome),
      nome, nivel, contexto: ehSub ? sub.nome : (classePorId(c.classe)?.nome || ''), classeUid: c.uid,
    }));
  });
  return [...daRaca, ...dasClasses];
}

/** Tudo o que pode ser fixado, por grupo: { chave, nome, detalhe }. */
export function favoritaveis() {
  const com = (tipo, id, nome, detalhe = '') => ({ chave: chaveFavorito(tipo, id), nome, detalhe });
  return [
    ['Ataques', ficha.ataques.map((a) => com('ataque', a.uid, a.nome || 'Ataque'))],
    ['Magias', [...ficha.magia.lista].filter((m) => (m.nome || '').trim()).sort((a, b) => a.nivel - b.nivel)
      .map((m) => com('magia', m.uid, m.nome, Number(m.nivel) ? `${m.nivel}º nível` : 'Truque'))],
    ['Habilidades', [
      ...automaticas().map((h) => com('hab', h.chave, h.nome)),
      ...ficha.talentos.filter((t) => talentoPorId(t.id)).map((t) => com('talento', t.id, talentoPorId(t.id).nome, 'Talento')),
      ...ficha.caracteristicas.filter((c) => c.nome.trim()).map((c) => com('carac', c.uid, c.nome, c.origem)),
    ]],
    ['Itens', ficha.inventario.filter((i) => (i.nome || '').trim()).map((i) => com('item', i.uid, i.nome))],
  ];
}

const linha = (nome, detalhe, botoes, desc = '') => `
  <li class="mesa-ataque">
    <div class="mesa-ataque-nome"><b>${nome}</b>${detalhe ? `<small>${detalhe}</small>` : ''}</div>
    <div class="mesa-ataque-botoes">${botoes}</div>
    ${desc.trim() ? `<p class="desc-ataque">${esc(desc.trim())}</p>` : ''}
  </li>`;
const usos = (i) => (i >= 0 ? controleRecurso(ficha.recursos[i], i) : '');

const DESENHOS = {
  ataque(uid, { doAtaque, conjurarDoAtaque }) {
    const a = ficha.ataques.find((x) => x.uid === uid);
    if (!a) return '';
    const acerto = a.modo === 'resist' ? `CD <span data-calc="cdAtaque:${a.uid}"></span> ${esc(nomeAtr(a.resistAtr))}` : a.modo === 'auto' ? 'Acerta sempre' : `<span data-calc="acerto:${a.uid}"></span>`;
    return linha(esc(a.nome || 'Ataque'), `${acerto} · <span data-calc="dano:${a.uid}"></span>`, `
      ${doAtaque(a)}${conjurarDoAtaque(a)}
      ${a.modo === 'resist' || a.modo === 'auto' ? '' : `<button class="botao pequeno" data-acao="rolar-ataque" data-uid="${a.uid}">${ic('dado')} Ataque</button>`}
      <button class="botao pequeno" data-acao="rolar-dano" data-uid="${a.uid}">${ic('dado')} Dano</button>`);
  },
  magia(uid) {
    const i = ficha.magia.lista.findIndex((m) => m.uid === uid);
    const m = ficha.magia.lista[i];
    if (!m) return '';
    return linha(esc(m.nome || 'Magia'), Number(m.nivel) ? `${m.nivel}º nível` : 'Truque', `
      <button class="botao pequeno" data-acao="info-magia" data-i="${i}" aria-label="Ver ${esc(m.nome || 'magia')}">${ic('livro')} Ver</button>
      ${podeConjurar(m) ? `<button class="botao pequeno" data-acao="conjurar" data-i="${i}">${ic('brilho')} Conjurar</button>` : ''}`);
  },
  hab(chave) {
    const h = automaticas().find((x) => x.chave === chave);
    if (!h) return '';
    return linha(esc(h.nome), '', `${usos(recursoDaHab(h.chave, h.nome, h.classeUid))}${botaoLivro(h.chave, h.nome, h.nivel, h.contexto, h.classeUid)}`, ficha.notasCarac[h.chave] || '');
  },
  talento(id) {
    const t = ficha.talentos.some((x) => x.id === id) && talentoPorId(id);
    if (!t) return '';
    return linha(esc(t.nome), 'Talento', usos(recursoDaHab(`talento|${id}`, t.nome, '')), t.resumo);
  },
  carac(uid) {
    const i = ficha.caracteristicas.findIndex((c) => c.uid === uid);
    const c = ficha.caracteristicas[i];
    if (!c) return '';
    return linha(esc(c.nome || 'Característica'), esc(c.origem), `${usos(recursoDaHab(c.uid, c.nome, ''))}
      <button type="button" class="icone livro" data-acao="info-carac" data-i="${i}" aria-label="Ver ${esc(c.nome || 'característica')}">${ic('livro')}</button>`);
  },
  item(uid) {
    const it = ficha.inventario.find((x) => x.uid === uid);
    if (!it) return '';
    const qtd = Math.max(0, Number(it.qtd) || 0);
    return linha(esc(it.nome || 'Item'), '', `
      <div class="contador">
        <button class="icone" data-acao="fav-qtd" data-uid="${it.uid}" data-delta="-1" ${qtd ? '' : 'disabled'} aria-label="Usar um: ${esc(it.nome)}">−</button>
        <b>${qtd}</b>
        <button class="icone" data-acao="fav-qtd" data-uid="${it.uid}" data-delta="1" aria-label="Ganhar um: ${esc(it.nome)}">+</button>
      </div>
      <button type="button" class="icone" data-acao="info-item" data-i="${ficha.inventario.indexOf(it)}" aria-label="Ver ${esc(it.nome || 'item')}">${ic('livro')}</button>`, it.descricao || '');
  },
};

/** `ajudas`: { doAtaque(a), conjurarDoAtaque(a) }, os mesmos botões dos ataques da Mesa. */
export function mesaFavoritos(ajudas) {
  const linhas = ficha.favoritos.map((c) => DESENHOS[tipoDoFavorito(c)]?.(idDoFavorito(c), ajudas) || '').join('');
  if (!linhas) return `<button type="button" class="botao fantasma largo" data-acao="fav-escolher">${ic('estrela')} Fixar favoritos aqui</button>`;
  return `
    <section class="cartao" data-secao="favoritos"><h2>Favoritos <button class="link" data-acao="fav-escolher">Editar</button></h2>
      <ul class="mesa-ataques">${linhas}</ul>
    </section>`;
}

registrarLista('favorito', (confere) => favoritaveis().map(([grupo, itens]) => {
  const achados = itens.filter((x) => confere(x.nome, x.detalhe));
  return achados.length ? `<li class="subtitulo"><span>${grupo}</span></li>${achados.map((x) => {
    const fixo = ehFavorito(ficha, x.chave);
    return `
    <li class="sel-item">
      <div class="sel-texto"><b>${esc(x.nome)}</b>${x.detalhe ? `<small>${esc(x.detalhe)}</small>` : ''}</div>
      <button type="button" class="botao pequeno ${fixo ? 'destaque' : ''}" data-acao="fav-alternar" data-chave="${esc(x.chave)}" aria-pressed="${fixo}" aria-label="${fixo ? 'Desafixar' : 'Fixar'} ${esc(x.nome)}">${fixo ? '✓ Fixado' : 'Fixar'}</button>
    </li>`;
  }).join('')}` : '';
}).join(''));

registrar('fav-escolher', () => abrirEscolha('favorito', { titulo: 'Favoritos', sub: 'O que você fixar aparece no alto da Mesa.' }));
registrar('fav-alternar', (alvo) => {
  const { chave } = alvo.dataset;
  alternarFavorito(ficha, chave);
  salvarAgora(ficha);
  desenhar();
  desenharEscolha();
  [...document.querySelectorAll('#es-lista [data-chave]')].find((b) => b.dataset.chave === chave)?.focus();
});
registrar('fav-qtd', (alvo) => {
  const it = ficha.inventario.find((x) => x.uid === alvo.dataset.uid);
  if (!it) return;
  it.qtd = Math.max(0, (Number(it.qtd) || 0) + Number(alvo.dataset.delta));
  salvarAgora(ficha);
  desenhar();
});
