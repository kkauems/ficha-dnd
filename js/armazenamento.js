// Salva a ficha no próprio aparelho (localStorage) e faz backup em JSON.
import { normalizarForma } from './nucleo/forma.js';
import { lerCor } from './nucleo/cor.js';
import { fichaNova, novaClasse, novoUid, CLASSES, RACAS, ATRIBUTOS } from './regras.js';
import { ehProprio, normalizarLista } from './proprio/formato.js';
import { conteudoDaFicha } from './proprio/usados.js';
import { ID_ACERVO } from './proprio/acervo.js';
import { bonusSeguro, fotoSegura, limparIds } from './nucleo/ids.js';
import { limparFavoritos } from './nucleo/favoritos.js';
import { ErroApp, SEM_ESPACO } from './nucleo/erros.js';

// Cada personagem fica numa chave própria; o índice guarda a ordem da lista.
const CHAVE_ANTIGA = 'ficha-dnd:personagem'; // versões com um personagem só
const CHAVE_INDICE = 'ficha-dnd:personagens';
const CHAVE_ATUAL = 'ficha-dnd:atual';
const CHAVE_BACKUP_ANTIGA = 'ficha-dnd:ultimoBackup';
export const chavePersonagem = (id) => `ficha-dnd:p:${id}`;
const chaveBackup = (id) => `ficha-dnd:backup:${id}`;

export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Junta dados salvos com os padrões, para fichas antigas ganharem campos novos. */
function mesclar(padrao, salvo) {
  if (Array.isArray(padrao)) return Array.isArray(salvo) ? salvo : padrao;
  if (padrao && typeof padrao === 'object') {
    const saida = { ...padrao };
    if (salvo && typeof salvo === 'object' && !Array.isArray(salvo)) {
      for (const k of Object.keys(salvo)) {
        saida[k] = k in padrao ? mesclar(padrao[k], salvo[k]) : salvo[k];
      }
    }
    return saida;
  }
  if (salvo === undefined || salvo === null) return padrao;
  if (typeof padrao === 'number') {
    const n = Number(salvo);
    return Number.isFinite(n) ? n : padrao;
  }
  if (typeof padrao === 'boolean') return Boolean(salvo);
  if (typeof padrao === 'string') return String(salvo);
  return salvo;
}

/** Converte fichas da versão 1 (uma classe só) para o formato com várias classes. */
function migrarV1(dados) {
  if (Array.isArray(dados.classes)) return dados;
  const nomeAntigo = String(dados.classe || '').trim();
  const preset = CLASSES.find((c) => c.nome.toLowerCase() === nomeAntigo.toLowerCase());
  const classe = novaClasse(preset ? preset.id : '');
  classe.nome = nomeAntigo;
  classe.nivel = Number(dados.nivel) || 1;
  if (dados.dadosVida?.tipo) classe.dv = dados.dadosVida.tipo;
  classe.dvUsados = Number(dados.dadosVida?.usados) || 0;
  if (dados.magia?.atr) classe.atrConj = dados.magia.atr;
  // Ficha antiga com espaços preenchidos à mão: mantém o modo manual.
  const temEspacos = (dados.magia?.espacos || []).some((e) => Number(e?.total) > 0);
  const temMagias = (dados.magia?.lista || []).length > 0;
  if (!preset && (temEspacos || temMagias)) classe.conj = 'completa';
  const novo = { ...dados, classes: [classe] };
  novo.magia = { ...(dados.magia || {}), espacosAuto: !temEspacos };
  novo.magia.lista = (dados.magia?.lista || []).map((m) => ({ ...m, classeUid: classe.uid }));
  delete novo.classe;
  delete novo.nivel;
  delete novo.dadosVida;
  delete novo.magia.atr;
  return novo;
}

/**
 * Texto colado de outros apps costuma vir com espaço duro (NBSP) no lugar do espaço comum.
 * Com ele o navegador não quebra a linha entre as palavras e acaba cortando no meio delas.
 */
