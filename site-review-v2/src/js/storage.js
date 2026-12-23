'use strict';
// Browser storage of V2. It has its own database and keys, so nothing here can change a V1 draft on the same website.
//   IndexedDB evc-site-review-studio-v2 / drafts: 'current', 'current-at', 'project-shelf', 'project-<id>', 'current-unreadable'
//   localStorage: evc-review-v2, evc-review-v2-at, evc-site-ui-v2, evc-survey-author-v2, evc-site-ai-profiles-v2
// V1 (evc-site-review-studio, evc-review-v1) is only ever read, to copy drafts over.
const LS_DRAFT='evc-review-v2',LS_AT='evc-review-v2-at',LS_UI='evc-site-ui-v2',LS_LIMIT=2400000,V1_DB='evc-site-review-studio',V1_DRAFT='evc-review-v1';
const openDb=(name,create)=>new Promise(resolve=>{try{const q=indexedDB.open(name,1);let made=false;q.onupgradeneeded=()=>{if(create)q.result.createObjectStore('drafts');else{made=true;q.transaction.abort()}};q.onsuccess=()=>resolve(q.result);q.onerror=e=>{if(made)e.preventDefault();resolve(null)};q.onblocked=()=>resolve(null);setTimeout(()=>resolve(null),4000)}catch{resolve(null)}});
const dbPromise=openDb('evc-site-review-studio-v2',true);
function txLoad(db,key){return new Promise((resolve,reject)=>{const req=db.transaction('drafts','readonly').objectStore('drafts').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function txPut(db,entries){return new Promise((res,rej)=>{const tx=db.transaction('drafts','readwrite'),store=tx.objectStore('drafts');for(const [k,v] of entries)store.put(v,k);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error)})}
function lsGet(k){try{return localStorage.getItem(k)}catch{return null}}
function lsSet(k,v){try{localStorage.setItem(k,v);return true}catch{return false}}
function lsDel(k){try{localStorage.removeItem(k)}catch{}}
const ui={shrink:true,paper:'a4l'};try{Object.assign(ui,JSON.parse(lsGet(LS_UI)||'{}'))}catch{}
const saveUi=()=>lsSet(LS_UI,JSON.stringify(ui));

function saveState(text,bad=false){$('storageStatus').textContent=text;$('storageStatus').classList.toggle('bad',bad)}
const clock=()=>new Date().toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit'});
const draftWeight=x=>x.pages.reduce((n,p)=>n+p.photos.reduce((m,ph)=>m+ph.src.length,0),0)+['card','phonePhoto','lineQR'].reduce((n,k)=>n+String(x.intake?.[k]||'').length,0);

let persistTimer=0;
function persistSoon(){revision++;saveState('กำลังบันทึก');clearTimeout(persistTimer);persistTimer=setTimeout(persist,350)}
function flushPersist(){if(persistTimer)persist()}
function persist(){
 clearTimeout(persistTimer);persistTimer=0;const mine=++revision,at=Date.now(),draft=d;let local=false;
 // localStorage is a second copy for small drafts. A copy that no longer fits is removed so it can never be older than IndexedDB.
 if(draftWeight(draft)<LS_LIMIT)local=lsSet(LS_DRAFT,JSON.stringify(draft));
 if(local)lsSet(LS_AT,String(at));else{lsDel(LS_DRAFT);lsDel(LS_AT)}
 const done=ok=>{if(mine!==revision)return;if(ok)saveState('บันทึกในเครื่องแล้ว '+clock());else{saveState('บันทึกไม่สำเร็จ',true);toast('พื้นที่บันทึกเต็ม กรุณาดาวน์โหลดไฟล์ร่าง JSON')}};
 if(dbReady){writeCurrent(dbReady,draft,at).then(()=>done(true),()=>done(local));return}
 const copy=structuredClone(draft);dbPromise.then(db=>db?writeCurrent(db,copy,at).then(()=>done(true),()=>done(local)):done(local));
}
let dbReady=null;dbPromise.then(db=>{dbReady=db});
function writeCurrent(db,draft,at){try{return txPut(db,[['current',draft],['current-at',at]])}catch(e){return Promise.reject(e)}}

// Newest valid copy wins; IndexedDB wins ties.
async function loadCurrent(){
 const candidates=[];const db=await dbPromise;
 if(db)try{const raw=await txLoad(db,'current');if(raw)candidates.push({raw,at:Number(await txLoad(db,'current-at'))||0})}catch{}
 const text=lsGet(LS_DRAFT);if(text)try{candidates.push({raw:JSON.parse(text),at:Number(lsGet(LS_AT))||0})}catch{}
 candidates.sort((a,b)=>b.at-a.at);
 for(const c of candidates)try{return normalize(structuredClone(c.raw))}catch{if(db)try{await txPut(db,[['current-unreadable',c.raw]])}catch{}}
 return null;
}

// Copies V1 drafts into the V2 shelf. A draft already copied in the same state is skipped, so edits made in V2 are never replaced.
async function copyFromV1(){const old=await openDb(V1_DB,false),db=await dbPromise,found=[];if(!db)return {items:[],current:null};
 try{if(old)for(const e of await txLoad(old,'project-shelf')||[]){const raw=await txLoad(old,'project-'+e.id);if(raw)found.push({raw,id:'v1-'+e.id+'-'+(e.updated||0),name:e.name,date:e.date,updated:e.updated})}
  let current=old?await txLoad(old,'current'):null,at=old?Number(await txLoad(old,'current-at'))||0:0;const text=lsGet(V1_DRAFT);if(text)try{const c=JSON.parse(text),t=Number(lsGet(V1_DRAFT+'-at'))||0;if(!current||t>at){current=c;at=t}}catch{}
  if(current)found.unshift({raw:current,id:'v1-now-'+at,name:current.name||'ร่างล่าสุดจาก V1',date:current.date||'',updated:at,now:true})
 }finally{old?.close()}
 const shelf=await txLoad(db,'project-shelf')||[],items=[];let current=null;for(const f of found){try{const draft=normalize(structuredClone(f.raw));draft.localDraftId=f.id;if(f.now)current=draft;if(shelf.some(e=>e.id===f.id))continue;await txPut(db,[['project-'+f.id,draft]]);items.push({id:f.id,name:f.name||'ยังไม่ระบุชื่อ',date:f.date||'',updated:f.updated||Date.now()})}catch{}}
 if(items.length)await txPut(db,[['project-shelf',[...items,...shelf]]]);return {items,current}}

function flushAll(){flushIntake();flushPersist()}
window.addEventListener('pagehide',()=>flushAll());
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushAll()});

