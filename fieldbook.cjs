const assert=require('node:assert/strict')
const fs=require('node:fs')
const {join}=require('node:path')
const {createHash}=require('node:crypto')
const sharp=require('sharp')
const {load}=require('./render.cjs')
const {surface,camera}=require('./study.cjs')
const {terrain,isolines}=require('./contours.cjs')
const W=1800,H=1200
const raw={width:W,height:H,channels:3}
const hash=data=>createHash('sha256').update(data).digest('hex')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(v,h))
const mix=(a,b,t)=>a+(b-a)*t
const cam=(x,y,width,pitch=90,exaggeration=1)=>({center:[x,y],width,pitch,exaggeration})
const settings={
  castle:{
    focus:[211,151],radius:64,wide:cam(218,160,301),angle:{...cam(204,182,193,35,2.1),rotation:37},
    detail:cam(211,151,179),section:cam(222,150,166,34,2),
    line:[[185,150],[265,150]],rawEnds:[102.76,89.98]
  },
  market:{
    focus:[181,205],radius:65,wide:cam(189,197,304),angle:{...cam(190,195,191,35,2.1),rotation:36},
    detail:cam(160,215,201),section:cam(216,205,172,34,2),
    line:[[181,205],[251,205]],rawEnds:[82.6,89.6]
  }
}

async function inputs(entry){
  const scene=await load(entry)
  const {s}=scene
  const source=read(join(entry,'source.json')).series
  const {credit,map,photo,model,dates,boundsEN}=source
  assert(credit&&map&&model&&photo&&dates.length===2&&boundsEN.length===4)
  assert.equal(boundsEN[2]-boundsEN[0],s.size)
  assert.equal(boundsEN[3]-boundsEN[1],s.size)
  const cfg=settings[s.kind]
  assert.deepEqual(cfg.line[0],s.pin)
  assert.deepEqual(cfg.line.map(pt=>+scene.z(...pt).toFixed(2)),cfg.rawEnds)
  assert.equal(cfg.line[0][1],cfg.line[1][1])
  const meta={credit,map,photo,model,dates,boundsEN,crs:'EPSG:2180 / E,N',vertical:'PL-KRON86-NH',
    terrainMetres:1,photoMetres:1/s.photoScale,photoHash:s.orthoHash,gridHash:s.gridHash,
    scene:hash(fs.readFileSync(join(entry,'scene.json')))}
  let second
  if(s.kind==='market'){
    const record=read(join(entry,'later-source.json'))
    assert.deepEqual(record.boundsEN,boundsEN)
    assert.equal(record.metresPerPixel,meta.photoMetres)
    const image=fs.readFileSync(join(entry,'inputs/later.png'))
    assert.equal(hash(image),record.sha256)
    const {info,data}=await sharp(image).raw().toBuffer({resolveWithObject:true})
    const size=s.size*s.photoScale
    assert.deepEqual([info.width,info.height,info.channels],[size,size,3])
    meta.otherPhoto=record
    second={...scene,sample:(x,y,c)=>{
      const u=(x+.5)*s.photoScale-.5,v=(y+.5)*s.photoScale-.5
      const i=Math.floor(u),j=Math.floor(v),offset=(i+j*size)*3+c,k=offset+3*size
      return mix(mix(data[offset],data[offset+3],u-i),mix(data[k],data[k+3],u-i),v-j)
    }}
  }else assert.deepEqual(s.section,cfg.line)
  return {scene,second,cfg,meta,model:surface(scene)}
}

function tilt(scene,model,cam){
  /*
   * Keep the existing oblique camera and depth test, applying height
   * amplification about the scene centre only for the projection.
   */
  const z=(x,y)=>model.z(x,y)*cam.exaggeration
  const v=camera(scene,{...cam,span:cam.width,corner:0,step:1,focus:cam.center},z)
  const {scan,vertical,f,g,sy}=v
  const base=Buffer.alloc(W*H*3),zbuf=new Float32Array(W*H).fill(NaN)
  for(let i=0;i<W;i++){
    const {x,y,back,front}=scan(i)
    const n=Math.ceil((front-back)*sy*1.6)
    let prev=vertical(back,z(x+g*back,y+f*back))
    assert(prev<0,'Far crop at '+i)
    for(let k=1;k<=n;k++){
      const d=mix(back,front,k/n),row=vertical(d,z(x+g*d,y+f*d))
      for(let j=Math.max(0,Math.ceil(prev-.5));j<Math.min(H,Math.ceil(row-.5));j++){
        const dep=d-(front-back)/n*(row-j-.5)/(row-prev)
        const a=x+dep*g,b=y+dep*f,idx=j*W+i
        zbuf[idx]=model.z(a,b)
        for(let c=0;c<3;c++)base[idx*3+c]=Math.round(scene.sample(a,b,c))
      }
      prev=row
    }
    assert(prev>=H,'Near crop at '+i)
  }
  assert(zbuf.every(Number.isFinite))
  return {base,zbuf,project:(x,y)=>v.project(x,y).slice(0,2)}
}

