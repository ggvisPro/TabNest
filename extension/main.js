import {defaults,age,host,web,canReopen,matches,keywords,analyze,groupBy,recent,safeReason} from './core.js'
import {live,state,focusTab,openCopy,request} from './browser.js'
import {$,esc,icon,btn,logo,title,favicon,siteIcons,marked,status} from './ui.js'
import {show,confirmAction,settingsForm,guide} from './modal.js'

const search=$('#search')
const win=(await chrome.windows.getCurrent()).id
let tabs=[],windows=[],report,store={settings:defaults},view='all',shown=[],blocks=[],cursor=-1
let selected=new Set(),fold=new Set(),anchor,serial=0,noticeTimer,busy=false,refreshTimer,terms=[]
const stored=()=>['shelf','history'].includes(view)
const views={
  all:['tabs','全部标签页'], duplicates:['copy','重复标签'], idle:['moon','久未访问'], audio:['sound','正在播放'],
  shelf:['stash','暂存架'],history:['history','关闭记录']
}
const layouts={window:['window','按窗口'],site:['site','按网站'],recent:['time','最近访问']}
const $content=$('#content')
const date=time=>new Date(time).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})
const tabById=id=>tabs.find(t=>t.id===+id)
const protectedByView=t=>view==='duplicates'&&report.keep.has(t.id)
const available=t=>!safeReason(t,store.settings)&&!protectedByView(t)
const label=id=>'窗口 '+(windows.indexOf(+id)+1)
const isCurrent=id=>+id===win
const navBtn=(key,name,mark,count)=>'<button data-act="view" data-val="'+key+'" title="'+name+' · '+count+'" aria-label="'+name+' '+count+'" aria-current="'+(view===key)+'">'+mark+'<span class="cut">'+name+'</span><small>'+count+'</small></button>'
const dot=id=>'<i class="spot c'+windows.indexOf(+id)%5+'"></i>'
function scope(key){
  switch(key){
    case 'all':return tabs
    case 'audio':return tabs.filter(t=>t.audible)
    case 'duplicates':return report.duplicates
    case 'idle':return report.idle
    case 'shelf':case 'history':return store[key]
    default:return tabs.filter(t=>t.windowId===+key)
  }
}
function sidebar(){
  const section=keys=>keys.map(key=>navBtn(key,views[key][1],icon(views[key][0],18),
    key==='duplicates'?'可清理 '+report.extra.length+' 页':scope(key).length)).join('')
  const windowsList=windows.map(id=>navBtn(String(id),label(id)+(isCurrent(id)?' · 当前':''),dot(id),scope(id).length)).join('')
  $('#nav').innerHTML=section(['all','duplicates','idle','audio'])+
    '<h3>我的窗口</h3>'+windowsList+'<h3>本地保存</h3>'+section(['shelf','history'])
}
function render(){
  sidebar()
  const source=scope(view), q=search.value.trim(), saved=stored()
  const duplicate=view==='duplicates'
  const count=source.length
  terms=keywords(q)
  shown=saved?[]:source.filter(t=>matches(t,terms))
  const extraCount=duplicate?shown.filter(available).length:0
  $('#heading').textContent=views[view]?.[1] || label(view)
  let info= count+' 个标签页　·　'+new Set(source.map(t=>host(t.url))).size+' 个网站'
  if(view==='all') info=count+' 个标签页　·　'+windows.length+' 个窗口　·　'+new Set(tabs.map(t=>host(t.url))).size+' 个网站'
  if(duplicate) info=(q?'匹配 ':'')+new Set(shown.map(t=>t.url)).size+' 组 · 共 '+shown.length+' 页 · 可清理 '+extraCount+' 页'
  if(view==='idle') info='超过 '+store.settings.days+' 天没有访问的 '+count+' 个标签页，已排除受保护页面'
  if(view==='audio') info=count+' 个标签页正在播放，点击标题前往'
  if(saved) info=view==='shelf'?count+' 组暂存与快照，仅保存在这台设备上':'仅保留最近 20 批通过栖页关闭的网址'
  $('#stats').textContent=info
  search.placeholder=saved?'搜索保存的名称、标题或网址':'搜索标题、网址或标签组'
  const actions=$('#actions')
  if(saved) actions.innerHTML=view==='shelf'?btn('import','从本地备份导入','upload','导入','border')+btn('export','导出暂存架','download','导出备份','primary'):''
  else if(duplicate){
    actions.innerHTML=btn('dedupe','检查后关闭重复副本','copy','清理 '+extraCount+' 个副本','primary')
    actions.querySelector('button').disabled=!extraCount
  }
  else if(view==='idle') actions.innerHTML=btn('sleepIdle','保留标签并释放内存','moon','休眠','border')+btn('stashIdle','先保存再关闭','stash','暂存闲置页','primary')
  else actions.innerHTML=btn('snapshot','保存当前列表的网址，保留原页','camera','保存快照','border')+btn('clean','查看整理建议','clean','整理标签','primary')
  $('#switcher').innerHTML= saved || duplicate ? '' : Object.entries(layouts).map(([k,[i,n]])=>
    btn('layout',n,i,n,k===store.settings.layout?'chosen':'',k)).join('')
  $('#switcher').hidden=saved||duplicate
  if(saved){
    blocks=[]
    const filtered=source.filter(b=>matches({title:b.name},terms)||b.tabs.some(t=>matches(t,terms)))
    $content.innerHTML=filtered.map(savedBlock).join('')||empty(q)
  }else{
    const ids=new Set(shown.filter(available).map(t=>t.id))
    selected=new Set([...selected].filter(id=>ids.has(id)))
    blocks=makeBlocks(shown)
    $content.innerHTML=blocks.map(block).join('')||empty(q)
  }
  updateChecks()
  keyboardMark(false)
}
function empty(q){
  const blank={
    all:'当前没有其他标签页',duplicates:'没有重复的网址',idle:'没有久未访问的标签页',audio:'没有正在播放的标签页',
    shelf:'还没有暂存。勾选标签页后点「暂存」，或保存一份快照。',history:'通过栖页关闭的页面会保留在这里'
  }
  return '<div class="empty">'+icon(q?'search':views[view]?.[0]||'window',30)+(q?'没有找到匹配项':blank[view]||'这个窗口暂时没有页面')+(q?btn('clearSearch','清空搜索','','清空搜索'):'')+'</div>'
}
function makeBlocks(rows){
  if (!rows.length) return []
  if(view==='duplicates') return [...groupBy(rows,t=>t.url)].map(([name,tabs])=>({key:name,name,mark:icon('copy'),tabs}))
  if(store.settings.layout==='recent') return [{key:'recent',name:'最近访问',mark:icon('time'),tabs:[...rows].sort(recent)}]
  if(store.settings.layout==='site') return [...groupBy(rows,t=>host(t.url))].sort((a,b)=>b[1].length-a[1].length)
    .map(([key,tabs])=>({name:tabs[0].siteName||key,key,site:true,mark:siteIcons(tabs),tabs}))
  return [...groupBy(rows,t=>t.windowId)].map(([id,tabs])=>({key:id,name:label(id),current:isCurrent(id),mark:dot(id),tabs}))
}
function checkbox(data,name){
  return '<input type="checkbox" '+data+' aria-label="'+esc(name)+'">'
}
function block(b,i){
  const collapsed=fold.has(b.key),free=b.tabs.filter(available)
  const top='<div class="blockhead"><button class="fold" data-act="fold" data-val="'+i+'" aria-expanded="'+!collapsed+'">'+
    icon(collapsed?'right':'down',15)+b.mark+'<strong class="cut" title="'+esc(b.site?b.key:b.name)+'">'+marked(b.name,terms)+'</strong>'+
    (b.current?'<span class="currenttag">当前</span>':'')+'<small class="siteCount">'+b.tabs.length+'</small>'+
    (b.site&&b.name!==b.key?'<small class="cut">'+marked(b.key,terms)+'</small>':'')+'</button>'+
    (free.length?'<div class="cluster sectionActions">'+btn('selectBlock','选中本组可操作的页面','','选中本组','minor',i)+btn('stashBlock','暂存此列表内可操作的标签页','stash','暂存','minor',i)+'</div>':'')+'</div>'
  return '<section>'+top+(collapsed?'':'<div class="card">'+b.tabs.map(row).join('')+'</div>')+'</section>'
}
function row(t){
  const why=safeReason(t,store.settings)||(protectedByView(t)?'保留这一份':'')
  const choice=why?'<span class="locked" title="'+esc(why)+' · 已保护">'+icon('shield',16)+'</span>':checkbox('data-id="'+t.id+'"','选择 '+t.title)
  const bySite=store.settings.layout==='site'&&view!=='duplicates'
  const group=t.group&&(!bySite||t.group.title!==t.siteName)?'<span class="tag cut '+t.group.color+'">'+marked(t.group.title||'未命名组',terms)+'</span>':''
  const tag=view==='duplicates' && report.keep.has(t.id)?'<span class="tag green">建议保留</span>':group
  const address=store.settings.layout==='window' && view!=='duplicates'?host(t.url):t.windowName
  const meta='<span class="domain cut">'+marked(address,terms,5)+'</span><span class="time">'+age(t)+'</span>'
  return '<div class="row" data-row="'+t.id+'"><label class="box">'+choice+'</label>'+
    '<button class="entry" data-act="go" data-val="'+t.id+'" title="'+esc((t.title||'')+'\n'+t.url+(why?'\n'+why:''))+'">'+
    (bySite?'':favicon(t))+title(t,terms)+status(t)+tag+meta+'</button>'+
    (why?'<span class="pad"></span>':btn('closeOne',canReopen(t.url)?'关闭并保留网址':'关闭此页，无法从栖页恢复','close','','x',t.id))+'</div>'
}
function savedBlock(b){
  const isFolded=!fold.has(b.id)
  return '<section class="card saved"><div class="blockhead">'+
    '<button class="fold" data-act="savedFold" data-val="'+b.id+'" aria-expanded="'+!isFolded+'">'+icon(isFolded?'right':'down',15)+
    '<strong class="cut">'+esc(b.name)+'</strong><small>'+b.tabs.length+' 页 · '+date(b.time)+'</small></button>'+
    btn('rename','重命名','edit','','',b.id)+btn('delete','删除这条本地记录','delete','','',b.id)+
    btn('restore','恢复本组页面','history','恢复','minor',b.id)+'</div>'+
    (isFolded?'':b.tabs.map((t,i)=>'<button class="savedRow" data-act="open" data-val="'+b.id+':'+i+'" title="'+esc(t.url)+'">'+
      favicon(t)+title(t,terms)+'<span class="domain cut">'+(canReopen(t.url)?marked(host(t.url),terms,5):'无法恢复')+'</span>'+icon('expand',15)+'</button>').join(''))+'</section>'
}
function updateChecks(){
  const n=selected.size
  const free=shown.filter(available)
  $('#selection').innerHTML=stored()||!shown.length?'':'<label class="all">'+
    (free.length?checkbox('id="all"','全选当前筛选中可操作的页面'):'')+
    (n?'已选 '+n+' 项':free.length?'全选':'均受保护')+'</label>'+
    (n?'<div class="cluster bulk">'+btn('group','按窗口新建原生标签组','group','分组')+
      btn('move','移动到其他窗口','move','移动')+btn('sleep','释放内存','moon','休眠')+
      btn('stash','保存并关闭','stash','暂存')+btn('close','关闭已选页','close','关闭')+'</div>':
      '<span class="hint">'+(search.value?'匹配 '+shown.length+' 页':'')+'</span>')+
    '<span class="space"></span>'+(n?btn('none','取消选择','','取消','minor'):
      btn('foldAll','展开或折叠全部',blocks.every(b=>fold.has(b.key))?'unfold':'fold',blocks.every(b=>fold.has(b.key))?'全部展开':'全部折叠','minor'))
  if($('#all')){
    $('#all').checked=n===free.length
    $('#all').indeterminate=n>0 && n<free.length
  }
  for(const c of document.querySelectorAll('[data-id]')) c.checked=selected.has(+c.dataset.id)
  for(const b of document.querySelectorAll('[data-act=selectBlock]')){
    const all=blocks[+b.dataset.val].tabs.filter(available).every(t=>selected.has(t.id))
    b.textContent=all?'取消本组':'选中本组'
    b.setAttribute('aria-pressed',String(all))
    b.title=all?'取消本组选择':'选中本组可操作的页面'
    b.setAttribute('aria-label',b.title)
  }
}
function keyboardMark(scroll=true){
  $('.row.highlight')?.classList.remove('highlight')
  const el=document.querySelectorAll('.row')[cursor]
  if(!el)return
  el.classList.add('highlight')
  if(scroll)el.scrollIntoView({block:'nearest'})
}
function reset(){
  search.value='';cursor=-1;anchor=null;selected.clear();fold.clear()
  window.scrollTo(0,0)
}
async function refresh(){
  const rev=++serial
  const [all,data]=await Promise.all([live(),state()])
  if (rev!==serial) return
  store=data
  windows=[...new Set([win,...all.map(t=>t.windowId)])].sort((a,b)=>a-b)
  tabs=all.map(t=>({...t,windowName:label(t.windowId)})).sort((a,b)=>
    Number(isCurrent(b.windowId))-Number(isCurrent(a.windowId))||a.windowId-b.windowId||a.index-b.index)
  report=analyze(tabs,store.settings)
  if(!views[view]&&!windows.includes(+view)){view='all';reset()}
  document.body.classList.toggle('compact',!!store.settings.compact)
  render()
}
function later(){
  clearTimeout(refreshTimer)
  refreshTimer=setTimeout(()=>{if(!busy&&!document.hidden) refresh().catch(failed)},140)
}
function notify(text,saved){
  clearTimeout(noticeTimer)
  const toast=$('#toast')
  toast.hidden=false
  toast.innerHTML='<span>'+esc(text)+'</span>'+(saved?btn('undo','重新打开网址','history','撤销','',saved.key+':'+saved.id):'')+btn('dismiss','关闭提示','close')
  noticeTimer=setTimeout(()=>toast.hidden=true,7500)
}
function failed(e){notify(e.message||'操作没有完成，请重试')}

