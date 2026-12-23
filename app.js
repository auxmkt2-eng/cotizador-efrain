(function(){
"use strict";
const $=id=>document.getElementById(id);
const ids=["branch","address","phone","issue","valid","patient","doctor","insurance","type","dx","dob","indicationDate","weight","height","bmi","device","license","specialty","institution","signature","fee","scheme","kam","schedule","priceMode"];
const source=window.SANARE_CATALOG;
if(!source||!Array.isArray(source.items))throw new Error("No se pudo cargar el catálogo SANARÉ.");
let catalog=structuredClone(source.items);
const modeLabels={optimizado:"Precio Optimizado",bolsillo:"Precio Bolsillo",pmp:"PMP",aseguradora:"Aseguradora"};
const modes=Object.keys(modeLabels);
function activeMode(){const mode=$("priceMode").value;return modes.includes(mode)?mode:"optimizado"}
function rateFor(c,mode=activeMode()){return c.prices&&Object.prototype.hasOwnProperty.call(c.prices,mode)?c.prices[mode]:c.price}
function tariffHint(c){const v=rateFor(c);return v===0?"$0.00 en base — captura manual":Number.isFinite(v)?fmt(v):"Sin precio — captura manual"}
function setSelectedPrice(kind){const med=kind==="medicamento",sel=$(med?"medSelect":"serviceSelect"),input=$(med?"medPrice":"servicePrice");const item=sel.value!==""?catalog[Number(sel.value)]:null;const v=item?rateFor(item):null;input.value=Number.isFinite(v)&&v>0?v:"";input.placeholder=item&&v===0?"Base $0.00; captura precio":"Precio editable"}
let meds=[],services=[],history=[],schemes=[],logo=null,qr=null,indicationURL=null,previewURL=null,manualType="medicamento",toastTimer;
const fmt=QuotePDF.money;
const showToast=t=>{$("toast").textContent=t;$("toast").classList.add("visible");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("visible"),3500)};
function localDate(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
function setDates(){const now=new Date();$("issue").value=localDate(now);now.setDate(now.getDate()+15);$("valid").value=localDate(now)}
$("issue").addEventListener("change",()=>{if(!$("issue").value)return;let d=new Date($("issue").value+"T12:00:00");d.setDate(d.getDate()+15);$("valid").value=localDate(d)});
function calcBMI(){const h=Number($("height").value),w=Number($("weight").value);$("bmi").value=h>0&&w>0?(w/(h*h)).toFixed(1):""}
$("height").addEventListener("input",calcBMI);$("weight").addEventListener("input",calcBMI);
function fieldValues(){return Object.fromEntries(ids.map(id=>[id,$(id).value.trim()]))}
let cloudQuoteId=null,cloudSavedPatient="",cloudBusy=false,cloudModule=null,pendingCloudSave=false,cloudReviewedForLogin=false;
const validCloudId=id=>typeof id==="string"&&/^efr-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
function state(){if(!cloudQuoteId&&globalThis.crypto?.randomUUID)cloudQuoteId="efr-"+crypto.randomUUID();return {version:1,cloudQuoteId,fields:fieldValues(),meds:structuredClone(meds),services:structuredClone(services),logo,qr}}
function cloudStatus(message,kind="info"){$("dashboardSyncStatus").textContent=message;$("dashboardSyncStatus").dataset.state=kind}
function resetCloudIdentity(){cloudQuoteId=null;cloudSavedPatient="";cloudStatus("Esta captura aún no se ha guardado en el dashboard.")}
function cloudLock(on){cloudBusy=on;for(const id of ["saveScheme","newQuote","loadQuotePdf","importQuoteBtn","showHistory","loadScheme","dashboardConnect","dashboardLogout"])$(id).disabled=on}
async function cloudApi(){if(!cloudModule)cloudModule=import("./dashboard-sync.mjs?v=7").catch(e=>{cloudModule=null;throw e});return cloudModule}
function cloudError(e){const code=String(e?.code||"");if(code.includes("permission-denied"))return "Firebase rechazó la operación. Revisa los permisos de esta cuenta.";if(code.includes("auth/"))return "No fue posible iniciar sesión. Verifica tus datos y la configuración de Firebase Authentication.";if(code.includes("unavailable")||code.includes("network")||!navigator.onLine)return "Sin conexión con Firebase. Intenta de nuevo; el folio se conserva.";return e?.message||"No se pudo confirmar el guardado."}
function cloudAccount(user){$("dashboardConnect").hidden=!!user;$("dashboardLogout").hidden=!user;$("dashboardAccount").textContent=user?"Conectado a Firebase":"Conexión a Firebase requerida"}
function openCloudLogin(saveAfter){pendingCloudSave=saveAfter;$("dashboardAuthError").textContent="";$("dashboardPassword").value="";$("dashboardAuthDialog").showModal()}
async function loginCloud(){
  const email=$("dashboardEmail").value.trim(),password=$("dashboardPassword").value;if(!email||!password){$("dashboardAuthError").textContent="Ingresa correo y contraseña de Firebase.";return}
  $("dashboardSignIn").disabled=true;$("dashboardAuthCancel").disabled=true;$("dashboardAuthError").textContent="Verificando acceso...";
  try{const api=await cloudApi(),user=await api.login(email,password);await api.checkWriter(user);cloudAccount(user);$("dashboardPassword").value="";const save=pendingCloudSave;pendingCloudSave=false;$("dashboardAuthDialog").close();if(save)await saveSchemeCloud(cloudReviewedForLogin);else cloudStatus("Cuenta autorizada. Guarda el esquema para enviar la cotización.")}
  catch(e){try{const api=await cloudApi();await api.logout()}catch(_){}cloudAccount(null);$("dashboardAuthError").textContent=cloudError(e)}
  finally{$("dashboardPassword").value="";$("dashboardSignIn").disabled=false;$("dashboardAuthCancel").disabled=false}
}
$("dashboardSignIn").onclick=loginCloud;
$("dashboardPassword").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();if(!$("dashboardSignIn").disabled)loginCloud()}});
$("dashboardAuthCancel").onclick=()=>{pendingCloudSave=false;$("dashboardPassword").value="";$("dashboardAuthDialog").close()};
$("dashboardAuthDialog").addEventListener("cancel",e=>{if($("dashboardSignIn").disabled)e.preventDefault();else{pendingCloudSave=false;$("dashboardPassword").value=""}});
$("dashboardConnect").onclick=async()=>{try{const api=await cloudApi(),user=await api.currentUser();if(user){await api.checkWriter(user);cloudAccount(user);cloudStatus("Cuenta autorizada.");return}openCloudLogin(false)}catch(e){cloudStatus(cloudError(e),"error");openCloudLogin(false)}};
$("dashboardLogout").onclick=async()=>{try{await (await cloudApi()).logout();cloudAccount(null);cloudStatus("Sesión cerrada. Los registros guardados permanecen en el dashboard.")}catch(e){cloudStatus(cloudError(e),"error")}};
async function saveSchemeCloud(skipReview=false){
 if(cloudBusy)return;
 if(!validate())return;
 const name=$("scheme").value.trim();
 if(!name||!$("kam").value.trim()||!$("branch").value.trim()){showToast("Completa esquema, KAM y sede.");return}
 if(importNeedsVerification&&skipReview!==true&&!confirm("¿Confirmas que revisaste los datos, cantidades y precios del PDF original antes de guardarlos en el dashboard?"))return;
 if(cloudSavedPatient&&normalize(cloudSavedPatient)!==normalize($("patient").value.trim())){
   showToast("El paciente ha cambiado. Inicia una nueva cotización para evitar sobrescribir la anterior.");return;
 }
 cloudLock(true);let slowTimer;
 try{
   cloudStatus("Conectando con el dashboard…","pending");const api=await cloudApi(),user=await api.currentUser();
   if(!user){cloudLock(false);cloudAccount(null);cloudReviewedForLogin=true;openCloudLogin(true);return}
   await api.checkWriter(user);cloudAccount(user);
   if(!cloudQuoteId)cloudQuoteId="efr-"+crypto.randomUUID();
   const q=state(),capturedPatient=q.fields.patient;
   cloudSavedPatient=capturedPatient;
   cloudStatus("Guardando cotización en Firebase. Espera confirmación…","pending");
   slowTimer=setTimeout(()=>cloudStatus("Todavía no hay confirmación del servidor. Mantén esta página abierta; el mismo folio evita duplicados.","pending"),15000);
   const result=await api.persistQuote(q);
   const tmpl={cloudQuoteId:q.cloudQuoteId,name,meds:structuredClone(q.meds),services:structuredClone(q.services)};
   const ix=schemes.findIndex(x=>x.cloudQuoteId===q.cloudQuoteId);if(ix<0)schemes.push(tmpl);else schemes[ix]=tmpl;refreshSchemes();
   const hx=history.findIndex(x=>x.cloudQuoteId===q.cloudQuoteId);if(hx>=0)history.splice(hx,1);snapshot(q);
   cloudStatus("Guardada en el dashboard · "+result.folio+" · "+fmt(result.total),"ok");
   showToast("Cotización guardada en el dashboard.");
 }catch(e){cloudStatus("No se confirmó el guardado. "+cloudError(e),"error");showToast("No se confirmó el guardado. Revisa la conexión.")}
 finally{clearTimeout(slowTimer);cloudLock(false)}
}
function normalize(s){return String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()}
function validPrice(v){return v!=null&&String(v).trim()!==""&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1e9}
function validQty(v){return v!=null&&String(v).trim()!==""&&Number.isInteger(Number(v))&&Number(v)>=1&&Number(v)<=99999}
function validDiscount(v){return v!=null&&String(v).trim()!==""&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=100}
function completeItem(x,isService){return !!String(x.name??"").trim()&&validQty(x.qty)&&validPrice(x.price)&&(!isService||validDiscount(x.discount))}
function missingItems(){return meds.filter(x=>!completeItem(x,false)).length+services.filter(x=>!completeItem(x,true)).length}
let importedSourceTotal=null,importNeedsVerification=false;
function create(tag,txt,cls){let e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e}
function options(kind){const isMed=kind==="medicamento",search=normalize($(isMed?"medSearch":"serviceSearch").value),select=$(isMed?"medSelect":"serviceSelect"),previous=select.value;
 let items=catalog.map((c,i)=>({...c,i})).filter(c=>c.type===kind&&normalize(c.code+" "+c.name+" "+c.desc+" "+(c.category||"")+" "+(c.classification||"")).includes(search));
 let sort=$("sort").value;if(!isMed||sort==="az")items.sort((a,b)=>a.name.localeCompare(b.name,"es"));else if(sort==="za")items.sort((a,b)=>b.name.localeCompare(a.name,"es"));else if(sort==="priceAsc")items.sort((a,b)=>(rateFor(a)??Infinity)-(rateFor(b)??Infinity));else items.sort((a,b)=>(rateFor(b)??-Infinity)-(rateFor(a)??-Infinity));
 select.replaceChildren(new Option("— Seleccionar —",""));for(const c of items)select.add(new Option((c.code?c.code+" — ":"")+c.name+(c.desc?" ("+c.desc+")":"")+" — "+tariffHint(c),String(c.i)));
 if(items.some(c=>String(c.i)===previous))select.value=previous;else select.value="";
 if(!select.value){$(isMed?"medPrice":"servicePrice").value="";$(isMed?"medPrice":"servicePrice").placeholder="Precio editable";}
}
function refreshOptions(){options("medicamento");options("servicio")}
function applyMode(){refreshOptions();setSelectedPrice("medicamento");setSelectedPrice("servicio");if(meds.length||services.length)showToast("Tarifa actualizada para las nuevas partidas. Las partidas agregadas conservan sus importes.");}
$("priceMode").addEventListener("change",()=>{let a=normalize($("insurance").value);if(!a||Object.values(modeLabels).some(v=>normalize(v)===a)||a==="particular")$("insurance").value=modeLabels[activeMode()];applyMode()});
$("insurance").addEventListener("change",()=>{const a=normalize($("insurance").value);const m=modes.find(k=>normalize(modeLabels[k])===a)||(a==="particular"?"bolsillo":null);if(m&&activeMode()!==m){$("priceMode").value=m;applyMode()}});
for(const b of source.branches||[])$("branchList").append(new Option(b.name,b.name));
$("branch").addEventListener("change",()=>{const b=(source.branches||[]).find(x=>normalize(x.name)===normalize($("branch").value));if(b){$("branch").value=b.name;$("address").value=b.address;$("phone").value=b.phone;}});
for(const [a,b] of [["medSearch","medicamento"],["serviceSearch","servicio"],["sort","medicamento"]])$(a).addEventListener("input",()=>options(b))
$("medSelect").addEventListener("change",()=>setSelectedPrice("medicamento"));
$("serviceSelect").addEventListener("change",()=>setSelectedPrice("servicio"));
function addFromCatalog(kind){const med=kind==="medicamento",sel=$(med?"medSelect":"serviceSelect").value,qty=$(med?"medQty":"serviceQty").value,price=$(med?"medPrice":"servicePrice").value,disc=med?0:$("serviceDiscount").value;if(sel===""||!validQty(qty)||!validPrice(price)||!validDiscount(disc)){showToast("Selecciona un concepto e introduce cantidad, precio y descuento válidos.");return}
 const a=catalog[Number(sel)];if(Number(price)===0&&!confirm("Confirmar que esta partida se cotiza en $0.00."))return;(med?meds:services).push({type:a.type,code:a.code,name:a.name,desc:a.desc,qty:Number(qty),price:Number(price),discount:Number(disc),tariff:activeMode()});renderTables();showToast(med?"Medicamento agregado.":"Servicio agregado.");}
