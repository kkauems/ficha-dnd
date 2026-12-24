// Pontos de vida e morte: dano, cura, PV temporários, cair a 0 PV, testes contra a morte e levantar.
import { comSinal } from '../regras.js';
import { ic } from '../icones.js';
import { toast, destacar } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { get } from '../nucleo/calculos.js';
import { vibrar } from '../dados-rolagem/preferencias.js';
import { deslocEfetivo } from './efeitos-ativos.js';
import { danoNaForma, ajusteForma } from '../nucleo/forma.js';

function pipsMorte(tipo, marcados) {
  return Array.from({ length: 3 }, (_, k) => `
    <button class="pip pip-morte ${tipo} ${k < marcados ? 'marcado' : ''}" data-acao="morte" data-tipo="${tipo}" data-k="${k}"
      aria-label="${tipo === 'sucessos' ? 'Sucesso' : 'Falha'} ${k + 1}: ${k < marcados ? 'marcado' : 'vazio'}"></button>`).join('');
}

/** Situação do personagem: de pé, caído a 0 PV, estável ou morto. */
export function estadoVida() {
  const { sucessos, falhas } = ficha.morte;
  if (falhas >= 3 || ficha.exaustao >= 6) return 'morto'; // exaustão 6 mata; baixar o nível desfaz
  if ((Number(ficha.pv.atual) || 0) > 0) return 'ok';
  return sucessos >= 3 ? 'estavel' : 'caido';
}

/** PV máximo que vale agora: a exaustão 4 ou maior corta pela metade. */
export const pvMaxEfetivo = () => (ficha.exaustao >= 4 ? Math.floor(ficha.pv.max / 2) : ficha.pv.max);

/** Condições que incapacitam: encerram a concentração. */
export const INCAPACITAM = ['atordoado', 'inconsciente', 'incapacitado', 'paralisado', 'petrificado'];

export const tirarCondicao = (id) => { ficha.condicoes = ficha.condicoes.filter((c) => c !== id); };
const porCondicao = (id) => { if (!ficha.condicoes.includes(id)) ficha.condicoes = [...ficha.condicoes, id]; };

/** Chame depois de mudar os PV: cair a 0 deixa inconsciente e caído; voltar acima de 0 acorda. */
export function ajustarQueda(antes, { massivo = false } = {}) {
  const agora = Number(ficha.pv.atual) || 0;
  if (antes > 0 && agora <= 0) {
    ficha.morte = { sucessos: 0, falhas: massivo ? 3 : 0 };
    porCondicao('inconsciente');
    porCondicao('caido');
    ficha.concentracao = '';
    ficha.forma = null; // inconsciente: a Forma Selvagem acaba
    vibrar([80, 60, 200]);
    return 'caiu';
  }
  if (antes <= 0 && agora > 0) {
    ficha.morte = { sucessos: 0, falhas: 0 };
    tirarCondicao('inconsciente');
    return 'acordou';
  }
  return '';
}

/** Cartão dos testes contra a morte: aparece no topo do Combate e do Modo mesa com 0 PV. */
export function secaoMorte() {
  const { sucessos, falhas } = ficha.morte;
  const estado = estadoVida();
  if (estado === 'ok' && !sucessos && !falhas) return '';
  const titulos = {
    caido: ['Você caiu!', 'Inconsciente com 0 PV. No início de cada turno seu, role um teste contra a morte.'],
    estavel: ['Estável', 'Três sucessos: você não morre, mas segue inconsciente com 0 PV. Recupera 1 PV em 1d4 horas, ou antes com cura.'],
    morto: ['Morto', ficha.exaustao >= 6 ? 'Exaustão 6. Se foi engano, diminua a exaustão.' : 'Três falhas. Só magia como Revivificar traz o personagem de volta.'],
    ok: ['Testes contra a morte', 'Marcas que sobraram de quando você caiu.'],
  };
  const [titulo, texto] = titulos[estado];
  return `
    <section class="cartao morte estado-${estado}">
      <div class="morte-topo">
        <span class="morte-icone" aria-hidden="true">${ic(estado === 'morto' ? 'caveira' : estado === 'estavel' ? 'escudo' : estado === 'ok' ? 'coracao' : 'alerta')}</span>
        <div><h2>${titulo}</h2><p class="dica">${texto}</p></div>
      </div>
      <div class="linha-morte"><span>Sucessos</span><span class="pips">${pipsMorte('sucessos', sucessos)}</span></div>
      <div class="linha-morte"><span>Falhas</span><span class="pips">${pipsMorte('falhas', falhas)}</span></div>
      ${estado === 'caido' ? `
        <button class="botao destaque largo morte-rolar" data-acao="rolar-morte">${ic('dado')} Rolar teste contra a morte</button>
        <p class="dica">10 ou mais é sucesso, 1 conta duas falhas e 20 faz você voltar com 1 PV. Dano enquanto caído conta uma falha (duas se for crítico). Cura de qualquer valor acorda você.</p>
        <div class="botoes">
          <button class="botao" data-acao="morte-dano" data-n="1">Levei dano (+1)</button>
          <button class="botao" data-acao="morte-dano" data-n="2">Crítico (+2)</button>
        </div>
        <button class="botao fantasma largo" data-acao="estabilizar">Fui estabilizado</button>
        <p class="dica">Alguém passou em Medicina CD 10 ou usou Poupar os Moribundos? Toque em “Fui estabilizado”.</p>` : ''}
      ${estado === 'morto' || estado === 'estavel' || estado === 'ok' ? '<button class="botao fantasma largo" data-acao="morte-limpar">Limpar marcas</button>' : ''}
    </section>`;
}

