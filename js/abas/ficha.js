// Aba Ficha: dados básicos, raça, classes (multiclasse e subclasse), atributos e testes de resistência.
import {
  ATRIBUTOS, CLASSES, DADOS_VIDA, TIPOS_CONJURACAO, RACAS, RESISTENCIAS_CLASSE,
  comSinal, racaPorId, classePorId,
} from '../regras.js';
import { descricaoRegra, descricaoAntecedente } from '../dados/descricoes-regras.js';
import { SUBCLASSES, TERMO_SUBCLASSE } from '../dados/subclasses.js';
import { ic } from '../icones.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc, nomeAtr } from '../nucleo/utilidades.js';
import { campo, selecao } from '../nucleo/campos.js';
import { caracteristicasClasse } from './caracteristicas.js';
import { filtrarFontes } from '../nucleo/fontes.js';
import { seloProprio } from '../proprio/marcas.js';

export function abaFicha() {
  const atributos = ATRIBUTOS.map((a) => `
    <div class="atributo">
      <span class="sigla" title="${a.nome}">${a.sigla}</span>
      <button class="dado dado-atr" data-acao="rolar" data-tipo="mod" data-arg="${a.id}" aria-label="Rolar teste de ${a.nome}">${ic('dado')}</button>
      <span class="mod" data-calc="mod:${a.id}"></span>
      ${campo(`atr.${a.id}`, { tipo: 'number', min: 1, max: 30, modo: 'numeric', classe: 'valor' })}
    </div>`).join('');

  const resist = ATRIBUTOS.map((a) => `
    <li>
      <label class="linha-prof">
        <input type="checkbox" data-campo="resist.${a.id}" data-tipo="bool" ${ficha.resist[a.id] ? 'checked' : ''}>
        <span class="nome">${a.nome}</span>
        <span class="bonus" data-calc="resist:${a.id}"></span>
      </label>
      <button class="dado" data-acao="rolar" data-tipo="resist" data-arg="${a.id}" aria-label="Rolar resistência de ${a.nome}">${ic('dado')}</button>
    </li>`).join('');

  return `
    <section class="cartao">
      <div class="grade-2">
        ${campo('nome', { rotulo: 'Nome do personagem', classe: 'largo' })}
        ${selecao('racaId', [['', 'Escolha a raça'], ...RACAS.map((r) => [r.id, r.proprio ? `${r.nome} (própria)` : r.nome]), ['outra', 'Outra']], { rotulo: 'Raça', rerender: true })}
        ${ficha.racaId === 'outra' ? campo('raca', { rotulo: 'Nome da raça' }) : ''}
        ${campo('antecedente', { rotulo: 'Antecedente', rerender: true })}
        ${campo('alinhamento', { rotulo: 'Alinhamento' })}
        ${campo('xp', { rotulo: 'Experiência (XP)', tipo: 'number', min: 0, modo: 'numeric' })}
      </div>
      ${!ficha.racaId || ficha.racaId === 'outra' ? '<button type="button" class="link" data-acao="proprio-criar" data-cat="raca">Criar raça própria</button>' : ''}
      ${descricaoAntecedente(ficha.antecedente) ? `<p class="dica">${esc(descricaoAntecedente(ficha.antecedente))}</p>` : ''}
    </section>

    ${cartaoRaca()}

    <section class="cartao">
      <h2>Classes <small>Nível total <b data-calc="nivelTotal"></b></small></h2>
      <ul class="lista-classes">${ficha.classes.map(cartaoClasse).join('')}</ul>
      <button class="botao destaque largo" data-acao="subir-nivel">${ic('subir')} Subir de nível</button>
      <button class="botao largo" data-acao="adicionar" data-lista="classes">+ Adicionar classe (multiclasse)</button>
    </section>

    <section class="cartao">
      <h2>Atributos <small>Proficiência <b data-calc="prof"></b></small></h2>
      <div class="atributos">${atributos}</div>
      <p class="dica abaixo">Toque em qualquer número calculado para colocar um valor seu. Números em dourado estão personalizados.</p>
    </section>

    <section class="cartao">
      <h2>Testes de resistência</h2>
      <ul class="lista-prof">${resist}</ul>
    </section>`;
}

const opcoesClasse = (atual) => [['', 'Escolha a classe'], ...filtrarFontes(CLASSES, [atual]).map((c) => [c.id, c.nome])];
const OPCOES_ATR_CONJ = ATRIBUTOS.map((a) => [a.id, a.nome]);

function cartaoClasse(c, i) {
  const podeRemover = ficha.classes.length > 1;
  return `
    <li class="classe">
      <div class="classe-topo">
        ${selecao(`classes.${i}.classe`, opcoesClasse(c.classe), { rerender: true })}
        <label class="mini"><small>Nível</small>${campo(`classes.${i}.nivel`, { tipo: 'number', min: 1, max: 20, modo: 'numeric', rerender: true })}</label>
        ${podeRemover ? `<button class="icone perigo" data-acao="remover" data-lista="classes" data-i="${i}" aria-label="Remover classe">✕</button>` : ''}
      </div>
      ${descricaoRegra('classe', c.classe) ? `<p class="dica">${esc(descricaoRegra('classe', c.classe))}</p>` : ''}
      ${campoSubclasse(c, i)}
      <details data-chave="classe-${c.uid}">
        <summary>Dado de vida, conjuração e características</summary>
        <div class="grade-2">
          ${campo(`classes.${i}.nome`, { rotulo: 'Nome exibido (ex.: Mago Evocador)', classe: 'largo' })}
          ${selecao(`classes.${i}.dv`, DADOS_VIDA.map((d) => [d, d]), { rotulo: 'Dado de vida' })}
          ${selecao(`classes.${i}.atrConj`, OPCOES_ATR_CONJ, { rotulo: 'Atributo de conjuração' })}
          <div class="largo">${selecao(`classes.${i}.conj`, TIPOS_CONJURACAO, { rotulo: 'Conjuração', rerender: true })}</div>
        </div>
        ${caracteristicasClasse(c)}
      </details>
    </li>`;
}

