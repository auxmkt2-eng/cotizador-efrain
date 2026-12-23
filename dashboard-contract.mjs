// Esquema de integración de cotizaciones comerciales. No incluye documentos clínicos,
// diagnóstico, fecha de nacimiento, indicaciones, firma ni imágenes.
export const COLLECTION = "cotizaciones_efrain";
export const ACCESS_COLLECTION = "cotizaciones_efrain_accesos";
export const PROJECT_CONFIG = {
  apiKey: "AIzaSyCUFENXy1PE7Q6lX7c54F8hH3RjStM9Fdc",
  authDomain: "cotizador-30.firebaseapp.com",
  projectId: "cotizador-30",
  storageBucket: "cotizador-30.firebasestorage.app",
  messagingSenderId: "150005004914",
  appId: "1:150005004914:web:5b217c06aa13e34b9960eb"
};
export const validQuoteId = id => typeof id==="string" && /^efr-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
export const newQuoteId = () => "efr-"+crypto.randomUUID();
export function folioFor(id) {
  if(!validQuoteId(id)) throw Error("Identificador de cotización inválido.");
  return "EFR-"+id.slice(4).replace(/-/g,"").slice(0,20).toUpperCase();
}
export function normalizeKam(kam) {
  const raw=String(kam??"").trim();
  const words=raw.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z]+/g," ").trim().split(/\s+/).filter(w=>!["DR","DOCTOR","I"].includes(w));
  return words.length===2 && words.includes("EFRAIN") && words.some(w=>/^[CK]AMARIN$/.test(w)) ? "DR. EFRAÍN CAMARÍN" : raw;
}
const str = v => String(v??"").trim();
function date(v) {
  const s=str(v);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
  const parsed=new Date(s+"T00:00:00Z");
  return !Number.isNaN(parsed.valueOf())&&parsed.toISOString().slice(0,10)===s?s:"";
}
function strictNumber(v,min,max,isInteger=false){
  if(v===null||v===undefined||str(v)==="") throw Error("Hay una cantidad, precio o descuento pendiente.");
  const n=Number(v);
  if(!Number.isFinite(n)||n<min||n>max||(isInteger&&!Number.isInteger(n))) throw Error("Hay un importe o cantidad inválido.");
  return n;
}
function convertItem(item,isService) {
  const nombre=str(item.name),cantidad=strictNumber(item.qty,1,99999,true),precioUnitario=Math.round(strictNumber(item.price,0,1e9)*100)/100;
  if(!nombre)throw Error("Falta el nombre de una partida.");
  const descuento=isService?strictNumber(item.discount,0,100):0;
  const subtotal=Math.round(Math.round(precioUnitario*100)*cantidad*(1-descuento/100))/100;
  return {nombre,codigo:str(item.code),descripcion:str(item.desc),cantidad,precioUnitario,descuento,subtotal};
}
export function quoteDocument(q,uid) {
  if(!q||!q.fields||!validQuoteId(q.cloudQuoteId)||!str(uid))throw Error("Cotización o sesión no válida.");
  const f=q.fields,fechaEmision=date(f.issue),fechaValidez=date(f.valid);
  if(!str(f.patient)||!str(f.doctor)||!str(f.scheme)||!str(f.kam)||!str(f.branch)||!fechaEmision||!fechaValidez||fechaValidez<fechaEmision)throw Error("Completa paciente, médico, KAM, sede, esquema, emisión y vigencia.");
  const medicamentos=q.meds.map(x=>convertItem(x,false)),servicios=q.services.map(x=>convertItem(x,true));
  if(!medicamentos.length&&!servicios.length)throw Error("Agrega al menos una partida.");
  const cents=list=>list.reduce((s,x)=>s+Math.round(x.subtotal*100),0);
  const med=cents(medicamentos),serv=cents(servicios),iva=Math.round(serv*.16);
  const data={schemaVersion:1,origen:"SANARE_EFRAIN",marca:"SANARE",moneda:"MXN",
    ownerUid:uid,folio:folioFor(q.cloudQuoteId),
    paciente:str(f.patient),medico:str(f.doctor),kam:normalizeKam(f.kam),aseguradora:str(f.insurance),
    sede:str(f.branch),telefono:str(f.phone),direccion:str(f.address),esquema:str(f.scheme),tipo:str(f.type),tarifa:str(f.priceMode),
    fechaEmision,fechaValidez,fechaProgramacion:date(f.schedule),medicamentos,servicios,
    subtotalMedicamentos:med/100,subtotalServicios:serv/100,ivaServicios:iva/100,total:(med+serv+iva)/100
  };
  // Dejar margen para el tamaño de documento de Firestore y los metadatos.
  if(new TextEncoder().encode(JSON.stringify(data)).length>650000)throw Error("La cotización supera el tamaño permitido; divide las partidas.");
  return data;
}
