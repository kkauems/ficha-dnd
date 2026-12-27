// PDF: montagem do HTML das páginas (js/pdf/html.js) e o botão "Gerar PDF" no registro de ações.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, novaClasse } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { temAcao } from '../js/nucleo/acoes.js';
import { htmlImpressao } from '../js/pdf/html.js';
import '../js/pdf/gerar.js';

const paginas = (html) => html.split('class="im-pagina"').length - 1;

test('ficha sem magia tem 2 páginas; conjurador ganha a página de magias', () => {
  const f = fichaNova();
  f.nome = 'Teste <b>';
  definirFicha(f);
  const sem = htmlImpressao();
  assert.equal(paginas(sem), 2);
  assert.ok(sem.includes('Teste &lt;b&gt;'), 'nome escapado');
  f.classes = [novaClasse('mago')];
  f.magia.lista = [{ uid: 'm1', nome: 'Bola de Fogo', srd: 'fireball', nivel: 3, preparada: true }];
  const com = htmlImpressao();
  assert.equal(paginas(com), 3);
  assert.ok(com.includes('Bola de Fogo') && com.includes('Truques'));
});

test('botão Gerar PDF está no registro de ações', () => {
  assert.ok(temAcao('imprimir'));
});

test('PDF: uso de característica própria vai junto dela, não entre os recursos de classe', () => {
  const f = fichaNova();
  f.caracteristicas = [{ uid: 'c1', nome: 'Talento Sortudo', origem: 'Talento', tipo: 'R', descricao: '' }];
  f.recursos = [
    { uid: 'r1', nome: 'Talento Sortudo', preset: '', classeUid: '', hab: 'c1', max: 3, usados: 0, recarga: 'longo', descricao: '' },
    { uid: 'r2', nome: 'Ki de teste', preset: '', classeUid: '', hab: '', max: 2, usados: 0, recarga: 'curto', descricao: '' },
  ];
  definirFicha(f);
  const html = htmlImpressao();
  const bloco = html.match(/<ul class="pd-recursos">.*?<\/ul>/s)[0];
  assert.ok(bloco.includes('Ki de teste') && !bloco.includes('Talento Sortudo'));
  assert.ok(html.includes('Talento Sortudo'));
  assert.ok(html.includes('reação'));
});

test('PDF: características de classe levam o resumo, o tipo e a recarga', () => {
  const f = fichaNova();
  f.classes = [novaClasse('barbaro')];
  f.classes[0].nivel = 3;
  definirFicha(f);
  const html = htmlImpressao();
  const p5 = html.slice(html.indexOf('Características e talentos adicionais'));
  assert.ok(p5.includes('Fúria') && p5.replace(/<\/?span[^>]*>/g, '').includes('ação bônus · descanso longo'), 'ativas vão para a página de talentos');
  assert.ok(!html.slice(0, html.indexOf('Características e talentos adicionais')).includes('<b>Fúria</b>'), 'e saem da página 1');
  assert.ok(html.includes('Defesa sem Armadura'), 'passivas ficam na página 1');
  assert.ok(html.includes('resistência a dano contundente'));
  assert.ok(!html.includes('Você ganha a característica da sua subclasse'), 'escolha de subclasse sem texto genérico');
});

test('PDF inclui talentos raciais, ferramentas e origem do Guia de Xanathar', async () => {
  const { adicionarTalento } = await import('../js/nucleo/talentos.js');
  const { adicionarFerramenta } = await import('../js/nucleo/ferramentas.js');
  const { sortearOrigem } = await import('../js/nucleo/origens.js');
  const f = fichaNova();
  definirFicha(f);
  const vazio = htmlImpressao();
  assert.ok(!vazio.includes('Origem do personagem') && !vazio.includes('>Ferramentas<'));
  const t = adicionarTalento(f, 'xge-bountiful-luck');
  t.nota = 'nota-talento';
  const fe = adicionarFerramenta(f, 'xge-suprimentos-alquimista');
  fe.nota = 'nota-ferr';
  sortearOrigem(f, 'pais', () => 1);
  f.historia.origem[0].nota = 'nota-origem';
  const html = htmlImpressao();
  for (const s of ['Sorte Abundante', 'nota-talento', 'Suprimentos de alquimista', 'nota-ferr', 'Origem do personagem', 'Pais:', 'Você nunca os conheceu', 'nota-origem']) assert.ok(html.includes(s), s);
});

test('PDF inclui tempo livre e treinamento só quando a ficha tem registros', async () => {
  const { novaAtividade, novoTreino } = await import('../js/nucleo/origens.js');
  const f = fichaNova();
  definirFicha(f);
  const vazio = htmlImpressao();
  assert.ok(!vazio.includes('>Tempo livre<') && !vazio.includes('>Treinamento<'));
  const a = novaAtividade(f, 'pesquisa', '2026-12-22');
  a.dias = 3; a.resultado = 'resultado-tl';
  const t = novoTreino(f, 'Élfico', 250, 1);
  t.dias = 10;
  const html = htmlImpressao();
  for (const s of ['Tempo livre', 'Pesquisa', '3 d', 'resultado-tl', 'Treinamento', 'Élfico', '10/250 d']) assert.ok(html.includes(s), s);
});

test('PDF: o que se anota na mesa vira campo ou marcador, com o que a ficha já tem marcado', () => {
  const f = fichaNova();
  f.recursos = [{ uid: 'r1', nome: 'Ki de teste', preset: '', classeUid: '', hab: '', max: 3, usados: 2, recarga: 'curto', descricao: '' }];
  f.morte = { sucessos: 1, falhas: 0 };
  definirFicha(f);
  const html = htmlImpressao();
  for (const c of ['pv_atuais', 'pv_temporarios', 'dados_de_vida_usados', 'jogador', 'anotacoes', 'historia', 'moedas_po']) assert.ok(html.includes(`data-pdf-campo="${c}"`), c);
  const marcadas = (campo) => [...html.matchAll(new RegExp(`data-pdf-marca="${campo}" (data-marcada="1")?`, 'g'))].filter((m) => m[1]).length;
  assert.equal(marcadas('uso'), 2);
  assert.equal(marcadas('morte_sucesso'), 1);
});
