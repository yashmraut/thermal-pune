'use strict';
const T=THREE,$=id=>document.getElementById(id);
const mobile=matchMedia('(pointer:coarse)').matches||innerWidth<760;
const renderer=new T.WebGLRenderer({canvas:$('sky'),alpha:false,antialias:false,powerPreference:'high-performance'});
const scene=new T.Scene,camera=new T.PerspectiveCamera(65,1,1,30000);
let res=mobile?1.2:1.35,frames=0,sample=0;
function resize(){
 const w=innerWidth,h=innerHeight,limit=Math.sqrt((mobile?930000:2400000)/(w*h));
 renderer.setPixelRatio(Math.min(devicePixelRatio,res,limit));
 renderer.setSize(w,h,false);
 camera.aspect=w/h;camera.fov=w<h?78:65;camera.updateProjectionMatrix()
}
function adapt(now){
 if(!sample)sample=now;
 frames++;
 if(now-sample>1800){
  let fps=frames*1000/(now-sample),prev=res;
  if(fps<26)res=Math.max(.63,res-.16);
  else if(fps>48)res=Math.min(mobile?1.5:1.7,res+.08);
  if(prev!==res)resize();
  sample=now;frames=0
 }
}
addEventListener('resize',resize);resize();
const sky=new T.Mesh(new T.SphereGeometry(12500,32,20),skyMat);
sky.renderOrder=-3;scene.add(sky);
let mapImage,atlas,worker,land=[],zones=new Map,loading=new Set,errors=new Map,needed=[],models={},cursor=0;
const solid=landscape(),leaves=landscape(false,true),crown=canopy();
const pics=new T.TextureLoader();
function texture(url){
 return pics.loadAsync('city/'+url+'.webp?v=5').then(t=>{t.anisotropy=2;return t})
}
function terrain(){
 const coarse=[];
 for(let i=0;i<160;i+=4)for(let j=0;j<160;j+=4){
  const k=i*161+j;
  coarse.push(k,k+644,k+4,k+644,k+648,k+4)
 }
 const distant=new T.Uint16BufferAttribute(coarse,1);
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){
  let x=(5*i-3.5)*S,z=(5*j-4.5)*S;
  const g=new T.PlaneGeometry(5*S,5*S,160,160);
  g.rotateX(-Math.PI/2);g.translate(x,0,z);
  const a=g.attributes.position;
  for(let k=0;k<a.count;k++)a.setY(k,elevation(a.getX(k),a.getZ(k))-.45);
  let mat=landscape(true);
  mat.uniforms.photo.value=mat.uniforms.cover.value=U.region.value;
  const mesh=new T.Mesh(g,mat);mesh.renderOrder=2;
  scene.add(mesh);land.push({x,z,id:''+i+j,mesh,mat,distant,full:g.index})
 }
}
let photoRequest=false;
function loadLand(x,z){
 if(active&&!photoRequest&&zones.size){
  photoRequest=true;
  texture('pune-walls').then(tex=>{
   U.facades.value=tex;U.mapped.value=1;
  }).catch(()=>console.warn('Using generated surfaces'))
 }
 let nearest=land.map(t=>[t,Math.hypot(Math.max(0,Math.abs(t.x-x)-5800),Math.max(0,Math.abs(t.z-z)-5800))]).sort((a,b)=>a[1]-b[1]);
 for(let [t,d] of nearest){
  t.mesh.visible=d<(mobile?5600:10000);
  t.mesh.geometry.setIndex(d>(mobile?1700:3200)?t.distant:t.full);
  if(d>5200&&t.loaded){
   for(let k of ['photo','cover']){const u=t.mat.uniforms[k];if(u.value!==U.region.value)u.value.dispose();u.value=U.region.value}
   t.mat.uniforms.masked.value=t.mat.uniforms.loaded.value=0;t.loaded=false
  }
 }
 for(let [t,d] of nearest.slice(0,mobile?3:4)){
  if(d>(mobile?850:1600)||t.loaded||t.loading||t.retry>performance.now())continue;
  if(nearest.some(([a])=>a.loading))break;
  t.loading=true;
  Promise.allSettled([texture('m'+t.id),texture('c'+t.id)]).then(([a,b])=>{
   t.loading=false;t.loaded=true;
   if(a.value){t.mat.uniforms.photo.value=a.value;t.mat.uniforms.loaded.value=1}
   if(b.value){t.mat.uniforms.cover.value=b.value;t.mat.uniforms.masked.value=1}
  })
 }
}
function surface(data){
 if(!data)return null;
 const g=new T.BufferGeometry,b=new T.InterleavedBuffer(data.vertices,7);
 g.setAttribute('position',new T.InterleavedBufferAttribute(b,3,0));
 g.setAttribute('detail',new T.InterleavedBufferAttribute(b,4,3));
 g.setIndex(new T.BufferAttribute(data.indices,1));
 let m=new T.Mesh(g,solid);m.visible=false;scene.add(m);return m
}
const temp=new T.Object3D;
function grove(p){
 if(!p.length)return null;
 const step=mobile?6:3,m=new T.InstancedMesh(crown,leaves,Math.ceil(p.length/step));
 let n=0;
 for(let j=0;j<p.length;j+=step){
  let a=p[j],b=p[j+1],c=p[j+2],seed=Math.abs(Math.sin(a*4.52+c*6.11)),r=2.9+seed*4.0;
  temp.position.set(a,b+r*1.14,c);temp.rotation.set(0,seed*6,0);temp.scale.set(r*.94,r*1.25,r);
  temp.updateMatrix();m.setMatrixAt(n,temp.matrix);m.setColorAt(n++,new T.Color().setRGB(.18+.16*seed,.31+.13*seed,.115+.103*seed))
 }
 m.visible=false;scene.add(m);return m
}
function drop(m,shared=false){
 if(!m)return;
 scene.remove(m);if(!shared)m.geometry.dispose();else m.dispose()
}
function discard(id){
 let a=zones.get(id);if(!a)return;
 for(let b of a.parts){drop(b.mesh);drop(b.pavement)}
 drop(a.trees,true);zones.delete(id)
}
function receive({data:d}){
 loading.delete(d.id);revision++;
 if(d.error){errors.set(d.id,performance.now()+5000);console.warn(d.id,d.error);return}
 if(!needed.includes(d.id))return;
 if(d.model){models[d.id]=surface(d.model);return}
 for(let b of d.parts){
  b.mesh=surface(b.city);b.pavement=surface(b.roads);delete b.city;delete b.roads
 }
 d.trees=grove(d.forest);delete d.forest;zones.set(d.id,d)
}
function ask(id){
 if(loading.has(id)||zones.has(id)||models[id]||errors.get(id)>performance.now())return;
 loading.add(id);worker.postMessage({id})
}
function stream(x,z,alt){
 const a=Math.floor(x/S),b=Math.floor(z/S),list=[];
 for(let i=Math.max(-6,a-1);i<=Math.min(13,a+1);i++)for(let j=Math.max(-7,b-1);j<=Math.min(12,b+1);j++){
  const dx=Math.max(0,Math.abs((i+.5)*S-x)-S*.5),dz=Math.max(0,Math.abs((j+.5)*S-z)-S*.5);
  const dist=Math.hypot(dx,dz);
  if(dist<(mobile?1670:2350))list.push([i+'_'+j,dist])
 }
 needed=list.sort((a,b)=>a[1]-b[1]).map(p=>p[0]);
 if(Math.hypot(x-17000,z-3450)<3700)needed.splice(1,0,'campus');
 needed.splice(1,0,'icons');
 for(let id of zones.keys())if(!needed.includes(id))discard(id);
 if(!needed.includes('campus')&&models.campus){drop(models.campus);delete models.campus}
 for(let id of needed){if(loading.size>=2||(!active&&id!==needed[0]&&id!=="icons"))break;ask(id)}
 for(let id of Object.keys(models))models[id].visible=true;
 if(active||performance.now()>1800)loadLand(x,z);
 walls(x,z);
 const range=mobile?(res<.92?1150:1620):2300;
 let safe=22;
 for(let zone of zones.values()){
  let close=false;
  for(let b of zone.parts){
   const dx=Math.abs(b.x-x),dz=Math.abs(b.z-z),d=Math.hypot(dx,dz);
   if(b.mesh)b.mesh.visible=d<(alt>1450?range*.8:range);
   if(b.pavement)b.pavement.visible=d<range*.84&&alt<1350;
   if(d<1300)close=true;
   if(dx<360&&dz<360)safe=Math.max(safe,b.max+9)
  }
  if(zone.trees)zone.trees.visible=close&&alt<950
 }
 for(const [u,v,w,h] of atlas.boxes)if(Math.abs(x-u)<w+70&&Math.abs(z-v)<h+70)safe=Math.max(82,safe);
 cursor=safe
}
const autos=new T.InstancedMesh(new T.BoxGeometry(1.96,1.46,4.3),new T.MeshBasicMaterial(),mobile?80:220);
autos.frustumCulled=false;autos.count=0;scene.add(autos);
const paint=[0xede9dd,0x8d9bb0,0xc34d36,0xe5ad49,0x414450];
function traffic(x,z,alt,time){
 let n=0;
 if(alt<570)for(let zone of zones.values()){
  const a=zone.cars;
  for(let i=0;i<a.length&&n<autos.instanceMatrix.count;i+=5){
   if(Math.abs(a[i]-x)>850||Math.abs(a[i+1]-z)>850)continue;
   let dx=a[i+2]-a[i],dz=a[i+3]-a[i+1],len=Math.hypot(dx,dz);
   let u=(time*10/len+Math.abs(a[i]*.071))%1,ofs=a[i+4]*.22;
   let sx=a[i]+dx*u+dz/len*ofs,sz=a[i+1]+dz*u-dx/len*ofs;
   temp.position.set(sx,elevation(sx,sz)+1.22,sz);temp.rotation.set(0,Math.atan2(dx,dz),0);temp.scale.setScalar(Math.min(1,u*12,(1-u)*12));
   temp.updateMatrix();autos.setMatrixAt(n,temp.matrix);autos.setColorAt(n++,new T.Color(paint[(i/5)%5]).multiplyScalar(.24+.76*U.light.value))
  }
 }
 autos.count=n;autos.instanceMatrix.needsUpdate=true;if(n)autos.instanceColor.needsUpdate=true
}
function illuminate(time,angle,alt){
 const s=Math.sin(angle),day=clamp(.5+s*1.05,0,1),warm=(1-Math.abs(day*2-1))*.7+Math.max(0,1-Math.abs(s)*1.4)*.3;
 U.sec.value=time;U.light.value=day;U.warm.value=warm;
 U.sun.value.set(Math.cos(angle),.14+day*.8,-.48).normalize();
 U.haze.value.setRGB(mix(.09,.79,day)+warm*.34,mix(.13,.865,day)+warm*.06,mix(.24,.92,day)-warm*.13);
 U.density.value=.00039/(1+alt/1550);
 sky.position.copy(camera.position)
}
async function startWorld(){
 [atlas,H,U.region.value]=await Promise.all([fetch('city/atlas.json').then(r=>r.json()),unpack('h').then(b=>new Int16Array(b)),texture('region')]);
 mapImage=U.region.value.image;
 worker=new Worker('district.js?v=4');
 worker.onmessage=receive;
 worker.postMessage({boxes:atlas.boxes,h:H});
 terrain()
}
const panels=[['Akurdi',69,-7511,.62,.784,36,4.15,6,116,243,266,313],['Nigdi',-731,-8432,.66,.75,29,2.6,11,131,309,187,353]];
function walls(x,z){
 for(const p of panels){
  const [name,a,b,dx,dz,len,h,count,l,t,r,bt]=p;
  const near=Math.hypot(a-x,b-z)<530;
  if(p.mesh){p.mesh.visible=near;p.mesh.material.color.setScalar(.12+.88*U.light.value);continue}
  if(!near)continue;
  const g=new T.PlaneGeometry(len,h,count,1),pos=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<pos.count;i++){
   const j=i%(count+1),top=i<=count,u=a+dx*len*j/count,v=b+dz*len*j/count;
   pos.setXYZ(i,u,elevation(u,v)+(top?h:-.24),v);
   uv.setXY(i,(j%2?r:l)/1280,1-(top?t:bt)/640)
  }
  const map=pics.load('city/'+name+'.jpg');map.colorSpace=T.SRGBColorSpace;
  p.mesh=new T.Mesh(g,new T.MeshBasicMaterial({map,side:T.DoubleSide}));scene.add(p.mesh)
 }
}