async function perform(type,source,flags={}){
  const rows=source.filter(t=>{
    if(type==='snapshot') return web(t.url)
    if(!available(t))return false
    if(type==='stash')return canReopen(t.url)
    if(type==='sleep')return !t.discarded && t.autoDiscardable!==false
    if(type==='group')return t.groupId===-1
    return true
  })
  if(!rows.length) return notify('此范围内没有符合条件的标签页')
  const labels={close:flags.dedupe?'重复副本':'关闭记录',stash:flags.idle?'久未访问':'暂存',snapshot:'快照',group:'新标签组'}
  const common=rows.every(t=>host(t.url)===host(rows[0].url))?host(rows[0].url):''
  const name=type==='group'?common||labels.group:(common||labels[type]||'标签页')+' · '+date(Date.now())
  const args=await confirmAction(type,rows,{name,windows,skipped:source.length-rows.length,...flags})
  if(!args) return
  const result=await request(type,{...args,...flags,dedupe:!!flags.dedupe||view==='duplicates'&&['close','stash'].includes(type)})
  const msg={close:'已关闭',stash:'已暂存',sleep:'已休眠',move:'已移动',group:'已分组',auto:'已分组',snapshot:'已保存'}
  const other=args.items.length-result.count
  notify(msg[type]+' '+result.count+' 页'+(other?'，跳过 '+other+' 页':'')+
    (result.unavailable?'，其中 '+result.unavailable+' 页无法恢复':''),
    result.id&&result.count>(result.unavailable||0)?result:null)
  selected.clear()
}
async function reopen(key,id,separate=false,undo=false){
  const result=await request('restore',{key,id,windowId:win,separate,undo})
  const total=store[key].find(b=>b.id===id)?.tabs.length
  notify('已重新打开 '+result.count+' 页'+(total>result.count?'，失败 '+(total-result.count)+' 页':'')+(result.groupErrors?'，部分分组未恢复':''))
}
async function savedAction(act,id){
  const b=store[view].find(b=>b.id===id)
  if(!b)return
  if(act==='restore'){
    const answer=await show('恢复 '+b.tabs.length+' 个标签页','<p>将打开「'+esc(b.name)+'」中的全部网址，保留原记录。已打开的网址也会新建标签。</p>'+
      '<label class="field inline">按原窗口分别在新窗口打开<input type="checkbox" name="separate"></label>','恢复全部')
    if(answer)await reopen(view,id,answer.has('separate'))
  }else if(act==='rename'){
    const answer=await show('重命名','<label class="field">名称<input name="name" maxlength="80" required value="'+esc(b.name)+'"></label>','保存')
    const name=answer?.get('name').trim()
    if(name) await request('rename',{key:view,id,name})
  }else if(act==='delete'){
    if(await show('删除记录','<p>将永久删除「'+esc(b.name)+'」中的 '+b.tabs.length+' 条本地记录，已打开的标签不受影响。</p>','永久删除'))
      await request('delete',{key:view,id})
  }
}
async function exportShelf(){
  if(!store.shelf.length)return notify('暂存架为空')
  // File paths and internal browser links stay on this device.
  const items=store.shelf.map(b=>({...b,tabs:b.tabs.filter(t=>web(t.url))})).filter(b=>b.tabs.length)
  const local=store.shelf.reduce((sum,b)=>sum+b.tabs.filter(t=>!web(t.url)).length,0)
  if(!items.length)return notify('仅有本地或浏览器页面，没有可导出的普通网址')
  if(local&&!await show('导出普通网页','<p>'+local+' 个本地文件或浏览器页面仅保留在本机，不会写入备份。</p>','继续导出'))return
  const data=JSON.stringify({format:'tabnest-1',items})
  const url=URL.createObjectURL(new Blob([data],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url;a.download='栖页备份-'+new Date().toLocaleDateString('sv-SE')+'.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),10000)
}
$('#file').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file)return
  try {
    if(file.size>10*1024*1024) throw Error('文件超过 10 MB')
    const input=JSON.parse(await file.text())
    if(!await show('导入本地备份','<p>请确认文件来源可信。导入后会追加到暂存架，不会自动打开网址或覆盖原记录。</p>','导入')) return
    const {count}=await request('import',{input})
    notify('已导入 '+count+' 组记录')
    await refresh()
  }catch(e){failed(e)}
}
const toggle=k=>fold.has(k)?fold.delete(k):fold.add(k)
async function action(act,val){
  const inScope=t=>shown.some(row=>row.id===t.id)
  if(act==='dismiss'){$('#toast').hidden=true;return}
  if(act==='go')return focusTab(+val)
  if(act==='copy')return openCopy(tabById(val),win)
  if(act==='view'){view=val;reset();render();return}
  if(act==='layout'){
    store.settings.layout=val;fold.clear();cursor=-1;render()
    return request('settings',{changes:{layout:val}})
  }
  if(act==='foldAll'){
    fold=blocks.every(b=>fold.has(b.key))?new Set():new Set(blocks.map(b=>b.key))
    cursor=-1;render();return
  }
  if(act==='fold'||act==='savedFold'){toggle(act==='fold'?blocks[+val].key:val);cursor=-1;render();return}
  if(act==='selectBlock'){
    const free=blocks[+val].tabs.filter(available)
    const all=free.every(t=>selected.has(t.id))
    for(const t of free)all?selected.delete(t.id):selected.add(t.id)
    anchor=null;updateChecks();return
  }
  if(act==='none'){selected.clear();updateChecks();return}
  if(act==='clearSearch'){search.value='';search.dispatchEvent(new Event('input'));search.focus();return}
  if(act==='open'){
    const [id,index]=val.split(':')
    const t=store[view].find(b=>b.id===id)?.tabs[index]
    if(!canReopen(t?.url))return notify('此页面不能从网址恢复')
    try {await chrome.tabs.create({url:t.url,windowId:win})}
    catch {notify('Chrome 未能重新打开此页面，请检查地址和文件访问权限')}
    return
  }
  if(busy)return
  busy=true
  try {
    if(act==='clean'){
      const groups=analyze(shown,store.settings).groups
      act=await guide(report.extra.filter(inScope).length,report.idle.filter(inScope).length,groups.length,store.settings.days)
      if(!act)return
    }
    switch(act){
      case 'keys':
        await chrome.tabs.create({url:'chrome://extensions/shortcuts'});break
      case 'settings':{
        // This view may still be waiting for its debounced refresh.
        const {settings}=await chrome.storage.local.get('settings')
        const changes=await settingsForm({...defaults,...settings})
        if(changes)await request('settings',{changes})
        break
      }
      case 'snapshot':await perform('snapshot',shown);break
      case 'dedupe':await perform('close',report.extra.filter(inScope),{dedupe:true});break
      case 'stashIdle':await perform('stash',report.idle.filter(inScope),{idle:true});break
      case 'sleepIdle':await perform('sleep',shown,{idle:true});break
      case 'auto':await perform('auto',analyze(shown,store.settings).groups.flat());break
      case 'closeOne':await perform('close',[tabById(val)]);break
      case 'stashBlock':await perform('stash',blocks[+val].tabs);break
      case 'group':case 'stash':case 'move':case 'close':case 'sleep':
        await perform(act,shown.filter(t=>selected.has(t.id)));break
      case 'undo':{
        const [key,id]=val.split(':')
        await reopen(key,id,false,true)
        break
      }
      case 'rename':case 'restore':case 'delete':await savedAction(act,val);break
      case 'export':await exportShelf();break
      case 'import':$('#file').click();break
    }
  }finally{busy=false;await refresh()}
}

