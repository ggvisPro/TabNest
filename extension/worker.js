import {live, focusTab, home, state} from './browser.js'
import {safeReason, analyze, colors, web, canReopen, groupBy, cleanImport} from './core.js'
import {createWithoutReuse} from './new-tabs.js'
import {groupSites,undoSiteGroups,watchSiteGroups} from './site-groups.js'

watchSiteGroups()

async function dashboard(windowId) {
  const open = (await chrome.tabs.query({windowId})).find(t => t.url === home || t.pendingUrl === home)
  if (open) return focusTab(open.id)
  await chrome.tabs.create({url:home,windowId})
}
async function openCopy({id,url,windowId}) {
  if(!web(url))throw Error('仅普通网页支持另开副本')
  const destination=await chrome.windows.get(windowId)
  const source=await chrome.tabs.get(id).catch(()=>null)
  if(!source||source.incognito||source.pendingUrl||source.url!==url||
    destination.incognito||destination.type!=='normal')
    throw Error('页面或窗口已变化，请重新选择')
  const tab=await createWithoutReuse(()=>chrome.tabs.create({url,windowId,active:true}),'copy')
  return {id:tab.id}
}
chrome.commands.onCommand.addListener(async (name,tab)=>{
  if (name === 'dashboard' && !tab?.incognito) await dashboard(tab?.windowId)
})

