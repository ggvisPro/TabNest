import assert from 'node:assert/strict'

let receive
const calls=[]
const event={addListener(){}}
const windowInfo={id:8,focused:true,state:'normal'}
globalThis.chrome={
  runtime:{
    id:'test',getURL:path=>'chrome-extension://test/'+path,onInstalled:event,onStartup:event,
    onMessage:{addListener(fn){receive=fn}}
  },
  commands:{onCommand:event},storage:{session:{}},
  webNavigation:{onCommitted:event,onErrorOccurred:event},
  tabs:{
    onCreated:event,onRemoved:event,onUpdated:event,onDetached:event,
    async update(id,options){
      if(id===99)throw Error('Tab closed')
      calls.push(['activate',id,options])
      return {id,windowId:8,groupId:id===42?5:-1}
    }
  },
  tabGroups:{
    onCreated:event,onRemoved:event,onUpdated:event,
    async update(id,options){calls.push(['group',id,options])}
  },
  windows:{
    async get(id){assert.equal(id,8);return windowInfo},
    async update(id,options){calls.push(['focus',id,options])}
  }
}

await import('../extension/worker.js')
async function select(id){
  calls.length=0
  return new Promise(resolve=>{
    assert.equal(receive({type:'focusTab',id},{id:chrome.runtime.id},resolve),true)
  })
}
// A popup can be destroyed when Chrome moves focus. The worker must select
// the requested tab first and leave an already focused window alone.
assert.equal((await select(42)).error,undefined)
assert.deepEqual(calls,[['activate',42,{active:true}],['group',5,{collapsed:false}]])
windowInfo.focused=false
assert.equal((await select(7)).error,undefined)
assert.deepEqual(calls,[['activate',7,{active:true}],['focus',8,{focused:true}]])
windowInfo.state='minimized'
assert.equal((await select(8)).error,undefined)
assert.deepEqual(calls,[['activate',8,{active:true}],['focus',8,{state:'normal',focused:true}]])
for(const id of [99,undefined,-1]){
  assert.ok((await select(id)).error)
  assert.deepEqual(calls,[])
}
delete globalThis.chrome
console.log('Tab selection from the worker, focus ordering and stale targets passed')
