const {join}=require('node:path')
const {render}=require('./fieldbook.cjs')
const {publishLocal}=require('./publish-local.cjs')
const {readdirSync,existsSync}=require('node:fs')
async function build(){
  const root=join(__dirname,'entries')
  const dirs=readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory())
  for(const entry of dirs){
    const dir=join(root,entry.name)
    if(!existsSync(join(dir,'story.json')))continue
    await render(dir)
    publishLocal(dir)
  }
}
build().catch(err=>{console.error(err);process.exitCode=1})
