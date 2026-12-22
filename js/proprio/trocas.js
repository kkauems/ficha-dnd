// Exportar e importar pacotes de conteúdo próprio (janela #proprio) e receber um pacote por link.
import { toast } from '../interface.js';
import { registrar } from '../nucleo/acoes.js';
import { $, baixarArquivo, esc } from '../nucleo/utilidades.js';
import { CATEGORIAS, nomeConteudo } from './formato.js';
import { guardarProprios, listarProprios } from './acervo.js';
import { compararPacote, contar, criarPacote, ehPacote, lerPacote, linkDoPacote, nomeArquivo, pacoteDoLink } from './pacote.js';
import { htmlConteudo, resumoConteudo } from './detalhes.js';
import { desenharJanela, irParaTela, registrarTela } from './janela.js';
import { atualizarFichas } from './uso.js';

const K_AUTOR = 'ficha-dnd:proprio-autor';
const MAX_ARQUIVO = 3000000;
const MAX_LINK = 12000; // acima disso os aplicativos de mensagem costumam cortar o link
const voltar = '<button type="button" class="link" data-acao="pp-voltar">‹ Voltar para a lista</button>';

// ---------- exportar ----------

let saida = { nome: '', autor: '', ids: new Set() };

registrarTela('exportar', {
  titulo: () => 'Exportar pacote',
  sub: () => 'Um arquivo ou link para outra pessoa pôr no app dela. Serve também de cópia de segurança.',
  corpo() {
    const lista = listarProprios();
    return `${voltar}
      <label class="campo"><span>Nome do pacote</span><input type="text" id="pp-nome" maxlength="80" value="${esc(saida.nome)}" placeholder="Ex.: Campanha das Ilhas" autocomplete="off"></label>
      <label class="campo"><span>Seu nome, para saberem de quem é (opcional)</span><input type="text" id="pp-autor" maxlength="60" value="${esc(saida.autor)}" autocomplete="off"></label>
      <h3>O que vai</h3>
      ${CATEGORIAS.map((c) => {
        const dela = lista.filter((x) => x.categoria === c.id);
        return dela.length ? `
          <div class="pp-escolher" role="group" aria-label="${c.plural}">
            ${dela.map((x) => `<label class="marcador"><input type="checkbox" data-pp-vai="${x.id}" ${saida.ids.has(x.id) ? 'checked' : ''}><span>${esc(nomeConteudo(x))} <small>${esc(resumoConteudo(x))}</small></span></label>`).join('')}
          </div>` : '';
      }).join('')}`;
  },
  rodape: () => `
    <button type="button" class="botao" data-acao="pp-link">Enviar por link</button>
    <button type="button" class="botao destaque" data-acao="pp-baixar">Baixar arquivo</button>`,
});

registrar('pp-exportar', () => {
  let autor = '';
  try { autor = localStorage.getItem(K_AUTOR) || ''; } catch { /* sem armazenamento */ }
  saida = { nome: '', autor, ids: new Set(listarProprios().map((x) => x.id)) };
  irParaTela('exportar');
});

/** O pacote com o que está marcado, ou null (e um aviso) se não há nada. */
function montar() {
  saida.nome = $('#pp-nome').value;
  saida.autor = $('#pp-autor').value;
  try { localStorage.setItem(K_AUTOR, saida.autor); } catch { /* sem espaço */ }
  const itens = listarProprios().filter((x) => saida.ids.has(x.id));
  if (!itens.length) { toast('Marque pelo menos um conteúdo.', 'aviso'); return null; }
  return criarPacote(itens, saida);
}
registrar('pp-baixar', () => {
  const p = montar();
  if (!p) return;
  baixarArquivo(new File([JSON.stringify(p, null, 1)], nomeArquivo(p.nome), { type: 'application/json' }));
  toast(`Pacote baixado: ${contar(p.itens)}`, 'sucesso');
});
registrar('pp-link', async () => {
  const p = montar();
  if (!p) return;
  if (!('CompressionStream' in window)) return toast('Este navegador não consegue criar o link. Baixe o arquivo.', 'erro');
  const link = await linkDoPacote(p);
  if (link.length > MAX_LINK) return toast('É conteúdo demais para um link. Baixe o arquivo ou marque menos coisas.', 'aviso', { duracao: 6000 });
  try {
    if (navigator.share) await navigator.share({ title: p.nome, url: link });
    else { await navigator.clipboard.writeText(link); toast('Link copiado', 'sucesso'); }
  } catch (e) {
    if (e.name !== 'AbortError') toast('Não consegui enviar o link. Baixe o arquivo.', 'erro');
  }
});

// ---------- importar ----------

