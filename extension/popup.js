import {live,focusTab,request} from './browser.js'
import {matches,recent,host,groupBy,defaults,safeReason,canReopen} from './core.js'
import {$,esc,logo,icon,btn,favicon,title,status} from './ui.js'

const input=$('#query'),results=$('#results'),dialog=$('dialog')
const panel=document.body.classList.contains('panel')
const modes=[...document.querySelectorAll('[data-mode]')]
$('header').innerHTML=logo+'<div class="utilities">'+(!panel?btn('panel','在侧栏中常驻','panel','侧栏','border'):'')+btn('dashboard','打开管理页','expand','管理全部','border')+'</div>'
$('#lens').innerHTML=icon('search',19)
if (!panel&&!navigator.platform.includes('Mac')) $('#mod').textContent='Ctrl'
let tabs=[],found=[],groups=[],cursor=0,win,mode=panel?'recent':'site',refresh,serial=0
let settings=defaults, initialized=false, busy=false, timer, review
const folded=new Set()

function sections(rows){
  if(mode==='recent'||mode==='here')return rows.length?[{rows}]:[]
  const keyOf=t=>mode==='site'?host(t.url):mode==='window'?t.windowId:
    t.groupId<0?'none':t.windowId+'|'+t.groupId
  const list=[]
  for(const [key,items] of groupBy(rows,keyOf)){
    const first=items[0]
    let name=key,detail=''
    if(mode==='window'){
      name=first.windowName
      items.sort((a,b)=>a.index-b.index)
    }else if(mode==='group'){
      name=key==='none'?'未分组':first.group?.title||'未命名组'
      if(key!=='none')detail=first.windowName
    }
    list.push({key,name,detail,rows:items})
  }
  if(mode==='window')list.sort((a,b)=>Number(b.key===win)-Number(a.key===win)||a.key-b.key)
  if(mode==='site')list.sort((a,b)=>b.rows.length-a.rows.length)
  if(mode==='group')list.sort((a,b)=>Number(a.key==='none')-Number(b.key==='none'))
  return list
}
function groupHeader(g,i){
  if(g.key===undefined)return ''
  if(panel)return '<div class="section cut">'+esc(g.name)+'</div>'
  const closed=folded.has(g.key)
  const mark=mode==='site'?favicon(g.rows[0]):icon(mode,15)
  const n=g.rows.filter(t=>!t.why).length
  const action=n ? btn('closeGroup','关闭「'+g.name+'」中可关闭的 '+n+' 页','close',
    input.value.trim()?'关闭匹配项':'关闭本组','groupClose',i) : '<small class="protected">均受保护</small>'
  return '<div class="section"><button class="fold" data-act="fold" data-val="'+i+'" aria-expanded="'+!closed+'" title="'+esc(g.name)+'">'+
    icon(closed?'right':'down',15)+mark+'<b class="cut">'+esc(g.name)+'</b><span class="qty">'+g.rows.length+'</span>'+
    (g.detail?'<small>'+esc(g.detail)+'</small>':'')+'</button>'+action+'</div>'
}
function row(t){
  const i=found.push(t)-1
  const here=t.windowId===win&&t.active
  const domain=host(t.url)
  const page='<button class="result" data-i="'+i+'" aria-current="'+(here?'page':'false')+'" title="'+esc((t.title||domain)+'\n'+t.url)+'">'+
    favicon(t)+title(t)+status(t)+
    (panel||mode!=='site'?'<small class="cut">'+esc(domain)+'</small>':'')+
    (panel||mode!=='window'?'<em>'+(here?'当前页':t.windowName)+'</em>':'')+icon('enter',14)+'</button>'
  if(panel)return page
  const control=t.why?'<span class="locked" title="'+esc(t.why)+' · 已保护" aria-label="'+esc(t.why)+' · 已保护">'+icon('shield',15)+'</span>':
    btn('closeTab','关闭「'+(t.title||domain)+'」'+(canReopen(t.url)?'并保留网址':'，无法从栖页恢复'),'close','','single',i)
  return '<div class="line">'+page+control+'</div>'
}
function draw(keep=false){
  const id=keep?found[cursor]?.id:null
  const rows=tabs.filter(t=>(mode!=='here'||t.windowId===win)&&matches(t,input.value))
  if(mode==='here')rows.sort((a,b)=>a.index-b.index)
  groups=sections(rows)
  const grouped=!panel&&mode!=='recent'&&groups.length>0
  const prefix=input.value.trim()?'匹配 ':'共 '
  $('#summary').textContent=panel? (input.value?'匹配结果':'打开的标签')+' · '+rows.length:
    prefix+rows.length+' 个标签页'+(grouped?' · '+groups.length+({site:' 个网站',window:' 个窗口',group:' 组'})[mode]:'')
  if(!panel){
    $('#toggle').hidden=!grouped
    $('#toggle').textContent=groups.every(g=>folded.has(g.key))?'全部展开':'全部折叠'
  }
  const position=results.scrollTop
  found=[]
  results.innerHTML=groups.map((g,i)=>{
    const body=folded.has(g.key)?'':g.rows.map(row).join('')
    const html=groupHeader(g,i)+body
    return grouped?'<section>'+html+'</section>':html
  }).join('') || '<div class="empty">没有匹配的标签页</div>'
  cursor=keep?found.findIndex(t=>t.id===id):0
  if(cursor<0)cursor=0
  results.scrollTop=keep?position:0
  highlight(false)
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
  draw(keep)
  if(!keep&&!panel)input.focus()
}
async function choose(t){
  if(busy)return
  try{
    if(t) await focusTab(t.id)
    else await request('dashboard',{windowId:win})
    if(!panel)window.close()
  }catch{await load();$('#summary').textContent='页面已变化，请重新选择'}
}
function message(text,undoId){
  const bar=$('#feedback')
  clearTimeout(timer)
  bar.hidden=false
  bar.innerHTML='<span class="cut" title="'+esc(text)+'">'+esc(text)+'</span>'+
    (undoId?btn('undo','重新打开这批网址','history','撤销','',undoId):'')+btn('clear','关闭提示','close')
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
function askGroup(g){
  const rows=g.rows.filter(t=>!t.why)
  if(!rows.length)return
  review={rows,name:g.name,checkGroup:mode==='group'}
  const skipped=g.rows.length-rows.length
  $('#scope').textContent='「'+g.name+'」'+(g.detail?' · '+g.detail:'')+' 中'+
    (input.value.trim()?'匹配「'+input.value.trim()+'」的':'可关闭的')+rows.length+' 页。'+
    (skipped?'另有 '+skipped+' 个受保护页面会保留。':'')
  $('#confirm').textContent='关闭 '+rows.length+' 页'
  dialog.showModal()
  $('#cancel').focus()
}
if(!panel){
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
    else changeTabs(async()=>{
      const res=await request('restore',{key:'history',id:b.dataset.val,windowId:win,undo:true})
      message('已重新打开 '+res.count+' 页'+(res.failed?'，未恢复 '+res.failed+' 页':''))
    })
  }
  $('#toggle').onclick=()=>{
    if(groups.every(g=>folded.has(g.key)))folded.clear()
    else for(const g of groups)folded.add(g.key)
    draw();input.focus()
  }
}
for(const button of modes)button.onclick=()=>{
  mode=button.dataset.mode
  folded.clear()
  updateMode()
  draw()
  if(!panel){
    input.focus()
    chrome.storage.local.set({quickMode:mode}).catch(()=>message('本次分类已切换，未能记住偏好'))
  }
}
input.addEventListener('input',()=>{folded.clear();draw()})
results.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||busy)return
  const i=Number(b.dataset.val)
  switch(b.dataset.act){
    case 'fold':{
      const k=groups[i].key
      if(folded.has(k))folded.delete(k)
      else folded.add(k)
      draw(true);input.focus({preventScroll:true});return
    }
    case 'closeGroup':return askGroup(groups[i])
    case 'closeTab':return closeRows([found[i]],found[i].title||host(found[i].url),mode==='group')
    default:if(b.classList.contains('result'))choose(found[+b.dataset.i])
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
  if(e.key==='/'&&e.target!==input){e.preventDefault();input.focus();input.select();return}
  if(e.key==='Enter' && document.activeElement===input){
    e.preventDefault()
    if(e.ctrlKey || e.metaKey) choose()
    else if(found.length) choose(found[cursor])
  }
  if(['ArrowDown','ArrowUp'].includes(e.key)&&found.length){
    e.preventDefault()
    input.focus()
    cursor=(cursor+(e.key==='ArrowDown'?1:-1)+found.length)%found.length
    highlight()
  }
})
load()
