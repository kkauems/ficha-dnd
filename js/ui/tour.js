// Primeiros passos: tour curto e opcional. Na primeira visita a janela de boas-vindas abre sozinha
// (criar o personagem ou conhecer o app); depois o tour fica em Mais → Ajuda. Regras do jogo ficam no Guia rápido: aqui só o mínimo para começar.
import { ficha, desenhar, irPara } from '../nucleo/estado.js';
import { registrar, executar } from '../nucleo/acoes.js';
import { $ } from '../nucleo/utilidades.js';
import { listarPersonagens } from '../armazenamento.js';
import { ic } from '../icones.js';

const CHAVE = 'ficha-dnd:tour';
// Lido já na importação: quem trata o link (ficha, sessão, convite) limpa o endereço antes das boas-vindas.
const chegouComLink = (globalThis.location?.hash.length || 0) > 1;
let passos = [];
let i = 0;

const emBranco = (f) => !f.nome && !f.racaId && !f.classes?.[0]?.classe;
const fichaEmBranco = () => emBranco(ficha);
const jaViu = () => { try { return !!localStorage.getItem(CHAVE); } catch { return true; } };
const marcarVisto = () => { try { localStorage.setItem(CHAVE, '1'); } catch { /* sem armazenamento: o convite volta */ } };

/** Cartão no alto da aba Ficha, só na ficha em branco e até a pessoa ver ou dispensar o tour. */
export function conviteTour() {
  if (jaViu() || !fichaEmBranco()) return '';
  return `
    <section class="cartao">
      <h2>Primeira vez aqui?</h2>
      <p class="dica">Um tour de um minuto mostra como o app funciona, mesmo que você nunca tenha jogado D&D.</p>
      <div class="botoes">
        <button type="button" class="botao" data-acao="tour-dispensar">Agora não</button>
        <button type="button" class="botao destaque" data-acao="tour">Fazer o tour</button>
      </div>
    </section>`;
}

/** Só para quem está chegando: nada preenchido no aparelho, sem link para abrir e sem uso como mestre. */
export function ehPrimeiraVisita({ visto, hash, fichas, mestre }) {
  return !visto && !hash && !mestre && fichas.every(emBranco);
}

const P = (...linhas) => linhas.map((t) => `<p>${t}</p>`).join('');

const ACOLHIDA = {
  titulo: 'Sua ficha de D&D',
  html: () => `${P('Por onde você quer começar?')}
    <button type="button" class="botao largo destaque" data-acao="tour-criar">Criar personagem com o guia</button>
    <button type="button" class="botao largo" data-acao="tour">Conhecer o app antes</button>
    <button type="button" class="botao largo" data-acao="tour-ja-tenho">Já tenho uma ficha</button>`,
};

const INICIO = {
  titulo: 'Boas-vindas',
  html: () => `${P('Você já jogou Dungeons & Dragons?')}
    <button type="button" class="botao largo" data-acao="tour-caminho" data-novato="1">Nunca joguei</button>
    <button type="button" class="botao largo" data-acao="tour-caminho" data-novato="">Já joguei, quero conhecer o app</button>`,
};

const JOGO = [
  { titulo: 'O que é uma ficha', html: () => P(
    'No jogo, uma pessoa é o Mestre: descreve o mundo e decide o que acontece. Cada uma das outras controla um personagem.',
    'A ficha é o seu personagem no papel: quem ele é, no que é bom, quanto aguenta apanhar e o que carrega. Este app é essa ficha.') },
  { titulo: 'Como se joga', html: () => P(
    'O Mestre descreve a cena e você diz o que o personagem quer fazer. Se o resultado for incerto, você rola um dado de 20 faces (o d20) e soma um número da ficha.',
    'Não precisa decorar as contas: o app soma para você. As regras com calma estão em Mais → Guia rápido.') },
];

const computador = () => matchMedia('(min-width: 1024px)').matches;

