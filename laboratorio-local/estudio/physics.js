async function measure(load) {
  const M=await load()
  function xml(water,dt) {
    let bodies='',motor=''
    for (let i=0;i<5;i++){
      bodies+='<body gravcomp="'+(+water)+'" pos="'+ (i?'0.12 0 0':'0 0 0.031')+'">'+
      (i?'<joint name="j'+i+'" type="hinge" axis="0 0 1" damping="0.008" range="-50 50"/>':'<freejoint/>')+
      '<geom type="ellipsoid" pos=".06 0 0" size=".06 .034 .03" density="1000" friction="0.65 .005 .0001" '+(water?'fluidshape="ellipsoid"':'')+'/>'
      if(i) motor+='<position joint="j'+i+'" kp="1.6" kv=".055" forcerange="-.4 .4"/>'
    }
    return '<mujoco><option timestep="'+dt+'" integrator="implicitfast" '+(water?'density="1000" viscosity="0.001"':'')+'/><worldbody>'+(water?'':'<geom type="plane" size="0 0 .1" friction=".65 .005 .0001"/>')+bodies+'</body>'.repeat(5)+'</worldbody><actuator>'+motor+'</actuator></mujoco>'
  }
  function test(water,dt,active,record){
    const t0 = performance.now()
    const m=M.MjModel.from_xml_string(xml(water,dt)),d=new M.MjData(m)
    const t1 = performance.now(),ctrl=d.ctrl
    const frames=[]
    const n=Math.round(4/dt), stride=Math.round(.04/dt)
    for (let i=0;i<n;i++) {
      if(active) for (let j=0;j<4;j++) ctrl[j]=0.58*Math.min(i*dt*3,1)*Math.sin(2*Math.PI*1.25*i*dt-1.16*j)
      M.mj_step(m,d)
      if(record && i%stride===0) frames.push([...d.xpos.slice(3)].concat(...Array.from({length:5},(_,k)=>[d.xpos[15+k*0]+.12*d.xmat[45],d.xpos[16]+.12*d.xmat[48],d.xpos[17]+.12*d.xmat[51]]).slice(0,1)).map(x=> +x.toFixed(5)))
    }
    const t2=performance.now()
    M.mj_forward(m,d)
    if(record) frames.push([...d.xpos.slice(3),d.xpos[15]+.12*d.xmat[45],d.xpos[16]+.12*d.xmat[48],d.xpos[17]+.12*d.xmat[51]].map(x=>+x.toFixed(5)))
    const end=[...d.subtree_com.slice(3,6)]
    if(!end.every(Number.isFinite)||Math.abs(d.time-4)>1e-5)throw new Error('inestable')
    d.delete();m.delete()
    return {build:t1-t0,step:t2-t1,end,frames}
  }
  const tests=[]
  for(let water of [false,true]){
    const steps=[]
    for(let i=0;i<5;i++)test(water,.002,true,false)
    for(let k=0;k<5;k++) {
      const t=performance.now()
      let b=0,s=0
      for(let i=0;i<10;i++){let p=test(water,.002,true,false);b+=p.build;s+=p.step}
      steps.push({wall:(performance.now()-t)/10,build:b/10,step:s/10})
    }
    let a=test(water,.002,true,true),b=test(water,.002,true,true)
    tests.push({water,steps,same:JSON.stringify(a.frames)===JSON.stringify(b.frames),end:a.end,off:test(water,.002,false,false).end,fine:test(water,.001,true,false).end,frames:a.frames,xml:xml(water,.002)})
  }
  return {version:M.mj_versionString(),tests}
}
