// Configuração do projeto Firebase (console.firebase.google.com > Configurações do projeto > Seus apps).
// Esta chave NÃO é senha: ela só identifica o projeto. Quem protege os dados são as regras do
// Firestore (firestore.rules na raiz do repositório) e o login Google.
// Enquanto `apiKey` estiver vazio, o app esconde a conta e funciona só neste aparelho.
export const CONFIG_FIREBASE = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  appId: '',
};

export const nuvemConfigurada = () => Boolean(CONFIG_FIREBASE.apiKey && CONFIG_FIREBASE.projectId);
