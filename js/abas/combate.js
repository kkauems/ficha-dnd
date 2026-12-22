// Aba Combate: PV, CA, iniciativa, inspiração, dados de vida, descanso e ataques.
// Os cartões de morte, condições, efeitos e recursos vêm de js/combate/.
import { ATRIBUTOS, classePorId } from '../regras.js';
import { ic } from '../icones.js';
import { toast, destacar } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc, nomeAtr } from '../nucleo/utilidades.js';
import { nomeClasse, temEstilo, usaDuelismo, usaArmasGrandes, usaArremesso, ehDeArremesso, ataqueDeArmaCorpo, valeNoAtaque, itemAtivo } from '../nucleo/calculos.js';
import { campo, texto, selecao, marcador, ordenavel } from '../nucleo/campos.js';
import { secaoMorte, avisoCaido } from '../combate/vida.js';
import { cartaoEstado } from '../combate/condicoes.js';
import { caEfetiva, deslocEfetivo, chipsCA, cartaoEfeitos } from '../combate/efeitos-ativos.js';
import { cartaoRecursos } from '../combate/recursos.js';

const OPCOES_ATR_ATAQUE = [
  ['for', 'FOR'], ['des', 'DES'], ['acuidade', 'FOR ou DES (acuidade)'],
  ['int', 'INT'], ['sab', 'SAB'], ['car', 'CAR'], ['conj', 'Atributo de conjuração'], ['nenhum', 'Nenhum'],
];
const OPCOES_MODO_ATAQUE = [['ataque', 'Jogada de ataque'], ['resist', 'Teste de resistência do alvo'], ['auto', 'Acerta sempre']];
const OPCOES_ESCALA = [['', 'Fixo'], ['truque', 'Truque (mais dados nos níveis 5, 11 e 17)'], ['raios', 'Raios (Rajada Mística)'], ['sopro', 'Arma de Sopro']];

