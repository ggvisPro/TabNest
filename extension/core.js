export const defaults = {days:7, sites:[], compact:false, layout:'window', reuse:true, rightmost:true, autoGroup:true, groupMin:2,
  refreshReaders:true, refreshSites:[]}
export const colors = ['blue', 'green', 'orange', 'purple', 'cyan', 'red', 'pink', 'yellow', 'grey']
export const day = 86400000
export function web(url) {
  try {
    const u = new URL(url)
    return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password
  } catch { return false }
}
// A page may be managed even if it cannot be reopened by URL. Only use
// local paths and known internal destinations captured from live tabs here.
const chromePages = new Set([
  'about','apps','bookmarks','chrome-urls','components','credits','devices',
  'downloads','extensions','flags','help','history','management','newtab',
  'new-tab-page','password-manager','policy','privacy-sandbox','settings',
  'system','tab-search','version','web-app-internals'
])
export function canReopen(url) {
  if (web(url) || url==='about:blank') return true
  try {
    const u = new URL(url)
    if (u.protocol==='file:') return !u.host
    return u.protocol==='chrome:' && !u.username && !u.password && !u.port && chromePages.has(u.hostname)
  } catch { return false }
}
export function host(url) {
  try {
    const u = new URL(url)
    return u.hostname || u.protocol.slice(0, -1)
  } catch { return '未知网站' }
}
export function protectedSite(url, settings) {
  const h = host(url)
  return settings.sites.some(s => h === s || h.endsWith('.' + s))
}
export function safeReason(t, settings = defaults) {
  if (t.incognito) return '无痕窗口'
  if (t.pinned) return '已固定'
  if (t.active) return '窗口正在显示'
  if (t.splitViewId >= 0) return '分屏中'
  if (t.pendingUrl || t.status === 'loading') return '加载中'
  if (protectedSite(t.url, settings)) return '受保护的网站'
  return ''
}
export function groupBy(items, key) {
  const map = new Map()
  for (const t of items) {
    const k = key(t)
    if (!map.has(k)) map.set(k, [])
    map.get(k).push(t)
  }
  return map
}
export function recent(a, b) {
  return (b.lastAccessed || 0) - (a.lastAccessed || 0) || a.id - b.id
}
export function analyze(tabs, settings, now = Date.now()) {
  const duplicates = [], extra = [], idle = [], groups = [], keep = new Set()
  const protect = t => !!safeReason(t, settings)
  const rank = t => (protect(t) ? 10 : 0) + (t.pinned ? 3 : t.active ? 2 : 0)
  for (const list of groupBy(tabs.filter(t=>canReopen(t.url)), t=>t.url).values()) {
    if (list.length < 2) continue
    list.sort((a,b) => rank(b) - rank(a) || recent(a,b))
    duplicates.push(...list)
    keep.add(list[0].id)
    extra.push(...list.slice(1).filter(t => !protect(t)))
  }
  const free = tabs.filter(t => !protect(t))
  for (const t of free) {
    if (t.lastAccessed > 0 && now - t.lastAccessed >= settings.days * day) idle.push(t)
  }
  for (const list of groupBy(free.filter(t=>t.groupId === -1&&web(t.url)), t=>t.windowId+'|'+host(t.url)).values()) {
    if (list.length >= 3) groups.push(list)
  }
  return {duplicates, extra, idle, groups, keep}
}
export const normalized = text => text.normalize('NFKC').toLowerCase()
export function keywords(query) {
  return [...new Set(normalized(query).trim().split(/\s+/).filter(Boolean))].sort((a,b)=>b.length-a.length)
}
export function matches(t, query) {
  const terms=Array.isArray(query)?query:keywords(query)
  if (!terms.length) return true
  let url = t.url || ''
  try { url += ' ' + decodeURI(url) } catch {}
  const text = normalized([t.title,url,t.siteName,t.group?.title,t.windowName].join(' '))
  return terms.every(q=>text.includes(q))
}
export function age(t) {
  if (!t.lastAccessed) return '未访问'
  const min = Math.floor((Date.now()-t.lastAccessed)/60000)
  if (min < 1) return '刚刚'
  if (min < 60) return min + ' 分钟前'
  if (min < 1440) return Math.floor(min/60) + ' 小时前'
  return Math.floor(min/1440) + ' 天前'
}
export function cleanImport(input) {
  if (input?.format !== 'tabnest-1' || !Array.isArray(input.items) || !input.items.length) throw Error('请选择栖页导出的备份文件')
  return input.items.map(b => {
    if (typeof b.name !== 'string' || !Array.isArray(b.tabs) || !b.tabs.length) throw Error('备份格式不正确')
    const tabs = b.tabs.map(t => {
      if (typeof t.url !== 'string' || !web(t.url)) throw Error('备份含无效网址，已停止导入')
      return {url:t.url, title:String(t.title || t.url).slice(0,1024),
        windowId:Number.isSafeInteger(t.windowId) ? t.windowId : 0,
        groupId:Number.isSafeInteger(t.groupId) ? t.groupId : -1,
        group:t.group && colors.includes(t.group.color) ?
          {title:String(t.group.title || '').slice(0,80), color:t.group.color} : null}
    })
    return {id:crypto.randomUUID(), name:b.name.slice(0,80), time:Date.now(), tabs}
  })
}
