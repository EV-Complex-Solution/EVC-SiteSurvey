'use strict';
// V2: undo, page operations, paper switch, layout dialog and editing text directly on the page.

/* ---------- undo / redo ----------
   A snapshot copies the page objects but shares the photo data (strings), so thirty steps cost little memory. */
const undoStack=[],redoStack=[];let undoBase=null,typingStep=false,typingStepTimer=0;
const briefState=x=>({paper:x.paper,type:x.type,briefDefaults:x.briefDefaults,briefEnabled:x.briefEnabled&&[...x.briefEnabled],pages:x.pages.map(copyPage),at:x===d?idx:x.at});
function resetUndo(){undoStack.length=redoStack.length=0;typingStep=false;clearTimeout(typingStepTimer);undoBase=briefState(d);syncUndo()}
function pushUndo(){undoStack.push(undoBase);if(undoStack.length>30)undoStack.shift();redoStack.length=0}
function closeTyping(){if(typingStep){typingStep=false;clearTimeout(typingStepTimer);undoBase=briefState(d)}}
function recordUndo(){if(!undoBase)return;closeTyping();pushUndo();undoBase=briefState(d);syncUndo()}
function recordTyping(){if(!undoBase)return;if(!typingStep){pushUndo();typingStep=true;syncUndo()}clearTimeout(typingStepTimer);typingStepTimer=setTimeout(closeTyping,1200)}
function restore(from,to){closeInline();closeTyping();const s=from.pop();if(!s)return;undoBase.at=idx;to.push(undoBase);undoBase=s;const n=briefState(s);Object.assign(d,{paper:n.paper,type:n.type,briefDefaults:n.briefDefaults,pages:n.pages});if(n.briefEnabled)d.briefEnabled=n.briefEnabled;else delete d.briefEnabled;
 idx=Math.min(s.at??idx,d.pages.length-1);part=0;slot=activeSlots(d.pages[idx]).includes(slot)?slot:activeSlots(d.pages[idx])[0]??0;selectedMark=-1;start=null;if(tool==='markmove')tool='inspect';d.status='DRAFT';fields();persistSoon();render();syncUndo()}
function syncUndo(){$('undo').disabled=!undoStack.length;$('redo').disabled=!redoStack.length}
$('undo').onclick=()=>restore(undoStack,redoStack);$('redo').onclick=()=>restore(redoStack,undoStack);
document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey||typingIn(document.activeElement)||document.querySelector('dialog[open]'))return;const k=e.key.toLowerCase();if(k==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}else if(k==='y'){e.preventDefault();$('redo').click()}});

/* ---------- pages ---------- */
function setPages(keys){d.briefEnabled=keys;d.briefDefaults=false}
const enabledKeys=()=>allowedPages(d).map(i=>pageKey(d,i));
function insertPage(p,after=idx){const keys=enabledKeys();d.pages.splice(after+1,0,p);setPages([...keys,p.key]);idx=after+1;part=0;slot=activeSlots(p)[0]??0;selectedMark=-1;start=null;changed()}
async function pageOp(op,i){const p=d.pages[i];if(!p)return;closeInline();
 if(op==='copy'){if(d.pages.length>=maxPages)return;const n=copyPage(p),base=p.base||(fixedKeys.includes(p.key)?p.key:'');n.key=newKey();if(base)n.base=base;insertPage(n,i);toast('ทำสำเนาหน้าแล้ว');return}
 if(op==='delete'){if(d.pages.length<2)return;const used=p.notes||p.place||p.detail||p.title||p.subtitle||p.photos.some(x=>x.src||x.title||x.caption);
  if(used&&!await confirmAsk({title:'ลบหน้านี้?',text:'“'+safeTitle(i)+'” รูปและเครื่องหมายในหน้านี้จะหายจากเอกสาร กดย้อนกลับได้ก่อนปิดแอป',ok:'ลบหน้า',danger:true}))return;
  const at=d.pages.indexOf(p);if(at<0)return;const keys=enabledKeys().filter(k=>k!==p.key);d.pages.splice(at,1);setPages(keys.length?keys:[d.pages[0].key]);if(idx>at||idx>=d.pages.length)idx--;const all=allowedPages(d);if(!all.includes(idx))idx=all.find(n=>n>=idx)??all.at(-1);part=0;slot=activeSlots(d.pages[idx])[0]??0;selectedMark=-1;start=null;if(tool==='markmove')tool='inspect';changed();toast('ลบหน้าแล้ว กดย้อนกลับได้');return}
 const to=i+(op==='up'?-1:1);if(to<0||to>=d.pages.length)return;const keys=enabledKeys(),now=d.pages[idx];d.pages.splice(i,1);d.pages.splice(to,0,p);setPages(keys);idx=d.pages.indexOf(now);changed()}

