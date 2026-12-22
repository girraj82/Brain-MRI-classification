const fs=require('node:fs')
const path=require('node:path')
const {predict,labels}=require('./predict')
function metrics(matrix){
  const ratio=(a,b)=>b?a/b:0
  let hits=0,total=0
  const classes=matrix.map((row,i)=>{
    const tp=row[i], support=row.reduce((a,b)=>a+b)
    const predicted=matrix.reduce((a,r)=>a+r[i],0)
    hits+=tp
    total+=support
    return {label:labels[i],support,precision:ratio(tp,predicted),recall:ratio(tp,support),f1:ratio(2*tp,support+predicted)}
  })
  return {total,accuracy:ratio(hits,total),macroF1:classes.reduce((a,c)=>a+c.f1,0)/classes.length,classes,matrix}
}
async function evaluate(root){
  const matrix=labels.map(()=>labels.map(()=>0))
  const hashes=new Set()
  for(const [i,folder] of ['glioma','meningioma','notumor','pituitary'].entries()){
    const dir=path.join(root,folder)
    const files=fs.readdirSync(dir).filter(f=>/\.(png|jpe?g)$/i.test(f))
    if(!files.length)throw Error('Empty class '+folder)
    for(const file of files){
      const bytes=fs.readFileSync(path.join(dir,file))
      const digest=require('node:crypto').createHash('sha256').update(bytes).digest('hex')
      if(hashes.has(digest))throw Error('Duplicate image at '+file)
      hashes.add(digest)
      matrix[i][(await predict(bytes)).top]++
    }
  }
  console.log(JSON.stringify(metrics(matrix),null,2))
}
if(require.main===module)evaluate(process.argv[2]||'data/test')
module.exports=metrics