$("addMed").onclick=()=>addFromCatalog("medicamento");$("addService").onclick=()=>addFromCatalog("servicio");
$("addFee").onclick=()=>{let v=$("fee").value;if(!validPrice(v)){showToast("Captura un honorario válido.");return}if(services.some(x=>x.code==="HONORARIOS"||normalize(x.name)==="honorario medico")){showToast("El honorario ya se agregó. Puedes editarlo en Servicios.");return}services.push({name:"HONORARIO MÉDICO",code:"HONORARIOS",desc:"",qty:1,price:Number(v),discount:0});renderTables();showToast("Honorario agregado a Servicios.")};
function inputCell(row,item,key,opts,cellTotal){const td=create("td"),inp=create("input");for(const [k,v] of Object.entries(opts))inp.setAttribute(k,v);inp.value=item[key]??"";inp.setAttribute("aria-label",opts["aria-label"]||key);
 const check=key==="qty"?validQty:key==="price"?validPrice:key==="discount"?validDiscount:null;
 if(check&&!check(item[key])){inp.classList.add("import-missing");inp.placeholder="Pendiente";inp.title="Completa este dato antes de generar el PDF."}
 if(item.derived?.includes(key)){inp.classList.add("import-derived");inp.title="Valor deducido del subtotal original; comprueba el PDF."}
 inp.addEventListener("change",()=>{let v=inp.value;const n=opts.type==="number";if(check&&v!==""&&!check(v)){inp.value=item[key]??"";showToast("Valor no válido.");return}item[key]=n?(v===""?null:Number(v)):v;if(item.derived)item.derived=item.derived.filter(k=>k!==key);renderTables()});td.append(inp);row.append(td)}