function trocarEspacoDuro(v) {
  if (typeof v === 'string') return v.startsWith('data:') ? v : v.replace(/[\u00a0\u2007\u202f]/g, ' ');
  if (Array.isArray(v)) return v.map(trocarEspacoDuro);
  if (v && typeof v === 'object') { for (const k of Object.keys(v)) v[k] = trocarEspacoDuro(v[k]); }
  return v;
}

export function normalizar(dadosBrutos) {
  const dados = migrarV1(limparIds(dadosBrutos));
  const ficha = mesclar(fichaNova(), dados);
  ficha.versao = fichaNova().versao;
  ficha.cor = lerCor(ficha.cor);
  if (!ficha.id || typeof ficha.id !== 'string') ficha.id = novoId();
  ficha.classes = (ficha.classes.length ? ficha.classes : [novaClasse()])
    .map((c) => mesclar(novaClasse(c.classe), c));
  // Artífice de antes do Caldeirão de Tasha entrar no app: a subclasse era só um nome digitado.
  for (const c of ficha.classes) if (c.classe === 'artifice' && !c.subclasse && c.subclasseNome) c.subclasse = 'outra';
  if (!ficha.racaId && ficha.raca) {
    const r = RACAS.find((x) => x.nome.toLowerCase() === ficha.raca.trim().toLowerCase());
    ficha.racaId = r ? r.id : 'outra';
  }
  ficha.ajuda.links = ficha.ajuda.links.map((l) => ({ titulo: String(l?.titulo || ''), url: String(l?.url || '') }));
  ficha.inventario = ficha.inventario.map((it) => ({
    ...it,
    uid: it?.uid || novoUid(),
    proprio: ehProprio(it?.proprio) ? it.proprio : '',
    descricao: String(it?.descricao || ''),
    magico: Boolean(it?.magico), sintonia: Boolean(it?.sintonia), sintonizado: Boolean(it?.sintonizado),
    bonus: {
      ca: Number(it?.bonus?.ca) || 0, desloc: Number(it?.bonus?.desloc) || 0,
      ataqueMagia: Number(it?.bonus?.ataqueMagia) || 0, cdMagia: Number(it?.bonus?.cdMagia) || 0,
      ataque: String(it?.bonus?.ataque ?? ''), dano: String(it?.bonus?.dano ?? ''), resist: String(it?.bonus?.resist ?? ''),
      // Antes era um ataque só (ataqueUid); agora: todos, nenhum ou os marcados.
      alcance: ['todos', 'alguns', 'nenhum'].includes(it?.bonus?.alcance) ? it.bonus.alcance : (it?.bonus?.ataqueUid ? 'alguns' : 'todos'),
      ataques: Array.isArray(it?.bonus?.ataques) ? it.bonus.ataques.map(String) : (it?.bonus?.ataqueUid ? [String(it.bonus.ataqueUid)] : []),
    },
  }));
  ficha.ataques = ficha.ataques.map((a) => ({ descricao: '', ...a, uid: a.uid || novoUid() }));
  ficha.magia.lista = ficha.magia.lista.map((m) => ({
    ...m,
    uid: m.uid || novoUid(),
    nivel: Math.min(9, Math.max(0, Math.floor(Number(m.nivel)) || 0)),
    oculta: Boolean(m.oculta),
    tags: Array.isArray(m.tags) ? m.tags : [],
  }));
  if (!ficha.sobrescritas || typeof ficha.sobrescritas !== 'object' || Array.isArray(ficha.sobrescritas)) {
    ficha.sobrescritas = {};
  }
  // Garante 9 níveis de espaços de magia.
  const espacos = ficha.magia.espacos;
  ficha.magia.espacos = Array.from({ length: 9 }, (_, i) => ({
    total: Number(espacos[i]?.total) || 0,
    usados: Number(espacos[i]?.usados) || 0,
  }));
  const extras = ficha.magia.extras;
  ficha.magia.extras = Array.from({ length: 9 }, (_, i) => Math.max(0, Number(extras[i]) || 0));
  ficha.recursos = ficha.recursos
    .filter((r) => r && typeof r === 'object')
    .map((r) => ({
      uid: r.uid || novoUid(), nome: String(r.nome || ''), preset: String(r.preset || ''),
      classeUid: String(r.classeUid || ''), max: Number(r.max) || 0, usados: Number(r.usados) || 0,
      recarga: ['auto', 'curto', 'longo', 'nenhum'].includes(r.recarga) ? r.recarga : 'longo',
      descricao: String(r.descricao || ''), hab: String(r.hab || ''), ...(r.usos ? { usos: String(r.usos) } : {}),
    }));
  ficha.racaBonusEm = { raca: String(ficha.racaBonusEm?.raca || ''), em: (Array.isArray(ficha.racaBonusEm?.em) ? ficha.racaBonusEm.em : []).map((x) => (x === '-' || ATRIBUTOS.some((a) => a.id === x) ? x : '')) };
  ficha.talentos = ficha.talentos
    .filter((x) => x && typeof x === 'object' && x.id)
    .map((x) => ({ uid: x.uid || novoUid(), id: String(x.id), atr: String(x.atr || ''), pericia: String(x.pericia || ''), nota: String(x.nota || ''), ...(Number(x.pv) ? { pv: Number(x.pv) } : {}), ...(x.ganhou === 0 ? { ganhou: 0 } : {}) }));
  ficha.ferramentas = ficha.ferramentas
    .filter((x) => x && typeof x === 'object' && x.id)
    .map((x) => ({ uid: x.uid || novoUid(), id: String(x.id), nivel: x.nivel === 2 ? 2 : 1, atr: ATRIBUTOS.some((a) => a.id === x.atr) ? x.atr : '', nota: String(x.nota || '') }));
  ficha.caracteristicas = ficha.caracteristicas
    .filter((c) => c && typeof c === 'object')
    .map((c) => ({ uid: c.uid || novoUid(), nome: String(c.nome || ''), origem: String(c.origem || ''), tipo: ['A', 'B', 'R', 'E', 'P', 'M'].includes(c.tipo) ? c.tipo : 'P', descricao: String(c.descricao || '') }));
  // Recursos ligados a uma característica sua que não servem mais: de característica apagada, sem nome ou sem usos.
  const donos = new Map(ficha.caracteristicas.map((c) => [c.uid, c]));
  ficha.recursos = ficha.recursos.filter((r) => {
    if (!r.hab || r.preset || r.hab.includes('|')) return true;
    const dono = donos.get(r.hab);
    return Boolean(dono && dono.nome.trim() && r.max > 0);
  });
  ficha.favoritos = limparFavoritos(ficha.favoritos);
  if (!ficha.notasCarac || typeof ficha.notasCarac !== 'object' || Array.isArray(ficha.notasCarac)) ficha.notasCarac = {};
  const lista = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const txt = (v) => String(v ?? '');
  const dia = ficha.diario;
  ficha.diario = {
    campanha: txt(dia.campanha), mestre: txt(dia.mestre),
    sessoes: lista(dia.sessoes).map((x) => ({ uid: x.uid || novoUid(), titulo: txt(x.titulo), data: txt(x.data), resumo: txt(x.resumo), loot: txt(x.loot) })),
    missoes: lista(dia.missoes).map((x) => ({ uid: x.uid || novoUid(), titulo: txt(x.titulo), quem: txt(x.quem), notas: txt(x.notas), feita: Boolean(x.feita) })),
    npcs: lista(dia.npcs).map((x) => ({ uid: x.uid || novoUid(), nome: txt(x.nome), papel: txt(x.papel), local: txt(x.local), atitude: ['aliado', 'neutro', 'hostil'].includes(x.atitude) ? x.atitude : '', notas: txt(x.notas) })),
    tempoLivre: lista(dia.tempoLivre).filter((x) => x.atividade).map((x) => ({ uid: x.uid || novoUid(), atividade: txt(x.atividade), data: txt(x.data), dias: Math.max(0, Number(x.dias) || 0), custo: Math.max(0, Number(x.custo) || 0), complicacao: txt(x.complicacao), resultado: txt(x.resultado) })),
    treinos: lista(dia.treinos).map((x) => {
      const meta = Math.max(1, Number(x.meta) || 250), dias = Math.min(meta, Math.max(0, Number(x.dias) || 0));
      return { uid: x.uid || novoUid(), alvo: txt(x.alvo), meta, custoDia: Math.max(0, Number(x.custoDia) || 0), dias, feito: dias >= meta };
    }),
  };
  ficha.historia.foto = fotoSegura(ficha.historia.foto);
  ficha.historia.origem = lista(ficha.historia.origem).filter((x) => x.tabela).map((x) => ({ uid: x.uid || novoUid(), tabela: txt(x.tabela), texto: txt(x.texto), nota: txt(x.nota) }));
  const num = (v, padrao = 0) => (Number.isFinite(Number(v)) ? Number(v) : padrao);
  ficha.companheiros = lista(ficha.companheiros).map((x) => ({
    uid: x.uid || novoUid(), criatura: txt(x.criatura), nome: txt(x.nome), papel: txt(x.papel) || 'companheiro',
    ca: num(x.ca, 10), pvMax: num(x.pvMax, 1), pv: num(x.pv, num(x.pvMax, 1)), desloc: txt(x.desloc),
    atr: Object.fromEntries(['for', 'des', 'con', 'int', 'sab', 'car'].map((a) => [a, num(x.atr?.[a], 10)])),
    sentidos: txt(x.sentidos), notas: txt(x.notas),
    acoes: lista(x.acoes).map((a) => ({ n: txt(a.n), acerto: num(a.acerto), dano: txt(a.dano), tipo: txt(a.tipo), ...(a.semAcerto ? { semAcerto: true } : {}) })),
    ...(x.circulo ? { circulo: num(x.circulo) } : {}),
    ...(x.ajudante ? { ajudante: txt(x.ajudante), ajudanteNivel: num(x.ajudanteNivel) } : {}),
    ...(x.escala && typeof x.escala === 'object' ? { escala: { id: txt(x.escala.id), chave: txt(x.escala.chave), pv: num(x.escala.pv) } } : {}),
  }));
  // O antigo campo de texto livre de características vira um item da lista (um lugar só).
  if (String(ficha.tracos || '').trim()) {
    ficha.caracteristicas.push({ uid: novoUid(), nome: 'Outras anotações', origem: '', tipo: 'P', descricao: String(ficha.tracos).trim() });
    ficha.tracos = '';
  }
  ficha.caAlt = lista(ficha.caAlt).filter((x) => x && typeof x === 'object').map((x) => ({ uid: x.uid || novoUid(), nome: txt(x.nome), valor: num(x.valor, 10) }));
  ficha.caAtiva = ficha.caAlt.some((x) => x.uid === ficha.caAtiva) ? ficha.caAtiva : '';
  ficha.efeitos = lista(ficha.efeitos).filter((e) => e && typeof e === 'object').map((e) => ({
    uid: e.uid || novoUid(), nome: txt(e.nome) || 'Efeito', srd: txt(e.srd), nivel: num(e.nivel),
    alvos: lista(e.alvos).filter((a) => ['eu', 'comp', 'outro'].includes(a?.tipo)).map((a) => ({ tipo: a.tipo, uid: txt(a.uid), nome: txt(a.nome) })),
    ...(e.custom && typeof e.custom === 'object' ? { custom: bonusSeguro(e.custom) } : {}),
    conc: Boolean(e.conc), proprio: e.proprio !== false, total: Math.max(0, num(e.total)), restam: Math.max(0, num(e.restam)),
    aplicado: { pvMax: num(e.aplicado?.pvMax), comp: { ...(e.aplicado?.comp || {}) }, cond: txt(e.aplicado?.cond), temp: num(e.aplicado?.temp) },
  }));
  ficha.proprio = normalizarLista(ficha.proprio);
  ficha.forma = normalizarForma(ficha.forma);
  if (ficha.arquivada !== true) delete ficha.arquivada; // só existe nas que estão no arquivo
  ficha.condicoes = ficha.condicoes.filter((c) => typeof c === 'string');
  ficha.exaustao = Math.min(6, Math.max(0, Math.floor(ficha.exaustao) || 0));
  ficha.morte.sucessos = Math.min(3, Math.max(0, ficha.morte.sucessos || 0));
  ficha.morte.falhas = Math.min(3, Math.max(0, ficha.morte.falhas || 0));
  return trocarEspacoDuro(ficha);
}

