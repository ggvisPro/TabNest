// The homepage loops four highlights. Each feature has its own on-demand scene.
;(()=>{
  const $=selector=>document.querySelector(selector)
  const demo=$('.demo'),bar=$('#showcase .transport'),viewer=$('#viewer')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const period=Number($('#seek').max)
  const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
  const slides=[
    {key:'reuse',name:'智能去重',headline:'再点一次，<br>回到<span>原页。</span>',
      copy:'再次打开同一个链接，自动复用已有标签。<br>刚读到哪儿，就从哪儿接着看。'},
    {key:'smart-group',name:'智能归组',headline:'同一个站，<br>自动<span>归组。</span>',
      copy:'打开同站第 2 页，自动建成标签组。<br>常用网站配上短名称和固定品牌色。'},
    {key:'search',name:'极速搜索',headline:'开了一百页，<br>只找<span>那一页。</span>',
      copy:'输入几个字，跨窗口搜索标题、网址和分组。<br>方向键选中，回车就能跳回去。'},
    {key:'archive',name:'一键收纳',headline:'先收起来，<br>下次<span>接着看。</span>',
      copy:'把这一组网址暂存在本机，给标签栏腾个空。<br>再用到时，整组重新打开。'}
  ]
  const hero={film:$('#film'),line:$('#line'),button:$('#autoplay'),playing:!reduced.matches}
  const detail={film:$('#detailFilm'),line:$('#detailLine'),button:$('#detailPlay')}
  let index=0,last=0,frame=0,inView=true
  const timeLabel=n=>String(n).padStart(2,'0')
  const markers=slides.map((s,i)=>{
    const button=document.createElement('button')
    button.title=s.name
    button.setAttribute('aria-label','播放'+s.name)
    button.innerHTML=s.name.slice(2)+'<span></span>'
    button.onclick=()=>select(i)
    $('#steps').append(button)
    return button
  })
  function draw(scene){
    const [svg,label]=renderFilm(scene.key,scene.elapsed/1000)
    if(svg!==scene.painted){scene.film.innerHTML=svg;scene.painted=svg}
    if(scene.line.textContent!==label)scene.line.textContent=label
    if(scene===hero)markers[index].style.setProperty('--fill',scene.elapsed/period)
    else{
      $('#seek').value=scene.elapsed
      $('#seek').setAttribute('aria-valuetext',(scene.elapsed/1000).toFixed(1)+' 秒')
    }
    scene.lastDraw=scene.elapsed
  }
  function change(n){
    index=(n+slides.length)%slides.length
    const s=slides[index]
    hero.key=s.key
    hero.elapsed=0
    $('#topic').textContent=s.name
    $('#story h1').innerHTML=s.headline
    $('#story p').innerHTML=s.copy
    $('#number').textContent=timeLabel(index+1)+' / '+timeLabel(slides.length)
    markers.forEach((m,i)=>m.setAttribute('aria-current',String(i===index)))
    draw(hero)
    if(!reduced.matches){
      for(const el of [$('#story'),hero.film,$('#topic')]){
        el.animate([{opacity:.2,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:330,easing:'ease-out'})
      }
    }
  }
  // Only one clock runs, so the carousel keeps its place behind the dialog.
  const active=()=>viewer.open?detail:hero
  function tick(now){
    const scene=active()
    if(!scene.playing)return
    scene.elapsed+=Math.max(0,Math.min(now-last,150))
    last=now
    if(scene.elapsed>=period){
      if(scene===detail){
        scene.elapsed=period
        draw(scene)
        setPlay(scene,false)
        return
      }
      change(index+1)
    }else if(scene.elapsed-scene.lastDraw>=30)draw(scene)
    frame=requestAnimationFrame(tick)
  }
  function schedule(){
    cancelAnimationFrame(frame)
    if(!active().playing||document.hidden||(!viewer.open&&!inView))return
    last=performance.now()
    frame=requestAnimationFrame(tick)
  }
  function setPlay(scene,value){
    scene.playing=value
    const ended=scene.elapsed>=period
    const button=scene.button
    button.title=value?'暂停播放':ended?'重新播放':'继续播放'
    button.setAttribute('aria-label',button.title)
    button.innerHTML=icon(value?'pause':ended?'replay':'play')
    if(scene===hero)$('#story').setAttribute('aria-live',value?'off':'polite')
    schedule()
  }
  function select(n){
    change(n)
    schedule()
  }
  hero.button.onclick=()=>setPlay(hero,!hero.playing)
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

  function openDemo(article,play){
    detail.key=article.dataset.demo
    detail.elapsed=0
    $('#viewerTitle').textContent=article.querySelector('h2').textContent
    $('#viewerDescription').textContent=article.querySelector('p').textContent
    draw(detail)
    viewer.showModal()
    setPlay(detail,play)
  }
  function restart(){
    detail.elapsed=0
    draw(detail)
    setPlay(detail,true)
  }
  $('#restart').onclick=restart
  detail.button.onclick=()=>detail.elapsed===period?restart():setPlay(detail,!detail.playing)
  $('#seek').oninput=e=>{
    detail.elapsed=Number(e.target.value)
    draw(detail)
    setPlay(detail,false)
  }
  $('#dismiss').onclick=()=>viewer.close()
  viewer.onclick=e=>{if(e.target===viewer)viewer.close()}
  viewer.onclose=()=>{
    const url=new URL(location.href)
    if(url.searchParams.get('demo')===detail.key){
      url.searchParams.delete('demo')
      if(location.protocol!=='file:')history.replaceState(history.state,'',url)
    }
    schedule()
  }
  document.addEventListener('visibilitychange',schedule)
  reduced.addEventListener('change',()=>{
    if(reduced.matches){
      setPlay(hero,false)
      if(viewer.open)setPlay(detail,false)
    }
  })
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;schedule()}).observe(demo)
  bar.hidden=false
  change(0)
  setPlay(hero,hero.playing)

  const initial=new URLSearchParams(location.search).get('demo')
  for(const article of document.querySelectorAll('#features [data-demo]')){
    const link=document.createElement('a')
    link.href='?demo='+article.dataset.demo
    link.className='watch'
    link.innerHTML='观看演示 '+icon('arrow')
    link.setAttribute('aria-label','观看'+article.querySelector('h2').textContent+'演示')
    link.setAttribute('aria-haspopup','dialog')
    link.onclick=e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
      e.preventDefault()
      openDemo(article,true)
    }
    article.append(link)
    if(article.dataset.demo===initial)openDemo(article,!reduced.matches)
  }
})()
