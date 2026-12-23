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
// Detect the three square QR finder marks on the lower-right side of the quotation.
 // This only copies pixels already present in the user's PDF; it does not generate or follow a URL.
function locateFooterQR(image,width,height){
 const xStart=Math.floor(width*.74),yStart=Math.floor(height*.42);
 const dark=new Uint8Array(width*height),rgba=image.data||image;
 for(let y=yStart;y<height;y++)for(let x=xStart;x<width;x++){let i=(y*width+x)*4;dark[y*width+x]=(rgba[i]+rgba[i+1]+rgba[i+2]<390&&rgba[i+3]>100)?1:0}
 const at=(x,y)=>x>=xStart&&x<width&&y>=yStart&&y<height?dark[y*width+x]:0;
 function ratio(r){let m=r.reduce((a,b)=>a+b,0)/7;if(m<1.15)return 0;return r.every((n,i)=>Math.abs(n-m*(i===2?3:1))<Math.max(1.1,m*(i===2?1.25:.64)))?m:0}
 const marks=[];
 function vertical(x,y,m){let a=y,b=y;while(a>=yStart&&at(x,a))a--;while(b<height&&at(x,b))b++;let c=a,d=b;while(c>=yStart&&!at(x,c))c--;while(d<height&&!at(x,d))d++;let e=c,f=d;while(e>=yStart&&at(x,e))e--;while(f<height&&at(x,f))f++;
 let r=[c-e,a-c,b-a-1,d-b,f-d],v=ratio(r);if(!v||Math.abs(v-m)>m*.6)return null;return {x,y:(a+b)/2,m:(m+v)/2}}
 for(let y=yStart+1;y<height-1;y++){let runs=[],start=xStart,last=at(start,y);
  for(let x=xStart+1;x<=width;x++){let val=x===width?1-last:at(x,y);if(val===last)continue;
   runs.push({n:x-start,start,black:last});if(runs.length>5)runs.shift();
   if(runs.length===5&&runs[0].black&&runs[2].black&&runs[4].black){
    let m=ratio(runs.map(r=>r.n));if(m){let center=Math.round(runs[2].start+(runs[2].n-1)/2),v=vertical(center,y,m);if(v){let old=marks.find(k=>Math.hypot(k.x-v.x,k.y-v.y)<Math.max(3,m*1.7));if(old){let n=old.hits+1;old.x+=(v.x-old.x)/n;old.y+=(v.y-old.y)/n;old.m+=(v.m-old.m)/n;old.hits=n}else marks.push({...v,hits:1})}}
   }start=x;last=val;
  }
 }
 const reliable=marks.filter(v=>v.hits>=Math.max(2,Math.floor(v.m)));
 let best=null;
 for(const tl of reliable)for(const tr of reliable)for(const bl of reliable){
  if(tl===tr||tl===bl||tr===bl)continue;
  const dx=tr.x-tl.x,dy=bl.y-tl.y,m=(tl.m+tr.m+bl.m)/3;if(dx<12*m||dy<12*m||Math.abs(dx-dy)>Math.max(3*m,.12*dx)||Math.abs(tr.y-tl.y)>Math.max(2*m,dx*.07)||Math.abs(bl.x-tl.x)>Math.max(2*m,dy*.07))continue;
  if(Math.max(tl.m,tr.m,bl.m)-Math.min(tl.m,tr.m,bl.m)>m*.55)continue;
  const modules=(dx+dy)/(2*m)+7;if(modules<20||modules>180)continue;
  const score=tl.hits+tr.hits+bl.hits;
  if(!best||score>best.score){const left=tl.x-3.5*m,top=tl.y-3.5*m,side=(dx+dy)/2+7*m;if(left<0||top<0||left+side>width||top+side>height)continue;best={left,top,side,module:m,score}}
 }
 return best;
}
function copyFooterQR(canvas){
 const ctx=canvas.getContext("2d"),match=locateFooterQR(ctx.getImageData(0,0,canvas.width,canvas.height),canvas.width,canvas.height);if(!match)return null;
 // Include a quiet zone without capturing adjacent text or unrelated patient information.
 const side=Math.max(1,Math.ceil(match.side)),pad=Math.ceil(match.module*4),target=document.createElement("canvas");target.width=side+2*pad;target.height=target.width;
 const out=target.getContext("2d");out.fillStyle="#fff";out.fillRect(0,0,target.width,target.height);out.imageSmoothingEnabled=false;
 out.drawImage(canvas,match.left,match.top,match.side,match.side,pad,pad,side,side);
 return {data:target.toDataURL("image/jpeg",.99),width:target.width,height:target.height};
}
async function readPdf(file,catalog,report=()=>{}){
 if(!file||!(/\.pdf$/i.test(file.name)||file.type==="application/pdf"))throw new Error("Selecciona un PDF de cotización.");
 if(file.size>25*1024*1024)throw new Error("El PDF supera 25 MB.");
 if(location.protocol==="file:")throw new Error("Para leer PDF abre el cotizador desde ABRIR_COTIZADOR.cmd, un servidor local o una dirección https://. El navegador bloquea los motores de PDF/OCR al abrir index.html directamente.");
 const lib=await pdfjs(),parser=root.SanareQuoteImport;
 report("Abriendo PDF…");const bytes=new Uint8Array(await file.arrayBuffer());
 const job=lib.getDocument({data:bytes,isEvalSupported:false,cMapUrl:asset("vendor/pdfjs/"),cMapPacked:true,standardFontDataUrl:asset("vendor/pdfjs/standard_fonts/"),wasmUrl:asset("vendor/pdfjs/wasm/"),useWorkerFetch:false,BinaryDataFactory:PackedBinaryDataFactory});
 let pdf=null,worker=null,ocrPages=0,textPages=0,qr=null;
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
   if(pageNo===pdf.numPages){try{qr=copyFooterQR(canvas)}catch(e){console.warn("No se pudo conservar el QR del pie.",e)}}
   const result=await worker.recognize(canvas,{}, {text:true,tsv:true});
   words=parser.tsvWords(result.data.tsv,canvas.width,canvas.height);canvas.width=canvas.height=0;
   if(words.length<8)throw new Error("No se pudo reconocer el texto de la página "+pageNo+". Usa una cotización más nítida.");
  }else {textPages++;if(pageNo===pdf.numPages){try{const viewport=page.getViewport({scale:Math.min(4,2500/Math.max(view.width,view.height))}),canvas=document.createElement("canvas");canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);const ctx=canvas.getContext("2d",{alpha:false});ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);await page.render({canvasContext:ctx,viewport,annotationMode:lib.AnnotationMode.DISABLE}).promise;qr=copyFooterQR(canvas);canvas.width=canvas.height=0}catch(e){console.warn("No se pudo conservar el QR del pie.",e)}}}
  pages.push({words,pageNo});page.cleanup();
 }
 const data=parser.parsePages(pages,catalog);data.ocrPages=ocrPages;data.textPages=textPages;data.pageCount=pdf.numPages;data.fileName=file.name;data.qr=qr;return data;
 }finally{if(worker)await worker.terminate().catch(()=>{});if(pdf)await pdf.destroy().catch(()=>{});else await job.destroy().catch(()=>{})}
}
root.SanarePdfReader={readPdf,PackedBinaryDataFactory,locateFooterQR};
})(globalThis);

