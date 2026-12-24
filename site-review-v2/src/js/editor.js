'use strict';
// Page editor: tabs, stage gestures, photos, markers, frames and layers.
let tab='photo',sub='adjust',tool='inspect',photoLocked=false,focusing=false,start=null,selectedMark=-1,newMarkSize='S',newColor='red';
const stageEl=$('stage');
const pinTools=[['A','A'],['B','B'],['C','C'],['1','1'],['2','2'],['3','3'],['4','4']];
const toolHints={inspect:'เลือกกรอบภาพ',markmove:'ลากหมุดที่เลือก หรือแตะตำแหน่งใหม่',arrow:'ลากจากโคนลูกศรไปยังจุดที่ชี้',ellipse:'ลากครอบจุดที่ต้องการ',rect:'ลากครอบจุดที่ต้องการ',route:'แตะจุดเริ่มต้น แล้วแตะจุดสิ้นสุด',proposed:'แตะจุดเริ่มต้น แล้วแตะจุดสิ้นสุด',distance:'แตะตำแหน่ง แล้วใส่ระยะที่วัดจริง'};

function changed(){d.status='DRAFT';recordUndo();persistSoon();render()}
// Typing updates the draft at once and redraws the page shortly after, so the keyboard stays responsive.
let typingTimer=0;
function typed(brief=true){d.status='DRAFT';if(brief)recordTyping();persistSoon();clearTimeout(typingTimer);typingTimer=setTimeout(render,180)}

function stageMode(){
 if(tab==='photo'){if(sub==='adjust')return currentPhoto().src&&!photoLocked?'pan':'select';if(sub==='mark')return tool;return 'inspect'}
 if(tab==='layer')return isFree(d.pages[idx],slot)?'frame':'inspect';
 return 'inspect'}
const selectedPhotoEl=()=>stageEl.querySelector('.photo.selected');

/* ---------- rendering ---------- */
function render(){clearTimeout(typingTimer);syncDriveLink();const selected=allowedPages(d);if(!selected.includes(idx)){idx=0;slot=0;selectedMark=-1}if(!activeSlots(d.pages[idx]).includes(slot))slot=activeSlots(d.pages[idx])[0];const parts=pageParts(idx);if(!parts[part]?.items.some(x=>x.j===slot))part=Math.max(0,parts.findIndex(s=>s.items.some(x=>x.j===slot)));document.body.dataset.paper=d.paper;renderStage();renderPanel(selected);renderPagesSoon()}
function renderStage(){
 const mode=stageMode();stageEl.className=mode==='pan'?'pan':mode==='frame'?'frame':mode==='select'||mode==='inspect'?'':'draw';
 stageEl.innerHTML=slide(idx,true,part);hydratePhotos(stageEl);layoutStage();drawHelpers();const note=stageEl.querySelector('.note');$('noteWarn').hidden=note.scrollHeight<=note.clientHeight+2;
 $('toolHint').textContent=mode==='pan'?'ลากหรือจีบซูมบนภาพ':mode==='frame'?(isA4()&&currentPhoto().lock!==false?'ลากเพื่อย้าย ขนาดล็อกอยู่':'ลากเพื่อย้าย จับมุมแดงเพื่อปรับขนาด'):tab==='photo'&&sub==='caption'?'แตะข้อความบนหน้าเพื่อแก้':sceneMode()?(currentPhoto().src?'แตะวัตถุเพื่อเลือก ลากเพื่อย้าย':'แตะกรอบเพื่อเลือกรูป'):mode==='select'?(currentPhoto().src?'':'แตะกรอบเพื่อเลือกรูป'):tab==='photo'&&sub==='mark'?(!currentPhoto().src?'เพิ่มรูปก่อนวางเครื่องหมาย':start?'แตะจุดสิ้นสุด':isShape(tool==='markmove'?currentPhoto().marks[selectedMark]:null)?'ลากเพื่อย้าย ลากจุดกลมเพื่อปรับ':toolHints[tool]||'แตะบนภาพเพื่อวาง '+tool):''}
function drawHelpers(){ // screen-only: line start point and selection ring
 const svg=stageEl.querySelector('.photo.selected svg.overlay');if(!svg||tab!=='photo'||sub!=='mark')return;const ph=currentPhoto(),b=markBox(photoRatio(ph)||1),ring=(x,y,r)=>{const c=document.createElementNS('http://www.w3.org/2000/svg','circle');for(const [k,v] of Object.entries({cx:x*b.k,cy:y/b.k,r,fill:'none',stroke:'#17181b','stroke-width':.5,'stroke-dasharray':'1 .6'}))c.setAttribute(k,v);svg.append(c)};
 if(start)ring(start.x,start.y,1.8);const m=tool==='markmove'?ph.marks[selectedMark]:null;if(isShape(m)){for(const [kx,ky] of shapeHandles(m)){ring(m[kx],m[ky],1.7);const c=svg.lastChild;c.setAttribute('fill','#fff');c.removeAttribute('stroke-dasharray')}}else if(m){if(m.kind==='line'){ring(m.x,m.y,2);ring(m.x2,m.y2,2)}else ring(m.x,m.y,(markSizes[m.size]||4)+1)}}
// Area to enlarge: the visible part of the photo while marking, otherwise the whole frame.
function focusRect(){const f=stageEl.querySelector('[data-frame="'+slot+'"]'),r=f?.getBoundingClientRect(),l=tab==='photo'&&(sub==='mark'||sub==='object')?f?.querySelector('.photo-layer')?.getBoundingClientRect():null,c=f?.querySelector('.photo')?.getBoundingClientRect();if(!l||!c)return r;const left=Math.max(l.left,c.left),top=Math.max(l.top,c.top),w=Math.min(l.right,c.right)-left,h=Math.min(l.bottom,c.bottom)-top;return w>4&&h>4?{left,top,width:w,height:h}:r}
function layoutStage(){const s=stageEl.querySelector('.slide');if(!s)return;const W=stageEl.clientWidth,H=stageEl.clientHeight;if(!W||!H)return;const ratio=paperOf().w/paperOf().h,base=Math.min(W,H*ratio);let w=base,x=(W-w)/2,y=(H-w/ratio)/2;s.style.width=w+'px';s.style.left=x+'px';s.style.top=y+'px';
 if(focusing){const r=focusRect();if(r?.width){const k=clamp(Math.min(W*.97/r.width,H*.97/r.height),1,12);w=base*k;s.style.width=w+'px';const r2=focusRect(),o2=s.getBoundingClientRect();x=W/2-(r2.left-o2.left+r2.width/2);y=H/2-(r2.top-o2.top+r2.height/2);s.style.left=x+'px';s.style.top=y+'px'}}
 drawObjectBox()}
