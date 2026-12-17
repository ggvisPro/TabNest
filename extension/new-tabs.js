import {defaults, protectedSite, recent, web} from './core.js'
import {focusTab, own} from './browser.js'

// Only the first navigation of a newly created tab may trigger reuse.
// Session storage survives service-worker restarts without storing any URLs.
const session = chrome.storage.session
const key = id => 'newTab:' + id
const pending = new Set()
const intentional = new Set()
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
  if(t.windowId!==windowId || t.incognito || t.pinned || t.groupId>=0 || t.splitViewId>=0)return
  if(expectedUrl ? !matches(t,expectedUrl) : !normal(t))return
  if(!protectedSite(t.pendingUrl||t.url,settings))await chrome.tabs.move(id,{index:-1})
}

// Skip automatic rules only for the exact tab created by a restore or an
// explicit copy. onCreated can precede the resolution of the create call.
export async function createWithoutReuse(create) {
  const task=create().then(tab=>{
    intentional.add(tab.id)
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
      if(intentional.delete(id)||startup||!normal(tab)) return
      const [settings,w]=await Promise.all([prefs(),chrome.windows.get(tab.windowId)])
      if(w.type!=='normal'||w.incognito||(!settings.reuse&&!settings.rightmost))return
      const current=await chrome.tabs.get(id)
      const url=current.pendingUrl||current.url
      if(!normal(current)||current.windowId!==tab.windowId||url?.startsWith(own))return
      if(settings.reuse && (blank(url)||web(url))) await session.set({[key(id)]:tab.windowId})
      await placeLast(id,tab.windowId,settings)
    }finally{pending.delete(id)}
  })
})
chrome.tabs.onRemoved.addListener(id=>enqueue(()=>session.remove(key(id))))
chrome.tabs.onDetached.addListener(id=>enqueue(()=>session.remove(key(id))))

function matches(t,url){
  return !t.incognito && !t.pendingUrl && t.url===url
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
    // Move the existing tab itself. Updating its URL would lose in-page state.
    await placeLast(old.id,old.windowId,settings,url)
  }
  const [copy,original,list]=await Promise.all([
    chrome.tabs.get(id),chrome.tabs.get(old.id),chrome.tabs.query({windowId})
  ])
  if(list.length<2||copy.windowId!==windowId||!normal(copy)||!matches(copy,url)||!matches(original,url))return
  if(foreground&&!original.active || !foreground&&copy.active&&!fresh.active)return
  await chrome.tabs.remove(id)
}
chrome.webNavigation.onCommitted.addListener(details=>{
  const {tabId:id,url,frameId,transitionType,transitionQualifiers}=details
  if(frameId!==0 || id<0 || blank(url) || details.documentLifecycle!=='active')return
  const started=Date.now()
  enqueue(async()=>{
    const windowId=(await session.get(key(id)))[key(id)]
    if(windowId===undefined)return
    await session.remove(key(id))
    if(!web(url) || ['form_submit','reload'].includes(transitionType) ||
        transitionQualifiers.some(q=>['server_redirect','client_redirect','forward_back'].includes(q)))return
    const settings=await prefs()
    if(settings.reuse && Date.now()-started<2000)await reuse(id,url,windowId,settings)
  })
})
chrome.webNavigation.onErrorOccurred.addListener(({frameId,tabId,url})=>{
  if(frameId===0&&!blank(url))enqueue(()=>session.remove(key(tabId)))
})
