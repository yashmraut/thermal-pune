// Lighting in display space. All draw batches share the same sun, horizon and clock.
const U={sun:{value:new THREE.Vector3()},light:{value:1},warm:{value:0},haze:{value:new THREE.Color()},sec:{value:0},density:{value:1},region:{value:null}};
const atmosphere=`
uniform vec3 sun,haze;
uniform float sec,light,warm,density;
float hash(vec2 p){
 vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
}
float clouds(vec2 p){
 vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y);
}
vec3 air(vec3 color,vec3 p){
 vec3 ray=p-cameraPosition;
 float d=length(ray)*density;
 vec3 rim=haze+vec3(.3,.17,.07)*pow(max(dot(normalize(ray),sun),0.),7.)*warm;
 return mix(rim,color,exp(-d*(.45+d)));
}
vec3 lighting(vec3 n){
 float ndl=max(0.,dot(n,sun));
 vec3 base=mix(vec3(.10,.135,.235),vec3(.50,.54,.60),light);
 vec3 beam=mix(vec3(.53,.49,.42),vec3(.94,.49,.20),warm);
 return base*(.82+.18*n.y)+beam*light*ndl;
}
`;
const skyMat=new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,depthWrite:false,vertexShader:`
varying vec3 ray;
void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:atmosphere+`
varying vec3 ray;
void main(){
 vec3 d=normalize(ray);float up=max(.001,d.y);
 float glow=max(0.,dot(sun,d));
 vec3 c=mix(haze,mix(vec3(.018,.034,.099),vec3(.11,.41,.74),light),smoothstep(.0,1.,sqrt(up)));
 vec2 st=d.xz/max(up+.055,.04)*1.7+sec*.009;
 float w=clouds(st)*.6+clouds(st*2.6)*.28+clouds(st*6.4)*.12;
 c=mix(c,mix(vec3(.1,.12,.2),vec3(.99,.96,.93),light),smoothstep(.46,.8,w)*smoothstep(.0,.2,up)*.73);
 c+=vec3(1.,.7,.41)*light*(.27*pow(glow,12.)+.57*pow(glow,380.)+smoothstep(.99975,.9999,glow));
 c+=vec3(.75,.85,1.)*step(.998,hash(floor(d.xz/max(up,.08)*440.)))*(1.-light)*smoothstep(.03,.33,up);
 gl_FragColor=vec4(c,1.);
}`});
const landscape=(ground=false,trees=false)=>new THREE.ShaderMaterial({
 uniforms:ground?{...U,photo:{value:null},cover:{value:null},loaded:{value:0},masked:{value:0}}:U,
 side:THREE.DoubleSide,
 defines:ground?{TERRAIN:1}:trees?{GROVE:1}:{},
 vertexShader:`
 varying vec3 world,tint;
 varying vec2 st;
 varying float kind;
 #ifndef TERRAIN
 #ifndef GROVE
 attribute vec4 detail;
 #endif
 #endif
 void main(){
 vec3 p=position;
 #ifdef TERRAIN
 st=uv;kind=0.;tint=vec3(1.);
 #elif defined(GROVE)
 p=(instanceMatrix*vec4(position,1.)).xyz;
 st=vec2(0.);kind=0.;tint=instanceColor*(.82+.15*position.y);
 #else
 kind=detail.y;st=detail.zw;
 tint=mod(floor(detail.x/vec3(65536.,256.,1.)),256.)/255.;
 #endif
 world=p;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
 fragmentShader:atmosphere+`
 varying vec3 world,tint;
 varying vec2 st;
 varying float kind;
 #ifdef TERRAIN
 uniform sampler2D photo,cover,region;uniform float loaded,masked;
 #endif
 void main(){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec3 v=normalize(cameraPosition-world);
 float near=1.-smoothstep(200.,1200.,distance(cameraPosition,world));
 vec3 c=tint*lighting(n);
 #ifdef TERRAIN
 vec2 g=world.xz;
 vec2 over=vec2((g.x+13920.)/46400.,1.-(g.y+16240.)/46400.);
 vec3 sat=mix(texture2D(region,over).rgb,texture2D(photo,st).rgb,loaded);
 vec2 land=texture2D(cover,st).rg*masked;
 float grit=hash(floor(g*1.4));
 float plant=clouds(g*.09+grit*.19);
 float grass=smoothstep(.32,.5,land.r)*(1.-smoothstep(.57,.8,land.r));
 sat=mix(sat,vec3(.61,.57,.51),smoothstep(.09,.18,land.r)*(1.-smoothstep(.24,.36,land.r))*.52*near);
 sat=mix(sat,mix(vec3(.18,.32,.14),vec3(.58,.60,.32),plant),.49*grass);
 c=sat*lighting(n)*(1.-.56*land.g)*(1.+(grit-.5)*.14*near);
 float wave=sin(g.x*.38+g.y*.68+sec)+sin(g.y*.23+sec*.74);
 vec3 water=mix(vec3(.067,.26,.25)*(.18+light),haze,.075+.6*pow(1.-v.y,3.));
 float spec=max(0.,dot(sun,reflect(-v,normalize(vec3(.035*wave,1.,.09*(grit-.5))))));
 c=mix(c,water+light*(wave*.011+.8*pow(spec,80.)),smoothstep(.72,.93,land.r));
 #elif defined(GROVE)
 c*=.88+.25*hash(floor(world.xz*2.));
 #else
 if(kind>1.5&&kind<3.5&&abs(n.y)<.5){
  bool glass=kind>2.5;
  vec2 pane=st/(glass?vec2(1.74,4.12):vec2(3.1,3.18));
  vec2 cell=abs(fract(pane)-.5);
  float rand=hash(floor(pane)+floor(tint.rg*215.));
  vec3 reflected=reflect(-v,n);
  float shine=max(0.,dot(reflected,sun));
  vec3 sky=mix(vec3(.065,.127,.162),vec3(.55,.755,.86),smoothstep(-.08,.19,reflected.y+sin(reflected.x*33.)*.045));
  vec3 window=sky*(.12+.83*light)*(.78+.22*rand)+vec3(1.,.77,.47)*light*pow(shine,64.);
  window+=vec3(1.,.67,.31)*smoothstep(.55,.85,rand)*(1.-light);
  if(glass){
   float metal=smoothstep(.43,.485,max(cell.x,cell.y*1.16));
   c=mix(window,c,mix(.23,metal,near));
  }else{
   float cut=(1.-smoothstep(.265,.31,cell.x))*(1.-smoothstep(.27,.33,cell.y));
   window*=1.-(1.-smoothstep(.0,.021,cell.x))*.52;
   c=mix(c,window,mix(.2,.9*cut,near));
   c*=1.-near*.22*smoothstep(.42,.46,cell.y);
   float balcony=step(.53,hash(vec2(floor(pane.x),tint.g)))*step(cell.x,.425)*near;
   float bar=max(step(.93,fract(st.x*6.)),step(.29,fract(pane.y)));
   c=mix(c,vec3(.25,.23,.19)*(.24+light),balcony*step(fract(pane.y),.325)*bar);
   c+=vec3(.135,.13,.12)*light*balcony*step(fract(pane.y),.08);
  }
  c*=.69+.31*smoothstep(-.5,3.,st.y);
 }else if(kind>3.5){
   c*=.95+hash(floor(world.xz*2.))*.095;
   if(tint.r<.42)c=mix(c,vec3(.99,.88,.65)*(.28+.72*light),step(abs(st.x),.12)*step(.32,fract(st.y/8.))*near);
 }else if(kind>.5&&kind<1.5){
   vec2 local=fract(world.xz*.21);
   c*=1.-near*.14*step(min(local.x,local.y),.048);
   c*=.99+.035*hash(floor(world.xz*.38));
 }
 #endif
 gl_FragColor=vec4(air(c,world),1.);
 }`});
