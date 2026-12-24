'use strict';
// Data model: page templates, V20 draft schema, validation and geometry.
// V2 adds to the V1/V20 draft: schema, paper, a key on every page, and per photo: frame (mm), flow, at, lock.
const $=id=>document.getElementById(id);
const pages=[
['Cover','ภาพป้ายโครงการหรืออาคารจริง',['ภาพโครงการแนวนอน'],'ถ่ายภาพป้ายโครงการให้เห็นชื่อชัดเจน'],
['Site Overview','ภาพรวมและตำแหน่ง A–B–C',['ภาพรวมพื้นที่','แผนผัง / ตำแหน่ง A–B–C'],'เก็บภาพกว้าง พร้อมกำกับจุดต้นทาง จุดผ่าน และปลายทาง'],
['Electrical System','ระบบไฟฟ้าและตู้จ่ายไฟ',['ห้องไฟฟ้า','ตู้ MDB','ตู้ DB','ป้ายข้อมูลตู้'],'ถ่ายภาพตู้และป้ายให้ชัด เก็บข้อมูลที่ยืนยันได้เท่านั้น'],
['Breaker & Spare','เบรกเกอร์และช่องสำรอง',['Main Breaker','Spare Breaker','Nameplate','Circuit Label'],'ถ่ายรายละเอียดเบรกเกอร์ ป้ายวงจรและช่องสำรอง โดยผู้มีหน้าที่ดูแลระบบไฟฟ้า'],
['Cable Routing','แนวเดินสายและระยะที่วัดจริง',['ช่วง A–B1','ช่วง B1–B2','ช่วง B2–C','จุดเปลี่ยนแนว / Coring'],'กำกับแนวสายที่เสนอหรือยืนยันแล้ว ระบุระยะหน่วยเมตรเมื่อวัดจริง'],
['Installation Area','พื้นที่ติดตั้ง EV Charger',['สภาพปัจจุบัน','ภาพจำลอง / แนวทางเสนอ (ไม่ใช่หลักฐานจริง)'],'แยกภาพจริงกับแนวทางเสนอ ระบุพื้นที่จอดและตำแหน่งอุปกรณ์'],
['Site Constraints','ข้อจำกัดหน้างาน',['ข้อจำกัด 1','ข้อจำกัด 2','ข้อจำกัด 3','จุดที่ต้องตรวจสอบ'],'บันทึกคาน ท่อ สิ่งกีดขวาง และข้อมูลที่ต้องตรวจเพิ่ม'],
['Site Summary','ขอบเขตงานและรายการส่งตรวจวิศวกร',['ภาพสรุปแนวทาง'],'เขียนข้อสรุป ข้อมูลที่ขาด และรายการต้องยืนยันกับวิศวกร']
];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const layouts={onelandscape:['1 ภาพแนวนอน',1],oneportrait:['1 ภาพแนวตั้ง',1],twolandscape:['2 ภาพแนวนอน',2],twoportrait:['2 ภาพแนวตั้ง',2],mixed:['ผสมแนวนอน / แนวตั้ง',2],three:['3 ภาพ',3],four:['4 ภาพ',4],threeportrait:['3 ภาพแนวตั้ง 9:16',3],fourportrait:['4 ภาพแนวตั้ง 9:16',4]};
const maxPages=40,maxPhotos=40;
const defaultLayout=[ 'onelandscape','twolandscape','four','four','four','twolandscape','four','onelandscape'];
const thaiTitles=['หน้าปก','ภาพรวมไซต์','ระบบไฟเดิม','หลักฐานเบรกเกอร์และช่องสำรอง','แนวเดินสายไฟ A – B – C','พื้นที่ติดตั้ง','ข้อจำกัดและงานที่ต้องตรวจเพิ่ม','สรุปเพื่อส่งตรวจ'];
const headings=['หน้าปก','ภาพรวมไซต์','ระบบไฟเดิม','หลักฐานเบรกเกอร์และช่องสำรอง','แนวเดินสายไฟ A – B – C','พื้นที่ติดตั้ง','ข้อจำกัดและงานที่ต้องตรวจเพิ่ม','สรุปเพื่อส่งตรวจ'];
const briefCheck=['ถ่ายป้ายชื่อโครงการจริงให้เห็นชัด','เก็บภาพพื้นที่โดยรวม จุดจอด และทางเข้าออก','เก็บภาพตู้ MDB/DB ทั้งตู้และป้ายชื่อจากจุดปลอดภัย บันทึกข้อมูลที่อ่านได้เท่านั้น','ถ่ายป้ายเบรกเกอร์และช่องสำรองที่เข้าถึงได้ ระบุรายการที่ให้วิศวกรยืนยัน','ถ่ายภาพต่อเนื่องแต่ละช่วงและจุด Coring บันทึกระยะวัดจริงบนเส้นแดง','ถ่ายจุดติดตั้งและช่องจอดที่เสนอ','ถ่ายข้อจำกัดและรายการที่ต้องตรวจต่อ','ตรวจรายการระยะรายช่วงและส่วนที่ยังไม่ได้วัด'];
const fixedKeys=['cover','overview','electrical','breaker','route','installation','constraints','summary'];
const replacementKeys=['cover','overview','breaker','installation'];
const isReplacement=t=>/replacement|เปลี่ยน/i.test(t||'');
const pageKey=(draft,i)=>draft.pages[i].key||fixedKeys[i];
// Pages can move, so what a page is about comes from its key (or the key it was copied from), never from its position. 8 = extra page.
const typeIdx=i=>{const p=d.pages[i],t=fixedKeys.indexOf(p?.base||p?.key||fixedKeys[i]);return t<0?8:t};
const allowedPages=(draft)=>{const list=draft.pages.map((_,i)=>i).filter(i=>pageKey(draft,i)==='cover'||(!Array.isArray(draft.briefEnabled)||draft.briefEnabled.includes(pageKey(draft,i))));return list.length?list:[0]};
function applyBriefType(draft,type){draft.type=type;if(draft.briefDefaults===true)draft.briefEnabled=isReplacement(type)?[...replacementKeys]:draft.pages.map((_,i)=>pageKey(draft,i))}
const pageDef=n=>typeDef(typeIdx(n)),typeDef=i=>i>=8?['Extra','หน้าเพิ่มเติม',['ภาพประกอบ'],'เพิ่มภาพและบันทึกตามเนื้องาน']:i===5&&isReplacement(d.type)?['Existing Charger','ตำแหน่งและสภาพสถานีชาร์จเดิม',['เครื่องชาร์จเดิม','ตำแหน่งและช่องจอดเดิม'],'ถ่ายเครื่องเดิม ป้ายรุ่น และตำแหน่งจอด']:pages[i];
const pageCaption=n=>typeCaption(typeIdx(n)),typeCaption=i=>i>=8?'หน้าเพิ่มเติม':i===5&&isReplacement(d.type)?'ตำแหน่งและเครื่องชาร์จเดิม':thaiTitles[i];
const blankPhoto=()=>({src:'',title:'',caption:'',marks:[]});
const defaultFooter=()=>({notice:'ร่างภายใน ไม่ใช่แบบติดตั้ง',dateStyle:'iso',statusMode:'__auto',statusCustom:'',metaMode:'auto',metaCustom:'',showDate:true,showAuthor:true,showStatus:true});
function cleanFooter(raw){let f=defaultFooter();if(!raw||typeof raw!=='object')return f;for(let k of ['notice','statusMode','statusCustom','metaCustom'])if(typeof raw[k]==='string')f[k]=raw[k].slice(0,140);if(['iso','thai','short'].includes(raw.dateStyle))f.dateStyle=raw.dateStyle;if(['auto','custom','hidden'].includes(raw.metaMode))f.metaMode=raw.metaMode;for(let k of ['showDate','showAuthor','showStatus'])if(typeof raw[k]==='boolean')f[k]=raw[k];return f}
function footerDateText(date,style){if(!date)return '';let m=String(date).match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m||style==='iso')return date;let [,y,mo,day]=m;if(style==='short')return day+'/'+mo+'/'+(+y+543);let months=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];return +day+' '+(months[+mo-1]||mo)+' '+(+y+543)}
function footerMeta(f,date,author,status){if(f.metaMode==='hidden')return '';if(f.metaMode==='custom')return f.metaCustom;let st=f.statusMode==='__auto'?status:f.statusMode==='__custom'?f.statusCustom:f.statusMode==='__hidden'?'':f.statusMode;return [f.showDate?footerDateText(date,f.dateStyle):'',f.showAuthor?author:'',f.showStatus?st:''].map(v=>String(v||'').trim()).filter(Boolean).join(' · ')}
function storedAuthor(){try{return localStorage.getItem('evc-survey-author-v2')||localStorage.getItem('evc-survey-author')||''}catch{return ''}}function rememberAuthor(value){try{localStorage.setItem('evc-survey-author-v2',String(value||''))}catch{}}function fresh(kind=ui.paper){const n={schema:2,paper:papers[kind]?kind:'a4l',name:'',thai:'',date:new Date(Date.now()+7*3600000).toISOString().slice(0,10),type:'New Installation',author:storedAuthor(),status:'DRAFT',briefDefaults:true,footer:defaultFooter(),pages:pages.map((p,i)=>({key:fixedKeys[i],layout:defaultLayout[i],title:'',subtitle:'',notes:'',photos:Array.from({length:4},blankPhoto)}))};n.pages.forEach(p=>ensureFrames(p,n.paper));return n}
function clamp(n,min,max){return Math.max(min,Math.min(max,n))}
function cleanBox(b){let w=clamp(Number(b?.w)||34,15,100),h=clamp(Number(b?.h)||56,20,100);return {w,h,x:clamp(Number(b?.x)||0,0,100-w),y:clamp(Number(b?.y)||0,0,100-h)}}
// Slots 0-3 and later ones marked flow are placed by the layout. The other later ones are free frames.
const isFree=(p,j)=>j>=4&&p.photos[j]?.flow!==true;
const slotCount=p=>isScene(p)?1:p.layout==='custom'?p.count:layouts[p.layout][1];
const flowSlots=p=>p.photos.map((_,j)=>j).filter(j=>!isFree(p,j));
const freeSlots=p=>p.photos.map((_,j)=>j).filter(j=>isFree(p,j));
const activeSlots=p=>[...flowSlots(p).slice(0,slotCount(p)),...freeSlots(p)];
const hiddenSlots=p=>flowSlots(p).slice(slotCount(p));
function layerOf(ph,j){return Number.isFinite(ph.layer)?ph.layer:j}
function opacityOf(ph){return clamp(Number(ph.opacity)||100,10,100)}
function frameStyle(ph,j,pos){let b=cleanBox(ph.box);return "z-index:"+layerOf(ph,j)+";opacity:"+opacityOf(ph)/100+(pos?";left:calc(var(--mm)*"+pos.x+");top:calc(var(--mm)*"+pos.y+");width:calc(var(--mm)*"+pos.w+");--photo-h:calc(var(--mm)*"+pos.h+")":j>=4?";left:"+b.x+"%;top:"+b.y+"%;width:"+b.w+"%;height:"+b.h+"%":"")}
function normalize(n){const v2=n?.schema===2;if(!n||!Array.isArray(n.pages)||(v2?n.pages.length<1||n.pages.length>maxPages:n.pages.length<8||n.pages.length>16))throw Error('invalid');const seen=new Set();for(let i=0;i<n.pages.length;i++){let p=n.pages[i];if(!p||!Array.isArray(p.photos)||p.photos.length>maxPhotos)throw Error('invalid');if(!v2&&i<8)p.key=fixedKeys[i];if(typeof p.key!=='string'||!(fixedKeys.includes(p.key)||/^extra-[a-zA-Z0-9-]{1,70}$/.test(p.key))||seen.has(p.key))throw Error('invalid page key');seen.add(p.key);if(!fixedKeys.includes(p.base))delete p.base;p.title=String(p.title||'');p.subtitle=String(p.subtitle||'');p.notes=String(p.notes||'');if(p.layout==='custom')p.count=clamp(Math.round(Number(p.count))||1,1,16);else{delete p.count;p.layout=v2&&p.layout==='scene'?'scene':Object.hasOwn(layouts,p.layout)?p.layout:(defaultLayout[i]||"onelandscape")}p.photos=p.photos.map(ph=>{if(!ph||typeof ph.src!=='string'||(ph.src&&!/^data:image\/(jpeg|png|webp);base64,/.test(ph.src))||!Array.isArray(ph.marks))throw Error('invalid image');return {...blankPhoto(),...ph,title:String(ph.title||''),caption:String(ph.caption||''),opacity:clamp(Number(ph.opacity)||100,10,100),layer:Number.isFinite(+ph.layer)?clamp(+ph.layer,0,100):undefined,box:cleanBox(ph.box),flow:ph.flow===true||undefined,frame:ph.frame?cleanFrame(ph.frame):undefined,at:ph.at?cleanAt(ph.at):undefined}});while(p.photos.length<4)p.photos.push(blankPhoto())}cleanObjects(n);for(let k of ['name','thai','date','type','author','status'])n[k]=String(n[k]||'');n.footer=cleanFooter(n.footer);if(Array.isArray(n.briefEnabled))n.briefEnabled=[...new Set([...(seen.has('cover')?['cover']:[]),...n.briefEnabled.filter(k=>seen.has(k))])];else delete n.briefEnabled;n.schema=2;n.paper=v2&&papers[n.paper]?n.paper:'wide';if(n.paper==='wide'&&n.pages.some(p=>p.layout==='custom'))n.paper='a4l';if(n.paper!=='wide')n.pages.forEach(p=>ensureFrames(p,n.paper));return n}
const activePhotos=p=>activeSlots(p).map(j=>p.photos[j]);const frameLabel=(i,j)=>isScene(d.pages[i])&&j===0?'ภาพพื้นที่ติดตั้ง':isFree(d.pages[i],j)?"กรอบอิสระ "+(freeSlots(d.pages[i]).indexOf(j)+1):pageDef(i)[2][flowSlots(d.pages[i]).indexOf(j)]||'ภาพ '+(flowSlots(d.pages[i]).indexOf(j)+1);const safeTitle=i=>d.pages[i].title||(typeIdx(i)===0?(d.name||'PROJECT NAME'):pageCaption(i));const safeSubtitle=i=>d.pages[i].subtitle||(typeIdx(i)===0?(d.thai||'ชื่อโครงการภาษาไทย')+' · '+d.type:isScene(d.pages[i])?sceneSub:pageDef(i)[1]);
function view(ph){const v=ph.view||{};return {fit:v.fit==='cover'?'cover':'contain',zoom:Math.max(.5,Math.min(6,Number(v.zoom)||1)),x:Math.max(-100000,Math.min(100000,Number(v.x)||0)),y:Math.max(-100000,Math.min(100000,Number(v.y)||0))}}
function legacyView(ph){let v=view(ph);return 'transform:translate('+v.x+'%,'+v.y+'%) scale('+v.zoom+')'}
function styleView(ph){let v=view(ph),ratio=Number(ph.imageW)/Number(ph.imageH);return (Number.isFinite(ratio)&&ratio>0?'--photo-ratio:'+ratio+';':'')+'--photo-x:'+(50+v.x)+'%;--photo-y:'+(50+v.y)+'%;--photo-zoom:'+v.zoom+';'}
function imageSize(ph,f){const im=f?.querySelector('img');return {iw:im?.naturalWidth||Number(ph.imageW),ih:im?.naturalHeight||Number(ph.imageH)}}
function ensureImageSpace(ph,f){if(ph.markSpace==='image')return true;if(!ph.src)return false;const {iw,ih}=imageSize(ph,f);if(ph.marks.length&&(!iw||!ih||!f?.clientWidth||!f?.clientHeight))return false;
 if(ph.marks.length){const b=fitBox(f.clientWidth,f.clientHeight,iw,ih,view(ph).fit);for(const m of ph.marks){m.x=(m.x-b.x)*100/b.w;m.y=(m.y-b.y)*100/b.h;if(m.kind==='line'){m.x2=(m.x2-b.x)*100/b.w;m.y2=(m.y2-b.y)*100/b.h}}}ph.markSpace='image';if(iw&&ih){ph.imageW=iw;ph.imageH=ih}return true;
}
function panLimits(ph,f,v=view(ph)){const {iw,ih}=imageSize(ph,f);if(!iw||!ih||!f?.clientWidth||!f?.clientHeight)return {x:100,y:100};const b=fitBox(f.clientWidth,f.clientHeight,iw,ih,v.fit);return {x:Math.max(100,Math.ceil((b.w*v.zoom-100)/2)),y:Math.max(100,Math.ceil((b.h*v.zoom-100)/2))}}

