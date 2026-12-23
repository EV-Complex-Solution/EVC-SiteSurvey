'use strict';
// App shell: footer dialog, review, menus, full-screen viewer, viewport handling and start-up.
/* ---------- footer ---------- */
function loadFooterForm(f,date,author){let ns=$('noticePreset'),ss=$('footerStatus');ns.value=!f.notice?'__hidden':[...ns.options].some(o=>o.value===f.notice&&o.value!=='__custom')?f.notice:'__custom';$('noticeCustom').value=ns.value==='__custom'?f.notice:'';ss.value=[...ss.options].some(o=>o.value===f.statusMode)?f.statusMode:'__custom';$('statusCustom').value=ss.value==='__custom'?(f.statusMode==='__custom'?f.statusCustom:f.statusMode):'';$('footerDate').value=date;$('footerDateStyle').value=f.dateStyle;$('footerAuthor').value=author;$('footerMetaMode').value=f.metaMode;$('metaCustom').value=f.metaCustom;$('showFooterDate').checked=f.showDate;$('showFooterAuthor').checked=f.showAuthor;$('showFooterStatus').checked=f.showStatus;updateFooterPreview()}
function readFooterForm(){let notice=$('noticePreset').value;return cleanFooter({notice:notice==='__hidden'?'':notice==='__custom'?$('noticeCustom').value:notice,dateStyle:$('footerDateStyle').value,statusMode:$('footerStatus').value,statusCustom:$('statusCustom').value,metaMode:$('footerMetaMode').value,metaCustom:$('metaCustom').value,showDate:$('showFooterDate').checked,showAuthor:$('showFooterAuthor').checked,showStatus:$('showFooterStatus').checked})}
function updateFooterPreview(){let f=readFooterForm();$('noticeCustomField').hidden=$('noticePreset').value!=='__custom';$('statusCustomField').hidden=$('footerStatus').value!=='__custom';$('metaCustomField').hidden=f.metaMode!=='custom';$('footerChecks').hidden=f.metaMode!=='auto';$('noticePreview').textContent=f.notice;$('noticePreview').hidden=!f.notice;$('metaPreview').textContent=footerMeta(f,$('footerDate').value,$('footerAuthor').value,d.status)}
function openFooter(){loadFooterForm(cleanFooter(d.footer),d.date,d.author);$('footerDialog').showModal()}
$('editFooter').onclick=openFooter;$('footerDialog').addEventListener('input',updateFooterPreview);$('footerDialog').addEventListener('change',updateFooterPreview);$('cancelFooter').onclick=()=>$('footerDialog').close();$('resetFooter').onclick=()=>loadFooterForm(defaultFooter(),d.date,d.author);$('saveFooter').onclick=()=>{d.footer=readFooterForm();d.date=$('footerDate').value;d.author=$('footerAuthor').value;rememberAuthor(d.author);fields();persist();render();$('footerDialog').close();toast('บันทึกท้ายกระดาษทุกหน้าแล้ว')};
/* ---------- completeness ---------- */
function issues(){let list=[];if(!d.name.trim())list.push('ยังไม่ได้ระบุชื่อโครงการ');if(!d.date)list.push('ยังไม่ได้ระบุวันที่สำรวจ');allowedPages(d).forEach(i=>{const p=d.pages[i];let missing=activePhotos(p).filter(ph=>!ph.src).length;if(missing)list.push(safeTitle(i)+': ขาดภาพ '+missing+' กรอบ');if(typeIdx(i)===7&&!p.notes.trim())list.push('Site Summary: ยังไม่มีข้อสรุป')});return list}
$('review').onclick=()=>{const list=issues();$('reviewList').innerHTML=list.length?'<p>รายการที่ต้องตรวจสอบ ('+list.length+')</p><ul>'+list.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p>กรอกข้อมูลและภาพครบตามแม่แบบแล้ว พร้อมส่งให้วิศวกรตรวจสอบ</p>';$('ready').disabled=!!list.length;$('dlg').showModal()};
$('close').onclick=()=>$('dlg').close();$('ready').onclick=()=>{d.status='FOR ENGINEERING REVIEW';persist();render();$('dlg').close()};

/* ---------- menus ---------- */
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>$(b.dataset.act).click();
$('openCustomer').onclick=()=>showIntake(true);
$('intakeJump').onclick=e=>{const b=e.target.closest('[data-jump]');if(!b)return;const t=$(b.dataset.jump);for(let p=t.closest('details');p;p=p.parentElement.closest('details'))p.open=true;const head=t.previousElementSibling?.tagName==='H3'?t.previousElementSibling:t.id==='surveyResults'||t.id==='documentTools'?t:t.closest('details');const box=$('intakeDialog');box.scrollTop+=head.getBoundingClientRect().top-box.querySelector('.intake-head').getBoundingClientRect().bottom-4};
const archiveNow=async()=>{try{await archiveDraft();toast('เก็บโครงการในแฟ้มประวัติแล้ว');if($('shelfDialog').open)drawShelf()}catch{if(await confirmAsk({title:'บันทึกในเครื่องไม่สำเร็จ',text:'ดาวน์โหลดไฟล์ร่าง JSON สำรองแทนได้',ok:'ดาวน์โหลด JSON'}))exportCurrent()}};
$('save').onclick=$('saveLocalPack').onclick=$('archiveCurrent').onclick=archiveNow;
$('savePackJSON').onclick=$('backupDraft').onclick=exportCurrent;$('sharePackJSON').onclick=$('shareCurrentDrive').onclick=$('shareDraft').onclick=shareDraftJSON;
$('fromV1').onclick=async()=>{const r=await copyFromV1().catch(()=>({items:[]}));toast(r.items.length?'คัดลอกจาก V1 แล้ว '+r.items.length+' โครงการ ข้อมูลใน V1 ไม่เปลี่ยน':'ไม่มีร่างใหม่จาก V1 ในเบราว์เซอร์นี้');drawShelf()};
$('draftShelf').onclick=()=>{$('shelfDialog').showModal();drawShelf()};$('closeShelf').onclick=()=>$('shelfDialog').close();
$('open').onclick=()=>{if($('shelfDialog').open)$('shelfDialog').close();$('draftFile').click()};
$('draftFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)await importDraft(f)};
$('new').onclick=async()=>{const v=await ask({title:'เริ่มโครงการใหม่?',text:'ร่างปัจจุบันจะเก็บในแฟ้มประวัติก่อน',fields:[{id:'paper',label:'กระดาษของ Brief (สลับภายหลังได้)',options:[['a4p','A4 แนวตั้ง 210 × 297 มม.'],['a4l','A4 แนวนอน 297 × 210 มม.'],['wide','16:9 แบบเดิม']],value:ui.paper}],ok:'เริ่มใหม่'});if(!v)return;ui.paper=v.paper;saveUi();try{if(hasCurrent())await archiveDraft();const n=fresh();n.date='';openDraft(n);showIntake()}catch{toast('เก็บร่างไม่สำเร็จ กรุณาส่งออกไฟล์ร่างก่อนเริ่มโครงการใหม่')}};
$('share').onclick=async()=>{const url=location.protocol==='https:'&&!inClaude?location.origin+location.pathname:'https://evc-site-review-studio.kratther.chatgpt.site/';if(navigator.share&&!inClaude)try{await navigator.share({title:'EVC Site Review Studio',url});return}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(url);toast('คัดลอกลิงก์แล้ว')}catch{ask({title:'ลิงก์เว็บไซต์',fields:[{id:'url',label:'คัดลอกลิงก์นี้',value:url,max:300}],ok:'ปิด'})}};
if(inClaude)$('downloadHtml').hidden=true;else if(location.protocol==='file:')$('downloadHtml').href=location.href;
$('shrinkPhotos').checked=ui.shrink;$('shrinkPhotos').onchange=()=>{ui.shrink=$('shrinkPhotos').checked;saveUi()};
for(const dialog of document.querySelectorAll('dialog.modal'))dialog.addEventListener('click',e=>{if(e.target!==dialog||dialog.id==='askDialog'||dialog.id==='footerDialog')return;const r=dialog.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)dialog.close()});

