import {createScene} from './scene.js'
const $=s=>document.querySelector(s), album=window.ALBUM||[]
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
let notice
function tell(text){
 $('#toast').textContent=text;$('#toast').style.opacity=1
 clearTimeout(notice);notice=setTimeout(()=>$('#toast').style.opacity=0,3000)
}
let scene,index=0,lastTap=null,fly=0,flight=null,slide=null,dragX=0,entered=false,fadeTimer=null
let cueTimer=null,cueDelay=null,activeCue=null,hasOpenedGift=false,hasExpandedTree=false
const cueGiftEl=$('#cue-gift'), cueTreeEl=$('#cue-tree')
function hideCues(){
 clearTimeout(cueTimer);clearTimeout(cueDelay);cueTimer=cueDelay=null
 activeCue=null
 cueGiftEl.classList.remove('show'); cueGiftEl.setAttribute('aria-hidden','true')
 cueTreeEl.classList.remove('show'); cueTreeEl.setAttribute('aria-hidden','true')
}
function positionSpatialCue(){
 if(!scene||!activeCue||control.mode!=='compact')return
 const a=scene.cueAnchor?.(activeCue)
 if(!a)return
 const portrait=innerHeight>innerWidth
 if(activeCue==='gift'){
  const isRight=a.side==='right'
  cueGiftEl.classList.toggle('side-right',isRight)
  cueGiftEl.classList.toggle('below-gift',portrait)
  const w=cueGiftEl.offsetWidth||116, h=cueGiftEl.offsetHeight||68
  let rawX, rawY
  if(portrait){
   // Sit cleanly in the calm open snow below the front gift boxes & above the dock (zero overlap with ribbons or boxes!)
   rawX=clamp(a.x-w*.5, 16, innerWidth-w-16)
   rawY=clamp(a.y+28, innerHeight*.68, innerHeight-h-104)
  }else{
   rawX=isRight?(a.x+28):(a.x-w-28)
   rawY=a.y-h-12
  }
  const x=clamp(rawX,14,innerWidth-w-14)
  const y=clamp(rawY,96,innerHeight-h-102)
  cueGiftEl.style.transform=`translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`
 }else if(activeCue==='tree'){
  const w=cueTreeEl.offsetWidth||188, h=cueTreeEl.offsetHeight||44
  const rawX=portrait?(a.x-10):(a.x+10)
  const rawY=a.y-h*.5
  const x=clamp(rawX,16,innerWidth-w-14)
  const y=clamp(rawY,portrait?150:108,innerHeight*.48)
  cueTreeEl.style.transform=`translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`
 }
}
function showGiftCue(){
 if(control.mode!=='compact'||hasOpenedGift)return
 hideCues()
 activeCue='gift'
 scene?.teaseGiftBox?.(true)
 positionSpatialCue()
 cueGiftEl.classList.add('show'); cueGiftEl.setAttribute('aria-hidden','false')
}
function showTreeCue(){
 // Strictly unlocked ONLY AFTER the user has clicked at least one gift box; stays gently visible until user expands the tree!
 if(control.mode!=='compact'||!hasOpenedGift||hasExpandedTree)return
 hideCues()
 activeCue='tree'
 positionSpatialCue()
 cueTreeEl.classList.add('show'); cueTreeEl.setAttribute('aria-hidden','false')
 scene?.triggerCardHint?.()
 const btn=$('#expand')
 btn.classList.remove('cue-sheen');void btn.offsetWidth;btn.classList.add('cue-sheen')
}
const control={
 mode:'compact',galaxy:false,drag:false,speed:0,yaw:0,tilt:0,zoom:1,hiddenCard:-1,
 frame:animate,error:tell,sound:(kind,param)=>effect(kind,param),
 onReady:()=>{
  if(album.length)setTimeout(()=>warm(0),1200)
  if(control.mode==='compact'&&!hasOpenedGift){
   cueDelay=setTimeout(showGiftCue,420)
  }else if(control.mode==='compact'&&hasOpenedGift&&!hasExpandedTree){
   cueDelay=setTimeout(showTreeCue,420)
  }
 }
}
const count=()=>$('#count').textContent=album.length+' memor'+(album.length===1?'y':'ies')
const detail=$('#detail'),viewer=$('#viewer'),stage=$('#stage')
function mode(name){
 document.body.dataset.mode=control.mode=name
 $('#badge').textContent=name+' mode'
 $('#dock').inert=name==='greeting'||name==='memory'
 $('#viewer').setAttribute('aria-hidden',name!=='memory')
 $('#greeting').setAttribute('aria-hidden',name!=='greeting')
 $('#expand span').textContent=control.galaxy?'聚拢圣树':'绽放星河'
 $('#expand use').setAttribute('href',control.galaxy?'#tree':'#orbit')
 lastTap=null;control.speed=0;control.drag=false
}
function toggle(){
 control.galaxy=!control.galaxy
 if(control.galaxy){hasExpandedTree=true;hideCues()}
 effect(control.galaxy?'open':'close')
 mode(control.galaxy?'galaxy':'compact')
 if(!control.galaxy&&!hasOpenedGift){
  clearTimeout(cueDelay)
  cueDelay=setTimeout(showGiftCue,850)
 }
}
$('#expand').onclick=toggle
// Keep a three-photo decoding window with multi-source CDN racing & instant thumbnail preview (never hangs on "…"!)
const nearby=new Map()
const wrap=i=>(i%album.length+album.length)%album.length
let requested=0,revision=0
const APP_IS_LOCAL=/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)||location.protocol==='file:'
const APP_PHOTO_MIRRORS=[
 'https://fastly.jsdelivr.net/gh/whitelisaxnsag9325-alt/fengbao-christmas@main/docs/',
 'https://gcore.jsdelivr.net/gh/whitelisaxnsag9325-alt/fengbao-christmas@main/docs/',
 'https://jsd.onmicrosoft.cn/gh/whitelisaxnsag9325-alt/fengbao-christmas@main/docs/'
]
function loadImgOne(url,alt,timeoutMs=7500){
 return new Promise((resolve,reject)=>{
  const img=new Image()
  img.alt=alt;img.draggable=false;img.decoding='async'
  let done=false
  const finish=(ok)=>{
   if(done)return
   done=true;clearTimeout(timer);img.onload=img.onerror=null
   if(ok&&img.naturalWidth>0)resolve(img)
   else reject(new Error('load failed'))
  }
  const timer=setTimeout(()=>finish(false),timeoutMs)
  img.onload=()=>{
   if(img.decode)img.decode().then(()=>finish(true),()=>finish(img.naturalWidth>0))
   else finish(true)
  }
  img.onerror=()=>finish(false)
  img.src=url
 })
}
async function loadPhotoWithMirrors(relSrc,alt,timeoutMs=8000){
 if(APP_IS_LOCAL)return loadImgOne(relSrc,alt,timeoutMs)
 const clean=relSrc.replace(/^\.\//,'')
 const t1=[
  loadImgOne(relSrc,alt,timeoutMs),
  loadImgOne(APP_PHOTO_MIRRORS[0]+clean,alt,timeoutMs)
 ]
 let fbTimer=null
 const fb=new Promise((resolve,reject)=>{
  fbTimer=setTimeout(()=>{
   Promise.any([
    loadImgOne(APP_PHOTO_MIRRORS[1]+clean,alt,timeoutMs),
    loadImgOne(APP_PHOTO_MIRRORS[2]+clean,alt,timeoutMs)
   ]).then(resolve,reject)
  },1800)
 })
 try{
  return await Promise.race([
   Promise.any([...t1,fb]),
   new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),timeoutMs+2500))
  ])
 }finally{
  clearTimeout(fbTimer)
 }
}
function preparePhoto(i){
 if(nearby.has(i))return nearby.get(i)
 const ready=loadPhotoWithMirrors(album[i].src,album[i].title,8500).catch(()=>{nearby.delete(i);return null})
 nearby.set(i,ready);return ready
}
function clonePreviewImg(srcImg,alt){
 const el=new Image()
 el.alt=alt;el.draggable=false;el.src=srcImg.src
 return el
}
function warm(i){
 const keep=[i,wrap(i+1),wrap(i-1)]
 for(const key of nearby.keys())if(!keep.includes(key))nearby.delete(key)
 keep.forEach(preparePhoto)
}
// Winter Blue-Hour Heartstopper hand-drawn SVG doodles (warm gold, blush apricot, ice blue, sage mint)
const HS_THEMES={
 hearts:{
  pill:'#f9d5ccba', ink:'#ee9e90',
  left:'<svg class="hs-side" style="--hs-delay:.16s" viewBox="0 0 36 36"><path d="M18 30C9 23.5 4.5 18 5.2 12.2 5.9 7.4 10.6 5.6 14.5 7.8c1.7 1 2.8 2.6 3.5 4.1.7-1.5 1.8-3.1 3.5-4.1 3.9-2.2 8.6-.4 9.3 4.4.7 5.8-3.8 11.3-12.8 17.8Z" fill="#f5a79c" stroke="#4a372c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M11 12.5c.8-1.4 2-2.2 3.3-2.1" fill="none" stroke="#fff8ee" stroke-width="1.8" stroke-linecap="round"/></svg>',
  right:'<svg class="hs-side" style="--hs-delay:.24s" viewBox="0 0 36 36"><path d="M18 4l2.7 9.8L30 16.5l-9.3 2.7L18 29l-2.7-9.8L6 16.5l9.3-2.7Z" fill="#f5ca6d" stroke="#4a372c" stroke-width="1.8" stroke-linejoin="round"/><circle cx="29" cy="8" r="2.2" fill="#8ecaf6" stroke="#4a372c" stroke-width="1.3"/></svg>',
  underline:'M10 9 Q68 3 130 8 T250 7',
  corners:[
   {pos:'tl',delay:'.10s',dur:'4.5s',rot:'-10deg',fx:'10px',fy:'12px',dx:'-3px',dy:'-5px',svg:'<svg viewBox="0 0 64 64"><path d="M15 47C12 31 21 15 39 10c2 15-4 32-24 37Z" fill="#f5a79c" stroke="#4a372c" stroke-width="2.1" stroke-linejoin="round"/><path d="M16 46C22 34 29 24 38 12M23 33l7 1M28 24l6 1" fill="none" stroke="#4a372c" stroke-width="1.6" stroke-linecap="round"/><path d="M48 24l1.9 6.2 6.1 1.9-6.1 1.9-1.9 6.2-1.9-6.2-6.1-1.9 6.1-1.9Z" fill="#f5ca6d" stroke="#4a372c" stroke-width="1.5" stroke-linejoin="round"/></svg>'},
   {pos:'tr',delay:'.20s',dur:'4.9s',rot:'12deg',fx:'-10px',fy:'12px',dx:'4px',dy:'-4px',svg:'<svg viewBox="0 0 64 64"><path d="M35 45c-9-6-13.5-11.5-12.5-17.2.8-4.5 5.4-6.2 9.1-3.9 1.6 1 2.7 2.4 3.4 3.8.7-1.4 1.8-2.8 3.4-3.8 3.7-2.3 8.3-.6 9.1 3.9 1 5.7-3.5 11.2-12.5 17.2Z" fill="#f5a79c" stroke="#4a372c" stroke-width="2" stroke-linejoin="round"/><path d="M16 17c-4-2-4-8 1-9 4-1 7 3 4 7M12 30l5-2M51 12l2 5 5 1.5-5 1.5-2 5-1.5-5-5-1.5 5-1.5Z" fill="#8ecaf6" stroke="#4a372c" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'},
   {pos:'br',delay:'.28s',dur:'4.2s',rot:'-6deg',fx:'-8px',fy:'-8px',dx:'3px',dy:'-4px',svg:'<svg viewBox="0 0 56 56"><path d="M12 39C14 25 25 14 42 13c-1 14-12 26-30 26Z" fill="#8fd5ba" stroke="#4a372c" stroke-width="2" stroke-linejoin="round"/><path d="M13 38c9-9 18-16 28-24" fill="none" stroke="#4a372c" stroke-width="1.5" stroke-linecap="round"/><circle cx="15" cy="18" r="3" fill="#f5ca6d" stroke="#4a372c" stroke-width="1.4"/></svg>'}
  ]
 },
 leaves:{
  pill:'#cbe8fcb8', ink:'#82bee8',
  left:'<svg class="hs-side" style="--hs-delay:.16s" viewBox="0 0 36 36"><path d="M8 28C8 16 16 8 29 7c0 12-8 21-21 21Z" fill="#f5ca6d" stroke="#4a372c" stroke-width="1.9" stroke-linejoin="round"/><path d="M9 27c6-6 12-12 19-19" fill="none" stroke="#4a372c" stroke-width="1.5" stroke-linecap="round"/></svg>',
  right:'<svg class="hs-side" style="--hs-delay:.24s" viewBox="0 0 36 36"><path d="M28 28C28 16 20 8 7 7c0 12 8 21 21 21Z" fill="#8ecaf6" stroke="#4a372c" stroke-width="1.9" stroke-linejoin="round"/><path d="M27 27C21 21 15 15 8 8" fill="none" stroke="#4a372c" stroke-width="1.5" stroke-linecap="round"/></svg>',
  underline:'M12 8 C64 14 128 2 184 9 C216 12 238 6 248 7',
  corners:[
   {pos:'tl',delay:'.10s',dur:'4.8s',rot:'-8deg',fx:'12px',fy:'10px',dx:'-4px',dy:'-5px',svg:'<svg viewBox="0 0 64 64"><path d="M12 45C10 29 20 14 40 10c1 16-8 31-28 35Z" fill="#f5ca6d" stroke="#4a372c" stroke-width="2.1" stroke-linejoin="round"/><path d="M13 44c8-11 16-22 26-33M21 31l8 1M27 22l7 1" fill="none" stroke="#4a372c" stroke-width="1.5" stroke-linecap="round"/><path d="M40 44C42 35 48 29 58 29c-1 9-8 15-18 15Z" fill="#8fd5ba" stroke="#4a372c" stroke-width="1.8" stroke-linejoin="round"/></svg>'},
   {pos:'tr',delay:'.22s',dur:'4.4s',rot:'14deg',fx:'-10px',fy:'12px',dx:'3px',dy:'-6px',svg:'<svg viewBox="0 0 64 64"><path d="M50 44C51 28 41 15 22 12c-1 15 8 29 28 32Z" fill="#8ecaf6" stroke="#4a372c" stroke-width="2.1" stroke-linejoin="round"/><path d="M49 43C41 32 33 22 23 13" fill="none" stroke="#4a372c" stroke-width="1.5" stroke-linecap="round"/><path d="M15 34l1.7 5.2 5.3 1.7-5.3 1.7-1.7 5.2-1.7-5.2-5.3-1.7 5.3-1.7Z" fill="#f5a79c" stroke="#4a372c" stroke-width="1.4" stroke-linejoin="round"/></svg>'},
   {pos:'bl',delay:'.30s',dur:'5.0s',rot:'-12deg',fx:'10px',fy:'-8px',dx:'-3px',dy:'-4px',svg:'<svg viewBox="0 0 56 56"><path d="M14 40c5-12 16-21 30-22-4 13-14 23-30 22Z" fill="#f5a79c" stroke="#4a372c" stroke-width="1.9" stroke-linejoin="round"/><path d="M15 39c8-8 17-15 28-20" fill="none" stroke="#4a372c" stroke-width="1.4" stroke-linecap="round"/><path d="M13 18c4-5 11-5 14 0" fill="none" stroke="#f5ca6d" stroke-width="2.2" stroke-linecap="round"/></svg>'}
  ]
 },
 sparks:{
  pill:'#fae4a6c2', ink:'#e8b85a',
  left:'<svg class="hs-side" style="--hs-delay:.15s" viewBox="0 0 36 36"><path d="M18 4l3 10.5L31 18l-10 3.5L18 32l-3-10.5L5 18l10-3.5Z" fill="#f5ca6d" stroke="#4a372c" stroke-width="1.9" stroke-linejoin="round"/></svg>',
  right:'<svg class="hs-side" style="--hs-delay:.23s" viewBox="0 0 36 36"><path d="M15 7l2.2 7.5L24.5 17l-7.3 2.5L15 27l-2.2-7.5L5.5 17l7.3-2.5Z" fill="#8ecaf6" stroke="#4a372c" stroke-width="1.8" stroke-linejoin="round"/><path d="M27 7l1.2 4 4 1.2-4 1.2-1.2 4-1.2-4-4-1.2 4-1.2Z" fill="#f5a79c" stroke="#4a372c" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  underline:'M14 9 Q82 4 132 9 T246 7',
  corners:[
   {pos:'tl',delay:'.10s',dur:'4.3s',rot:'-6deg',fx:'10px',fy:'12px',dx:'-3px',dy:'-5px',svg:'<svg viewBox="0 0 64 64"><path d="M28 8l4 15 15 4-15 4-4 15-4-15-15-4 15-4Z" fill="#f5ca6d" stroke="#4a372c" stroke-width="2" stroke-linejoin="round"/><path d="M49 41l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#8ecaf6" stroke="#4a372c" stroke-width="1.5" stroke-linejoin="round"/><path d="M13 14l4 4M45 14l-4 4" fill="none" stroke="#f5a79c" stroke-width="2.2" stroke-linecap="round"/></svg>'},
   {pos:'tr',delay:'.20s',dur:'4.7s',rot:'10deg',fx:'-10px',fy:'10px',dx:'4px',dy:'-5px',svg:'<svg viewBox="0 0 64 64"><path d="M16 44C15 29 25 16 44 13c1 14-9 28-28 31Z" fill="#8fd5ba" stroke="#4a372c" stroke-width="2" stroke-linejoin="round"/><path d="M17 43c8-10 17-20 26-29" fill="none" stroke="#4a372c" stroke-width="1.5" stroke-linecap="round"/><path d="M48 33l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#f5ca6d" stroke="#4a372c" stroke-width="1.5" stroke-linejoin="round"/></svg>'},
   {pos:'br',delay:'.28s',dur:'4.5s',rot:'8deg',fx:'-8px',fy:'-10px',dx:'3px',dy:'-4px',svg:'<svg viewBox="0 0 56 56"><path d="M28 11l3 11 11 3-11 3-3 11-3-11-11-3 11-3Z" fill="#8ecaf6" stroke="#4a372c" stroke-width="1.8" stroke-linejoin="round"/><circle cx="15" cy="39" r="3.2" fill="#f5a79c" stroke="#4a372c" stroke-width="1.4"/><circle cx="43" cy="14" r="2.6" fill="#f5ca6d" stroke="#4a372c" stroke-width="1.4"/></svg>'}
  ]
 },
 doodles:{
  pill:'#cbeedfb8', ink:'#7fc6a9',
  left:'<svg class="hs-side" style="--hs-delay:.15s" viewBox="0 0 36 36"><path d="M10 27C9 16 17 8 28 8c0 11-7 19-18 19Z" fill="#8fd5ba" stroke="#4a372c" stroke-width="1.9" stroke-linejoin="round"/><path d="M11 26c5-6 11-12 16-17" fill="none" stroke="#4a372c" stroke-width="1.5" stroke-linecap="round"/></svg>',
  right:'<svg class="hs-side" style="--hs-delay:.23s" viewBox="0 0 36 36"><path d="M18 29c-7.5-5.5-11.2-10-10.5-14.8.6-3.9 4.5-5.3 7.7-3.4 1.4.8 2.3 2.1 2.8 3.3.5-1.2 1.4-2.5 2.8-3.3 3.2-1.9 7.1-.5 7.7 3.4.7 4.8-3 9.3-10.5 14.8Z" fill="#f5a79c" stroke="#4a372c" stroke-width="1.9" stroke-linejoin="round"/></svg>',
  underline:'M10 8 Q50 13 92 7 T174 8 T248 7',
  corners:[
   {pos:'tl',delay:'.10s',dur:'4.6s',rot:'-10deg',fx:'10px',fy:'10px',dx:'-3px',dy:'-5px',svg:'<svg viewBox="0 0 64 64"><path d="M14 44C12 29 22 15 41 11c1 15-8 29-27 33Z" fill="#8fd5ba" stroke="#4a372c" stroke-width="2" stroke-linejoin="round"/><path d="M15 43c8-10 16-21 25-31" fill="none" stroke="#4a372c" stroke-width="1.5" stroke-linecap="round"/><path d="M48 39c-5-3.8-7.6-7-7.1-10.3.4-2.8 3.1-3.8 5.4-2.4.9.6 1.5 1.4 1.7 2.2.2-.8.8-1.6 1.7-2.2 2.3-1.4 5-.4 5.4 2.4.5 3.3-2.1 6.5-7.1 10.3Z" fill="#f5a79c" stroke="#4a372c" stroke-width="1.6" stroke-linejoin="round"/></svg>'},
   {pos:'tr',delay:'.20s',dur:'4.8s',rot:'11deg',fx:'-10px',fy:'12px',dx:'4px',dy:'-5px',svg:'<svg viewBox="0 0 64 64"><path d="M29 10l3.5 13 13 3.5-13 3.5-3.5 13-3.5-13-13-3.5 13-3.5Z" fill="#f5ca6d" stroke="#4a372c" stroke-width="1.9" stroke-linejoin="round"/><path d="M44 47c4-8 11-11 16-10-2 8-8 12-16 10Z" fill="#8ecaf6" stroke="#4a372c" stroke-width="1.7" stroke-linejoin="round"/></svg>'},
   {pos:'bl',delay:'.28s',dur:'4.4s',rot:'-8deg',fx:'8px',fy:'-8px',dx:'-3px',dy:'-4px',svg:'<svg viewBox="0 0 56 56"><path d="M12 31c4-7 11-9 17-3 5 5 11 4 16-3" fill="none" stroke="#8ecaf6" stroke-width="2.6" stroke-linecap="round"/><path d="M19 16l1.8 5.2 5.2 1.8-5.2 1.8-1.8 5.2-1.8-5.2-5.2-1.8 5.2-1.8Z" fill="#f5ca6d" stroke="#4a372c" stroke-width="1.5" stroke-linejoin="round"/></svg>'}
  ]
 }
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}
function renderHeartstopperCaption(item){
 const theme=HS_THEMES[item.doodle]||HS_THEMES.leaves
 detail.style.setProperty('--hs-pill',theme.pill)
 detail.style.setProperty('--hs-ink',theme.ink)
 // Quiet, static date header above the photo; lively Heartstopper illustrated phrase below
 $('#photo-date').textContent=item.date||''
 $('#caption').innerHTML=`<div class="hs-line">${theme.left}<span class="hs-text"><span class="hs-phrase">${escapeHtml(item.title)}</span></span>${theme.right}</div><svg class="hs-underline" viewBox="0 0 260 14" preserveAspectRatio="none" aria-hidden="true"><path d="${theme.underline}"/></svg>`
 detail.querySelector('.hs-corners').innerHTML=theme.corners.map(c=>`<div class="hs-doodle ${c.pos}" style="--hs-delay:${c.delay};--hs-dur:${c.dur};--hs-rot:${c.rot};--hs-fx:${c.fx};--hs-fy:${c.fy};--hs-dx:${c.dx};--hs-dy:${c.dy}">${c.svg}</div>`).join('')
 detail.classList.remove('hs-active')
 void detail.offsetWidth
 detail.classList.add('hs-active')
}
function applyPolaroidView(next,img,dir,animateIn=true){
 index=next;control.hiddenCard=index
 const item=album[index],aspect=item.w/item.h
 const pad=Math.min(innerWidth*.034,innerHeight*.022,22)
 const maxImgW=Math.min(innerWidth*.82,530)-pad*2
 const maxImgH=Math.min(innerHeight*.58,520)
 let imgW=maxImgW, imgH=imgW/aspect
 if(imgH>maxImgH){imgH=maxImgH;imgW=imgH*aspect}
 const minCardW=Math.min(innerWidth*.76,300)
 detail.style.width=Math.round(Math.max(minCardW,imgW+pad*2))+'px'
 img.style.width=Math.round(imgW)+'px'
 img.style.height=Math.round(imgH)+'px'
 img.style.margin='0 auto'
 detail.querySelector('.photo-frame img').replaceWith(img)
 if(animateIn){
  renderHeartstopperCaption(item)
  $('#page').textContent=(index+1)+' / '+album.length
  detail.hidden=false
  if(dir){
   fly=1;flight=null;slide={offset:dir*Math.min(innerWidth*.22,135),k:1}
   effect('page')
  }else{fly=0;flight='in';slide=null}
  dragX=0;animate(0)
 }
}
async function showPage(i,dir=0){
 const token=++revision
 requested=wrap(i)
 const next=requested
 warm(next)
 const fullPromise=preparePhoto(next)

 // Instant preview: if full photo isn't already in memory within 120ms, pop the Polaroid immediately with cached/fast thumbnail!
 let showedPreview=false
 const cachedThumb=window.__thumbCache?.[next]
 const fastFull=await Promise.race([fullPromise, new Promise(r=>setTimeout(()=>r('wait'), cachedThumb?90:240))])
 if(token!==revision||control.mode!=='memory'||flight==='out')return
 if(fastFull&&fastFull!=='wait'){
  applyPolaroidView(next,fastFull,dir,true)
  return
 }
 if(cachedThumb){
  applyPolaroidView(next,clonePreviewImg(cachedThumb,album[next].title),dir,true)
  showedPreview=true
 }else{
  const thumbSrc=album[next].src.replace('/photos/','/photos/thumbs/')
  const quickThumb=await loadPhotoWithMirrors(thumbSrc,album[next].title,4500).catch(()=>null)
  if(token!==revision||control.mode!=='memory'||flight==='out')return
  if(quickThumb){
   if(!window.__thumbCache)window.__thumbCache={}
   window.__thumbCache[next]=quickThumb
   applyPolaroidView(next,clonePreviewImg(quickThumb,album[next].title),dir,true)
   showedPreview=true
  }
 }
 // Silently upgrade to full 1200px HD photo as soon as it finishes downloading
 const fullImg=await fullPromise
 if(token!==revision||control.mode!=='memory'||flight==='out')return
 if(fullImg){
  applyPolaroidView(next,fullImg,dir,!showedPreview)
 }else if(!showedPreview){
  requested=index;tell('照片加载较慢，请轻触重试');if(detail.hidden)close()
 }
}
function openMemory(i){
 if(!album.length||!scene)return
 hasExpandedTree=true;hideCues()
 detail.hidden=true;$('#page').textContent='…'
 mode('memory');flight=null;slide=null;dragX=0
 showPage(i)
}
function openGift(i){
 if(!scene)return
 const res=scene.openGiftBox(i)
 if(!res)return
 const firstGift=!hasOpenedGift
 hasOpenedGift=true
 if(activeCue==='gift')hideCues()
 effect(res.kind==='peek'?'peek':'gift')
 if(firstGift&&!hasExpandedTree){
  clearTimeout(cueDelay)
  cueDelay=setTimeout(showTreeCue,1250)
 }
}
function petCat(catRef){
 if(!scene||!scene.petCat(catRef))return
 effect('pet')
}
function close(){
 if(control.mode==='memory'){
  if(flight==='out')return
  revision++;swipe=null;dragX=0;slide=null
  if(!detail.hidden){flight='out';return}
 }
 if(control.mode==='greeting'){
  const firstEntry=!entered
  entered=true
  if(firstEntry){
   // Gently start BGM at whisper volume during the 2 snow-taps, then swell smoothly when the spiral takes flight
   activate('whisper')
  }else if(enabled){
   activate(false)
  }
  control.galaxy=false
  scene?.startIntro(true)
  mode('compact')
  return
 }
 if(control.mode==='memory'){
  control.hiddenCard=-1;mode(control.galaxy?'galaxy':'compact')
 }
}
function step(dir){
 if(control.mode!=='memory'||flight==='out'||!album.length)return
 dragX=0;showPage(requested+dir,dir)
}