export function abaCombate() {
  const ataques = ficha.ataques.map((a, i) => `
    <li class="ataque">
      <div class="ataque-topo">
        ${campo(`ataques.${i}.nome`, { placeholder: 'Nome da arma ou ataque', classe: 'largo' })}
        <button class="icone perigo" data-acao="remover" data-lista="ataques" data-i="${i}" aria-label="Remover ataque">✕</button>
      </div>
      <div class="resumo-ataque">
        ${resumoAcerto(a)}
        <span>Dano <b data-calc="dano:${a.uid}"></b></span>
        ${usaDuelismo(a) ? '<small class="tag-estilo">Duelismo +2</small>' : ''}${usaArmasGrandes(a) ? '<small class="tag-estilo">Armas Grandes</small>' : ''}${usaArremesso(a) ? '<small class="tag-estilo">Arremesso +2</small>' : ''}${a.distancia && temEstilo('arquearia') ? '<small class="tag-estilo">Arquearia +2</small>' : ''}
      </div>
      <div class="botoes-rolar">
        ${a.modo === 'resist' || a.modo === 'auto' ? '' : `<button class="botao pequeno" data-acao="rolar-ataque" data-uid="${a.uid}">${ic('dado')} Ataque</button>`}
        <button class="botao pequeno" data-acao="rolar-dano" data-uid="${a.uid}">${ic('dado')} Dano</button>
        ${(() => {
          const k = a.origem?.startsWith('magia:') ? ficha.magia.lista.findIndex((m) => m.srd === a.origem.slice(6) && Number(m.nivel) > 0) : -1;
          return k >= 0 ? `<button class="botao pequeno conjurar-ataque" data-acao="conjurar" data-i="${k}">${ic('brilho')} Conjurar</button>` : '';
        })()}
      </div>
      ${a.descricao?.trim() ? `<p class="desc-ataque">${esc(a.descricao.trim())}</p>` : ''}
      <details data-chave="ataque-${i}">
        <summary>Editar</summary>
        ${a.origem?.startsWith('magia:') || a.origem === 'sopro' ? `<div class="grade-2">
          ${a.origem === 'sopro' ? '' : selecao(`ataques.${i}.classeUid`, ficha.classes.map((c) => [c.uid, nomeClasse(c)]), { rotulo: 'Classe que conjura', rerender: true })}
          ${selecao(`ataques.${i}.modo`, OPCOES_MODO_ATAQUE, { rotulo: 'Como acerta', rerender: true })}
          ${a.modo === 'resist' ? selecao(`ataques.${i}.resistAtr`, ATRIBUTOS.map((x) => [x.id, x.nome]), { rotulo: 'Resistência do alvo', rerender: true }) : ''}
          ${selecao(`ataques.${i}.escala`, OPCOES_ESCALA, { rotulo: 'Dano por nível', rerender: true })}
        </div>` : ''}
        <div class="grade-2">
          ${selecao(`ataques.${i}.atr`, OPCOES_ATR_ATAQUE, { rotulo: 'Atributo' })}
          ${campo(`ataques.${i}.bonus`, { rotulo: 'Bônus extra no acerto', tipo: 'number' })}
          ${campo(`ataques.${i}.dano`, { rotulo: 'Dados de dano', placeholder: '1d8' })}
          ${campo(`ataques.${i}.tipoDano`, { rotulo: 'Tipo de dano', placeholder: 'cortante' })}
          ${campo(`ataques.${i}.bonusDano`, { rotulo: 'Bônus extra no dano', tipo: 'number' })}
        </div>
        <div class="marcadores">
          ${marcador(`ataques.${i}.prof`, 'Proficiente')}
          ${temEstilo('arremesso') && ehDeArremesso(a) && !a.distancia ? marcador(`ataques.${i}.arremessada`, 'Arremessar neste ataque (+2 do estilo)').replace('data-tipo="bool"', 'data-tipo="bool" data-rerender') : ''}
          ${(temEstilo('duelismo') || temEstilo('armas-grandes')) && ataqueDeArmaCorpo(a) ? marcador(`ataques.${i}.semEstilo`, 'Não usar o estilo de luta neste ataque').replace('data-tipo="bool"', 'data-tipo="bool" data-rerender') : ''}
          ${marcador(`ataques.${i}.somarMod`, 'Somar modificador ao dano')}
        </div>
        ${itensNoAtaque(a)}
        ${texto(`ataques.${i}.descricao`, 'Descrição (arma mágica, propriedades, efeitos)', 3)}
      </details>
    </li>`).join('');

  return `
    ${secaoMorte()}
    ${avisoCaido()}
    <section class="cartao pv" data-lado>
      <h2>Pontos de vida</h2>
      <div class="pv-placar">
        <span class="pv-atual">${ficha.pv.atual}</span><span class="pv-max">/ ${ficha.pv.max}</span>
        ${ficha.pv.temp > 0 ? `<span class="pv-temp">+${ficha.pv.temp} temp.</span>` : ''}
      </div>
      <div class="pv-acoes">
        <button class="botao perigo" data-acao="dano">− Dano</button>
        <input id="pv-qtd" type="number" inputmode="numeric" min="0" placeholder="1" aria-label="Quantidade">
        <button class="botao sucesso" data-acao="cura">+ Cura</button>
      </div>
      <button class="botao fantasma largo botao-temp" data-acao="temp">+ PV temporários</button>
      <div class="grade-3">
        ${campo('pv.atual', { rotulo: 'Atual', tipo: 'number', rerender: true })}
        ${campo('pv.max', { rotulo: 'Máximo', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
        ${campo('pv.temp', { rotulo: 'Temporário', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
      </div>
    </section>

    <section class="cartao">
      <h2>CA, iniciativa e deslocamento</h2>
      <div class="grade-3 estatisticas">
        <label class="estat">${campo('ca', { tipo: 'number', min: 0, modo: 'numeric', rerender: true })}<small>${ficha.caAlt?.length ? 'CA base' : 'CA'}${caEfetiva() !== (Number(ficha.ca) || 0) ? ` <b class="ef-mod">→ ${caEfetiva()}</b>` : ''}</small></label>
        <div class="estat"><b data-calc="iniciativa"></b><small>Iniciativa <button class="dado" data-acao="rolar" data-tipo="iniciativa" aria-label="Rolar iniciativa">${ic('dado')}</button></small></div>
        <label class="estat">${campo('deslocamento', { rerender: true })}<small>Deslocamento${deslocEfetivo() !== ficha.deslocamento ? ` <b class="ef-mod">→ ${esc(deslocEfetivo())}</b>` : ''}</small></label>
      </div>
      ${chipsCA()}
      ${temEstilo('defesa') ? `<label class="marcador"><input type="checkbox" data-campo="semArmadura" data-tipo="bool" data-rerender ${ficha.semArmadura ? 'checked' : ''}><span>Estou sem armadura agora (o +1 de Defesa não soma)</span></label>` : ''}
      <details data-chave="ca-alt">
        <summary>${ficha.caAlt?.length ? 'Editar CAs alternativas' : 'CA alternativa (com escudo, sem armadura...)'}</summary>
        ${ordenavel('caAlt', `<ul class="lista-ca-alt">${(ficha.caAlt || []).map((x, i) => `
          <li>
            ${campo(`caAlt.${i}.nome`, { placeholder: 'Com escudo', classe: 'largo', rerender: true })}
            <label class="mini"><small>CA</small>${campo(`caAlt.${i}.valor`, { tipo: 'number', min: 0, modo: 'numeric', rerender: true })}</label>
            <button class="icone perigo" data-acao="remover" data-lista="caAlt" data-i="${i}" aria-label="Remover CA alternativa">✕</button>
          </li>`).join('')}</ul>`)}
        <button class="botao largo" data-acao="adicionar" data-lista="caAlt">+ Adicionar CA alternativa</button>
        <p class="dica abaixo">Toque numa CA para usá-la. Efeitos de magias e itens somam por cima da que estiver escolhida.</p>
      </details>
      <div class="grade-2">
        ${campo('iniciativaBonus', { rotulo: 'Bônus extra de iniciativa', tipo: 'number' })}
        <div class="campo"><span>Pontos de inspiração</span>
          <div class="contador">
            <button class="icone" data-acao="inspiracao" data-delta="-1" aria-label="Usar inspiração">−</button>
            ${campo('inspiracao', { tipo: 'number', min: 0, modo: 'numeric', aria: 'Pontos de inspiração' })}
            <button class="icone" data-acao="inspiracao" data-delta="1" aria-label="Ganhar inspiração">+</button>
          </div>
        </div>
      </div>
      <h3>Dados de vida usados</h3>
      <ul class="lista-dv">${ficha.classes.map((c, i) => `
        <li>
          <span>${esc(c.nome || classePorId(c.classe)?.nome || 'Classe')} <small>${esc(c.dv)}</small></span>
          ${campo(`classes.${i}.dvUsados`, { tipo: 'number', min: 0, max: c.nivel, modo: 'numeric', aria: `Dados de vida usados: ${c.nome || classePorId(c.classe)?.nome || 'classe'}` })}
          <small>de ${esc(c.nivel)}</small>
        </li>`).join('')}
      </ul>
    </section>

    <section class="cartao">
      <h2>Descanso</h2>
      <div class="botoes">
        <button class="botao" data-acao="descanso-curto">Descanso curto</button>
        <button class="botao destaque" data-acao="descanso-longo">Descanso longo</button>
      </div>
    </section>

    ${cartaoEstado()}
    ${cartaoEfeitos()}
    ${cartaoRecursos()}

    <section class="cartao">
      <h2>Ataques</h2>
      ${ordenavel('ataques', `<ul class="lista-ataques">${ataques || '<li class="vazio">Nenhum ataque ainda.</li>'}</ul>`)}
      <div class="botoes">
        <button class="botao destaque" data-acao="escolher-arma">Arma da lista</button>
        <button class="botao destaque" data-acao="escolher-ataque-magia">Magia ou sopro</button>
      </div>
      <button class="botao largo" data-acao="adicionar" data-lista="ataques">+ Ataque personalizado</button>
    </section>`;
}