// Reuse a local light-space depth map between flights over the same block.
const span=mobile?710:1160,size=mobile?1024:2048;
const lamp=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,1,2400);
const depth=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size)});
const caster=new T.MeshDepthMaterial({side:T.DoubleSide});
let stamp=-1,revision=0,done=-1;
const shadowAnchor=new T.Vector3(1e6,0,0),dir=new T.Vector3();
function shadows(now){
 U.shade.value=0;
 if(alt>760||U.light.value<.12||!zones.size)return;
 const focus=new T.Vector3(x+Math.sin(yaw)*span*.2,elevation(x,z),z-Math.cos(yaw)*span*.2);
 if(stamp<0||shadowAnchor.distanceTo(focus)>span||((now-stamp>550)&&(done!==revision||shadowAnchor.distanceTo(focus)>span*.18||dir.distanceTo(U.sun.value)>.1))){
  stamp=now;done=revision;shadowAnchor.copy(focus);dir.copy(U.sun.value);
  lamp.position.copy(shadowAnchor).addScaledVector(dir,1100);lamp.lookAt(shadowAnchor);lamp.updateMatrixWorld();
  sky.visible=autos.visible=false;
  scene.overrideMaterial=caster;renderer.setRenderTarget(depth);renderer.render(scene,lamp);
  renderer.setRenderTarget(null);scene.overrideMaterial=null;sky.visible=autos.visible=true;
  U.sunMatrix.value.multiplyMatrices(lamp.projectionMatrix,lamp.matrixWorldInverse);
  U.depthMap.value=depth.depthTexture;
 }
 U.shade.value=U.light.value*clamp((760-alt)/400,0,1)
}

