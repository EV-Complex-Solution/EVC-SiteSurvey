'use strict';
// PDF. Two routes:
//  1. "สร้างไฟล์ PDF" draws the same HTML page to a canvas and wraps it as a PDF file. Works on phones and keeps an exact 16:9 page.
//  2. "พิมพ์" is the V20 route: window.print() with the same print stylesheet.
const segmenter=globalThis.Intl?.Segmenter?new Intl.Segmenter('th',{granularity:'grapheme'}):null;
const clusters=t=>segmenter?[...segmenter.segment(t)].map(s=>[s.index,s.segment]):[...t.matchAll(/[\s\S][\u0300-\u036f\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]*/gu)].map(m=>[m.index,m[0]]);

function textLines(node){ // one text node -> [{text,left,right,top,bottom}] as laid out by the browser
 const t=node.data,range=document.createRange(),lines=[];if(!t.trim())return lines;
 for(const [i,c] of clusters(t)){range.setStart(node,i);range.setEnd(node,i+c.length);const r=[...range.getClientRects()].find(r=>r.width>0);if(!r)continue;const last=lines.at(-1);
  if(last&&Math.abs(r.top-last.top)<r.height*.5&&r.left>=last.right-r.height){last.text+=c;last.right=Math.max(last.right,r.right)}else lines.push({text:c,left:r.left,right:r.right,top:r.top,bottom:r.bottom})}
 return lines}

function paintNode(ctx,el,o){ // o:{x,y} client origin; ctx is already scaled to CSS px
 const cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden')return;const r=el.getBoundingClientRect(),alpha=Number(cs.opacity);
 if(alpha<1&&!o.layer&&!el.classList.contains('obj')){const m=ctx.getTransform(),c=document.createElement('canvas');c.width=ctx.canvas.width;c.height=ctx.canvas.height;const x=c.getContext('2d');x.setTransform(m);paintNode(x,el,{...o,layer:true});ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha*=alpha;ctx.drawImage(c,0,0);ctx.restore();c.width=0;return}
 if(el.classList.contains('obj')){paintObject(ctx,el,o);return}
 const child={x:o.x,y:o.y},X=r.left-o.x,Y=r.top-o.y,W=r.width,H=r.height;
 if(el.tagName==='IMG'){if(el.naturalWidth)ctx.drawImage(el,X,Y,W,H);return}
 if(el.tagName==='svg'){paintSvg(ctx,el,X,Y,W,H);return}
 if(cs.backgroundColor!=='rgba(0, 0, 0, 0)'&&cs.backgroundColor!=='transparent'){ctx.fillStyle=cs.backgroundColor;ctx.fillRect(X,Y,W,H)}
 const bw=['Top','Right','Bottom','Left'].map(s=>cs['border'+s+'Style']==='none'?0:parseFloat(cs['border'+s+'Width']));
 for(const [n,x,y,w,h,s] of [[0,X,Y,W,bw[0],'Top'],[1,X+W-bw[1],Y,bw[1],H,'Right'],[2,X,Y+H-bw[2],W,bw[2],'Bottom'],[3,X,Y,bw[3],H,'Left']])if(bw[n]){ctx.fillStyle=cs['border'+s+'Color'];ctx.fillRect(x,y,w,h)}
 ctx.save();const clip=cs.overflowX!=='visible';if(clip){ctx.beginPath();ctx.rect(X+bw[3],Y+bw[0],W-bw[1]-bw[3],H-bw[0]-bw[2]);ctx.clip()}
 const nodes=[...el.childNodes].map((n,i)=>({n,i,z:n.nodeType===1?parseInt(getComputedStyle(n).zIndex)||0:0})).sort((a,b)=>a.z-b.z||a.i-b.i);
 for(const {n} of nodes){if(n.nodeType===1)paintNode(ctx,n,child);else if(n.nodeType===3)paintText(ctx,el,cs,n,child,clip?{right:r.right-bw[1],bottom:r.bottom-bw[2]}:null)}
 ctx.restore()}

