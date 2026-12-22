(function(root){
"use strict";
const trim=s=>String(s??"").replace(/[\u00a0\u200b]/g," ").replace(/\s+/g," ").trim();
const norm=s=>trim(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const cx=w=>(w.x0+w.x1)/2,cy=w=>(w.y0+w.y1)/2;
const median=a=>{if(!a.length)return .008;const b=[...a].sort((x,y)=>x-y);return b[Math.floor(b.length/2)]};
function wordsFromItem(text,x,y,width,height){
 const s=String(text??"");if(!s.trim())return [];
 const out=[];for(const m of s.matchAll(/\S+/g)){let start=m.index,end=start+m[0].length;out.push({text:m[0],x0:x+width*start/s.length,x1:x+width*end/s.length,y0:y,y1:y+height,confidence:100})}
 return out;
}
function textWords(items,view,util){
 const out=[];for(const item of items){if(typeof item.str!=="string"||!item.str.trim()||!item.transform)continue;
 const t=util.transform(view.transform,item.transform),h=Math.hypot(t[2],t[3])||Math.max(1,item.height*view.scale),x=t[4]/view.width,y=(t[5]-h*.86)/view.height,w=Math.max(1,item.width*view.scale)/view.width;
 out.push(...wordsFromItem(item.str,x,y,w,h/view.height));}
 return out;
}
function tsvWords(tsv,width,height){
 const out=[];for(const line of String(tsv||"").split(/\r?\n/).slice(1)){let c=line.split("\t");if(Number(c[0])!==5||!trim(c.slice(11).join("\t")))continue;let [x,y,w,h]=c.slice(6,10).map(Number),conf=Number(c[10]);if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)continue;out.push({text:trim(c.slice(11).join("\t")),x0:x/width,y0:y/height,x1:(x+w)/width,y1:(y+h)/height,confidence:conf})}return out;
}
function groupRows(words){
 const good=words.filter(x=>trim(x.text)&&[x.x0,x.y0,x.x1,x.y1].every(Number.isFinite));
 const h=median(good.map(w=>w.y1-w.y0).filter(v=>v>.002&&v<.04));const tol=Math.max(.0035,Math.min(.009,h*.58));
 const sorted=[...good].sort((a,b)=>cy(a)-cy(b)||a.x0-b.x0),groups=[];
 for(const w of sorted){let row=groups.at(-1);if(!row||Math.abs(cy(w)-row.y)>tol){row={y:cy(w),words:[]};groups.push(row)}row.words.push(w);row.y=row.words.reduce((a,x)=>a+cy(x),0)/row.words.length}
 return groups.map(r=>({...r,words:r.words.sort((a,b)=>a.x0-b.x0),text:trim(r.words.map(w=>w.text).join(" "))}));
}
const labels={
 branch:/\bSede\s*[:;]?/i,phone:/\bTel(?:[eé]fono)?\s*[:;]?/i,patient:/\bPaciente\s*[:;]?/i,doctor:/\bM[eé]dico\s*[:;]?/i,
 insurance:/\bAseguradora\s*(?:[/|]\s*)?Modalidad\s*[:;]?/i,issue:/\bFecha\s+de\s+emi\s*s?\s*i\s*[oó]\s*n\b(?!\s+de\s+indicaciones)\s*[:;]?/i,
 valid:/\b(?:Presupuesto\s+)?v[aá]lido\s+hasta\s*[:;]?/i,dx:/\b(?:DX|D[Xx])\s*[/|]?\s*Comentarios\s*[:;]?/i,
 scheme:/\bEsquema\s*[/|]?\s*(?:o\s+)?Tratamiento\s*[:;]?/i,kam:/\bKAM\s*[:;]?/i,schedule:/\bFecha\s+(?:de\s+)?programaci[oó]n\s*[:;]?/i,
 dob:/\bFecha\s+de\s+nacimiento\s*[:;]?/i,indicationDate:/\bFecha\s+de\s+emi\s*s?\s*i\s*[oó]\s*n\s+de\s+indicaciones\s*[:;]?/i,
 weight:/\bPeso(?:\s*\(kg\))?\s*[:;]?/i,height:/\bTalla(?:\s*\(m\))?\s*[:;]?/i,bmi:/\bIMC(?:\s*\(kg\/m[²2]\))?\s*[:;]?/i,
 device:/\bDispositivo\s*[:;]?/i,license:/\bC[eé]dula\s+profesional(?:\s+del\s+m[eé]dico)?\s*[:;]?/i,
 specialty:/\bEspecialidad\s*[:;]?/i,institution:/\bInstituci[oó]n\s+que\s+expide\s+la\s+c[eé]dula\s*[:;]?/i,signature:/\bFirma\s+del\s+m[eé]dico\s*[:;]?/i,fee:/\bHonorario\s+m[eé]dico\s*[:;]?/i
};
const fieldLabelSet=Object.values(labels);
function afterLabel(text,key){
 const pat=labels[key],m=text.match(pat);if(!m)return null;let v=text.slice(m.index+m[0].length);
 let next=v.length;for(const other of fieldLabelSet){if(other===pat)continue;const mm=v.match(other);if(mm&&mm.index<next)next=mm.index}return trim(v.slice(0,next).replace(/^[:;|\s]+/,""));
}
function rowValue(rows,key){for(let i=0;i<rows.length;i++){const value=afterLabel(rows[i].text,key);if(value!==null&&value!=="")return {value,index:i}}return {value:"",index:-1}}
function date(s){
 s=trim(s).replace(/[Oo]/g,"0").replace(/[Il]/g,"1");
 let m=s.match(/\b(20\d{2}|19\d{2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})\b/),yy,mm,dd;
 if(m){[,yy,mm,dd]=m}else{m=s.match(/\b(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(20\d{2}|19\d{2})\b/);if(!m)return "";[,dd,mm,yy]=m;if(+mm>12&&+dd<=12)[mm,dd]=[dd,mm]}
 const iso=[yy,String(mm).padStart(2,"0"),String(dd).padStart(2,"0")].join("-"),d=new Date(iso+"T00:00:00Z");if(!Number.isFinite(d.valueOf())||d.toISOString().slice(0,10)!==iso)return "";return iso;
}
function money(s){
 if(s===null||s===undefined)return null;let t=trim(s).replace(/\$/g,"").replace(/(?<=\d)[Oo](?=[\d.,]|$)/g,"0").replace(/(?<=\d)[Il](?=[\d.,]|$)/g,"1").replace(/\s/g,"");
 if(!t)return null;
 // Mexican quotation format uses comma thousands and a point for cents.
 t=t.replace(/[^0-9.,-]/g,"");if(!/\d/.test(t)||t.includes("-"))return null;
 if(t.includes(".")&&t.includes(",")){if(t.lastIndexOf(".")>t.lastIndexOf(","))t=t.replace(/,/g,"");else t=t.replace(/\./g,"").replace(",",".")}
 else if(t.includes(",")){let a=t.split(",");t=a.length===2&&a[1].length===2?a.join("."):a.join("")}
 if((t.match(/\./g)||[]).length>1)return null;const n=Number(t);return Number.isFinite(n)&&n>=0&&n<=1e9?Math.round(n*100)/100:null;
}
function moneyTokens(s){return Array.from(String(s).matchAll(/\$\s*(?:[0-9OIl][0-9OIl,. ]*\d|[0-9])(?:\.\d{2})?/g)).map(x=>money(x[0])).filter(x=>x!==null)}
function quantity(s){let t=trim(s).replace(/^[\s.():]+|[\s.():]+$/g,"").replace(/^[Il|]$/,"1").replace(/^O$/,"0");const m=t.match(/^\d{1,5}$/);return m&&Number(t)>0?Number(t):null}
function discount(s){
 let t=trim(s);if(/^[-—–−]+$/.test(t))return 0;if(!t)return null;let n=money(t.replace(/%/g,""));return n!==null&&n<=100?n:null;
}
// Recovers components only if the printed subtotal can be reproduced to the cent.
function recoverMissingAmounts(row,kind){
 const derived=[];
 const isMed=kind==="med",p=row.price,sub=row.sourceSubtotal;
 if(isMed)row.discount=0;
 if(!Number.isFinite(p)||p<=0||!Number.isFinite(sub)||sub<0){row.derived=derived;return row}
 const unitCents=Math.round(p*100),sumCents=Math.round(sub*100);
 if(unitCents<=0){row.derived=derived;return row}
 const lineTotal=(q,d)=>Math.round(unitCents*q*(1-d/100));
 const goodQty=q=>Number.isInteger(q)&&q>=1&&q<=99999;
 const hasQty=goodQty(row.qty),hasDisc=Number.isFinite(row.discount)&&row.discount>=0&&row.discount<=100;
 if(!hasQty&&hasDisc&&row.discount<100){
  const q=Math.round(sumCents/(unitCents*(1-row.discount/100)));
  if(goodQty(q)&&lineTotal(q,row.discount)===sumCents){row.qty=q;derived.push("qty")}
 }else if(!isMed&&!hasQty&&!hasDisc){
  // A whole-number ratio gives a no-discount suggestion; other discounted quantities could also fit.
  const q=Math.round(sumCents/unitCents);
  if(goodQty(q)&&lineTotal(q,0)===sumCents){row.qty=q;row.discount=0;derived.push("qty","discount")}
 }else if(!isMed&&hasQty&&!hasDisc){
  const gross=unitCents*row.qty,d=Math.round((1-sumCents/gross)*10000)/100;
  if(d>=0&&d<=100&&lineTotal(row.qty,d)===sumCents){row.discount=d;derived.push("discount")}
 }
 row.derived=derived;
 return row;
}
function kindOfHeading(r){
 const n=norm(r.text);if(/^medicamentos(?:\s*\(continuaci[oó]n\))?$/.test(n))return "med";
 if(/^servicios(?:\s*\(continuaci[oó]n\))?$/.test(n))return "service";
 if(/medicamento/.test(n)&&/c[oó]digo/.test(n)&&/cantidad/.test(n))return "med";
 if(/servicio/.test(n)&&/cantidad/.test(n)&&(/descuento/.test(n)||/total\s+c/.test(n)))return "service";
 return null;
}
function tableHeader(r){const n=norm(r.text);return /cantidad/.test(n)&&(/unitario|subtotal|descuento|codigo/.test(n))}
function cellsFor(words,kind){
 const edges=kind==="med"?[.4495,.6065,.7095,.8235]:[.4495,.5525,.6555,.8015];
 const buckets=[[],[],[],[],[]];for(const w of words){const c=cx(w);let i=edges.findIndex(x=>c<x);if(i<0)i=4;buckets[i].push(w)}return buckets.map(x=>trim(x.sort((a,b)=>a.x0-b.x0).map(w=>w.text).join(" ")));
}
function parseSegment(rows,kind,catalog,warnings,ix){
 const candidates=rows.filter(r=>r.text&&r.y<.98&&!tableHeader(r)&&!kindOfHeading(r));
 if(!candidates.length)return [];
 const anchors=[];const mapped=candidates.map(r=>({r,c:cellsFor(r.words,kind)}));
 for(let i=0;i<mapped.length;i++){let {c}=mapped[i];let qty=quantity(c[kind==="med"?2:1]),price=money(c[kind==="med"?3:2]),subtotal=money(c[4]);let priceC=c[kind==="med"?3:2];let strong=/(\$|[.,]\d{2})/.test(priceC)||/(\$|[.,]\d{2})/.test(c[4]);let code=kind==="med"&&/\d{5,}/.test(c[1].replace(/\s/g,""));if((strong&&(price!==null||subtotal!==null))||(qty!==null&&(price!==null||subtotal!==null))||(code&&qty!==null))anchors.push(i)}
 if(!anchors.length){let arr=candidates.map(r=>({name:r.text,desc:"",code:"",qty:null,price:null,discount:kind==="service"?null:0,sourceSubtotal:null}));warnings.push("No se reconocieron cantidades o precios de una sección. Revísala manualmente.");return arr}
 const groups=anchors.map(i=>({i,rows:[]}));
 for(let i=0;i<mapped.length;i++){const o=mapped[i];let nearest=groups.reduce((a,b)=>Math.abs(mapped[b.i].r.y-o.r.y)<Math.abs(mapped[a.i].r.y-o.r.y)?b:a,groups[0]);nearest.rows.push(o)}
 const result=[];
 for(const g of groups){const combined=g.rows.map(o=>o.r.words).flat();const base=cellsFor(combined,kind),a=mapped[g.i].c;
 // Preserve text in natural row order, while preferring the anchor for numeric columns.
 const merged=[0,1,2,3,4].map(i=>i===0||kind==="med"&&i===1?trim(g.rows.map(o=>o.c[i]).filter(Boolean).join(" ")):a[i]||base[i]);
 let name=merged[0],desc="",code="",qty,price,disc,subtotal=money(merged[4]);
 if(kind==="med"){code=trim(merged[1]).replace(/\s+/g,"");if(/^[0-9OIl-]{5,}$/.test(code))code=code.replace(/O/g,"0").replace(/[Il]/g,"1");qty=quantity(merged[2]);price=money(merged[3]);disc=0;
 const matches=(catalog||[]).filter(c=>c.type==="medicamento"&&String(c.code)===code);
 const exact=matches.find(c=>norm(name).startsWith(norm(c.name)+" ")||norm(name)===norm(c.name));
 if(exact){const nLen=exact.name.length;desc=trim(name.slice(nLen));name=trim(name.slice(0,nLen))}
 else if(matches.length===1){warnings.push("Verifica nombre y código del medicamento "+(name||code)+".")}
 } else {qty=quantity(merged[1]);price=money(merged[2]);disc=discount(merged[3])}
 const row=recoverMissingAmounts({name,desc,code,qty,price,discount:disc,sourceSubtotal:subtotal},kind);
 qty=row.qty;price=row.price;disc=row.discount;
 if(!name||qty===null||price===null||disc===null)warnings.push("Revisar partida "+(ix+result.length+1)+" de "+(kind==="med"?"medicamentos":"servicios")+": "+(name||"nombre no reconocido")+".");
 if(kind==="med"&&!code)warnings.push("Código no reconocido: "+(name||"medicamento")+".");
 if(qty!==null&&price!==null&&disc!==null&&subtotal!==null){const expected=Math.round(price*qty*(1-disc/100)*100)/100;if(Math.abs(expected-subtotal)>.011)warnings.push("El subtotal leído no coincide con cantidad × precio de "+(name||"una partida")+".")}
 result.push(row);
 }
 return result;
}
function readFields(rows){
 const fields={};for(const key of Object.keys(labels)){let value=rowValue(rows,key).value;if(value)fields[key]=["issue","valid","dob","indicationDate","schedule"].includes(key)?date(value):value}
 // Address is the text between the Sede and Tel. fields on the left side of the page.
 const branch=rowValue(rows,"branch"),phone=rowValue(rows,"phone");if(branch.index>=0){const left=trim(rows[branch.index].words.filter(w=>cx(w)<.64).map(w=>w.text).join(" "));fields.branch=afterLabel(left,"branch")||fields.branch;}if(branch.index>=0&&phone.index>branch.index){const ls=rows.slice(branch.index+1,phone.index).map(r=>trim(r.words.filter(w=>cx(w)<.64).map(w=>w.text).join(" "))).filter(x=>x&&!/^(SANAR[EÉ]|SANAR Y ESPERANZA)/i.test(x));if(ls.length)fields.address=trim(ls.join(" "))}
 if(fields.phone){let p=fields.phone.match(/(?:\+?52\s*)?(?:[0-9][\s-]*){10,13}/);if(p)fields.phone=trim(p[0])}
 for(const r of rows){let n=norm(r.text);if(/^bioequivalente$/.test(n.replace(/\s+/g,""))){fields.type="BIOEQUIVALENTE";break}if(/^(patente(?:\s*[/|-]\s*innovador)?|innovador(?:\s*[/|-]\s*patente)?)$/.test(n)){fields.type=trim(r.text).toUpperCase();break}}
 const sch=rowValue(rows,"scheme");if(sch.index>=0){const row=rows[sch.index];const left=trim(row.words.filter(w=>cx(w)<.466).map(w=>w.text).join(" "));const val=afterLabel(left,"scheme");if(val)fields.scheme=val;for(let i=sch.index+1;i<Math.min(rows.length,sch.index+3);i++){let r=rows[i];if(kindOfHeading(r)||fieldLabelSet.some(p=>p.test(r.text)))break;let text=trim(r.words.filter(w=>cx(w)<.466).map(w=>w.text).join(" "));if(text&&!/^(COTIZACI[ÓO]N|SANAR[EÉ])$/i.test(text))fields.scheme=trim((fields.scheme||"")+" "+text);}}
 const dx=rowValue(rows,"dx");if(dx.index>=0){for(let i=dx.index+1;i<Math.min(rows.length,dx.index+3);i++){let r=rows[i];if(kindOfHeading(r)||fieldLabelSet.some(p=>p.test(r.text)))break;let text=trim(r.text);if(text)fields.dx=trim((fields.dx||"")+" "+text);}}
 const modality=norm(fields.insurance||"");if(modality.includes("optimizado"))fields.priceMode="optimizado";else if(modality.includes("bolsillo")||modality==="particular")fields.priceMode="bolsillo";else if(modality.includes("pmp"))fields.priceMode="pmp";else if(modality.includes("aseguradora"))fields.priceMode="aseguradora";
 return fields;
}
function parsePages(pages,catalog=[]){
 const warnings=[],meds=[],services=[];let firstRows=[],allRows=[],footerRows=[],kind=null;
 pages.forEach((page,idx)=>{let rows=groupRows(page.words||[]),part=[],headerDone=false,inFooter=false;allRows.push(...rows);
 function flush(){if(part.length&&kind){let to=kind==="med"?meds:services;to.push(...parseSegment(part,kind,catalog,warnings,to.length));part=[]}}
 for(const r of rows){if(inFooter){footerRows.push(r);continue;}let heading=kindOfHeading(r),n=norm(r.text);let footer=/^subtotal\b|\biva\s+sobre\s+servicios|\btotal\b\s*\$/.test(n)&&!tableHeader(r)&&!heading;
 if(heading){flush();kind=heading;headerDone=true;continue}
 if(footer){flush();kind=null;inFooter=true;footerRows.push(r);continue}
 if(!headerDone&&idx===0&&!kind)firstRows.push(r);
 if(kind&&headerDone){if(!tableHeader(r)&&!/^pagina\s+\d+/.test(n)&&!/^la presente cotizacion/.test(n))part.push(r);}
 else if(headerDone)footerRows.push(r);
 }
 flush();kind=null;
 });
 const fields=readFields(firstRows);const grandRows=allRows.filter(r=>/\btotal\b/i.test(r.text)&&!tableHeader(r)&&/\$/.test(r.text));let sourceTotal=null;for(const r of grandRows){let m=r.text.match(/\bTOTAL\b\s*[:;]?\s*\$?\s*([\d,]+\.\d{2})/i);if(m){sourceTotal=money(m[1]);break}const right=trim(r.words.filter(w=>cx(w)>.80).map(w=>w.text).join(" "));const val=money(right);if(val!==null)sourceTotal=val}
 const inferred=[...meds,...services].filter(x=>x.derived?.length);if(inferred.length)warnings.unshift("Se sugirieron cantidades o descuentos de "+inferred.length+" partida(s) a partir del precio y subtotal del PDF. Confírmalos contra el original; si faltaban cantidad y descuento de un servicio, se sugirió descuento 0 únicamente cuando los importes coinciden.");
 if(!fields.patient)warnings.push("No se reconoció el nombre del paciente.");if(!fields.doctor)warnings.push("No se reconoció el médico.");if(!fields.issue||!fields.valid)warnings.push("Revisa las fechas de emisión y vigencia.");if(!meds.length&&!services.length)warnings.push("No se reconocieron partidas de medicamentos o servicios.");
 if(sourceTotal===null)warnings.push("No se reconoció el total impreso; compáralo con el PDF original.");
 return {fields,meds,services,sourceTotal,warnings:[...new Set(warnings)],rawText:allRows.map(r=>r.text).join("\n")};
}
const api={parsePages,groupRows,textWords,tsvWords,wordsFromItem,money,date,recoverMissingAmounts};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.SanareQuoteImport=api;
})(typeof globalThis!=="undefined"?globalThis:this);


