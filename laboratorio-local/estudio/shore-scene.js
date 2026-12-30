// The land and water datums coincide exactly with the idealised physics.
// The peripheral plants, sediment layers and moving glints are scenery only.
export function environment(T,scene) {
  const half = 1.05, bed = -.46, slope = .16, clock = {value:0}
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, Y = x => slope*x
  let seed=8311
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const mix=(a,b)=>a+(b-a)*rand()
  const color=v=>new T.Color(v)
  const root=new T.Group()
  root.name="Orilla"
  scene.add(root)
  scene.background=color(0x071919)
  function mesh(geo,material,casts=false,receives=true) {
    const obj=new T.Mesh(geo,material)
    obj.castShadow=casts
    obj.receiveShadow=receives
    root.add(obj)
    return obj
  }
  const sky=new T.HemisphereLight(0xe4f6ff,0xa5aaa0,1.37)
  const sun=new T.DirectionalLight(0xffefd7,2.38)
  sun.position.set(-2.2,4.2,1.85)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-2.45,right:2.45,bottom:-2.4,top:2.4,near:1.6,far:8.5})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1024,1024)
  sun.shadow.bias=-.00032
  sun.shadow.normalBias=.0025
  const rim=new T.DirectionalLight(0x99ecda,.82)
  rim.position.set(1,1,-2)
  root.add(sun,sky,rim)
  const noise=`
    varying vec3 shorePosition;
    uniform float shoreTime;
    float shoreHash(vec2 p){
      vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
      a+=dot(a,a.yzx+19.19);
      return fract((a.x+a.y)*a.z);
    }
    float grain(vec2 p){
      vec2 f=fract(p), i=floor(p);
      f=f*f*(3.-2.*f);
      return mix(mix(shoreHash(i),shoreHash(i+vec2(1.,0.)),f.x),
                 mix(shoreHash(i+vec2(0.,1.)),shoreHash(i+vec2(1.)),f.x),f.y);
    }
    float stain(vec2 p){
      return .56*grain(p)+.28*grain(2.12*p+3.4)+.16*grain(4.76*p);
    }
    float lace(vec2 p, float t) {
      // Interference of moving refracted wave ridges on the sea floor.
      p+=.56*sin(p.yx*1.12+t)+.24*sin(2.2*p.xy-t*.67);
      float a=sin(p.x+.7*t)+.64*cos(1.58*p.y-.53*t);
      float b=cos(.82*p.x+1.58*p.y-.79*t)+.7*sin(p.y+t);
      vec2 waves=abs(vec2(a,b));
      return pow(max(0.,1.-min(waves.x,waves.y)),6.);
    }
  `
  // Use Lambert's own shadow and colour-space transforms for the projected textures.
  function sediment(key,body) {
    const mat=new T.MeshLambertMaterial({side:T.DoubleSide})
    mat.customProgramCacheKey=()=>key
    mat.onBeforeCompile=s=>{
      s.uniforms.shoreTime=clock
      s.vertexShader='varying vec3 shorePosition;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshorePosition=position;')
      s.fragmentShader=noise+s.fragmentShader.replace('#include <map_fragment>',body)
    }
    return mat
  }
  function geometry(p) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.computeVertexNormals()
    return g
  }
  const panel=(a,b,c,d)=>[...a,...b,...c,...a,...c,...d]
  const corners=[[-2,-half],[-2,half],[2,half],[2,-half]]
  const land=corners.map(([x,z])=>[x,Y(x),z])
  const base=corners.map(([x,z])=>[x,bed,z])
  mesh(geometry(panel(...land)),sediment('dna:beach',`
    vec2 p=shorePosition.xz;
    float soft=stain(p*3.3+2.), dapple=grain(p*24.);
    float x=p.x+(soft-.5)*.11+.018*sin(19.*p.y);
    float grains=shoreHash(floor(p*480.));
    float bedform=sin(59.*p.x+4.*sin(4.6*p.y)+soft*9.);
    float sandy=.83+.17*soft+.06*dapple+.12*(grains-.5)+.07*(grain(p*130.)-.5)+.028*bedform;
    vec3 dry=mix(vec3(.64,.386,.168),vec3(.98,.776,.44),.2+.65*soft);
    vec3 wet=mix(vec3(.4,.26,.133),vec3(.73,.516,.289),soft);
    vec3 sand=mix(wet,dry,smoothstep(.02,.24,x))*sandy;
    // The shallow apron grades gradually into the deeper blue-green shelf.
    float shoal=smoothstep(-1.97,-.11,x+.22*(soft-.5));
    vec3 blue=mix(vec3(.011,.095,.135),vec3(.095,.465,.445),shoal);
    vec3 seabed=mix(blue,vec3(.50,.55,.346),smoothstep(-.44,0.,x));
    float lightnet=lace(p*13.8,.47*shoreTime);
    seabed*=.72+.35*soft+.10*bedform+.09*dapple+.06*(grains-.5);
    seabed+=lightnet*vec3(.105,.18,.13)*(.43+.62*soft);
    sand=mix(seabed,sand,smoothstep(-.02,.04,p.x));
    float coast=abs(p.x+.008*sin(12.*p.y+.8*shoreTime));
    sand+=vec3(.16,.18,.16)*(1.-smoothstep(.0,.018,coast));
    float edge=max(abs(p.y)/1.05,abs(p.x)/2.);
    diffuseColor.rgb=sand*(1.-.14*smoothstep(.70,1.05,edge));
  `))
  const walls=[]
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    walls.push(...panel(land[i],base[i],base[j],land[j]))
  }
  walls.push(...panel(...base.slice().reverse()))
  mesh(geometry(walls),sediment('dna:strata',`
    float x=shorePosition.x, y=shorePosition.y;
    vec2 p=vec2(shorePosition.x+shorePosition.z,y);
    float height=y+.46;
    float dep=.16*x-y;
    float streak=stain(p*vec2(2.6,18.));
    float speck=grain(p*124.);
    float fringe=.014*sin(9.*p.x)+.026*(streak-.5)+.012*sin(16.*p.x+7.*y);
    float band=dep+fringe;
    vec3 c=mix(vec3(.034,.079,.077),vec3(.149,.132,.095),.28+.57*streak);
    c=mix(c,vec3(.285,.179,.095),1.-smoothstep(.31,.35,band));
    c=mix(c,vec3(.456,.308,.162),1.-smoothstep(.177,.19,band+.022*sin(5.*p.x)));
    c=mix(c,vec3(.728,.48,.235),1.-smoothstep(.066,.075,band));
    c=mix(c,vec3(.88,.675,.40),1.-smoothstep(.014,.027,dep));
    c=mix(c,c*vec3(.21,.78,1.04)+vec3(.0,.058,.075),1.-smoothstep(-.86,.13,x));
    c*=.77+.22*streak+.16*speck+.13*(shoreHash(floor(p*355.))-.5);
    c*=.70+.30*smoothstep(.06,.68,height);
    c=mix(vec3(.018,.048,.045),c,smoothstep(.023,.026,height));
    diffuseColor.rgb=c;
  `))
  const shoreUniforms={shoreTime:clock}
  const top=new T.ShaderMaterial({
    uniforms:shoreUniforms,transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:`
      varying vec3 shorePosition;
      void main(){
        shorePosition=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:noise+`
      void main(){
        vec2 p=shorePosition.xz;
        float t=shoreTime*.65;
        float a=stain(p*vec2(6.,17.)+vec2(-t,.23*t));
        float w=sin(p.x*24.+p.y*4.+a*5.-3.*t);
        float glints=smoothstep(.82,.98,w)*smoothstep(.58,.8,a);
        float deep=smoothstep(.0,1.8,-p.x);
        float b=grain(p*vec2(52.,70.)-t);
        float edge=-p.x+.023*sin(p.y*9.+t)+.017*sin(17.*p.y-1.6*t)+.025*(a-.5);
        float width=.054+.023*sin(p.y*4.-1.4*t);
        float foam=(1.-smoothstep(.003,.026,abs(edge-width)))*smoothstep(.17,.61,b);
        foam+=.64*(1.-smoothstep(.004,.045,abs(edge)))*(.3+.70*b);
        foam+=.29*(1.-smoothstep(.002,.016,abs(edge-.153)))*smoothstep(.38,.75,a);
        float lip=1.-smoothstep(.0008,.008,min(1.05-abs(p.y),p.x+2.));
        float f=clamp(foam+.77*glints+.68*lip,0.,1.);
        vec3 col=mix(vec3(.055,.524,.479),vec3(.005,.237,.304),deep);
        col+=vec3(.135,.16,.17)*(a-.5);
        col=mix(col,vec3(.82,1.,.945),f);
        gl_FragColor=vec4(col,min(.90,.136+.077*deep+.085*a+.64*f));
        #include <colorspace_fragment>
      }
    `
  })
  top.forceSinglePass=true
  const surface=mesh(geometry(panel([-2,0,-half],[-2,0,half],[0,0,half],[0,0,-half])),top,false,false)
  surface.renderOrder=3
  const glass=geometry([
    ...panel([-2,0,-half],[-2,-.32,-half],[-2,-.32,half],[-2,0,half]),
    -2,0,half,-2,-.32,half,0,0,half, 0,0,-half,-2,-.32,-half,-2,0,-half
  ])
  const veil=mesh(glass,new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.46,color:0x168c93,side:T.DoubleSide}),false,false)
  veil.renderOrder=2
  // One merged mesh holds all the stones, shells and vegetation.
  const positions=[], pigments=[]
  function face(a,b,c,ca,cb=ca,cc=ca) {
    positions.push(...a,...b,...c)
    pigments.push(ca.r,ca.g,ca.b,cb.r,cb.g,cb.b,cc.r,cc.g,cc.b)
  }
  const rough=new T.IcosahedronGeometry(1,1),tiny=new T.IcosahedronGeometry(1,0)
  const at=(x,z)=>[x,Y(x),z]
  function rock(x,z,w,h,d,pig,angle=mix(-PI,PI)) {
    const geom=w>.044?rough:tiny
    const points=geom.getAttribute('position')
    const mat=color(pig)
    const phase=rand()*6.28, u=cos(angle),v=sin(angle)
    let tri=[],rgb=[]
    for(let i=0;i<points.count;i++){
      const a=points.getX(i),b=points.getY(i),c=points.getZ(i)
      const r=1+.101*sin(a*7+b*1.3+phase)*cos(c*5+phase)
      const px=x+r*(u*a*w-v*c*d),pz=z+r*(v*a*w+u*c*d)
      tri.push([px,Y(px)+h*(r*b+.12),pz])
      rgb.push(mat.clone().multiplyScalar(.69+.38*b+.09*r))
      if(tri.length===3){face(...tri,...rgb);tri=[];rgb=[]}
    }
  }
  const dune=[0xafa181,0xc0ad89,0xe5c496,0xb87c55,0xd1ad7c,0x92745d,0x6a7266]
  const tide=[0x426e69,0x568b80,0x517773,0x8cad99,0x34565d]
  const pick=a=>a[Math.floor(rand()*a.length)]
  for(let [x,z,r] of [[1.66,-.81,.197],[1.82,-.7,.104],[1.43,-.89,.115],
      [1.73,.80,.128],[1.49,.88,.067],[.54,-.84,.103],[.72,-.83,.058],
      [-1.66,-.81,.15],[-1.42,-.9,.113],[-1.73,.79,.142],[-.65,-.84,.066],[-.98,.83,.082]]) {
    rock(x,z,r,r*mix(.44,.9),r*.78,x>0?0x878376:0x366965)
    for(let j=0;j<7;j++){
      const a=mix(0,2*PI),h=mix(.014,.05),u=x+r*1.12*cos(a),v=z+r*sin(a)
      if(Math.abs(v)<.99)rock(u,v,h,h*.49,h*.7,pick(x>0?dune:tide))
    }
  }
  for(let j=0;j<340;j++){
    const x=mix(-1.94,1.94), z=mix(.58,1.02)*(rand()<.5?1:-1)
    const r=.002+rand()**3*.021
    rock(x,z,r,r*.44,r*.72,pick(x<0?tide:dune))
  }
  function rosette(x,z,H,n,kind) {
    const wets=kind===1
    const palette=kind===2?[0xe4c376,0xcfab66,0xacc266]:wets?[0x4ab79d,0x74d9b7,0x4e958f]:[0x97be65,0xbed97a,0x78b67a,0x76ad64]
    const rootColor=color(wets?0x095552:0x24533e)
    for(let i=0;i<n;i++){
      const a=i*2.39996+rand()*.45,dx=cos(a),dz=sin(a)
      const reach=H*mix(.24,.84), h=H*(1.15-.65*(reach/H))*mix(.69,1.3)
      const W=H*(kind===2?.042:wets?.063:.098)*mix(.6,1.25)
      const tip=color(pick(palette))
      let row,last
      for(let j=0;j<=6;j++){
        const f=j/6, width=W*(sin(PI*f)**.74+.03)
        const l=reach*(.15*f+.85*f*f)
        const cx=x+l*dx,cz=z+l*dz
        const rise=h*(1.34*f-.34*f**3)
        const stem=Y(x)+rise-.003
        const next=rootColor.clone().lerp(tip,f**.8)
        const strip=[ [cx-width*dz,stem,cz+width*dx],[cx,stem+width*.47,cz],[cx+width*dz,stem,cz-width*dx] ]
        if(row){
          for(let k=0;k<2;k++){
            const light=k?.88:1
            const c=next.clone().multiplyScalar(light),p=last.clone().multiplyScalar(light)
            face(row[k],row[k+1],strip[k],p,p,c)
            face(strip[k],row[k+1],strip[k+1],c,p,c)
          }
        }
        row=strip
        last=next
      }
    }
  }
  for(const [x,z,r,k] of [[1.47,-.77,.25,0],[1.82,-.84,.22,2],[1.28,-.89,.15,0],
    [1.78,.74,.15,0],[1.57,.82,.11,2],[1.89,.89,.075,0],[.87,-.84,.149,2],
    [.36,-.87,.11,0],[-1.78,-.77,.215,1],[-1.32,-.83,.14,1],[-.79,-.85,.087,1],
    [-1.57,.85,.153,1],[-.83,.89,.116,1]]) {
    rosette(x,z,r,14,k)
    for(let j=0;j<3;j++)rosette(x+mix(-.071,.071),z+mix(-.048,.048),r*mix(.26,.65),7,k)
  }
  // Scallops, radial ridges and a pale outer lip.
  for(const [x,z,r] of [[.28,.8,.084],[.448,.736,.043],[.2,-.78,.056],[-.31,-.85,.073],[1.22,.84,.042]]){
    const ang=mix(0,6.28),warm=color(0xca7454),ivory=color(0xfde5b7)
    const center=[x,Y(x)+.002,z]
    const fan=(j,f)=>{
      const a=ang+(j/22-.5)*1.95
      const u=x+f*r*cos(a),v=z+f*r*sin(a)
      return [u,Y(u)+.002+r*f*(.09+.13*sin(j/22*PI)+(j%2)*.037),v]
    }
    for(let j=0;j<22;j++){
      const ca=warm.clone().lerp(ivory,j%2?.68:.34)
      face(center,fan(j,1),fan(j+1,1),ca,ivory,ca)
    }
  }
  rough.dispose()
  tiny.dispose()
  const details=geometry(positions)
  details.setAttribute('color',new T.Float32BufferAttribute(pigments,3))
  mesh(details,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),true)
  // Soft studio contact shadow beneath the cutaway.
  const skirt=new T.PlaneGeometry(5.5,3.55)
  skirt.rotateX(-PI/2)
  const contact=mesh(skirt,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 uvPoint;
      void main(){
        uvPoint=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 uvPoint;
      void main(){
        vec2 d=max(abs(uvPoint)-vec2(1.81,.87),0.);
        float ao=1.-smoothstep(.0,.73,length(d));
        gl_FragColor=vec4(.001,.006,.005,.72*ao);
        #include <colorspace_fragment>
      }
    `
  }),false,false)
  contact.position.set(.03,bed-.015,-.04)
  return function(t){if(Number.isFinite(t))clock.value=t}
}
