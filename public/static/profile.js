(()=>{
const profile=$('#profile'),root=$('#profileBody')
const read=(k,initial)=>JSON.parse(localStorage.getItem(k)||'null')??initial
const write=(k,v)=>localStorage.setItem(k,JSON.stringify(v))
const keys=['reel-list','night-votes','reel-person','reel-history','reel-progress']
const current=()=>read('reel-person',{name:'Guest',avatar:'🎬'})
function badge(){const p=current();$('#profileBtn').textContent=p.avatar+' '+p.name}
badge()
const seen=read('reel-history',[])
if($('a[href="#discover"]')){
 const m=movies[$('article [data-save]')?.dataset.save]
 if(m)write('reel-history',[m,...seen.filter(s=>s.id!==m.id)].slice(0,30))
}
window.addProgress=m=>{
 const progress=read('reel-progress',{})
 const picker=document.createElement('select')
 picker.setAttribute('aria-label','Watch status')
 for(const s of ['Watch status','Watching','Watched'])picker.add(new Option(s,s))
 picker.value=progress[m.id]?.state||'Watch status'
 picker.onchange=()=>{
 if(picker.selectedIndex)progress[m.id]={m,state:picker.value}
 else delete progress[m.id]
 write('reel-progress',progress)
 }
 $('#studio .bio .line').append(picker)
}
let client,user,enabled=false
const message=s=>{if($('#cloudNote'))$('#cloudNote').textContent=s}
async function init(){
 const cfg=await fetch('/api/config').then(r=>r.json())
 if(!cfg.url)return
 enabled=true
 await new Promise((resolve,reject)=>{
 const script=document.createElement('script')
 script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js'
 script.crossOrigin='anonymous'
 script.integrity='sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p'
 script.onload=resolve;script.onerror=reject;document.head.append(script)
 })
 client=window.supabase.createClient(cfg.url,cfg.key,{auth:{flowType:'pkce'}})
 client.auth.onAuthStateChange((event,session)=>{
 user=session?.user
 if(profile.open)cloud()
 })
}
function cloud(){
 const box=$('#cloud')
 if(!box)return
 if(!client){box.textContent=enabled?'Cloud client unavailable. Local profile active.':'Local profile · Saved in this browser.';return}
 if(!user){
 box.innerHTML='<input type="email" placeholder="Email" aria-label="Email" id="email"><button id="login">Email sign-in link</button><button id="google">Google</button>'
 $('#login').onclick=async()=>{
 const email=$('#email').value.trim()
 if(!email||!$('#email').checkValidity())return message('Enter a valid email.')
 const {error}=await client.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+'/'}})
 message(error?error.message:'Open the link in this browser to sign in.')
 }
 $('#google').onclick=async()=>{
 const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/'}})
 if(error)message(error.message)
 }
 return
 }
 box.innerHTML='<small></small><button id="push">Back up</button><button id="pull">Restore</button><button id="logout">Sign out</button>'
 box.querySelector('small').textContent=user.email+' · Manual sync includes this browser’s profile, list, votes, history and watch status. Local data remains after sign-out.'
 $('#logout').onclick=()=>client.auth.signOut()
 $('#push').onclick=async()=>{
 if(!confirm('Replace your cloud copy with the current browser profile?'))return
 const snapshot=Object.fromEntries(keys.map(k=>[k,read(k,null)]))
 const {error}=await client.from('reelpick_profiles').upsert({user_id:user.id,snapshot,updated_at:new Date().toISOString()})
 message(error?error.message:'Profile backed up.')
 }
 $('#pull').onclick=async()=>{
 const {data,error}=await client.from('reelpick_profiles').select('snapshot').eq('user_id',user.id).maybeSingle()
 if(error||!data)return message(error?.message||'No backup found.')
 if(!confirm('Replace this browser’s profile with the cloud copy?'))return
 const payload=JSON.stringify(data.snapshot)
 JSON.parse(payload,(k,v)=>{if(k==='id'&&!/^tt[0-9]+$/.test(v))throw Error('Invalid title');return v})
 for(const k of keys){if(data.snapshot[k]==null)localStorage.removeItem(k);else write(k,data.snapshot[k])}
 location.reload()
 }
}
function display(){
 root.innerHTML='<div class="line"><select id="avatar" aria-label="Avatar"></select><input maxlength="18" aria-label="Display name" id="nick"><button id="update">Save profile</button></div><div id="cloud" class="line"></div><p id="cloudNote" role="status"></p><div class="line"><button>Watching</button><button>Watched</button><button>History</button></div><div id="shelf"></div>'
 const person=current()
 for(const a of ['🎬','🍿','🎥','🎭','🌟','🪐'])$('#avatar').add(new Option(a,a))
 $('#avatar').value=person.avatar;$('#nick').value=person.name
 $('#update').onclick=()=>{write('reel-person',{name:$('#nick').value.trim()||'Guest',avatar:$('#avatar').value});badge();message('Saved in this browser.')}
 const tabs=all('#profileBody p + .line button')
 tabs.forEach(b=>b.onclick=()=>{
 tabs.forEach(x=>x.classList.toggle('goldText',x===b))
 const items=b.textContent==='History'?read('reel-history',[]):Object.values(read('reel-progress',{})).filter(x=>x.state===b.textContent).map(x=>x.m)
 const shelf=$('#shelf');shelf.replaceChildren()
 if(!items.length)shelf.textContent='No titles yet. Open Details & ticket to update watch status.'
 for(const m of items){
 movies[m.id]=m
 const item=document.createElement('button');item.textContent=m.name+' · '+m.year
 item.dataset.info=m.id;item.onclick=()=>profile.close();shelf.append(item)
 }
 })
 tabs[0].click();cloud()
}
$('#profileBtn').onclick=()=>{display();profile.showModal()}
$('#leave').onclick=()=>profile.close()
init().catch(()=>message('Local profile active.'))
})()
