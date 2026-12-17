import {defaults} from './core.js'
import {describeTabs} from './group-labels.js'
export const home = chrome.runtime.getURL('index.html')
export const own = chrome.runtime.getURL('')
export async function live() {
  const [windows, groups] = await Promise.all([
    chrome.windows.getAll({populate:true,windowTypes:['normal']}), chrome.tabGroups.query({})
  ])
  const byId = new Map(groups.map(g=>[g.id,{title:g.title || '',color:g.color,shared:!!g.shared}]))
  const tabs=windows.filter(w=>!w.incognito).flatMap(w=>w.tabs.filter(t=>
    !t.incognito && ![t.url,t.pendingUrl].some(u=>u?.startsWith(own))
  ).map(t=>({...t, url:t.url || t.pendingUrl || '', group:byId.get(t.groupId)})))
  return describeTabs(tabs)
}
export async function state() {
  const data = await chrome.storage.local.get({settings:{},shelf:[],history:[]})
  return {...data, settings:{...defaults,...data.settings}}
}
export async function focusTab(id) {
  const t = await chrome.tabs.get(id)
  await chrome.windows.update(t.windowId,{focused:true})
  if (t.groupId >= 0) await chrome.tabGroups.update(t.groupId,{collapsed:false}).catch(()=>{})
  await chrome.tabs.update(id,{active:true})
}
export async function request(type, args={}) {
  const res = await chrome.runtime.sendMessage({type,...args})
  if (res?.error) throw Error(res.error)
  return res?.value
}
export function openCopy(t,windowId) {
  return request('copy',{id:t.id,url:t.url,windowId})
}
