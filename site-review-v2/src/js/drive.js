'use strict';
// Google Drive backup. Nothing is sent until the person presses a Drive button.
// Scope drive.file: the app sees only files it created itself. Files go to "EVC Site Review V2 / <project>", apart from V1.
const LS_DRIVE='evc-site-drive-v1',DRIVE_SCOPE='https://www.googleapis.com/auth/drive.file',DRIVE_API='https://www.googleapis.com/drive/v3/files',DRIVE_UPLOAD='https://www.googleapis.com/upload/drive/v3/files',FOLDER='application/vnd.google-apps.folder';
const driveSettings=()=>{try{return JSON.parse(lsGet(LS_DRIVE)||'{}')||{}}catch{return {}}};
const saveDriveSettings=x=>lsSet(LS_DRIVE,JSON.stringify({...driveSettings(),...x}));
const validClientId=x=>/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(x||'');
const driveClientId=()=>[window.EVC_CONFIG?.googleClientId,driveSettings().clientId].find(validClientId)||'';
const driveAvailable=!inClaude&&(location.protocol==='https:'||location.hostname==='localhost');
let driveToken='',driveTokenUntil=0,gisReady=null,driveBusy=false;
function loadGoogle(){return gisReady||=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>{gisReady=null;s.remove();no(Error('เชื่อมต่อ Google ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่'))};document.head.append(s)})}
// The Google window must open from the tap itself, so the script is loaded when the sheet opens, not here.
async function getDriveToken(){if(driveToken&&Date.now()<driveTokenUntil)return driveToken;if(!window.google?.accounts?.oauth2)await loadGoogle();
 return new Promise((ok,no)=>{const client=google.accounts.oauth2.initTokenClient({client_id:driveClientId(),scope:DRIVE_SCOPE,
  callback:r=>{if(r.error||!r.access_token)return no(Error('Google ไม่อนุญาตการเข้าถึง'));if(!google.accounts.oauth2.hasGrantedAllScopes(r,DRIVE_SCOPE))return no(Error('ต้องติ๊กอนุญาตให้จัดการไฟล์ที่แอปนี้สร้าง'));driveToken=r.access_token;driveTokenUntil=Date.now()+(Number(r.expires_in)-60)*1000;ok(driveToken)},
  error_callback:e=>no(Error(e?.type==='popup_failed_to_open'?'เบราว์เซอร์บล็อกหน้าต่าง Google อนุญาตป๊อปอัปแล้วลองใหม่':'ยังไม่ได้ลงชื่อเข้าใช้ Google'))});client.requestAccessToken()})}
async function driveFetch(url,opt={}){let r;try{r=await fetch(url,{...opt,headers:{Authorization:'Bearer '+driveToken,...opt.headers}})}catch{throw Error('เชื่อมต่อ Google Drive ไม่ได้ ข้อมูลในเครื่องยังอยู่ครบ')}
 if(r.status===401){driveToken='';throw Error('การเข้าสู่ระบบ Google หมดอายุ กดอีกครั้ง')}
 if(!r.ok){let reason='';try{reason=(await r.json()).error?.errors?.[0]?.reason||''}catch{}throw Error(reason==='storageQuotaExceeded'?'พื้นที่ Google Drive เต็ม':'Google Drive ตอบกลับผิดพลาด ('+r.status+(reason?' '+reason:'')+')')}return r}
const driveQ=s=>String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
async function driveFind(q,fields='files(id,name,modifiedTime,version,webViewLink,appProperties)'){return (await (await driveFetch(DRIVE_API+'?'+new URLSearchParams({q:q+' and trashed=false',fields,orderBy:'modifiedTime desc',pageSize:'100'}))).json()).files||[]}
const driveJson=(url,method,body)=>driveFetch(url,{method,headers:{'Content-Type':'application/json; charset=UTF-8'},body:JSON.stringify(body)}).then(r=>r.json());
async function driveFolder(name,key,value,parent){const q="mimeType='"+FOLDER+"' and appProperties has { key='"+key+"' and value='"+driveQ(value)+"' }",found=(await driveFind(q))[0];if(found)return found.id;
 return (await driveJson(DRIVE_API+'?fields=id','POST',{name,mimeType:FOLDER,appProperties:{[key]:value},...(parent?{parents:[parent]}:{})})).id}
async function driveProjectFolder(id){return driveFolder(d.name||'ยังไม่ระบุชื่อ','evcProject',id,await driveFolder('EVC Site Review V2','evcRoot','2'))}
async function driveUpload(blob,meta,fileId){const start=await driveFetch(DRIVE_UPLOAD+(fileId?'/'+fileId:'')+'?uploadType=resumable&fields=id,version,modifiedTime,webViewLink',{method:fileId?'PATCH':'POST',headers:{'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':blob.type},body:JSON.stringify(meta)}),to=start.headers.get('Location');if(!to)throw Error('เริ่มอัปโหลดไม่สำเร็จ');
 return (await driveFetch(to,{method:'PUT',headers:{'Content-Type':blob.type},body:blob})).json()}
function driveStatus(text,link=''){const el=$('driveStatus');el.textContent=text;if(link.startsWith('https://')){const a=document.createElement('a');a.href=link;a.target='_blank';a.rel='noopener noreferrer';a.textContent='เปิดใน Drive';el.append(' ',a)}}
async function driveRun(work){if(driveBusy)return;driveBusy=true;for(const b of document.querySelectorAll('[data-drive]'))b.disabled=true;try{driveStatus('กำลังเชื่อมต่อ Google');await getDriveToken();await work()}catch(e){driveStatus(e.message);if(!$('driveDialog').open)toast(e.message)}finally{driveBusy=false;for(const b of document.querySelectorAll('[data-drive]'))b.disabled=false}}