function lerJSON(chave) {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? JSON.parse(bruto) : null;
  } catch (e) {
    console.warn('Não consegui ler', chave, e);
    return null;
  }
}

function gravar(chave, valor) {
  try {
    localStorage.setItem(chave, typeof valor === 'string' ? valor : JSON.stringify(valor));
    return true;
  } catch (e) {
    window.dispatchEvent(new CustomEvent('ficha-erro', { detail: e }));
    return false;
  }
}

/** Passa a ficha única das versões antigas para a lista de personagens. */
function migrarParaLista() {
  const antiga = lerJSON(CHAVE_ANTIGA);
  const ids = [];
  if (antiga && typeof antiga === 'object') {
    const ficha = normalizar(antiga);
    if (gravar(chavePersonagem(ficha.id), ficha)) {
      ids.push(ficha.id);
      localStorage.setItem(CHAVE_ATUAL, ficha.id);
      const backup = localStorage.getItem(CHAVE_BACKUP_ANTIGA);
      if (backup) localStorage.setItem(chaveBackup(ficha.id), backup);
    }
  }
  gravar(CHAVE_INDICE, ids);
  if (ids.length) {
    localStorage.removeItem(CHAVE_ANTIGA);
    localStorage.removeItem(CHAVE_BACKUP_ANTIGA);
  }
  return ids;
}

