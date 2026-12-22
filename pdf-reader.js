(function(root){
"use strict";
let pdfModule=null,ocrScript=null;
const asset=p=>new URL(p,document.baseURI).href;
let cmapPackPromise=null;
// Consolidates the 168 PDF.js character maps into one bundled resource.
class PackedBinaryDataFactory {
 constructor() {}
 async fetch({kind,filename}){
  if(typeof filename!=="string"||! /^[A-Za-z0-9_.-]+$/.test(filename)||filename==="."||filename==="..")throw new Error("Nombre de recurso PDF no válido.");
  if(kind==="cMapUrl"){
   if(!cmapPackPromise)cmapPackPromise=fetch(asset("vendor/pdfjs/cmaps.pack.json")).then(r=>{if(!r.ok)throw Error("No se pudo cargar el mapa de caracteres del PDF.");return r.json()}).catch(e=>{cmapPackPromise=null;throw e});
   const pack=await cmapPackPromise,encoded=Object.hasOwn(pack,filename)?pack[filename]:null;
   if(typeof encoded!=="string")throw new Error("Mapa de caracteres PDF no incluido: "+filename);
   return Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  }
  const dir=kind==="standardFontDataUrl"?"standard_fonts":kind==="wasmUrl"?"wasm":null;
  if(!dir)throw new Error("Tipo de recurso PDF desconocido.");
  const response=await fetch(asset("vendor/pdfjs/"+dir+"/"+filename));
  if(!response.ok)throw new Error("No se pudo cargar el recurso PDF: "+filename);
  return new Uint8Array(await response.arrayBuffer());
 }
}

function loadScript(src){return new Promise((resolve,reject)=>{const tag=document.createElement("script");tag.src=src;tag.async=true;tag.onload=resolve;tag.onerror=()=>reject(new Error("No se pudo cargar el motor OCR."));document.head.append(tag)})}
async function pdfjs(){if(!pdfModule){pdfModule=import(asset("vendor/pdfjs/pdf.min.mjs")).catch(e=>{pdfModule=null;throw e})}const lib=await pdfModule;lib.GlobalWorkerOptions.workerSrc=asset("vendor/pdfjs/pdf.worker.min.mjs");return lib}
async function getWorker(report){
 if(!root.Tesseract){if(!ocrScript)ocrScript=loadScript(asset("vendor/tesseract/tesseract.min.js")).catch(e=>{ocrScript=null;throw e});await ocrScript}
 const opt={workerPath:asset("vendor/tesseract/worker.min.js"),corePath:asset("vendor/tesseract/tesseract-core-lstm.js"),workerBlobURL:false,logger:m=>{if(m.status==="recognizing text")report("Reconociendo texto… "+Math.round((m.progress||0)*100)+"%");else if(m.status==="loading language traineddata")report("Preparando modelo de OCR en español…");else report("Preparando lector OCR…")}};
 // An optional installed model allows entirely offline OCR. Otherwise Tesseract downloads spa from the official JSDelivr package.
 try{let response=await fetch(asset("vendor/tesseract/spa.traineddata.gz"),{method:"HEAD",cache:"no-cache"});if(response.ok&&(!response.headers.get("content-type")||!response.headers.get("content-type").includes("text/html")))opt.langPath=asset("vendor/tesseract")}catch(_){}
 let timeout;const task=root.Tesseract.createWorker("spa",1,opt);
 const timer=new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new Error("El motor OCR no pudo iniciar. Comprueba Internet para descargar el modelo de español o instala spa.traineddata.gz de forma local.")),90000)});
 try{const worker=await Promise.race([task,timer]);await worker.setParameters({tessedit_pageseg_mode:root.Tesseract.PSM.SPARSE_TEXT,preserve_interword_spaces:"1"});return worker}catch(e){task.then(w=>w.terminate()).catch(()=>{});throw e}finally{clearTimeout(timeout)}
}
async function readPdf(file,catalog,report=()=>{}){
 if(!file||!(/\.pdf$/i.test(file.name)||file.type==="application/pdf"))throw new Error("Selecciona un PDF de cotización.");
 if(file.size>25*1024*1024)throw new Error("El PDF supera 25 MB.");
 if(location.protocol==="file:")throw new Error("Para leer PDF abre el cotizador desde ABRIR_COTIZADOR.cmd, un servidor local o una dirección https://. El navegador bloquea los motores de PDF/OCR al abrir index.html directamente.");
 const lib=await pdfjs(),parser=root.SanareQuoteImport;
 report("Abriendo PDF…");const bytes=new Uint8Array(await file.arrayBuffer());
 const job=lib.getDocument({data:bytes,isEvalSupported:false,cMapUrl:asset("vendor/pdfjs/"),cMapPacked:true,standardFontDataUrl:asset("vendor/pdfjs/standard_fonts/"),wasmUrl:asset("vendor/pdfjs/wasm/"),useWorkerFetch:false,BinaryDataFactory:PackedBinaryDataFactory});
 let pdf=null,worker=null,ocrPages=0,textPages=0;
 try{pdf=await job.promise;if(pdf.numPages>25)throw new Error("El PDF tiene más de 25 páginas. Selecciona solo las páginas de la cotización.");
 const pages=[];
 for(let pageNo=1;pageNo<=pdf.numPages;pageNo++){
  report("Leyendo página "+pageNo+" de "+pdf.numPages+"…");
  const page=await pdf.getPage(pageNo),view=page.getViewport({scale:1}),tc=await page.getTextContent();
  let words=parser.textWords(tc.items,view,lib.Util);
  const raw=words.map(w=>w.text).join(" ");
  if(words.length<35||!/(paciente|medicamentos?|servicios?|cotizaci[oó]n|cantidad)/i.test(raw)||(!/\$\s*\d/.test(raw)&&/medicamentos?|servicios?/i.test(raw))){
   ocrPages++;report("Página "+pageNo+" contiene una imagen. Iniciando OCR…");
   if(!worker)worker=await getWorker(report);
   const scale=Math.min(4,2500/Math.max(view.width,view.height)),viewport=page.getViewport({scale});
   const canvas=document.createElement("canvas");canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);const ctx=canvas.getContext("2d",{alpha:false});
   ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);
   await page.render({canvasContext:ctx,viewport,annotationMode:lib.AnnotationMode.DISABLE}).promise;
   const result=await worker.recognize(canvas,{}, {text:true,tsv:true});
   words=parser.tsvWords(result.data.tsv,canvas.width,canvas.height);canvas.width=canvas.height=0;
   if(words.length<8)throw new Error("No se pudo reconocer el texto de la página "+pageNo+". Usa una cotización más nítida.");
  }else textPages++;
  pages.push({words,pageNo});page.cleanup();
 }
 const data=parser.parsePages(pages,catalog);data.ocrPages=ocrPages;data.textPages=textPages;data.pageCount=pdf.numPages;data.fileName=file.name;return data;
 }finally{if(worker)await worker.terminate().catch(()=>{});if(pdf)await pdf.destroy().catch(()=>{});else await job.destroy().catch(()=>{})}
}
root.SanarePdfReader={readPdf,PackedBinaryDataFactory};
})(globalThis);

