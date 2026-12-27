// Aba Ajustes: backup, compartilhar, PDF, aparência (tema, cor, dados) e instalar o app.
import { ficha, salvar, desenhar } from '../nucleo/estado.js';
import { campo } from '../nucleo/campos.js';
import { LINK_MAGIA_PADRAO, linkMagia } from '../magias/seletor.js';
import { $, esc } from '../nucleo/utilidades.js';
import { registrar } from '../nucleo/acoes.js';
import { segmentado } from '../nucleo/botoes.js';
import { prefDados, salvarPrefDados, vibrar } from '../dados-rolagem/preferencias.js';
import { htmlEscolhaDados } from '../dados-rolagem/estilo.js';
import { pdfComDescricoes, guardarPdfComDescricoes } from '../pdf/preferencia.js';
import { textoUltimoBackup } from '../personagens/backup.js';
import { cartaoConta } from '../nuvem/ui.js';
import { conta, contaDisponivel } from '../nuvem/conta.js';
import { LIVROS, livroLigado, ligarLivro } from '../nucleo/fontes.js';
import { listarProprios } from '../proprio/acervo.js';
import { cartaoAcessibilidade } from './acessibilidade.js';
import { cartaoIdioma } from '../idioma/cartao.js';

// Pedido de instalação guardado pelo navegador (Android/Chrome) até a pessoa tocar em "Instalar app".
let eventoInstalar = null;

// `dono`: de quem é a cor de destaque escolhida aqui ('ficha' ou 'mestre').
function cartaoAparencia(dono = 'ficha') {
  const t = window.FichaTema.ler();
  const p = window.FichaTema.PALETA;
  const cor = dono === 'mestre' ? t.corMestre : ficha.cor || t.cor;
  const livre = !p.some((x) => x.id === cor);
  const claro = document.documentElement.dataset.tema === 'claro';
  return `
    <section class="cartao">
      <h2>Aparência</h2>
      ${segmentado('Tema', [['escuro', 'Escuro'], ['claro', 'Claro'], ['auto', 'Igual ao aparelho']].map(([id, nome]) => [`data-acao="tema-modo" data-modo="${id}"`, nome, t.modo === id]))}
      <p class="dica abaixo">${dono === 'mestre' ? 'Cor de destaque do modo mestre' : 'Cor de destaque desta ficha'}</p>
      <div class="cores">
        ${p.map((x) => `<button class="cor" style="--c:${claro ? x.claro : x.escuro}" data-acao="tema-cor" data-dono="${dono}" data-cor="${x.id}" aria-pressed="${cor === x.id}" aria-label="${x.nome}" title="${x.nome}"></button>`).join('')}
        <label class="cor cor-livre ${livre ? 'escolhida' : ''}" title="Outra cor" style="--c:${livre ? esc(cor) : 'transparent'}">
          <input type="color" id="tema-cor-livre" data-dono="${dono}" value="${livre ? esc(cor) : '#e0b84f'}" aria-label="Escolher outra cor">
          <span aria-hidden="true">+</span>
        </label>
      </div>
      <p class="dica abaixo">Cor e estilo dos dados</p>
      ${htmlEscolhaDados()}
    </section>`;
}

/** Como a rolagem funciona; a cor e o estilo dos dados são aparência e ficam lá. */
function cartaoRolagem() {
  return `
    <section class="cartao">
      <h2>Rolagem de dados</h2>
      <label class="marcador"><input type="checkbox" id="pref-manual" ${prefDados().manual ? 'checked' : ''}><span>Uso dados de verdade e digito o que saiu</span></label>
      <label class="marcador"><input type="checkbox" id="pref-anim" ${prefDados().anim ? 'checked' : ''}><span>Animar a rolagem dos dados</span></label>
      <label class="marcador"><input type="checkbox" id="pref-vibrar" ${prefDados().vibrar ? 'checked' : ''}><span>Vibrar ao rolar${navigator.vibrate ? '' : ' (o iPhone não deixa sites vibrarem)'}</span></label>
    </section>`;
}

