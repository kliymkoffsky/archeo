const assert = require('node:assert/strict')
const fs = require('node:fs')
const {join} = require('node:path')
const {createHash} = require('node:crypto')
const sharp = require('sharp')
const {load} = require('./render.cjs')
const {surface} = require('./study.cjs')

const W=1800, H=1200
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const raw={width:W,height:H,channels:3}
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v))
const mix=(a,b,t)=>a+(b-a)*t
const plan={center:[224,154],width:247,pitch:90,exaggeration:1}
const slope={center:[222,150],width:166,pitch:34,exaggeration:2}

function view(model,cam){
  /*
   * North is up in both views. The section lies in an east-west vertical
   * plane, so the level line over it projects exactly horizontal.
   */
  assert([cam.pitch,cam.width,cam.exaggeration,...cam.center].every(Number.isFinite))
  assert(cam.center.length===2&&cam.pitch>0&&cam.pitch<=90&&cam.width>0&&cam.exaggeration>0)
  const [cx,cy]=cam.center, scale=W/cam.width
  const rad=cam.pitch*Math.PI/180
  const sy=scale*Math.sin(rad),sz=scale*Math.cos(rad)*cam.exaggeration
  const mid=model.z(cx,cy)
  const project=(x,y,z=model.z(x,y))=>[W/2+(x-cx)*scale,H/2+(y-cy)*sy-(z-mid)*sz]
  return {project,scale,sy,sz,cx,cy,mid}
}

function terrain(scene,model,cam){
  /*
   * Draw over a depth-sorted grid rather than warping the contours separately.
   * Invert the projected rows within each short ground interval to keep the
   * air photo and measured geometry together even on a steep bank.
   */
  const {scale,sy,sz,cx,cy,mid,project}=view(model,cam)
  const photo=Buffer.alloc(W*H*3), zbuf=new Float32Array(W*H).fill(NaN)
  const base=Buffer.alloc(W*H*3)
  const n=scene.s.size
  const {z,sky}=model, {sample}=scene
  const steps=Math.ceil((n-1)*sy*1.25)
  for(let i=0;i<W;i++){
    const x=cx+(i+.5-W/2)/scale
    assert(x>=0&&x<n-1)
    let prev=project(x,0)[1]
    assert(prev<0)
    for(let k=1;k<=steps;k++){
      const end=(n-1)*k/steps
      const row=H/2+(end-cy)*sy-(z(x,end)-mid)*sz
      const from=Math.max(0,Math.ceil(prev-.5)),to=Math.min(H,Math.ceil(row-.5))
      for(let j=from;j<to;j++){
        const y=end-(row-j-.5)/(row-prev)*(n-1)/steps
        const idx=j*W+i,h=z(x,y)
        zbuf[idx]=h
        const dx=(z(x+1,y)-z(x-1,y))*.5,dy=(z(x,y+1)-z(x,y-1))*.5
        const tone=clamp((h-scene.lo)/(scene.hi-scene.lo))
        const relief=.34*Math.tanh((dx+.65*dy)*3)+.15*Math.tanh((h-sky(x,y))*.75)
        const r=sample(x,y,0),g=sample(x,y,1),b=sample(x,y,2)
        const l=.25*r+.64*g+.11*b
        for(let c=0;c<3;c++){
          const a=c===0?r:c===1?g:b
          base[3*idx+c]=Math.round(a)
          const light=cam===plan?1.15:1.68
          const ink=cam===plan?(l-28)*1.13+(a-l)*.68:63+(l-80)*.59+(a-l)*.35
          const low=[4,20,36][c], high=cam===plan?[58,47,24][c]:[80,80,61][c]
          const v=ink*(.76+.32*tone)*(1+light*relief)+mix(low,high,tone)
          photo[3*idx+c]=Math.round(clamp(v,0,246))
        }
      }
      prev=row
    }
    assert(prev>H)
  }
  assert(zbuf.every(Number.isFinite))
  return {photo,base,zbuf,project}
}

function isolines({zbuf,photo}){
  /*
   * Divide the distance to the nearest metre level by the gradient in
   * screen space. Contours stay equally fine on the scarps and the meadow.
   */
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x
    const a=clamp(x-1,0,W-1),b=clamp(x+1,0,W-1)
    const p=clamp(y-1,0,H-1),q=clamp(y+1,0,H-1)
    const dx=(zbuf[y*W+b]-zbuf[y*W+a])/(b-a)
    const dy=(zbuf[q*W+x]-zbuf[p*W+x])/(q-p)
    const g=Math.hypot(dx,dy)
    const h=zbuf[i],level=Math.round(h)
    const d=Math.abs(h-level)/Math.max(g,.00001)
    const big=level%5===0
    const alpha=clamp((big?2.08:1.26)-d)*(big?.91:.63)*clamp(g*820)
    for(let c=0;c<3;c++){
      photo[3*i+c]=Math.round(mix(photo[3*i+c],c===2?237:255,alpha))
    }
  }
}