function paintText(ctx,el,cs,node,o,box){
 let lines=textLines(node);if(!lines.length)return;ctx.font=cs.fontStyle+' '+cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;ctx.fillStyle=cs.color;ctx.textBaseline='alphabetic';ctx.textAlign='left';
 const m=ctx.measureText('ก'),asc=m.fontBoundingBoxAscent||parseFloat(cs.fontSize)*.9,desc=m.fontBoundingBoxDescent||parseFloat(cs.fontSize)*.25;
 if(box){const inside=lines.filter(l=>(l.top+l.bottom)/2<box.bottom),clamped=cs.webkitLineClamp!=='none'&&inside.length<lines.length;lines=inside;const l=lines.at(-1);
  if(l&&(clamped||cs.textOverflow==='ellipsis'&&l.right>box.right+1)){const max=box.right-l.left,parts=clusters(l.text).map(c=>c[1]);while(parts.length&&ctx.measureText(parts.join('')+'…').width>max)parts.pop();l.text=parts.join('')+'…';l.right=l.left+ctx.measureText(l.text).width}}
 for(const l of lines){const w=ctx.measureText(l.text).width,h=l.bottom-l.top,base=l.top-o.y+asc*h/(asc+desc);if(!w)continue;ctx.save();ctx.translate(l.left-o.x,base);ctx.scale((l.right-l.left)/w,1);ctx.fillText(l.text,0,0);ctx.restore()}}

function paintSvg(ctx,svg,X,Y,W,H){const [,,vw,vh]=svg.getAttribute('viewBox').split(' ').map(Number),font=getComputedStyle(svg).fontFamily;ctx.save();ctx.translate(X,Y);ctx.scale(W/vw,H/vh);const fillStroke=(a,v)=>{if(a('fill')!=='none'){ctx.fillStyle=a('fill');ctx.fill()}if(a('stroke')){ctx.lineWidth=v('stroke-width');ctx.strokeStyle=a('stroke');ctx.stroke()}};
 for(const n of svg.children){const a=k=>n.getAttribute(k),v=k=>Number(a(k));
  if(n.tagName==='line'){ctx.beginPath();ctx.setLineDash((a('stroke-dasharray')||'').split(' ').filter(Boolean).map(Number));ctx.moveTo(v('x1'),v('y1'));ctx.lineTo(v('x2'),v('y2'));ctx.lineWidth=v('stroke-width');ctx.strokeStyle=a('stroke');ctx.stroke();ctx.setLineDash([])}
  else if(n.tagName==='circle'){ctx.beginPath();ctx.arc(v('cx'),v('cy'),v('r'),0,7);fillStroke(a,v)}
  else if(n.tagName==='ellipse'){ctx.beginPath();ctx.ellipse(v('cx'),v('cy'),v('rx'),v('ry'),0,0,7);fillStroke(a,v)}
  else if(n.tagName==='rect'){ctx.beginPath();ctx.rect(v('x'),v('y'),v('width'),v('height'));fillStroke(a,v)}
  else if(n.tagName==='polygon'){ctx.beginPath();for(const p of a('points').split(' '))ctx.lineTo(...p.split(',').map(Number));ctx.closePath();fillStroke(a,v)}
  else if(n.tagName==='text'){const s=v('font-size')/20;ctx.save();ctx.translate(v('x'),v('y'));ctx.scale(s,s);ctx.font='bold 20px '+font;ctx.textAlign='center';ctx.textBaseline='alphabetic';if(a('stroke')){ctx.lineJoin='round';ctx.lineWidth=v('stroke-width')/s;ctx.strokeStyle=a('stroke');ctx.strokeText(n.textContent,0,0)}ctx.fillStyle=a('fill');ctx.fillText(n.textContent,0,0);ctx.restore()}}
 ctx.restore()}

function canvasFor(w,h,scale){const c=document.createElement('canvas');c.width=Math.round(w*scale);c.height=Math.round(h*scale);const x=c.getContext('2d',{alpha:false});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.scale(scale,scale);x.imageSmoothingQuality='high';return [c,x]}
const toJpeg=c=>new Promise((ok,no)=>c.toBlob(async b=>{if(!b)return no(Error('canvas'));const data=new Uint8Array(await b.arrayBuffer()),page={data,w:c.width,h:c.height};c.width=c.height=0;ok(page)},'image/jpeg',.92));

