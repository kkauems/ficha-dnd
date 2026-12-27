// O resto do que se usa na Mesa: atalhos para cada parte, testes e perícias, habilidades
// que gastam ação, mochila (com usar poção) e companheiros.
import { ATRIBUTOS, PERICIAS, racaPorId, classePorId, comSinal } from '../regras.js';
import { ic } from '../icones.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc, nomeAtr } from '../nucleo/utilidades.js';
import { subclasseDe } from '../nucleo/catalogo.js';
import { infoHabilidade, TIPOS_HAB } from '../nucleo/habilidades.js';
import { abrirCartaoDe } from '../ui/cartoes.js';
import { vazio } from '../nucleo/linha.js';
import { vazioDe } from '../nucleo/adicionar.js';
import { toast } from '../interface.js';
import { comDado } from '../dados-rolagem/manual.js';
import { mudarPV } from '../combate/vida.js';
import { listaCaracteristicas, chaveCarac } from './caracteristicas.js';
import { botaoLivro } from './habilidades-usos.js';

const PARTES = [['favoritos', 'Favoritos'], ['ataques', 'Ataques'], ['magias', 'Magias'], ['testes', 'Testes'], ['mochila', 'Mochila'], ['descanso', 'Descanso']];

/** Barra de atalhos: só as partes que esta ficha tem. */
export function atalhosMesa(temMagia) {
  const partes = PARTES.filter(([id]) => (id !== 'favoritos' || ficha.favoritos.length) && (id !== 'magias' || temMagia) && (id !== 'mochila' || ficha.inventario.length));
  return `<nav class="mesa-atalhos" aria-label="Partes da Mesa">${partes.map(([id, nome]) => `<button type="button" data-acao="ir-mesa" data-parte="${id}">${nome}</button>`).join('')}</nav>`;
}

registrar('ir-mesa', (alvo) => {
  const sec = $(`#painel [data-secao="${alvo.dataset.parte}"]`);
  if (!sec) return;
  abrirCartaoDe(sec.firstElementChild);
  const acima = ['.topo', '.sub-abas-fixas', '.mesa-atalhos'].reduce((h, s) => h + ($(s)?.offsetHeight || 0), 8);
  const suave = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: sec.getBoundingClientRect().top + window.scrollY - acima, behavior: suave ? 'smooth' : 'auto' });
});

export function cartaoTestes() {
  const atributos = ATRIBUTOS.map((a) => `
    <div class="mt-atributo">
      <button type="button" data-acao="rolar" data-tipo="mod" data-arg="${a.id}" aria-label="Rolar teste de ${a.nome}"><small>${a.sigla}</small><b data-mostra="mod:${a.id}"></b></button>
      <button type="button" class="${ficha.resist[a.id] ? 'prof' : ''}" data-acao="rolar" data-tipo="resist" data-arg="${a.id}" aria-label="Rolar resistência de ${a.nome}${ficha.resist[a.id] ? ', proficiente' : ''}"><small>Resist.</small><b data-mostra="resist:${a.id}"></b></button>
    </div>`).join('');
  const pericias = PERICIAS.map((p) => {
    const n = ficha.pericias[p.id] || 0;
    return `<li><button type="button" class="mt-pericia ${n ? 'prof' : ''} ${n === 2 ? 'esp' : ''}" data-acao="rolar" data-tipo="pericia" data-arg="${p.id}" title="${nomeAtr(p.atr)}"><span>${p.nome}</span><b data-mostra="pericia:${p.id}"></b></button></li>`;
  }).join('');
  return `<section class="cartao so-mesa-celular" data-secao="testes"><h2>Testes e perícias</h2><div class="mt-atributos">${atributos}</div><ul class="mt-pericias">${pericias}</ul></section>`;
}

/** Características de raça e classe que se usam num turno (ação, ação bônus, reação, ativa). */
export function cartaoHabilidades() {
  const linhas = [];
  const por = (chave, nivel, nome, contexto, classeUid) => {
    const info = infoHabilidade(nome);
    if (!['A', 'B', 'R', 'E'].includes(info.tipo)) return;
    linhas.push(`<li><span class="ml-texto"><b>${esc(nome)}</b><small>${esc(TIPOS_HAB[info.tipo])}</small></span>${botaoLivro(chave, nome, nivel, contexto, classeUid)}</li>`);
  };
  const r = racaPorId(ficha.racaId);
  if (r) r.tracos.forEach((t) => por(chaveCarac('raca', r.id, t), null, t, r.nome, ''));
  for (const c of ficha.classes) {
    const base = classePorId(c.classe);
    const sub = subclasseDe(c);
    listaCaracteristicas(c).forEach(([n, nome, ehSub]) => por(chaveCarac(ehSub ? 'sub' : 'classe', c.classe, ehSub ? sub.id : '', nome), n, nome, ehSub ? sub.nome : (base?.nome || ''), c.uid));
  }
  return linhas.length ? `<section class="cartao" data-secao="habilidades"><h2>Habilidades de turno</h2><ul class="mesa-linhas">${linhas.join('')}</ul></section>` : '';
}

