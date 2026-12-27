importScripts('geo.js');
let boxes;
function geo(){
 let v=new Float32Array(7*2048),ind=new Uint32Array(4096),p=0,q=0;
 return {
  get n(){return p/7},
  add(x,y,z,color,kind=0,u=0,w=0){
   if(p+7>v.length){let old=v;v=new Float32Array(p*2);v.set(old)}
   v[p++]=x;v[p++]=y;v[p++]=z;v[p++]=color;v[p++]=kind;v[p++]=u;v[p++]=w;
  },
  tri(a,b,c){if(q+3>ind.length){let old=ind;ind=new Uint32Array(q*2);ind.set(old)}
   ind[q++]=a;ind[q++]=b;ind[q++]=c
  },
  quad(i){this.tri(i,i+1,i+2);this.tri(i,i+2,i+3)},
  finish(out){if(!p)return null;let vertices=v.slice(0,p),indices=p<65535*7?new Uint16Array(ind.subarray(0,q)):ind.slice(0,q);out.push(vertices.buffer,indices.buffer);return {vertices,indices}}
 }
}
const colors=[0xe1cfb5,0xe3ded3,0xd5c2a5,0xe9e0d4,0xd4bda4,0xc5bebb,0xe7d5b6,0xcfc6b4,0xd8c9bd,0xb4afaa,0xe3daca];
const paints=[0,0x76a5b5,0xbf7653,0xa7aeb6,0xc2bcb5,0xe6d6ba,0x95877a];
const roofs=[0xb6a993,0xcdb9a4,0xb7b0a4,0xd2caba,0x9e9588,0xc3bbac,0xb7ad99,0xbbafa6];
function build(id,data){
 const [tx,tz]=id.split('_').map(Number),d=reader(data);
 let nl=d.int(),nr=d.int(),labels=JSON.parse(new TextDecoder().decode(new Uint8Array(data,8,nl)));d.skip(nl);
 const end=d.pos+nr,trees=[],sites=[],lanes=[],parts=Array.from({length:16},()=>({mesh:geo(),road:geo(),max:0})),out=[];
 const cell=(x,z)=>parts[clamp(Math.floor(x/580)-tx*4,0,3)+4*clamp(Math.floor(z/580)-tz*4,0,3)];
 const kept=(x,z)=>boxes.some(r=>Math.abs(r[0]-x)<r[2]&&Math.abs(r[1]-z)<r[3]);
 while(d.pos<end){
  let width=d.short();if(!width)break;
  let n=d.short(),a,b;
  for(let j=0;j<n;j++){
   let x=tx*S+d.short(),z=tz*S+d.short();
   if(j){
    let len=Math.hypot(x-a,z-b),x0=(x+a)*.5,z0=(z+b)*.5;
    if(len>.7&&!kept(x0,z0)){
     let m=cell(x0,z0).road,dx=(z-b)/len*width*.56,dz=(a-x)/len*width*.56;
     let count=Math.ceil(len/42);
     for(let l=0;l<=count;l++){
      let u=mix(a,x,l/count),v=mix(b,z,l/count),k=m.n;
      for(let side of [-1,1]){
       let xx=u+side*dx,zz=v+side*dz;
       m.add(xx,elevation(xx,zz)+.53,zz,width>=7?0x595a5c:0x888580,4+width*.5,side*width*.5,l*len/count)
      }
      if(l){m.tri(k-2,k-1,k);m.tri(k,k-1,k+1)}
     }
     if(width>=4&&len>28){if(width>=7)lanes.push(a,b,x,z,width);for(let r=11;r<len-6;r+=29){let side=(r%3?1:-1)*1.42,u=mix(a,x,r/len)+dx*side,v=mix(b,z,r/len)+dz*side;trees.push(u,elevation(u,v),v)}}
    }
   }
   a=x;b=z
  }
 }
 while(d.pos<end){
  const x=tx*S+d.short(),z=tz*S+d.short();
  if(!kept(x,z))trees.push(x,elevation(x,z),z)
 }
 const X=new Int16Array(256),Z=new Int16Array(256);
 while(d.pos<data.byteLength){
  const h=d.short()/10,n=d.byte(),mat=d.byte(),nt=d.short();
  let x=0,z=0;
  for(let j=0;j<n;j++){x+=X[j]=d.short();z+=Z[j]=d.short()}
  x/=n;z/=n;
  if(kept(x,z)){d.skip(nt);continue}
  const b=cell(x,z),m=b.mesh,k=m.n,base=elevation(x,z),top=base+h;
  b.max=Math.max(b.max,h);
  let seed=Math.abs(Math.floor(x*131+z*17)),glass=mat===1||(!mat&&h>26&&seed%3===0);
  if(h>=7&&seed%3===0&&n>=4){
   let inside=false,clear=true;
   for(let j=0;j<n;j++){
    const k=(j+1)%n,dx=X[k]-X[j],dz=Z[k]-Z[j];
    if((Z[j]>z)!=(Z[k]>z)&&x<X[j]+dx*(z-Z[j])/dz)inside=!inside;
    const t=clamp(((x-X[j])*dx+(z-Z[j])*dz)/(dx*dx+dz*dz||1),0,1);
    if((x-X[j]-dx*t)**2+(z-Z[j]-dz*t)**2<6)clear=false
   }
   if(inside&&clear)sites.push(x,top,z)
  }
  let color=paints[mat]||colors[seed%colors.length],roof=h<=10&&seed%9===2?0xac684e:h<12&&seed%13===0?0x6d96a7:roofs[seed%8];
  for(let j=0;j<n;j++)m.add(X[j],top,Z[j],roof,1);
  for(let j=0;j<nt;j+=3)m.tri(k+d.byte(),k+d.byte(),k+d.byte());
  for(let j=0;j<n;j++){
   const a=X[j],b=Z[j],c=X[(j+1)%n],e=Z[(j+1)%n],w=Math.hypot(c-a,e-b);
   if(w<.5)continue;
   let l=m.n,type=glass?3:2;
   m.add(a,base-5,b,color,type,0,-5);m.add(c,base-5,e,color,type,w,-5);
   m.add(c,top,e,color,type,w,h);m.add(a,top,b,color,type,0,h);m.quad(l)
  }
 }
 const result=parts.map((p,i)=>({x:tx*S+(i%4+.5)*580,z:tz*S+(Math.floor(i/4)+.5)*580,max:p.max,city:p.mesh.finish(out),roads:p.road.finish(out)}));
 let forest=new Float32Array(trees),cars=new Float32Array(lanes);
 postMessage({id,roofs:new Float32Array(sites),parts:result,labels,forest,cars},[...out,forest.buffer,cars.buffer])
}
function landmark(id,raw){
 const d=reader(raw),m=geo(),out=[];
 while(d.pos<raw.byteLength){
  if(id==='icons'){
   const x=d.float(),z=d.float(),y=elevation(x,z);d.skip(8);
   let n=d.int();
   for(let i=0;i<n;i++){
    const c=d.byte()*65536+d.byte()*256+d.byte(),k=m.n;
    for(let j=0;j<3;j++)m.add(x+d.float(),y+d.float(),z+d.float(),c);
    m.tri(k,k+1,k+2)
   }
  }else{
   const n=d.int();
   for(let i=0;i<n;i++){
    let x=17000+d.short()*.05,y=550+d.short()*.05,z=3400+d.short()*.05;
    let c=d.byte()*65536+d.byte()*256+d.byte(),a=d.byte();
    m.add(x,y,z,c,a<65?3:0,x+z,y);if(i%3===2)m.tri(m.n-3,m.n-2,m.n-1)
   }
  }
 }
 postMessage({id,model:m.finish(out)},out)
}
onmessage=async({data})=>{
 if(data.h){H=data.h;boxes=data.boxes;return}
 let id=data.id;
 try{const buf=await unpack(id);if(id==='icons'||id==='campus')landmark(id,buf);else build(id,buf)}
 catch(e){postMessage({id,error:String(e)})}
};
