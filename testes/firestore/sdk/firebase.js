import { initializeApp as ia } from 'firebase/app';
import { getAuth as ga, connectAuthEmulator, signInWithCredential, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore as gf, connectFirestoreEmulator } from 'firebase/firestore/lite';
export { GoogleAuthProvider, signInWithRedirect, getRedirectResult, reauthenticateWithRedirect, onAuthStateChanged, signOut, deleteUser, signInAnonymously } from 'firebase/auth';
export { doc, getDoc, getDocs, collection, query, where, documentId, runTransaction, writeBatch } from 'firebase/firestore/lite';
export const initializeApp = (cfg, nome) => ia({ ...cfg, apiKey: 'demo', projectId: globalThis.PROJETO_TESTE || 'demo-ficha' }, nome);
const auths = new Map();
export function getAuth(app) { if (!auths.has(app)) { const a = ga(app); connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true }); auths.set(app, a); } return auths.get(app); }
const dbs = new Map();
export function getFirestore(app) { if (!dbs.has(app)) { const d = gf(app); connectFirestoreEmulator(d, '127.0.0.1', 8085); dbs.set(app, d); } return dbs.get(app); }
// Login Google de mentira: o e-mail vem de localStorage['teste:email'].
export const signInWithPopup = (auth) => { const email = localStorage.getItem('teste:email') || 'mestre@exemplo.com'; return signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name: email.split('@')[0] }))); };
export const reauthenticateWithPopup = async () => {};