function paint(frame,scene,model,cam,mode){
  /*
   * Keep the aerial pixels in register with the cutaway. A single physical
   * radius defines the lens, its edge and the falloff of the contour ink.
   */
  const {base,zbuf}=frame, [cx,cy]=cam.center
  const metres=cam.width/W
  const photo=Buffer.alloc(base.length),weights=new Float32Array(W*H)
  const isCastle=scene.s.kind==='castle', terrainOnly=mode==='relief'||mode==='residual'
  const theta=cam.pitch*Math.PI/180, rot=(cam.rotation||0)*Math.PI/180
  const f=Math.cos(rot),g=Math.sin(rot),mid=model.z(cx,cy)
  const {focus,radius}=settings[scene.s.kind]
  const [fx,fy]=frame.project(...focus)
  const lightInk=[242,230,202],shadowInk=[38,34,27]
  const z=scene.soft
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const idx=W*j+i, k=3*idx
    const h=zbuf[idx], u=(i+.5-W/2)*metres
    const v=((j+.5-H/2)*metres+(h-mid)*cam.exaggeration*Math.cos(theta))/Math.sin(theta)
    const x=cx+u*f+v*g,y=cy-u*g+v*f
    const dx=(z(x+1,y)-z(x-1,y))*.5,dy=(z(x,y+1)-z(x,y-1))*.5
    const local=scene.z(x,y)-model.sky(x,y)
    const fine=scene.z(x,y)-z(x,y)
    const hill=Math.tanh(3.8*(dx+dy*.68))
    const offset=Math.tanh((local-.46*fine)*1.95)
    const texture=Math.tanh(fine*9)
    const t=clamp((h-scene.lo)/(scene.hi-scene.lo))
    const r=Math.hypot(i+.5-fx,j+.5-fy)*metres/radius
    const inside=mode==='wide'&&r<1
    const lens=inside||mode==='residual'||mode==='lens'
    const l=base[k]*.26+base[k+1]*.62+base[k+2]*.12
    const shade=lens?.55+.346*offset+.11*texture+.125*hill:
      .19+.50*t+.22*hill+.15*offset+.075*texture
    const relief=clamp(shade)
    const contrast=isCastle?1.26:1.55
    const bias=isCastle?96:140
    const lum=(l-bias)*contrast+(isCastle?95:125)
    const grain=((Math.sin(i*12.9898+j*78.233)*43758.5453)%1)*4
    for(let c=0;c<3;c++){
      const ink=mix(shadowInk[c],lightInk[c],relief)+grain
      const natural=lum+(base[k+c]-l)*(mode==='wide'?.52:.79)+[11,7,-1][c]
      let val
      if(lens||terrainOnly)val=ink
      else if(mode==='wide')val=natural*.78+10
      else if(mode==='angle')val=mix(natural,ink,.44)*(.86+.38*hill+.16*offset)
      else if(mode==='section')val=mix(natural,ink,.55)*(.85+.28*hill)
      else val=natural
      photo[k+c]=Math.round(clamp(val,6,251))
    }
    const edge=clamp((1.85-r)*.93)
    weights[idx]=mode==='lens'?.26:mode==='wide'?(inside?.26:edge*.08):mode==='relief'?.50+.22*edge:
      mode==='angle'?.23+.66*edge:mode==='section'?.54:mode==='detail'&&isCastle?.18*edge:0
  }
  const clean=terrainOnly||mode==='lens'?Buffer.from(photo):base
  const lines=Buffer.from(photo)
  isolines({photo:lines,zbuf})
  for(let i=0;i<lines.length;i++)photo[i]=Math.round(mix(photo[i],lines[i],weights[Math.floor(i/3)]))
  return {photo,clean}
}