const APP = [
  { titulo: 'Onde fica cada coisa', html: () => P(
    computador() ? 'O menu à esquerda tem quatro áreas:' : 'Os botões de baixo têm quatro áreas:') + `<ul>
      <li>Personagem: atributos, perícias, características e história.</li>
      <li>Ações: ataques, magias e companheiros para configurar.</li>
      <li>Mesa: a tela Jogar (tudo para usar na sessão), o diário, os itens e a sessão ao vivo.</li>
      <li>Mais: ajustes e backup, Guia rápido e Ajuda.</li>
    </ul>` },
  { titulo: 'Rolar e encontrar', html: () => `<ul class="tr-icones">
      <li>${ic('dado')}<span>O dado ao lado de uma perícia, resistência ou ataque rola com o bônus certo.</span></li>
      <li>${ic('dado')}<span>O botão Rolar dados serve para qualquer outra rolagem.</span></li>
      <li>${ic('lupa')}<span>A lupa procura na ficha e nas regras.</span></li>
      <li>${ic('lapis')}<span>O lápis guarda uma nota rápida no Diário.</span></li>
      <li><b class="tr-ajuda">?</b><span>O botão de interrogação explica a página aberta.</span></li>
    </ul>` },
  { titulo: 'Sua ficha fica guardada', html: () => P(
    'Tudo é salvo sozinho neste aparelho e funciona sem internet. Toque no retrato ou no nome, no alto, para trocar ou criar personagens.',
    'Para não perder nada ao trocar de celular, faça um backup ou entre com a conta Google em Mais → Ajustes e backup.') },
];

const FIM = {
  titulo: 'Pronto para começar',
  html: () => `${P(fichaEmBranco()
    ? 'O guia de criação monta um personagem com você, um passo de cada vez. Também dá para preencher tudo à mão.'
    : 'Você pode rever este tour quando quiser, em Mais → Ajuda.')}
    ${fichaEmBranco() ? '<button type="button" class="botao largo destaque" data-acao="tour-criar">Criar personagem com o guia</button>' : ''}
    <button type="button" class="botao largo" data-acao="tour-guia">Abrir o Guia rápido</button>`,
};

function desenharTour() {
  const p = passos[i];
  const escolha = p === INICIO || p === ACOLHIDA;
  $('#tr-titulo').textContent = p.titulo;
  $('#tr-passo').textContent = escolha ? '' : `Passo ${i} de ${passos.length - 1}`;
  $('#tr-corpo').innerHTML = p.html();
  $('#tr-rodape').hidden = escolha;
  $('#tr-proximo').textContent = i === passos.length - 1 ? 'Fechar' : 'Avançar';
}

function mostrar(n) {
  i = n;
  desenharTour();
  $('#tr-titulo').focus(); // o leitor de tela lê o título do passo novo
}

function abrir(passo) {
  passos = [passo];
  i = 0;
  desenharTour();
  if (!$('#tour').open) $('#tour').showModal();
}

/** Chamado na entrada do app: abre as boas-vindas para quem chega pela primeira vez. */
export function oferecerBoasVindas() {
  let mestre = true; // sem armazenamento não há como lembrar que já abriu: não abre
  try { mestre = localStorage.getItem('ficha-dnd:modo') === 'mestre' || !!localStorage.getItem('ficha-dnd:campanhas'); } catch { /* fica sem abrir */ }
  if (ehPrimeiraVisita({ visto: jaViu(), hash: chegouComLink, fichas: listarPersonagens(), mestre })) abrir(ACOLHIDA);
}

registrar('tour', () => abrir(INICIO));
registrar('tour-ja-tenho', () => { $('#tour').close(); irPara('ajustes'); });
registrar('tour-caminho', (alvo) => { passos = [INICIO, ...(alvo.dataset.novato ? JOGO : []), ...APP, FIM]; mostrar(1); });
registrar('tour-voltar', () => mostrar(Math.max(0, i - 1)));
registrar('tour-proximo', () => { if (i === passos.length - 1) $('#tour').close(); else mostrar(i + 1); });
registrar('tour-dispensar', () => { marcarVisto(); desenhar(); });
registrar('tour-criar', (alvo, ev) => { $('#tour').close(); executar('guia-criacao', alvo, ev); });
registrar('tour-guia', () => { $('#tour').close(); irPara('guia'); });

// Fechar de qualquer jeito conta como visto. Fora do navegador (testes) não há janela.
$('#tour')?.addEventListener('close', () => { marcarVisto(); desenhar(); });