let archiveChain=Promise.resolve();
function archiveDraft(){flushIntake();const previous=d;
 const job=archiveChain.catch(()=>{}).then(async()=>{const db=await dbPromise;if(!db)throw Error('local storage unavailable');
  const id=previous.localDraftId||globalThis.crypto?.randomUUID?.()||'draft-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  const item={id,name:previous.name||'ยังไม่ระบุชื่อ',date:previous.date||'',updated:Date.now()},record={...previous,localDraftId:id};
  const list=await txLoad(db,'project-shelf')||[];await txPut(db,[['project-'+id,record],['project-shelf',[item,...list.filter(e=>e.id!==id)]]]);
  previous.localDraftId=id;if(previous===d)persist();return item});
 archiveChain=job;return job}
const hasCurrent=()=>Boolean(d.name||d.thai||Object.values(intake()).some(v=>v!==''&&v!=null&&v!==false&&!(Array.isArray(v)&&!v.length))||d.pages.some(p=>p.notes||p.title||p.photos.some(x=>x.src)));
const draftFileName=()=>'Brief – '+(d.name||'Untitled').replace(/[\\/:*?"<>|]+/g,'-')+' – Site Review.json';
const draftBlob=()=>new Blob([JSON.stringify(d)],{type:'application/json'});
async function exportCurrent(){flushAll();if(await fileOut(draftFileName(),draftBlob()))toast('ส่งออกไฟล์ร่าง JSON แล้ว')}
async function shareDraftJSON(){flushAll();const r=await shareOrSave(new File([draftBlob()],draftFileName(),{type:'application/json'}),'EVC Site Review · ไฟล์ร่าง JSON');if(r==='shared')toast('ส่งไฟล์ร่างไปยังเมนูแชร์แล้ว');else if(r==='saved')toast('ดาวน์โหลด JSON แล้ว เลือกอัปโหลดใน Google Drive')}
function openDraft(next){d=next;resetUndo();selectedMark=-1;start=null;clearPhotoCache();fields();switchPage(0);persist()}
async function importDraft(file){let next;try{next=normalize(JSON.parse(await file.text()))}catch{toast('ไฟล์ร่างไม่ถูกต้อง ร่างเดิมยังอยู่');return}
 try{if(hasCurrent())await archiveDraft()}catch{if(!await confirmAsk({title:'เก็บร่างปัจจุบันไม่สำเร็จ',text:'ถ้าเปิดไฟล์นี้ ร่างที่กำลังทำอยู่จะถูกแทนที่',ok:'เปิดแทนที่',danger:true}))return}
 openDraft(next);toast('เปิดไฟล์ร่างแล้ว')}
async function drawShelf(){const panel=$('draftRows');panel.replaceChildren();try{const db=await dbPromise;if(!db)throw Error();const rows=await txLoad(db,'project-shelf')||[];if(!rows.length){panel.textContent='ยังไม่มีโครงการที่เก็บไว้';return}
 for(const e of rows){const b=document.createElement('button'),name=document.createElement('b'),info=document.createElement('span');b.type='button';name.textContent=e.name;
  info.textContent=[e.date?'สำรวจ '+e.date:'',e.updated?'บันทึก '+new Date(e.updated).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short'}):'',d.localDraftId===e.id?'กำลังเปิดอยู่':''].filter(Boolean).join(' · ');b.append(name,info);
  b.onclick=async()=>{if(d.localDraftId===e.id){$('shelfDialog').close();return}try{if(hasCurrent())await archiveDraft();openDraft(normalize(await txLoad(db,'project-'+e.id)));$('shelfDialog').close();toast('เปิด '+e.name+' แล้ว')}catch{toast('เปิดร่างไม่ได้ ร่างปัจจุบันยังอยู่')}};panel.append(b)}}
 catch{panel.textContent='ที่เก็บร่างในเบราว์เซอร์ไม่พร้อม ใช้เปิดและส่งออกไฟล์ร่างแทน'}}
