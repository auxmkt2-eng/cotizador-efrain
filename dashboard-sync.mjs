// Sesión anónima automática: no se solicita autorización individual para capturar.
// No se solicitan credenciales ni se guarda la cotización en almacenamiento del navegador.
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import { getAuth, setPersistence, browserLocalPersistence, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";
import { getFirestore, doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";
import { PROJECT_CONFIG, COLLECTION, quoteDocument } from "./dashboard-contract.mjs?v=7";
const app=initializeApp(PROJECT_CONFIG,"efrainQuoteWriter");
const auth=getAuth(app),db=getFirestore(app);
const ready=(async()=>{await setPersistence(auth,browserLocalPersistence);await auth.authStateReady()})();
let authPending=null;
export async function currentUser(){
  await ready;
  if(auth.currentUser)return auth.currentUser;
  if(!authPending)authPending=signInAnonymously(auth).then(r=>r.user).finally(()=>{authPending=null});
  return authPending;
}
export async function persistQuote(q) {
  const user=await currentUser();
  const data=quoteDocument(q,user.uid);
  await setDoc(doc(db,COLLECTION,q.cloudQuoteId),{...data,updatedAt:serverTimestamp()},{merge:true});
  return {id:q.cloudQuoteId,folio:data.folio,total:data.total};
}
