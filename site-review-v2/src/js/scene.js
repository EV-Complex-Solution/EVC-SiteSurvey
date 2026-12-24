'use strict';
// Mock-up page: editing. Data and drawing are in objects.js.
const sceneMode=()=>tab==='photo'&&sub==='object'&&isScene(d.pages[idx])&&slot===0;
let picked=null,cropping=false,library=[]; // picked: the selected object itself
const sceneObjects=()=>currentPhoto()?.objects||[];
const pickedAt=()=>sceneMode()?sceneObjects().indexOf(picked):-1;
function pickObject(o){picked=o;if(!o)cropping=false;syncObjects();drawObjectBox()}

/* ---------- geometry on screen ---------- */
function objectBox(o){const r=stageEl.querySelector('.photo[data-slot="0"] .photo-layer')?.getBoundingClientRect(),m=objectMeta(o.a);if(!r?.width||!m)return null;const W=r.width*o.w/100,H=W*m.h/m.w,a=o.rot*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a),k=o.flip?-1:1,cx=r.left+r.width*o.x/100,cy=r.top+r.height*o.y/100;
 return {r,W,H,cx,cy,at:(u,v,out=0)=>{const x=(u-.5)*W*k,y=(v-.5)*H-out;return [cx+x*cos-y*sin,cy+x*sin+y*cos]},local:(px,py)=>{const x=px-cx,y=py-cy;return [(x*cos+y*sin)/W*k+.5,(-x*sin+y*cos)/H+.5]}}}
function objectUnder(x,y){const list=sceneObjects();for(let i=list.length-1;i>=0;i--){const o=list[i],b=objectBox(o);if(!b)continue;const [u,v]=b.local(x,y),px=6/b.W,py=6/b.H,c=o.crop;if(u>c.l/100-px&&u<1-c.r/100+px&&v>c.t/100-py&&v<1-c.b/100+py)return o}return null}
// Outline and handles are screen-only and keep a finger-sized target at any page zoom.
function drawObjectBox(){stageEl.querySelector('.objbox')?.remove();if(pickedAt()<0)return;const b=objectBox(picked);if(!b)return;const s=stageEl.getBoundingClientRect(),c=picked.crop,l=c.l/100,t=c.t/100,r=1-c.r/100,q=1-c.b/100,to=([x,y])=>[x-s.left,y-s.top],line=[[l,t],[r,t],[r,q],[l,q]].map(p=>to(b.at(...p)).join(',')).join(' '),small=Math.min(b.W*(r-l),b.H*(q-t))<90;
 const spots=cropping?[['l',l,(t+q)/2],['r',r,(t+q)/2],['t',(l+r)/2,t],['b',(l+r)/2,q]]:[['size',r,q],...(small?[]:[['size',l,t],['size',r,t],['size',l,q]]),['turn',(l+r)/2,t,30]],box=document.createElement('div');box.className='objbox';
 const top=to(b.at((l+r)/2,t)),knob=to(b.at((l+r)/2,t,30));box.innerHTML='<svg aria-hidden="true"><polygon points="'+line+'"/>'+(cropping?'':'<line x1="'+top[0]+'" y1="'+top[1]+'" x2="'+knob[0]+'" y2="'+knob[1]+'"/>')+'</svg>'+spots.map(([k,u,v,out])=>{let [x,y]=to(b.at(u,v,out));if(cropping&&small){const m=to(b.at((l+r)/2,(t+q)/2)),n=Math.hypot(x-m[0],y-m[1])||1;x+=(x-m[0])/n*16;y+=(y-m[1])/n*16}return '<i data-h="'+k+'" class="'+(cropping?'cut':k)+'" style="left:'+x+'px;top:'+y+'px"></i>'}).join('');stageEl.append(box)}
function redrawObject(){const i=pickedAt();if(i<0)return;const el=stageEl.querySelector('.photo[data-slot="0"] [data-obj="'+i+'"]');if(el){el.style.cssText=objectStyle(picked);el.firstElementChild.style.cssText=objectClip(picked.crop)}drawObjectBox();syncObjectInputs()}
function setObject(v){Object.assign(picked,cleanObject({...picked,...v}));redrawObject()}

