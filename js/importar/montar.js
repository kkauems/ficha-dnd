// Transforma os dados lidos de um PDF (ver extrair-texto.js e extrair-campos.js) numa ficha do app.
// Entra sempre como personagem novo (id novo). `avisos` conta o que foi aproximado ou ficou de fora.
import { corDeNova } from '../nucleo/cor.js';
import { fichaNova, novaClasse, novoUid, bonusVazio, ATRIBUTOS } from '../regras.js';
import { novoId, normalizar } from '../armazenamento.js';
import { norm } from './geometria.js';
import { idDaRaca, lerClasses } from './identidade.js';
import { magiaPeloNome, subclassePeloNome } from './indice.js';
import { aplicarNumeros } from './montar-numeros.js';

/** A subclasse escrita no campo próprio ou entre parênteses junto da classe. */
function porSubclasse(classes, d) {
  const textos = [d.subclasse, ...[...String(d.classe || '').matchAll(/\(([^)]+)\)/g)].map((m) => m[1]), d.classe].filter(Boolean);
  for (const c of classes) {
    const achada = c.classe && textos.map((t) => subclassePeloNome(c.classe, t)).find(Boolean);
    if (achada) c.subclasse = achada.id;
  }
  if (d.subclasse && classes.length === 1 && classes[0].classe && !classes[0].subclasse) Object.assign(classes[0], { subclasse: 'outra', subclasseNome: d.subclasse });
}

/** "3 poções de cura", "Corda (x2)" → nome e quantidade. */
function itemDe(linha) {
  const [bruto, ...resto] = linha.split(' — ');
  const m = bruto.match(/^(\d{1,3})\s*x?\s+(\p{L}.*)$/iu) || bruto.match(/^(.+?)\s*\(?\s*[x×]\s*(\d{1,3})\)?$/i);
  const [nome, qtd] = !m ? [bruto, 1] : /^\d/.test(m[1]) ? [m[2], Number(m[1])] : [m[1], Number(m[2])];
  return { nome: nome.trim().slice(0, 80), qtd: qtd || 1, peso: 0, descricao: resto.join(' — ') };
}

