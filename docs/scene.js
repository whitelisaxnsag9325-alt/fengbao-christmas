import {createRoamingCats} from './cats.js'
const {sin,cos,PI,pow,min,max,abs,sqrt}=Math, TAU=2*PI

export function createScene(T,host,album,control){
let seed=1283
const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const mix=(a,b,t)=>a+(b-a)*t
const vec=(...v)=>new T.Vector3(...v)
const attr=(g,key,array,n=3)=>g.setAttribute(key,new T.Float32BufferAttribute(array,n))
const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const backOut=t=>{const c1=1.70158,c3=c1+1;return t<=0?0:t>=1?1:1+c3*pow(t-1,3)+c1*pow(t-1,2)}

const mobile=/Mobi|Android|iPhone|iPad|MicroMessenger/i.test(navigator.userAgent)||(matchMedia?.('(pointer:coarse)').matches&&min(innerWidth,innerHeight)<900)
const maxDpr=mobile?1.45:2
let dprCap=maxDpr, slowTime=0, fastTime=0

const renderer=new T.WebGLRenderer({antialias:!mobile,alpha:false,powerPreference:'high-performance'})
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap))
renderer.outputColorSpace=T.SRGBColorSpace
host.appendChild(renderer.domElement)

// Decoupled scene hierarchy:
// stageRoot responds to user drag/tilt -> tree spins gracefully on its own -> groundGroup (snow ring, gift boxes, cats) stays steady!
const scene=new T.Scene(), camera=new T.PerspectiveCamera(40,1,.1,100)
const stageRoot=new T.Group(), tree=new T.Group(), groundGroup=new T.Group()
scene.add(stageRoot)
stageRoot.add(tree)
stageRoot.add(groundGroup)

let width,height,portrait,distance,vh,vw,aspect,ratio,zoom=1,exp=0,dev=0,greet=0,time=0,angle=0,tilt=0,autoSpin=0
const U={uExpansion:{value:0},uTime:{value:0},uPixels:{value:1},uGreet:{value:0},uAspect:{value:1},uBirth:{value:0},uCatDim:{value:1},uWeaveTurn:{value:-1},uAutoSpin:{value:0}}
const SPIRAL_TURNS=6.2, SPIRAL_A0=-PI*.64
let introState='waiting',introTime=0,birth=0,weaveTurn=-1
let tap1Fired=false,tap2Fired=false,spiralFired=false,spiralMidFired=false,bloomFired=false,readyFired=false
let ringWave3Fired=false,ringWave4Fired=false
let cardHintAge=99, giftTeaseIdx=-1, giftTeaseAge=99, nextGiftTeaseAt=3.2, hasOpenedAnyGift=false
const rippleAges=[5,5,5,5]
const rippleOrigins=[[0,0],[0,0],[0,0],[0,0]]

// Unified arc-accurate weave turn calculator: maps any 3D point (x,y,z) to the exact spiral turn when the snowflake passes right over it!
function weaveTurnAt(x,y,z,spin=0){
 const sY=pow(min(1,max(0,(y+2.96)/6.33)),1.06383)
 const baseTurn=sY*SPIRAL_TURNS
 const ang=Math.atan2(x,z)+spin
 const phasePt=(SPIRAL_A0-ang)/TAU
 let delta=(phasePt-baseTurn+.5)%1
 if(delta<0)delta+=1
 delta-=.5
 return max(0,baseTurn+delta*.88)
}

const clock=new T.Clock()
function resize(){
 width=host.clientWidth;height=host.clientHeight;aspect=width/height;portrait=height>width
 ratio=Math.min(window.devicePixelRatio||1,dprCap)
 renderer.setPixelRatio(ratio);renderer.setSize(width,height)
 camera.aspect=aspect;camera.fov=39
 // Slightly generous vertical span to comfortably frame the outer snowy ring & companion cats
 vh=portrait?max(height<720?11.8:11.0,6.15/aspect):max(6.55/aspect,height<540?11.5:height<760?10.35:9.95)
 vw=vh*aspect;distance=vh/(2*Math.tan(camera.fov*PI/360))
 camera.updateProjectionMatrix()
 U.uPixels.value=height*ratio/vh;U.uAspect.value=aspect
}
resize();window.addEventListener('resize',resize)

const add={transparent:true,blending:T.AdditiveBlending,depthWrite:false}
function object(geo,mat,parent=tree,kind=T.Mesh){
 const m=new kind(geo,mat);parent.add(m);m.frustumCulled=false;return m
}
function rgb(hex){return new T.Color(hex).convertLinearToSRGB().toArray()}

const gold=0xf5cf7e, cream=0xfff6e3, silverIce=0xdcecff, burgundy=0x9e1b32
function radius(h){return .026+2.29*pow(h,.815)}
function ribbonAt(h){
 const a=h*TAU*3.92+3.25
 const y=3.05-h*5.62+.138*sin(2*a+.4)+.51*h*h*h
 return {a,r:radius(h-.078*h*h*h)*1.035+.018,y}
}
function galaxy(i,n,spread=1){
 const r=.45+5.6*sqrt(rnd()),a=i%4*PI/2+1.04*r+rnd()*.87, v=(rnd()-.5)*spread
 return [r*cos(a)+v,r*sin(a)*.54+v*2.1,r*sin(a)*.78-v]
}

