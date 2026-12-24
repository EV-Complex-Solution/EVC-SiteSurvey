'use strict';
// Paper and locked frames. All A4 geometry is in millimetres, so a frame has the same real size on either orientation.
// Turning the paper only changes d.paper: frames, crops and marks are stored once and never rewritten.
// Frames that do not fit run on to a continuation sheet. They are never shrunk.
const papers={a4p:{name:'A4 แนวตั้ง',w:210,h:297},a4l:{name:'A4 แนวนอน',w:297,h:210},wide:{name:'16:9 แบบเดิม',w:1920/5.67,h:1080/5.67}};
const paperOf=(x=d)=>papers[x.paper],isA4=(x=d)=>x.paper!=='wide';
const side=8,captionH=12.5,frameGap=4,areaOf=kind=>({w:papers[kind].w-2*side,h:papers[kind].h-58});
const maxFrame={w:190,h:139},minFrame=20,mm=v=>Math.round(v*100)/100;
const ratios={'16:9':16/9,'4:3':4/3,'1:1':1,'3:4':3/4,'9:16':9/16};
const L=16/9,P=9/16,layoutRatios={onelandscape:[L],oneportrait:[P],twolandscape:[L,L],twoportrait:[P,P],mixed:[L,P],three:[4/3,4/3,4/3],four:[L,L,L,L],threeportrait:[P,P,P],fourportrait:[P,P,P,P]};
function cleanFrame(f){const w=Number(f?.w)||90,h=Number(f?.h)||50.63,k=Math.min(1,maxFrame.w/w,maxFrame.h/h),up=Math.max(1,minFrame/Math.min(w,h));return {w:mm(w*k*up),h:mm(h*k*up)}}
const cleanAt=a=>({x:clamp(Number(a?.x)||0,0,1),y:clamp(Number(a?.y)||0,0,1)});

/* ---------- placing frames ---------- */
function rowsWithin(list,limit){const rows=[];for(const f of list){const r=rows.at(-1);if(r&&r.w+frameGap+f.w<=limit+.01){r.items.push(f);r.w+=frameGap+f.w;r.h=Math.max(r.h,f.h+captionH)}else rows.push({items:[f],w:f.w,h:f.h+captionH})}return rows}
// Fewest rows, then the most even ones (2 + 2 instead of 3 + 1).
function bestRows(list,W){let rows=rowsWithin(list,W);const n=rows.length;for(let guard=0;guard<40;guard++){const next=rowsWithin(list,Math.max(...rows.map(r=>r.w))-.02);if(next.length!==n||next.some(r=>r.w>W+.01)||Math.max(...next.map(r=>r.w))>=Math.max(...rows.map(r=>r.w)))break;rows=next}return rows}
const rowsHeight=rows=>rows.reduce((h,r)=>h+r.h,0)+frameGap*(rows.length-1);
// frames: [{w,h,j}] -> sheets: [{items:[{j,x,y,w,h}],used}]
function packFrames(frames,kind){const A=areaOf(kind),sheets=[];let rest=frames;while(rest.length){let n=rest.length,rows;for(;n>1;n--){rows=bestRows(rest.slice(0,n),A.w);if(rowsHeight(rows)<=A.h+.01)break}if(n===1)rows=bestRows(rest.slice(0,1),A.w);let y=0;const items=[];for(const r of rows){let x=(A.w-r.w)/2;for(const f of r.items){items.push({...f,x:mm(x),y:mm(y)});x+=f.w+frameGap}y+=r.h+frameGap}sheets.push({items,used:y-frameGap});rest=rest.slice(n)}return sheets.length?sheets:[{items:[],used:0}]}
// One common frame height, as large as possible while everything stays on one sheet of each given paper.
function sizeFrames(list,kinds){const make=h=>list.map(r=>cleanFrame({w:h*r,h})),cap=Math.min(maxFrame.h,...list.map(r=>maxFrame.w/r));for(let h=cap;h>=30;h-=.5){const f=make(h);if(kinds.every(k=>packFrames(f,k).length===1))return f}return make(30)}
const defaultFrames=list=>sizeFrames(list,['a4p','a4l']);
function ensureFrames(p,kind){if(kind==='wide')return;const active=flowSlots(p).slice(0,slotCount(p));if(!isScene(p)&&active.some(j=>!p.photos[j].frame)){const made=defaultFrames(p.layout==='custom'?active.map(j=>{const f=p.photos[j].frame;return f?f.w/f.h:L}):layoutRatios[p.layout]);active.forEach((j,n)=>{p.photos[j].frame??=made[n]})}
 for(const j of freeSlots(p)){const ph=p.photos[j];ph.frame??=cleanFrame({w:90,h:50.63});ph.at??=cleanAt({x:.1,y:.1})}}
function freePos(ph,kind){const A=areaOf(kind),f=ph.frame,a=cleanAt(ph.at);return {...f,x:mm((A.w-f.w)*a.x),y:mm((A.h-f.h-captionH)*a.y)}}

