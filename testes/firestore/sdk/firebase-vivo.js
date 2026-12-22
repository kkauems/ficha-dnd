import { getFirestore as gf, connectFirestoreEmulator } from 'firebase/firestore';
export { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, writeBatch, onSnapshot, arrayUnion } from 'firebase/firestore';
const dbs = new Map();
export function getFirestore(app) { if (!dbs.has(app)) { const d = gf(app); connectFirestoreEmulator(d, '127.0.0.1', 8085); dbs.set(app, d); } return dbs.get(app); }