function idsSalvos() {
  const ids = lerJSON(CHAVE_INDICE);
  if (!Array.isArray(ids)) return migrarParaLista();
  return ids.filter((id) => typeof id === 'string' && id !== ID_ACERVO && localStorage.getItem(chavePersonagem(id)) !== null);
}

/** Lê um personagem pelo id (ou null se não existir). */
export function lerPersonagem(id) {
  const dados = lerJSON(chavePersonagem(id));
  let ficha = null;
  try { ficha = dados && typeof dados === 'object' ? normalizar(dados) : null; } catch (e) { console.warn('Ficha danificada', id, e); }
  if (!ficha) return null;
  ficha.id = id;
  conhecida.set(ficha, JSON.stringify({ ...ficha, proprio: conteudoDaFicha(ficha) }));
  return ficha;
}

/** Fichas da lista que não abrem: [{id, texto}]. O texto continua guardado, para a pessoa poder baixar. */
export const fichasDanificadas = () => idsSalvos().filter((id) => !lerPersonagem(id)).map((id) => ({ id, texto: lerTextoPersonagem(id) }));

/** Todos os personagens salvos, na ordem da lista. */
export function listarPersonagens() {
  return idsSalvos().map(lerPersonagem).filter(Boolean);
}

/** A ficha que abre quando a atual some: de preferência uma que não está no arquivo. */
export function primeiraDaLista() {
  const lista = listarPersonagens();
  return lista.find((f) => !f.arquivada) || lista[0] || null;
}

