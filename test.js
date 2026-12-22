const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const server=require('./server')
test('MRI inference and HTTP validation',async t=>{
  server.listen(0,'127.0.0.1')
  await require('node:events').once(server,'listening')
  t.after(()=>server.close())
  const url='http://127.0.0.1:'+server.address().port
  const post=(route,body)=>fetch(url+route,{method:'POST',body})
  assert.equal((await fetch(url+'/model.onnx')).status,404)
  assert.equal((await post('/predict','bad')).status,400)
  assert.equal((await post('/predict',Buffer.alloc(8388609))).status,413)
  for(const i of [1,2,3,4,5,6,8,9]){
    const bytes=fs.readFileSync('samples/'+i+'.jpg')
    const r=await (await post('/predict',bytes)).json()
    assert.equal(r.scores.length,4)
    assert.ok(Math.abs(r.scores.reduce((a,b)=>a+b)-1)<1e-5)
    assert.equal(r.cam.length,49)
    assert.ok(r.cam.every(Number.isFinite))
    console.log(i,r.labels[r.top],r.scores[r.top])
    if(i===1){
      assert.ok(r.scores[0]>.99)
      const e=await (await post('/explain',bytes)).json()
      assert.equal(e.drops.length,16)
      assert.deepEqual(e.scores,r.scores)
    }
  }
})
test('evaluation counts false negatives and missing predictions',()=>{
  const report=require('./evaluate')([[1,1,0,0],[0,2,0,0],[0,1,0,0],[0,0,0,1]])
  assert.equal(report.accuracy,4/6)
  assert.equal(report.classes[0].recall,.5)
  assert.equal(report.classes[2].f1,0)
  assert.equal(report.classes[1].precision,.5)
})