/** Acordou caído: um aviso com o botão de levantar. */
export function avisoCaido() {
  if (!ficha.condicoes.includes('caido') || estadoVida() !== 'ok') return '';
  return `
    <section class="cartao aviso-caido">
      <div>
        <b>Você está caído</b>
        <small>Levantar gasta metade do seu deslocamento (${esc(deslocEfetivo())}). Até lá, ataques corpo a corpo contra você têm vantagem.</small>
      </div>
      <button class="botao destaque" data-acao="levantar">Levantar</button>
    </section>`;
}

function aplicarPV(tipo) {
  // Campo vazio: dano e cura valem 1, para ajustar a vida de 1 em 1.
  const vazio = $('#pv-qtd').value.trim() === '' && tipo !== 'temp';
  const qtd = vazio ? 1 : Math.max(0, Math.floor(Number($('#pv-qtd').value) || 0));
  if (!qtd) {
    const nome = { dano: 'dano', cura: 'cura', temp: 'PV temporários' }[tipo];
    toast(`Digite quanto de ${nome} aplicar.`, 'aviso');
    $('#pv-qtd').focus();
    return;
  }
  mudarPV(tipo, qtd);
}

/** Aplica dano, cura ou PV temporários (tipo: 'dano' | 'cura' | 'temp') e avisa o que mudou. Devolve false se não aplicou. */
export function mudarPV(tipo, qtd, { semDesfazer = false, aoDesfazer = null } = {}) {
  const pv = ficha.pv;
  const dono = ficha.id;
  const copia = structuredClone({ pv: ficha.pv, morte: ficha.morte, condicoes: ficha.condicoes, concentracao: ficha.concentracao, efeitos: ficha.efeitos, forma: ficha.forma || null });
  const desfazer = semDesfazer ? [] : [{ texto: 'Desfazer', aoClicar: () => {
    if (ficha.id !== dono) return;
    Object.assign(ficha, structuredClone(copia));
    aoDesfazer?.();
    salvarAgora(ficha);
    desenhar();
    toast('Desfeito', 'info');
  } }];
  const antes = pv.atual;
  const concAntes = ficha.concentracao;
  if (tipo === 'temp') {
    // PV temporários não se somam: fica o maior.
    const anterior = pv.temp;
    pv.temp = Math.max(pv.temp, qtd);
    salvarAgora(ficha);
    desenhar();
    toast(pv.temp > anterior ? `${pv.temp} PV temporários` : `Já tem ${anterior} temporários (não somam)`, pv.temp > anterior ? 'sucesso' : 'aviso', { acoes: pv.temp > anterior ? desfazer : [] });
    return true;
  }
  if (tipo === 'dano') {
    const absorvido = Math.min(pv.temp, qtd);
    let resto = qtd - absorvido;
    pv.temp -= absorvido;
    const avisos = [];
    if (ficha.forma && resto > 0) {
      const nome = ficha.forma.nome;
      resto = danoNaForma(ficha, resto);
      avisos.push(ficha.forma ? `${nome}: ${ficha.forma.pv} de ${ficha.forma.pvMax} PV.` : `A forma de ${nome} caiu: você voltou ao normal.`);
    }
    pv.atual = Math.max(0, pv.atual - resto);
    let tipoToast = 'info';
    let acao;
    if (antes === 0 && resto > 0) {
      if (ficha.morte.sucessos >= 3) ficha.morte.sucessos = 0; // dano em quem estava estável: volta a morrer
      ficha.morte.falhas = Math.min(3, ficha.morte.falhas + (resto >= pv.max ? 3 : 1));
      avisos.push(resto >= pv.max ? 'Dano massivo com 0 PV: morte instantânea.' : 'Dano com 0 PV: +1 falha. Se foi crítico, toque em “Crítico”.');
      if (resto < pv.max) {
        acao = { texto: 'Crítico', aoClicar: () => { ficha.morte.falhas = Math.min(3, ficha.morte.falhas + 1); salvarAgora(ficha); desenhar(); } };
      }
      tipoToast = 'erro';
    } else if (pv.atual === 0 && antes > 0) {
      const massivo = resto - antes >= pv.max;
      ajustarQueda(antes, { massivo });
      avisos.push(massivo ? 'Dano massivo: morte instantânea.' : 'Você caiu: inconsciente com 0 PV. Role os testes contra a morte.');
      tipoToast = 'erro';
    } else if (!avisos.length) {
      avisos.push(`−${qtd} PV${absorvido ? ` (${absorvido} nos temporários)` : ''}`);
    }
    if (concAntes) {
      if (pv.atual === 0) {
        avisos.push(`Concentração em ${concAntes} perdida.`);
        ficha.concentracao = '';
      } else {
        const cd = Math.max(10, Math.floor(qtd / 2));
        avisos.push(`Teste de CON para manter ${ficha.concentracao}: CD ${cd} (${comSinal(get('resist', 'con') + ajusteForma(ficha, 'con'))}).`);
        if (tipoToast === 'info') tipoToast = 'aviso';
        acao = {
          texto: 'Perdi',
          aoClicar: () => {
            ficha.concentracao = '';
            salvarAgora(ficha);
            desenhar();
            toast('Concentração encerrada', 'info');
          },
        };
      }
    }
    salvarAgora(ficha);
    desenhar();
    destacar($('.pv-atual'), 'pulso-dano');
    toast(avisos.join(' '), tipoToast, { acoes: [...(acao ? [acao] : []), ...desfazer], duracao: acao ? 9000 : 6000 });
  } else {
    if (estadoVida() === 'morto') {
      toast('O personagem está morto: cura comum não traz de volta. Limpe as marcas se foi revivido.', 'erro', { duracao: 6000 });
      return false;
    }
    const forma = ficha.forma;
    if (forma) {
      // Na Forma Selvagem a cura vai para a fera.
      const eram = forma.pv;
      forma.pv = Math.min(forma.pvMax, forma.pv + qtd);
      salvarAgora(ficha);
      desenhar();
      toast(forma.pv > eram ? `${forma.nome}: +${forma.pv - eram} PV` : `${forma.nome} já está no máximo`, forma.pv > eram ? 'sucesso' : 'aviso', { acoes: forma.pv > eram ? desfazer : [] });
      return true;
    }
    pv.atual = Math.max(pv.atual, Math.min(pvMaxEfetivo(), pv.atual + qtd));
    const voltou = ajustarQueda(antes) === 'acordou';
    salvarAgora(ficha);
    desenhar();
    destacar($('.pv-atual'), 'pulso-cura');
    const curado = pv.atual - antes;
    const levantar = voltou ? [{ texto: 'Levantar', aoClicar: () => { tirarCondicao('caido'); salvarAgora(ficha); desenhar(); } }] : [];
    toast(curado ? `+${curado} PV${voltou ? '. Você acorda, ainda caído.' : ''}` : 'PV já está no máximo', curado ? 'sucesso' : 'aviso',
      { acoes: curado ? [...levantar, ...desfazer] : levantar, duracao: voltou ? 7000 : 5000 });
  }
  navigator.vibrate?.(15);
  return true;
}