/** Só no computador: no celular cartões e detalhes sempre abrem no lugar. Cada modo tem a sua escolha para os cartões. */
function cartaoOndeAbre(dono = 'ficha') {
  const tema = window.FichaTema.ler();
  const { detalhes } = tema;
  const pref = dono === 'mestre' ? 'cartoesMestre' : 'cartoes';
  return `
    <section class="cartao so-computador">
      <h2>Cartões e detalhes</h2>
      <p class="dica" id="aj-cartoes">${dono === 'mestre' ? 'Cartões do modo mestre' : 'Cartões da ficha'}. Ao lado: só os títulos, e o conteúdo de um por vez à direita. A Mesa não muda.</p>
      ${segmentado('Cartões abrem', [['lado', 'Ao lado'], ['lugar', 'No lugar']].map(([id, nome]) => [`data-acao="cartoes-onde" data-pref="${pref}" data-onde="${id}"`, nome, tema[pref] === id]))}
      ${dono === 'mestre' ? '' : `<p class="dica abaixo" id="aj-detalhes">Detalhes de magias, itens, ataques e outras linhas.</p>
      ${segmentado('Detalhes abrem', [['lado', 'Ao lado'], ['embaixo', 'Embaixo, no cartão']].map(([id, nome]) => [`data-acao="detalhes-onde" data-onde="${id}"`, nome, detalhes === id]))}`}
    </section>`;
}

function cartaoLivros() {
  return `
    <section class="cartao">
      <h2>Livros</h2>
      <p class="dica">Ligue os que a sua mesa usa. O Livro do Jogador está sempre ligado, e desligar um livro não tira nada da ficha. Com Monstros do Multiverso, as raças dele entram no lugar das do Guia de Volo.</p>
      ${LIVROS.map((l, i) => `<label class="marcador"><input type="checkbox" id="livro-${i}" ${livroLigado(l.fonte) ? 'checked' : ''}><span>${esc(l.nome)}</span></label>`).join('')}
    </section>`;
}

function cartaoDescricaoMagias() {
  return `
    <section class="cartao">
      <h2>Descrição das magias</h2>
      <p class="dica">Site aberto pelos botões de buscar uma magia. {nome} vira o nome em português e {en}, em inglês. Vazio, abre uma busca no Google.</p>
      ${campo('ajuda.linkMagia', { tipo: 'url', placeholder: LINK_MAGIA_PADRAO })}
      <p class="dica abaixo">Teste: <a href="${esc(linkMagia('Bola de Fogo', 'Fireball'))}" target="_blank" rel="noopener">Bola de Fogo ↗</a></p>
    </section>`;
}

function cartaoProprio() {
  const n = listarProprios().length;
  return `
    <section class="cartao">
      <h2>Conteúdo próprio${n ? ` <small>${n}</small>` : ''}</h2>
      <p class="dica">Raças, magias, itens e monstros da sua mesa, para usar nas mesmas listas dos livros e trocar com o grupo.</p>
      <button class="botao largo" data-acao="proprio-abrir">Abrir conteúdo próprio</button>
    </section>`;
}

/** A conta está ligada e a última sincronização deu certo: as fichas estão mesmo na nuvem. */
const naConta = () => contaDisponivel() && ['ok', 'sincronizando'].includes(conta.estado) && Boolean(conta.ultima);

function cartoesBackup() {
  return `
    <section class="cartao">
      <h2>Backup <small>${textoUltimoBackup()}</small></h2>
      <p class="dica">${naConta() ? 'As fichas também estão na sua conta Google. O arquivo é uma cópia a mais.' : 'As fichas ficam só neste aparelho: apagar o app ou limpar os dados do navegador apaga tudo. Exporte de vez em quando.'}</p>
      <div class="botoes">
        <button class="botao" data-acao="exportar">Exportar ficha</button>
        <button class="botao" data-acao="importar">Importar ficha (JSON ou PDF)</button>
      </div>
      <button class="botao largo" data-acao="exportar-tudo">Exportar tudo</button>
      <p class="dica abaixo">“Exportar tudo” junta fichas, campanhas (sem as imagens dos mapas) e conteúdo próprio. Importar não apaga nada: cada ficha entra como um personagem novo.</p>
    </section>
    <section class="cartao">
      <h2>Compartilhar</h2>
      <button class="botao largo" data-acao="compartilhar">Compartilhar ficha</button>
    </section>
    <section class="cartao">
      <h2>Imprimir</h2>
      <p class="dica">Em folha A4. O texto que não couber numa caixa continua numa página no fim.</p>
      <label class="marcador"><input type="checkbox" id="pdf-descricoes" ${pdfComDescricoes() ? 'checked' : ''}><span>Incluir páginas com a descrição das magias</span></label>
      <button class="botao largo" data-acao="imprimir">Gerar PDF</button>
    </section>`;
}

