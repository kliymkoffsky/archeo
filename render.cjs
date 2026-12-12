const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const assert = require('node:assert/strict')
const sharp = require('sharp')

const N = 1600
const hash = data => createHash('sha256').update(data).digest('hex')
const clamp = (x, min=0, max=1) => Math.min(max, Math.max(min, x))
const lerp = (a,b,t) => a+(b-a)*t
const at = (data,side,x,y,c=0,stride=1) => {
  /*
   * Coordinates reference pixel centres. Reprojection happens before import.
   * Edge replication is only for the shading stencil along the crop margin.
   */
  x=clamp(x,0,side-1.00001)
  y=clamp(y,0,side-1.00001)
  const i=Math.floor(x), j=Math.floor(y), k=(i+j*side)*stride+c
  const p=k+side*stride
  return lerp(lerp(data[k],data[k+stride],x-i),lerp(data[p],data[p+stride],x-i),y-j)
}

async function load(entry) {
  const local = file => fs.readFileSync(path.join(entry,file))
  const s = JSON.parse(local('scene.json'))
  const grid=local('inputs/elevation.f32'), image=local('inputs/ortho.png')
  assert.equal(hash(grid),s.gridHash)
  assert.equal(hash(image),s.orthoHash)
  assert(Number.isInteger(s.size) && s.size>=100 && s.size<=6000 && s.metresPerCell===1)
  assert(Number.isInteger(s.photoScale) && s.photoScale>0 && s.photoScale<=10)
  assert.equal(grid.length,s.size*s.size*4)
  const heights=new Float32Array(s.size*s.size)
  for(let k=0;k<heights.length;k++) heights[k]=grid.readFloatLE(k*4)
  assert(heights.every(h=>Number.isFinite(h)&&h>-500&&h<9000))
  assert(['castle','market'].includes(s.kind))
  assert((s.valley.length>2 || s.valley.length===0) && s.trace.length>1)
  for(const p of [s.pin,...s.trace,...s.valley,...s.section]){
    assert(p.length===2 && p.every(v=>Number.isFinite(v)&&v>=0&&v<s.size))
  }
  if(s.kind==='castle')assert(s.trace.some(p=>p[0]===s.pin[0]&&p[1]===s.pin[1]))
  for(const key of ['context','detail','angle']){
    const [x,y,w]=s.views[key]
    assert([x,y,w].every(Number.isFinite) && w>0 && Math.min(x,y)>=w/2 && Math.max(x,y)+w/2<=s.size)
  }
  assert(heights.some(h=>h!==heights[0]))
  assert(Number.isFinite(s.contourStepM)&&Number.isFinite(s.verticalExaggeration))
  assert(s.verticalExaggeration>0 && s.verticalExaggeration<=5 && s.contourStepM>=1)
  assert(s.section.length===0 || (s.section.length===2 && s.section[0].every((v,i)=>v===s.pin[i])))
  if(s.patches)assert(s.patches.every(([x,y,r])=>[x,y,r].every(Number.isFinite)&&x>=0&&y>=0&&x<s.size&&y<s.size&&r>0&&r<50))
  const side=s.size*s.photoScale
  const {data,info}=await sharp(image).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[side,side,3])
  const z=(x,y)=>at(heights,s.size,x,y)
  const sample=(x,y,c)=>at(data,side,(x+.5)*s.photoScale-.5,(y+.5)*s.photoScale-.5,c,3)
  const sorted=heights.slice().sort()
  const asset=s.kind==='market'?'building-store.svg':'building-castle.svg'
  const icon=fs.readFileSync(path.join(__dirname,'assets',asset),'utf8').trim()
  assert(/^<svg [^>]+><path [^>]+\/><\/svg>$/.test(icon))
  const symbol=icon.slice(icon.indexOf('<path'),icon.indexOf('</svg>')).replace('currentColor','#fffcec')
  return {s,z,sample,soft:smoothed(z,s.size),lo:sorted[0],hi:sorted[sorted.length-1],
    mark:ribbon(s.trace,3,s.kind==='market'),channel:s.valley.length?ribbon(roundStream(roundStream(s.valley)),3):null,symbol,icon}
}

