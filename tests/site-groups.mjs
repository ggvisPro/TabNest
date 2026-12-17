import assert from 'node:assert/strict'
import {defaults} from '../extension/core.js'
import {canJoinSite,minimum,siteTargets,sitePlans,siteKey,autoJoinSite,groupSites,undoSiteGroups} from '../extension/site-groups.js'

const make=(id,props={})=>({id,index:id,groupId:-1,windowId:1,url:'https://example.org/'+id,status:'complete',...props})
const first=make(1,{active:true}),second=make(2)
assert.equal(defaults.autoGroup,true)
assert.equal(minimum(defaults),2)
assert.equal(minimum({groupMin:3}),3)
assert.equal(minimum({groupMin:0}),2)
assert.ok(canJoinSite(first))
for(const invalid of [{incognito:true},{pinned:true},{splitViewId:0},{groupId:1},{pendingUrl:'https://example.org/wait'},
    {url:'chrome://newtab/'},{url:'file:///sample.txt'},{status:'loading'}]){
  assert.equal(canJoinSite(make(3,invalid)),false)
}
assert.equal(canJoinSite(make(4,{url:'https://video.example.org/'}),{sites:['example.org']}),false)
const inGroup=make(5,{groupId:7,group:{title:'example.org'}})
const other=make(6,{url:'https://video.example.org/',groupId:7})
assert.equal(siteTargets([inGroup,other]).size,0)
assert.equal(siteTargets([{...inGroup,group:{title:'收藏'}}]).size,0)
assert.equal(siteTargets([{...inGroup,group:{title:'example.org',shared:true}}]).size,0)
const targets=siteTargets([inGroup])
assert.equal(targets.get(siteKey(first)),7)
const anotherWindow=make(7,{windowId:2})
assert.equal(sitePlans([first,anotherWindow],new Map(),defaults).length,0)
assert.equal(sitePlans([first,anotherWindow],new Map(),defaults,1).length,2)
assert.equal(sitePlans([first],targets,defaults)[0].groupId,7)
assert.deepEqual(sitePlans([first,second,inGroup,anotherWindow],targets,defaults)[0].items,[first,second])

let tabs=[first,second],groups=[]
const find=id=>tabs.find(t=>t.id===id)
globalThis.chrome={
  windows:{get:async()=>({type:'normal',tabs:structuredClone(tabs)})},
  tabGroups:{
    query:async()=>structuredClone(groups),
    get:async id=>groups.find(g=>g.id===id),
    move:async()=>{},
    update:async(id,patch)=>Object.assign(groups.find(g=>g.id===id),patch)
  },
  tabs:{
    get:async id=>structuredClone(find(id)),
    group:async({tabIds,groupId,createProperties})=>{
      if(groupId===undefined){
        groupId=groups.length+10
        groups.push({id:groupId,windowId:createProperties.windowId})
      }
      for(const id of tabIds)find(id).groupId=groupId
      return groupId
    },
    ungroup:async ids=>{for(const id of [ids].flat())find(id).groupId=-1}
  }
}
const join=(t,waiting=[])=>autoJoinSite(t.id,t.windowId,t.url,defaults,async()=>new Set(waiting),{})
await join(first,[second.id])
assert.equal(groups.length,0)
await Promise.all([join(first),join(second)])
assert.equal(groups.length,1)
assert.equal(groups[0].title,'example')
assert.equal(first.groupId,second.groupId)
const third=make(3)
tabs.push(third)
await join(third)
assert.equal(third.groupId,first.groupId)
const fourth=make(4)
tabs.push(fourth)
const result=await groupSites([fourth],defaults)
assert.equal(result.count,1)
assert.equal(fourth.groupId,first.groupId)
await undoSiteGroups(result.changed)
assert.equal(fourth.groupId,-1)
assert.equal(third.groupId,10)
assert.equal((await groupSites([{...fourth,url:'https://example.org/stale'}],defaults,1)).count,0)
const fifth=make(8)
tabs.push(fifth)
await join(fifth)
assert.equal(fifth.groupId,10)
assert.equal(fourth.groupId,-1)
// A burst of cross-site links can temporarily inherit one group. The
// original group must remain identifiable while the other links are pending.
const links=[9,10,11].map(id=>make(id,{groupId:10,url:'https://video.example.org/'+id}))
tabs.push(...links)
for(const [i,t] of links.entries()){
  await autoJoinSite(t.id,t.windowId,t.url,{...defaults,rightmost:false},
    async()=>new Set(links.slice(i+1).map(p=>p.id)),{inherited:10})
}
assert.ok(links.every(t=>t.groupId===11))
assert.equal(groups[1].title,'video')
groups[0].title='手工保留'
groups[0].color='pink'
const next=make(12)
tabs.push(next)
await join(next)
assert.equal(next.groupId,10)
assert.equal(groups[0].title,'手工保留')
assert.equal(groups[0].color,'pink')
assert.equal(first.groupId,10)
delete globalThis.chrome
console.log('Site groups, exact windows, thresholds, manual groups, stale tabs and undo passed')
