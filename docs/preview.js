// Each scene is drawn from a normalized timeline, including the pointer and the tab strip.
// The example pages are illustrations, independent of visitors' browsing data.
const renderFilm=(()=>{
  const clip=n=>Math.max(0,Math.min(1,n))
  const ease=n=>n*n*(3-2*n)
  const ramp=(t,start,end)=>ease(clip((t-start)/(end-start)))
  const mix=(a,b,p)=>a+(b-a)*p
  const ink='#332e25',muted='#766e60',rust='#ad4829',green='#42684a',rule='#e6ded0'
  const rect=(x,y,w,h,color,r=0,stroke='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'" stroke="'+stroke+'"/>'
  const circle=(x,y,r,color)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'"/>'
  const text=(x,y,content,size=14,fill=ink,weight=500,anchor='start',font='inherit')=>
    '<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-size="'+size+'" font-weight="'+weight+'" font-family="'+font+'" text-anchor="'+anchor+'">'+content+'</text>'
  const path=(d,stroke,sw=1.5,fill='none')=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>'
  const group=(x,y,body,opacity=1,scale=1)=>opacity<=0?'':'<g transform="translate('+x+' '+y+') scale('+scale+')" opacity="'+opacity+'">'+body+'</g>'
  const serif='Songti SC,STSong,Noto Serif CJK SC,serif'
  const note=['京都手记','N','#557857'],map=['城市地图','A','#507890'],photo=['旅行相册','P','#ad593b'],cafe=['咖啡清单','N','#557857'],book=['古书店','N','#557857']
  const tile=(item,x,y,size=19)=>rect(x,y,size,size,item[2],5)+text(x+size/2,y+size*.74,item[1],size*.72,'#fff',700,'middle','Georgia,serif')
  const check=(x,y)=>circle(x,y,10,'#dcebd6')+path('M'+(x-4)+' '+y+'l3 3 6-7',green,2)
  const moon=(x,y)=>group(x,y,path('M6 0a10 10 0 1 0 12 12A10 10 0 0 1 6 0Z','#637698',1.3,'#dae2ed'))
  const badge=(x,y,label,background='#e5eede',color=green,w=80)=>rect(x,y,w,24,background,6)+text(x+w/2,y+17,label,12,color,600,'middle')
  const cursor=(x,y,t,at,opacity=1)=>{
    const pulse=ramp(t,at,at+.5)
    return group(x,y,(pulse>0&&pulse<1?'<circle r="'+(4+pulse*25)+'" stroke="#d26139" fill="none" stroke-width="3" opacity="'+(1-pulse)+'"/>':'')+
      path('M0 0 1 25 7 19 12 29 17 26 12 16 21 16Z','#fff',2,'#2c2c25'),opacity,1-.16*Math.sin(Math.PI*pulse))
  }
  function button(x,y,w,caption,t,at){
    const press=Math.sin(Math.PI*ramp(t,at-.09,at+.24))
    return group(x+press*2,y+press,rect(0,0,w-4*press,35-press*2,rust,7)+text(w/2,23,caption,14,'white',600,'middle'))
  }
  const intro=(body,t,inAt=0,outAt=10)=>{
    const a=ramp(t,inAt,inAt+.45)*(1-ramp(t,outAt,outAt+.45))
    return group(0,16*(1-a),body,a)
  }
  function tab(item,x,w,active=false,opacity=1,y=0,asleep=false,tint=false){
    if(w<12||opacity<.01)return ''
    const title=w>=105?item[0]:item[0].slice(0,2)
    return group(x,10+y,rect(0,0,w-3,34,active?'#fffef9':tint?'#dcead6':'#e8e2d7',7)+
      (w>25?(asleep?moon(6,7):tile(item,7,8,17)):'')+
      (w>60?text(30,22,title,12,active?ink:muted,active?650:500):'')+
      (w>=83?path('M'+(w-20)+' 14l7 7m0-7-7 7','#9a9286',1.2):''),opacity)
  }
  function strip(list,active=0){
    return list.map((item,i)=>tab(item,62+451*i/list.length,451/list.length,i===active)).join('')
  }
  function chrome(tabs,url){
    return rect(0,0,540,414,'#fbf8f0')+rect(0,0,540,46,'#e8e2d7')+
      [0,1,2].map(i=>circle(14+i*16,26,5,['#da775b','#daa445','#81a376'][i])).join('')+
      tabs+path('M519 26h12m-6-6v12',muted)+rect(0,42,540,43,'#fffef9')+
      path('M15 63h15m-9-6-6 6 6 6M53 58a7 7 0 1 0 1.5 8M54 54v6h-6',muted,1.65)+
      rect(68,50,416,26,'#f3f0e8',13)+text(84,68,url,13,muted)+
      '<use href="#robin" x="498" y="48" width="29" height="29"/>'+rect(0,84,540,1,rule)
  }
  const drawing=rect(0,0,540,153,'#f5e7cf')+circle(389,65,47,'#de8960')+
    path('M0 113 85 53 128 76 175 54 229 86 303 43 386 98 479 41 540 76V155H0Z','none',0,'#d7c9aa')+
    path('M0 99 50 83 167 123 238 75 316 106 373 93 431 118 540 76V155H0Z','none',0,'#9ea78b')+
    path('M0 104Q140 145 289 119L471 136 540 108V156H0Z','none',0,'#718870')+
    [0,1,2,3].map(i=>group(407,55+i*19,rect(-10-i*2,0,20+i*4,23,'#9a5940')+
      path('M0 -6Q-13 5 -31 4L-23 10H23L31 4Q13 5 0 -6Z','none',0,'#3a4d40'),1,.74+i*.15)).join('')+
    path('M407 25V53M404 34h6m-7 5h8m-9 5h10','#435043',2)+
    Array.from({length:104},(_,i)=>{
      const x=i*5.3,y=124+12*Math.sin(i*.062),s=8+Math.sin(i*27)*6+Math.abs(x-240)*.093
      return group(x,y-s,path('M0 0l-4 11h2l-5 10h3l-6 12h6l-9 11h26l-8-11h6L4 21h4L3 11h2Z','none',0,i%3?'#355849':'#4b6954'),1,s/36)
    }).join('')+
    path('M0 113Q62 119 119 143 190 151 255 137T410 131L540 115V155H0Z','none',0,'#335447')+
    path('M291 33q7 0 10 5 5-6 12-6M315 22q5-1 8 3 3-4 8-4M286 51q5 0 7 3 5-5 9-4','#5a513d',1.7)
  const page=group(0,85,drawing)+rect(0,239,540,175,'#fffdf6')+
    text(36,271,'旅行手记　/　第二天',13,rust,600)+
    text(35,312,'京都，沿着鸭川慢慢走。',28,ink,700,'start',serif)+
    text(36,345,'沿着河岸向北，走到下一座桥，再拐进小巷。',15,muted)+
    text(36,375,'傍晚去看落日，顺路拜访一家古书店。',15,muted)
  const mask=rect(0,85,540,329,'#332b2245')
  const overlay=(x,y,w,h)=>rect(x+2,y+7,w,h,'#49362322',13)+rect(x,y,w,h,'#fffdf7',13,'#ded3c1')
  const line=(x,y,w)=>rect(x,y,w,1,rule)
  const specs=(x,y,item,label,status)=>tile(item,x,y-16)+text(x+28,y,label,14)+text(454,y,status,13,muted,450,'end')
  function duplicates(t){
    const p=ramp(t,3.1,3.95),fade=ramp(t,2.97,3.42)
    const tabs=[note,map,note,photo,note].map((item,i)=>{
      const remove=i===2||i===4
      const x=62+mix(i*90,Math.min(i,Math.ceil(i/2))*150,p)
      return tab(item,x,remove?90:90+60*p,i===0,remove?1-fade:1,remove?-42*fade:0)
    }).join('')
    const card=overlay(41,102,458,292)+text(64,135,'标签页智能去重',21,ink,700,'start',serif)+
      text(475,133,'3 个相同网址',13,rust,550,'end')+text(64,160,'notes.example/kyoto',13,muted)+
      [0,1,2].map(i=>group(0,i*52,rect(59,171,422,46,i?'#f9ebe2':'#eaf1e3',7)+tile(note,71,184,21)+
        text(103,199,'京都旅行手记',15)+text(248,199,['刚刚访问','23 分钟前','昨天'][i],13,muted)+
        badge(381,182,i?'重复副本':'建议保留',i?'#f4dbce':'#d9e9cf',i?rust:green,86)+
        (i?rect(104,193,88*ramp(t,.6+i*.24,1.1+i*.24),1.7,rust):''))).join('')+
      text(65,364,'保留最近访问的原页',13,muted)+button(347,342,131,'清理 2 个副本',t,2.9)+
      cursor(mix(279,440,ramp(t,1.3,2.78)),mix(264,363,ramp(t,1.3,2.78)),t,2.9,ramp(t,.5,1))
    return [chrome(tabs,'notes.example/kyoto')+page+intro(mask+card,t,-1,3.08)+
      intro(overlay(118,313,304,56)+check(146,341)+text(168,347,'已清理 2 个副本，原页已保留',15,green,600),t,3.94),
      t<2.8?'同一个网址，重复打开了三次':t<4?'核对保留项，清理两个重复副本':'三页变一页，原来的内容还在']
  }
  function reuse(t){
    const p=ramp(t,3.25,4.32),b=ramp(t,2.5,2.9)*(1-ramp(t,3.04,3.5))
    const w=150-b*37
    const tabs=tab(map,62+w*(1-p),w)+tab(photo,62+w*(2-p),w)+tab(note,62+3*w,w,false,b,16*(1-b))+
      tab(note,62+2*w*p,w,true,1,-6*Math.sin(p*Math.PI))
    const link=overlay(111,138,393,103)+text(135,168,'来自外部应用的链接',14,muted)+
      tile(note,135,190,23)+text(169,207,'notes.example/kyoto',15)+button(385,183,100,'打开链接',t,2.37)+
      cursor(mix(292,440,ramp(t,.88,2.25)),mix(267,201,ramp(t,.88,2.25)),t,2.37,ramp(t,.5,1))
    return [chrome(tabs,'notes.example/kyoto')+page+rect(300,359,1.8,18,rust)+
      intro(link,t,.05,2.51)+intro(badge(351,259,'原标签 · 已移到最右', '#e4efdc',green,154),t,4.36),
      t<2.42?'再次打开相同链接':t<4.32?'识别已有页面，关闭新开的副本':'原标签滑到最右边，阅读位置不变']
  }
  function search(t){
    const p=ramp(t,4.22,4.85)
    const q=t<1.3?'':t<1.72?'旅':'旅行'
    const board=overlay(39,107,462,278)+text(62,139,'跨窗口搜索',20,ink,700,'start',serif)+
      rect(60,154,420,40,'#fffefa',7,'#c58464')+
      '<use href="#searchIcon" x="70" y="164" width="20" height="20" stroke="#917f67" stroke-width="1.8" fill="none"/>'+
      text(102,180,q,16)+rect(104+16*q.length,165,1.5,18,rust)+
      badge(389,162,'⌥ ⇧ K','#f1ece1','#615644',78)+
      (q?'':specs(74,230,cafe,'周末的咖啡店','窗口 1'))+
      group(0,43*(1-ramp(t,1.28,1.67)),rect(61,205+43*ramp(t,2.6,2.9),418,39,'#f7e5d7',6)+
       specs(74,230,map,'旅行地图 · 京都的古书店','窗口 1')+
       specs(74,273,note,'京都旅行手记 · 第二天','窗口 2')+
       specs(74,316,photo,'旅行相册 · 湖畔的清晨','窗口 2'))+
      (q?text(73,357,'匹配 3 页　·　来自 2 个窗口',13,muted)+
       badge(389,338,'↵  回车',t>3.65?'#ead2be':'#f1ece1',rust,78):'')
    return [group(-540*p,0,chrome(strip([map,cafe]),'atlas.example/map')+mapPage+mask+board)+
      group(540*(1-p),0,chrome(strip([photo,note],1),'notes.example/kyoto')+page+
        badge(388,99,'已切换至窗口 2','#fffdf7',green,132),p),
      t<1.75?'在任意窗口输入关键词':t<4.25?'用方向键选中另一窗口的旅行手记':'回车切换，直接回到目标页']
  }
  function organize(t){
    const p=ramp(t,2.62,3.68),s=ramp(t,4.25,5.02)
    const ids=[0,3,1,4,2]
    const tabs=[note,map,cafe,photo,book].map((item,i)=>{
      const same=item[2]===note[2]
      const x=62+mix(i*90,ids[i]*90,p)
      return tab(item,mix(x,ids[i]<3?88:185+(ids[i]-3)*158,s),mix(90,158,s),item===map,
        same?1-s:1,(same?-1:1)*10*Math.sin(Math.PI*p),false,same&&p>0)
    }).join('')+group(0,0,rect(63,11,116,29,'#deebd4',8)+text(121,31,'旅行笔记  3',14,green,600,'middle'),s)
    const board=overlay(43,104,454,290)+text(66,138,'按网站分组',21,ink,700,'start',serif)+
      text(473,137,'当前窗口',13,muted,500,'end')+
      [note,map,cafe,photo,book].map((item,i)=>{
        const same=item[2]===note[2]
        const y=150+36*mix(i,ids[i],p)
        return group(same?0:7*Math.sin(p*Math.PI),y,
          (same?rect(62,0,416,33,'#eaf1e4',5):'')+tile(item,73,7)+
          text(104,22,item[0],14)+text(445,22,same?'notes.example':i===1?'atlas.example':'photo.example',13,same?green:muted,500,'end'))
      }).join('')+text(66,363,'3 页来自同一个网站',13,muted)+button(353,341,124,'创建分组',t,2.45)+
      cursor(mix(288,432,ramp(t,.84,2.34)),mix(238,364,ramp(t,.84,2.34)),t,2.45,ramp(t,.3,.65)*(1-ramp(t,2.62,3)))
    return [chrome(tabs,'atlas.example/map')+mapPage+intro(mask+board,t,-1,3.88)+
      intro(overlay(67,98,252,45)+check(87,120)+text(108,126,'旅行笔记 · 3 页已收进一组',14,green),t,5.06),
      t<2.5?'找到散落在同一窗口的三个同站页面':t<4.8?'把同站页面移到一起，创建标签组':'折起整个标签组，其他页面仍然打开']
  }
  function archive(t){
    const p=ramp(t,1.84,2.95)-ramp(t,4.61,5.68)
    const tabs=tab(cafe,62,90+135*p,true)+[note,map,photo].map((item,i)=>
      tab(item,152+i*90,90,false,1-p,p*40)).join('')+tab(book,422-p*135,90+p*135)
    const plate=overlay(42,100,456,298)+text(66,133,'暂存架',21,ink,700,'start',serif)+text(475,131,p>.8?'已保存 3 个网址':'已选中 3 个标签页',13,muted,500,'end')
    const stack=[note,map,photo].map((it,i)=>{
      const z=ramp(t,1.85+.13*i,2.65+.13*i)-ramp(t,4.61+.13*i,5.4+.13*i)
      return group(mix(61,168,z),mix(149+i*40,295,z),
        rect(0,0,418,36,'#f3eee4',5)+tile(it,11,8)+text(43,24,it[0],14)+check(392,18),1-z,1-.53*z)
    }).join('')
    const shelf=group(0,-65*p,rect(62,280,417,54,'#e7efde',8)+
      path('M76 298h25v6H76zM78 304v13h21v-13m-14 4h7',green)+
      text(114,313,'京都旅行计划',16,green,600)+text(458,313,p>.8?'已暂存 3 页':'待暂存',14,green,500,'end'))
    const mouse=cursor(mix(275,435,ramp(t,.52,1.61)),mix(217,365,ramp(t,.52,1.61)),t,t<3?1.7:4.46,ramp(t,.2,.58)*(1-ramp(t,4.75,5)))
    return [chrome(tabs,'notes.example/cafe')+page+intro(mask+plate+stack+shelf+
      text(67,368,p>.7?'网址已保存在本机':t>5?'已恢复原来的 3 页':'关闭前先保存网址',13,muted)+
      button(345,345,132,t>2.5&&t<5.2?'整组恢复':'暂存并关闭',t,t<3?1.7:4.46)+mouse,t,-1,5.66)+
      intro(overlay(145,115,250,48)+check(170,139)+text(190,145,'3 个页面已重新打开',16,green,600),t,5.81),
      t<1.8?'把这次旅行的三个页面收好':t<4.56?'标签栏腾出空间，网址留在暂存架':'整组恢复，继续上次的旅行计划']
  }
  function sleep(t){
    const list=[note,cafe,map,photo]
    const progress=i=>i===0?0:ramp(t,2.02+i*.35,2.46+i*.35)-(i===2?ramp(t,5,5.45):0)
    const wake=t>5.15
    const tabs=list.map((item,i)=>tab(item,62+i*113,113,i===(wake?2:0),1,0,progress(i)>.5)).join('')
    const board=overlay(44,106,452,286)+text(67,141,'久未访问',21,ink,700,'start',serif)+
      text(468,137,'7 天以上',14,muted,500,'end')+
      list.slice(1).map((item,i)=>{
        const p=progress(i+1)
        return group(0,154+i*56,rect(63,0,410,51,p>.5?'#edf0f0':'#f6f3eb',7)+
          tile(item,77,15)+text(108,31,item[0],15)+text(231,31,[8,12,17][i]+' 天前访问',13,muted)+
          group(0,0,badge(378,14,'待休眠','#ece4d5',muted),1-p)+
          group(0,6*(1-p),moon(382,16)+text(411,31,'已休眠',13,'#526781'),p))
      }).join('')+text(69,359,'保留原标签，释放内存',13,muted)+
      (t<3.35?button(352,337,119,'休眠 3 页',t,1.97):badge(371,341,'已休眠 3 页','#e4efdc',green,99))
    const m=ramp(t,3.71,4.95)
    return [chrome(tabs,wake?'atlas.example/map':'notes.example/kyoto')+
      (wake?mapPage:page)+intro(mask+board,t,-1,5.1)+
      cursor(mix(mix(280,428,ramp(t,.64,1.93)),349,m),mix(mix(215,357,ramp(t,.64,1.93)),28,m),t,t<3?1.97:5.04,ramp(t,.35,.6)*(1-ramp(t,5.28,5.65))),
      t<2.01?'选中 7 天以上没看过的页面':t<5.07?'休眠后标签还在，月亮标记提示状态':'再次切回，页面重新加载']
  }
  const mapPage=rect(0,85,540,329,'#edead8')+
    path('M70 80 30 198 172 234 160 360 400 407M144 80 181 359M0 253 542 170M0 315 540 242M0 371 540 336M313 80 362 415M400 90 474 415','#fffdf8',12)+
    path('M210 78Q196 148 260 198T285 281 313 422','#99bfcc',21)+
    path('M100 337 158 328 164 229 339 201 345 244 438 232',rust,4)+
    circle(100,337,8,green)+circle(438,232,10,rust)+
    overlay(46,111,211,49)+text(61,142,'城市地图 · 京都散步路线',15)+
    badge(378,190,'目的地','#fffdf6',rust)
  const renderers=[duplicates,reuse,search,organize,archive,sleep]
  return (n,seconds)=>{
    const [content,label]=renderers[n](seconds)
    return ['<svg viewBox="0 0 540 414" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">'+content+'</svg>',label]
  }
})()

document.getElementById('copy').onclick=async({currentTarget:elRoot})=>{
  const el=elRoot.querySelector('code')
  try{
    await navigator.clipboard.writeText(el.textContent)
    elRoot.querySelector('span').textContent='已复制'
  }catch{
    const range=document.createRange()
    range.selectNodeContents(el)
    window.getSelection().removeAllRanges()
    window.getSelection().addRange(range)
    elRoot.querySelector('span').textContent='请手动复制'
  }
  setTimeout(()=>elRoot.querySelector('span').textContent='复制',2300)
}
