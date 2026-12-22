const http=require('node:http')
const fs=require('node:fs')
const {predict}=require('./predict')
let busy=false
const server=http.createServer(async(req,res)=>{
  function send(status,body,type='application/json'){
    res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
    res.end(type==='application/json'?JSON.stringify(body):body)
  }
  if(req.method==='GET' && req.url==='/') return send(200,fs.readFileSync(__dirname+'/index.html'),'text/html; charset=utf-8')
  if(req.method==='GET' && /^\/samples\/[12345689]\.jpg$/.test(req.url)) return fs.existsSync(__dirname+req.url) ? send(200,fs.readFileSync(__dirname+req.url),'image/jpeg') : send(404,{error:'Missing sample'})
  if(req.method!=='POST'||!['/predict','/explain'].includes(req.url)) return send(404,{error:'Unknown route'})
  if(busy) return send(429,{error:'Model busy. Try again shortly.'})
  busy=true
  try{
    const chunks=[]
    let length=0
    for await(const chunk of req){
      if((length+=chunk.length)>8388608) return send(413,{error:'Maximum image size is 8 MB.'})
      chunks.push(chunk)
    }
    const start=performance.now()
    const result=await predict(Buffer.concat(chunks),req.url==='/explain')
    send(200,{...result,ms:Math.round(performance.now()-start)})
  }catch(e){
    if(/image|format|pixel|buffer|jpeg|png/i.test(e.message)) send(400,{error:'Use a valid JPEG or PNG under 16 megapixels.'})
    else send(500,{error:'Inference failed. Check model.onnx and restart the server.'})
  }finally{busy=false}
})
if(require.main===module) server.listen(3210,'127.0.0.1',()=>console.log('BrainLens at http://127.0.0.1:3210'))
module.exports=server

