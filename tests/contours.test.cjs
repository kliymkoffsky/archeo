const assert=require('node:assert/strict')
const {test}=require('node:test')
const {join}=require('node:path')
const {readFileSync}=require('node:fs')
const {createHash}=require('node:crypto')
const sharp=require('sharp')
const {load}=require('../render.cjs')
const {surface}=require('../study.cjs')
const {view,plan,slope,annotate}=require('../contours.cjs')
const dir=join(__dirname,'../entries/001-castrum-ryn')
const read=name=>readFileSync(join(dir,'contours',name))
const hash=buf=>createHash('sha256').update(buf).digest('hex')

test('Ryn contours cross the east section at the expected heights',async()=>{
  const scene=await load(dir)
  const model=surface(scene)
  const {project}=view(model,plan)
  const {data}=await sharp(read('01-plan.jpg')).raw().toBuffer({resolveWithObject:true})
  const offsets=[5.488,17.896,25.404,31.525,36.647,41.691,46.356,50.978,56.092,63.139,70.111,74.8]
  for(const [k,d] of offsets.entries()){
    assert(Math.abs(model.z(185+d,150)-(102-k))<.001)
    const [x,y]=project(185+d,150)
    const index=3*(Math.floor(y)*1800+Math.floor(x))
    assert(data[index]>165&&data[index+1]>165)
  }
  assert.throws(()=>view(model,{...plan,pitch:0}))
})

test('Profiles, overlays, source frames and actual outputs agree',async()=>{
  const m=JSON.parse(read('manifest.json'))
  const scene=await load(dir)
  const model=surface(scene)
  assert.equal(scene.s.gridHash,m.gridHash)
  assert.equal(scene.s.orthoHash,m.photoHash)
  for(const [file,sha] of m.renderers)assert.equal(hash(readFileSync(join(__dirname,'..',file))),sha)
  for(const [k,cam] of [plan,slope].entries()){
    const item=m.files[k]
    const {project}=view(model,cam)
    assert.deepEqual(item.cam,cam)
    for(const f of [item.clean,item.result])assert.equal(hash(read(f.file)),f.sha256)
    const svg=annotate(scene,cam,project)
    assert.equal(hash(svg),item.overlay)
    assert.doesNotMatch(svg.toString(),/<text|shadow|gradient|<image/i)
    assert.equal(svg.toString().match(/v14/g).length,7)
    const {data,info}=await sharp(read(item.result.file)).raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height],m.frame)
    for(const [x,y] of scene.s.section){
      const [a,b]=project(x,y,scene.z(x,y))
      const idx=(Math.floor(b)*info.width+Math.floor(a))*3
      assert(data[idx]>230)
      assert(x===185?data[idx+1]<100:data[idx+1]>220)
    }
    if(cam===slope)for(let x=187;x<264;x++){
      const [a,b]=project(x,150,scene.z(x,150))
      const idx=(Math.floor(b)*info.width+Math.floor(a))*3
      assert(data[idx]>220&&data[idx+1]<110)
    }
  }
})