/* ---------- full-screen viewer: turns the page sideways on a portrait phone ---------- */
let viewerSheet=0;
function drawViewer(){const W=innerWidth,H=innerHeight,ratio=paperOf().w/paperOf().h,turn=H>W&&ratio>1,long=turn?H:W,short=turn?W:H,w=Math.min(long-56,short*ratio),box=$('viewerBox'),all=sheetList(),pos=viewerSheet;box.style.cssText='width:'+long+'px;height:'+short+'px;transform:translate(-50%,-50%)'+(turn?' rotate(90deg)':'');$('viewerSlide').style.width=w+'px';$('viewerSlide').innerHTML=slide(all[pos].i,false,all[pos].part);hydratePhotos($('viewerSlide'));$('viewerNo').textContent=(pos+1)+'/'+all.length;$('viewerPrev').disabled=pos<=0;$('viewerNext').disabled=pos>=all.length-1}
const stepViewer=n=>{if(sheetList()[viewerSheet+n]){viewerSheet+=n;drawViewer()}};
$('openViewer').onclick=()=>{viewerSheet=Math.max(0,sheetAt(idx,part));$('viewer').showModal();drawViewer();$('viewerClose').focus()};$('viewerClose').onclick=()=>$('viewer').close();$('viewer').addEventListener('close',()=>{$('viewerSlide').replaceChildren();const s=sheetList()[viewerSheet];if(s&&(s.i!==idx||s.part!==part))switchPage(s.i,s.part)});
$('viewerPrev').onclick=()=>stepViewer(-1);$('viewerNext').onclick=()=>stepViewer(1);
document.addEventListener('keydown',e=>{if(!$('viewer').open)return;if(e.key==='ArrowLeft')stepViewer(-1);if(e.key==='ArrowRight')stepViewer(1)});

