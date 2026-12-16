import {
  ATRIBUTOS, PERICIAS, MOEDAS, modificador, comSinal, fichaNova, espacosPorNivel, novaClasse, classePorId, novoUid,
  racaPorId, circuloMaximo, CONDICOES,
} from './regras.js';
import { CRIATURAS } from './dados/carregar.js';
import { SUBCLASSES, TERMO_SUBCLASSE } from './dados/subclasses.js';
import { guiaHTML, SECOES as SECOES_GUIA } from './guia.js';
import { tempoRestante, resumoEfeito, caComEfeitos, deslocComEfeitos } from './efeitos.js';

import { toast, confirmar, animarSaida, destacar } from './interface.js';
import { ic } from './icones.js';
import * as Mestre from './mestre.js';
import { recortarFoto } from './recorte.js';
import {
  carregar, exportarJSON, importarJSON, pedirArmazenamentoPersistente,
  listarPersonagens, lerPersonagem, definirAtual, adicionarPersonagem, excluirPersonagem,
  restaurarPersonagem, lerBackup, marcarBackup,
} from './armazenamento.js';
import { ficha, definirFicha, abaAtual, definirAba, salvar, salvarAgora, definirDesenho } from './nucleo/estado.js';
import { temAcao, executar } from './nucleo/acoes.js';
import { MAGIAS, magiaPorId, subclasseDe, srdDaMagia } from './nucleo/catalogo.js';
import { $, $$, esc, lerCaminho, gravarCaminho, nomeAtr } from './nucleo/utilidades.js';
import {
  ataquePorUid, classePorUid, companheiroPorUid, nomeClasse,
  maxRecurso, recargaDe, AUTO, degrauTruque, expressaoDano,
  personalizado, get, formatar, TEXTO, KG, rotulo, calc, itemAtivo, catDoItem,
  efeitosItens, temEstilo, usaArmasGrandes,
} from './nucleo/calculos.js';
import { campo, ajustarAltura, texto, selecao, marcador, ordenavel, organizando, pipsEspacos } from './nucleo/campos.js';
import { abaFicha, aplicarRaca, aplicarPresetClasse } from './abas/ficha.js';
import { abaPericias } from './abas/pericias.js';
import { abaCaracteristicas, listaCaracteristicas, chaveCarac, editarNotaCarac } from './abas/caracteristicas.js';
import { gruposDaClasse, gruposDaRaca, grupoPorId, textoEscolhas } from './abas/escolhas.js';
import { abaCombate } from './abas/combate.js';
import { estadoVida, ajustarQueda, secaoMorte, avisoCaido } from './combate/vida.js';
import { abrirRegraCondicao } from './combate/condicoes.js';
import {
  catEfeito, efeitosDe, caBase, chipsCA, caEfetiva, deslocEfetivo,
  sincronizarEfeitos, cartaoEfeitos,
} from './combate/efeitos-ativos.js';
import { sinalExpr, extrasDaRolagem, vantagemPorEfeito, rolarExtras, consumirUmaVez } from './combate/efeitos-rolagem.js';
import './combate/bonus-recebido.js';
import { TEXTO_RECARGA, controleRecurso } from './combate/recursos.js';
import { concluirDescansoCurto } from './combate/descansos.js';
import { dado, rolarExpressao } from './dados-rolagem/sorteio.js';
import { registrarLista, abrirEscolha, itemEscolha, buscarEscolha } from './nucleo/janela-escolha.js';
import { abaMagias } from './abas/magias.js';
import { filtroEtiqueta, limparFiltroEtiqueta } from './magias/etiquetas.js';
import { CLASSES_SEM_PREPARO, classeSemPreparo, magiaPronta, mostrarNivel } from './magias/lista.js';
import { LINK_MAGIA_PADRAO, linkMagia, notasBaseMagia, buscarNoSeletor } from './magias/seletor.js';
import { podeConjurar, usarRolagem } from './magias/conjurar.js';
import { descricoesSRD, carregarDescricoes, textoRico, abrirInfoMagia } from './magias/descricao.js';
import './magias/ataques-prontos.js';
import { prefDados, salvarPrefDados, vibrar } from './dados-rolagem/preferencias.js';

definirFicha(carregar());
{
  const aba = sessionStorage.getItem('ficha-dnd:aba') || 'ficha';
  definirAba(aba === 'notas' ? 'ajustes' : aba); // Backup virou parte de Ajustes
}
definirDesenho(render);
usarRolagem(abrirRolagem); // conjurar oferece rolar o ataque (a rolagem sai do app.js na etapa 8)
registrarLista('criatura', linhasCriaturas);

let estavaAcimaDaCarga = null;

/** Atualiza só os números calculados, sem redesenhar os campos (mantém o foco). */
function atualizarCalculos() {
  for (const el of $$('[data-calc]')) {
    const [tipo, arg] = el.dataset.calc.split(':');
    if (!AUTO[tipo]) continue;
    el.textContent = formatar(tipo, get(tipo, arg));
    el.classList.toggle('personalizado', personalizado(tipo, arg));
  }
  const pesoEl = $('[data-calc="peso"]');
  const acima = get('peso') > get('carga');
  if (pesoEl) pesoEl.classList.toggle('alerta', acima);
  if (acima && !estavaAcimaDaCarga && pesoEl) toast('Peso acima da capacidade de carga', 'aviso');
  estavaAcimaDaCarga = acima;
  atualizarTopo();
}

// ---------- editor de valores personalizados ----------

function abrirEditor(chave) {
  const [tipo, arg] = chave.split(':');
  const dlg = $('#editor');
  const input = $('#ed-valor');
  dlg.dataset.chave = chave;
  $('#ed-titulo').textContent = rotulo(tipo, arg);
  $('#ed-auto').textContent = formatar(tipo, AUTO[tipo](arg));
  input.type = TEXTO.has(tipo) ? 'text' : 'number';
  input.step = KG.has(tipo) ? '0.1' : '1';
  input.value = personalizado(tipo, arg) ? ficha.sobrescritas[chave] : '';
  input.placeholder = String(AUTO[tipo](arg));
  $('#ed-limpar').hidden = !personalizado(tipo, arg);
  dlg.showModal();
  setTimeout(() => input.focus({ preventScroll: true }), 50);
}

function fecharEditor(acao) {
  const dlg = $('#editor');
  const chave = dlg.dataset.chave;
  const [tipo] = chave.split(':');
  const bruto = $('#ed-valor').value.trim();
  if (acao === 'auto' || (acao === 'salvar' && bruto === '')) {
    Reflect.deleteProperty(ficha.sobrescritas, chave);
  } else if (acao === 'salvar') {
    if (TEXTO.has(tipo)) ficha.sobrescritas[chave] = bruto;
    else {
      const n = Number(bruto.replace(',', '.').replace('−', '-'));
      if (!Number.isFinite(n)) {
        toast('Digite um número.', 'erro');
        return;
      }
      ficha.sobrescritas[chave] = n;
    }
  }
  dlg.close();
  if (acao !== 'cancelar') {
    salvarAgora(ficha);
    render();
    const voltou = acao === 'auto' || bruto === '';
    toast(voltou ? 'Voltou ao valor automático' : 'Valor personalizado salvo', voltou ? 'info' : 'sucesso');
    for (const el of $$(`[data-calc="${chave}"]`)) destacar(el, 'anim-pop');
  }
}

/** Ao tirar um ataque ou classe da ficha, tira também os valores personalizados dele. */
function limparSobrescritas(uid) {
  if (!uid) return;
  for (const k of Object.keys(ficha.sobrescritas)) {
    if (k.endsWith(`:${uid}`)) Reflect.deleteProperty(ficha.sobrescritas, k);
  }
}

function atualizarTopo() {
  $('#topo-nome').textContent = ficha.nome || 'Novo personagem';
  const foto = /^data:image\//.test(ficha.historia.foto) ? ficha.historia.foto : '';
  const avatar = $('#topo-foto');
  avatar.hidden = !foto;
  if (foto && avatar.getAttribute('src') !== foto) avatar.src = foto;
  $('#topo-inicial').hidden = Boolean(foto);
  $('#topo-inicial').textContent = (ficha.nome.trim()[0] || '?').toUpperCase();
  const sub = ficha.classes
    .map((c) => `${c.nome || classePorId(c.classe)?.nome || 'Classe'} ${c.nivel}`)
    .join(' / ');
  $('#topo-sub').textContent = sub;
  const pv = ficha.pv;
  $('#topo-pv').textContent = `${pv.atual}${pv.temp > 0 ? `+${pv.temp}` : ''}/${pv.max}`;
  const caAgora = caEfetiva();
  $('#topo-ca').textContent = caAgora;
  $('#chip-ca').classList.toggle('com-efeito', caAgora !== caBase());
  const insp = Number(ficha.inspiracao) || 0;
  $('#topo-insp').hidden = insp <= 0;
  $('#topo-insp').innerHTML = `${ic('estrela')}${insp > 1 ? insp : ''}`;
  const pct = pv.max > 0 ? pv.atual / pv.max : 1;
  const chip = $('#chip-pv');
  const vida = estadoVida();
  chip.classList.toggle('baixo', pct <= 0.5 && pct > 0.25);
  chip.classList.toggle('critico', pct <= 0.25);
  chip.classList.toggle('caido', vida !== 'ok');
  $('#topo-pv-icone').innerHTML = vida === 'morto' ? ic('caveira') : vida === 'ok' ? '' : ic('alerta');
  $('#topo-pv-icone').hidden = vida === 'ok';
}

// Magias (conjurar, lista, seletor, descrição, ataques prontos): js/magias/ e js/abas/magias.js.

// Estado só da tela (não vai para o backup). Listas em modo de organizar: nucleo/campos.js.
// Descrições longas que a pessoa abriu ("ver mais"), para continuarem abertas ao redesenhar.
const descAbertas = new Set();

// ---------- cartões recolhíveis: toque no título mostra ou esconde o conteúdo ----------
const CHAVE_CARTOES = 'ficha-dnd:cartoes';
const estadoCartoes = (() => { try { return JSON.parse(localStorage.getItem(CHAVE_CARTOES)) || {}; } catch { return {}; } })();
const tituloCartao = (h2) => [...h2.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();

/** Cartões que começam fechados: informação de consulta, longa ou pouco usada. */
function comecaRecolhido(aba, titulo, sec) {
  if (aba === 'caracteristicas') return titulo !== 'Suas características e talentos' && !/faltam/i.test(sec.textContent);
  if (aba === 'ficha') return Boolean(sec.querySelector('h2 small')) && /\d+\s*m$/.test(sec.querySelector('h2 small').textContent.trim()); // raça
  if (aba === 'combate' && titulo === 'Condições') return !sec.querySelector('[aria-pressed="true"]');
  if (aba === 'diario' && (titulo === 'Sessões' || titulo === 'NPCs conhecidos')) return Number(sec.querySelector('h2 small')?.textContent) > 3;
  if (aba === 'ajustes' && titulo === 'Instalar no celular') return true;
  return false;
}

/** Reordena os cartões do painel pela ordem salva. Outros elementos ficam onde estão. */
/** Nome de cada cartão para a ordem: o título ou, sem título, os rótulos de dentro (ex.: "CA, Iniciativa"). */
function marcarCartoes(painel) {
  let semTitulo = 0;
  for (const sec of $$(':scope > section.cartao', painel)) {
    const titulo = sec.dataset.cartao ? $(':scope > h2 > .h2-titulo', sec)?.textContent.trim() || sec.dataset.cartao.slice(abaAtual.length + 1) : '';
    sec.dataset.ordem = sec.dataset.cartao ? sec.dataset.cartao.slice(abaAtual.length + 1) : `sem-titulo-${semTitulo++}`;
    const rotulos = $$('small, .campo > span', sec).map((e) => e.firstChild?.textContent?.trim()).filter(Boolean).slice(0, 3);
    sec.dataset.nomeOrdem = titulo || (rotulos.length ? rotulos.join(', ') : 'Cartão sem título');
  }
}

function ordenarCartoes(painel) {
  marcarCartoes(painel);
  const secs = $$(':scope > section.cartao', painel);
  const salva = ordemSalva.cartoes[abaAtual];
  if (!salva?.length || secs.length < 2) return;
  const novas = ordenarPor(secs, (s) => s.dataset.ordem, salva);
  const marcas = secs.map((s) => { const m = document.createComment(''); s.replaceWith(m); return m; });
  marcas.forEach((m, i) => m.replaceWith(novas[i]));
}

function prepararCartoes(painel) {
  if (!painel) return;
  for (const sec of $$(':scope > section.cartao, :scope > .grade-cartoes > section.cartao', painel)) {
    const h2 = $(':scope > h2', sec);
    const titulo = h2 && tituloCartao(h2);
    if (!titulo) continue;
    // O título vira um elemento próprio, para os números e links ao lado quebrarem
    // para a linha de baixo inteiros, em vez de empilhar palavra por palavra.
    if (!$(':scope > .h2-titulo', h2)) {
      const span = document.createElement('span');
      span.className = 'h2-titulo';
      for (const n of [...h2.childNodes]) { if (n.nodeType === 3 || (n.nodeType === 1 && !n.matches('small, button, a'))) span.appendChild(n); else break; }
      h2.prepend(span);
    }
    const chave = `${abaAtual}:${titulo}`;
    const fechado = chave in estadoCartoes ? estadoCartoes[chave] : comecaRecolhido(abaAtual, titulo, sec);
    sec.classList.add('recolhivel');
    sec.classList.toggle('recolhido', fechado);
    sec.dataset.cartao = chave;
    h2.setAttribute('role', 'button');
    h2.setAttribute('tabindex', '0');
    h2.setAttribute('aria-expanded', String(!fechado));
  }
}

function alternarCartao(sec, abrir = sec.classList.contains('recolhido')) {
  sec.classList.toggle('recolhido', !abrir);
  $(':scope > h2', sec)?.setAttribute('aria-expanded', String(abrir));
  if (abrir) destacar(sec, 'anim-cartao');
  estadoCartoes[sec.dataset.cartao] = !abrir;
  try { localStorage.setItem(CHAVE_CARTOES, JSON.stringify(estadoCartoes)); } catch { /* sem espaço */ }
  for (const t of $$('textarea', sec)) ajustarAltura(t);
}

document.addEventListener('click', (ev) => {
  const h2 = ev.target.closest('section.recolhivel > h2');
  if (!h2 || ev.target.closest('button, a, input, select, label, [data-calc]')) return;
  alternarCartao(h2.parentElement);
});
document.addEventListener('keydown', (ev) => {
  const h2 = ev.target.closest?.('section.recolhivel > h2');
  if (h2 && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); alternarCartao(h2.parentElement); }
});

// Aba Magias: js/abas/magias.js e js/magias/ (lista, etiquetas).

function abaItens() {
  const moedas = MOEDAS.map((m) =>
    `<label class="moeda" title="${m.titulo}"><small>${m.nome}</small>${campo(`moedas.${m.id}`, { tipo: 'number', min: 0, modo: 'numeric' })}</label>`).join('');

  const sintonizados = ficha.inventario.filter((x) => x.magico && x.sintonia && x.sintonizado).length;
  const opcoesAlcance = [['todos', 'Todos os ataques'], ['alguns', 'Só nos ataques que eu marcar'], ['nenhum', 'Nenhum ataque']];
  const escolhaAtaques = (it, i) => (it.bonus.alcance !== 'alguns' ? '' : ficha.ataques.length
    ? `<div class="item-ataques">${ficha.ataques.map((a) => `<label class="marcador"><input type="checkbox" data-acao="item-ataque" data-i="${i}" data-uid="${esc(a.uid)}" ${it.bonus.ataques.includes(a.uid) ? 'checked' : ''}><span>${esc(a.nome || 'Ataque sem nome')}</span></label>`).join('')}</div>`
    : '<p class="dica">Você ainda não tem ataques em Combate.</p>');
  const itens = ficha.inventario.map((it, i) => {
    const bon = resumoEfeito(catDoItem(it));
    const ativo = itemAtivo(it);
    return `
    <li class="item ${it.magico ? 'magico' : ''}">
      ${campo(`inventario.${i}.nome`, { placeholder: 'Item', classe: 'largo' })}
      <label class="mini"><small>Qtd</small>${campo(`inventario.${i}.qtd`, { tipo: 'number', min: 0, modo: 'numeric' })}</label>
      <label class="mini"><small>kg</small>${campo(`inventario.${i}.peso`, { tipo: 'number', min: 0, modo: 'decimal' })}</label>
      <button class="icone perigo" data-acao="remover" data-lista="inventario" data-i="${i}" aria-label="Remover item">✕</button>
      <div class="item-desc">
        ${it.magico ? `<div class="item-magico">
          <span class="tag todas">${ic('brilho')} Mágico</span>
          ${it.sintonia ? `<button type="button" class="tag todas" data-acao="sintonizar" data-i="${i}" aria-pressed="${Boolean(it.sintonizado)}">${it.sintonizado ? '✓ Sintonizado' : 'Sintonizar'}</button>` : ''}
          ${bon.length ? `<small class="${ativo ? '' : 'inativo'}">${esc(bon.join(' · '))}${ativo ? '' : ' (sem efeito até sintonizar)'}</small>` : ''}
        </div>` : ''}
        ${it.descricao?.trim() ? `<p class="desc-ataque">${esc(it.descricao.trim())}</p>` : ''}
        <details data-chave="item-${i}">
          <summary>${it.descricao?.trim() || it.magico ? 'Editar detalhes' : 'Descrição e bônus mágicos'}</summary>
          ${texto(`inventario.${i}.descricao`, 'Descrição (propriedades, efeitos, cargas, valor)', 3)}
          ${marcador(`inventario.${i}.magico`, 'Item mágico ou especial (dá bônus)').replace('data-tipo="bool"', 'data-tipo="bool" data-rerender')}
          ${it.magico ? `
          ${marcador(`inventario.${i}.sintonia`, 'Exige sintonização (máximo de 3)').replace('data-tipo="bool"', 'data-tipo="bool" data-rerender')}
          <p class="dica">Bônus que somam sozinhos enquanto o item ${it.sintonia ? 'estiver sintonizado' : 'estiver com você'}. Ataque, dano e resistências aceitam número ou dado (1, 2, 1d4).</p>
          <div class="grade-2 item-bonus">
            ${campo(`inventario.${i}.bonus.ca`, { rotulo: 'CA', tipo: 'number', modo: 'numeric', rerender: true })}
            ${campo(`inventario.${i}.bonus.desloc`, { rotulo: 'Deslocamento (m)', tipo: 'number', modo: 'decimal', rerender: true })}
            ${campo(`inventario.${i}.bonus.ataque`, { rotulo: 'Ataque', placeholder: '1', rerender: true })}
            ${campo(`inventario.${i}.bonus.dano`, { rotulo: 'Dano', placeholder: '1', rerender: true })}
            ${campo(`inventario.${i}.bonus.resist`, { rotulo: 'Resistências', placeholder: '1', rerender: true })}
            ${selecao(`inventario.${i}.bonus.alcance`, opcoesAlcance, { rotulo: 'Ataque e dano valem em', rerender: true })}
          </div>
          ${escolhaAtaques(it, i)}` : ''}
        </details>
      </div>
    </li>`;
  }).join('');

  return `
    <section class="cartao">
      <h2>Moedas</h2>
      <div class="moedas">${moedas}</div>
    </section>
    <section class="cartao">
      <h2>Inventário <small><span data-calc="peso"></span> de <span data-calc="carga"></span></small></h2>
      ${ficha.inventario.some((x) => x.magico && x.sintonia) ? `<p class="dica sintonia-conta">Sintonizados: <b>${sintonizados} de 3</b></p>` : ''}
      ${ordenavel('inventario', `<ul class="lista-itens">${itens || '<li class="vazio">Mochila vazia.</li>'}</ul>`)}
      <button class="botao largo" data-acao="adicionar" data-lista="inventario">+ Adicionar item</button>
    </section>`;
}

// ---------- história e foto ----------

const TAMANHO_FOTO = 1600; // maior lado da imagem usada no recorte, em pixels

/** Lê a imagem escolhida, reduz para no máximo 1600 px e devolve um JPEG em data URL. */
async function reduzirImagem(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('formato de imagem não suportado'));
      i.src = url;
    });
    const escala = Math.min(1, TAMANHO_FOTO / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * escala);
    canvas.height = Math.round(img.naturalHeight * escala);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#17141c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.9);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function aoEscolherFoto(ev) {
  const arquivo = ev.target.files?.[0];
  ev.target.value = '';
  if (!arquivo) return;
  if (!arquivo.type.startsWith('image/')) {
    toast('Escolha um arquivo de imagem.', 'erro');
    return;
  }
  try {
    await enquadrarFoto(await reduzirImagem(arquivo));
  } catch (e) {
    toast(`Não consegui usar essa imagem: ${e.message}`, 'erro');
  }
}

/** Abre o recorte e, se o jogador salvar, guarda a foto recortada. */
async function enquadrarFoto(src) {
  const recortada = await recortarFoto(src);
  if (!recortada) return;
  ficha.historia.foto = recortada;
  salvarAgora(ficha);
  render();
  destacar($('.foto-personagem'), 'anim-novo');
  toast('Foto atualizada', 'sucesso');
}