function setFocusing(on){focusing=on;document.body.classList.toggle('focusing',on);$('focusFrame').setAttribute('aria-pressed',String(on));$('focusFrame').querySelector('span').textContent=on?'ดูทั้งหน้า':'ขยายกรอบ';layoutStage()}
new ResizeObserver(()=>layoutStage()).observe(stageEl);

function setValue(id,v){const el=$(id);if(el.value!==v)el.value=v}
function renderPanel(selected){
 const q=d.pages[idx],ph=currentPhoto(),sheets=sheetList(),pos=sheetAt(idx,part,sheets);
 $('pname').textContent=d.name||d.thai||'ยังไม่ระบุชื่อ';$('title').textContent=safeTitle(idx)+(part?' (ต่อ)':'');$('pageNo').textContent=(pos+1)+'/'+sheets.length;$('status').textContent=d.status;
 $('prev').disabled=pos<=0;$('next').disabled=pos>=sheets.length-1;
 const full=selected.filter(i=>activePhotos(d.pages[i]).every(p=>p.src)).length;$('bar').style.width=full/selected.length*100+'%';$('progressText').textContent='รูปครบ '+full+' จาก '+selected.length+' หน้า';$('briefCount').textContent=sheets.length+' หน้าในเอกสาร';$('printBrief').textContent='Brief · '+sheets.length+' หน้า';$('addBriefPage').disabled=d.pages.length>=maxPages;
 $('slots').innerHTML=activeSlots(q).map(j=>'<button type="button" data-s="'+j+'" class="'+(j===slot?'on ':'')+(q.photos[j].src?'has':'')+'">'+esc(q.photos[j].title||frameLabel(idx,j))+'</button>').join('');
 setValue('caption',ph.caption);setValue('photoTitle',ph.title);setValue('notes',q.notes);setValue('pageTitle',q.title);setValue('pageSubtitle',q.subtitle);$('titlePreset').value=headings.includes(q.title)?q.title:'';
 $('guidance').textContent=pageDef(idx)[3]+(briefCheck[typeIdx(idx)]?' · '+briefCheck[typeIdx(idx)]:'');
 for(const b of $('photoModes').children)b.setAttribute('aria-pressed',String(b.dataset.sub===sub));for(const k of ['adjust','mark','object','caption'])$('sub-'+k).hidden=k!==sub;
 $('pick').textContent=ph.src?'เปลี่ยนรูป':'เลือกรูป';$('pick').classList.toggle('primary',!ph.src);$('viewControls').hidden=!ph.src;
 $('layouts').innerHTML=Object.entries(layouts).map(([id,x])=>'<button type="button" class="layoutbtn '+(id===q.layout?'active':'')+'" data-layout="'+id+'"><span class="layout-icon '+id+'">'+'<i></i>'.repeat(x[1])+'</span>'+x[0]+'</button>').join('');
 const hidden=hiddenSlots(q).filter(j=>q.photos[j].src).length;$('hiddenFrames').hidden=!hidden;$('hiddenFrames').textContent=hidden?'มี '+hidden+' ภาพที่ซ่อนอยู่ เลือกเลย์เอาต์ที่มีกรอบมากขึ้นเพื่อเรียกคืน':'';
 renderMarks();syncControls();syncLayers();renderExtras(sheets);renderScene()}

let pagesTimer=0;
function renderPagesSoon(){clearTimeout(pagesTimer);pagesTimer=setTimeout(renderPages,document.querySelector('#nav .pg')?220:0)}
function renderPages(){const box=$('nav');if(!box.offsetParent)return;const selected=allowedPages(d);
 box.innerHTML=d.pages.map((p,i)=>{const on=selected.includes(i),more=pageParts(i).length-1,op=(k,label,path,off)=>'<button type="button" data-op="'+k+'" data-at="'+i+'" aria-label="'+label+'" title="'+label+'" '+(off?'disabled':'')+'><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg></button>';return '<div class="pg '+(i===idx?'on ':'')+(on?'':'off')+'"><button type="button" data-page="'+i+'" '+(on?'':'disabled ')+(i===idx?'aria-current="page"':'')+'>'+slide(i)+'<b>'+(on?sheetAt(i,0)+1+'. ':'')+esc(p.title||pageCaption(i))+(more?' <i>+'+more+' หน้าต่อ</i>':'')+'</b></button><label><input type="checkbox" data-brief-index="'+i+'" '+(on?'checked ':'')+(p.key==='cover'?'disabled ':'')+'>'+(p.key==='cover'?'ใส่ในเอกสารเสมอ':'ใส่ในเอกสาร')+'</label><div class="pgops">'+op('up','เลื่อนหน้าขึ้น','m6 14 6-6 6 6',i===0)+op('down','เลื่อนหน้าลง','m6 10 6 6 6-6',i===d.pages.length-1)+op('copy','ทำสำเนาหน้า','M8 8h12v12H8zM16 8V4H4v12h4',d.pages.length>=maxPages)+op('delete','ลบหน้า','M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',d.pages.length<2)+'</div></div>'}).join('');hydratePhotos(box)}
function renderReader(){const r=$('reader');if(r.hidden){r.replaceChildren();return}r.innerHTML=sheetList().map(s=>'<button type="button" data-page="'+s.i+'" data-at="'+s.part+'" aria-label="แก้ไขหน้า '+esc(safeTitle(s.i))+'">'+slide(s.i,false,s.part)+'</button>').join('');hydratePhotos(r);r.querySelector('[data-page="'+idx+'"]')?.scrollIntoView({block:'center'})}

