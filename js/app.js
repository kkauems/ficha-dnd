import { MOEDAS, espacosPorNivel, classePorId } from './regras.js';
import './dados/carregar.js';
import './dados/subclasses.js';
import { guiaHTML } from './guia.js';
import { resumoEfeito } from './efeitos.js';
import { toast, confirmar, destacar } from './interface.js';
import { ic } from './icones.js';
import * as Mestre from './mestre.js';
import { recortarFoto } from './recorte.js';
import { carregar, pedirArmazenamentoPersistente, listarPersonagens } from './armazenamento.js';
import {
  ficha, definirFicha, abaAtual, definirAba, salvar, salvarAgora, definirDesenho, definirNavegacao, quandoTrocarFicha,
} from './nucleo/estado.js';
import { temAcao, executar } from './nucleo/acoes.js';
import { magiaPorId } from './nucleo/catalogo.js';
import { $, $$, esc, lerCaminho, gravarCaminho, baixarArquivo } from './nucleo/utilidades.js';
import {
  maxRecurso, AUTO, personalizado, get, formatar, TEXTO, KG, rotulo, calc, itemAtivo, catDoItem,
} from './nucleo/calculos.js';
import { campo, ajustarAltura, texto, selecao, marcador, ordenavel } from './nucleo/campos.js';
import { abaFicha, aplicarRaca, aplicarPresetClasse } from './abas/ficha.js';
import { abaPericias } from './abas/pericias.js';
import { abaCaracteristicas, editarNotaCarac } from './abas/caracteristicas.js';
import './abas/escolhas.js';
import { abaCombate } from './abas/combate.js';
import { estadoVida, ajustarQueda } from './combate/vida.js';
import { abrirRegraCondicao } from './combate/condicoes.js';
import { caBase, caEfetiva, sincronizarEfeitos } from './combate/efeitos-ativos.js';
import './combate/bonus-recebido.js';
import './combate/recursos.js';
import './combate/descansos.js';
import './nucleo/janela-escolha.js';
import { abaMagias } from './abas/magias.js';
import './magias/etiquetas.js';
import './magias/lista.js';
import { LINK_MAGIA_PADRAO, linkMagia } from './magias/seletor.js';
import './magias/conjurar.js';
import './magias/descricao.js';
import './magias/ataques-prontos.js';
import { prefDados, salvarPrefDados, vibrar } from './dados-rolagem/preferencias.js';
import './dados-rolagem/rolagem.js';
import { abrirDados } from './dados-rolagem/bandeja.js';
import './pdf/gerar.js';
import { esquecerRolagemDaJanela } from './ui/folhas.js';
import { subsDe, grupoDaAba } from './ui/ordem.js';
import { prepararCartoes, ordenarCartoes } from './ui/cartoes.js';
import { botaoOrganizar } from './ui/organizar.js';
import './ui/listas.js';
import { iniciarAtualizacao } from './ui/atualizacao.js';
import { abaDiario } from './abas/diario.js';
import { abaCompanheiros } from './abas/companheiros.js';
import { abaMesa } from './abas/mesa.js';
import { abrirNota } from './ui/nota-rapida.js';
import './ui/eventos.js';
import './busca/janela.js';
import './personagens/subir-nivel.js';
import { lembrarBackup, textoUltimoBackup } from './personagens/backup.js';
import { resumoParaMestre, abrirPersonagens, mostrarSecaoPers } from './personagens/lista.js';
import { receberFichaDoLink } from './personagens/link.js';

definirFicha(carregar());
{
  const aba = sessionStorage.getItem('ficha-dnd:aba') || 'ficha';
  definirAba(aba === 'notas' ? 'ajustes' : aba); // Backup virou parte de Ajustes
}
definirDesenho(render);
definirNavegacao(irPara);
quandoTrocarFicha(() => { estavaAcimaDaCarga = null; });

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

// Cartões recolhíveis e ordem dos cartões: js/ui/cartoes.js.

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

// Grupos do menu, sub-abas e ordem salva: js/ui/ordem.js.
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
  botaoOrganizar($('#painel', main), grupo);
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
  esquecerRolagemDaJanela();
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

// Adicionar, remover, organizar e mover itens das listas: js/ui/listas.js.

// ---------- cliques (botões que ainda não estão no registro de ações) ----------
// Organizar esta página: js/ui/organizar.js.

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
    case 'tema-modo':
      window.FichaTema.salvar({ ...window.FichaTema.ler(), modo: alvo.dataset.modo });
      return render();
    case 'tema-cor':
      window.FichaTema.salvar({ ...window.FichaTema.ler(), cor: alvo.dataset.cor });
      return render();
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

// ---------- início ----------
// Comportamentos gerais (teclado, colar, topo, botões flutuantes): js/ui/eventos.js.

document.addEventListener('input', aoEditar);
document.addEventListener('change', (ev) => {
  if (['arquivo-importar', 'cp-diario'].includes(ev.target.id)) return; // js/personagens/lista.js e link.js
  if (ev.target.id === 'arquivo-foto') return aoEscolherFoto(ev);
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
$('#editor').addEventListener('submit', (ev) => {
  ev.preventDefault();
  fecharEditor(ev.submitter?.value || 'salvar');
});
$('#editor').addEventListener('cancel', () => fecharEditor('cancelar'));
$('#ed-valor').addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') {
    ev.preventDefault();
    fecharEditor('salvar');
  }
});
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  eventoInstalar = e;
  const botao = $('#botao-instalar');
  if (botao) botao.hidden = false;
});
document.addEventListener('click', (ev) => {
  const bt = ev.target.closest('.ver-mais');
  const p = bt?.previousElementSibling;
  if (!p?.classList.contains('desc-ataque')) return;
  const abrir = !p.classList.contains('aberta');
  p.classList.toggle('aberta', abrir);
  bt.textContent = abrir ? 'ver menos' : 'ver mais';
  if (abrir) descAbertas.add(p.textContent); else descAbertas.delete(p.textContent);
});

iniciarAtualizacao(); // js/ui/atualizacao.js
pedirArmazenamentoPersistente();
if (!ABAS[abaAtual] || !grupoDaAba(abaAtual)) definirAba('ficha');
// Janelas (folhas) descem ao fechar: js/ui/folhas.js.
Mestre.iniciar({ render, abrirPersonagens, abrirRegraCondicao, resumirFicha: resumoParaMestre, listarFichas: listarPersonagens, baixarArquivo });
render();
setTimeout(lembrarBackup, 1500);
receberFichaDoLink(); // js/personagens/link.js (também ao mudar o endereço)
