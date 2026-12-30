// DNAi · La orilla. Unidades métricas; las esferas físicas tienen prioridad sobre la
// decoración. El agua dibujada conserva la referencia y=0, la arena y=0.16*x.
export function costa(T,scene) {
  const group = new T.Group()
  group.name = 'Costa · ambiente'
  scene.add(group)
  let seed = 0x7d90f3c
  const rng = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  const range = (a,b) => a+(b-a)*rng()
  const pick = arr => arr[Math.floor(rng()*arr.length)]
  const {min,max,sin,cos,PI,abs,sqrt} = Math, TAU=2*PI
  const smooth = (a,b,x) => {const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
  const C = hex=>new T.Color(hex), V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const mixC = (a,b,t)=>a.clone().lerp(b,t)
  const time={value:0}, center={value:V(50,0,50)}, samples={value:Array.from({length:12},()=>V(50,0,50))}
  const useSamples={value:0}
  const atmosphere = C(0xbde2e2)
  scene.background=atmosphere
  scene.fog=new T.FogExp2(atmosphere,.131)
  const sun=new T.DirectionalLight(0xffedc4,2.81)
  sun.position.set(2.5,4.85,-3.24)
  sun.castShadow=true
  sun.shadow.mapSize.set(1536,1536)
  Object.assign(sun.shadow.camera,{left:-2.95,right:2.95,top:2.95,bottom:-2.95,near:1.75,far:11})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00015
  sun.shadow.normalBias=.00125
  sun.shadow.radius=1.5
  const hemi=new T.HemisphereLight(0xbadbff,0xd6ac87,1.25)
  const fill=new T.DirectionalLight(0xc2ffff,.82)
  fill.position.set(-2.2,1.6,2.1)
  group.add(sun,sun.target,hemi,fill)
  function addMesh(geo,material,cast=false,receive=false){
    const object=new T.Mesh(geo,material)
    object.castShadow=cast; object.receiveShadow=receive; group.add(object)
    return object
  }
  // Seamless packed texture. R,G hold independent noise fields, B a cellular
  // distance field for the caustic crests, A the distance to the nearest centre.
  const texSize=256, bytes=new Uint8Array(texSize*texSize*4), cells=11
  const cloud=Array.from({length:cells*cells},()=>[range(.1,.9),range(.1,.9)])
  for(let y=0,i=0;y<texSize;y++)for(let x=0;x<texSize;x++,i+=4){
    const u=x*cells/texSize, v=y*cells/texSize
    const a=Math.floor(u), b=Math.floor(v)
    let d0=5,d1=5
    for(let k=b-1;k<=b+1;k++)for(let j=a-1;j<=a+1;j++){
      const c=cloud[((k+cells)%cells)*cells+(j+cells)%cells]
      const d=(j+c[0]-u)**2+(k+c[1]-v)**2
      if(d<d0){d1=d0;d0=d}else d1=min(d,d1)
    }
    bytes[i]=255*rng();bytes[i+1]=255*rng()
    bytes[i+2]=min(255,255*(sqrt(d1)-sqrt(d0)))
    bytes[i+3]=min(255,255*sqrt(d0))
  }
  const seaNoise = new T.DataTexture(bytes,texSize,texSize,T.RGBAFormat)
  seaNoise.wrapS=seaNoise.wrapT=T.RepeatWrapping
  seaNoise.magFilter=T.LinearFilter;seaNoise.minFilter=T.LinearMipmapLinearFilter
  seaNoise.generateMipmaps=true;seaNoise.needsUpdate=true
  const fields={seaClock:time,seaNoise:{value:seaNoise},seaCenter:center,seaJoints:samples,seaDetailed:useSamples}
  const common=`
    uniform sampler2D seaNoise;
    uniform float seaClock;
    uniform vec3 seaCenter;
    varying vec3 shorePt;
    float n(vec2 p){return texture2D(seaNoise,p*(1./256.)).r;}
    vec2 n2(vec2 p){return texture2D(seaNoise,p*(1./256.)).rg;}
    float grain(vec2 p){
      vec2 i=floor(p),f=fract(p);
      return n(i+f*f*(3.-2.*f)+.5);
    }
    float stain(vec2 p){
      return grain(p)*.54+.27*grain(p*2.15+1.)+.13*grain(p*4.83)+.06*grain(p*10.1);
    }
    float caustic(vec2 p){
      float t=seaClock*.38;
      vec2 q=vec2(1.0,.62)*p;
      vec2 warp=(n2(q*3.1+.44*t)-.5)*.032+(n2(q*7.2-.66*t)-.5)*.013;
      q+=.052*sin(5.1*q.yx+t)+.064*cos(3.9*q.xy-t*.83)+warp;
      float w=texture2D(seaNoise,q*.42+vec2(-.091,.028)*t).b;
      float b=texture2D(seaNoise,q.yx*.375+vec2(.042,-.027)*t).b;
      float v=.58*w+.42*b;
      return .76*exp(-16.*v)+.42*exp(-10.*w)*exp(-1.5*b);
    }
    vec3 skyColor(vec3 d){
      float y=clamp(d.y,0.,1.);
      float glare=max(0.,dot(d,normalize(vec3(.44,.45,-.79))));
      vec3 tint=mix(vec3(.615,.825,.779),vec3(.103,.499,.798),smoothstep(.0,.38,y));
      tint=mix(tint,vec3(.048,.234,.513),smoothstep(.38,1.,y));
      tint+=vec3(.34,.18,.056)*pow(glare,4.)+vec3(1.,.84,.49)*pow(glare,115.);
      return tint;
    }
  `
  const skyMat=new T.ShaderMaterial({
    side:T.BackSide,depthTest:false,depthWrite:false,uniforms:fields,fog:false,
    vertexShader:`
    varying vec3 shorePt;
    void main() {
      shorePt=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z=gl_Position.w;
    }`,
    fragmentShader:common+`
    void main(){
      vec3 d=normalize(shorePt);
      vec3 tint=skyColor(d);
      vec2 q=d.xz/(max(d.y,.004)+.035);
      float c=stain(q*vec2(1.3,1.78)+2.4);
      float wisps=stain(q*vec2(6.5,9.)+15.2);
      tint=mix(tint,vec3(1.,.98,.927),.81*smoothstep(.43,.715,c+.28*(wisps-.38))*smoothstep(.002,.145,d.y));
      gl_FragColor=vec4(tint,1.);
      #include <colorspace_fragment>
    }`
  })
  const sky=addMesh(new T.SphereGeometry(12,40,18),skyMat)
  sky.frustumCulled=false; sky.renderOrder=-9999
  // Use world-space inputs for the merged scenery and Three's actual shadow maps.
  function terrainMaterial(name,source,options={}){
    const m=new T.MeshLambertMaterial(options)
    m.customProgramCacheKey=()=>name
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,fields)
      shader.vertexShader='varying vec3 shorePt;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshorePt=position;')
      shader.fragmentShader=common+'\nuniform vec3 seaJoints[12];\nuniform float seaDetailed;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+source)
    }
    return m
  }
  const beachMat=terrainMaterial('dnai-shore-5',`
    vec2 uvp=shorePt.xz;
    float dune=stain(uvp*2.7+1.5);
    float fleck=n(uvp*338.);
    float grit=n(uvp*810.);
    float fine=n(uvp*122.);
    float ripples=sin(65.*uvp.x+sin(11.*uvp.y+sin(7.*uvp.x)+dune*5.)*1.32+8.1*dune+uvp.y*7.);
    float groove=pow(ripples*.5+.5,4.);
    float beachNoise=grain(uvp*20.);
    float wet=1.-smoothstep(.005,.066,shorePt.y+.026*(dune-.5)+.003*beachNoise);
    vec3 tint=mix(vec3(.93,.715,.441),vec3(.697,.474,.266),dune*.87);
    tint*=1.+.21*(fine-.5)+.27*(grit-.5)+.47*(fleck-.5);
    tint*=1.-.49*smoothstep(.76,.86,fleck)*smoothstep(.32,.68,fine);
    tint*=.95+.10*beachNoise+.021*ripples-.013*groove;
    tint=mix(tint,tint*vec3(.62,.705,.731)+vec3(.034,.033,.031),wet);
    float depth=max(0.,-shorePt.y);
    float turquoise=1.-exp(-16.*depth);
    float lagoon=1.-exp(-4.2*depth);
    vec3 sea=mix(tint,vec3(.007,.485,.461),turquoise*.779);
    sea=mix(sea,vec3(.001,.12,.19),lagoon*.86);
    sea*=.698+.42*dune+.14*beachNoise+.12*fine+.07*fleck+.079*ripples-.08*groove;
    sea+=vec3(.09,.16,.13)*turquoise*(1.-lagoon);
    if(depth>0.){
      float c=caustic(uvp);
      sea+=vec3(.48,.79,.69)*c*(1.-lagoon*.79)*smoothstep(0.,.025,depth);
    }
    tint=mix(tint,sea,smoothstep(.0,.013,depth));
    // Grounding of the six observed modules. Occlusion fades as the body lifts.
    float occ=0.;
    if (seaDetailed>.5) {
      for(int k=0;k<12;k++){
        vec3 p=seaJoints[k]-shorePt;
        p.y-=.033;
        float q=dot(p,p);
        occ=max(occ,.84*exp(-q*563.)+.25*exp(-q*125.));
      }
    } else {
      vec3 p=(shorePt-seaCenter)*vec3(3.9,9.,8.);
      occ=.7*exp(-dot(p,p));
    }
    tint*=1.-.63*occ;
    // The thin film of a receding wave covers the rigid x=0 surface edge.
    float swash=stain(vec2(7.7*uvp.y-seaClock*.39,uvp.x*18.+1.7));
    float surfLine=.024+.015*sin(uvp.y*6.4-seaClock*1.35)+.031*(swash-.5);
    float src=uvp.x-surfLine+smoothstep(.97,1.36,abs(uvp.y))*(shorePt.y/.16-uvp.x);
    float film=1.-smoothstep(-.012,.024,src);
    float foam=1.-smoothstep(.0,.018,abs(src));
    foam*=.48+.38*fleck+.33*beachNoise;
    float lens=1.-smoothstep(.012,.091,abs(src));
    float cover=texture2D(seaNoise,vec2(4.6,3.8)*uvp-.05*seaClock+.045*swash).b;
    tint=mix(tint,vec3(.39,.66,.57)*(.91+.14*grit),lens*film*.52);
    tint=mix(tint,vec3(.94,.993,.9),clamp(foam*.96+exp(-9.8*cover)*film*lens*.7,.0,1.));
    float damp=smoothstep(.04,.11,src)*(1.-smoothstep(.12,.21,src));
    tint+=damp*vec3(.047,.063,.071)*pow(beachNoise,2.);
    float shoreMask=1.-smoothstep(.93,1.48,abs(uvp.y));
    tint=mix(tint,sea,step(.02,depth)*(1.-shoreMask));
    // Grounding of the fixed food target.
    vec2 morsel=uvp-vec2(.78,0.);
    tint*=1.-.53*exp(-dot(morsel,morsel)*825.);

    diffuseColor.rgb=tint;
  `)
  const height=(x,z)=>{
    const edge=smooth(1.17,3.8,abs(z))
    const localX=x+edge*(.47*sin(z*1.86)+.34*sin(z*1.04+1.)+.14*cos(z*2.7))
    let y=.16*localX
    if(x>2.42)y-=.16*(x-2.42)*smooth(2.42,6.65,x)
    if(x< -3.2)y-=.16*(x+3.2)*smooth(3.2,7.2,-x)
    return y+edge*(.072*sin(4.2*x+.7*z)*cos(3.*z)+.11*sin(z*1.3))*smooth(-1.,1.5,x)
  }
  const plane=new T.PlaneGeometry(51,48,144,168)
  plane.rotateX(-PI/2)
  const attr=plane.attributes.position
  for(let i=0;i<attr.count;i++)attr.setY(i,height(attr.getX(i),attr.getZ(i)))
  plane.computeVertexNormals()
  addMesh(plane,beachMat,false,true)
  const waterMat=new T.ShaderMaterial({
    uniforms:fields,transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:`
      varying vec3 shorePt;
      void main(){shorePt=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:common+`
      void main(){
        vec2 p=shorePt.xz;
        vec3 toEye=cameraPosition-shorePt;
        float dist=max(.00001,length(toEye));
        vec3 look=toEye/dist;
        float u=seaClock*.49;
        float shore=-p.x;
        vec2 swell=vec2(15.,4.)*p;
        vec2 grain1=n2(p*vec2(8.,3.8)-vec2(2.6*u,.48*u))-.5;
        vec2 grain2=n2(p*vec2(18.,11.)+vec2(-3.76*u,.41*u))-.5;
        float along=sin(swell.x-4.1*u+.72*sin(swell.y+u)+.68*sin(6.9*p.y+u*.36));
        float pulses=sin(dot(p,vec2(31.,-8.3))-5.6*u+1.32*along);
        vec2 rolls=grain1*.17+grain2*.095+vec2(.072*along+.044*pulses,.016*pulses);
        vec3 normal=normalize(vec3(rolls.x,1.,rolls.y));
        vec3 reflected=reflect(-look,normal);
        float fresnel=pow(1.-clamp(dot(look,normal),.0,1.),3.);
        vec3 glare=skyColor(reflected);
        float reach=smoothstep(.15,3.8,shore);
        vec3 colour=mix(vec3(.012,.452,.395),vec3(.004,.107,.232),reach);
        colour*=1.+.12*along+.05*pulses+.14*grain2.y;
        colour=mix(colour,glare,.44*fresnel);
        float spec=clamp(dot(reflected,normalize(vec3(.47,.52,-.72))),0.,1.);
        float sparkle=pow(spec,530.)+.13*pow(spec,58.);
        float distanceFog=smoothstep(3.,16.,dist);
        float amount=mix(.11+.074*reach+.31*fresnel, .978, smoothstep(1.7,5.1,dist));
        amount=max(amount,mix(.07,.87,smoothstep(.44,.8,fresnel)));
        float offshore=smoothstep(1.05,2.38,abs(p.y))*smoothstep(.24,1.15,shore);
        amount=mix(amount,.975,offshore);
        float centreDist=length((p-seaCenter.xz)*vec2(.82,1.8));
        amount*=mix(.53,1.,smoothstep(.22,.62,centreDist));
        float ripple=smoothstep(.42,.52,grain1.x+.16*along+.078*pulses);
        colour+=vec3(.24,.282,.28)*ripple;
        amount+=.12*ripple;
        float f=0.;
        if(shore<.47&&shore>-.2){
          float distort=grain(p*13.-u)*.021+.019*sin(5.*p.y+u)+.011*sin(21.*p.y-1.6*u);
          float belt=.063+.036*cos(u*3.2+p.y*1.4);
          float crest=shore+distort-belt;
          float width=1.-smoothstep(.002,.026,abs(crest));
          float edge=1.-smoothstep(0.,.022,shore);
          float bubbles=texture2D(seaNoise,p*2.94+grain2*.013+vec2(-.14*u,.016*u)).b;
          float broken=n(p*vec2(100.,180.)-vec2(u*19.,0.));
          float lace=exp(-14.*bubbles);
          float whiteband=(1.-smoothstep(.027,.089,abs(crest)));
          f=(.47+.53*broken)*(.55*edge+width*.73)+whiteband*lace*(.68+broken);
          f+=.43*(1.-smoothstep(0.,.018,abs(crest-.12)))*smoothstep(.02,.4,grain1.x);
        }
        f=clamp(f,0.,1.)*max(0.,1.-smoothstep(1.01,2.5,abs(p.y)));
        colour=mix(colour,vec3(.86,1.,.958),f);
        colour+=sparkle*vec3(1.38,1.12,.73);
        amount=clamp(amount+.72*f+.76*sparkle,.0,1.);
        colour=mix(colour,vec3(.61,.814,.79),distanceFog*.98);
        amount*=mix(.0,1.,smoothstep(.001,.039,shore));
        gl_FragColor=vec4(colour,amount);
        #include <colorspace_fragment>
      }
    `
  })
  waterMat.forceSinglePass=true
  const ocean=new T.PlaneGeometry(90,90);ocean.rotateX(-PI/2)
  const surface=addMesh(ocean,waterMat)
  surface.renderOrder=3
  // Geometry batches avoid one draw per pebble, leaf, frond or coral.
  function batch(){
    const pos=[],rgb=[]
    function face(a,b,c,ca,cb=ca,cc=ca){
      pos.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
      rgb.push(ca.r,ca.g,ca.b,cb.r,cb.g,cb.b,cc.r,cc.g,cc.b)
    }
    function quad(a,b,c,d,ca,cb=ca,cc=ca,cd=ca){
      face(a,b,c,ca,cb,cc);face(a,c,d,ca,cc,cd)
    }
    function flush(mat,cast=true,receive=true) {
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
      g.computeVertexNormals()
      const m=addMesh(g,mat,cast,receive)
      pos.length=rgb.length=0
      return m
    }
    return {face,quad,flush}
  }
  const crag=batch(),leaf=batch(),grit=batch(),ao=batch()
  const solids=[0,1,2,3].map(d=>new T.IcosahedronGeometry(1,d))
  const earth=[0x6f6556,0x806854,0x8c7965,0x6e6759,0x898373,0x665342,0x57534d]
  const ash=[0xd4b992,0xddb78a,0xeccba1,0x946846,0xb38b65,0xa98156,0xe4c89e,0x998467]
  const tide=[0x30756c,0x377a7b,0x67988c,0x62a693,0x70af9e,0x246e6f]
  // Smooth darkening of the sand directly under bigger scenery.
  function shade(x,z,rx,rz){
    const y=height(x,z)
    const core=V(x,y+.0011,z)
    let last
    for(let i=0;i<=10;i++){
      const a=i/10*TAU, sx=x+cos(a)*rx,sz=z+sin(a)*rz
      const next=V(sx,height(sx,sz)+.001,sz)
      if(last)ao.face(core,last,next,C(0xffffff),C(0),C(0))
      last=next
    }
  }
  function rock(x,z,w,h,d,pig,ang=range(-PI,PI),Y=height(x,z),level=w>.38?3:w>.075?2:w>.012?1:0){
    const g=solids[level].attributes.position
    const base=typeof pig==='number'?C(pig):pig
    const fac=w<.028?grit:crag
    const phase=range(0,6.28), u=cos(ang), v=sin(ang),cliff=w>.36
    const skew=range(-.17,.17)
    const exp=cliff?.67:range(.77,1.08)
    const f=a=>Math.sign(a)*abs(a)**exp
    for(let j=0;j<g.count;j+=3){
      const ps=[],sh=[]
      for(let k=0;k<3;k++){
        const a=g.getX(j+k),b=g.getY(j+k),c=g.getZ(j+k)
        const r=1+(.106*sin(6.7*a+4.1*c+phase)+.055*cos(b*7.7+phase)*sin(a*11.))*(cliff?1.27:.66)
        const ax=w*(f(a)+skew*b),az=d*f(c)
        const tx=x+r*(u*ax-v*az),tz=z+r*(v*ax+u*az)
        const top=Y+h*(f(b)*r+.06+.065*a)
        ps.push(V(tx,top,tz))
        const luminance=.58+.5*smooth(-.2,.88,b)+.16*sin(b*6.2+phase)
        const rgb=base.clone().multiplyScalar(luminance)
        if(cliff&&b>.69)rgb.lerp(C(0x426129),smooth(.7,.97,b)*.72)
        sh.push(rgb)
      }
      fac.face(ps[0],ps[1],ps[2],sh[0],sh[1],sh[2])
    }
    if(w>.019&&w<.8)shade(x,z,w*1.52,d*1.54)
  }
  const green=[0xa0bd53,0x789f48,0xb2c76a,0x8fb742,0x5a9549]
  const blue=[0x328c6a,0x48a478,0x67b07b,0x52af80]
  const ochre=[0xddb449,0xe3c96e,0x98b34f,0xb0c665]
  const reef=[0x279483,0x59ddbd,0x85e2a1,0x22937a]
  function grass(x,z,s,count,palette=green,y=height(x,z),slim=.072){
    const underwater=x<0
    const a=underwater?C(0x073f46):C(0x183a19)
    for(let j=0;j<count;j++){
      const theta=j*2.39996+range(-.21,.21)
      const dx=cos(theta), dz=sin(theta)
      const tip=C(pick(palette))
      const A=range(.22,1.)
      const L=s*A,H=s*range(.75,1.24)*(1.02-.54*A)
      const W=s*slim*range(.42,1.08)
      const root=V(x+dx*s*.05,y-.012,z+dz*s*.05)
      let last=[root,root,root], prev=a
      const sections=s>.18?5:3
      for(let i=1;i<=sections;i++){
        const t=i/sections,w=W*(sin(PI*t)**.62)
        const length=L*t*(.46+.54*t)
        const stem=H*t*(1.9-t*(.64+.47*A))
        const base=root.clone().add(V(dx*length,stem,dz*length))
        const curr=[base.clone().add(V(-dz*w,0,dx*w)),base.clone().add(V(0,w*.53,0)),base.clone().add(V(dz*w,0,-dx*w))]
        const col=mixC(a,tip,t**.77)
        leaf.quad(last[0],last[1],curr[1],curr[0],prev,prev,col,col)
        leaf.quad(last[1],last[2],curr[2],curr[1],prev,prev,col,col)
        last=curr;prev=col
      }
    }
    if(s>.05)shade(x,z,s*.57,s*.57)
  }
  function palm(x,z,H,seedAngle){
    const p0=V(x,height(x,z)-.08,z)
    const dir=V(cos(seedAngle),0,sin(seedAngle))
    let pt=p0,prev
    const spin=range(0,PI),steps=23
    for(let j=0;j<=steps;j++){
      const t=j/steps
      pt=p0.clone().addScaledVector(dir,H*(.24*t+.13*sin(PI*t)))
      pt.y+=H*t
      const r=H*(.016+.013*(1.-t)+.01*(1.-t)**4)
      const curr=Array.from({length:7},(_,k)=>{
        const radial=k/7*TAU+spin
        return pt.clone().add(V(cos(radial)*r,0,sin(radial)*r))
      })
      const bark=C(pick([0x826447,0x927c54,0x76513e,0x746347]))
      if(prev)for(let k=0;k<7;k++){
        const b=(k+1)%7, foot=bark.clone().multiplyScalar(.56)
        crag.quad(prev[k],prev[b],curr[b],curr[k],foot,foot,bark,bark)
      }
      prev=curr
    }
    for(let j=0;j<14;j++){
      const a=j*2.39996+spin,dx=cos(a),dz=sin(a)
      const ring=j/14
      const L=H*range(.35,.52)*(1.-.41*ring)
      const leafRoot=C(0x245535),leafTip=C(pick(green))
      const axis=t=>{
        const length=L*t
        const rise=L*t*(.56+1.23*ring-t*(1.15-.37*ring))
        return pt.clone().add(V(dx*length,rise,dz*length))
      }
      let line=pt
      for(let k=1;k<=15;k++){
        const t=k/15,next=axis(t),offset=V(-dz*.011*L,0,dx*.011*L)
        const width=L*(.055+.132*(sin(t*PI)**.63))
        const col=mixC(leafRoot,leafTip,.16+.84*t)
        leaf.quad(line.clone().sub(offset),line.clone().add(offset),next.clone().add(offset),next.clone().sub(offset),col)
        for(const side of [-1,1]){
          const wing=V(-dz*side,-.66,dx*side).multiplyScalar(width*range(.71,1.21))
          const tip=axis(t+.155-.11*t).add(wing)
          const sh=col.clone().multiplyScalar(range(.65,1.13))
          leaf.face(line,next,tip,sh,col,sh)
          leaf.face(line,tip,tip.clone().addScaledVector(V(-dx,-.02,-dz),L*.035),sh,col,sh)
        }
        line=next
      }
    }
  }
  // Cliff ridges and offshore islands in increasingly hazy layers.
  for(const [x,z,width,H,depth] of [[-5.8,-10.7,3.8,2.1,2.65],[-10.4,-5.7,1.39,.88,1.55],
    [-10.2,3.2,1.55,1.12,2.2],[1.3,-13.7,5.1,2.44,2.88],[6.3,-6.7,3.34,2.7,2.8],
    [6.8,1.5,2.1,2.19,3.6],[4.5,9.3,4.4,2.54,2.33],[-5.7,11.3,3.2,1.79,1.82]]){
    for(let i=0;i<6;i++){
      const ang=i/6*TAU,X=x+cos(ang)*width*.59,Z=z+sin(ang)*depth*.68
      const base=max(0,height(X,Z))
      const h=H*range(.49,1.02)
      rock(X,Z,width*range(.22,.62),h,depth*range(.28,.65),pick([0x425546,0x515e55,0x676851,0x405759]),ang,base-.17,2)
      if(i%2===0)grass(X,Z,h*.25,8,blue,base+h*.72)
    }
  }
  for(const [x,z,w,h] of [[2.55,-2.36,.74,.64],[1.84,-2.8,.72,.69],[1.47,-2.31,.62,.48],
    [.65,-3.04,.67,.29],[-.35,-4.06,.68,.53],[-1.88,-3.64,.63,.4],[-1.46,-3.91,.73,.32],
    [-2.5,-4.48,.85,.67],[-3.72,-2.3,.57,.45],[3.18,.2,.81,.41],[2.12,3.04,.64,.59],
    [.57,3.21,.82,.41],[-.2,3.7,.67,.26],[-2.2,4.42,.97,.74],[-1.3,2.7,.36,.25],[-3.13,2.09,.7,.52]]){
    const base=max(-.095,height(x,z))
    rock(x,z,w*.83,h*.85+max(0,base-height(x,z)),w*.81,0x6a6b55,0,height(x,z),2)
    for(let i=0;i<4;i++){
      const ang=range(0,TAU)
      const u=x+w*.61*cos(ang),v=z+w*.55*sin(ang)
      const depth=max(0,base-height(u,v))
      rock(u,v,w*range(.39,.92),h*range(.48,1.18)+depth*.64,w*range(.4,.68),pick(earth),ang,base-depth*.58)
    }
    if(x>-.7)grass(x,z,w*.63,15,pick([blue,green]),base+h*.49)
    if(z<0){
      for(let j=0;j<4;j++){
        const sx=x+w*range(-.39,.39),sy=base+h*range(.36,.63),sz=z+w*range(-.24,.31)
        rock(sx,sz,.43*w,.53*h,.46*w,pick([0x526132,0x3e5a36,0x647944]),0,sy-.14*h,1)
        grass(sx,sz,w*range(.31,.53),10,pick([green,blue]),sy+.13*h,.13)
      }
    }
  }
  for(const [x,z,h,a] of [[1.93,-3.26,1.33,2.36],[1.47,-3.44,1.83,3.66],[.82,-3.85,1.22,2.93],
    [3.15,-1.27,1.67,4.27],[3.97,1.64,1.85,.76],[1.44,3.4,1.41,.7],[1.69,3.13,.91,-1.45],
    [-.3,-5.1,1.17,3.37],[-1.88,-3.6,.64,3.7],[-2.2,-4.05,.77,5.1],[-1.75,-4.,.91,.73],[.82,-2.62,.86,3.9]])palm(x,z,h,a)
  for(const side of [-1,1])for(let i=0;i<40;i++){
    const x=range(.38,3.54),z=side*range(1.76,3.35)
    const s=range(.07,.34)
    grass(x,z,s,Math.round(range(5,11)),pick([green,ochre,blue]))
  }
  // Local tide pools, wet stones and transparent-rimmed foreshore.
  for(const [x,z,r] of [[-2.22,-1.16,.19],[-1.77,-1.22,.25],[-1.68,-1.12,.15],[-1.31,-1.4,.15],
    [-1.17,-1.14,.087],[-.77,-1.36,.18],[-.618,-1.16,.125],[-.46,-1.24,.099],[-.24,-1.14,.057],
    [.04,-1.31,.085],[.35,-1.49,.12],[.72,-1.27,.14],[.94,-1.18,.09],[1.54,-1.26,.19],[1.66,-1.19,.08],
    [1.32,1.36,.18],[.79,1.3,.089],[.34,1.18,.05],[-.34,1.16,.077],[-.9,1.23,.14],[-1.66,1.2,.12]]){
    rock(x,z,r,r*range(.62,1.12),r*.69,pick(earth))
    for(let i=0;i<10;i++){
      const a=range(0,TAU),X=x+cos(a)*r*1.29,Z=z+sin(a)*r*1.09
      const size=r*range(.14,.43)
      rock(X,Z,size,size*range(.36,.79),size*.87,pick(x<-.58?tide:earth))
    }
    if(x<-.36||x>.31){
      grass(x-r*.87,z-.03,r*range(.88,1.43),14,x<0?reef:green)
      grass(x-r*.21,z-r,r*range(.69,1.65),13,x<0?reef:ochre,height(x,z),.033)
    }
  }
  for(let j=0;j<410;j++){
    const x=range(-1.92,1.79),z=range(.4,1.37)*(rng()>.5?1:-1)
    const r=.002+rng()**4*.027
    rock(x,z,r,r*range(.21,.6),r*range(.46,1.07),pick(x<-.25?tide:ash))
  }
  for(let j=0;j<460;j++){
    const x=range(-1.88,1.57),z=range(-.72,.72),r=range(.0006,.0048)
    rock(x,z,r,r*.39,r*.79,pick(x<-.45?tide:ash))
  }
  // Thick islands of blades and broad leaves frame the playable strip.
  for(const [x,z,r] of [[-.85,-1.34,.14],[-1.54,-1.39,.26],[-.44,-1.23,.184],
    [.23,-1.47,.24],[.57,-1.42,.19],[.94,-1.54,.33],[1.76,-1.38,.22],
    [1.32,1.37,.19],[.77,1.47,.26]]){
    for(let i=0;i<4;i++){
      const X=x+range(-1.1,1.1)*r,Z=z+range(-.38,.38)*r
      grass(X,Z,r*range(.62,1.32),10,x<0?reef:pick([blue,green,ochre]),height(X,Z),range(.029,.115))
    }
  }
  // Scallops, radial ridges, small rounded sea stars.
  for(const [x,z,r] of [[.28,.53,.069],[.448,.736,.043],[.2,-.68,.056],[-.31,-.42,.053],[1.22,.71,.042],
    [-.87,.56,.05],[-1.46,-.57,.061],[.91,-.48,.052],[-.106,.601,.038]]){
    const ang=range(0,TAU),warm=C(0xc06946),ivory=C(0xfde5b7)
    const center=V(x,height(x,z)+.002,z)
    const fan=(j,f)=>{
      const a=ang+(j/26-.5)*1.95
      const u=x+f*r*cos(a),v=z+f*r*sin(a)
      return V(u,height(u,v)+.002+r*f*(.09+.13*sin(j/26*PI)+(j%2)*.037+.23*(1.-f)),v)
    }
    for(let j=0;j<26;j++){
      let last=center,lastB=center
      for(let i=1;i<=4;i++){
        const p=fan(j,i/4),q=fan(j+1,i/4)
        const a=mixC(warm,ivory,i===4?.96:j%2?.62:.35)
        grit.quad(last,lastB,q,p,a)
        last=p;lastB=q
      }
    }
    shade(x+r*.51*cos(ang),z+r*.51*sin(ang),r*.77,r*.77)
  }
  for(const [x,z,r] of [[-.58,.52,.064],[-1.48,-.62,.08],[.38,-.72,.043],[-.067,-.64,.055]]){
    const a=range(0,TAU)
    const core=V(x,height(x,z)+r*.19,z)
    let last=null
    for(let i=0;i<=50;i++){
      const s=a+i/50*TAU
      const len=r*(.19+.81*(.5+.5*cos(s*5.-a))**3)
      const u=x+cos(s)*len,v=z+sin(s)*len
      const p=V(u,height(u,v)+.003,v)
      if(last)grit.face(last,p,core,C(0xe98e56),C(0xd76c44),C(0xf7a867))
      last=p
    }
    shade(x,z,r*.73,r*.73)
  }
  const stone=terrainMaterial('dnai-rocks-3',`
    vec2 p=shorePt.xz+shorePt.y*vec2(.73,.41);
    float stripes=sin(shorePt.y*100.+shorePt.x*15.+grain(p*24.)*2.);
    float colorMix=.74+.33*stain(p*9.2)+.18*grain(p*167.)+.075*stripes+.14*(n(p*517.)-.5);
    float tide=1.-smoothstep(-.01,.094,shorePt.y+.016*grain(p*17.));
    diffuseColor.rgb*=colorMix*(1.-.32*tide);
    if(shorePt.y<0.) {
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.168,.132),.64*smoothstep(-.005,.27,-shorePt.y));
      diffuseColor.rgb+=vec3(.15,.26,.23)*caustic(shorePt.xz);
    }
  `,{side:T.DoubleSide,vertexColors:true})
  const reed=terrainMaterial('dnai-plants-2',`
    diffuseColor.rgb*=.93+.18*n(shorePt.xz*123.);
    if(shorePt.y<0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.021,.235,.193),.57);
  `,{side:T.DoubleSide,vertexColors:true})
  crag.flush(stone)
  leaf.flush(reed)
  grit.flush(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),false,true)
  const contactMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 color;
      varying float aoWeight;
      void main(){aoWeight=color.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying float aoWeight;
      void main(){gl_FragColor=vec4(.02,.025,.02,.69*aoWeight*aoWeight);}
    `
  })
  contactMat.forceSinglePass=true
  ao.flush(contactMat,false,false).renderOrder=1
  solids.forEach(m=>m.dispose())
  return {
    update(t,pos,points){
      if(Number.isFinite(t))time.value=t
      if(pos)center.value.copy(pos)
      useSamples.value=points?.length===12?1:0
      if(useSamples.value)for(let i=0;i<12;i++)samples.value[i].copy(points[i])
    },
    dispose(){
      group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
      sun.shadow.dispose()
      seaNoise.dispose()
      scene.remove(group)
    }
  }
}
