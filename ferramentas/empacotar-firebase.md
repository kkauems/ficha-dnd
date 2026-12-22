# Reempacotar o SDK do Firebase (js/vendor/firebase.js)
```
mkdir /tmp/fb && cd /tmp/fb && npm i firebase esbuild
cat > ent.js <<'X'
export { initializeApp } from 'firebase/app';
export { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signInWithCredential, reauthenticateWithPopup, reauthenticateWithRedirect, onAuthStateChanged, signOut, deleteUser } from 'firebase/auth';
export { getFirestore, doc, getDoc, getDocs, collection, runTransaction, writeBatch } from 'firebase/firestore/lite';
X
npx esbuild ent.js --bundle --minify --format=esm --outfile=out.js
```
Copie `out.js` para `js/vendor/firebase.js` e aumente `VERSAO` em `sw.js`.
