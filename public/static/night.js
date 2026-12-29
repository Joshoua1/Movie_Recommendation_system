(()=>{
const panel=$('#night'),studio=$('#studio'),scope=form.dataset.scope
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const poster=m=>'https://images.metahub.space/poster/small/'+m.id+'/img'
const visible=()=>movies[$('article:not([hidden]) [data-save]')?.dataset.save]||movies[cards[0]]
let votes={},library,providers=document.body.dataset.providers==='yes',epoch=0
window.replaceVotes=v=>{votes=v}
let region=localStorage.getItem('night-region')||'US'
const regions={US:'United States',IN:'India',GB:'United Kingdom',CA:'Canada',AU:'Australia',DE:'Germany',FR:'France',ES:'Spain',IT:'Italy',BR:'Brazil',MX:'Mexico',JP:'Japan',NL:'Netherlands',ZA:'South Africa',NZ:'New Zealand',SG:'Singapore',PH:'Philippines',ID:'Indonesia',KR:'South Korea'}
if(!Object.hasOwn(regions,region))region='US'
const opts=(items,selected)=>Object.entries(items).map(([v,n])=>'<option value="'+esc(v)+'" '+(v==selected?'selected':'')+'>'+esc(n)+'</option>').join('')
const countries=()=>'<select aria-label="Streaming region" id="region">'+opts(regions,region)+'</select>'
const get=async(url,q)=>{
 const response=await fetch(url,q===undefined?{}:{method:'POST',body:new URLSearchParams({q})})
 if(!response.ok)throw Error('Unavailable')
 return response.json()
}
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const title=m=>[m.kind==='series'?'Series':'Movie',m.year,m.minutes?m.minutes+' min'+(m.kind==='series'?' / ep':''):'',m.genres.slice(0,3).join(' · ')].filter(Boolean).join(' · ')
function draw(h,body){
 studio.innerHTML='<div class="badge">Reelpick &nbsp; / &nbsp; Cinema club</div><h2>'+esc(h)+'</h2>'+body
 panel.scrollTop=0
}
function show(items,why=()=>'',where='#out'){
 const target=$(where)
 if(!target)return
 target.innerHTML=items.length?items.slice(0,14).map(m=>{
 movies[m.id]=m
 return '<button class="pick" data-info="'+m.id+'"><img loading="lazy" alt="" src="'+poster(m)+'"><span><strong>'+esc(m.name)+'</strong><small>'+esc(title(m))+'</small><em>'+esc(why(m))+'</em></span>›</button>'
 }).join(''):'<p>No matches. Try fewer constraints or another category.</p>'
}
studio.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.hidden=true},true)
function profile(){
 const weights={}
 const known={...saved}
 for(const [id,v] of Object.entries(votes))known[id]=v.m
 for(const m of Object.values(known))for(const g of m.genres)weights[g]=(weights[g]||0)+(votes[m.id]?.v??1)
 return weights
}
const rank=(m,w)=>m.genres.reduce((s,g)=>s+(w[g]||0),0)/Math.sqrt(m.genres.length||1)
const unseen=m=>!votes[m.id]&&!saved[m.id]
const full=async m=>{
 try{return {...m,...await get('/facts/'+(m.kind||'movie')+'/'+m.id)}}catch{return m}
}
const link=m=>'https://www.justwatch.com/'+(region==='GB'?'uk':region.toLowerCase())+'/search?q='+encodeURIComponent(m.name)
const services=m=>get('/watch/'+(m.kind||'movie')+'/'+m.id+'/'+region)
function setRegion(){
 $('#region').onchange=e=>{region=e.target.value;localStorage.setItem('night-region',region);if($('#availability'))availability();else if($('#summary')){$('#summary').textContent='Region updated. Run the search again.';$('#out').replaceChildren()}}
}
let selected
let lookup=0
async function availability(){
 const box=$('#availability'),m=selected,seq=++lookup
 const query=encodeURIComponent(m.name)
 const searches=[['Netflix','https://www.netflix.com/search?q='],['Prime Video','https://www.primevideo.com/search?phrase='],['Apple TV','https://tv.apple.com/'+region.toLowerCase()+'/search?term=']]
 box.innerHTML='<div class="offers" aria-live="polite"></div>'+
 '<a class="guide" target="_blank" rel="noopener noreferrer" href="'+esc(link(m))+'">Check JustWatch · '+esc(regions[region])+' ↗</a>'+
 '<p>Find subscription, free, rental and purchase options. Match the title and year.</p>'+
 '<small>Search individual services · availability unconfirmed</small><div class="line">'+searches.map(([name,url])=>'<a class="service" target="_blank" rel="noopener noreferrer" href="'+esc(url+query)+'">'+name+' ↗</a>').join('')+'</div>'
 if(!providers)return
 const offers=box.querySelector('.offers')
 offers.textContent='Checking regional listings…'
 try{
 const data=await services(m)
 if(seq!==lookup||box!==$('#availability'))return
 offers.replaceChildren()
 for(const [k,n] of Object.entries({flatrate:'Subscription',ads:'With ads',free:'Free',rent:'Rent',buy:'Buy'})){
 if(data[k]?.length)offers.insertAdjacentHTML('beforeend','<p><strong>'+n+'</strong> · '+esc(data[k].join(', '))+'</p>')
 }
 if(!offers.childElementCount)offers.textContent='No listings returned for this region. Check JustWatch for updates.'
 offers.insertAdjacentHTML('beforeend','<small> Provider data by JustWatch via TMDB</small>')
 }catch{offers.textContent='Provider lookup unavailable. Check the guide below.'}
}
function watchPanel(m){
 if(!m)return
 ++epoch
 selected=m
 if(dialog.open)dialog.close()
 if(!panel.open)panel.showModal()
 draw('Where to watch','<div class="line"><strong>'+esc(m.name)+' · '+esc(m.year)+' · '+(m.kind==='series'?'Series':'Movie')+'</strong>'+countries()+'</div><div id="availability"></div><button data-info="'+m.id+'">Details & ticket</button>')
 setRegion();availability()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-watch]')
 if(b)watchPanel(movies[b.dataset.watch]||saved[b.dataset.watch])
})
function detail(m){
 selected=m;movies[m.id]=m
 const series=m.kind==='series'
 draw(m.name,'<div class="bio"><img alt="" src="'+poster(m)+'"><div>'+esc(title(m))+
 '<p>'+esc([m.rating?'IMDb '+m.rating+'/10':'',m.directors?.join(', '),m.country].filter(Boolean).join(' · '))+'</p>'+
 '<div class="line"><button data-save="'+m.id+'">♡</button><button id="make" class="primary">Make a ticket</button><button id="similar">Find similar</button></div></div></div>'+
 (series?'<h3>Binge calculator</h3><small>Estimates use the listed episode runtime. Adjust the numbers to fit your plan.</small><div class="line">'+
 ['Episodes left','Minutes per episode','Minutes per day'].map((n,i)=>'<div><small>'+n+'</small><br><input style="width:100px" aria-label="'+n+'" id="num'+i+'" type="number" min="1" max="99999" value="'+([m.episodes,m.minutes,90][i]||'')+'"></div>').join('')+'</div><p id="duration"></p>':'')+
 '<h3>Where to watch</h3><div class="line">'+countries()+'<div id="availability"></div></div>'+
 '<h3>Ask without spoilers</h3><small>Ask about cast, runtime, genre, rating or release year. Answers use title metadata only.</small><div class="line"><input id="ask" maxlength="250" placeholder="Who stars in it?"><button id="answer">Ask</button></div><p aria-live="polite" id="reply"></p>'+
 '<div class="line"><button id="style">Director mode</button><a href="https://www.imdb.com/title/'+m.id+'/" target="_blank" rel="noopener">IMDb ↗</a></div>')
 sync();setRegion();availability();window.addProgress?.(m)
 $('#make').onclick=()=>ticket(m)
 $('#style').onclick=()=>openMode('director',m)
 $('#similar').onclick=()=>{panel.close();const b=document.createElement('button');b.dataset.open=m.id;document.body.append(b);b.click();b.remove()}
 if(series){
 const calc=()=>{
 const [n,r,d]=[0,1,2].map(i=>Number($('#num'+i).value))
 $('#duration').textContent=[n,r,d].every(v=>Number.isInteger(v)&&v>0&&v<=99999)?Math.floor(n*r/60)+'h '+n*r%60+'m total · '+Math.ceil(n*r/d)+' days at your pace':'Enter positive whole numbers to estimate your time.'
 }
 all('#studio input[type=number]').forEach(i=>i.oninput=calc);calc()
 }
 $('#answer').onclick=async()=>{
 const box=$('#reply')
 try{
 const {field}=await get('/intent',$('#ask').value)
 const value=m[field]
 box.textContent=!field?'I can only answer questions about spoiler-free title facts.':!value||!String(value)?'That fact isn’t listed.':({minutes:'Runtime',rating:'IMDb rating',genres:'Genres',year:'First released'}[field]||field)+' · '+(Array.isArray(value)?value.join(', '):value)+(field==='minutes'?' min'+(series?' per episode':''):'')
 }catch{box.textContent='Question service unavailable.'}
 }
 $('#ask').onkeydown=e=>{if(e.key==='Enter')$('#answer').click()}
}
function ticket(m){
 draw('Movie night ticket','<div class="line"><input id="guest" maxlength="60" aria-label="Guest name" placeholder="Your name or squad"><input type="datetime-local" aria-label="Show time" id="when"></div><div class="ticket"></div><div class="line"><button id="print" class="primary">Print or save PDF</button><button id="change">Choose a title</button></div><div id="out"></div>')
 const now=new Date();now.setHours(now.getHours()+1,0,0,0)
 $('#when').value=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,16)
 function update(){
 $('.ticket').innerHTML='<b>REELPICK &nbsp; / &nbsp; HOME CINEMA</b><h2>'+esc(m.name)+'</h2><h3>'+esc($('#guest').value||'Admit one')+'</h3>'+esc($('#when').value?new Date($('#when').value).toLocaleString():'Time to be decided')+'<br>'+esc(title(m))
 }
 $('#when').oninput=$('#guest').oninput=update;update()
 $('#print').onclick=()=>window.print()
 $('#change').onclick=()=>{const items=[...Object.values(saved),...cards.map(id=>movies[id])];show(items);all('#out button').forEach(b=>{const id=b.dataset.info;delete b.dataset.info;b.onclick=()=>ticket(movies[id])})}
}
function mixer(pool,squad){
 draw(squad?'Squad mode':'Mood mixer','<p>'+(squad?'One preference per line, up to eight people. Each pick needs a genre match for every person.':'Tell me how you feel and how much time you have. Combine moods, genres and a time limit.')+'</p>'+
 '<textarea id="wish" maxlength="500" placeholder="'+(squad?'A funny comedy&#10;A romantic film':'A rough day, something funny and comforting under two hours')+'"></textarea>'+
 '<div class="line">'+['Funny','Romantic','Mind bending','Action','Cozy','No horror'].map(v=>'<button class="mood">'+v+'</button>').join('')+'</div>'+
 '<div class="line">'+countries()+'<button class="primary" id="mix">Find my picks</button></div><small>Local matching · Minutes apply per episode for series.</small><p class="note" id="summary" aria-live="polite"></p><div id="out"></div>')
 setRegion()
 all('.mood').forEach(b=>b.onclick=()=>$('#wish').value+=($('#wish').value?' ':'')+b.textContent)
 if(squad){
 const share=document.createElement('button')
 share.textContent='Copy squad link'
 share.onclick=async()=>{
 const q=$('#wish').value.trim()
 if(!q)return $('#summary').textContent='Enter preferences first.'
 const url=location.origin+location.pathname+'?kind='+scope+'#squad='+encodeURIComponent(q)
 try{await navigator.clipboard.writeText(url);$('#summary').textContent='Link copied. Anyone with it can read these preferences.'}
 catch{$('#summary').textContent=url}
 }
 $('#mix').after(share)
 $('#wish').placeholder+=' · Shared links include this text'
 }
 $('#mix').onclick=async()=>{
 const summary=$('#summary'),out=$('#out')
 const wish=$('#wish').value.trim(),lines=(squad?wish.split(/\n+/):[wish]).filter(Boolean)
 if(lines.length<(squad?2:1)||lines.length>8){summary.textContent=squad?'Enter two to eight preferences, each on a new line.':'Type a mood or choose a chip.';return}
 summary.textContent='Finding matches…';out.replaceChildren()
 try{
 const requests=await Promise.all(lines.map(q=>get('/mood',q)))
 if(summary!==$('#summary'))return
 const service=requests.find(p=>p.service)?.service
 if(new Set(requests.map(p=>p.service).filter(Boolean)).size>1){summary.textContent='Choose one shared streaming service for the group.';return}
 const desc=requests.map(p=>[...p.tags,...p.omit.map(g=>'No '+g),p.minutes?p.minutes+' min max':'',p.kind,p.service].filter(Boolean).join(' · ')).join(' / ')
 if(requests.some(p=>!p.tags.length&&!p.minutes&&!p.omit.length&&!p.kind&&!p.service)){summary.textContent='Try naming a mood or genre for each person.';return}
 const matches=(m,p)=>m.genres.filter(g=>p.tags.includes(g))
 const score=m=>requests.reduce((sum,p)=>sum+matches(m,p).length/Math.max(1,p.tags.length),0)
 const w=profile()
 let picks=pool.filter(m=>requests.every(p=>(!p.kind||m.kind===p.kind)&&(!p.minutes||m.minutes&&m.minutes<=p.minutes)&&!m.genres.some(g=>p.omit.includes(g))&&(!p.tags.length||matches(m,p).length)))
 picks.sort((a,b)=>score(b)-score(a)||rank(b,w)-rank(a,w)||(b.rating||b.average*2||0)-(a.rating||a.average*2||0))
 let note=''
 if(service&&providers){
 summary.textContent='Checking subscriptions for the top 12 matches…'
 const found=[]
 for(let i=0;i<Math.min(12,picks.length);i+=3){
 if(summary!==$('#summary'))return
 await Promise.all(picks.slice(i,i+3).map(async m=>{try{const d=await services(m);if(d.flatrate.some(x=>x.toLowerCase().includes(service)))found.push(m)}catch{}}))
 }
 picks=picks.filter(m=>found.includes(m));note=' · Subscription verified among top 12 in '+region
 }else if(service)note=' · Provider unverified. Check each title on JustWatch.'
 if(summary!==$('#summary'))return
 summary.textContent=desc+note
 show(picks,m=>requests.map((p,i)=>(squad?'Guest '+(i+1)+' · ':'')+(matches(m,p).join(' + ')||'Fits constraints')).join(' / '))
 }catch{summary.textContent='Could not load matches. Please retry.'}
 }
}
function swipe(pool){
 const deck=shuffle(pool.filter(unseen)).slice(0,50)
 function next(){
 const m=deck.pop()
 if(!m){openMode('dna');return}
 draw('Swipe to discover','<div class="deck"><img alt="" src="'+poster(m)+'"><h3>'+esc(m.name)+'</h3><small>'+esc(title(m))+'</small></div><div class="line center"><button id="pass">← Pass</button><button id="like" class="primary">Like →</button></div><p class="line center">Swipes update Movie DNA in your account.</p>')
 const vote=v=>{if(window.member()){window.changeProfile('night-votes',{m,v},m.id);next()}}
 $('#pass').onclick=()=>vote(-1);$('#like').onclick=()=>vote(1)
 let x
 $('.deck').onpointerdown=e=>{x=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}
 $('.deck').onpointerup=e=>{if(Math.abs(e.clientX-x)>45)vote(e.clientX>x?1:-1)}
 }
 next()
}
function dna(pool){
 const w=profile(),sorted=Object.entries(w).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,6)
 draw('Movie DNA','<p>Based on '+Object.keys(saved).length+' saved titles and '+Object.keys(votes).length+' swipes in your account. A like adds a point per genre and a pass subtracts one.</p>'+
 sorted.map(([g,n])=>esc(g)+' · '+n+'<meter min="0" max="'+sorted[0][1]+'" value="'+n+'"></meter>').join('')+
 '<div class="line"><button class="primary" id="start">Swipe to refine</button><button id="reset">Clear swipes</button></div><div id="out"></div>')
 $('#start').onclick=()=>swipe(pool)
 $('#reset').onclick=()=>{window.changeProfile('night-votes',{});dna(pool)}
 if(sorted.length)show(pool.filter(m=>unseen(m)&&rank(m,w)>0).sort((a,b)=>rank(b,w)-rank(a,w)),m=>'Matches '+m.genres.filter(g=>w[g]>0).join(' + '))
 else $('#out').textContent='Save or like titles to build your taste profile.'
}
async function openMode(mode,m=visible()){
 const token=++epoch
 if(!panel.open){if(dialog.open)dialog.close();panel.showModal()}
 draw('Finding titles…','')
 try{
 if(!library){
 const data=await get('/library')
 library=data.titles;providers=data.providers
 }
 if(epoch!==token)return
 const pool=library
 if(mode==='info'||mode==='director'||mode==='ticket'){
 if(!m){draw('Choose a title','<p>Search for a title to start.</p>');return}
 const item=await full(m)
 if(epoch!==token)return
 if(mode==='info')return detail(item)
 if(mode==='ticket')return ticket(item)
 const directors=item.directors||[]
 draw('Director mode','<p>'+esc(item.name)+' · '+esc(directors.join(', ')||'Using genre similarity because director credits are unavailable.')+'</p><div id="out"></div>')
 const shared=x=>x.genres.filter(g=>item.genres.includes(g))
 const person=x=>x.directors?.find(d=>directors.includes(d))
 const score=x=>(person(x)?10:0)+shared(x).length/Math.max(1,new Set([...x.genres,...item.genres]).size)
 show(pool.filter(x=>x.id!==item.id&&x.kind===item.kind&&score(x)).sort((a,b)=>score(b)-score(a)),x=>person(x)?'Also directed by '+person(x):'Similar genres · '+shared(x).join(' + '))
 return
 }
 if(mode==='mood'||mode==='squad'){
 mixer(pool,mode==='squad')
 if(mode==='squad'&&location.hash.startsWith('#squad=')){
 $('#wish').value=decodeURIComponent(location.hash.slice(7)).slice(0,500)
 window.history.replaceState(null,'',location.pathname+location.search)
 }
 return
 }
 if(mode==='swipe')return swipe(pool)
 if(mode==='dna')return dna(pool)
 if(mode==='gems'){
 draw('Hidden gems','<p>Movies rated at least 4 out of 5 with 5–30 MovieLens votes. Series rated 8 or higher outside the first 40 popular series.</p><div id="out"></div>')
 show(shuffle([...pool.filter(m=>m.average>=4&&m.votes<=30),...pool.filter(m=>m.kind==='series').slice(40).filter(m=>Number(m.rating)>=8)]),m=>m.kind==='series'?'IMDb '+m.rating+'/10':m.average+'/5 · '+m.votes+' MovieLens votes')
 return
 }
 if(mode==='time'){
 const decade=m=>Math.floor(Number(m.year)/10)*10
 const years=[...new Set(pool.map(decade).filter(Boolean))].sort((a,b)=>b-a)
 draw('Time machine','<div class="line"><select id="era" aria-label="Decade">'+years.map(y=>'<option value="'+y+'">'+y+'s</option>').join('')+'</select><button id="spin">Spin again</button></div><div id="out"></div>')
 const refresh=()=>show(shuffle(pool.filter(m=>decade(m)==$('#era').value)),m=>m.year+' release')
 $('#era').onchange=$('#spin').onclick=refresh;refresh()
 }
 }catch(e){console.error(e);draw('Unable to load this feature','<p>Check your connection and try again.</p>')}
}
$('#dismiss').onclick=()=>panel.close()
panel.onclose=()=>{epoch++;studio.replaceChildren()}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 const {night,action,info}=b.dataset,mode=night||action
 if(info)return openMode('info',movies[info]||saved[info])
 if(!mode)return
 if(['dna','swipe'].includes(mode)&&!window.member())return
 if(mode==='shuffle'){shuffle(cards);filter();return}
 if(mode==='random'){
 const choices=all('#grid .cover')
 if(!choices.length)return openMode('mood')
 const chosen=shuffle(choices)[0]
 draw('Surprise me','<div id="out"></div>');panel.showModal()
 let ticks=matchMedia('(prefers-reduced-motion: reduce)').matches?0:7
 const roll=()=>{
 if(!panel.open||!$('#out'))return
 if(ticks--<=0){openMode('info',movies[chosen.dataset.open]);return}
 show([movies[shuffle(choices)[0].dataset.open]])
 setTimeout(roll,110)
 }
 roll();return
 }
 openMode(mode)
})
if(location.hash.startsWith('#squad='))openMode('squad')
})()
