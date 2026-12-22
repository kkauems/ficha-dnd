# Reempacotar o SDK do Firebase (js/vendor/firebase*.js)

São dois pacotes que dividem um terceiro, para compartilhar o mesmo login:
- `firebase.js`: conta Google, sincronização das fichas e link de leitura (Firestore Lite, sem tempo real).
- `firebase-vivo.js`: Firestore com tempo real, baixado só por quem abre ou entra numa sessão ao vivo.
- `firebase-comum.js`: a parte que os dois usam.

```
mkdir /tmp/fb && cd /tmp/fb && npm i firebase esbuild
cat > firebase.js <<'X'
export { initializeApp } from 'firebase/app';
export { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, reauthenticateWithPopup, reauthenticateWithRedirect, onAuthStateChanged, signOut, deleteUser, signInAnonymously } from 'firebase/auth';
export { getFirestore, doc, getDoc, getDocs, collection, query, where, documentId, runTransaction, writeBatch } from 'firebase/firestore/lite';
X
cat > firebase-vivo.js <<'X'
export { getFirestore, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, writeBatch, onSnapshot, arrayUnion } from 'firebase/firestore';
X
npx esbuild firebase.js firebase-vivo.js --bundle --minify --format=esm --splitting --chunk-names=firebase-comum --outdir=out
```
Copie os três arquivos de `out/` para `js/vendor/` e aumente `VERSAO` em `sw.js`. Os três têm que ser sempre da mesma montagem.