/* ---------- gestures: drag, corner = size, knob = turn, two fingers = size and turn, edge = crop ---------- */
const fingers=new Map();let act=null;
const stopEvent=e=>{e.stopImmediatePropagation();if(e.cancelable)e.preventDefault()};
function actBase(){const [a,b]=[...fingers.values()];act.o={...picked,crop:{...picked.crop}};act.box=objectBox(picked);act.x=b?(a.x+b.x)/2:a.x;act.y=b?(a.y+b.y)/2:a.y;act.dist=b?Math.hypot(a.x-b.x,a.y-b.y):0;act.ang=b?Math.atan2(b.y-a.y,b.x-a.x):0}
const snapTurn=v=>{const n=Math.round(v/90)*90;return Math.abs(v-n)<3?n:v};
stageEl.addEventListener('pointerdown',e=>{if(!sceneMode()||!currentPhoto().src||e.pointerType==='mouse'&&e.button!==0)return;
 if(!fingers.size){const hit=document.elementFromPoint(e.clientX,e.clientY),h=hit?.closest?.('[data-h]')?.dataset.h;if(!h&&!hit?.closest?.('.photo'))return;stopEvent(e);lastDown=null;document.activeElement?.blur?.();
  if(!h){const o=cropping&&picked&&objectUnder(e.clientX,e.clientY)===picked?picked:objectUnder(e.clientX,e.clientY);if(o!==picked){cropping=false;pickObject(o)}if(!o)return}act={kind:h||'move',moved:false,x0:e.clientX,y0:e.clientY}}
 else{stopEvent(e);if(fingers.size>1||!act)return;act.kind='pinch';act.moved=true}
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});actBase();try{stageEl.setPointerCapture(e.pointerId)}catch{}},true);
stageEl.addEventListener('pointermove',e=>{if(!fingers.has(e.pointerId))return;stopEvent(e);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(!act||pickedAt()<0)return;if(!act.moved&&Math.hypot(e.clientX-act.x0,e.clientY-act.y0)<4)return;act.moved=true;const [a,b]=[...fingers.values()],{o,box}=act,x=b?(a.x+b.x)/2:a.x,y=b?(a.y+b.y)/2:a.y,move={x:o.x+(x-act.x)*100/box.r.width,y:o.y+(y-act.y)*100/box.r.height};
 if(act.kind==='move')setObject(move);
 else if(act.kind==='pinch'&&b)setObject({...move,w:o.w*Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,act.dist),rot:snapTurn(o.rot+(Math.atan2(b.y-a.y,b.x-a.x)-act.ang)*180/Math.PI)});
 else if(act.kind==='size')setObject({w:o.w*Math.hypot(x-box.cx,y-box.cy)/Math.max(1,Math.hypot(act.x-box.cx,act.y-box.cy))});
 else if(act.kind==='turn')setObject({rot:snapTurn(o.rot+(Math.atan2(y-box.cy,x-box.cx)-Math.atan2(act.y-box.cy,act.x-box.cx))*180/Math.PI)});
 else if('lrtb'.includes(act.kind)){const [u,v]=box.local(x,y),[u0,v0]=box.local(act.x,act.y),c={...o.crop},k=act.kind,raw=c[k]+{l:u-u0,r:u0-u,t:v-v0,b:v0-v}[k]*100;c[k]=clamp(raw,0,95-c[{l:'r',r:'l',t:'b',b:'t'}[k]]);setObject({crop:c})}},true);