/* ---------- navigation ---------- */
const stacked=()=>getComputedStyle($('grip')).display!=='none';
function setPanel(open){document.body.classList.toggle('panel-closed',!open);$('grip').setAttribute('aria-expanded',String(open));$('reader').hidden=open;renderReader();if(open)layoutStage()}
function setTab(next,focus=false){tab=next;start=null;selectedMark=-1;if(tool==='markmove')tool='inspect';document.body.dataset.tab=next;for(const b of $('tabs').children){const on=b.dataset.tab===next;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;$('panel-'+b.dataset.tab).hidden=!on;if(on&&focus)b.focus()}$('panel').scrollTop=0;if(document.body.classList.contains('panel-closed'))setPanel(true);render()}
$('tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(!b)return;if(b.dataset.tab===tab&&stacked())setPanel(document.body.classList.contains('panel-closed'));else setTab(b.dataset.tab)};
$('tabs').onkeydown=e=>{const all=[...$('tabs').children],i=all.findIndex(b=>b.dataset.tab===tab),go={Home:0,End:all.length-1,ArrowLeft:(i+all.length-1)%all.length,ArrowRight:(i+1)%all.length}[e.key];if(go!==undefined){e.preventDefault();setTab(all[go].dataset.tab,true)}};
$('grip').onclick=()=>setPanel(document.body.classList.contains('panel-closed'));
$('reader').onclick=e=>{const b=e.target.closest('[data-page]');if(b){switchPage(+b.dataset.page,+b.dataset.at);setPanel(true)}};
for(const b of document.querySelectorAll('[data-tabgo]'))b.onclick=()=>setTab(b.dataset.tabgo);
function switchPage(i,n=0){if(!allowedPages(d).includes(i))return;const parts=pageParts(i);idx=i;part=Math.min(n,parts.length-1);slot=parts[part].items[0]?.j??0;selectedMark=-1;start=null;if(tool==='markmove')tool='inspect';render()}
function stepPage(n){const all=sheetList(),s=all[sheetAt(idx,part,all)+n];if(s)switchPage(s.i,s.part)}
$('prev').onclick=()=>stepPage(-1);$('next').onclick=()=>stepPage(1);
function selectSlot(j){if(j===slot)return;slot=j;part=partOf(idx,j);selectedMark=-1;start=null;if(tool==='markmove')tool='inspect';render()}
$('slots').onclick=e=>{const b=e.target.closest('[data-s]');if(b)selectSlot(+b.dataset.s)};
$('photoModes').onclick=e=>{const b=e.target.closest('[data-sub]');if(!b)return;sub=b.dataset.sub;start=null;selectedMark=-1;if(tool==='markmove')tool='inspect';render()};
$('focusFrame').onclick=()=>setFocusing(!focusing);

/* ---------- pages and text ---------- */
$('nav').onclick=e=>{const o=e.target.closest('[data-op]');if(o){pageOp(o.dataset.op,+o.dataset.at);return}const b=e.target.closest('[data-page]');if(b){switchPage(+b.dataset.page)}};
$('nav').onchange=e=>{const i=+e.target.dataset.briefIndex;if(!d.pages[i]||d.pages[i].key==='cover')return;const selected=new Set(allowedPages(d).map(j=>pageKey(d,j))),key=pageKey(d,i);if(e.target.checked)selected.add(key);else selected.delete(key);if(!selected.size){toast('ต้องมีอย่างน้อย 1 หน้าในเอกสาร');renderPages();return}d.briefEnabled=[...selected];d.briefDefaults=false;changed()};
$('addBriefPage').onclick=()=>{if(d.pages.length<maxPages)openLayouts('add')};
function fields(){for(const k of ['name','thai','date','type','author'])$(k).value=d[k]}
for(const k of ['name','thai','date','type','author'])$(k).addEventListener('input',()=>{if(k==='type')applyBriefType(d,$(k).value);else d[k]=$(k).value;if(k==='author')rememberAuthor(d[k]);if(k==='type')changed();else typed(false)});
$('titlePreset').innerHTML='<option value="">กำหนดเอง</option>'+headings.map(x=>'<option>'+esc(x)+'</option>').join('');
$('titlePreset').onchange=()=>{if($('titlePreset').value){d.pages[idx].title=$('titlePreset').value;changed()}};
for(const [id,key] of [['pageTitle','title'],['pageSubtitle','subtitle'],['notes','notes']])$(id).oninput=()=>{d.pages[idx][key]=$(id).value;typed()};
for(const [id,key] of [['photoTitle','title'],['caption','caption']])$(id).oninput=()=>{currentPhoto()[key]=$(id).value;typed()};
$('layouts').onclick=e=>{const btn=e.target.closest('[data-layout]');if(btn&&btn.dataset.layout!==d.pages[idx].layout)useLayout({layout:btn.dataset.layout})};

/* ---------- photo upload ---------- */
$('pick').onclick=()=>$('photoFile').click();$('camera').onclick=()=>$('cameraFile').click();
for(const id of ['photoFile','cameraFile'])$(id).onchange=e=>{upload(e.target.files[0]);e.target.value=''};
$('work').ondragover=e=>e.preventDefault();$('work').ondrop=e=>{e.preventDefault();const j=e.target.closest?.('[data-slot]')?.dataset.slot;if(j!==undefined)selectSlot(+j);upload(e.dataTransfer.files[0])};
const readDataUrl=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(blob)});
const loadImage=src=>new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>no(Error('decode'));im.src=src});
async function upload(file){if(!file)return;const project=d,page=d.pages[idx],j=slot,target=page.photos[j],known=['image/jpeg','image/png','image/webp'].includes(file.type);
 const temp=URL.createObjectURL(file);
 try{const im=await loadImage(temp);let w=im.naturalWidth,h=im.naturalHeight,src;const over=ui.shrink&&Math.max(w,h)>3200;
  if(known&&!over)src=await readDataUrl(file);
  else{const k=over?3200/Math.max(w,h):1,c=document.createElement('canvas');c.width=w=Math.round(w*k);c.height=h=Math.round(h*k);const png=file.type==='image/png',x=c.getContext('2d');if(!png){x.fillStyle='#fff';x.fillRect(0,0,w,h)}x.drawImage(im,0,0,w,h);src=c.toDataURL(png?'image/png':'image/jpeg',.9);c.width=c.height=0}
  if(!/^data:image\/(jpeg|png|webp);base64,/.test(src))throw Error('type');
  if(project!==d||page.photos[j]!==target){toast('กรอบภาพเปลี่ยนแล้ว กรุณาเลือกภาพใหม่');return}
  page.photos[j]={...target,src,imageW:w,imageH:h,markSpace:'image',marks:[],view:{fit:'contain',zoom:1,x:0,y:0}};changed();
 }catch{toast('อ่านรูปนี้ไม่ได้ ใช้ไฟล์ JPG, PNG หรือ WEBP')}finally{URL.revokeObjectURL(temp)}}
