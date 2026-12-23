'use strict';
// The 16:9 page. Markup matches V20; only the image URLs (blob instead of repeated data URI) and the marker viewBox differ.
let letterheadUrl='';
const photoCache=new Map();
function dataToBlob(data){const m=/^data:([^;,]+);base64,(.*)$/s.exec(data);if(!m)return null;const bin=atob(m[2]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Blob([u],{type:m[1]})}
function photoUrl(src){let u=photoCache.get(src);if(!u){try{u=URL.createObjectURL(dataToBlob(src))}catch{u=src}photoCache.set(src,u)}return u}
function clearPhotoCache(){for(const u of photoCache.values())if(u.startsWith('blob:'))URL.revokeObjectURL(u);photoCache.clear()}
function setupLetterhead(){const src=$('letterheadAsset').getAttribute('src');letterheadUrl=src.startsWith('data:')?URL.createObjectURL(dataToBlob(src)):$('letterheadAsset').src}

function paintMarks(svg,ph,ratio){const b=markBox(ratio);svg.setAttribute('viewBox','0 0 '+b.w+' '+b.h);svg.innerHTML=marks(ph.marks,ratio)}
function syncIntrinsic(im){const l=im.closest('.photo-layer'),card=im.closest('.photo');if(!l||!im.naturalWidth||!im.naturalHeight)return;const ratio=im.naturalWidth/im.naturalHeight;l.style.setProperty('--photo-ratio',ratio);
 const ph=d.pages[card?.dataset.page]?.photos[card.dataset.slot],svg=l.querySelector('svg.overlay');if(ph&&svg&&!photoRatio(ph))paintMarks(svg,ph,ratio)}
function hydratePhotos(root){return [...root.querySelectorAll('.photo-layer img')].map(im=>{if(im.complete)syncIntrinsic(im);else im.addEventListener('load',()=>syncIntrinsic(im),{once:true});return im})}
async function photosReady(root){const ims=hydratePhotos(root);if(root.querySelector('.after-doc,.form-doc'))await Promise.race([Promise.allSettled([300,400,500].map(w=>document.fonts.load(w+" 15px 'EVC Prompt'",'กA'))),new Promise(ok=>setTimeout(ok,4000))]);await Promise.race([Promise.allSettled([...root.querySelectorAll('img')].map(im=>im.decode())),new Promise(ok=>setTimeout(ok,8000))]);ims.forEach(syncIntrinsic)}
function photoLayers(ph,alt){const inImage=ph.markSpace==='image',ratio=inImage?photoRatio(ph):0,b=markBox(ratio);
 const overlay='<svg class="overlay'+(inImage?'':' legacy-overlay')+'" viewBox="0 0 '+b.w+' '+b.h+'" preserveAspectRatio="none"'+(inImage?'':' style="'+legacyView(ph)+'"')+'>'+marks(ph.marks,ratio)+'</svg>';
 return '<div class="photo-layer" data-fit="'+view(ph).fit+'" style="'+styleView(ph)+'"><img src="'+esc(photoUrl(ph.src))+'" alt="'+esc(alt)+'" draggable="false">'+(inImage?overlay:'')+'</div>'+(inImage?'':overlay)}
function slide(i,interactive=false){
 const q=d.pages[i],f=cleanFooter(d.footer),edit=interactive?' data-footer-edit="true" role="button" tabindex="0"':'';
 return '<article class="slide"><div class="slidehead"><img class="letterhead" src="'+esc(letterheadUrl)+'" alt="EVC หัวกระดาษบริษัท"><div class="header-title"><b>BRIEF · SITE REVIEW</b><span>'+esc(d.name||'[ชื่อโครงการ]')+'</span></div></div><div class="slidetitle"'+(interactive?' data-title-edit':'')+'>'+esc(safeTitle(i))+'</div><div class="slidesub"'+(interactive?' data-title-edit':'')+'>'+esc(safeSubtitle(i))+'</div><div class="photos l-'+q.layout+'">'+activeSlots(q).map(j=>{const ph=q.photos[j],on=interactive&&j===slot;
  return '<div class="framecard '+(j>=4?'freeframe ':'')+(on?'selected-frame':'')+'" data-frame="'+j+'" style="'+frameStyle(ph,j)+'"><div class="photo '+(on?'selected':'')+'" data-page="'+i+'" data-slot="'+j+'">'+(ph.src?photoLayers(ph,ph.title||frameLabel(i,j)):'<div class="placeholder"><b>＋</b>'+esc(frameLabel(i,j))+'</div>')+'</div><div class="image-caption"><b>'+esc(ph.title||frameLabel(i,j))+'</b><span>'+esc(ph.caption||'')+'</span></div>'+(on&&j>=4&&stageMode()==='frame'?'<i class="fh" data-resize></i>':'')+'</div>'}).join('')
 +'</div><div class="note">'+esc(q.notes||'')+'</div><div class="slidefoot"><span class="warning"'+edit+'>'+esc(f.notice)+'</span><span class="footer-meta"'+edit+'>'+esc(footerMeta(f,d.date,d.author,d.status))+'</span><span class="contact">www.evcomplexsolution.com · '+(allowedPages(d).indexOf(i)+1)+'/'+allowedPages(d).length+'</span></div></article>'}
// Last page also carries the survey summary and the total of measured cable segments.
const plainSlide=slide;
slide=function(i,...args){const markup=plainSlide(i,...args);if(i!==allowedPages(d).at(-1))return markup;const items=[['อาคาร',readField('buildings')],['ยูนิต',readField('units')],['ที่จอด',readField('parking')],['EV',readField('evs')],['งานถัดไป',readField('nextAction')]].filter(x=>x[1]),sums=measuredSummary(d);
 const details=sums.rows.length||sums.proposed?'<p class="brief-intake">ช่วงที่วัดได้รวม '+esc(sums.total.toFixed(2))+' ม. · รอวัด '+sums.missing+' ช่วง · แนวเสนอไม่นับรวม '+sums.proposed+' ช่วง<br>'+sums.rows.map(esc).join(' · ')+'</p>':allowedPages(d).includes(4)?'<p class="brief-intake">ยังไม่มีบันทึกช่วงเดินสายที่วัดจริง</p>':'';
 const addition=(items.length?'<p class="brief-intake">'+items.map(([l,v])=>esc(l+': '+v.slice(0,115))).join(' · ')+'</p>':'')+details;return markup.replace(/(<div class="note"[^>]*>)/,(_,open)=>open+addition)};
