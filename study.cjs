const assert = require('node:assert/strict')
const fs = require('node:fs')
const {join} = require('node:path')
const {createHash} = require('node:crypto')
const sharp = require('sharp')
const {load} = require('./render.cjs')

const hash = data => createHash('sha256').update(data).digest('hex')
const rad = Math.PI / 180
const W = 1800, H = 1200
const clamp = (v,lo=0,hi=1) => Math.min(hi,Math.max(lo,v))
const mix = (a,b,f) => a+(b-a)*f
const smooth = x => clamp(x)**2*(3-2*clamp(x))
const cameras = {
  castle:{center:[210,152],span:128,rotation:190,pitch:26,corner:1.75,step:16,focus:[210,150]},
  market:{center:[183,207],span:159,rotation:57,pitch:26,corner:1.75,step:17.25,focus:[181,205]}
}

function surface(scene){
  /*
   * Keep small DEM facets out of the glancing light. Three scales of
   * the same ground model give a continuous slope and broad valley shading.
   */
  const n=scene.s.size
  function blur(radius){
    const data=new Float64Array(n*n), tmp=new Float64Array(n*n)
    const r=Math.ceil(3*radius)
    const w=Array.from({length:2*r+1},(_,i)=>Math.exp(-((i-r)**2)/(2*radius*radius)))
    const sum=w.reduce((a,b)=>a+b)
    for(let y=0;y<n;y++) for(let x=0;x<n;x++){
      let total=0
      for(let d=-r;d<=r;d++)total+=scene.z(x+d,y)*w[d+r]
      tmp[n*y+x]=total/sum
    }
    for(let y=0;y<n;y++) for(let x=0;x<n;x++){
      let total=0
      for(let d=-r;d<=r;d++)total+=tmp[clamp(y+d,0,n-1)*n+x]*w[d+r]
      data[n*y+x]=total/sum
    }
    return (x,y)=>{
      x=clamp(x,0,n-1.00001)
      y=clamp(y,0,n-1.00001)
      const i=Math.floor(x), j=Math.floor(y), p=i+n*j
      return mix(mix(data[p],data[p+1],x-i),mix(data[p+n],data[p+n+1],x-i),y-j)
    }
  }
  const fine=blur(1.25), broad=blur(3.6), sky=blur(12)
  const z=(x,y)=>mix(fine(x,y),broad(x,y),.32)
  return {z,sky}
}

function camera(scene,cam,z){
  const [a,b]=cam.center, sx=W/cam.span
  assert([a,b,cam.span,cam.pitch,cam.rotation,cam.step,cam.corner,...cam.focus].every(Number.isFinite))
  assert(cam.span>0&&cam.step>0&&cam.pitch>0&&cam.pitch<90&&cam.corner>=0&&cam.corner<cam.step)
  assert(a>0&&b>0&&a<scene.s.size-1&&b<scene.s.size-1)
  const f=Math.cos(cam.rotation*rad), g=Math.sin(cam.rotation*rad)
  assert(Math.abs(f*g)>1e-6)
  const sy=sx*Math.sin(cam.pitch*rad), sz=sx*Math.cos(cam.pitch*rad)
  const mid=z(a,b)
  const vertical=(depth,h)=>H/2+sy*depth-sz*(h-mid)
  function project(x,y){
    const depth=g*(x-a)+f*(y-b)
    return [W/2+sx*(f*(x-a)-g*(y-b)),vertical(depth,z(x,y)),depth]
  }
  const n=scene.s.size-1
  function scan(i){
    const u=(i+.5-W/2)/sx, x=a+f*u, y=b-g*u
    const l=-x/g, r=(n-x)/g, t=-y/f, bottom=(n-y)/f
    const back=Math.max(Math.min(l,r),Math.min(t,bottom))
    const front=Math.min(Math.max(l,r),Math.max(t,bottom))
    return {x,y,back,front}
  }
  return {project,vertical,scan,sy,f,g}
}

