const assert = require('node:assert/strict')
const fs = require('node:fs')
const crypto = require('node:crypto')
const sharp = require('sharp')
const {join} = require('node:path')
const hash = data => crypto.createHash('sha256').update(data).digest('hex')

async function render(input) {
  /*
   * Keep the same centre and projection as the manually inspected viewport.
   * Another screenshot can have a different zoom, crop or credit line.
   */
  const source = fs.readFileSync(input)
  assert.equal(hash(source), '7841d27e352a3564a09dc0c1b728da05a2b66720d2b1cd7be438a959053e3704')
  const meta = await sharp(source).metadata()
  assert.equal(meta.width, 1600)
  assert.equal(meta.height, 1340)
  const overlay = fs.readFileSync(join(__dirname, 'overlay.svg'))
  const view = await sharp(source).extract({left:352,top:430,width:860,height:626}).resize(1720,1252).png().toBuffer()
  const credits = await sharp(source).extract({left:777,top:1295,width:397,height:45}).resize(836).png().toBuffer()
  const result = await sharp({create:{width:1720,height:1252,channels:3,background:'#10251f'}})
    .composite([{input:view,top:0,left:0},{input:overlay,top:0,left:0},{input:credits,top:1252-95,left:1720-836}])
    .jpeg({quality:95,chromaSubsampling:'4:4:4'}).toBuffer()
  fs.writeFileSync(join(__dirname,'castrum-ryn.jpg'),result)
  console.log(hash(result))
}
render(process.argv[2]).catch(err=>{console.error(err);process.exitCode=1})
