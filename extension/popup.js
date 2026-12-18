import {live,request,openCopy} from './browser.js'
import {matches,keywords,recent,host,groupBy,defaults,safeReason,canReopen,web} from './core.js'
import {previewCount,largeGroup,matchHint,nextCursor} from './quick-list.js'
import {sitePlans,siteTargets} from './site-groups.js'
import {$,esc,logo,icon,btn,favicon,siteIcons,marked,title,status} from './ui.js'

const input=$('#query'),results=$('#results'),dialog=$('dialog')
const panel=document.body.classList.contains('panel')
const modes=[...document.querySelectorAll('[data-mode]')]
const copyLabel='在本窗口另开当前网址，仅这一次跳过自动复用'
$('header').innerHTML=logo+'<div class="utilities">'+
  (panel?'':btn('copyCurrent',copyLabel,'copy','另开当前页','border')+btn('panel','在侧栏中常驻','panel','侧栏','border'))+
  btn('dashboard','打开管理页','expand','管理全部','border')+'</div>'
$('#lens').innerHTML=icon('search',19)
const mac=navigator.platform.includes('Mac')
if(!panel&&!mac){$('#mod').textContent='Ctrl';$('#alt').textContent='Alt'}
let tabs=[],found=[],groups=[],cursor=0,win,mode=panel?'recent':'site',refresh,serial=0
let settings=defaults, initialized=false, busy=false, timer, review
let folded=new Set(), browsing, terms=[], currentTab
let targets=new Map(), bulkPlans=[], undoGroups
const expanded=new Set()
const single=g=>mode==='site'&&g.rows.length===1
const large=g=>!panel&&mode==='site'&&!terms.length&&g.rows.length>=largeGroup
const preview=g=>large(g)&&!expanded.has(g.key)
const altClick=(mac?'⌥':'Alt')+' + 点击可另开副本'