function smoothed(z,n){
  /*
   * Smooth only the cartographic lines so the 1 m raster cells do not lend
   * implausible precision to contour wiggles or tree-filtering artefacts.
   */
  const temp=new Float64Array(n*n), out=new Float64Array(n*n)
  const weights=[1,6,15,20,15,6,1]
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    for(let i=-3;i<=3;i++)temp[n*y+x]+=weights[3+i]*z(x+i,y)/64
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    for(let i=-3;i<=3;i++)out[n*y+x]+=weights[3+i]*temp[n*clamp(y+i,0,n-1)+x]/64
  }
  return (x,y)=>at(out,n,x,y)
}

const earth=[[14,31,76],[19,65,123],[34,122,158],[110,174,175],[199,201,158],[236,191,119],[255,223,174]]
const styles={
  fusion:{tint:.33,light:.68,lines:.98},
  relief:{tint:.88,light:.87,lines:.90},
  detail:{tint:.19,light:.5,lines:.83},
  angle:{tint:.52,light:1.04,lines:.97}
}
function paint(scene,x,y,out,k,mode,pxPerM){
  /*
   * Terrain is sampled on the same ground point as the colour image.
   * Keep the photo legible in shadows and the crests clear of blown highlights.
   */
  const {s,sample,z,lo,hi,soft}=scene, style=styles[mode]
  const h=z(x,y), sh=soft(x,y)
  const dx=(soft(x+1,y)-soft(x-1,y))*.5,dy=(soft(x,y+1)-soft(x,y-1))*.5
  const g=Math.hypot(dx,dy)
  const local=h-.25*(z(x+6,y)+z(x-6,y)+z(x,y+6)+z(x,y-6))
  const lighting=.43*Math.tanh(3.2*(dx+dy*.70))+.23*Math.tanh(local*1.65)
  const shade=1+style.light*lighting
  const band=clamp((sh-lo)/(hi-lo),0,.999999)*(earth.length-1)
  const lower=Math.floor(band)
  const level=Math.round(sh/s.contourStepM)
  const major=level%5===0
  const distance=Math.abs(sh-s.contourStepM*level)*pxPerM/Math.max(.0001,g)
  const line=clamp((major?1.67:1.01)-distance)
  const keyline=clamp((major?3.02:2.1)-distance)
  const a=sample(x,y,0),b=sample(x,y,1),c=sample(x,y,2)
  const luminance=.26*a+.61*b+.13*c
  for(let i=0;i<3;i++){
    const photo=lerp(luminance,i===0?a:i===1?b:c,1.08)
    const land=lerp(earth[lower][i],earth[lower+1][i],band-lower)
    const raw=lerp((photo-76)*1.13+76,land,style.tint)*shade
    const base=raw>183?183+69*(1-Math.exp((183-raw)/69)):raw
    let v=lerp(base,16,keyline*.33*style.lines)
    v=lerp(v,i===2?205:252,line*style.lines*(major?.92:.67))
    out[k+i]=clamp(Math.round(v),0,255)
  }
  ink(scene,x,y,out,k,mode)
}

