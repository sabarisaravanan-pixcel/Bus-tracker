// Model in metres. Forward is +X, pavement is y=0. Merge by material for mobile.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const paints=['#285aff','#f9522b','#00978a']
export type Surface = {tone:string,gloss:number,glow:number,map?:HTMLCanvasElement,alpha:boolean}
export function makeBus(){
  const groups=new Map<Surface,T.BufferGeometry[]>()
  function mat(tone:string,gloss=.12,glow=0,map?:HTMLCanvasElement,alpha=false) {
    return {tone,gloss,glow,map,alpha}
  }
  const paint=mat('primary',.39), accent=mat('#7deaff',.1,.55), black=mat('#090e19',.22)
  const rubber=mat('#0c0e16',.012),tread=mat('#171923',.035), silver=mat('#afbcca',.58)
  const chrome=mat('#dae7ff',.73), graphite=mat('#242d3e',.2), steel=mat('#5d6a82',.48)
  const red=mat('#ff1734',.12,1),led=mat('#bbf7ff',.09,1.35),gold=mat('#ffb22c',.1,1.1)
  const glass=mat('#122345',.68)
  function put(g:T.BufferGeometry,m:Surface,x:number,y:number,z:number,rx=0,ry=0,rz=0){
    if(g.index){const indexed=g;g=g.toNonIndexed();indexed.dispose()}
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'ZYX')))
    g.translate(x,y,z)
    if(!groups.has(m))groups.set(m,[])
    groups.get(m)!.push(g)
  }
  function box(m:Surface,x:number,y:number,z:number,w:number,h:number,d:number,r=0,rz=0,rx=0){
    put(r?new RoundedBoxGeometry(w,h,d,r>.1?3:1,r):new T.BoxGeometry(w,h,d),m,x,y,z,rx,0,rz)
  }
  function cyl(m:Surface,x:number,y:number,z:number,r:number,d:number,n=36){
    put(new T.CylinderGeometry(r,r,d,n),m,x,y,z,Math.PI/2)
  }
  function tor(m:Surface,x:number,y:number,z:number,r:number,t:number){
    put(new T.TorusGeometry(r,t,8,48),m,x,y,z)
  }
  function tex(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
    const a=document.createElement('canvas')
    a.width=w;a.height=h;draw(a.getContext('2d')!)
    return a
  }
  function plane(m:Surface,x:number,y:number,z:number,w:number,h:number,ry=0,rz=0){
    put(new T.PlaneGeometry(w,h),m,x,y,z,0,ry,rz)
  }
  function line(m:Surface,a:number[],b:number[],r:number){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),v=end.clone().sub(start)
    const center=start.clone().add(end).multiplyScalar(.5)
    const geo=new T.CylinderGeometry(r,r,v.length(),8)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()))
    put(geo,m,center.x,center.y,center.z)
  }
  // Wheel arches and continuous glass belt with a raked front.
  const body=new T.Shape()
  body.moveTo(-5.92,1.79);body.lineTo(-5.92,.47)
  body.quadraticCurveTo(-5.92,.24,-5.65,.24)
  const axles=[-3.49,3.62]
  for(const x of axles){
    body.lineTo(x-.68,.24);body.lineTo(x-.68,.56)
    body.absarc(x,.56,.68,Math.PI,0,true);body.lineTo(x+.68,.24)
  }
  body.lineTo(5.62,.24);body.quadraticCurveTo(5.94,.24,5.94,.5)
  body.lineTo(5.94,1.79);body.closePath()
  put(new T.ExtrudeGeometry(body,{depth:2.39,bevelEnabled:true,bevelThickness:.075,bevelSize:.07,bevelSegments:4,curveSegments:20}),paint,0,0,-1.195)
  box(rubber,0,.46,0,11.3,.34,1.96,.1)
  function shell(m:Surface,w:number,h:number,d:number,y:number,r:number){
    const g=new RoundedBoxGeometry(w,h,d,6,r),p=g.getAttribute('position')
    for(let i=0;i<p.count;i++)if(p.getX(i)>4)p.setX(i,p.getX(i)-.125*Math.pow(Math.max(0,p.getY(i)+y-1.38),1.65))
    g.computeVertexNormals();put(g,m,0,y,0)
  }
  shell(black,12.035,1.96,2.546,2.29,.23)
  shell(paint,12.01,.22,2.54,3.235,.108)
  box(graphite,-.5,3.345,0,7.5,.095,2.05,.04)
  box(paint,-1,3.40,0,5.95,.17,2,.083)
  function side(reverse:boolean) {
    return tex(3072,384,c=>{
      c.save();if(reverse){c.translate(3072,0);c.scale(-1,1)}
      const fade=c.createLinearGradient(0,0,0,384)
      fade.addColorStop(0,'rgba(3,12,54,.65)');fade.addColorStop(.35,'rgba(0,0,0,0)');fade.addColorStop(1,'rgba(0,10,52,.37)')
      c.fillStyle=fade;c.fillRect(0,0,3072,384)
      c.fillStyle='rgba(8,17,45,.72)'
      c.beginPath();c.moveTo(0,0);c.lineTo(120,0);c.bezierCurveTo(720,0,970,365,2470,320);c.lineTo(3072,310);c.lineTo(3072,430);c.lineTo(0,420);c.fill()
      c.strokeStyle='#cdfaff';c.lineWidth=5
      c.beginPath();c.moveTo(-10,74);c.bezierCurveTo(875,8,980,420,3082,251);c.stroke()
      c.fillStyle='#8ef0ff';c.beginPath();c.moveTo(-30,23);c.bezierCurveTo(1000,-45,1040,408,3080,218);c.bezierCurveTo(1000,430,1000,23,-30,65);c.fill()
      c.fillStyle='#fafcff';c.beginPath();c.moveTo(-20,96);c.bezierCurveTo(960,15,1030,510,3082,267);c.bezierCurveTo(960,533,1130,68,-20,180);c.fill()
      c.restore()
      c.fillStyle='#fff';c.font='italic bold 118px "Liberation Sans", Arial, sans-serif';c.textAlign='center';c.fillText('KovaiGo',reverse?1440:1540,156)
      c.font='bold 28px "Liberation Sans", Arial, sans-serif';c.fillStyle='#d0f6ff';c.fillText('C I T Y   T R A N S I T',reverse?1440:1540,204)
      c.lineWidth=2;c.strokeStyle='rgba(0,4,22,.6)'
      for(const x of [876,1195,1910,2230]){
        c.beginPath();c.moveTo(x,365);c.lineTo(x,50);c.stroke()
        c.fillStyle='#132341';c.fillRect(x+37,63,42,9)
      }
      c.globalCompositeOperation='destination-out'
      for(const a of axles){
        const x=(a/11.77+.5)*3072
        c.beginPath();c.arc(x,261,154,Math.PI,Math.PI*2);c.lineTo(x+154,384);c.lineTo(x-154,384);c.fill()
      }
    })
  }
  const destination=mat('#ffffff',.04,.95,tex(1536,188,c=>{
    c.fillStyle='#060914';c.fillRect(0,0,1536,188)
    c.fillStyle='#ffb42e';c.textBaseline='middle';c.font='bold 146px monospace';c.textAlign='center'
    c.fillText('95  GANDHIPURAM',768,100,1460)
    c.strokeStyle='#10091166';c.lineWidth=1.5
    c.beginPath();for(let i=0;i<1536;i+=6){c.moveTo(i,0);c.lineTo(i,188)}
    for(let i=0;i<188;i+=6){c.moveTo(0,i);c.lineTo(1536,i)}c.stroke()
  }))
  const windowMap=tex(420,420,c=>{
    const g=c.createLinearGradient(0,0,0,420)
    g.addColorStop(0,'#081325');g.addColorStop(.26,'#1f3357');g.addColorStop(.67,'#46394a');g.addColorStop(.84,'#102038');g.addColorStop(1,'#0a1328')
    c.fillStyle=g;c.fillRect(0,0,420,420)
    c.fillStyle='#181b2a';c.fillRect(0,71,420,11)
    c.fillStyle='#9da0ad';c.fillRect(0,76,420,2)
    c.fillStyle='#bd8754';c.fillRect(102,74,4,293)
    for(let j=0;j<3;j++){
      const x=6+145*j
      c.fillStyle='#101932';c.beginPath();c.roundRect(x,249,108,185,20);c.fill()
      c.fillStyle='#465572';c.beginPath();c.roundRect(x+6,250,98,40,12);c.fill()
      c.fillStyle='#212d48';c.fillRect(x+18,260,73,11)
    }
    c.strokeStyle='#292738';c.lineWidth=3
    for(let j=0;j<2;j++){const i=177*j+47;c.beginPath();c.moveTo(i,78);c.lineTo(i,146);c.stroke();c.beginPath();c.roundRect(i-19,145,38,29,12);c.stroke()}
  })
  const sideGlass=mat('#ffffff',.49,.01,windowMap)
  const flare=mat('#d3efff',0,1,tex(160,160,c=>{
    const g=c.createRadialGradient(80,80,0,80,80,80)
    g.addColorStop(0,'#ffffffff');g.addColorStop(.22,'#9adeff99');g.addColorStop(.45,'#73d4ff44');g.addColorStop(1,'#226aff00')
    c.fillStyle=g;c.fillRect(0,0,160,160)
  }),true)
  const sign=mat('#ffffff',.08,.45,tex(512,115,c=>{
    c.fillStyle='#ffbe25';c.fillRect(0,0,512,115)
    c.fillStyle='#101323';c.font='bold 75px monospace';c.textAlign='center';c.fillText('KG  095',256,84)
  }))
  for(const s of [1,-1]){
    const turn=s<0?Math.PI:0
    box(black,-1.9,3.417,s*.99,3.56,.07,.025)
    for(let i=0;i<25;i++)box(steel,-3.6+.14*i,3.42,s*1.005,.024,.067,.012)
    plane(mat('#ffffff',.02,.09,side(s<0),true),0,.848,1.273*s,11.77,1.346,turn)
    box(black,-.02,1.544,1.269*s,11.58,.137,.022)
    box(accent,-.02,1.48,1.28*s,11.55,.033,.021)
    box(accent,-.12,3.158,1.265*s,11.22,.026,.032)
    for(let i=0;i<9;i++){
      const xx=-5.03+i*1.24
      plane(sideGlass,xx,2.366,1.286*s,1.16,1.344,turn)
      box(graphite,xx+.602,2.36,1.291*s,.028,1.4,.012)
    }
    box(silver,-.1,1.628,1.286*s,11.46,.023,.018)
    for(let j=0;j<12;j++)box(rubber,-5.38,.45+.048*j,1.279*s,.698,.027,.02)
    for(const x of [-5.6,-4.35,-2.32,0,2.33,4.45,5.45]){
      box(rubber,x,.375,1.283*s,.164,.068,.022,.01)
      box(gold,x,.376,1.302*s,.116,.035,.016,.008)
    }
    if(s===-1)for(const x of [.98,5.015]){
      box(rubber,x,1.657,-1.305,1.22,2.89,.06,.026)
      for(const a of [x-.286,x+.286]){
        box(steel,a,1.637,-1.34,.54,2.7,.01)
        box(glass,a,1.637,-1.351,.506,2.66,.02)
        box(gold,a,1.638,-1.368,.02,.52,.02)
      }
      box(accent,x,.218,-1.354,1.13,.022,.024)
    }
    // Mirror struts and housings.
    line(black,[5.45,3.065,1.214*s],[5.88,3.007,1.59*s],.057)
    line(black,[5.88,3.007,1.59*s],[6.12,2.79,1.67*s],.052)
    line(black,[6.12,2.79,1.67*s],[6.12,2.365,1.67*s],.049)
    box(black,6.12,2.32,1.67*s,.185,.565,.253,.08)
    box(paint,6.2,2.34,1.675*s,.092,.446,.245,.043)
    box(gold,6.247,2.388,1.679*s,.013,.021,.184)
    box(silver,6.017,2.322,1.68*s,.03,.48,.192,.015)
    for(const x of axles){
      cyl(rubber,x,.59,1.026*s,.652,.325)
      cyl(tread,x,.59,1.15*s,.587,.269)
      tor(rubber,x,.59,1.25*s,.487,.098)
      tor(tread,x,.59,1.328*s,.506,.015)
      tor(tread,x,.59,1.339*s,.458,.009)
      cyl(chrome,x,.59,1.315*s,.379,.085)
      tor(steel,x,.59,1.361*s,.322,.035)
      cyl(steel,x,.59,1.365*s,.268,.04)
      cyl(silver,x,.59,1.394*s,.199,.066)
      tor(chrome,x,.59,1.42*s,.144,.021)
      cyl(graphite,x,.59,1.431*s,.11,.034)
      cyl(silver,x,.59,1.455*s,.076,.031)
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5
        cyl(rubber,x+Math.cos(a)*.265,.59+Math.sin(a)*.265,1.395*s,.046,.024,14)
        cyl(chrome,x+Math.cos(a)*.157,.59+Math.sin(a)*.157,1.433*s,.019,.036,6)
      }
    }
    box(black,-5.996,1.022,.99*s,.066,1.094,.258,.032)
    box(red,-6.034,1.204,1.01*s,.035,.63,.081,.013)
    box(red,-6.035,.602,1.01*s,.035,.11,.171,.015)
    box(gold,-6.037,.759,1.01*s,.037,.066,.172,.012)
    box(black,6.005,.832,.842*s,.071,.484,.67,.035,0,-s*.18)
    box(steel,6.045,.821,.862*s,.035,.267,.50,.017,0,-s*.18)
    box(rubber,6.068,.818,.862*s,.025,.24,.487,.012,0,-s*.18)
    for(const z of [.753,.975]){
      box(led,6.089,.814+(z-.86)*.18,z*s,.023,.105,.154,.01,0,-s*.18)
      plane(flare,6.116,.814+(z-.86)*.18,z*s,.88,.75,Math.PI/2)
    }
    line(led,[6.072,.94,.55*s],[6.072,1.07,1.16*s],.021)
    line(led,[6.072,1.07,1.16*s],[6.072,.67,1.179*s],.019)
    line(led,[6.046,.446,.75*s],[6.046,.485,1.082*s],.018)
  }
  box(black,5.881,2.255,0,.111,1.85,2.30,.055,.202)
  box(glass,5.924,2.18,0,.103,1.507,2.213,.048,.202)
  plane(destination,5.887,2.884,0,2.067,.277,Math.PI/2,.202)
  box(black,5.86,2.716,0,.05,.045,2.234,.02,.22)
  for(const z of [-.52,.52]){
    line(rubber,[6.148,1.407,z+.203],[6.081,1.874,z-.303],.014)
    line(rubber,[6.1,1.655,z-.501],[6.01,2.126,z-.05],.014)
  }
  box(black,6.026,1.264,0,.081,.18,2.327,.04)
  box(chrome,6.073,1.131,0,.042,.058,2.287,.019)
  box(graphite,6.017,.807,0,.044,.52,1.055,.021)
  for(let i=0;i<8;i++)box(rubber,6.054,.594+i*.061,0,.035,.029,1.004-i*.023)
  box(chrome,6.092,1.126,0,.054,.135,.17,.024,0,Math.PI/4)
  box(black,6.126,1.126,0,.035,.077,.092,.013,0,Math.PI/4)
  box(black,6.037,.404,0,.057,.211,.654,.027)
  plane(sign,6.079,.404,0,.566,.133,Math.PI/2)
  box(graphite,5.99,.25,0,.096,.092,2.22,.043)
  box(glass,-6.012,2.33,0,.06,1.221,2.202,.03)
  plane(destination,-6.05,2.612,0,1.94,.232,-Math.PI/2)
  for(let j=0;j<7;j++)box(black,-6.012,.935+j*.072,0,.045,.04,1.56,.017)
  plane(sign,-6.04,.55,0,.61,.142,-Math.PI/2)
  box(red,-6.031,3.036,0,.023,.034,1.014)
  return Array.from(groups,([surface,geometries])=>{
    const geometry=mergeGeometries(geometries,false)
    geometries.forEach(g=>g.dispose())
    return {surface,geometry}
  })
}