function campoSubclasse(c, i) {
  const opcoes = SUBCLASSES[c.classe] && filtrarFontes(SUBCLASSES[c.classe], [c.subclasse]);
  if (!opcoes) {
    return c.classe ? `<div class="classe-sub">${campo(`classes.${i}.subclasseNome`, { rotulo: 'Subclasse', placeholder: 'Nome da subclasse' })}</div>` : '';
  }
  const lista = [['', 'Ainda não escolhida'], ...opcoes.map((s) => [s.id, s.fonte ? `${s.nome} (${s.fonte})` : s.nome]), ['outra', 'Outra (digitar)']];
  return `
    <div class="classe-sub">
      ${selecao(`classes.${i}.subclasse`, lista, { rotulo: TERMO_SUBCLASSE[c.classe] || 'Subclasse', rerender: true })}
      ${c.subclasse === 'outra' ? campo(`classes.${i}.subclasseNome`, { rotulo: 'Nome da subclasse' }) : ''}
    </div>`;
}

function cartaoRaca() {
  const r = racaPorId(ficha.racaId);
  if (!r) return '';
  const bonus = Object.entries(r.bonus)
    .map(([a, v]) => `${comSinal(v)} ${nomeAtr(a)}`).join(', ')
    + (r.escolha ? `${Object.keys(r.bonus).length ? ', e ' : ''}+1 em ${r.escolha} outros à sua escolha` : '');
  const aplicado = ficha.racaBonusAplicado === r.id;
  return `
    <section class="cartao">
      <h2>${esc(r.nome)} <small>${r.proprio ? `${seloProprio('Própria')} ` : ''}${esc(r.desloc)}</small></h2>
      ${descricaoRegra('raca', r.id) ? `<p class="dica">${esc(descricaoRegra('raca', r.id))}</p>` : ''}
      ${bonus ? `<p class="dica"><b>Atributos:</b> ${esc(bonus)}</p>` : ''}
      ${r.tracos.length ? `<ul class="lista-simples">${r.tracos.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <p class="dica"><b>Idiomas:</b> ${esc(r.idiomas)}</p>
      <button class="botao largo" data-acao="bonus-raca" ${aplicado ? 'disabled' : ''}>
        ${aplicado ? 'Bônus já somados aos atributos' : 'Somar bônus aos atributos'}</button>
      ${r.proprio ? `<button type="button" class="link" data-acao="proprio-editar" data-id="${r.id}">Editar raça</button>` : ''}
    </section>`;
}

/** Ao escolher a raça, preenche nome e deslocamento (se você não tinha mudado o deslocamento). */
export function aplicarRaca(idAnterior) {
  const r = racaPorId(ficha.racaId);
  const antes = racaPorId(idAnterior);
  ficha.raca = r ? r.nome : (ficha.racaId === 'outra' && antes ? '' : ficha.raca);
  const deslocPadrao = !ficha.deslocamento || ficha.deslocamento === '9 m' || ficha.deslocamento === antes?.desloc;
  if (r && deslocPadrao) ficha.deslocamento = r.desloc;
}

/** Ao escolher uma classe, preenche dado de vida e conjuração com os valores do livro. */
export function aplicarPresetClasse(c, idAnterior) {
  const preset = classePorId(c.classe) || classePorId('outra');
  const nomeAnterior = classePorId(idAnterior)?.nome;
  if (!c.nome || c.nome === nomeAnterior) c.nome = c.classe ? preset.nome : '';
  if (c.classe !== idAnterior && c.subclasse !== 'outra') c.subclasse = '';
  c.dv = preset.dv;
  c.conj = preset.conj;
  c.atrConj = preset.atrConj;
  // A primeira classe dá proficiência em dois testes de resistência (se nenhum foi marcado ainda).
  const nenhumMarcado = Object.values(ficha.resist).every((v) => !v);
  if (c === ficha.classes[0] && nenhumMarcado && RESISTENCIAS_CLASSE[c.classe]) {
    for (const a of RESISTENCIAS_CLASSE[c.classe]) ficha.resist[a] = true;
  }
}

/** Cavaleiro Arcano e Trapaceiro Arcano conjuram como um terço de conjurador (INT); outra subclasse volta ao padrão da classe. */
export function aplicarSubclasseConjuradora(c) {
  const preset = classePorId(c.classe) || classePorId('outra');
  if (c.subclasse === 'cavaleiro-arcano' || c.subclasse === 'trapaceiro-arcano') {
    c.conj = 'terco';
    c.atrConj = 'int';
  } else if (c.conj === 'terco' && preset.conj !== 'terco') {
    c.conj = preset.conj;
    c.atrConj = preset.atrConj;
  }
}

registrar('bonus-raca', () => {
  const r = racaPorId(ficha.racaId);
  if (!r || ficha.racaBonusAplicado === r.id) return;
  for (const [a, v] of Object.entries(r.bonus)) ficha.atr[a] = (Number(ficha.atr[a]) || 0) + v;
  ficha.racaBonusAplicado = r.id;
  toast(`Bônus de ${r.nome} somados aos atributos`, 'sucesso');
  salvarAgora(ficha);
  desenhar();
});
