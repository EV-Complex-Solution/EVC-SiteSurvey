'use strict';
// Mock-up page: one large picture of the place with transparent objects (chargers, signs) laid on it.
// page.layout='scene', page.place, page.detail. Photo 0 is the background and carries
//   objects: [{a, x, y, w, rot, flip, crop:{l,t,r,b}, opacity}]
// x, y = centre and w = width of the whole object, in % of the background picture, so they follow its zoom and any paper.
// crop trims the object's own edges in %. a = a built-in name below, or a key of draft.assets = {key:{name,src,w,h}}.
const builtinObjects={wall:{name:'ตู้ชาร์จติดผนัง',w:287,h:1100,size:42},wallside:{name:'ตู้ชาร์จติดผนัง มุมเฉียง',w:332,h:1100,size:42},post:{name:'ตู้ชาร์จพร้อมเสา',w:221,h:1200,size:55},sign:{name:'ป้ายขั้นตอนการชาร์จ',w:1125,h:1500,size:30},set:{name:'ชุดป้ายและเครื่องชาร์จ',w:638,h:1500,size:70}};
const maxObjects=30,maxAssets=40,sceneTitle='ภาพจำลองพื้นที่ติดตั้ง',sceneSub='ภาพจำลองเพื่อเสนอตำแหน่ง ไม่ใช่ภาพติดตั้งจริง';
const isScene=p=>p?.layout==='scene';
const objectMeta=(a,draft=d)=>Object.hasOwn(builtinObjects,a)?builtinObjects[a]:draft?.assets&&Object.hasOwn(draft.assets,a)?draft.assets[a]:null;
const objectUrl=a=>{const own=Object.hasOwn(builtinObjects,a),src=own?document.querySelector('[data-object="'+a+'"]').getAttribute('src'):objectMeta(a)?.src||'';return src.startsWith('data:')?photoUrl(src):src};
function cleanObject(o){const n=(v,f)=>Number.isFinite(+v)?+v:f,c=o.crop||{},l=clamp(n(c.l,0),0,95),t=clamp(n(c.t,0),0,95);return {a:String(o.a),x:clamp(n(o.x,50),-20,120),y:clamp(n(o.y,50),-20,120),w:clamp(n(o.w,20),1,300),rot:((n(o.rot,0)+180)%360+360)%360-180,flip:o.flip===true,crop:{l,t,r:clamp(n(c.r,0),0,95-l),b:clamp(n(c.b,0),0,95-t)},opacity:clamp(n(o.opacity,100),10,100)}}
function cleanAsset(a){return a&&typeof a.src==='string'&&/^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(a.src)&&+a.w>0&&+a.h>0?{name:String(a.name||'วัตถุ').slice(0,60),src:a.src,w:+a.w,h:+a.h}:null}
// Keeps only valid pictures that a page uses.
function cleanObjects(n){const raw=n.assets&&typeof n.assets==='object'?n.assets:{},assets={},used=new Set(n.pages.flatMap(p=>p.photos).flatMap(ph=>Array.isArray(ph.objects)?ph.objects.map(o=>o?.a):[]));
 for(const k of Object.keys(raw).filter(k=>/^my-[a-z0-9-]{1,60}$/.test(k)&&used.has(k)).slice(0,200)){const a=cleanAsset(raw[k]);if(a)assets[k]=a}
 if(Object.keys(assets).length)n.assets=assets;else delete n.assets;
 for(const p of n.pages){if(isScene(p)){p.place=String(p.place||'').slice(0,140);p.detail=String(p.detail||'').slice(0,500)}for(const ph of p.photos){const list=Array.isArray(ph.objects)?ph.objects.filter(o=>o&&objectMeta(o.a,n)).slice(0,maxObjects).map(cleanObject):[];if(list.length)ph.objects=list;else delete ph.objects}}}
const copyObjects=list=>list.map(o=>({...o,crop:{...o.crop}}));
function objectStyle(o){const m=objectMeta(o.a);return 'left:'+o.x+'%;top:'+o.y+'%;width:'+o.w+'%;aspect-ratio:'+m.w+'/'+m.h+';opacity:'+o.opacity/100+';transform:translate(-50%,-50%) rotate('+o.rot+'deg)'+(o.flip?' scaleX(-1)':'')}
const objectClip=c=>'clip-path:inset('+[c.t,c.r,c.b,c.l].map(v=>v+'%').join(' ')+')';
const objectsHtml=ph=>(ph.objects||[]).map((o,n)=>objectMeta(o.a)?'<div class="obj" data-obj="'+n+'" style="'+objectStyle(o)+'"><img src="'+esc(objectUrl(o.a))+'" alt="'+esc(objectMeta(o.a).name)+'" draggable="false" style="'+objectClip(o.crop)+'"></div>':'').join('');
// Canvas version for the PDF: same numbers, drawn inside the picture's box.
function paintObject(ctx,el,o){const box=el.parentElement.getBoundingClientRect(),im=el.firstElementChild,f=el.closest('.photo'),q=d.pages[f.dataset.page]?.photos[f.dataset.slot]?.objects?.[el.dataset.obj];if(!q||!im.naturalWidth)return;const m=objectMeta(q.a),W=box.width*q.w/100,H=W*m.h/m.w,c=q.crop,iw=im.naturalWidth,ih=im.naturalHeight,u=1-(c.l+c.r)/100,v=1-(c.t+c.b)/100;
 ctx.save();ctx.translate(box.left-o.x+box.width*q.x/100,box.top-o.y+box.height*q.y/100);ctx.rotate(q.rot*Math.PI/180);if(q.flip)ctx.scale(-1,1);ctx.globalAlpha*=q.opacity/100;ctx.drawImage(im,iw*c.l/100,ih*c.t/100,iw*u,ih*v,W*(c.l/100-.5),H*(c.t/100-.5),W*u,H*v);ctx.restore()}

/* ---------- size of the picture on the page ---------- */
const plainLength=s=>[...s].filter(c=>!/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/.test(c)).length;
function sceneTextH(p,kind){const per=(papers[kind].w-2*side)/1.72,lines=p.detail?Math.min(5,p.detail.split('\n').reduce((n,t)=>n+Math.max(1,Math.ceil(plainLength(t)/per)),0)):0;return (p.place?5.6:0)+lines*4.6+(p.place||lines?2.4:0)}
// As large as the paper allows, in the picture's own proportions, so nothing is cut and turning the paper moves nothing on it.
function sceneFrame(p,kind){const A=areaOf(kind),top=mm(sceneTextH(p,kind)),r=clamp(photoRatio(p.photos[0])||4/3,.3,3.4),h=Math.min(A.h-top,A.w/r),w=h*r;return {j:0,x:mm((A.w-w)/2),y:top,w:mm(w),h:mm(h)}}
const sceneText=(p,edit)=>p.place||p.detail?'<div class="scene-text">'+(p.place?'<b'+(edit?' data-edit="place"':'')+'>ตำแหน่ง: '+esc(p.place)+'</b>':'')+(p.detail?'<span'+(edit?' data-edit="detail"':'')+'>'+esc(p.detail)+'</span>':'')+'</div>':'';

d=fresh();
