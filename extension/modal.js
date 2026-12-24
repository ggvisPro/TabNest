import {esc,icon,btn,$,title,favicon} from './ui.js'
import {canReopen,host,web} from './core.js'
import {readerSites} from './site-names.js'

export function show(heading,body,action='确认',setup){
  const modal=$('#modal')
  modal.innerHTML='<form><div class="modalTitle"><h2 id="subject">'+esc(heading)+'</h2>'+btn('cancel','关闭对话框','close')+'</div>'+
    '<div class="modalBody">'+body+'</div><div class="modalFoot"><span id="summary"></span>'+
    (action?btn('cancel','取消','','取消','border')+'<button type="submit" class="primary">'+esc(action)+'</button>':'')+'</div></form>'
  const form=modal.querySelector('form')
  let result=null
  return new Promise(resolve=>{
    function finish(value){result=value;modal.close()}
    form.onsubmit=e=>{e.preventDefault();finish(new FormData(form))}
    modal.onclick=e=>{if(e.target.closest('[data-act="cancel"]')||e.target===modal)finish(null)}
    modal.onclose=()=>{modal.innerHTML='';resolve(result)}
    modal.showModal()
    setup?.(form,finish)
  })
}
export const nameField=(label,name)=>'<label class="field">'+label+'<input required pattern=".*\\S.*" name="name" maxlength="80" value="'+esc(name)+'"></label>'
const menuItem=(type,key,title,desc,n)=>'<button type="button" class="suggest" data-option="'+type+'">'+icon(key,20)+
  '<span><b>'+title+'</b><small>'+desc+'</small></span><strong>'+n+'</strong>'+icon('right',16)+'</button>'