async function slidePages(list,progress){const area=$('exportArea'),out=[],a4=isA4(),{w,h}=paperOf(),W=a4?w*4:1280,H=a4?h*4:720;out.size=a4?[w*72/25.4,h*72/25.4].map(v=>+v.toFixed(2)):[960,540];
 for(const [n,s] of list.entries()){progress(n+1,list.length);area.style.width=W+'px';area.innerHTML=slide(s.i,false,s.part);await photosReady(area);const el=area.firstElementChild,o=el.getBoundingClientRect(),[c,x]=canvasFor(W,H,a4?2:1.5);paintNode(x,el,{x:o.left,y:o.top});out.push(await toJpeg(c))}
 area.replaceChildren();return out}
// Paper documents: A4 for After Visit, Letter with the EVC header on every page for the Application Form.
async function paperPages(html,progress){const area=$('exportArea'),out=[];area.innerHTML=html;const el=area.firstElementChild,form=el.classList.contains('form-doc'),W=form?816:794,H=form?1056:1123,M=form?28:46;area.style.width=W+'px';await photosReady(area);const o=el.getBoundingClientRect(),head=el.querySelector('.form-head'),top0=el.querySelector('.form-head')?115:M,blocks=[],breaks=[...el.querySelectorAll('.page-break')].map(n=>n.getBoundingClientRect().top-o.top),links=[...el.querySelectorAll('a[href]')].flatMap(a=>[...a.getClientRects()].map(r=>({x:r.left-o.left,y:r.top-o.top,w:r.width,h:r.height,url:a.href})));
 const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);for(let n=walker.nextNode();n;n=walker.nextNode()){if(n.nodeType===3){for(const l of textLines(n))blocks.push([l.top-o.top,l.bottom-o.top])}else if(['IMG','H1','H2','H3','FIGURE'].includes(n.tagName)){const r=n.getBoundingClientRect();if(r.height&&r.height<H-2*M-top0)blocks.push([r.top-o.top,r.bottom-o.top+({H2:40,H3:30}[n.tagName]||0)])}}
 const total=o.height;let from=0,fresh=true;while(from<total-1&&out.length<60){const top=fresh?0:top0,stop=breaks.find(b=>b>from+1)??total;let cut=from+H-top-M,next=false;if(cut>=stop-M){cut=stop;next=true}else for(let again=true;again;){again=false;for(const [a,b] of blocks)if(a<cut-.5&&b>cut+.5&&a>from+1){cut=a;again=true}}
  progress(out.length+1,Math.max(out.length+1,breaks.length+1));const [c,x]=canvasFor(W,H,2);if(!fresh&&head){const r=head.getBoundingClientRect();paintNode(x,head,{x:r.left,y:r.top})}x.save();x.beginPath();x.rect(0,top,W,Math.floor(cut-from)-(next&&cut<total?1:0));x.clip();paintNode(x,el,{x:o.left,y:o.top+from-top});x.restore();const page=await toJpeg(c),k=.75;page.links=links.filter(l=>l.y>=from-1&&l.y<cut).map(l=>({url:l.url,box:[l.x*k,(H-(l.y-from+top+l.h))*k,(l.x+l.w)*k,(H-(l.y-from+top))*k].map(v=>v.toFixed(1)).join(' ')}));out.push(page);from=cut;fresh=next}
 area.replaceChildren();out.size=[W*.75,H*.75];return out}