function animate(dt){
 positionSpatialCue()
 if(control.mode!=='memory'||detail.hidden)return
 if(flight){
  const target=flight==='in'?1:0
  fly+=(target-fly)*(1-Math.exp(-dt*10.5))
  if(Math.abs(fly-target)<.005){
   fly=target;flight=null
   if(!fly){detail.hidden=true;control.hiddenCard=-1;mode(control.galaxy?'galaxy':'compact');return}
  }
 }
 const o=scene.origin(index),f=1-fly
 if(slide){
  slide.k*=Math.exp(-dt*12.5);if(slide.k<.002)slide=null
 }
 const shift=slide?slide.offset*slide.k:dragX
 const scale=fly+f*o.w/detail.offsetWidth
 detail.style.transform='translate(-50%,-50%) translate3d('+(o.x*f+shift)+'px,'+(o.y+innerHeight*.01)*f+'px,0) rotate('+(o.r*f+shift*.00029)+'rad) scale('+scale+')'
 detail.style.opacity=control.galaxy?1:clamp(fly*1.65,0,1)
}
$('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);$('#exit').onclick=close
let swipe=null
viewer.onpointerdown=e=>{
 if(e.target.closest('button,nav')||swipe)return
 swipe={id:e.pointerId,start:e.clientX,y:e.clientY,blank:e.target===viewer};viewer.setPointerCapture(e.pointerId)
}
viewer.onpointermove=e=>{
 if(swipe&&e.pointerId===swipe.id)dragX=(e.clientX-swipe.start)*.78
}
viewer.onpointerup=e=>{
 if(!swipe||e.pointerId!==swipe.id)return
 const dx=e.clientX-swipe.start,dy=e.clientY-swipe.y
 if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy))step(dx>0?-1:1)
 else if(swipe.blank&&Math.hypot(dx,dy)<10)close()
 else slide={offset:dragX,k:1}
 dragX=0;swipe=null
}
viewer.onpointercancel=()=>{swipe=null;dragX=0}
// Pointer capture keeps drag and pinch continuous across the edge of the canvas.
const fingers=new Map()
const distance=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
let moved=false,pinch=1,startZoom=1
stage.onpointerdown=e=>{
 if(e.button!==0||!scene)return
 const x=e.clientX,y=e.clientY
 stage.setPointerCapture(e.pointerId)
 fingers.set(e.pointerId,{x,y,sx:x,sy:y,t:e.timeStamp})
 control.drag=true;control.speed=0;moved=fingers.size>1
 if(moved){pinch=Math.max(1,distance());startZoom=control.zoom;lastTap=null}
}
stage.onpointermove=e=>{
 const p=fingers.get(e.pointerId);if(!p)return
 const x=e.clientX,y=e.clientY,dx=x-p.x,dy=y-p.y
 if(Math.hypot(x-p.sx,y-p.sy)>6)moved=true
 if(fingers.size===1&&moved){
  const delta=dx*5.1/Math.min(innerWidth,innerHeight)
  control.yaw+=delta
  control.tilt=clamp(control.tilt+dy*.002,-.23,.23)
  control.speed=control.speed*.52+clamp(delta*1000/Math.max(8,e.timeStamp-p.t),-4.5,4.5)*.48
 }
 Object.assign(p,{x,y,t:e.timeStamp})
 if(fingers.size===2)control.zoom=clamp(startZoom*pinch/Math.max(1,distance()),.69,1.48)
}
function release(e){
 const p=fingers.get(e.pointerId);if(!p)return
 fingers.delete(e.pointerId)
 if(fingers.size)return
 control.drag=false
 if(e.timeStamp-p.t>85)control.speed=0
 if(e.type!=='pointerup'||moved||Math.hypot(e.clientX-p.sx,e.clientY-p.sy)>8)return
 const selected=scene.hit(p.x,p.y)
 if(selected?.type==='pet'){petCat(selected.cat);return}
 if(selected?.type==='card'){openMemory(selected.index);return}
 if(selected?.type==='gift'){openGift(selected.index);return}
 if(lastTap&&e.timeStamp-lastTap.t<335&&Math.hypot(p.x-lastTap.x,p.y-lastTap.y)<36)toggle()
 else lastTap={x:p.x,y:p.y,t:e.timeStamp}
}
stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=release
stage.addEventListener('wheel',e=>{
 e.preventDefault();control.zoom=clamp(control.zoom*Math.exp(clamp(e.deltaY,-160,160)*.00115),.69,1.48)
},{passive:false})
document.addEventListener('touchmove',e=>{e.preventDefault()},{passive:false})
document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')close()
 if(e.key==='ArrowLeft')step(-1)
 if(e.key==='ArrowRight')step(1)
})
// Six hand-drawn gilded postcards, centered around the message.
const motifs=[
 '<path d="M50 25 34 50h8L26 72h12L20 93h60L62 72h12L58 50h8Z"/><path d="M50 93v12M35 60q20 8 30 3M30 81q25 7 39 0"/><path fill="currentColor" d="m50 16 2 6 7 1-6 4 2 7-5-4-6 4 2-7-5-4 7-1Z"/>',
 '<path d="M50 18v18M41 44V34h18v10"/><circle cx="50" cy="69" r="28"/><path d="M23 63q26 14 54 0M23 75q26 14 54 0M34 47q-12 30 9 47M64 45q15 25-7 50"/>',
 '<path d="M23 57h54v39H23zM18 48h64v13H18zM45 48h10v48H45zM50 48Q18 18 24 42q0 6 26 6 32 0 26-15-7-11-26 15Z"/>',
 '<g transform="translate(50 64)">'+Array.from({length:6},(_,i)=>'<path transform="rotate('+i*60+')" d="M0 0V-36M-9-29 0-20 9-29M-8-17 0-10 8-17M0-31l-3-5 3-5 3 5Z"/>').join('')+'</g>',
 '<path d="M24 85q12-10 10-30 0-18 16-18t16 18q-2 20 10 30ZM42 86a8 8 0 0 0 16 0M30 77h40M50 37Q21 16 28 36q3 8 22 1 25 6 21-10-6-6-21 10Z"/>',
 '<path d="M21 65 50 36l29 29M28 59v33h44V59M40 92V70h20v22M60 46V31h8v23M61 23q-8-6 1-10M16 94q30-4 68 0"/><circle cx="50" cy="56" r="5"/>'
]
function layoutStamps(){
 const small=innerHeight>innerWidth
 const x=small?[19,50,81,19,50,81]:[15,10,15,85,90,85],y=small?[20,21.5,19,79,77.5,79]:[21,48,75,21,48,75]
 $('#postcards').innerHTML=motifs.map((icon,i)=>`<div class="stamp" style="--x:${x[i]}%;--y:${y[i]}%;--r:${[-13,9,-7,12,-8,11][i]}deg;--d:-${i}s;--arrival:${.18+Math.abs(i-2.5)*.16}s"><svg viewBox="0 0 100 126" fill="none" stroke="currentColor" stroke-width="1.5" style="color:#f4d58e"><rect x="1" y="1" width="98" height="124" rx="4" fill="${['#112247','#5b1e31','#1a315e'][i%3]}"/><rect x="6" y="6" width="88" height="114" rx="2" stroke-width=".7"/><path d="M6 17q11 0 11-11M83 6q0 11 11 11M6 109q11 0 11 11M94 109q-11 0-11 11"/>${icon}<path d="M16 32h6m-3-3v6M75 101h6m-3-3v6M73 23h8m-4-4v8M17 80h4m-2-2v4"/><text x="50" y="114" text-anchor="middle" font-family="Caveat" font-size="11" stroke="none" fill="currentColor">${['Christmas','Joy','For you','Winter','Wishes','Home'][i]}</text></svg></div>`).join('')
}
function present(){
 hideCues()
 layoutStamps()
 scene?.prepareIntro?.()
 mode('greeting')
}
window.addEventListener('resize',()=>{
 if(control.mode==='greeting')layoutStamps()
 if(control.mode==='memory'&&!detail.hidden){
  const item=album[index],img=detail.querySelector('.photo-frame img')
  if(item&&img){
   const aspect=item.w/item.h,pad=Math.min(innerWidth*.034,innerHeight*.022,22)
   const maxImgW=Math.min(innerWidth*.82,530)-pad*2,maxImgH=Math.min(innerHeight*.58,520)
   let imgW=maxImgW,imgH=imgW/aspect
   if(imgH>maxImgH){imgH=maxImgH;imgW=imgH*aspect}
   detail.style.width=Math.round(Math.max(Math.min(innerWidth*.76,300),imgW+pad*2))+'px'
   img.style.width=Math.round(imgW)+'px';img.style.height=Math.round(imgH)+'px'
  }
 }
})
$('#wish').onclick=present
$('#leave').onclick=close
$('#greeting').onclick=e=>{
 if(!e.target.closest('h1,p,button'))close()
}
// The original track is pre-fetched into an in-memory Blob URL via fast CDN mirrors right after first paint
// so playback never stutters on mobile 5G networks while keeping initial boot completely unblocked.
const track=$('#track'), soundButton=$('#music')
const BGM_VOL=.42
let enabled=true, audio, noise, bgmBlobUrl=null, bgmUsingBlob=false
track.loop=true
track.volume=BGM_VOL
function switchTrackToBlob(url){
 if(!url||bgmUsingBlob)return
 bgmUsingBlob=true
 const wasPlaying=!track.paused&&!track.ended
 const cur=track.currentTime||0
 const vol=track.volume
 track.src=url
 track.preload='auto'
 track.load()
 track.volume=vol
 if(wasPlaying||(entered&&enabled)){
  const resume=()=>{
   if(cur>.15&&cur<((track.duration||999)-.5)){
    try{track.currentTime=cur}catch{}
   }
   track.play()?.catch(syncSound)
  }
  if(track.readyState>=1)resume()
  else track.addEventListener('loadedmetadata',resume,{once:true})
 }
}
async function fetchBgmBlob(url,timeoutMs=12000){
 const ctrl=new AbortController()
 const t=setTimeout(()=>ctrl.abort(),timeoutMs)
 try{
  const res=await fetch(url,{mode:url.startsWith('http')?'cors':'same-origin',signal:ctrl.signal})
  if(!res.ok)throw new Error('bgm http '+res.status)
  const blob=await res.blob()
  if(blob.size<50000)throw new Error('bgm too small')
  return URL.createObjectURL(blob)
 }finally{
  clearTimeout(t)
 }
}
function prefetchBgmBlob(){
 if(bgmBlobUrl)return
 if(APP_IS_LOCAL){track.preload='auto';return}
 const t1=[
  fetchBgmBlob(APP_PHOTO_MIRRORS[0]+'christmas.mp3',11000),
  fetchBgmBlob('./christmas.mp3',11000)
 ]
 let fbTimer=null
 const fb=new Promise((resolve,reject)=>{
  fbTimer=setTimeout(()=>{
   Promise.any([
    fetchBgmBlob(APP_PHOTO_MIRRORS[1]+'christmas.mp3',11000),
    fetchBgmBlob(APP_PHOTO_MIRRORS[2]+'christmas.mp3',11000)
   ]).then(resolve,reject)
  },1800)
 })
 Promise.any([...t1,fb]).then(url=>{
  clearTimeout(fbTimer)
  bgmBlobUrl=url
  // If user is still on greeting card (not playing yet) or stream isn't fully buffered, switch immediately to zero-stutter memory Blob!
  const fullBuffered=track.readyState>=4&&track.buffered.length&&track.duration&&track.buffered.end(track.buffered.length-1)>=track.duration-1
  if(!entered||!fullBuffered)switchTrackToBlob(url)
 }).catch(()=>{clearTimeout(fbTimer)})
}
// If live network stream ever stalls/waits while a memory Blob is ready, swap seamlessly to memory playback
for(const ev of ['stalled','waiting']){
 track.addEventListener(ev,()=>{if(bgmBlobUrl&&!bgmUsingBlob)switchTrackToBlob(bgmBlobUrl)})
}
function syncSound(){
 const on=!track.paused&&!track.ended
 soundButton.setAttribute('aria-pressed',String(on))
 soundButton.setAttribute('aria-label',on?'关闭音乐与音效':'开启音乐与音效')
}
function fadeVolume(target=BGM_VOL,ms=1200,startVol=null){
 clearInterval(fadeTimer)
 const from=startVol!==null?startVol:track.volume
 track.volume=from
 const started=performance.now()
 fadeTimer=setInterval(()=>{
  const k=Math.min(1,(performance.now()-started)/ms)
  const ease=k*k*(3-2*k)
  track.volume=clamp(from+(target-from)*ease,0,1)
  if(k>=1){clearInterval(fadeTimer);fadeTimer=null}
 },35)
}
function playTrack(mode=false){
 if(!enabled||document.hidden)return
 if(!track.paused){
  if(mode==='swell'&&track.volume<BGM_VOL-.03)fadeVolume(BGM_VOL,1650)
  return
 }
 if(mode==='whisper')fadeVolume(.10,500,.01)
 else if(mode===true)fadeVolume(BGM_VOL,1200,.02)
 else track.volume=BGM_VOL
 track.play()?.catch(syncSound)
}
function ensureAudio(){
 const AC=window.AudioContext||window.webkitAudioContext
 if(!AC)return
 try{
  if(!audio){
   audio=new AC()
   noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.95),audio.sampleRate)
   const samples=noise.getChannelData(0)
   for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1
  }
  if(audio.state!=='running')audio.resume().catch(()=>{})
 }catch{}
}
function activate(mode=false){
 if(!enabled)return
 ensureAudio()
 playTrack(mode)
}
for(const event of ['playing','pause','error'])track.addEventListener(event,syncSound)
// Guarantee endless looping even on browsers where the loop attribute occasionally stalls.
track.addEventListener('ended',()=>{if(enabled&&entered){track.currentTime=0;playTrack()}})
document.addEventListener('WeixinJSBridgeReady',()=>{if(entered)playTrack()})
// Pre-warm WebAudio AudioContext on earliest pointerdown/touchstart so snow-tap & page-turn SFX fire with zero latency
for(const event of ['pointerdown','touchstart','click','keydown']){
 document.addEventListener(event,e=>{
  if(!soundButton.contains(e.target)){
   ensureAudio()
   if(entered)activate()
  }
 },{capture:true,passive:true})
}
soundButton.onclick=()=>{
 enabled=track.paused
 if(enabled)activate()
 else{clearInterval(fadeTimer);track.pause();audio?.suspend().catch(()=>{})}
 syncSound()
}
document.addEventListener('visibilitychange',()=>{
 control.speed=0;control.drag=false;fingers.clear()
 if(document.hidden){track.pause();audio?.suspend().catch(()=>{})}
 else if(entered)playTrack()
})
function envelope(source,when,level,attack,length){
 const gain=audio.createGain(),v=gain.gain
 v.setValueAtTime(.00001,when)
 v.linearRampToValueAtTime(level,when+attack)
 v.exponentialRampToValueAtTime(.00001,when+length)
 source.connect(gain);gain.connect(audio.destination)
}
function rustle(when,from,to,duration,level,q=.75,attackRatio=.25){
 const src=audio.createBufferSource(),filter=audio.createBiquadFilter()
 src.buffer=noise;filter.type='bandpass';filter.Q.value=q
 filter.frequency.setValueAtTime(from,when)
 filter.frequency.exponentialRampToValueAtTime(to,when+duration)
 src.connect(filter);envelope(filter,when,level,Math.max(.002,duration*attackRatio),duration)
 src.start(when,Math.random()*.1,duration+.02)
}
function chime(when,hz,level=.045,decay=1.05){
 for(const [mul,amp,d] of [[1,1,decay],[2.756,.26,decay*.52],[5.404,.09,decay*.28]]){
  const osc=audio.createOscillator()
  osc.type='sine';osc.frequency.setValueAtTime(hz*mul,when)
  envelope(osc,when,level*amp,.004,d)
  osc.start(when);osc.stop(when+d+.05)
 }
}
// Ultra-crisp celesta / ice-crystal pluck with instant 1ms attack and clean tight decay
function icePluck(when,hz,level=.14){
 rustle(when,hz*2.6,hz*4.2,.014,level*.42,3.2,.08)
 for(const [mul,amp,d] of [[1,1,.46],[2,.34,.24],[3.005,.14,.13],[4.01,.05,.07]]){
  const osc=audio.createOscillator()
  osc.type='sine';osc.frequency.setValueAtTime(hz*mul,when)
  envelope(osc,when,level*amp,.0012,d)
  osc.start(when);osc.stop(when+d+.03)
 }
}
function meow(when,base=640,dur=.28,level=.045){
 const osc=audio.createOscillator(),filter=audio.createBiquadFilter()
 osc.type='triangle'
 osc.frequency.setValueAtTime(base*.86,when)
 osc.frequency.exponentialRampToValueAtTime(base*1.28,when+dur*.42)
 osc.frequency.exponentialRampToValueAtTime(base*.96,when+dur)
 filter.type='bandpass';filter.Q.value=2.4
 filter.frequency.setValueAtTime(base*1.6,when)
 filter.frequency.exponentialRampToValueAtTime(base*2.1,when+dur*.45)
 filter.frequency.exponentialRampToValueAtTime(base*1.3,when+dur)
 osc.connect(filter);envelope(filter,when,level,.022,dur)
 osc.start(when);osc.stop(when+dur+.05)
}
function effect(kind,param=0){
 if(!enabled)return
 ensureAudio()
 if(!audio||!noise)return
 const t=audio.currentTime
 if(kind==='crystal'){
  // Snappy, razor-crisp ice-crystal celesta taps synced to the millisecond of snow contact
  const notes=[1567.98, 2093.00, 2637.02]
  const hz=notes[Math.min(notes.length-1,param|0)]
  icePluck(t,hz,.15)
  return
 }
 if(kind==='spiral'){
  // Smoothly swell BGM as the snowflake launches into its 6.2-turn spiral flight
  playTrack('swell')
  rustle(t,480,3600,1.45,.046,.9,.18)
  ;[783.99,987.77,1174.66,1318.51,1567.98,1975.53,2349.32].forEach((hz,i)=>icePluck(t+i*.115,hz,.044*(1-i*.05)))
  return
 }
 if(kind==='spiralMid'){
  rustle(t,760,3900,1.05,.034,.9,.2)
  ;[1318.51,1567.98,1975.53,2349.32,2637.02].forEach((hz,i)=>icePluck(t+i*.095,hz,.036))
  return
 }
 if(kind==='bloom'){
  playTrack('swell')
  rustle(t,520,4400,.85,.058,.8,.15)
  ;[1046.5,1318.51,1567.98,1975.53,2349.32,3135.96].forEach((hz,i)=>chime(t+i*.048,hz,.054*(1-i*.06),1.35))
  return
 }
 if(kind==='gift'){
  // Lid pop + jingle + cute stylized meow!
  rustle(t,1200,4800,.09,.06)
  chime(t,1567.98,.038,.55)
  chime(t+.065,2093,.042,.7)
  meow(t+.12,620+Math.random()*140,.3,.055)
  return
 }
 if(kind==='ssr'){
  // Rare SSR fanfare: sparkling crystal arpeggio + angelic meow!
  rustle(t,600,4400,.65,.05)
  ;[1046.5,1318.51,1567.98,2093,2637.02].forEach((hz,i)=>chime(t+i*.06,hz,.046,.95))
  meow(t+.26,720,.32,.052)
  return
 }
 if(kind==='peek'){
  chime(t,1318.51,.028,.45)
  meow(t+.06,760+Math.random()*80,.2,.038)
  return
 }
 if(kind==='fish'){
  rustle(t,1800,5600,.14,.055)
  ;[1318.51,1567.98,1975.53,2349.32].forEach((hz,i)=>chime(t+i*.055,hz,.036,.65))
  return
 }
 if(kind==='pet'){
  chime(t,1318.51,.035,.55)
  chime(t+.055,1760,.038,.65)
  meow(t+.07,740+Math.random()*90,.2,.042)
  return
 }
 if(kind==='page'){
  // Crisp, tactile thick Polaroid card flip clearly audible over BGM
  rustle(t, 1800, 4600, .032, .38, 1.4, .08)
  rustle(t+.016, 1250, 4800, .145, .36, .95, .14)
  rustle(t+.048, 3600, 1150, .135, .28, 1.1, .16)
  rustle(t+.105, 920, 340, .062, .26, 1.3, .12)
  return
 }
 const opening=kind==='open'
 rustle(t,opening?380:2650,opening?3100:320,.72,.046)
 const notes=opening?[523.25,784,1046.5,1318.51,1568]:[1318.51,1046.5,784,523.25]
 notes.forEach((hz,i)=>{
  const at=t+i*(opening?.066:.082)
  for(const partial of [1,2.006]){
   const bell=audio.createOscillator()
   bell.frequency.value=hz*partial
   envelope(bell,at,(partial===1?.036:.006)*(1-i*.09),.012,1.32/partial)
   bell.start(at);bell.stop(at+1.4)
  }
 })
}

