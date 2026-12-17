// Autonomous in-scene 2D cat companions living peacefully on the outer snowy ring under the 3D Christmas tree.
// Decoupled from tree auto-spin, arc-pathed with gift-box avoidance, soft blue-hour/tree-light shader fusion, and permanent stay.
// Cat sprite art by Last tick (animated-pixel-kittens-cats-32x32, free for personal & commercial use).
const {sin,cos,PI,min,max,abs,atan2,hypot}=Math, TAU=2*PI

const COLS=11, ROWS=53

export const CAT_BREEDS=[
 {id:'calico',name:'三花小猫',src:'./cats/cat_calico.png'},
 {id:'ginger',name:'大橘猫',src:'./cats/cat_ginger.png'},
 {id:'white',name:'小白猫',src:'./cats/cat_white.png'},
 {id:'gray',name:'银渐层',src:'./cats/cat_gray.png'},
 {id:'tuxedo',name:'小奶牛猫',src:'./cats/cat_tuxedo.png'},
]

// Verified 32x32 row animations from the 11x53 sprite sheet (row 0 = top of PNG).
// Calm, gentle frame rates matching the serene blue-hour winter atmosphere.
const ANIMS={
 runR:    {row:6,  frames:8, fps:10.0},
 runL:    {row:7,  frames:8, fps:10.0},
 standL:  {row:22, frames:8, fps:5.2},
 standR:  {row:23, frames:8, fps:5.2},
 walkL:   {row:46, frames:7, fps:7.2},
 walkR:   {row:47, frames:7, fps:7.2},
 yawn:    {row:32, frames:8, fps:4.5},
 wash:    {row:36, frames:9, fps:5.0},
 lieWash: {row:38, frames:7, fps:4.6},
 scratch: {row:39, frames:11,fps:6.8},
 stretch: {row:41, frames:2, fps:1.8},
 knead:   {row:48, frames:9, fps:5.8},
 wave:    {row:52, frames:4, fps:4.8, pingpong:true},
 loaf:    {row:12, frames:2, fps:1.6},
}

// Weighted toward peaceful resting, grooming, and cozy companionship
const IDLE_POOL=[
 'loaf','loaf','wash','wash','lieWash','lieWash',
 'knead','yawn','stretch','standL','wave','scratch'
]

const MAX_CATS=4
const RING_MIN=2.76
const RING_MAX=3.36
const FLOOR_Y=-3.14

// Wrap signed angle delta into [-PI, PI]
function wrapAngle(a){
 let d=(a+PI)%TAU
 if(d<0)d+=TAU
 return d-PI
}

// Custom shader for soft anti-aliased sprite rendering with blue-hour moonlight ambient & warm champagne tree-rim glow
const CAT_VERT=`
varying vec2 vUv;
void main(){
 vUv=uv;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

const CAT_FRAG=`
uniform sampler2D uMap;
uniform vec2 uFrame;
uniform vec2 uGrid;
uniform float uOpacity;
uniform float uTime;
uniform float uSeed;
varying vec2 vUv;

vec4 sampleCell(vec2 localUv){
 vec2 clamped=clamp(localUv, vec2(0.015), vec2(0.985));
 vec2 uv=(uFrame+clamped)/uGrid;
 return texture2D(uMap, uv);
}

