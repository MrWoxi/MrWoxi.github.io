const $ = s => document.querySelector(s)
const get = id => clips[Number(id)-1]
const pad = n => String(n).padStart(2,'0')
const clock = t => Math.floor(t/60)+':'+pad(Math.floor(t%60))
const featured = ['27','02','12','28','01','05']
const ordered = [...featured.map(get),...clips.filter(c=>!featured.includes(c.id))]
const groups = [...new Set(clips.map(c=>c.project))]
const icon = '<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 2 L18 10 4 18Z" fill="currentColor"/></svg>'
const poster = (id,lazy=false) => '<img alt="" '+(lazy?'loading="lazy"':'loading="eager" fetchpriority="high"')+' src="posters/'+id+'.jpg?v=3">'
function tile(id) {
 const c=get(id)
 return '<button class="tile" data-play="'+id+'" aria-label="Смотреть видео '+c.title+'">'+poster(id)+'<span class="play">'+icon+'</span>'+'<time>'+clock(c.sec)+'</time></button>'
}
const hero = document.querySelector('#lead')
hero.innerHTML='<h1 class="ts-title">Unity <span>×</span> VFX</h1>'+featured.map(n=>tile(n)).join('')
const categories=$('#categories')
categories.innerHTML=['Все',...groups].map((s,i)=>'<button aria-pressed="'+(i===0)+'">'+s+'</button>').join('')
function gallery(group){
 $('#films').innerHTML=ordered.filter(c=>group==='Все'||group===c.project).map(c=>
 '<button data-play="'+c.id+'"><div>'+poster(c.id,true)+'<time>'+clock(c.sec)+'</time></div><b>'+c.title+'</b><span>'+c.project+'</span></button>').join('')
}
gallery('Все')
categories.onclick=e=>{
 if(e.target.tagName!=='BUTTON')return
 for(const b of categories.children)b.setAttribute('aria-pressed',String(b===e.target))
 gallery(e.target.textContent)
}
let video=$('video')
const modal=$('#theatre'), stage=$('.stage'), replay=$('#replay'), seek=$('#seek')
const surface=$('#surface'), controls=$('.controls')
// Reuse the prepared media element so playback can continue its range request.
const source = id => 'video/'+id+'.mp4'
const spinner = $('#loading')
let intentTimer, loadingTimer, preview
const prepared=new Map()
function cancelIntent(){
 clearTimeout(intentTimer)
}
function canPrepare(){
 const net=navigator.connection
 return !document.hidden && !modal.open && !net?.saveData &&
  !['slow-2g','2g','3g'].includes(net?.effectiveType) &&
  !matchMedia('(prefers-reduced-data: reduce)').matches
}
function release(v){
 v.pause()
 v.removeAttribute('src')
 v.load()
}
function prepare(id){
 if(!canPrepare() || prepared.has(id))return
 if(!featured.includes(id) && preview){
  release(prepared.get(preview))
  prepared.delete(preview)
 }
 const v=video.cloneNode(false)
 v.removeAttribute('poster')
 v.preload='metadata'
 v.src=source(id)
 prepared.set(id,v)
 if(!featured.includes(id))preview=id
}
function schedule(b){
 cancelIntent()
 if(!modal.open)intentTimer=setTimeout(()=>prepare(b.dataset.play),180)
}
document.addEventListener('pointerover',e=>{
 const b=e.target.closest('[data-play]')
 if(b && e.pointerType==='mouse' && !b.contains(e.relatedTarget))schedule(b)
})
document.addEventListener('pointerout',e=>{
 const b=e.target.closest('[data-play]')
 if(b && !b.contains(e.relatedTarget))clearTimeout(intentTimer)
})
document.addEventListener('focusin',e=>{
 if(e.target.matches('[data-play]:focus-visible'))schedule(e.target)
})
document.addEventListener('focusout',()=>clearTimeout(intentTimer))
document.addEventListener('pointerdown',e=>{
 const b=e.target.closest('[data-play]')
 if(b && e.pointerType!=='touch' && e.isPrimary && e.button===0){
  cancelIntent()
  prepare(b.dataset.play)
 }
})
// Give the lead video a head start, then prepare the rest in pairs.
// Browser policy can suppress metadata events, so the queue also has a timeout.
const pending=featured.slice()
let warming=false
function warmOne(id){
 prepare(id)
 const v=prepared.get(id)
 if(!v || v.readyState>=2 || v.error)return
 return new Promise(resolve=>{
  const timer=setTimeout(done,1800)
  function done(){
   clearTimeout(timer)
   v.removeEventListener('loadeddata',done)
   v.removeEventListener('error',done)
   v.removeEventListener('emptied',done)
   resolve()
  }
  v.addEventListener('loadeddata',done)
  v.addEventListener('error',done)
  v.addEventListener('emptied',done)
 })
}
async function warmFeatured(){
 if(warming)return
 warming=true
 try{
  while(pending.length && canPrepare()){
   const bounds=hero.getBoundingClientRect()
   if(bounds.bottom<=0 || bounds.top>=innerHeight)break
   const count=pending[0]===featured[0] || matchMedia('(pointer: coarse)').matches?1:2
   await Promise.all(pending.splice(0,count).map(warmOne))
  }
 }finally{
  warming=false
 }
}
warmFeatured()
document.addEventListener('visibilitychange',warmFeatured)
if('IntersectionObserver' in window){
 const observer=new IntersectionObserver(([entry])=>{
  if(!pending.length)observer.disconnect()
  else if(entry.isIntersecting)warmFeatured()
 })
 observer.observe(hero)
}
function ready(){
 clearTimeout(loadingTimer)
 spinner.hidden=true
}
function waiting(){
 ready()
 loadingTimer=setTimeout(()=>{
  if(modal.open && !video.paused && replay.hidden)spinner.hidden=false
 },300)
}
function playing(){
 const label=video.paused?'Воспроизвести':'Пауза'
 $('#toggle').textContent=video.paused?'▶':'Ⅱ'
 for(const b of [surface,$('#toggle')])b.setAttribute('aria-label',label)
}
function end(failed=false){
 ready()
 surface.hidden=controls.hidden=true
 replay.hidden=false
 replay.textContent=failed?'Повторить загрузку':'↻  Смотреть сначала'
 if(modal.open)replay.focus({preventScroll:true})
}
function play(){
 surface.hidden=controls.hidden=false
 replay.hidden=true
 waiting()
 video.play().catch(err=>{if(err.name!=='AbortError' && modal.open)end(true)})
}
function connectPlayer(){
 video.onwaiting=waiting
 video.onplaying=ready
 video.oncanplay=ready
 video.onplay=playing
 video.onpause=()=>{ready();playing()}
 video.onended=()=>end()
 video.onerror=()=>{if(modal.open && video.error)end(true)}
 video.onloadedmetadata=()=>{
  seek.max=video.duration
  $('#duration').textContent=clock(video.duration)
 }
 video.ontimeupdate=()=>{
  seek.value=video.currentTime
  $('#elapsed').textContent=clock(video.currentTime)
 }
}
seek.oninput=()=>{video.currentTime=Number(seek.value)}
$('#sound').onclick=e=>{
 video.muted=!video.muted
 e.currentTarget.textContent=video.muted?'Без звука':'Звук'
 e.currentTarget.setAttribute('aria-label',video.muted?'Включить звук':'Выключить звук')
}
$('#expand').onclick=()=>{
 if(document.fullscreenElement)document.exitFullscreen()
 else if(stage.requestFullscreen)stage.requestFullscreen().catch(()=>{})
 else video.webkitEnterFullscreen?.()
}
$('#toggle').onclick=surface.onclick=()=> video.paused?play():video.pause()
replay.onclick=()=>{
 if(video.error)video.load()
 else video.currentTime=0
 play()
 $('#toggle').focus()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-play]')
 if(!b)return
 const c=get(b.dataset.play)
 const next=prepared.get(c.id) || video.cloneNode(false)
 prepared.delete(c.id)
 if(preview===c.id)preview=null
 // Free network slots for the selected clip. Keep completed preloads.
 for(const [id,v] of prepared){
  if(v.readyState>=2 && v.networkState!==v.NETWORK_LOADING)continue
  prepared.delete(id)
  if(preview===id)preview=null
  release(v)
  if(featured.includes(id) && !pending.includes(id))pending.push(id)
 }
 next.muted=video.muted
 video.replaceWith(next)
 video=next
 connectPlayer()
 $('#caption').textContent=c.project+' / '+c.title
 $('#elapsed').textContent='0:00'
 $('#duration').textContent=clock(c.sec)
 video.poster='posters/'+c.id+'.jpg?v=3'
 cancelIntent()
 seek.value=0
 seek.max=video.getAttribute('src')===source(c.id) && Number.isFinite(video.duration)?video.duration:c.sec
 if(video.getAttribute('src')!==source(c.id))video.src=source(c.id)
 else if(video.error)video.load()
 video.preload='auto'
 modal.showModal()
 play()
})
$('#close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
modal.onclose=()=>{
 if(modal.open)return
 cancelIntent()
 ready()
 video.preload='none'
 release(video)
 warmFeatured()
}
modal.onkeydown=e=>{
 if(e.code==='Space' && e.target===modal){e.preventDefault();surface.click()}
}
