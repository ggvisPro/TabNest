import assert from 'node:assert/strict'
import {analyze, canReopen, cleanImport, day, defaults, safeReason, web} from '../extension/core.js'

const now=10*day
const sample={id:1,windowId:1,groupId:-1,active:false,status:'complete',lastAccessed:day}
for (const url of ['https://example.org/song','chrome://settings/','chrome://extensions/','file:///sample.txt','about:blank']){
  const older={...sample,url,audible:true}
  const newer={...sample,url,id:2,lastAccessed:now}
  assert.equal(safeReason(older),'')
  assert.equal(safeReason(newer),'')
  const result=analyze([older,newer],defaults,now)
  assert.deepEqual(result.extra,[older])
  assert.deepEqual(result.idle,[older])
  assert.ok(canReopen(url))
  for(const flag of [{active:true},{pinned:true},{incognito:true},{splitViewId:0},{status:'loading'},{pendingUrl:url}]){
    const shielded={...older,...flag}
    assert.ok(safeReason(shielded))
    assert.deepEqual(analyze([shielded,newer],defaults,now).extra,[newer])
  }
}
assert.ok(safeReason({...sample,url:'https://video.example.org/',audible:true},{sites:['example.org']}))
for (const url of ['data:text/plain,hello','blob:https://example.org/id','javascript:void(0)','chrome://quit/','file://remote/share']){
  assert.equal(safeReason({...sample,url}),'')
  assert.equal(canReopen(url),false)
}
for (const url of ['chrome://settings/','file:///sample.txt','javascript:void(0)']){
  assert.equal(web(url),false)
  assert.throws(()=>cleanImport({format:'tabnest-1',items:[{name:'local',tabs:[{url}]}]}))
}
console.log('Tab protection checks passed')
