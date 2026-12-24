import {defaults, protectedSite, recent, web} from './core.js'
import {focusTab, own} from './browser.js'
import {autoJoinSite,siteKey,siteTargets} from './site-groups.js'
import {describeTabs} from './group-labels.js'
import {refreshReader} from './reader.js'

// Only the first navigation of a newly created tab may trigger reuse.
// Session storage survives service-worker restarts without storing any URLs.
const session = chrome.storage.session
const key = id => 'newTab:' + id
const pending = new Set()
const intentional = new Map()
const creating = new Set()
const wait = ms => new Promise(resolve => setTimeout(resolve,ms))
const blank = url => !url || /^(about:blank|chrome:\/\/(newtab|new-tab-page|new-tab-page-third-party)\/?)([?#].*)?$/.test(url)
const normal = t => !t.incognito && !t.pinned && !t.discarded && !(t.splitViewId>=0)
const prefs = async () => ({...defaults,...(await chrome.storage.local.get('settings')).settings})

// Chrome can route an external URL into a new-tab page that predates installation.
chrome.runtime.onInstalled.addListener(()=>enqueue(async()=>{
  const markers={}
  for(const t of await chrome.tabs.query({windowType:'normal'})){
    if(normal(t)&&blank(t.url)&&!t.pendingUrl)markers[key(t.id)]=t.windowId
  }
  if(Object.keys(markers).length)await session.set(markers)
}))

async function placeLast(id,windowId,settings,expectedUrl){
  if(!settings.rightmost)return
  const list=await chrome.tabs.query({windowId})
  if(list.at(-1)?.id===id)return
  const t=await chrome.tabs.get(id)
  if(t.windowId!==windowId || t.incognito || t.pinned || t.splitViewId>=0)return
  if(expectedUrl ? !matches(t,expectedUrl) : !normal(t))return
  if(protectedSite(t.pendingUrl||t.url,settings))return
  if(t.groupId<0)return chrome.tabs.move(id,{index:-1})
  // Keep a reused tab within its site group. Never move a custom group.
  if(!expectedUrl||!settings.autoGroup)return
  const group=await chrome.tabGroups.get(t.groupId)
  const members=await describeTabs(list.filter(item=>item.groupId===t.groupId).map(item=>({...item,group})))
  if(siteTargets(members).get(siteKey(t))!==t.groupId)return
  const last=members.at(-1)
  if(last.id!==id)await chrome.tabs.move(id,{index:last.index})
}

// Restores keep their own positions and groups. A requested copy bypasses
// reuse but can join its site. onCreated may precede the create callback.
export async function createWithoutReuse(create,kind='restore') {
  const task=create().then(tab=>{
    intentional.set(tab.id,kind)
    return tab
  })
  creating.add(task)
  try {return await task} finally {creating.delete(task)}
}

// Serialize events so two simultaneous duplicates cannot remove each other.
let queue=Promise.resolve()
function enqueue(job) {
  queue=queue.then(job).catch(e=>{
    // Closing a tab or window while it opens is normal. Never retry a removal.
    if(!/No tab with id|No window with id|Invalid tab ID|Tab not found/.test(e.message))
      console.warn('栖页已跳过本次自动整理',e.message)
  })
}
let startupUntil=0
chrome.runtime.onStartup.addListener(()=>{startupUntil=Date.now()+2000})
chrome.tabs.onCreated.addListener(tab=>{
  if(tab.incognito || tab.id<0)return
  const id=tab.id
  pending.add(id)
  const settled=Promise.all([wait(60),...Array.from(creating,p=>p.catch(()=>{}))])
  const startup=Date.now()<startupUntil&&!tab.openerTabId&&!blank(tab.pendingUrl||tab.url)
  enqueue(async()=>{
    try {
      await settled
      const kind=intentional.get(id)
      intentional.delete(id)
      if(kind==='restore'||startup||!normal(tab)) return
      const [settings,w]=await Promise.all([prefs(),chrome.windows.get(tab.windowId)])
      if(w.type!=='normal'||w.incognito||(!settings.reuse&&!settings.rightmost&&!settings.autoGroup))return
      const current=await chrome.tabs.get(id)
      const url=current.pendingUrl||current.url
      if(!normal(current)||current.windowId!==tab.windowId||url?.startsWith(own))return
      if((settings.reuse||settings.autoGroup)&&(blank(url)||web(url))){
        const marker={windowId:tab.windowId,copy:kind==='copy'}
        // Chrome may clear the opener as soon as another tab gains focus.
        if(tab.openerTabId>=0&&tab.groupId>=0&&tab.groupId===current.groupId){
          marker.inherited=tab.groupId
        }
        await session.set({[key(id)]:marker})
      }
      if(kind!=='copy')await placeLast(id,tab.windowId,settings)
    }finally{pending.delete(id)}
  })
})
chrome.tabs.onRemoved.addListener(id=>enqueue(()=>session.remove(key(id))))
chrome.tabs.onDetached.addListener(id=>enqueue(()=>session.remove(key(id))))

function matches(t,url){
  return !t.incognito && !t.pendingUrl && t.url===url
}
async function waitingForNavigation(tabs){
  if(!tabs.length)return new Set()
  const markers=await session.get(tabs.map(t=>key(t.id)))
  return new Set(tabs.filter(t=>pending.has(t.id)||markers[key(t.id)]!==undefined).map(t=>t.id))
}
async function reuse(id,url,windowId,settings){
  const windows=await chrome.windows.getAll({windowTypes:['normal'],populate:true})
  const tabs=windows.filter(w=>!w.incognito).flatMap(w=>w.tabs)
  const source=tabs.find(t=>t.id===id)
  if(!source || source.windowId!==windowId || !normal(source) || !matches(source,url)
      || protectedSite(url,settings) || tabs.filter(t=>t.windowId===windowId).length<2)return
  const candidates=tabs.filter(t=>t.id!==id&&!pending.has(t.id)&&matches(t,url))
    .sort((a,b)=>Number(b.windowId===windowId)-Number(a.windowId===windowId)||recent(a,b))
  if(!candidates.length)return
  const waiting=await session.get(candidates.map(t=>key(t.id)))
  const target=candidates.find(t=>waiting[key(t.id)]===undefined)
  if(!target)return

  const [fresh,old]=await Promise.all([chrome.tabs.get(id),chrome.tabs.get(target.id)])
  if(!normal(fresh)||fresh.windowId!==windowId||!matches(fresh,url)||!matches(old,url))return
  // Opening in the background must not steal focus, even across windows.
  const foreground=fresh.active && (windows.some(w=>w.id===windowId&&w.focused) ||
    (!windows.some(w=>w.focused)&&(await chrome.windows.getLastFocused()).id===windowId))
  if(foreground){
    await focusTab(old.id)
    // Preserve the existing tab, its group and its navigation history.
    await placeLast(old.id,old.windowId,settings,url)
  }
  const [copy,original,list]=await Promise.all([
    chrome.tabs.get(id),chrome.tabs.get(old.id),chrome.tabs.query({windowId})
  ])
  if(list.length<2||copy.windowId!==windowId||!normal(copy)||!matches(copy,url)||!matches(original,url))return
  if(foreground&&!original.active || !foreground&&copy.active&&!fresh.active)return
  await chrome.tabs.remove(id)
  // Never reload on a normal tab switch or a background duplicate. Decide
  // only after the duplicate has been removed and the original is active.
  if(foreground)await refreshReader(old,settings)
  return true
}
chrome.webNavigation.onCommitted.addListener(details=>{
  const {tabId:id,url,frameId,transitionType,transitionQualifiers}=details
  if(frameId!==0 || id<0 || blank(url) || details.documentLifecycle!=='active')return
  const started=Date.now()
  enqueue(async()=>{
    const marker=(await session.get(key(id)))[key(id)]
    if(marker===undefined)return
    const windowId=marker.windowId??marker
    await session.remove(key(id))
    if(!web(url))return
    const settings=await prefs()
    if(protectedSite(url,settings))return
    const reusable=!marker.copy&&!['form_submit','reload'].includes(transitionType)&&
      !transitionQualifiers.some(q=>['server_redirect','client_redirect','forward_back'].includes(q))
    if(reusable&&settings.reuse&&Date.now()-started<2000&&await reuse(id,url,windowId,settings))return
    if(settings.autoGroup)await autoJoinSite(id,windowId,url,settings,waitingForNavigation,marker)
  })
})
chrome.webNavigation.onErrorOccurred.addListener(({frameId,tabId,url})=>{
  if(frameId===0&&!blank(url))enqueue(()=>session.remove(key(tabId)))
})
