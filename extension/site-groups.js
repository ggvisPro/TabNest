import {colors,defaults,groupBy,host,protectedSite,web} from './core.js'

// Moving a tab into a group neither closes it nor replaces its contents.
// Allow the visible tab, but never take a tab out of an existing group.
export function canJoinSite(t,settings=defaults,committed=false){
  return t.groupId===-1&&!t.pinned&&!t.incognito&&!(t.splitViewId>=0)&&!t.pendingUrl&&
    (committed||t.status!=='loading')&&web(t.url)&&!protectedSite(t.url,settings)
}
export const siteKey=t=>t.windowId+'|'+host(t.url)
export const minimum=settings=>[1,2,3].includes(settings.groupMin)?settings.groupMin:defaults.groupMin

// A custom name, a different site in the same group or a shared group
// disqualifies the target. Never infer a group from a partial domain match.
export function siteTargets(tabs){
  const targets=new Map()
  for(const [id,members] of groupBy(tabs.filter(t=>t.groupId>=0),t=>t.groupId)){
    const first=members[0],name=first.group?.title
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

function siteColor(name){
  let value=0
  for(const ch of name)value=(value*31+ch.charCodeAt(0))>>>0
  return colors[value%colors.length]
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
  return win.tabs.map(t=>({...t,group:byId.get(t.groupId)}))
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
  if(existing){
    const group=await chrome.tabGroups.get(groupId)
    if(group.windowId!==windowId||group.shared||group.title!==name)return []
    if(group.collapsed&&items.some(t=>t.active))await chrome.tabGroups.update(groupId,{collapsed:false})
  }
  const id=await chrome.tabs.group(existing?{tabIds:ids,groupId}:{tabIds:ids,createProperties:{windowId}})
  if(!existing){
    await chrome.tabGroups.update(id,{title:name,color:siteColor(name)})
    if(newId!==undefined&&settings.rightmost){
      // Only a newly created group may move to the end of the window.
      await chrome.tabGroups.move(id,{index:-1}).catch(()=>{})
    }
  }
  return items.map(t=>({id:t.id,url:t.url,windowId,groupId:id}))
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
          !t.group?.shared&&t.group?.title===host(t.url)&&!t.pendingUrl
      }).map(t=>t.id)
      if(ids.length){
        await chrome.tabs.ungroup(ids)
        count+=ids.length
      }
    }
    return {count}
  })
}