/** Põe a ficha no arquivo ou a tira de lá. Ela continua salva e sincronizada. Devolve false se não deu para gravar. */
export function marcarArquivada(ficha, sim) {
  if (sim) ficha.arquivada = true; else delete ficha.arquivada;
  return salvarAgora(ficha);
}

/** Abre o último personagem usado (ou cria o primeiro). */
export function carregar() {
  const atual = localStorage.getItem(CHAVE_ATUAL);
  const salva = (idsSalvos().includes(atual) && lerPersonagem(atual)) || primeiraDaLista();
  if (salva) return salva;
  const ficha = fichaNova();
  ficha.id = novoId();
  salvarAgora(ficha);
  definirAtual(ficha.id);
  return ficha;
}

export function definirAtual(id) {
  localStorage.setItem(CHAVE_ATUAL, id);
}

// Como cada ficha aberta estava na última vez em que foi lida ou gravada aqui. Sem mudança, não grava:
// uma aba parada não pode pôr a versão velha por cima do que outra aba (ou a nuvem) escreveu.
const conhecida = new WeakMap();
let timer = null;
let pendente = null;
export function salvar(ficha) {
  clearTimeout(timer);
  pendente = ficha;
  timer = setTimeout(() => salvarAgora(ficha), 250);
}

/** Grava o que ainda esperava o atraso (antes de comparar com a nuvem). */
export function gravarPendente() {
  if (pendente) salvarAgora(pendente);
}

