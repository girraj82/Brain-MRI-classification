const ort = require('onnxruntime-node')
const sharp = require('sharp')
const labels = ['Glioma','Meningioma','No tumor','Pituitary']
const size = 224, area = size ** 2
let session
async function predict(bytes, explain=false) {
  const image = sharp(bytes,{limitInputPixels:16000000})
  const meta = await image.metadata()
  if (!['jpeg','png'].includes(meta.format) || meta.pages>1) throw Error('Invalid format')
  const rgb = await image.rotate().removeAlpha().toColourspace('srgb').resize(size,size,{fit:'fill'}).raw().toBuffer()
  const x = new Float32Array(area*3)
  for(let c=0;c<3;c++) for(let i=0;i<area;i++)
    x[c*area+i]=(rgb[i*3+c]/255-[.485,.456,.406][c])/[.229,.224,.225][c]
  const net = await (session ??= ort.InferenceSession.create(__dirname+'/model.onnx',{intraOpNumThreads:4}))
  let cam
  async function run(data){
    const output = await net.run({[net.inputNames[0]]:new ort.Tensor('float32',data,[1,3,size,size])})
    const scores=Array.from(output.probs.data)
    if(scores.length!==4 || !scores.every(x=>x>=0 && x<=1) ||
       Math.abs(scores.reduce((a,b)=>a+b)-1)>1e-5) throw Error('Unexpected model output')
    if(!cam){
      const start=scores.indexOf(Math.max(...scores))*49
      cam=Array.from(output.cams.data.slice(start,start+49))
    }
    return scores
  }
  const scores=await run(x)
  const top=scores.indexOf(Math.max(...scores))
  const drops=[]
  if(explain) for(let j=0;j<16;j++){
    const masked=x.slice()
    for(let c=0;c<3;c++) for(let y=0;y<56;y++){
      const start=c*area+(Math.floor(j/4)*56+y)*size+j%4*56
      masked.fill(0,start,start+56)
    }
    drops.push(scores[top]-(await run(masked))[top])
  }
  return {labels,scores,top,drops,cam,width:meta.width,height:meta.height,model:'david-b59/brain-tumor-classifier@7047d90'}
}
module.exports={predict,labels}