// Two crossing crown profiles and a horizontal canopy for high flyovers.
function canopy(){
 const g=new T.BufferGeometry(),v=[],uv=[],idx=[];
 for(let i=0;i<3;i++){
  for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   v.push(...(i===0?[x,y,0]:i===1?[0,y,x]:[x,.24,y]));
   uv.push((x+1)/2,(y+1)/2)
  }
  let k=i*4;idx.push(k,k+1,k+2,k,k+2,k+3)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d');let seed=122;
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 ctx.fillStyle='#59473a';ctx.fillRect(61,65,6,63);
 for(let j=0;j<86;j++){
  const a=rand()*6.283,r=Math.sqrt(rand()),x=64+Math.cos(a)*r*48,y=51+Math.sin(a)*r*37;
  const level=165+rand()*67-y*.92;
  for(let k=0;k<63;k++){
   let dx=rand()*23-11,dy=rand()*20-10,l=level+rand()*55-dy*3;
   ctx.fillStyle='rgb('+l+','+l+','+l+')';ctx.fillRect(x+dx,y+dy,1+rand()*4,1+rand()*4)
  }
 }
 U.foliage.value=new T.CanvasTexture(canvas);return g
}
caster.onBeforeCompile=s=>{
 s.uniforms.treeMask=U.foliage;
 s.vertexShader='varying vec2 leafUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nleafUV=uv;\n#else\nleafUV=vec2(0.);\n#endif\n');
 s.fragmentShader='uniform sampler2D treeMask;varying vec2 leafUV;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(leafUV.x>0.&&texture2D(treeMask,leafUV).a<.4)discard;')
}