function abaHistoria() {
  const h = ficha.historia;
  const foto = /^data:image\//.test(h.foto) ? h.foto : '';
  return `
    <section class="cartao cartao-foto">
      <button class="foto-personagem ${foto ? '' : 'vazia'}" data-acao="escolher-foto" aria-label="${foto ? 'Trocar foto' : 'Adicionar foto'}">
        ${foto ? `<img src="${foto}" alt="Foto de ${esc(ficha.nome || 'personagem')}">` : '<span>＋<small>Foto do personagem</small></span>'}
      </button>
      <div class="foto-acoes">
        <button class="botao" data-acao="escolher-foto">${foto ? 'Trocar' : 'Escolher foto'}</button>
        ${foto ? '<button class="botao" data-acao="ajustar-foto">Ajustar</button>' : ''}
        ${foto ? '<button class="botao perigo" data-acao="remover-foto">Remover</button>' : ''}
      </div>
      <input id="arquivo-foto" type="file" accept="image/*" hidden>
    </section>

    <section class="cartao">
      <h2>Aparência</h2>
      <div class="grade-3">
        ${campo('historia.idade', { rotulo: 'Idade' })}
        ${campo('historia.altura', { rotulo: 'Altura' })}
        ${campo('historia.peso', { rotulo: 'Peso' })}
        ${campo('historia.olhos', { rotulo: 'Olhos' })}
        ${campo('historia.pele', { rotulo: 'Pele' })}
        ${campo('historia.cabelo', { rotulo: 'Cabelo' })}
      </div>
      <div class="espaco">${texto('historia.aparencia', 'Descrição da aparência', 3)}</div>
    </section>

    <section class="cartao">
      <h2>Personalidade</h2>
      ${texto('historia.personalidade', 'Traços de personalidade', 3)}
      ${texto('historia.ideais', 'Ideais', 2)}
      ${texto('historia.vinculos', 'Vínculos', 2)}
      ${texto('historia.defeitos', 'Defeitos', 2)}
    </section>

    <section class="cartao">
      <h2>História do personagem</h2>
      ${texto('historia.historia', 'De onde veio, o que viveu, o que busca', 10)}
    </section>

    <section class="cartao">
      ${texto('historia.aliados', 'Aliados e organizações', 4)}
      ${texto('historia.tesouros', 'Tesouros', 3)}
    </section>`;
}

// ---------- lembrete de backup ----------
const DIAS_LEMBRETE = 7;

function diasDesdeBackup(id = ficha.id) {
  const t = Number(lerBackup(id));
  return t ? Math.floor((Date.now() - t) / 86400000) : null;
}

function textoUltimoBackup() {
  const d = diasDesdeBackup();
  if (d === null) return 'nenhum ainda';
  if (d === 0) return 'último: hoje';
  return `último: há ${d} dia${d > 1 ? 's' : ''}`;
}

/** Ao abrir o app, lembra de exportar se a ficha tem conteúdo e o último backup é antigo. */
function lembrarBackup() {
  const d = diasDesdeBackup();
  const temConteudo = ficha.nome || ficha.magia.lista.length || ficha.ataques.length || ficha.inventario.length;
  if (!temConteudo || (d !== null && d < DIAS_LEMBRETE)) return;
  // No iPhone o app instalado zera a sessão a cada abertura: guarda quando lembrou e
  // só lembra de novo depois de 3 dias.
  const chave = `ficha-dnd:lembrouBackup:${ficha.id}`;
  if (Date.now() - (Number(localStorage.getItem(chave)) || 0) < 3 * 864e5) return;
  try { localStorage.setItem(chave, String(Date.now())); } catch { /* sem espaço */ }
  setTimeout(() => toast(d === null ? 'Esta ficha ainda não tem backup.' : `Último backup há ${d} dias.`, 'info', {
    duracao: 6000,
    acao: { texto: 'Exportar', aoClicar: () => exportarComAviso() },
  }), 1500);
}

function exportarComAviso() {
  try {
    exportarJSON(ficha);
    marcarBackup(ficha.id);
    toast('Backup baixado', 'sucesso');
    if (abaAtual === 'ajustes') render();
  } catch (e) {
    toast(`Não consegui exportar: ${e.message}`, 'erro');
  }
}

// ---------- impressão / PDF (no estilo da ficha oficial) ----------

// Texto sobre linhas pautadas (o fundo do bloco tem as linhas para escrever à mão).
// Espaço duro (comum em texto colado) não quebra linha e faz o texto vazar da caixa.
const pdTexto = (v, linhas = 3) => `<div class="pd-texto" style="min-height:${linhas * 15}px">${esc(String(v || '').replace(/[\u00a0\u2007\u202f]/g, ' ').trim())}</div>`;
const pdCampo = (rot, v) => `<div class="pd-campo"><div class="pd-campo-v">${esc(v ?? '')}</div><div class="pd-rot">${rot}</div></div>`;
/** Caixa da ficha. Se o texto não couber na página, ele vai inteiro para a página de continuação. */
const pdBloco = (rot, conteudo, cls = 'pautado', cortavel = true) => `<section class="pd-bloco ${cls}" ${cortavel ? `data-cortavel="${esc(rot)}"` : ''}><div class="pd-bloco-c">${conteudo}</div><div class="pd-rot">${rot}</div></section>`;
const pdCaixa = (rot, v, cls = '') => `<div class="pd-caixa ${cls}"><div class="pd-caixa-v">${esc(v ?? '')}</div><div class="pd-rot">${rot}</div></div>`;
const pdCirculos = (n, marcados = 0) => Array.from({ length: n }, (_, k) => `<span class="pd-bola ${k < marcados ? 'cheia' : ''}"></span>`).join('');
const pdQuadrados = (n) => '<span class="pd-quad"></span>'.repeat(n);

function pdCabecalho(f, extras) {
  return `
    <header class="pd-cabecalho">
      <div class="pd-nome"><div class="pd-nome-v">${esc(f.nome || '')}</div><div class="pd-rot">Nome do personagem</div></div>
      <div class="pd-cab-campos">${extras}</div>
    </header>`;
}

function htmlImpressao() {
  const f = ficha;
  const raca = racaPorId(f.racaId)?.nome || f.raca;
  const classes = f.classes.map((c) => {
    const sub = subclasseDe(c)?.nome || c.subclasseNome;
    return `${nomeClasse(c)} ${c.nivel}${sub ? ` (${sub})` : ''}`;
  }).join(' / ');

  // ----- página 1 -----
  const atributos = ATRIBUTOS.map((a) => `
    <div class="pd-atr"><div class="pd-rot">${a.nome}</div><div class="pd-atr-mod">${esc(formatar('mod', get('mod', a.id)))}</div><div class="pd-atr-valor">${esc(f.atr[a.id])}</div></div>`).join('');
  const linhaProf = (nivel, valor, nome, extra = '') => `<li><span class="pd-bola ${nivel ? 'cheia' : ''} ${nivel === 2 ? 'dupla' : ''}"></span><b>${esc(valor)}</b><span>${nome}${extra}</span></li>`;
  const resist = ATRIBUTOS.map((a) => linhaProf(f.resist[a.id] ? 1 : 0, formatar('resist', get('resist', a.id)), a.nome)).join('');
  const pericias = PERICIAS.map((p) => linhaProf(f.pericias[p.id] || 0, formatar('pericia', get('pericia', p.id)), p.nome, ` <small>(${nomeAtr(p.atr)})</small>`)).join('');

  const bonusPDF = (a) => (a.modo === 'resist' ? `CD ${get('cdAtaque', a.uid)} ${nomeAtr(a.resistAtr)}` : a.modo === 'auto' ? '—' : formatar('acerto', get('acerto', a.uid)));
  const linhasAtaque = f.ataques.map((a) => `<tr><td>${esc(a.nome)}</td><td>${esc(bonusPDF(a))}</td><td>${esc(get('dano', a.uid))}</td></tr>`
    + (a.descricao?.trim() ? `<tr class="pd-sub-linha"><td colspan="3">${esc(a.descricao.trim())}</td></tr>` : ''));
  while (linhasAtaque.length < 5) linhasAtaque.push('<tr><td>&nbsp;</td><td></td><td></td></tr>');
  const conj = f.classes.filter((c) => c.conj !== 'nenhuma');
  const resumoConj = conj.map((c) => `${esc(nomeClasse(c))}: CD ${get('cdMagia', c.uid)}, ataque ${formatar('ataqueMagia', get('ataqueMagia', c.uid))}`).join(' · ');
  const ataques = `
    <table class="pd-tabela"><tr><th>Nome</th><th>Bônus</th><th>Dano/Tipo</th></tr>${linhasAtaque.join('')}</table>
    <div class="pd-pauta">${resumoConj ? `<p class="pd-peq">${resumoConj}</p>` : ''}</div>`;

  // CA e deslocamento permanentes: itens mágicos ativos e estilo Defesa entram; magias não (passam).
  const catsItens = efeitosItens().map((e) => e.cat);
  const caPDF = (valor) => caComEfeitos(Number(valor) + (temEstilo('defesa') ? 1 : 0), catsItens, get('mod', 'des'));
  const caPrincipal = caPDF(f.ca);
  const casAlt = (f.caAlt || []).filter((x) => (x.nome || '').trim() || Number(x.valor));
  const linhaCAs = casAlt.length
    ? `<p class="pd-peq pd-ca-alt">CA ${esc(caPrincipal)} normal · ${casAlt.map((x) => `${esc(x.nome || 'Alternativa')}: <b>${esc(caPDF(x.valor))}</b>`).join(' · ')}</p>`
    : '';
  const moedas = MOEDAS.map((m) => `<div class="pd-moeda"><small>${m.nome}</small><b>${Number(f.moedas?.[m.id]) ? esc(f.moedas[m.id]) : ''}</b></div>`).join('');
  const itens = f.inventario.length
    ? `<ul class="pd-itens">${f.inventario.map((i) => {
      const bon = i.magico ? resumoEfeito(catDoItem(i)) : [];
      const marca = i.magico ? ` <small class="pd-magico">(${i.sintonia ? (i.sintonizado ? 'mágico, sintonizado' : 'mágico, exige sintonia') : 'mágico'}${bon.length ? `: ${esc(bon.join(', '))}` : ''})</small>` : '';
      return `<li>${Number(i.qtd) !== 1 ? `${esc(i.qtd)}× ` : ''}${esc(i.nome)}${marca}${i.descricao?.trim() ? ` <small>— ${esc(i.descricao.trim())}</small>` : ''}</li>`;
    }).join('')}</ul>`
    : '';

  const r = racaPorId(f.racaId);
  const itemCarac = (chave, nome, nivel) => {
    const nota = f.notasCarac[chave];
    return `<li>${nivel !== null ? `<small>${nivel}</small> ` : ''}<b>${esc(nome)}</b>${nota ? `<span> — ${esc(nota)}</span>` : ''}</li>`;
  };
  let carac = '';
  if (r) carac += `<h5>${esc(r.nome)}</h5><ul class="pd-carac">${textoEscolhas(gruposDaRaca(), null)}${r.tracos.map((t) => itemCarac(chaveCarac('raca', r.id, t), t, null)).join('')}</ul>`;
  for (const c of f.classes) {
    const sub = subclasseDe(c);
    const lista = listaCaracteristicas(c);
    if (!lista.length) continue;
    carac += `<h5>${esc(nomeClasse(c))} ${esc(c.nivel)}${sub ? ` · ${esc(sub.nome)}` : ''}</h5><ul class="pd-carac">${textoEscolhas(gruposDaClasse(c), c)}${lista.map(([n, nome, ehSub]) =>
      itemCarac(chaveCarac(ehSub ? 'sub' : 'classe', c.classe, ehSub ? sub.id : '', nome), nome, n)).join('')}</ul>`;
  }
  const h = f.historia;
  const dv = f.classes.map((c) => `${esc(c.nivel)}${esc(c.dv)}`).join(' + ');

  const pagina1 = `
    <div class="im-pagina">
      ${pdCabecalho(f, [
        pdCampo('Classe e nível', classes), pdCampo('Antecedente', f.antecedente), pdCampo('Nome do jogador', ''),
        pdCampo('Raça', raca), pdCampo('Alinhamento', f.alinhamento), pdCampo('Pontos de experiência', f.xp),
      ].join(''))}
      <div class="pd-colunas">
        <div class="pd-col">
          <div class="pd-atr-area">
            <div class="pd-atributos">${atributos}</div>
            <div class="pd-col-estreita">
              <div class="pd-linha-caixa"><span class="pd-mini"></span><span class="pd-rot">Inspiração</span></div>
              <div class="pd-linha-caixa"><span class="pd-mini">${esc(formatar('prof', get('prof')))}</span><span class="pd-rot">Bônus de proficiência</span></div>
              ${pdBloco('Testes de resistência', `<ul class="pd-prof">${resist}</ul>`, 'pd-simples', false)}
              ${pdBloco('Perícias', `<ul class="pd-prof">${pericias}</ul>`, 'pd-simples pd-crescer', false)}
            </div>
          </div>
          <div class="pd-linha-caixa"><span class="pd-mini">${esc(get('passiva'))}</span><span class="pd-rot">Sabedoria passiva (percepção)</span></div>
          ${pdBloco('Outras proficiências e idiomas', pdTexto(f.proficiencias, 6), 'pautado pd-crescer')}
        </div>
        <div class="pd-col">
          <div class="pd-caixas-3">
            ${pdCaixa('Classe de armadura', caPrincipal, 'escudo')}${pdCaixa('Iniciativa', formatar('iniciativa', get('iniciativa')))}${pdCaixa('Deslocamento', deslocComEfeitos(f.deslocamento, catsItens))}
          </div>
          ${linhaCAs}
          <section class="pd-bloco pd-pv">
            <p class="pd-peq">Pontos de vida máximos: <b>${esc(f.pv.max)}</b></p>
            <div class="pd-pv-atual"></div>
            <div class="pd-rot">Pontos de vida atuais</div>
          </section>
          ${pdBloco('Pontos de vida temporários', '<div class="pd-pv-temp"></div>', 'pd-simples', false)}
          <div class="pd-caixas-2">
            ${pdBloco('Dados de vida', `<p class="pd-peq">Total: <b>${dv}</b></p><div class="pd-dv-usados"></div><small>usados</small>`, 'pd-simples', false)}
            ${pdBloco('Testes contra a morte', `<div class="pd-morte"><span>Sucessos</span><span>${pdCirculos(3)}</span><span>Falhas</span><span>${pdCirculos(3)}</span></div>`, 'pd-simples', false)}
          </div>
          ${pdBloco('Ataques e conjuração', ataques, 'pd-simples pd-crescer pd-fica')}
          ${pdBloco('Equipamento', `<div class="pd-equip"><div class="pd-moedas">${moedas}</div><div class="pd-pauta pd-movel">${itens}</div></div>`, 'pd-simples pd-crescer')}
        </div>
        <div class="pd-col">
          <div class="pd-grupo">
            ${pdBloco('Traços de personalidade', pdTexto(h.personalidade, 3))}
            ${pdBloco('Ideais', pdTexto(h.ideais, 2))}
            ${pdBloco('Vínculos', pdTexto(h.vinculos, 2))}
            ${pdBloco('Defeitos', pdTexto(h.defeitos, 2))}
          </div>
          ${pdBloco('Características e talentos', carac, 'pautado pd-crescer')}
        </div>
      </div>
    </div>`;

  // ----- página 2 -----
  const foto = /^data:image\//.test(h.foto) ? `<img class="pd-foto" src="${h.foto}" alt="">` : '';
  const suas = f.caracteristicas.map((x) => `<li><b>${esc(x.nome)}</b>${x.origem ? ` <small>(${esc(x.origem)})</small>` : ''}${x.descricao ? ` — ${esc(x.descricao)}` : ''}</li>`).join('');
  const recursos = f.recursos.map((rc) => `<li><b>${esc(rc.nome)}</b> <small>(${TEXTO_RECARGA[recargaDe(rc)]})</small> ${maxRecurso(rc) <= 20 ? pdQuadrados(maxRecurso(rc)) : `máx. ${maxRecurso(rc)}`}</li>`).join('');
  const pagina2 = `
    <div class="im-pagina">
      ${pdCabecalho(f, [
        pdCampo('Idade', h.idade), pdCampo('Altura', h.altura), pdCampo('Peso', h.peso),
        pdCampo('Olhos', h.olhos), pdCampo('Pele', h.pele), pdCampo('Cabelo', h.cabelo),
      ].join(''))}
      <div class="pd-colunas pd-2">
        <div class="pd-col">
          ${pdBloco('Aparência do personagem', `${foto ? `<div class="pd-foto-area">${foto}</div>` : ''}${pdTexto(h.aparencia, foto ? 3 : 10)}`)}
          ${pdBloco('História do personagem', pdTexto(h.historia, 20), 'pautado pd-crescer')}
        </div>
        <div class="pd-col">
          ${pdBloco('Aliados e organizações', pdTexto(h.aliados, 7))}
          ${pdBloco('Características e talentos adicionais', `${suas ? `<ul class="pd-carac">${suas}</ul>` : ''}${suas ? '' : pdTexto('', 8)}`)}
          ${pdBloco('Recursos de classe', `<ul class="pd-carac" style="min-height:60px">${recursos}</ul>`)}
          ${pdBloco('Tesouros', pdTexto(h.tesouros, 6))}
          ${pdBloco('Anotações', pdTexto(f.notas, 6), 'pautado pd-crescer')}
        </div>
      </div>
    </div>`;

  // ----- página 3: magias -----
  let pagina3 = '';
  if (conj.length || f.magia.lista.length) {
    const visiveis = f.magia.lista; // no papel vão todas, inclusive as ocultas no app
    const pacto = calc.pacto();
    const nivelBox = (n) => {
      const magias = visiveis.filter((m) => Number(m.nivel) === n);
      const total = n ? calc.espaco(n - 1) : 0;
      const minimo = n === 0 ? 12 : n <= 2 ? 19 : n <= 5 ? 17 : 11; // linhas em branco para preencher à mão
      const linhas = magias.map((m) => `<li>${n ? `<span class="pd-bola ${m.preparada || classeSemPreparo(m) ? 'cheia' : ''}"></span>` : ''}${esc(m.nome)}${pdMagiaTags(m)}</li>`);
      while (linhas.length < minimo) linhas.push(`<li>${n ? '<span class="pd-bola"></span>' : ''}&nbsp;</li>`);
      return `
        <section class="pd-nivel">
          <div class="pd-nivel-cab">
            <span class="pd-nivel-n">${n}</span>
            ${n ? `<span class="pd-nivel-esp"><b>${total || ''}</b><small>Espaços</small></span><span class="pd-nivel-esp"><b></b><small>Gastos</small></span>` : '<span class="pd-nivel-tit">Truques</span>'}
          </div>
          <ul class="pd-magias">${linhas.join('')}</ul>
        </section>`;
    };
    const cabConj = conj.length ? conj.map((c) => [
      pdCampo('Classe conjuradora', nomeClasse(c)),
      pdCampo('Atributo de conjuração', ATRIBUTOS.find((a) => a.id === c.atrConj)?.nome || ''),
      pdCampo('CD de resistência', get('cdMagia', c.uid)),
      pdCampo('Bônus de ataque mágico', formatar('ataqueMagia', get('ataqueMagia', c.uid))),
    ].join('')).join('') : [pdCampo('Classe conjuradora', ''), pdCampo('Atributo de conjuração', ''), pdCampo('CD de resistência', ''), pdCampo('Bônus de ataque mágico', '')].join('');
    pagina3 = `
      <div class="im-pagina">
        <header class="pd-cabecalho pd-cab-magia">
          <div class="pd-nome"><div class="pd-nome-v">${esc(f.nome || '')}</div><div class="pd-rot">Nome do personagem</div></div>
          <div class="pd-cab-campos pd-4">${cabConj}</div>
        </header>
        ${pacto.total > 0 ? `<p class="pd-peq pd-pacto">Magia de pacto: ${pacto.total} espaço${pacto.total > 1 ? 's' : ''} de ${pacto.circulo}º círculo ${pdQuadrados(pacto.total)} (voltam no descanso curto)</p>` : ''}
        <div class="pd-colunas pd-magias-col">
          <div class="pd-col">${[0, 1, 2].map(nivelBox).join('')}</div>
          <div class="pd-col">${[3, 4, 5].map(nivelBox).join('')}</div>
          <div class="pd-col">${[6, 7, 8, 9].map(nivelBox).join('')}</div>
        </div>
        <p class="pd-peq pd-legenda">● preparada · C concentração · R ritual</p>
      </div>`;
  }
  return pagina1 + pagina2 + pagina3;
}

const ALTURA_A4 = 1103; // 780 px de largura na proporção do A4

/**
 * Faz cada página caber no A4: tira da coluna mais alta o texto de uma caixa e o leva
 * inteiro para a página de continuação; na caixa fica só "Texto completo na pág. X".
 * Prefere a menor caixa que resolve sozinha, para mexer no mínimo. Devolve [{ k, titulo, html }].
 */
function ajustarPaginas(area) {
  const continuacao = [];
  for (const pagina of $$('.im-pagina', area)) {
    pagina.classList.add('medindo');
    for (let guarda = 0; guarda < 30 && pagina.scrollHeight > ALTURA_A4 + 1; guarda++) {
      const excesso = pagina.scrollHeight - ALTURA_A4;
      const colunas = $$('.pd-col', pagina);
      if (!colunas.length) break;
      const alta = colunas.reduce((a, b) => (b.offsetHeight > a.offsetHeight ? b : a));
      const blocos = $$('[data-cortavel]:not([data-movido])', alta)
        // .pd-movel marca a parte que sai (no Equipamento, as moedas ficam na caixa).
        .map((b) => ({ b, c: $('.pd-movel', b) || $('.pd-bloco-c', b) }))
        .filter(({ c }) => c && c.offsetHeight > 45 && c.textContent.trim());
      if (!blocos.length) break;
      // Caixas .pd-fica (a tabela de ataques) só saem se tirar as outras não bastar.
      const outras = blocos.filter(({ b }) => !b.classList.contains('pd-fica'));
      if (outras.length) blocos.splice(0, blocos.length, ...outras);
      const resolve = blocos.filter(({ c }) => c.offsetHeight - 30 >= excesso);
      const { b, c } = resolve.length
        ? resolve.reduce((x, y) => (y.c.offsetHeight < x.c.offsetHeight ? y : x))
        : blocos.reduce((x, y) => (y.c.offsetHeight > x.c.offsetHeight ? y : x));
      const k = String(continuacao.length);
      b.dataset.movido = k;
      continuacao.push({ k, titulo: b.dataset.cortavel, html: htmlContinuacao(c) });
      c.innerHTML = `<p class="pd-continua">Texto completo na <b data-cont-ref="${k}">continuação</b></p>`;
    }
    pagina.classList.remove('medindo');
  }
  return continuacao;
}

