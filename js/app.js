// Entrada do app: carrega a ficha, liga os módulos (cada um registra suas ações e eventos) e desenha.
import './idioma/iniciar.js'; // antes de tudo: liga o inglês, se a pessoa escolheu
import './regras.js';
import './dados/carregar.js';
import './dados/subclasses.js';
import './guia.js';
import './ui/ajuda-pagina.js';
import './ui/termos.js';
import './efeitos.js';
import './interface.js';
import './ui/erros.js'; // o erro que ninguém tratou vira aviso
import './icones.js';
import * as Mestre from './mestre.js';
import './recorte.js';
import { carregar, pedirArmazenamentoPersistente, listarPersonagens } from './armazenamento.js';
import { ficha, definirFicha, abaAtual, definirAba, definirDesenho, definirNavegacao, desenhar } from './nucleo/estado.js';
import { baixarArquivo } from './nucleo/utilidades.js';
import './nucleo/catalogo.js';
import './nucleo/calculos.js';
import './nucleo/campos.js';
import './abas/ficha.js';
import './abas/pericias.js';
import './abas/caracteristicas.js';
import './abas/escolhas.js';
import './abas/combate.js';
import './combate/vida.js';
import { abrirRegraCondicao } from './combate/condicoes.js';
import './combate/efeitos-ativos.js';
import './combate/bonus-recebido.js';
import './combate/recursos.js';
import './combate/descansos.js';
import './nucleo/janela-escolha.js';
import './abas/magias.js';
import './magias/etiquetas.js';
import './magias/lista.js';
import './magias/seletor.js';
import './magias/conjurar.js';
import { abrirInfoMagia } from './magias/descricao.js';
import './magias/ataques-prontos.js';
import './dados-rolagem/preferencias.js';
import './dados-rolagem/rolagem.js';
import './dados-rolagem/bandeja.js';
import './pdf/gerar.js';
import './ui/folhas.js';
import { grupoDaAba } from './ui/ordem.js';
import './ui/cartoes.js';
import './ui/organizar.js';
import './ui/listas.js';
import './ui/adicionar.js'; // janela do "+ Adicionar"
import { iniciarAtualizacao } from './ui/atualizacao.js';
import { mostrarNovidades } from './ui/novidades.js';
import './abas/diario.js';
import './abas/companheiros.js';
import './abas/itens-magicos.js';
import './abas/equipamento-livro.js';
import './abas/mesa.js';
import './ui/nota-rapida.js';
import { oferecerBoasVindas } from './ui/tour.js';
import './ui/eventos.js';
import './ui/outras-abas.js';
import './busca/janela.js';
import './proprio/janela.js';
import './proprio/editor.js';
import './proprio/trocas.js';
import './personagens/subir-nivel.js';
import './personagens/guia-criacao.js';
import { iniciarNuvem } from './nuvem/ui.js';
import { lembrarBackup, avisarDanificadas } from './personagens/backup.js';
import { resumoParaMestre, abrirPersonagens } from './personagens/lista.js';
import { receberFichaDoLink } from './personagens/link.js';
import { iniciarSessao } from './sessao/jogador.js';
import { iniciarCampanhas } from './sessao/campanhas.js';
import { ABAS, render } from './ui/tela.js'; // desenho da tela e abas Itens, História, Ajustes, Ajuda
import { irPara } from './ui/navegacao.js'; // troca de aba e cliques
import './ui/edicao.js'; // campos da ficha
import './ui/editor-valor.js'; // números calculados personalizados
import './ui/gestos.js'; // puxar janelas para fechar, barra de PV
import './ui/gestos-abas.js'; // deslizar troca de aba, segurar ataque

definirFicha(carregar());
{
  const aba = sessionStorage.getItem('ficha-dnd:aba') || (ficha.classes[0]?.classe ? 'mesa' : 'ficha');
  definirAba(aba === 'notas' ? 'ajustes' : aba); // Backup virou parte de Ajustes
}
definirDesenho(render);
definirNavegacao(irPara);

// Comportamentos gerais (teclado, colar, topo, botões flutuantes): js/ui/eventos.js.
const jaUsava = Boolean(navigator.serviceWorker?.controller);
const leitura = window.FichaLeitura && await import('./leitura/so-leitura.js'); // ficha aberta só para ler, no modo mestre
if (leitura) leitura.ligarLeitura();
else {
  iniciarAtualizacao(); // js/ui/atualizacao.js
  pedirArmazenamentoPersistente();
}
if (!ABAS[abaAtual] || !grupoDaAba(abaAtual)) definirAba('ficha');
// Janelas (folhas) descem ao fechar: js/ui/folhas.js.
Mestre.iniciar({ render, abrirPersonagens, abrirRegraCondicao, abrirMagia: (s) => abrirInfoMagia(s, null), resumirFicha: resumoParaMestre, listarFichas: listarPersonagens, baixarArquivo });
desenhar();
window.fichaPronta?.(); // js/toques-cedo.js: o toque dado no menu antes de o app abrir vale agora
if (leitura) leitura.leituraPronta();
else {
  setTimeout(avisarDanificadas, 600);
  setTimeout(lembrarBackup, 1500);
  setTimeout(() => mostrarNovidades(jaUsava), 800); // js/ui/novidades.js: o que mudou na versão
  iniciarNuvem(); // js/nuvem: conta Google opcional (só age se a pessoa já entrou)
  iniciarSessao(); // js/sessao/jogador.js: volta à sessão em que a pessoa estava, ou abre o link #sessao=
  iniciarCampanhas(); // js/sessao/campanhas.js: manda as fichas que mudaram, ou abre o link #campanha=
  Mestre.retomarSessao(); // js/mestre/ao-vivo.js: volta à sessão que o mestre deixou aberta
  receberFichaDoLink(); // js/personagens/link.js (também ao mudar o endereço)
  oferecerBoasVindas(); // js/ui/tour.js: primeira visita
}