export function descartarPendente() {
  clearTimeout(timer);
  pendente = null;
}

/** Grava a ficha. Devolve false se não deu (aparelho sem espaço ou ficha excluída em outro lugar). */
export function salvarAgora(ficha) {
  descartarPendente();
  if (!ficha.id) ficha.id = novoId();
  ficha.proprio = conteudoDaFicha(ficha);
  const texto = JSON.stringify(ficha);
  const antes = conhecida.get(ficha);
  if (antes === texto) return true;
  if (antes && localStorage.getItem(chavePersonagem(ficha.id)) === null) return false;
  if (!gravar(chavePersonagem(ficha.id), texto)) return false;
  conhecida.set(ficha, texto);
  entrarNaLista(ficha.id);
  avisarMudanca(ficha.id);
  return true;
}

function entrarNaLista(id) {
  const ids = lerJSON(CHAVE_INDICE);
  const lista = Array.isArray(ids) ? ids : [];
  if (!lista.includes(id)) {
    lista.push(id);
    gravar(CHAVE_INDICE, lista);
  }
}

/** Avisa a sincronização com a nuvem (js/nuvem) que esta ficha mudou ou saiu da lista. */
function avisarMudanca(id) {
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') window.dispatchEvent(new CustomEvent('ficha-gravada', { detail: id }));
}

export const idsPersonagens = idsSalvos;
export const lerTextoPersonagem = (id) => localStorage.getItem(chavePersonagem(id));

/** Ficha de um app mais novo: abrir aqui apagaria os campos que este não conhece. */
function exigirVersao(dados) {
  if (Number(dados.versao) > fichaNova().versao) throw new ErroApp('esta ficha é de uma versão mais nova do app. Atualize o app neste aparelho');
}

/** Grava o texto de uma ficha vinda da nuvem, sem avisar a sincronização. */
export function gravarTextoPersonagem(id, texto) {
  let dados = null;
  try { dados = JSON.parse(texto); } catch { /* texto de fora: grava como está */ }
  if (dados) exigirVersao(dados);
  // A nuvem cortou a foto para caber: a deste aparelho continua.
  if (dados?.historia?.fotoOmitida) {
    delete dados.historia.fotoOmitida;
    let aqui = '';
    try { aqui = JSON.parse(lerTextoPersonagem(id))?.historia?.foto || ''; } catch { /* não há ficha aqui */ }
    dados.historia.foto = dados.historia.foto || aqui;
    texto = JSON.stringify(dados);
  }
  if (!gravar(chavePersonagem(id), texto)) throw new ErroApp(SEM_ESPACO);
  entrarNaLista(id);
  avisarTrocaPorFora(id);
}