function buildPdf(pages,w,h,title){const enc=new TextEncoder(),parts=[],offsets=[];let size=0;const put=x=>{const b=typeof x==='string'?enc.encode(x):x;parts.push(b);size+=b.length},obj=(n,body)=>{offsets[n]=size;put(n+' 0 obj\n');body();put('\nendobj\n')};
 const hex='FEFF'+[...Array(title.length)].map((_,i)=>title.charCodeAt(i).toString(16).padStart(4,'0')).join('').toUpperCase();
 put('%PDF-1.4\n');put(new Uint8Array([37,226,227,207,211,10]));obj(1,()=>put('<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</DisplayDocTitle true>>>>'));obj(2,()=>put('<</Type/Pages/Count '+pages.length+'/Kids['+pages.map((_,i)=>(4+i*3)+' 0 R').join(' ')+']>>'));obj(3,()=>put('<</Title<'+hex+'>/Producer(EVC Site Review Studio)>>'));
 pages.forEach((p,i)=>{const n=4+i*3,draw='q '+w+' 0 0 '+h+' 0 0 cm /I Do Q';obj(n,()=>put('<</Type/Page/Parent 2 0 R/MediaBox[0 0 '+w+' '+h+']/Resources<</XObject<</I '+(n+2)+' 0 R>>>>/Contents '+(n+1)+' 0 R'+(p.links?.length?'/Annots['+p.links.map(l=>'<</Type/Annot/Subtype/Link/Rect['+l.box+']/Border[0 0 0]/A<</S/URI/URI('+l.url.replace(/[\\()]/g,'\\$&')+')>>>>').join('')+']':'')+'>>'));obj(n+1,()=>put('<</Length '+draw.length+'>>stream\n'+draw+'\nendstream'));obj(n+2,()=>{put('<</Type/XObject/Subtype/Image/Width '+p.w+'/Height '+p.h+'/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length '+p.data.length+'>>stream\n');put(p.data);put('\nendstream')})});
 const xref=size,count=offsets.length;put('xref\n0 '+count+'\n0000000000 65535 f \n');for(let i=1;i<count;i++)put(String(offsets[i]).padStart(10,'0')+' 00000 n \n');put('trailer\n<</Size '+count+'/Root 1 0 R/Info 3 0 R>>\nstartxref\n'+xref+'\n%%EOF');return new Blob(parts,{type:'application/pdf'})}

/* ---------- export sheet ---------- */
let exportJob=null,exportRun=0;const appTitle=document.title;
const pickedPages=()=>{const all=sheetList();return [...$('pdfPages').querySelectorAll('input:checked')].map(x=>all[+x.value])};
function openExport(job){flushAll();exportJob=job;exportRun++;$('pdfTitle').textContent=job.heading;$('pdfState').textContent='';$('pdfReady').hidden=true;$('pdfMake').disabled=false;$('pdfMake').hidden=false;$('pdfPrint').disabled=inClaude;
 $('pdfNote').textContent=inClaude?'พรีวิวนี้สั่งพิมพ์ไม่ได้ ใช้ปุ่มสร้างไฟล์ PDF':job.kind==='slides'?'ไฟล์ PDF เป็น'+paperOf().name+(isA4()?' '+paperOf().w+' × '+paperOf().h+' มม.':'')+' พร้อมแชร์ บน iPhone การพิมพ์อาจใช้กระดาษตามค่าของเครื่อง':'หัวข้อตรงตามแบบฟอร์ม EVC คำตอบมาจากแบบสำรวจ';
 const box=$('pdfWarn');box.replaceChildren();if(job.issues.length){const det=document.createElement('details'),sum=document.createElement('summary'),ul=document.createElement('ul');sum.textContent='ยังไม่ครบ '+job.issues.length+' รายการ จะออกเป็นฉบับร่าง';for(const t of job.issues){const li=document.createElement('li');li.textContent=t;ul.append(li)}det.className='intake-evidence';det.append(sum,ul);box.append(det)}
 const pagesBox=$('pdfPages');pagesBox.replaceChildren();pagesBox.hidden=job.kind!=='slides';if(job.kind==='slides')sheetList().forEach(({i,part},n)=>{const l=document.createElement('label'),c=document.createElement('input'),s=document.createElement('span');c.type='checkbox';c.checked=true;c.value=n;s.textContent=(n+1)+'. '+safeTitle(i).slice(0,40)+(part?' (ต่อ)':'');c.onchange=()=>{exportRun++;$('pdfReady').hidden=true;$('pdfMake').hidden=false;$('pdfState').textContent='';$('pdfMake').disabled=!pickedPages().length;$('pdfPrint').disabled=inClaude||!pickedPages().length};l.append(c,s);pagesBox.append(l)});
 $('pdfPreviewBox').open=false;$('pdfPreview').replaceChildren();
 if(!$('pdfDialog').open)$('pdfDialog').showModal();$('pdfDialog').scrollTop=0}