document.addEventListener('click',e=>{
  if(e.target.closest('dialog'))return
  const b=e.target.closest('button[data-act]')
  if(b) action(e.altKey&&b.dataset.act==='go'?'copy':b.dataset.act,b.dataset.val).catch(failed)
  const t=e.target
  if(t.id==='all'){
    selected=new Set(t.checked?shown.filter(available).map(t=>t.id):[])
    anchor=null;updateChecks()
  }else if(t.matches('[data-id]')){
    const ids=Array.from(document.querySelectorAll('[data-id]'),c=>+c.dataset.id)
    const id=+t.dataset.id
    const a=e.shiftKey && ids.includes(anchor)?ids.indexOf(anchor):ids.indexOf(id),b=ids.indexOf(id)
    for(const key of ids.slice(Math.min(a,b),Math.max(a,b)+1)) t.checked?selected.add(key):selected.delete(key)
    anchor=id;updateChecks()
  }
})
search.oninput=()=>{
  fold.clear();anchor=null;cursor=search.value.trim()?0:-1
  window.scrollTo(0,0);render()
}
document.addEventListener('keydown',e=>{
  if(e.isComposing||$('#modal').open)return
  if(e.key==='Escape'){
    if(selected.size){selected.clear();updateChecks()}
    else if(search.value)action('clearSearch')
    else search.blur()
    return
  }
  if((e.key==='/'&&e.target!==search)||((e.ctrlKey||e.metaKey)&&e.key==='k')){
    e.preventDefault();search.focus();search.select();return
  }
  if(stored()||!(e.target===search||e.target===document.body))return
  const rows=document.querySelectorAll('.row')
  if(e.key==='Enter'&&rows.length){e.preventDefault();action(e.altKey?'copy':'go',rows[Math.max(0,cursor)]?.dataset.row||rows[0].dataset.row).catch(failed)}
  if(['ArrowDown','ArrowUp'].includes(e.key)&&rows.length){
    e.preventDefault()
    cursor=cursor<0?(e.key==='ArrowDown'?0:rows.length-1):(cursor+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length
    keyboardMark()
  }
})
$('#brand').innerHTML=logo
$('#lens').innerHTML=icon('search',19)
$('#tools').innerHTML=btn('settings','偏好设置','settings','偏好设置')+btn('keys','在 Chrome 中设置快捷键','keys')
for(const event of [chrome.tabs.onCreated,chrome.tabs.onRemoved,chrome.tabs.onUpdated,chrome.tabs.onMoved,chrome.tabs.onActivated,
  chrome.tabs.onAttached,chrome.tabs.onDetached,chrome.tabGroups.onUpdated,chrome.windows.onRemoved,chrome.storage.onChanged])
  event.addListener(later)
document.addEventListener('visibilitychange',later)
setInterval(later,60000)
refresh().catch(failed)
