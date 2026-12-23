const $ = s => document.querySelector(s)
const get = id => clips[Number(id)-1]
const pad = n => String(n).padStart(2,'0')
const clock = t => Math.floor(t/60)+':'+pad(Math.floor(t%60))
const groups = [...new Set(clips.map(c=>c.project))]
const icon = '<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 2 L18 10 4 18Z" fill="currentColor"/></svg>'
const poster = (id,lazy=false) => '<img alt="" '+(lazy?'loading="lazy"':'')+' src="posters/'+id+'.jpg">'
function tile(id) {
 const c=get(id)
 return '<button class="tile" data-play="'+id+'" aria-label="Смотреть видео '+c.title+'">'+poster(id)+'<span class="play">'+icon+'</span>'+'<time>'+clock(c.sec)+'</time></button>'
}
const hero = document.querySelector('#lead')
hero.innerHTML='<h1 class="ts-title">Unity <span>×</span> VFX</h1>'+['11','02','01','24','14','12'].map(n=>tile(n)).join('')
const categories=$('#categories')
categories.innerHTML=['Все',...groups].map((s,i)=>'<button aria-pressed="'+(i===0)+'">'+s+'</button>').join('')
function gallery(group){
 $('#films').innerHTML=clips.filter(c=>group==='Все'||group===c.project).map(c=>
 '<button data-play="'+c.id+'"><div>'+poster(c.id,true)+'<time>'+clock(c.sec)+'</time></div><b>'+c.title+'</b><span>'+c.project+'</span></button>').join('')
}
gallery('Все')
categories.onclick=e=>{
 if(e.target.tagName!=='BUTTON')return
 for(const b of categories.children)b.setAttribute('aria-pressed',String(b===e.target))
 gallery(e.target.textContent)
}
const modal=$('#theatre'), video=$('video'), stage=$('.stage'), replay=$('#replay'), seek=$('#seek')
const surface=$('#surface'), controls=$('.controls')
function playing(){
 const label=video.paused?'Воспроизвести':'Пауза'
 $('#toggle').textContent=video.paused?'▶':'Ⅱ'
 for(const b of [surface,$('#toggle')])b.setAttribute('aria-label',label)
}
function end(failed=false){
 surface.hidden=controls.hidden=true
 replay.hidden=false
 replay.textContent=failed?'Повторить загрузку':'↻  Смотреть сначала'
 if(modal.open)replay.focus({preventScroll:true})
}
function play(){
 surface.hidden=controls.hidden=false
 replay.hidden=true
 video.play().catch(err=>{if(err.name!=='AbortError' && modal.open)end(true)})
}
video.onplay=playing
video.onpause=playing
video.onended=()=>end()
video.onerror=()=>{if(video.hasAttribute('src'))end(true)}
video.onloadedmetadata=()=>{
 seek.max=video.duration
 $('#duration').textContent=clock(video.duration)
}
video.ontimeupdate=()=>{
 seek.value=video.currentTime
 $('#elapsed').textContent=clock(video.currentTime)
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
 $('#caption').textContent=c.project+' / '+c.title
 $('#elapsed').textContent='0:00'
 $('#duration').textContent=clock(c.sec)
 video.poster='posters/'+c.id+'.jpg'
 video.src='video/'+c.id+'.mp4'
 modal.showModal()
 play()
})
$('#close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
modal.onclose=()=>{
 video.pause()
 video.removeAttribute('src')
 video.load()
}
modal.onkeydown=e=>{
 if(e.code==='Space' && e.target===modal){e.preventDefault();surface.click()}
}