function drawRows(kind){const isMed=kind==="medicamento",body=$(isMed?"medRows":"serviceRows"),list=isMed?meds:services;body.replaceChildren();if(!list.length){let row=create("tr"),cell=create("td","Aún no hay "+(isMed?"medicamentos":"servicios")+".","empty");cell.colSpan=6;row.append(cell);body.append(row);return}
 list.forEach((item,i)=>{const row=create("tr");
 const nameCell=create("td"),nameInp=create("input");nameInp.className="name-input";nameInp.value=item.name??"";nameInp.placeholder="Nombre pendiente";nameInp.setAttribute("aria-label","Nombre de "+kind);if(!String(item.name??"").trim())nameInp.classList.add("import-missing");nameInp.onchange=()=>{item.name=nameInp.value.trim();renderTables()};nameCell.append(nameInp);
 if(isMed||item.desc){const desc=create("input");desc.className="name-input";desc.style.marginTop="5px";desc.value=item.desc||"";desc.placeholder="Descripción / presentación";desc.setAttribute("aria-label","Descripción");desc.onchange=()=>item.desc=desc.value;nameCell.append(desc)}row.append(nameCell);
 if(isMed)inputCell(row,item,"code",{type:"text","aria-label":"Código"});
 inputCell(row,item,"qty",{type:"number",min:"1",step:"1",class:"num-input","aria-label":"Cantidad"});
 inputCell(row,item,"price",{type:"number",min:"0",step:".01",class:"num-input","aria-label":"Precio unitario"});
 if(!isMed)inputCell(row,item,"discount",{type:"number",min:"0",max:"100",step:".01",class:"num-input","aria-label":"Descuento"});
 const complete=completeItem(item,!isMed),cell=create("td",complete?fmt(isMed?QuotePDF.calc([item],[]).med:QuotePDF.calc([],[item]).service):"Pendiente","money");if(!complete&&Number.isFinite(item.sourceSubtotal)){cell.append(create("small","PDF: "+fmt(item.sourceSubtotal),"original-subtotal"))}row.append(cell);
 const remove=create("td"),btn=create("button","Quitar","remove");btn.type="button";btn.setAttribute("aria-label","Quitar "+item.name);btn.onclick=()=>{list.splice(i,1);renderTables()};remove.append(btn);row.append(remove);body.append(row)});
}
function renderTables(){drawRows("medicamento");drawRows("servicio");const mOK=meds.every(x=>completeItem(x,false)),sOK=services.every(x=>completeItem(x,true));const t=QuotePDF.calc(mOK?meds:[],sOK?services:[]);$("totalMed").textContent=mOK?fmt(t.med):"Pendiente";$("totalService").textContent=sOK?fmt(t.service):"Pendiente";$("totalTax").textContent=sOK?fmt(t.tax):"Pendiente";$("totalGrand").textContent=mOK&&sOK?fmt(t.total):"Pendiente";
 const banner=$("draftNotice"),pending=missingItems();banner.hidden=!pending&&!importNeedsVerification;banner.textContent=(pending?pending+" partida(s) pendientes. Completa los campos marcados en rojo antes de emitir el PDF. ":"")+(importNeedsVerification?"Cotización importada: verifica los datos y los valores deducidos en amarillo contra el PDF original. ":"")+(importNeedsVerification&&Number.isFinite(importedSourceTotal)?"Total del PDF original: "+fmt(importedSourceTotal)+".":"");}
