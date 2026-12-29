(()=>{
const panel=$('#profile'),root=$('#profileBody'),badge=$('#profileBtn')
let client,user,ready=false,loading=true,data={},version=null,queue=Promise.resolve(),generation=0,pending=0
const note=document.createElement('div')
note.setAttribute('role','status');note.id='syncNotice';document.body.append(note)
function notify(text){
 note.textContent=text
 if($('#authMsg'))$('#authMsg').textContent=text
}
function refresh(){
 saved=data['reel-list']||{}
 window.replaceVotes(data['night-votes']||{})
 sync()
 const p=data['reel-person']
 badge.textContent=user?(p?.avatar||'🎬')+' '+(p?.name||'My profile'):'Guest · Sign in'
}
const valid=m=>m&&typeof m.id==='string'&&/^tt[0-9]+$/.test(m.id)&&typeof m.name==='string'&&Array.isArray(m.genres)
function validate(d){
 for(const m of Object.values(d['reel-list']||{}))if(!valid(m))throw Error()
 for(const m of d['reel-history']||[])if(!valid(m))throw Error()
 for(const k of ['night-votes','reel-progress'])for(const x of Object.values(d[k]||{}))if(!valid(x.m))throw Error()
 return d
}
async function read(uid,g){
 const {data:row,error}=await client.from('reelpick_profiles').select('snapshot,updated_at').eq('user_id',uid).maybeSingle()
 if(g!==generation)return
 if(error)throw error
 data=validate(row?.snapshot||{});version=row?.updated_at||null;ready=true;refresh()
}
function change(key,val,id){
 if(!window.member())return
 const g=generation,uid=user.id
 const apply=d=>{
 if(key==='reel-history')d[key]=[val,...(d[key]||[]).filter(x=>x.id!==val.id)].slice(0,30)
 else if(id){d[key]??={};if(val)d[key][id]=val;else delete d[key][id]}
 else d[key]=val
 }
 apply(data);refresh();pending++;notify('Saving…')
 queue=queue.then(async()=>{
 for(let i=0;i<4;i++){
 if(g!==generation)return
 const table=client.from('reelpick_profiles')
 const {data:row,error}=await table.select('snapshot,updated_at').eq('user_id',uid).maybeSingle()
 if(g!==generation)return
 if(error)throw error
 const snapshot=validate(row?.snapshot||{})
 apply(snapshot)
 const updated_at=new Date(Math.max(Date.now(),Date.parse(row?.updated_at||0)+1)).toISOString()
 const write=row?table.update({snapshot,updated_at}).eq('user_id',uid).eq('updated_at',row.updated_at):table.insert({user_id:uid,snapshot,updated_at})
 const result=await write.select('updated_at')
 if(result.error?.code==='23505')continue
 if(result.error)throw result.error
 if(!result.data.length)continue
 if(g===generation&&pending===1){data=snapshot;version=updated_at;refresh();notify('')}
 return
 }
 throw Error()
 }).catch(async()=>{if(g===generation){notify('Could not save. Check your connection and try again.');try{await read(uid,g)}catch{ready=false}}}).finally(()=>{if(g===generation)pending--})
}
window.member=()=>{
 if(user&&ready)return true
 display();if(!panel.open)panel.showModal()
 return false
}
window.changeProfile=change
window.addProgress=m=>{
 const picker=document.createElement('select')
 picker.setAttribute('aria-label','Watch status')
 for(const s of ['Watch status','Watching','Watched'])picker.add(new Option(s,s))
 picker.value=data['reel-progress']?.[m.id]?.state||'Watch status'
 picker.onchange=()=>{
 if(!window.member()){picker.selectedIndex=0;return}
 change('reel-progress',picker.selectedIndex?{m,state:picker.value}:null,m.id)
 }
 $('#studio .bio .line').append(picker)
}
function display(){
 $('#profile h2').textContent=user?'My profile':'Welcome to Reelpick'
 root.innerHTML='<p id="authMsg" role="status"></p>'
 if(user){
 const p=data['reel-person']||{}
 root.insertAdjacentHTML('beforeend','<small id="account"></small><div class="line"><button id="logout">Sign out</button></div>')
 $('#account').textContent=user.email
 $('#logout').onclick=async()=>{
 await queue
 const {error}=await client.auth.signOut({scope:'local'})
 if(error)notify('Sign-out failed. Try again.')
 else location.replace('/')
 }
 if(!ready){$('#authMsg').textContent=loading?'Loading your profile…':'Sync unavailable. Reload to retry.';return}
 root.insertAdjacentHTML('beforeend','<div class="line"><select id="avatar" aria-label="Avatar"></select><input maxlength="18" aria-label="Display name" id="nick"><button id="update">Save profile</button></div><small>Changes sync automatically. History includes your last 30 recommendation searches.</small><div class="line" id="statuses"><button>Watching</button><button>Watched</button><button>History</button></div><div id="shelf"></div>')
 for(const a of ['🎬','🍿','🎥','🎭','🌟','🪐'])$('#avatar').add(new Option(a,a))
 $('#avatar').value=p.avatar||'🎬';$('#nick').value=p.name||''
 $('#update').onclick=()=>change('reel-person',{name:$('#nick').value.trim()||'My profile',avatar:$('#avatar').value})
 const tabs=all('#statuses button')
 tabs.forEach(b=>b.onclick=()=>{
 tabs.forEach(x=>x.classList.toggle('goldText',x===b))
 const items=b.textContent==='History'?data['reel-history']||[]:Object.values(data['reel-progress']||{}).filter(x=>x.state===b.textContent).map(x=>x.m)
 const shelf=$('#shelf');shelf.replaceChildren()
 if(!items.length)shelf.textContent='No titles yet.'
 for(const m of items){
 movies[m.id]=m
 const item=document.createElement('button');item.textContent=m.name+' · '+m.year
 item.dataset.info=m.id;item.onclick=()=>panel.close();shelf.append(item)
 }
 })
 tabs[0].click();return
 }
 root.insertAdjacentHTML('beforeend','<p>Browse as a guest or sign in to sync your watchlist, viewing history and Movie DNA.</p><div class="loginBox"><input id="email" type="email" autocomplete="email" placeholder="Email address" required aria-label="Email address"><input type="password" id="passcode" autocomplete="current-password" placeholder="Password" aria-label="Password"><button class="primary" id="login">Sign in</button><button id="join">Create account</button><button id="magic">Email me a sign-in link</button></div><button id="guest">Continue as guest</button>')
 $('#guest').onclick=()=>panel.close()
 if(!client){$('.loginBox').hidden=true;$('#authMsg').textContent=loading?'Connecting…':'Sign-in unavailable. Please try again later.';return}
 async function submit(mode){
 const email=$('#email').value.trim(),password=$('#passcode').value
 if(!$('#email').reportValidity())return
 if(mode!=='magic'&&(!password||(mode==='join'&&password.length<8))){$('#authMsg').textContent='Enter a password. New accounts require at least 8 characters.';return}
 const buttons=all('.loginBox button');buttons.forEach(b=>b.disabled=true)
 const msg=$('#authMsg');msg.textContent='Please wait…'
 try{
 const options={emailRedirectTo:location.origin+'/'}
 const {data:result,error}=await (mode==='join'?client.auth.signUp({email,password,options}):mode==='magic'?client.auth.signInWithOtp({email,options}):client.auth.signInWithPassword({email,password}))
 msg.textContent=error?error.message:result.session?'Signed in.':'Check your inbox and open the link in this browser.'
 }catch{msg.textContent='Connection failed. Please retry.'}finally{buttons.forEach(b=>b.disabled=false)}
 }
 for(const mode of ['login','join','magic'])$('#'+mode).onclick=()=>submit(mode)
 $('#passcode').onkeydown=e=>{if(e.key==='Enter')submit('login')}
}
badge.onclick=()=>{display();panel.showModal()}
$('#leave').onclick=()=>panel.close()
async function session(next){
 if(!loading&&user?.id===next?.id)return
 const old=user,g=++generation
 user=next;data={};ready=false;pending=0;loading=!!user;refresh();notify('')
 if(old){dialog.close();$('#night').close();panel.close();$('#list').replaceChildren();root.replaceChildren()}
 if(user){
 try{
 await read(user.id,g)
 if(g!==generation)return
 panel.close();root.replaceChildren()
 const m=movies[$('article [data-save]')?.dataset.save]
 if(m&&$('a[href="#discover"]'))change('reel-history',m)
 }catch{notify('Profile unavailable. Reload to retry.')}
 }
 if(g===generation){loading=false;if(panel.open)display()}
}
window.addEventListener('focus',async()=>{
 if(!user||!ready||pending)return
 const g=generation
 const {data:row,error}=await client.from('reelpick_profiles').select('updated_at,snapshot').eq('user_id',user.id).maybeSingle()
 if(!error&&row&&g===generation&&!pending&&row.updated_at!==version){version=row.updated_at;data=validate(row.snapshot);refresh();if(dialog.open)render($('#list'),Object.values(saved))}
})
window.addEventListener('pageshow',e=>{if(e.persisted)location.replace('/')})
async function init(){
 const cfg=await fetch('/api/config').then(r=>r.json())
 if(!cfg.url)throw Error()
 await new Promise((resolve,reject)=>{
 const script=document.createElement('script')
 script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js'
 script.crossOrigin='anonymous'
 script.integrity='sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p'
 script.onload=resolve;script.onerror=reject;document.head.append(script)
 })
 client=window.supabase.createClient(cfg.url,cfg.key,{auth:{flowType:'pkce'}})
 client.auth.onAuthStateChange((event,s)=>{setTimeout(()=>session(s?.user),0)})
}
refresh()
init().catch(()=>{loading=false;if(panel.open)display()})
})()
