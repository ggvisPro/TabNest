import {colors,groupBy,host,normalized,web} from './core.js'
import preset from './site-preset.js'

// Explicit hosts only. In particular, a brand in a path or in another
// registrant's subdomain must never be enough to identify a site.
const catalog = new Map()
function brand(name,color,hosts){
  for(const domain of hosts.split(' '))catalog.set(domain,{name,color,source:'brand'})
}
brand('GitHub','grey','github.com')
brand('GitLab','orange','gitlab.com')
brand('ChatGPT','green','chatgpt.com chat.openai.com')
brand('OpenAI','grey','openai.com platform.openai.com')
brand('Claude','orange','claude.ai')
brand('Gemini','blue','gemini.google.com')
brand('DeepSeek','blue','deepseek.com chat.deepseek.com')
brand('豆包','blue','doubao.com')
brand('LINUX DO','yellow','linux.do')
brand('Google','blue','google.com google.com.hk')
brand('Google 账号','blue','accounts.google.com myaccount.google.com')
brand('Google One','blue','one.google.com')
brand('Google Play','green','play.google.com')
brand('Gmail','red','mail.google.com')
brand('Google 文档','blue','docs.google.com')
brand('云端硬盘','green','drive.google.com')
brand('Google 日历','blue','calendar.google.com')
brand('Google 翻译','blue','translate.google.com')
brand('Google 地图','green','maps.google.com')
brand('Google 学术','blue','scholar.google.com')
brand('Google 搜索','blue','google.co.jp google.co.uk')
brand('Chrome','blue','developer.chrome.com chromewebstore.google.com')
brand('YouTube','red','youtube.com m.youtube.com')
brand('YouTube 音乐','red','music.youtube.com')
brand('哔哩哔哩','pink','bilibili.com m.bilibili.com')
brand('B站搜索','pink','search.bilibili.com')
brand('B站空间','pink','space.bilibili.com')
brand('B站直播','pink','live.bilibili.com')
brand('Apple','grey','apple.com account.apple.com support.apple.com store.apple.com')
brand('App Store','blue','apps.apple.com')
brand('iCloud','blue','icloud.com')
brand('小红书','red','xiaohongshu.com')
brand('微信','green','weixin.qq.com wx.qq.com')
brand('公众号','green','mp.weixin.qq.com')
brand('知乎','blue','zhihu.com')
brand('豆瓣','green','douban.com book.douban.com movie.douban.com')
brand('百度','blue','baidu.com')
brand('百度网盘','blue','pan.baidu.com')
brand('网易云音乐','red','music.163.com')
brand('飞书','blue','feishu.cn')
brand('腾讯文档','blue','docs.qq.com')
brand('少数派','red','sspai.com')
brand('Notion','grey','notion.so notion.com')
brand('Figma','purple','figma.com')
brand('Wikipedia','grey','wikipedia.org en.wikipedia.org')
brand('维基百科','grey','zh.wikipedia.org')
brand('MDN','grey','developer.mozilla.org')
brand('Stack Overflow','orange','stackoverflow.com')
brand('PubMed','blue','pubmed.ncbi.nlm.nih.gov')
brand('Nature','grey','nature.com')
brand('Cell','blue','cell.com')
brand('arXiv','red','arxiv.org')
brand('Reddit','orange','reddit.com')
brand('Netflix','red','netflix.com')
brand('X','grey','x.com twitter.com')
brand('Spotify','green','open.spotify.com')
brand('Outlook','blue','outlook.live.com outlook.office.com')
brand('游民星空','blue','gamersky.com')