function manual(kind){manualType=kind;const isMed=kind==="medicamento";$("manualTitle").textContent="Capturar "+kind;for(const id of ["manualName","manualDesc","manualCode","manualPrice"])$(id).value="";$("manualQty").value=1;$("manualDiscount").value=0;$("manualCodeField").hidden=!isMed;$("manualDiscountField").hidden=isMed;$("manualDialog").showModal()}
$("manualMed").onclick=()=>manual("medicamento");$("manualService").onclick=()=>manual("servicio");
$("manualAdd").onclick=()=>{const name=$("manualName").value.trim(),price=$("manualPrice").value,qty=$("manualQty").value,discount=manualType==="medicamento"?0:$("manualDiscount").value;if(!name||!validPrice(price)||!validQty(qty)||!validDiscount(discount)){showToast("Completa nombre, cantidad y precio válidos.");return}
 (manualType==="medicamento"?meds:services).push({name,desc:$("manualDesc").value.trim(),code:manualType==="medicamento"?$("manualCode").value.trim():"",qty:+qty,price:+price,discount:+discount});$("manualDialog").close();renderTables()};
function download(bytes,name,mime){const url=URL.createObjectURL(new Blob([bytes],{type:mime})),a=create("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000)}
function safeFilename(s){return String(s||"cotizacion").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\p{L}\p{N}_-]+/gu,"_").replace(/^_+|_+$/g,"").slice(0,90)||"cotizacion"}
function fileName(f,ext){return [safeFilename(f.branch),safeFilename(f.patient),f.issue||localDate(),safeFilename(f.type)].join("_")+"."+ext}
function validate(){const f=fieldValues();if(!f.patient||!f.doctor||!f.issue||!f.valid){showToast("Completa paciente, médico y fechas.");$("quoteForm").reportValidity();return false}
 if(f.valid<f.issue){showToast("La vigencia no puede ser anterior a la emisión.");return false}
 if(!meds.length&&!services.length){showToast("Agrega al menos un medicamento o servicio.");return false}if(missingItems()){showToast("Completa las "+missingItems()+" partida(s) pendientes marcadas en rojo antes de emitir.");return false}return true}