function hachures(scene,project,mode){
  /*
   * Short, tapered downhill strokes are sampled on the steep valley flanks.
   * They describe natural relief, never a conjectural perimeter or structure.
   */
  if(mode==='angle')return ''
  const {s,soft}=scene
  let d=''
  const spacing=mode==='detail'?3.1:4.7
  for(let y=7;y<s.size-6;y+=spacing){
    for(let x=7;x<s.size-6;x+=spacing){
      const u=x+Math.sin(7*x+y)*spacing*.25,v=y+Math.sin(13*y-x)*spacing*.25
      const a=soft(u-2,v)-soft(u+2,v),b=soft(u,v-2)-soft(u,v+2)
      const grad=Math.hypot(a,b)/4
      if(grad<.22 || soft(u,v)<scene.lo+2)continue
      const len=spacing*clamp(grad*1.6,.38,1.08)
      const dx=a*len/(grad*4),dy=b*len/(grad*4)
      const [x0,y0]=project(u,v),[x1,y1]=project(u+dx,v+dy)
      const w=mode==='detail'?1.5:1.25
      const l=Math.max(1,Math.hypot(x0-x1,y0-y1))
      const offsX=(y0-y1)*w/l,offsY=(x1-x0)*w/l
      d+='M'+[x0+offsX,y0+offsY]+'L'+[x0-offsX,y0-offsY]+'L'+[x1,y1]+'Z'
    }
  }
  return '<path d="'+d+'" opacity=".65" fill="#192d27"/>'
}
function roundStream(points){
  /*
   * Cut corners only on the approximate watercourse. The picked earthwork
   * vertices and the hypothetical square must remain fixed in ground space.
   */
  const line=[points[0]]
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i]
    for(const t of [.25,.75])line.push([lerp(x,u,t),lerp(y,v,t)])
  }
  line.push(points.at(-1))
  return line
}

function ribbon(points,width,loop=false){
  /*
   * Distance to the union of closed segments yields a C0 ground-space ribbon
   * with round joins. The path's vertex stays fixed through a sharp turn.
   * Keep running length for a consistent band pattern even on tilted ground.
   */
  const spans=[]
  let length=0
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1], dx=points[i][0]-x, dy=points[i][1]-y
    const l=Math.hypot(dx,dy)
    assert(l>.01)
    spans.push({x,y,ux:dx/l,uy:dy/l,l,start:length})
    length+=l
  }
  assert(Number.isFinite(width)&&width>0&&spans.length>0)
  if(loop)assert.deepEqual(points[0],points.at(-1))
  const period=loop?length/Math.max(1,Math.round(length/9)):10
  const tiles=new Map()
  for(const seg of spans){
    const x2=seg.x+seg.ux*seg.l,y2=seg.y+seg.uy*seg.l
    for(let i=Math.floor((Math.min(seg.x,x2)-width)/12); i<=Math.floor((Math.max(seg.x,x2)+width)/12);i++){
      for(let j=Math.floor((Math.min(seg.y,y2)-width)/12); j<=Math.floor((Math.max(seg.y,y2)+width)/12);j++){
        const key=i+1024*j
        if(!tiles.has(key))tiles.set(key,[])
        tiles.get(key).push(seg)
      }
    }
  }
  return function sample(x,y){
    const spans=tiles.get(Math.floor(x/12)+1024*Math.floor(y/12))
    if(!spans)return null
    let dist=width*width,position=-1
    for(const s of spans){
      const vx=x-s.x,vy=y-s.y,along=clamp(vx*s.ux+vy*s.uy,0,s.l)
      const d=(vx-s.ux*along)**2+(vy-s.uy*along)**2
      if(d<dist){
        dist=d
        position=s.start+along
      }
    }
    if(position<0)return null
    return [Math.sqrt(dist),position,period]
  }
}