async function loadThree(){
 const localUrl='./vendor/three.module.min.js'
 const isLocal=/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)||location.protocol==='file:'
 if(isLocal)return import(localUrl)
 // Race fast China CORS-enabled mirrors against same-origin GitHub Pages so mobile 5G WeChat never stalls on overseas Fastly drops
 const tier1=[
  'https://s4.zstatic.net/ajax/libs/three.js/0.160.1/three.module.min.js',
  localUrl
 ]
 const tier2=[
  'https://cdn.bootcdn.net/ajax/libs/three.js/0.160.1/three.module.min.js',
  'https://cdn.staticfile.net/three.js/0.160.1/three.module.min.js'
 ]
 const tryImport=url=>import(url).then(m=>(m&&m.WebGLRenderer?m:Promise.reject(new Error('bad module'))))
 let fallbackTimer=null
 const fallbackRace=new Promise((resolve,reject)=>{
  fallbackTimer=setTimeout(()=>{
   Promise.any(tier2.map(tryImport)).then(resolve,reject)
  },2200)
 })
 try{
  return await Promise.race([
   Promise.any([...tier1.map(tryImport), fallbackRace]),
   new Promise((_,rej)=>setTimeout(()=>rej(new Error('Three.js load timeout')),14000))
  ])
 }finally{
  clearTimeout(fallbackTimer)
 }
}

