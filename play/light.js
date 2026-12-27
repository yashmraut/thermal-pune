// Lighting in display space. All draw batches share the same sun, horizon and clock.
const U={facades:{value:null},mapped:{value:0},foliage:{value:null},shade:{value:0},sunMatrix:{value:new THREE.Matrix4()},depthMap:{value:null},sun:{value:new THREE.Vector3()},light:{value:1},warm:{value:0},haze:{value:new THREE.Color()},sec:{value:0},density:{value:1},region:{value:null}};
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
 vec3 base=mix(vec3(.10,.135,.235),vec3(.56,.585,.635),light);
 vec3 beam=mix(vec3(.62,.56,.46),vec3(.94,.49,.20),warm);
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
 st=uv;kind=0.;tint=instanceColor;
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
 uniform sampler2D foliage;
 uniform sampler2D facades;
 uniform float mapped;
 uniform mat4 sunMatrix;
 uniform sampler2D depthMap;
 uniform float shade;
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
 sat=mix(sat,vec3(.61,.57,.51),smoothstep(.09,.18,land.r)*(1.-smoothstep(.24,.36,land.r))*.25*near);
 sat=mix(sat,mix(vec3(.18,.32,.14),vec3(.58,.60,.32),plant),.33*grass);
 float meadow=smoothstep(.035,.12,sat.g-sat.r);
 sat=mix(sat,vec3(.32,.44,.21)*(.64+.65*plant),meadow*.56);
 sat*=.96+.15*clouds(g*.27+grit*.21);
 c=sat*lighting(n)*(1.-.56*land.g)*(1.+(grit-.5)*.14*near);
 float wave=sin(g.x*.38+g.y*.68+sec)+sin(g.y*.23+sec*.74);
 vec3 water=mix(vec3(.067,.26,.25)*(.18+light),haze,.075+.6*pow(1.-v.y,3.));
 float spec=max(0.,dot(sun,reflect(-v,normalize(vec3(.035*wave,1.,.09*(grit-.5))))));
 c=mix(c,water+light*(wave*.011+.8*pow(spec,80.)),smoothstep(.72,.93,land.r));
 #elif defined(GROVE)
 vec4 leaf=texture2D(foliage,st);
 if(leaf.a<.42)discard;
 c=tint*leaf.rgb*(.21+light)*(.71+.58*st.y);
 if(st.y<.21)c=leaf.rgb*(.17+.73*light);
 #else
 if(kind>1.5&&kind<3.5&&abs(n.y)<.5){
  bool glass=kind>2.5;
  float style=fract(tint.g*57.+tint.b*113.);
  vec2 pane=st/(glass?vec2(1.74,4.12):vec2(2.4+1.65*style,3.18));
  vec2 tile=fract(pane);
  c*=.93+.07*clouds(world.xz*.31+world.y*.14);
  c*=1.-.25*near*(1.-smoothstep(.0,.16,tile.y));
  vec2 cell=abs(fract(pane)-.5);
  float rand=hash(floor(pane)+floor(tint.rg*215.));
  vec3 reflected=reflect(-v,n);
  float shine=max(0.,dot(reflected,sun));
  vec3 sky=mix(vec3(.065,.127,.162),vec3(.55,.755,.86),smoothstep(-.08,.19,reflected.y+sin(reflected.x*33.)*.045));
  vec3 window=sky*(.12+.83*light)*(.78+.22*rand)+vec3(1.,.77,.47)*light*pow(shine,64.);
  window+=vec3(1.,.67,.31)*smoothstep(.55,.85,rand)*(1.-light);
  window*=.69+.45*tile.y;
  window+=vec3(.12,.105,.08)*step(.72,rand)*light;
  if(glass){
   float metal=smoothstep(.43,.485,max(cell.x,cell.y*1.16));
   c=mix(window,c,mix(.23,metal,near));
  }else{
   float cut=(1.-smoothstep(.265,.31,cell.x))*(1.-smoothstep(.27,.33,cell.y));
   window=mix(window,vec3(.73,.62,.49)*light,step(.66,rand)*step(tile.y,.69)*.72);
   window*=1.-(1.-smoothstep(.0,.021,cell.x))*.52;
   c=mix(c,window,mix(.2,.9*cut,near));
   c*=1.-near*.22*smoothstep(.42,.46,cell.y);
   float balcony=step(.53,hash(vec2(floor(pane.x),tint.g)))*step(cell.x,.425)*near;
   c*=1.-.34*balcony*smoothstep(.69,.95,tile.y);
   float bar=max(step(.93,fract(st.x*6.)),step(.29,fract(pane.y)));
   c=mix(c,vec3(.25,.23,.19)*(.24+light),balcony*step(fract(pane.y),.325)*bar);
   c+=vec3(.135,.13,.12)*light*balcony*step(fract(pane.y),.08);
  }
  // Six padded UV regions in a single texture. Keep lights and specular reflections.
  float strength=mapped*smoothstep(.1,.68,light)*(1.-smoothstep(135.,610.,distance(cameraPosition,world)));
  if(strength>.01){
   float id=glass?4.:floor(style*4.);
   if(!glass&&style>.86)id=5.;
   vec2 metres=id==4.?vec2(14.,8.1):id==5.?vec2(7.,5.):id==3.?vec2(4.3,3.2):id==2.?vec2(6.,6.36):id==1.?vec2(6.3,12.72):vec2(7.9,9.54);
   vec2 coords=st/metres;
   vec2 patchUV=(vec2(mod(id,3.),floor(id/3.))+.021+.958*fract(coords))/vec2(3.,2.);
   vec3 face=texture2D(facades,vec2(patchUV.x,1.-patchUV.y)).rgb;
   vec3 finish=face*lighting(n)*(glass?1.35:1.2);
   if(!glass)finish*=mix(vec3(1.),tint,.48);
   c=mix(c,finish,strength*(glass?.56:id==5.?.32:.79));
  }
  c*=.69+.31*smoothstep(-.5,3.,st.y);
 }else if(kind>3.5){
   float w=kind-4.,lane=abs(st.x),border=w-lane;
   float grain=hash(floor(world.xz*3.));
   c*=.84+.16*grain+.09*smoothstep(.1,.72,abs(lane-w*.49));
   vec3 stripe=vec3(.92,.88,.74)*lighting(n);
   if(w>3.){
    float paint=max((1.-smoothstep(.068,.15,lane))*step(.32,fract(st.y/8.)),1.-smoothstep(.04,.13,abs(border-.79)));
    if(w>5.)paint=max(paint,step(abs(lane-w*.48),.075)*step(.56,fract(st.y/6.)));
    c=mix(c,stripe,paint*near*.88);
   }
   c=mix(c,vec3(.71,.65,.56)*lighting(n)*(.85+.15*grain),1.-smoothstep(.1,.58,border));
   c*=1.-.42*step(border,.19)*step(.5,fract(st.y*.61));
 }else if(kind>.5&&kind<1.5){
   vec2 local=fract(world.xz*(.041+.022*fract(tint.g*37.))+tint.rg*31.);
   vec2 box=abs(local-.5);
   c*=.84+.22*clouds(world.xz*.44);
   float tank=length(local-.31);
   float dark=1.-smoothstep(.08,.11,length(local-vec2(.2,.35)));
   c*=1.-.46*near*dark;
   c=mix(c,vec3(.16,.18,.19)*(.25+light),near*(1.-smoothstep(.057,.068,tank)));
   float panel=step(.42,fract(tint.r*71.))*step(box.x,.15)*step(box.y,.083)*step(.43,tint.g);
   c=mix(c,vec3(.22,.29,.34)*(.2+light),panel*near*.83);
   c*=1.-near*.14*step(min(local.x,local.y),.048);
   c*=.99+.035*hash(floor(world.xz*.38));
 }
 #endif
 if(shade>.01&&near>.01){
  vec3 p=(sunMatrix*vec4(world+n*.67,1.)).xyz*.5+.5;
  float edge=max(abs(p.x-.5),abs(p.y-.5));
  if(edge<.5){
   float z=p.z-.00032;
   vec2 b=vec2(.00031,.00014);
   float occult=step(texture2D(depthMap,p.xy+b).x,z)+step(texture2D(depthMap,p.xy-b).x,z);
   c*=1.-vec3(.235,.201,.155)*occult*shade*(1.-smoothstep(.36,.5,edge));
  }
 }
 gl_FragColor=vec4(air(c,world),1.);
 }`});
