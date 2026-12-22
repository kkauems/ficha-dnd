// Configuração do projeto Firebase (console.firebase.google.com > Configurações do projeto > Seus apps).
// Esta chave NÃO é senha: ela só identifica o projeto. Quem protege os dados são as regras do
// Firestore (firestore.rules na raiz do repositório) e o login Google.
// Enquanto `apiKey` estiver vazio, o app esconde a conta e funciona só neste aparelho.
export const CONFIG_FIREBASE = {
  apiKey: 'AIzaSyAT_sHBRpbyTJbNwfYdEf6eht_H7TnqmZY',
  authDomain: 'ficha-dnd-3de4b.firebaseapp.com',
  projectId: 'ficha-dnd-3de4b',
  appId: '1:237091000986:web:25b9239f713558ebb04523',
};

// ID do cliente web do Google (Firebase > Authentication > Google > Configuração do SDK da Web).
// Usado só no app da tela inicial do iPhone, onde a janela de login do Firebase não conclui.
export const CLIENTE_GOOGLE = '';

export const nuvemConfigurada = () => Boolean(CONFIG_FIREBASE.apiKey && CONFIG_FIREBASE.projectId);