/* ---------- paper ---------- */
// Frame sizes on the 16:9 page follow its layout, so they are measured from the page itself.
async function wideFrames(){const area=$('exportArea'),out=[],was=d.paper;d.paper='wide';try{for(let i=0;i<d.pages.length;i++){const p=d.pages[i];out[i]={};if(!p.photos.some(x=>x.src)&&!freeSlots(p).length)continue;area.style.width='1280px';area.innerHTML=slide(i);await photosReady(area);for(const f of area.querySelectorAll('.photo')){const j=+f.dataset.slot;if(p.photos[j].src)ensureImageSpace(p.photos[j],f);out[i][j]={w:f.clientWidth,h:f.clientHeight}}}}finally{d.paper=was;area.replaceChildren()}return out}
let paperBusy=false;
async function setPaper(kind){if(!papers[kind]||kind===d.paper||paperBusy)return;closeInline();const draft=d;
 if(kind==='wide'&&d.pages.some(p=>p.layout==='custom')){toast('มีเลย์เอาต์ที่สร้างเอง ใช้ได้กับ A4 เท่านั้น');return}
 if(kind==='wide'||d.paper==='wide'){paperBusy=true;try{
  const from=d.paper,sizes=await wideFrames();if(d!==draft)return;
  for(const [i,p] of d.pages.entries()){
   if(from==='wide'){for(const j of freeSlots(p)){const ph=p.photos[j],b=cleanBox(ph.box),s=sizes[i][j]||{w:16,h:9};if(!ph.frame){const w=b.w/100*areaOf(kind).w;ph.frame=cleanFrame({w,h:w*s.h/s.w});ph.at=cleanAt({x:b.x/Math.max(1,100-b.w),y:b.y/Math.max(1,100-b.h)})}}ensureFrames(p,kind)}
   for(const [j,s] of Object.entries(sizes[i])){const ph=p.photos[j],f=isScene(p)&&+j===0?sceneFrame(p,from==='wide'?kind:from):ph.frame;if(f)from==='wide'?reframe(ph,s,f):reframe(ph,f,s)}}
 }finally{paperBusy=false}}
 d.paper=ui.paper=kind;saveUi();part=0;start=null;changed();
 const extra=allowedPages(d).reduce((n,i)=>n+pageParts(i).length-1,0);toast(extra?'กรอบบางหน้าไม่พอดี จัดต่อหน้าใหม่ให้ '+extra+' หน้า ขนาดกรอบเท่าเดิม':'เปลี่ยนเป็น '+paperOf().name+' แล้ว ภาพในกรอบเหมือนเดิม')}
for(const id of ['paperPick','lyPaper'])$(id).onclick=async e=>{const b=e.target.closest('[data-paper]');if(b){await setPaper(b.dataset.paper);if($('layoutDialog').open)drawLayouts()}};

/* ---------- layout dialog ---------- */
const ratioName=f=>Object.entries(ratios).find(([,r])=>Math.abs(f.w/f.h-r)<.02)?.[0]||(f.w>f.h?'แนวนอน':'แนวตั้ง');
const ly={mode:'page',pick:'',across:0,down:4,wide:'16:9',tall:'9:16',order:'across',size:'both'};
function layoutSpec(){if(ly.pick!=='custom')return ly.pick?{layout:ly.pick}:null;const A=Array(ly.across).fill(ratios[ly.wide]),B=Array(ly.down).fill(ratios[ly.tall]);let list=ly.order==='down'?[...B,...A]:[...A,...B];if(ly.order==='mix'){list=[];for(let n=0;n<Math.max(A.length,B.length);n++)list.push(...A.slice(n,n+1),...B.slice(n,n+1))}
 return list.length?{layout:'custom',frames:sizeFrames(list,ly.size==='this'?[isA4()?d.paper:'a4l']:['a4p','a4l'])}:null}
function openLayouts(mode){closeInline();ly.mode=mode;ly.pick=mode==='add'?'onelandscape':isScene(d.pages[idx])?'':d.pages[idx].layout;if(mode==='page'&&ly.pick==='custom'){const p=d.pages[idx],f=flowSlots(p).slice(0,p.count).map(j=>p.photos[j].frame);ly.across=Math.min(8,f.filter(x=>x.w>=x.h).length);ly.down=Math.min(8,f.filter(x=>x.w<x.h).length)}
 $('lyTitle').textContent=mode==='add'?'เพิ่มหน้า':'เลย์เอาต์กรอบภาพ';$('lyPageFields').hidden=mode!=='add';$('lyHere').hidden=mode==='add';$('lyKind').value='';$('lyName').value='หน้าเพิ่มเติม';$('lyError').textContent='';drawLayouts();$('layoutDialog').showModal();$('layoutDialog').scrollTop=0}
