import {web,protectedSite} from './core.js'
import {readerSites,fingerprint} from './site-names.js'

const writing=/^(?:(?:is[-_]?)?edit(?:or|ing|[-_]?mode)?|write|compose|new|create|drafts?|modify|编辑|新建|草稿)$/i
const draft=/(?:编辑|未保存|保存中|正在保存|保存失败|未同步|草稿|\b(?:edit(?:or|ing)?|draft|unsaved|saving)\b)/i
const reserved=/^(?:dashboard|settings|admin|account|login|register|notifications|search|api|members|manage|auth|trash|recycle|history|versions?)$/i
const decode=value=>decodeURIComponent(value).normalize('NFKC').trim()

export function readingPage(url,title,reader){
  if(!web(url)||draft.test(title||''))return false
  try{
    const u=new URL(url)
    const path=decode(u.pathname),hash=decode(u.hash.slice(1))
    if((path+'/'+hash).split(/[/?#&=;:!]/).some(part=>writing.test(part)))return false
    for(const [key,value] of u.searchParams){
      if(writing.test(key)||writing.test(value.trim()))return false
    }
    if(!reader)return true
    // Document readers use /space/notebook/document. Exclude indexes,
    // management screens, extra path components and ambiguous routes.
    const parts=path.replace(/^\/|\/$/g,'').split('/')
    return parts.length===3&&parts.every(part=>part&&!reserved.test(part))
  }catch{return false}
}

function ready(t){
  return t.status==='complete'&&!t.pendingUrl&&!t.discarded&&!t.pinned&&
    !t.incognito&&!(t.splitViewId>=0)
}
export async function refreshReader(previous,settings){
  if(!settings.reuse||!ready(previous)||!web(previous.url)||protectedSite(previous.url,settings))return
  const domain=new URL(previous.url).hostname
  const sites=await readerSites()
  const reader=sites.size>0&&sites.has(await fingerprint(domain))
  const enabled=reader?settings.refreshReaders:settings.refreshSites?.includes(domain)
  if(!enabled)return
  if(!readingPage(previous.url,previous.title,reader))return
  const current=await chrome.tabs.get(previous.id).catch(()=>null)
  if(!current||!current.active||!ready(current)||current.url!==previous.url||
      current.windowId!==previous.windowId||!readingPage(current.url,current.title,reader))return
  await chrome.tabs.reload(current.id,{bypassCache:true}).catch(()=>{})
}
