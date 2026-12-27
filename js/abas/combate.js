// Aba Combate: configuração de PV, CA, iniciativa, dados de vida, recursos e ataques.
// O que se usa durante o jogo (dano, cura, rolagens, condições, descanso) fica na Mesa (js/abas/mesa.js).
import { termo } from '../nucleo/termo.js';
import { ATRIBUTOS, classePorId } from '../regras.js';
import { toast, destacar } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc, nomeAtr } from '../nucleo/utilidades.js';
import { nomeClasse, temEstilo, usaDuelismo, usaArmasGrandes, usaArremesso, ehDeArremesso, ataqueDeArmaCorpo, valeNoAtaque, itemAtivo } from '../nucleo/calculos.js';
import { campo, texto, selecao, marcador, ordenavel } from '../nucleo/campos.js';
import { linha, juntar, leitura, maisCampos, fimDetalhe, excluirDaLista, adicionar, vazio } from '../nucleo/linha.js';
import { registrarOrigens, adicionarDe, vazioDe } from '../nucleo/adicionar.js';
import { caEfetiva, deslocEfetivo, chipsCA } from '../combate/efeitos-ativos.js';
import { cartaoRecursos } from '../combate/recursos.js';
import { cartaoForma } from '../combate/forma-selvagem.js';

const OPCOES_ATR_ATAQUE = [
  ['for', 'FOR'], ['des', 'DES'], ['acuidade', 'FOR ou DES (acuidade)'],
  ['int', 'INT'], ['sab', 'SAB'], ['car', 'CAR'], ['conj', 'Atributo de conjuração'], ['nenhum', 'Nenhum'],
];
const OPCOES_MODO_ATAQUE = [['ataque', 'Jogada de ataque'], ['resist', 'Teste de resistência do alvo'], ['auto', 'Acerta sempre']];
const OPCOES_ESCALA = [['', 'Fixo'], ['truque', 'Truque (mais dados nos níveis 5, 11 e 17)'], ['raios', 'Raios (Rajada Mística)'], ['sopro', 'Arma de Sopro']];

const comRerender = (html) => html.replace(/data-tipo="(bool|num)"/g, 'data-tipo="$1" data-rerender');
const ehDeMagiaOuSopro = (a) => a.origem?.startsWith('magia:') || a.origem === 'sopro';