/* ---------- sheets: what is shown, numbered and exported ---------- */
function pageParts(i,draft=d){const p=draft.pages[i];if(!isA4(draft))return [{items:activeSlots(p).map(j=>({j})),used:0}];const parts=isScene(p)?[sceneFrame(p,draft.paper)].map(f=>({items:[f],used:f.y+f.h})):packFrames(flowSlots(p).slice(0,slotCount(p)).map(j=>({...p.photos[j].frame,j})),draft.paper);parts[0].items.push(...freeSlots(p).map(j=>({j,...freePos(p.photos[j],draft.paper),free:true})));return parts}
const sheetList=(draft=d)=>allowedPages(draft).flatMap(i=>pageParts(i,draft).map((_,n)=>({i,part:n})));
const sheetAt=(i,n,list=sheetList())=>list.findIndex(s=>s.i===i&&s.part===n);
const partOf=(i,j)=>Math.max(0,pageParts(i).findIndex(s=>s.items.some(x=>x.j===j)));

/* ---------- changing a frame on purpose keeps what was visible ---------- */
// from / to: frame sizes in any one unit each. Everything visible before stays visible, centred on the same point.
function reframe(ph,from,to){const v=view(ph),a=photoRatio(ph);if(!ph.src||!a||!from?.w||!to?.w||Math.abs(from.w/from.h-to.w/to.h)<.001||v.zoom===1&&!v.x&&!v.y)return;
 const fitW=(f,fit)=>(fit==='cover'?Math.max:Math.min)(f.w,f.h*a),iw=fitW(from,v.fit)*v.zoom,ih=iw/a,span=(off,F,I)=>{const c=-off*F/100/I;return [Math.max(-.5,c-F/I/2),Math.min(.5,c+F/I/2)]},[x1,x2]=span(v.x,from.w,iw),[y1,y2]=span(v.y,from.h,ih);if(x2-x1<.01||y2-y1<.01)return;
 const zoom=clamp(Math.min(to.w/(x2-x1),to.h*a/(y2-y1))/fitW(to,'contain'),.5,6),nw=fitW(to,'contain')*zoom,nh=nw/a;ph.view={fit:'contain',zoom,x:-(x1+x2)/2*nw/to.w*100,y:-(y1+y2)/2*nh/to.h*100}}
// spec: {layout,frames?}. Photos keep their order; the ones that no longer have a frame stay in the draft.
function applyLayout(p,spec,kind=d.paper){const n=spec.layout==='custom'?spec.frames.length:layouts[spec.layout][1],flow=flowSlots(p);while(flow.length<n&&p.photos.length<maxPhotos){flow.push(p.photos.length);p.photos.push({...blankPhoto(),flow:true})}
 p.layout=spec.layout;if(spec.layout==='custom')p.count=n;else delete p.count;if(kind==='wide')return;const made=spec.frames||defaultFrames(layoutRatios[spec.layout]);made.forEach((f,k)=>{const ph=p.photos[flow[k]];if(!ph)return;reframe(ph,ph.frame,f);ph.frame={...f}})}
const newKey=()=>'extra-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
const blankPage=(title='',base='')=>({key:newKey(),...(base?{base}:{}),title,subtitle:'',notes:'',layout:'onelandscape',photos:Array.from({length:4},blankPhoto)});
const copyPage=p=>({...p,photos:p.photos.map(ph=>({...ph,marks:ph.marks.map(m=>({...m,...(m.length?{length:{...m.length}}:{})})),...(ph.view?{view:{...ph.view}}:{}),...(ph.box?{box:{...ph.box}}:{}),...(ph.frame?{frame:{...ph.frame}}:{}),...(ph.at?{at:{...ph.at}}:{}),...(ph.objects?{objects:copyObjects(ph.objects)}:{})}))});

/* ---------- small drawing of the sheets, for the layout dialog ---------- */
function sheetSvg(frames,kind){const {w,h}=papers[kind];return packFrames(frames.map((f,j)=>({...f,j})),kind).map(s=>'<svg class="sheet" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+papers[kind].name+' '+s.items.length+' กรอบ"><rect width="'+w+'" height="'+h+'" fill="#fff"/><rect width="'+w*.4+'" height="15" fill="#1f2022"/><rect x="'+side+'" y="21" width="'+w*.4+'" height="6" fill="#d3d3d8"/>'+s.items.map(f=>'<g transform="translate('+(side+f.x)+' '+(33+f.y)+')"><rect width="'+f.w+'" height="'+f.h+'" fill="#f6d5d9" stroke="#e60018" stroke-width="1.5"/><rect y="'+f.h+'" width="'+f.w+'" height="'+captionH+'" fill="#fff" stroke="#e60018" stroke-width="1"/><text x="'+f.w/2+'" y="'+(f.h/2+7)+'" font-size="20" text-anchor="middle" fill="#b40015">'+(f.j+1)+'</text></g>').join('')+'<rect x="'+side+'" y="'+(h-11)+'" width="'+(w-2*side)+'" height="1.2" fill="#b9b9bf"/></svg>').join('')}
