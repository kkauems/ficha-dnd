// Janelas do mestre para pedir um teste ou um descanso e para mandar dano, cura ou PV temporários a quem está na
// sessão ao vivo. O envio e o campo rápido na ficha do personagem ficam em ao-vivo-pedidos.js.
import { ATRIBUTOS, PERICIAS } from '../regras.js';
import { toast } from '../interface.js';
import { TIPOS_DANO } from '../proprio/formato.js';
import { fraseDoPedido, nomeDoTeste, resultadoDoPedido } from '../sessao/pedidos.js';
import { $, $$, esc, M, acao } from './estado.js';
import { AV, contaDoCartao } from './ao-vivo.js';
import { gruposDePedidos, pedir } from './ao-vivo-pedidos.js';
import { abrirFolha, fecharFolha } from './folha.js';

const pessoas = () => AV.participantes.map((p) => ({ conta: p.conta, nome: p.resumo.nome || 'Sem nome' }));
const listar = (nomes) => new Intl.ListFormat('pt-BR').format(nomes);
const opcoes = (lista, atual = '') => lista.map(([v, nome]) => `<option value="${v}" ${v === atual ? 'selected' : ''}>${nome}</option>`).join('');
const TIPOS = [['dano', 'Dano'], ['cura', 'Cura'], ['temp', 'PV temporários']];
let ultimo = { q: 'pericia:percepcao', modo: '', seg: false };

function abrirTeste() {
  const grupo = (nome, tipo, lista) => `<optgroup label="${nome}">${opcoes(lista.map((x) => [`${tipo}:${x.id}`, nomeDoTeste(`${tipo}:${x.id}`)]), ultimo.q)}</optgroup>`;
  abrirFolha({
    tipo: 'texto', titulo: 'Pedir um teste', curta: true,
    html: `
      <div class="tags" role="group" aria-label="Quem rola">${pessoas().map((p) => `<button type="button" class="tag todas" data-m="vivo-quem" data-conta="${esc(p.conta)}" aria-pressed="true">${esc(p.nome)}</button>`).join('')}</div>
      <label class="campo m-espaco"><span>Teste</span><select id="vp-q">
        <option value="iniciativa" ${ultimo.q === 'iniciativa' ? 'selected' : ''}>Iniciativa</option>
        <optgroup label="Ataques">${opcoes([['acerto', 'Rolagem de acerto'], ['dano', 'Rolagem de dano']], ultimo.q)}</optgroup>
        ${grupo('Perícias', 'pericia', PERICIAS)}${grupo('Resistências', 'resist', ATRIBUTOS)}${grupo('Atributos', 'atributo', ATRIBUTOS)}</select></label>
      ${M.camp.combate.lista.length ? `<label class="campo m-espaco"><span>Alvo do acerto ou dano</span><select id="vp-alvo">${opcoes([['', 'Sem alvo'], ...M.camp.combate.lista.map((x) => [x.uid, esc(x.oculto ? `${x.nome} (escondido)` : x.nome)])])}</select></label>` : ''}
      <div class="grade-2 m-espaco">
        <label class="campo"><span>CD, só você vê</span><input id="vp-cd" type="number" inputmode="numeric" min="1" max="40" placeholder="Sem CD"></label>
        <label class="campo"><span>Dados</span><select id="vp-modo">${opcoes([['', 'Normal'], ['van', 'Com vantagem'], ['des', 'Com desvantagem']], ultimo.modo)}</select></label>
      </div>
      <label class="marcador m-espaco"><input type="checkbox" id="vp-seg" ${ultimo.seg ? 'checked' : ''}><span>Os outros jogadores não veem o resultado</span></label>
      <button type="button" class="botao largo destaque m-espaco" data-m="vivo-mandar-teste">Pedir</button>`,
  });
}