/** O texto inteiro de uma caixa, em parágrafos que podem ser divididos entre colunas. */
function htmlContinuacao(c) {
  const so = c.children.length === 1 && c.firstElementChild.classList.contains('pd-texto') ? c.firstElementChild : null;
  if (so) return so.textContent.split('\n').map((l) => (l.trim() ? `<p>${esc(l)}</p>` : '<p class="pd-vazio">&nbsp;</p>')).join('');
  const copia = c.cloneNode(true);
  for (const x of $$('.pd-texto', copia)) x.style.minHeight = '0';
  return `<div class="pd-cont-livre">${copia.innerHTML}</div>`;
}

/**
 * Cria páginas A4 de duas colunas com os itens (HTML). Item que não cabe vai para a
 * próxima coluna; item maior que uma coluna é dividido pelos filhos (parágrafos, tabelas).
 */
function paginar(area, titulo, itens) {
  let pagina;
  let cols;
  let c;
  const nova = () => {
    pagina = document.createElement('div');
    pagina.className = 'im-pagina pd-extra';
    pagina.innerHTML = `<header class="pd-extra-cab"><b>${esc(ficha.nome || '')}</b><span>${esc(titulo)}</span></header><div class="pd-extra-cols"><div class="pd-extra-col"></div><div class="pd-extra-col"></div></div>`;
    area.appendChild(pagina);
    cols = $$('.pd-extra-col', pagina);
    c = 0;
  };
  const cabe = () => pagina.scrollHeight <= ALTURA_A4 + 1;
  const avancar = () => { if (c === 0) c = 1; else nova(); };
  nova();
  for (const html of itens) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html.trim();
    let el = tpl.content.firstElementChild;
    for (let guarda = 0; el && guarda < 200; guarda++) {
      cols[c].appendChild(el);
      if (cabe()) break;
      el.remove();
      if (cols[c].children.length) { avancar(); continue; }
      // Coluna vazia e o item ainda não cabe: divide pelos filhos.
      const filhos = [...el.children];
      const parte = el.cloneNode(false);
      cols[c].appendChild(parte);
      for (const f of filhos) {
        parte.appendChild(f);
        if (!cabe()) { f.remove(); break; }
      }
      if (!parte.children.length) { parte.appendChild(filhos[0]); } // nem um filho cabe: vai assim mesmo
      const resto = el.cloneNode(false);
      resto.classList.add('pd-segue');
      for (const f of filhos) if (!parte.contains(f)) resto.appendChild(f);
      if (!resto.children.length) break;
      el = resto;
      avancar();
    }
  }
  if (!cols[0].children.length) pagina.remove();
}

/** Uma seção por magia da lista, na ordem de nível e nome. */
function itensDescricaoMagias() {
  const lista = ficha.magia.lista
    .filter((m) => (m.nome || '').trim())
    .map((m) => ({ m, s: srdDaMagia(m) }))
    .sort((a, b) => (Number(a.m.nivel) - Number(b.m.nivel)) || a.m.nome.localeCompare(b.m.nome));
  const vistos = new Set();
  return lista.filter(({ m }) => {
    const k = m.nome.trim().toLowerCase();
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  }).map(({ m, s }) => {
    const nivel = Number(m.nivel) || 0;
    const tipo = s ? (s.nivel === 0 ? `Truque de ${s.escola.toLowerCase()}` : `${s.nivel}º nível, ${s.escola.toLowerCase()}`) : (nivel ? `${nivel}º nível` : 'Truque');
    const tags = s ? [s.conc ? 'concentração' : '', s.ritual ? 'ritual' : ''].filter(Boolean).join(', ') : '';
    const meta = s ? [['Tempo', s.tempo], ['Alcance', s.alcance], ['Componentes', s.comp], ['Duração', s.duracao]].filter(([, v]) => v) : [];
    const info = s && !s.livro ? descricoesSRD?.[s.id] : null;
    const texto = info
      ? `${textoRico(info.d)}${info.h?.length ? `<h5>Em níveis superiores</h5>${textoRico(info.h)}` : ''}${info.m ? `<p class="pd-desc-mat">Material: ${esc(info.m)}</p>` : ''}`
      : `<p class="pd-desc-mat">${s?.livro ? 'Magia do Livro do Jogador: o texto não vem no app.' : 'Magia digitada por você.'}</p>`;
    const notas = (m.notas || '').trim() && !(s && m.notas.trim() === notasBaseMagia(s).trim()) ? `<p class="pd-desc-notas"><b>Suas notas:</b> ${esc(m.notas.trim())}</p>` : '';
    return `
      <section class="pd-desc">
        <h4>${esc(m.nome.trim())} <small>${esc(tipo)}${tags ? ` · ${tags}` : ''}</small></h4>
        ${meta.length ? `<p class="pd-desc-meta">${meta.map(([k, v]) => `<b>${k}:</b> ${esc(v)}`).join(' · ')}</p>` : ''}
        ${texto}${notas}
      </section>`;
  });
}

function pdMagiaTags(m) {
  const s = MAGIAS.find((x) => x.id === m.srd);
  const t = [s?.conc ? 'C' : '', s?.ritual ? 'R' : ''].filter(Boolean).join(' ');
  return t ? ` <small>${t}</small>` : '';
}

function carregarScript(src) {
  return new Promise((ok, falha) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const el = document.createElement('script');
    el.src = src;
    el.onload = () => ok();
    el.onerror = () => falha(new Error('sem internet para baixar o gerador de PDF'));
    document.head.appendChild(el);
  });
}

// A fonte embutida do PDF (Helvetica) só tem o alfabeto latino: o resto vira o parecido.
const TROCA_PDF = { '−': '-', '–': '-', '—': '-', '‘': "'", '’': "'", '“': '"', '”': '"', '…': '...', '•': '-', '✦': '*', '★': '*', '→': '->', '←': '<-', '≥': '>=', '≤': '<=' };
const textoPDF = (t) => [...t.normalize('NFC')].map((c) => (c.charCodeAt(0) < 256 ? c : TROCA_PDF[c] ?? '')).join('');

/**
 * Onde está cada linha de texto da página, em px a partir do canto dela.
 * Roda na cópia que o html2canvas desenha, então as posições batem com a imagem.
 */
function linhasDeTexto(pagina) {
  const base = pagina.getBoundingClientRect();
  const doc = pagina.ownerDocument;
  const linhas = [];
  const andar = doc.createTreeWalker(pagina, NodeFilter.SHOW_TEXT);
  const faixa = doc.createRange();
  for (let no = andar.nextNode(); no; no = andar.nextNode()) {
    const pai = no.parentElement;
    if (!pai || !no.data.trim()) continue;
    const estilo = doc.defaultView.getComputedStyle(pai);
    if (estilo.visibility === 'hidden' || Number(estilo.opacity) === 0) continue;
    const fonte = parseFloat(estilo.fontSize) || 12;
    let atual = null;
    for (const m of no.data.matchAll(/\S+/g)) {
      faixa.setStart(no, m.index);
      faixa.setEnd(no, m.index + m[0].length);
      const r = faixa.getClientRects()[0];
      if (!r || !r.width) continue;
      const x = r.left - base.left;
      const y = r.top - base.top;
      if (atual && Math.abs(atual.y - y) < 2 && x >= atual.x) {
        atual.texto += ` ${m[0]}`;
        atual.w = x + r.width - atual.x;
      } else {
        atual = { texto: m[0], x, y, w: r.width, h: r.height, fonte };
        linhas.push(atual);
      }
    }
  }
  return { linhas, largura: base.width, altura: base.height };
}

/** Escreve o texto invisível por cima da imagem: dá para selecionar, copiar e pesquisar. */
function textoInvisivel(pdf, medida, x0, y0, escala) {
  pdf.setFont('helvetica', 'normal');
  for (const l of medida.linhas) {
    const texto = textoPDF(l.texto);
    if (!texto.trim()) continue;
    const tamanho = (l.fonte * escala) / 0.3528; // mm para pt
    pdf.setFontSize(tamanho);
    const natural = pdf.getTextWidth(texto);
    if (!natural) continue;
    pdf.text(texto, x0 + l.x * escala, y0 + (l.y + l.h * 0.8) * escala, {
      renderingMode: 'invisible',
      horizontalScale: (l.w * escala) / natural,
    });
  }
}

/** Desenha cada página da ficha e monta um PDF A4: a imagem da página com o texto selecionável por cima. */
async function gerarPDF({ descricoes = true } = {}) {
  await carregarScript('js/vendor/html2canvas.min.js');
  await carregarScript('js/vendor/jspdf.umd.min.js');
  const area = $('#impressao');
  area.innerHTML = htmlImpressao();
  area.classList.add('renderizando');
  try {
    await Promise.all($$('img', area).map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; }))));
    const continuacao = ajustarPaginas(area);
    if (continuacao.length) {
      paginar(area, 'Continuação', continuacao.map((c) => `<section class="pd-desc" data-cont="${c.k}"><h4>${esc(c.titulo)}</h4>${c.html}</section>`));
      const paginas = $$('.im-pagina', area);
      for (const ref of $$('[data-cont-ref]', area)) {
        const alvo = $(`[data-cont="${ref.dataset.contRef}"]`, area);
        const n = paginas.findIndex((pg) => pg.contains(alvo));
        ref.textContent = n >= 0 ? `pág. ${n + 1}` : 'continuação';
      }
    }
    if (descricoes && ficha.magia.lista.some((m) => (m.nome || '').trim())) {
      await carregarDescricoes();
      paginar(area, 'Descrição das magias', itensDescricaoMagias());
    }
    const todas = $$('.im-pagina', area);
    for (const [k, pg] of todas.entries()) pg.insertAdjacentHTML('beforeend', `<footer class="pd-rodape">${esc(ficha.nome || '')} · pág. ${k + 1} de ${todas.length}</footer>`);
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const margem = 8;
    const larguraMax = 210 - 2 * margem;
    const alturaMax = 297 - 2 * margem;
    const paginas = $$('.im-pagina', area);
    for (const [k, pagina] of paginas.entries()) {
      let medida = null;
      pagina.dataset.pdfAtual = '1';
      const canvas = await window.html2canvas(pagina, {
        scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: 820,
        onclone: (doc) => { const copia = doc.querySelector('[data-pdf-atual]'); if (copia) medida = linhasDeTexto(copia); },
      });
      delete pagina.dataset.pdfAtual;
      // Se a página cresceu além do A4 (muito texto), ela é reduzida para caber.
      const proporcao = canvas.height / canvas.width;
      let largura = larguraMax;
      let altura = largura * proporcao;
      if (altura > alturaMax) {
        altura = alturaMax;
        largura = altura / proporcao;
      }
      if (k > 0) pdf.addPage();
      const x0 = margem + (larguraMax - largura) / 2;
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', x0, margem, largura, altura);
      if (medida?.largura) textoInvisivel(pdf, medida, x0, margem, largura / medida.largura);
    }
    return pdf.output('blob');
  } finally {
    area.classList.remove('renderizando');
  }
}

function baixarArquivo(arquivo) {
  const url = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = url;
  link.download = arquivo.name;
  document.body.appendChild(link);
  link.click();
  link.parentNode.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Compartilha (celular) ou baixa o PDF. Precisa ser chamado direto de um toque. */
async function entregarPDF(arquivo) {
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: arquivo.name });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  baixarArquivo(arquivo);
}

let gerandoPDF = false;
async function imprimir() {
  if (gerandoPDF) return;
  gerandoPDF = true;
  salvarAgora(ficha);
  const botao = $('[data-acao="imprimir"]');
  if (botao) { botao.disabled = true; botao.textContent = 'Gerando PDF...'; }
  try {
    const blob = await gerarPDF({ descricoes: $('#pdf-descricoes')?.checked ?? true });
    const nome = `ficha-${(ficha.nome || 'personagem').trim().replace(/[^\p{L}\p{N}_-]+/gu, '-')}.pdf`;
    const arquivo = new File([blob], nome, { type: 'application/pdf' });
    // O compartilhamento do iPhone só abre a partir de um toque, então o PDF pronto vira um botão.
    toast('PDF pronto', 'sucesso', { duracao: 15000, acao: { texto: 'Abrir', aoClicar: () => entregarPDF(arquivo) } });
  } catch (e) {
    toast(`Não consegui gerar o PDF: ${e.message}`, 'erro');
  } finally {
    gerandoPDF = false;
    if (botao) { botao.disabled = false; botao.textContent = 'Gerar PDF'; }
  }
}

function cartaoAparencia() {
  const t = window.FichaTema.ler();
  const p = window.FichaTema.PALETA;
  const livre = !p.some((x) => x.id === t.cor);
  const claro = document.documentElement.dataset.tema === 'claro';
  return `
    <section class="cartao">
      <h2>Aparência</h2>
      <div class="tags">
        ${[['escuro', 'Escuro'], ['claro', 'Claro'], ['auto', 'Igual ao aparelho']].map(([id, nome]) =>
          `<button class="tag todas" data-acao="tema-modo" data-modo="${id}" aria-pressed="${t.modo === id}">${nome}</button>`).join('')}
      </div>
      <p class="dica abaixo">Cor de destaque</p>
      <div class="cores">
        ${p.map((x) => `<button class="cor" style="--c:${claro ? x.claro : x.escuro}" data-acao="tema-cor" data-cor="${x.id}" aria-pressed="${t.cor === x.id}" aria-label="${x.nome}" title="${x.nome}"></button>`).join('')}
        <label class="cor cor-livre" aria-pressed="${livre}" title="Outra cor" style="--c:${livre ? esc(t.cor) : 'transparent'}">
          <input type="color" id="tema-cor-livre" value="${livre ? esc(t.cor) : '#e0b84f'}" aria-label="Escolher outra cor">
          <span aria-hidden="true">+</span>
        </label>
      </div>
      <p class="dica abaixo">Dados</p>
      <label class="marcador"><input type="checkbox" id="pref-anim" ${prefDados().anim ? 'checked' : ''}><span>Animar a rolagem dos dados</span></label>
      <label class="marcador"><input type="checkbox" id="pref-vibrar" ${prefDados().vibrar ? 'checked' : ''}><span>Vibrar ao rolar${navigator.vibrate ? '' : ' (o iPhone não deixa sites vibrarem)'}</span></label>
    </section>`;
}

function cartoesBackup() {
  return `
    <section class="cartao">
      <h2>Backup <small>${textoUltimoBackup()}</small></h2>
      <p class="dica">A ficha fica salva só neste app, neste aparelho. Apagar o app da tela inicial ou limpar os dados do navegador apaga a ficha. Exporte um arquivo de vez em quando e antes de reinstalar o app.</p>
      <div class="botoes">
        <button class="botao" data-acao="exportar">Exportar ficha</button>
        <button class="botao" data-acao="importar">Importar ficha</button>
      </div>
      <p class="dica abaixo">A ficha importada entra como um personagem novo, sem apagar nenhum.</p>
    </section>
    <section class="cartao">
      <h2>Compartilhar</h2>
      <p class="dica">Mande a ficha para o mestre ou para outro aparelho por link ou QR code.</p>
      <button class="botao largo" data-acao="compartilhar">Compartilhar ficha</button>
    </section>
    <section class="cartao">
      <h2>Imprimir</h2>
      <p class="dica">Gera um PDF da ficha em folha A4, pronto para imprimir, salvar em Arquivos ou mandar para alguém. Texto que não couber numa caixa continua numa página no fim.</p>
      <label class="marcador"><input type="checkbox" id="pdf-descricoes" checked><span>Incluir páginas com a descrição das magias</span></label>
      <button class="botao largo" data-acao="imprimir">Gerar PDF</button>
    </section>`;
}

function abaAjustes() {
  return `
    ${cartoesBackup()}
    ${cartaoAparencia()}
    <section class="cartao">
      <h2>Instalar no celular</h2>
      <p class="dica" id="dica-instalar">No Android (Chrome), use o menu ⋮ e “Instalar app”. No iPhone (Safari), toque em Compartilhar e “Adicionar à Tela de Início”.</p>
      <button class="botao largo" data-acao="instalar" id="botao-instalar" hidden>Instalar app</button>
    </section>`;
}

// ---------- diário de campanha: sessões, missões e NPCs ----------

const ATITUDES = [['', 'Não sei'], ['aliado', 'Aliado'], ['neutro', 'Neutro'], ['hostil', 'Hostil']];

