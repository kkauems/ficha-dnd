# Testar as regras do Firestore e a sessão ao vivo

Tudo roda em emuladores neste computador. Nada vai para o projeto de verdade do Firebase.

## Preparar (uma vez)

Precisa de Node 22 e Java 21. O emulador v1.21.0 é o último que aceita Java 21; os mais novos pedem Java 25.

```
mkdir -p /tmp/fb/auth && cd /tmp/fb && npm i firebase esbuild firebase-tools
curl -o firestore.jar https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.21.0.jar
java -jar firestore.jar --host 127.0.0.1 --port 8085 &
cd auth && echo '{"emulators":{"auth":{"port":9099,"host":"127.0.0.1"},"ui":{"enabled":false}}}' > firebase.json
../node_modules/.bin/firebase emulators:start --only auth --project demo-ficha &
```

## Regras

`node --test testes/firestore/regras.test.js` carrega o `firestore.rules` do repositório no emulador e confere quem pode ler e gravar cada documento. Rode sempre que mudar as regras. O `node --test 'testes/*.test.js'` não inclui este teste, porque ele precisa do emulador ligado.

## Sessão ao vivo no navegador

O roteiro usa um pacote do SDK que aponta para os emuladores e troca o login Google por um de mentira. Para montar, em `/tmp/fb`:

```
npx esbuild <repositório>/testes/firestore/sdk/firebase.js <repositório>/testes/firestore/sdk/firebase-vivo.js \
  --bundle --minify --format=esm --splitting --chunk-names=firebase-comum --outdir=sdk-teste
```

Rode com `NODE_PATH=/tmp/fb/node_modules` na frente, para o esbuild achar o pacote `firebase` a partir do repositório.

Depois, com o app em http://localhost:8000: `node testes/firestore/sessao-navegador.js /tmp/fb/sdk-teste`. São 17 passos com um mestre e três jogadores, em cerca de 40 segundos. O mapa tem roteiro próprio: `node testes/firestore/mapa-navegador.js /tmp/fb/sdk-teste` (9 passos, mestre no computador). As fichas ligadas à campanha: `node testes/firestore/campanha-navegador.js /tmp/fb/sdk-teste` (9 passos). A campanha do mestre em dois aparelhos: `node testes/firestore/conta-navegador.js /tmp/fb/sdk-teste` (7 passos). As rolagens: `node testes/firestore/rolagens-navegador.js /tmp/fb/sdk-teste` (10 passos). O ataque com alvo: `node testes/firestore/ataque-navegador.js /tmp/fb/sdk-teste` (6 passos). O turno do jogador: `node testes/firestore/turno-navegador.js /tmp/fb/sdk-teste` (4 passos). Criaturas atacando: `node testes/firestore/criaturas-navegador.js /tmp/fb/sdk-teste` (3 passos). Magias com alvo: `node testes/firestore/magia-navegador.js /tmp/fb/sdk-teste` (5 passos). Os pedidos do mestre: `node testes/firestore/pedidos-navegador.js /tmp/fb/sdk-teste` (9 passos). Entregas e pistas: `node testes/firestore/entregas-navegador.js /tmp/fb/sdk-teste` (8 passos). Aviso de turno: `node testes/firestore/aviso-navegador.js /tmp/fb/sdk-teste` (7 passos). Internet caindo no meio, com quatro jogadores: `node testes/firestore/quedas-navegador.js /tmp/fb/sdk-teste` (8 passos). Cada roteiro usa um projeto separado no emulador, então dá para rodar todos ao mesmo tempo. As partes comuns ficam em `testes/firestore/apoio-navegador.js`. O conteúdo próprio em dois aparelhos: `node testes/firestore/proprio-navegador.js /tmp/fb/sdk-teste` (8 passos). Os mapas de cena: `node testes/firestore/cenas-navegador.js /tmp/fb/sdk-teste` (8 passos). O recado secreto: `node testes/firestore/recado-navegador.js /tmp/fb/sdk-teste` (5 passos).

`LARGURA=390` faz o mestre no celular, `JOGADOR=1366` faz os jogadores no computador, e uma pasta no segundo argumento guarda as capturas.
