import {defaults,groupBy,host,protectedSite,web} from './core.js'
import {siteInfo,savePreset} from './site-names.js'
import {describeTabs,rememberGroup,recordEdit,forgetGroup} from './group-labels.js'

// Moving a tab into a group neither closes it nor replaces its contents.
// Allow the visible tab, but never take a tab out of an existing group.
export function canJoinSite(t,settings=defaults,committed=false){
  return t.groupId===-1&&!t.pinned&&!t.incognito&&!(t.splitViewId>=0)&&!t.pendingUrl&&
    (committed||t.status!=='loading')&&web(t.url)&&!protectedSite(t.url,settings)
}
export const siteKey=t=>t.windowId+'|'+host(t.url)
export const minimum=settings=>[1,2,3].includes(settings.groupMin)?settings.groupMin:defaults.groupMin

// Display names and colours never define which host a new tab belongs to.
export function siteTargets(tabs){
  const targets=new Map()
  for(const [id,members] of groupBy(tabs.filter(t=>t.groupId>=0),t=>t.groupId)){
    const first=members[0],name=first.group?.siteHost||first.group?.title
    if(!name||first.group.shared)continue
    if(!members.every(t=>web(t.url)&&host(t.url)===name&&
      (!t.pendingUrl||web(t.pendingUrl)&&host(t.pendingUrl)===name)))continue
    const key=siteKey(first)
    if(!targets.has(key))targets.set(key,id)
  }
  return targets
}

// Use all live tabs to recognize existing groups, but only the requested
// rows as candidates. In particular, a search must not pull in hidden matches.
export function sitePlans(rows,targets,settings,min=2,committed=false){
  const plans=[]
  const available=rows.filter(t=>canJoinSite(t,settings,committed))
  for(const [key,items] of groupBy(available,siteKey)){
    const groupId=targets.get(key)
    if(groupId===undefined&&items.length<min)continue
    items.sort((a,b)=>a.index-b.index)
    plans.push({windowId:items[0].windowId,name:host(items[0].url),groupId,items})
  }
  return plans
}

// Automatic navigation events, the popup and the manager may arrive together.
let queue=Promise.resolve()
function serial(task){
  const result=queue.then(task)
  queue=result.catch(()=>{})
  return result
}

async function windowState(windowId){
  const [win,groups]=await Promise.all([
    chrome.windows.get(windowId,{populate:true}),chrome.tabGroups.query({windowId})
  ])
  if(win.type!=='normal'||win.incognito)return []
  const byId=new Map(groups.map(g=>[g.id,g]))
  return describeTabs(win.tabs.map(t=>({...t,group:byId.get(t.groupId)})))
}

async function apply(plan,settings,min,newId){
  const {windowId,name,groupId}=plan
  const existing=groupId!==undefined
  // A page might have moved or joined a manual group since the snapshot.
  const fresh=await Promise.all(plan.items.map(t=>chrome.tabs.get(t.id).catch(()=>null)))
  const items=fresh.filter((t,i)=>t&&t.windowId===windowId&&t.url===plan.items[i].url&&
    canJoinSite(t,settings,newId!==undefined))
  if(items.length<(existing?1:min)||newId!==undefined&&!items.some(t=>t.id===newId))return []
  const ids=items.map(t=>t.id)
  let label
  if(existing){
    const group=await chrome.tabGroups.get(groupId)
    if(group.windowId!==windowId||group.shared)return []
    const live=await windowState(windowId)
    if(siteTargets(live).get(windowId+'|'+name)!==groupId)return []
    label=group.title
    if(group.collapsed&&items.some(t=>t.active))await chrome.tabGroups.update(groupId,{collapsed:false})
  }
  const id=await chrome.tabs.group(existing?{tabIds:ids,groupId}:{tabIds:ids,createProperties:{windowId}})
  if(!existing){
    const info=siteInfo(name,items)
    label=info.name
    await chrome.tabGroups.update(id,{title:label,color:info.color})
    await rememberGroup({id,title:label,color:info.color},name,info.source)
    if(newId!==undefined&&settings.rightmost){
      // Only a newly created group may move to the end of the window.
      await chrome.tabGroups.move(id,{index:-1}).catch(()=>{})
    }
  }
  return items.map(t=>({id:t.id,url:t.url,windowId,groupId:id,label}))
}