const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function dataCurta(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

function abaDiario() {
  const d = ficha.diario;

  // Sessões: a mais recente primeiro.
  const sessoes = d.sessoes.map((s, i) => ({ s, i })).reverse().map(({ s, i }) => `
    <li class="diario-item">
      <details data-chave="sessao-${s.uid}">
        <summary>
          <b>Sessão ${i + 1}</b>${s.data ? ` <small>${dataCurta(s.data)}</small>` : ''}
          <span class="diario-resumo">${esc(s.titulo.trim() || (s.resumo.trim() ? s.resumo.trim().slice(0, 60) : 'Sem título'))}</span>
        </summary>
        <div class="diario-corpo">
          <div class="grade-2">
            ${campo(`diario.sessoes.${i}.titulo`, { rotulo: 'Título', placeholder: 'Ex.: A emboscada na estrada', classe: 'largo', rerender: true })}
            ${campo(`diario.sessoes.${i}.data`, { rotulo: 'Data', tipo: 'date', rerender: true })}
          </div>
          ${texto(`diario.sessoes.${i}.resumo`, 'O que aconteceu', 6)}
          ${texto(`diario.sessoes.${i}.loot`, 'Tesouros, XP e itens ganhos', 2)}
          <button class="link perigo" data-acao="remover" data-lista="diario.sessoes" data-i="${i}">Excluir sessão</button>
        </div>
      </details>
    </li>`).join('');

  // Missões: abertas no topo, concluídas recolhidas embaixo.
  const missao = (m, i) => `
    <li class="diario-item${m.feita ? ' feita' : ''}">
      <label class="marcador diario-check" title="${m.feita ? 'Reabrir missão' : 'Marcar como concluída'}">
        <input type="checkbox" data-campo="diario.missoes.${i}.feita" data-tipo="bool" data-rerender ${m.feita ? 'checked' : ''}>
        <span class="sr">Concluída</span>
      </label>
      <details data-chave="missao-${m.uid}">
        <summary>
          <span class="diario-resumo">${esc(m.titulo.trim() || 'Missão sem nome')}</span>
          ${m.quem.trim() ? `<small>${esc(m.quem.trim())}</small>` : ''}
        </summary>
        <div class="diario-corpo">
          ${campo(`diario.missoes.${i}.titulo`, { rotulo: 'Missão', placeholder: 'Ex.: Resgatar o ferreiro', rerender: true })}
          ${campo(`diario.missoes.${i}.quem`, { rotulo: 'Quem pediu / recompensa', placeholder: 'Ex.: Prefeita Lia, 50 po', rerender: true })}
          ${texto(`diario.missoes.${i}.notas`, 'Pistas e próximos passos', 3)}
          <button class="link perigo" data-acao="remover" data-lista="diario.missoes" data-i="${i}">Excluir missão</button>
        </div>
      </details>
    </li>`;
  const abertas = d.missoes.map((m, i) => (m.feita ? '' : missao(m, i))).join('');
  const feitas = d.missoes.map((m, i) => (m.feita ? missao(m, i) : '')).join('');
  const nFeitas = d.missoes.filter((m) => m.feita).length;

  // NPCs em ordem alfabética, com busca.
  const npcs = d.npcs.map((n, i) => ({ n, i }))
    .sort((a, b) => a.n.nome.localeCompare(b.n.nome, 'pt-BR'))
    .map(({ n, i }) => `
    <li class="diario-item npc" data-busca="${esc(`${n.nome} ${n.papel} ${n.local} ${n.notas}`.toLowerCase())}">
      <details data-chave="npc-${n.uid}">
        <summary>
          <span class="diario-resumo">${esc(n.nome.trim() || 'Sem nome')}</span>
          ${n.papel.trim() ? `<small>${esc(n.papel.trim())}</small>` : ''}
          ${n.atitude ? `<span class="tag atitude ${n.atitude}">${esc(ATITUDES.find(([v]) => v === n.atitude)?.[1] || '')}</span>` : ''}
        </summary>
        <div class="diario-corpo">
          <div class="grade-2">
            ${campo(`diario.npcs.${i}.nome`, { rotulo: 'Nome', classe: 'largo', rerender: true })}
            ${selecao(`diario.npcs.${i}.atitude`, ATITUDES, { rotulo: 'Atitude', rerender: true })}
          </div>
          <div class="grade-2">
            ${campo(`diario.npcs.${i}.papel`, { rotulo: 'Quem é', placeholder: 'Ex.: Taverneiro', rerender: true })}
            ${campo(`diario.npcs.${i}.local`, { rotulo: 'Onde encontrar', placeholder: 'Ex.: Vila Pedra-Funda', rerender: true })}
          </div>
          ${texto(`diario.npcs.${i}.notas`, 'O que sabemos', 3)}
          <button class="link perigo" data-acao="remover" data-lista="diario.npcs" data-i="${i}">Excluir NPC</button>
        </div>
      </details>
    </li>`).join('');

  return `
    <section class="cartao">
      <h2>Campanha</h2>
      <div class="grade-2">
        ${campo('diario.campanha', { rotulo: 'Nome da campanha', placeholder: 'Ex.: A Mina Perdida', classe: 'largo' })}
        ${campo('diario.mestre', { rotulo: 'Mestre', placeholder: 'Quem mestra' })}
      </div>
    </section>
    <section class="cartao">
      ${texto('notas', 'Anotações gerais', 6)}
    </section>
    <section class="cartao">
      <h2>Missões abertas <small>${d.missoes.length - nFeitas}</small></h2>
      <ul class="diario-lista">${abertas || '<li class="vazio">Nenhuma missão aberta.</li>'}</ul>
      <button class="botao largo" data-acao="adicionar" data-lista="diario.missoes">+ Nova missão</button>
      ${nFeitas ? `<details class="diario-feitas" data-chave="missoes-feitas"><summary>Concluídas (${nFeitas})</summary><ul class="diario-lista">${feitas}</ul></details>` : ''}
    </section>
    <section class="cartao">
      <h2>Sessões <small>${d.sessoes.length}</small></h2>
      <button class="botao largo destaque" data-acao="adicionar" data-lista="diario.sessoes">+ Nova sessão</button>
      <ul class="diario-lista">${sessoes || '<li class="vazio">Anote aqui o resumo de cada sessão de jogo.</li>'}</ul>
    </section>
    <section class="cartao">
      <h2>NPCs conhecidos <small>${d.npcs.length}</small></h2>
      ${d.npcs.length > 5 ? '<input type="search" id="busca-npc" class="busca" placeholder="Buscar NPC por nome, lugar ou nota" autocomplete="off">' : ''}
      <ul class="diario-lista" id="lista-npcs">${npcs || '<li class="vazio">Ninguém anotado ainda.</li>'}</ul>
      <button class="botao largo" data-acao="adicionar" data-lista="diario.npcs">+ Novo NPC</button>
    </section>`;
}

function filtrarNPCs(termo) {
  const t = termo.trim().toLowerCase();
  for (const li of $$('#lista-npcs .npc')) li.hidden = Boolean(t) && !li.dataset.busca.includes(t);
}

// ---------- familiares e companheiros ----------

const PAPEIS = [['familiar', 'Familiar'], ['montaria', 'Montaria'], ['companheiro', 'Companheiro animal'], ['invocacao', 'Invocação'], ['outro', 'Outro']];
const PAPEL_DO_GRUPO = { familiar: 'familiar', pacto: 'familiar', montaria: 'montaria', besta: 'companheiro' };
const criaturaPorId = (id) => CRIATURAS.find((c) => c.id === id);
const temPactoCorrente = () => ficha.classes.some((c) => Object.values(c.escolhas || {}).flat().includes('corrente'));

function nomeND(nd) {
  return { 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' }[nd] || String(nd);
}

function novoCompanheiro(cr) {
  const base = {
    uid: novoUid(), criatura: '', nome: '', papel: 'companheiro', ca: 10, pvMax: 4, pv: 4, desloc: '9 m',
    atr: { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 }, sentidos: '', acoes: [], notas: '',
  };
  if (!cr) return base;
  return {
    ...base, criatura: cr.id, nome: cr.nome, papel: PAPEL_DO_GRUPO[cr.grupo] || 'companheiro',
    ca: cr.ca, pvMax: cr.pv, pv: cr.pv, desloc: cr.desloc, atr: { ...cr.atr },
    sentidos: [cr.sentidos, cr.pericias].filter(Boolean).join(' · '),
    acoes: cr.acoes.filter((a) => a.acerto !== undefined).map((a) => ({ n: a.n, acerto: a.acerto, dano: a.dano, tipo: a.tipo })),
  };
}

function abaCompanheiros() {
  const lista = ficha.companheiros.map((cp, i) => {
    const cr = criaturaPorId(cp.criatura);
    const papel = PAPEIS.find(([v]) => v === cp.papel)?.[1] || '';
    const pct = cp.pvMax > 0 ? Math.max(0, Math.min(100, Math.round((cp.pv / cp.pvMax) * 100))) : 0;
    const atrs = ATRIBUTOS.map((a) => {
      const v = Number(cp.atr[a.id]) || 10;
      return `<button type="button" class="comp-atr" data-acao="comp-teste" data-uid="${cp.uid}" data-atr="${a.id}" aria-label="Teste de ${a.nome}"><small>${a.sigla}</small><b>${v}</b><span>${comSinal(modificador(v))}</span></button>`;
    }).join('');
    const ataques = cp.acoes.map((a, k) => `
      <li class="comp-ataque">
        <span class="comp-ataque-nome">${esc(a.n || 'Ataque')}</span>
        <button type="button" class="botao pequeno" data-acao="comp-acerto" data-uid="${cp.uid}" data-k="${k}">${ic('dado')} ${comSinal(Number(a.acerto) || 0)}</button>
        ${a.dano ? `<button type="button" class="botao pequeno" data-acao="comp-dano" data-uid="${cp.uid}" data-k="${k}">${esc(a.dano)}${a.tipo ? ` <small>${esc(a.tipo)}</small>` : ''}</button>` : ''}
      </li>`).join('');
    const editarAtaques = cp.acoes.map((a, k) => `
      <div class="comp-ed-ataque">
        ${campo(`companheiros.${i}.acoes.${k}.n`, { rotulo: 'Ataque', classe: 'largo', rerender: true })}
        ${campo(`companheiros.${i}.acoes.${k}.acerto`, { rotulo: 'Acerto', tipo: 'number', modo: 'numeric', rerender: true })}
        ${campo(`companheiros.${i}.acoes.${k}.dano`, { rotulo: 'Dano', placeholder: '1d6+2', rerender: true })}
        ${campo(`companheiros.${i}.acoes.${k}.tipo`, { rotulo: 'Tipo', placeholder: 'perfurante', rerender: true })}
        <button type="button" class="link perigo" data-acao="comp-tirar-ataque" data-uid="${cp.uid}" data-k="${k}">Tirar ataque</button>
      </div>`).join('');
    return `
    <li class="comp ${cp.pv <= 0 ? 'caido' : ''}">
      <div class="comp-topo">
        <div class="comp-nome">
          ${campo(`companheiros.${i}.nome`, { placeholder: 'Nome', rerender: true })}
          <small>${esc([papel, cr && cr.nome !== cp.nome ? cr.nome : '', cr ? `${cr.tamanho} ${cr.tipo}` : ''].filter(Boolean).join(' · '))}</small>
        </div>
        <div class="comp-ca ${caEfetiva(cp.uid) !== (Number(cp.ca) || 0) ? 'com-efeito' : ''}"><small>CA</small><b>${caEfetiva(cp.uid)}</b></div>
      </div>
      <div class="comp-pv">
        <button type="button" class="botao" data-acao="comp-pv" data-uid="${cp.uid}" data-d="-1" aria-label="Tirar 1 PV">−</button>
        <label class="comp-pv-num"><small>PV</small>${campo(`companheiros.${i}.pv`, { tipo: 'number', modo: 'numeric', rerender: true })}<span>/ ${esc(cp.pvMax)}</span></label>
        <button type="button" class="botao" data-acao="comp-pv" data-uid="${cp.uid}" data-d="1" aria-label="Dar 1 PV">+</button>
        <div class="comp-barra"><i style="width:${pct}%"></i></div>
      </div>
      ${efeitosDe(cp.uid).length ? `<div class="tags comp-efeitos">${efeitosDe(cp.uid).map((ef) => `<span class="tag todas" title="${esc(resumoEfeito(catEfeito(ef)).join(', '))}">${ic('brilho')} ${esc(ef.nome)} · ${esc(tempoRestante(ef.restam))}</span>`).join('')}</div>` : ''}
      <p class="dica comp-linha"><b>Deslocamento:</b> ${esc(deslocEfetivo(cp.uid) || '—')}${cp.sentidos ? ` · ${esc(cp.sentidos)}` : ''}</p>
      <div class="comp-atrs">${atrs}</div>
      ${ataques ? `<ul class="comp-ataques">${ataques}</ul>` : ''}
      ${cr ? `
      <details data-chave="comp-texto-${cp.uid}">
        <summary>Traços e ações de ${esc(cr.nome)}</summary>
        <div class="im-texto">
          ${cr.tracos.map((t) => `<p><b>${esc(t.n)}.</b> ${esc(t.d)}</p>`).join('')}
          ${cr.acoes.length ? '<h4>Ações</h4>' : ''}
          ${cr.acoes.map((a) => `<p><b>${esc(a.n)}.</b> ${esc(a.d)}</p>`).join('')}
          <p class="dica">Nível de desafio ${nomeND(cr.nd)} · Dados de Vida ${esc(cr.dv)}</p>
        </div>
      </details>` : ''}
      ${cp.notas.trim() ? `<p class="desc-ataque">${esc(cp.notas.trim())}</p>` : ''}
      <details data-chave="comp-editar-${cp.uid}">
        <summary>Editar ficha</summary>
        <div class="comp-editar">
          <div class="grade-2">
            ${selecao(`companheiros.${i}.papel`, PAPEIS, { rotulo: 'Papel', rerender: true })}
            ${campo(`companheiros.${i}.ca`, { rotulo: 'CA', tipo: 'number', modo: 'numeric', rerender: true })}
            ${campo(`companheiros.${i}.pvMax`, { rotulo: 'PV máximo', tipo: 'number', modo: 'numeric', rerender: true })}
            ${campo(`companheiros.${i}.desloc`, { rotulo: 'Deslocamento', rerender: true })}
          </div>
          <div class="comp-ed-atrs">${ATRIBUTOS.map((a) => campo(`companheiros.${i}.atr.${a.id}`, { rotulo: a.sigla, tipo: 'number', modo: 'numeric', rerender: true })).join('')}</div>
          ${campo(`companheiros.${i}.sentidos`, { rotulo: 'Sentidos e perícias', rerender: true })}
          ${editarAtaques}
          <button type="button" class="botao" data-acao="comp-novo-ataque" data-uid="${cp.uid}">+ Ataque</button>
          ${texto(`companheiros.${i}.notas`, 'Notas (truques, comandos, de onde veio)', 3)}
          <button type="button" class="link perigo" data-acao="remover" data-lista="companheiros" data-i="${i}">Excluir companheiro</button>
        </div>
      </details>
    </li>`;
  }).join('');

  return `
    <section class="cartao">
      <h2>Familiares e companheiros</h2>
      <p class="dica">Familiar, montaria, companheiro animal ou invocação, cada um com CA, PV e ataques para rolar.</p>
      ${ordenavel('companheiros', `<ul class="lista-comp">${lista || '<li class="vazio">Nenhum companheiro ainda.</li>'}</ul>`)}
      <div class="botoes">
        <button class="botao destaque" data-acao="escolher-criatura">+ Da lista</button>
        <button class="botao" data-acao="adicionar" data-lista="companheiros">+ Personalizado</button>
      </div>
    </section>`;
}

function linhasCriaturas(confere) {
  const grupos = [
    ['familiar', 'Encontrar Familiar', ''],
    ['pacto', 'Pacto da Corrente', temPactoCorrente() ? '' : 'Só bruxos com o Pacto da Corrente.'],
    ['montaria', 'Encontrar Montaria', ''],
    ['besta', 'Bestas (companheiro animal, montaria comum, Metamorfose)', ''],
  ];
  let html = '';
  for (const [g, titulo, aviso] of grupos) {
    const itens = CRIATURAS.filter((c) => c.grupo === g && confere(c.nome, c.en));
    if (!itens.length) continue;
    html += `<li class="subtitulo"><span>${titulo}</span></li>`;
    if (aviso) html += `<li class="vazio">${aviso}</li>`;
    html += itens.map((c) => itemEscolha('es-criatura', c.id, c.nome,
      `${c.tamanho} ${c.tipo} · ND ${nomeND(c.nd)} · CA ${c.ca} · ${c.pv} PV · ${c.desloc}`)).join('');
  }
  return html;
}

function adicionarCriatura(id) {
  const cr = criaturaPorId(id);
  if (!cr) return;
  ficha.companheiros.push(novoCompanheiro(cr));
  salvarAgora(ficha);
  $('#escolha').close();
  render();
  toast(`${cr.nome} adicionado`, 'sucesso');
}

function rolarCompanheiro(tipo, uid, arg) {
  const cp = companheiroPorUid(uid);
  if (!cp) return;
  const nome = cp.nome || 'Companheiro';
  if (tipo === 'teste') {
    const a = ATRIBUTOS.find((x) => x.id === arg);
    return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: `${nome}: teste de ${a.nome}`, bonus: modificador(Number(cp.atr[arg]) || 10), compUid: uid });
  }
  const at = cp.acoes[Number(arg)];
  if (!at) return;
  if (tipo === 'acerto') {
    return abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: `${nome}: ${at.n || 'ataque'}`, bonus: Number(at.acerto) || 0, compUid: uid, danoExpr: at.dano ? `${at.dano} ${at.tipo || ''}`.trim() : '', danoTitulo: `Dano: ${at.n || 'ataque'} (${nome})` });
  }
  return abrirRolagem({ tipo: 'dano', titulo: `Dano: ${at.n || 'ataque'} (${nome})`, expr: `${at.dano} ${at.tipo || ''}`.trim(), modo: 'normal', compUid: uid });
}

// ---------- ajuda (seletor de magias: js/magias/seletor.js) ----------

const urlSegura = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '');

function abaAjuda() {
  const links = ficha.ajuda.links.map((l, i) => {
    const url = urlSegura(l.url);
    return `
      <li class="link-ajuda">
        <div class="link-campos">
          ${campo(`ajuda.links.${i}.titulo`, { placeholder: 'Nome do link', rerender: true })}
          ${campo(`ajuda.links.${i}.url`, { tipo: 'url', placeholder: 'https://...', rerender: true })}
        </div>
        <div class="link-acoes">
          ${url ? `<a class="botao" href="${esc(url)}" target="_blank" rel="noopener" aria-label="Abrir">↗</a>` : ''}
          <button class="icone perigo" data-acao="remover" data-lista="ajuda.links" data-i="${i}" aria-label="Remover link">✕</button>
        </div>
      </li>`;
  }).join('');

  return `
    <section class="cartao">
      <h2>Links importantes</h2>
      ${ordenavel('ajuda.links', `<ul class="lista-links">${links || '<li class="vazio">Nenhum link ainda. Adicione regras, mapas, grupos da mesa…</li>'}</ul>`)}
      <button class="botao largo" data-acao="adicionar" data-lista="ajuda.links">+ Adicionar link</button>
    </section>

    <section class="cartao">
      <h2>Descrição das magias</h2>
      <p class="dica">Endereço aberto em “Ver descrição”. Use {nome} para o nome em português e {en} para o nome em inglês. Deixe vazio para usar uma busca no Google.</p>
      ${campo('ajuda.linkMagia', { tipo: 'url', placeholder: LINK_MAGIA_PADRAO })}
      <p class="dica abaixo">Teste: <a href="${esc(linkMagia('Bola de Fogo', 'Fireball'))}" target="_blank" rel="noopener">Bola de Fogo ↗</a></p>
    </section>

    <section class="cartao">
      <h2>Créditos</h2>
      <p class="dica">Esta ficha usa material do System Reference Document 5.1 (“SRD 5.1”) da Wizards of the Coast LLC, disponível em
        <a href="https://dnd.wizards.com/resources/systems-reference-document" target="_blank" rel="noopener">dnd.wizards.com</a>,
        sob a licença <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener">CC-BY-4.0</a>.
        Dados obtidos via 5e-bits/5e-database. Nomes traduzidos para o português por esta ficha; podem diferir da tradução oficial.</p>
    </section>`;
}

/** Botões do menu inferior. Grupos com mais de uma aba mostram sub-abas no topo da página. */
const GRUPOS = {
  personagem: [['ficha', 'Ficha'], ['pericias', 'Perícias'], ['caracteristicas', 'Características'], ['historia', 'História']],
  acoes: [['combate', 'Combate'], ['magias', 'Magias'], ['companheiros', 'Companheiros'], ['mesa', 'Mesa']],
  aventura: [['diario', 'Diário'], ['itens', 'Itens']],
  mais: [['ajustes', 'Ajustes e backup'], ['guia', 'Guia rápido'], ['ajuda', 'Ajuda']],
}
// Ordem escolhida pela pessoa (cartões de cada aba e sub-abas de cada grupo). Vale para o aparelho todo.
const CHAVE_ORDEM = 'ficha-dnd:ordem';
const ordemSalva = (() => { try { const o = JSON.parse(localStorage.getItem(CHAVE_ORDEM)) || {}; return { cartoes: o.cartoes || {}, subs: o.subs || {} }; } catch { return { cartoes: {}, subs: {} }; } })();
function salvarOrdem() { try { localStorage.setItem(CHAVE_ORDEM, JSON.stringify(ordemSalva)); } catch { /* sem espaço */ } }
/** Põe os itens na ordem salva; os que a ordem não conhece ficam logo depois do vizinho de antes. */
function ordenarPor(itens, chave, salva) {
  if (!salva?.length) return itens;
  let ultimo = -1;
  const pos = itens.map((x, i) => {
    const k = salva.indexOf(chave(x));
    ultimo = k >= 0 ? k : ultimo + 0.001;
    return { x, p: ultimo, i };
  });
  return pos.sort((a, b) => a.p - b.p || a.i - b.i).map((o) => o.x);
}
const subsDe = (g) => ordenarPor(GRUPOS[g] || [], ([id]) => id, ordemSalva.subs[g]);
const grupoDaAba = (aba) => Object.keys(GRUPOS).find((g) => GRUPOS[g].some(([id]) => id === aba));
const ultimaAbaDoGrupo = JSON.parse(sessionStorage.getItem('ficha-dnd:ultimas') || '{}');
if (ultimaAbaDoGrupo.mais === 'notas') ultimaAbaDoGrupo.mais = 'ajustes';

function subAbas() {
  const abas = subsDe(grupoDaAba(abaAtual));
  if (abas.length < 2) return '';
  return `
    <div class="sub-abas-fixas">
      <div class="sub-abas" role="tablist">
        <span class="sub-ind" aria-hidden="true"></span>
        ${abas.map(([id, nome]) => `<button role="tab" data-aba="${id}" aria-selected="${id === abaAtual}">${nome}</button>`).join('')}
      </div>
    </div>`;
}

/**
 * A barra de sub-abas fica na tela entre as trocas: só é refeita quando muda o grupo.
 * Dentro do grupo, só a marcação desliza até a aba escolhida.
 */
function atualizarSubAbas(barra) {
  const grupo = grupoDaAba(abaAtual);
  const nova = barra.dataset.grupo !== grupo;
  if (nova) {
    barra.innerHTML = subAbas();
    barra.dataset.grupo = grupo;
  }
  for (const b of $$('[role="tab"]', barra)) b.setAttribute('aria-selected', String(b.dataset.aba === abaAtual));
  moverIndicador(barra, !nova);
}
function moverIndicador(barra, animar) {
  const ind = $('.sub-ind', barra);
  const ativa = $('[aria-selected="true"]', barra);
  if (!ind || !ativa) return;
  if (!ativa.offsetWidth) { requestAnimationFrame(() => moverIndicador(barra, false)); return; }
  ind.classList.toggle('sem-anim', !animar);
  ind.style.width = `${ativa.offsetWidth}px`;
  ind.style.transform = `translateX(${ativa.offsetLeft}px)`;
  ind.classList.add('pronto');
  // Em tela estreita a barra rola de lado: mantém a aba escolhida à vista.
  const sa = ativa.parentElement;
  if (sa.scrollWidth > sa.clientWidth) {
    const alvo = Math.max(0, Math.min(ativa.offsetLeft - (sa.clientWidth - ativa.offsetWidth) / 2, sa.scrollWidth - sa.clientWidth));
    sa.scrollTo({ left: alvo, behavior: animar ? 'smooth' : 'auto' });
  }
}
window.addEventListener('resize', () => { const barra = $('#barra-sub'); if (barra) moverIndicador(barra, false); });

const ABAS = {
  ficha: abaFicha, pericias: abaPericias, caracteristicas: abaCaracteristicas, historia: abaHistoria, combate: abaCombate, mesa: abaMesa, companheiros: abaCompanheiros, magias: abaMagias, itens: abaItens, ajustes: abaAjustes, diario: abaDiario, guia: guiaHTML, ajuda: abaAjuda,
};

/** Magias salvas com o nome antigo passam a usar o nome da tradução oficial. */
function atualizarNomesMagias() {
  for (const m of ficha.magia.lista) {
    const s = magiaPorId.get(m.srd);
    if (s?.alt && m.nome === s.alt) m.nome = s.nome;
  }
}

function render() {
  if (Mestre.ativo()) return Mestre.render($('#conteudo'));
  atualizarNomesMagias();
  sincronizarEfeitos();
  const main = $('#conteudo');
  const rolagem = window.scrollY;
  const abertos = new Set($$('details[open][data-chave]', main).map((d) => d.dataset.chave));
  if (!$('#painel', main)) main.innerHTML = '<div id="barra-sub"></div><div id="painel"></div>';
  atualizarSubAbas($('#barra-sub', main));
  $('#painel', main).innerHTML = ABAS[abaAtual]();
  for (const d of $$('details[data-chave]', main)) if (abertos.has(d.dataset.chave)) d.open = true;
  const grupo = grupoDaAba(abaAtual);
  for (const b of $$('.aba')) b.setAttribute('aria-current', b.dataset.grupo === grupo ? 'page' : 'false');
  $('#topo-retrato').classList.toggle('ativo', grupo === 'personagem');
  atualizarCalculos();
  for (const t of $$('textarea', main)) ajustarAltura(t);
  prepararCartoes($('#painel', main));
  ordenarCartoes($('#painel', main));
  if ($$(':scope > section.cartao', $('#painel', main)).length > 1 || subsDe(grupo).length > 1) {
    $('#painel', main).insertAdjacentHTML('beforeend', '<button type="button" class="link organizar-pagina" data-acao="organizar-pagina">Organizar esta página</button>');
  }
  // Descrições longas (itens, ataques, recursos) mostram 3 linhas; um toque abre o resto.
  for (const p of $$('.desc-ataque', main)) {
    const aberta = descAbertas.has(p.textContent);
    if (aberta) p.classList.add('aberta');
    if (aberta || p.scrollHeight > p.clientHeight + 2) p.insertAdjacentHTML('afterend', `<button type="button" class="link ver-mais">${aberta ? 'ver menos' : 'ver mais'}</button>`);
  }
  window.scrollTo(0, rolagem);
  if (abaAtual === 'ajustes' && eventoInstalar) $('#botao-instalar').hidden = false;
}

// Onde cada aba estava rolada, para voltar ao mesmo ponto (só nesta sessão).
const rolagemDasAbas = {};