const quemVai = () => `<div class="tags" role="group" aria-label="Quem descansa">${pessoas().map((p) => `<button type="button" class="tag todas" data-m="vivo-quem" data-conta="${esc(p.conta)}" aria-pressed="true">${esc(p.nome)}</button>`).join('')}</div>`;
function abrirDescanso() {
  const chip = (v, nome) => `<button type="button" class="tag todas" data-m="vivo-quanto" data-v="${v}" aria-pressed="${v === 'curto'}">${nome}</button>`;
  abrirFolha({
    tipo: 'texto', titulo: 'Pedir um descanso', curta: true,
    html: `
      ${quemVai()}
      <div class="tags m-espaco" role="group" aria-label="Qual descanso" id="vp-desc">${chip('curto', 'Descanso curto')}${chip('longo', 'Descanso longo')}</div>
      <button type="button" class="botao largo destaque m-espaco" data-m="vivo-mandar-descanso">Pedir</button>
      <p class="dica abaixo">O longo entra direto na ficha; no curto, cada um escolhe os dados de vida. Dá para desfazer na lista.</p>`,
  });
}

/** quanto: Map conta → 'tudo' | 'metade' de quem já vem marcado. */
function abrirPv(quanto = new Map(), qtd = '') {
  const chip = (conta, v, nome) => `<button type="button" class="tag todas" data-m="vivo-quanto" data-v="${v}" aria-pressed="${(quanto.get(conta) || '') === v}">${nome}</button>`;
  abrirFolha({
    tipo: 'texto', titulo: 'Dano ou cura', curta: true,
    html: `
      <div class="grade-3">
        <label class="campo"><span>Quanto</span><input id="vp-qtd" type="number" inputmode="numeric" min="1" value="${esc(qtd)}"></label>
        <label class="campo"><span>O quê</span><select id="vp-tipo">${opcoes(TIPOS)}</select></label>
        <label class="campo"><span>Tipo de dano</span><select id="vp-dt"><option value="">Não dizer</option>${opcoes(TIPOS_DANO.map((t) => [t, t]))}</select></label>
      </div>
      <ul class="mv-quanto m-espaco">${pessoas().map((p) => `
        <li data-conta="${esc(p.conta)}"><span>${esc(p.nome)}</span><div class="tags" role="group" aria-label="Quanto para ${esc(p.nome)}">${chip(p.conta, '', 'Nada')}${chip(p.conta, 'metade', 'Metade')}${chip(p.conta, 'tudo', 'Inteiro')}</div></li>`).join('')}</ul>
      <button type="button" class="botao largo destaque m-espaco" data-m="vivo-mandar-pv">Mandar</button>
      <p class="dica abaixo">Entra direto na ficha. Escolha Metade para quem resistiu; dá para desfazer na lista.</p>`,
  });
}

const marcar = (alvo) => $$('.tag', alvo.parentElement).forEach((b) => b.setAttribute('aria-pressed', String(b === alvo)));
const alguem = () => { if (pessoas().length) return true; toast('Ninguém entrou na sessão ainda.', 'aviso'); return false; };

