const assert=require('node:assert/strict')
const {test}=require('node:test')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {createHash}=require('node:crypto')
const sharp=require('sharp')
const {inputs,order}=require('../fieldbook.cjs')
const {album}=require('../album.cjs')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')

for(const site of ['001-castrum-ryn','002-dzwonowo']){
  test(site+' has an aligned offline fieldbook',async()=>{
    const entry=join(__dirname,'..','entries',site)
    const get=file=>readFileSync(join(entry,'fieldbook',file))
    const {scene,meta,cfg}=await inputs(entry)
    const m=JSON.parse(get('manifest.json'))
    assert.deepEqual(m.meta,JSON.parse(JSON.stringify(meta)))
    assert.deepEqual(m.frames.map(f=>f.mode),order(scene.s.kind))
    assert.deepEqual(m.frames[1].cam,m.frames[2].cam)
    assert.deepEqual(m.frames[1].pin,m.frames[2].pin)
    assert.deepEqual(m.frames[0].cam,m.frames[3].cam)
    assert.deepEqual(m.section,cfg.line)
    assert.deepEqual(m.rawEnds,cfg.rawEnds)
    for(const [path,digest] of Object.entries(m.renderers))assert.equal(hash(readFileSync(join(__dirname,'..',path))),digest)
    assert.equal(hash(get('lens.jpg')),m.lens.marked)
    assert.equal(hash(get('lens-clean.jpg')),m.lens.plain)
    const page=get('index.html').toString()
    for(const frame of m.frames){
      assert.notEqual(frame.sha256,frame.cleanSha256)
      for(const [file,sha] of [[frame.file,frame.sha256],[frame.clean,frame.cleanSha256]]){
        const bytes=get(file)
        assert.equal(hash(bytes),sha)
        const jpg=await sharp(bytes).metadata()
        assert.deepEqual([jpg.width,jpg.height],[1800,1200])
        assert(page.includes(file))
      }
    }
    const story=JSON.parse(readFileSync(join(entry,'story.json')))
    const frames=m.frames.map(f=>{
      const [title,caption,alt]=story.labels[f.mode]
      return {...f,title,caption,alt}
    })
    const model={...story,frames,lens:m.lens,map:meta.map}
    assert.equal(album(model),page)
    assert.throws(()=>album({...model,lens:{x:1.2,y:.5,radius:.2}}))
    assert.throws(()=>album({...model,frames:frames.slice(0,4)}))
  })
}