function irPara(aba) {
  const antes = abaAtual;
  const mudou = aba !== antes;
  if (mudou) rolagemDasAbas[antes] = window.scrollY;
  rolagemAntesDaJanela = null; // mudou de lugar: não volta para a rolagem de antes da janela
  definirAba(aba);
  sessionStorage.setItem('ficha-dnd:aba', aba);
  ultimaAbaDoGrupo[grupoDaAba(aba)] = aba;
  sessionStorage.setItem('ficha-dnd:ultimas', JSON.stringify(ultimaAbaDoGrupo));
  render();
  if (!mudou) return window.scrollTo(0, 0);
  // Sem pular para o topo se a barra de sub-abas já está grudada: volta onde a aba estava.
  window.scrollTo(0, rolagemDasAbas[aba] || 0);
  const g = grupoDaAba(aba);
  const ordem = subsDe(g).map(([id]) => id);
  const mesmoGrupo = g === grupoDaAba(antes);
  const classe = !mesmoGrupo ? 'anim-aba' : ordem.indexOf(aba) > ordem.indexOf(antes) ? 'anim-vem-dir' : 'anim-vem-esq';
  destacar($('#painel'), classe);
}

// ---------- eventos ----------

function aoEditar(ev) {
  const el = ev.target;
  if (editarNotaCarac(el)) return;
  if (el.dataset?.restam !== undefined) {
    // Contador de recurso grande: o campo mostra quanto resta.
    if (ev.type !== 'change' || el.value === '') return;
    const r = ficha.recursos[Number(el.dataset.restam)];
    const max = maxRecurso(r);
    r.usados = max - Math.min(max, Math.max(0, Math.floor(Number(el.value) || 0)));
    salvarAgora(ficha);
    return render();
  }
  const caminho = el.dataset?.campo;
  if (!caminho) return;
  let valor;
  if (el.dataset.tipo === 'bool') valor = el.checked;
  else if (el.dataset.tipo === 'num') {
    if (el.value === '') return; // espera o usuário terminar de digitar
    valor = Number(el.value);
    if (!Number.isFinite(valor)) return;
  } else valor = el.value;
  const anterior = lerCaminho(ficha, caminho);
  gravarCaminho(ficha, caminho, valor);
  if (caminho === 'magia.espacosAuto' && !valor) {
    // Ao passar para o modo manual, começa dos valores automáticos atuais.
    espacosPorNivel(get('nivelConjurador')).forEach((t, i) => { ficha.magia.espacos[i].total = t; });
  }
  if (caminho === 'racaId') aplicarRaca(anterior);
  if (caminho === 'pv.atual' && ev.type === 'change') ajustarQueda(Number(anterior) || 0);
  if (caminho === 'concentracao' && valor !== anterior) ficha.concRodada = 1;
  const troca = caminho.match(/^classes\.(\d+)\.classe$/);
  if (troca) aplicarPresetClasse(ficha.classes[Number(troca[1])], anterior);
  salvar(ficha);
  const redesenhar = el.hasAttribute('data-rerender') || caminho === 'magia.espacosAuto';
  if (ev.type === 'change' && redesenhar) render();
  else atualizarCalculos();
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
  if (lista === 'classes') return novaClasse('');
  if (lista === 'ataques') return { uid: novoUid(), nome: '', atr: 'for', prof: true, bonus: 0, dano: '', tipoDano: '', somarMod: true, bonusDano: 0, descricao: '' };
  if (lista === 'ajuda.links') return { titulo: '', url: '' };
  if (lista === 'companheiros') return novoCompanheiro(null);
  if (lista === 'diario.sessoes') return { uid: novoUid(), titulo: '', data: hojeISO(), resumo: '', loot: '' };
  if (lista === 'diario.missoes') return { uid: novoUid(), titulo: '', quem: '', notas: '', feita: false };
  if (lista === 'diario.npcs') return { uid: novoUid(), nome: '', papel: '', local: '', atitude: '', notas: '' };
  if (lista === 'caracteristicas') return { uid: novoUid(), nome: '', origem: '', descricao: '' };
  if (lista === 'recursos') return { uid: novoUid(), nome: '', preset: '', classeUid: '', max: 1, usados: 0, recarga: 'longo', descricao: '' };
  if (lista === 'etiquetas') return { id: novoUid(), nome: '', cor: '#7f8cff' };
  if (lista === 'caAlt') return { uid: novoUid(), nome: '', valor: (Number(ficha.ca) || 10) + 2 };
  if (lista === 'ataques') return { nome: '', atr: 'for', prof: true, bonus: 0, dano: '', tipoDano: '', somarMod: true, bonusDano: 0 };
  if (lista === 'magia.lista') {
    const classeUid = alvo?.dataset.classe || '';
    // Paladino e Patrulheiro não têm truques: a magia nova já começa no 1º nível.
    const nivel = calc.classe(classeUid)?.conj === 'meia' ? 1 : 0;
    return { uid: novoUid(), nome: '', nivel, preparada: false, notas: '', classeUid, oculta: false, tags: [] };
  }
  return { uid: novoUid(), nome: '', qtd: 1, peso: 0, descricao: '', magico: false, sintonia: false, sintonizado: false, bonus: { ca: 0, ataque: '', dano: '', resist: '', desloc: 0, alcance: 'todos', ataques: [] } };
}

// ---------- vários personagens ----------

/** O que o mestre consulta de uma ficha: calcula com as regras da ficha, sem mudar a ficha aberta. */
function resumoParaMestre(f) {
  const antes = ficha;
  definirFicha(f);
  try {
    const cds = [...new Set(f.classes.filter((c) => c.conj !== 'nenhuma').map((c) => get('cdMagia', c.uid)))];
    const txt = (v) => (v === undefined || v === null ? '' : String(v));
    return {
      nome: f.nome || '',
      classe: f.classes.map((c) => `${c.nome || classePorId(c.classe)?.nome || 'Classe'} ${c.nivel}`).join(' / '),
      ca: txt(caEfetiva()), pvMax: txt(f.pv.max),
      perc: txt(10 + get('pericia', 'percepcao')), intu: txt(10 + get('pericia', 'intuicao')), inv: txt(10 + get('pericia', 'investigacao')),
      cd: cds.join(' / '),
    };
  } finally {
    definirFicha(antes);
  }
}

function resumoPersonagem(f) {
  const classes = f.classes.map((c) => `${c.nome || classePorId(c.classe)?.nome || 'Classe'} ${c.nivel}`).join(' / ');
  return [f.raca, classes].filter(Boolean).join(' · ');
}

function desenharPersonagens() {
  const lista = listarPersonagens();
  $('#pers-lista').innerHTML = lista.map((f) => {
    const foto = /^data:image\//.test(f.historia.foto) ? f.historia.foto : '';
    const inicial = esc((f.nome || '?').trim().charAt(0).toUpperCase() || '?');
    const atual = f.id === ficha.id && !Mestre.ativo();
    const d = diasDesdeBackup(f.id);
    return `
      <li class="personagem ${atual ? 'atual' : ''}">
        <button type="button" class="pers-abrir" data-acao="abrir-personagem" data-id="${f.id}" ${atual ? 'aria-current="true"' : ''}>
          ${foto ? `<img src="${foto}" alt="">` : `<span class="pers-inicial">${inicial}</span>`}
          <span class="pers-texto">
            <strong>${esc(f.nome || 'Sem nome')}</strong>
            <small>${esc(resumoPersonagem(f))}</small>
            <small>${atual ? 'Aberto agora · ' : ''}PV ${f.pv.atual}/${f.pv.max} · backup ${d === null ? 'nunca' : d === 0 ? 'hoje' : `há ${d} d`}</small>
          </span>
        </button>
        <button type="button" class="icone" data-acao="duplicar-personagem" data-id="${f.id}" aria-label="Duplicar ${esc(f.nome || 'personagem')}">⧉</button>
        <button type="button" class="icone perigo" data-acao="excluir-personagem" data-id="${f.id}" aria-label="Excluir ${esc(f.nome || 'personagem')}">✕</button>
      </li>`;
  }).join('');
}

// ---------- nota rápida da sessão ----------
// Uma linha com o horário no resumo da sessão de hoje (do Diário da ficha, ou do Diário da campanha no modo mestre).

const horaAgora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** A sessão de hoje no Diário da ficha; cria uma se ainda não houver. */
function sessaoDeHoje(criar) {
  const hoje = hojeISO();
  let x = [...ficha.diario.sessoes].reverse().find((s2) => s2.data === hoje);
  if (!x && criar) {
    x = { uid: novoUid(), titulo: `Sessão ${ficha.diario.sessoes.length + 1}`, data: hoje, resumo: '', loot: '' };
    ficha.diario.sessoes.push(x);
  }
  return x;
}

function abrirNota() {
  const alvo = Mestre.ativo() ? Mestre.sessaoDeHoje(false) : sessaoDeHoje(false);
  $('#nt-onde').textContent = alvo
    ? `Entra no Diário, em ${alvo.titulo || 'Sessão de hoje'}, com o horário.`
    : 'Entra no Diário, numa sessão nova com a data de hoje, com o horário.';
  const linhas = (alvo?.resumo || '').split('\n').filter((l) => /^\[\d\d:\d\d\]/.test(l)).slice(-3).reverse();
  $('#nt-ultimas').innerHTML = linhas.map((l) => `<li>${esc(l)}</li>`).join('');
  $('#nt-texto').value = '';
  $('#nota').showModal();
  setTimeout(() => $('#nt-texto').focus(), 300);
}

function salvarNota() {
  const texto = $('#nt-texto').value.trim();
  if (!texto) { $('#nt-texto').focus(); return; }
  const linha = `[${horaAgora()}] ${texto}`;
  let titulo;
  if (Mestre.ativo()) titulo = Mestre.anotar(linha);
  else {
    const x = sessaoDeHoje(true);
    x.resumo = x.resumo.trim() ? `${x.resumo.replace(/\s+$/, '')}\n${linha}` : linha;
    titulo = x.titulo || 'Sessão de hoje';
    salvarAgora(ficha);
    render();
  }
  $('#nota').close();
  toast(`Nota salva em ${titulo}`, 'sucesso');
}

function abrirPersonagens() {
  salvarAgora(ficha);
  desenharPersonagens();
  $('#pers-campanhas').innerHTML = Mestre.htmlCampanhas();
  mostrarSecaoPers(Mestre.ativo() ? 'campanhas' : 'fichas');
  $('#personagens').showModal();
}

/** Seletor Fichas | Campanhas da janela de personagens. */
function mostrarSecaoPers(qual) {
  for (const b of document.querySelectorAll('#personagens [data-pers]')) b.setAttribute('aria-selected', String(b.dataset.pers === qual));
  $('#pers-fichas').hidden = qual !== 'fichas';
  $('#pers-campanhas').hidden = qual !== 'campanhas';
}

/** Troca a ficha aberta. */
function trocarPara(nova) {
  salvarAgora(ficha);
  definirFicha(nova);
  definirAtual(ficha.id);
  organizando.clear();
  limparFiltroEtiqueta();
  estavaAcimaDaCarga = null;
  rolagemAntesDaJanela = null;
  render();
  window.scrollTo(0, 0);
  destacar($('#painel'), 'anim-aba');
}

async function excluirDaLista(id) {
  salvarAgora(ficha);
  const alvo = lerPersonagem(id);
  if (!alvo) return;
  const nome = alvo.nome || 'sem nome';
  const ok = await confirmar({
    titulo: `Excluir ${nome}?`,
    texto: 'A ficha será apagada deste aparelho. Exporte um backup antes se quiser guardar.',
  });
  if (!ok) return;
  const backup = lerBackup(id);
  const eraAtual = id === ficha.id;
  const pos = excluirPersonagem(id);
  let criada = '';
  if (id === ficha.id) {
    const outro = listarPersonagens()[0];
    if (outro) definirFicha(outro);
    else {
      definirFicha(adicionarPersonagem(fichaNova()));
      criada = ficha.id;
    }
    definirAtual(ficha.id);
    render();
  }
  if ($('#personagens').open) desenharPersonagens();
  toast(`${nome} excluído`, 'sucesso', {
    acao: {
      texto: 'Desfazer',
      aoClicar: () => {
        restaurarPersonagem(alvo, pos, backup);
        if (criada) excluirPersonagem(criada);
        if (eraAtual) {
          definirFicha(alvo);
          definirAtual(ficha.id);
        }
        render();
        if ($('#personagens').open) desenharPersonagens();
        toast('Exclusão desfeita', 'info');
      },
    },
  });
}

// ---------- organizar a página (ordem dos cartões e das sub-abas) ----------

function cartoesDaPagina() {
  return $$('#painel > section.cartao').map((sec) => ({ id: sec.dataset.ordem, nome: sec.dataset.nomeOrdem }));
}

function desenharOrdem() {
  const g = grupoDaAba(abaAtual);
  const cartoes = cartoesDaPagina();
  const subs = subsDe(g);
  const nomeAba = (GRUPOS[g].find(([id]) => id === abaAtual) || [, ''])[1];
  const linha = (tipo, nome, i, n) => `
    <li><span>${esc(nome)}</span>
      <div class="controles-ordem">
        <button type="button" class="icone" data-acao="or-mover" data-tipo="${tipo}" data-i="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir ${esc(nome)}">↑</button>
        <button type="button" class="icone" data-acao="or-mover" data-tipo="${tipo}" data-i="${i}" data-dir="1" ${i === n - 1 ? 'disabled' : ''} aria-label="Descer ${esc(nome)}">↓</button>
      </div></li>`;
  const mexido = (ordemSalva.cartoes[abaAtual]?.length) || (ordemSalva.subs[g]?.length);
  $('#or-corpo').innerHTML = `
    ${cartoes.length > 1 ? `<h3>Cartões de ${esc(nomeAba)}</h3>
    <ul class="lista-ordem">${cartoes.map((c, i) => linha('cartao', c.nome, i, cartoes.length)).join('')}</ul>` : ''}
    ${subs.length > 1 ? `<h3>Sub-abas</h3>
    <ul class="lista-ordem">${subs.map(([, nome], i) => linha('sub', nome, i, subs.length)).join('')}</ul>` : ''}
    ${mexido ? '<button type="button" class="link" data-acao="or-padrao">Voltar à ordem original desta página</button>' : ''}`;
}

function abrirOrdem() {
  desenharOrdem();
  const dlg = $('#ordem');
  if (!dlg.open) dlg.showModal();
}

function moverOrdem(tipo, i, dir) {
  const g = grupoDaAba(abaAtual);
  const lista = tipo === 'sub' ? subsDe(g).map(([id]) => id) : cartoesDaPagina().map((c) => c.id);
  const j = i + dir;
  if (j < 0 || j >= lista.length) return;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  if (tipo === 'sub') ordemSalva.subs[g] = lista;
  else ordemSalva.cartoes[abaAtual] = lista;
  salvarOrdem();
  const barra = $('#barra-sub');
  if (tipo === 'sub' && barra) delete barra.dataset.grupo; // refaz a barra na ordem nova
  render();
  desenharOrdem();
  // Mantém o foco no botão do item que andou, para dar vários toques seguidos.
  const alvo = $(`#or-corpo [data-acao="or-mover"][data-tipo="${tipo}"][data-i="${j}"][data-dir="${dir}"]`);
  (alvo && !alvo.disabled ? alvo : $(`#or-corpo [data-acao="or-mover"][data-tipo="${tipo}"][data-i="${j}"]:not([disabled])`))?.focus();
}

let eventoInstalar = null;

async function aoClicar(ev) {
  const numero = ev.target.closest('[data-calc]');
  if (numero && AUTO[numero.dataset.calc.split(':')[0]]) {
    ev.preventDefault();
    return abrirEditor(numero.dataset.calc);
  }
  const secaoPers = ev.target.closest('[data-pers]');
  if (secaoPers) return mostrarSecaoPers(secaoPers.dataset.pers);
  if (Mestre.ativo() && ev.target.closest('#topo-retrato, #chip-pv, #chip-ca, #chip-busca')) return;
  if (ev.target.closest('#topo-retrato')) return irPara(grupoDaAba(abaAtual) === 'personagem' ? 'ficha' : (ultimaAbaDoGrupo.personagem || 'ficha'));
  if (ev.target.closest('#chip-ca')) return irPara('combate');
  if (ev.target.closest('#chip-dados')) return abrirDados();
  if (ev.target.closest('#chip-nota')) return abrirNota();
  if (ev.target.closest('#topo-trocar')) return abrirPersonagens();
  const alvo = ev.target.closest('[data-acao], [data-aba], [data-grupo], #chip-pv');
  if (!alvo) return;
  if (alvo.id === 'chip-pv') return irPara('combate');
  if (alvo.dataset.aba) return irPara(alvo.dataset.aba);
  if (alvo.dataset.grupo) {
    const g = alvo.dataset.grupo;
    return irPara(grupoDaAba(abaAtual) === g ? abaAtual : (ultimaAbaDoGrupo[g] || subsDe(g)[0][0]));
  }

  const { acao } = alvo.dataset;
  if (temAcao(acao)) return executar(acao, alvo, ev);
  switch (acao) {
    case 'rolar':
      return rolarTeste(alvo.dataset.tipo, alvo.dataset.arg);
    case 'tema-modo':
      window.FichaTema.salvar({ ...window.FichaTema.ler(), modo: alvo.dataset.modo });
      return render();
    case 'tema-cor':
      window.FichaTema.salvar({ ...window.FichaTema.ler(), cor: alvo.dataset.cor });
      return render();
    case 'subir-nivel':
      return abrirSubida(alvo.dataset.uid);
    case 'nv-classe':
      subida = { uid: alvo.dataset.uid, modo: subida.modo, rolado: null, manual: '' };
      return desenharSubida();
    case 'nv-modo':
      subida.modo = alvo.dataset.modo;
      if (subida.modo === 'rolar' && !subida.rolado) subida.rolado = dado(dadoVidaFaces(classePorUid(subida.uid)));
      return desenharSubida();
    case 'nv-rolar':
      subida.rolado = dado(dadoVidaFaces(classePorUid(subida.uid)));
      return desenharSubida();
    case 'rolar-ataque': {
      const a = ataquePorUid(alvo.dataset.uid);
      if (!a) return;
      return abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: `Ataque: ${a.nome || 'ataque'}`, bonus: get('acerto', a.uid), uid: a.uid, vezes: expressaoDano(a).vezes });
    }
    case 'rolar-dano': {
      const a = ataquePorUid(alvo.dataset.uid);
      if (!a) return;
      return abrirRolagem({ tipo: 'dano', titulo: `Dano: ${a.nome || 'ataque'}`, uid: a.uid });
    }
    case 'rl-modo':
      rolagem.modo = alvo.dataset.modo;
      rolagem.motivo = '';
      return rolarAgora();
    case 'rl-de-novo':
      return rolarAgora();
    case 'item-ataque': {
      const it = ficha.inventario[Number(alvo.dataset.i)];
      if (!it) return;
      const lista = new Set(it.bonus.ataques);
      if (alvo.checked) lista.add(alvo.dataset.uid); else lista.delete(alvo.dataset.uid);
      it.bonus.ataques = [...lista];
      break;
    }
    case 'sintonizar': {
      const it = ficha.inventario[Number(alvo.dataset.i)];
      if (!it) return;
      if (!it.sintonizado && ficha.inventario.filter((x) => x.magico && x.sintonia && x.sintonizado).length >= 3) {
        return toast('Você já tem 3 itens sintonizados. Desfaça a sintonia de um deles antes (leva um descanso curto).', 'aviso', { duracao: 6000 });
      }
      it.sintonizado = !it.sintonizado;
      toast(it.sintonizado ? `${it.nome || 'Item'} sintonizado: os bônus já valem` : `Sintonia com ${it.nome || 'o item'} desfeita`, it.sintonizado ? 'sucesso' : 'info');
      break;
    }
    case 'abrir-busca':
      return abrirBusca();
    case 'bs-ir': {
      const r = resultadosBusca[Number(alvo.dataset.k)];
      return r && irParaResultado(r);
    }
    case 'bs-mais':
      buscaAberta.mais.add(alvo.dataset.g);
      return desenharBusca();
    case 'bs-recente':
      $('#bs-texto').value = alvo.dataset.termo;
      buscaAberta.termo = alvo.dataset.termo;
      return desenharBusca();
    case 'rl-extra': {
      const u = alvo.dataset.uid;
      if (rolagem.extrasOff.has(u)) rolagem.extrasOff.delete(u); else rolagem.extrasOff.add(u);
      return rolarAgora();
    }
    case 'rl-dano': {
      const critico = rolagem.naturais?.includes(20);
      if (rolagem.danoExpr) return abrirRolagem({ tipo: 'dano', titulo: rolagem.danoTitulo || 'Dano', expr: rolagem.danoExpr, uid: rolagem.uid, modo: critico ? 'critico' : 'normal', compUid: rolagem.compUid });
      const a = ataquePorUid(rolagem.uid);
      return abrirRolagem({ tipo: 'dano', titulo: `Dano: ${a?.nome || 'ataque'}`, uid: rolagem.uid, modo: critico ? 'critico' : 'normal' });
    }
    case 'rolar-morte':
      return rolarMorte();
    case 'dd-add':
      bandeja.dados[alvo.dataset.f] = (bandeja.dados[alvo.dataset.f] || 0) + 1;
      return desenharBandeja();
    case 'dd-mod':
      bandeja.mod += Number(alvo.dataset.d);
      return desenharBandeja();
    case 'dd-limpar':
      bandeja = { dados: {}, mod: 0 };
      return desenharBandeja();
    case 'dd-rolar':
      return rolarBandeja();
    case 'escolher-criatura':
      return abrirEscolha('criatura');
    case 'es-criatura':
      return adicionarCriatura(alvo.dataset.id);
    case 'comp-teste':
      return rolarCompanheiro('teste', alvo.dataset.uid, alvo.dataset.atr);
    case 'comp-acerto':
      return rolarCompanheiro('acerto', alvo.dataset.uid, alvo.dataset.k);
    case 'comp-dano':
      return rolarCompanheiro('dano', alvo.dataset.uid, alvo.dataset.k);
    case 'comp-pv': {
      const cp = companheiroPorUid(alvo.dataset.uid);
      if (!cp) return;
      cp.pv = Math.max(0, Math.min(Number(cp.pvMax) || 0, (Number(cp.pv) || 0) + Number(alvo.dataset.d)));
      if (cp.pv === 0) toast(`${cp.nome || 'O companheiro'} caiu a 0 PV`, 'aviso');
      break;
    }
    case 'comp-novo-ataque': {
      const cp = companheiroPorUid(alvo.dataset.uid);
      cp?.acoes.push({ n: '', acerto: 0, dano: '', tipo: '' });
      break;
    }
    case 'comp-tirar-ataque': {
      const cp = companheiroPorUid(alvo.dataset.uid);
      cp?.acoes.splice(Number(alvo.dataset.k), 1);
      break;
    }
    case 'adicionar': {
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
      render();
      const novo = $(`[data-campo="${alvo.dataset.lista}.${lista.length - 1}.nome"], [data-campo="${alvo.dataset.lista}.${lista.length - 1}.classe"], [data-campo="${alvo.dataset.lista}.${lista.length - 1}.titulo"]`);
      const caixa = novo?.closest('details');
      if (caixa) caixa.open = true;
      destacar(novo?.closest('li'));
      novo?.focus();
      return;
    }
    case 'remover': {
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
        render();
        toast(pergunta.feito, 'sucesso', {
          acao: {
            texto: 'Desfazer',
            aoClicar: () => {
              definirFicha(copia);
              salvarAgora(ficha);
              render();
              toast('Exclusão desfeita', 'info');
            },
          },
        });
      });
      return;
    }
    case 'organizar-pagina': return abrirOrdem();
    case 'or-mover': return moverOrdem(alvo.dataset.tipo, Number(alvo.dataset.i), Number(alvo.dataset.dir));
    case 'or-padrao': {
      delete ordemSalva.cartoes[abaAtual];
      delete ordemSalva.subs[grupoDaAba(abaAtual)];
      salvarOrdem();
      const barra = $('#barra-sub');
      if (barra) delete barra.dataset.grupo;
      render();
      desenharOrdem();
      return toast('Ordem original de volta', 'sucesso');
    }
    case 'personagens':
      return abrirPersonagens();
    case 'imprimir':
      return imprimir();
    case 'abrir-personagem': {
      const id = alvo.dataset.id;
      $('#personagens').close();
      if (Mestre.ativo()) {
        Mestre.sair();
        if (id === ficha.id) { render(); window.scrollTo(0, 0); toast(`${ficha.nome || 'Personagem'} aberto`, 'info'); return; }
      }
      if (id === ficha.id) return;
      const f = lerPersonagem(id);
      if (!f) return toast('Não encontrei esse personagem', 'erro');
      trocarPara(f);
      toast(`${f.nome || 'Personagem'} aberto`, 'info');
      return;
    }
    case 'novo-personagem': {
      if (Mestre.ativo()) Mestre.sair();
      salvarAgora(ficha);
      $('#personagens').close();
      trocarPara(adicionarPersonagem(fichaNova()));
      irPara('ficha');
      toast('Personagem novo criado', 'sucesso');
      return;
    }
    case 'duplicar-personagem': {
      salvarAgora(ficha);
      const f = lerPersonagem(alvo.dataset.id);
      if (!f) return;
      f.nome = `${f.nome || 'Sem nome'} (cópia)`;
      adicionarPersonagem(f);
      desenharPersonagens();
      destacar($$('#pers-lista li').at(-1));
      toast(`${f.nome} criado`, 'sucesso');
      return;
    }
    case 'excluir-personagem':
      return excluirDaLista(alvo.dataset.id);
    case 'escolher-foto':
      return $('#arquivo-foto')?.click();
    case 'ajustar-foto':
      try {
        await enquadrarFoto(ficha.historia.foto);
      } catch (e) {
        toast(`Não consegui abrir a foto: ${e.message}`, 'erro');
      }
      return;
    case 'remover-foto': {
      const ok = await confirmar({ titulo: 'Remover a foto do personagem?' });
      if (!ok) return;
      const antiga = ficha.historia.foto;
      ficha.historia.foto = '';
      salvarAgora(ficha);
      render();
      toast('Foto removida', 'sucesso', {
        acao: { texto: 'Desfazer', aoClicar: () => { ficha.historia.foto = antiga; salvarAgora(ficha); render(); } },
      });
      return;
    }
    case 'organizar': {
      const chave = alvo.dataset.chave;
      if (organizando.has(chave)) organizando.delete(chave);
      else organizando.add(chave);
      return render();
    }
    case 'mover': {
      const arr = lerCaminho(ficha, alvo.dataset.lista);
      const i = Number(alvo.dataset.i);
      const j = i + Number(alvo.dataset.dir);
      if (!Array.isArray(arr) || j < 0 || j >= arr.length) return;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      break;
    }
    case 'compartilhar':
      return abrirCompartilhar();
    case 'cp-copiar':
      return copiarLink();
    case 'cp-enviar':
      return enviarLink();
    case 'exportar':
      return exportarComAviso();
    case 'importar':
      return $('#arquivo-importar').click();
    case 'instalar':
      if (eventoInstalar) {
        eventoInstalar.prompt();
        await eventoInstalar.userChoice;
        eventoInstalar = null;
        alvo.hidden = true;
      }
      return;
    default:
      return;
  }
  salvarAgora(ficha);
  render();
}