// Winter Blue-Hour Twilight Backdrop: deep midnight zenith, serene royal blue mid-sky, soft misty twilight blue-violet horizon glow
const backdrop=object(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 depthWrite:false,depthTest:false,uniforms:U,
 vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}`,
 fragmentShader:`varying vec2 v;uniform float uTime;
 void main(){
  float y=v.y*.5+.5;
  vec3 zenith=vec3(5.,11.,30.);
  vec3 upperMid=vec3(11.,24.,58.);
  vec3 midSky=vec3(21.,43.,88.);
  vec3 horizonBlue=vec3(45.,66.,116.);
  vec3 horizonViolet=vec3(62.,56.,108.);
  vec3 lowGround=vec3(9.,18.,44.);

  // Smooth vertical twilight gradient
  vec3 col=mix(lowGround, horizonBlue, smoothstep(0.0, 0.24, y));
  col=mix(col, midSky, smoothstep(0.24, 0.56, y));
  col=mix(col, upperMid, smoothstep(0.56, 0.80, y));
  col=mix(col, zenith, smoothstep(0.80, 1.0, y));

  // Soft blue-violet twilight horizon band
  float band=exp(-pow((y-0.25)/0.16, 2.0));
  float horizSpread=exp(-v.x*v.x*0.75);
  col=mix(col, horizonViolet, band*horizSpread*0.36);

  // Subtle moonlight mist behind the snow-pine silhouette
  float centerMist=exp(-dot(v*vec2(1.45,0.95)+vec2(0.,0.06), v*vec2(1.45,0.95)+vec2(0.,0.06))*2.1);
  col+=vec3(14.,28.,54.)*centerMist*(0.88+0.12*sin(uTime*0.45));

  // Gentle peripheral vignette
  float vig=smoothstep(0.22, 1.28, length(v*vec2(0.92,0.88)));
  col*=1.0-vig*0.34;

  gl_FragColor=vec4(col/255.,1.);
 }`}),scene)
backdrop.renderOrder=-99

 // Blue-Hour Snow-Pine Canopy: full 62k particles on desktop; smart 34k density-compensated canopy on mobile for silky 60fps in WeChat
 {
 const g=new T.BufferGeometry(),home=[],away=[],shades=[],details=[]
 const pinePalette=[0x064f3a,0x0b6b4d,0x117f5a,0x0a5a44,0x1a8f67,0x0e6e53,0x157a5b].map(rgb)
 const frostPalette=[0xd4ecff,0xeef8ff,0xb2d9fc].map(rgb)
 const warm=[0xffd97e,0xffc257,0xfff2cc,0xffcf6a,0xffe7a6,0xffb84d].map(rgb)
 const moon=[0xc2e2ff,0xeef8ff,0x9bc8ff].map(rgb)
 const count=mobile?34000:62000
 const lightCut=Math.round(count*(47000/62000))
 const wireCut=Math.round(count*(57500/62000))
 const streamCut=Math.round(count*(60000/62000))
 const wireLen=max(1,streamCut-wireCut)
 const lumBoost=mobile?1.15:1.0
 const szBoost=mobile?1.14:1.0
 for(let i=0;i<count;i++){
  let h=pow(rnd(),.635),a=TAU*rnd(),p=(h*8)%1
  const light=i>=lightCut,wire=i>=wireCut,stream=i>=streamCut,flash=i%137===0
  const shell=pow(rnd(),.175)
  let r=radius(h)*(.73+.28*p)*shell
  r*=1+.06*sin(13*a+Math.floor(h*8)*2)+.03*sin(23*a+h*9)
  let y=3.07-5.83*h+.14*h*sin(7*a)+.082*rnd()
  if(wire&&!stream){h=(i-wireCut)/wireLen;a=h*TAU*8.7+1.6;r=radius(h)*1.008+.03;y=3.04-h*5.76+.118*sin(a*3)}
  else if(light&&!wire&&rnd()<.13){r=radius(h)*(1+rnd()*.16);y+=.35*(rnd()-.5)}
  if(stream)home.push(rnd(),(i%2)*PI,(rnd()-.5)*.09)
  else home.push(r*sin(a),y,r*cos(a))
  away.push(...galaxy(i,count,i%7?.63:2.7))

  // Refined snow-frost tips concentrated delicately along outer bough edges (~11% of foliage)
  const isFrost=!light&&!wire&&!stream&&!flash&&((shell>.89&&p>.66&&rnd()<.48)||(rnd()<.038))
  let color
  if(stream) color=(i%2===0)?warm[~~(rnd()*warm.length)]:moon[~~(rnd()*moon.length)]
  else if(light||flash) color=warm[~~(rnd()*warm.length)]
  else if(isFrost) color=frostPalette[~~(rnd()*frostPalette.length)]
  else color=pinePalette[~~(rnd()*pinePalette.length)]

  const attenuation=(light?1.08:(isFrost?.48+.36*shell:.24+.62*shell*shell))*lumBoost
  shades.push(color[0]*attenuation,color[1]*attenuation,color[2]*attenuation)
  let size=(stream?.026+pow(rnd(),3)*.112:flash?.16+rnd()*.19:wire?.028+rnd()*.032:light?.020+pow(rnd(),3)*.088:isFrost?.016+rnd()*.034:.014+rnd()*.035)*szBoost
  details.push(size,rnd()*22,stream?4:flash?3:wire?2:light?1:0)
 }
 attr(g,'position',home);g.setAttribute('aCompactPos',g.attributes.position);attr(g,'aGalaxyPos',away);attr(g,'aShade',shades);attr(g,'aInfo',details)
 const m=object(g,new T.ShaderMaterial({...add,uniforms:U,vertexShader:`
 attribute vec3 aCompactPos,aGalaxyPos,aShade,aInfo;
 uniform float uExpansion,uTime,uPixels,uAspect,uBirth,uCatDim,uWeaveTurn,uAutoSpin;
 varying vec3 shade; varying float flare;
 void main(){
 if(uWeaveTurn<-0.5){gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=1.;shade=vec3(0.);flare=0.;return;}
 vec3 start=aCompactPos;
 float trail=1.;
 if(aInfo.z>3.5){
  float t=fract(start.x+uTime*.074),h=1.-t;
  float a=h*15.71+start.y-uTime*.31;
  float radius=.215+2.42*pow(h,.815)+start.z+.036*sin(aInfo.y+uTime*2.);
  start=vec3(sin(a)*radius,3.09-5.79*h+start.z,cos(a)*radius);
  trail=mix(smoothstep(0.,.11,t)*(1.-smoothstep(.82,1.,t))*(.55+.45*sin(uTime*4.+aInfo.y)),1.,uExpansion);
 }
 // Fast-path once weaving completes (uWeaveTurn > 9.5) to skip 62k pow/atan ALU ops per frame!
 float born=1.;
 vec3 birthStart=start;
 if(uWeaveTurn<9.5){
  float sY=pow(clamp((start.y+2.96)/6.33,0.,1.),1.06383);
  float baseTurn=sY*6.2;
  float ang=atan(start.x,start.z)+uAutoSpin;
  float phasePt=(-2.010619-ang)/6.2831853;
  float delta=fract(phasePt-baseTurn+.5)-.5;
  float ptTurn=max(0.,baseTurn+delta*.88);
  born=smoothstep(ptTurn-.03,ptTurn+.16,uWeaveTurn);
  if(born<=.002){gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=1.;shade=vec3(0.);flare=0.;return;}
  float swirl=(1.-born)*.32;
  float cs=cos(swirl),sn=sin(swirl);
  birthStart=vec3((start.x*cs-start.z*sn)*(1.+.06*(1.-born)),start.y-.07*(1.-born),(start.x*sn+start.z*cs)*(1.+.06*(1.-born)));
 }
 vec3 pos=birthStart;
 if(uExpansion>.001){
  vec3 galaxy=aGalaxyPos;
  float narrow=smoothstep(.35,1.28,uAspect);
  galaxy.xz*=mix(.43,1.,narrow);galaxy.y*=mix(1.32,.94,narrow);
  pos=mix(birthStart,galaxy,uExpansion);
 }
 float wave=sin(uTime*1.45+aInfo.y);
 pos.y+=.014*wave+uExpansion*.12*sin(aInfo.y+uTime*.58);
 vec4 mv=modelViewMatrix*vec4(pos,1.);
 gl_Position=projectionMatrix*mv;
 float lum=.78+.22*wave;
 flare=step(2.5,aInfo.z)*(1.-step(3.5,aInfo.z));
 float k=aInfo.z>3.5?2.25:(aInfo.z<.5?.43:.86);
 float birthFlash=born*(1.-born)*4.;
 vec3 baseShade=mix(aShade,vec3(1.,.80,.42),uExpansion*.34);
 shade=mix(baseShade,vec3(.92,.96,1.),birthFlash*.48)*k*lum*trail*born*uCatDim;
 gl_PointSize=max(1.,uPixels*aInfo.x*(1.+wave*.13)*(.45+.55*born+birthFlash*.32)*clamp(14./-mv.z,.65,1.52))*mix(1.,.90,step(uAspect,.8));
 }`,fragmentShader:`
 varying vec3 shade;varying float flare;
 void main(){
 vec2 p=abs(gl_PointCoord-.5)*2.;float r=dot(p,p);
 if(r>1.)discard;
 float glow=exp(-4.5*r)*.29+exp(-26.*r)*1.55;
 if(flare>.5)glow=.33*exp(-4.*r)+1.5*exp(-95.*r)+max(0.,1.-min(p.x,p.y)*24.)*pow(max(0.,1.-r),3.);
 gl_FragColor=vec4(shade*glow,1.);
 }`}),tree,T.Points)
 m.renderOrder=2
}

// Starlit blue-hour sky, drifting snow, and icy-gold ground sparkle
{
 const g=new T.BufferGeometry(),pos=[],meta=[],color=[]
 const skyCount=mobile?2100:3500, floorCut=Math.round(skyCount*.47)
 for(let i=0;i<skyCount;i++){
  let a=rnd()*TAU,r=.25+pow(rnd(),.68)*4.7
  const floor=i<floorCut,flake=i%4===1,big=i%41===0
  if(floor)pos.push(sin(a)*r,-3.16+rnd()*.09,cos(a)*r)
  else pos.push(rnd()*2-1,rnd()*2-1,rnd())
  meta.push(floor?0:flake?2:1,rnd()*30,(big?.22+rnd()*.24:.011+pow(rnd(),4)*.084)*(mobile?1.12:1))
  color.push(...rgb(floor?(i%3===0?silverIce:gold):(!flake&&i%3?gold:silverIce)))
 }
 attr(g,'position',pos);attr(g,'meta',meta);attr(g,'tone',color)
 object(g,new T.ShaderMaterial({...add,uniforms:U,vertexShader:`
 attribute vec3 meta,tone;uniform float uTime,uPixels,uExpansion,uBirth;varying vec3 shade;varying float soft;
 void main(){
 float t=meta.y,w=sin(t+uTime*.7);vec3 p=position;
 soft=step(.2,meta.z);
 float k=.24+.58*(.5+.5*w);
 if(meta.x<.5){
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);k*=max(.0,1.-.17*length(p.xz))*(1.-uExpansion)*smoothstep(0.,.45,uBirth);
 }else{
 p.y=mod(p.y+1.-uTime*(meta.x>1.5?.019+.033*p.z:.0009),2.)-1.;
 p.x+=.017*w;
 gl_Position=vec4(p.xy,.999,1.);
 k*=.30+.78*p.z;
 }
 gl_PointSize=max(1.2,meta.z*uPixels); shade=tone*k;
 }`,fragmentShader:`
 varying vec3 shade;varying float soft;
 void main(){vec2 p=2.*gl_PointCoord-1.;float r=dot(p,p);
 gl_FragColor=vec4(shade*mix(exp(-5.*r)*.65+exp(-20.*r),.14*exp(-3.1*r),soft),1.);}`}),scene,T.Points)
}

// Refined metallic studio shader with cool moonlight fill + warm champagne key speculars
const metalCode=`
 varying vec3 vNormal,vEye,vColor;
 uniform float uTime,uGreet,uCatDim;
 void main(){
 vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;
 vec3 e=normalize(vEye), r=reflect(-e,n);
 float rim=pow(1.-abs(dot(n,e)),3.);
 float diff=.46+.31*n.y-.12*n.x+.10*n.z;
 float band=.22*exp(-16.*abs(r.y+.14))+.40*smoothstep(.1,.85,r.y);
 float s=max(0.,dot(r,normalize(vec3(-.55,.68,.55))));
 float spec=pow(s,16.)*.48+pow(s,102.)*.86;
 float strip=.68*pow(max(0.,dot(r,normalize(vec3(.95,.27,-.08)))),28.);
 vec3 coolRim=vec3(.68,.84,1.)*rim*.22;
 vec3 c=(vColor*(diff+band+.16*rim)+vec3(1.,.90,.68)*(spec+strip+.22*rim)+coolRim)*uCatDim;
 gl_FragColor=vec4(c,1.);}`

const metal=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:`
 attribute vec3 tint;
 varying vec3 vNormal,vEye,vColor;
 void main(){
 mat4 mv=modelViewMatrix*instanceMatrix;
 vec4 p=mv*vec4(position,1.);
 vNormal=mat3(mv)*normal;vEye=-p.xyz;vColor=tint*instanceColor;
 gl_Position=projectionMatrix*p;}`,fragmentShader:metalCode})

function shape(parts){
 const pos=[],norm=[],tint=[]
 for(const [geo,c,x=0,y=0,z=0,rx=0,ry=0,rz=0] of parts){
  const g=geo.index?geo.toNonIndexed():geo.clone()
  g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
  pos.push(...g.attributes.position.array);norm.push(...g.attributes.normal.array)
  const col=rgb(c)
  for(let i=0;i<g.attributes.position.count;i++)tint.push(...col)
 }
 const g=new T.BufferGeometry();attr(g,'position',pos);attr(g,'normal',norm);attr(g,'tint',tint);return g
}
const box=(...args)=>new T.BoxGeometry(...args),ball=(r,w=12,h=8)=>new T.SphereGeometry(r,w,h)
const batches=[],dummy=new T.Object3D(),white=0xffffff
function batch(geo,n,make,kind,parent=tree){
 const mesh=new T.InstancedMesh(geo,metal,n),items=[]
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;parent.add(mesh)
 for(let i=0;i<n;i++){
  const item=make(i);item.q=rnd()*TAU;item.b=galaxy(i,n,2.5);items.push(item)
  mesh.setColorAt(i,new T.Color(item.c||white).convertLinearToSRGB())
 }
 batches.push({mesh,items,kind})
}
function hang(i,n,s,c,rMul=.99){
 const h=.11+.88*(i+rnd()*.7)/n, a=2.39996*i+n, r=radius(h)*rMul
 return {p:[r*sin(a),3.06-5.74*h,r*cos(a)],s,c,a}
}

// Sculpted 3D Ice-White & Champagne-Gold Winter Camellia/Rose Flower (lean smooth geometry for fast mobile WebGL)
function makeWinterFlowerGeo(){
 const parts=[]
 // Outer 5 sculpted petals
 for(let i=0;i<5;i++){
  const a=i*TAU/5
  const petal=new T.SphereGeometry(.42,7,5)
  petal.scale(.72,1.18,.20)
  petal.translate(0,.34,.08)
  petal.rotateX(.52)
  petal.rotateZ(a)
  parts.push([petal,0xf2f8ff])
 }
 // Inner 5 cupped ivory-pearl petals
 for(let i=0;i<5;i++){
  const a=i*TAU/5+TAU/10
  const petal=new T.SphereGeometry(.30,6,5)
  petal.scale(.68,1.08,.22)
  petal.translate(0,.22,.14)
  petal.rotateX(.82)
  petal.rotateZ(a)
  parts.push([petal,0xfff6e2])
 }
 // Warm champagne-gold stamen core & tiny gilded tips
 parts.push([ball(.14,7,5),0xffd578,0,0,.16])
 for(let i=0;i<6;i++){
  const a=i*TAU/6
  parts.push([ball(.045,5,4),0xfff0be,cos(a)*.17,sin(a)*.17,.22])
 }
 return shape(parts)
}

// Sculpted 3D Frosted Spruce-Gold Pine Leaf Sprig (for intro magic bloom)
function makePineLeafGeo(){
 const parts=[]
 // Central golden vein stem
 parts.push([box(.055,1.05,.04),0xe8c474,0,.46,0])
 // Layered frosted spruce leaf blades
 const pairs=[[0.24,0.34,0.52],[0.46,0.44,0.46],[0.68,0.40,0.42],[0.88,0.28,0.34]]
 for(const [y,len,ang] of pairs){
  for(const s of [-1,1]){
   const blade=new T.SphereGeometry(.26,5,4)
   blade.scale(.32,len/.26,.16)
   blade.translate(0,len*.45,0)
   blade.rotateZ(s*ang)
   blade.translate(s*.04,y,0)
   parts.push([blade,y>.6?0x9ad8cf:0x247d76])
  }
 }
 // Frost-gilded tip leaf
 const tip=new T.SphereGeometry(.22,5,4)
 tip.scale(.36,1.1,.16)
 parts.push([tip,0xd7f1ff,0,1.04,0])
 return shape(parts)
}

const winterFlowerGeo=makeWinterFlowerGeo()
const pineLeafGeo=makePineLeafGeo()

// Ornaments: champagne gold, velvet burgundy, moonlight ice-silver
batch(shape([[ball(1,mobile?10:12,mobile?7:8),white],[new T.CylinderGeometry(.25,.27,.23,8),gold,0,1.04],[new T.TorusGeometry(.16,.038,4,8),gold,0,1.29]]),84,
 i=>hang(i,84,.068+rnd()*.08,[0xa61d34,0xf5d182,0xdcecff,0xfff2cc,0x84182d][i%5]),'sphere')

function bowParts(x,y,z,size){
 const parts=[]
 for(const sign of [-1,1]){
  const loop=new T.TorusGeometry(.46*size,.137*size,5,10)
  loop.scale(1,.65,.72)
  parts.push([loop,gold,x+sign*.46*size,y+.16*size,z,0,0,sign*.32])
  parts.push([box(.24*size,.82*size,.07*size),gold,x+sign*.29*size,y-.32*size,z,0,0,sign*.5])
 }
 parts.push([ball(.26*size,8,6),gold,x,y,z+.04*size]);return parts
}
batch(shape(bowParts(0,0,0,1)),16,i=>hang(i,16,.15+rnd()*.085,i%2?0xb8223b:0xfef4dc),'bow')

// Intricate 6-branch ice-crystal snowflake
const branches=[]
for(let i=0;i<6;i++){
 const a=i*TAU/6
 branches.push([box(.06,1,.048),white,-.5*sin(a),.5*cos(a),0,0,0,a])
 for(let j of [-1,1]){
  branches.push([box(.052,.38,.044),white,-.64*sin(a)+j*.125*cos(a),.64*cos(a)+j*.125*sin(a),0,0,0,a-j*.78])
  branches.push([box(.042,.24,.04),white,-.36*sin(a)+j*.09*cos(a),.36*cos(a)+j*.09*sin(a),0,0,0,a-j*.78])
 }
}
const crystal=shape(branches)
batch(crystal,24,i=>hang(i,24,.105+rnd()*.068,i%3?0xeaf5ff:cream,1.02),'flake')
// Permanent sculpted Ice-White & Champagne-Gold flowers gracing the snow-pine canopy
batch(winterFlowerGeo,22,i=>hang(i,22,.165+rnd()*.072,i%3===0?0xfff6e5:0xf4faff,1.035),'flower')
batch(crystal,mobile?34:56,()=>({p:[rnd()*2-1,rnd()*2-1,rnd()*5-2.5],s:.022+rnd()*.068,c:0xeef7ff}),'snow',scene)

// Dedicated luxury gift shader: matte embossed velvet box body + glossy satin silk ribbon + warm glowing hollow interior
function giftShape(parts){
 const pos=[],norm=[],tint=[],mtype=[]
 for(const [geo,c,mt=0,x=0,y=0,z=0,rx=0,ry=0,rz=0] of parts){
  const g=geo.index?geo.toNonIndexed():geo.clone()
  g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
  pos.push(...g.attributes.position.array);norm.push(...g.attributes.normal.array)
  const col=rgb(c)
  for(let i=0;i<g.attributes.position.count;i++){tint.push(...col);mtype.push(mt)}
 }
 const g=new T.BufferGeometry()
 attr(g,'position',pos);attr(g,'normal',norm);attr(g,'tint',tint);attr(g,'aMatType',mtype,1)
 return g
}

function makeGiftMat(){
 return new T.ShaderMaterial({
  uniforms:{...U, uOpenGlow:{value:0}},
  side:T.DoubleSide,
  vertexShader:`
   attribute vec3 tint;
   attribute float aMatType;
   varying vec3 vNormal,vEye,vColor,vLocal;
   varying float vMat;
   void main(){
    vLocal=position;
    vMat=aMatType;
    vec4 p=modelViewMatrix*vec4(position,1.);
    vNormal=normalMatrix*normal;
    vEye=-p.xyz;
    vColor=tint;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec3 vNormal,vEye,vColor,vLocal;
   varying float vMat;
   uniform float uTime,uCatDim,uOpenGlow;
   void main(){
    vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;
    vec3 e=normalize(vEye), r=reflect(-e,n);
    float ndote=abs(dot(n,e));
    float fres=pow(1.-ndote, 2.6);
    float diff=.50+.30*n.y-.10*n.x+.14*n.z;
    vec3 col;
    if(vMat<.5){
     // Matte velvet / embossed fine damask wrapping paper with tactile micro-weave & lush velvet sheen
     float weave=sin((vLocal.x+vLocal.z)*44.+vLocal.y*44.)*sin((vLocal.x-vLocal.z)*44.-vLocal.y*44.);
     float grain=.955+.045*weave;
     float ao=.82+.18*smoothstep(-.42,.34,vLocal.y);
     float velvetSheen=pow(1.-ndote, 2.1)*.42;
     float softSpec=pow(max(0.,dot(r,normalize(vec3(-.45,.72,.52)))), 14.)*.18;
     vec3 sheenCol=mix(vec3(.78,.88,1.), vec3(1.,.90,.70), .52);
     col=vColor*grain*ao*(diff+.14)+sheenCol*velvetSheen*mix(vColor,vec3(1.),.38)+vec3(1.,.93,.80)*softSpec;
    }else if(vMat<1.5){
     // Glossy metallic satin ribbon & champagne-gold foil rim trim
     float band=.24*exp(-14.*abs(r.y+.10))+.42*smoothstep(.12,.88,r.y);
     float s1=max(0.,dot(r,normalize(vec3(-.52,.68,.52))));
     float spec=pow(s1,20.)*.58+pow(s1,110.)*.95;
     float strip=.72*pow(max(0.,dot(r,normalize(vec3(.92,.30,-.10)))),26.);
     col=vColor*(diff+band+.18*fres)+vec3(1.,.92,.72)*(spec+strip+.26*fres)+vec3(.72,.86,1.)*fres*.18;
    }else if(vMat<2.5){
     // Deep plush velvet interior cavity walls — catches warm golden fairy light when opened!
     float cavityDepth=smoothstep(-.36,.36,vLocal.y);
     float innerBounce=(.18+.82*(1.-cavityDepth))*uOpenGlow;
     col=vColor*(.32+.28*cavityDepth)+vec3(1.,.78,.42)*innerBounce*.92;
    }else{
     // Warm golden inner cushion lining at bottom of hollow box
     float rad=length(vLocal.xz);
     float glow=exp(-rad*rad*4.2)*(.42+1.25*uOpenGlow);
     col=vColor*.48+vec3(1.,.86,.56)*glow;
    }
    gl_FragColor=vec4(col*uCatDim, 1.);
   }`
 })
}

// Sculpted 4-loop satin bow for luxury gift lids (matType=1 for glossy satin sheen)
function giftBowParts(x,y,z,size,ribbonCol,knotCol){
 const parts=[]
 for(const [angY,tiltZ,sc] of [[0,.32,1],[.48,.24,.78],[-.48,.24,.78]]){
  for(const sign of [-1,1]){
   const loop=new T.TorusGeometry(.44*size*sc,.125*size*sc,6,12)
   loop.scale(1,.62,.68)
   loop.rotateZ(sign*tiltZ)
   loop.translate(sign*.42*size*sc, .15*size*sc, 0)
   loop.rotateY(angY)
   parts.push([loop,ribbonCol,1,x,y,z])
  }
 }
 // Flowing ribbon tails resting lightly on lid top
 for(const sign of [-1,1]){
  parts.push([box(.21*size,.032*size,.76*size),ribbonCol,1,x+sign*.22*size,y+.012*size,z+.26*size,.05,sign*.42,0])
 }
 parts.push([ball(.20*size,8,6),knotCol,1,x,y+.08*size,z])
 return parts
}

// Hinged truly hollow luxury gift boxes resting steadily on groundGroup (appear AFTER tree finishes!)
const gifts=[[-1.96,.53,.67],[-1.35,1.12,.53],[-.86,.32,.89],[-.27,1.32,.45],[.26,.58,.68],[.89,1.11,.57],[1.55,.53,.82],[2.08,.89,.46],[-1.56,-1,.73],[1,-1.46,.64],[0,-1.38,.57]]
// Order gifts smoothly around the snowy base for staggered post-tree drop arrival
const giftDropOrder=gifts.map(([x,z],i)=>({i,a:Math.atan2(x,z)})).sort((a,b)=>a.a-b.a).reduce((acc,o,rank)=>{acc[o.i]=rank;return acc},[])
// Luxury velvet palettes: [velvetOuter, satinRibbon, innerVelvet, goldTrim]
const giftThemes=[
 [0x7e162c, 0xf2cb77, 0x3b0c18, 0xf7da94], // Velvet Burgundy + Champagne Gold Satin
 [0xece0c8, 0x991932, 0x5c4738, 0xf2cb77], // Warm Ivory Cashmere + Velvet Burgundy Satin
 [0x152c59, 0xf2cb77, 0x0b1733, 0xf7da94], // Midnight Sapphire Velvet + Champagne Gold Satin
]
const giftGeos=giftThemes.map(([outerCol,ribbonCol,innerCol,trimCol])=>{
 // 100% HOLLOW BOX BODY: y in [-0.42, +0.36], outer 1.00x1.00, wall thickness 0.068, open top cavity!
 const W=1.0, H=.78, T=.068, yBot=-.42, yTop=.36, yMid=(yBot+yTop)*.5
 const innerW=W-T*2, wallH=H-.07, wallY=yBot+.07+wallH*.5
 const bodyParts=[
  // Solid base slab & warm glowing inner cushion floor
  [box(W,.07,W), outerCol, 0, 0, yBot+.035, 0],
  [box(innerW-.008,.018,innerW-.008), 0xffe4a8, 3, 0, yBot+.079, 0],
  // 4 outer velvet walls forming the true hollow cavity
  [box(W,wallH,T), outerCol, 0, 0, wallY,  W*.5-T*.5],
  [box(W,wallH,T), outerCol, 0, 0, wallY, -W*.5+T*.5],
  [box(T,wallH,innerW), outerCol, 0, -W*.5+T*.5, wallY, 0],
  [box(T,wallH,innerW), outerCol, 0,  W*.5-T*.5, wallY, 0],
  // 4 dark plush inner velvet lining faces inside the cavity
  [box(innerW-.004,wallH-.01,.012), innerCol, 2, 0, wallY,  innerW*.5-.006],
  [box(innerW-.004,wallH-.01,.012), innerCol, 2, 0, wallY, -innerW*.5+.006],
  [box(.012,wallH-.01,innerW-.004), innerCol, 2, -innerW*.5+.006, wallY, 0],
  [box(.012,wallH-.01,innerW-.004), innerCol, 2,  innerW*.5-.006, wallY, 0],
  // Crisp gold-foil rim trim around all 4 open top edges
  [box(W+.008,.020,T+.008), trimCol, 1, 0, yTop+.004,  W*.5-T*.5],
  [box(W+.008,.020,T+.008), trimCol, 1, 0, yTop+.004, -W*.5+T*.5],
  [box(T+.008,.020,innerW), trimCol, 1, -W*.5+T*.5, yTop+.004, 0],
  [box(T+.008,.020,innerW), trimCol, 1,  W*.5-T*.5, yTop+.004, 0],
  // 4 satin silk ribbons strictly wrapping the OUTSIDE walls (never crossing the hollow open top!)
  [box(.145,H-.01,.018), ribbonCol, 1, 0, yMid,  W*.5+.009],
  [box(.145,H-.01,.018), ribbonCol, 1, 0, yMid, -W*.5-.009],
  [box(.018,H-.01,.145), ribbonCol, 1, -W*.5-.009, yMid, 0],
  [box(.018,H-.01,.145), ribbonCol, 1,  W*.5+.009, yMid, 0],
  // Fine gold base piping on box bottom corners
  [box(W+.012,.024,W+.012), trimCol, 1, 0, yBot+.012, 0],
 ]

 // HOLLOW OVERHANGING LID built relative to exact rear-top outer hinge pivot (0, yTop=+0.36, z=-0.54)!
 // Lid center sits at z = +0.54 in lidPivot space; roof spans y in [0, +0.048], hollow skirts drop to y = -0.165
 const L=1.08, skirtH=.165, skirtT=.040, roofH=.046, lz=L*.5
 const lidParts=[
  // Outer velvet roof panel + dark plush underside ceiling
  [box(L,roofH,L), outerCol, 0, 0, roofH*.5, lz],
  [box(L-skirtT*2,.012,L-skirtT*2), innerCol, 2, 0, -.004, lz],
  // 4 hollow overhanging lid skirts (front, back, left, right)
  [box(L,skirtH,skirtT), outerCol, 0, 0, -skirtH*.5, lz+L*.5-skirtT*.5],
  [box(L,skirtH,skirtT), outerCol, 0, 0, -skirtH*.5, lz-L*.5+skirtT*.5],
  [box(skirtT,skirtH,L-skirtT*2), outerCol, 0, -L*.5+skirtT*.5, -skirtH*.5, lz],
  [box(skirtT,skirtH,L-skirtT*2), outerCol, 0,  L*.5-skirtT*.5, -skirtH*.5, lz],
  // Subtle gold hairline along lower lid rim
  [box(L+.008,.016,skirtT+.008), trimCol, 1, 0, -skirtH+.008, lz+L*.5-skirtT*.5],
  [box(L+.008,.016,skirtT+.008), trimCol, 1, 0, -skirtH+.008, lz-L*.5+skirtT*.5],
  [box(skirtT+.008,.016,L-skirtT*2), trimCol, 1, -L*.5+skirtT*.5, -skirtH+.008, lz],
  [box(skirtT+.008,.016,L-skirtT*2), trimCol, 1,  L*.5-skirtT*.5, -skirtH+.008, lz],
  // Crossed satin silk ribbons across lid top & outer skirts
  [box(.148,.018,L+.024), ribbonCol, 1, 0, roofH+.009, lz],
  [box(L+.024,.018,.148), ribbonCol, 1, 0, roofH+.009, lz],
  [box(.148,skirtH+.02,.018), ribbonCol, 1, 0, -skirtH*.5+.01, lz+L*.5+.009],
  [box(.148,skirtH+.02,.018), ribbonCol, 1, 0, -skirtH*.5+.01, lz-L*.5-.009],
  [box(.018,skirtH+.02,.148), ribbonCol, 1, -L*.5-.009, -skirtH*.5+.01, lz],
  [box(.018,skirtH+.02,.148), ribbonCol, 1,  L*.5+.009, -skirtH*.5+.01, lz],
  // Sculpted 4-loop luxury satin bow crowning the lid
  ...giftBowParts(0, roofH+.02, lz, .36, ribbonCol, trimCol),
 ]
 return {bodyGeo:giftShape(bodyParts), lidGeo:giftShape(lidParts)}
})

// Soft warm champagne-gold interior magic spill texture (only lights up on tease crack or open!)
const innerGlowTex=(()=>{
 const c=document.createElement('canvas');c.width=128;c.height=128
 const ctx=c.getContext('2d');ctx.translate(64,64)
 const g=ctx.createRadialGradient(0,0,0,0,0,62)
 g.addColorStop(0,'#fffbe8ff')
 g.addColorStop(.28,'#ffe08ce6')
 g.addColorStop(.60,'#ffb84d52')
 g.addColorStop(1,'#9bc7ff00')
 ctx.fillStyle=g;ctx.fillRect(-64,-64,128,128)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
})()

// Delicate starlight glint for the playfully teasing gift box crack (no permanent cluttered beacons!)
const peekSparkTex=(()=>{
 const c=document.createElement('canvas');c.width=128;c.height=128
 const ctx=c.getContext('2d');ctx.translate(64,64)
 const g=ctx.createRadialGradient(0,0,0,0,0,54)
 g.addColorStop(0,'#fffef4');g.addColorStop(.22,'#ffe49ccc');g.addColorStop(.55,'#98d0ff38');g.addColorStop(1,'#98d0ff00')
 ctx.fillStyle=g;ctx.fillRect(-64,-64,128,128)
 ctx.fillStyle='#fffdf0';ctx.beginPath()
 for(let i=0;i<8;i++){const a=i*PI/4,r=i%2?4.5:46;if(!i)ctx.moveTo(cos(a)*r,sin(a)*r);else ctx.lineTo(cos(a)*r,sin(a)*r)}
 ctx.closePath();ctx.fill()
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
})()

const giftEntries=[],giftHits=[]
gifts.forEach(([x,z,s],i)=>{
 const {bodyGeo,lidGeo}=giftGeos[i%3]
 const mat=makeGiftMat()
 const group=new T.Group();groundGroup.add(group)
 group.add(new T.Mesh(bodyGeo,mat))
 // Pivot at exact rear-top outer rim edge (0, +0.36, -0.54)
 const lidPivot=new T.Group();lidPivot.position.set(0,.36,-.54);group.add(lidPivot)
 lidPivot.add(new T.Mesh(lidGeo,mat))
 // Cat perch nestled cleanly inside the hollow box cavity!
 const perch=new T.Object3D();perch.position.set(0,.16,.02);group.add(perch)
 const hitMesh=new T.Mesh(new T.BoxGeometry(1.32,1.26,1.32),new T.MeshBasicMaterial({visible:false}))
 hitMesh.position.y=.08;hitMesh.userData={giftIndex:i};group.add(hitMesh);giftHits.push(hitMesh)
 // Warm golden glow peeking out from inside the hollow box
 const innerGlow=new T.Sprite(new T.SpriteMaterial({map:innerGlowTex,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 innerGlow.position.set(0,.34,0);innerGlow.scale.setScalar(1.05);innerGlow.visible=false;innerGlow.renderOrder=16;group.add(innerGlow)
 // Delicate starlight glint emerging right above the front crack when this box playfully teases
 const peekSpark=new T.Sprite(new T.SpriteMaterial({map:peekSparkTex,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 peekSpark.position.set(0,.52,.36);peekSpark.scale.setScalar(.55);peekSpark.visible=false;peekSpark.renderOrder=17;group.add(peekSpark)
 giftEntries.push({
  i,order:giftDropOrder[i],group,lidPivot,perch,hitMesh,mat,innerGlow,peekSpark,
  p:[x,-3.14+.42*s,z],s,a:rnd()*.95-.48,q:rnd()*TAU,b:galaxy(i,gifts.length,2.5),
  openTarget:0,openAmt:0,wiggle:0,closeAt:-1,landBurst:false
 })
})

let staticBatchesFrozen=false, shadowDirty=true
function updateBatches(dt=.016){
 const narrow=portrait?min(.84,vw/13.6):min(.88,vw/13)
 const compactSettled=introState==='done'&&exp<.001&&greet<.001
 for(const {mesh,items,kind} of batches){
  const snow=kind==='snow'
  const isStatic=!snow&&kind!=='flower'
  if(isStatic&&compactSettled&&staticBatchesFrozen)continue
  for(let i=0;i<items.length;i++){
   const {p,b,q,a,s}=items[i],t=time*.56+q
   if(snow){
    dummy.position.set((p[0]*.65+.036*sin(t))*vw,(((p[1]+5-time*(.014+.19*s))%2+2)%2-1)*vh*.71,p[2])
    dummy.rotation.set(.38*sin(t),.54*cos(t),q+time*.19)
    dummy.scale.setScalar(s)
   }else{
    const pop=introState==='done'?1:backOut(min(1,max(0,(weaveTurn-weaveTurnAt(p[0],p[1],p[2],autoSpin))/.22)))
    dummy.position.set(mix(p[0],b[0]*narrow,exp),mix(p[1],Math.tanh(b[1]*.325)*(portrait?2.82:2.28)+.15*sin(t),exp),mix(p[2],b[2]*narrow,exp))
    if(kind==='flower'){
     // Face outward gracefully from the tree trunk with gentle breathing sway
     const faceY=Math.atan2(p[0],p[2])
     dummy.rotation.set(-.18+.06*sin(t)+exp*.45*sin(t), faceY+exp*t, .08*cos(t)+exp*.5*cos(t))
    }else{
     dummy.rotation.set(exp*.45*sin(t),a+exp*t,exp*.62*cos(t))
    }
    dummy.scale.setScalar(s*pop*(1-greet*.98)*(1-exp*.26))
   }
   dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)
  }
  mesh.instanceMatrix.needsUpdate=true
 }
 staticBatchesFrozen=compactSettled

 // Playful periodic tease on one front-facing closed gift box (gentle wiggle + lid peeks a crack spilling warm gold light!)
 if(introState==='done'&&exp<.12&&greet<.1){
  giftTeaseAge+=dt
  const teaseDur=hasOpenedAnyGift?1.90:2.35
  if(giftTeaseAge>teaseDur){
   giftTeaseIdx=-1
   nextGiftTeaseAt-=dt
   if(nextGiftTeaseAt<=0){
    teaseGiftBox(!hasOpenedAnyGift)
    nextGiftTeaseAt=hasOpenedAnyGift?11.0:2.2
   }
  }
 }else{
  giftTeaseIdx=-1;giftTeaseAge=99
 }

 for(let i=0;i<giftEntries.length;i++){
  const g=giftEntries[i],t=time*.56+g.q
  // Gifts appear AFTER the Christmas tree finishes weaving & Bethlehem Star ignites (t >= 7.12s)!
  let dropU=0
  if(introState==='done'){
   dropU=1
  }else if(introState==='playing'){
   const startT=7.12+g.order*.085
   dropU=min(1,max(0,(introTime-startT)/.48))
  }
  const pop=dropU<=0?0:backOut(min(1,dropU*1.12))
  // Soft airborne drop into snow with gentle elastic landing squash
  const dropY=dropU>=1?0:(1-pow(1-dropU,2.4))<1?pow(1-dropU,2.2)*.64:0
  const squash=dropU>.65&&dropU<1?sin((dropU-.65)/.35*PI)*.10:0
  if(dropU>=.76&&!g.landBurst&&introState==='playing'){
   g.landBurst=true
   const wp=vec(g.p[0],-3.10,g.p[2]).applyMatrix4(groundGroup.matrixWorld)
   magicApi.burstAt(wp, 10)
  }

  g.openAmt+=(g.openTarget-g.openAmt)*(1-Math.exp(-10.5*dt))
  g.wiggle*=Math.exp(-6.5*dt)

  // Compute playful tease wiggle & lid peek crack for the active teaser box
  let teasePeek=0, teaseWigX=0, teaseWigZ=0, teaseHop=0
  const teaseDur=hasOpenedAnyGift?1.90:2.35
  if(i===giftTeaseIdx&&g.openTarget<.05&&giftTeaseAge<teaseDur){
   const u=giftTeaseAge/teaseDur
   const env=sin(u*PI)
   teaseWigZ=sin(u*TAU*3.5)*.105*env
   teaseWigX=cos(u*TAU*2.5)*.05*env
   teaseHop=max(0,sin(u*TAU*2.0))*.065*env
   // Smooth curious lid crack letting warm champagne gold spill out
   teasePeek=sin(min(1,max(0,(u-.10)/.80))*PI)*.28
  }

  const gx=mix(g.p[0],g.b[0]*narrow,exp)
  const gy=mix(g.p[1]+dropY+teaseHop,Math.tanh(g.b[1]*.325)*(portrait?2.82:2.28)+.15*sin(t),exp)
  const gz=mix(g.p[2],g.b[2]*narrow,exp)
  g.group.position.set(gx,gy,gz)
  g.group.rotation.set(
   exp*.45*sin(t)+sin(time*24)*g.wiggle*.12+teaseWigX,
   g.a+exp*t,
   exp*.62*cos(t)+cos(time*22)*g.wiggle*.10+teaseWigZ
  )
  const sc=g.s*pop*(1-greet*.98)*(1-exp*.28)
  g.group.scale.set(max(.0001,sc*(1+squash*.6)), max(.0001,sc*(1-squash)), max(.0001,sc*(1+squash*.6)))
  g.group.visible=sc>.005

  if(g.closeAt>0&&time>=g.closeAt){g.openTarget=0;g.closeAt=-1}

  // Physically accurate TWO-STAGE lid opening:
  // Stage 1 lifts lid straight up past the overhanging skirt so zero geometry intersects the box rim;
  // Stage 2 hinges cleanly backward up to 104° around the exact outer rear-top edge (0, 0.36, -0.54)!
  const openEff=max(g.openAmt, teasePeek)
  const liftY=g.openAmt>=teasePeek
   ? smooth(0.,.34,g.openAmt)*.178
   : teasePeek*.16
  const backSlide=g.openAmt>=teasePeek
   ? smooth(.22,1.,g.openAmt)*.044
   : 0
  const hingeAngle=g.openAmt>=teasePeek
   ? -smooth(.14,1.,g.openAmt)*1.82
   : -teasePeek*.86
  g.lidPivot.position.set(0, .36+liftY, -.54-backSlide)
  g.lidPivot.rotation.x=hingeAngle

  // Warm interior golden magic glow & teasing crack starlight
  const glowAmt=min(1, g.openAmt*1.15 + teasePeek*2.6)
  g.mat.uniforms.uOpenGlow.value=glowAmt
  const showInner=glowAmt>.03&&exp<.12&&greet<.1&&g.group.visible
  g.innerGlow.visible=showInner
  if(showInner){
   g.innerGlow.material.opacity=min(.92, glowAmt*.86)
   g.innerGlow.scale.setScalar(.85+glowAmt*.58)
   g.innerGlow.position.y=.26+glowAmt*.14
  }
  const showSpark=teasePeek>.04&&g.openAmt<.15&&exp<.12&&greet<.1&&g.group.visible
  g.peekSpark.visible=showSpark
  if(showSpark){
   const spK=min(1,teasePeek*4.2)
   g.peekSpark.position.set(sin(time*5+g.q)*.10, .42+spK*.20, .36)
   g.peekSpark.scale.setScalar(.36+spK*.42)
   g.peekSpark.material.opacity=spK*.88
  }

  // Sync per-box ground shadow right as each individual gift box lands on the snow
  if(!compactSettled||shadowDirty){
   const shSc=pop*(1-exp)*(1-greet)
   dummy.position.set(g.p[0],-3.13,g.p[2]);dummy.rotation.set(-PI/2,0,0)
   dummy.scale.set(max(.0001,2.05*g.s*shSc),max(.0001,1.95*g.s*shSc),1)
   dummy.updateMatrix();groundShadow.setMatrixAt(i,dummy.matrix)
  }
 }
 if(!compactSettled||shadowDirty){
  groundShadow.instanceMatrix.needsUpdate=true
  shadowDirty=!compactSettled
 }
}

// Dual luxury ribbons: velvet burgundy trimmed with champagne gold + moonlight silver-champagne silk ribbon
{
 const g=new T.BufferGeometry(),pos=[],end=[],colors=[],indices=[],normal=[],endNormal=[]
 const profile=[[-1,-.18],[-.98,.2],[-.89,.35],[-.82,.13],[0,.44],[.82,.13],[.89,.35],[.98,.2],[1,-.18]]
 const N=mobile?220:320
 for(let band=0;band<2;band++)for(let i=0;i<=N;i++){
  const h=i/N,{a,r,y:top}=ribbonAt(h),w=(.016+.031*h)*(band?1:.68)
  const y=top-band*(.043+.065*h)
  const ga=h*TAU*2.28+3.25,gr=2.2+3.55*h
  for(let j=0;j<profile.length;j++){
   const [v,d]=profile[j],k=pos.length/3
   pos.push(sin(a)*(r+w*d),y+w*v,cos(a)*(r+w*d))
   end.push(sin(ga)*(gr+w*d),2.46-h*4.87+v*w-band*.22+sin(ga+.6)*.73,cos(ga)*(gr+w*d))
   const colHex=(j===1||j===7)?0xfff0c2:(band&&j>=3&&j<=5?0x9f1a33:(band?0xecc171:0xdcecff))
   colors.push(...rgb(colHex))
   let tilt=[-1.4,-.5,.23,-.58,.22,.73,-.5,.56,1.4][j]+.33*sin(2*a)
   normal.push(sin(a),tilt,cos(a));endNormal.push(sin(ga),tilt,cos(ga))
   if(i&&j){let b=k-profile.length;indices.push(b-1,b,k,b-1,k,k-1)}
  }
 }
 attr(g,'position',pos);attr(g,'target',end);attr(g,'normal',normal);attr(g,'toward',endNormal);attr(g,'tint',colors);g.setIndex(indices)
 object(g,new T.ShaderMaterial({side:T.DoubleSide,uniforms:U,vertexShader:`
 attribute vec3 target,toward,tint;uniform float uExpansion,uAspect,uTime,uBirth,uAutoSpin,uWeaveTurn;
 varying vec3 vNormal,vEye,vColor;varying float vTurn;
 void main(){
 if(uWeaveTurn>9.5){vTurn=0.;}else{
  float sY=pow(clamp((position.y+2.96)/6.33,0.,1.),1.06383);
  float baseTurn=sY*6.2;
  float ang=atan(position.x,position.z)+uAutoSpin;
  float phasePt=(-2.010619-ang)/6.2831853;
  float delta=fract(phasePt-baseTurn+.5)-.5;
  vTurn=max(0.,baseTurn+delta*.88);
 }
 vec3 p=target;p.xz*=mix(.43,.93,smoothstep(.35,1.3,uAspect));
 vec4 mv=modelViewMatrix*vec4(mix(position,p,uExpansion),1.);
 vNormal=normalMatrix*mix(normal,toward,uExpansion);vEye=-mv.xyz;
 float sheen=pow(.5+.5*cos(position.y*6.6-uTime*2.35),16.);
 vColor=tint*(1.+.36*sheen)+vec3(.28,.25,.18)*sheen;
 gl_Position=projectionMatrix*mv;}`,fragmentShader:`
 varying vec3 vNormal,vEye,vColor;varying float vTurn;
 uniform float uTime,uGreet,uBirth,uCatDim,uWeaveTurn;
 void main(){
 float front=uWeaveTurn+.02;
 if(vTurn>front)discard;
 float edge=smoothstep(front-.16,front,vTurn)*(1.-smoothstep(6.05,6.45,uWeaveTurn));
 vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;
 vec3 e=normalize(vEye), r=reflect(-e,n);
 float rim=pow(1.-abs(dot(n,e)),3.);
 float diff=.46+.31*n.y-.12*n.x+.10*n.z;
 float band=.22*exp(-16.*abs(r.y+.14))+.40*smoothstep(.1,.85,r.y);
 float s=max(0.,dot(r,normalize(vec3(-.55,.68,.55))));
 float spec=pow(s,16.)*.48+pow(s,102.)*.85;
 float strip=.68*pow(max(0.,dot(r,normalize(vec3(.95,.27,-.08)))),28.);
 vec3 c=(vColor*(diff+band+.16*rim)+vec3(1.,.90,.68)*(spec+strip+.22*rim)+vec3(.82,.93,1.)*edge*1.25)*uCatDim;
 gl_FragColor=vec4(c,1.);}`}))
}

function texture(canvas){
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace
 t.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy());return t
}
function paint(w,h){
 const ca=document.createElement('canvas');ca.width=w;ca.height=h
 return ca.getContext('2d')
}
function billboard(ctx,w,h,parent=scene,glow=false){
 const mat=new T.MeshBasicMaterial({map:texture(ctx.canvas),transparent:true,depthWrite:false,...(glow?add:{})})
 const mesh=object(new T.PlaneGeometry(w,h),mat,parent)
 mesh.renderOrder=glow?3:5;return mesh
}

// 16-point Bethlehem Star crowning the snow-pine
const star=new T.Group();scene.add(star)
{
 const pts=[],tones=[],c=[0xfff8dc,0xf7cf76,0xffecc0,0xd69f48]
 for(let side of [1,-1])for(let i=0;i<16;i++){
  const vertex=k=>{let a=k*PI/8,r=k%2?.178:k%4?.376:.54;return [sin(a)*r,cos(a)*r,k%2?0:side*.028]}
  pts.push(0,0,.19*side,...vertex(i),...vertex(i+1))
  tones.push(...rgb(cream),...rgb(c[i%4]),...rgb(c[i%4]))
 }
 const g=new T.BufferGeometry();attr(g,'position',pts);attr(g,'color',tones)
 object(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),star)
 const ctx=paint(512,512);ctx.translate(256,256)
 const grad=ctx.createRadialGradient(0,0,0,0,0,256)
 for(const [p,color] of [[0,'#fffce0'],[.12,'#ffd87eb8'],[.34,'#9cc7ff42'],[.64,'#ffcb6414'],[1,'#9cc7ff00']])grad.addColorStop(p,color)
 ctx.fillStyle=grad;ctx.fillRect(-256,-256,512,512)
 for(let i=0;i<64;i++){
  ctx.rotate(PI/32);ctx.fillStyle=i%8?'#ffe09438':'#fff8dc9e'
  ctx.beginPath();ctx.moveTo(-1,0);ctx.lineTo(0,i%8?65+rnd()*90:240);ctx.lineTo(1,0);ctx.fill()
 }
 billboard(ctx,2.9,2.9,star,true)
}

// Expansive moonlit snow-frost & champagne-gold floor ring under gifts and outer cat walkway
const floorCtx=paint(1024,1024)
floorCtx.translate(512,512)
const grad=floorCtx.createRadialGradient(0,0,0,0,0,512)
grad.addColorStop(0,'#ffe19c54')
grad.addColorStop(.38,'#9ec6ff2c')
grad.addColorStop(.72,'#82b3ff18')
grad.addColorStop(1,'#82b3ff00')
floorCtx.fillStyle=grad;floorCtx.fillRect(-512,-512,1024,1024)
for(const [r,col] of [[290,'#ffe5a866'],[302,'#c7e2ff4c'],[376,'#ffe3a05e'],[448,'#c4e0ff54'],[462,'#ffe4a644']]){
 floorCtx.beginPath();floorCtx.arc(0,0,r,0,TAU);floorCtx.lineWidth=1.35;floorCtx.strokeStyle=col;floorCtx.stroke()
}
floorCtx.shadowColor='#bcd9ff';floorCtx.shadowBlur=12
for(let i=0;i<22;i++){
 const a=rnd()*TAU,r=300+(i%4)*46
 floorCtx.beginPath();floorCtx.arc(0,0,r,a,a+.2+rnd()*.72)
 floorCtx.lineWidth=1.8;floorCtx.strokeStyle=i%2?'#ffe29e70':'#cbe3ff66';floorCtx.stroke()
 floorCtx.fillStyle=i%2?'#fff8e0':'#e5f2ff';floorCtx.beginPath()
 floorCtx.arc(r*cos(a),r*sin(a),2+rnd()*2.6,0,TAU);floorCtx.fill()
}
const floor=billboard(floorCtx,8.1,8.1,groundGroup,true);floor.rotation.x=-PI/2;floor.position.y=-3.16

// Blue-hour ground contact shadows under gift boxes (mounted on groundGroup)
const shadeCtx=paint(128,128),pool=shadeCtx.createRadialGradient(64,64,2,64,64,64)
pool.addColorStop(0,'rgba(3,9,26,.82)');pool.addColorStop(.5,'rgba(4,12,32,.52)');pool.addColorStop(1,'rgba(4,12,32,0)')
shadeCtx.fillStyle=pool;shadeCtx.fillRect(0,0,128,128)
const groundShadow=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:texture(shadeCtx.canvas),transparent:true,depthWrite:false}),gifts.length)
gifts.forEach(([x,z,s],i)=>{
 dummy.position.set(x,-3.13,z);dummy.rotation.set(-PI/2,0,0);dummy.scale.set(2.05*s,1.95*s,1);dummy.updateMatrix()
 groundShadow.setMatrixAt(i,dummy.matrix)
})
groundShadow.renderOrder=4;groundGroup.add(groundShadow)

const words=['MAGIC','JOY','LOVE','MEMORIES'].map((label)=>{
 const ctx=paint(768,144)
 ctx.fillStyle='#ffe8b0';ctx.shadowColor='#d6b4ff';ctx.shadowBlur=0
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='68px Georgia,serif'
 const text=label.split('').join(' ')
 ctx.fillStyle='#3c2c44'
 for(let k=4;k>0;k--)ctx.fillText(text,384+k*.4,73+k)
 const gilt=ctx.createLinearGradient(0,37,0,113)
 gilt.addColorStop(0,'#fffbe2');gilt.addColorStop(.49,'#f7d698');gilt.addColorStop(.53,'#d7ae67');gilt.addColorStop(1,'#fff3c8')
 ctx.shadowBlur=11;ctx.fillStyle=gilt;ctx.fillText(text,384,73)
 const m=billboard(ctx,2.68,.502);m.renderOrder=4
 return m
})

// Keepsake photo cards: deep blue-hour twilight silhouette with gilded frame & breathing starlight when compact -> radial golden reveal on galaxy bloom
let cards=[],queue=Promise.resolve()
const cardVert=`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const cardFrag=`
uniform sampler2D uMap;
uniform float uTime,uReveal,uOpacity,uSeed,uHintGlow;
varying vec2 vUv;
void main(){
 vec4 tex=texture2D(uMap,vUv);
 const float cardTop=456./550.;
 if(vUv.y>cardTop){
  float a=tex.a*mix(.66,1.,uReveal)*uOpacity;
  if(a<.004)discard;
  vec3 c=tex.rgb*mix(.86,1.,uReveal);
  gl_FragColor=vec4(c,a);
  #include <colorspace_fragment>
  return;
 }
 float clasp=step(.442,vUv.x)*step(vUv.x,.558)*step(.762,vUv.y);
 vec2 p=vec2(vUv.x,vUv.y/cardTop);
 vec2 edge=min(p,1.-p)*vec2(.8421,1.);
 float dEdge=min(edge.x,edge.y);
 // Deep blue-hour keepsake silhouette harmonized with midnight twilight backdrop
 vec3 bg=mix(vec3(.012,.028,.076),vec3(.032,.068,.152),smoothstep(0.,1.,p.y));
 vec2 c=(p-vec2(.5,.53))*vec2(.8421,1.);
 float r=length(c);
 bg*=1.-.36*smoothstep(.12,.68,r);
 float outer=smoothstep(.031,.012,dEdge);
 float inner=exp(-pow((dEdge-.066)/.0095,2.))*.72;
 float shimmer=pow(max(0.,sin((p.x*1.35+p.y*.85)*3.14159-uTime*.85+uSeed)),8.);
 float pulse=.78+.22*sin(uTime*2.15+uSeed*2.3)+uHintGlow*.85;
 float halo=exp(-r*r*18.)*(.62*pulse+uHintGlow*.55);
 float rayH=exp(-abs(c.y)*50.)*exp(-abs(c.x)*6.2);
 float rayV=exp(-abs(c.x)*50.)*exp(-abs(c.y)*4.8);
 float core=exp(-r*r*200.);
 float star=(rayH+rayV)*.95+core*1.35;
 vec3 gold=vec3(.96,.74,.34);
 vec3 glint=vec3(1.,.96,.82);
 vec3 silRgb=bg+gold*(outer*(.95+uHintGlow*.75)+inner*(.65+uHintGlow*.55)+shimmer*.16+halo)+glint*star*(pulse+uHintGlow*.65);
 float silAlpha=clamp(.60+outer*.34+inner*.2+star*.55+halo*.28+uHintGlow*.18,0.,.98);
 float dist=r/.68;
 float wave=smoothstep(dist-.24,dist+.16,uReveal*1.28-.08);
 float edgeGlow=wave*(1.-wave)*4.*smoothstep(0.,.12,uReveal)*(1.-smoothstep(.88,1.,uReveal));
 float luma=dot(tex.rgb,vec3(.299,.587,.114));
 vec3 photo=mix(vec3(luma)*vec3(1.14,.94,.68),tex.rgb,smoothstep(.15,.95,wave));
 vec3 rgb=mix(silRgb,photo,wave)+vec3(1.,.86,.5)*edgeGlow*.52;
 float a=mix(silAlpha,tex.a,wave);
 rgb=mix(rgb,tex.rgb*mix(.86,1.,uReveal),clasp);
 a=mix(a,tex.a*mix(.78,1.,uReveal),clasp);
 a*=uOpacity;
 if(a<.004)discard;
 gl_FragColor=vec4(rgb,a);
 #include <colorspace_fragment>
}`

function drawMiniHeartstopperDoodle(ctx,kind,x1,x2,y){
 ctx.save()
 ctx.lineCap='round';ctx.lineJoin='round'
 const drawLeaf=(cx,cy,rot,col,sc=1)=>{
  ctx.save();ctx.translate(cx,cy);ctx.rotate(rot);ctx.scale(sc,sc)
  ctx.fillStyle=col;ctx.strokeStyle='#5a4537';ctx.lineWidth=1.7
  ctx.beginPath();ctx.moveTo(0,-10);ctx.quadraticCurveTo(8,-2,0,10);ctx.quadraticCurveTo(-8,-2,0,-10);ctx.closePath()
  ctx.fill();ctx.stroke()
  ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(0,11);ctx.stroke()
  ctx.restore()
 }
 const drawSpark=(cx,cy,col,r=8)=>{
  ctx.save();ctx.translate(cx,cy);ctx.fillStyle=col;ctx.strokeStyle='#5a4537';ctx.lineWidth=1.4
  ctx.beginPath()
  for(let k=0;k<8;k++){const a=k*PI/4,rr=k%2?r*.32:r;if(!k)ctx.moveTo(cos(a)*rr,sin(a)*rr);else ctx.lineTo(cos(a)*rr,sin(a)*rr)}
  ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
 }
 const drawHeart=(cx,cy,rot,col,sc=1)=>{
  ctx.save();ctx.translate(cx,cy);ctx.rotate(rot);ctx.scale(sc,sc)
  ctx.fillStyle=col;ctx.strokeStyle='#5a4537';ctx.lineWidth=1.7
  ctx.beginPath();ctx.moveTo(0,7);ctx.bezierCurveTo(-11,-1,-11,-10,-4.5,-10);ctx.bezierCurveTo(-1,-10,0,-6.5,0,-6.5);ctx.bezierCurveTo(0,-6.5,1,-10,4.5,-10);ctx.bezierCurveTo(11,-10,11,-1,0,7);ctx.closePath()
  ctx.fill();ctx.stroke();ctx.restore()
 }
 if(kind==='hearts'){
  drawHeart(x1,y-2,-.22,'#f4a79b',.88);drawSpark(x2,y-4,'#f3c96e',7.5)
 }else if(kind==='sparks'){
  drawSpark(x1,y-2,'#f3c96e',8.2);drawLeaf(x2,y+1,.45,'#90c9f5',.86)
 }else if(kind==='doodles'){
  drawLeaf(x1,y-1,-.45,'#91d4b8',.88);drawHeart(x2,y-1,.2,'#f4a79b',.82)
 }else{
  drawLeaf(x1,y-1,-.52,'#f3c96e',.92);drawLeaf(x2,y+1,.55,'#90c9f5',.85)
 }
 // Sketchy hand-drawn pastel underline
 ctx.strokeStyle=kind==='hearts'?'#f2a599cc':kind==='sparks'?'#e8bc63cc':'#89c4f2cc'
 ctx.lineWidth=2.6
 ctx.beginPath();ctx.moveTo(96,y+23);ctx.quadraticCurveTo(192,y+19,288,y+24);ctx.stroke()
 ctx.restore()
}

// Deferred staggered photo-card painter: tree cards show instant blue-gold starlight silhouettes immediately,
// then decode & upload individual Polaroid canvases ONLY after the intro finishes (zero startup/intro stutter in WeChat!)
const cardTasks=[]
let cardPaintStarted=false
function paintNextCard(){
 if(!cardTasks.length)return
 const run=cardTasks.shift()
 run().finally(()=>{
  if(!cardTasks.length)return
  const gap=control.galaxy?24:(mobile?140:60)
  setTimeout(paintNextCard, gap)
 })
}
function startCardPainting(){
 if(cardPaintStarted)return
 cardPaintStarted=true
 paintNextCard()
}
function addCard(entry,i){
 const cw=mobile?256:384, ch=mobile?366:550, sc=cw/384
 const ctx=paint(cw,ch)
 ctx.save(); ctx.scale(sc,sc)
 ctx.strokeStyle='#f8dc96';ctx.lineWidth=7;ctx.beginPath()
 ctx.moveTo(192,0);ctx.lineTo(177,79);ctx.lineTo(207,79);ctx.closePath();ctx.stroke()
 ctx.translate(0,94)
 ctx.fillStyle='#fffaf0';ctx.fillRect(0,0,384,456)
 ctx.strokeStyle='#e8dcc7';ctx.lineWidth=2;ctx.strokeRect(16,16,352,340)
 const clip=ctx.createLinearGradient(170,0,214,0)
 clip.addColorStop(0,'#946327');clip.addColorStop(.43,'#fff3af');clip.addColorStop(1,'#b58036')
 ctx.fillStyle=clip;ctx.fillRect(170,-23,44,59);ctx.fillStyle='#704018';ctx.fillRect(170,4,44,5)
 const tex=texture(ctx.canvas)
 const uniforms={uMap:{value:tex},uTime:U.uTime,uReveal:{value:0},uOpacity:{value:0},uSeed:{value:i*1.73+.5},uHintGlow:{value:0}}
 const mat=new T.ShaderMaterial({uniforms,vertexShader:cardVert,fragmentShader:cardFrag,transparent:true,depthWrite:false,depthTest:false})
 const card=object(new T.PlaneGeometry(1,550/384),mat,scene)
 card.geometry.translate(0,47/384,0);card.renderOrder=5;card.visible=false
 // Ready immediately so gilded starlight silhouettes appear during intro without waiting for image decode!
 card.userData={i,ready:true,painted:false,uniforms}
 cards.push(card)
 cardTasks.push(async()=>{
  const image=new Image();image.decoding='async';image.src=entry.src
  try{
   await image.decode()
   try{await document.fonts.load('500 40px Caveat')}catch{}
   const sw=image.naturalWidth,sh=image.naturalHeight
   if(sw/sh>1.48){
    ctx.fillStyle='#f3efe8';ctx.fillRect(17,17,350,338)
    const drawW=346, drawH=drawW*sh/sw
    ctx.drawImage(image,0,0,sw,sh,19,17+(338-drawH)*.5,drawW,drawH)
   }else{
    const crop=min(sw,sh*350/338)
    ctx.drawImage(image,(sw-crop)*.5,(sh-crop*338/350)*.4,crop,crop*338/350,17,17,350,338)
   }
   ctx.font='600 35px Caveat,KaiTi,serif';ctx.fillStyle='#46342a';ctx.textAlign='center';ctx.textBaseline='middle'
   ctx.fillText(entry.title,192,400,296)
   drawMiniHeartstopperDoodle(ctx,entry.doodle||'leaves',34,350,399)
   ctx.fillStyle=clip;ctx.fillRect(170,-23,44,59);ctx.fillStyle='#704018';ctx.fillRect(170,4,44,5)
   tex.needsUpdate=true;card.userData.painted=true
  }catch{control.error('部分照片未能载入，请检查 photos 目录')}
 })
}
album.forEach(addCard)

// Balanced 14-slot spiral heights & gentle Polaroid tilts covering upper to lower boughs cleanly
const knots=[.205,.258,.312,.366,.420,.474,.528,.582,.636,.690,.744,.798,.852,.905]
const anchor=vec()
const rotations=[.14,-.13,.11,-.115,.135,-.10,.125,-.135,.09,-.12,.13,-.105,.115,-.085]
function arrange(){
 const reach=min(vw*.405,5.95)
 const introVis=smooth(.64,1,birth)
 const totalYaw=angle+autoSpin
 for(let i=0;i<4;i++){
  const m=words[i],s=i%2?1:-1
  const x=portrait?[.31,.305,.28,.25]:[.49,.57,.91,.9]
  const y=portrait?[2.94,2.69,height<700?-3.83:-4.13,height<700?-3.77:-4.02]:[2.83,2.58,-.95,.86]
  m.position.set(s*x[i]*(portrait?vw:reach)+.12*sin(totalYaw+i),y[i]+.09*cos(time*.56+i),.35*sin(totalYaw+i*2))
  m.scale.setScalar((portrait?.69:1)*(1-greet)*(.75+.25*introVis));m.rotation.set(.05,.18*sin(time*.28+i),s*.055*sin(time*.22+i))
  m.material.depthTest=false;m.material.opacity=(.9-.36*exp)*introVis
  m.visible=m.material.opacity>.01
 }
 const n=cards.length
 for(let i=0;i<n;i++){
  const card=cards[i],j=i%knots.length
  const h=n<=knots.length?knots[i]:((knots[j]-.18+Math.floor(i/knots.length)*.29)%.74+.19)
  // Spread azimuth evenly with golden-ratio step so all 14 cards stay well-spaced on the tree!
  const rib=ribbonAt(h)
  const local=rib.a+((i*2.39996)%TAU)*.28
  const r=rib.r, y=rib.y, a=local+totalYaw, front=cos(a)
  anchor.set(r*sin(local),y,r*cos(local)).applyMatrix4(tree.matrixWorld)
  // Two-tier staggered galaxy constellation so 14 Polaroids float gracefully without crowding
  const outerCount=n>10?Math.ceil(n*.64):n
  const isOuter=i<outerCount
  const ringIdx=isOuter?i:(i-outerCount)
  const ringLen=isOuter?outerCount:max(1,n-outerCount)
  const phase=TAU*ringIdx/ringLen+(isOuter?0:PI/ringLen)+totalYaw*(isOuter?.56:.44)-.5
  const ringRadX=isOuter?(portrait?.345:.395):(portrait?.195:.225)
  const ringRadY=isOuter?(portrait?vh*.305:2.95):(portrait?vh*.175:1.68)
  const gx=sin(phase)*min(vw*ringRadX,isOuter?6.25:3.55)*(.95+.05*sin(phase*3))
  const gy=cos(phase)*ringRadY+(isOuter?0:.12*sin(phase*2))
  const gz=(isOuter?.85*sin(phase*2.5):-.55+.45*cos(phase*2))+.16
  const baseScale=portrait?min(.96,vw*.164):min(1.14,vw*.096)
  const galaxyMul=n>10?.74:.83*min(1,10/n)
  const scale=baseScale*mix(.295,galaxyMul*(isOuter?1:.94),exp)
  const depth=portrait?(camera.position.z-mix(anchor.z,gz,exp))/camera.position.z:1
  const size=scale*(.91+.107*front)*(1-greet*.83)*depth
  const roll=rotations[j]+.035*sin(i+time*.56)
  const drop=.837*size
  card.position.set(mix(anchor.x+drop*sin(roll),gx,exp),mix(anchor.y-drop*cos(roll),gy,exp),mix(anchor.z,gz,exp))
  const safeW=(camera.position.z-card.position.z)/distance*vw*.493-scale*depth*.61
  const safeH=(camera.position.z-card.position.z)/distance*vh*(height<720?.348:.38)-scale*depth*.69
  card.position.x=mix(card.position.x,max(-safeW,min(safeW,card.position.x)),exp)
  card.position.y=mix(card.position.y,max(-safeH,min(safeH,card.position.y)),exp)
  card.scale.setScalar(size)
  card.rotation.set(.035*cos(a)*exp,-.21*sin(a),roll)
  const occlusion=min(1,max(0,(.18-front)*2.8))
  const stagger=(n>1?i/(n-1):0)*.24
  const reveal=smooth(.10+stagger,.76+stagger,dev)
  const cardTurn=weaveTurnAt(r*sin(local),y,r*cos(local),autoSpin)
  const cardBorn=smooth(cardTurn-.05,cardTurn+.25,weaveTurn)
  const opacity=(1-greet)*cardBorn*mix(.86,1,smooth(0,.5,exp))*(1-occlusion*(1-exp))
  // Sequential bottom-to-top golden starlight wave across the 14 gilded cards during discoverability cue
  let hintGlow=0
  if(cardHintAge<2.6&&exp<.2&&greet<.1){
   const slot=(n-1-i)/max(1,n-1)
   const localT=cardHintAge-slot*1.15
   if(localT>0&&localT<.95)hintGlow=sin(localT/.95*PI)
  }
  card.userData.uniforms.uReveal.value=reveal
  card.userData.uniforms.uOpacity.value=opacity
  card.userData.uniforms.uHintGlow.value=hintGlow
  card.visible=card.userData.ready&&opacity>.01&&control.hiddenCard!==i&&greet<.99
  card.renderOrder=5+Math.round((card.position.z+3)*100)
 }
}

// =================================================================================================
// CINEMATIC 8.0s INTRO: DELICATE SIX-POINTED ICE SNOWFLAKE SPIRIT -> 2 CRISP SNOW TAPS ->
// 6.2-TURN CONTINUOUS DUAL SPIRAL RIBBONS + ARC-SYNCED ZERO-LATENCY TREE WEAVING -> STAR IGNITION
// =================================================================================================
const introRoot=new T.Group();introRoot.visible=false;scene.add(introRoot)

// Parametric 6.2-turn smooth launch + conical spiral curve hugging gracefully outside the snow-pine silhouette
function sampleSpiral(u){
 const p=min(1,max(0,u))
 const launchSplit=.085
 const a0=SPIRAL_A0
 const r0=2.86
 const y0=-2.96
 const p0x=sin(a0)*r0, p0z=cos(a0)*r0
 if(p<launchSplit){
  const k=p/launchSplit
  const ease=k*k*(3-2*k)
  const sx=-.34, sy=-2.92, sz=.24
  const arcLift=sin(k*PI)*.42
  const ang=mix(-PI*.25, a0, ease)
  const x=mix(sx, p0x, ease)+sin(ang)*.22*sin(k*PI)
  const z=mix(sz, p0z, ease)+cos(ang)*.22*sin(k*PI)
  return [x, mix(sy, y0, ease)+arcLift, z]
 }
 const s=(p-launchSplit)/(1-launchSplit)
 const ang=a0-s*TAU*SPIRAL_TURNS
 const r=r0*pow(max(0,1-s),.85)+.05*sin(s*PI)
 const y=y0+6.33*pow(s,.94)
 const zBias=smooth(.86,1,s)*.12
 return [sin(ang)*r, y, cos(ang)*r+zBias]
}

// 1. Radiant Dual-Glow Ice-Blue & Champagne-Gold Six-Pointed Snowflake Spirit
// Multi-layer optical build: razor-sharp botanical filigree + additive crystal sheen + champagne-gold starburst core + luminous halo & orbiting motes
const leadGroup=new T.Group();introRoot.add(leadGroup)
let leadFlakeSprite, leadSheenSprite, leadGlowSprite, leadCoreSprite, leadMotes
let leadTapFlash=0
{
 // Layer A: 512x512 ultra-crisp six-pointed ice-crystal snowflake with warm champagne-gold inner ring
 const fc=paint(512,512)
 fc.translate(256,256)
 fc.lineCap='round'; fc.lineJoin='round'
 fc.shadowColor='#88d6ff'; fc.shadowBlur=18

 // 6 main crystalline branches with 3 tiers of 60-degree symmetrical dendritic barbs + spearheads
 for(let i=0;i<6;i++){
  fc.save(); fc.rotate(i*PI/3)

  // Luminous snow-white & frost-cyan crystal shaft
  const gLine=fc.createLinearGradient(0,0,0,-218)
  gLine.addColorStop(0,'#fff6d6')
  gLine.addColorStop(.22,'#ffffff')
  gLine.addColorStop(.74,'#e4f5ff')
  gLine.addColorStop(1,'#9ad6ff')
  fc.strokeStyle=gLine; fc.lineWidth=8.4
  fc.beginPath(); fc.moveTo(0,-20); fc.lineTo(0,-210); fc.stroke()

  // Inner bright specular core spine
  fc.strokeStyle='#ffffff'; fc.lineWidth=3.2
  fc.beginPath(); fc.moveTo(0,-24); fc.lineTo(0,-202); fc.stroke()

  // Faceted diamond spearhead at tip
  fc.fillStyle='#ffffff'
  fc.beginPath(); fc.moveTo(0,-230); fc.lineTo(12,-204); fc.lineTo(0,-184); fc.lineTo(-12,-204); fc.closePath(); fc.fill()

  // 3 symmetrical tiers of 60-degree crystal barbs
  const tiers=[
   {y:-74, len:56, w:5.8},
   {y:-122, len:72, w:6.4},
   {y:-168, len:44, w:5.0}
  ]
  for(const tr of tiers){
   fc.lineWidth=tr.w; fc.strokeStyle='#f4fbff'
   for(const s of [-1,1]){
    const ex=s*tr.len*sin(PI/3), ey=tr.y-tr.len*cos(PI/3)
    fc.beginPath(); fc.moveTo(0,tr.y); fc.lineTo(ex,ey); fc.stroke()
    // Tiny sparkling crystal node at barb tips
    fc.fillStyle='#ffffff'
    fc.beginPath(); fc.arc(ex,ey,tr.w*.55,0,TAU); fc.fill()
    if(tr.len>55){
     const mx=ex*.55, my=tr.y+(ey-tr.y)*.55
     fc.lineWidth=3.4; fc.strokeStyle='#d4efff'
     fc.beginPath(); fc.moveTo(mx,my); fc.lineTo(mx+s*16,my-16); fc.stroke()
     fc.lineWidth=tr.w; fc.strokeStyle='#f4fbff'
    }
   }
  }

  // Faceted crystal-gold jewel between main branches
  fc.rotate(PI/6)
  const jGrad=fc.createLinearGradient(0,-74,0,-32)
  jGrad.addColorStop(0,'#dff3ff'); jGrad.addColorStop(.55,'#fff4d2'); jGrad.addColorStop(1,'#ffd985')
  fc.fillStyle=jGrad
  fc.beginPath(); fc.moveTo(0,-74); fc.lineTo(10,-52); fc.lineTo(0,-34); fc.lineTo(-10,-52); fc.closePath(); fc.fill()
  fc.restore()
 }

 // Warm champagne-gold hexagonal filigree core ring + 6 pearl vertices
 fc.shadowColor='#ffd474'; fc.shadowBlur=14
 fc.strokeStyle='#ffe49c'; fc.lineWidth=5.6
 fc.beginPath()
 for(let i=0;i<6;i++){
  const a=i*PI/3-PI/6, rr=38
  if(!i)fc.moveTo(cos(a)*rr,sin(a)*rr); else fc.lineTo(cos(a)*rr,sin(a)*rr)
 }
 fc.closePath(); fc.stroke()
 for(let i=0;i<6;i++){
  const a=i*PI/3-PI/6, rr=38
  fc.fillStyle='#fffbe8'; fc.beginPath(); fc.arc(cos(a)*rr,sin(a)*rr,4.4,0,TAU); fc.fill()
 }

 const coreGrad=fc.createRadialGradient(0,0,0,0,0,28)
 coreGrad.addColorStop(0,'#ffffff'); coreGrad.addColorStop(.45,'#ffe59ce8'); coreGrad.addColorStop(1,'#a8d8ff00')
 fc.fillStyle=coreGrad; fc.beginPath(); fc.arc(0,0,28,0,TAU); fc.fill()

 const flakeTex=texture(fc.canvas)
 // NormalBlending base guarantees crisp crystal branches never wash out into a blob
 leadFlakeSprite=new T.Sprite(new T.SpriteMaterial({map:flakeTex,transparent:true,depthWrite:false,depthTest:false}))
 leadFlakeSprite.renderOrder=47
 leadGroup.add(leadFlakeSprite)

 // Layer B: Additive crystal-luminance overlay directly over the filigree so every ice branch genuinely glows!
 leadSheenSprite=new T.Sprite(new T.SpriteMaterial({map:flakeTex,color:0xbce6ff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false}))
 leadSheenSprite.renderOrder=48
 leadGroup.add(leadSheenSprite)

 // Layer C: Dual-tone Ice-Blue + Warm Champagne-Gold soft volumetric halo
 const gc=paint(256,256); gc.translate(128,128)
 const gg=gc.createRadialGradient(0,0,0,0,0,126)
 gg.addColorStop(0,'#fffdf2ee')
 gg.addColorStop(.16,'#ffe29acc')
 gg.addColorStop(.38,'#96d2ff88')
 gg.addColorStop(.68,'#5ea6ff34')
 gg.addColorStop(1,'#5ea6ff00')
 gc.fillStyle=gg; gc.fillRect(-128,-128,256,256)
 leadGlowSprite=new T.Sprite(new T.SpriteMaterial({map:texture(gc.canvas),transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false}))
 leadGlowSprite.renderOrder=45
 leadGroup.add(leadGlowSprite)

 // Layer D: Crisp Champagne-Gold & Pure-White 8-point starburst core flare (pulses on taps & spins gently!)
 const sc=paint(256,256); sc.translate(128,128)
 const sg=sc.createRadialGradient(0,0,0,0,0,64)
 sg.addColorStop(0,'#ffffff'); sg.addColorStop(.26,'#ffebb0ee'); sg.addColorStop(.65,'#ffd27044'); sg.addColorStop(1,'#ffd27000')
 sc.fillStyle=sg; sc.fillRect(-128,-128,256,256)
 for(let k=0;k<4;k++){
  sc.save(); sc.rotate(k*PI/4)
  const major=k%2===0
  const len=major?122:72, halfW=major?4.2:2.4
  const rg=sc.createLinearGradient(-len,0,len,0)
  rg.addColorStop(0,'#9ed6ff00')
  rg.addColorStop(.25,major?'#c7e9ffcc':'#ffe59c88')
  rg.addColorStop(.5,'#ffffff')
  rg.addColorStop(.75,major?'#c7e9ffcc':'#ffe59c88')
  rg.addColorStop(1,'#9ed6ff00')
  sc.fillStyle=rg
  sc.beginPath(); sc.moveTo(-len,0); sc.quadraticCurveTo(0,-halfW,len,0); sc.quadraticCurveTo(0,halfW,-len,0); sc.fill()
  sc.restore()
 }
 leadCoreSprite=new T.Sprite(new T.SpriteMaterial({map:texture(sc.canvas),transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false}))
 leadCoreSprite.renderOrder=49
 leadGroup.add(leadCoreSprite)

 // Layer E: 20 shimmering ice-blue & champagne-gold micro-sparkles orbiting tightly around the snowflake
 const mg=new T.BufferGeometry(), mPos=[], mMeta=[], mCol=[]
 const moteCols=[0xfff6d6,0xffe08a,0xd8f1ff,0x9ad4ff,0xffffff]
 for(let i=0;i<20;i++){
  const a=i*TAU/20+rnd()*.3, rad=.24+rnd()*.36
  mPos.push(cos(a)*rad, sin(a)*rad, (rnd()-.5)*.22)
  mMeta.push(rad, a, 1.8+rnd()*2.4, .036+rnd()*.048)
  mCol.push(...rgb(moteCols[i%moteCols.length]))
 }
 attr(mg,'position',mPos,3); attr(mg,'aMeta',mMeta,4); attr(mg,'aCol',mCol,3)
 leadMotes=object(mg,new T.ShaderMaterial({
  ...add,depthTest:false,
  uniforms:{uTime:U.uTime,uPixels:U.uPixels,uAlpha:{value:1}},
  vertexShader:`
   attribute vec4 aMeta;attribute vec3 aCol;
   uniform float uTime,uPixels,uAlpha;
   varying vec3 vCol;varying float vVis;
   void main(){
    float ang=aMeta.y+uTime*aMeta.z;
    float r=aMeta.x*(.86+.18*sin(uTime*3.5+aMeta.y*2.));
    vec3 p=vec3(cos(ang)*r, sin(ang)*r, position.z*cos(uTime*2.+aMeta.y));
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    float tw=.45+.55*sin(uTime*9.5+aMeta.y*4.3);
    vCol=aCol*(.85+.45*tw);
    vVis=tw*uAlpha;
    gl_PointSize=max(2., uPixels*aMeta.w*(.75+.55*tw)*clamp(13./-mv.z,.7,1.6));
   }`,
  fragmentShader:`
   varying vec3 vCol;varying float vVis;
   void main(){
    vec2 p=abs(gl_PointCoord-.5)*2.;float r=dot(p,p);
    float star=exp(-6.*r)*.45+exp(-30.*r)*1.65+max(0.,1.-min(p.x,p.y)*14.)*pow(max(0.,1.-r),2.2)*.85;
    gl_FragColor=vec4(vCol*star*vVis,1.);
   }`
 }),leadGroup,T.Points)
 leadMotes.renderOrder=46
}

// 2. Continuous 3D Luminous Dual-Filament Spiral Trails (720-segment smooth tubes: Moonlight Ice-Blue Core + Soft Glow Sheath + Champagne-Gold Companion Filament)
function buildSpiralTube(segments,sides,baseRad,pointFn){
 const pos=[],uvs=[],indices=[]
 const centers=[],tangents=[]
 for(let i=0;i<=segments;i++){
  const u=i/segments
  const c=pointFn(u)
  centers.push(vec(c[0],c[1],c[2]))
 }
 for(let i=0;i<=segments;i++){
  const prev=centers[max(0,i-1)], next=centers[min(segments,i+1)]
  tangents.push(next.clone().sub(prev).normalize())
 }
 const upRef=vec(0,1,0), nVec=vec(), bVec=vec()
 for(let i=0;i<=segments;i++){
  const u=i/segments
  const c=centers[i], t=tangents[i]
  if(abs(t.dot(upRef))>.96)nVec.set(1,0,0).cross(t).normalize()
  else nVec.copy(upRef).cross(t).normalize()
  bVec.copy(t).cross(nVec).normalize()
  // Gently taper filament finer near the top tip while keeping base crisp
  const rad=baseRad*(1-.38*u)
  for(let j=0;j<=sides;j++){
   const ang=j*TAU/sides
   const ca=cos(ang)*rad, sa=sin(ang)*rad
   pos.push(c.x+nVec.x*ca+bVec.x*sa, c.y+nVec.y*ca+bVec.y*sa, c.z+nVec.z*ca+bVec.z*sa)
   uvs.push(u, j/sides)
  }
  if(i<segments){
   const row=sides+1
   for(let j=0;j<sides;j++){
    const a=i*row+j, b=(i+1)*row+j
    indices.push(a,b,b+1, a,b+1,a+1)
   }
  }
 }
 const g=new T.BufferGeometry()
 attr(g,'position',pos,3);attr(g,'uv',uvs,2);g.setIndex(indices)
 return g
}

const ribbonUniforms={
 ...U,
 uHead:{value:0},
 uFade:{value:0},
 uTrailAlpha:{value:1}
}

function makeRibbonMat(colCore,colEdge,intensity,isGlowSheath=false){
 return new T.ShaderMaterial({
  ...add,side:T.DoubleSide,depthTest:true,
  uniforms:{
   ...ribbonUniforms,
   uColCore:{value:new T.Color(colCore)},
   uColEdge:{value:new T.Color(colEdge)},
   uIntensity:{value:intensity},
   uSheath:{value:isGlowSheath?1:0}
  },
  vertexShader:`
   varying vec2 vUv;
   uniform float uHead,uSheath;
   void main(){
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 vUv;
   uniform float uTime,uHead,uFade,uTrailAlpha,uIntensity,uSheath;
   uniform vec3 uColCore,uColEdge;
   void main(){
    float u=vUv.x;
    if(u>uHead||uHead<=.0005)discard;
    // IMPORTANT: edge0 must always be < edge1 in GLSL smoothstep!
    float distBehind=max(0., uHead-u);
    float comet=exp(-distBehind*26.);
    // Keep the entire drawn 6.2-turn spiral continuously glowing with flowing silk shimmer
    float flow=.78+.22*sin(u*82.-uTime*6.2);
    float tailHold=.58+.42*smoothstep(0., .88, 1.-min(1., distBehind));
    // Bottom-to-top starry dissolve once the star ignites: uFade=0 => 1.0 everywhere; uFade=1 => 0.0 everywhere
    float fadeFront=uFade*1.20;
    float dissolve=smoothstep(fadeFront-.19, fadeFront+.0001, u);
    float startSoft=smoothstep(0.,.014,u);
    float alpha=dissolve*startSoft*(tailHold*flow+comet*1.45)*uTrailAlpha*uIntensity;
    if(alpha<.004)discard;
    vec3 col=mix(uColEdge, uColCore, clamp(.48+comet*.52, 0., 1.));
    col+=vec3(1.,.98,.92)*comet*(uSheath>.5?.48:1.25);
    gl_FragColor=vec4(col*alpha, 1.);
   }`
 })
}

// Primary Moonlight Ice-Blue Fine Filament + Ethereal Soft Bloom Sheath
const spiralSegs=mobile?380:560
const mainTrailGeo=buildSpiralTube(spiralSegs,4,.019,sampleSpiral)
const mainGlowGeo=buildSpiralTube(spiralSegs,4,.062,sampleSpiral)
const mainTrailMesh=object(mainTrailGeo,makeRibbonMat(0xf4fbff,0x8ecaff,1.08,false),introRoot)
const mainGlowMesh=object(mainGlowGeo,makeRibbonMat(0xbce2ff,0x64a8ff,.25,true),introRoot)
mainTrailMesh.renderOrder=40; mainGlowMesh.renderOrder=39

// Companion Champagne-Gold Fine Intertwining Filament
const goldTrailGeo=buildSpiralTube(spiralSegs,4,.0125,(u)=>{
 const [x,y,z]=sampleSpiral(u)
 const w=u*TAU*13.5
 const amp=.088*(1-u*.70)*smooth(0.,.09,u)
 return [x+cos(w)*amp, y+sin(w)*amp*.75, z+sin(w)*amp]
})
const goldTrailMesh=object(goldTrailGeo,makeRibbonMat(0xfff6d8,0xf6cb6e,.92,false),introRoot)
goldTrailMesh.renderOrder=40

// 3. Trailing Stardust Waterfall (5200 desktop / 2800 mobile density-compensated stardust cascade)
const introWaterfall=(()=>{
 const count=mobile?2800:5200
 const g=new T.BufferGeometry(),pos=[],meta=[],cols=[]
 const palette=[0xf4fbff,0xbce2ff,0xffe49c,0xdcf0ff,0xffd274]
 for(let i=0;i<count;i++){
  const spawnU=.015+rnd()*.975
  const [sx,sy,sz]=sampleSpiral(spawnU)
  const spread=.05+rnd()*.18
  const sa=rnd()*TAU
  pos.push(sx+cos(sa)*spread, sy+(rnd()-.5)*.09, sz+sin(sa)*spread)
  meta.push(spawnU, .42+rnd()*.98, .018+pow(rnd(),2.2)*.064, rnd()*TAU)
  cols.push(...rgb(palette[i%palette.length]))
 }
 attr(g,'position',pos,3);attr(g,'aMeta',meta,4);attr(g,'aCol',cols,3)
 const pts=object(g,new T.ShaderMaterial({
  ...add,uniforms:ribbonUniforms,
  vertexShader:`
   attribute vec4 aMeta;attribute vec3 aCol;
   uniform float uTime,uPixels,uAspect,uHead,uFade,uTrailAlpha;
   varying vec3 vCol;varying float vAlpha;
   void main(){
    float spawnU=aMeta.x;
    float age=uHead-spawnU;
    if(age<=0.0||uHead<=.001){
     gl_Position=vec4(2.,2.,0.,1.);vAlpha=0.;vCol=vec3(0.);gl_PointSize=1.;return;
    }
    float tFall=min(age*5.4, 2.4);
    vec3 p=position;
    p.y-=aMeta.y*tFall*.62;
    p.x+=sin(tFall*2.4+aMeta.w)*.085*tFall;
    p.z+=cos(tFall*2.1+aMeta.w)*.085*tFall;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    float birthIn=smoothstep(0.,.012,age);
    float lifeFade=1.-smoothstep(.05,.40,age);
    float fadeFront=uFade*1.18;
    float dissolve=smoothstep(fadeFront-.17, fadeFront+.0001, spawnU);
    float vis=birthIn*lifeFade*dissolve*uTrailAlpha;
    gl_Position=vis>.003?projectionMatrix*mv:vec4(2.,2.,0.,1.);
    float twinkle=.68+.32*sin(uTime*8.5+aMeta.w);
    vCol=aCol*twinkle;
    vAlpha=vis;
    gl_PointSize=max(1.2, uPixels*aMeta.z*(.82+.65*birthIn)*clamp(14./-mv.z,.65,1.55))*mix(1.,.9,step(uAspect,.8));
   }`,
  fragmentShader:`
   varying vec3 vCol;varying float vAlpha;
   void main(){
    vec2 p=abs(gl_PointCoord-.5)*2.;float r=dot(p,p);
    float glow=exp(-4.8*r)*.36+exp(-24.*r)*1.72;
    gl_FragColor=vec4(vCol*glow*vAlpha,1.);
   }`
 }),introRoot,T.Points)
 pts.renderOrder=38
 return pts
})()

// 4. Delicate Pine Leaves, Ice Snowflakes & Winter Flowers blossoming gracefully along the spiral trail!
function makeTrailFlora(geo,count,palette,baseSize){
 const mesh=new T.InstancedMesh(geo,metal,count)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false
 introRoot.add(mesh)
 const items=[]
 for(let i=0;i<count;i++){
  mesh.setColorAt(i,new T.Color(palette[i%palette.length]).convertLinearToSRGB())
  const u=.07+(i+.5)/count*.88+(rnd()-.5)*.012
  const [px,py,pz]=sampleSpiral(u)
  const outAng=Math.atan2(px,pz)+(rnd()-.5)*.5
  items.push({
   u:min(.95,max(.065,u)),
   px,py,pz,
   outX:sin(outAng), outZ:cos(outAng),
   size:baseSize*(.82+rnd()*.42),
   driftY:-.12-rnd()*.20,
   spin:rnd()*TAU,
   spinRate:(rnd()<.5?-1:1)*(.9+rnd()*1.3)
  })
 }
 return {mesh,items}
}
const introLeaves=makeTrailFlora(pineLeafGeo,mobile?32:52,[0x1d8a7b,0x33a896,0x9be2d8,0xe8c97a],.24)
const introFlakes=makeTrailFlora(crystal,mobile?28:44,[0xf2f9ff,0xc8e6ff,0xfff6dc],.155)
const introFlowers=makeTrailFlora(winterFlowerGeo,mobile?22:36,[0xf8fcff,0xfff6e5,0xe6f2ff],.22)

// 5. Four Razor-Fine Starlight Ground Ripples (delicate crystalline rings + circumference micro-sparkles)
const rippleRings=[]
for(let k=0;k<4;k++){
 const rCtx=paint(512,512);rCtx.translate(256,256)
 // Razor-fine crisp concentric filaments matching the reference video's delicate ice ripples
 rCtx.lineWidth=k%2===0?2.2:1.6
 rCtx.strokeStyle=k%2===0?'#d9eeffee':'#ffe9b3ee'
 rCtx.shadowColor=k%2===0?'#8bc8ff':'#ffd470';rCtx.shadowBlur=10
 rCtx.beginPath();rCtx.arc(0,0,214,0,TAU);rCtx.stroke()
 rCtx.lineWidth=1.0;rCtx.strokeStyle=k%2===0?'#ffe5a899':'#b4dbff99'
 rCtx.beginPath();rCtx.arc(0,0,194,0,TAU);rCtx.stroke()
 // Delicate sparkling stardust dots dotted along the ripple circumference
 rCtx.shadowBlur=6
 for(let d=0;d<36;d++){
  const a=d*TAU/36+rnd()*.14, rr=214+(rnd()-.5)*14
  rCtx.fillStyle=d%3===0?'#fff9e2':'#dff2ff'
  rCtx.beginPath();rCtx.arc(cos(a)*rr,sin(a)*rr,1.2+rnd()*1.9,0,TAU);rCtx.fill()
 }
 const ring=billboard(rCtx,1,1,introRoot,true)
 ring.rotation.x=-PI/2;ring.position.set(0,-3.14+k*.006,0);ring.visible=false;ring.renderOrder=37+k
 rippleRings.push(ring)
}

// Autonomous 2D cat companions living steadily on groundGroup (outer snowy ring)
const roamingCats=createRoamingCats(T,groundGroup,camera,giftEntries,(pos,cnt)=>magicApi.burstAt(pos,cnt))

function openGiftBox(idx){
 if(introState!=='done')return null
 hasOpenedAnyGift=true
 if(giftTeaseIdx===idx){giftTeaseIdx=-1;giftTeaseAge=99}
 return roamingCats.spawnFromGift(idx,time)
}
function triggerCardHint(){
 cardHintAge=0
}
let lastCueGiftIdx=4
function teaseGiftBox(preferFront=false){
 if(introState!=='done'||exp>.15||greet>.1)return -1
 // Pick a front-facing closed gift box (preferring prominent front-row boxes for the initial gift cue)
 const candidates=[]
 for(let i=0;i<giftEntries.length;i++){
  const g=giftEntries[i]
  if(g.openTarget>.05||!g.group.visible||i===giftTeaseIdx)continue
  const wp=vec(g.p[0],g.p[1],g.p[2]).applyMatrix4(groundGroup.matrixWorld)
  if(wp.z>(preferFront?.35:-.25))candidates.push(i)
 }
 const pool=candidates.length?candidates:giftEntries.filter(g=>g.openTarget<.05).map(g=>g.i)
 if(!pool.length)return -1
 giftTeaseIdx=pool[Math.floor(Math.random()*pool.length)]
 lastCueGiftIdx=giftTeaseIdx
 giftTeaseAge=0
 const g=giftEntries[giftTeaseIdx]
 const wp=vec(g.p[0],g.p[1]+.42*g.s,g.p[2]+.18*g.s).applyMatrix4(groundGroup.matrixWorld)
 magicApi.burstAt(wp, 10)
 return giftTeaseIdx
}
// Project real-time 3D screen anchor points so Gift Cue and Tree Double-Tap Cue stay spatially separated and never overlap!
function cueAnchor(kind){
 const wp=vec()
 if(kind==='gift'){
  const idx=(giftTeaseIdx>=0&&giftTeaseIdx<giftEntries.length)?giftTeaseIdx:lastCueGiftIdx
  const g=giftEntries[idx]||giftEntries[4]
  wp.set(g.p[0], g.p[1]+(portrait?-.18:.68)*g.s, g.p[2]).applyMatrix4(groundGroup.matrixWorld).project(camera)
  const sx=(wp.x*.5+.5)*width
  const sy=(-.5*wp.y+.5)*height
  return {x:sx, y:sy, side:wp.x>=0?'right':'left'}
 }
 // Upper-right starry sky triangle beside the slender upper canopy — 100% clear of foliage, gifts, and floating words!
 wp.set(portrait?1.08:1.58, portrait?1.98:1.25, .38).applyMatrix4(stageRoot.matrixWorld).project(camera)
 return {x:(wp.x*.5+.5)*width, y:(-.5*wp.y+.5)*height, side:'right'}
}
function petCat(catRef){
 return roamingCats.petCat(catRef)
}
function updateCats(dt){
 roamingCats.update(dt,time,exp,greet,birth)
}

const ray=new T.Raycaster()
function hit(x,y){
 if(introState!=='done')return null
 ray.setFromCamera({x:2*x/width-1,y:1-2*y/height},camera)
 if(!control.galaxy&&exp<.25){
  // In Compact Mode: single-tap interacts ONLY with cats & gift boxes; photos strictly require double-tapping the tree to bloom Galaxy Mode!
  const ch=ray.intersectObjects(roamingCats.getHitMeshes(),false).find(h=>h.object.visible)
  if(ch)return {type:'pet',cat:ch.object.userData.catRef}
  const gh=ray.intersectObjects(giftHits,false).find(h=>h.object.parent.visible)
  if(gh)return {type:'gift',index:gh.object.userData.giftIndex}
  return null
 }
 if(control.galaxy&&exp>.35){
  const cardHit=ray.intersectObjects(cards,false).find(h=>h.object.visible)
  if(cardHit)return {type:'card',index:cardHit.object.userData.i}
 }
 return null
}

function origin(i){
 const m=cards[i]
 if(!m)return {x:0,y:0,w:0,r:0}
 const p=m.position.clone().project(camera)
 return {x:p.x*width*.5,y:-p.y*height*.5,w:m.scale.x*height/vh*distance/(camera.position.z-m.position.z),r:-m.rotation.z}
}

// Screen-space sparkle bursts, meteors and galaxy expansion shockwave
const magicApi=(()=>{
 const ring=1040,tail=220,capacity=320,first=ring+tail
 const geometry=new T.BufferGeometry(),seeds=[],births=new Float32Array((first+capacity)*3)
 for(let i=0;i<first+capacity;i++){
  seeds.push(i<ring?0:i<first?1:2,i<ring?i/ring:i<first?(i-ring)/tail:rnd(),rnd(),rnd())
  births[3*i+2]=-5
 }
 const birthAttr=new T.BufferAttribute(births,3).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',birthAttr);attr(geometry,'seed',seeds,4)
 const uniforms={...U,pixelRatio:{value:1},flight:{value:-1},waveAge:{value:2},sky:{value:.8}}
 const fx=object(geometry,new T.ShaderMaterial({...add,depthTest:false,uniforms,vertexShader:`
 attribute vec4 seed;
 uniform float uTime,uAspect,pixelRatio,flight,waveAge,sky;
 varying float power;varying float coolMix;
 void main(){
 vec2 p;float size;
 float a=seed.y*6.2831853;
 coolMix=seed.w;
 if(seed.x<.5){
  float t=min(1.,waveAge);
  float r=(1.-(1.-t)*(1.-t))*(1.38+.034*seed.z+.16*pow(seed.w,14.));
  p=vec2(cos(a),sin(a))*r*min(1.,uAspect)/vec2(uAspect,1.);
  power=(1.-t)*(.15+.69*pow(seed.w,5.))*smoothstep(0.,.13,t);
  size=6.+seed.w*11.;
 }else if(seed.x<1.5){
  float t=flight-seed.y*.21;
  p=vec2(1.16-2.43*t,sky-.86*t)+(seed.zw-.5)*seed.y*.017;
  power=(1.-seed.y)*(1.-seed.y)*smoothstep(0.,.13,flight)*(1.-smoothstep(.74,1.,flight));
  size=seed.y<.01?14.:2.+seed.z*3.;
  power*=seed.y<.01?1.5:.38;
 }else{
  float t=clamp((uTime-position.z)/(.42+.45*seed.z),0.,1.);
  p=position.xy+vec2(cos(a),sin(a))*t*(.02+.13*seed.w)/vec2(uAspect,1.);
  p.y-=.16*t*t;
  power=(1.-t)*(.45+.75*seed.w);
  size=(3.+9.5*seed.w)*(1.-t*.6);
 }
 gl_Position=power>.001?vec4(p,0.,1.):vec4(2.,2.,0.,1.);
 gl_PointSize=size*pixelRatio;
 }`,fragmentShader:`
 varying float power;varying float coolMix;
 void main(){
 vec2 d=gl_PointCoord*2.-1.;float r=dot(d,d);
 vec3 goldHalo=vec3(1.,.76,.34);
 vec3 iceHalo=vec3(.58,.82,1.);
 vec3 c=mix(goldHalo,iceHalo,coolMix*.42)*exp(-4.*r)*.56+vec3(1.,.95,.78)*exp(-27.*r)*1.65;
 gl_FragColor=vec4(c*power,1.);
 }`}),scene,T.Points)
 fx.renderOrder=500
 let wave=-5,meteor=-5,next=5+rnd()*3,wasOpen=false,last=-5,slot=0
 let px=0,py=0
 host.addEventListener('pointerdown',e=>{if(e.isPrimary){px=e.clientX;py=e.clientY}})
 host.addEventListener('pointermove',e=>{
  if(!control.drag||!e.isPrimary)return
  const dx=e.clientX-px,dy=e.clientY-py
  px=e.clientX;py=e.clientY
  if(!(abs(dx)+abs(dy)))return
  const count=min(9,2+Math.floor(Math.hypot(dx,dy)/4))
  for(let j=0;j<count;j++){
   const i=first+(slot++%capacity)
   birthAttr.setXYZ(i,2*(px-dx*j/count)/width-1,1-2*(py-dy*j/count)/height,time)
  }
  last=time;birthAttr.needsUpdate=true
 })
 function burstAt(worldPos,count=22){
  const ndc=worldPos.clone().project(camera)
  for(let j=0;j<count;j++){
   const i=first+(slot++%capacity)
   birthAttr.setXYZ(i,ndc.x+(rnd()-.5)*.035,ndc.y+(rnd()-.5)*.035,time)
  }
  last=time;birthAttr.needsUpdate=true
 }
 function triggerWave(){wave=time}
 function update(){
  if(control.galaxy&&!wasOpen)wave=time
  wasOpen=control.galaxy
  if(time>=next){meteor=time;next=time+5+3*rnd();uniforms.sky.value=.66+rnd()*.31}
  uniforms.waveAge.value=(time-wave)/1.08
  uniforms.flight.value=(time-meteor)/1.18
  uniforms.pixelRatio.value=ratio
  fx.visible=greet<.2&&(time-last<.92||uniforms.waveAge.value<1||uniforms.flight.value<1)
 }
 return {update,burstAt,triggerWave}
})()

function resetIntroFlags(){
 introTime=0; birth=0; weaveTurn=-1; leadTapFlash=0
 tap1Fired=false; tap2Fired=false; spiralFired=false; spiralMidFired=false; bloomFired=false; readyFired=false
 ringWave3Fired=false; ringWave4Fired=false
 cardHintAge=99; giftTeaseIdx=-1; giftTeaseAge=99; nextGiftTeaseAt=1.2
 for(const g of giftEntries){g.landBurst=false;g.openTarget=0;g.openAmt=0;g.closeAt=-1}
 for(let k=0;k<4;k++){rippleAges[k]=5;rippleOrigins[k][0]=0;rippleOrigins[k][1]=0}
 ribbonUniforms.uHead.value=0; ribbonUniforms.uFade.value=0; ribbonUniforms.uTrailAlpha.value=1
}

function prepareIntro(){
 introState='waiting'
 resetIntroFlags()
 introRoot.visible=false
}

function startIntro(force=false){
 if(!force&&introState!=='waiting')return
 introState='playing'
 resetIntroFlags()
 introRoot.visible=true
}

function triggerRipple(slot,x,z){
 rippleAges[slot]=0
 rippleOrigins[slot][0]=x
 rippleOrigins[slot][1]=z
}

function updateTrailFloraBatch(batchObj,headU,fadeU,t){
 const {mesh,items}=batchObj
 for(let i=0;i<items.length;i++){
  const it=items[i]
  const ageU=headU-it.u
  if(ageU<=0){
   dummy.scale.setScalar(.0001)
   dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);continue
  }
  // Elastic blossom right behind the passing prism, then flutter gracefully outward & dissolve into the tree
  const pop=backOut(min(1, ageU/.035))
  const vanish=1-smooth(.28, .56, ageU)
  const endFade=smooth(fadeU*1.18-.18, fadeU*1.18+.0001, it.u)
  const drift=min(.46, ageU*1.25)
  dummy.position.set(
   it.px+it.outX*(.14+drift*.85),
   it.py+it.driftY*drift+.07*sin(t*3.2+it.spin),
   it.pz+it.outZ*(.14+drift*.85)
  )
  dummy.rotation.set(
   .28*sin(t*2.1+it.spin)+drift*1.4,
   Math.atan2(it.outX,it.outZ)+drift*it.spinRate,
   .34*cos(t*1.8+it.spin)
  )
  const sc=it.size*pop*vanish*endFade
  dummy.scale.setScalar(max(.0001,sc))
  dummy.updateMatrix()
  mesh.setMatrixAt(i,dummy.matrix)
 }
 mesh.instanceMatrix.needsUpdate=true
}