function parseMeasured(raw){
 const m=String(raw??'').trim().match(/^([0-9]+(?:[.,][0-9]+)?)\s*(m|cm|in|inch|เมตร|ซม\.?|เซนติเมตร|นิ้ว)?$/i);if(!m)return null;
 const value=Number(m[1].replace(',','.')),token=(m[2]||'m').toLowerCase(),u=/^(cm|ซม\.?|เซนติเมตร)$/.test(token)?'cm':/^(in|inch|นิ้ว)$/.test(token)?'in':'m';
 return Number.isFinite(value)&&value>0?{value,unit:u}:null;
}
function measuredSummary(draft){
 const rows=[];let total=0,missing=0,proposed=0;
 const selected=allowedPages(draft);for(const i of selected)for(const [j,photo] of activePhotos(draft.pages[i]).entries())for(const mark of photo.marks){
  if(mark.kind!=='line')continue;if(mark.dashed){proposed++;continue}
  const v=mark.length,ratio={m:1,cm:.01,in:.0254}[v?.unit],valid=typeof v?.value==='number'&&Number.isFinite(v.value)&&v.value>0&&ratio;
  if(valid)total+=v.value*ratio;else missing++;
  rows.push((mark.segmentName||('หน้า '+(selected.indexOf(i)+1)+' ภาพ '+(j+1)+' ช่วง '+(rows.length+1)))+': '+(valid?v.value+' '+v.unit:'รอวัด'));
 }
 return {rows,total,missing,proposed};
}
function distanceLabel(mark){return mark.length?mark.length.value+' '+mark.length.unit:'รอวัด'}
// ratio = image width / height. The overlay viewBox takes the image's own proportions, so pins stay
// round and labels are not stretched. Stored coordinates remain 0-100 % of the image, as in V20.
function photoRatio(ph){const r=Number(ph.imageW)/Number(ph.imageH);return Number.isFinite(r)&&r>0?r:0}
function markBox(ratio){const k=Math.sqrt(ratio||1);return {k,w:100*k,h:100/k}}
const markSizes={SS:.95,S:1.45,M:2.1,L:2.9,XL:4};
// Shapes: {kind:'arrow'|'ellipse'|'rect', x,y,x2,y2, color, size}. An arrow points at x2,y2. Size sets the line weight.
const shapeNames={arrow:'ลูกศร',ellipse:'วงกลม',rect:'สี่เหลี่ยม'},shapeColors={red:'#e60018',yellow:'#ffd400',blue:'#1769d2',green:'#16a34a',white:'#ffffff',black:'#17181b'},shapeWeights={SS:.4,S:.65,M:.95,L:1.35,XL:1.9};
const isShape=m=>Boolean(m)&&Object.hasOwn(shapeNames,m.kind);
function shapeSvg(a,X,Y){const x=X(a.x),y=Y(a.y),x2=X(a.x2),y2=Y(a.y2),c=Object.hasOwn(shapeColors,a.color)?shapeColors[a.color]:shapeColors.red,w=Object.hasOwn(shapeWeights,a.size)?shapeWeights[a.size]:shapeWeights.M,edge=c==='#ffffff'?'#17181b':'#ffffff',e=w+Math.max(.35,w*.45);
 if(a.kind==='arrow'){const len=Math.hypot(x2-x,y2-y)||.001,ux=(x2-x)/len,uy=(y2-y)/len,head=Math.min(w*4.6,len*.7),half=head*.46,bx=x2-ux*head,by=y2-uy*head,tip='points="'+[[x2,y2],[bx-uy*half,by+ux*half],[bx+uy*half,by-ux*half]].map(p=>p.join(',')).join(' ')+'"',shaft='x1="'+x+'" y1="'+y+'" x2="'+(bx+ux*head*.2)+'" y2="'+(by+uy*head*.2)+'"';
  return '<line '+shaft+' stroke="'+edge+'" stroke-width="'+e+'"/><polygon '+tip+' fill="'+edge+'" stroke="'+edge+'" stroke-width="'+(e-w)+'"/><line '+shaft+' stroke="'+c+'" stroke-width="'+w+'"/><polygon '+tip+' fill="'+c+'"/>'}
 const l=Math.min(x,x2),t=Math.min(y,y2),W=Math.abs(x2-x),H=Math.abs(y2-y),box=a.kind==='rect'?'<rect x="'+l+'" y="'+t+'" width="'+W+'" height="'+H+'"':'<ellipse cx="'+(l+W/2)+'" cy="'+(t+H/2)+'" rx="'+W/2+'" ry="'+H/2+'"';
 return [[edge,e],[c,w]].map(([s,n])=>box+' fill="none" stroke="'+s+'" stroke-width="'+n+'"/>').join('')}