// Keep the fallback palette compatible with groups made by version 1.4.
export function hostColor(domain){
  let value=0
  for(const ch of domain)value=(value*31+ch.charCodeAt(0))>>>0
  return colors[value%colors.length]
}
export async function fingerprint(value){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('')
}
const profile=new Map()
let personal
async function localAliases(){
  if(!personal){
    personal=chrome.storage?.local?chrome.storage.local.get('siteAliases').then(
      ({siteAliases})=>({...siteAliases,...preset}),()=>preset):Promise.resolve(preset)
  }
  return personal
}
// A local preset can mark an exact host as a document reader. Do not infer
// this permission from the displayed name or an untrusted page title.
export async function readerSites(){
  return new Map(Object.entries(await localAliases())
    .filter(([,v])=>Array.isArray(v)&&v[2]==='reader'&&typeof v[0]==='string')
    .map(([key,v])=>[key,v[0]]))
}
export async function prepareSites(tabs){
  const aliases=await localAliases()
  if(!Object.keys(aliases).length)return
  if(profile.size>1024)profile.clear()
  const domains=new Set(tabs.filter(t=>web(t.url)).map(t=>host(t.url)))
  await Promise.all([...domains].map(async domain=>{
    if(profile.has(domain))return
    const entry=aliases[await fingerprint(domain)]
    const valid=Array.isArray(entry)&&typeof entry[0]==='string'&&entry[0].length<=20&&colors.includes(entry[1])
    profile.set(domain,valid?{name:entry[0],color:entry[1],source:'brand'}:null)
  }))
}
export async function savePreset(){
  if(!Object.keys(preset).length)return
  const {siteAliases}=await chrome.storage.local.get('siteAliases')
  await chrome.storage.local.set({siteAliases:{...siteAliases,...preset}})
}

const generic=/^(首页|主页|欢迎|登录|注册|个人中心|工作台|仪表盘|管理后台|搜索|搜索结果|详情|文章|加载中|新标签页|文档|home|welcome|untitled|log ?in|sign ?in|dashboard|search|account|loading|new tab|error|not found|access denied|forbidden|page \d+)$/i
function candidate(value){
  const s=value.normalize('NFKC').replace(/^\s*[\[(]\d+[)\]]\s*/,'').trim()
  if(!/^[\p{L}][\p{L}\d '&+._-]{1,15}$/u.test(s)||generic.test(s))return ''
  if(/[._-]$|\d{4}|\.|^(?:https?|www)\b/i.test(s))return ''
  if(/\p{Script=Han}/u.test(s)&&[...s].length>8)return ''
  return s
}
// A single document title (or several copies of the same page) is not a
// product name. Require agreement between different documents on one side.
export function commonTitle(tabs){
  const seen=new Set(),titles=new Map()
  for(const t of tabs){
    if(!t.title||titles.has(t.url)||seen.has(normalized(t.title)))continue
    seen.add(normalized(t.title))
    titles.set(t.url,t.title)
  }
  if(titles.size<2)return ''
  const parts=[...titles.values()].map(s=>s.split(/\s+[-–—]\s+|\s*[|｜·•»›]\s*/u))
  for(const end of [-1,0]){
    const votes=new Map()
    for(const words of parts){
      if(words.length<2)continue
      const name=candidate(words.at(end))
      if(!name)continue
      const key=normalized(name)
      const vote=votes.get(key)||{name,count:0}
      vote.count++
      votes.set(key,vote)
    }
    for(const {name,count} of votes.values())if(count>=2&&count*3>=2*titles.size)return name
  }
  return ''
}
function shortHost(domain){
  if(domain.includes(':')||/^[\d.]+$/.test(domain)||domain.startsWith('xn--'))return domain
  const labels=domain.replace(/^www\./,'').split('.')
  while(labels.length>2&&/^(app|web|www\d*|m|cn|en|zh|portal|sso|auth)$/i.test(labels[0]))labels.shift()
  const stem=labels[0].replace(/-[a-f\d]{6,}$/i,'').replace(/-/g,' ')
  if(stem.length<2)return labels.slice(0,2).join('.')
  return stem.length>14?stem.slice(0,13)+'…':stem
}
export function siteInfo(domain,tabs=[]){
  const known=profile.get(domain)||catalog.get(domain.replace(/^www\./,''))
  if(known)return known
  const inferred=commonTitle(tabs)
  return {name:inferred||shortHost(domain),color:hostColor(domain),source:inferred?'title':'host'}
}

// Assign labels before filtering, so a search never changes a site's name.
export function labelSites(tabs){
  for(const [domain,items] of groupBy(tabs.filter(t=>web(t.url)),t=>host(t.url))){
    const info=siteInfo(domain,items)
    const learned=items.find(t=>t.group?.siteSource==='title'&&t.group.siteHost===domain)
    const label=info.source==='brand'?info.name:learned?.group.title||info.name
    for(const item of items)item.siteName=label
  }
  return tabs
}