async function start(){
 count()
 // Race domestic high-speed mirrors + local Three.js while waiting up to 700ms for our tiny 48KB greeting serif WOFF2 fonts
 const [T]=await Promise.all([
  loadThree(),
  Promise.race([
   Promise.all([
    document.fonts?.load('500 28px GreetingSerif'),
    document.fonts?.load('italic 18px GreetingSerif')
   ]).catch(()=>{}),
   new Promise(r=>setTimeout(r,700))
  ])
 ])
 scene=createScene(T,stage,album,control)
 if(location.search.includes('debug'))window.treeStats=scene.stats
 window.__bootOk=true
 present()
 const loadEl=$('#loading')
 loadEl.classList.remove('interactive')
 loadEl.style.opacity=0
 // Immediately pre-fetch BGM into an in-memory Blob via fast CDN mirrors while user reads the greeting card (zero boot block, zero playback stutter!)
 setTimeout(prefetchBgmBlob,120)
}
start().catch(err=>{
 console.error(err)
 const l=$('#loading'),m=$('#boot-msg'),b=$('#boot-retry')
 if(m){m.textContent='当前网络不稳定或浏览器未启用 WebGL，请轻触重试';m.classList.add('show')}
 if(b)b.classList.add('show')
 if(l)l.classList.add('interactive')
})
