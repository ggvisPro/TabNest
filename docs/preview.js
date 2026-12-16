// A self-contained demonstration with invented pages. No browser data is accessed.
const pages = [
  ['notes.example','京都旅行 · 三天两夜散步路线','窗口 1','旅行','N','notes'],
  ['photo.example','相册 · 去年秋天的山与湖','窗口 2','摄影','P','photo'],
  ['atlas.example','城市地图 · 京都的古书店','窗口 1','旅行','A','atlas'],
  ['notes.example','旅行清单 · 相机和手账','窗口 2','旅行','N','notes'],
  ['photo.example','相册 · 森林里的小鸟','窗口 1','摄影','P','photo'],
  ['notes.example','周末的咖啡店与面包房','窗口 1','收藏','N','notes'],
  ['atlas.example','湖畔步道 · 旅行地图','窗口 2','旅行','A','atlas'],
  ['photo.example','相册 · 窗边的清晨','窗口 2','摄影','P','photo']
].map(([site,title,window,group,letter,cls],id)=>({site,title,window,group,letter,cls,id}))
const $=q=>document.querySelector(q)
const input=$('#input'),items=$('#items'),action=$('#action')
const modes=[...document.querySelectorAll('[data-mode]')]
const folded=new Set()
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
let mode='site', opened=pages.slice(), visible=[], groups=[], cursor=0
function clearFeedback(){
  $('#hint').hidden=false
  action.hidden=true
}
function feedback(text,label,run){
  $('#hint').hidden=true
  action.hidden=false
  action.firstElementChild.textContent=text
  const button=action.querySelector('button')
  button.textContent=label
  button.onclick=()=>{clearFeedback();run()}
  action.lastElementChild.onclick=clearFeedback
}
function render(){
  const words=input.value.trim().toLowerCase().split(/\s+/)
  const rows=opened.filter(t=>words.every(w=>[t.title,t.site,t.group,t.window].join(' ').toLowerCase().includes(w)))
  const flat=mode==='recent'
  groups=[]
  for(const t of rows){
    const name=flat?'':t[mode]
    let g=groups.find(g=>g.name===name)
    if(!g){g={name,pages:[]};groups.push(g)}
    g.pages.push(t)
  }
  const unit={site:' 个网站',group:' 组',window:' 个窗口'}
  $('#count').textContent=(input.value?'匹配 ':'共 ')+rows.length+' 个标签页'+(flat?'':' · '+groups.length+unit[mode])
  $('#fold').hidden=flat||!rows.length
  $('#fold').textContent=folded.size===groups.length?'全部展开':'全部折叠'
  modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)))
  cursor=0
  visible=[]
  // All markup below is constructed from the static examples above.
  items.innerHTML=groups.map(({name,pages},i)=>{
    const closed=folded.has(name)
    const header=flat?'':'<div class="section"><button data-fold="'+i+'" aria-expanded="'+!closed+'">'+icon('down')+'<b>'+name+'</b><small>'+pages.length+'</small></button><button data-batch="'+i+'">'+icon('cross')+(input.value?'关闭匹配项':'关闭本组')+'</button></div>'
    return header+(closed?'':pages.map(t=>{
      const id=visible.push(t)-1
      return '<div class="row"><i class="'+t.cls+'">'+t.letter+'</i><button data-pick="'+id+'" title="'+t.title+'">'+t.title+'</button><small>'+(mode==='window'?t.group:t.window)+'</small>'+icon('back')+'<button data-x="'+id+'" aria-label="关闭示例 '+t.title+'">'+icon('cross')+'</button></div>'
    }).join(''))
  }).join('') || '<div class="empty">'+(opened.length?'没有找到匹配的示例，试试「京都」':'示例标签已收起，点右上角重置')+'</div>'
  items.scrollTop=0
  mark()
}
function mark(move=false){
  items.querySelectorAll('.row').forEach((row,i)=>{
    row.classList.toggle('active',cursor===i)
    if(move&&i===cursor){
      const top=row.getBoundingClientRect().top-items.getBoundingClientRect().top
      if(top<0)items.scrollTop+=top
      if(top+row.offsetHeight>items.clientHeight)items.scrollTop+=top+row.offsetHeight-items.clientHeight
    }
  })
}
function restart(){
  clearFeedback();folded.clear();render()
}
function choose(t){
  if(!t)return
  opened=[t,...opened.filter(x=>x!==t)]
  mode='recent';input.value='';restart()
  feedback('已切换到「'+t.title+'」','继续搜索',()=>input.focus())
}
function remove(list){
  const prior=opened
  opened=opened.filter(t=>!list.includes(t))
  folded.clear()
  render()
  feedback('已关闭 '+list.length+' 个示例标签','撤销',()=>{opened=prior;restart()})
}
items.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  const {pick,x,batch,fold}=b.dataset
  if(pick!=null)return choose(visible[pick])
  if(x!=null)return remove([visible[x]])
  if(batch!=null){
    const list=groups[batch].pages
    return feedback('关闭这一组的 '+list.length+' 个示例标签？','确认关闭',()=>remove(list))
  }
  if(fold!=null){
    const name=groups[fold].name
    if(folded.has(name))folded.delete(name)
    else folded.add(name)
    clearFeedback();render()
  }
}
$('#reset').onclick=()=>{mode='site';input.value='';opened=pages.slice();restart()}
$('#fold').onclick=()=>{
  if(folded.size===groups.length)folded.clear()
  else groups.forEach(g=>folded.add(g.name))
  clearFeedback();render()
}
modes.forEach(b=>b.onclick=()=>{mode=b.dataset.mode;restart()})
input.oninput=restart
input.onkeydown=e=>{
  if(e.isComposing||!visible.length)return
  if(e.key==='Enter')choose(visible[cursor])
  if(['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault()
    cursor=(cursor+(e.key==='ArrowUp'?-1:1)+visible.length)%visible.length
    mark(true)
  }
}
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&e.target!==input&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
    e.preventDefault();input.focus();input.select()
  }
})
$('#copy').onclick=async()=>{
  const el=$('#copy code')
  try{
    await navigator.clipboard.writeText(el.textContent)
    $('#copy span').textContent='已复制'
  }catch{
    const range=document.createRange()
    range.selectNodeContents(el)
    window.getSelection().removeAllRanges()
    window.getSelection().addRange(range)
    $('#copy span').textContent='请手动复制'
  }
  setTimeout(()=>$('#copy span').textContent='复制',2300)
}
render()