function endAct(e){if(!fingers.has(e.pointerId))return;stopEvent(e);fingers.delete(e.pointerId);if(fingers.size){act.kind='move';if(pickedAt()>=0)actBase();return}const done=act?.moved;act=null;if(done&&pickedAt()>=0)changed()}
for(const t of ['pointerup','pointercancel'])stageEl.addEventListener(t,endAct,true);
stageEl.addEventListener('contextmenu',e=>{if(sceneMode())stopEvent(e)},true);
document.addEventListener('keydown',e=>{if(pickedAt()<0||e.ctrlKey||e.metaKey||e.altKey||typingIn(document.activeElement)||document.activeElement?.type==='range'||document.querySelector('dialog[open]'))return;const step=e.shiftKey?2:.4,go={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
 if(go&&!document.activeElement?.closest?.('#tabs')){e.preventDefault();setObject({x:picked.x+go[0],y:picked.y+go[1]});changed()}else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeObject()}else if(e.key==='Escape')pickObject(null)});

/* ---------- objects ---------- */
function addObject(a){const ph=currentPhoto(),m=objectMeta(a);if(!sceneMode()||!m)return;if(!ph.src){toast('ใส่ภาพพื้นที่ก่อน แล้วค่อยวางวัตถุ');return}const list=ph.objects||=[];if(list.length>=maxObjects){toast('วางวัตถุได้ '+maxObjects+' ชิ้นต่อภาพ');return}const n=list.length%6*4,w=Math.min(60,(m.size||40)*m.w/m.h/(photoRatio(ph)||1)),o=cleanObject({a,x:42+n,y:52+n/2,w});list.push(o);picked=o;cropping=false;changed();toast('วางแล้ว ลากเพื่อย้าย จับมุมเพื่อย่อขยาย')}
function removeObject(){const i=pickedAt();if(i<0)return;sceneObjects().splice(i,1);picked=null;cropping=false;changed()}
const objectActs={copy(){if(sceneObjects().length>=maxObjects)return toast('วางวัตถุได้ '+maxObjects+' ชิ้นต่อภาพ');const o=cleanObject({...picked,x:picked.x+5,y:picked.y+2});sceneObjects().push(o);picked=o;changed()},flip(){setObject({flip:!picked.flip});changed()},front(){const l=sceneObjects(),i=l.indexOf(picked);if(i<l.length-1){[l[i],l[i+1]]=[l[i+1],l[i]];changed()}},back(){const l=sceneObjects(),i=l.indexOf(picked);if(i>0){[l[i],l[i-1]]=[l[i-1],l[i]];changed()}},crop(){cropping=!cropping;syncObjects();drawObjectBox()},uncrop(){setObject({crop:{l:0,t:0,r:0,b:0}});changed()},remove:removeObject};
$('objTools').onclick=e=>{const b=e.target.closest('[data-obj-act]');if(b&&pickedAt()>=0)objectActs[b.dataset.objAct]()};
$('objList').onclick=e=>{const b=e.target.closest('[data-pick-obj]');if(b)pickObject(sceneObjects()[+b.dataset.pickObj])};
// The size slider is logarithmic: small objects need finer steps.
for(const [id,put] of [['objSize',v=>({w:Math.exp(v/100)})],['objTurn',v=>({rot:v})],['objOpacity',v=>({opacity:v})],...['l','r','t','b'].map(k=>['objCrop_'+k,v=>({crop:{...picked.crop,[k]:Math.min(v,95-picked.crop[{l:'r',r:'l',t:'b',b:'t'}[k]])}})])]){$(id).oninput=()=>{if(pickedAt()>=0)setObject(put(+$(id).value))};$(id).onchange=()=>{if(pickedAt()>=0)changed()}}
function syncObjectInputs(){if(pickedAt()<0)return;const o=picked,set=(id,v,t)=>{$(id).value=v;$(id+'Val').value=t};set('objSize',Math.log(o.w)*100,Math.round(o.w)+'%');set('objTurn',Math.round(o.rot),Math.round(o.rot)+'°');set('objOpacity',o.opacity,Math.round(o.opacity)+'%');for(const k of 'lrtb')set('objCrop_'+k,o.crop[k],Math.round(o.crop[k])+'%')}

