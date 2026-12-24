import assert from 'node:assert/strict'
import {defaults} from '../extension/core.js'
import {fingerprint} from '../extension/site-names.js'
import {readingPage,refreshReader} from '../extension/reader.js'

const doc='https://example.org/team/notes/first'
const page={id:42,windowId:7,url:doc,title:'第一篇',status:'complete',groupId:12}
const calls=[]
let current
const preset={[await fingerprint('example.org')]:['笔记','green','reader']}
globalThis.chrome={
  storage:{local:{get:async()=>({siteAliases:preset})}},
  tabs:{get:async id=>{assert.equal(id,42);return current},reload:async(...args)=>calls.push(args)}
}

for(const tail of ['', '/', '?view=read', '#chapter', '?from=share#title']){
  assert.equal(readingPage(doc+tail,'第一篇',true),true,tail)
}
for(const tail of ['/edit','/e%64it','/history','?mode=edit','?action=editor','?edit=1',
  '?editMode=true','?is_edit=1','#edit','#/editor','#?mode=edit','/create','/draft']){
  assert.equal(readingPage(doc+tail,'第一篇',true),false,tail)
}
for(const name of ['编辑中','正在保存','未保存','编辑器','保存失败','草稿','Unsaved changes','Editing page']){
  assert.equal(readingPage(doc,name,true),false,name)
}
for(const path of ['/','/team/book','/dashboard/team/file','/team/new/x','/api/share/doc','/team/book/a/b']){
  assert.equal(readingPage('https://example.org'+path,'第一篇',true),false,path)
}
assert.equal(readingPage('file:///folder/book/page','',true),false)

async function check(expected,old={},changes={},settings={}){
  calls.length=0
  const t={...page,...old}
  current={...t,active:true,...changes}
  await refreshReader(t,{...defaults,...settings})
  assert.deepEqual(calls,expected?[[42,{bypassCache:true}]]:[])
}
await check(true)
for(const state of [{status:'loading'},{discarded:true},{pendingUrl:doc+'/edit'},
  {incognito:true},{pinned:true},{splitViewId:4},{title:'正在编辑'}]){
  await check(false,state)
  await check(false,{},state)
}
for(const state of [{active:false},{windowId:9},{url:doc+'?another'}])await check(false,{},state)
for(const settings of [{reuse:false},{sites:['example.org']},{refreshReaders:false,refreshSites:['example.org']}]){
  await check(false,{},{},settings)
}
const other={url:'https://video.example.org/story',title:'笔记'}
await check(false,other)
await check(false,other,{}, {refreshSites:['example.org']})
await check(true,other,{}, {refreshSites:['video.example.org']})
await check(false,{...other,url:other.url+'?mode=edit'},{},{refreshSites:['video.example.org']})
delete globalThis.chrome
console.log('Reader URL, draft, focus and exact-host refresh rules passed')
