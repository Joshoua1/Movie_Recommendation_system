(()=>{
const canvas=document.querySelector('#cinema')
const heading=document.querySelector('#discover h2')

if(!window.THREE){canvas.hidden=true;return}
const T=THREE,scene=new T.Scene(),cam=new T.OrthographicCamera(-5,5,2.5,-2.5,.1,50)
cam.position.set(0,3,18);cam.lookAt(0,0,0)
let renderer
try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})}catch{canvas.hidden=true;return}
renderer.setSize(380,190,false)
const light=(color,p,x,y,z)=>{
 const l=new T.DirectionalLight(color,p);l.position.set(x,y,z);scene.add(l)
}
scene.add(new T.HemisphereLight(0xfff2e0,0x976077,1.65))
light(0xffedd2,2.4,-4,7,4);light(0xffae47,4,2,3,-5);light(0xabcaff,1.1,5,1,3)
function place(parent,obj,x=0,y=0,z=0){
 parent.add(obj);obj.position.set(x,y,z);return obj
}
const group=(p,...xyz)=>place(p,new T.Group(),...xyz)
const material=(color,metalness=0)=>new T.MeshStandardMaterial({color,metalness,roughness:.38})
const milk=material(0xfff6db),red=material(0xda1334),black=material(0x161625),silver=material(0xbac4d4,.37),gold=material(0xffb82c,.2)
const mesh=(p,geo,mat,...xyz)=>place(p,new T.Mesh(geo,mat),...xyz)
const box=(p,m,w,h,d,...xyz)=>mesh(p,new T.BoxGeometry(w,h,d),m,...xyz)
const tube=(p,m,a,b,h,...xyz)=>mesh(p,new T.CylinderGeometry(a,b,h,64),m,...xyz)
const ring=(p,m,r,w,...xyz)=>mesh(p,new T.TorusGeometry(r,w,10,64),m,...xyz)
const root=group(scene)
const tub=group(root,-.88,-.18,0)
tub.rotation.z=.17
const stripe=new T.CylinderGeometry(1.12,.76,2.42,80,1,true)
stripe.clearGroups()
for(let i=0;i<20;i++)stripe.addGroup(i*24,24,i%2)
mesh(tub,stripe,[red,milk])
for(const [y,r] of [[1.21,1.12],[-1.21,.76]])ring(tub,milk,r,.065,0,y,0).rotation.x=Math.PI/2
let seed=73
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const corn=new T.InstancedMesh(new T.DodecahedronGeometry(1,1),material(0xffffff),400)
tub.add(corn)
const tmp=new T.Object3D()
for(let i=0;i<100;i++){
 const angle=i*2.4,r=Math.sqrt(i/100)*1.03,x=r*Math.cos(angle),z=r*Math.sin(angle),y=1.28+.49*(1-r*r)+rand()*.15
 for(let j=0;j<4;j++){
 tmp.position.set(x+rand()*.19-.095,y+rand()*.18-.09,z+rand()*.19-.095)
 tmp.scale.set(.105+rand()*.066,.12+rand()*.063,.14)
 tmp.rotation.set(rand()*4,rand()*5,rand()*6);tmp.updateMatrix()
 corn.setMatrixAt(i*4+j,tmp.matrix)
 corn.setColorAt(i*4+j,new T.Color([0xffcb59,0xffdf8b,0xffefbd,0xfff4c7][j]))
 }
}
const cup=group(root,1.08,-.11,-.4)
cup.rotation.z=-.16
tube(cup,red,.78,.52,2.72)
tube(cup,milk,.83,.84,.13,0,1.37)
tube(cup,milk,.7,.77,.13,0,1.48)
tube(cup,gold,.665,.628,.38,0,-.06)
for(let i=0;i<6;i++)tube(cup,i%2?red:milk,.066,.066,.16,.12+i*.019,1.6+i*.158).rotation.z=-.12
const reel=group(root,-2.92,-.41,.35)
reel.rotation.set(-.12,.34,-.15)
const disk=new T.Shape()
disk.absarc(0,0,1.13,0,2*Math.PI)
for(let i=0;i<6;i++){
 const a=i*2*Math.PI/5,r=i===5?0:.69,hole=new T.Path()
 hole.absarc(r*Math.cos(a),r*Math.sin(a),i===5?.14:.29,0,2*Math.PI,true)
 disk.holes.push(hole)
}
for(const z of [-.22,.22])mesh(reel,new T.ExtrudeGeometry(disk,{depth:.05,bevelThickness:.023,bevelSize:.022,bevelSegments:2}),silver,0,0,z)
tube(reel,black,1.06,1.06,.4).rotation.x=Math.PI/2
ring(reel,gold,.22,.045,0,0,.31);ring(reel,silver,1.07,.035,0,0,.31)
const slate=group(root,2.71,-.79,.65)
slate.rotation.set(-.08,-.29,-.13)
box(slate,black,2.35,1.47,.22)
for(const y of [-.42,-.06,.29])box(slate,milk,2.03,.028,.025,0,y,.12)
for(const x of [-.48,.42])box(slate,milk,.03,.7,.025,x,-.06,.12)
const hinge=group(slate,-1.16,1.04)
for(const top of [false,true]){
 const p=top?hinge:slate,x=top?1.16:0,y=top?.15:.88
 box(p,black,2.36,.31,.25,x,y)
 for(let i=-2;i<=2;i++)box(p,milk,.21,.325,.26,x+i*.44,y).rotation.z=top?.45:-.45
}
tube(slate,gold,.095,.095,.09,-1.05,.95,.17).rotation.x=Math.PI/2
let frame=0,tx=0,ty=0
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function draw(){
 root.rotation.y+=(tx-root.rotation.y)*.13
 root.rotation.x+=(ty-root.rotation.x)*.13
 hinge.rotation.z=.34+root.rotation.y*.65
 reel.rotation.z=-.15+root.rotation.y*1.8
 renderer.render(scene,cam)
 frame=Math.abs(tx-root.rotation.y)+Math.abs(ty-root.rotation.x)>.002?requestAnimationFrame(draw):0
}
draw()
const stage=canvas.parentElement
stage.classList.add('ready')
let pulse
stage.querySelectorAll('button').forEach((button,i)=>{
 const object=[reel,tub,cup,slate][i]
 function animate(){
  if(reduced.matches)return
  cancelAnimationFrame(pulse);cup.rotation.z=-.16;tub.rotation.z=.17;hinge.rotation.z=.34;reel.rotation.z=-.15
  for(const item of [reel,tub,cup,slate])item.scale.setScalar(1)
  const start=performance.now()
  function tick(now){
   const t=Math.min(1,(now-start)/480),v=Math.sin(Math.PI*t)
   object.scale.setScalar(1+.095*v)
   if(i===0)reel.rotation.z=-.15+root.rotation.y*1.8+t*Math.PI*2
   if(i===1)tub.rotation.z=.17+.1*v
   if(i===2)cup.rotation.z=-.16-.1*v
   if(i===3)hinge.rotation.z=(.34+root.rotation.y*.65)*(1-v)
   renderer.render(scene,cam)
   if(t<1)pulse=requestAnimationFrame(tick)
  }
  pulse=requestAnimationFrame(tick)
 }
 button.addEventListener('pointerenter',animate)
 button.addEventListener('click',animate)
})
function move(x,y){
 if(reduced.matches)return
 tx=x;ty=y
 if(!frame)frame=requestAnimationFrame(draw)
}
stage.addEventListener('pointermove',e=>{
 const r=stage.getBoundingClientRect()
 move(((e.clientX-r.left)/r.width-.5)*.42,((e.clientY-r.top)/r.height-.5)*.19)
})
stage.addEventListener('pointerleave',()=>move(0,0))
})()