async function aoEscolherArquivo(ev) {
  const arquivo = ev.target.files?.[0];
  if (!arquivo) return;
  try {
    const nova = await importarJSON(arquivo);
    salvarAgora(ficha);
    salvarAgora(nova);
    if ($('#personagens').open) $('#personagens').close();
    trocarPara(nova);
    irPara('ficha');
    toast(`Ficha${nova.nome ? ` de ${nova.nome}` : ''} importada como personagem novo`, 'sucesso');
  } catch (e) {
    toast(`Não consegui importar: ${e.message}`, 'erro');
  } finally {
    ev.target.value = '';
  }
}

// ---------- compartilhar por link ou QR code ----------

let linkAtual = '';

// No link, as magias da lista só levam o que mudou em relação aos dados do app; ao abrir, o resto volta.
const MARCA_NOTAS = '\u0001';

function compactarMagias(f) {
  const c = structuredClone(f);
  c.magia.lista = c.magia.lista.map((m) => {
    const s = m.srd && magiaPorId.get(m.srd);
    if (!s) return m;
    const x = { ...m };
    if (x.nome === s.nome) delete x.nome;
    if (x.nomeEn === s.en) delete x.nomeEn;
    if (x.nivel === s.nivel) delete x.nivel;
    if (!x.preparada) delete x.preparada;
    if (!x.oculta) delete x.oculta;
    if (!x.tags?.length) delete x.tags;
    const base = notasBaseMagia(s);
    if (x.notas === base) delete x.notas;
    else if (x.notas?.startsWith(base)) x.notas = MARCA_NOTAS + x.notas.slice(base.length);
    return x;
  });
  return c;
}

function expandirMagias(dados) {
  for (const m of dados?.magia?.lista || []) {
    const s = m.srd && magiaPorId.get(m.srd);
    if (!s) continue;
    m.nome ??= s.nome;
    m.nomeEn ??= s.en;
    m.nivel ??= s.nivel;
    m.preparada ??= false;
    const base = notasBaseMagia(s);
    if (m.notas == null) m.notas = base;
    else if (m.notas.startsWith(MARCA_NOTAS)) m.notas = base + m.notas.slice(1);
  }
  return dados;
}

async function gerarCompartilhamento() {
  const { criarLink, qrSVG } = await import('./compartilhar.js');
  linkAtual = await criarLink(compactarMagias(ficha), { diario: $('#cp-diario').checked });
  const svg = qrSVG(linkAtual);
  $('#cp-qr').innerHTML = svg
    ? `${svg}<p class="dica">Aponte a câmera do outro celular para o código.</p>`
    : '<p class="dica">Esta ficha é grande demais para caber num QR code. Use “Copiar link” ou “Enviar…”.' + ($('#cp-diario').checked ? ' Sem o diário ela pode caber.' : '') + '</p>';
}

async function abrirCompartilhar() {
  if (!('CompressionStream' in window)) {
    toast('Este navegador não consegue compartilhar por link. Use “Exportar ficha”.', 'erro');
    return;
  }
  $('#cp-qr').innerHTML = '<p class="dica">Gerando…</p>';
  $('#cp-enviar').hidden = !navigator.share;
  $('#compartilhar').showModal();
  try {
    await gerarCompartilhamento();
  } catch (e) {
    $('#cp-qr').innerHTML = `<p class="dica">Não consegui gerar o link: ${esc(e.message)}</p>`;
  }
}

async function copiarLink() {
  try {
    await navigator.clipboard.writeText(linkAtual);
    toast('Link copiado', 'sucesso');
  } catch {
    toast('Não consegui copiar. Use “Enviar…”.', 'erro');
  }
}

async function enviarLink() {
  try {
    await navigator.share({ title: `Ficha de ${ficha.nome || 'personagem'}`, url: linkAtual });
  } catch (e) {
    if (e.name !== 'AbortError') toast('Não consegui abrir o compartilhamento.', 'erro');
  }
}

/** Se o app foi aberto por um link de ficha, oferece importar como personagem novo. */
async function receberFichaDoLink() {
  if (!location.hash.startsWith('#ficha=')) return;
  const hash = location.hash;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const { lerLink } = await import('./compartilhar.js');
    const dados = expandirMagias(await lerLink(hash));
    const nome = String(dados?.nome || '').trim();
    if (Mestre.ativo()) {
      const noGrupo = await confirmar({
        titulo: `Adicionar ${nome || 'esta ficha'} ao grupo?`,
        texto: `O cartão de ${Mestre.nomeCampanha()} pega CA, PV, passivas e CD. Se já houver alguém com esse nome, os números dele são atualizados.`,
        botao: 'Adicionar ao grupo',
        perigo: false,
      });
      if (noGrupo) Mestre.adicionarFicha(await importarJSON(new Blob([JSON.stringify(dados)])));
      return;
    }
    const ok = await confirmar({
      titulo: `Importar a ficha${nome ? ` de ${nome}` : ''}?`,
      texto: 'Ela entra como um personagem novo neste aparelho, sem apagar nenhum.',
      botao: 'Importar',
      perigo: false,
    });
    if (!ok) return;
    const nova = await importarJSON(new Blob([JSON.stringify(dados)]));
    salvarAgora(ficha);
    salvarAgora(nova);
    trocarPara(nova);
    irPara('ficha');
    toast(`Ficha${nova.nome ? ` de ${nova.nome}` : ''} importada`, 'sucesso');
  } catch (e) {
    toast(`Não consegui abrir a ficha do link: ${e.message}`, 'erro', { duracao: 6000 });
  }
}

// ---------- rolagem de dados ----------

let rolagem = null; // { tipo: 'd20' | 'dano' | 'morte', titulo, bonus, uid, vezes, modo, nota }
const historicoRolagens = [];

/** Desvantagem automática por exaustão e condições. */
function desvantagemPadrao(r) {
  const cond = new Set(ficha.condicoes || []);
  const exaustao = Number(ficha.exaustao) || 0;
  const teste = r.categoria === 'teste';
  const ataque = r.categoria === 'ataque';
  const resist = r.categoria === 'resist';
  if (teste && exaustao >= 1) return `Exaustão ${exaustao}: desvantagem em testes de atributo.`;
  if ((ataque || resist) && exaustao >= 3) return `Exaustão ${exaustao}: desvantagem em ataques e resistências.`;
  if ((ataque || teste) && cond.has('envenenado')) return 'Envenenado: desvantagem em ataques e testes de atributo.';
  if (ataque && (cond.has('cego') || cond.has('caido') || cond.has('contido'))) return 'Sua condição dá desvantagem nos ataques.';
  if (resist && r.atr === 'des' && cond.has('contido')) return 'Contido: desvantagem em resistências de Destreza.';
  return '';
}

function abrirRolagem(r) {
  rolagem = { modo: 'normal', vezes: 1, ...r };
  if (rolagem.tipo === 'd20' && !r.modo) {
    const motivo = r.compUid ? '' : desvantagemPadrao(rolagem);
    const van = vantagemPorEfeito(rolagem);
    if (motivo && van) rolagem.motivo = `${motivo} ${van.texto} Vantagem e desvantagem se anulam.`;
    else if (motivo) { rolagem.modo = 'des'; rolagem.motivo = motivo; }
    else if (van) { rolagem.modo = 'van'; rolagem.motivo = van.texto; rolagem.vantEf = van.uid; }
  }
  rolagem.extras = extrasDaRolagem(rolagem);
  rolagem.extrasOff = new Set();
  rolagem.consumido = false;
  $('#rl-titulo').textContent = rolagem.titulo;
  rolarAgora();
  const dlg = $('#rolagem');
  if (!dlg.open) dlg.showModal();
}

function rolarAgora() {
  const r = rolagem;
  const totais = [];
  const linhas = [];
  let nota = r.motivo || '';
  r.naturais = [];
  if (r.tipo === 'dano' || r.tipo === 'livre') {
    // Usa o texto do dano (já com a escala e o valor que a pessoa digitou por cima, se houver).
    let texto = r.expr != null ? String(r.expr) : String(get('dano', r.uid));
    let vezes = 1;
    const mv = texto.match(/^(\d+)×\s*/);
    if (mv) { vezes = Number(mv[1]); texto = texto.slice(mv[0].length); }
    let soma = 0;
    for (let k = 0; k < vezes; k++) {
      const res = rolarExpressao(texto, r.modo === 'critico', r.tipo === 'dano' && r.uid && usaArmasGrandes(ataquePorUid(r.uid)));
      const ex = rolarExtras(r, r.modo === 'critico');
      const total = Math.max(0, res.total + ex.total);
      soma += total;
      linhas.push(`${vezes > 1 ? `Raio ${k + 1}: ` : ''}${res.detalhe}${ex.texto} = ${total}`);
      if (vezes > 1) totais.push(total);
    }
    if (vezes > 1) linhas.push(`Se todos acertarem: ${soma}`);
    else totais.push(soma);
    const tipo = texto.replace(/[\d+\-−dD×\s]+/g, ' ').trim();
    if (r.tipo === 'livre') nota = '';
    else if (tipo) nota = `Dano ${tipo}${r.modo === 'critico' ? ', crítico (dados dobrados)' : ''}.`;
    else if (r.modo === 'critico') nota = 'Crítico: dados dobrados.';
  } else if (r.tipo === 'morte') {
    totais.push(r.resultado);
    linhas.push(`d20 [${r.resultado}]`);
    nota = r.texto;
  } else {
    for (let k = 0; k < r.vezes; k++) {
      const a = dado(20);
      const b = dado(20);
      const usa = r.modo === 'van' ? Math.max(a, b) : r.modo === 'des' ? Math.min(a, b) : a;
      r.naturais.push(usa);
      const ex = rolarExtras(r, false);
      totais.push(usa + r.bonus + ex.total);
      const sinal = r.bonus < 0 ? `− ${-r.bonus}` : `+ ${r.bonus}`;
      linhas.push(`${r.vezes > 1 ? `Raio ${k + 1}: ` : ''}${r.modo === 'normal' ? `d20 [${a}]` : `2d20 [${a}, ${b}] → ${usa}`} ${sinal}${ex.texto} = ${usa + r.bonus + ex.total}`);
    }
    if (r.naturais.includes(20)) nota = r.categoria === 'ataque' ? 'Acerto crítico! O dano rola com os dados dobrados.' : '20 natural!';
    else if (r.naturais.includes(1) && r.vezes === 1) nota = r.categoria === 'ataque' ? 'Falha crítica: o ataque erra.' : '1 natural.';
    if (r.motivo && !nota.includes(r.motivo)) nota = [r.motivo, nota].filter(Boolean).join(' ');
  }

  const classeNat = (k) => (r.tipo !== 'dano' && r.tipo !== 'morte' ? (r.naturais[k] === 20 ? 'nat20' : r.naturais[k] === 1 ? 'nat1' : '') : '');
  animarDados(totais, totais.map((_, k) => classeNat(k)), r);
  $('#rl-detalhe').innerHTML = linhas.map(esc).join('<br>');
  $('#rl-nota').textContent = nota;
  $('#rl-nota').hidden = !nota;

  const modos = r.tipo === 'd20'
    ? [['des', 'Desvantagem'], ['normal', 'Normal'], ['van', 'Vantagem']]
    : r.tipo === 'dano' ? [['normal', 'Normal'], ['critico', 'Crítico']] : [];
  $('#rl-modos').innerHTML = modos.map(([id, nome]) =>
    `<button type="button" class="tag todas" data-acao="rl-modo" data-modo="${id}" aria-pressed="${r.modo === id}">${nome}</button>`).join('');
  $('#rl-extras').innerHTML = (r.extras || []).map((x) =>
    `<button type="button" class="tag todas" data-acao="rl-extra" data-uid="${x.uid}" aria-pressed="${!r.extrasOff.has(x.uid)}">${esc(sinalExpr(x.expr))} ${esc(x.nome)}</button>`).join('');
  $('#rl-extras').hidden = !(r.extras || []).length;
  consumirUmaVez(r);
  $('#rl-de-novo').hidden = r.tipo === 'morte';
  $('#rl-dano').hidden = !(r.tipo === 'd20' && (r.uid || r.danoExpr));
  $('#rl-dano').innerHTML = `${ic('dado')} ${r.naturais.includes(20) ? 'Dano crítico' : 'Dano'}`;

  historicoRolagens.unshift({ titulo: r.titulo, texto: totais.join(' · ') + (r.modo === 'van' ? ' (vantagem)' : r.modo === 'des' ? ' (desvantagem)' : r.modo === 'critico' ? ' (crítico)' : '') });
  historicoRolagens.length = Math.min(historicoRolagens.length, 12);
  $('#rl-historico').innerHTML = historicoRolagens.slice(1).map((h) => `<li><span>${esc(h.titulo)}</span><b>${esc(h.texto)}</b></li>`).join('')
    || '<li class="vazio">As rolagens anteriores aparecem aqui.</li>';
}

// ---------- dados animados e vibração ----------

let animacaoDados = 0;

/** Mostra os resultados com dados girando, números trocando e uma vibração curta. */
function animarDados(totais, classes, r) {
  const caixa = $('#rl-total');
  const resultado = caixa.closest('.rl-resultado');
  const forma = r.tipo === 'dano' ? 'dano' : 'd20';
  const pequeno = totais.length > 2 ? ' pequeno' : '';
  caixa.innerHTML = totais.map((t, k) => `<b class="dado-anim ${forma}${pequeno} ${classes[k]}"><span>${t}</span></b>`).join('');
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nat20 = classes.includes('nat20');
  const nat1 = classes.includes('nat1');
  const id = ++animacaoDados;
  const final = () => {
    resultado.classList.remove('rolando');
    caixa.classList.add('pousou');
    if (nat20) vibrar([40, 60, 40, 60, 160]);
    else if (nat1) vibrar(300);
    else vibrar(25);
  };
  caixa.classList.remove('pousou');
  if (!prefDados().anim || reduzir) return final();

  resultado.classList.add('rolando');
  const numeros = $$('.dado-anim span', caixa);
  const teto = (t) => (r.tipo === 'dano' ? Math.max(4, Math.round(t * 1.6)) : 20 + Math.max(0, r.bonus || 0));
  const inicio = performance.now();
  const duracao = 650;
  let ultimoTique = 0;
  vibrar([12, 50, 12, 50, 12]);
  const passo = (agora) => {
    if (id !== animacaoDados) return;
    const fim = agora - inicio >= duracao;
    // Os números trocam rápido no começo e vão desacelerando.
    if (!fim && agora - ultimoTique > 40 + ((agora - inicio) / duracao) * 90) {
      ultimoTique = agora;
      numeros.forEach((n, k) => { n.textContent = String(1 + Math.floor(Math.random() * teto(totais[k]))); });
    }
    if (fim) {
      numeros.forEach((n, k) => { n.textContent = String(totais[k]); });
      return final();
    }
    requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

// ---------- bandeja de dados livre ----------

const FACES = [4, 6, 8, 10, 12, 20, 100];
let bandeja = { dados: {}, mod: 0 };

function textoBandeja() {
  const partes = FACES.filter((f) => bandeja.dados[f]).map((f) => `${bandeja.dados[f]}d${f}`);
  if (bandeja.mod) partes.push(String(Math.abs(bandeja.mod)));
  let t = partes.join('+');
  if (bandeja.mod < 0) t = t.replace(/\+(\d+)$/, '-$1');
  return t;
}

function desenharBandeja() {
  $('#dd-dados').innerHTML = FACES.map((f) => `
    <button type="button" class="dd-dado ${f === 20 ? 'd20' : ''}" data-acao="dd-add" data-f="${f}">
      <b>d${f}</b>${bandeja.dados[f] ? `<span class="dd-qtd">${bandeja.dados[f]}</span>` : ''}
    </button>`).join('');
  $('#dd-expr').value = textoBandeja();
}

function abrirDados() {
  desenharBandeja();
  $('#dados').showModal();
}

function rolarBandeja() {
  const expr = $('#dd-expr').value.trim() || 'd20';
  if (!/\d*d\d+/i.test(expr) && !/^\s*[+-]?\d+/.test(expr)) {
    toast('Escreva algo como 2d6+3.', 'aviso');
    return;
  }
  $('#dados').close();
  abrirRolagem({ tipo: 'livre', titulo: `Rolagem: ${expr}`, expr, modo: 'normal' });
}

/** Teste contra a morte: rola e já marca na ficha. */
function rolarMorte() {
  const n = dado(20);
  const m = ficha.morte;
  let texto;
  if (n === 20) {
    const antes = Number(ficha.pv.atual) || 0;
    ficha.pv.atual = Math.max(1, antes);
    ajustarQueda(antes);
    texto = '20 natural! Você recupera 1 PV e acorda (ainda caído).';
  } else if (n === 1) {
    m.falhas = Math.min(3, m.falhas + 2);
    texto = '1 natural: contam duas falhas.';
  } else if (n >= 10) {
    m.sucessos = Math.min(3, m.sucessos + 1);
    texto = m.sucessos >= 3 ? 'Sucesso. Três sucessos: você está estável.' : `Sucesso (${m.sucessos} de 3).`;
  } else {
    m.falhas = Math.min(3, m.falhas + 1);
    texto = `Falha (${m.falhas} de 3).`;
  }
  if (n !== 20 && m.falhas >= 3) texto += ' Três falhas: o personagem morreu.';
  if (n === 20) vibrar([40, 60, 40, 60, 160]);
  salvarAgora(ficha);
  render();
  abrirRolagem({ tipo: 'morte', titulo: 'Teste contra a morte', resultado: n, texto });
}

function rolarTeste(tipo, arg) {
  const atr = ATRIBUTOS.find((a) => a.id === arg);
  if (tipo === 'pericia') {
    const p = PERICIAS.find((x) => x.id === arg);
    return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: `${p?.nome || 'Perícia'} (${nomeAtr(p?.atr)})`, bonus: get('pericia', arg) });
  }
  if (tipo === 'resist') return abrirRolagem({ tipo: 'd20', categoria: 'resist', atr: arg, titulo: `Resistência de ${atr?.nome || ''}`, bonus: get('resist', arg) });
  if (tipo === 'iniciativa') return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: 'Iniciativa', bonus: get('iniciativa') });
  return abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: `Teste de ${atr?.nome || ''}`, bonus: get('mod', arg) });
}