const red='#ff3719',white='#fffeef'
const dot=(p,r,colour=red,edge=white,w=3)=>`<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${colour}" stroke="${edge}" stroke-width="${w}"/>`
const path=(d,stroke,w,more='')=>`<path d="${d}" stroke="${stroke}" stroke-width="${w}" ${more}/>`
function route(points,project){
  let d=''
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i]
    const n=Math.ceil(Math.hypot(u-x,v-y)*3)
    for(let k=i===1?0:1;k<=n;k++){
      const pt=project(mix(x,u,k/n),mix(y,v,k/n))
      d+=(d?'L':'M')+pt.map(a=>a.toFixed(2)).join(',')
    }
  }
  return d
}

function gradient(id,p,q,colour,weights){
  const stops=weights.map(([t,alpha])=>`<stop offset="${t}" stop-color="${colour}" stop-opacity="${alpha}"/>`)
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}">${stops.join('')}</linearGradient>`
}

function feature(scene,project,mode){
  /*
   * Keep the evidence visible between marks. In the field comparison the
   * displaced reference strokes sit outside the picked line, not on it.
   */
  const {s}=scene,castle=s.kind==='castle',p=project(...s.pin)
  let marks=''
  if(castle){
    const evidence=mode==='detail'||mode==='residual'
    for(const [i,t] of [s.trace[0],s.trace[2]].entries()){
      const q=project(...t),vx=q[0]-p[0],vy=q[1]-p[1],len=Math.hypot(vx,vy)
      const dir=i===0?-1:1,dist=evidence?dir*48:0
      const x=-vy/len*dist,y=vx/len*dist
      const id='run'+i
      const shades=evidence?[[0,0],[.2,.92],[.6,.89],[1,0]]:[[0,.96],[.35,.93],[.73,.63],[1,0]]
      marks+=gradient(id,p,q,red,shades)
      const line=route([s.pin,t],project)
      const ink='url(#'+id+')'
      const start='<g transform="translate('+x+' '+y+')">'
      marks+=start+path(line,ink,evidence?5.7:mode==='wide'?9:8.5)+'</g>'
    }
    if(!evidence&&mode!=='wide')marks+=dot(p,10,red,white,3)
  }else{
    const line=route(s.trace,project)
    const [left,right]=[s.trace[0],s.trace[2]].map(pt=>project(...pt))
    marks+=gradient('town',left,right,red,[[0,.99],[.4,.93],[.84,.61],[1,.48]])
    marks+=path(line,'url(#town)',7.8,'stroke-dasharray="31 13"')
  }
  return marks
}

