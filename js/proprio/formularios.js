// Os quatro formulários de conteúdo próprio: raça, magia, item e monstro (recebem o conteúdo e devolvem HTML).
import { ATRIBUTOS, classePorId } from '../regras.js';
import { textoND } from '../dados/xp-nd.js';
import { TIPOS_HAB } from '../nucleo/habilidades.js';
import { CLASSES_MAGIA, ESCOLAS, NDS, RARIDADES, TAMANHOS, TIPOS_CRIATURA, TIPOS_DANO, TIPOS_ITEM } from './formato.js';
import { area, blocos, dado, escolha, etiquetas, grupo, linha, marca, numero, seisAtributos } from './campos.js';

const iguais = (lista) => lista.map((v) => [v, v]);
const ATRS = ATRIBUTOS.map((a) => [a.id, a.nome]);
const sugestoes = (id, lista) => `<datalist id="${id}">${lista.map((v) => `<option value="${v}">`).join('')}</datalist>`;
const danos = sugestoes('pp-danos', TIPOS_DANO);
const nome = (x, exemplo) => linha(x, 'Nome', 'nome', { exemplo });

function raca(x) {
  return `
    ${nome(x, 'Ex.: Povo-raposa')}
    ${area(x, 'Descrição', 'descricao', { linhas: 3, exemplo: 'Quem são, de onde vêm, como são vistos.' })}
    <div class="grade-2">
      ${escolha(x, 'Tamanho', 'tamanho', iguais(TAMANHOS))}
      ${linha(x, 'Deslocamento', 'desloc', { max: 60, exemplo: '9 m' })}
    </div>
    ${linha(x, 'Idiomas', 'idiomas', { max: 200 })}
    <h3>Aumento de atributos</h3>
    ${seisAtributos(x, 'bonus', { min: -4, max: 6, vazio: true, exemplo: '0' })}
    ${numero(x, 'Quantos +1 à escolha do jogador', 'escolha', { min: 0, max: 6, vazio: true, exemplo: '0' })}
    <h3>Traços</h3>
    ${blocos(x, 'tracos', { nome: 'traço', novo: 'Traço' }, (c) => {
      const usos = Number(c.split('.').reduce((o, k) => o[k], x).usos) > 0;
      return `
        ${linha(x, 'Nome do traço', `${c}.n`, { exemplo: 'Ex.: Visão no Escuro' })}
        ${area(x, 'O que faz', `${c}.d`, { linhas: 3 })}
        <div class="grade-2">
          ${escolha(x, 'Como se usa', `${c}.tipo`, ['P', 'A', 'B', 'R', 'E'].map((t) => [t, TIPOS_HAB[t]]))}
          ${numero(x, 'Usos por descanso', `${c}.usos`, { min: 0, max: 20, vazio: true, exemplo: 'Sem limite', redesenha: true })}
          ${usos ? `
            ${escolha(x, 'Recupera no', `${c}.recarga`, [['longo', 'Descanso longo'], ['curto', 'Descanso curto']])}
            ${numero(x, 'A partir do nível', `${c}.min`, { min: 1, max: 20 })}` : ''}
        </div>`;
    })}`;
}

const MODOS = [['', 'Não causa dano'], ['corpo', 'Ataque corpo a corpo'], ['distancia', 'Ataque à distância'], ['resist', 'Alvo faz teste de resistência'], ['auto', 'Acerta sozinha']];
function magia(x) {
  const a = x.ataque;
  const truque = Number(x.nivel) === 0;
  return `
    ${nome(x, 'Ex.: Lança de Gelo')}
    <div class="grade-2">
      ${escolha(x, 'Nível', 'nivel', Array.from({ length: 10 }, (_, n) => [n, n ? `${n}º nível` : 'Truque']), { redesenha: true })}
      ${escolha(x, 'Escola', 'escola', iguais(ESCOLAS))}
      ${linha(x, 'Tempo de conjuração', 'tempo', { max: 120 })}
      ${linha(x, 'Alcance', 'alcance', { max: 120 })}
      ${linha(x, 'Componentes', 'comp', { max: 300, exemplo: 'V, S, M (uma pena)' })}
      ${linha(x, 'Duração', 'duracao', { max: 120, exemplo: 'Até 1 minuto' })}
    </div>
    <div class="marcadores">${marca(x, 'Concentração', 'conc')}${marca(x, 'Ritual', 'ritual')}</div>
    ${etiquetas(x, 'Classes que podem aprender', 'classes', CLASSES_MAGIA.map((id) => [id, classePorId(id).nome]))}
    ${area(x, 'Descrição', 'descricao', { linhas: 6 })}
    ${truque ? '' : area(x, 'Em níveis superiores', 'superior', { linhas: 2, exemplo: 'O que muda com um espaço maior.' })}
    <h3>Dano</h3>
    ${escolha(x, 'Como atinge', 'ataque.modo', MODOS, { redesenha: true })}
    ${a.modo ? `${danos}
      <div class="grade-2">
        ${dado(x, 'Dano', 'ataque.dano', { exemplo: '3d8' })}
        ${linha(x, 'Tipo de dano', 'ataque.tipo', { max: 60, lista: 'pp-danos', exemplo: 'frio' })}
        ${a.modo === 'resist' ? escolha(x, 'Resistência', 'ataque.resist', ATRS) : ''}
        ${truque ? '' : dado(x, 'Dano a mais por círculo', 'ataque.sobe', { exemplo: '1d8' })}
      </div>
      ${truque ? marca(x, 'O dano cresce nos níveis 5, 11 e 17', 'ataque.cresce') : ''}` : ''}`;
}