$('remove').onclick=async()=>{const page=d.pages[idx],j=slot;if(!await confirmAsk({title:'ลบภาพนี้?',text:'เครื่องหมาย ชื่อ และคำอธิบายของกรอบนี้จะถูกลบด้วย',ok:'ลบภาพ',danger:true}))return;const ph=page.photos[j];page.photos[j]={...blankPhoto(),box:ph.box,layer:ph.layer,opacity:ph.opacity,flow:ph.flow,frame:ph.frame,at:ph.at,lock:ph.lock};changed()};

/* ---------- photo view ---------- */
function syncControls(){const ph=currentPhoto(),v=view(ph);$('freeImage').setAttribute('aria-pressed',String(!photoLocked));$('zoom').value=v.zoom;const lim=panLimits(ph,selectedPhotoEl());for(const [id,axis] of [['offsetX','x'],['offsetY','y']]){const range=$(id),end=Math.max(lim[axis],Math.abs(v[axis]));range.min=-end;range.max=end;range.value=v[axis]}$('zoomValue').value=Math.round(v.zoom*100)+'%';$('xValue').value=Math.round(v.x);$('yValue').value=Math.round(v.y);$('fitContain').classList.toggle('active',v.fit==='contain');$('fitCover').classList.toggle('active',v.fit==='cover')}
function updateView(v){const ph=currentPhoto(),f=selectedPhotoEl(),lim=panLimits(ph,f,v);ph.view={...v,x:clamp(v.x,-lim.x,lim.x),y:clamp(v.y,-lim.y,lim.y)};const l=f?.querySelector('.photo-layer'),overlay=f?.querySelector('.legacy-overlay');if(l){l.dataset.fit=v.fit;l.style.cssText=styleView(ph);const im=l.querySelector('img');if(im)syncIntrinsic(im)}if(overlay)overlay.style.cssText=legacyView(ph);syncControls();d.status='DRAFT';$('status').textContent=d.status}
function setFit(fit,reset=false){const ph=currentPhoto(),f=selectedPhotoEl();if(!ph.src||!ensureImageSpace(ph,f))return;const v=view(ph),lim=panLimits(ph,f,{...v,fit});ph.view=reset?{fit,zoom:1,x:0,y:0}:{...v,fit,x:clamp(v.x,-lim.x,lim.x),y:clamp(v.y,-lim.y,lim.y)};changed()}
$('fitContain').onclick=()=>setFit('contain');$('fitCover').onclick=()=>setFit('cover');$('resetView').onclick=()=>setFit('contain',true);
for(const [id,key] of [['zoom','zoom'],['offsetX','x'],['offsetY','y']]){$(id).oninput=()=>updateView({...view(currentPhoto()),[key]:+$(id).value});$(id).onchange=changed}
$('freeImage').onclick=()=>{photoLocked=!photoLocked;render()};

/* ---------- markers ---------- */
function renderMarks(){
 const btn=(k,label,icon='')=>'<button type="button" data-mode="'+k+'" aria-pressed="'+(tool===k)+'">'+icon+label+'</button>',dot=c=>'<i style="background:'+c+'"></i>';
 $('toolbar').innerHTML='<b>รูปทรง</b>'+btn('arrow','ลูกศร','<svg viewBox="0 0 20 20"><path d="M3 17 16 4M8 4h8v8"/></svg>')+btn('ellipse','วงกลม','<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7"/></svg>')+btn('rect','สี่เหลี่ยม','<svg viewBox="0 0 20 20"><rect x="2.5" y="4.5" width="15" height="11"/></svg>')+'<b>เครื่องหมาย</b>'+btn('inspect','เลือก')+pinTools.map(([k,t])=>btn(k,t,dot('#216fc2'))).join('')+btn('Coring','Coring',dot('#e78b22'))+btn('Risk','จุดเสี่ยง',dot('#e84e4f'))+btn('route','แนวสาย','<i class="ln"></i>')+btn('proposed','แนวเสนอ','<i class="ds"></i>')+btn('distance','ระยะ m')+'<button type="button" data-mode="undo">ย้อน</button>';
 const ms=currentPhoto().marks,sel=tool==='markmove'?ms[selectedMark]:undefined,size=sel?sel.size||'XL':newMarkSize,shape=isShape(sel)||Object.hasOwn(shapeNames,tool),color=isShape(sel)?sel.color:newColor;
 $('markPanel').innerHTML=(sel?.kind==='line'?'':'<div class="sizes" role="group" aria-label="'+(shape?'ความหนาเส้น':'ขนาดเครื่องหมาย')+'">'+(shape?'เส้น':'ขนาด')+' '+Object.keys(markSizes).map(k=>'<button type="button" data-size="'+k+'" aria-pressed="'+(k===size)+'">'+k+'</button>').join('')+'</div>')
 +(shape?'<div class="sizes colors" role="group" aria-label="สีรูปทรง">สี '+Object.entries(shapeColors).map(([k,c])=>'<button type="button" data-color="'+k+'" aria-label="'+colorNames[k]+'" aria-pressed="'+(k===color)+'"><i style="background:'+c+'"></i></button>').join('')+'</div>':'')
 +'<div class="marklist">'+ms.map((m,i)=>'<button type="button" data-mark="'+i+'" aria-pressed="'+(sel===m)+'">'+esc((i+1)+'. '+(m.kind==='line'?(m.segmentName||'แนวสาย')+' · '+(m.dashed?'แนวเสนอ':distanceLabel(m)):isShape(m)?shapeNames[m.kind]+' · '+(colorNames[m.color]||colorNames.red):m.label+' · '+(m.size||'XL')))+'</button>').join('')+'</div>'
 +(sel?'<div class="pair">'+(sel.kind==='line'&&!sel.dashed?'<button type="button" id="editMeasured">แก้ระยะที่วัดจริง</button>':'')+'<button type="button" class="danger" id="deleteMark">ลบเครื่องหมายนี้</button></div>':'')}
