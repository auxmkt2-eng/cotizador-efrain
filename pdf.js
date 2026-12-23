(function(root){
"use strict";
const W=612,H=792,L=44,R=568,TW=524;
const C={navy:[.05,.29,.43],dark:[.20,.22,.23],gray:[.41,.42,.43],rose:[.57,.43,.36],line:[.81,.82,.83],head:[.94,.94,.94],light:[.97,.98,.98],green:[.15,.64,.36],white:[1,1,1],logo:[.70,.50,.46]};
const num=n=>Number(n).toFixed(2).replace(/\.00$/,"");
const money=n=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:2}).format(n);
const cents=n=>Math.round((Number(n)||0)*100);
function calc(meds,services){
 const medRows=meds.map(x=>Math.round(cents(x.price)*Number(x.qty)));
 const serviceRows=services.map(x=>Math.round(cents(x.price)*Number(x.qty)*(1-Number(x.discount||0)/100)));
 const med=medRows.reduce((a,b)=>a+b,0),service=serviceRows.reduce((a,b)=>a+b,0),tax=Math.round(service*.16);
 return {medRows:medRows.map(x=>x/100),serviceRows:serviceRows.map(x=>x/100),med:med/100,service:service/100,tax:tax/100,total:(med+service+tax)/100};
}
const cp={8364:128,8218:130,402:131,8222:132,8230:133,8224:134,8225:135,710:136,8240:137,352:138,8249:139,338:140,381:142,8216:145,8217:146,8220:147,8221:148,8226:149,8211:150,8212:151,732:152,8482:153,353:154,8250:155,339:156,382:158,376:159};
function esc(s){let t="";for(const ch of String(s??"")){let q=ch.codePointAt(0);q=cp[q]??q;if(q===10||q===13)q=32;if(q>255)q=63;if(q===40||q===41||q===92)t+="\\"+String.fromCharCode(q);else if(q<32||q>126)t+="\\"+q.toString(8).padStart(3,"0");else t+=String.fromCharCode(q);}return t}
const narrow="ilI.,:;!'|",wide="MW@%&QGO";
function measure(s,size,bold=false,spacing=0){let v=0;for(const ch of String(s)){const c=ch.normalize("NFD")[0];if(c===" ")v+=.28;else if(narrow.includes(c))v+=.25;else if(wide.includes(c))v+=.82;else if(/[A-Z]/.test(c))v+=.67;else if(/[0-9]/.test(c))v+=.56;else if(/[-/()]/.test(c))v+=.34;else v+=.53;}return v*size*(bold?1.045:1)+Math.max(0,String(s).length-1)*spacing}
function lines(s,width,size,bold=false){
 const out=[];for(let paragraph of String(s??"").split(/\r?\n/)){let line="";for(let word of paragraph.split(/\s+/).filter(Boolean)){while(measure(word,size,bold)>width&&word.length>1){if(line){out.push(line);line=""}let pos=1;while(pos<word.length&&measure(word.slice(0,pos+1),size,bold)<=width)pos++;out.push(word.slice(0,pos));word=word.slice(pos)}if(line&&measure(line+" "+word,size,bold)>width){out.push(line);line=word}else line=line?line+" "+word:word;}out.push(line)}return out.length?out:[""]
}
// Exact standard Helvetica glyph widths for the footer, including Spanish accents.
const footerWidths={};
for(const [letters,widths] of [["ABCDEFGHIJKLMNOPQRSTUVWXYZ",[667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611]],["abcdefghijklmnopqrstuvwxyz",[556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500]]])letters.split("").forEach((ch,i)=>footerWidths[ch]=widths[i]);
function footerMeasure(str,size){return Array.from(str).reduce((sum,ch)=>sum+(footerWidths[ch.normalize("NFD")[0]]??({" ":278,",":278,".":278,":":278,";":278,"%":889,"-":333}[ch]??(/[0-9]/.test(ch)?556:556))),0)*size/1000}
const FOOTER_LINES=[
"La presente cotización es válida por 15 días naturales e incluye únicamente los conceptos señalados; cualquier servicio adicional será cotizado por separado.",
"Para pacientes que no cuenten con aseguradora, se requiere un anticipo del 50% del importe total del tratamiento para su programación, y el pago restante",
"deberá realizarse al momento del ingreso. En pacientes con aseguradora, será indispensable presentar su carta de autorización vigente. En caso de",
"cancelación o reprogramación, se solicita avisar con al menos 24 horas de anticipación previas a la aplicación del tratamiento, de lo contrario, podrían",
"generarse cargos correspondientes al medicamento y a los servicios asociados. La presente cotización está sujeta a cambios si el médico tratante así lo indica."
];
function rgb(c,stroke=false){return c.map(x=>x.toFixed(3)).join(" ")+(stroke?" RG":" rg")}
function binaryString(bytes){let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.slice(i,i+8192));return s}
function jpegData(v){if(!v||!v.data||!v.width||!v.height)return null;const m=v.data.match(/^data:image\/jpeg;base64,(.+)$/);if(!m)return null;let d=typeof atob==="function"?atob(m[1]):Buffer.from(m[1],"base64").toString("latin1");return {width:v.width,height:v.height,data:d};}
class Pdf{
 constructor(images){this.pages=[];this.commands=[];this.images=images;this.newPage()}
 newPage(){this.commands=[];this.pages.push(this.commands)}
 push(s){this.commands.push(s)}
 line(x1,y1,x2,y2,c=C.line,w=.5){this.push(`${rgb(c,true)} ${num(w)} w ${num(x1)} ${num(H-y1)} m ${num(x2)} ${num(H-y2)} l S`)}
 rect(x,y,w,h,fill=null,stroke=null,sw=.5){this.push(`${fill?rgb(fill):""} ${stroke?rgb(stroke,true)+" "+num(sw)+" w":""} ${num(x)} ${num(H-y-h)} ${num(w)} ${num(h)} re ${fill&&stroke?"B":fill?"f":"S"}`)}
 text(s,x,y,size=9,bold=false,color=C.dark,align="left",spacing=0){
  s=String(s??"");const width=measure(s,size,bold,spacing);if(align==="right")x-=width;if(align==="center")x-=width/2;
  this.push(`BT /${bold?"F2":"F1"} ${num(size)} Tf ${rgb(color)} ${num(spacing)} Tc 1 0 0 1 ${num(x)} ${num(H-y)} Tm (${esc(s)}) Tj ET`);
 }
 footerText(str,x,y,size,width,justify){const count=(str.match(/ /g)||[]).length,extra=justify&&count?Math.max(0,(width-footerMeasure(str,size))/count):0;this.push(`BT /F1 ${num(size)} Tf ${rgb([.46,.46,.46])} 0 Tc ${num(extra)} Tw 1 0 0 1 ${num(x)} ${num(H-y)} Tm (${esc(str)}) Tj 0 Tw ET`)}
 img(key,x,y,w,h){let a=this.images[key];if(!a)return;let r=Math.min(w/a.width,h/a.height),iw=a.width*r,ih=a.height*r;this.push(`q ${num(iw)} 0 0 ${num(ih)} ${num(x+(w-iw)/2)} ${num(H-y-(h+ih)/2)} cm /${key} Do Q`)}
 finish(){
  const obj=[];function add(s){obj.push(s);return obj.length}function stream(s,props=""){return `<< /Length ${s.length} ${props} >>\nstream\n${s}\nendstream`}
  const catalog=add(""),pages=add(""),f1=add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),f2=add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");const imgs={};
  for(const [k,img] of Object.entries(this.images)){if(img)imgs[k]=add(stream(img.data,`/Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`))}
  const kids=[];for(const commands of this.pages){const content=add(stream(commands.join("\n")));const imgRes=Object.entries(imgs).map(([k,v])=>"/"+k+" "+v+" 0 R").join(" ");kids.push(add(`<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> /XObject << ${imgRes} >> >> /Contents ${content} 0 R >>`))}
  obj[catalog-1]=`<< /Type /Catalog /Pages ${pages} 0 R >>`;obj[pages-1]=`<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(x=>x+" 0 R").join(" ")}] >>`;
  let data="%PDF-1.4\n%\xE2\xE3\xCF\xD3\n",offsets=[0];obj.forEach((o,i)=>{offsets.push(data.length);data+=(i+1)+" 0 obj\n"+o+"\nendobj\n"});const xref=data.length;data+="xref\n0 "+(obj.length+1)+"\n0000000000 65535 f \n";offsets.slice(1).forEach(o=>data+=String(o).padStart(10,"0")+" 00000 n \n");data+=`trailer\n<< /Size ${obj.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;return Uint8Array.from(data,x=>x.charCodeAt(0)&255)
 }
}
function render(q){
 const f=q.fields||{},meds=q.meds||[],services=q.services||[],tot=calc(meds,services),pdf=new Pdf({Logo:jpegData(q.logo),QR:jpegData(q.qr)});
 let y=0;
 function wordmark(){
  if(pdf.images.Logo)pdf.img("Logo",419,33,149,44);
  else{pdf.text("SANARÉ",R,58,24,false,C.logo,"right",4.4);pdf.text("SANAR Y ESPERANZA S.A. DE C.V.",R,70,6.1,true,C.logo,"right",.9);}
 }
 function label(label,value,x,baseline,size=8.3,max=300){
  const lw=measure(label,size,true);pdf.text(label,x,baseline,size,true);
  const arr=lines(value??"",Math.max(20,max-lw-3),size);pdf.text(arr[0]??"",x+lw+5,baseline,size);
  for(let i=1;i<arr.length;i++)pdf.text(arr[i],x,baseline+i*(size+3),size);
  return Math.max(1,arr.length)*(size+3);
 }
 function header(first){
  pdf.text("Cotización",L,55,16.5,true,C.navy);wordmark();
  if(first){
   pdf.text("Sede: "+(f.branch||""),L,70,8.2,true,C.navy);
   const addr=lines(f.address||"",335,7.3);let aY=82;for(const a of addr){pdf.text(a,L,aY,7.3,false,C.gray);aY+=9.5}
   pdf.text("Tel: "+(f.phone||""),L,aY,7.3,false,C.gray);
   y=Math.max(104,aY+11);pdf.line(L,y,R,y,C.navy,1.35);
   y+=12;const seal=(f.type||"BIOEQUIVALENTE").toUpperCase().slice(0,90),badgeWidth=Math.min(TW,Math.max(88,measure(seal,8.3,true)+20));pdf.rect(L,y,badgeWidth,15,C.green);pdf.text(seal,L+badgeWidth/2,y+10.5,7.7,true,C.white,"center");
   y+=35;
   const left1=label("Paciente:",f.patient,L,y,8.5,345);const r1="Fecha de emisión: "+(f.issue||"");pdf.text(r1,R,y,8.2,true,C.dark,"right");y+=Math.max(16,left1+4);
   const left2=label("Médico:",f.doctor,L,y,8.5,345);pdf.text("Presupuesto válido hasta: "+(f.valid||""),R,y,8.2,true,C.dark,"right");y+=Math.max(16,left2+4);
   y+=Math.max(18,label("Aseguradora / Modalidad:",f.insurance,L,y,8.5,TW)+6);
   const dx=lines("DX / Comentarios: "+(f.dx||""),TW-18,8.3);const dxH=Math.max(20,dx.length*10.3+10);pdf.rect(L,y-6,TW,dxH,[.998,.998,.998],C.line,.45);
   let dY=y+7;dx.forEach((d,i)=>{if(i===0&&d.startsWith("DX / Comentarios:")){const k="DX / Comentarios:";pdf.text(k,L+7,dY,8.3,true);pdf.text(d.slice(k.length).trim(),L+13+measure(k,8.3,true),dY,8.3)}else pdf.text(d,L+7,dY,8.3);dY+=10.3});
   y+=dxH+8;
   const sch=label("Esquema / Tratamiento:",f.scheme,L,y,8.3,250);const kam=label("KAM:",f.kam,L+253,y,8.3,142);const sd=label("Fecha programación:",f.schedule,L+397,y,8.1,127);
   y+=Math.max(sch,kam,sd)+10;pdf.line(L,y,R,y,C.line,.55);y+=19;
  }else{
   pdf.line(L,75,R,75,C.navy,1.25);pdf.text("Paciente: "+(f.patient||""),L,91,8.3);y=112;
  }
 }
 function newPage(){pdf.newPage();header(false)}
 function ensure(space){if(y+space>H-50)newPage()}
 const specM=[.44,.18,.12,.13,.13],specS=[.44,.12,.12,.17,.15];
 function cellText(content,x,w,top,align,regular=true,bold=false,size=8.3){
  const arr=Array.isArray(content)?content:lines(content,w-12,size,bold);
  const max=arr.length;let ty=top+12;
  for(let i=0;i<max;i++){let t=arr[i];pdf.text(t,align==="left"?x+7:align==="right"?x+w-7:x+w/2,ty,size,bold,C.dark,align);ty+=10.3}
  return arr.length;
 }
 function makeTable(name,cols,head,items){
  const widths=cols.map((v)=>v*TW),xs=[L];widths.forEach(v=>xs.push(xs.at(-1)+v));
  function section(cont){ensure(48);pdf.text(name+(cont?" (continuación)":""),L,y,12.5,true,C.rose);y+=9;pdf.rect(L,y,TW,20,C.head,C.line,.7);head.forEach((h,i)=>{cellText(h,xs[i],widths[i],y,i===0?"left":h==="P. unitario"||h==="Subtotal"||h==="Total c/desc."?"right":"center",true,true,8.2);if(i)pdf.line(xs[i],y,xs[i],y+20,C.line,.65)});y+=20}
  section(false);
  if(!items.length){pdf.rect(L,y,TW,18,null,C.line,.6);pdf.text("Sin conceptos",L+7,y+12,8.1,false,C.gray);y+=18}
  for(const item of items){
   const nameText=(item.name||"")+(item.desc?" "+item.desc:"");
   const cells=item.cells;const textLines=lines(nameText,widths[0]-14,8.3);
   const rest=cells.map((v,i)=>lines(v,widths[i+1]-14,8.3));
   const rowH=Math.max(17.8,Math.max(textLines.length,...rest.map(a=>a.length))*10.1+7.2);
   if(y+rowH>H-50){newPage();section(true)}
   pdf.rect(L,y,TW,rowH,null,C.line,.6);for(let i=1;i<xs.length-1;i++)pdf.line(xs[i],y,xs[i],y+rowH,C.line,.6);
   let ty=y+Math.min(12,(rowH-3));for(let i=0;i<textLines.length;i++){
    let s=textLines[i];if(item.bold&&i===0&&s.startsWith(item.name)){let b=item.name;pdf.text(b,L+7,ty,8.3,true);const rem=s.slice(b.length).trim();if(rem)pdf.text(rem,L+11+measure(b,8.3,true),ty,8.3)}else pdf.text(s,L+7,ty,8.3);ty+=10.1
   }
   cells.forEach((v,i)=>cellText(rest[i],xs[i+1],widths[i+1],y,i===cells.length-1||i===cells.length-2&&name==="Medicamentos"||i===1&&name==="Servicios"?"right":"center",true,false,8.3));y+=rowH;
  }
  y+=13;pdf.line(L,y,R,y,C.line,.55);y+=18;
 }
 header(true);
 makeTable("Medicamentos",specM,["Medicamento","Código","Cantidad","P. unitario","Subtotal"],meds.map((m,i)=>({name:m.name,desc:m.desc,bold:true,cells:[String(m.code||""),String(m.qty),money(m.price),money(tot.medRows[i])]})));
 makeTable("Servicios",specS,["Servicio","Cantidad","P. unitario","Descuento (%)","Total c/desc."],services.map((s,i)=>({name:s.name,desc:s.desc,bold:false,cells:[String(s.qty),money(s.price),Number(s.discount)?Number(s.discount).toLocaleString("es-MX",{maximumFractionDigits:2})+"%":"—",money(tot.serviceRows[i])]})));
 y-=12;
 if(y+95+67>H-26)newPage();
 pdf.rect(L,y,TW,79,C.light,C.line,.7);pdf.line(L,y,R,y,C.navy,1.6);
 pdf.text("Subtotal",L+12,y+23,8.7,true);pdf.text("Medicamentos",L+12,y+35,8.7,true);pdf.text(money(tot.med),L+166,y+29,9.1,false,C.gray,"right");
 pdf.text("Subtotal",L+12,y+53,8.7,true);pdf.text("Servicios",L+12,y+65,8.7,true);pdf.text(money(tot.service),L+166,y+59,9.1,false,C.gray,"right");
 pdf.text("IVA sobre Servicios (16%)",L+180,y+29,8.4,true);pdf.text(money(tot.tax),L+359,y+29,9.1,false,C.gray,"right");
 pdf.text("TOTAL",L+408,y+29,11.1,true,C.navy,"right");pdf.text(money(tot.total),R-12,y+29,13.3,true,C.navy,"right");
 y+=95;
 // Footer from the official quotation reference: rule, five text lines, QR at right.
 const textW=455,qrSize=55,footHeight=67,footerSize=Math.min(6.4,...FOOTER_LINES.map(l=>textW/footerMeasure(l,1)));
 if(y+footHeight>H-26)newPage();pdf.line(L,y,R,y,[.80,.80,.80],.65);
 let fy=y+14;FOOTER_LINES.forEach((l,i)=>{pdf.footerText(l,L,fy,footerSize,textW,i<FOOTER_LINES.length-1);fy+=9.6});
 if(pdf.images.QR)pdf.img("QR",R-qrSize-1,y+10,qrSize,qrSize);
 if(pdf.pages.length>1){pdf.pages.forEach((p,i)=>{pdf.commands=p;pdf.text(`Página ${i+1} de ${pdf.pages.length}`,R,H-17,7,false,C.gray,"right")})}
 return pdf.finish();
}
const api={render,calc,measure,lines,money};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.QuotePDF=api;
})(typeof globalThis!=="undefined"?globalThis:this);