function snapshot(data=state()){const h=structuredClone(data);h.savedAt=new Date().toISOString();history.unshift(h);if(history.length>100)history.pop();return h}
let lastPDF=null,lastState=null;
function makePDF(preview){if(!validate())return;const days=Math.round((Date.parse($("valid").value)-Date.parse($("issue").value))/86400000);if(days!==15&&!confirm("El texto oficial indica 15 días de vigencia, pero las fechas capturadas son diferentes. ¿Continuar?"))return;if(importNeedsVerification&&!confirm("¿Confirmas que revisaste los datos importados, los nombres, las cantidades, precios y descuentos contra el PDF original?"))return;try{lastState=state();lastPDF=QuotePDF.render(lastState);if(preview){if(previewURL)URL.revokeObjectURL(previewURL);previewURL=URL.createObjectURL(new Blob([lastPDF],{type:"application/pdf"}));$("pdfFrame").src=previewURL;$("previewDialog").showModal()}else{download(lastPDF,fileName(lastState.fields,"pdf"),"application/pdf");snapshot(lastState);showToast("PDF descargado.")}}catch(e){showToast("No se pudo generar el PDF: "+e.message);console.error(e)}}
$("previewPDF").onclick=()=>makePDF(true);$("downloadPDF").onclick=()=>makePDF(false);
$("previewDownload").onclick=()=>{if(lastPDF&&lastState){download(lastPDF,fileName(lastState.fields,"pdf"),"application/pdf");snapshot(lastState);showToast("PDF descargado.")}};
$("saveQuote").onclick=()=>{if(!validate())return;let q=snapshot();download(JSON.stringify(q,null,2),fileName(q.fields,"json"),"application/json");showToast("Cotización guardada. Resguarda el archivo de forma segura.")};
function cleanItem(x,isService){const name=String(x?.name||"").trim();if(!name||!validQty(x.qty)||!validPrice(x.price)||isService&&!validDiscount(x.discount??0))throw new Error("Partida no válida");return {name,code:String(x.code||""),desc:String(x.desc||""),qty:+x.qty,price:+x.price,discount:isService?+(x.discount||0):0}}
function safeImage(d){if(!d||typeof d!=="object")return null;if(typeof d.data!=="string"||!d.data.startsWith("data:image/jpeg;base64,")||!Number.isFinite(d.width)||!Number.isFinite(d.height)||d.width<=0||d.height<=0||d.width>2000||d.height>2000||d.data.length>3000000)return null;return {data:d.data,width:d.width,height:d.height}}
function restore(q){if(cloudBusy)throw new Error("Espera a que termine el guardado.");if(!q||!q.fields||!Array.isArray(q.meds)||!Array.isArray(q.services))throw new Error("Formato de cotización no válido");const m=q.meds.map(x=>cleanItem(x,false)),s=q.services.map(x=>cleanItem(x,true));for(const id of ids)$(id).value=String(q.fields[id]??(id==="priceMode"?"optimizado":""));if(!modes.includes($("priceMode").value))$("priceMode").value="optimizado";meds=m;services=s;cloudQuoteId=validCloudId(q.cloudQuoteId)?q.cloudQuoteId:null;cloudSavedPatient=cloudQuoteId?String(q.fields.patient||""):"";cloudStatus(cloudQuoteId?"Captura recuperada. Al guardarla se actualizará su mismo folio.":"Captura recuperada sin folio remoto.");importedSourceTotal=null;importNeedsVerification=false;refreshOptions();setSelectedPrice("medicamento");setSelectedPrice("servicio");logo=safeImage(q.logo);qr=safeImage(q.qr);refreshLogo();refreshQR();renderTables()}
$("importQuoteBtn").onclick=()=>$("importQuote").click();$("importQuote").onchange=async()=>{let f=$("importQuote").files[0];if(!f)return;try{let obj=JSON.parse(await f.text());if(!confirm("Se reemplazará la captura actual por la cotización importada. ¿Continuar?"))return;restore(obj);showToast("Cotización importada.")}catch(e){showToast("No se pudo importar: "+e.message)}finally{$("importQuote").value=""}};
$("showHistory").onclick=()=>{let list=$("historyRows");list.replaceChildren();if(!history.length)list.append(create("p","No hay cotizaciones guardadas en esta sesión."));history.forEach((q)=>{const el=create("div",null,"history-entry"),text=create("div"),name=create("strong",q.fields.patient||"Sin paciente"),t=QuotePDF.calc(q.meds,q.services);text.append(name,create("small",(q.fields.issue||"")+" · "+fmt(t.total)));const button=create("button","Abrir","btn subtle");button.type="button";button.onclick=()=>{if(confirm("¿Reemplazar la captura actual?")){restore(q);$("historyDialog").close();showToast("Cotización recuperada.")}};el.append(text,button);list.append(el)});$("historyDialog").showModal()};
function refreshSchemes(){const sel=$("schemeSelect");sel.replaceChildren(new Option("— Seleccionar esquema guardado —",""));schemes.forEach((s,i)=>sel.add(new Option(s.name,String(i))))}
$("saveScheme").onclick=saveSchemeCloud;
$("loadScheme").onclick=()=>{const s=schemes[Number($("schemeSelect").value)];if($("schemeSelect").value===""||!s){showToast("Selecciona un esquema guardado.");return}if(!confirm("Se reemplazarán los medicamentos y servicios actuales. Verifica las indicaciones médicas vigentes. ¿Continuar?"))return;meds=structuredClone(s.meds);services=structuredClone(s.services);$("scheme").value=s.name;renderTables()};
function viewIndication(){if(!indicationURL){showToast("Selecciona primero un archivo de indicación médica.");return}window.open(indicationURL,"_blank","noopener")}
$("viewIndication").onclick=viewIndication;$("viewIndicationTop").onclick=viewIndication;$("indication").onchange=()=>{if(indicationURL)URL.revokeObjectURL(indicationURL);let f=$("indication").files[0];indicationURL=f?URL.createObjectURL(f):null;if(f)showToast("Indicación cargada localmente.")};
function refreshQR(){const img=$("qrPreview"),status=$("qrStatus");if(qr){img.src=qr.data;img.hidden=false;status.textContent="QR listo para incluir en el PDF. Verifica que corresponda a esta cotización."}else{img.hidden=true;img.removeAttribute("src");status.textContent="Sin QR: carga la imagen oficial si deseas incluirla."}$("clearQR").hidden=!qr}
function refreshLogo(){const img=$("brandLogo");if(logo){img.src=logo.data;img.hidden=false;$("wordmark").hidden=true}else{img.hidden=true;img.removeAttribute("src");$("wordmark").hidden=false}}
async function imageFile(file){if(!file) return null;const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();let scale=Math.min(1,500/Math.max(img.width,img.height));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext("2d");ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);return {data:canvas.toDataURL("image/jpeg",.97),width:canvas.width,height:canvas.height}}finally{URL.revokeObjectURL(url)}}
$("logoFile").onchange=async()=>{try{logo=await imageFile($("logoFile").files[0]);refreshLogo();showToast("Logotipo actualizado.")}catch(e){showToast("No se pudo leer el logotipo.")}};$("qrFile").onchange=async()=>{try{qr=await imageFile($("qrFile").files[0]);refreshQR();showToast("QR actualizado. Comprueba su lectura antes de compartir.")}catch(e){showToast("No se pudo leer el QR.")}};
$("clearQR").onclick=()=>{qr=null;$("qrFile").value="";refreshQR()};
function reset(){if(cloudBusy)return;if(!confirm("¿Iniciar una cotización nueva? Guarda la captura actual si deseas conservarla."))return;$("quoteForm").reset();resetCloudIdentity();setDates();meds=[];services=[];importedSourceTotal=null;importNeedsVerification=false;qr=null;refreshQR();if(indicationURL)URL.revokeObjectURL(indicationURL);indicationURL=null;refreshOptions();renderTables();window.scrollTo({top:0,behavior:"smooth"});showToast("Nueva cotización iniciada.")}
$("newQuote").onclick=reset;
function drawCatalog(){const body=$("catalogRows");body.replaceChildren();catalog.forEach((c,i)=>{let row=create("tr");row.append(create("td",c.type),create("td",c.code),create("td",c.name+(c.desc?" — "+c.desc:"")),...["pmp","bolsillo","optimizado","aseguradora"].map(mode=>{const n=rateFor(c,mode);return create("td",Number.isFinite(n)?fmt(n):"—","money")}));let cell=create("td"),btn=create("button","Quitar","remove");btn.type="button";btn.onclick=()=>{catalog.splice(i,1);drawCatalog();refreshOptions()};cell.append(btn);row.append(cell);body.append(row)})}
$("openCatalog").onclick=()=>{drawCatalog();$("catalogDialog").showModal()};
function cleanCatalog(x){let type=normalize(x.type??x.tipo??"medicamento"),code=String(x.code??x.codigo??"").trim(),name=String(x.name??x.nombre??x.medicamento??x.servicio??"").trim(),desc=String(x.desc??x.descripcion??x.presentacion??"").trim(),price=x.price??x.precio??x.precio_unitario;
 type=type.startsWith("serv")?"servicio":type.startsWith("med")?"medicamento":"";
 const parse=v=>typeof v==="string"?v.replace(/[$,\s]/g,""):v;
 const raw=x.prices||{pmp:x.pmp,bolsillo:x.precio_bolsillo??x.bolsillo,optimizado:x.precio_optimizado??x.optimizado,aseguradora:x.precio_aseguradora??x.aseguradora};
 let prices={}; for(const mode of modes){const v=parse(raw[mode]);if(v!==undefined&&v!==null&&v!==""){if(!validPrice(v))throw new Error("Tarifa no válida: "+name);prices[mode]=Number(v)}}
 price=parse(price);if(!type||!name||(!Object.keys(prices).length&&!validPrice(price)))throw new Error("Concepto sin tipo, nombre o precio válido: "+name);
 const out={type,code,name,desc,category:String(x.category??x.categoria??""),classification:String(x.classification??x.clasificacion??"")};if(Object.keys(prices).length){out.prices=prices;if(validPrice(price))out.price=Number(price)}else out.price=Number(price);return out}