function drawLayouts(){const a4=isA4();if(!a4&&ly.pick==='custom')ly.pick='';
 $('lyStandard').innerHTML=Object.entries(layouts).map(([id,x])=>'<button type="button" class="layoutbtn '+(id===ly.pick?'active':'')+'" data-pick="'+id+'" aria-pressed="'+(id===ly.pick)+'"><span class="layout-icon '+id+'">'+'<i></i>'.repeat(x[1])+'</span>'+x[0]+'</button>').join('');
 for(const b of $('lyPaper').children)b.setAttribute('aria-pressed',String(b.dataset.paper===d.paper));
 $('lyCustom').hidden=!a4;$('lyNeedA4').hidden=a4;$('lyCreate').setAttribute('aria-pressed',String(ly.pick==='custom'));$('lyForm').hidden=ly.pick!=='custom';
 for(const [id,k] of [['lyAcross','across'],['lyDown','down']]){$(id).textContent=ly[k];for(const b of $(id).parentElement.querySelectorAll('[data-step]'))b.disabled=+b.dataset.step<0?ly[k]<=0:ly[k]>=8}
 for(const [id,k] of [['lyWide','wide'],['lyTall','tall'],['lyOrder','order'],['lySize','size']])$(id).value=ly[k];
 const spec=layoutSpec(),box=$('lyPreview'),note=$('lyNote');box.replaceChildren();note.textContent='';if(spec&&a4){const frames=spec.frames||defaultFrames(layoutRatios[spec.layout]),kinds=d.paper==='a4p'?['a4p','a4l']:['a4l','a4p'];
  box.innerHTML=kinds.map((k,n)=>'<div class="'+(n?'':'now')+'"><b>'+papers[k].name+(n?'':' · กำลังใช้')+'</b><div class="sheets">'+sheetSvg(frames,k)+'</div></div>').join('');
  const sizes=[...new Set(frames.map(f=>ratioName(f)+' = '+f.w.toFixed(0)+' × '+f.h.toFixed(0)+' มม.'))],n=packFrames(frames,d.paper).length;note.textContent='ล็อกขนาดกรอบ '+sizes.join(' , ')+(n>1?' ไม่พอดีหน้าเดียว จะแบ่งเป็น '+n+' หน้า':'')}
 $('lyHere').disabled=$('lyNew').disabled=!spec;$('lyNew').disabled||=d.pages.length>=maxPages;$('lyNew').textContent=ly.mode==='add'?'เพิ่มหน้านี้':'สร้างเป็นหน้าใหม่'}
$('lyStandard').onclick=e=>{const b=e.target.closest('[data-pick]');if(b){ly.pick=b.dataset.pick;drawLayouts()}};
$('lyCreate').onclick=()=>{ly.pick='custom';if(!ly.across&&!ly.down)ly.down=4;drawLayouts();$('lyForm').scrollIntoView({block:'nearest'})};
$('lyForm').onclick=e=>{const b=e.target.closest('[data-step]');if(b){const k=b.parentElement.dataset.count;ly[k]=clamp(ly[k]+ +b.dataset.step,0,8);drawLayouts()}};
$('lyForm').onchange=()=>{ly.wide=$('lyWide').value;ly.tall=$('lyTall').value;ly.order=$('lyOrder').value;ly.size=$('lySize').value;drawLayouts()};
$('lyKind').innerHTML='<option value="">กำหนดหัวข้อเอง</option>'+fixedKeys.map((k,i)=>'<option value="'+k+'">'+esc(thaiTitles[i])+'</option>').join('');
$('lyKind').onchange=()=>{const t=fixedKeys.indexOf($('lyKind').value);$('lyName').value=t<0?'หน้าเพิ่มเติม':thaiTitles[t];if(t>=0&&ly.pick!=='custom'){ly.pick=defaultLayout[t]}drawLayouts()};
function useLayout(spec){const q=d.pages[idx];for(const f of stageEl.querySelectorAll('.photo'))if(q.photos[+f.dataset.slot].src)ensureImageSpace(q.photos[+f.dataset.slot],f);applyLayout(q,spec);if(!activeSlots(q).includes(slot))slot=activeSlots(q)[0]??0;part=partOf(idx,slot);start=null;selectedMark=-1;if(tool==='markmove')tool='inspect';changed()}
$('lyHere').onclick=()=>{const spec=layoutSpec();if(!spec)return;$('layoutDialog').close();useLayout(spec);const h=hiddenSlots(d.pages[idx]).filter(j=>d.pages[idx].photos[j].src).length,n=pageParts(idx).length;toast(h?'เก็บ '+h+' ภาพที่ไม่มีกรอบไว้ เลือกเลย์เอาต์ที่มีกรอบมากขึ้นเพื่อเรียกคืน':n>1?'จัดกรอบแล้ว ต่อเป็น '+n+' หน้า':'จัดกรอบแล้ว')};
$('lyNew').onclick=()=>{const spec=layoutSpec();if(!spec)return;const add=ly.mode==='add',name=$('lyName').value.trim().slice(0,100),base=add?$('lyKind').value:'';if(add&&!name){$('lyError').textContent='ใส่ชื่อหน้าก่อน';$('lyName').focus();return}
 const p=blankPage(add?name:'หน้าเพิ่มเติม',base);if(base&&name===thaiTitles[fixedKeys.indexOf(base)])p.title='';applyLayout(p,spec);$('layoutDialog').close();insertPage(p);toast('เพิ่มหน้าแล้ว')};