let entrada = null; // { nome, autor, itens, descartados, grupos }
let trocarMudados = false;

registrarTela('importar', {
  titulo: () => entrada.nome,
  sub: () => `${entrada.autor ? `De ${entrada.autor}. ` : ''}${contar(entrada.itens)}. Nada entra antes de você confirmar.`,
  corpo() {
    const { novos, mudaram, jaTem } = entrada.grupos;
    const secao = (titulo, lista) => (lista.length ? `<h3>${titulo}</h3><div class="pp-previa">${lista.map((x) => `
      <details><summary><b>${esc(nomeConteudo(x))}</b><small>${esc(resumoConteudo(x))}</small></summary>${htmlConteudo(x)}</details>`).join('')}</div>` : '');
    return `
      ${secao('Novos', novos)}
      ${mudaram.length ? `${secao('Diferentes dos que você já tem', mudaram)}
        <label class="marcador"><input type="checkbox" id="pp-trocar" ${trocarMudados ? 'checked' : ''}><span>Trocar os meus por ${mudaram.length > 1 ? 'estes' : 'este'}</span></label>` : ''}
      ${secao('Você já tem', jaTem)}
      ${entrada.descartados ? `<p class="dica">${entrada.descartados} ${entrada.descartados > 1 ? 'conteúdos do arquivo não serviram e ficaram' : 'conteúdo do arquivo não serviu e ficou'} de fora.</p>` : ''}`;
  },
  rodape() {
    const n = entrada.grupos.novos.length + (trocarMudados ? entrada.grupos.mudaram.length : 0);
    return `<button type="button" class="botao" data-acao="pp-voltar">Cancelar</button>
      <button type="button" class="botao destaque" data-acao="pp-confirmar" ${n ? '' : 'disabled'}>${n ? `Importar ${n}` : 'Nada para importar'}</button>`;
  },
  aoSair: () => { trocarMudados = false; },
});

/** Mostra o pacote para a pessoa conferir. Aceita texto ou objeto; lança Error se não for um pacote. */
export function conferirPacote(texto) {
  const p = lerPacote(texto);
  entrada = { ...p, grupos: compararPacote(p.itens) };
  trocarMudados = false;
  irParaTela('importar');
}

/** O arquivo escolhido é um pacote? Se for, abre a conferência e devolve true (usado também por "Importar ficha"). */
export async function importarSePacote(arquivo) {
  if (arquivo.size > MAX_ARQUIVO) return false;
  let d = null;
  try { d = JSON.parse(await arquivo.text()); } catch { return false; }
  if (!ehPacote(d)) return false;
  conferirPacote(d);
  return true;
}

registrar('pp-importar', () => $('#arquivo-proprio').click());
registrar('pp-confirmar', () => {
  const { novos, mudaram } = entrada.grupos;
  const antigos = trocarMudados ? listarProprios().filter((x) => mudaram.some((m) => m.id === x.id)) : [];
  const entram = [...novos, ...(trocarMudados ? mudaram : [])];
  const erro = guardarProprios(entram);
  if (erro) return toast(erro, 'erro', { duracao: 7000 });
  for (const a of antigos) {
    const depois = entram.find((x) => x.id === a.id);
    if (depois.categoria === a.categoria) atualizarFichas(a, depois);
  }
  irParaTela('lista');
  toast(`Importado: ${contar(entram)}`, 'sucesso');
});

document.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.id === 'pp-trocar') { trocarMudados = el.checked; desenharJanela({ manter: true }); } else if (el.dataset?.ppVai) {
    if (el.checked) saida.ids.add(el.dataset.ppVai); else saida.ids.delete(el.dataset.ppVai);
  } else if (el.id === 'arquivo-proprio') {
    const arquivo = el.files?.[0];
    if (!arquivo) return;
    try {
      if (arquivo.size > MAX_ARQUIVO) throw new Error('o arquivo é grande demais para ser um pacote de conteúdo.');
      conferirPacote(await arquivo.text());
    } catch (e) {
      toast(`Não consegui importar: ${e.message}`, 'erro', { duracao: 6000 });
    } finally { el.value = ''; }
  }
});

/** O app foi aberto por um link de pacote (#conteudo=)? Mostra para conferir e devolve true. */
export async function receberPacoteDoLink() {
  const { hash } = location;
  if (!hash.startsWith('#conteudo=')) return false;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const p = await pacoteDoLink(hash);
    entrada = { ...p, grupos: compararPacote(p.itens) };
    trocarMudados = false;
    irParaTela('importar');
  } catch (e) {
    toast(`Não consegui abrir o pacote: ${e.message}`, 'erro', { duracao: 6000 });
  }
  return true;
}