function updateIntro(dt){
 for(let k=0;k<4;k++)rippleAges[k]+=dt

 if(introState==='waiting'){
  birth=0; weaveTurn=-1; introRoot.visible=false
  return
 }

 if(introState==='done'){
  birth=1; weaveTurn=12
  let anyRipple=false
  for(let k=0;k<4;k++){
   const vis=rippleAges[k]<1.55
   rippleRings[k].visible=vis
   if(vis){
    anyRipple=true
    const u=rippleAges[k]/1.55
    rippleRings[k].position.set(rippleOrigins[k][0],-3.14+k*.006,rippleOrigins[k][1])
    rippleRings[k].scale.setScalar(.55+u*(5.2+k*.5))
    rippleRings[k].material.opacity=(1-u)*(1-u)*.78
   }
  }
  leadGroup.visible=false
  mainTrailMesh.visible=false; mainGlowMesh.visible=false; goldTrailMesh.visible=false
  introWaterfall.visible=false
  introLeaves.mesh.visible=false; introFlakes.mesh.visible=false; introFlowers.mesh.visible=false
  introRoot.visible=anyRipple
  return
 }

 introRoot.visible=true
 introTime+=dt
 const t=introTime
 const snowY=-2.90

 let gx=0, gy=snowY, gz=.22, gScale=1, spinSpeed=1.45, headU=0, fadeU=0

 // Phase 1 (0.00 -> 1.72s): Crisp six-pointed ice snowflake drops & makes 2 razor-synced snow-taps
 // Trigger sounds strictly at the millisecond of ground contact (t=0.60s & t=1.28s) for zero-lag feel!
 if(t<.60){
  const u=t/.60
  gy=mix(.78, snowY, u*u)
  gScale=smooth(0.,.18,u)
  spinSpeed=1.6
  if(t>=.585&&!tap1Fired){
   tap1Fired=true
   leadTapFlash=1.0
   triggerRipple(0, 0, .22)
   control.sound?.('crystal', 0)
   magicApi.burstAt(vec(0, snowY-.10, .22), 22)
  }
 }else if(t<1.28){
  if(!tap1Fired){
   tap1Fired=true
   leadTapFlash=1.0
   triggerRipple(0, 0, .22)
   control.sound?.('crystal', 0)
   magicApi.burstAt(vec(0, snowY-.10, .22), 22)
  }
  const u=(t-.60)/.68
  gx=mix(0, -.34, u)
  gz=mix(.22, .24, u)
  gy=snowY+4*1.26*u*(1-u)
  spinSpeed=2.2
  if(t>=1.265&&!tap2Fired){
   tap2Fired=true
   leadTapFlash=1.15
   triggerRipple(1, -.34, .24)
   control.sound?.('crystal', 1)
   magicApi.burstAt(vec(-.34, snowY-.10, .24), 26)
  }
 }else if(t<1.72){
  if(!tap2Fired){
   tap2Fired=true
   leadTapFlash=1.15
   triggerRipple(1, -.34, .24)
   control.sound?.('crystal', 1)
   magicApi.burstAt(vec(-.34, snowY-.10, .24), 26)
  }
  // Sweeping launch arc into the first turn of the 6.2-turn spiral ribbon
  const u=(t-1.28)/.44
  headU=smooth(0., 1., u)*.085
  ;[gx,gy,gz]=sampleSpiral(headU)
  spinSpeed=3.1
 }else if(t<6.92){
  // Phase 2 (1.72 -> 6.92s, 5.2s): Continuous 6.2-turn dual-filament spiral flight weaving the tree with ZERO lag!
  if(!spiralFired){
   spiralFired=true
   leadTapFlash=.95
   control.sound?.('spiral')
  }
  const u=(t-1.72)/5.20
  const prog=u<.12?mix(u, u*u/.12, .28):(u>.88?1-mix(1-u, (1-u)*(1-u)/.12, .28):u)
  headU=.085+.915*prog
  ;[gx,gy,gz]=sampleSpiral(headU)
  spinSpeed=3.6+u*2.4
  gScale=1-smooth(.92, 1., u)*.45

  if(!ringWave3Fired&&u>.18){ringWave3Fired=true;triggerRipple(2,0,0)}
  if(!spiralMidFired&&u>.48){spiralMidFired=true;control.sound?.('spiralMid')}
  if(!ringWave4Fired&&u>.56){ringWave4Fired=true;triggerRipple(3,0,0)}
  if(Math.random()<.46)magicApi.burstAt(vec(gx,gy,gz), 2)
 }else{
  // Phase 3 (6.92 -> 8.05s): Crown Bethlehem Star ignition & graceful bottom-to-top dissolve of spiral ribbons
  if(!bloomFired){
   bloomFired=true
   control.sound?.('bloom')
   magicApi.triggerWave()
   magicApi.burstAt(vec(0,3.37,.12), 46)
  }
  headU=1.
  fadeU=smooth(6.92, 7.98, t)
  gScale=0
 }

 // Update Radiant Dual-Glow Ice-Blue & Champagne-Gold Snowflake Spirit
 leadTapFlash*=Math.exp(-dt*6.2)
 leadGroup.visible=gScale>.01
 if(leadGroup.visible){
  leadGroup.position.set(gx,gy,gz)
  const alphaFade=smooth(0.,.14,t)*(1-smooth(6.78,6.92,t))
  const twinkle=.86+.14*sin(t*11.5)+.09*cos(t*17.3)
  const flash=leadTapFlash
  const flakeSz=.86*gScale*(1+flash*.16)
  leadFlakeSprite.scale.set(flakeSz,flakeSz,1)
  leadFlakeSprite.material.rotation+=dt*spinSpeed
  leadFlakeSprite.material.opacity=alphaFade

  // Synchronized additive crystal sheen makes the filigree arms visibly luminous without washing out structure
  leadSheenSprite.scale.set(flakeSz*1.02,flakeSz*1.02,1)
  leadSheenSprite.material.rotation=leadFlakeSprite.material.rotation
  leadSheenSprite.material.opacity=min(1, alphaFade*(.48*twinkle+flash*.36))

  // Expansive ice-blue + champagne-gold halo bloom
  const glowSz=1.82*gScale*(1+.09*sin(t*6.8)+flash*.32)
  leadGlowSprite.scale.set(glowSz,glowSz,1)
  leadGlowSprite.material.opacity=min(1, alphaFade*(.72*twinkle+flash*.28))

  // Counter-rotating champagne-gold 8-point starburst core flare (warm gold center visible inside crisp ice filigree)
  const coreSz=1.14*gScale*(.92+.12*sin(t*9.2)+flash*.46)
  leadCoreSprite.scale.set(coreSz,coreSz,1)
  leadCoreSprite.material.rotation-=dt*(spinSpeed*.55+.9)
  leadCoreSprite.material.opacity=min(1, alphaFade*(.64*twinkle+flash*.32))

  leadMotes.scale.setScalar(gScale*(1+flash*.28))
  leadMotes.material.uniforms.uAlpha.value=alphaFade
 }

 // Update Dual-Filament Continuous Spiral Ribbons & Stardust Waterfall
 const showSpiral=headU>.001&&fadeU<.995
 mainTrailMesh.visible=showSpiral
 mainGlowMesh.visible=showSpiral
 goldTrailMesh.visible=showSpiral
 introWaterfall.visible=showSpiral
 ribbonUniforms.uHead.value=headU
 ribbonUniforms.uFade.value=fadeU
 ribbonUniforms.uTrailAlpha.value=smooth(1.28,1.46,t)*(1-smooth(7.80,8.02,t))

 // Update Blooming Miniature Pine Leaves, Snowflakes & Winter Flowers along the Spiral Path
 introLeaves.mesh.visible=showSpiral
 introFlakes.mesh.visible=showSpiral
 introFlowers.mesh.visible=showSpiral
 if(showSpiral){
  updateTrailFloraBatch(introLeaves, headU, fadeU, t)
  updateTrailFloraBatch(introFlakes, headU, fadeU, t)
  updateTrailFloraBatch(introFlowers, headU, fadeU, t)
 }

 // Update 4 Razor-Fine Snow-Surface Starlight Ripples
 for(let k=0;k<4;k++){
  const age=rippleAges[k]
  const dur=k<2?1.42:1.82
  const vis=age>=0&&age<dur
  rippleRings[k].visible=vis
  if(vis){
   const u=age/dur
   const ease=1-pow(1-u,2.1)
   rippleRings[k].position.set(rippleOrigins[k][0],-3.14+k*.006,rippleOrigins[k][1])
   rippleRings[k].scale.setScalar(.32+ease*(k<2?3.8:6.6))
   rippleRings[k].material.opacity=(1-u)*(1-u)*(k<2?.90:.56)
  }
 }

 // Exact ZERO-LATENCY arc-synced weave progress directly locked to the snowflake's real-time spiral turn!
 const spiralS=max(0, (headU-.085)/.915)
 weaveTurn=t<1.72?-1:(t>=6.92?SPIRAL_TURNS+smooth(6.92, 7.25, t)*2.8:spiralS*SPIRAL_TURNS)
 birth=t<1.72?0:(t>=6.92?smooth(6.92, 7.22, t)*.08+.92:spiralS*.92)
 if(t>=8.55){
  introState='done';birth=1;weaveTurn=12
  startCardPainting()
  if(!readyFired){readyFired=true;control.onReady?.()}
 }
}