async function saveDraftToDrive(){flushAll();driveStatus('กำลังเก็บในแฟ้มประวัติ');await archiveDraft();const id=d.localDraftId,blob=draftBlob();driveStatus('กำลังตรวจไฟล์เดิมใน Drive');
 let old=(await driveFind("appProperties has { key='evcDraft' and value='"+driveQ(id)+"' }"))[0];const known=driveSettings().versions?.[id];
 if(old&&String(old.version)!==String(known)){const v=await ask({title:'ไฟล์ใน Drive ใหม่กว่าหรือมาจากเครื่องอื่น',text:'แก้ล่าสุด '+new Date(old.modifiedTime).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short'}),fields:[{id:'how',label:'จะทำอย่างไร',options:[['copy','เก็บเป็นไฟล์ใหม่ (ไม่ทับของเดิม)'],['over','บันทึกทับไฟล์เดิม']]}],ok:'ทำต่อ'});if(!v){driveStatus('ยังไม่ได้บันทึกลง Drive');return}if(v.how!=='over')old=null}
 driveStatus('กำลังอัปโหลด '+(blob.size/1048576).toFixed(1)+' MB');const file=await driveUpload(blob,old?{name:draftFileName()}:{name:draftFileName(),mimeType:'application/json',parents:[await driveProjectFolder(id)],appProperties:{evcDraft:id,evcKind:'draft'}},old?.id);
 // The upload itself can raise the version again, so the stored value is read back.
 let version=file.version;try{version=(await (await driveFetch(DRIVE_API+'/'+file.id+'?fields=version')).json()).version}catch{}
 saveDriveSettings({versions:{...driveSettings().versions,[id]:version}});driveStatus('บันทึกลง Drive แล้ว '+clock(),file.webViewLink||'')}
async function savePdfToDrive(file){if(!d.localDraftId)await archiveDraft();const id=d.localDraftId;driveStatus('กำลังอัปโหลด PDF');const old=(await driveFind("name='"+driveQ(file.name)+"' and appProperties has { key='evcPdf' and value='"+driveQ(id)+"' }"))[0];
 const done=await driveUpload(file,old?{name:file.name}:{name:file.name,mimeType:'application/pdf',parents:[await driveProjectFolder(id)],appProperties:{evcPdf:id}},old?.id);driveStatus('บันทึก PDF ลง Drive แล้ว',done.webViewLink||'');$('pdfState').textContent='บันทึก PDF ลง Google Drive แล้ว'}
async function listDriveDrafts(){driveStatus('กำลังอ่านรายการ');const files=await driveFind("appProperties has { key='evcKind' and value='draft' }"),box=$('driveList');box.replaceChildren();driveStatus(files.length?'แตะไฟล์เพื่อเปิด':'ยังไม่มีไฟล์ที่แอปนี้เก็บไว้ใน Drive');
 for(const f of files){const b=document.createElement('button'),n=document.createElement('b'),s=document.createElement('span');b.type='button';b.dataset.drive='';n.textContent=f.name.replace(/^Brief – | – Site Review\.json$/g,'');s.textContent='แก้ล่าสุด '+new Date(f.modifiedTime).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short'});b.append(n,s);
  b.onclick=()=>driveRun(async()=>{driveStatus('กำลังดาวน์โหลด');const text=await (await driveFetch(DRIVE_API+'/'+f.id+'?alt=media')).text();let next;try{next=normalize(JSON.parse(text))}catch{throw Error('ไฟล์นี้อ่านไม่ได้ ร่างเดิมยังอยู่')}
   if(hasCurrent())await archiveDraft();const id=next.localDraftId;openDraft(next);if(id)saveDriveSettings({versions:{...driveSettings().versions,[id]:f.version}});$('driveDialog').close();toast('เปิดร่างจาก Google Drive แล้ว')});box.append(b)}}
function drawDrive(){const ready=driveAvailable&&Boolean(driveClientId());$('driveReady').hidden=!ready;$('driveSetup').hidden=ready;$('driveIdForm').hidden=!driveAvailable;$('driveWhy').textContent=!driveAvailable?'การบันทึกลง Drive โดยตรงใช้ได้เมื่อเปิดผ่านเว็บไซต์ (https) เท่านั้น':'ต้องใส่ Google Client ID ของบริษัทหนึ่งครั้งก่อน ระหว่างนี้ใช้เมนูแชร์แล้วเลือก Drive ได้';$('driveOrigin').textContent=location.origin;if(ready)loadGoogle().catch(e=>driveStatus(e.message))}
$('driveSync').onclick=()=>{$('driveList').replaceChildren();driveStatus('');$('driveDialog').showModal();drawDrive()};
$('driveClose').onclick=()=>$('driveDialog').close();
$('driveSave').onclick=()=>driveRun(saveDraftToDrive);$('driveLoad').onclick=()=>driveRun(listDriveDrafts);$('driveShare').onclick=shareDraftJSON;
$('driveIdSave').onclick=()=>{const v=$('driveId').value.trim();if(!validClientId(v)){driveStatus('รูปแบบไม่ถูกต้อง ต้องลงท้ายด้วย .apps.googleusercontent.com');return}saveDriveSettings({clientId:v});driveStatus('');drawDrive()};
$('pdfDrive').onclick=()=>driveRun(()=>savePdfToDrive(exportJob.file));