// Ataques prontos, janela de escolher opção e descrição das magias: js/magias/ e js/abas/escolhas.js.


// ---------- busca na ficha inteira ----------

const CHAVE_BUSCAS = 'ficha-dnd:buscas';
const GRUPOS_BUSCA = ['Ficha', 'Características', 'Magias', 'Combate', 'Itens', 'Diário', 'História', 'Companheiros', 'Guia rápido', 'Magias que você pode aprender'];
let buscaAberta = { termo: '', mais: new Set() };

/** Tira acentos e maiúsculas sem mudar o tamanho do texto (para destacar no lugar certo). */
const semAcento = (t) => [...String(t ?? '')].map((c) => (c.normalize('NFD')[0] || c).toLowerCase());
const textoPuro = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s+/g, ' ').trim(); };

/**
 * Tudo o que dá para procurar no personagem aberto. Cada entrada:
 * { grupo, titulo, campos: [[seletor, texto]], aba, depois? } — o seletor diz aonde ir quando o texto bate ali.
 */
function indiceBusca() {
  const L = [];
  const add = (grupo, titulo, aba, campos, extra = {}) => L.push({ grupo, titulo: String(titulo || ''), aba, campos: campos.filter(([, t]) => String(t ?? '').trim()), ...extra });
  const c = (caminho) => `[data-campo="${caminho}"]`;

  for (const a of ATRIBUTOS) add('Ficha', `Resistência de ${a.nome}`, 'ficha', [[`[data-tipo="resist"][data-arg="${a.id}"]`, comSinal(get('resist', a.id))]]);
  for (const p of PERICIAS) add('Ficha', p.nome, 'pericias', [[`.linha-pericia[data-id="${p.id}"]`, `${comSinal(get('pericia', p.id))} ${nomeAtr(p.atr)}`]]);
  add('Ficha', 'Outras proficiências e idiomas', 'ficha', [[c('proficiencias'), ficha.proficiencias]]);

  const r = racaPorId(ficha.racaId);
  if (r) for (const t of r.tracos) { const k = chaveCarac('raca', r.id, t); add('Características', t, 'caracteristicas', [[`details[data-chave="${CSS.escape(`carac-${k}`)}"]`, ficha.notasCarac[k] || r.nome]]); }
  for (const cl of ficha.classes) {
    const sub = subclasseDe(cl);
    for (const [, nome, ehSub] of listaCaracteristicas(cl)) {
      const k = chaveCarac(ehSub ? 'sub' : 'classe', cl.classe, ehSub ? sub.id : '', nome);
      add('Características', nome, 'caracteristicas', [[`details[data-chave="${CSS.escape(`carac-${k}`)}"]`, ficha.notasCarac[k] || nomeClasse(cl)]]);
    }
  }
  ficha.caracteristicas.forEach((x, i) => add('Características', x.nome || 'Característica', 'caracteristicas', [[c(`caracteristicas.${i}.nome`), x.nome], [c(`caracteristicas.${i}.descricao`), x.descricao]]));

  ficha.magia.lista.forEach((m, i) => {
    if (!(m.nome || '').trim()) return;
    const sv = srdDaMagia(m);
    const desc = sv && descricoesSRD?.[sv.id];
    add('Magias', m.nome, 'magias', [[c(`magia.lista.${i}.nome`), m.nome], [c(`magia.lista.${i}.notas`), m.notas], [c(`magia.lista.${i}.nome`), desc ? textoPuro(textoRico([...desc.d, ...(desc.h || [])])) : '']],
      { depois: () => abrirInfoMagia(sv, m) });
  });

  ficha.ataques.forEach((a, i) => add('Combate', a.nome || 'Ataque', 'combate', [[c(`ataques.${i}.nome`), `${a.nome} ${get('dano', a.uid)}`], [c(`ataques.${i}.descricao`), a.descricao]]));
  ficha.recursos.forEach((x, i) => add('Combate', x.nome || 'Recurso', 'combate', [[c(`recursos.${i}.nome`), x.nome], [c(`recursos.${i}.descricao`), x.descricao]]));
  for (const ef of ficha.efeitos || []) add('Combate', `Efeito: ${ef.nome}`, 'combate', [['.efeitos-cartao', resumoEfeito(catEfeito(ef)).join(', ') || ef.nome]]);
  ficha.inventario.forEach((it, i) => add('Itens', it.nome || 'Item', 'itens', [[c(`inventario.${i}.nome`), it.nome], [c(`inventario.${i}.descricao`), it.descricao]]));

  const d = ficha.diario;
  add('Diário', 'Campanha', 'diario', [[c('diario.campanha'), d.campanha], [c('diario.mestre'), d.mestre]]);
  add('Diário', 'Anotações gerais', 'diario', [[c('notas'), ficha.notas]]);
  d.sessoes.forEach((x, i) => add('Diário', x.titulo || `Sessão ${dataCurta(x.data) || i + 1}`, 'diario', [[c(`diario.sessoes.${i}.titulo`), x.titulo], [c(`diario.sessoes.${i}.resumo`), x.resumo], [c(`diario.sessoes.${i}.loot`), x.loot]]));
  d.missoes.forEach((x, i) => add('Diário', x.titulo || 'Missão', 'diario', [[c(`diario.missoes.${i}.titulo`), x.titulo], [c(`diario.missoes.${i}.quem`), x.quem], [c(`diario.missoes.${i}.notas`), x.notas]]));
  d.npcs.forEach((x, i) => add('Diário', x.nome || 'NPC', 'diario', [[c(`diario.npcs.${i}.nome`), x.nome], [c(`diario.npcs.${i}.papel`), x.papel], [c(`diario.npcs.${i}.local`), x.local], [c(`diario.npcs.${i}.notas`), x.notas]]));

  const h = ficha.historia;
  for (const [k, rot] of [['aparencia', 'Aparência'], ['personalidade', 'Traços de personalidade'], ['ideais', 'Ideais'], ['vinculos', 'Vínculos'], ['defeitos', 'Defeitos'], ['historia', 'História do personagem'], ['aliados', 'Aliados e organizações'], ['tesouros', 'Tesouros']]) {
    add('História', rot, 'historia', [[c(`historia.${k}`), h[k]]]);
  }
  add('História', 'Antecedente e alinhamento', 'ficha', [[c('antecedente'), ficha.antecedente], [c('alinhamento'), ficha.alinhamento]]);

  ficha.companheiros.forEach((x, i) => add('Companheiros', x.nome || 'Companheiro', 'companheiros', [[c(`companheiros.${i}.nome`), `${x.nome} ${x.acoes.map((a) => a.n).join(' ')}`], [c(`companheiros.${i}.notas`), x.notas]]));

  for (const [id, titulo, html] of SECOES_GUIA) add('Guia rápido', titulo, 'guia', [[`details[data-chave="guia-${id}"]`, textoPuro(html)]]);

  const minhas = new Set(ficha.magia.lista.map((m) => m.srd).filter(Boolean));
  for (const sv of MAGIAS) {
    if (minhas.has(sv.id)) continue;
    const desc = descricoesSRD?.[sv.id];
    add('Magias que você pode aprender', sv.nome, '', [['', `${sv.nivel ? `${sv.nivel}º nível` : 'Truque'} ${sv.escola} ${desc ? textoPuro(textoRico(desc.d)) : ''}`]], { depois: () => abrirInfoMagia(sv, null), alt: [sv.en, ...(Array.isArray(sv.alt) ? sv.alt : [sv.alt])].filter(Boolean).join(' ') });
  }
  return L;
}

/** Procura todos os termos; título vale mais que o texto. Devolve os resultados com o trecho para mostrar. */
function procurar(termo) {
  const termos = semAcento(termo.trim()).join('').split(/\s+/).filter((t) => t.length > 0);
  if (!termos.length) return [];
  const res = [];
  for (const e of indiceBusca()) {
    const tit = semAcento(`${e.titulo} ${e.alt || ''}`).join('');
    const textos = e.campos.map(([, t]) => semAcento(t).join(''));
    const tudo = `${tit} ${textos.join(' ')}`;
    if (!termos.every((t) => tudo.includes(t))) continue;
    let pontos = termos.filter((t) => tit.includes(t)).length * 10;
    if (tit.startsWith(termos[0])) pontos += 5;
    const k = textos.findIndex((t) => termos.some((x) => t.includes(x)));
    res.push({ e, pontos, campo: k >= 0 ? k : 0, trecho: k >= 0 ? trechoBusca(e.campos[k][1], termos) : '' });
  }
  return res.sort((a, b) => b.pontos - a.pontos);
}

/** Até ~110 caracteres em volta do primeiro termo achado, com os termos marcados. */
function trechoBusca(texto, termos) {
  const chars = [...String(texto).replace(/\s+/g, ' ')];
  const norm = semAcento(chars.join(''));
  const n = norm.join('');
  const pos = Math.min(...termos.map((t) => { const p = n.indexOf(t); return p < 0 ? Infinity : p; }));
  if (!Number.isFinite(pos)) return esc(chars.slice(0, 110).join(''));
  const ini = Math.max(0, pos - 40);
  const fim = Math.min(chars.length, ini + 110);
  const marcado = new Array(chars.length).fill(false);
  for (const t of termos) {
    let p = n.indexOf(t);
    while (p >= 0) { for (let j = p; j < p + t.length; j++) marcado[j] = true; p = n.indexOf(t, p + t.length); }
  }
  let html = ini > 0 ? '…' : '';
  let dentro = false;
  for (let j = ini; j < fim; j++) {
    if (marcado[j] && !dentro) { html += '<mark>'; dentro = true; }
    if (!marcado[j] && dentro) { html += '</mark>'; dentro = false; }
    html += esc(chars[j]);
  }
  if (dentro) html += '</mark>';
  return html + (fim < chars.length ? '…' : '');
}

let resultadosBusca = [];
function desenharBusca() {
  const termo = buscaAberta.termo;
  const caixa = $('#bs-resultados');
  if (!termo.trim()) {
    const recentes = (() => { try { return JSON.parse(localStorage.getItem(CHAVE_BUSCAS)) || []; } catch { return []; } })();
    caixa.innerHTML = recentes.length
      ? `<p class="dica">Buscas recentes</p><div class="tags">${recentes.map((t) => `<button type="button" class="tag todas" data-acao="bs-recente" data-termo="${esc(t)}">${esc(t)}</button>`).join('')}</div>`
      : '<p class="dica">Procure em tudo o que está no personagem: perícias, magias, itens, diário, NPCs, história e suas anotações. Sem acento também acha.</p>';
    return;
  }
  resultadosBusca = procurar(termo);
  if (!resultadosBusca.length) {
    caixa.innerHTML = `<p class="dica">Nada com “${esc(termo)}” neste personagem.</p>`;
    return;
  }
  caixa.innerHTML = GRUPOS_BUSCA.map((g) => {
    const doGrupo = resultadosBusca.map((r, k) => ({ r, k })).filter(({ r }) => r.e.grupo === g);
    if (!doGrupo.length) return '';
    const todos = buscaAberta.mais.has(g);
    const mostra = todos ? doGrupo : doGrupo.slice(0, 5);
    return `
      <section class="bs-grupo ${g === 'Magias que você pode aprender' ? 'bs-fora' : ''}">
        <h3>${esc(g)} <small>${doGrupo.length}</small></h3>
        <ul>${mostra.map(({ r, k }) => `
          <li><button type="button" class="bs-item" data-acao="bs-ir" data-k="${k}">
            <b>${trechoBusca(r.e.titulo, semAcento(termo).join('').split(/\s+/).filter(Boolean))}</b>
            ${r.trecho && semAcento(r.e.campos[r.campo]?.[1]).join('') !== semAcento(r.e.titulo).join('') ? `<span>${r.trecho}</span>` : ''}
          </button></li>`).join('')}</ul>
        ${doGrupo.length > 5 && !todos ? `<button type="button" class="link" data-acao="bs-mais" data-g="${esc(g)}">Ver mais ${doGrupo.length - 5}</button>` : ''}
      </section>`;
  }).join('');
}

async function abrirBusca() {
  const dlg = $('#busca');
  buscaAberta = { termo: '', mais: new Set() };
  $('#bs-texto').value = '';
  desenharBusca();
  ajustarBuscaAoTeclado();
  if (!dlg.open) dlg.showModal();
  // No iPhone, focar durante a animação de entrada faz o Safari rolar a tela para o lugar
  // onde o campo estava no meio do caminho, e a busca some. Foca só depois que ela parou.
  setTimeout(() => { if (dlg.open) $('#bs-texto').focus({ preventScroll: true }); }, 300);
  if (!descricoesSRD) {
    try {
      await carregarDescricoes();
      if (buscaAberta.termo) desenharBusca();
    } catch { /* sem as descrições, procura só nos nomes */ }
  }
}

/** A busca fica logo acima do teclado e encolhe para a parte da tela que ele deixa livre. */
function ajustarBuscaAoTeclado() {
  const vv = window.visualViewport;
  const dlg = $('#busca');
  if (!vv || !dlg) return;
  dlg.style.setProperty('--vv-altura', `${Math.round(vv.height)}px`);
  // Parte de baixo da tela coberta pelo teclado (no iPhone a página não encolhe sozinha).
  dlg.style.setProperty('--vv-baixo', `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`);
}
window.visualViewport?.addEventListener('resize', ajustarBuscaAoTeclado);
window.visualViewport?.addEventListener('scroll', ajustarBuscaAoTeclado);

function guardarBusca(termo) {
  try {
    const lista = [termo, ...(JSON.parse(localStorage.getItem(CHAVE_BUSCAS)) || []).filter((t) => t !== termo)].slice(0, 5);
    localStorage.setItem(CHAVE_BUSCAS, JSON.stringify(lista));
  } catch { /* sem espaço */ }
}

/** Vai até o resultado: troca de aba, abre a caixa onde ele está, rola até lá e pisca. */
function irParaResultado(r) {
  guardarBusca(buscaAberta.termo.trim());
  const dlg = $('#busca');
  // Espera a folha fechar de vez: com ela aberta a página não rola.
  if (dlg.open) { dlg.addEventListener('close', () => irParaResultado2(r), { once: true }); dlg.close(); return; }
  irParaResultado2(r);
}
function irParaResultado2(r) {
  const { e } = r;
  if (!e.aba) return e.depois?.();
  irPara(e.aba);
  const sel = e.campos[r.campo]?.[0] || e.campos[0]?.[0];
  const el = sel && $(sel, $('#conteudo'));
  if (el) {
    const cartao = el.closest('section.recolhido');
    if (cartao) alternarCartao(cartao, true);
    for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    if (el.tagName === 'DETAILS') el.open = true;
    if (el.tagName === 'TEXTAREA') ajustarAltura(el);
    // Depois do fechamento da folha e da troca de aba, que voltam a página para o topo.
    setTimeout(() => {
      el.scrollIntoView({ block: 'center' });
      destacar(el.closest('li, .carac, .cartao') || el, 'anim-busca');
    }, 80);
  }
  if (e.depois) setTimeout(e.depois, el ? 450 : 0);
}

// ---------- modo mesa: o essencial da sessão numa tela ----------


function abaMesa() {
  const pv = ficha.pv;
  const pct = pv.max > 0 ? Math.max(0, Math.min(100, Math.round((pv.atual / pv.max) * 100))) : 0;
  const estadoPV = pv.atual <= 0 ? 'critico' : pct <= 25 ? 'critico' : pct <= 50 ? 'baixo' : '';

  const conjuradoras = ficha.classes.filter((c) => c.conj !== 'nenhuma');
  // Classes com a mesma CD e o mesmo ataque mágico aparecem juntas, sem repetir os números.
  const gruposConj = [];
  for (const c of conjuradoras) {
    const chave = `${get('cdMagia', c.uid)}|${get('ataqueMagia', c.uid)}`;
    const g = gruposConj.find((x) => x.chave === chave);
    if (g) g.classes.push(c); else gruposConj.push({ chave, classes: [c] });
  }
  const cds = gruposConj.map(({ classes }) => {
    const c = classes[0];
    const nomes = gruposConj.length > 1 ? ` ${esc(classes.map(nomeClasse).join(' e '))}` : ' de magia';
    return `
    <div class="mesa-num"><b data-calc="cdMagia:${c.uid}"></b><small>CD${nomes}</small></div>
    <div class="mesa-num"><b data-calc="ataqueMagia:${c.uid}"></b><small>Ataque mágico${gruposConj.length > 1 ? nomes : ''}</small></div>`;
  }).join('');

  const ativas = CONDICOES.filter((c) => ficha.condicoes.includes(c.id));
  const estado = [
    ficha.concentracao ? `<span class="tag todas mesa-conc">Concentrado: ${esc(ficha.concentracao)} <button class="link" data-acao="fim-concentracao" aria-label="Encerrar concentração">✕</button></span>` : '',
    ...ativas.map((c) => `<button class="tag todas" data-acao="regra-condicao" data-id="${c.id}" title="${esc(c.efeito)}">${esc(c.nome)}</button>`),
    ficha.exaustao ? `<span class="tag todas">Exaustão ${ficha.exaustao}</span>` : '',
  ].filter(Boolean).join('');

  // Espaços de magia e de pacto
  const linhasEspacos = Array.from({ length: 9 }, (_, i) => ({ total: calc.espaco(i), i })).filter((e) => e.total > 0)
    .map(({ total, i }) => {
      const usados = Math.min(ficha.magia.espacos[i].usados, total);
      return `<li><span class="nivel">${i + 1}º</span><span class="pips">${pipsEspacos(total, usados, 'espaco', `data-nivel="${i}"`, `Espaço de ${i + 1}º nível`)}</span><span class="restam">${total - usados}</span></li>`;
    });
  const pacto = calc.pacto();
  if (pacto.total > 0) {
    const usados = Math.min(ficha.magia.pactoUsados, pacto.total);
    linhasEspacos.push(`<li><span class="nivel">P${pacto.circulo || ''}</span><span class="pips">${pipsEspacos(pacto.total, usados, 'pacto', '', 'Espaço de pacto')}</span><span class="restam">${pacto.total - usados}</span></li>`);
  }

  const recursos = ficha.recursos.map((r, i) => `
    <li class="mesa-recurso"><span>${esc(r.nome || 'Recurso')}</span>${controleRecurso(r, i)}</li>`).join('');

  const ataques = ficha.ataques.map((a) => `
    <li class="mesa-ataque">
      <div class="mesa-ataque-nome"><b>${esc(a.nome || 'Ataque')}</b>
        <small>${a.modo === 'resist' ? `CD <span data-calc="cdAtaque:${a.uid}"></span> ${esc(nomeAtr(a.resistAtr))}` : a.modo === 'auto' ? 'Acerta sempre' : `<span data-calc="acerto:${a.uid}"></span>`} · <span data-calc="dano:${a.uid}"></span></small></div>
      <div class="mesa-ataque-botoes">
        ${a.modo === 'resist' || a.modo === 'auto' ? '' : `<button class="botao pequeno" data-acao="rolar-ataque" data-uid="${a.uid}">${ic('dado')} Ataque</button>`}
        <button class="botao pequeno" data-acao="rolar-dano" data-uid="${a.uid}">${ic('dado')} Dano</button>
      </div>
    </li>`).join('');

  const magias = ficha.magia.lista.map((m, i) => ({ m, i })).filter(({ m }) => {
    if (m.oculta) return false;
    return magiaPronta(m);
  }).sort((x, y) => Number(x.m.nivel) - Number(y.m.nivel));
  const ocultasProntas = ficha.magia.lista.filter((m) => m.oculta && (m.nome || '').trim() && magiaPronta(m)).length;
  let nivelAnt = null;
  const listaMagias = magias.map(({ m, i }) => {
    const cab = Number(m.nivel) !== nivelAnt ? `<li class="subtitulo"><span>${Number(m.nivel) === 0 ? 'Truques' : `${m.nivel}º`}</span></li>` : '';
    nivelAnt = Number(m.nivel);
    const s = MAGIAS.find((x) => x.id === m.srd);
    return `${cab}<li class="mesa-magia-item"><button class="mesa-magia" data-acao="info-magia" data-i="${i}">${esc(m.nome || 'Magia')}${s?.conc ? ' <small>C</small>' : ''}</button>${podeConjurar(m) ? `<button class="mesa-conjurar" data-acao="conjurar" data-i="${i}" aria-label="Conjurar ${esc(m.nome || 'magia')}">${ic('brilho')}</button>` : ''}</li>`;
  }).join('');

  return `
    ${secaoMorte()}
    ${avisoCaido()}
    <section class="cartao mesa-pv ${estadoPV}">
      <div class="mesa-pv-topo">
        <div class="pv-placar"><span class="pv-atual">${pv.atual}</span><span class="pv-max">/ ${pv.max}</span>
          ${pv.temp > 0 ? `<span class="pv-temp">+${pv.temp} temp.</span>` : ''}</div>
      </div>
      <div class="mesa-barra"><span style="width:${pct}%"></span></div>
      <div class="pv-acoes">
        <button class="botao perigo" data-acao="dano">− Dano</button>
        <input id="pv-qtd" type="number" inputmode="numeric" min="0" placeholder="1" aria-label="Quantidade">
        <button class="botao sucesso" data-acao="cura">+ Cura</button>
      </div>
    </section>

    <section class="cartao">
      <div class="mesa-nums">
        <div class="mesa-num ${caEfetiva() !== caBase() ? 'com-efeito' : ''}"><b>${caEfetiva()}</b><small>CA</small></div>
        <button class="mesa-num" data-acao="rolar" data-tipo="iniciativa"><b>${esc(formatar('iniciativa', get('iniciativa')))}</b><small>Iniciativa ${ic('dado')}</small></button>
        <div class="mesa-num ${deslocEfetivo() !== ficha.deslocamento ? 'com-efeito' : ''}"><b>${esc(deslocEfetivo())}</b><small>Deslocamento</small></div>
        <div class="mesa-num"><b data-calc="prof"></b><small>Proficiência</small></div>
        <div class="mesa-num"><b data-calc="passiva"></b><small>Percepção passiva</small></div>
        <div class="mesa-num"><b>${esc(ficha.inspiracao)}</b><small>Inspiração</small></div>
        ${cds}
      </div>
      ${chipsCA()}
      ${estado ? `<div class="tags mesa-estado">${estado}</div>` : ''}
    </section>

    ${cartaoEfeitos(true)}

    ${ataques ? `<section class="cartao"><h2>Ataques</h2><ul class="mesa-ataques">${ataques}</ul></section>` : ''}

    ${linhasEspacos.length ? `<section class="cartao"><h2>Espaços de magia</h2><ul class="lista-espacos">${linhasEspacos.join('')}</ul></section>` : ''}

    ${recursos ? `<section class="cartao"><h2>Recursos</h2><ul class="mesa-recursos">${recursos}</ul></section>` : ''}

    ${listaMagias || ocultasProntas ? `<section class="cartao"><h2>Magias prontas</h2>${listaMagias ? `<ul class="mesa-magias">${listaMagias}</ul><p class="dica abaixo">Toque no nome para ver a descrição e em ${ic('brilho')} para conjurar.</p>` : ''}${ocultasProntas ? `<p class="dica abaixo">${ocultasProntas} magia${ocultasProntas > 1 ? 's estão ocultas' : ' está oculta'} na aba Magias e não aparece${ocultasProntas > 1 ? 'm' : ''} aqui. <button class="link" data-acao="mostrar-ocultas">Mostrar todas</button></p>` : ''}</section>` : ''}

    <section class="cartao">
      <div class="botoes">
        <button class="botao" data-acao="descanso-curto">Descanso curto</button>
        <button class="botao destaque" data-acao="descanso-longo">Descanso longo</button>
      </div>
    </section>`;
}

