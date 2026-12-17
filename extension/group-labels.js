import {host,web,groupBy} from './core.js'
import {fingerprint,hostColor,labelSites,prepareSites} from './site-names.js'

// Group IDs only identify a group in the current browser session. Keep a
// bounded set of fingerprints for recognizing our own groups after restart.
// The persistent key contains neither a URL nor a document/group title.
const key=id=>'siteGroup:'+id
const signature=(domain,group)=>fingerprint(JSON.stringify([domain,group.title||'',group.color]))
const temporary=new Map()
let cache
async function proofs(){
  if(!cache)cache=chrome.storage?.local?
    chrome.storage.local.get('siteGroupProofs').then(s=>s.siteGroupProofs||{},()=>({})):Promise.resolve({})
  return cache
}
export async function rememberGroup(group,domain,source){
  const binding={domain,title:group.title||'',color:group.color,source}
  if(!chrome.storage?.session){temporary.set(group.id,binding);return}
  await chrome.storage.session.set({[key(group.id)]:binding})
  const proof=await signature(domain,group), records=await proofs()
  if(records[proof]===source)return
  delete records[proof]
  records[proof]=source
  const ids=Object.keys(records)
  for(const expired of ids.slice(0,Math.max(0,ids.length-256)))delete records[expired]
  await chrome.storage.local.set({siteGroupProofs:records}).catch(()=>{})
}
export const forgetGroup=id=>chrome.storage.session.remove(key(id))
export function renamed(binding,group){
  return binding.title!==(group.title||'')||binding.color!==group.color
}
export async function recordEdit(group){
  if(group.shared)return
  const binding=(await chrome.storage.session.get(key(group.id)))[key(group.id)]
  if(!binding||!renamed(binding,group))return
  const latest=await chrome.tabGroups.get(group.id).catch(()=>null)
  if(latest&&!latest.shared&&renamed(binding,latest))await rememberGroup(latest,binding.domain,'manual')
}

export async function describeTabs(tabs){
  await prepareSites(tabs)
  const groups=groupBy(tabs.filter(t=>t.groupId>=0&&t.group&&!t.group.shared),t=>t.groupId)
  if(groups.size){
    const ids=[...groups.keys()].map(key)
    const [active,known]=await Promise.all([
      chrome.storage?.session?.get(ids)||{},proofs()
    ])
    await Promise.all([...groups].map(async([id,members])=>{
      const group=members[0].group
      const binding=active[key(id)]||temporary.get(id)
      const domain=binding?.domain||host(members[0].url)
      if(!binding&&!members.every(t=>web(t.url)&&host(t.url)===domain))return
      const source=binding?(renamed(binding,group)?'manual':binding.source):
        known[await signature(domain,group)]||
        (group.title===domain&&group.color===hostColor(domain)?'legacy':null)
      if(!source)return
      for(const t of members){
        t.group.siteHost=domain
        t.group.siteSource=source
        t.group.tracked=!!binding
      }
    }))
  }
  return labelSites(tabs)
}
