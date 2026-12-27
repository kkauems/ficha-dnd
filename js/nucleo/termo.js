// Marca um termo do jogo na tela: tocar nele abre a explicação curta (js/ui/termos.js).

/** O próprio rótulo vira o botão (sublinhado pontilhado). Número calculado ao lado continua abrindo o editor. */
export const termo = (id, rotulo) => `<button type="button" class="termo" data-acao="termo" data-termo="${id}">${rotulo}</button>`;

/** Para título de cartão, onde tocar no nome já recolhe: um “i” ao lado. */
export const infoTermo = (id, nome) => `<button type="button" class="termo-i" data-acao="termo" data-termo="${id}" aria-label="O que é ${nome}"><span aria-hidden="true">i</span></button>`;

/** [título, explicação, tópico do Guia rápido] */
export const TERMOS = {
  ca: ['Classe de Armadura (CA)', 'Quão difícil é acertar você. Um ataque acerta quando o resultado é igual ou maior que a sua CA.', 'testes'],
  iniciativa: ['Iniciativa', 'Decide a ordem dos turnos no combate. Role d20 + Destreza: o maior resultado age primeiro.', 'combate'],
  deslocamento: ['Deslocamento', 'Quanto você anda no seu turno. Pode dividir o movimento antes e depois da ação.', 'combate'],
  prof: ['Bônus de proficiência', 'O que você soma naquilo em que foi treinado. Começa em +2 e chega a +6 no 20º nível.', 'proficiencia'],
  passiva: ['Percepção passiva', '10 + o seu bônus de Percepção. É o que você nota sem procurar.', 'outros'],
  resist: ['Testes de resistência', 'Para evitar algo ruim, como um veneno ou uma explosão. Role d20 + modificador e alcance a CD.', 'testes'],
  cdMagia: ['CD de magia', 'O número que o alvo precisa alcançar para resistir às suas magias: 8 + proficiência + atributo de magia.', 'magia'],
  ataqueMagia: ['Ataque mágico', 'O bônus somado ao d20 quando uma magia precisa acertar o alvo: proficiência + atributo de magia.', 'magia'],
  concentracao: ['Concentração', 'Uma magia por vez. Se levar dano, teste de CON para manter: CD 10 ou metade do dano, o maior.', 'conjuracao'],
  exaustao: ['Exaustão', 'Cansaço em 6 níveis, e os efeitos se somam. Um descanso longo, com comida e água, tira 1 nível.', 'exaustao'],
  dv: ['Dados de vida', 'No descanso curto, gaste um, role e some Constituição para recuperar PV. O descanso longo devolve metade.', 'descansos2'],
  inspiracao: ['Inspiração', 'O Mestre dá quando você interpreta bem. Gaste para ter vantagem numa rolagem.', 'outros'],
};