function ink(scene,x,y,out,k,mode){
  /*
   * Both traces are drawn on the heightfield before hidden-surface removal.
   * Keep the market sketch off the crop-mark detail so that readers can
   * examine the air photo independently of the proposed reconstruction.
   */
  const stream=scene.channel?.(x,y)
  const trace=mode==='detail'&&scene.s.kind==='market'?null:scene.mark(x,y)
  if(!stream&&!trace)return
  const factor=mode==='detail'?.78:mode==='angle'?.94:1
  const mix=(rgb,weight)=>{
    for(let i=0;i<3;i++)out[k+i]=Math.round(lerp(out[k+i],rgb[i],clamp(weight)))
  }
  if(stream){
    const d=stream[0]/factor
    mix([11,66,103],(1.81-d)*5)
    mix([157,246,254],(1.54-d)*5)
    mix([0,179,232],(1.05-d)*6)
  }
  if(trace){
    const [edge,t,period]=trace
    const d=edge/factor
    const open=scene.s.kind==='market'
    const pos=Math.abs((t+period*.5)%period-period*.5)
    const alpha=open?.29+.71*clamp((.38*period-pos)*4):1
    mix([255,246,192],clamp((2.44-d)*4)*alpha)
    mix([255,62,18],clamp((2-d)*5)*alpha)
    mix([255,122,26],clamp((1.1-d)*4)*alpha*.8)
    if(!open)mix([255,244,197],clamp((.36-pos)*6)*clamp((1.98-d)*5))
  }
}