void main(){
 // Gentle sub-pixel smoothing strictly within the single 32x32 animation cell to soften harsh pixel edges
 vec2 px=vec2(1./32., 1./32.);
 vec4 c0=sampleCell(vUv);
 vec4 cL=sampleCell(vUv+vec2(-px.x*.52, 0.));
 vec4 cR=sampleCell(vUv+vec2( px.x*.52, 0.));
 vec4 cU=sampleCell(vUv+vec2( 0., px.y*.52));
 vec4 cD=sampleCell(vUv+vec2( 0.,-px.y*.52));

 float nAlpha=(cL.a+cR.a+cU.a+cD.a)*.25;
 vec3 nRgb=(cL.rgb*cL.a+cR.rgb*cR.a+cU.rgb*cU.a+cD.rgb*cD.a)/max(0.001, cL.a+cR.a+cU.a+cD.a);

 float alpha=mix(c0.a, nAlpha, .46);

 // Soft outer magical halo (warm champagne gold on upper fur, cool moonlight blue near snow)
 float glowReach=
  sampleCell(vUv+vec2( px.x*1.35, 0.)).a +
  sampleCell(vUv+vec2(-px.x*1.35, 0.)).a +
  sampleCell(vUv+vec2( 0., px.y*1.35)).a +
  sampleCell(vUv+vec2( 0.,-px.y*1.35)).a +
  sampleCell(vUv+vec2( px.x*.95, px.y*.95)).a +
  sampleCell(vUv+vec2(-px.x*.95, px.y*.95)).a +
  sampleCell(vUv+vec2( px.x*.95,-px.y*.95)).a +
  sampleCell(vUv+vec2(-px.x*.95,-px.y*.95)).a;
 float outerHalo=smoothstep(.12, 2.1, glowReach)*(1.-smoothstep(.18, .84, alpha));

 if(alpha<.04 && outerHalo<.03)discard;

 vec3 baseRgb=mix(c0.rgb, nRgb, .36);

 // Soften harsh pure-black pixel outlines into deep twilight indigo so cats blend softly into the blue-hour snow
 float luma=dot(baseRgb, vec3(.299,.587,.114));
 float darkLine=1.-smoothstep(.04, .22, luma);
 baseRgb=mix(baseRgb, vec3(.14, .18, .32), darkLine*.72);

 // Harmonize palette into blue-hour winter night with gentle warm tree light from above
 vec3 muted=mix(vec3(luma), baseRgb, .82);
 vec3 coolNight=vec3(.82, .89, 1.05);
 vec3 warmTree=vec3(1.06, .94, .78);
 float topLight=smoothstep(.15, .88, vUv.y);
 vec3 lit=muted*mix(coolNight, warmTree, .44+.38*topLight);

 // Subtle inner rim highlight from the glowing Christmas tree & moonlight
 float edgeMask=clamp(1.-min(min(cL.a,cR.a),min(cU.a,cD.a)), 0., 1.);
 float breath=.88+.12*sin(uTime*1.9+uSeed);
 vec3 rimCol=mix(vec3(.62,.80,1.), vec3(1.,.88,.60), topLight);
 lit+=rimCol*edgeMask*.28*breath;

 vec3 haloCol=mix(vec3(.52,.72,1.), vec3(1.,.86,.56), .35+.55*topLight);
 vec3 finalRgb=mix(haloCol*.85, lit, smoothstep(.08, .55, alpha));
 float finalA=max(alpha, outerHalo*.38)*uOpacity;

 if(finalA<.01)discard;
 gl_FragColor=vec4(finalRgb, finalA);
 #include <colorspace_fragment>
}`

export function createRoamingCats(T,groundGroup,camera,giftEntries,burstAt){
 const loader=new T.TextureLoader()
 const baseTex=new Map()

 function getBaseTex(breed){
  if(baseTex.has(breed.id))return baseTex.get(breed.id)
  const tex=loader.load(breed.src)
  tex.colorSpace=T.SRGBColorSpace
  tex.magFilter=T.NearestFilter
  tex.minFilter=T.NearestFilter
  tex.generateMipmaps=false
  baseTex.set(breed.id,tex)
  return tex
 }
 CAT_BREEDS.forEach(getBaseTex)

 function makeCanvasTex(w,h,draw,pixel=false){
  const c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
  if(pixel){t.magFilter=T.NearestFilter;t.minFilter=T.NearestFilter;t.generateMipmaps=false}
  return t
 }

 // Blue-hour snow contact shadow with subtle twilight tint
 const shadowTex=makeCanvasTex(64,64,(ctx)=>{
  const g=ctx.createRadialGradient(32,32,2,32,32,30)
  g.addColorStop(0,'rgba(4,12,32,0.62)')
  g.addColorStop(.58,'rgba(6,16,42,0.26)')
  g.addColorStop(1,'rgba(6,16,42,0)')
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 })

 // Delicate soft snow-halo ring beneath each resting cat
 const auraTex=makeCanvasTex(64,64,(ctx)=>{
  const g=ctx.createRadialGradient(32,32,2,32,32,30)
  g.addColorStop(0,'rgba(255,228,168,0.24)')
  g.addColorStop(.52,'rgba(146,192,255,0.12)')
  g.addColorStop(1,'rgba(146,192,255,0)')
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 })

 const heartTex=makeCanvasTex(16,16,(ctx)=>{
  const px=[
   '................',
   '..####....####..',
   '.######..######.',
   '################',
   '################',
   '################',
   '.##############.',
   '..############..',
   '...##########...',
   '....########....',
   '.....######.....',
   '......####......',
   '.......##.......',
  ]
  px.forEach((row,y)=>{
   for(let x=0;x<row.length;x++){
    if(row[x]==='#'){
     ctx.fillStyle=(y<=3&&(x===3||x===4||x===11))?'#ffe4ec':'#ff8fab'
     ctx.fillRect(x,y+1,1,1)
    }
   }
  })
 },true)

 // Shared unit plane anchored at bottom center (paws touch snow at local y=0)
 const catGeo=new T.PlaneGeometry(1,1)
 catGeo.translate(0,.5,0)

 const cats=[]
 const hearts=[]
 const tmpW=new T.Vector3(), tmpTargetW=new T.Vector3(), invGroupQ=new T.Quaternion()
 let spawnCount=0, lastBreedIdx=-1

 function pickBreed(){
  let idx=Math.floor(Math.random()*CAT_BREEDS.length)
  if(idx===lastBreedIdx)idx=(idx+1+Math.floor(Math.random()*(CAT_BREEDS.length-1)))%CAT_BREEDS.length
  lastBreedIdx=idx
  return CAT_BREEDS[idx]
 }

 function setFrame(cat,animKey,elapsed){
  const a=ANIMS[animKey]||ANIMS.loaf
  let f=Math.floor(elapsed*a.fps)
  if(a.pingpong&&a.frames>1){
   const cycle=(a.frames-1)*2
   const m=f%cycle
   f=m<a.frames?m:cycle-m
  }else{
   f=f%a.frames
  }
  cat.uniforms.uFrame.value.set(f, ROWS-1-a.row)
 }

 // Check if screen projection from (x,z) -> (tx,tz) moves right in camera space
 function screenDirRight(x,z,tx,tz){
  tmpW.set(x,FLOOR_Y,z).applyMatrix4(groundGroup.matrixWorld).project(camera)
  tmpTargetW.set(tx,FLOOR_Y,tz).applyMatrix4(groundGroup.matrixWorld).project(camera)
  return tmpTargetW.x>=tmpW.x
 }

 // Gently repel a ground position away from all gift boxes and inside the open outer snowy ring
 function enforceSafeRing(cat,allowInner=false){
  if(!allowInner){
   let r=hypot(cat.x,cat.z)
   if(r<.001){cat.x=RING_MIN;cat.z=0;r=RING_MIN}
   if(r<RING_MIN){const k=RING_MIN/r;cat.x*=k;cat.z*=k}
   else if(r>RING_MAX){const k=RING_MAX/r;cat.x*=k;cat.z*=k}
  }
  for(let j=0;j<giftEntries.length;j++){
   const b=giftEntries[j]
   const dx=cat.x-b.p[0], dz=cat.z-b.p[2]
   const dist=hypot(dx,dz)
   const minClear=b.s*.72+.46
   if(dist<minClear&&dist>.0001){
    const push=(minClear-dist)
    cat.x+=(dx/dist)*push
    cat.z+=(dz/dist)*push
   }
  }
  // Keep gentle personal space between companion cats so they never overlap
  for(let j=0;j<cats.length;j++){
   const other=cats[j]
   if(other===cat||other.dead||other.state==='peek'||other.state==='hopOut'||other.state==='hopIn')continue
   const dx=cat.x-other.x, dz=cat.z-other.z
   const dist=hypot(dx,dz)
   const minPair=.62
   if(dist<minPair&&dist>.0001){
    const push=(minPair-dist)*.45
    cat.x+=(dx/dist)*push
    cat.z+=(dz/dist)*push
   }
  }
  if(!allowInner){
   const r=hypot(cat.x,cat.z)
   if(r<RING_MIN&&r>.001){const k=RING_MIN/r;cat.x*=k;cat.z*=k}
  }
 }

 // Pick a gentle nearby spot along the outer snowy ring (small angle delta so arc walk stays leisurely)
 function pickOuterSpot(nearAng){
  let bestAng=nearAng+(Math.random()<.5?1:-1)*(.35+Math.random()*.55)
  let bestRad=RING_MIN+.12+Math.random()*(RING_MAX-RING_MIN-.18)
  // Try up to 6 candidates to avoid landing close to another cat
  for(let attempt=0;attempt<6;attempt++){
   const candAng=nearAng+(Math.random()<.5?1:-1)*(.32+Math.random()*.68)
   const candRad=RING_MIN+.1+Math.random()*(RING_MAX-RING_MIN-.16)
   const cx=sin(candAng)*candRad, cz=cos(candAng)*candRad
   let crowded=false
   for(const o of cats){
    if(!o.dead&&hypot(cx-o.x,cz-o.z)<.78){crowded=true;break}
   }
   if(!crowded){bestAng=candAng;bestRad=candRad;break}
  }
  return {ang:bestAng,rad:bestRad}
 }

 function spawnHeart(x,y,z){
  const sp=new T.Sprite(new T.SpriteMaterial({map:heartTex,transparent:true,depthWrite:false}))
  sp.position.set(x+(Math.random()-.5)*.18,y+.34,z)
  sp.scale.setScalar(.2)
  sp.renderOrder=28
  groundGroup.add(sp)
  hearts.push({sp,age:0,life:1.1,vx:(Math.random()-.5)*.18,vy:.52+Math.random()*.18})
 }

 function chooseNextBehavior(cat){
  cat.stateAge=0
  if(cat.dismissed){
   const box=giftEntries[cat.homeBox]
   cat.state='leaving'
   cat.targetAng=atan2(box.p[0],box.p[2])
   cat.targetRad=RING_MIN+.08
   cat.stateDur=6.0
   return
  }
  const r=Math.random()
  if(r<.74){
   // Cozy peaceful resting / grooming / companionship
   cat.state='idle'
   cat.idleAnim=IDLE_POOL[Math.floor(Math.random()*IDLE_POOL.length)]
   cat.stateDur=4.8+Math.random()*5.0
  }else if(r<.92){
   // Leisurely arc stroll along the open outer snowy ring
   const curAng=atan2(cat.x,cat.z)
   const spot=pickOuterSpot(curAng)
   cat.state='walk'
   cat.targetAng=spot.ang
   cat.targetRad=spot.rad
   cat.stateDur=3.2+Math.random()*2.4
  }else{
   // Gentle playful snowflake hop in place
   cat.state='pounce'
   cat.stateDur=1.35
  }
 }

 function createCatEntity(breed,boxIdx,isPeek){
  const box=giftEntries[boxIdx]
  const tex=getBaseTex(breed)
  const uniforms={
   uMap:{value:tex},
   uFrame:{value:new T.Vector2(0, ROWS-1-12)},
   uGrid:{value:new T.Vector2(COLS, ROWS)},
   uOpacity:{value:0},
   uTime:{value:0},
   uSeed:{value:Math.random()*TAU},
  }
  const mat=new T.ShaderMaterial({
   uniforms,
   vertexShader:CAT_VERT,
   fragmentShader:CAT_FRAG,
   transparent:true,
   depthWrite:false,
   depthTest:true,
   side:T.DoubleSide,
  })
  const mesh=new T.Mesh(catGeo,mat)
  mesh.renderOrder=18
  mesh.userData={catRef:null}
  groundGroup.add(mesh)

  const shadow=new T.Mesh(
   new T.PlaneGeometry(.56,.34),
   new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false})
  )
  shadow.rotation.x=-PI/2
  shadow.position.y=FLOOR_Y+.008
  shadow.renderOrder=10
  groundGroup.add(shadow)

  const aura=new T.Mesh(
   new T.PlaneGeometry(.92,.92),
   new T.MeshBasicMaterial({map:auraTex,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  )
  aura.rotation.x=-PI/2
  aura.position.y=FLOOR_Y+.012
  aura.renderOrder=11
  groundGroup.add(aura)

  // Land cleanly on the open outer snowy ring radially outside the clicked gift box
  const baseAng=atan2(box.p[0],box.p[2])
  const spot=pickOuterSpot(baseAng)
  // Keep landing angle close to the clicked gift box so the leap looks natural and unobstructed
  const outAng=baseAng+(Math.random()-.5)*.28
  const outRad=RING_MIN+.12+Math.random()*.32
  const landX=sin(outAng)*outRad, landZ=cos(outAng)*outRad

  const cat={
   breed,uniforms,mat,mesh,shadow,aura,homeBox:boxIdx,
   x:box.p[0], y:box.p[1]+box.s*.32, z:box.p[2],
   sx:box.p[0], sy:box.p[1]+box.s*.32, sz:box.p[2],
   tx:landX, tz:landZ,
   targetAng:spot.ang, targetRad:spot.rad,
   size:.59+Math.random()*.08,
   age:0, dismissed:false,
   state:isPeek?'peek':'hopOut', stateAge:0, stateDur:isPeek?3.8:.72,
   idleAnim:'loaf', facingRight:true,
   petHop:0, dead:false
  }
  mesh.userData.catRef=cat
  cats.push(cat)
  return cat
 }

 function spawnFromGift(boxIdx,now){
  const box=giftEntries[boxIdx]
  if(!box)return null
  spawnCount++
  box.wiggle=1
  box.perch.updateWorldMatrix(true,false)
  box.perch.getWorldPosition(tmpW)

  // ~14% chance (after first click) for unhurried Peek-a-Boo inside the cracked gift box
  const isPeek=spawnCount>1&&Math.random()<.14
  const breed=pickBreed()

  if(isPeek){
   box.openTarget=.62; box.closeAt=now+3.75
   burstAt(tmpW,14)
   createCatEntity(breed,boxIdx,true)
   return {kind:'peek',breed}
  }

  // Permanent companions up to MAX_CATS: only when summoning a 5th cat does the oldest gently walk home
  const active=cats.filter(c=>!c.dismissed&&c.state!=='peek'&&c.state!=='leaving'&&c.state!=='hopIn')
  if(active.length>=MAX_CATS){
   const oldest=active[0]
   oldest.dismissed=true
   chooseNextBehavior(oldest)
  }

  box.openTarget=1; box.closeAt=now+1.35
  burstAt(tmpW,22)
  createCatEntity(breed,boxIdx,false)
  return {kind:'spawn',breed}
 }

 function petCat(cat){
  if(!cat||cat.dead||cat.state==='hopIn')return false
  cat.petHop=1
  if(cat.state!=='peek'&&cat.state!=='leaving'){
   cat.state='idle'
   cat.idleAnim=Math.random()<.42?'wave':(Math.random()<.55?'knead':'wash')
   cat.stateAge=0; cat.stateDur=4.2
  }
  spawnHeart(cat.x,cat.y+cat.size*.58,cat.z)
  spawnHeart(cat.x,cat.y+cat.size*.76,cat.z)
  return true
 }

 function getHitMeshes(){
  return cats.filter(c=>!c.dead&&c.mesh.visible).map(c=>c.mesh)
 }

 function update(dt,now,exp,greet,birth){
  const visMul=(1-exp)*(1-greet)*min(1,max(0,(birth-.72)/.28))

  // Compute billboard quaternion in groundGroup's local space so meshes face camera cleanly for both render & raycast
  groundGroup.getWorldQuaternion(invGroupQ).invert()
  const billboardQ=invGroupQ.multiply(camera.quaternion)

  for(let i=cats.length-1;i>=0;i--){
   const c=cats[i]
   c.age+=dt; c.stateAge+=dt
   c.petHop=max(0,c.petHop-dt*2.1)
   const petJump=c.petHop>0?sin(c.petHop*PI)*.2:0
   let opacity=1, anim='loaf'

   if(c.state==='peek'){
    const box=giftEntries[c.homeBox]
    const u=c.stateAge/c.stateDur
    if(u>=1){c.dead=true}
    else{
     const pop=u<.18?u/.18:u>.80?(1-u)/.20:1
     const ease=pop*pop*(3-2*pop)
     c.x=box.p[0]; c.z=box.p[2]+.06
     c.y=box.p[1]+box.s*.08+ease*box.s*.42
     opacity=ease
     anim=u>.24&&u<.72?'wave':'yawn'
     c.shadow.visible=false; c.aura.visible=false
    }
   }else if(c.state==='hopOut'){
    // High graceful parabolic arc clearing outer gift boxes cleanly onto the outer snowy walkway
    const u=min(1,c.stateAge/c.stateDur)
    const ease=u*u*(3-2*u)
    c.x=c.sx+(c.tx-c.sx)*ease
    c.z=c.sz+(c.tz-c.sz)*ease
    c.y=c.sy+(FLOOR_Y-c.sy)*ease+sin(u*PI)*.88
    c.facingRight=screenDirRight(c.sx,c.sz,c.tx,c.tz)
    anim=c.facingRight?'runR':'runL'
    opacity=min(1,u*3.2)
    c.shadow.visible=visMul>.05
    c.aura.visible=visMul>.05
    if(u>=1){
     c.y=FLOOR_Y
     enforceSafeRing(c,false)
     // Settle into a cozy greeting/resting pose right after landing
     c.state='idle'
     c.idleAnim=Math.random()<.45?'wave':(Math.random()<.5?'wash':'loaf')
     c.stateAge=0; c.stateDur=4.2+Math.random()*3.4
    }
   }else if(c.state==='walk'||c.state==='leaving'){
    // Pure polar arc movement along the outer snowy ring — never cuts straight through gift boxes!
    const curAng=atan2(c.x,c.z)
    const curRad=max(RING_MIN,hypot(c.x,c.z))
    const dAng=wrapAngle(c.targetAng-curAng)
    const dRad=c.targetRad-curRad
    const arcDist=hypot(dAng*curRad, dRad)
    const speed=c.state==='leaving'?.68:.40

    if(arcDist<.10||c.stateAge>=c.stateDur){
     if(c.state==='leaving'){
      const box=giftEntries[c.homeBox]
      box.openTarget=1; box.closeAt=now+.95
      c.state='hopIn'; c.stateAge=0; c.stateDur=.62
      c.sx=c.x; c.sy=FLOOR_Y; c.sz=c.z
      c.tx=box.p[0]; c.tz=box.p[2]
     }else{
      chooseNextBehavior(c)
     }
    }else{
     const stepFrac=min(1,(speed*dt)/max(.001,arcDist))
     const nextAng=curAng+dAng*stepFrac
     const nextRad=curRad+dRad*stepFrac
     const nx=sin(nextAng)*nextRad, nz=cos(nextAng)*nextRad
     c.facingRight=screenDirRight(c.x,c.z,nx,nz)
     c.x=nx; c.z=nz; c.y=FLOOR_Y
     enforceSafeRing(c,false)
    }
    anim=c.facingRight?'walkR':'walkL'
    c.shadow.visible=visMul>.05
    c.aura.visible=visMul>.05
   }else if(c.state==='hopIn'){
    const box=giftEntries[c.homeBox]
    const u=min(1,c.stateAge/c.stateDur)
    const ease=u*u*(3-2*u)
    c.x=c.sx+(c.tx-c.sx)*ease
    c.z=c.sz+(c.tz-c.sz)*ease
    c.y=FLOOR_Y+(box.p[1]+box.s*.28-FLOOR_Y)*ease+sin(u*PI)*.82
    opacity=1-u*u
    c.facingRight=screenDirRight(c.sx,c.sz,c.tx,c.tz)
    anim=c.facingRight?'runR':'runL'
    c.shadow.visible=false; c.aura.visible=false
    if(u>=1)c.dead=true
   }else if(c.state==='pounce'){
    const u=min(1,c.stateAge/c.stateDur)
    c.y=FLOOR_Y+sin(u*PI)*.28
    anim='wave'
    c.shadow.visible=visMul>.05
    c.aura.visible=visMul>.05
    if(u>=1){c.y=FLOOR_Y;chooseNextBehavior(c)}
   }else{
    c.y=FLOOR_Y
    enforceSafeRing(c,false)
    anim=c.idleAnim
    if(anim==='standL')anim=c.facingRight?'standR':'standL'
    c.shadow.visible=visMul>.05
    c.aura.visible=visMul>.05
    if(c.stateAge>=c.stateDur)chooseNextBehavior(c)
   }

   if(c.dead){
    groundGroup.remove(c.mesh); groundGroup.remove(c.shadow); groundGroup.remove(c.aura)
    c.mat.dispose(); c.shadow.material.dispose(); c.shadow.geometry.dispose()
    c.aura.material.dispose(); c.aura.geometry.dispose()
    cats.splice(i,1); continue
   }

   setFrame(c,anim,c.stateAge)
   const finalAlpha=opacity*visMul
   c.uniforms.uOpacity.value=finalAlpha
   c.uniforms.uTime.value=now
   c.mesh.position.set(c.x,c.y+petJump,c.z)
   c.mesh.quaternion.copy(billboardQ)
   const stretchScale=anim==='stretch'?(1+.05*sin(c.stateAge*2.8)):1
   c.mesh.scale.set(c.size*stretchScale,c.size,1)
   c.mesh.visible=finalAlpha>.02

   c.shadow.position.set(c.x,FLOOR_Y+.008,c.z)
   const hAbove=max(0,c.y+petJump-FLOOR_Y)
   const shScale=max(.3,1-hAbove*.65)
   c.shadow.scale.setScalar(shScale*c.size/.68)
   c.shadow.material.opacity=finalAlpha*.76
   if(c.shadow.visible)c.shadow.visible=finalAlpha>.02

   c.aura.position.set(c.x,FLOOR_Y+.012,c.z)
   c.aura.scale.setScalar((.88+.08*sin(now*1.8+c.uniforms.uSeed.value))*shScale)
   c.aura.material.opacity=finalAlpha*.68
   if(c.aura.visible)c.aura.visible=finalAlpha>.02
  }

  for(let i=hearts.length-1;i>=0;i--){
   const h=hearts[i]
   h.age+=dt
   if(h.age>=h.life){groundGroup.remove(h.sp);h.sp.material.dispose();hearts.splice(i,1);continue}
   const k=h.age/h.life
   h.sp.position.x+=h.vx*dt; h.sp.position.y+=h.vy*dt
   h.sp.material.opacity=sin(k*PI)*visMul
   h.sp.scale.setScalar(.2*(.85+.3*sin(k*PI)))
  }
 }

 return {spawnFromGift,petCat,getHitMeshes,update,count:()=>cats.length}
}