const colorNames={red:'แดง',yellow:'เหลือง',blue:'น้ำเงิน',green:'เขียว',white:'ขาว',black:'ดำ'};
const shapeHandles=m=>m.kind==='arrow'?[['x','y'],['x2','y2']]:[['x','y'],['x2','y'],['x','y2'],['x2','y2']];
// Near-round ovals become true circles in the photo's own proportions; [kx,ky] is the corner being dragged.
function roundEllipse(m,ph,kx='x2',ky='y2'){if(m.kind!=='ellipse')return;const k2=photoRatio(ph)||1,ox=kx==='x2'?'x':'x2',oy=ky==='y2'?'y':'y2',dx=m[kx]-m[ox],dy=m[ky]-m[oy],h=Math.abs(dx)*k2;if(Math.abs(dy)<1||Math.abs(h/Math.abs(dy)-1)>.12)return;const y=m[oy]+Math.sign(dy)*h;if(y>=0&&y<=100)m[ky]=y}
function defaultShape(kind,pt,ph){const k=photoRatio(ph)||1,w=kind==='ellipse'?18/Math.max(1,k):22,h=kind==='ellipse'?w*k:kind==='rect'?Math.min(60,16*k):18;
 if(kind==='arrow'){const sx=pt.x>=20?-1:1,sy=pt.y<=78?1:-1;return {x:pt.x+sx*18,y:pt.y+sy*h,x2:pt.x,y2:pt.y}}
 const x=clamp(pt.x-w/2,0,100-w),y=clamp(pt.y-h/2,0,100-h);return {x,y,x2:x+w,y2:y+h}}
function selectMark(i){selectedMark=i;tool='markmove';start=null}
function markAt(e,f,ph){const r=f.querySelector('.photo-layer')?.getBoundingClientRect();if(!r)return -1;const px=(x,y)=>[r.left+x*r.width/100,r.top+y*r.height/100];
 for(let i=ph.marks.length-1;i>=0;i--){const m=ph.marks[i],[x,y]=px(m.x,m.y);if(m.x2===undefined){if(Math.hypot(e.clientX-x,e.clientY-y)<18)return i;continue}const [x2,y2]=px(m.x2,m.y2);
  if(m.kind==='rect'||m.kind==='ellipse'){if(e.clientX>Math.min(x,x2)-10&&e.clientX<Math.max(x,x2)+10&&e.clientY>Math.min(y,y2)-10&&e.clientY<Math.max(y,y2)+10)return i;continue}
  const L=(x2-x)**2+(y2-y)**2,t=L?clamp(((e.clientX-x)*(x2-x)+(e.clientY-y)*(y2-y))/L,0,1):0;if(Math.hypot(e.clientX-x-t*(x2-x),e.clientY-y-t*(y2-y))<16)return i}return -1}
const lengthFields=m=>[{id:'value',label:'ระยะที่วัดจริง (เว้นว่างหากยังไม่ได้วัด)',mode:'decimal',value:m?.length?String(m.length.value):'',placeholder:'เช่น 2.5'},{id:'unit',label:'หน่วย',options:[['m','เมตร (m)'],['cm','เซนติเมตร (cm)'],['in','นิ้ว (in)']],value:m?.length?.unit||'m'}];
const readLength=v=>{const raw=v.value.trim();return raw?parseMeasured(/[^\d.,]/.test(raw)?raw:raw+' '+v.unit):null};
const checkLength=v=>v.value!==undefined&&v.value.trim()&&!readLength(v)?'ใส่ตัวเลขที่มากกว่า 0':'';
$('toolbar').onclick=e=>{const b=e.target.closest('[data-mode]');if(!b)return;selectedMark=-1;start=null;if(b.dataset.mode==='undo'){if(tool==='markmove')tool='inspect';if(currentPhoto().marks.length){currentPhoto().marks.pop();changed()}return}tool=b.dataset.mode;render()};
$('markPanel').onclick=async e=>{const ph=currentPhoto(),color=e.target.closest('[data-color]')?.dataset.color,size=e.target.closest('[data-size]')?.dataset.size,b=e.target.closest('[data-mark]'),m=tool==='markmove'?ph.marks[selectedMark]:null;
 if(color){newColor=color;if(isShape(m)){m.color=color;changed()}else renderMarks();return}
 if(size){if(m&&m.kind!=='line'){m.size=size;changed()}else{newMarkSize=size;renderMarks()}return}
 if(b){if(!ensureImageSpace(ph,selectedPhotoEl()))return;selectedMark=+b.dataset.mark;tool='markmove';start=null;render();return}
 if(e.target.id==='deleteMark'&&m){ph.marks.splice(selectedMark,1);selectedMark=-1;tool='inspect';changed();return}
 if(e.target.id==='editMeasured'&&m){const v=await ask({title:'ระยะที่วัดจริง',text:m.segmentName||'',fields:lengthFields(m),ok:'บันทึก',check:checkLength});if(v){m.length=readLength(v);changed()}}};