const openPdf=()=>openExport({kind:'slides',heading:'ส่งออก Brief เป็น PDF',title:'Brief – '+(d.name||'Untitled')+' – Site Review',issues:issues()});
function openFieldDoc(type){flushAll();const title=type+' – '+(readField('name')||'ยังไม่ระบุโครงการ');openExport({kind:'a4',heading:'ส่งออก '+type,title,issues:intakeIssues(),html:()=>fieldDocHtml(type)})}
$('pdf').onclick=openPdf;$('printBrief').onclick=openPdf;
$('pdfClose').onclick=()=>$('pdfDialog').close();$('pdfDialog').addEventListener('close',()=>{exportRun++;$('exportArea').replaceChildren()});
$('pdfMake').onclick=async()=>{const run=++exportRun,job=exportJob;$('pdfMake').disabled=true;const progress=(n,all)=>{if(run!==exportRun)throw Error('cancelled');$('pdfState').textContent='กำลังสร้างหน้า '+n+' จาก '+all};
 try{const slides=job.kind==='slides',pages=slides?await slidePages(pickedPages(),progress):await paperPages(job.html(),progress);if(run!==exportRun)return;
  const blob=buildPdf(pages,...pages.size,job.title);job.file=new File([blob],job.title.replace(/[\\/:*?"<>|]+/g,'-')+'.pdf',{type:'application/pdf'});
  $('pdfState').textContent='ไฟล์พร้อมแล้ว '+pages.length+' หน้า '+(blob.size/1048576).toFixed(1)+' MB';$('pdfMake').hidden=true;$('pdfReady').hidden=false;const share=canShareFile(job.file);$('pdfShare').hidden=!share;$('pdfDownload').classList.toggle('primary',!share);$('pdfDrive').hidden=!(driveAvailable&&driveClientId());if(!$('pdfDrive').hidden)loadGoogle().catch(()=>{});$('pdfReady').scrollIntoView({block:'end'})
 }catch(e){if(run===exportRun){console.warn(e);$('pdfState').textContent='สร้างไฟล์ไม่สำเร็จ ลองลดจำนวนหน้า หรือใช้ปุ่มพิมพ์'}}finally{if(run===exportRun)$('pdfMake').disabled=false}};
$('pdfShare').onclick=()=>shareOrSave(exportJob.file,exportJob.title);$('pdfDownload').onclick=()=>fileOut(exportJob.file.name,exportJob.file);
$('pdfPrint').onclick=async()=>{const job=exportJob,area=$('printArea'),slides=job.kind==='slides';area.innerHTML=slides?pickedPages().map(s=>slide(s.i,false,s.part)).join(''):job.html();document.body.classList.toggle('packet-print',!slides);await photosReady(area);document.title=job.title;$('pdfDialog').close();if($('intakeDialog').open)$('intakeDialog').close();window.print()};
window.addEventListener('afterprint',()=>{document.body.classList.remove('packet-print');document.title=appTitle});
$('pdfPreviewBox').ontoggle=()=>{const box=$('pdfPreview');box.style.height='';if(!$('pdfPreviewBox').open||!exportJob){box.replaceChildren();return}if(exportJob.kind==='slides'){box.innerHTML=pickedPages().map(s=>slide(s.i,false,s.part)).join('');hydratePhotos(box);return}box.innerHTML=exportJob.html();const el=box.firstElementChild,fit=()=>{const k=box.clientWidth/el.offsetWidth;el.style.transform='scale('+k+')';box.style.height=el.offsetHeight*k+'px'};fit();document.fonts?.ready.then(()=>{if(el.isConnected)fit()})};
