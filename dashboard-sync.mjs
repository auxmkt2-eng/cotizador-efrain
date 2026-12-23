// Sólo se carga al guardar o conectar. La conexión utiliza una sesión Firebase real.
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import { getAuth, setPersistence, browserSessionPersistence, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";
import { getFirestore, doc, getDocFromServer, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";
import { PROJECT_CONFIG, COLLECTION, ACCESS_COLLECTION, quoteDocument } from "./dashboard-contract.mjs?v=7";
const app=initializeApp(PROJECT_CONFIG,"efrainQuoteWriter");
const auth=getAuth(app),db=getFirestore(app);
const ready=(async()=>{await setPersistence(auth,browserSessionPersistence);await auth.authStateReady()})();
export async function currentUser(){await ready;return auth.currentUser}
export async function login(email,password){await ready;return (await signInWithEmailAndPassword(auth,email.trim(),password)).user}
export async function logout(){await ready;await signOut(auth)}
export async function checkWriter(user){
  if(!user||auth.currentUser?.uid!==user.uid)throw Error("Inicia sesión en Firebase.");
  const access=await getDocFromServer(doc(db,ACCESS_COLLECTION,user.uid));
  if(!access.exists()||access.data().cotizar!==true)throw Error("Esta cuenta no tiene permiso para guardar cotizaciones de Efraín.");
  return user;
}
export async function persistQuote(q) {
  const user=await checkWriter(await currentUser());
  const data=quoteDocument(q,user.uid);
  // Un ID por captura; merge conserva los estatus y comentarios editados en dashboard.
  await setDoc(doc(db,COLLECTION,q.cloudQuoteId),{...data,updatedAt:serverTimestamp()},{merge:true});
  return {id:q.cloudQuoteId,folio:data.folio,total:data.total};
}
