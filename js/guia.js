// Guia rápido de D&D 5e para quem está começando. Texto próprio, resumindo as regras básicas.

import { ic } from './icones.js';
import { idiomaAtual } from './idioma/preferencia.js';
import { REGRAS_RESUMO, corpoRegra } from './guia-regras.js';

const SECOES_PT = [
  ['comeco', 'Como o jogo funciona', `
    <p>Um jogador é o <b>Mestre</b>: ele descreve o mundo, interpreta os outros personagens e decide o que acontece. Os outros jogadores controlam um personagem cada.</p>
    <p>O jogo é uma conversa em três passos:</p>
    <ol>
      <li>O Mestre descreve a cena.</li>
      <li>Você diz o que seu personagem quer fazer.</li>
      <li>Se o resultado for incerto, o Mestre pede uma rolagem de dado. Ele narra o que acontece.</li>
    </ol>
    <p>Não existe "ganhar". O objetivo é contar uma boa história juntos, e você pode tentar qualquer coisa que faça sentido.</p>`],

  ['dados', 'Os dados', `
    <p>O jogo usa sete dados: d4, d6, d8, d10, d12, d20 e o d100 (dois d10, um para dezenas e outro para unidades). O número diz quantas faces o dado tem.</p>
    <p><b>2d6+3</b> quer dizer: role dois dados de 6 faces, some os resultados e some 3.</p>
    <p>O <b>d20</b> é o dado principal: ele decide se você acerta ataques e se passa nos testes. Os outros servem quase sempre para dano e cura.</p>
    <p class="dica">No app, toque no ${ic('dado')} ao lado de perícias, resistências, iniciativa e ataques para rolar. Prefere os seus dados? Escolha “Digitar meus dados” e o app soma o resto.</p>`],

  ['testes', 'Testes: d20 + modificador', `
    <p>Quase tudo se resolve assim: role <b>1d20</b>, some o modificador e compare com um número alvo.</p>
    <ul>
      <li><b>Teste de atributo ou perícia</b>: para tentar algo difícil, como escalar (Atletismo), mentir (Enganação) ou procurar uma armadilha (Investigação). O alvo é a <b>CD</b> (Classe de Dificuldade).</li>
      <li><b>Teste de resistência</b>: para evitar algo ruim, como um veneno (Constituição), uma bola de fogo (Destreza) ou um encantamento (Sabedoria).</li>
      <li><b>Jogada de ataque</b>: para acertar um inimigo. O alvo é a <b>CA</b> dele (Classe de Armadura).</li>
    </ul>
    <p>Se o resultado for igual ou maior que o alvo, você consegue.</p>
    <table class="guia-tabela">
      <tr><th>CD</th><th>Dificuldade</th></tr>
      <tr><td>5</td><td>Muito fácil</td></tr><tr><td>10</td><td>Fácil</td></tr>
      <tr><td>15</td><td>Média</td></tr><tr><td>20</td><td>Difícil</td></tr>
      <tr><td>25</td><td>Muito difícil</td></tr><tr><td>30</td><td>Quase impossível</td></tr>
    </table>`],

  ['vantagem', 'Vantagem e desvantagem', `
    <p><b>Vantagem</b>: role dois d20 e use o <b>maior</b>. Vem de boas condições, como atacar um inimigo caído ao seu lado ou receber ajuda de um aliado.</p>
    <p><b>Desvantagem</b>: role dois d20 e use o <b>menor</b>. Vem de más condições, como atacar no escuro ou estar envenenado.</p>
    <p>Se tiver as duas ao mesmo tempo, elas se anulam e você rola um d20 só, por mais fontes que tenha de cada uma.</p>`],

  ['atributos', 'Os seis atributos', `
    <ul>
      <li><b>Força (FOR)</b>: músculos. Para ataques com armas pesadas, Atletismo e carregar peso.</li>
      <li><b>Destreza (DES)</b>: agilidade e reflexos. Para arcos, armas leves, CA sem armadura pesada, iniciativa, Furtividade e Acrobacia.</li>
      <li><b>Constituição (CON)</b>: saúde e vigor. Aumenta os PV e ajuda a manter a concentração em magias.</li>
      <li><b>Inteligência (INT)</b>: raciocínio e memória. Para Arcanismo, História e Investigação. É o atributo de magia do mago.</li>
      <li><b>Sabedoria (SAB)</b>: percepção e intuição. Para Percepção, Intuição e Sobrevivência. É o atributo de magia de clérigo, druida e patrulheiro.</li>
      <li><b>Carisma (CAR)</b>: presença e personalidade. Para Persuasão, Enganação e Intimidação. É o atributo de magia de bardo, bruxo, feiticeiro e paladino.</li>
    </ul>
    <p>O que você soma nas rolagens é o <b>modificador</b>, não o valor. O valor 10 dá +0, 12 dá +1, 14 dá +2, 8 dá −1, e assim por diante. O app calcula isso para você.</p>`],

  ['proficiencia', 'Proficiência', `
    <p>Proficiência é aquilo em que seu personagem foi treinado: certas perícias, armas, armaduras, ferramentas e dois testes de resistência.</p>
    <p>Quando você é proficiente, soma o <b>bônus de proficiência</b> na rolagem. Ele vale +2 no 1º nível e sobe até +6 no 20º.</p>
    <p><b>Especialização</b> (de ladinos e bardos) dobra esse bônus numa perícia.</p>`],

  ['combate', 'Combate, passo a passo', `
    <ol>
      <li>Todos rolam <b>iniciativa</b> (d20 + DES). A ordem dos turnos vai do maior para o menor.</li>
      <li>Cada rodada dura uns 6 segundos dentro do jogo.</li>
      <li>No seu turno você pode fazer, na ordem que quiser:
        <ul>
          <li><b>Movimento</b> até o seu deslocamento (normalmente 9 m), podendo dividir antes e depois da ação.</li>
          <li><b>Uma ação</b>: Atacar, Conjurar uma Magia, Disparada (andar o dobro), Desengajar (sair de perto sem levar ataque), Esquivar (ataques contra você têm desvantagem), Ajudar, Esconder, Preparar uma reação, Usar um Objeto.</li>
          <li><b>Uma ação bônus</b>, só se alguma habilidade ou magia der uma.</li>
          <li>Uma interação simples com um objeto, como sacar a espada ou abrir uma porta.</li>
        </ul>
      </li>
      <li><b>Reação</b>: uma por rodada, até fora do seu turno. O exemplo mais comum é o <b>ataque de oportunidade</b>, quando um inimigo sai do seu alcance.</li>
    </ol>
    <p class="dica">Falar uma frase curta é livre, mesmo fora do seu turno.</p>`],

  ['ataque', 'Atacar e causar dano', `
    <ol>
      <li>Role d20 + seu bônus de acerto. Se o resultado for igual ou maior que a CA do alvo, você acerta.</li>
      <li>Se acertar, role os dados de dano da arma ou magia e some o modificador.</li>
    </ol>
    <p><b>20 natural</b> no d20 é <b>acerto crítico</b>: role os dados de dano duas vezes (o modificador entra uma vez só). <b>1 natural</b> sempre erra.</p>
    <p>Algumas magias não usam jogada de ataque. Nelas, o alvo faz um <b>teste de resistência</b> contra a sua CD de magia.</p>`],

  ['pv', 'Pontos de vida e morte', `
    <p>Os <b>PV</b> medem quanto você aguenta antes de cair. O dano tira PV e a cura devolve, até o seu máximo.</p>
    <p><b>PV temporários</b> são um escudo extra: o dano tira deles primeiro. Eles não se somam entre si e somem no descanso.</p>
    <p>Em <b>0 PV</b> você cai inconsciente e, no início de cada turno, faz um <b>teste contra a morte</b> (d20 puro):</p>
    <ul>
      <li>10 ou mais é um sucesso, e 9 ou menos é uma falha.</li>
      <li>Três sucessos: você fica estável. Três falhas: o personagem morre.</li>
      <li>20 natural: você volta com 1 PV. 1 natural: contam duas falhas.</li>
      <li>Levar dano em 0 PV conta uma falha (um crítico conta duas).</li>
      <li>Qualquer cura levanta você na hora.</li>
    </ul>`],

  ['descanso', 'Descansos', `
    <p><b>Descanso curto</b> (1 hora): você pode gastar <b>dados de vida</b> para recuperar PV. Para cada dado, role-o e some sua CON. Algumas habilidades voltam aqui, como a magia de pacto do bruxo e o ki do monge.</p>
    <p><b>Descanso longo</b> (8 horas, uma vez por dia): recupera todos os PV, todos os espaços de magia e metade dos dados de vida.</p>
    <p class="dica">Use os botões de descanso em Aventura → Mesa: o app faz as contas.</p>`],

  ['magia', 'Magias', `
    <ul>
      <li><b>Truques</b> são magias de nível 0. Você pode usar quantas vezes quiser.</li>
      <li>Magias de nível 1 ou mais gastam um <b>espaço de magia</b> daquele nível ou maior. Usar um espaço maior costuma deixar a magia mais forte.</li>
      <li><b>CD de magia</b> = 8 + proficiência + modificador do atributo de magia. É o número que os inimigos precisam tirar para resistir.</li>
      <li><b>Ataque mágico</b> = proficiência + modificador do atributo de magia.</li>
      <li><b>Concentração</b>: você só mantém uma magia de concentração por vez. Se levar dano, faz um teste de CON (CD 10 ou metade do dano, o que for maior), ou a magia acaba.</li>
      <li><b>Componentes</b>: V (falar), S (gestos) e M (material). Um foco arcano ou uma bolsa de componentes substitui os materiais sem preço.</li>
      <li><b>Ritual</b>: dá para conjurar sem gastar espaço, levando 10 minutos a mais.</li>
    </ul>
    <p>Algumas classes <b>preparam</b> magias todo dia (clérigo, druida, mago, paladino). Outras <b>conhecem</b> uma lista fixa (bardo, bruxo, feiticeiro, patrulheiro).</p>`],

  ['outros', 'Outras regras que aparecem muito', `
    <ul>
      <li><b>Inspiração</b>: o Mestre dá quando você interpreta bem. Gaste para ter vantagem numa rolagem.</li>
      <li><b>Percepção passiva</b> = 10 + Percepção. É o que você nota sem procurar.</li>
      <li><b>Condições</b> (caído, envenenado, amedrontado...) mudam o que você pode fazer. Marque-as em Aventura → Mesa para ver o efeito.</li>
      <li><b>Cobertura</b>: meia cobertura dá +2 na CA, três quartos dá +5 e cobertura total impede o ataque.</li>
      <li><b>Subir de nível</b>: o Mestre avisa quando, seja por XP ou por marco da história. Use o botão "Subir de nível" na aba Ficha.</li>
    </ul>`],

  ['glossario', 'Glossário rápido', `
    <dl class="guia-glossario">
      <dt>CA</dt><dd>Classe de Armadura: quão difícil é acertar você.</dd>
      <dt>CD</dt><dd>Classe de Dificuldade: o número a alcançar num teste.</dd>
      <dt>PV</dt><dd>Pontos de vida.</dd>
      <dt>DV</dt><dd>Dado de vida: o dado da sua classe, usado no descanso curto e ao subir de nível.</dd>
      <dt>Mestre</dt><dd>Quem narra e conduz o jogo (em inglês, DM).</dd>
      <dt>NPC / PdM</dt><dd>Personagem do Mestre: qualquer um que não é de um jogador.</dd>
      <dt>XP</dt><dd>Pontos de experiência, para subir de nível.</dd>
      <dt>Rodada / turno</dt><dd>A rodada tem uns 6 segundos, e cada um age no seu turno dentro dela.</dd>
      <dt>Nat 20 / Nat 1</dt><dd>Tirar 20 ou 1 no próprio dado, antes de somar qualquer coisa.</dd>
      <dt>SRD</dt><dd>A parte das regras liberada de graça pela Wizards of the Coast.</dd>
    </dl>`],

  ['dicas', 'Dicas para a primeira sessão', `
    <ul>
      <li>Leia as características da sua classe e raça em Personagem → Características. Elas dizem o que você faz de especial.</li>
      <li>Diga <b>o que</b> quer fazer, não qual perícia quer usar. O Mestre escolhe o teste.</li>
      <li>Pense no turno enquanto os outros jogam: assim o combate flui.</li>
      <li>Na dúvida sobre uma regra, pergunte ao Mestre. A palavra final é dele.</li>
      <li>Durante o jogo, deixe aberta a <b>Mesa</b> (em Aventura → Mesa): ela tem PV, CA, ataques, espaços e magias numa tela só e mostra o combate da sessão ao vivo.</li>
      <li>No celular, <b>deslize o dedo</b> de lado para trocar de aba. <b>Segure um ataque</b> para rolar com vantagem ou desvantagem.</li>
    </ul>`],
];

// Em inglês o guia vem de guia-en.js (baixado só nesse caso); sem ele, fica o português.
export const SECOES = idiomaAtual() === 'en' ? await import('./guia-en.js').then((m) => m.SECOES, () => SECOES_PT) : SECOES_PT;

export function guiaHTML() {
  return `
    <section class="cartao guia">
      <h2>Guia rápido de D&amp;D</h2>
      <p class="dica">O básico das regras de D&amp;D 5ª edição. Toque num tópico para abrir.</p>
      ${SECOES.map(([id, titulo, corpo]) => `
        <details class="guia-secao" data-chave="guia-${id}">
          <summary>${titulo}</summary>
          <div class="guia-corpo">${corpo}</div>
        </details>`).join('')}
    </section>
    <section class="cartao guia">
      <h2>Regras de referência</h2>
      <p class="dica">Resumo em palavras próprias, para consultar durante o jogo. Na dúvida, vale o livro e a palavra do Mestre.</p>
      ${REGRAS_RESUMO.map((r) => `
        <details class="guia-secao" data-chave="guia-${r.id}">
          <summary>${r.titulo}</summary>
          <div class="guia-corpo">${corpoRegra(r)}</div>
        </details>`).join('')}
    </section>`;
}