function sections(rows){
  if(mode==='recent'||mode==='here')return rows.length?[{rows}]:[]
  const keyOf=t=>mode==='site'?host(t.url):mode==='window'?t.windowId:
    t.groupId<0?'none':t.windowId+'|'+t.groupId
  const list=[]
  for(const [key,items] of groupBy(rows,keyOf)){
    const first=items[0]
    let name=key,detail=''
    if(mode==='site'){
      name=first.siteName||key
      if(name!==key&&terms.some(q=>key.includes(q)&&!name.toLowerCase().includes(q)))detail=key
    }else if(mode==='window'){
      name=first.windowName
      items.sort((a,b)=>a.index-b.index)
    }else if(mode==='group'){
      name=key==='none'?'未分组':first.group?.title||'未命名组'
      if(key!=='none')detail=first.windowName
    }
    const domain=host(first.url)
    const sameSite=mode==='site'||mode==='group'&&key!=='none'&&items.every(t=>host(t.url)===domain)
    if(sameSite&&panel&&name!==domain&&!detail)detail=domain
    list.push({key,name,detail,rows:items,sameSite})
  }
  if(mode==='window')list.sort((a,b)=>Number(b.key===win)-Number(a.key===win)||a.key-b.key)
  if(mode==='site'){
    const names=groupBy(list,g=>g.name)
    for(const g of list)if(names.get(g.name).length>1)g.detail=g.key
    list.sort((a,b)=>b.rows.length-a.rows.length)
  }
  if(mode==='group')list.sort((a,b)=>Number(a.key==='none')-Number(b.key==='none'))
  return list
}
function groupDot(t){
  return '<span class="groupDot" data-color="'+esc(t.group?.color||'grey')+'" aria-hidden="true"></span>'
}
function siteAction(g,i){
  if(panel||mode!=='site')return ''
  const plans=sitePlans(g.rows,targets,settings,1)
  if(!plans.length){
    if(!g.rows.every(t=>t.groupId>=0))return ''
    const first=g.rows[0]
    const same=g.rows.every(t=>t.groupId===first.groupId)
    return '<span class="grouped" title="'+esc(same?first.group?.title||'未命名组':'已分别加入多个标签组')+'">'+
      (same?groupDot(first):icon('check',13))+'已入组</span>'
  }
  const n=plans.reduce((sum,p)=>sum+p.items.length,0)
  const label=plans.every(p=>p.groupId!==undefined)?'入组':'建组'
  const tip='将「'+g.name+'」'+(terms.length?'中匹配的 ':'中的 ')+n+' 页按窗口归入 Chrome 标签组'
  return btn('groupSite',tip,'group',label,'siteBuild',i)
}
function groupHeader(g,i){
  if(g.key===undefined||single(g))return ''
  const native=mode==='group'&&g.rows[0].group
  const mark=mode==='site'||native?siteIcons(g.rows):icon(mode,15)
  const hint=g.sameSite?host(g.rows[0].url):g.name
  const groupLabel=mark+'<b class="cut">'+marked(g.name,terms,9)+'</b>'+
    '<span class="qty siteCount">'+g.rows.length+'</span>'+(native?groupDot(g.rows[0]):'')+
    (g.detail?'<small class="cut">'+marked(g.detail,terms)+'</small>':'')
  if(panel)return '<div class="section" title="'+esc(hint)+'">'+groupLabel+'</div>'
  const closed=folded.has(g.key)
  const n=g.rows.filter(t=>!t.why).length
  const action=n ? btn('closeGroup','关闭「'+g.name+'」中可关闭的 '+n+' 页','',
    (input.value.trim()?'关闭匹配的 ':'关闭 ')+n+' 页','groupClose',i) : '<small class="protected">均受保护</small>'
  return '<div class="section"><button class="fold" data-act="fold" data-val="'+i+'" aria-expanded="'+!closed+'" title="'+esc(hint)+'">'+
    icon(closed?'right':'down',15)+groupLabel+'</button>'+siteAction(g,i)+action+'</div>'
}
function recentStrip(){
  if(panel||mode==='recent'||terms.length||tabs.length<=3)return ''
  const latest=tabs.filter(t=>t!==currentTab&&t.lastAccessed>0).slice(0,3)
  if(!latest.length)return ''
  return '<div class="shortcuts" role="group" aria-label="最近使用">'+
    '<span>'+icon('time',14)+'最近</span>'+latest.map(t=>
      '<button data-act="jump" data-val="'+t.id+'" title="'+esc((t.title||host(t.url))+' · '+t.windowName+'\n'+t.url)+'">'+
        favicon(t)+title(t)+'</button>').join('')+'</div>'
}
function row(t,solo,groupIndex){
  const i=found.push(t)-1
  const here=t.windowId===win&&t.active
  const domain=host(t.url)
  const nested=groups[groupIndex].sameSite&&!solo
  const caption=t.title||domain
  const site=(t.siteName||domain)+(solo&&groups[groupIndex].detail?' · '+domain:'')
  const meta=matchHint(t,terms,caption+(nested?' '+groups[groupIndex].name+' '+(groups[groupIndex].detail||''):'')+(solo?' '+site:''))||
    (solo?site:'')
  const knownWindow=mode==='window'||mode==='here'||t.windowId===win||mode==='group'&&t.groupId>=0
  const windowLabel=here?'当前页':knownWindow?'':t.windowName
  const singleCount=solo?'<span class="siteCount">1</span>':''
  const display=panel?title(t,terms):'<span class="label">'+title(t,terms)+
    (meta?'<small class="detail cut">'+marked(meta,terms,9)+singleCount+'</small>':'')+'</span>'
  const label=caption+(web(t.url)?'\n'+altClick:'')+'\n'+t.url
  const page='<button class="result'+(nested?' child':'')+'" data-i="'+i+'" aria-current="'+(here?'page':'false')+'" title="'+esc(label)+'">'+
    (nested?'':favicon(t))+display+status(t)+
    ((panel&&(!nested||meta))||(!panel&&!nested&&mode!=='site'&&!meta&&caption!==domain)?'<small class="cut">'+marked(meta||domain,terms,9)+singleCount+'</small>':'')+
    (windowLabel?'<em>'+esc(windowLabel)+'</em>':'')+icon('enter',14)+'</button>'
  if(panel)return page
  const control=t.why?'<span class="locked" title="'+esc(t.why)+' · 已保护" aria-label="'+esc(t.why)+' · 已保护">'+icon('shield',15)+'</span>':
    btn('closeTab','关闭「'+(t.title||domain)+'」'+(canReopen(t.url)?'并保留网址':'，无法从栖页恢复'),'close','','single',i)
  return '<div class="line">'+page+(solo?siteAction(groups[groupIndex],groupIndex):'')+control+'</div>'
}
function draw(keep=false){
  const id=keep?found[cursor]?.id:null
  const previous=keep?groups.flatMap(g=>g.rows):[]
  const index=previous.findIndex(t=>t.id===id)
  const oldTop=keep?$('.result.current')?.getBoundingClientRect().top:undefined
  terms=keywords(input.value)
  const rows=tabs.filter(t=>(mode!=='here'||t.windowId===win)&&matches(t,terms))
  if(mode==='here')rows.sort((a,b)=>a.index-b.index)
  groups=sections(rows)
  const grouped=!panel&&mode!=='recent'&&groups.length>0
  const prefix=input.value.trim()?'匹配 ':'共 '
  $('#summary').textContent=panel? (input.value?'匹配结果':'打开的标签')+' · '+rows.length:
    prefix+rows.length+' 个标签页'+(grouped?' · '+groups.length+({site:' 个网站',window:' 个窗口',group:' 组'})[mode]:'')
  if(!panel){
    targets=siteTargets(tabs)
    bulkPlans=sitePlans(rows,targets,settings)
    const total=bulkPlans.reduce((sum,p)=>sum+p.items.length,0)
    const create=$('#groupAll')
    create.disabled=!total
    create.innerHTML=icon('group',15)+(terms.length?'按匹配建组':'一键建组')
    create.title=total?'按网站整理'+(terms.length?'匹配的 ':'')+total+' 页，在原窗口分别归入 '+bulkPlans.length+' 个 Chrome 标签组':
      '同一窗口有至少两页同站网页时可批量建组。单页也可用网站旁的建组按钮。'
    const foldable=groups.filter(g=>!single(g))
    $('#toggle').hidden=!grouped||!foldable.length
    $('#toggle').textContent=foldable.every(g=>folded.has(g.key))?'全部展开':'全部折叠'
  }
  const position=results.scrollTop
  found=[]
  const listHTML=groups.map((g,i)=>{
    const solo=single(g),closed=!solo&&folded.has(g.key)
    const short=preview(g)
    const list=short?g.rows.slice(0,previewCount):g.rows
    const more=short?btn('more','展开此网站的全部标签','down','展开其余 '+(g.rows.length-previewCount)+' 页','more',i):''
    let body=closed?'':list.map(t=>row(t,solo,i)).join('')+more
    if(grouped&&!solo&&!closed)body='<div class="branch">'+body+'</div>'
    const html=groupHeader(g,i)+body
    return grouped?'<section>'+html+'</section>':html
  }).join('')
  results.innerHTML=recentStrip()+(listHTML||'<div class="empty">没有匹配的标签页</div>')
  cursor=keep?nextCursor(previous,index,found):0
  results.scrollTop=keep?position:0
  const lost=id!=null&&found[cursor]?.id!==id
  highlight(false)
  const item=$('.result.current')
  if(lost&&item){
    const box=results.getBoundingClientRect()
    if(oldTop>=box.top&&oldTop<box.bottom)results.scrollTop+=item.getBoundingClientRect().top-oldTop
    item.scrollIntoView({block:'nearest'})
  }
}
function highlight(scroll=true){
  $('.result.current')?.classList.remove('current')
  const item=$('.result[data-i="'+cursor+'"]')
  item?.classList.add('current')
  if(scroll&&item){
    if(cursor===0)results.scrollTop=0
    else item.scrollIntoView({block:'nearest'})
  }
}
function updateMode(){
  for(const b of modes)b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
}
async function load(keep=false){
  const revision=++serial
  const [current,all,local]=await Promise.all([chrome.windows.getCurrent(),live(),
    panel?{}:chrome.storage.local.get(['settings','quickMode'])])
  if(revision!==serial)return
  win=current.id
  settings={...defaults,...local.settings}
  if(!initialized&&!panel&&modes.some(b=>b.dataset.mode===local.quickMode))mode=local.quickMode
  initialized=true
  updateMode()
  const ids=[...new Set([win,...all.map(t=>t.windowId)])].sort((a,b)=>a-b)
  tabs=all.map(t=>({...t,why:panel?'':safeReason(t,settings),windowName:t.windowId===win?'本窗口':'窗口 '+(ids.indexOf(t.windowId)+1)}))
    .sort((a,b)=>Number(a.windowId===win&&a.active)-Number(b.windowId===win&&b.active)||recent(a,b))
  currentTab=tabs.find(t=>t.active&&t.windowId===win)
  if(!panel){
    const copy=$('[data-act=copyCurrent]')
    copy.disabled=!currentTab||!web(currentTab.url)||!!currentTab.pendingUrl
    copy.title=copy.disabled?'当前没有可另开的普通网页':copyLabel
  }
  draw(keep)
  if(!keep&&!panel)input.focus()
}
async function choose(t,copy=false){
  if(busy)return
  if(copy&&(!t||!web(t.url)))return message('仅普通 HTTP 和 HTTPS 网页支持另开副本')
  busy=true
  try{
    if(copy)await openCopy(t,win)
    else if(t)await request('focusTab',{id:t.id})
    else await request('dashboard',{windowId:win})
    if(!panel)window.close()
  }catch(e){await load(true);message(copy?e.message:'页面已变化，请重新选择')}
  finally{busy=false;if(panel)later()}
}
function message(text,undoId,changes){
  clearTimeout(timer)
  undoGroups=changes
  if(panel){
    $('#summary').textContent=text
    timer=setTimeout(()=>load(true),3500)
    return
  }
  const bar=$('#feedback')
  bar.hidden=false
  bar.innerHTML='<span class="cut" title="'+esc(text)+'">'+esc(text)+'</span>'+
    (changes?btn('undoGroups','仅将本次入组的页面移出标签组','history','撤销入组'):
      undoId?btn('undo','重新打开这批网址','history','撤销','',undoId):'')+btn('clear','关闭提示','close')
  timer=setTimeout(()=>bar.hidden=true,8500)
}
async function changeTabs(job){
  if(busy)return
  busy=true
  clearTimeout(refresh)
  try{await job()}
  catch(e){message(e.message||'操作失败，请重试')}
  finally{busy=false;await load(true);input.focus({preventScroll:true})}
}
function closeRows(rows,name,checkGroup=false){
  const items=rows.filter(t=>!t.why).map(({id,url,windowId,groupId})=>({id,url,windowId,groupId}))
  if(!items.length)return
  return changeTabs(async()=>{
    const res=await request('close',{items,name:'快速关闭 · '+name.slice(0,60),checkGroup})
    const delta=items.length-res.count
    message('已关闭 '+res.count+' 页'+(delta?'，跳过 '+delta+' 页':'')+
      (res.unavailable?'，其中 '+res.unavailable+' 页无法恢复':''),res.count>(res.unavailable||0)?res.id:null)
  })
}
function buildGroups(site){
  const plans=site?sitePlans(site.rows,targets,settings,1):bulkPlans
  const items=plans.flatMap(plan=>plan.items.map(({id,url,windowId})=>({id,url,windowId})))
  if(!items.length)return
  return changeTabs(async()=>{
    const result=await request('siteGroups',{items,singleSite:!!site})
    if(!result.count)return message('没有可归组的页面，请检查原有分组或稍后重试')
    const skipped=items.length-result.count
    message('已将 '+result.count+' 页归入 '+result.groups+' 个标签组'+(skipped?'，跳过 '+skipped+' 页':''),null,result.changed)
  })
}
function askGroup(g){
  const rows=g.rows.filter(t=>!t.why)
  if(!rows.length)return
  review={rows,name:g.name,checkGroup:mode==='group'}
  const skipped=g.rows.length-rows.length
  const hidden=folded.has(g.key)?rows.length:preview(g)?g.rows.slice(previewCount).filter(t=>!t.why).length:0
  const detail=mode==='site'&&g.key!==g.name?g.key:g.detail
  $('#scope').textContent='将关闭「'+g.name+'」'+(detail?'（'+detail+'）':'')+
    (terms.length?'中匹配「'+input.value.trim()+'」的 ':'中的 ')+rows.length+' 页。'+
    (hidden?'其中 '+hidden+' 页未展开。':'')+
    (skipped?'另有 '+skipped+' 个受保护页面会保留。':'')
  $('#confirm').textContent='关闭 '+rows.length+' 页'
  dialog.showModal()
  $('#cancel').focus()
}
if(!panel){
  $('#groupAll').onclick=()=>buildGroups()
  $('[data-act=copyCurrent]').onclick=()=>choose(currentTab,true)
  $('#cancel').onclick=()=>dialog.close()
  $('#confirm').onclick=()=>{
    const {rows,name,checkGroup}=review
    dialog.close()
    closeRows(rows,name,checkGroup)
  }
  dialog.onclose=()=>{review=null;input.focus();if(!busy)later()}
  $('#feedback').onclick=e=>{
    const b=e.target.closest('button')
    if(!b||busy)return
    if(b.dataset.act==='clear')$('#feedback').hidden=true
    else if(b.dataset.act==='undoGroups'&&undoGroups)changeTabs(async()=>{
      const result=await request('undoSiteGroups',{items:undoGroups})
      message('已移出 '+result.count+' 页'+(result.count<undoGroups.length?'，其余页面已变化':''))
    })
    else changeTabs(async()=>{
      const res=await request('restore',{key:'history',id:b.dataset.val,windowId:win,undo:true})
      message('已重新打开 '+res.count+' 页'+(res.failed?'，未恢复 '+res.failed+' 页':''))
    })
  }
  $('#toggle').onclick=()=>{
    const foldable=groups.filter(g=>!single(g))
    if(foldable.every(g=>folded.has(g.key))){
      folded.clear()
      for(const g of foldable)if(large(g))expanded.add(g.key)
    }
    else for(const g of foldable)folded.add(g.key)
    draw();input.focus()
  }
}
for(const button of modes)button.onclick=()=>{
  mode=button.dataset.mode
  browsing=null
  expanded.clear()
  folded.clear()
  updateMode()
  draw()
  if(!panel){
    input.focus()
    chrome.storage.local.set({quickMode:mode}).catch(()=>message('本次分类已切换，未能记住偏好'))
  }
}
input.addEventListener('input',()=>{
  if(input.value.trim()){
    browsing??={folded,scroll:results.scrollTop,rows:found,index:cursor}
    folded=new Set()
    draw()
  }else if(browsing){
    folded=browsing.folded
    draw()
    cursor=nextCursor(browsing.rows,browsing.index,found)
    results.scrollTop=browsing.scroll
    highlight(false)
    browsing=null
  }else draw()
})
results.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||busy)return
  const i=Number(b.dataset.val)
  switch(b.dataset.act){
    case 'jump':return choose(tabs.find(t=>t.id===i),e.altKey)
    case 'more':{
      const g=groups[i]
      expanded.add(g.key)
      draw(true)
      cursor=found.findIndex(t=>t.id===g.rows[previewCount].id)
      highlight()
      input.focus({preventScroll:true})
      return
    }
    case 'fold':{
      const k=groups[i].key
      if(folded.has(k))folded.delete(k)
      else {folded.add(k);if(!terms.length)expanded.delete(k)}
      draw(true);input.focus({preventScroll:true});return
    }
    case 'groupSite':return buildGroups(groups[i])
    case 'closeGroup':return askGroup(groups[i])
    case 'closeTab':
      cursor=i;highlight(false)
      return closeRows([found[i]],found[i].title||host(found[i].url),mode==='group')
    default:if(b.classList.contains('result'))choose(found[+b.dataset.i],e.altKey)
  }
})
$('[data-act=dashboard]').onclick=()=>choose()
function later(){
  clearTimeout(refresh)
  refresh=setTimeout(()=>{if(!busy&&!dialog?.open)load(true)},160)
}
for(const event of [chrome.tabs.onUpdated,chrome.tabs.onActivated,chrome.tabs.onRemoved,chrome.tabs.onCreated,
  chrome.tabs.onAttached,chrome.tabs.onDetached,chrome.tabs.onMoved,chrome.tabGroups.onUpdated])event.addListener(later)
