'use strict';
const S=2320,clamp=(x,l,h)=>Math.min(h,Math.max(l,x)),mix=(a,b,t)=>a+(b-a)*t;
let H;
function elevation(x,z){
 let a=clamp(193.5+x*32/S,0,642),b=clamp(225.5+z*32/S,0,642),i=Math.floor(a)+644*Math.floor(b);
 return mix(mix(H[i],H[i+1],a%1),mix(H[i+644],H[i+645],a%1),b%1)
}
async function unpack(key){
 const r=await fetch('city/'+key+'.bin');
 if(!r.ok)throw Error('Missing area '+key);
 return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
function reader(buffer){
 const d=new DataView(buffer);let at=0;
 return {get pos(){return at},byte:()=>d.getUint8(at++),short:()=>d.getInt16((at+=2)-2,true),int:()=>d.getInt32((at+=4)-4,true),float:()=>d.getFloat32((at+=4)-4,true),skip:n=>at+=n}
}