function pointOnPhoto(e,f){const r=f.querySelector('.photo-layer')?.getBoundingClientRect();if(!r?.width||!r?.height)return null;return {x:clamp((e.clientX-r.left)*100/r.width,0,100),y:clamp((e.clientY-r.top)*100/r.height,0,100)}}
async function placeMark(e){const f=selectedPhotoEl(),ph=currentPhoto();if(tool==='inspect'||tool==='markmove'&&isShape(ph.marks[selectedMark])){if(!ph.src||!ensureImageSpace(ph,f))return;const i=markAt(e,f,ph);if(i>=0)selectMark(i);else if(tool==='markmove'){selectedMark=-1;tool='inspect'}else return;render();return}if(!ph.src){toast('เพิ่มรูปก่อนวางเครื่องหมาย');return}
 if(tool==='markmove'){const m=ph.marks[selectedMark],pt=pointOnPhoto(e,f);if(m&&m.kind!=='line'&&pt){Object.assign(m,pt);changed()}return}
 if(!ensureImageSpace(ph,f))return;const pt=pointOnPhoto(e,f),mode=tool;if(!pt)return;
 if(Object.hasOwn(shapeNames,mode)){ph.marks.push({kind:mode,...defaultShape(mode,pt,ph),color:newColor,size:newMarkSize,label:''});selectMark(ph.marks.length-1);changed();return}
 if(mode==='route'||mode==='proposed'){if(!start){start=pt;render();return}const from=start,proposed=mode==='proposed';
  const v=await ask({title:proposed?'แนวเสนอ':'แนวสาย',fields:[{id:'name',label:'ชื่อช่วง (ไม่บังคับ)',placeholder:'เช่น A → B',max:80},...(proposed?[]:lengthFields())],ok:'เพิ่มแนว',check:checkLength});
  start=null;if(!v){render();return}const length=proposed?null:readLength(v);ph.marks.push({kind:'line',...from,x2:pt.x,y2:pt.y,dashed:proposed,segmentName:v.name.trim().slice(0,80),length});changed();if(!length&&!proposed)toast('ช่วงนี้ยังไม่มีระยะ จึงยังไม่รวมในยอด');return}
 let label=mode==='Coring'?'O':mode==='Risk'?'!':mode;
 if(mode==='distance'){const v=await ask({title:'ระยะที่วัดจริง',fields:[{id:'value',label:'เมตร',mode:'decimal',placeholder:'เช่น 2.5',max:8}],ok:'วางระยะ',check:v=>v.value.trim()&&Number.isFinite(+v.value)&&+v.value>=0?'':'ใส่ตัวเลขเป็นเมตร'});if(!v)return;label=v.value.trim()+'m'}
 ph.marks.push({kind:mode,...pt,label,size:newMarkSize});changed()}

/* ---------- free frames and layers ---------- */
function applyFrameStyle(){const frame=stageEl.querySelector('[data-frame="'+slot+'"]'),pos=isA4()?pageParts(idx)[part]?.items.find(x=>x.j===slot):null;if(frame)frame.style.cssText=frameStyle(currentPhoto(),slot,pos)}
function addFreeFrame(portrait){const q=d.pages[idx];if(freeSlots(q).length>=20||q.photos.length>=maxPhotos){toast('เพิ่มกรอบอิสระได้ 20 กรอบต่อหน้า');return}const j=q.photos.length,layer=Math.min(100,Math.max(...activeSlots(q).map(k=>layerOf(q.photos[k],k)))+1),shift=(j-4)%5*6;q.photos.push({...blankPhoto(),box:cleanBox({w:portrait?23:38,h:portrait?72:55,x:10+shift,y:8+shift}),layer,opacity:100,...(isA4()?{frame:cleanFrame(portrait?{w:42,h:74.67}:{w:90,h:50.63}),at:cleanAt({x:.1+shift/60,y:.1+shift/60})}:{})});slot=j;part=0;changed()}
function orderedSlots(q){return activeSlots(q).sort((a,b)=>layerOf(q.photos[b],b)-layerOf(q.photos[a],a)||b-a)}
function syncLayerInputs(){const ph=currentPhoto(),b=cleanBox(ph.box);$('opacity').value=opacityOf(ph);$('opacityValue').value=opacityOf(ph)+'%';const free=isFree(d.pages[idx],slot),a4=isA4();$('frameControls').hidden=!free;$('frameLock').checked=ph.lock!==false;$('frameLockRow').hidden=!a4;$('frameHRow').hidden=a4;$('frameWRow').hidden=false;$('frameW').disabled=a4&&ph.lock!==false;$('frameW').max=a4?190:100;if(a4){if(free){const a=cleanAt(ph.at);for(const [id,v,u] of [['frameX',a.x*100,'%'],['frameY',a.y*100,'%'],['frameW',ph.frame.w,' มม.']]){$(id).value=Math.round(v);$(id+'Val').value=Math.round(v)+u}}return}for(const [id,key] of [['frameX','x'],['frameY','y'],['frameW','w'],['frameH','h']]){$(id).value=Math.round(b[key]);$(id+'Val').value=Math.round(b[key])+'%'}}
function syncLayers(){const q=d.pages[idx],order=orderedSlots(q);$('layerList').innerHTML=order.map(j=>'<button type="button" data-layer-slot="'+j+'" aria-pressed="'+(j===slot)+'">'+esc(q.photos[j].title||frameLabel(idx,j))+(isFree(q,j)&&q.photos[j].title?' · อิสระ':'')+'</button>').join('');$('layerUp').disabled=order.indexOf(slot)<=0;$('layerDown').disabled=order.indexOf(slot)>=order.length-1;syncLayerInputs()}
function shiftLayer(delta){const q=d.pages[idx],order=orderedSlots(q),i=order.indexOf(slot),j=i+delta;if(j<0||j>=order.length)return;[order[i],order[j]]=[order[j],order[i]];order.forEach((k,n)=>q.photos[k].layer=order.length-n);changed()}
$('addFree').onclick=()=>addFreeFrame(false);$('addFreePortrait').onclick=()=>addFreeFrame(true);
$('layerList').onclick=e=>{const b=e.target.closest('[data-layer-slot]');if(b)selectSlot(+b.dataset.layerSlot)};
$('layerUp').onclick=()=>shiftLayer(-1);$('layerDown').onclick=()=>shiftLayer(1);
$('opacity').oninput=()=>{currentPhoto().opacity=+$('opacity').value;applyFrameStyle();syncLayerInputs()};$('opacity').onchange=changed;
const boxReady=()=>{const ph=currentPhoto();return !ph.src||ensureImageSpace(ph,selectedPhotoEl())};
for(const [id,key] of [['frameX','x'],['frameY','y'],['frameW','w'],['frameH','h']]){$(id).oninput=()=>{if(!isFree(d.pages[idx],slot)||!boxReady())return;const ph=currentPhoto();if(isA4()){if(key==='x'||key==='y')ph.at=cleanAt({...ph.at,[key]:+$(id).value/100});else if(key==='w'&&ph.lock===false)ph.frame=scaleFrame(ph.frame,+$(id).value);applyFrameStyle();syncLayerInputs();return}ph.box=cleanBox({...cleanBox(ph.box),[key]:+$(id).value});applyFrameStyle();syncLayerInputs()};$(id).onchange=changed}
$('deleteFrame').onclick=async()=>{const page=d.pages[idx],target=currentPhoto();if(!isFree(page,slot)||!await confirmAsk({title:'ลบกรอบอิสระ?',text:'ภาพและเครื่องหมายในกรอบนี้จะถูกลบด้วย',ok:'ลบกรอบ',danger:true}))return;page.photos.splice(page.photos.indexOf(target),1);slot=0;changed()};

