// Play six silent scenes using only the fictional data drawn in preview.js.
;(()=>{
  const $=selector=>document.querySelector(selector)
  const demo=$('.demo'),film=$('#film'),bar=$('.transport'),player=$('#autoplay')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const period=6800
  const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
  const slides=[
    {key:'duplicates',name:'标签页智能去重',headline:'开了三次，<br>只留<span>一页。</span>',
      copy:'跨窗口找出完全相同的网址。<br>核对后清掉多余副本，受保护的页面会保留。'},
    {key:'reuse',name:'自动复用原页',headline:'再点链接，<br>回到<span>原页。</span>',
      copy:'从别处点开同一个链接，直接切回原标签。<br>原页移到最右边，阅读位置也还在。'},
    {key:'search',name:'跨窗口搜索',headline:'开了一百页，<br>只找<span>那一页。</span>',
      copy:'输入几个字，跨窗口搜索标题、网址和分组。<br>方向键选中，回车就能跳回去。'},
    {key:'organize',name:'按网站分组',headline:'同一个站，<br>收成<span>一组。</span>',
      copy:'把散落的同站页面放进 Chrome 标签组。<br>原来的分组留在原处，随时可以展开。'},
    {key:'archive',name:'整组暂存与恢复',headline:'先收起来，<br>下次<span>接着看。</span>',
      copy:'把这一组网址暂存在本机，给标签栏腾个空。<br>再用到时，整组重新打开。'},
    {key:'sleep',name:'闲置标签休眠',headline:'标签留着，<br>内存<span>腾出来。</span>',
      copy:'选中久未访问的页面，让它们休眠。<br>需要时点回原来的标签，页面会重新加载。'}
  ]
  let index=0,elapsed=0,last=0,frame=0,playing=!reduced.matches,inView=true
  let lastDraw=-100,painted=''
  const timeLabel=n=>String(n).padStart(2,'0')
  const markers=slides.map((s,i)=>{
    const button=document.createElement('button')
    button.title=s.name
    button.setAttribute('aria-label','播放'+s.name)
    button.innerHTML='<span></span>'
    button.onclick=()=>select(i)
    $('#steps').append(button)
    const link=document.createElement('a')
    link.href='#showcase'
    link.className='watch'
    link.innerHTML='观看演示 '+icon('arrow')
    link.setAttribute('aria-label','观看'+s.name+'演示')
    link.onclick=()=>{select(i);setPlay(true)}
    document.querySelectorAll('.features article')[i].append(link)
    return button
  })
  function draw(){
    const [svg,label]=renderFilm(index,elapsed/1000)
    if(svg!==painted){film.innerHTML=svg;painted=svg}
    if($('#line').textContent!==label)$('#line').textContent=label
    markers[index].style.setProperty('--fill',Math.min(1,elapsed/period))
    lastDraw=elapsed
  }
  function change(n){
    index=(n+slides.length)%slides.length
    elapsed=0
    const s=slides[index]
    $('#topic').textContent=s.name
    $('#story h1').innerHTML=s.headline
    $('#story p').innerHTML=s.copy
    $('#number').textContent=timeLabel(index+1)+' / '+timeLabel(slides.length)
    markers.forEach((m,i)=>m.setAttribute('aria-current',String(i===index)))
    draw()
    if(!reduced.matches){
      for(const el of [$('#story'),film,$('#topic')]){
        el.animate([{opacity:.2,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:330,easing:'ease-out'})
      }
    }
  }
  function tick(now){
    elapsed+=Math.max(0,Math.min(now-last,150))
    last=now
    if(elapsed>=period)change(index+1)
    else if(elapsed-lastDraw>=30)draw()
    frame=requestAnimationFrame(tick)
  }
  function schedule(){
    cancelAnimationFrame(frame)
    if(!playing||document.hidden||!inView)return
    last=performance.now()
    frame=requestAnimationFrame(tick)
  }
  function setPlay(value){
    playing=value
    player.title=playing?'暂停播放':'继续播放'
    player.setAttribute('aria-label',player.title)
    player.innerHTML=icon(playing?'pause':'play')
    $('#story').setAttribute('aria-live',playing?'off':'polite')
    schedule()
  }
  function select(n){
    change(n)
    schedule()
  }
  player.onclick=()=>setPlay(!playing)
  $('#previous').onclick=()=>select(index-1)
  $('#nextSlide').onclick=()=>select(index+1)
  bar.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      select(index+(e.key==='ArrowRight'?1:-1))
      markers[index].focus({preventScroll:true})
    }
  }
  let start
  demo.addEventListener('touchstart',e=>{
    start=e.touches.length===1?e.touches[0]:null
  },{passive:true})
  demo.addEventListener('touchend',e=>{
    if(!start)return
    const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY
    if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.6)select(index+(dx<0?1:-1))
    start=null
  },{passive:true})
  document.addEventListener('visibilitychange',schedule)
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlay(false)})
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;schedule()},{threshold:0}).observe(demo)
  bar.hidden=false
  change(0)
  setPlay(playing)
})()