if(!panel){
  chrome.storage.local.onChanged.addListener(changes=>{if(changes.settings)later()})
  $('[data-act=panel]').onclick=async()=>{
    try{await chrome.sidePanel.open({windowId:win});window.close()}
    catch{$('#summary').textContent='未能打开侧栏，请从 Chrome 侧栏菜单选择栖页'}
  }
}
document.addEventListener('keydown',e=>{
  if(e.isComposing||dialog?.open||busy)return
  if(e.key==='Escape'&&input.value){
    e.preventDefault()
    input.value='';input.dispatchEvent(new Event('input'));input.focus()
    return
  }
  if(e.key==='/'&&e.target!==input){e.preventDefault();input.focus();input.select();return}
  if(e.key==='Enter' && document.activeElement===input){
    e.preventDefault()
    if(e.ctrlKey || e.metaKey) choose()
    else if(found.length) choose(found[cursor],e.altKey)
  }
  if(e.key==='ArrowRight'&&!input.value&&document.activeElement===input){
    const more=$('.result.current')?.closest('.branch')?.querySelector('.more')
    if(more){e.preventDefault();more.click()}
  }
  if(['ArrowDown','ArrowUp'].includes(e.key)&&found.length){
    e.preventDefault()
    input.focus()
    cursor=(cursor+(e.key==='ArrowDown'?1:-1)+found.length)%found.length
    highlight()
  }
})
load()