// ---------- assistente para subir de nível ----------

let subida = null; // { uid, modo: 'media' | 'rolar' | 'manual', rolado, manual }

/** Foto dos números que mudam com o nível, para comparar antes e depois. */
function fotoNivel(c) {
  return {
    prof: get('prof'),
    espacos: Array.from({ length: 9 }, (_, i) => calc.espaco(i)),
    pacto: calc.pacto(),
    truque: degrauTruque(),
    recursos: ficha.recursos.map((r) => maxRecurso(r)),
    grupos: Object.fromEntries(gruposDaClasse(c).map((g) => [g.id, g.qtd(Number(c.nivel) || 0, c)])),
    circulo: c.conj !== 'nenhuma' ? circuloMaximo(c) : 0,
  };
}

function nivelSubclasse(classe) {
  const lista = SUBCLASSES[classe];
  if (!lista?.length) return 0;
  return Math.min(...lista[0].caracteristicas.map(([n]) => n));
}

function dadoVidaFaces(c) {
  return Number(String(c.dv || 'd8').replace(/\D/g, '')) || 8;
}

/** PV extras por nível vindos da raça ou da subclasse. */
function pvExtraPorNivel(c) {
  const extras = [];
  if (ficha.racaId === 'anao-colina') extras.push(['Tenacidade Anã', 1]);
  if (c.classe === 'feiticeiro' && c.subclasse === 'draconica') extras.push(['Resiliência Dracônica', 1]);
  return extras;
}

function ganhoPV(c) {
  const faces = dadoVidaFaces(c);
  const con = get('mod', 'con');
  const extra = pvExtraPorNivel(c).reduce((s, [, v]) => s + v, 0);
  let base = null;
  if (subida.modo === 'media') base = Math.floor(faces / 2) + 1;
  else if (subida.modo === 'rolar') base = subida.rolado;
  else base = subida.manual === '' ? null : Math.floor(Number(subida.manual)) || 0;
  if (base === null) return null;
  return subida.modo === 'manual' ? Math.max(0, base) : Math.max(1, base + con + extra);
}

function abrirSubida(uid) {
  const c = classePorUid(uid) || ficha.classes[0];
  if (!c) return toast('Adicione uma classe primeiro.', 'aviso');
  subida = { uid: c.uid, modo: 'media', rolado: null, manual: '' };
  desenharSubida();
  $('#nivel').returnValue = '';
  $('#nivel').showModal();
}

function desenharSubida() {
  const c = classePorUid(subida.uid);
  const nivel = Number(c.nivel) || 0;
  const corpo = $('#nv-corpo');
  if (nivel >= 20) {
    corpo.innerHTML = `<p class="dica">${esc(nomeClasse(c))} já está no nível 20.</p>`;
    $('#nv-confirmar').disabled = true;
    return;
  }
  const antes = fotoNivel(c);
  c.nivel = nivel + 1;
  const depois = fotoNivel(c);
  const novas = listaCaracteristicas(c).filter(([n]) => n === nivel + 1);
  c.nivel = nivel;

  const novidades = [];
  if (depois.prof !== antes.prof) novidades.push(`Bônus de proficiência vai para <b>+${depois.prof}</b>.`);
  const sub = subclasseDe(c);
  const nSub = nivelSubclasse(c.classe);
  if (!sub && nSub && nivel + 1 >= nSub && c.subclasse !== 'outra') novidades.push(`Escolha sua subclasse (${esc(TERMO_SUBCLASSE[c.classe] || 'subclasse')}) no cartão da classe.`);
  if (depois.circulo > antes.circulo) novidades.push(`Agora conjura magias de <b>${depois.circulo}º nível</b>.`);
  const espacos = depois.espacos.map((v, i) => (v > antes.espacos[i] ? `${v - antes.espacos[i]} de ${i + 1}º` : '')).filter(Boolean);
  if (espacos.length) novidades.push(`Espaços de magia novos: ${espacos.join(', ')}.`);
  if (depois.pacto.total > antes.pacto.total) novidades.push(`Espaços de pacto: <b>${depois.pacto.total}</b>.`);
  if (depois.pacto.circulo > antes.pacto.circulo) novidades.push(`Espaços de pacto sobem para o <b>${depois.pacto.circulo}º círculo</b>.`);
  if (depois.truque > antes.truque) novidades.push('Seus truques de dano ganham mais um dado.');
  ficha.recursos.forEach((r, i) => {
    if (depois.recursos[i] !== antes.recursos[i]) novidades.push(`${esc(r.nome)}: ${antes.recursos[i]} → <b>${depois.recursos[i]}</b>.`);
  });
  for (const [id, q] of Object.entries(depois.grupos)) {
    const g = grupoPorId(id);
    const a = antes.grupos[id] || 0;
    if (q > a) novidades.push(`${esc(g.nome)}: ${q - a === 1 ? 'mais uma escolha' : `mais ${q - a} escolhas`} (aba Características).`);
  }
  if (CLASSES_SEM_PREPARO.has(c.classe) || ['mago'].includes(c.classe)) {
    if (depois.circulo || antes.circulo) novidades.push(c.classe === 'mago' ? 'Adicione duas magias novas ao grimório.' : 'Veja se aprende uma magia nova (tabela da classe).');
  }

  const faces = dadoVidaFaces(c);
  const con = get('mod', 'con');
  const extras = pvExtraPorNivel(c);
  const textoExtras = extras.map(([n, v]) => ` + ${v} (${n})`).join('');
  const ganho = ganhoPV(c);

  const opcoesClasse = ficha.classes.length > 1 ? `
    <div class="tags nv-classes">${ficha.classes.map((x) => `<button type="button" class="tag todas" data-acao="nv-classe" data-uid="${x.uid}" aria-pressed="${x.uid === c.uid}">${esc(nomeClasse(x))} ${esc(x.nivel)}</button>`).join('')}</div>` : '';

  corpo.innerHTML = `
    ${opcoesClasse}
    <p class="nv-titulo">${esc(nomeClasse(c))} <b>${nivel}</b> → <b>${nivel + 1}</b> <small>(nível total ${get('nivelTotal') + 1})</small></p>

    <h3>Pontos de vida</h3>
    <div class="tags nv-modos">
      <button type="button" class="tag todas" data-acao="nv-modo" data-modo="media" aria-pressed="${subida.modo === 'media'}">Média (${Math.floor(faces / 2) + 1})</button>
      <button type="button" class="tag todas" data-acao="nv-modo" data-modo="rolar" aria-pressed="${subida.modo === 'rolar'}">Rolar 1d${faces}</button>
      <button type="button" class="tag todas" data-acao="nv-modo" data-modo="manual" aria-pressed="${subida.modo === 'manual'}">Digitar</button>
    </div>
    ${subida.modo === 'rolar' ? `<button type="button" class="botao largo" data-acao="nv-rolar">${subida.rolado ? `${ic('dado')} Saiu ${subida.rolado}. Rolar de novo` : `${ic('dado')} Rolar 1d${faces}`}</button>` : ''}
    ${subida.modo === 'manual' ? `<label class="campo"><span>PV ganhos neste nível (total, já com CON)</span><input id="nv-manual" type="number" inputmode="numeric" min="0" value="${esc(subida.manual)}"></label>` : ''}
    <p class="nv-pv">${ganho === null ? 'Role ou digite os PV.' : subida.modo === 'manual'
      ? `+<b>${ganho}</b> PV → máximo <b>${ficha.pv.max + ganho}</b>`
      : `${subida.modo === 'media' ? Math.floor(faces / 2) + 1 : subida.rolado} ${con < 0 ? `− ${-con}` : `+ ${con}`} (CON)${textoExtras} = <b>+${ganho}</b> PV → máximo <b>${ficha.pv.max + ganho}</b>`}</p>

    <h3>O que você ganha</h3>
    ${novas.length ? `<ul class="lista-caracteristicas">${novas.map(([n, nome, ehSub]) => `<li class="${ehSub ? 'da-sub' : ''}"><small>${n}</small>${esc(nome)}</li>`).join('')}</ul>` : '<p class="dica">Nenhuma característica nova da classe neste nível.</p>'}
    ${novidades.length ? `<ul class="nv-novidades">${novidades.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}`;
  $('#nv-confirmar').disabled = ganho === null;
}

function confirmarSubida() {
  const c = classePorUid(subida.uid);
  const ganho = ganhoPV(c);
  if (ganho === null) return;
  const copia = structuredClone(ficha);
  c.nivel = (Number(c.nivel) || 0) + 1;
  ficha.pv.max = (Number(ficha.pv.max) || 0) + ganho;
  const pvAntesNivel = Number(ficha.pv.atual) || 0;
  ficha.pv.atual = pvAntesNivel + ganho;
  ajustarQueda(pvAntesNivel);
  salvarAgora(ficha);
  render();
  $('#nivel').close();
  toast(`${nomeClasse(c)} nível ${c.nivel}! +${ganho} PV`, 'sucesso', {
    acao: { texto: 'Desfazer', aoClicar: () => { definirFicha(copia); salvarAgora(ficha); render(); } },
  });
}

// ---------- início ----------

document.addEventListener('input', aoEditar);
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'arquivo-importar') return aoEscolherArquivo(ev);
  if (ev.target.id === 'arquivo-foto') return aoEscolherFoto(ev);
  if (ev.target.id === 'cp-diario') return gerarCompartilhamento();
  if (ev.target.id === 'pref-anim' || ev.target.id === 'pref-vibrar') {
    salvarPrefDados({ ...prefDados(), [ev.target.id === 'pref-anim' ? 'anim' : 'vibrar']: ev.target.checked });
    if (ev.target.id === 'pref-vibrar' && ev.target.checked) vibrar(30);
    return;
  }
  if (ev.target.id === 'tema-cor-livre') {
    window.FichaTema.salvar({ ...window.FichaTema.ler(), cor: ev.target.value });
    return render();
  }
  aoEditar(ev);
});
document.addEventListener('click', aoClicar);
window.addEventListener('ficha-erro', (ev) => toast(ev.detail, 'erro', { duracao: 6000 }));
document.addEventListener('keydown', (ev) => {
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('span[role="button"]')) {
    ev.preventDefault();
    ev.target.click();
  }
});
$('#editor').addEventListener('submit', (ev) => {
  ev.preventDefault();
  fecharEditor(ev.submitter?.value || 'salvar');
});
$('#editor').addEventListener('cancel', () => fecharEditor('cancelar'));
$('#seletor').addEventListener('close', () => render());
$('#descanso').addEventListener('submit', (ev) => {
  if (ev.submitter?.value === 'ok') concluirDescansoCurto();
});
$('#nivel').addEventListener('input', (ev) => {
  if (ev.target.id !== 'nv-manual') return;
  subida.manual = ev.target.value;
  const c = classePorUid(subida.uid);
  const g = ganhoPV(c);
  $('.nv-pv').innerHTML = g === null ? 'Role ou digite os PV.' : `+<b>${g}</b> PV → máximo <b>${ficha.pv.max + g}</b>`;
  $('#nv-confirmar').disabled = g === null;
});
$('#nivel').addEventListener('close', () => {
  if ($('#nivel').returnValue === 'ok') confirmarSubida();
});
let tempoBusca = 0;
document.addEventListener('keydown', (ev) => {
  if (ev.key !== '/' || ev.ctrlKey || ev.metaKey) return;
  const t = ev.target;
  if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || document.querySelector('dialog[open]')) return;
  ev.preventDefault();
  abrirBusca();
});
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'bs-texto') {
    buscaAberta.termo = ev.target.value;
    buscaAberta.mais.clear();
    clearTimeout(tempoBusca);
    tempoBusca = setTimeout(desenharBusca, 120);
  }
  if (ev.target.id === 'busca-npc') filtrarNPCs(ev.target.value);
  if (ev.target.tagName === 'TEXTAREA') ajustarAltura(ev.target);
});
// Texto colado com espaço duro (comum ao copiar de sites e notas) vira espaço normal.
document.addEventListener('paste', (ev) => {
  const el = ev.target;
  if (!(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement)) return;
  const t = ev.clipboardData?.getData('text/plain');
  if (!t || !/[\u00a0\u2007\u202f]/.test(t)) return;
  ev.preventDefault();
  document.execCommand('insertText', false, t.replace(/[\u00a0\u2007\u202f]/g, ' '));
});
// Ao abrir um <details>, as caixas de dentro ganham a altura certa.
document.addEventListener('toggle', (ev) => {
  if (ev.target.open) for (const t of $$('textarea', ev.target)) ajustarAltura(t);
}, true);
$('#es-busca').addEventListener('input', (ev) => buscarEscolha(ev.target.value));
$('#sel-busca').addEventListener('input', (ev) => buscarNoSeletor(ev.target.value));
$('#ed-valor').addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') {
    ev.preventDefault();
    fecharEditor('salvar');
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') salvarAgora(ficha);
});
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  eventoInstalar = e;
  const botao = $('#botao-instalar');
  if (botao) botao.hidden = false;
});

// iPhone: depois que o teclado fecha, o Safari às vezes deixa a tela deslocada e a barra inferior
// ganha um espaço extra embaixo. Rolar para a mesma posição força o Safari a recalcular a tela.
document.addEventListener('focusout', () => {
  setTimeout(() => {
    const el = document.activeElement;
    if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
    window.scrollTo(window.scrollX, window.scrollY);
  }, 100);
});

// ---------- atualização do app ----------
// O service worker busca os arquivos sempre na rede (sem o cache do navegador) quando há internet.
// Quando uma versão nova é instalada, aparece um aviso para recarregar.
function avisarNovaVersao() {
  if ($('#aviso-versao')) return;
  const aviso = document.createElement('button');
  aviso.id = 'aviso-versao';
  aviso.className = 'aviso-versao';
  aviso.textContent = 'Nova versão disponível. Toque para atualizar.';
  aviso.addEventListener('click', () => {
    salvarAgora(ficha);
    location.reload();
  });
  document.body.appendChild(aviso);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const tinhaControlador = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      // Procura atualização ao voltar para o app (no celular ele fica aberto em segundo plano).
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    })
    .catch((e) => console.warn('SW falhou', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (tinhaControlador) avisarNovaVersao();
  });
}
pedirArmazenamentoPersistente();
if (!ABAS[abaAtual] || !grupoDaAba(abaAtual)) definirAba('ficha');
// ---------- janelas (folhas) descem ao fechar ----------
// O navegador fecha o <dialog> na hora; aqui ele desce animado e só então fecha de verdade.
const fecharNativo = HTMLDialogElement.prototype.close;
const abrirNativo = HTMLDialogElement.prototype.showModal;
const DURACAO_FECHAR = 200;
HTMLDialogElement.prototype.close = function fecharAnimado(valor) {
  if (!this.open) return;
  const semAnimacao = !this.classList.contains('folha') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (semAnimacao) return fecharNativo.call(this, valor);
  if (this._fechando) return;
  this.classList.add('fechando');
  this._fechando = setTimeout(() => {
    this._fechando = null;
    this.classList.remove('fechando');
    fecharNativo.call(this, valor);
  }, DURACAO_FECHAR);
};
HTMLDialogElement.prototype.showModal = function abrirAnimado() {
  if (this._fechando) {
    // Reaberta enquanto descia: cancela o fechamento e sobe de novo.
    clearTimeout(this._fechando);
    this._fechando = null;
    this.classList.remove('fechando');
    return;
  }
  // Guarda onde a página estava: no iPhone o teclado de um campo da janela rola a página por baixo.
  if (!document.querySelector('dialog[open]')) rolagemAntesDaJanela = window.scrollY;
  return abrirNativo.call(this);
};
// Ao fechar a última janela, a página volta para onde estava antes de abrir.
let rolagemAntesDaJanela = null;
document.addEventListener('close', (ev) => {
  if (!(ev.target instanceof HTMLDialogElement) || rolagemAntesDaJanela === null) return;
  if (document.querySelector('dialog[open]')) return;
  const y = rolagemAntesDaJanela;
  rolagemAntesDaJanela = null;
  if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);
}, true);
// Botões de formulário method="dialog" e a tecla Esc também passam pela animação.
document.addEventListener('submit', (ev) => {
  const form = ev.target;
  const dlg = form.closest?.('dialog.folha');
  if (ev.defaultPrevented || !dlg || form.getAttribute('method') !== 'dialog') return;
  ev.preventDefault();
  dlg.close(ev.submitter?.value ?? '');
});
document.addEventListener('cancel', (ev) => {
  const dlg = ev.target;
  if (ev.defaultPrevented || !dlg.matches?.('dialog.folha')) return;
  ev.preventDefault();
  dlg.close('');
}, true);

// As sub-abas grudam logo abaixo do topo; a altura do topo muda com a área segura do aparelho.
const medirTopo = () => document.documentElement.style.setProperty('--topo-h', `${$('.topo').offsetHeight}px`);
window.addEventListener('resize', medirTopo);
medirTopo();

// No fim da página o botão de dados some, para não cobrir o último card.
// Os botões flutuantes saem do caminho: somem ao rolar para baixo e no fim da página,
// e voltam assim que a pessoa rola para cima.
let rolagemAnterior = window.scrollY;
let fabsEscondidos = false;
const fabNoFim = () => {
  const y = window.scrollY;
  const fim = window.innerHeight + y >= document.documentElement.scrollHeight - 48;
  const rola = document.documentElement.scrollHeight > window.innerHeight + 4;
  if (y > rolagemAnterior + 6 && y > 80) fabsEscondidos = true;
  else if (y < rolagemAnterior - 6 || y <= 80) fabsEscondidos = false;
  if (Math.abs(y - rolagemAnterior) > 6) rolagemAnterior = y;
  const esconder = (fim && rola) || fabsEscondidos;
  $('#chip-dados')?.classList.toggle('no-fim', esconder);
  $('#chip-busca')?.classList.toggle('no-fim', esconder);
  $('#chip-nota')?.classList.toggle('no-fim', esconder);
};
window.addEventListener('scroll', fabNoFim, { passive: true });
document.addEventListener('click', (ev) => {
  const bt = ev.target.closest('.ver-mais');
  const p = bt?.previousElementSibling;
  if (!p?.classList.contains('desc-ataque')) return;
  const abrir = !p.classList.contains('aberta');
  p.classList.toggle('aberta', abrir);
  bt.textContent = abrir ? 'ver menos' : 'ver mais';
  if (abrir) descAbertas.add(p.textContent); else descAbertas.delete(p.textContent);
});
// Anima o conteúdo de um <details> só quando a pessoa o abre.
document.addEventListener('click', (ev) => {
  const sum = ev.target.closest('summary');
  const d = sum?.parentElement;
  if (!d || d.tagName !== 'DETAILS' || d.open) return;
  d.classList.add('abrindo');
  setTimeout(() => d.classList.remove('abrindo'), 260);
}, true);
window.addEventListener('resize', fabNoFim);
new MutationObserver(fabNoFim).observe($('main') || document.body, { childList: true, subtree: true });
$('#nt-salvar').addEventListener('click', salvarNota);
$('#nt-texto').addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); salvarNota(); } });
Mestre.iniciar({ render, abrirPersonagens, abrirRegraCondicao, resumirFicha: resumoParaMestre, listarFichas: listarPersonagens, baixarArquivo });
render();
setTimeout(lembrarBackup, 1500);
receberFichaDoLink();
window.addEventListener('hashchange', receberFichaDoLink);