function layer(scene,cfg,cam,mode,project){
  const {s}=scene,castle=s.kind==='castle',p=project(...s.pin)
  const [a,b]=cfg.line
  const q=project(...b)
  let marks=''
  if(mode==='wide'||mode==='relief'||mode==='angle'||mode==='lens'){
    if(mode==='wide'){
      const at=project(...cfg.focus),r=cfg.radius*W/cam.width
      marks+=dot(at,r,'none',white,3)

    }
    marks+=feature(scene,project,mode==='lens'?'wide':mode)
  }else if(mode==='section'){
    const start=project(...a,scene.z(...a)),end=project(...b,scene.z(...b))
    let curve='M'+start,ribs=''
    for(let i=1;i<=b[0]-a[0];i++){
      const x=a[0]+i, pt=project(x,a[1],scene.z(x,a[1]))
      curve+='L'+pt
      if(i%2===0)ribs+='M'+pt[0]+','+start[1]+'L'+pt
      if(i%10===0&&x<b[0])marks+=path('M'+pt[0]+','+(start[1]-8)+'v16',white,2.4)
    }
    marks+=gradient('fall',start,[start[0],end[1]],red,[[0,.03],[1,.54]])
    marks+=path(curve+'V'+start[1]+'Z','none',0,'fill="url(#fall)"')
    marks+=path(ribs,red,1.9,'opacity=".48"')
    marks+=path('M'+start+'H'+end[0]+'V'+end[1],white,2.7)
    marks+=gradient('profile',start,end,red,[[0,.76],[.55,.97],[1,1]])
    marks+=path(curve,'url(#profile)',7)+dot(start,12)+dot(end,9,white,red,5)
  }else if(castle){
    marks+=feature(scene,project,mode)
    marks+=path('M'+p+'L'+q,white,2.7)
    for(let i=1;i<8;i++)marks+=path('M'+mix(p[0],q[0],i/8)+','+(p[1]-8)+'v16',white,2.4)
    marks+=dot(p,12)+dot(q,9,white,red,5)
  }else{
    for(const [x,y,r] of s.patches){
      const xy=project(x,y),size=r*W/cam.width
      marks+=dot(xy,size,'none',white,3.8)
      marks+=path('M'+xy[0]+','+(xy[1]-size-7)+'v14',red,5)
    }
  }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><g fill="none" stroke-linecap="round" stroke-linejoin="round">${marks}</g></svg>`)
}

function order(kind){
  return ['wide',...(kind==='castle'?['residual','detail']:['detail','compare']),'relief','angle','section']
}
async function render(entry){
  const {scene,second,cfg,meta,model}=await inputs(entry)
  const out=join(entry,'fieldbook')
  for(const name of ['images','clean'])fs.mkdirSync(join(out,name),{recursive:true})
  const frames=[],tiles=[]
  let lens
  for(const [i,mode] of order(scene.s.kind).entries()){
    const src=mode==='compare'?second:scene
    const cam=cfg[mode]||(mode==='relief'?cfg.wide:cfg.detail)
    const frame=cam.rotation?tilt(src,model,cam):terrain(src,model,cam)
    const {photo,clean}=paint(frame,src,model,cam,mode)
    const overlay=layer(src,cfg,cam,mode,frame.project)
    const name='0'+(i+1)+'-'+mode+'.jpg'
    const save=async (image,file)=>{
      const jpg=await image.jpeg({quality:94,chromaSubsampling:'4:4:4'}).toBuffer()
      fs.writeFileSync(join(out,file),jpg)
      return hash(jpg)
    }
    if(mode==='wide'){
      const inner=paint(frame,src,model,cam,'lens')
      const art=layer(src,cfg,cam,'lens',frame.project)
      const [x,y]=frame.project(...cfg.focus)
      const radius=cfg.radius*W/cam.width
      lens={x:x/W,y:y/H,radius:radius/W,
        marked:await save(sharp(inner.photo,{raw}).composite([{input:art}]),'lens.jpg'),
        plain:await save(sharp(inner.clean,{raw}),'lens-clean.jpg')}
    }
    const file='images/'+name,original='clean/'+name
    const sha256=await save(sharp(photo,{raw}).composite([{input:overlay}]),file)
    const cleanSha256=await save(sharp(clean,{raw}),original)
    frames.push({mode,cam,file,clean:original,sha256,cleanSha256,overlay:hash(overlay),pin:frame.project(...scene.s.pin)})
    tiles.push({input:await sharp(join(out,file)).resize(690,460).toBuffer(),left:i%2*696,top:Math.floor(i/2)*466})
  }
  await sharp({create:{width:1386,height:1392,channels:3,background:'#f5f4ef'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(join(out,'preview.jpg'))
  const files=['fieldbook.cjs','render.cjs','contours.cjs','study.cjs']
  const manifest={sensitivity:'public',meta,frames,lens,section:cfg.line,rawEnds:cfg.rawEnds,frame:[W,H],
    processing:'Ortho and grid aligned on 1 m cells. White contours on a mixture of 1.25 m and 3.6 m Gaussian smoothing (68:32), every metre, heavier at 5. Cutaway: relative relief, same scale as surrounding photo. Residual: binomial-smoothed grid minus 12 m sigma Gaussian background with fine-scale texture, pale positive. In Ryn’s paired close-ups the fading strokes sit 48 pixels off the trace to expose the ground. Orthographic, grid north up except angle view, rotated clockwise by camera rotation. Tilt in degrees above horizontal. Profile samples use original terrain cells, 1 m apart, ticks every 10 m. Marked and unmarked views share projection.',
    renderers:Object.fromEntries(files.map(f=>[f,hash(fs.readFileSync(join(__dirname,f)))]))}
  fs.writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2))
}

async function main(dirs){
  assert(dirs.length)
  for(const dir of dirs)await render(dir)
}
if(require.main===module)main(process.argv.slice(2)).catch(err=>{console.error(err);process.exitCode=1})
module.exports={order,settings,layer,inputs,render}