export function guide(extra,idle,groups,days){
  return show('整理标签', '<p>选择一种整理方式，再核对要处理的标签页。</p>'+
    menuItem('dedupe','copy','清理重复副本','保留受保护页或最近访问的一份',extra+' 页')+
    menuItem('stashIdle','stash','暂存久未访问的页面','将 '+days+' 天未访问的网址保存后关闭',idle+' 页')+
    menuItem('auto','group','按网站创建标签组','同一窗口内至少 3 页，保留已有分组',groups+' 组')+
    '<p class="subnote">'+icon('shield',16)+'跳过固定页、窗口当前页、分屏页、加载中的页面和自定义保护网站。</p>',
    '',(form,finish)=>form.querySelectorAll('.suggest').forEach(b=>b.onclick=()=>finish(b.dataset.option)))
}
function domains(raw,refresh=false){
  const sites=raw.trim().split(/[\s，,]+/).filter(Boolean).map(s=>{
    try {
      const url=new URL(s.includes('://')?s:'https://'+s)
      if(url.hostname&&(!refresh||web(url.href)&&!/[＊*%]/.test(url.hostname)))return url.hostname
    }catch{}
    throw Error('请输入有效域名，例如 docs.example.com')
  })
  return [...new Set(sites)]
}
export async function settingsForm(settings){
  const [commands,readers]=await Promise.all([chrome.commands.getAll(),readerSites()])
  const names=[...new Set(readers.values())].join('、')
  const refreshSites=settings.refreshSites||[]
  const key=k=>esc(commands.find(c=>c.name===k)?.shortcut||'未分配')
  const values=await show('偏好设置',
    '<label class="field inline">自动复用已有标签页<input type="checkbox" name="reuse" '+(settings.reuse?'checked':'')+'></label>'+
    '<p>完整网址相同时，优先切回本窗口的原页。后台打开只去重，不打断阅读。临时需要两份时，在快速搜索中点「另开当前页」或按住 Alt（Mac 为 ⌥）点击结果。</p>'+
    '<details class="refreshRules"><summary>复用时刷新阅读页<span></span></summary>'+
    (names?'<label class="field inline">'+esc(names)+'的文档阅读页<input type="checkbox" name="refreshReaders" '+(settings.refreshReaders?'checked':'')+'></label>':'')+
    '<label class="field">'+(names?'其他网站':'指定网站')+'（精确匹配域名）<textarea rows="2" name="refreshSites" spellcheck="false" placeholder="每行一个域名，如 docs.example.com">'+esc(refreshSites.join('\n'))+'</textarea></label>'+
    '<p>只在前台重新打开相同链接时刷新。普通切页、后台打开、另开副本和受保护的网站不刷新。添加域名会对该站所有页面生效，不含子域名。</p>'+
    '<p>会跳过可识别的编辑页，仍有丢失草稿的风险。请只添加阅读类网站。</p></details>'+
    '<label class="field inline">新标签自动按网站归组<input type="checkbox" name="autoGroup" '+(settings.autoGroup?'checked':'')+'></label>'+
    '<p>同一窗口的同一主机名归到一个 Chrome 标签组。优先加入已有的同名网站组，不拆分手动分组。关闭后仍可在快速搜索中建组。</p>'+
    '<label class="field inline">同一网站从第几页开始建组<select name="groupMin">'+[1,2,3].map(n=>'<option value="'+n+'" '+(n===settings.groupMin?'selected':'')+'>第 '+n+' 页</option>').join('')+'</select></label>'+
    '<label class="field inline">新标签和前台复用的原页移到最右边<input type="checkbox" name="rightmost" '+(settings.rightmost?'checked':'')+'></label>'+
    '<p>新页归组后靠组内右侧，已有标签组保持原位。固定页、分屏、整组恢复和撤销不受影响。</p>'+
    '<label class="field inline">久未访问的时间<select name="days">'+[1,3,7,14,30].map(n=>'<option '+(n===settings.days?'selected':'')+' value="'+n+'">'+n+' 天</option>').join('')+'</select></label>'+
    '<label class="field inline">使用紧凑列表<input type="checkbox" name="compact" '+(settings.compact?'checked':'')+'></label>'+
    '<label class="field">保护这些网站及其子域名<textarea rows="3" name="sites" placeholder="每行一个域名，如 docs.example.com">'+esc(settings.sites.join('\n'))+'</textarea></label>'+
    '<p>这些网站允许同时打开多份，不自动移位或参与批量整理。保存快照仍会收录普通网页的网址。</p>'+
    '<div class="keys"><span>快速切换 <kbd>'+key('_execute_action')+'</kbd></span><span>打开管理页 <kbd>'+key('dashboard')+'</kbd></span></div>'+
    '<p>可在 chrome://extensions/shortcuts 修改。管理页支持 / 搜索、↑ ↓ 选择、回车跳转、Shift 连选和 Esc 取消。</p>',
    '保存设置',form=>{
      const {autoGroup,groupMin,reuse,refreshReaders,refreshSites}=form.elements
      const rules=form.querySelector('.refreshRules')
      function describeRefresh(){
        let count
        try{
          count=domains(refreshSites.value,true).length
          refreshSites.setCustomValidity('')
        }catch(e){
          refreshSites.setCustomValidity(e.message)
          rules.querySelector('summary span').textContent='请检查域名'
          return
        }
        const label=[refreshReaders?.checked?names:'',count?count+' 个域名':''].filter(Boolean)
        rules.querySelector('summary span').textContent=reuse.checked?label.join(' · ')||'未添加':'复用已关闭'
      }
      refreshSites.oninvalid=()=>{rules.open=true}
      reuse.onchange=refreshSites.oninput=describeRefresh
      if(refreshReaders)refreshReaders.onchange=describeRefresh
      describeRefresh()
      autoGroup.onchange=()=>{groupMin.disabled=!autoGroup.checked}
      autoGroup.onchange()
    })
  if(!values) return
  return {days:+values.get('days'),compact:values.has('compact'),sites:domains(values.get('sites')),
    refreshSites:domains(values.get('refreshSites'),true),refreshReaders:names?values.has('refreshReaders'):settings.refreshReaders,
    reuse:values.has('reuse'),rightmost:values.has('rightmost'),
    autoGroup:values.has('autoGroup'),groupMin:Number(values.get('groupMin'))||settings.groupMin}
}
export const ops={
  snapshot:['保存快照','仅将普通网页的标题、网址和分组保存在本机，原标签页保持打开。','保存快照'],
  stash:['暂存标签页','先保存网址，再关闭选中的页面。未提交的表单、草稿和页面进度无法随网址保存。','暂存并关闭'],
  close:['关闭标签页','可恢复的网址会存入本机关闭记录。请先保存表单和草稿。','确认关闭'],
  sleep:['休眠标签页','标签仍在原处，再次打开时会重新加载。未保存的内容可能丢失。','确认休眠'],
  move:['移动标签页','移动到其他窗口会将页面移出原来的标签组。','确认移动'],
  auto:['按网站创建标签组','每个窗口分别整理，勾选至少 3 个同网站的页面才会创建一组。','创建分组'],
  group:['新建标签组','在每个来源窗口分别创建同名的 Chrome 标签组，跳过已有分组。','创建分组']
}
export async function confirmAction(type,rows,opts){
  const [heading,desc,action]=ops[type]
  const name=['snapshot','stash','group'].includes(type)?nameField(type==='group'?'标签组名称':'保存名称',opts.name):''
  const target=type==='move'?'<label class="field">目标窗口<select name="target"><option value="new">新建窗口</option>'+
    opts.windows.map((id,i)=>'<option value="'+id+'">窗口 '+(i+1)+'</option>').join('')+'</select></label>':''
  const list=rows.map((t,i)=>'<label class="review" title="'+esc(t.url)+'"><input type="checkbox" name="picked" value="'+i+'" checked>'+
    favicon(t)+title(t)+'<small class="cut">'+esc(host(t.url))+'</small><small>'+esc(t.windowName)+'</small></label>').join('')
  const notice=type==='close'&&rows.some(t=>!canReopen(t.url))?'部分页面无法通过网址恢复。':
    type==='stash'&&rows.some(t=>!web(t.url))?'本地文件路径和浏览器页面仅暂存在本机，不随备份导出。':''
  const result=await show(opts.dedupe?'清理重复副本':heading,
    '<p>'+(opts.dedupe?'每个完整网址会保留至少一份。':'')+desc+notice+'</p>'+name+target+
    '<div class="reviewTop"><label><input type="checkbox" checked id="pickAll">全选</label>'+
      (opts.skipped?'已排除 '+opts.skipped+' 个不适用的页面':'请核对以下页面')+'</div><div class="reviewList">'+list+'</div>',action,form=>{
      const all=$('#pickAll'),items=[...form.querySelectorAll('[name=picked]')]
      const update=()=>{
        const n=items.filter(c=>c.checked).length
        all.indeterminate=n>0 && n<items.length
        all.checked=n===items.length
        $('#summary').textContent='已选 '+n+' 页'
        form.querySelector('[type=submit]').disabled=!n
      }
      all.onchange=()=>{items.forEach(c=>c.checked=all.checked);update()}
      items.forEach(c=>c.onchange=update)
      update()
    })
  if(!result)return
  const to=result.get('target')
  return {items:result.getAll('picked').map(idx=>{
    const {id,url,windowId}=rows[+idx]
    return {id,url,windowId}
  }),name:result.get('name')?.trim() || opts.name,target:to==='new'?to:Number(to)}
}