/** A ficha mudou sem ser pela tela (nuvem): quem a tem aberta relê (js/ui/outras-abas.js). */
function avisarTrocaPorFora(id) {
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') window.dispatchEvent(new CustomEvent('ficha-trocada', { detail: id }));
}

export function apagarPersonagemLocal(id) {
  const ids = lerJSON(CHAVE_INDICE) || [];
  gravar(CHAVE_INDICE, ids.filter((x) => x !== id));
  localStorage.removeItem(chavePersonagem(id));
  avisarTrocaPorFora(id);
}

/** Guarda um personagem novo (com id novo) no fim da lista. */
export function adicionarPersonagem(ficha) {
  ficha.id = novoId();
  conhecida.delete(ficha); // ficha já lida (duplicar): com id novo, não é uma excluída em outro lugar
  if (!salvarAgora(ficha)) throw new ErroApp(SEM_ESPACO);
  return ficha;
}

/** Tira o personagem da lista. Devolve a posição dele, para poder desfazer. */
export function excluirPersonagem(id) {
  descartarPendente();
  const ids = lerJSON(CHAVE_INDICE) || [];
  const pos = ids.indexOf(id);
  gravar(CHAVE_INDICE, ids.filter((x) => x !== id));
  localStorage.removeItem(chavePersonagem(id));
  localStorage.removeItem(chaveBackup(id));
  avisarMudanca(id);
  return pos;
}

/** Devolve um personagem excluído para a lista, na posição antiga. */
export function restaurarPersonagem(ficha, pos, backup) {
  gravar(chavePersonagem(ficha.id), ficha);
  const ids = (lerJSON(CHAVE_INDICE) || []).filter((x) => x !== ficha.id);
  ids.splice(pos < 0 ? ids.length : pos, 0, ficha.id);
  gravar(CHAVE_INDICE, ids);
  if (backup) localStorage.setItem(chaveBackup(ficha.id), backup);
  avisarMudanca(ficha.id);
}

export function lerBackup(id) {
  return localStorage.getItem(chaveBackup(id));
}

export function marcarBackup(id) {
  try { localStorage.setItem(chaveBackup(id), String(Date.now())); } catch { /* sem espaço: o arquivo já foi baixado */ }
}

/** Pede ao navegador para não apagar os dados sozinho (quando suportado). */
export async function pedirArmazenamentoPersistente() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    /* sem suporte: segue normalmente */
  }
}

export function nomeDoArquivo(ficha) {
  const nome = (ficha.nome || 'personagem').trim().replace(/[^\p{L}\p{N}_-]+/gu, '-');
  return `ficha-${nome}-${new Date().toISOString().slice(0, 10)}.json`;
}

export function exportarJSON(ficha) {
  const blob = new Blob([JSON.stringify(ficha, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeDoArquivo(ficha);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importarJSON(arquivo) {
  const texto = await arquivo.text();
  let dados;
  try { dados = JSON.parse(texto); } catch { throw new ErroApp('o arquivo está danificado ou não é uma ficha. Use o arquivo .json baixado pelo app ou a ficha em PDF'); }
  if (!dados || typeof dados !== 'object' || Array.isArray(dados) || !dados.atr) {
    throw new ErroApp('este arquivo não é uma ficha. Use o arquivo .json baixado pelo app ou a ficha em PDF');
  }
  exigirVersao(dados);
  const ficha = normalizar(dados);
  ficha.id = novoId(); // entra como personagem novo, sem sobrescrever nenhum
  delete ficha.arquivada; // e à vista, na lista
  return ficha;
}
