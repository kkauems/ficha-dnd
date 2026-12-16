// Escolhas de classe e raça (invocações, metamagia, estilos de luta, ancestralidade...)
// mostradas na aba Características. A janela de escolher (abrir-opcoes, es-opcao) ainda está no app.js.
import { GRUPOS_OPCOES } from '../dados/opcoes.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { classePorUid, nomeClasse, get } from '../nucleo/calculos.js';
import { esc } from '../nucleo/utilidades.js';

/** Grupos de escolha que valem para uma classe da ficha agora. */
export function gruposDaClasse(c) {
  const n = Number(c.nivel) || 0;
  return GRUPOS_OPCOES.filter((g) => g.classe === c.classe && (!g.sub || g.sub === c.subclasse) && g.qtd(n, c) > 0);
}
export const gruposDaRaca = () => GRUPOS_OPCOES.filter((g) => g.raca && g.raca === ficha.racaId);
export const grupoPorId = (id) => GRUPOS_OPCOES.find((g) => g.id === id);

export function escolhasDe(grupo, classeUid) {
  const dono = classeUid ? classePorUid(classeUid)?.escolhas : ficha.escolhasRaca;
  return dono?.[grupo.id] || [];
}

/** Por que uma opção ainda não pode ser escolhida (ou '' se pode). */
export function bloqueioOpcao(x, c) {
  if (!c) return '';
  const n = Number(c.nivel) || 0;
  if (x.nivel && n < x.nivel) return `Requer ${nomeClasse(c)} nível ${x.nivel}.`;
  if (x.pacto && !(c.escolhas?.pacto || []).includes(x.pacto)) {
    const p = grupoPorId('pacto').itens.find((i) => i.id === x.pacto);
    return `Requer ${p?.nome || 'Dádiva do Pacto'}.`;
  }
  if (x.rajada && !ficha.magia.lista.some((m) => m.srd === 'eldritch-blast')) return 'Requer o truque Rajada Mística.';
  return '';
}

export function blocoEscolhas(grupos, c) {
  if (!grupos.length) return '';
  return grupos.map((g) => {
    const uid = c?.uid || '';
    const qtd = c ? g.qtd(Number(c.nivel) || 0, c) : g.qtd(get('nivelTotal'));
    const atuais = escolhasDe(g, uid);
    const itens = atuais.map((id) => g.itens.find((x) => x.id === id)).filter(Boolean);
    const invalidos = itens.filter((x) => bloqueioOpcao(x, c));
    const falta = qtd - itens.length;
    return `
      <div class="escolhas" data-g="${g.id}">
        <h3>${esc(g.nome)} <small class="${falta < 0 ? 'excesso' : ''}">${itens.length}/${qtd}</small></h3>
        <ul class="lista-escolhas">${itens.map((x) => `
          <li>
            <div><b>${esc(x.nome)}</b><small>${esc(x.efeito)}${x.custo ? ` · ${x.custo} PF` : ''}</small>
              ${invalidos.includes(x) ? `<small class="aviso-lista">${esc(bloqueioOpcao(x, c))}</small>` : ''}</div>
            <button class="icone perigo" data-acao="tirar-opcao" data-g="${g.id}" data-classe="${uid}" data-id="${x.id}" aria-label="Remover ${esc(x.nome)}">✕</button>
          </li>`).join('')}</ul>
        ${falta > 0 ? `<button class="botao largo" data-acao="abrir-opcoes" data-g="${g.id}" data-classe="${uid}">+ Escolher ${falta === 1 ? '' : `(faltam ${falta})`}</button>` : ''}
        ${falta < 0 ? `<p class="dica">Você tem ${-falta} a mais do que o nível permite.</p>` : ''}
      </div>`;
  }).join('');
}

/** Texto curto das escolhas, para o PDF. */
export function textoEscolhas(grupos, c) {
  return grupos.map((g) => {
    const nomes = escolhasDe(g, c?.uid || '').map((id) => g.itens.find((x) => x.id === id)?.nome).filter(Boolean);
    return nomes.length ? `<li><b>${esc(g.nome)}:</b> ${esc(nomes.join(', '))}</li>` : '';
  }).join('');
}

registrar('tirar-opcao', (alvo) => {
  const c = classePorUid(alvo.dataset.classe);
  const dono = c ? c.escolhas : ficha.escolhasRaca;
  const lista = dono?.[alvo.dataset.g];
  if (!lista) return;
  dono[alvo.dataset.g] = lista.filter((x) => x !== alvo.dataset.id);
  salvarAgora(ficha);
  desenhar();
});