function cartaoInstalar() {
  return `
    <section class="cartao">
      <h2>Instalar no celular</h2>
      <p class="dica" id="dica-instalar">No Android (Chrome), use o menu ⋮ e “Instalar app”. No iPhone (Safari), toque em Compartilhar e “Adicionar à Tela de Início”.</p>
      <button class="botao largo" data-acao="instalar" id="botao-instalar" ${eventoInstalar ? '' : 'hidden'}>Instalar app</button>
    </section>`;
}

/** Ajustes do modo mestre: os mesmos da ficha, sem o que é de um personagem (exportar ficha, compartilhar, imprimir). */
export function abaAjustesMestre() {
  return `
    ${cartaoIdioma()}
    ${cartaoConta()}
    <section class="cartao">
      <h2>Backup de tudo</h2>
      <p class="dica">Junta fichas, campanhas (sem as imagens dos mapas) e conteúdo próprio. Importar não apaga nada.</p>
      <div class="botoes">
        <button class="botao" data-acao="exportar-tudo">Exportar tudo</button>
        <button class="botao" data-acao="importar">Importar backup ou ficha</button>
      </div>
    </section>
    ${cartaoAparencia('mestre')}
    ${cartaoAcessibilidade()}
    ${cartaoRolagem()}
    ${cartaoOndeAbre('mestre')}
    ${cartaoLivros()}
    ${cartaoInstalar()}`;
}

export function abaAjustes() {
  return `
    ${cartaoIdioma()}
    ${cartaoConta()}
    ${cartoesBackup()}
    ${cartaoProprio()}
    ${cartaoAparencia()}
    ${cartaoAcessibilidade()}
    ${cartaoRolagem()}
    ${cartaoOndeAbre()}
    ${cartaoLivros()}
    ${cartaoDescricaoMagias()}
    ${cartaoInstalar()}`;
}

const mudarTema = (mudanca) => {
  window.FichaTema.salvar({ ...window.FichaTema.ler(), ...mudanca });
  desenhar();
};
registrar('tema-modo', (alvo) => mudarTema({ modo: alvo.dataset.modo }));
registrar('cartoes-onde', (alvo) => mudarTema({ [alvo.dataset.pref]: alvo.dataset.onde }));
registrar('detalhes-onde', (alvo) => mudarTema({ detalhes: alvo.dataset.onde }));
/** A cor é de cada ficha (vai junto com ela) e o mestre tem a dele. */
function mudarCor(dono, cor) {
  if (dono === 'mestre') return mudarTema({ corMestre: cor });
  ficha.cor = cor;
  salvar();
  mudarTema({ ultima: cor }); // redesenha
}
registrar('tema-cor', (alvo) => mudarCor(alvo.dataset.dono, alvo.dataset.cor));

const mudarDados = (mudanca) => {
  salvarPrefDados({ ...prefDados(), ...mudanca });
  desenhar();
};
registrar('dado-cor', (alvo) => mudarDados({ cor: alvo.dataset.cor }));
registrar('dado-estilo', (alvo) => mudarDados({ estilo: alvo.dataset.estilo }));

registrar('instalar', async (alvo) => {
  if (!eventoInstalar) return;
  eventoInstalar.prompt();
  await eventoInstalar.userChoice;
  eventoInstalar = null;
  alvo.hidden = true;
});

globalThis.window?.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  eventoInstalar = e;
  const botao = $('#botao-instalar');
  if (botao) botao.hidden = false;
});

document.addEventListener('change', (ev) => {
  const { id } = ev.target;
  if (id === 'pref-manual') salvarPrefDados({ ...prefDados(), manual: ev.target.checked });
  else if (id === 'pref-anim' || id === 'pref-vibrar') {
    salvarPrefDados({ ...prefDados(), [id === 'pref-anim' ? 'anim' : 'vibrar']: ev.target.checked });
    if (id === 'pref-vibrar' && ev.target.checked) vibrar(30);
  } else if (id === 'pdf-descricoes') guardarPdfComDescricoes(ev.target.checked);
  else if (id.startsWith('livro-')) {
    const livro = LIVROS[Number(id.slice(6))];
    if (livro) ligarLivro(livro.fonte, ev.target.checked);
  } else if (id === 'tema-cor-livre') mudarCor(ev.target.dataset.dono, ev.target.value);
  else if (id === 'dado-cor-livre') mudarDados({ cor: ev.target.value });
});