/* ---------- library: built-in objects and the user's own PNG files ---------- */
const libraryReady=dbPromise.then(async db=>{const raw=db?await txLoad(db,'object-library'):null;if(Array.isArray(raw))library=raw.flatMap(x=>{const a=cleanAsset(x);return a&&/^my-[a-z0-9-]{1,60}$/.test(x.id)?[{id:x.id,...a}]:[]}).slice(0,maxAssets)}).catch(()=>{});
const saveLibrary=async()=>{const db=await dbPromise;if(!db)throw Error('db');await txPut(db,[['object-library',library]])};
const usedAssets=()=>new Set(d.pages.flatMap(p=>p.photos).flatMap(ph=>(ph.objects||[]).map(o=>o.a)));
function ownObjects(){const used=usedAssets(),ids=new Set(library.map(x=>x.id));return [...library,...Object.entries(d.assets||{}).filter(([k])=>used.has(k)&&!ids.has(k)).map(([id,a])=>({id,...a}))]}
function drawLibrary(){const own=ownObjects(),item=(id,name,url,mine)=>'<div class="objitem"><button type="button" data-add-obj="'+esc(id)+'"><img src="'+esc(url)+'" alt="" draggable="false"><span>'+esc(name)+'</span></button>'+(mine?'<button type="button" class="x" data-drop-obj="'+esc(id)+'" aria-label="เอา '+esc(name)+' ออกจากคลัง">×</button>':'')+'</div>',html=Object.entries(builtinObjects).map(([k,m])=>item(k,m.name,objectUrl(k))).join('')+own.map(x=>item(x.id,x.name,photoUrl(x.src),true)).join('');if($('objLibrary').dataset.key!==own.map(x=>x.id).join()||!$('objLibrary').firstChild){$('objLibrary').innerHTML=html;$('objLibrary').dataset.key=own.map(x=>x.id).join()}}
$('objLibrary').onclick=async e=>{const drop=e.target.closest('[data-drop-obj]')?.dataset.dropObj,a=e.target.closest('[data-add-obj]')?.dataset.addObj;
 if(drop){if(usedAssets().has(drop)){toast('วัตถุนี้ยังวางอยู่ในเอกสาร ลบออกจากภาพก่อน');return}if(!await confirmAsk({title:'เอาออกจากคลัง?',text:'ภาพนี้จะไม่อยู่ในคลังวัตถุของเครื่องนี้อีก',ok:'เอาออก',danger:true}))return;library=library.filter(x=>x.id!==drop);await saveLibrary().catch(()=>{});drawLibrary();return}
 if(a){const own=library.find(x=>x.id===a);if(own&&!objectMeta(a)){const {id,...asset}=own;(d.assets||={})[a]=asset}addObject(a)}};
$('objUpload').onclick=()=>$('objFile').click();$('objFile').onchange=async e=>{const files=[...e.target.files];e.target.value='';let last='';for(const f of files.slice(0,10))last=await importObject(f)||last;drawLibrary();if(last&&sceneMode()&&currentPhoto().src)$('objLibrary').querySelector('[data-add-obj="'+last+'"]')?.click()};
// Trims the empty border and limits the size; transparency is kept.
async function importObject(file){if(library.length>=maxAssets){toast('คลังเก็บได้ '+maxAssets+' ภาพ เอาภาพที่ไม่ใช้ออกก่อน');return ''}if(!['image/png','image/webp'].includes(file.type)){toast('ใช้ไฟล์ PNG หรือ WEBP พื้นหลังโปร่งใส');return ''}const temp=URL.createObjectURL(file);
 try{const im=await loadImage(temp),k=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas'),W=c.width=Math.max(1,Math.round(im.naturalWidth*k)),H=c.height=Math.max(1,Math.round(im.naturalHeight*k)),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,W,H);const px=x.getImageData(0,0,W,H).data;let l=W,t=H,r=-1,b=-1,clear=false;
  for(let y=0,i=3;y<H;y++)for(let q=0;q<W;q++,i+=4)if(px[i]>8){if(q<l)l=q;if(q>r)r=q;if(y<t)t=y;b=y;if(px[i]<250)clear=true}else clear=true;if(r<0){toast('ภาพนี้โปร่งใสทั้งภาพ');return ''}
  const sw=r-l+1,sh=b-t+1,z=Math.min(1,1400/Math.max(sw,sh)),o=document.createElement('canvas');o.width=Math.max(1,Math.round(sw*z));o.height=Math.max(1,Math.round(sh*z));const y=o.getContext('2d');y.imageSmoothingQuality='high';y.drawImage(im,l/k,t/k,sw/k,sh/k,0,0,o.width,o.height);let src=o.toDataURL('image/webp',.9);if(!src.startsWith('data:image/webp'))src=o.toDataURL('image/png');
  const asset=cleanAsset({name:file.name.replace(/\.[^.]+$/,'').trim()||'วัตถุ',src,w:o.width,h:o.height});if(!asset)throw Error('type');const id='my-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);library.push({id,...asset});await saveLibrary().catch(()=>toast('เก็บในคลังไม่สำเร็จ แต่ใช้ในเอกสารนี้ได้'));if(!clear)toast('ภาพนี้ไม่มีพื้นหลังโปร่งใส จะเห็นเป็นกรอบสี่เหลี่ยม');return id
 }catch{toast('อ่านไฟล์นี้ไม่ได้');return ''}finally{URL.revokeObjectURL(temp)}}