/* ---------- stage gestures ----------
   One pointer pans the photo, moves a pin or moves a frame. Two pointers zoom the photo or resize a free frame.
   A press that does not move is a tap. A swipe on an area with no gesture turns the page. */
const touches=new Map();let gesture=null,lastDown=null,suppressClick=0;
function gestureBase(){const [a,b]=[...touches.values()];if(!gesture||!a)return;gesture.base={x:b?(a.x+b.x)/2:a.x,y:b?(a.y+b.y)/2:a.y,dist:b?Math.hypot(a.x-b.x,a.y-b.y):0,v:view(currentPhoto()),box:cleanBox(currentPhoto().box),at:cleanAt(currentPhoto().at),frame:currentPhoto().frame}}
const scaleFrame=(f,w)=>{const k=clamp(w/f.w,minFrame/Math.min(f.w,f.h),Math.min(maxFrame.w/f.w,maxFrame.h/f.h));return {w:mm(f.w*k),h:mm(f.h*k)}};
let pressTimer=0,swallowClick=false;
// Lifting the finger after a long press may click whatever now lies under it, so that one click is dropped.
window.addEventListener('pointerdown',()=>{swallowClick=false},true);
window.addEventListener('click',e=>{if(swallowClick){swallowClick=false;e.preventDefault();e.stopImmediatePropagation()}},true);
stageEl.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0||touches.size>=2)return;
 if(!touches.size){const under=document.elementFromPoint(e.clientX,e.clientY),hit=under&&stageEl.contains(under)?under:e.target; // phones may report a nearby control instead of what is under the finger
  const card=hit.closest('.framecard'),edit=hit.closest('[data-footer-edit]')?'footer':(hit.closest('[data-edit]')?.dataset.edit||''),j=card?+card.dataset.frame:-1,was=j===slot;if(j>=0&&!was)selectSlot(j);
  const mode=stageMode(),ph=currentPhoto(),photo=selectedPhotoEl();let kind='swipe';
  if(j>=0){if(mode==='pan'&&ph.src)kind='pan';else if(mode==='frame')kind=was&&hit.closest('[data-resize]')?'resize':'move';else if(Object.hasOwn(shapeNames,mode)&&ph.src)kind='draw';else if(mode==='markmove'&&isShape(ph.marks[selectedMark]))kind='shape';else if(mode==='markmove'&&ph.marks[selectedMark]&&ph.marks[selectedMark].kind!=='line')kind='mark';else if(!['select','inspect'].includes(mode))kind='tap'}
  lastDown={j,was,edit};gesture={kind,moved:false,x0:e.clientX,y0:e.clientY,rect:photo?.getBoundingClientRect(),canvas:stageEl.querySelector('.photos').getBoundingClientRect(),touch:e.pointerType!=='mouse'}}
 touches.set(e.pointerId,{x:e.clientX,y:e.clientY});gestureBase();try{stageEl.setPointerCapture(e.pointerId)}catch{}
 clearTimeout(pressTimer);if(touches.size===1&&lastDown?.j>=0&&!lastDown.edit)pressTimer=setTimeout(()=>{if(!gesture||gesture.moved||touches.size!==1)return;gesture=null;touches.clear();lastDown=null;suppressClick=Date.now()+900;swallowClick=true;navigator.vibrate?.(12);openLayouts('page')},550);
 if(e.pointerType!=='mouse')document.activeElement?.blur?.()});