$('lyName').oninput=()=>{$('lyError').textContent=''};$('lyClose').onclick=()=>$('layoutDialog').close();
for(const b of document.querySelectorAll('[data-layouts]'))b.onclick=()=>openLayouts('page');

/* ---------- text on the page ---------- */
const inlineKinds={title:['pageTitle','หัวข้อใหญ่',100],subtitle:['pageSubtitle','หัวข้อย่อย',140],notes:['notes','ข้อมูลประจำหน้า',0],photo:['photoTitle','ชื่อภาพ',90],caption:['caption','คำอธิบายภาพ',180],place:['scenePlace','ตำแหน่งติดตั้ง',140],detail:['sceneDetail','รายละเอียดพื้นที่',500]},longText=['notes','detail'];
let inline=null;
function openInline(kind,j){const def=inlineKinds[kind];if(!def)return;closeInline();const el=(j>=0?stageEl.querySelector('[data-frame="'+j+'"]'):stageEl)?.querySelector('[data-edit="'+kind+'"]');if(!el)return;const source=$(def[0]),box=$('inlineEdit'),text=$('inlineText'),r=el.getBoundingClientRect(),w=$('work').getBoundingClientRect();
 inline={kind,source,was:source.value};$('inlineLabel').textContent=def[1];if(def[2])text.maxLength=def[2];else text.removeAttribute('maxlength');text.value=source.value;text.placeholder=el.textContent||def[1];text.rows=longText.includes(kind)?3:kind==='caption'?2:1;box.hidden=false;
 const width=clamp(r.width+16,Math.min(280,w.width-16),w.width-16),h=box.offsetHeight;box.style.width=width+'px';box.style.left=clamp(r.left-w.left+r.width/2-width/2,8,w.width-width-8)+'px';box.style.top=clamp(r.top-w.top-24,4,Math.max(4,w.height-h-4))+'px';text.focus();text.setSelectionRange(text.value.length,text.value.length)}
function closeInline(){if(!inline)return;inline=null;$('inlineEdit').hidden=true}
$('inlineText').oninput=()=>{if(!inline)return;if(!longText.includes(inline.kind)&&/\n/.test($('inlineText').value))$('inlineText').value=$('inlineText').value.replace(/\n+/g,' ');inline.source.value=$('inlineText').value;inline.source.dispatchEvent(new Event('input'))};
$('inlineText').onkeydown=e=>{if(e.isComposing||!inline)return;if(e.key==='Escape'){$('inlineText').value=inline.was;$('inlineText').oninput();closeInline()}else if(e.key==='Enter'&&!longText.includes(inline.kind)){e.preventDefault();closeInline()}};
$('inlineText').onblur=()=>closeInline();$('inlineDone').onclick=()=>closeInline();

function renderExtras(sheets){for(const b of $('paperPick').children)b.setAttribute('aria-pressed',String(b.dataset.paper===d.paper));const a4=isA4(),parts=pageParts(idx).length,ph=currentPhoto();
 $('paperNote').textContent=a4?'สลับแนวได้ทุกเมื่อ ขนาดกรอบ ภาพ และเครื่องหมายไม่เปลี่ยน':'ร่างนี้ใช้หน้า 16:9 แบบเดิม เลือก A4 เพื่อใช้กรอบล็อกขนาดและ Create Layout';
 $('frameInfo').hidden=!a4;if(isScene(d.pages[idx])&&slot===0)$('frameInfo').textContent='ภาพใหญ่ภาพเดียว ใช้สัดส่วนตามรูปต้นฉบับ';else if(a4&&ph.frame)$('frameInfo').textContent='กรอบ '+ratioName(ph.frame)+' · '+ph.frame.w.toFixed(0)+' × '+ph.frame.h.toFixed(0)+' มม. '+(isFree(d.pages[idx],slot)&&ph.lock===false?'ปลดล็อกขนาด':'ล็อกขนาด')+(parts>1?' · หน้านี้ต่อเป็น '+parts+' หน้า':'')}
$('frameLock').onchange=()=>{const ph=currentPhoto();if($('frameLock').checked)delete ph.lock;else ph.lock=false;changed()};