const DEX = [['total', 'Soma DES'], ['max2', 'Soma DES, no máximo 2'], ['nenhum', 'Não soma DES']];
function item(x) {
  return `
    ${nome(x, 'Ex.: Lâmina do Eclipse')}
    <div class="grade-2">
      ${escolha(x, 'Tipo', 'tipo', iguais(TIPOS_ITEM), { redesenha: true })}
      ${escolha(x, 'Raridade', 'raridade', RARIDADES.map((r) => [r, r || 'Sem raridade']))}
      ${numero(x, 'Peso (kg)', 'peso', { min: 0, decimal: true, vazio: true, exemplo: '0' })}
      ${linha(x, 'Preço', 'preco', { max: 60, exemplo: '50 PO' })}
    </div>
    <div class="marcadores">${marca(x, 'Mágico', 'magico')}${marca(x, 'Exige sintonização', 'sintonia')}</div>
    ${area(x, 'Descrição', 'descricao', { linhas: 5, exemplo: 'Propriedades, cargas, efeitos.' })}
    ${x.tipo === 'Arma' ? `
      <h3>Arma</h3>${danos}
      <div class="grade-2">
        ${dado(x, 'Dano', 'arma.dano', { exemplo: '1d8' })}
        ${escolha(x, 'Tipo de dano', 'arma.tipo', iguais(TIPOS_DANO))}
        ${dado(x, 'Com as duas mãos', 'arma.versatil', { exemplo: 'Se for versátil: 1d10' })}
        ${linha(x, 'Outras propriedades', 'arma.propriedades', { max: 200, exemplo: 'leve, arremesso' })}
      </div>
      <div class="marcadores">${marca(x, 'À distância', 'arma.distancia')}${marca(x, 'Acuidade', 'arma.acuidade')}${marca(x, 'Marcial', 'arma.marcial')}</div>` : ''}
    ${x.tipo === 'Armadura' ? `
      <h3>Armadura</h3>
      <div class="grade-2">
        ${numero(x, 'CA', 'armadura.ca', { min: 0, max: 30 })}
        ${escolha(x, 'Destreza', 'armadura.dex', DEX)}
      </div>
      ${marca(x, 'Desvantagem em Furtividade', 'armadura.furt')}` : ''}
    <h3>Bônus para quem usa</h3>
    <p class="dica">Somam sozinhos na ficha. Ataque, dano e resistências aceitam número ou dado (1, 1d4).${x.tipo === 'Escudo' ? ' Um escudo comum dá 2 de CA.' : ''}</p>
    <div class="grade-2">
      ${numero(x, 'CA', 'bonus.ca', { min: -10, max: 10, vazio: true, exemplo: '0' })}
      ${numero(x, 'Deslocamento (m)', 'bonus.desloc', { min: -30, max: 60, decimal: true, vazio: true, exemplo: '0' })}
      ${dado(x, 'Ataque', 'bonus.ataque', { exemplo: '0' })}
      ${dado(x, 'Dano', 'bonus.dano', { exemplo: '0' })}
      ${dado(x, 'Resistências', 'bonus.resist', { exemplo: '0' })}
      ${numero(x, 'Ataque mágico', 'bonus.ataqueMagia', { min: -10, max: 10, vazio: true, exemplo: '0' })}
      ${numero(x, 'CD de magia', 'bonus.cdMagia', { min: -10, max: 10, vazio: true, exemplo: '0' })}
    </div>`;
}

const contador = (x, c) => numero(x, 'Contador de usos (opcional)', `${c}.usos`, { min: 0, max: 20, vazio: true, exemplo: 'Sem contador' });
const texto = (x, c, exemplo) => `${linha(x, 'Nome', `${c}.n`, { exemplo })}${area(x, 'O que faz', `${c}.d`, { linhas: 3 })}`;
const textoCriatura = (x, c, exemplo) => `${texto(x, c, exemplo)}${contador(x, c)}`;
const acao = (x) => (c) => `
  ${linha(x, 'Nome', `${c}.n`, { exemplo: 'Ex.: Mordida' })}
  <div class="grade-2">
    ${numero(x, 'Bônus para acertar', `${c}.acerto`, { min: -10, max: 30, exemplo: 'Se for ataque' })}
    ${dado(x, 'Dano', `${c}.dano`)}
    ${linha(x, 'Tipo de dano', `${c}.tipo`, { max: 60, lista: 'pp-danos', exemplo: 'perfurante' })}
    ${linha(x, 'Recarga', `${c}.rec`, { max: 3, exemplo: '5-6' })}
    ${numero(x, 'CD da resistência', `${c}.cd`, { min: 1, max: 40, exemplo: 'Se pedir teste' })}
    ${escolha(x, 'Resistência', `${c}.salva`, [['', 'Nenhuma'], ...ATRS])}
  </div>
  ${area(x, 'Texto (alcance, efeitos)', `${c}.d`, { linhas: 3 })}
  ${contador(x, c)}`;

