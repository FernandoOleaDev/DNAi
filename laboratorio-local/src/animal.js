// Capa visual del piloto. Solo las esferas tienen geometría de colisión.
// Cada módulo conserva el eje que une sus dos centros de contacto.
export function animal(T, scene) {
  const root = new T.Group()
  root.name = 'DNAi · Organismo'
  scene.add(root)
  const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
  const n=6, {PI,sin,cos,abs,pow,exp,max,min} = Math
  const many = (k,f=()=>V())=>Array.from({length:k},(_,i)=>f(i))
  const centers = many(n), sides=many(n), axes=many(n), up=many(n), points=many(n*2)
  const base = many(n), M = new T.Matrix3(), axisMat = new T.Matrix4(), rhs=V(), temp=V(), tmp=V()
  const pulse={value:0}, time={value:0}
  const colors = new Map()
  function linear(hex) {
    if(!colors.has(hex)) colors.set(hex, new T.Color(hex))
    return colors.get(hex)
  }
  // Las piezas pequeñas comparten cada una de las seis mallas de la coraza.
  function sculpt(index) {
    let seed=3819+index
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const p=[],tint=[],surface=[],indices=[]
    function grid(nx,ny,f,reverse=false){
      const offset=p.length/3,step=nx+1
      for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++) {
        const [x,y,z,hex,role=0,u=0,v=0,w=0]=f(i/nx,j/ny)
        p.push(x,y,z)
        const c=linear(hex)
        tint.push(c.r,c.g,c.b)
        surface.push(role,u,v,w)
        if(j&&i) {
          const d=offset+j*step+i,c=d-1,b=d-step,a=b-1
          if(reverse)indices.push(a,c,b,b,c,d)
          else indices.push(a,b,c,b,d,c)
        }
      }
    }
    function pearl(c,rx,ry,rz,color,role=2,quality=8) {
      grid(quality*2,quality,(u,v)=>{
        const a=u*2*PI,b=(v-.5)*PI,cb=cos(b)
        return [c[0]+rx*cb*cos(a),c[1]+ry*sin(b),c[2]+rz*cb*sin(a),color,role,u,v]
      },true)
    }
    const a=V(),b=V(),d=V(),v1=V(),v2=V(),z=V(0,0,1),y=V(0,1,0)
    function filament(f,radius,color,role=2,steps=14,edges=5) {
      grid(edges,steps,(i,u)=>{
        const pt=f(u)
        a.fromArray(f(max(0,u-.001)));b.fromArray(f(min(1,u+.001)))
        d.subVectors(b,a).normalize()
        v1.crossVectors(d,abs(d.z)<.96?z:y).normalize()
        v2.crossVectors(d,v1)
        const r=radius*(.07+.93*(1-u*u)),ang=2*PI*i
        a.fromArray(pt).addScaledVector(v1,cos(ang)*r).addScaledVector(v2,sin(ang)*r*.58)
        return [a.x,a.y,a.z,color,role,u,i,index]
      })
    }
    const head=index===5,tail=index===0
    // Secciones transversales en coordenadas materiales. El eje +X apunta al alimento.
    // Los labios de nácar se pliegan hacia atrás y se solapan sobre el siguiente anillo.
    function arch(u,v) {
      const ph=v*1.78,side=sin(ph),l=abs(v),omega=max(0,l-.30)*3.02
      const wave=sin(9.7*l+u*1.4), stria=sin(32*l-2*u+.4*index)
      const round=(head ? .50*u**6 : 0)+(tail ? .57*(1-u)**3.6 : 0)
      const width=(1-round)*(1.09-.13*u+.106*sin(PI*u))
      const elong=head ? 1.03 : 1
      const x=elong*(u*2.70-1.48)-(.15+.38*(1-u))*l*l+(1-u)*(.065*wave+.025*stria)
          +(tail?.72*(1-u)**2*l*l:0)-(head?.47*u**4*l*l:0)
          +.13*sin(PI*u)*l**2+.064*sin(4*PI*u)*l**3
      const y=.14+(1.01+.15*sin(PI*u))*(cos(omega)+.24*exp(-v*v*28)+.065*exp(-pow((l-.52)*7,2)))
           +.046*wave+.019*stria+.11*(1-u)**5-.05*l-.33*u**5-.57*round+.20*l**4*cos(2*PI*u)
      const z=side*width+.021*stria*v**3+.021*sin(10*u+index*.8)*v**3
      return [x,y,z]
    }
    grid(32,64,(u,v)=>{
      const h=2*v-1, point=arch(u,h)
      return [...point,0xffffff,1,u,h,index]
    },true)
    for(const j of [0,1]){
      grid(64,5,(i,k)=>{
        const h=2*i-1,[x,y,z]=arch(j,h)
        const tip=(j&&head)||(!j&&tail)
        const yb=tip ? -.67*k : -.22*k
        return [x+(j?-1:1)*k*(tip?.49:.34),y*(1-k*.67)+yb,z*(1-k*.23),0x0d414b,3,j,k,h]
      },!!j)
    }
    for(const sign of [-1,1]){
      grid(32,5,(u,k)=>{
        const [x,y,z]=arch(u,sign)
        return [x*(1-k*.17),y-.086*sin(PI*k)+.04*k,z*(1-.18*k),0x153941,3,u,k,index]
      },sign<0)
    }
    // Línea ventral que une los apoyos. La capa exterior se adapta al radio real.
    grid(28,36,(u,v)=>{
      const a=2*PI*v,b=(u-.5)*PI,profile=pow(max(0,cos(b)),.66)
      return [1.15*sin(b),.10+sin(a)*.84*profile,cos(a)*.94*profile,0x186773,3,u,v,index]
    })
    for(const sign of [-1,1]){
      // Espinas sensoriales estilizadas. Sin colisiones ni actuación.
      for(let k=0;k<14;k++){
        const v=sign*(.495+.485*k/13)
        const [x0,y0,z0]=arch(.04,v)
        const len=(tail?.84:.28)*(.45+.55*random())*(.45+abs(v)*.75)
        filament(u=>[
          x0-len*u,
          y0+.045+len*(.48*u+.052*sin(PI*u)),
          z0+v*len*(.26*u+.17*sin(PI*u*.55))
        ],k%4===0?.016:.009,k%4===0?0xffdda1:0x70eddb,4,8,4)
      }
      // Dos hiladas irregulares de fotóforos sobre la placa.
      for(let k=0;k<8;k++){
        const v=sign*(.45+.43*k/7)
        const pos=arch(.16+.035*sin(PI*k/7),v)
        pos[1]+=.012;pos[2]+=sign*.016
        const r=.04+random()*.043
        pearl(pos,r,r*.75,r*.46,k===6?0xffad43:0x98ffed,2,4)
      }
      for(let j=0;j<4;j++){
        const f=.28+.111*j
        const v=sign*(.67+.1*sin(PI*f))
        const p=arch(f,v);p[2]+=sign*.012
        const rr=j===1?.108:j===0?.077:.047
        pearl(p,rr*1.32,rr*.71,rr*.44,j<2?0xff9949:0x80e5eb,2,7)
      }
      if(head) {
        const s=arch(.708,.482*sign)
        // Ocelos de pigmento y lente oscura, sin sensores añadidos al controlador.
        const center=[s[0]+.12,s[1]+.048,s[2]-.038*sign]
        pearl(center,.34,.29,.17,0x062730,5,12)
        pearl([center[0]+.08,center[1]+.036,center[2]+.04*sign],.267,.257,.153,0xeca642,5,12)
        pearl([center[0]+.111,center[1]+.082,center[2]+.066*sign],.246,.238,.139,0x081923,6,14)
        pearl([center[0]+.238,center[1]+.245,center[2]+.14*sign],.04,.04,.019,0xf5ffff,2,5)
        for(let k=0;k<3;k++){
          const [sx,sy,sz]=arch(.78,sign*(.25+.06*k))
          const len=1.20-.16*k
          const c=u=>[sx+len*u,sy+.04+.61*sin(PI*u*.96)-.06*u,sz+sign*u*(.13+.14*k+.09*sin(u*PI))]
          filament(c,.030-k*.003,k===0?0xf9b55d:0x66cab4,4,22,6)
          pearl(c(1),.027,.034,.015,0xffd58f,2,4)
        }
      }
    }
    // Eje dorsal interrumpido e inserciones opalescentes.
    for(let k=0;k<3;k++) {
      const pos=arch(.25+.16*k,0)
      pearl(pos,.127,.097,.038,k===0?0xff882f:0x93fadd,2,6)
    }
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geom.setAttribute('color',new T.Float32BufferAttribute(tint,3))
    geom.setAttribute('tissue',new T.Float32BufferAttribute(surface,4))
    geom.setIndex(indices);geom.computeVertexNormals();geom.computeBoundingSphere()
    return geom
  }
  // El relieve fino y la pigmentación nacen en las coordenadas del segmento.
  // El shader de Three conserva las luces y sombras de la costa.
  function enamel(sel,translucent=false) {
    const mat=new T.MeshStandardMaterial({
      color:0xffffff,metalness:.18,roughness:.31,vertexColors:true,
      transparent:translucent,depthWrite:!translucent,side:T.DoubleSide
    })
    mat.forceSinglePass=true
    mat.customProgramCacheKey=()=>translucent?'dnai-translucent-v1':'dnai-enamel-v1'
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{dnaMark:sel,dnaPulse:pulse,dnaTime:time})
      s.vertexShader='attribute vec4 tissue; varying vec4 pigment; varying vec3 tissuePt; uniform float dnaTime;\n'+s.vertexShader
      s.vertexShader=s.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed=position;
        pigment=tissue;
        tissuePt=position;
        if(tissue.x==4.0){
          transformed.y+=tissue.y*tissue.y*.040*sin(4.0*dnaTime+position.z*5.+tissue.w);
        }
        vec4 P=modelMatrix*vec4(transformed,1.);
        float dz=max(0.,.16*P.x+.0002-P.y);
        vec3 dy=vec3(modelMatrix[0].y,modelMatrix[1].y,modelMatrix[2].y);
        vec3 sq=vec3(dot(modelMatrix[0].xyz,modelMatrix[0].xyz),
          dot(modelMatrix[1].xyz,modelMatrix[1].xyz),dot(modelMatrix[2].xyz,modelMatrix[2].xyz));
        transformed+=dz*dy/max(vec3(.0000001),sq);
      `)
      s.fragmentShader=`
        varying vec4 pigment;
        varying vec3 tissuePt;
        uniform float dnaMark,dnaPulse,dnaTime;
        float gHash(vec2 q){
          vec3 a=fract(vec3(q.xyx)*vec3(.1433,.1245,.1122));
          a+=dot(a,a.yzx+17.71);
          return fract((a.x+a.y)*a.z);
        }
        float grain(vec2 q){
          vec2 b=floor(q),f=fract(q);
          f=f*f*(3.-2.*f);
          return mix(mix(gHash(b),gHash(b+vec2(1.,0.)),f.x),
                     mix(gHash(b+vec2(0.,1.)),gHash(b+vec2(1.)),f.x),f.y);
        }
        float thread(float q,float s){
          float width=clamp(fwidth(q),.001,.4);
          return 1.-smoothstep(s,s+width,abs(fract(q+.5)-.5));
        }
      `+s.fragmentShader
      const paint=translucent?`
        float fres=1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight=vec3(.02,.24,.31)+vec3(.04,.91,1.)*pow(fres,2.);
        float ridges=1.-smoothstep(.0,.034,pigment.y);
        outgoingLight+=vec3(.3,1.,.97)*ridges;
        diffuseColor.a=clamp(.068+.41*pow(fres,2.)+.26*ridges,0.,.73);
      `:`
        float fres=1.-abs(dot(normal,normalize(vViewPosition)));
        float glint=pow(fres,3.);
        vec3 N=normalize(inverseTransformDirection(normal,viewMatrix));
        vec3 R=normalize(inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix));
        float shimmer=smoothstep(.22,.62,R.y);
        if(pigment.x<5.5){
          outgoingLight += vec3(.10,.51,.51)*glint+.049*vec3(.24,.74,.96)*shimmer;
          outgoingLight += vec3(.14,.28,.32)*smoothstep(.79,.89,R.y)*.34;
        }else{
          outgoingLight+=vec3(.16,.3,.34)*pow(shimmer,4.)+vec3(.62,.95,1.)*pow(glint,2.);
        }
        if(abs(pigment.x-1.)<.1) {
          vec3 nacre=.5+.5*cos(vec3(2.,0.,5.)+N.y*2.+4.*fres+.6*abs(pigment.z));
          outgoingLight+=nacre*vec3(.085,.18,.26)*(glint+.16);
        }
      `
      s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 shellLum=vec3(0.);
        float dnaRough=.33;
        if(abs(pigment.x-1.)<.1) {
          float u=pigment.y, v=abs(pigment.z), id=pigment.w;
          vec2 st=vec2(u,v);
          float marbling=grain(st*6.+id*.55)*.56+grain(st*17.+id)*.28+grain(st*63.+id)*.16;
          float shift=.11*sin(v*9.)+.045*sin(v*18.-u*3.);
          float veins=thread(v*12.6+u*2.75*u+marbling*.43+.46*sin(9.*v+2.*u),.028);
          float detail=thread(v*30.6+u*4.75*u+marbling*.82+.91*sin(10.*v+3.*u),.015);
          float arbor=(.3+.7*marbling)*detail*(1.-u);
          float sheets=thread(u*6.+shift+marbling*.34,.02);
          float edge=1.-smoothstep(.0,.048,u);
          float welt=1.-smoothstep(.0,.048,1.-v);
          float ribs=.5+.5*sin(u*12.+sin(13.*v)+marbling*3.);
          float waist=1.-smoothstep(.00,.09,abs(u-.18-shift*.13));
          float stripe=1.-smoothstep(.0,.018,abs(u-.094-.035*sin(v*8.)));
          vec3 shell=mix(vec3(.003,.018,.036),vec3(.008,.146,.148),.55*marbling+.32*ribs+.14*cos(v*8.));
          shell=mix(shell,vec3(.007,.032,.105),smoothstep(.72,1.,u));
          shell*=.56+.73*marbling+.26*cos(v*29.);
          shell+=vec3(.025,.174,.165)*veins*(1.-u)*(.55+.55*cos(v*8.));
          shell+=vec3(.018,.035,.034)*sheets+vec3(.04,.087,.07)*arbor;
          shell+=vec3(.06,.27,.25)*waist;
          shell+=vec3(.65,.37,.13)*stripe;
          shell+=vec3(.55,.41,.19)*welt;
          shell+=vec3(.68,.51,.28)*edge;
          shell+=vec3(.10,.26,.23)*(1.-smoothstep(.025,.108,v));
          shell+=vec3(.71,.29,.071)*(1.-smoothstep(.0,.02,abs(v-.205+.19*u))) * (1.-u);
          vec2 q=vec2(u*19.,v*48.)+vec2(.34,1.3)*marbling;
          float fleck=smoothstep(.78,1.,gHash(floor(q)))*(1.-smoothstep(.088,.31,length(fract(q)-.5)));
          shell+=vec3(.26,.64,.65)*fleck;
          shellLum=vec3(.11,.86,.81)*(.40*fleck+.17*waist+.21*welt+.10*veins+.13*stripe);
          diffuseColor.rgb=shell;
          dnaRough=.26+.15*marbling;
        }
        if(abs(pigment.x-2.)<.1)shellLum+=diffuseColor.rgb*(.54+.34*dnaPulse);
        if(abs(pigment.x-3.)<.1){
          diffuseColor.rgb*=.5+.23*sin(tissuePt.y*36.)+.25*grain(tissuePt.xy*12.);
        }
        if(abs(pigment.x-4.)<.1)shellLum+=diffuseColor.rgb*.14;
        if(pigment.x>=5.0)dnaRough=.19;
      `)
      s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','float roughnessFactor=dnaRough;')
      s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=shellLum;')
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',paint+`
        outgoingLight=mix(outgoingLight,outgoingLight*.63+vec3(.98,.33,.041),dnaMark*.81);
        diffuseColor.a=mix(diffuseColor.a,1.,dnaMark*.27);
        #include <opaque_fragment>
      `)
    }
    return mat
  }


  const orb=new T.SphereGeometry(1,32,18)
  const tube=new T.CylinderGeometry(1,1,1,12)
  const Y=V(0,1,0),D=V()
  const lit=(color,emissive,roughness=.37)=>new T.MeshStandardMaterial({color,emissive,metalness:.1,roughness})
  const soft=lit(0x0d5259,0x031c23), axial=lit(0x12353f,0x071721)
  const pick=lit(0xffc15c,0x8d3f00), bone=lit(0x83ffeb,0x176e67)
  const outside=lit(0x38d8cf,0x0d514e), inside=lit(0x0e6678,0x072740)
  const joint=lit(0xffba57,0xa74d11),white=lit(0xdfffd9,0x6da7a4)
  const pad=lit(0x20617d,0x041623,.32)
  pad.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 shellP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshellP=position;')
    s.fragmentShader='varying vec3 shellP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
       vec3 pp=shellP;
       float a=pp.y+pp.x*.25+.06*sin(pp.x*6.);
       float arc=.5+.5*cos(a*21.+0.5*sin(pp.x*11.+pp.y*4.));
       float bands=pow(arc,3.);
       float fleck=smoothstep(.86,1.,sin(pp.x*48.+pp.y*14.)*sin(pp.z*37.));
       diffuseColor.rgb=mix(vec3(.01,.032,.043),vec3(.008,.163,.16),.15+.42*arc+.4*fleck);
       diffuseColor.rgb+=vec3(.034,.32,.32)*(bands*.46+fleck*.36);
       diffuseColor.rgb+=vec3(.37,.2,.043)*(1.-smoothstep(.0,.038,abs(a+.62)));
    `)
  }
  const spectral=new T.MeshBasicMaterial({wireframe:true,color:0x9affe5,transparent:true,opacity:.14,depthWrite:false})
  function mesh(geom,material,i,casts=true) {
    const m=new T.Mesh(geom,material)
    m.castShadow=casts;m.receiveShadow=true;m.userData.segment=i
    root.add(m);return m
  }
  const modules=many(n,i=>{
    const tint={value:0}, shell=enamel(tint),ghost=enamel(tint,true)
    const coat=mesh(sculpt(i),shell,i)
    return {
      coat,shell,ghost,tint,
      pads:many(2,()=>mesh(orb,pad,i)),
      wires:many(2,()=>mesh(orb,spectral,i,false)),
      transverse:mesh(tube,axial,i),
      center:mesh(orb,joint,i),
      connector:mesh(orb,soft,i),
      bone:mesh(tube,white,i),
    }
  })
  function link(o,a,b,r,capsule=false){
    D.subVectors(b,a)
    const len=max(.00001,D.length())
    o.position.lerpVectors(a,b,.5)
    o.scale.set(r,capsule?len*.83:len,r)
    o.quaternion.setFromUnitVectors(Y,D.multiplyScalar(1/len))
  }

  // Los centros de dos módulos consecutivos verifican
  // (p[i+1]-p[i])/h = eje[i]+eje[i+1]. Recuperamos el eje de cada
  // placa a partir del primero. La regularización evita saltos al enderezarse.
  function constrain(v,d){
    const e=M.elements,x=v.x,y=v.y,z=v.z
    e[0]+=x*x;e[1]+=x*y;e[2]+=x*z
    e[3]+=x*y;e[4]+=y*y;e[5]+=y*z
    e[6]+=x*z;e[7]+=y*z;e[8]+=z*z
    rhs.addScaledVector(v,d)
  }
  function orient(frame,B){
    M.identity().multiplyScalar(.003)
    rhs.set(0,0,0);base[0].set(0,0,0)
    for(let i=0;i<n;i++){
      const left=points[i*2],right=points[i*2+1],k=1+6*i
      left.set(frame[k],frame[k+2],-frame[k+1])
      right.set(frame[k+3],frame[k+5],-frame[k+4])
      centers[i].lerpVectors(left,right,.5)
      sides[i].subVectors(left,right).normalize()
      if(i){
        const sign=(i&1)?1:-1
        temp.subVectors(centers[i],centers[i-1]).multiplyScalar(1/B[i].h)
        base[i].subVectors(temp,base[i-1])
        constrain(temp,sign*(.5*temp.lengthSq()-temp.dot(base[i-1])))
        rhs.addScaledVector(tmp.copy(temp).normalize().sub(base[i-1]),sign*.003/(n-1))
      }
      constrain(sides[i],(i&1?1:-1)*sides[i].dot(base[i]))
    }
    rhs.applyMatrix3(M.invert())
    for(let i=0;i<n;i++){
      axes[i].copy(base[i]).addScaledVector(rhs,i&1?-1:1)
      up[i].crossVectors(sides[i],axes[i]).normalize()
      axes[i].crossVectors(up[i],sides[i]).normalize()
    }
  }
  function update(frame,B,t=0,mode='skin',highlight=-1){
    const skin=mode==='skin',xray=mode==='xray',physics=mode==='physics'
    orient(frame,B)
    pulse.value=.5+.5*sin(t*4.9);time.value=t
    for(let i=0;i<n;i++) {
      const m=modules[i], c=centers[i], b=B[i],selected=highlight===i
      m.tint.value=selected?1:0
      m.coat.visible=!physics;m.coat.material=xray?m.ghost:m.shell
      m.coat.castShadow=skin
      axisMat.makeBasis(axes[i],up[i],sides[i])
      m.coat.quaternion.setFromRotationMatrix(axisMat)
      m.coat.position.copy(c);m.coat.scale.set(b.h,b.r,b.w+b.r)
      for(let j=0;j<2;j++){
        const padMesh=m.pads[j],f=m.wires[j]
        padMesh.position.copy(points[2*i+j]);padMesh.quaternion.copy(m.coat.quaternion)
        padMesh.scale.setScalar(xray?b.r*.50:b.r)
        padMesh.material=selected?pick:skin?pad:xray?inside:outside
        f.visible=xray
        if(xray){
          f.position.copy(padMesh.position);f.scale.setScalar(b.r)
        }
      }
      m.center.visible=m.transverse.visible=!skin
      m.connector.visible=i>0&&skin
      m.bone.visible=i>0&&!skin
      if(!skin){
        m.center.position.copy(c);m.center.material=selected?white:joint
        m.center.scale.setScalar(.011)
        m.transverse.material=xray?bone:axial
        link(m.transverse,points[2*i],points[2*i+1],.0042)
      }
      if(i){
        if(skin)link(m.connector,centers[i-1],c,b.r*.89,true)
        else link(m.bone,centers[i-1],c,.005)
      }
    }
  }
  return {update,root}
}
