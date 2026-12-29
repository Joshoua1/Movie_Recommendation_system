(()=>{
const main=$('main'),frames=all('.frame'),reduce=matchMedia('(prefers-reduced-motion: reduce)')
const paths={
 mood:'M10 3L12.7 10 20 13 12.7 15.6 10 22 7.4 15.6 1 13 7.4 10Z M19 2V8M16 5H22',
 squad:'M15 21V19Q15 14 8 14T1 19V21M12 7A4 4 0 1 1 4 7A4 4 0 1 1 12 7M16 4Q22 7 16 11M18 15Q23 16 23 21',
 dna:'M5 2C5 14 19 10 19 22M19 2C19 14 5 10 5 22M6 5H18M8 9H16M8 15H16M6 19H18',
 swipe:'M9 4H20V20H9ZM5 6L2 18 6 19',
 gems:'M6 4H18L22 10 12 21 2 10ZM2 10H22M9 4L7 10 12 21 17 10 15 4'
}
for(const b of all('.modes [data-night]'))b.insertAdjacentHTML('afterbegin','<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[b.dataset.night]+'"/></svg>')
const extras=$('#extras'),menu=$('#allModes')
function more(open){menu.hidden=!open;extras.setAttribute('aria-expanded',String(open))}
document.addEventListener('click',e=>more(extras.contains(e.target)&&menu.hidden))
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){more(false);extras.focus()}})
for(const dlg of all('dialog'))dlg.addEventListener('click',e=>{
 if(e.target!==dlg)return
 const r=dlg.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()
})
if(!frames.length)return
const auto=$('#autoplay')
let playing=!reduce.matches,elapsed=0,last=performance.now(),start=null
function toggle(state){
 playing=state;auto.textContent=state?'Ⅱ':'▷'
 auto.setAttribute('aria-label',state?'Pause spotlight':'Play spotlight')
 auto.title=auto.getAttribute('aria-label')
}
function go(n,manual=true){
 if(manual)toggle(false)
 index=(n+slides.length)%slides.length
 slides.forEach((s,i)=>{s.hidden=i!==index;frames[i].setAttribute('aria-current',String(i===index))})
 $('.controls span').textContent='0'+(index+1)+' / 0'+slides.length
 elapsed=0;main.style.setProperty('--progress','0%')
}
toggle(playing)
auto.onclick=()=>toggle(!playing)
frames.forEach((b,i)=>b.onclick=()=>go(i))
all('.controls button').forEach((b,i)=>b.onclick=()=>go(index+(i?1:-1)))
main.addEventListener('keydown',e=>{
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();go(index+(e.key==='ArrowRight'?1:-1))}
})
main.addEventListener('touchstart',e=>{start=e.touches[0]},{passive:true})
main.addEventListener('touchend',e=>{
 if(!start)return
 const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.6)go(index+(dx<0?1:-1))
 start=null
},{passive:true})
reduce.addEventListener('change',()=>toggle(!reduce.matches))
setInterval(()=>{
 const now=performance.now(),dt=Math.min(now-last,200);last=now
 if(!playing||document.hidden||main.getBoundingClientRect().bottom<100||$('dialog[open]')||$('input:focus')||main.matches(':focus-within:not(:has(#autoplay:focus))')||main.querySelector('.actions:hover,.frames:hover'))return
 elapsed+=dt
 main.style.setProperty('--progress',elapsed/100+'%')
 if(elapsed>=10000)go(index+1,false)
},100)
})()
for(const key of ['dna','swipe','gems']){
 const clone=document.querySelector('.modes [data-night="'+key+'"]').cloneNode(true)
 clone.className='compactOnly'
 clone.querySelector('svg')?.remove()
 document.querySelector('#allModes').append(clone)
}
