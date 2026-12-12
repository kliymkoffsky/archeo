const fs=require('node:fs')
const {join}=require('node:path')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const {album}=require('./album.cjs')

function publishLocal(entry){
  const dir=join(entry,'fieldbook')
  const book=JSON.parse(fs.readFileSync(join(entry,'story.json'),'utf8'))
  const m=JSON.parse(fs.readFileSync(join(dir,'manifest.json'),'utf8'))
  const verify=(file,digest)=>assert.equal(createHash('sha256').update(fs.readFileSync(join(dir,file))).digest('hex'),digest)
  const frames=m.frames.map(f=>{
    verify(f.file,f.sha256)
    verify(f.clean,f.cleanSha256)
    const [title,caption,alt]=book.labels[f.mode]
    return {...f,title,caption,alt}
  })
  verify('lens.jpg',m.lens.marked)
  verify('lens-clean.jpg',m.lens.plain)
  assert(book.posts.every(p=>p.length<=280))
  const page=album({...book,frames,lens:m.lens,map:m.meta.map})
  fs.writeFileSync(join(dir,'index.html'),page)
  fs.writeFileSync(join(dir,'posts.txt'),book.posts.join('\n\n——\n\n')+'\n')
}

if(require.main===module)for(const dir of process.argv.slice(2))publishLocal(dir)
module.exports={publishLocal}