const set = (key,value) => chrome.storage.local.set({[key]:value})
const copy = ({url,title,group,groupId,windowId,index}) => ({
  url:canReopen(url)?url:'',title,group:group&&{title:group.title,color:group.color},groupId,windowId,index
})
async function save(key,tabs,name,store) {
  const item = {id:crypto.randomUUID(),time:Date.now(),name,tabs:tabs.map(copy)}
  const items = [item,...store[key]]
  if (key === 'history') items.length = Math.min(items.length,20)
  try { await set(key,items) }
  catch { throw Error('本地保存失败，请导出并清理部分记录。此批页面未关闭。') }
  return item
}
async function restore(item,windowId,separate,undo) {
  // Rebuild only saved URLs, never navigate an existing tab.
  const lists = separate||undo ? [...groupBy(item.tabs,t=>t.windowId).values()] : [item.tabs]
  const openWindows=undo?(await chrome.windows.getAll({windowTypes:['normal']})).filter(w=>!w.incognito):[]
  const openGroups=undo?await chrome.tabGroups.query({}):[]
  let count = 0, groupErrors = 0
  for (const list of lists) {
    const created = []
    const original=undo && openWindows.some(w=>w.id===list[0].windowId)
    let target = original?list[0].windowId:windowId
    for (const t of list) {
      if (!canReopen(t.url)) continue
      try {
        let tab
        if (separate && !created.length) {
          tab=await createWithoutReuse(async()=> (await chrome.windows.create({url:t.url,focused:false,type:'normal'})).tabs[0])
          target=tab.windowId
        } else {
          const options={url:t.url,windowId:target,active:false}
          if(original && Number.isInteger(t.index) && t.index>=0) options.index=t.index
          tab=await createWithoutReuse(()=>chrome.tabs.create(options))
        }
        count++
        created.push({...t,id:tab.id})
      } catch { /* An invalid or blocked URL does not abort the remaining batch. */ }
    }
    const grouped = created.filter(t=>t.group && t.groupId>=0)
    for (const list of groupBy(grouped,t=>t.windowId+'|'+t.groupId).values()) {
      try {
        const tabIds=list.map(t=>t.id)
        const prior=openGroups.find(g=>g.id===list[0].groupId&&g.windowId===target)
        if (prior) await chrome.tabs.group({tabIds,groupId:prior.id})
        else {
          const id=await chrome.tabs.group({tabIds,createProperties:{windowId:target}})
          await chrome.tabGroups.update(id,list[0].group)
        }
      } catch { groupErrors++ }
    }
  }
  return {count,groupErrors,failed:item.tabs.length-count}
}
async function run(m) {
  // The popup may close as soon as the tab changes. Finish the rest here.
  if (m.type === 'focusTab') return focusTab(m.id)
  if (m.type === 'dashboard') return dashboard(m.windowId)
  if (m.type === 'copy') return openCopy(m)
  if (m.type === 'undoSiteGroups') return undoSiteGroups(m.items)
  const store = await state()
  if (m.type === 'siteGroups') return groupSites(m.items,store.settings,m.singleSite?1:2)
  if (m.type === 'settings') return set('settings',{...store.settings,...m.changes})
  if (m.type === 'import') {
    const incoming = cleanImport(m.input)
    await set('shelf',[...incoming,...store.shelf])
    return {count:incoming.length}
  }
  if (['restore','delete','rename'].includes(m.type)) {
    const key = m.key === 'shelf' ? 'shelf' : 'history'
    const item = store[key].find(i=>i.id===m.id)
    if (!item) throw Error('记录已变更，请刷新后重试')
    if (m.type === 'restore') return restore(item,m.windowId,m.separate,m.undo)
    if (m.type === 'delete') return set(key,store[key].filter(i=>i.id!==m.id))
    item.name=m.name
    return set(key,store[key])
  }
  const all = await live()
  const expect = new Map(m.items.map(t=>[t.id,t]))
  const eligible = t=> {
    const prev = expect.get(t.id)
    if (!prev || t.url !== prev.url || t.windowId !== prev.windowId) return false
    if (m.checkGroup && t.groupId !== prev.groupId) return false
    if (m.type==='snapshot') return web(t.url)
    if (safeReason(t,store.settings)) return false
    if (m.type==='stash') return canReopen(t.url)
    if (m.type==='sleep') return !t.discarded && t.autoDiscardable !== false
    if (m.type==='auto' || m.type==='group') return t.groupId === -1
    return true
  }
  const latest = analyze(all,store.settings)
  const extra = new Set(latest.extra.map(t=>t.id))
  const idle = new Set(latest.idle.map(t=>t.id))
  const tabs = all.filter(t=> eligible(t) && (!m.dedupe || extra.has(t.id)) && (!m.idle || idle.has(t.id)))
  if (!tabs.length) throw Error('页面已变化或受保护，没有可处理的标签页')
  if (m.type==='snapshot') {
    await save('shelf',tabs,m.name,store)
    return {count:tabs.length}
  }
  let count=0
  if (['close','stash'].includes(m.type)) {
    const key = m.type==='close'?'history':'shelf'
    // Persist before the first removal. A worker interruption leaves a usable backup.
    const item = await save(key,tabs,m.name,store)
    const closed=[]
    const keeper = new Map(all.filter(t=>!tabs.includes(t)).map(t=>[t.url,t.id]))
    for (const t of tabs) {
      try {
        const current = await chrome.tabs.get(t.id)
        if (!eligible(current)) continue
        if (m.dedupe) {
          const saved = keeper.get(t.url)
          if (!saved || (await chrome.tabs.get(saved)).url!==t.url) continue
        }
        await chrome.tabs.remove(t.id)
        closed.push(t)
      } catch { /* The tab may have changed while the preview was open. */ }
    }
    if (closed.length!==tabs.length) {
      item.tabs=closed.map(copy)
      await set(key,closed.length?[item,...store[key]].slice(0,key==='history'?20:undefined):store[key])
    }
    return {count:closed.length,id:item.id,key,unavailable:closed.filter(t=>!canReopen(t.url)).length}
  }
  if(m.type==='auto')return groupSites(analyze(tabs,store.settings).groups.flat(),store.settings,3)
  if(m.type==='group'){
    const lists=[...groupBy(tabs,t=>t.windowId).values()]
    let n=0
    for (const list of lists) {
      try {
        const id = await chrome.tabs.group({tabIds:list.map(t=>t.id),createProperties:{windowId:list[0].windowId}})
        await chrome.tabGroups.update(id,{title:m.name,color:colors[n%colors.length]})
        count+=list.length
        n++
      } catch { /* A group may be locked during a drag. */ }
    }
    return {count,groups:n}
  }
  let target=m.target
  for (const t of tabs) {
    try {
      const fresh=await chrome.tabs.get(t.id)
      if (!eligible(fresh)) continue
      if (m.type==='sleep') {
        if ((await chrome.tabs.discard(t.id))?.discarded) count++
      } else if (m.type==='move') {
        if (target==='new') target=(await chrome.windows.create({tabId:t.id})).id
        else if (target!==t.windowId) await chrome.tabs.move(t.id,{windowId:target,index:-1})
        else continue
        count++
      }
    } catch { /* Continue with accessible tabs. */ }
  }
  return {count}
}
// Multiple dashboard windows can issue simultaneous storage updates.
let queue=Promise.resolve()
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if (sender.id!==chrome.runtime.id) return
  queue=queue.then(()=>run(message)).then(value=>reply({value}),e=>reply({error:e.message || '操作失败'}))
  return true
})
