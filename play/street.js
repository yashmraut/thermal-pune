// Merge small parts once. Each model type costs one draw regardless of population.
function streetBatch(limit,build){
 const xyz=[],rgb=[],joint=[];
 function part(color,x,y,z,w,h,d,shape=0,tilt=0,walk=0){
  let g=shape?new T.CylinderGeometry(.5,.5,1,shape,1).rotateZ(tilt):new T.BoxGeometry().rotateX(tilt);
  g.scale(w,h,d).translate(x,y,z);
  const p=g.attributes.position,c=new T.Color(color);
  for(const i of g.index.array){
   xyz.push(p.getX(i),p.getY(i),p.getZ(i));rgb.push(c.r,c.g,c.b);joint.push(walk)
  }
 }
 build(part);
 const g=new T.BufferGeometry;
 for(let [name,v,k] of [['position',xyz,3],['color',rgb,3],['joint',joint,1]])g.setAttribute(name,new T.Float32BufferAttribute(v,k));
 g.computeVertexNormals();
 const mat=new T.ShaderMaterial({uniforms:U,vertexShader: `
 attribute vec3 color;attribute float joint;uniform vec3 sun;uniform float light,sec;
 varying vec3 col;
 void main(){
 vec3 p=position;
 p.z+=joint*sin(sec*6.+float(gl_InstanceID)*2.6)*max(0.,.81-p.y)*.37;
 vec3 n=mat3(instanceMatrix)*normal;
 vec3 base=color.r>.99&&color.b>.99&&color.g<.01?instanceColor:color;
 float key=.52+.65*max(dot(normalize(n),sun),0.);
 col=base*(.065+light*key);
 if(color.r>.97&&color.b<.5&&color.g<.9)col+=color*(1.-light);
 gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(p,1.);
 }`,fragmentShader:`varying vec3 col;void main(){gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`});
 const m=new T.InstancedMesh(g,mat,limit);
 m.frustumCulled=false;m.count=0;m.setColorAt(0,new T.Color());scene.add(m);
 return m
}
const ink=0x191b20,glassBlue=0x365366,dye=0xff00ff;
function vehicle(p,rick){
 const w=rick?1.35:1.84,d=rick?2.7:4.3;
 p(dye,0,.65,0,w,.69,d);
 p(glassBlue,0,1.25,-.12,w*.9,.63,d*.62);
 p(rick?0xf6b522:dye,0,1.59,-.17,w*.94,.12,d*.59);
 for(const s of [-1,1]){
  p(0xffe8a4,s*w*.32,.72,d*.505,.32,.15,.06);
  p(0xff2517,s*w*.32,.76,-d*.505,.36,.18,.06);
  p(ink,s*w*.46,1.25,-.26,.07,.62,.09);
  for(const z of [-1,1])if(!rick||z<0)p(ink,s*w*.46,.33,z*d*.31,.23,.65,.65,8,Math.PI/2)
 }
 if(rick)p(ink,0,.32,1.22,.2,.62,.62,8,Math.PI/2)
}
const autos=streetBatch(mobile?36:90,p=>vehicle(p,false)),rickshaws=streetBatch(mobile?14:30,p=>vehicle(p,true));
const walkers=streetBatch(mobile?32:100,p=>{
 p(0x985f42,0,1.57,0,.27,.32,.27,7);
 p(ink,0,1.71,-.025,.29,.16,.28,7);
 p(dye,0,1.09,0,.43,.68,.29);
 for(let s of [-1,1]){
  p(0x243040,s*.107,.42,0,.17,.78,.19,0,0,s);
  p(ink,s*.107,.07,.04,.18,.13,.29,0,0,s);
  p(0xae7554,s*.267,1.05,0,.105,.58,.125)
 }
});
const terraces=streetBatch(mobile?74:170,p=>{
 p(dye,0,1,0,3,2,2.8);
 p(0xddd5c7,0,2.08,0,3.24,.18,3.04);
 p(0x242930,0,2.86,0,1.56,1.43,1.56,10);
 p(0x353941,0,3.61,0,.73,.12,.73,8);
 p(0x454442,0,.83,1.41,.84,1.66,.05)
});
const fleet=[autos,rickshaws,walkers,terraces],paint=[0xeae8df,0x6d90b8,0xc34d36,0xdfa335,0x3b424b,0xa9b7bc],pigment=new T.Color;
function place(m,x,y,z,angle,color,scale=1){
 if(m.count>=m.instanceMatrix.count)return;
 temp.position.set(x,y,z);temp.rotation.set(0,angle,0);temp.scale.setScalar(scale);temp.updateMatrix();
 m.setMatrixAt(m.count,temp.matrix);m.setColorAt(m.count++,pigment.setHex(color))
}
let streets=[],tops=[],lastStreet=-10;
function traffic(x,z,alt,time){
 for(const m of fleet)m.count=0;
 if(alt>570)return;
 if(time-lastStreet>.52||time<lastStreet||lastStreet<0){
  lastStreet=time;streets=[];tops=[];
  for(const zone of zones.values()){
   const a=zone.roofs;if(!a)continue;
   for(let i=0;i<a.length;i+=3){
    const d=(x-a[i])**2+(z-a[i+2])**2;
    if(d<300**2)tops.push([d,a[i],a[i+1],a[i+2]])
   }
  }
  tops.sort((a,b)=>a[0]-b[0]);
  for(const zone of zones.values()){
   let a=zone.cars;
   for(let i=0;i<a.length;i+=5){
    let u=a[i],v=a[i+1],dx=a[i+2]-u,dz=a[i+3]-v;
    let dist=Math.hypot(u+dx*.5-x,v+dz*.5-z);
    if(dist>640)continue;
    streets.push({u,v,dx,dz,dist,w:a[i+4],len:Math.hypot(dx,dz),seed:Math.abs(u*17+v*31)})
   }
  }
  streets.sort((a,b)=>a.dist-b.dist)
 }
 for(const {u,v,dx,dz,dist,w,len,seed} of streets){
  if(autos.count>=autos.instanceMatrix.count)break;
  const angle=Math.atan2(dx,dz);
  for(const s of [-1,1]){
   for(let j=0;j<(alt<230&&dist<290?2:1);j++){
    const foot=j===1,k=seed+(s+1)*7+j,auto=k%5===0;
    let f=(time*(foot?1.32:auto?7:10)/len+k*.317)%1;
    const t=s>0?f:1-f,offset=-s*w*(foot?.51:.23)/len;
    let a=u+dx*t+dz*offset,b=v+dz*t-dx*offset;
    place(foot?walkers:auto?rickshaws:autos,a,elevation(a,b)+.56,b,angle+(s<0?Math.PI:0),!foot&&auto?ink:paint[k%6],Math.min(1,f*22,(1-f)*22))
   }
  }
 }
 if(alt<360)for(const [,a,b,c] of tops){
  if(terraces.count>=terraces.instanceMatrix.count)break;
  place(terraces,a,b,c,Math.sin(a)*1.4,0xb3a99a,.73+.25*Math.abs(Math.cos(c)))
 }
 for(const m of fleet)if(m.count){m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true}
}