// ---------- ações ----------

for (const tipo of ['dano', 'cura', 'temp']) registrar(tipo, () => aplicarPV(tipo));

registrar('morte', (alvo) => {
  const tipo = alvo.dataset.tipo;
  const k = Number(alvo.dataset.k);
  const n = ficha.morte[tipo];
  ficha.morte[tipo] = k < n ? k : k + 1;
  if (ficha.morte[tipo] === 3 && n < 3) {
    if (tipo === 'sucessos') ficha.morte.falhas = 0; // estabilizar zera as falhas
    if (tipo === 'sucessos') toast('Estabilizado: fica com 0 PV, inconsciente, mas não morre.', 'sucesso', { duracao: 5000 });
    else toast('Três falhas: o personagem morreu.', 'erro', { duracao: 5000 });
  }
  salvarAgora(ficha);
  desenhar();
});

registrar('morte-limpar', () => {
  ficha.morte = { sucessos: 0, falhas: 0 };
  salvarAgora(ficha);
  desenhar();
});

registrar('morte-dano', (alvo) => {
  ficha.morte.falhas = Math.min(3, ficha.morte.falhas + Number(alvo.dataset.n));
  if (ficha.morte.falhas >= 3) toast('Três falhas: o personagem morreu.', 'erro', { duracao: 5000 });
  vibrar(120);
  salvarAgora(ficha);
  desenhar();
});

registrar('estabilizar', () => {
  ficha.morte = { sucessos: 3, falhas: 0 };
  toast('Estável: inconsciente com 0 PV, mas fora de perigo.', 'sucesso');
  salvarAgora(ficha);
  desenhar();
});

registrar('levantar', () => {
  tirarCondicao('caido');
  toast('De pé!', 'sucesso');
  salvarAgora(ficha);
  desenhar();
});