function raster(scene,cam,model,view){
  /*
   * Walk each ray from the back to the front. Evaluate continuous ground
   * coordinates at the pixel centre, keeping a depth buffer for the grid.
   */
  const clay=Buffer.alloc(W*H*3), photo=Buffer.alloc(W*H*3)
  const depths=new Float32Array(W*H).fill(-Infinity)
  const {f,g,vertical,scan,sy}=view, {z,sky}=model
  const {lo,hi,sample}=scene
  for(let i=0;i<W;i++){
    const {x,y,back,front}=scan(i)
    const num=Math.ceil((front-back)*sy*1.6)
    let prev=0
    for(let k=0;k<=num;k++){
      const d=mix(back,front,k/num)
      const row=vertical(d,z(x+g*d,y+f*d))
      if(!k){assert(row<0,'Insufficient far margin');prev=row;continue}
      const first=Math.max(0,Math.ceil(prev-.5)), last=Math.min(H,Math.ceil(row-.5))
      for(let j=first;j<last;j++){
        const dep=d-(front-back)/num*(row-j-.5)/(row-prev)
        const u=x+g*dep,v=y+f*dep,h=z(u,v)
        const dx=(z(u+1,v)-z(u-1,v))*.5
        const dy=(z(u,v+1)-z(u,v-1))*.5
        const slope=(f+g*.6)*dx+(f*.6-g)*dy
        const fill=(h-lo)/(hi-lo)
        const local=h-sky(u,v)
        const grey=clamp(209+23*fill+29*Math.tanh(2.6*slope)+8*Math.tanh(local*.75)-45*(dx*dx+dy*dy),133,245)
        const idx=j*W+i
        depths[idx]=dep
        const a=sample(u,v,0),b=sample(u,v,1),c=sample(u,v,2)
        const l=.25*a+.64*b+.11*c
        const middle=scene.s.kind==='castle'?95:145
        const paper=clamp(143+(l-middle)*1.02+(grey-219)*.96,32,243)
        for(let band=0;band<3;band++){
          const tint=band===2?-2:0
          clay[3*idx+band]=Math.round(grey+tint)
          const channel=band===0?a:band===1?b:c
          photo[3*idx+band]=Math.round(clamp(paper+.65*(channel-l)+tint,0,255))
        }
      }
      prev=row
    }
    assert(prev>=H,'Insufficient near margin')
  }
  assert(depths.every(Number.isFinite),'Unpainted ground')
  return {clay,photo,depths}
}

function linework(scene,cam,view,depths){
  /*
   * Lay both directions along the recorded arms. Ryn is slightly oblique,
   * so forcing a right angle here would make the red trace miss the lattice.
   */
  const market=scene.s.kind==='market'
  const m=scene.s.trace
  const origin=m[1]
  function unit([x,y]){
    const a=x-origin[0], b=y-origin[1], r=Math.hypot(a,b)
    return [a/r,b/r]
  }
  const u=unit(m[2]), v=unit(m[0])
  const xy=(a,b)=>[origin[0]+u[0]*a+v[0]*b,origin[1]+u[1]*a+v[1]*b]
  function projectLine(p,q){
    const steps=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/.25)
    const arcs=[]
    let path=''
    for(let i=0;i<=steps;i++){
      const [x,y,d]=view.project(mix(p[0],q[0],i/steps),mix(p[1],q[1],i/steps))
      const outside=x<0||y<0||x>=W||y>=H
      if(outside||depths[Math.floor(y)*W+Math.floor(x)]-d>1.3){
        if(path)arcs.push(path)
        path=''
      }else path+=(path?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)
    }
    if(path)arcs.push(path)
    return arcs.join('')
  }
  let grid='', line=''
  const extent=market?[-70,139]:[-68,120]
  for(let i=-4;i<=8;i++){
    const d=i*cam.step, [a,b]=extent
    grid+=projectLine(xy(a,d),xy(b,d))+projectLine(xy(d,a),xy(d,b))
  }
  function trimmed(a,b,dist){
    const t=dist/Math.hypot(a[0]-b[0],a[1]-b[1])
    return [mix(a[0],b[0],t),mix(a[1],b[1],t)]
  }
  function append(a,b){
    const segment=projectLine(a,b)
    assert(segment.length>0&&!segment.slice(1).includes('M'),'Interrupted feature')
    line+=line?segment.replace(/^M/,'L'):segment
  }
  const last=m.length-1, trim=cam.corner
  let start=market?trimmed(m[0],m[1],trim):m[0]
  for(let i=1;i<=last;i++){
    if(i===last&&!market){append(start,m[i]);break}
    const a=trimmed(m[i],m[i-1],trim), b=trimmed(m[i],m[i===last?1:i+1],trim)
    append(start,a)
    start=a
    for(let k=1;k<=14;k++){
      const t=k/14
      const next=a.map((v,j)=>mix(mix(v,m[i][j],t),mix(m[i][j],b[j],t),t))
      append(start,next)
      start=next
    }
  }
  if(market)line+='Z'
  const [x,y]=view.project(...cam.focus)
  const frame=(body)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${body}</svg>`)
  const guides=frame(`<path d="${grid}" fill="none" stroke="#fd382e" stroke-width="2.6"/>`)
  const trace=frame(`<path d="${line}" stroke="#ff2017" stroke-width="5.3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`)
  return {guides,trace,x,y}
}