acao('vivo-pedir', () => { if (alguem()) abrirTeste(); });
acao('vivo-descanso', () => { if (alguem()) abrirDescanso(); });
acao('vivo-mandar-descanso', () => {
  const contas = new Set($$('[data-m="vivo-quem"][aria-pressed="true"]').map((b) => b.dataset.conta));
  const para = pessoas().filter((p) => contas.has(p.conta));
  if (!para.length) return toast('Escolha quem descansa.', 'aviso');
  const base = { tipo: 'desc', longo: $('#vp-desc [aria-pressed="true"]')?.dataset.v === 'longo' };
  fecharFolha();
  pedir(para, base);
  return toast(`Mandado a ${listar(para.map((p) => p.nome))}: ${fraseDoPedido(base)}`, 'sucesso');
});
acao('vivo-quem', (alvo) => alvo.setAttribute('aria-pressed', String(alvo.getAttribute('aria-pressed') !== 'true')));
acao('vivo-quanto', marcar);
acao('vivo-pv', (alvo) => {
  if (!alguem()) return;
  const { g, refs } = alvo.dataset;
  const quanto = new Map();
  if (refs) for (const ref of refs.split(',')) quanto.set(contaDoCartao(ref), 'tudo');
  // Depois de uma resistência: quem não passou leva tudo, quem passou leva metade.
  for (const p of gruposDePedidos().find((x) => x.g === g)?.lista || []) {
    if (p.resp?.f === 'sim') quanto.set(p.conta, resultadoDoPedido(p).passou ? 'metade' : 'tudo');
  }
  abrirPv(quanto, refs ? $('#m-area-qtd')?.value : '');
});
acao('vivo-mandar-teste', () => {
  const contas = new Set($$('[data-m="vivo-quem"][aria-pressed="true"]').map((b) => b.dataset.conta));
  const para = pessoas().filter((p) => contas.has(p.conta));
  if (!para.length) return toast('Escolha quem vai rolar.', 'aviso');
  ultimo = { q: $('#vp-q').value, modo: $('#vp-modo').value, seg: $('#vp-seg').checked };
  const cd = Math.floor(Number($('#vp-cd').value)) || 0;
  const x = ['acerto', 'dano'].includes(ultimo.q) && M.camp.combate.lista.find((c) => c.uid === $('#vp-alvo')?.value);
  fecharFolha();
  // O nome que o jogador vê é o mesmo da iniciativa dele: apelido no lugar do nome.
  pedir(para, { ...(x ? { alvo: x.uid, alvoNome: x.oculto ? 'um alvo escondido' : x.apelido || x.nome } : {}), tipo: 'teste', ...ultimo, cd: cd > 0 ? cd : 0 });
  return toast(`Pedido a ${listar(para.map((p) => p.nome))}: ${fraseDoPedido({ tipo: 'teste', ...ultimo })}`, 'sucesso');
});
acao('vivo-mandar-pv', () => {
  const qtd = Math.floor(Number($('#vp-qtd').value)) || 0;
  if (qtd < 1) { $('#vp-qtd').focus(); return toast('Diga quanto.', 'aviso'); }
  const tipo = $('#vp-tipo').value;
  const quanto = new Map($$('.mv-quanto li').map((li) => [li.dataset.conta, $('[aria-pressed="true"]', li)?.dataset.v || '']));
  const para = pessoas().filter((p) => quanto.get(p.conta)).map((p) => (quanto.get(p.conta) === 'metade' ? { ...p, qtd: Math.floor(qtd / 2), metade: true } : { ...p, qtd })).filter((p) => p.qtd);
  if (!para.length) return toast('Escolha quem recebe.', 'aviso');
  const base = { tipo, dt: tipo === 'dano' ? $('#vp-dt').value : '' };
  fecharFolha();
  pedir(para, base);
  return toast(`Mandado a ${listar(para.map((p) => p.nome))}: ${fraseDoPedido({ ...base, qtd })}`, 'sucesso');
});
acao('vivo-pv-ja', (alvo) => {
  const campo = $('#vp-ja');
  const qtd = Math.floor(Number(campo.value)) || 0;
  const p = pessoas().find((x) => x.conta === contaDoCartao(alvo.dataset.ref));
  if (qtd < 1 || !p) { campo.focus(); return toast(p ? 'Diga quanto.' : 'Este personagem não está na sessão.', 'aviso'); }
  campo.value = '';
  pedir([p], { tipo: alvo.dataset.t, qtd, dt: '' });
  return toast(`Mandado a ${p.nome}: ${fraseDoPedido({ tipo: alvo.dataset.t, qtd })}`, 'sucesso');
});
document.addEventListener('keydown', (ev) => {
  const botao = ev.key === 'Enter' && { 'vp-ja': '[data-m="vivo-pv-ja"][data-t="dano"]', 'vp-qtd': '[data-m="vivo-mandar-pv"]', 'vp-cd': '[data-m="vivo-mandar-teste"]' }[ev.target.id];
  if (botao) { ev.preventDefault(); $(botao)?.click(); }
});