stageEl.addEventListener('pointermove',e=>{if(!gesture||!touches.has(e.pointerId))return;touches.set(e.pointerId,{x:e.clientX,y:e.clientY});const g=gesture;
 if(!g.moved){if(touches.size<2&&Math.hypot(e.clientX-g.x0,e.clientY-g.y0)<6)return;g.moved=true;clearTimeout(pressTimer);if(g.kind==='draw'||g.kind==='shape'){const f=selectedPhotoEl(),at={clientX:g.x0,clientY:g.y0},from=ensureImageSpace(currentPhoto(),f)&&pointOnPhoto(at,f);if(!from)g.kind='none';else if(g.kind==='draw'){g.mark={kind:tool,...from,x2:from.x,y2:from.y,color:newColor,size:newMarkSize,label:''};currentPhoto().marks.push(g.mark)}else{g.mark=currentPhoto().marks[selectedMark];g.was={...g.mark};g.from=from;const r=f.querySelector('.photo-layer').getBoundingClientRect();g.handle=shapeHandles(g.mark).map(h=>[Math.hypot(g.x0-r.left-g.mark[h[0]]*r.width/100,g.y0-r.top-g.mark[h[1]]*r.height/100),h]).sort((a,b)=>a[0]-b[0]).find(([d])=>d<24)?.[1]}}
 if((g.kind==='pan'||g.kind==='move'||g.kind==='resize')&&!boxReady())g.kind='none'}
 const [a,b]=[...touches.values()],base=g.base,x=b?(a.x+b.x)/2:a.x,y=b?(a.y+b.y)/2:a.y,ratio=b&&base.dist>0?Math.hypot(a.x-b.x,a.y-b.y)/base.dist:1,ph=currentPhoto();
 if(g.kind==='pan'){const v=base.v,rect=g.rect,z=clamp(v.zoom*ratio,.5,6),r=z/v.zoom,cx=(base.x-rect.left)/rect.width*100-50,cy=(base.y-rect.top)/rect.height*100-50;updateView({...v,zoom:z,x:(x-rect.left)/rect.width*100-50-(cx-v.x)*r,y:(y-rect.top)/rect.height*100-50-(cy-v.y)*r})}
 else if(g.kind==='move'||g.kind==='resize'){const o=base.box,dx=(x-base.x)/g.canvas.width*100,dy=(y-base.y)/g.canvas.height*100;let box;
  if(isA4()){const A=areaOf(d.paper),f=base.frame,open=ph.lock===false,mx=(x-base.x)/g.canvas.width*A.w,my=(y-base.y)/g.canvas.height*A.h;if(g.kind==='resize'&&!b||b){if(open)ph.frame=scaleFrame(f,b?f.w*ratio:f.w+mx)}const n=ph.frame,left=(A.w-f.w)*base.at.x,top=(A.h-f.h-captionH)*base.at.y,shiftX=g.kind==='resize'&&!b?0:mx+(f.w-n.w)/2,shiftY=g.kind==='resize'&&!b?0:my+(f.h-n.h)/2;ph.at=cleanAt({x:(left+shiftX)/Math.max(.1,A.w-n.w),y:(top+shiftY)/Math.max(.1,A.h-n.h-captionH)});applyFrameStyle();syncLayerInputs();e.preventDefault();return}
  if(b){const w=clamp(o.w*ratio,15,100),h=clamp(o.h*ratio,20,100);box={w,h,x:o.x+(o.w-w)/2+dx,y:o.y+(o.h-h)/2+dy}}
  else if(g.kind==='resize')box={...o,w:clamp(o.w+dx,15,100-o.x),h:clamp(o.h+dy,20,100-o.y)};else box={...o,x:o.x+dx,y:o.y+dy};
  ph.box=cleanBox(box);applyFrameStyle();syncLayerInputs()}
 else if(g.kind==='mark'&&!b){const f=selectedPhotoEl(),pt=pointOnPhoto(e,f);if(pt){Object.assign(ph.marks[selectedMark],pt);const svg=f.querySelector('svg.overlay');if(svg)paintMarks(svg,ph,photoRatio(ph));drawHelpers()}}
 else if((g.kind==='draw'||g.kind==='shape')&&!b){const f=selectedPhotoEl(),pt=pointOnPhoto(e,f),m=g.mark,o=g.was;if(pt){if(g.kind==='draw'){m.x2=pt.x;m.y2=pt.y;roundEllipse(m,ph)}else if(g.handle){const [kx,ky]=g.handle;m[kx]=pt.x;m[ky]=pt.y;roundEllipse(m,ph,kx,ky)}else{const dx=clamp(pt.x-g.from.x,-Math.min(o.x,o.x2),100-Math.max(o.x,o.x2)),dy=clamp(pt.y-g.from.y,-Math.min(o.y,o.y2),100-Math.max(o.y,o.y2));m.x=o.x+dx;m.x2=o.x2+dx;m.y=o.y+dy;m.y2=o.y2+dy}const svg=f.querySelector('svg.overlay');if(svg)paintMarks(svg,ph,photoRatio(ph));drawHelpers()}}
 e.preventDefault()});
function endGesture(e){if(!touches.has(e.pointerId))return;touches.delete(e.pointerId);clearTimeout(pressTimer);if(touches.size){gestureBase();return}const g=gesture;gesture=null;if(!g)return;
 if(!g.moved){if(lastDown?.edit){if(e.type==='pointerup'&&e.pointerType==='mouse'&&lastDown.j>=0&&!lastDown.was){const {edit,j}=lastDown;lastDown=null;setTimeout(()=>openInline(edit,j))}return}if(e.type==='pointerup'&&lastDown.j>=0&&tab!=='photo'&&tab!=='layer'){suppressClick=Date.now()+400;setTab('photo')}else if(!lastDown.was)suppressClick=lastDown.j>=0?Date.now()+400:0;return}
 suppressClick=Date.now()+400;
 if(g.kind==='swipe'){const dx=e.clientX-g.x0,dy=e.clientY-g.y0;if(g.touch&&!focusing&&e.type==='pointerup'&&Math.abs(dx)>50&&Math.abs(dx)>2*Math.abs(dy))stepPage(dx<0?1:-1)}
 else if(g.kind==='draw'){const list=currentPhoto().marks,m=g.mark,i=list.indexOf(m);if(e.type==='pointercancel'||Math.hypot(m.x2-m.x,m.y2-m.y)<2)list.splice(i,1);else selectMark(i);changed()}
 else if(['pan','move','resize','mark','shape'].includes(g.kind))changed()}
for(const t of ['pointerup','pointercancel','lostpointercapture'])stageEl.addEventListener(t,endGesture);
stageEl.addEventListener('click',e=>{if(!lastDown||Date.now()<suppressClick)return;const {j,edit}=lastDown;lastDown=null;
 if(edit==='footer'){openFooter();return}if(edit){openInline(edit,j);return}
 if(j<0||tab!=='photo')return;if((sub==='adjust'||sceneMode())&&!currentPhoto().src)$('photoFile').click();else if(sub==='mark')placeMark(e)});
stageEl.addEventListener('keydown',e=>{if(e.target.closest('[data-footer-edit]')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openFooter()}});
let wheelTimer=0;
stageEl.addEventListener('wheel',e=>{if(stageMode()!=='pan'||!e.target.closest('.photo.selected'))return;e.preventDefault();const v=view(currentPhoto());updateView({...v,zoom:clamp(v.zoom*Math.exp(-e.deltaY*.002),.5,6)});clearTimeout(wheelTimer);wheelTimer=setTimeout(changed,250)},{passive:false});
for(const t of ['gesturestart','contextmenu'])stageEl.addEventListener(t,e=>e.preventDefault());
stageEl.addEventListener('contextmenu',e=>{const card=e.target.closest('.framecard');if(card&&!document.querySelector('dialog[open]')&&!touches.size){selectSlot(+card.dataset.frame);openLayouts('page')}});
