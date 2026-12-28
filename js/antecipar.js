// Só na primeira visita: pede de uma vez os módulos e dados que js/app.js usa ao abrir. Sem isto o navegador só descobre
// cada arquivo depois de ler o anterior, e numa rede lenta cada descoberta é uma espera a mais.
// Com o app já guardado no aparelho não há o que adiantar, e pedir tudo antes só atrasaria a primeira imagem.
// Listas geradas: node ferramentas/versao.js
if (!navigator.serviceWorker?.controller) {
  const MODULOS = [
    'app', 'idioma/iniciar', 'idioma/preferencia', 'regras', 'dados/carregar', 'dados/subclasses', 'guia',
    'icones', 'guia-regras', 'guia-busca', 'ui/ajuda-pagina', 'ajuda/ficha-pt', 'ajuda/ficha-en',
    'ajuda/mestre-pt', 'ajuda/mestre-en', 'mestre', 'mestre/combate', 'nucleo/cor', 'interface', 'ui/anunciar',
    'nucleo/sinais', 'nucleo/utilidades', 'mestre/estado', 'mestre/dados', 'mapa/regras', 'mapa/desenhos',
    'mapa/rascunho', 'mestre/cenas-regras', 'sessao/mapa', 'proprio/formato', 'proprio/acervo', 'nucleo/erros',
    'mestre/usos', 'nucleo/botoes', 'mestre/editar-combatente', 'proprio/catalogo', 'dados/equipamento',
    'dados/opcoes', 'dados/xp-nd', 'nucleo/catalogo', 'nucleo/fontes', 'proprio/editor', 'nucleo/estado',
    'armazenamento', 'nucleo/forma', 'proprio/usados', 'nucleo/ids', 'nucleo/favoritos', 'nucleo/acoes',
    'nucleo/campos', 'proprio/formularios', 'nucleo/habilidades', 'proprio/campos', 'proprio/janela',
    'nucleo/janela-escolha', 'magias/seletor', 'nucleo/calculos', 'nucleo/usos', 'nucleo/opcionais',
    'magias/etiquetas', 'nucleo/linha', 'proprio/marcas', 'ui/foco', 'proprio/detalhes', 'mestre/ficha-criatura',
    'proprio/uso', 'nucleo/origem', 'abas/caracteristicas', 'abas/escolhas', 'ui/desfazer',
    'abas/habilidades-usos', 'combate/recursos', 'abas/habilidades-lista', 'magias/lista', 'magias/linha-magia',
    'magias/conjurar', 'efeitos', 'combate/efeitos-ativos', 'dados-rolagem/manual', 'dados-rolagem/preferencias',
    'dados-rolagem/sorteio', 'combate/vida', 'dados-rolagem/rolagem', 'combate/efeitos-rolagem',
    'dados-rolagem/animacao', 'dados-rolagem/estilo', 'dados-rolagem/mesa', 'magias/ataques-prontos',
    'magias/descricao', 'abas/talentos', 'nucleo/talentos', 'abas/companheiros', 'nucleo/criaturas',
    'nucleo/adicionar', 'ui/listas', 'ui/cartoes', 'idioma/original', 'ui/ordem', 'ui/organizacao', 'ui/ao-lado',
    'abas/companheiro-linha', 'abas/ajudante', 'nucleo/ajudantes', 'mestre/entradas', 'mestre/movimentos',
    'mestre/folha', 'mestre/encontros', 'mestre/ao-vivo-pedidos', 'mestre/feito', 'sessao/feito',
    'sessao/pedidos', 'sessao/recados', 'sessao/acoes', 'sessao/entregas', 'mestre/ao-vivo', 'nuvem/config',
    'nuvem/conta', 'nuvem/firebase', 'nuvem/sincronia', 'sessao/publico', 'mestre/registro-texto',
    'mestre/diario', 'mestre/desenho', 'ui/gestos-abas-contas', 'ui/segmentado', 'mestre/convite',
    'mestre/ligacoes', 'ui/erros', 'mestre/ao-vivo-mapa', 'mapa/imagem', 'mestre/ao-vivo-rolagens',
    'sessao/minhas-rolagens', 'sessao/rolagens', 'mestre/anotar-rolagem', 'mestre/ao-vivo-recados',
    'mestre/ao-vivo-acoes', 'sessao/turno', 'mestre/area', 'sessao/conexao', 'mestre/desfazer',
    'mestre/lista-monstros', 'mestre/ficha-jogador', 'mestre/fichas-grupo', 'personagens/ficha-monstro',
    'mestre/ficha-enviada', 'proprio/trocas', 'proprio/pacote', 'mestre/monstro-enviado', 'mestre/cartao-sessao',
    'mestre/ordem', 'mestre/preparo', 'mestre/cenas', 'mestre/imagens', 'mestre/mapa', 'mapa/desenho',
    'mestre/mapa-desenho', 'mestre/mapa-envio', 'mestre/mapa-janela', 'mestre/mundo', 'mestre/referencia',
    'mestre/referencia-tasha', 'dados/mestre-tasha', 'mestre/referencia-astral', 'mestre/referencia-richten',
    'dados/referencia-mestre', 'mestre/mesa', 'mestre/roteiro', 'mestre/retrato', 'recorte', 'mestre/painel',
    'mestre/atacar', 'mestre/agora', 'mestre/mapa-gestos', 'mestre/registro', 'mestre/pedidos-folha',
    'mestre/entregas-folha', 'mestre/atalhos', 'mestre/conta', 'mestre/eventos', 'mestre/campanha',
    'abas/ajustes', 'pdf/preferencia', 'personagens/backup', 'nuvem/ui', 'nuvem/preferencias',
    'nuvem/preferencias-regras', 'nuvem/organizacao', 'nuvem/organizacao-regras', 'abas/acessibilidade',
    'idioma/cartao', 'abas/ajuda', 'ajuda/secoes', 'ajuda/versoes', 'mestre/grupo', 'mestre/cartao-convite',
    'mestre/cartao-personagem', 'mestre/previa-ficha', 'mestre/busca', 'ui/navegacao', 'dados-rolagem/bandeja',
    'personagens/lista', 'ui/folhas', 'personagens/guia-criacao', 'abas/ficha', 'nucleo/termo',
    'dados/descricoes-regras', 'abas/raca', 'ui/tour', 'personagens/guia-extras', 'personagens/backup-tudo',
    'ui/nota-rapida', 'abas/diario', 'abas/tempo-livre', 'nucleo/origens', 'abas/diario-links', 'ui/editor-valor',
    'ui/tela', 'abas/sessao-opcoes', 'sessao/opcoes-turno', 'abas/sessao-atacar', 'sessao/jogador', 'nuvem/salas',
    'sessao/mapa-jogador', 'sessao/rolagens-jogador', 'sessao/pedidos-jogador', 'sessao/acoes-jogador',
    'combate/descansos', 'combate/descanso-volta', 'sessao/do-mestre', 'sessao/recados-jogador',
    'sessao/aviso-turno', 'sessao/turno-jogador', 'abas/pericias', 'abas/ferramentas', 'nucleo/ferramentas',
    'abas/historia', 'abas/origens', 'abas/personalidade', 'nucleo/personalidade', 'abas/combate',
    'combate/forma-selvagem', 'abas/mesa', 'combate/condicoes', 'abas/mesa-favoritos', 'abas/mesa-mais',
    'abas/descricao-item', 'abas/mesa-sessao', 'abas/sessao-mapa', 'abas/sessao-pedidos', 'abas/sessao-pistas',
    'abas/sessao-turno', 'abas/sessao-magia', 'magias/cura', 'abas/sessao-recado', 'abas/sessao-campanhas',
    'sessao/campanhas', 'abas/magias', 'abas/itens', 'abas/sessao', 'ui/organizar', 'ui/topo', 'ui/computador',
    'ui/lateral', 'abas/lados', 'ui/colunas', 'ui/termos', 'combate/bonus-recebido', 'combate/busca-bonus',
    'pdf/gerar', 'pdf/dados-embutidos', 'pdf/preparar', 'pdf/html', 'pdf/extras', 'pdf/paginas', 'pdf/fontes-pdf',
    'pdf/campos', 'pdf/vetor', 'ui/adicionar', 'ui/atualizacao', 'ui/novidades', 'abas/itens-magicos',
    'abas/equipamento-livro', 'ui/eventos', 'ui/outras-abas', 'busca/janela', 'busca/indice',
    'personagens/subir-nivel', 'nucleo/nivel-regras', 'personagens/subir-nivel-passos', 'personagens/link',
    'personagens/link-nuvem', 'personagens/link-auto', 'personagens/visor-app', 'ui/edicao', 'ui/gestos',
    'ui/gestos-abas',
  ]; // fim de MODULOS
  const DADOS = [
    'regras', 'racas-livros', 'magias', 'caracteristicas', 'livro', 'armas', 'ataques-magia', 'criaturas',
    'habilidades', 'magias-xge', 'magias-tce', 'criaturas-tce', 'magias-aag', 'subclasses', 'regras-resumo',
    'equipamento', 'opcoes', 'listas-tasha', 'talentos', 'ajudantes', 'mestre-tasha', 'mestre-aag',
    'mestre-richten', 'armadilhas', 'encontros-aleatorios', 'itens-comuns', 'itens-tasha', 'itens-aag',
    'descricoes-regras', 'origens', 'tempo-livre', 'ferramentas', 'personalidade', 'subir-nivel',
  ]; // fim de DADOS
  const links = document.createDocumentFragment();
  const antecipar = (href, extra) => links.append(Object.assign(document.createElement('link'), { href, ...extra }));
  for (const m of MODULOS) antecipar(`js/${m}.js`, { rel: 'modulepreload' });
  for (const d of DADOS) antecipar(`data/${d}.json`, { rel: 'preload', as: 'fetch', crossOrigin: '' });
  document.head.append(links);
}