const GASTA = /po[çc][ãa]o|potion|pergaminho|scroll|ant[íi]doto|[áa]gua benta|fogo alqu[íi]mico|frasco de [óo]leo|[áa]cido|ra[çc][ãa]o|tocha|flecha|virote/i;
/** Item que gasta ao usar (poção, pergaminho, flecha...) e que ainda tem. */
export const usavel = (it) => GASTA.test(it.nome || '') && Number(it.qtd) > 0;
export const botaoUsar = (it) => (usavel(it) ? `<button type="button" class="botao pequeno" data-acao="usar-item" data-uid="${esc(it.uid)}" aria-label="Usar ${esc(it.nome)}">Usar</button>` : '');
/** Dados da poção de cura pelo nome (LdJ / Guia do Mestre); vazio para o resto. */
export function curaDaPocao(nome = '') {
  if (!/po[çc][ãa]o de cura|potion of healing|healing potion/i.test(nome)) return '';
  if (/suprema|supreme/i.test(nome)) return '10d4+20';
  if (/superior/i.test(nome)) return '8d4+8';
  if (/maior|greater/i.test(nome)) return '4d4+4';
  return '2d4+2';
}

export function cartaoMochila() {
  if (!ficha.inventario.length) return `<section class="cartao" data-secao="mochila"><h2>Mochila</h2>${vazio('Mochila vazia.', vazioDe('inventario', 'Adicionar item'))}</section>`;
  const linhas = ficha.inventario.map((it, i) => {
    const nome = it.nome || 'Item';
    const cura = curaDaPocao(nome);
    return `<li><span class="ml-texto"><b>${esc(nome)}</b><small>${Number(it.qtd) === 1 ? '1 unidade' : `${esc(it.qtd || 0)} unidades`}${cura ? ` · cura ${cura}` : ''}</small></span>
      ${botaoUsar(it)}
      <button type="button" class="icone" data-acao="info-item" data-i="${i}" aria-label="Ver ${esc(nome)}">${ic('livro')}</button></li>`;
  }).join('');
  return `<section class="cartao" data-secao="mochila"><h2>Mochila</h2><ul class="mesa-linhas">${linhas}</ul></section>`;
}

registrar('usar-item', (alvo) => {
  const dono = ficha.id;
  const item = () => ficha.inventario.find((x) => x.uid === alvo.dataset.uid);
  const it = item();
  if (!it || !(Number(it.qtd) > 0)) return;
  const nome = it.nome;
  const usar = (cura) => {
    const x = ficha.id === dono && item();
    if (!x) return;
    const qtd = x.qtd;
    const devolver = () => { if (item()) item().qtd = qtd; };
    x.qtd = Number(qtd) - 1;
    if (cura) {
      // O aviso da própria cura já traz o Desfazer, que também devolve a poção.
      if (!mudarPV('cura', cura, { aoDesfazer: devolver })) devolver();
      return;
    }
    salvarAgora(ficha);
    desenhar();
    toast(`${nome} usado`, 'sucesso', { essencial: true, acoes: [{ texto: 'Desfazer', aoClicar: () => {
      if (ficha.id !== dono) return;
      devolver();
      salvarAgora(ficha);
      desenhar();
    } }] });
  };
  const expr = curaDaPocao(nome);
  if (expr) comDado(nome, expr, usar); else usar(0);
});

export function cartaoCompanheirosMesa() {
  if (!ficha.companheiros.length) return '';
  const linhas = ficha.companheiros.map((cp) => `<li><span class="ml-texto"><b>${esc(cp.nome || 'Companheiro')}</b><small>PV ${esc(cp.pv)}/${esc(cp.pvMax)} · CA ${esc(cp.ca)}</small></span>
    ${cp.acoes.map((a, k) => `${a.semAcerto ? '' : `<button type="button" class="botao pequeno" data-acao="comp-acerto" data-uid="${esc(cp.uid)}" data-k="${k}">${ic('dado')} ${esc(a.n || 'Ataque')} ${comSinal(Number(a.acerto) || 0)}</button>`}${a.dano ? `<button type="button" class="botao pequeno" data-acao="comp-dano" data-uid="${esc(cp.uid)}" data-k="${k}">${esc(a.dano)}</button>` : ''}`).join('')}</li>`).join('');
  return `<section class="cartao" data-secao="companheiros"><h2>Companheiros</h2><ul class="mesa-linhas">${linhas}</ul></section>`;
}