export function autoJoinSite(tabId,windowId,url,settings,isWaiting,marker){
  return serial(async()=>{
    let tabs=await windowState(windowId)
    let incoming=tabs.find(t=>t.id===tabId)
    // A link can inherit the opener's group before its destination is known.
    // Only change that new tab, and only if we still recognize the site group.
    if(incoming&&incoming.groupId>=0&&incoming.groupId===marker.inherited){
      const peers=tabs.filter(t=>t.id!==tabId&&t.groupId===marker.inherited)
      // Several links opened in one gesture can all temporarily inherit the
      // same group. Judge the original group by its settled members only.
      const waiting=await isWaiting(peers)
      const original=peers.filter(t=>!waiting.has(t.id))
      const first=original[0]
      if(!first||siteTargets(original).get(siteKey(first))!==marker.inherited||
        protectedSite(first.url,settings))return
      incoming=await chrome.tabs.get(tabId)
      if(incoming.windowId!==windowId||incoming.groupId!==marker.inherited||
        incoming.url!==url||!canJoinSite({...incoming,groupId:-1},settings,true))return
      if(host(first.url)===host(url)){
        if(settings.rightmost&&peers.at(-1).index>incoming.index)
          await chrome.tabs.move(tabId,{index:peers.at(-1).index})
        return
      }
      await chrome.tabs.ungroup(tabId)
      if(settings.rightmost)await chrome.tabs.move(tabId,{index:-1})
      tabs=await windowState(windowId)
      incoming=tabs.find(t=>t.id===tabId)
    }
    if(!incoming||incoming.url!==url||!canJoinSite(incoming,settings,true))return
    const targets=siteTargets(tabs)
    const key=siteKey(incoming)
    // After the first group exists, leave pages that were manually ungrouped alone.
    let candidates=[incoming]
    if(!targets.has(key)){
      const peers=tabs.filter(t=>t.id!==tabId&&canJoinSite(t,settings,true)&&siteKey(t)===key)
      const waiting=await isWaiting(peers)
      candidates.push(...peers.filter(t=>!waiting.has(t.id)))
    }
    const [plan]=sitePlans(candidates,targets,settings,minimum(settings),true)
    if(plan)await apply(plan,settings,minimum(settings),tabId)
  })
}

export function groupSites(items,settings,min=2){
  return serial(async()=>{
    const changed=[]
    let groups=0
    for(const [windowId,batch] of groupBy(items,t=>t.windowId)){
      const expected=new Map(batch.map(t=>[t.id,t.url]))
      const tabs=await windowState(windowId).catch(()=>[])
      const rows=tabs.filter(t=>expected.has(t.id)&&expected.get(t.id)===t.url)
      for(const plan of sitePlans(rows,siteTargets(tabs),settings,min)){
        try{
          const result=await apply(plan,settings,min)
          if(result.length){changed.push(...result);groups++}
        }catch{ /* A drag or a closed window must not affect other sites. */ }
      }
    }
    return {count:changed.length,groups,changed}
  })
}

export function undoSiteGroups(items){
  return serial(async()=>{
    let count=0
    for(const [windowId,batch] of groupBy(items,t=>t.windowId)){
      const expected=new Map(batch.map(t=>[t.id,t]))
      const tabs=await windowState(windowId).catch(()=>[])
      const ids=tabs.filter(t=>{
        const old=expected.get(t.id)
        return old&&old.url===t.url&&old.groupId===t.groupId&&t.groupId>=0&&
          !t.group?.shared&&t.group?.title===old.label&&!t.pendingUrl
      }).map(t=>t.id)
      if(ids.length){
        await chrome.tabs.ungroup(ids)
        count+=ids.length
      }
    }
    return {count}
  })
}

// Revisit 1.4 domain labels on upgrade and refine provisional labels after
// page titles arrive. Leave user edits, unrelated groups and shared groups alone.
async function refreshLabels(windowId){
  const tabs=await windowState(windowId)
  const targets=siteTargets(tabs)
  for(const [id,members] of groupBy(tabs.filter(t=>t.group?.siteHost),t=>t.groupId)){
    const group=members[0].group,domain=group.siteHost
    if(group.shared||targets.get(siteKey(members[0]))!==id)continue
    if(group.tracked&&group.siteSource==='manual')continue
    const info=siteInfo(domain,members)
    const canImprove=group.siteSource==='legacy'||group.siteSource==='host'||
      (group.siteSource!=='manual'&&info.source==='brand')
    const changed=canImprove&&(group.title!==info.name||group.color!==info.color)
    if(!changed&&group.tracked&&group.siteSource!=='legacy')continue
    const fresh=await chrome.tabGroups.get(id).catch(()=>null)
    if(!fresh||fresh.shared||fresh.windowId!==windowId||fresh.title!==group.title||fresh.color!==group.color)continue
    if(changed){
      await chrome.tabGroups.update(id,{title:info.name,color:info.color})
      await rememberGroup({id,title:info.name,color:info.color},domain,info.source)
    }else{
      await rememberGroup(group,domain,group.siteSource==='legacy'?info.source:group.siteSource)
    }
  }
}

export function watchSiteGroups(){
  const timers=new Map()
  function run(job){
    serial(job).catch(()=>console.warn('标签组状态发生变化，已跳过本次名称更新'))
  }
  function schedule(id){
    clearTimeout(timers.get(id))
    timers.set(id,setTimeout(()=>{
      timers.delete(id)
      run(()=>refreshLabels(id))
    },320))
  }
  async function refreshAll(){
    await savePreset()
    const windows=await chrome.windows.getAll({windowTypes:['normal']})
    for(const w of windows)if(!w.incognito)schedule(w.id)
  }
  chrome.runtime.onInstalled.addListener(()=>run(refreshAll))
  chrome.runtime.onStartup.addListener(()=>run(refreshAll))
  chrome.tabGroups.onCreated.addListener(group=>schedule(group.windowId))
  chrome.tabGroups.onUpdated.addListener(group=>run(()=>recordEdit(group)))
  chrome.tabGroups.onRemoved.addListener(group=>run(()=>forgetGroup(group.id)))
  chrome.tabs.onUpdated.addListener((id,change,tab)=>{
    if(!tab.incognito&&tab.groupId>=0&&(change.title||change.status==='complete'))schedule(tab.windowId)
  })
}
