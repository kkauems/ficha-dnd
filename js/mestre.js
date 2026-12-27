// Modo mestre: um caderno de apoio para conduzir a sessão.
// Princípio: o app ajuda, a mesa manda. Nada aqui exige que os jogadores usem o app,
// e toda rolagem aceita o número que saiu no dado físico.
// As áreas ficam em js/mestre/; este arquivo junta o que o resto do app usa.

import './mestre/combate.js';
import './mestre/preparo.js';
import './mestre/mundo.js';
import './mestre/referencia.js';
import './mestre/mesa.js';
import './mestre/mapa-gestos.js';
import './mestre/registro.js';
import './mestre/pedidos-folha.js';
import './mestre/entregas-folha.js';
import './mestre/atalhos.js';
import './mestre/conta.js';

export { retomar as retomarSessao } from './mestre/ao-vivo.js';
export { iniciar } from './mestre/eventos.js';
export { listarCampanhas } from './mestre/dados.js';
export { render, irPara as irParaPagina, abaAberta } from './mestre/desenho.js';
export { ativo, nomeCampanha, entrar, sair, htmlCampanhas } from './mestre/campanha.js';
export { adicionarFicha } from './mestre/grupo.js';
export { adicionarMonstros } from './mestre/combate.js';
export { GRUPOS_BUSCA, indiceBusca, prepararBusca } from './mestre/busca.js';
export { sessaoDeHoje, anotar } from './mestre/diario.js';
