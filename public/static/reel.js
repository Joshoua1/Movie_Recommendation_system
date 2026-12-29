const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const {movies,cards}=JSON.parse($('#data').textContent), form=$('form'), input=$('input'), dialog=$('dialog')
let saved={}
function render(target,items){
 target.replaceChildren()
 if(!items.length) target.innerHTML=target.id==='list'?'<p>Tap a heart to save a title here.</p>':'<p>No recommendations yet. Try another title.</p>'
 for(const m of items){
 const el=document.createElement('div')
 el.className='poster'
 el.innerHTML='<button class="cover"></button><button class="heart"></button><a target="_blank" rel="noopener"></a><small></small>'
 const [cover,heart,a,info]=el.children
 cover.dataset.open=heart.dataset.save=m.id
 cover.textContent=m.name
 cover.title='Find titles like '+m.name
 const img=new Image()
 img.loading='lazy';img.alt='';img.onerror=()=>img.remove()
 img.src='https://images.metahub.space/poster/small/'+m.id+'/img'
 cover.append(img)
 a.textContent=m.name;a.title=m.name+' on IMDb';a.href='https://www.imdb.com/title/'+m.id+'/'
 info.textContent=[m.kind==='series'?'Series':'Movie',m.year,...m.genres.slice(0,1)].filter(Boolean).join(' · ')
 const detail=document.createElement('button')
 detail.dataset.info=m.id;detail.textContent='•••';detail.title='Details & ticket';detail.setAttribute('aria-label','Details & ticket for '+m.name)
 const watch=document.createElement('button')
 watch.dataset.watch=m.id;watch.textContent='Where to watch'
 el.append(watch,detail)
 if(m.rating){
  const badge=document.createElement('span')
  badge.className='rating';badge.textContent='★ '+m.rating;cover.append(badge)
 }
 el.style.setProperty('--delay',Math.min(6,target.children.length)*38+'ms')
 target.append(el)
 }
 sync()
}
function sync(){
 $('#saved span').textContent=Object.keys(saved).length
 all('[data-save]').forEach(b=>{
 const active=!!saved[b.dataset.save]
 b.textContent=active?'♥':'♡';b.classList.toggle('active',active)
 b.setAttribute('aria-label',(active?'Remove from':'Add to')+' my list')
 })
}
function filter(){render($('#grid'),cards.map(id=>movies[id]).filter(m=>!$('select').value||m.genres.includes($('select').value)))}
$('select').onchange=filter;filter()
$('#saved').onclick=()=>{if(!window.member())return;render($('#list'),Object.values(saved));dialog.showModal()}
$('#close').onclick=()=>dialog.close()
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!form.contains(e.target))$('#suggest').replaceChildren()
 if(!b)return
 const {save,open}=b.dataset
 if(save){
 if(!window.member())return
 window.changeProfile('reel-list',saved[save]?null:movies[save],save)
 if(dialog.open)render($('#list'),Object.values(saved))
 }
 if(open){
 const m=movies[open]||saved[open]
 input.value=m.name+(m.year?' ('+m.year+')':'')
 form.elements.kind.value=m.kind||'movie'
 const id=document.createElement('input');id.type='hidden';id.name='movie';id.value=open;form.append(id)
 dialog.close();form.requestSubmit()
 }
})
form.onsubmit=()=>document.body.classList.add('busy')
window.onpageshow=()=>{document.body.classList.remove('busy');form.querySelector('[name=movie]')?.remove();form.elements.kind.value=form.dataset.scope}
form.dataset.scope=form.elements.kind.value
let timer
input.oninput=()=>{
 clearTimeout(timer);$('#suggest').replaceChildren()
 const q=input.value.trim()
 if(q.length<2)return
 timer=setTimeout(async()=>{
 try{
 const names=await (await fetch('/suggest?q='+encodeURIComponent(q)+'&kind='+form.dataset.scope)).json()
 if(q!==input.value.trim()||document.activeElement!==input)return
 for(const name of names){
 const b=document.createElement('button');b.type='button';b.textContent=name.title+' · '+(name.kind==='series'?'Series':'Movie')
 b.onclick=()=>{input.value=name.title;form.elements.kind.value=name.kind;form.requestSubmit()}
 $('#suggest').append(b)
 }
 }catch{}
 },250)
}
document.onkeydown=e=>{
 if(e.key==='/'&&document.activeElement!==input&&!$('#profile').open&&!dialog.open&&!$('#night').open){e.preventDefault();input.focus()}
 if(e.key==='Escape')$('#suggest').replaceChildren()
}
let index=0
const slides=all('article')