function overlay(scene,project,mode){
  /*
   * Keep the locator upright in every view. An offset link leaves the
   * observed turn itself visible under a hollow anchor.
   */
  const {s}=scene
  const [x,y]=project(...s.pin)
  const angle=mode==='angle'
  const shift=angle?[-83,-64]:s.kind==='market'?[70,-90]:[-75,-77]
  const [u,v]=shift
  const section=mode==='detail'&&s.section.length?sectionMark(scene,project):''
  let patches=''
  if(mode==='detail' && s.patches){
    patches=s.patches.map(([a,b,r])=>{
      const [x,y]=project(a,b)
      const scale=N/s.views.detail[2]
      return `<circle cx="${x}" cy="${y}" r="${r*scale}" fill="none" stroke="#fcf5c2" stroke-width="3"/>`
    }).join('')
  }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}">
    ${hachures(scene,project,mode)}
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">${section}${patches}</g>
    <g transform="translate(${x} ${y})">
      <path d="M${u} ${v}L0 0" stroke="#fff9dc" stroke-width="4"/>
      <circle r="14" fill="#ff492b" stroke="#fff9dc" stroke-width="4"/>
      <circle r="5" fill="#fff9dc"/>
      <g transform="translate(${u} ${v})">
        <circle r="45" fill="#ff492b" stroke="#fff9dc" stroke-width="4"/>
        <g transform="translate(-29 -30) scale(2.42)">${scene.symbol}</g>
      </g>
    </g>
  </svg>`)
}
function sectionMark(scene,project){
  const [a,b]=scene.s.section.map(pt=>project(...pt))
  const path='M'+[a[0]+18,a[1]]+'L'+b
  return `<path d="${path}" stroke="#0a2226" stroke-width="5" opacity=".65"/>
    <path d="${path}" stroke="#fff7df" stroke-width="3"/>
    <circle cx="${b[0]}" cy="${b[1]}" r="9" stroke="#fff7df" stroke-width="3.5" fill="#123131"/>`
}
function topDown(scene,mode){
  const [cx,cy,width]=scene.s.views[mode==='detail'?'detail':'context']
  const step=width/N
  const project=(x,y)=>[N/2+(x-cx)/step,N/2+(y-cy)/step]
  const pixels=Buffer.alloc(N*N*3)
  for(let j=0;j<N;j++) for(let i=0;i<N;i++){
    paint(scene,cx+(i+.5-N/2)*step,cy+(j+.5-N/2)*step,pixels,3*(N*j+i),mode,1/step)
  }
  return {pixels,project,marks:overlay(scene,project,mode)}
}

function oblique(scene){
  /*
   * Traverse the camera from far to near. The last visible surface covers
   * distant slopes. Require source imagery for every output pixel.
   */
  const [cx,cy,width]=scene.s.views.angle
  const g=.54, f=Math.sqrt(1-g*g)
  const scale=N/width, pitch=.625
  const vz=scale*Math.sqrt(1-pitch*pitch)*scene.s.verticalExaggeration
  const mid=(scene.lo+scene.hi)*.5
  const Y=(depth,h)=>800+depth*scale*pitch-(h-mid)*vz
  const project=(x,y)=>[800+scale*(f*(x-cx)-g*(y-cy)),Y(g*(x-cx)+f*(y-cy),scene.z(x,y))]
  const pixels=Buffer.alloc(N*N*3)
  for(let i=0;i<N;i++){
    const u=(i+.5-800)/scale, n=scene.s.size-1
    const front=Math.min((n-cx-u*f)/g,(n-cy+u*g)/f)
    const back=Math.max((-cx-u*f)/g,(-cy+u*g)/f)
    const col=Buffer.alloc(3),steps=Math.ceil((front-back)*scale*2)
    let prev=0
    for(let k=0;k<=steps;k++){
      const dep=lerp(back,front,k/steps),x=cx+u*f+dep*g,y=cy-u*g+dep*f
      const sy=Math.round(Y(dep,scene.z(x,y)))
      if(k===0){assert(sy<0,'Extend terrain beyond far edge');prev=sy-1}
      if(sy>prev&&sy>=0&&prev<N){
        paint(scene,x,y,col,0,'angle',scale*pitch)
        for(let l=Math.max(0,prev+1);l<=Math.min(N-1,sy);l++){
          const idx=(l*N+i)*3
          for(let c=0;c<3;c++)pixels[idx+c]=col[c]
        }
      }
      prev=sy
    }
    assert(prev>=N,'Extend terrain beyond near edge')
  }
  return {pixels,project,marks:overlay(scene,project,'angle')}
}
async function render(entry){
  const scene=await load(entry)
  const source=JSON.parse(fs.readFileSync(path.join(entry,"source.json"),"utf8")).series
  assert(source.photo && source.model && source.credit && source.dates.length===2)
  const dest=path.join(entry,'series')
  fs.mkdirSync(dest,{recursive:true})
  const files=[]
  for(const [i,mode] of ['fusion','relief','detail','angle'].entries()){
    const frame=mode==='angle'?oblique(scene):topDown(scene,mode)
    const pin=frame.project(...scene.s.pin)
    assert(pin.every(v=>Number.isFinite(v)&&v>170&&v<N-30))
    const result=await sharp(frame.pixels,{raw:{width:N,height:N,channels:3}})
      .composite([{input:frame.marks}]).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toBuffer()
    const file='0'+(i+1)+'-'+mode+'.jpg'
    fs.writeFileSync(path.join(dest,file),result)
    files.push({file,sha256:hash(result),pin,overlayHash:hash(frame.marks)})
  }
  const tiles=await Promise.all(files.map(async ({file},i)=>({
    input:await sharp(path.join(dest,file)).resize(700,700).png().toBuffer(),
    top:Math.floor(i/2)*706,left:(i%2)*706
  })))
  await sharp({create:{width:1406,height:1406,channels:3,background:'#f4f1e7'}})
    .composite(tiles).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toFile(path.join(entry,'preview.jpg'))
  fs.writeFileSync(path.join(dest,'manifest.json'),JSON.stringify({
    files,pixels:[N,N],sensitivity:'public',source,
    processing:'Photo texture weights 67%, 12%, 81% and 53% before hillshading. 1 m contours, heavier at 5 m. Tapered lines show steep slopes. Orange denotes a hypothesis, blue a valley where present. Marked ribbon widths are symbolic. No subsurface geometry.',
    angle:{view:'Looking northwest from the southeast, orthographic oblique. No subsurface geometry.',verticalExaggeration:scene.s.verticalExaggeration},
    symbol:hash(Buffer.from(scene.icon)),scene:scene.s,renderer:hash(fs.readFileSync(__filename)),sharp:sharp.versions.sharp
  },null,2))
}

async function main(directories){
  assert(directories.length,'Specify at least one entry directory')
  for(const entry of directories)await render(entry)
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1})
module.exports={load,topDown,oblique,overlay,smoothed,ribbon}