function monstro(x) {
  const lista = (caminho, titulo, um, novo, exemplo) => grupo(caminho, titulo, `
    ${caminho === 'lendarias' ? numero(x, 'Ações lendárias por rodada', 'lendN', { min: 0, max: 10, vazio: true, exemplo: '3' }) : ''}
    ${blocos(x, caminho, { nome: um, novo }, (c) => textoCriatura(x, c, exemplo))}`, x[caminho].length > 0, { resumo: x[caminho].length || '' });
  const c = x.conj;
  return `
    ${nome(x, 'Ex.: Aranha de Cristal')}${danos}${sugestoes('pp-criaturas', TIPOS_CRIATURA)}
    <div class="grade-2">
      ${escolha(x, 'Tamanho', 'tamanho', iguais(TAMANHOS))}
      ${linha(x, 'Tipo', 'tipo', { max: 80, lista: 'pp-criaturas' })}
      ${linha(x, 'Tendência', 'tendencia', { max: 80, exemplo: 'neutro' })}
      ${escolha(x, 'Nível de desafio', 'nd', NDS.map((n) => [n, textoND(n)]))}
      ${numero(x, 'CA', 'ca', { min: 0, max: 50 })}
      ${linha(x, 'De onde vem a CA', 'caDesc', { exemplo: 'armadura natural' })}
      ${numero(x, 'PV', 'pv', { min: 1, max: 9999 })}
      ${dado(x, 'Dados de vida', 'dv', { exemplo: '4d8+4' })}
    </div>
    ${linha(x, 'Deslocamento', 'desloc', { max: 160, exemplo: '9 m, escalada 6 m' })}
    <h3>Atributos</h3>
    ${seisAtributos(x, 'atr', { min: 1, max: 30 })}
    <h3>Ações</h3>
    ${blocos(x, 'acoes', { nome: 'ação', novo: 'Ação' }, acao(x))}
    ${lista('tracos', 'Traços', 'traço', 'Traço', 'Ex.: Andar em Teias')}
    ${lista('bonus', 'Ações bônus', 'ação bônus', 'Ação bônus', '')}
    ${lista('reacoes', 'Reações', 'reação', 'Reação', 'Ex.: Aparar')}
    ${lista('lendarias', 'Ações lendárias', 'ação lendária', 'Ação lendária', 'Ex.: Ataque de Cauda')}
    ${grupo('defesas', 'Defesas, perícias e sentidos', `
      <p class="dica">Bônus de resistência. Deixe vazio se for só o do atributo.</p>
      ${seisAtributos(x, 'salv', { min: -10, max: 30, vazio: true })}
      ${linha(x, 'Perícias', 'pericias', { max: 300, exemplo: 'Furtividade +5, Percepção +3' })}
      ${linha(x, 'Vulnerabilidades', 'vulner', { max: 300 })}
      ${linha(x, 'Resistências a dano', 'resistencias', { max: 400 })}
      ${linha(x, 'Imunidades a dano', 'imunidades', { max: 400 })}
      ${linha(x, 'Imunidades a condições', 'imunCond', { max: 300 })}
      ${linha(x, 'Sentidos', 'sentidos', { max: 300, exemplo: 'visão no escuro 18 m' })}
      ${linha(x, 'Idiomas', 'idiomas', { max: 300 })}`,
    [x.pericias, x.vulner, x.resistencias, x.imunidades, x.imunCond, x.sentidos, x.idiomas, ...Object.keys(x.salv)].some(Boolean))}
    ${grupo('conj', 'Conjuração', `
      ${marca({ conjura: Boolean(c) }, 'Esta criatura conjura magias', 'conjura', { redesenha: true })}
      ${c ? `<div class="grade-2">
        ${escolha(x, 'Atributo', 'conj.atr', ATRS)}
        ${numero(x, 'Nível de conjurador', 'conj.nivel', { min: 0, max: 30, vazio: true })}
        ${numero(x, 'CD', 'conj.cd', { min: 1, max: 40 })}
        ${numero(x, 'Bônus para acertar', 'conj.acerto', { min: -10, max: 30 })}
      </div>
      ${area(x, 'Magias', 'conj.nota', { linhas: 4, exemplo: 'À vontade: luz, mãos mágicas. 1/dia: bola de fogo.' })}` : ''}`, Boolean(c))}`;
}

export const FORMULARIOS = { raca, magia, item, monstro };