/** `dados`: o que os extratores devolvem. Resultado: { ficha, avisos }; o que faltou é js/importar/rascunho.js que conta. */
export function montarFicha(d) {
  const avisos = [];
  const f = fichaNova();
  f.cor = corDeNova();
  f.nome = (d.nome || '').trim();
  f.antecedente = (d.antecedente || '').trim();
  f.alinhamento = (d.alinhamento || '').trim();
  f.xp = Number(String(d.xp || '').replace(/\D/g, '')) || 0;
  f.raca = (d.raca || '').trim();
  f.racaId = idDaRaca(f.raca);
  f.racaBonusAplicado = f.racaId; // os atributos do PDF já incluem o bônus da raça
  f.notas = [d.jogador && `Jogador: ${d.jogador}`, d.anotacoes].filter(Boolean).join('\n\n');

  // Ficha com a classe num lugar e o nível em outro.
  const comNivel = d.classe && !/\d/.test(d.classe) && d.nivel ? `${d.classe} ${String(d.nivel).match(/\d+/)}` : d.classe;
  let classes = lerClasses(comNivel);
  if (!classes.length && d.classe) classes = lerClasses(`${d.classe} 1`).filter((c) => c.id); // sem nível nenhum
  if (classes.length) {
    f.classes = classes.map((c) => { const k = novaClasse(c.id); k.nivel = c.nivel; if (!c.id) k.nome = c.nome; return k; });
    if (classes.some((c) => !c.id)) avisos.push('Classe fora da lista do app: ficou com o nome escrito no PDF.');
    porSubclasse(f.classes, d);
  } else if (d.classe) avisos.push(`Não entendi a classe e o nível ("${d.classe}"): ficou nível 1.`);

  for (const a of ATRIBUTOS) if (Number.isFinite(d.atr?.[a.id])) f.atr[a.id] = d.atr[a.id];
  aplicarNumeros(f, d);

  const max = Number(d.pvMax);
  if (Number.isFinite(max) && max > 0) {
    f.pv.max = max;
    const atual = parseInt(d.pvAtual, 10);
    f.pv.atual = Number.isFinite(atual) ? Math.min(atual, max) : max;
  }
  f.pv.temp = parseInt(d.pvTemp, 10) || 0;
  const ca = String(d.ca || '').match(/\d+/g);
  if (ca) {
    f.ca = Number(ca[0]);
    if (ca[1]) { f.caAlt.push({ uid: novoUid(), nome: 'CA alternativa (importada)', valor: Number(ca[1]) }); avisos.push(`CA "${d.ca}": usei ${ca[0]} e guardei ${ca[1]} como CA alternativa.`); }
  }
  if (d.desloc) {
    const pes = String(d.desloc).trim().match(/^(\d+)\s*(?:ft\.?|feet|pés|pes)?\s*(?:\([^)]*\))?$/i);
    // Ficha em inglês usa pés (30 ft = 9 m); número solto múltiplo de 5 também é tratado como pés.
    f.deslocamento = pes && Number(pes[1]) % 5 === 0 && Number(pes[1]) >= 10
      ? `${String(Math.round(Number(pes[1]) * 0.3 * 2) / 2).replace('.', ',')} m` : String(d.desloc).replace(/(\d)\s*(?:m|metros)\b/, '$1 m');
  }
  if (d.inspiracao && /\d|x|✓/i.test(d.inspiracao)) f.inspiracao = 1;
  for (const [k, v] of Object.entries(d.moedas || {})) if (k in f.moedas) f.moedas[k] = Number(v) || 0;

  const h = f.historia;
  Object.assign(h, { idade: d.idade || '', altura: d.altura || '', peso: d.peso || '', olhos: d.olhos || '', pele: d.pele || '', cabelo: d.cabelo || '',
    aparencia: d.aparencia || '', personalidade: d.personalidade || '', ideais: d.ideais || '', vinculos: d.vinculos || '',
    defeitos: d.defeitos || '', historia: d.historia || '', aliados: d.aliados || '', tesouros: d.tesouro || '' });
  f.proficiencias = d.proficiencias || '';

  // Equipamento: uma linha vira um item.
  const itens = [...(d.itens || []), ...String(d.equipamento || '').split('\n').map((l) => l.trim()).filter(Boolean).map(itemDe)];
  for (const i of itens) f.inventario.push({ uid: novoUid(), descricao: '', ...i, magico: false, sintonia: false, sintonizado: false, bonus: bonusVazio() });
  // Características: cada "Nível N — Nome" vira uma característica; o resto fica numa só.
  const cab = /^Nível\s+\d+\s*[—–-]\s*/m;
  const textoCar = d.caracteristicas || '';
  if (cab.test(textoCar)) {
    for (const parte of textoCar.split(/\n(?=Nível\s+\d+\s*[—–-])/)) {
      const [primeira, ...resto] = parte.split('\n');
      const m = primeira.match(/^(Nível\s+\d+\s*[—–-]\s*[^(]*\([^)]*\))\s*(.*)$/);
      f.caracteristicas.push({ uid: novoUid(), nome: (m ? m[1] : primeira).slice(0, 80), origem: 'Importada do PDF', tipo: 'P', descricao: [m?.[2], ...resto].filter(Boolean).join('\n') });
    }
  } else if (textoCar.trim()) f.caracteristicas.push({ uid: novoUid(), nome: 'Características e habilidades', origem: 'Importada do PDF', tipo: 'P', descricao: textoCar });
  for (const c of d.caracteristicasLista || []) f.caracteristicas.push({ uid: novoUid(), nome: c.nome.slice(0, 80), origem: 'Importada do PDF', tipo: 'P', descricao: c.descricao });
  if ((d.outras || '').trim()) f.caracteristicas.push({ uid: novoUid(), nome: 'Outras características e habilidades', origem: 'Importada do PDF', tipo: 'P', descricao: d.outras });

  // Magias: ligadas à primeira classe que conjura.
  const conj = f.classes.find((c) => c.conj !== 'nenhuma');
  const atrC = norm(d.atrConj || '').slice(0, 3);
  const mapaAtr = { for: 'for', str: 'for', des: 'des', dex: 'des', con: 'con', int: 'int', sab: 'sab', wis: 'sab', car: 'car', cha: 'car' };
  if (conj && mapaAtr[atrC]) conj.atrConj = mapaAtr[atrC];
  const semNome = [];
  for (const [nivelTxt, nomes] of Object.entries(d.magias || {})) {
    for (const nome of nomes) {
      const s = magiaPeloNome(nome);
      if (!s) semNome.push(nome);
      f.magia.lista.push({ uid: novoUid(), srd: s?.id, nomeEn: s?.en, nome: s ? s.nome : nome, nivel: s ? s.nivel : (Number(nivelTxt) || 0), preparada: !d.naoPreparadas?.includes(nome),
        classeUid: conj?.uid || '', oculta: false, tags: [], notas: '' });
    }
  }
  if (semNome.length) avisos.push(`Magias fora da lista do app, que entram só com o nome: ${semNome.join(', ')}.`);
  if (Object.keys(d.magias || {}).length && !conj) avisos.push('Há magias, mas esta classe não conjura no app.');

  const ficha = normalizar(f);
  ficha.id = novoId();
  return { ficha, avisos };
}
