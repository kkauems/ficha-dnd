// Barra do topo: nome, foto, classes, PV, CA e inspiração do personagem aberto.
import { classePorId } from '../regras.js';
import { ficha } from '../nucleo/estado.js';
import { $ } from '../nucleo/utilidades.js';
import { ic } from '../icones.js';
import { estadoVida, pvMaxEfetivo } from '../combate/vida.js';
import { caBase, caEfetiva } from '../combate/efeitos-ativos.js';
import { nivelPV } from '../nucleo/sinais.js';

export function atualizarTopo() {
  $('#topo-nome').toggleAttribute('data-sem-traducao', Boolean(ficha.nome)); // nome não se traduz
  $('#topo-nome').textContent = ficha.nome || 'Novo personagem';
  const foto = /^data:image\//.test(ficha.historia.foto) ? ficha.historia.foto : '';
  const avatar = $('#topo-foto');
  avatar.hidden = !foto;
  if (foto && avatar.getAttribute('src') !== foto) avatar.src = foto;
  $('#topo-inicial').hidden = Boolean(foto);
  $('#topo-inicial').textContent = (ficha.nome.trim()[0] || '?').toUpperCase();
  const sub = ficha.classes
    .map((c) => `${c.nome || classePorId(c.classe)?.nome || 'Classe'} ${c.nivel}`)
    .join(' / ');
  $('#topo-sub').textContent = sub;
  const pv = ficha.pv;
  $('#topo-pv').textContent = `${pv.atual}${pv.temp > 0 ? `+${pv.temp}` : ''}/${pvMaxEfetivo()}`;
  const caAgora = caEfetiva();
  $('#topo-ca').textContent = caAgora;
  $('#chip-ca').classList.toggle('com-efeito', caAgora !== caBase());
  const insp = Number(ficha.inspiracao) || 0;
  $('#topo-insp').hidden = insp <= 0;
  $('#topo-insp').innerHTML = `${ic('estrela')}${insp > 1 ? insp : ''}`;
  const pct = pvMaxEfetivo() > 0 ? pv.atual / pvMaxEfetivo() : 1;
  const chip = $('#chip-pv');
  const vida = estadoVida();
  chip.classList.toggle('baixo', pct <= 0.5 && pct > 0.25);
  chip.classList.toggle('critico', pct <= 0.25);
  chip.classList.toggle('caido', vida !== 'ok');
  $('#topo-pv-icone').innerHTML = vida === 'morto' ? ic('caveira') : vida === 'ok' ? '' : ic('alerta');
  $('#topo-pv-icone').hidden = vida === 'ok';
  // O nome dos botões leva o valor e o estado, que na tela são número e cor.
  const estado = { morto: 'morto', estavel: 'estável', caido: 'caído' }[vida] || { baixo: 'baixo', critico: 'crítico' }[nivelPV(pv.atual, pvMaxEfetivo())] || '';
  chip.setAttribute('aria-label', `PV ${$('#topo-pv').textContent}${estado ? `, ${estado}` : ''}. Ir para o combate`);
  $('#chip-ca').setAttribute('aria-label', `CA ${caAgora}${caAgora !== caBase() ? ', com efeito' : ''}. Ir para o combate`);
  $('#topo-insp').title = `Inspiração: ${insp}`;
}