function itensNoAtaque(a) {
  const itens = ficha.inventario.map((it, k) => ({ it, k })).filter(({ it }) => it.magico && (String(it.bonus.ataque).trim() || String(it.bonus.dano).trim()));
  if (!itens.length) return '';
  return `<div class="marcadores item-ataques"><small>Bônus de itens mágicos neste ataque</small>${itens.map(({ it, k }) => {
    const vale = valeNoAtaque({ item: true, alcance: it.bonus.alcance, ataques: it.bonus.ataques }, a.uid);
    const det = [it.bonus.ataque && `${it.bonus.ataque} no acerto`, it.bonus.dano && `${it.bonus.dano} no dano`].filter(Boolean).join(', ');
    return `<label class="marcador"><input type="checkbox" data-acao="ataque-item" data-item="${k}" data-uid="${esc(a.uid)}" ${vale ? 'checked' : ''}><span>${esc(it.nome || 'Item mágico')} <small>(${esc(det)}${itemAtivo(it) ? '' : ', sem efeito até sintonizar'})</small></span></label>`;
  }).join('')}</div>`;
}

function resumoAcerto(a) {
  if (a.modo === 'auto') return '<span>Acerta sempre</span>';
  if (a.modo === 'resist') return `<span>CD <b data-calc="cdAtaque:${a.uid}"></b> <small>${esc(nomeAtr(a.resistAtr) || '')}</small></span>`;
  return `<span>Acerto <b data-calc="acerto:${a.uid}"></b></span>`;
}

// ---------- ações ----------

registrar('ataque-item', (alvo) => {
  const it = ficha.inventario[Number(alvo.dataset.item)];
  if (!it) return;
  const b = it.bonus;
  const uid = alvo.dataset.uid;
  if (b.alcance === 'todos') b.ataques = ficha.ataques.map((x) => x.uid);
  if (b.alcance === 'nenhum') b.ataques = [];
  const lista = new Set(b.ataques);
  if (alvo.checked) lista.add(uid); else lista.delete(uid);
  b.ataques = [...lista];
  b.alcance = ficha.ataques.every((x) => lista.has(x.uid)) ? 'todos' : lista.size ? 'alguns' : 'nenhum';
  salvarAgora(ficha);
  desenhar();
});

registrar('inspiracao', (alvo) => {
  const delta = Number(alvo.dataset.delta);
  const atual = Math.max(0, Number(ficha.inspiracao) || 0);
  if (delta < 0 && atual === 0) {
    toast('Sem pontos de inspiração', 'aviso');
    return;
  }
  ficha.inspiracao = atual + delta;
  salvarAgora(ficha);
  desenhar();
  destacar($('[data-campo="inspiracao"]'), 'anim-pop');
  toast(delta > 0 ? `Inspiração: ${ficha.inspiracao}` : `Inspiração usada (restam ${ficha.inspiracao})`, delta > 0 ? 'sucesso' : 'info');
});
