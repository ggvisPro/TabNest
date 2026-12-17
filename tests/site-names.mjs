import assert from 'node:assert/strict'
import {colors,matches} from '../extension/core.js'
import {commonTitle,hostColor,labelSites,siteInfo} from '../extension/site-names.js'
import {describeTabs} from '../extension/group-labels.js'
import {siteKey,siteTargets} from '../extension/site-groups.js'
import preset from '../extension/site-preset.js'

const pages=(...titles)=>titles.map((title,i)=>({title,url:'https://example.org/'+i,windowId:4,groupId:-1}))
const examples=pages('第一章 - 阅读馆','第二章 | 阅读馆','第三章')
assert.deepEqual(preset,{})
assert.deepEqual(siteInfo('github.com',examples),{name:'GitHub',color:'grey',source:'brand'})
assert.equal(siteInfo('www.youtube.com').color,'red')
assert.equal(siteInfo('docs.google.com').name,'Google 文档')
assert.equal(siteInfo('chatgpt.com.example.org').source,'host')
assert.equal(siteInfo('news.github.com').source,'host')
assert.equal(siteInfo('m.example.org').name,'example')
assert.equal(siteInfo('linux.do').name,'LINUX DO')
assert.equal(siteInfo('example.org',examples).color,siteInfo('example.org').color)
assert.ok(colors.includes(siteInfo('example.org').color))
assert.equal(commonTitle(examples),'阅读馆')
assert.equal(commonTitle(pages('(2) Reader • First','Reader ｜ Second')),'Reader')
assert.equal(commonTitle(pages('First - Reader','Second - Reader','Third - Other','Fourth')),'')
assert.equal(commonTitle(pages('First - Reader','First - Reader')),'')
assert.equal(commonTitle(pages('First - Reader','Second - Reader').map(t=>({...t,url:examples[0].url}))),'')
for(const label of ['登录','Home','加载中','example.org','Article 2026','<tag>','📖 书架']){
  assert.equal(commonTitle(pages('First - '+label,'Second - '+label)),'')
}
labelSites(examples)
assert.ok(examples.every(t=>t.siteName==='阅读馆'&&matches(t,'阅读馆')))
assert.ok(matches(examples[2],'example.org 第三章'))
assert.equal(labelSites([{url:'chrome://newtab/'}])[0].siteName,undefined)

globalThis.chrome={storage:{}}
const old={title:'example.org',color:hostColor('example.org')}
const member=(group,url=examples[0].url)=>({groupId:1,windowId:4,group:{...group},url})
const [legacy]=await describeTabs([member(old)])
assert.equal(legacy.group.siteSource,'legacy')
assert.equal(siteTargets([legacy]).get(siteKey(legacy)),1)
for(const group of [{...old,shared:true},{...old,title:'手动分组'},{...old,color:colors.find(c=>c!==old.color)}]){
  const [t]=await describeTabs([member(group)])
  assert.equal(t.group.siteSource,undefined)
}
const mixed=await describeTabs([member(old),member(old,'https://video.example.org/')])
assert.equal(siteTargets(mixed).size,0)
assert.equal(mixed[0].group.siteHost,undefined)
delete globalThis.chrome
console.log('Site names, colours, title consensus, searchable labels and legacy groups passed')