function marks(m,ratio=0){const {k,w,h}=markBox(ratio),X=v=>Number(v)*k,Y=v=>Number(v)/k;return m.map(a=>{
 if(isShape(a))return shapeSvg(a,X,Y);
 const x=X(a.x),y=Y(a.y);
 if(a.kind==='line'){const x2=X(a.x2),y2=Y(a.y2);return '<line x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'" stroke="#db273b" stroke-width="1.2" '+(a.dashed?'stroke-dasharray="3 2"':'')+'/><circle cx="'+x2+'" cy="'+y2+'" r="1.4" fill="#db273b"/><text x="'+clamp((x+x2)/2,w*.1,w*.9)+'" y="'+Math.max(4,(y+y2)/2-2)+'" fill="#992136" stroke="white" stroke-width=".45" paint-order="stroke" text-anchor="middle" font-weight="bold" font-size="2.5">'+esc(a.dashed?'แนวเสนอ':distanceLabel(a))+'</text>'}
 const radius=Object.hasOwn(markSizes,a.size)?markSizes[a.size]:4;
 return '<circle cx="'+x+'" cy="'+y+'" r="'+radius+'" fill="'+(a.kind==='Coring'?'#e78b22':a.kind==='Risk'?'#e84e4f':'#216fc2')+'" stroke="white" stroke-width="'+(radius*.15)+'"/><text x="'+x+'" y="'+(y+radius*.3)+'" fill="white" font-size="'+(radius*.75)+'" text-anchor="middle" font-weight="bold">'+esc(a.label)+'</text>';
 }).join('')}
let d=null,idx=0,part=0,slot=0,revision=0;
const currentPhoto=()=>d.pages[idx].photos[slot];
function fitBox(fw,fh,iw,ih,fit){let scale=(fit==='cover'?Math.max:Math.min)(fw/iw,fh/ih);let w=iw*scale/fw*100,h=ih*scale/fh*100;return {x:(100-w)/2,y:(100-h)/2,w,h}}