/* ---------- page and panel ---------- */
function addScene(withPhoto){if(d.pages.length>=maxPages){toast('เพิ่มได้ '+maxPages+' หน้า');return}closeInline();const from=currentPhoto(),p={...blankPage(sceneTitle),layout:'scene',place:'',detail:''};if(withPhoto&&from.src&&ensureImageSpace(from,selectedPhotoEl()))p.photos[0]={...blankPhoto(),src:from.src,imageW:from.imageW,imageH:from.imageH,markSpace:'image'};
 picked=null;insertPage(p);sub='object';setTab('photo');toast('สร้างหน้าภาพจำลองแล้ว')}
$('addScene').onclick=()=>addScene(false);$('sceneNew').onclick=()=>addScene(false);$('sceneFrom').onclick=()=>addScene(true);
$('scenePhoto').onclick=()=>$('photoFile').click();$('sceneCamera').onclick=()=>$('cameraFile').click();
$('sceneDetails').onclick=()=>{sub='caption';render();$('scenePlace').focus()};
for(const [id,key] of [['scenePlace','place'],['sceneDetail','detail'],['sceneNotes','notes']])$(id).oninput=()=>{d.pages[idx][key]=$(id).value;typed()};
function syncObjects(){const scene=isScene(d.pages[idx]),ph=currentPhoto(),i=pickedAt();$('objStart').hidden=scene;$('sceneFrom').hidden=!ph.src;$('objEdit').hidden=!scene;$('sceneNeed').hidden=Boolean(ph.src);$('objReady').hidden=!ph.src;if(!scene)return;drawLibrary();
 $('objList').innerHTML=sceneObjects().map((o,n)=>'<button type="button" data-pick-obj="'+n+'" aria-pressed="'+(n===i)+'">'+(n+1)+'. '+esc(objectMeta(o.a).name)+'</button>').join('');$('objTools').hidden=i<0;$('objCrops').hidden=!cropping;$('objTools').querySelector('[data-obj-act=crop]').setAttribute('aria-pressed',String(cropping));
 if(i>=0){$('objName').textContent=objectMeta(picked.a).name;$('objTools').querySelector('[data-obj-act=front]').disabled=i===sceneObjects().length-1;$('objTools').querySelector('[data-obj-act=back]').disabled=i===0;syncObjectInputs()}}
function renderScene(){const p=d.pages[idx],scene=isScene(p);if(picked&&!sceneObjects().includes(picked)){picked=null;cropping=false}$('photoCaptions').hidden=scene;$('sceneFields').hidden=!scene;if(scene){setValue('scenePlace',p.place||'');setValue('sceneDetail',p.detail||'');setValue('sceneNotes',p.notes)}$('addScene').disabled=d.pages.length>=maxPages;if(sub==='object'&&tab==='photo')syncObjects()}