/** Na linha, só o que se rola; o que monta o ataque fica no detalhe. */
function linhaAtaque(a, i) {
  const c = `ataques.${i}`;
  const nome = a.nome || 'Ataque sem nome';
  const semJogada = a.modo === 'resist' || a.modo === 'auto';
  const rolar = (acao, texto, rotulo) => `<button type="button" class="botao pequeno" data-acao="${acao}" data-uid="${a.uid}" aria-label="${esc(rotulo)}">${texto}</button>`;
  const selos = [usaDuelismo(a) && 'Duelismo +2', usaArmasGrandes(a) && 'Armas Grandes', usaArremesso(a) && 'Arremesso +2', a.distancia && temEstilo('arquearia') && 'Arquearia +2'].filter(Boolean);
  return linha({
    chave: `ataque-${a.uid}`, nome: esc(nome), digitado: Boolean(a.nome),
    apoio: juntar(resumoAcerto(a, 'data-mostra'), `<span data-mostra="dano:${a.uid}"></span>`),
    acoes: `${semJogada ? '' : rolar('rolar-ataque', 'Ataque', `Rolar ataque: ${nome}`)}${rolar('rolar-dano', 'Dano', `Rolar dano: ${nome}`)}`,
    corpo: `
      <p class="resumo-ataque">${resumoAcerto(a, 'data-calc', 'Acerto ')}<span>Dano <b data-calc="dano:${a.uid}"></b></span>${selos.map((x) => `<small class="selo">${x}</small>`).join('')}</p>
      ${leitura(a.descricao)}
      ${maisCampos(`mais-ataque-${a.uid}`, 'Editar ataque', `
        ${campo(`${c}.nome`, { rotulo: 'Nome', rerender: true })}
        ${ehDeMagiaOuSopro(a) ? `<div class="grade-2">
          ${a.origem === 'sopro' ? '' : selecao(`${c}.classeUid`, ficha.classes.map((x) => [x.uid, nomeClasse(x)]), { rotulo: 'Classe que conjura', rerender: true })}
          ${selecao(`${c}.modo`, OPCOES_MODO_ATAQUE, { rotulo: 'Como acerta', rerender: true })}
          ${a.modo === 'resist' ? selecao(`${c}.resistAtr`, ATRIBUTOS.map((x) => [x.id, x.nome]), { rotulo: 'Resistência do alvo', rerender: true }) : ''}
          ${selecao(`${c}.escala`, OPCOES_ESCALA, { rotulo: 'Dano por nível', rerender: true })}
        </div>` : ''}
        <div class="grade-2">
          ${selecao(`${c}.atr`, OPCOES_ATR_ATAQUE, { rotulo: 'Atributo' })}
          ${campo(`${c}.bonus`, { rotulo: 'Bônus extra no acerto', tipo: 'number' })}
          ${campo(`${c}.dano`, { rotulo: 'Dados de dano', placeholder: '1d8' })}
          ${campo(`${c}.tipoDano`, { rotulo: 'Tipo de dano', placeholder: 'cortante' })}
          ${campo(`${c}.bonusDano`, { rotulo: 'Bônus extra no dano', tipo: 'number' })}
        </div>
        <div class="marcadores">
          ${marcador(`${c}.prof`, 'Proficiente')}
          ${temEstilo('arremesso') && ehDeArremesso(a) && !a.distancia ? comRerender(marcador(`${c}.arremessada`, 'Arremessar neste ataque (+2 do estilo)')) : ''}
          ${(temEstilo('duelismo') || temEstilo('armas-grandes')) && ataqueDeArmaCorpo(a) ? comRerender(marcador(`${c}.semEstilo`, 'Não usar o estilo de luta neste ataque')) : ''}
          ${marcador(`${c}.somarMod`, 'Somar modificador ao dano')}
        </div>
        ${itensNoAtaque(a)}
        ${texto(`${c}.descricao`, 'Descrição (arma mágica, propriedades, efeitos)', 3).replace('<textarea', '<textarea data-rerender')}`, !a.nome)}
      ${fimDetalhe('', excluirDaLista('ataques', i, 'Excluir ataque'))}`,
  });
}

registrarOrigens('ataques', () => ['Adicionar ataque', [
  ['data-acao="escolher-arma"', 'Arma da lista', 'Acerto e dano já calculados.'],
  ['data-acao="escolher-ataque-magia"', 'Magia ou sopro', 'Magias que causam dano e a Arma de Sopro.'],
  ['data-acao="adicionar" data-lista="ataques"', 'Em branco', 'Você escreve o nome, os dados e o atributo.'],
  ['data-acao="proprio-criar" data-cat="item" data-tipo="Arma"', 'Criar arma própria', 'Fica guardada em Conteúdo próprio e aparece na lista de armas.'],
]]);

function linhaCA(x, i) {
  return linha({
    chave: `caalt-${x.uid}`, nome: esc(x.nome || 'CA sem nome'), digitado: Boolean(x.nome), apoio: `CA ${esc(x.valor)}`,
    corpo: `<div class="grade-2">
        ${campo(`caAlt.${i}.nome`, { rotulo: 'Nome', placeholder: 'Com escudo', rerender: true })}
        ${campo(`caAlt.${i}.valor`, { rotulo: 'CA', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
      </div>
      ${fimDetalhe('', excluirDaLista('caAlt', i, 'Excluir CA'))}`,
  });
}