const raw={width:W,height:H,channels:3}

async function draw(entry,folder){
  const scene=await load(entry)
  const cam=cameras[scene.s.kind]
  assert(scene.s.trace.length===(scene.s.kind==='market'?5:3))
  const source=JSON.parse(fs.readFileSync(join(entry,'source.json'),'utf8')).series
  assert(source.credit&&source.model&&source.photo&&source.map&&source.boundsEN.length===4)
  const model=surface(scene)
  const view=camera(scene,cam,model.z)
  const {clay,photo,depths}=raster(scene,cam,model,view)
  const {guides,trace,x,y}=linework(scene,cam,view,depths)
  const grid=await sharp(guides).ensureAlpha().raw().toBuffer()
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const r=Math.hypot((i-x)/705,(j-y)/352)
    grid[(W*j+i)*4+3]=Math.round(grid[(W*j+i)*4+3]*.48*smooth(1.16-r))
  }
  fs.mkdirSync(folder,{recursive:true})
  const files=[]
  for(const [name,data] of [['relief',clay],['aerial',photo]]){
    const layers=[{input:grid,raw:{...raw,channels:4}},{input:trace}]
    const result=await sharp(data,{raw}).composite(layers).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toBuffer()
    const file=scene.s.kind+'-'+name+'.jpg'
    fs.writeFileSync(join(folder,file),result)
    files.push({file,hash:hash(result)})
  }
  const manifest={sensitivity:'public',source,files,cam,grid:scene.s.gridHash,photo:scene.s.orthoHash,
    scene:hash(fs.readFileSync(join(entry,'scene.json'))),renderer:hash(fs.readFileSync(__filename)),
    frame:[W,H],type:'derived-visualization',heightFactor:1,strokePx:5.3,
    method:'Orthographic. Rotation clockwise in raster coordinates; pitch above horizontal. Ground smoothed with 1.25 m and 3.6 m Gaussian kernels, mixed 68:32. 1.75 m corner trims in ink only. Grid follows local axes, not a feature. No labels or markers.',
    loader:hash(fs.readFileSync(join(__dirname,'render.cjs'))),sharp:sharp.versions.sharp,
    trace:scene.s.trace,screen:scene.s.trace.map(pt=>view.project(...pt).slice(0,2))}
  fs.writeFileSync(join(folder,scene.s.kind+'.json'),JSON.stringify(manifest,null,2))
}

async function main(dirs){
  assert(dirs.length)
  for(const entry of dirs)await draw(entry,join(__dirname,'studies','red-thread'))
}
if(require.main===module)main(process.argv.slice(2)).catch(err=>{console.error(err);process.exitCode=1})
module.exports={draw,camera,surface,cameras,linework,raster}
