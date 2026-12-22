// Só na primeira visita: pede de uma vez os módulos e dados que js/app.js usa ao abrir. Sem isto o navegador só descobre
// cada arquivo depois de ler o anterior, e numa rede lenta cada descoberta é uma espera a mais.
// Com o app já guardado no aparelho não há o que adiantar, e pedir tudo antes só atrasaria a primeira imagem.
// Listas geradas: node ferramentas/versao.js
if (!navigator.serviceWorker?.controller) {
  const MODULOS = [
    'app', 'idioma/iniciar', 'idioma/preferencia', 'regras', 'dados/carregar', 'dados/subclasses', 'guia',
    'icones', 'guia-regras', 'efeitos', 'interface', 'ui/anunciar', 'mestre', 'mestre/combate', 'nucleo/sinais',
    'nucleo/utilidades', 'mestre/estado', 'mestre/dados', 'mapa/regras', 'mestre/cenas-regras', 'sessao/mapa',
    'proprio/formato', 'proprio/acervo', 'nucleo/ids', 'mestre/entradas', 'mestre/cartao-sessao', 'nuvem/config',
    'nuvem/conta', 'nuvem/firebase', 'nuvem/sincronia', 'armazenamento', 'proprio/usados', 'mestre/ao-vivo',
    'sessao/publico', 'mestre/registro-texto', 'mestre/diario', 'mestre/desenho', 'idioma/original', 'ui/foco',
    'mestre/encontros', 'dados/xp-nd', 'mestre/ao-vivo-mapa', 'mapa/imagem', 'mestre/ao-vivo-rolagens',
    'dados-rolagem/mesa', 'nucleo/acoes', 'sessao/minhas-rolagens', 'sessao/rolagens', 'mestre/anotar-rolagem',
    'mestre/ao-vivo-pedidos', 'sessao/pedidos', 'sessao/entregas', 'mestre/ligacoes', 'mestre/convite',
    'sessao/conexao', 'mestre/roteiro', 'mestre/cenas', 'mestre/imagens', 'mestre/preparo', 'mestre/folha',
    'nucleo/catalogo', 'nucleo/fontes', 'mestre/area', 'mestre/ficha-criatura', 'proprio/catalogo',
    'dados/equipamento', 'dados/opcoes', 'proprio/marcas', 'proprio/janela', 'nucleo/estado',
    'nucleo/janela-escolha', 'magias/seletor', 'nucleo/calculos', 'nucleo/usos', 'nucleo/opcionais',
    'magias/etiquetas', 'nucleo/campos', 'proprio/detalhes', 'nucleo/habilidades', 'proprio/uso', 'nucleo/origem',
    'abas/caracteristicas', 'abas/escolhas', 'abas/habilidades-lista', 'magias/lista', 'magias/conjurar',
    'combate/efeitos-ativos', 'dados-rolagem/sorteio', 'dados-rolagem/rolagem', 'combate/efeitos-rolagem',
    'combate/vida', 'dados-rolagem/preferencias', 'dados-rolagem/animacao', 'abas/habilidades-usos',
    'combate/recursos', 'abas/talentos', 'nucleo/talentos', 'abas/companheiros', 'nucleo/criaturas', 'ui/listas',
    'abas/ajudante', 'nucleo/ajudantes', 'magias/ataques-prontos', 'mestre/mundo', 'mestre/referencia',
    'mestre/referencia-tasha', 'dados/mestre-tasha', 'dados/referencia-mestre', 'mestre/mesa', 'mestre/retrato',
    'recorte', 'mestre/painel', 'mestre/cartao-convite', 'mestre/mapa', 'mapa/desenho', 'mestre/mapa-gestos',
    'mestre/registro', 'mestre/pedidos-folha', 'mestre/entregas-folha', 'mestre/atalhos', 'mestre/conta',
    'mestre/eventos', 'mestre/campanha', 'abas/acessibilidade', 'mestre/grupo', 'mestre/busca', 'abas/ficha',
    'dados/descricoes-regras', 'abas/raca', 'ui/tour', 'abas/pericias', 'abas/ferramentas', 'nucleo/ferramentas',
    'abas/combate', 'combate/condicoes', 'combate/bonus-recebido', 'combate/descansos', 'abas/magias',
    'magias/descricao', 'dados-rolagem/bandeja', 'pdf/gerar', 'pdf/preparar', 'pdf/html', 'pdf/extras',
    'nucleo/origens', 'pdf/paginas', 'ui/folhas', 'ui/ordem', 'ui/cartoes', 'ui/organizar', 'ui/atualizacao',
    'abas/diario', 'abas/tempo-livre', 'abas/itens-magicos', 'abas/equipamento-livro', 'abas/mesa',
    'ui/nota-rapida', 'ui/eventos', 'busca/janela', 'busca/indice', 'proprio/editor', 'proprio/formularios',
    'proprio/campos', 'proprio/trocas', 'proprio/pacote', 'personagens/subir-nivel', 'nucleo/nivel-regras',
    'personagens/subir-nivel-passos', 'personagens/guia-criacao', 'personagens/guia-extras', 'nuvem/ui',
    'personagens/backup', 'personagens/lista', 'personagens/link', 'personagens/link-nuvem', 'sessao/jogador',
    'nuvem/salas', 'sessao/mapa-jogador', 'sessao/rolagens-jogador', 'sessao/pedidos-jogador',
    'sessao/aviso-turno', 'sessao/campanhas', 'ui/tela', 'abas/historia', 'abas/origens', 'abas/personalidade',
    'nucleo/personalidade', 'abas/itens', 'abas/ajustes', 'idioma/cartao', 'abas/sessao', 'abas/sessao-mapa',
    'abas/sessao-pedidos', 'abas/sessao-pistas', 'abas/sessao-campanhas', 'abas/ajuda', 'ui/topo',
    'ui/computador', 'abas/lados', 'ui/colunas', 'ui/navegacao', 'ui/editor-valor', 'ui/edicao',
  ]; // fim de MODULOS
  const DADOS = [
    'regras', 'magias', 'caracteristicas', 'livro', 'armas', 'ataques-magia', 'criaturas', 'habilidades',
    'magias-xge', 'magias-tce', 'criaturas-tce', 'subclasses', 'regras-resumo', 'listas-tasha', 'equipamento',
    'opcoes', 'talentos', 'ajudantes', 'mestre-tasha', 'armadilhas', 'encontros-aleatorios', 'itens-comuns',
    'itens-tasha', 'descricoes-regras', 'ferramentas', 'origens', 'tempo-livre', 'subir-nivel', 'personalidade',
  ]; // fim de DADOS
  const links = document.createDocumentFragment();
  const antecipar = (href, extra) => links.append(Object.assign(document.createElement('link'), { href, ...extra }));
  for (const m of MODULOS) antecipar(`js/${m}.js`, { rel: 'modulepreload' });
  for (const d of DADOS) antecipar(`data/${d}.json`, { rel: 'preload', as: 'fetch', crossOrigin: '' });
  document.head.append(links);
}
