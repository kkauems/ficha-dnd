// Só na primeira visita: pede de uma vez os módulos e dados que js/app.js usa ao abrir. Sem isto o navegador só descobre
// cada arquivo depois de ler o anterior, e numa rede lenta cada descoberta é uma espera a mais.
// Com o app já guardado no aparelho não há o que adiantar, e pedir tudo antes só atrasaria a primeira imagem.
// Listas geradas: node ferramentas/versao.js
if (!navigator.serviceWorker?.controller) {
  const MODULOS = [
    'app', 'idioma/iniciar', 'idioma/preferencia', 'regras', 'dados/carregar', 'dados/subclasses', 'guia',
    'icones', 'guia-regras', 'efeitos', 'interface', 'ui/anunciar', 'mestre', 'mestre/combate', 'nucleo/cor',
    'nucleo/sinais', 'nucleo/utilidades', 'mestre/estado', 'mestre/dados', 'mapa/regras', 'mapa/desenhos',
    'mapa/rascunho', 'mestre/cenas-regras', 'sessao/mapa', 'proprio/formato', 'proprio/acervo', 'mestre/usos',
    'mestre/editar-combatente', 'proprio/catalogo', 'dados/equipamento', 'dados/opcoes', 'dados/xp-nd',
    'nucleo/catalogo', 'nucleo/fontes', 'proprio/editor', 'nucleo/estado', 'armazenamento', 'nucleo/forma',
    'proprio/usados', 'nucleo/ids', 'nucleo/favoritos', 'nucleo/acoes', 'nucleo/campos', 'proprio/formularios',
    'nucleo/habilidades', 'proprio/campos', 'proprio/janela', 'nucleo/janela-escolha', 'magias/seletor',
    'nucleo/calculos', 'nucleo/usos', 'nucleo/opcionais', 'magias/etiquetas', 'proprio/marcas', 'ui/foco',
    'proprio/detalhes', 'mestre/ficha-criatura', 'proprio/uso', 'nucleo/origem', 'abas/caracteristicas',
    'abas/escolhas', 'abas/habilidades-usos', 'combate/recursos', 'abas/habilidades-lista', 'magias/lista',
    'abas/talentos', 'nucleo/talentos', 'abas/companheiros', 'nucleo/criaturas', 'combate/efeitos-ativos',
    'dados-rolagem/manual', 'dados-rolagem/preferencias', 'dados-rolagem/sorteio', 'combate/vida',
    'dados-rolagem/rolagem', 'combate/efeitos-rolagem', 'dados-rolagem/animacao', 'dados-rolagem/estilo',
    'dados-rolagem/mesa', 'ui/listas', 'abas/ajudante', 'nucleo/ajudantes', 'magias/ataques-prontos',
    'mestre/entradas', 'mestre/movimentos', 'mestre/folha', 'mestre/encontros', 'mestre/cartao-sessao',
    'nuvem/config', 'nuvem/conta', 'nuvem/firebase', 'nuvem/sincronia', 'mestre/mapa-envio', 'mestre/imagens',
    'mapa/imagem', 'mestre/ao-vivo', 'sessao/publico', 'sessao/feito', 'mestre/registro-texto', 'mestre/diario',
    'mestre/desenho', 'ui/gestos-abas-contas', 'idioma/original', 'ui/cartoes', 'ui/ordem', 'mestre/convite',
    'mestre/ligacoes', 'mestre/dividido', 'mestre/ao-vivo-mapa', 'mestre/ao-vivo-rolagens',
    'sessao/minhas-rolagens', 'sessao/acoes', 'sessao/recados', 'sessao/rolagens', 'mestre/anotar-rolagem',
    'mestre/ao-vivo-recados', 'mestre/ao-vivo-pedidos', 'mestre/feito', 'sessao/pedidos', 'sessao/entregas',
    'mestre/ao-vivo-acoes', 'sessao/turno', 'mestre/area', 'sessao/conexao', 'mestre/mapa-janela', 'mapa/desenho',
    'mestre/desfazer', 'mestre/lista-monstros', 'mestre/ficha-jogador', 'personagens/ficha-monstro',
    'mestre/ficha-enviada', 'proprio/trocas', 'proprio/pacote', 'mestre/monstro-enviado', 'mestre/ordem',
    'mestre/atacar', 'mestre/roteiro', 'mestre/cenas', 'mestre/mapa', 'mestre/mapa-desenho', 'mestre/agora',
    'mestre/preparo', 'mestre/mundo', 'mestre/referencia', 'mestre/referencia-tasha', 'dados/mestre-tasha',
    'mestre/referencia-astral', 'mestre/referencia-richten', 'dados/referencia-mestre', 'mestre/mesa',
    'mestre/retrato', 'recorte', 'mestre/painel', 'mestre/cartao-convite', 'mestre/mapa-gestos',
    'mestre/registro', 'mestre/pedidos-folha', 'mestre/entregas-folha', 'mestre/atalhos', 'mestre/conta',
    'mestre/eventos', 'mestre/campanha', 'abas/ajustes', 'pdf/preferencia', 'personagens/backup', 'nuvem/ui',
    'nuvem/preferencias', 'nuvem/preferencias-regras', 'abas/acessibilidade', 'idioma/cartao', 'abas/ajuda',
    'mestre/grupo', 'mestre/busca', 'abas/ficha', 'dados/descricoes-regras', 'abas/raca', 'ui/tour',
    'abas/pericias', 'abas/ferramentas', 'nucleo/ferramentas', 'abas/combate', 'combate/forma-selvagem',
    'combate/condicoes', 'combate/bonus-recebido', 'combate/descansos', 'abas/magias', 'abas/mesa',
    'magias/conjurar', 'abas/mesa-favoritos', 'abas/mesa-mais', 'abas/descricao-item', 'magias/descricao',
    'dados-rolagem/bandeja', 'pdf/gerar', 'pdf/dados-embutidos', 'pdf/preparar', 'pdf/html', 'pdf/extras',
    'nucleo/origens', 'pdf/paginas', 'ui/folhas', 'ui/organizar', 'ui/atualizacao', 'abas/diario',
    'abas/tempo-livre', 'abas/itens-magicos', 'abas/equipamento-livro', 'ui/nota-rapida', 'ui/eventos',
    'ui/outras-abas', 'busca/janela', 'busca/indice', 'personagens/subir-nivel', 'nucleo/nivel-regras',
    'personagens/subir-nivel-passos', 'personagens/guia-criacao', 'personagens/guia-extras', 'personagens/lista',
    'personagens/backup-tudo', 'personagens/link', 'personagens/link-nuvem', 'personagens/link-auto',
    'sessao/jogador', 'nuvem/salas', 'sessao/mapa-jogador', 'sessao/rolagens-jogador', 'sessao/pedidos-jogador',
    'sessao/acoes-jogador', 'combate/descanso-volta', 'sessao/do-mestre', 'sessao/recados-jogador',
    'sessao/aviso-turno', 'sessao/campanhas', 'ui/tela', 'abas/historia', 'abas/origens', 'abas/personalidade',
    'nucleo/personalidade', 'abas/mesa-sessao', 'abas/sessao-mapa', 'sessao/turno-jogador', 'abas/sessao-pedidos',
    'abas/sessao-atacar', 'abas/sessao-pistas', 'abas/sessao-turno', 'abas/sessao-opcoes', 'sessao/opcoes-turno',
    'abas/sessao-magia', 'magias/cura', 'abas/sessao-recado', 'abas/sessao-campanhas', 'abas/itens',
    'abas/sessao', 'ui/topo', 'ui/computador', 'ui/lateral', 'abas/lados', 'ui/colunas', 'ui/navegacao',
    'ui/editor-valor', 'ui/edicao', 'ui/gestos', 'ui/gestos-abas',
  ]; // fim de MODULOS
  const DADOS = [
    'regras', 'racas-livros', 'magias', 'caracteristicas', 'livro', 'armas', 'ataques-magia', 'criaturas',
    'habilidades', 'magias-xge', 'magias-tce', 'criaturas-tce', 'magias-aag', 'subclasses', 'regras-resumo',
    'equipamento', 'opcoes', 'listas-tasha', 'talentos', 'ajudantes', 'mestre-tasha', 'mestre-aag',
    'mestre-richten', 'armadilhas', 'encontros-aleatorios', 'itens-comuns', 'itens-tasha', 'itens-aag',
    'descricoes-regras', 'ferramentas', 'origens', 'tempo-livre', 'subir-nivel', 'personalidade',
  ]; // fim de DADOS
  const links = document.createDocumentFragment();
  const antecipar = (href, extra) => links.append(Object.assign(document.createElement('link'), { href, ...extra }));
  for (const m of MODULOS) antecipar(`js/${m}.js`, { rel: 'modulepreload' });
  for (const d of DADOS) antecipar(`data/${d}.json`, { rel: 'preload', as: 'fetch', crossOrigin: '' });
  document.head.append(links);
}
