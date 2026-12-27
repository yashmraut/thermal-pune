'use strict';
const birds=[['Eagle',22,440,.64,1.1,'#895333'],['Falcon',33,220,1.04,2.6,'#53647c'],['Crow',16,115,1.34,3.1,'#202331'],['Pigeon',19,65,1.62,5,'#8994a7']];
let active=false,x=7440,z=7537,y=800,yaw=0,alt=160,goal=160,bank=0,beat=0,bird=birds[2],clock=.73,mode=0,boost=false,elapsed=0;
let keys={},turn=0,lift=0,pinch=0,origin=null,last=0,lastHud=0,lastArea=-1,lastMenu=-1,waiting=0,boostPointer=null;
const fingers=new Map(),found=new Set(),zone=$('zone'),stick=$('stick'),times=['Cycle','Day','Dusk','Night'];
const touchHelp='Drag to steer and climb · Pinch to zoom · Hold Boost';
const keyHelp='Arrows or drag to fly · Wheel or + / − to zoom · Space to boost';
const help=mobile?touchHelp:keyHelp;
let messageUntil=0;
function tell(text,ms=2300){$('notice').textContent=text;messageUntil=performance.now()+ms}
function reset(){
 fingers.clear();keys={};turn=lift=pinch=0;boost=false;boostPointer=null;stick.hidden=true;origin=null;$('boost').classList.remove('on')
}
function route(){
 const dest=atlas.routes[Number(zone.value)];reset();
 x=dest.x;z=dest.z;yaw=dest.yaw;bank=0;alt=goal=155;y=elevation(x,z)+alt;
 lastArea=-1;lastMenu=-1;cursor=25;lastStreet=-10;
}
function menu(){
 active=false;reset();$('view').hidden=true;$('start').hidden=false;
 $('headline').innerHTML='Fly <em>again.</em>';lastMenu=-1;
}
function launch(i){
 reset();bird=birds[i];goal=alt=bird[2];bank=0;beat=0;y=elevation(x,z)+Math.max(alt,cursor);
 active=true;$('start').hidden=true;$('view').hidden=false;$('species').textContent=bird[0];$('tips').textContent=help;
 $('tips').style.opacity=1;waiting=performance.now()+5300;lastArea=-1;lastHud=0;sample=0;frames=0;
 let feathers='';
 for(let j=0;j<11;j++){
  const n=202-j*7;
  feathers+='<path transform="rotate('+(-4.6*j)+' 0 600)" fill="'+bird[5]+'" stroke="#191818" stroke-opacity=".31" stroke-width="1.2" d="M-13 618 Q30 548 '+n+' 582 Q'+(n*.8)+' 602 -12 629"/><path fill="none" transform="rotate('+(-4.6*j)+' 0 600)" d="M0 603Q48 581 '+(n-8)+' 582" stroke="#fff" stroke-opacity=".13"/>'
 }
 $('wings').innerHTML='<g id="left">'+feathers+'</g><g transform="translate(1000 0) scale(-1 1)"><g id="right">'+feathers+'</g></g>';
 $('sky').focus({preventScroll:true})
}
function timeChange(){
 mode=(mode+1)%4;clock=[.73,1.35,3.09,4.71][mode];$('clock').textContent=times[mode];tell(['Day and night cycle','Daylight','Sunset','Night flight'][mode],1200)
}
$('menu').onclick=menu;$('clock').onclick=timeChange;zone.onchange=route;
$('boost').onpointerdown=e=>{
 e.preventDefault();boostPointer=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);boost=true
};
function releaseBoost(e){if(boostPointer===e.pointerId){boostPointer=null;boost=false}}
$('boost').onpointerup=$('boost').onpointercancel=$('boost').onlostpointercapture=releaseBoost;
$('boost').oncontextmenu=e=>e.preventDefault();
const gap=()=>{const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
function anchor(){
 turn=lift=0;stick.hidden=true;
 if(fingers.size===1){
  origin=fingers.values().next().value;
  stick.style.left=origin.x+'px';stick.style.top=origin.y+'px';stick.firstElementChild.style.transform='';stick.hidden=false
 }else if(fingers.size===2)pinch=Math.max(8,gap());
}
$('sky').onpointerdown=e=>{
 if(!active||fingers.size>1)return;
 e.preventDefault();$('sky').setPointerCapture(e.pointerId);
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});anchor()
};
$('sky').onpointermove=e=>{
 if(!fingers.has(e.pointerId))return;
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(fingers.size===2){
  let now=Math.max(8,gap());goal=clamp(goal*pinch/now,25,2600);pinch=now;return
 }
 const span=e.pointerType==='mouse'?95:57,dx=e.clientX-origin.x,dy=e.clientY-origin.y;
 turn=clamp(dx/span,-1,1);lift=clamp(-dy/span,-1,1);
 const len=Math.max(1,Math.hypot(turn,lift));
 stick.firstElementChild.style.transform='translate('+turn*42/len+'px,'+-lift*42/len+'px)'
};
function release(e){if(fingers.delete(e.pointerId))anchor()}
$('sky').onpointerup=$('sky').onpointercancel=$('sky').onlostpointercapture=release;
addEventListener('wheel',e=>{if(active){e.preventDefault();goal=clamp(goal*Math.exp(-e.deltaY*.002),25,2600)}},{passive:false});
onkeydown=e=>{
 if(!active)return;
 if(e.code==='Escape'){menu();return}
 if(e.code.startsWith('Arrow')||e.code==='Space'||['Minus','Equal','NumpadSubtract','NumpadAdd'].includes(e.code)){e.preventDefault();keys[e.code]=1}
};
onkeyup=e=>delete keys[e.code];onblur=reset;
document.addEventListener('visibilitychange',()=>{reset();last=0;sample=frames=0});
const map=$('map').getContext('2d'),pool=[],point=new T.Vector3;
function hud(now,spd){
 $('speed').textContent=Math.round(spd*3.6)+' km/h';$('height').textContent=Math.round(y-elevation(x,z))+' m';
 $('tips').style.opacity=now>waiting?0:1;if(now>messageUntil)$('notice').textContent='';
 const size=mobile?5:10,occupied=[];let num=0,nearest,dist=Infinity;
 function tag(name,u,v,h,special){
  if(num>=size)return;
  point.set(u,elevation(u,v)+h,v).project(camera);
  if(point.z>1||point.z<0||Math.abs(point.x)>1)return;
  let a=(point.x+1)*innerWidth*.5,b=(1-point.y)*innerHeight*.5;
  const width=Math.min(mobile?160:220,18+name.length*(mobile?5.9:7));
  if(b<73||b>innerHeight-110||a<width/2||a>innerWidth-width/2||occupied.some(([r,s,w])=>Math.abs(r-a)<(w+width)/2+4&&Math.abs(s-b)<29))return;
  occupied.push([a,b,width]);
  let node=pool[num++];
  if(!node){node=document.createElement('span');pool.push(node);$('markers').append(node)}
  node.hidden=false;node.className=special?'tag key':'tag';if(node.textContent!==name)node.textContent=name;
  node.style.transform='translate('+Math.round(a)+'px,'+Math.round(b)+'px) translate(-50%,-50%)'
 }
 const range=1500+alt*6,scale=240/range;
 map.fillStyle='#676f67';map.fillRect(0,0,240,240);
 map.drawImage(mapImage,120-(x+13920)*scale,120-(z+16240)*scale,46400*scale,46400*scale);
 for(const s of atlas.sites){
  let dx=s.x-x,dz=s.z-z,d=Math.hypot(dx,dz);
  if(d<165&&!found.has(s.name)){found.add(s.name);tell('Discovered · '+s.name)}
  if(!found.has(s.name)&&d<dist){dist=d;nearest=s}
  if(d<2100)tag(s.name,s.x,s.z,45,true);
  map.beginPath();map.arc(120+dx*scale,120+dz*scale,6,0,7);map.fillStyle=found.has(s.name)?'#a5f6b9':'#ffda7e';map.fill();map.strokeStyle='#524833';map.stroke()
 }
 map.save();map.translate(120,120);map.rotate(yaw);map.beginPath();map.moveTo(0,-18);map.lineTo(12,14);map.lineTo(0,8);map.lineTo(-12,14);map.closePath();map.lineWidth=4;map.strokeStyle='#21303a';map.stroke();map.fillStyle='white';map.fill();map.restore();
 $('score').textContent=found.size+' / '+atlas.sites.length;
 if(nearest){
  let a=Math.atan2(nearest.x-x,z-nearest.z)-yaw;a=Math.atan2(Math.sin(a),Math.cos(a));
  $('goal').textContent=(Math.abs(a)<.21?'↑ ':a<0?'← ':'→ ')+nearest.name+' · '+(dist<1000?Math.round(dist)+' m':(dist/1000).toFixed(1)+' km')
 }else $('goal').textContent='All landmarks discovered';
 for(const zone of zones.values())for(const [name,u,v,h] of zone.labels){
  if(num>=size)break;
  const d=(u-x)**2+(v-z)**2;
  if(d<(h>50?1800**2:770**2))tag(name,u,v,h,false)
 }
 for(let j=num;j<pool.length;j++)pool[j].hidden=true
}
function frame(now){
 requestAnimationFrame(frame);if(document.hidden)return;
 if(!active&&lastMenu>0&&now-lastMenu<135)return;
 if(!active)lastMenu=now;
 const dt=last?Math.min(.08,(now-last)*.001):.016;last=now;
 let fast=boost||!!keys.Space,spd=bird[1]*(fast?3:1);
 if(active){
  const steer=turn+(keys.ArrowRight||0)-(keys.ArrowLeft||0);
  const climb=lift+(keys.ArrowUp||keys.Minus||keys.NumpadSubtract||0)-(keys.ArrowDown||keys.Equal||keys.NumpadAdd||0);
  goal=clamp(goal*Math.exp(climb*dt),25,2600);alt=mix(alt,goal,dt*3);
  bank=mix(bank,steer,dt*5);yaw+=bird[3]*bank*dt;
  x+=Math.sin(yaw)*dt*spd;z-=Math.cos(yaw)*dt*spd;
  if(x< -13900||x>32460||z< -16220||z>30140){yaw+=Math.PI;x=clamp(x,-13899,32459);z=clamp(z,-16219,30139)}
  beat+=dt*bird[4]*(fast?9:5);elapsed+=dt;if(!mode)clock+=dt*.026;
  adapt(now);
  const offset=65+Math.sin(beat)*(fast?40:16);
  for(const id of ['left','right'])$(id).setAttribute('transform','translate(0 '+offset+')');
  $('boost').classList.toggle('on',fast)
 }
 if(lastArea<0||now-lastArea>190){stream(x,z,alt);lastArea=now}
 const floor=elevation(x,z);
 y=Math.max(floor+cursor-4,mix(y,floor+Math.max(alt,cursor),dt*5));
 camera.position.set(x,y+Math.sin(beat)*.45,z);camera.rotation.set(-.28-Math.min(.95,alt/1650),-yaw,-bank*.34,'YXZ');
 illuminate(elapsed,clock,alt);traffic(x,z,alt,elapsed);
 shadows(now);renderer.render(scene,camera);
 if(active&&now-lastHud>(mobile?110:74)){hud(now,spd);lastHud=now}
}
$('sky').addEventListener('webglcontextlost',e=>{e.preventDefault();menu();$('hint').textContent='Graphics paused. Reload to resume.'});
async function boot(){
 await startWorld();
 zone.replaceChildren(...atlas.routes.map((p,i)=>new Option(p.name,i)));
 zone.disabled=false;zone.value='0';route();
 for(let [i,[name,speed,height]] of birds.entries()){
  const btn=document.createElement('button');btn.innerHTML='<i class="bird b'+i+'"></i>'+name+'<small>'+speed+' m/s · '+height+' m</small>';
  btn.onclick=()=>launch(i);$('choices').append(btn)
 }
 $('hint').textContent=help;frame(performance.now())
}
boot().catch(e=>{console.error(e);$('hint').innerHTML='Could not load the map. <a href="./">Try again</a> or open the Unity edition.'})