export function abaCombate() {
  const ataques = ficha.ataques.map(linhaAtaque).join('');
  const cas = (ficha.caAlt || []).map(linhaCA).join('');

  return `
    <section class="cartao">
      <h2>Ataques <small>${ficha.ataques.length || ''}</small>${adicionarDe('ataques', 'ataque')}</h2>
      ${ordenavel('ataques', ataques ? `<ul class="lista">${ataques}</ul>` : vazio('Nenhum ataque ainda.', vazioDe('ataques', 'Adicionar ataque')))}
    </section>

    <section class="cartao">
      <h2>Vida, defesa e movimento</h2>
      <div class="grade-3 pv-config">
        ${campo('pv.atual', { rotulo: 'Atual', tipo: 'number', rerender: true })}
        ${campo('pv.max', { rotulo: 'Máximo', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
        ${campo('pv.temp', { rotulo: 'Temporário', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
      </div>
      <div class="grade-3 estatisticas">
        <label class="estat">${campo('ca', { tipo: 'number', min: 0, modo: 'numeric', rerender: true })}<small>${termo('ca', ficha.caAlt?.length ? 'CA base' : 'CA')}${caEfetiva() !== (Number(ficha.ca) || 0) ? ` <b class="ef-mod">→ ${caEfetiva()}</b>` : ''}</small></label>
        <div class="estat"><b data-calc="iniciativa"></b><small>${termo('iniciativa', 'Iniciativa')}</small></div>
        <label class="estat">${campo('deslocamento', { rerender: true })}<small>${termo('deslocamento', 'Deslocamento')}${deslocEfetivo() !== ficha.deslocamento ? ` <b class="ef-mod">→ ${esc(deslocEfetivo())}</b>` : ''}</small></label>
      </div>
      ${chipsCA()}
      ${temEstilo('defesa') ? `<label class="marcador"><input type="checkbox" data-campo="semArmadura" data-tipo="bool" data-rerender ${ficha.semArmadura ? 'checked' : ''}><span>Estou sem armadura agora (o +1 de Defesa não soma)</span></label>` : ''}
      <div class="grade-2">
        ${campo('iniciativaBonus', { rotulo: 'Bônus extra de iniciativa', tipo: 'number' })}
      </div>
      <h3>${termo('dv', 'Dados de vida usados')}</h3>
      <ul class="lista-dv">${ficha.classes.map((c, i) => `
        <li>
          <span>${esc(c.nome || classePorId(c.classe)?.nome || 'Classe')} <small>${esc(c.dv)}</small></span>
          ${campo(`classes.${i}.dvUsados`, { tipo: 'number', min: 0, max: c.nivel, modo: 'numeric', aria: `Dados de vida usados: ${c.nome || classePorId(c.classe)?.nome || 'classe'}` })}
          <small>de ${esc(c.nivel)}</small>
        </li>`).join('')}
      </ul>
      <div class="sub-titulo"><h3>CA alternativa</h3>${adicionar('data-acao="adicionar" data-lista="caAlt"', 'CA alternativa')}</div>
      ${cas ? `<p class="dica">Toque numa CA lá em cima para usá-la. Efeitos de magias e itens somam por cima.</p>${ordenavel('caAlt', `<ul class="lista">${cas}</ul>`)}` : '<p class="dica">Com escudo, sem armadura: cadastre cada uma e troque com um toque.</p>'}
    </section>

    ${cartaoForma()}
    ${cartaoRecursos()}`;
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

/** `ver`: data-calc deixa pôr um valor seu ao toque; data-mostra só mostra (na linha, o toque abre o detalhe). */
function resumoAcerto(a, ver, rotulo = '') {
  if (a.modo === 'auto') return '<span>Acerta sempre</span>';
  if (a.modo === 'resist') return `<span>CD <b ${ver}="cdAtaque:${a.uid}"></b> ${esc(nomeAtr(a.resistAtr) || '')}</span>`;
  return `<span>${rotulo}<b ${ver}="acerto:${a.uid}"></b></span>`;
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
