// Diagrama interactivo. Una unidad de X equivale a una columna en la leyenda.
// Las fibras y los travesaños son ornamentales. Solo los diez puntos codifican datos.
export function helice(T, canvas, changed, selected, onPick) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  const camera = new T.OrthographicCamera(-5, 5, 1, -1, .1, 25)
  camera.position.z = 10
  const scene = new T.Scene(), coil = new T.Group()
  scene.add(coil)
  const { cos, sin, PI } = Math
  const radius = .75, spiral = 1.335
  const angle = x => x * spiral + .17
  const index = x => Math.max(0, Math.min(9, Math.floor(x + 5)))
  const colorAt = (x, strand) => changed[index(x)] ? 0xffae51 : strand ? 0x33cccc : 0x76f9ca

  // Fibras de sección circular y puentes bicolores, agrupados en una sola malla.
  const xyz = [], normal = [], color = [], triangles = []
  function thread(pointAt, width, n, sides, strand, brightness) {
    const path = new T.CatmullRomCurve3(Array.from({ length:n+1 }, (_,j) => pointAt(j/n)))
    const g = new T.TubeGeometry(path, n, width, sides, false)
    const p = g.attributes.position, offset = xyz.length / 3, rgb = new T.Color()
    for (let j = 0; j < p.count; j++) {
      rgb.set(colorAt(p.getX(j), strand)).convertLinearToSRGB()
      color.push(rgb.r*brightness, rgb.g*brightness, rgb.b*brightness)
    }
    for (const i of g.index.array) triangles.push(i + offset)
    xyz.push(...p.array)
    normal.push(...g.attributes.normal.array)
    g.dispose()
  }
  const along = (x, a, r, tangent=0) => new T.Vector3(x, r*cos(a) - tangent*sin(a), r*sin(a) + tangent*cos(a))
  for (let s = 0; s < 2; s++) {
    for (let f = 0; f <= 5; f++) {
      thread(t => {
        const x = t * 10.2 - 5.1, a = angle(x) + s*PI
        if (!f) return along(x, a, radius)
        const b = x * (f > 3 ? 2.3 : 6) + f*2.1
        const d = f > 3 ? .16 + .045*sin(3*x+f) : .084
        return along(x, a, radius + d*cos(b), d*sin(b))
      }, !f ? .055 : f > 3 ? .005 : .012, 240, f ? 5 : 12, s, f > 3 ? .65 : 1)
    }
    for (let j = -1; j <= 49; j++) {
      const x = (j-24.5)/5, a = angle(x) + s*PI
      const central = (j % 5) === 2
      thread(t => along(x, a, .015+t*(radius-.015)), central ? .028 : .014, 1, 8, s, central ? .94 : .69)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  geometry.setIndex(triangles)
  const pigment = new T.ShaderMaterial({
    vertexColors: true,
    vertexShader: `
      varying vec3 pigment, N;
      varying float front;
      void main() {
        vec4 p = modelViewMatrix * vec4(position,1.);
        front = clamp(.5+(p.z+10.)*.51,0.,1.);
        pigment = color;
        N = normalMatrix * normal;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 pigment, N;
      varying float front;
      void main() {
        vec3 n=normalize(N);
        float diffuse = max(0.,dot(n,vec3(-.32,.82,.47)));
        float glint = pow(max(0.,dot(n,vec3(-.185,.454,.872))),24.);
        float rim = pow(1.-clamp(n.z,0.,1.),2.);
        vec3 light = pigment*(.59+.42*diffuse+.64*rim) + vec3(.77,.96,1.)*glint*.81;
        gl_FragColor = vec4(mix(vec3(.026,.109,.106),light,.38+.62*front),1.);
      }`
  })
  coil.add(new T.Mesh(geometry, pigment))

  // Gránulos de la cubierta. Su posición inicial siempre es reproducible.
  let seed = 120
  function random() { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296 }
  const pearls = new T.InstancedMesh(new T.SphereGeometry(1,10,7), new T.MeshPhongMaterial({
    shininess: 28, specular: 0xcdeff5
  }), 650)
  const matrix = new T.Matrix4(), tint = new T.Color()
  let count = 0
  function bead(x, s, r, size, offset=0) {
    matrix.makeScale(size,size,size).setPosition(along(x,angle(x)+s*PI,r,offset))
    pearls.setMatrixAt(count, matrix)
    pearls.setColorAt(count++, tint.set(colorAt(x,s)))
  }
  for (let s=0; s<2; s++) {
    for (let j=0; j<50; j++) {
      const x = (j-24.5)/5
      bead(x,s,radius,j%5===2 ? .089 : .06)
      bead(x,s,.035,j%5===2 ? .036 : .021)
      bead(x,s,.615,.029)
    }
    for (let j=0; j<175; j++) {
      const x = 10*random()-5, b = 6*x+2.1, r = .09+.24*random()**3
      bead(x,s,radius+r*cos(b),.006+.024*random()**3,r*sin(b))
    }
  }
  scene.fog = new T.Fog(0x071817,9.5,11.65)
  const key = new T.DirectionalLight(0xebffff,2.25)
  key.position.set(-2,4,3)
  scene.add(key,new T.AmbientLight(0xffffff,1.05))
  pearls.count = count
  coil.add(pearls)

  // Capas cartográficas en el mismo sistema ortográfico que el modelo.
  const params = {
    heading:{value:0}, focus:{value:selected}, ratio:{value:1}, scale:{value:1},
    flags:{value:changed.map(Boolean).map(Number)}
  }
  const plane = new T.PlaneGeometry(10,2)
  function layer(z, fragmentShader) {
    const material = new T.ShaderMaterial({
      uniforms: params, transparent:z>0, depthWrite:false,
      vertexShader:`
        varying vec2 coord;
        void main(){
          coord=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 coord;
        uniform float heading, focus, ratio, scale, flags[10];
        void main() {
          float x=coord.x, col=floor(x+5.), dx=x-col+4.5;
          float y=coord.y*ratio;
          bool activeCol=col==focus;
          vec3 tone=flags[int(clamp(col,0.,9.))]>.5 ? vec3(1.,.65,.23) : vec3(.34,1.,.82);
          ${fragmentShader}
        }`
    })
    const mesh = new T.Mesh(plane,material)
    mesh.position.z=z
    scene.add(mesh)
    return mesh
  }
  const field = layer(-3,`
    vec3 bg=vec3(7.,24.,23.)/255.;
    float coverage=1.-coord.y*coord.y;
    float wave=.75*scale*cos(1.335*x+.17+heading);
    float haze=exp(-4.*abs(abs(y)-abs(wave)));
    bg+=tone*(.093*haze+.026*coverage);
    float edge=smoothstep(.48,.50,abs(dx));
    bg+=tone*(activeCol ? .075+.063*coverage+.18*edge : .064*edge*coverage);
    bg+=tone*.12*(1.-smoothstep(.006,.013,abs(y)))*step(.81,fract(x*9.));
    if(activeCol && abs(coord.y)>.977) bg+=tone*.61;
    gl_FragColor=vec4(bg,1.);
  `)
  const marks = layer(3,`
    float wave=.75*scale*cos(1.335*(col-4.5)+.17+heading);
    float d=length(vec2(dx, y-wave));
    float size=activeCol ? .172 : .094;
    float blur=max(.009,fwidth(d)*.7);
    float outline=1.-smoothstep(.012,.012+blur,abs(d-size));
    float core=1.-smoothstep(.046,.046+blur,d);
    float fill=1.-smoothstep(size-.006,size+blur,d);
    vec3 c=mix(vec3(.027,.105,.114),tone,core);
    c=mix(c,activeCol ? vec3(.95,1.,.95) : tone,outline);
    if(activeCol) c+=tone*.53*exp(-14.*d);
    float halo=activeCol ? .43*exp(-10.*abs(d-size)) : 0.;
    gl_FragColor=vec4(mix(c,tone,halo),max(max(fill,outline),halo));
  `)

  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let angleX = 0, last = 0, frame = 0, visible = true, dirty = true, disposed = false
  let pointer = null, startX, startY, origin, dragged
  const style = [canvas.style.cursor,canvas.style.touchAction]
  canvas.style.cursor='grab'
  canvas.style.touchAction='pan-y'
  function render(now) {
    frame = 0
    if (disposed || document.hidden || !visible) return
    const animate = !motion.matches && pointer===null
    if (dirty || (animate && now-last>=1000/24)) {
      if (animate && last) angleX+=Math.min(now-last,90)*.00018
      last=now
      params.heading.value=coil.rotation.x=angleX
      renderer.render(scene,camera)
      dirty=false
    }
    if (animate) frame=requestAnimationFrame(render)
  }
  function draw() {
    dirty=true
    if (!disposed && !frame) frame=requestAnimationFrame(render)
  }
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight
    if (!w || !h) return
    const half=5*h/w, scale=Math.min(1.46,half*.79)
    field.scale.y=marks.scale.y=params.ratio.value=camera.top=half
    params.scale.value=coil.scale.y=coil.scale.z=scale
    camera.bottom=-half
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio || 1))
    renderer.setSize(w,h,false)
    draw()
  }
  function down(e) {
    if (e.button!==0 || !e.isPrimary || pointer!==null) return
    pointer=e.pointerId
    startX=e.clientX
    startY=e.clientY
    origin=angleX
    dragged=false
    canvas.setPointerCapture(pointer)
    canvas.style.cursor='grabbing'
  }
  function move(e) {
    if(e.pointerId!==pointer) return
    const dx=e.clientX-startX,dy=e.clientY-startY
    if(Math.hypot(dx,dy)>4) dragged=true
    if(dragged) {
      angleX=origin+(dx+dy)*PI/canvas.clientHeight
      draw()
    }
  }
  function up(e) {
    if(e.pointerId!==pointer) return
    pointer=null
    canvas.style.cursor='grab'
    draw()
    if(!dragged && e.type==='pointerup'){
      const box=canvas.getBoundingClientRect()
      const i=index(10*(e.clientX-box.left)/box.width-5)
      select(i)
      onPick(i)
    }
  }
  function select(i) { params.focus.value=i; draw() }
  const resizeObserver=new ResizeObserver(resize)
  const visibility=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;draw()})
  resizeObserver.observe(canvas)
  visibility.observe(canvas)
  const listeners = [
    [canvas,'pointerdown',down],[canvas,'pointermove',move],[canvas,'pointerup',up],
    [canvas,'pointercancel',up],[canvas,'lostpointercapture',up],
    [motion,'change',draw],[document,'visibilitychange',draw]
  ]
  for (const [el,event,handler] of listeners) el.addEventListener(event,handler)
  resize()

  function dispose() {
    if(disposed) return
    disposed=true
    cancelAnimationFrame(frame)
    resizeObserver.disconnect()
    visibility.disconnect()
    for (const [el,event,handler] of listeners) el.removeEventListener(event,handler)
    ;[canvas.style.cursor,canvas.style.touchAction]=style
    for (const resource of [pearls,pearls.geometry,pearls.material,geometry,pigment,plane,field.material,marks.material]) resource.dispose()
    renderer.dispose()
    if (!canvas.isConnected) renderer.forceContextLoss()
  }
  return { select, dispose }
}