function frame(){
 const rawDt = clock.getDelta()
 const dt = Math.min(rawDt, 0.033)
 if(!document.hidden){
  // Mobile adaptive DPR safeguard: if sustained frame time exceeds ~28ms (<36fps) during active scene, gently ease DPR to stay silky
  if(mobile&&control.mode!=='greeting'&&control.mode!=='memory'){
   if(rawDt>.028){
    slowTime+=dt; fastTime=0
    if(slowTime>1.6&&dprCap>1.12){
     dprCap=max(1.05, dprCap-.18); slowTime=0; resize()
    }
   }else{
    slowTime=max(0,slowTime-dt*.5); fastTime+=dt
   }
  }
  time+=dt
  const damp=(a,b,k)=>mix(a,b,1-Math.exp(-k*dt))
  greet=damp(greet,control.mode==='greeting'?1:0,5.7)
  const opening=control.galaxy&&control.mode!=='greeting'&&introState==='done'
  if(opening)startCardPainting()
  exp=damp(exp,opening?1:0,3.95)
  dev=damp(dev,opening&&exp>.2?1:0,opening?2.35:6.2)

  // Separate automatic tree spin (tree only!) from user drag inertia (entire stageRoot!)
  const active=(control.mode==='compact'||control.mode==='galaxy')&&introState==='done'
  if(active){
   autoSpin+=(.052+exp*.038)*dt
   if(!control.drag){
    control.yaw+=control.speed*dt
    control.speed*=Math.exp(-3.55*dt)
   }
  }
  angle=damp(angle,control.yaw,15)
  tilt=damp(tilt,control.mode==='greeting'?0:control.tilt,10)
  zoom=damp(zoom,control.mode==='greeting'?1.09:mix(control.zoom,Math.max(control.zoom,.99),exp),9)
  camera.position.z=distance*zoom;camera.updateMatrixWorld()

  updateIntro(dt)

  // User drag rotates the whole stage (tree + gifts + outer cats); autoSpin gracefully turns ONLY the snow-pine tree!
  stageRoot.rotation.set(-tilt,angle,0,'XYZ')
  stageRoot.scale.setScalar(1-.12*greet)
  tree.rotation.set(0,autoSpin,0,'XYZ')
  stageRoot.updateMatrixWorld(true)

  // Star ignites cleanly right as the snowflake arrives at the tip
  const starBorn=backOut(smooth(.91,1.,birth))
  star.position.set(0,mix(3.37,0,exp)*(1-.12*greet),.12)
  star.rotation.y=.46*sin(time*.65);star.rotation.z=.045*sin(time*.56)
  const starScale=(1+.046*sin(time*1.7)-.32*exp)*starBorn
  star.scale.setScalar(max(.0001,starScale))
  star.visible=starScale>.005

  // Subtle snow floor shimmer waking gently on the first snow-tap
  floor.rotation.z=time*.045
  const floorVis=introState==='playing'?max(smooth(.55,1.45,introTime)*.46,smooth(.02,.32,birth)):birth
  groundShadow.material.opacity=1
  floor.material.opacity=(1-exp)*(1-greet)*floorVis

  cardHintAge+=dt
  U.uTime.value=time;U.uExpansion.value=exp;U.uGreet.value=greet;U.uBirth.value=birth;U.uCatDim.value=1
  U.uWeaveTurn.value=weaveTurn;U.uAutoSpin.value=autoSpin
  // When greeting overlay is fully open and waiting to start, skip heavy tree/gift/cat/card updates so UI animates at locked 60fps
  const idleGreeting=introState==='waiting'&&greet>.98
  tree.visible=!idleGreeting
  groundGroup.visible=!idleGreeting
  magicApi.update()
  if(!idleGreeting){updateBatches(dt);arrange();updateCats(dt)}
  else{
   // Still keep drifting snow gentle behind the greeting overlay
   const snowBatch=batches.find(b=>b.kind==='snow')
   if(snowBatch){
    for(let i=0;i<snowBatch.items.length;i++){
     const {p,q,s}=snowBatch.items[i],t=time*.56+q
     dummy.position.set((p[0]*.65+.036*sin(t))*vw,(((p[1]+5-time*(.014+.19*s))%2+2)%2-1)*vh*.71,p[2])
     dummy.rotation.set(.38*sin(t),.54*cos(t),q+time*.19)
     dummy.scale.setScalar(s);dummy.updateMatrix();snowBatch.mesh.setMatrixAt(i,dummy.matrix)
    }
    snowBatch.mesh.instanceMatrix.needsUpdate=true
   }
  }
  renderer.render(scene,camera)
  control.frame(dt)
 }
 requestAnimationFrame(frame)
}
frame()

return {
 hit,origin,addCard,prepareIntro,startIntro,openGiftBox,petCat,triggerCardHint,teaseGiftBox,cueAnchor,
 stats:()=>({draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,points:renderer.info.render.points,dpr:ratio,mobile,expansion:exp,zoom,angle,autoSpin,introState,birth,cats:roamingCats.count()})
}
}