$("addCatalogItem").onclick=()=>{try{catalog.push(cleanCatalog({type:$("catType").value,code:$("catCode").value,name:$("catName").value,desc:$("catDesc").value,price:$("catPrice").value}));for(const id of ["catCode","catName","catDesc","catPrice"])$(id).value="";drawCatalog();refreshOptions();showToast("Concepto agregado al catálogo.")}catch(e){showToast(e.message)}};
function parseCSV(s){s=s.replace(/^\uFEFF/,"");let d=s.split(/\r?\n/)[0].includes(";")?";":",",rows=[],row=[],field="",quoted=false;for(let i=0;i<s.length;i++){const c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){field+='"';i++}else quoted=!quoted}else if(!quoted&&c===d){row.push(field);field=""}else if(!quoted&&(c==="\n"||c==="\r")){if(c==="\r"&&s[i+1]==="\n")i++;row.push(field);if(row.some(v=>v.trim()))rows.push(row);row=[];field=""}else field+=c}if(quoted)throw new Error("CSV con comillas sin cerrar.");row.push(field);if(row.some(v=>v.trim()))rows.push(row);if(rows.length<2)throw new Error("CSV sin conceptos.");let head=rows.shift().map(x=>normalize(x.trim()).replace(/\s+/g,"_"));return rows.map(r=>Object.fromEntries(head.map((h,i)=>[h,r[i]??""])))}
$("catalogFile").onchange=async()=>{const f=$("catalogFile").files[0];if(!f)return;try{const raw=await f.text(),data=f.name.toLowerCase().endsWith(".json")?JSON.parse(raw):parseCSV(raw);const arr=Array.isArray(data)?data:data.catalog;if(!Array.isArray(arr)||!arr.length)throw new Error("El catálogo está vacío.");const next=arr.map(cleanCatalog);if(confirm("Se reemplazará el catálogo actual por "+next.length+" conceptos importados. ¿Continuar?")){catalog=next;$("medSelect").value="";$("serviceSelect").value="";$("catalogStatus").textContent="Catálogo importado: "+next.length+" conceptos. Verifica los importes antes de emitir la cotización.";refreshOptions();drawCatalog();showToast(next.length+" conceptos importados.")}}catch(e){showToast("No se pudo importar: "+e.message)}finally{$("catalogFile").value=""}};
$("exportCatalog").onclick=()=>download(JSON.stringify(catalog,null,2),"catalogo-cotizador.json","application/json");
// Importación de una cotización PDF: lectura local, revisión y traslado explícito.
let importData=null,originalPdfURL=null;
const reviewFields=[
 ["branch","Sede",1],["address","Domicilio",2],["phone","Teléfono",1],
 ["patient","Paciente",2],["doctor","Médico",2],["issue","Fecha de emisión",1,"date"],["valid","Válido hasta",1,"date"],["type","Tipo de cotización",1],["insurance","Aseguradora / modalidad",1],
 ["priceMode","Tarifa para nuevas partidas",2,"mode"],["schedule","Fecha de programación",1,"date"],["kam","KAM",1],["dx","DX / comentarios",4,"textarea"],["scheme","Esquema / tratamiento",4,"textarea"],
 ["dob","Fecha de nacimiento",1,"date"],["indicationDate","Fecha de emisión de indicaciones",1,"date"],["weight","Peso (kg)",1],["height","Talla (m)",1],["bmi","IMC",1],["device","Dispositivo",1],["license","Cédula profesional",1],["specialty","Especialidad",1],["institution","Institución de cédula",2],["signature","Firma del médico",1],["fee","Honorario médico",1]
];
function viewOriginal(){if(originalPdfURL)window.open(originalPdfURL,"_blank","noopener")}
$("viewImportedPdf").onclick=viewOriginal;$("viewReviewPdf").onclick=viewOriginal;
function reviewValid(){if(!importData||!importData.meds.length&&!importData.services.length)return false;return importData.meds.every(x=>completeItem(x,false))&&importData.services.every(x=>completeItem(x,true))}
function updateReviewCompare(){
 if(!importData)return;const box=$("importCompare");box.replaceChildren();const valid=reviewValid();const original=create("div"),other=create("div");
 original.append(create("small","Total impreso en el PDF"),create("strong",importData.sourceTotal===null?"No reconocido":fmt(importData.sourceTotal)));
 if(valid){const tot=QuotePDF.calc(importData.meds,importData.services),difference=importData.sourceTotal===null?null:Math.round((tot.total-importData.sourceTotal)*100)/100;
 other.append(create("small","Total recalculado con partidas"),create("strong",fmt(tot.total)));
 const note=create("p",difference===null?"Compara el total con el documento original.":difference===0?"Los totales coinciden.":"Diferencia de "+fmt(Math.abs(difference))+". Revisa cantidades, precios y descuentos.");note.className=difference===0?"import-good":"import-alert";box.append(original,other,note)
 }else{other.append(create("small","Total recalculado con partidas"),create("strong","Pendiente de revisión"));box.append(original,other,create("p","Puedes pasar al cotizador y completar allí los datos pendientes. No se calculará el total definitivo hasta completar las partidas."))}
 const calculated=[...importData.meds,...importData.services].filter(x=>x.derived?.length).length;
 if(calculated){const hint=create("p",calculated+" partida(s) con cantidades o descuentos calculados. Están destacados en amarillo; compruébalos con el PDF original.");hint.className="import-alert";box.append(hint)}
 $("applyImportedQuote").disabled=false;
}
function reviewInputs(){let host=$("importFields");host.replaceChildren();for(const [key,label,span,type] of reviewFields){const field=create("div",null,"field"+(span>1?" span"+span:""));const l=create("label",label);let input=type==="textarea"?create("textarea"):type==="mode"?create("select"):create("input");if(type==="mode"){for(const mode of modes)input.add(new Option(modeLabels[mode],mode));if(!modes.includes(importData.fields.priceMode))importData.fields.priceMode="optimizado"}else if(type==="date")input.type="date";else if(type==="textarea")input.rows=2;input.id="imp_"+key;l.htmlFor=input.id;input.value=importData.fields[key]??"";input.placeholder="No reconocido";input.addEventListener("input",()=>{importData.fields[key]=input.value});field.append(l,input);host.append(field)}}
function reviewTable(kind){let isMed=kind==="med",list=isMed?importData.meds:importData.services,body=$(isMed?"importMedRows":"importServiceRows");body.replaceChildren();
 if(!list.length){const row=create("tr"),td=create("td","No se detectaron conceptos de este tipo. Puedes añadirlos si aparecen en el PDF.","empty");td.colSpan=6;row.append(td);body.append(row);return}
 list.forEach((item,i)=>{let tr=create("tr");
 function editable(key,placeholder,number=false,step="1"){const inp=create("input");inp.type=number?"number":"text";inp.value=item[key]??"";inp.placeholder=placeholder;inp.setAttribute("aria-label",placeholder+" fila "+(i+1));if(number){inp.min=key==="qty"?"1":"0";inp.step=step;if(key==="discount")inp.max="100";inp.className="num-input";if(item.derived?.includes(key)){inp.classList.add("import-derived");inp.title="Valor calculado a partir del subtotal impreso. Verifica con el PDF original."}if(inp.value==="")inp.classList.add("import-missing")}else inp.className="name-input";inp.addEventListener("input",()=>{item[key]=number?(inp.value===""?null:Number(inp.value)):inp.value;if(item.derived?.includes(key)){item.derived=item.derived.filter(k=>k!==key);inp.classList.remove("import-derived");inp.title=""}if(number){if(inp.value==="")inp.classList.add("import-missing");else inp.classList.remove("import-missing")}updateReviewCompare()});return inp}
 const nameCell=create("td");nameCell.append(editable("name",isMed?"Medicamento":"Servicio"));
 if(isMed){const desc=editable("desc","Presentación");desc.style.marginTop="5px";nameCell.append(desc)}tr.append(nameCell);
 if(isMed){const code=create("td");code.append(editable("code","Código"));tr.append(code)}
 for(const [key,p,step] of [["qty","Cantidad","1"],["price","Precio unitario",".01"]]){const td=create("td");td.append(editable(key,p,true,step));tr.append(td)}
 if(!isMed){const td=create("td");td.append(editable("discount","Descuento",true,".01"));tr.append(td)}
 tr.append(create("td",item.sourceSubtotal==null?"—":fmt(item.sourceSubtotal),"money"));
 const last=create("td"),remove=create("button","Quitar","remove");remove.type="button";remove.onclick=()=>{list.splice(i,1);reviewTable(kind);updateReviewCompare()};last.append(remove);tr.append(last);body.append(tr);
 });
}
function showImported(data){importData=data;$("importReadInfo").textContent=data.fileName+" · "+data.pageCount+" página(s) · "+(data.ocrPages?"Reconocimiento OCR de "+data.ocrPages+" página(s)":"Lectura de texto del PDF");
 const warning=$("importWarnings");warning.replaceChildren();if(data.warnings.length){warning.hidden=false;warning.append(create("strong","Puntos a revisar"));const ul=create("ul");for(const w of data.warnings)ul.append(create("li",w));warning.append(ul)}else warning.hidden=true;
 const img=$("importQRPreview"),note=$("importQRStatus");if(data.qr){img.src=data.qr.data;img.hidden=false;note.textContent="QR encontrado en el PDF. Se conservará en la nueva cotización; comprueba su correspondencia."}else{img.hidden=true;img.removeAttribute("src");note.textContent="No se reconoció el QR del PDF. Puedes cargar la imagen oficial desde Configuración del PDF."}
 $("importRaw").textContent=data.rawText;reviewInputs();reviewTable("med");reviewTable("service");updateReviewCompare();$("pdfImportDialog").showModal();
}
$("loadQuotePdf").onclick=()=>$("quotePdfFile").click();
$("quotePdfFile").onchange=async()=>{const file=$("quotePdfFile").files[0];if(!file)return;if(originalPdfURL)URL.revokeObjectURL(originalPdfURL);
 originalPdfURL=URL.createObjectURL(file);$("viewImportedPdf").hidden=false;$("loadQuotePdf").disabled=true;$("pdfImportStatus").textContent="Preparando lectura…";
 try{const data=await SanarePdfReader.readPdf(file,catalog,msg=>$("pdfImportStatus").textContent=msg);$("pdfImportStatus").textContent="Lectura finalizada. Revisa las partidas antes de trasladarlas.";showImported(data)}
 catch(e){$("pdfImportStatus").textContent="No se pudo leer el PDF: "+(e.message||"error de lectura");showToast("No se pudo importar el PDF. Consulta el mensaje de estado.")}
 finally{$("loadQuotePdf").disabled=false;$("quotePdfFile").value=""}
};
$("importAddMed").onclick=()=>{if(importData){importData.meds.push({name:"",desc:"",code:"",qty:null,price:null,discount:0,sourceSubtotal:null});reviewTable("med");updateReviewCompare()}};
$("importAddService").onclick=()=>{if(importData){importData.services.push({name:"",desc:"",code:"",qty:null,price:null,discount:0,sourceSubtotal:null});reviewTable("service");updateReviewCompare()}};
$("applyImportedQuote").onclick=()=>{if(!importData||cloudBusy)return;
 if(($("patient").value.trim()||meds.length||services.length)&&!confirm("Se sustituirán los datos y partidas de la cotización actual por los datos importados. ¿Continuar?"))return;
 resetCloudIdentity();const f=importData.fields;for(const id of ids)$(id).value=String(f[id]??(id==="priceMode"?"optimizado":""));
 if(!modes.includes($("priceMode").value))$("priceMode").value="optimizado";
 const branch=(source.branches||[]).find(x=>normalize(x.name)===normalize($("branch").value));if(branch){if(!$("address").value)$("address").value=branch.address;if(!$("phone").value)$("phone").value=branch.phone}
 const draftItem=(x,isService)=>({name:String(x.name??"").trim(),desc:x.desc||"",code:x.code||"",qty:validQty(x.qty)?Number(x.qty):null,price:validPrice(x.price)?Number(x.price):null,discount:isService?(validDiscount(x.discount)?Number(x.discount):null):0,sourceSubtotal:x.sourceSubtotal??null,derived:x.derived||[]});
 meds=importData.meds.map(x=>draftItem(x,false));services=importData.services.map(x=>draftItem(x,true));
 importedSourceTotal=importData.sourceTotal;importNeedsVerification=true;qr=safeImage(importData.qr);refreshQR();$("qrFile").value="";
 if(indicationURL)URL.revokeObjectURL(indicationURL);indicationURL=null;$("indication").value="";
 $("medSearch").value="";$("serviceSearch").value="";$("medSelect").value="";$("serviceSelect").value="";refreshOptions();renderTables();$("pdfImportDialog").close();$("pdfImportStatus").textContent="Cotización importada: "+meds.length+" medicamento(s) y "+services.length+" servicio(s). Verifica los datos antes de emitir.";showToast(missingItems()?"Cotización trasladada. Completa las partidas pendientes en el cotizador.":"Cotización trasladada. Los campos y precios siguen siendo editables.");
};
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$("quoteForm").addEventListener("submit",e=>e.preventDefault());
setDates();refreshOptions();refreshQR();renderTables();$("catalogStatus").textContent="Catálogo SANARÉ actualizado: "+catalog.filter(x=>x.type==="medicamento").length+" medicamentos y "+catalog.filter(x=>x.type==="servicio").length+" servicios. Todos los precios son editables; si la tarifa indica $0.00, captura o confirma el importe manualmente.";
})();