function annotate(scene,cam,project){
  const [a,b]=scene.s.section
  const p=project(...a,scene.z(...a)),q=project(...b,scene.z(...b))
  const slopeView=cam===slope
  const trace=scene.s.trace.map(pt=>project(...pt))
  const red='#ff3524', white='#fffff1'
  const dot=(pt,r,fill,border,width)=>`<circle cx="${pt[0]}" cy="${pt[1]}" r="${r}" fill="${fill}" stroke="${border}" stroke-width="${width}"/>`
  const path=(d,stroke,w,more='')=>`<path d="${d}" stroke="${stroke}" stroke-width="${w}" ${more}/>`
  const bend='M'+trace.join('L')
  let marks=''
  if(slopeView){
    let curve='M'+p, ticks=''
    for(let i=1;i<=320;i++){
      const x=mix(a[0],b[0],i/320)
      const pt=project(x,a[1],scene.z(x,a[1]))
      curve+='L'+pt
      if(i%10===0&&i!==320)ticks+='M'+pt[0]+','+p[1]+'L'+pt
    }
    marks+=path(curve+'V'+p[1]+'Z','none',0,'fill="'+red+'" fill-opacity=".19"')
    marks+=path(ticks,red,1.8,'opacity=".65"')
    marks+=path('M'+p+'H'+q[0]+'V'+q[1],white,2.4)
    for(let i=1;i<8;i++){
      const x=mix(p[0],q[0],i/8)
      marks+=path('M'+x+','+(p[1]-7)+'v14',white,2.3)
    }
    marks+=path(curve,red,7)
    marks+=dot(q,9,white,red,5)
  }else{
    marks+=path('M'+p+'L'+q,white,2.4)
    for(let i=1;i<8;i++){
      const x=mix(p[0],q[0],i/8)
      marks+=path('M'+x+','+(p[1]-7)+'v14',white,2.3)
    }
    marks+=dot(q,9,white,red,5)
    marks+=path(bend,red,7.2,'stroke-dasharray="28 12"')
    for(const pt of [trace[0],trace[2]])marks+=dot(pt,7,red,white,2.5)
  }
  marks+=dot(p,12,red,white,4)
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><g stroke-linejoin="round" stroke-linecap="round" fill="none">${marks}</g></svg>`)
}

async function render(entry){
  const scene=await load(entry)
  const model=surface(scene)
  const src=JSON.parse(fs.readFileSync(join(entry,'source.json'),'utf8')).series
  assert(src.credit&&src.map&&src.photo&&src.model&&src.dates.length===2)
  assert.deepEqual(src.resolutionM,[1/scene.s.photoScale,scene.s.metresPerCell])
  const {measurement}=src
  assert.deepEqual(scene.s.section,[measurement.start,measurement.end])
  assert.deepEqual(scene.s.pin,measurement.start)
  assert.deepEqual(scene.s.section.map(pt=>+scene.z(...pt).toFixed(2)),measurement.rawMetres)
  assert.deepEqual(measurement.end,[measurement.start[0]+80,measurement.start[1]])
  const out=join(entry,'contours')
  fs.mkdirSync(out,{recursive:true})
  const files=[]
  for(const [name,cam] of [['01-plan',plan],['02-section',slope]]){
    const frame=terrain(scene,model,cam)
    const overlay=annotate(scene,cam,frame.project)
    isolines(frame)
    const save=async (data,file)=>{
      const jpg=await data.jpeg({quality:95,chromaSubsampling:'4:4:4'}).toBuffer()
      fs.writeFileSync(join(out,file),jpg)
      return {file,sha256:sha(jpg)}
    }
    const clean=await save(sharp(frame.base,{raw}),name+'-clean.jpg')
    const result=await save(sharp(frame.photo,{raw}).composite([{input:overlay}]),name+'.jpg')
    files.push({cam,clean,result,overlay:sha(overlay),pin:frame.project(...scene.s.pin,scene.z(...scene.s.pin))})
  }
  const {credit,map,photo,model:dtm,boundsEN,dates,resolutionM}=src
  const manifest={sensitivity:'public',credit,map,photo,dtm,boundsEN,dates,resolutionM,measurement,
    frame:[W,H],crs:'EPSG:2180 / E,N',vertical:'PL-KRON86-NH',role:'derived-visualization',
    contourIntervalM:1,indexIntervalM:5,sectionTickM:10,sectionRawStepM:1,
    processing:'GUGiK overhead RGB and 1 m terrain on the same grid. True north approximately up. White contours on a smoothed grid (Gaussian 1.25 m and 3.6 m, mixed 68:32). Tilted photo projected onto that surface. The profile uses original unsmoothed grid heights every metre with linear interpolation. Height exaggeration applies only to projection.',
    decision:'Dashed red: hand-picked, undated bend, possibly a field boundary; allow about 10 m. Solid red: measured eastward section. No castle footprint inferred. Matched clean frames retain the photo without tint or linework.',
    files,gridHash:scene.s.gridHash,photoHash:scene.s.orthoHash,trace:scene.s.trace,
    renderers:['contours.cjs','render.cjs','study.cjs'].map(file=>[file,sha(fs.readFileSync(join(__dirname,file)))])}
  fs.writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2))
}

if(require.main===module)render(join(__dirname,'entries/001-castrum-ryn')).catch(e=>{console.error(e);process.exitCode=1})
module.exports={plan,slope,terrain,view,isolines,annotate}