/* ---------- viewport and mobile keyboard ---------- */
const wide=matchMedia('(min-width:1180px) and (min-height:521px)');
function placePages(){(wide.matches?$('sidebar'):$('pageListHome')).append($('pageList'));if(!stacked()&&document.body.classList.contains('panel-closed'))setPanel(true);renderPagesSoon()}
wide.addEventListener('change',placePages);
const typingIn=el=>el?.matches?.('textarea,input:not([type=checkbox]):not([type=range]):not([type=file])');
let fullHeight=innerHeight;
function fitViewport(){const vv=window.visualViewport;if(!vv||vv.scale>1.01)return;const typingNow=typingIn(document.activeElement);if(!typingNow)fullHeight=Math.max(vv.height,innerHeight);const open=typingNow&&stacked()&&vv.height<fullHeight*.78;
 const css=document.documentElement.style,was=css.getPropertyValue('--vh');css.setProperty('--vh',vv.height+'px');css.setProperty('--vt',vv.offsetTop+'px');css.setProperty('--kb',Math.max(0,innerHeight-vv.height-vv.offsetTop)+'px');document.body.classList.toggle('kb',open);if(open&&was!==vv.height+'px')document.activeElement.scrollIntoView({block:'center'})}
for(const t of ['resize','scroll'])window.visualViewport?.addEventListener(t,fitViewport);window.addEventListener('orientationchange',()=>{fullHeight=0;setTimeout(fitViewport,300)});
document.addEventListener('focusout',()=>setTimeout(fitViewport,80));
window.addEventListener('resize',()=>{if($('viewer').open)drawViewer();if(!stacked()&&document.body.classList.contains('panel-closed'))setPanel(true)});

/* ---------- installable, works offline (own website only) ---------- */
if(!inClaude&&location.protocol==='https:'&&window.EVC_CONFIG?.pwa){for(const [rel,href] of [['manifest','manifest.webmanifest'],['icon','icon-192.png'],['apple-touch-icon','icon-180.png']]){const l=document.createElement('link');l.rel=rel;l.href=href;document.head.append(l)}navigator.serviceWorker?.register('sw.js').catch(()=>{})}

/* ---------- start ---------- */
(async()=>{setupLetterhead();let saved=await loadCurrent(),copied=false;if(!saved&&!lsGet('evc-v1-copied-v2')){const r=await copyFromV1().catch(()=>null);if(r?.current){saved=r.current;copied=true}if(r)lsSet('evc-v1-copied-v2','1')}d=saved||fresh();resetUndo();fields();placePages();setTab('photo');fitViewport();if(copied)persist();saveState(copied?'คัดลอกร่างจาก V1 แล้ว':saved?'เปิดร่างล่าสุดแล้ว':'ร่างใหม่ บันทึกในเครื่องอัตโนมัติ');document.body.classList.add('ready')})();
