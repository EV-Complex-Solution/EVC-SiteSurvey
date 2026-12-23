'use strict';
// Everything that depends on where the page runs: toast, in-app dialogs, file saving, printing.
const inClaude=Boolean(window.claude?.use)||/(^|\.)claude(usercontent)?\.(ai|com)$/.test(location.hostname);
let claudeDownloads=null;
if(window.claude?.use)window.claude.use('downloads').then(x=>{claudeDownloads=x}).catch(()=>{});

let toastTimer=0;
function toast(text){const t=$('toast'),host=[...document.querySelectorAll('dialog[open]')].at(-1)||document.body;if(t.parentElement!==host)host.append(t);t.textContent=text;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true},3300)}

async function fileOut(name,blob){
 if(inClaude){
  if(!claudeDownloads){toast('พรีวิวนี้ดาวน์โหลดไฟล์ไม่ได้');return false}
  try{await claudeDownloads.save({filename:name,data:blob});return true}
  catch(e){if(e?.code!=='declined')toast('บันทึกไฟล์ในพรีวิวนี้ไม่สำเร็จ');return false}
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);return true;
}
function canShareFile(file){try{return !inClaude&&Boolean(navigator.share&&navigator.canShare?.({files:[file]}))}catch{return false}}
async function shareOrSave(file,title){
 if(canShareFile(file)){try{await navigator.share({files:[file],title});return 'shared'}catch(e){if(e?.name==='AbortError')return 'cancelled'}}
 return await fileOut(file.name,file)?'saved':'failed';
}

// Promise-based replacement for alert / confirm / prompt. Resolves null on cancel, otherwise the field values.
// fields: {id,label,type,value,placeholder,options}; check(values) returns an error message or ''.
let askDone=null;
function ask({title,text='',fields=[],ok='ตกลง',cancel='ยกเลิก',danger=false,check}){
 askDone?.(null);
 $('askTitle').textContent=title;$('askText').textContent=text;$('askText').hidden=!text;$('askError').textContent='';$('askOk').textContent=ok;$('askCancel').textContent=cancel;
 const box=$('askFields');box.replaceChildren();const inputs={};
 for(const f of fields){const label=document.createElement('label'),name=document.createElement('span');label.className='field';name.textContent=f.label;let el;
  if(f.options){el=document.createElement('select');for(const [v,l] of f.options)el.add(new Option(l,v))}else{el=document.createElement('input');el.type='text';if(f.mode)el.inputMode=f.mode;el.maxLength=f.max||100;el.autocomplete='off'}
  el.id='ask_'+f.id;if(f.value!==undefined||!f.options)el.value=f.value??'';if(f.placeholder)el.placeholder=f.placeholder;label.append(name,el);box.append(label);inputs[f.id]=el}
 return new Promise(resolve=>{
  const dialog=$('askDialog');
  const finish=v=>{if(askDone!==finish)return;askDone=null;if(dialog.open)dialog.close();resolve(v)};askDone=finish;
  $('askForm').onsubmit=e=>{e.preventDefault();const values=Object.fromEntries(Object.entries(inputs).map(([k,el])=>[k,el.value]));const error=check?.(values);if(error){$('askError').textContent=error;return}finish(values)};
  $('askForm').oninput=()=>{$('askError').textContent=''};
  $('askCancel').onclick=()=>finish(null);dialog.onclose=()=>{if(!dialog.open)finish(null)};
  dialog.showModal();(danger?$('askCancel'):fields.length?Object.values(inputs)[0]:$('askOk')).focus();
 });
}
const confirmAsk=async o=>(await ask(o))!==null;
// Some preview frames block native form submission, so the submit event is raised by script (Enter also arrives here as a click).
document.addEventListener('click',e=>{const b=e.target.closest?.('button[type=submit]');if(b?.form){e.preventDefault();b.form.dispatchEvent(new Event('submit',{cancelable:true}))}});
