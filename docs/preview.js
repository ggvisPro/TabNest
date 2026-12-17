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
      (w>=58?text(30,22,title,12,active?ink:muted,active?650:500):'')+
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
  const notesSite='notes.example',atlasSite='atlas.example'
  const urlForNote=notesSite+'/kyoto'
  const river=['河岸路线','A',map[2]]
  // A native group has a name at the front and one shared coloured underline.
  function tabBand(x,width,name,color,p,labelWidth=101){
    return group(x,0,rect(0,13,labelWidth,25,color,7)+
      text(labelWidth/2,30,name,12,'#fff',600,'middle')+
      rect(0,40,width*p,3,color,1.5),p)
  }
  // A pair of titles supplies the shared site name. The native label and
  // the search heading contract together, leaving room for the next page.
  function smartNaming(t){
    const domain='journal.travel.example',name='山野手记'
    const pick=ramp(t,1.94,2.73),shrink=ramp(t,2.14,3.12)
    const add=ramp(t,4.18,4.91),enter=ramp(t,4.75,5.23),count=enter>.25?3:2
    const old=1-ramp(t,2.06,2.43),fresh=ramp(t,2.42,2.91)
    const pages=['京都的古书店','鸭川边的黄昏','清晨的岚山路']
    const mark=(x,y,size)=>group(x,y,rect(0,0,28,28,green,7)+circle(18,8,3,'#f3c78e')+
      path('M3 21 11 9 16 17 20 13 25 21Z','none',0,'#fffdf4'),1,size/28)
    const label=mix(165,76,shrink),left=70+label,w=(513-left)/(2+add)
    const band=rect(62,13,label,25,green,6)+rect(62,40,449,3,green,1.5)+
      group(0,-5*(1-old),text(62+label/2,30,domain,13,'white',600,'middle'),old)+
      group(0,5*(1-fresh),text(62+label/2,30,name,14,'white',600,'middle'),fresh)
    const tabs=pages.map((title,i)=>{
      const active=i===(count===3?2:0)
      return group(i===2?513-w:left+i*w,i===2?8*(1-enter):0,rect(0,10,w-4,30,active?'#fffefa':'#dfe9d9',6)+
        mark(7,17,16)+text(29,30,title,13,active?ink:muted)+path('M'+(w-21)+' 21l7 7m0-7-7 7','#9e978a',1.2),i===2?enter:1)
    }).join('')
    const head=path('M17 33l5 5 5-5',muted,2)+mark(39,20,28)+
      group(0,-7*(1-old),text(79,41,domain,19,ink,650),old)+
      group(0,5*(1-fresh),text(79,41,name,21,ink,650),fresh)+
      badge(mix(294,175,shrink),22,String(count),'#ebe7dc',muted,27)+
      group(10*(1-fresh),0,text(213,40,domain,14,muted),fresh)+
      circle(392,34,5,green)+text(407,39,'已入组',14,green)+line(21,64,438)
    const rows=pages.map((title,i)=>{
      const a=i===2?enter:1,p=ramp(t,.55+i*.48,1.25+i*.48)*(1-ramp(t,3.22,3.85))
      return group(23*(1-a),91+42*i,
        path('M53 0h14','#d3caba')+rect(73,-18,377,36,i===2?'#eaf1e4':'#f7f3e9',6)+
        text(88,6,title,17)+circle(199,0,1.6,muted)+
        rect(208,-14,82*p,29,'#d2e5bc',5)+text(215,6,name,17,p>.5?green:muted,550)+
        group(0,0,check(424,0),i===2?add:ramp(t,1.62+i*.2,2.04+i*.2)),a)
    }).join('')
    const flight=group(250-129*pick,112-78*pick,badge(-47,-16,name,green,'white',94),
      Math.sin(Math.PI*pick))
    const card=group(30,198-28*add,overlay(0,0,480,176+42*add)+head+
      path('M53 72V'+(133+42*add),'#d3caba')+rows+flight)
    return [chrome(band+tabs,domain+(count===3?'/arashiyama':'/kyoto'))+
      group(0,85,drawing)+rect(0,239,540,175,'#f6f1e6')+card,
      t<.82?'两篇手记，组名是一长串域名':t<2.74?'两个标题里都有「山野手记」':
      t<4.78?'组名缩成四个字，标签栏腾出空间':'新页加入，图标旁的数量变成 3']
  }
  const brands=[
    {name:'YouTube',host:'youtube.com',color:'#bc3932',bg:'#fbe7df',titles:['京都散步影像','清晨的竹林'],
      logo:rect(0,4,32,24,'#e52b25',7)+path('M13 10 23 16 13 22Z','none',0,'white')},
    {name:'Google 文档',host:'docs.google.com',color:'#3165b4',bg:'#e3edfc',titles:['三天旅行计划','周末出行清单'],
      logo:path('M5 3Q5 1 7 1H20L28 9V29Q28 31 26 31H7Q5 31 5 29Z','none',0,'#4385ec')+
        path('M20 1V9H28Z','none',0,'#b9d2fd')+path('M11 15h11m-11 5h11m-11 5h7','white',1.7)},
    {name:'Spotify',host:'open.spotify.com',color:'#287753',bg:'#e1f0e5',titles:['午后的咖啡馆','旅途中的音乐'],
      logo:circle(16,16,16,'#32ce70')+path('M6 11q11-3 21 2M7 16q10-3 18 2M9 21q7-2 14 1','#153323',2.6)}
  ]
  // In each case the second tab creates a native group at the right edge.
  // The shortened name and brand colour appear in both views together.
  function smartGroup(t){
    const [video,docs]=brands
    const second=ramp(t,.91,1.32),red=ramp(t,1.55,2.46)
    const fourth=ramp(t,3.34,3.78),swap=ramp(t,3.97,4.82),blue=ramp(t,4.66,5.44)
    const redSpace=84*red,blueSpace=100*blue
    const w=(450-redSpace-blueSpace)/(2+ramp(t,.42,1.03)+ramp(t,2.92,3.51))
    const videoWidth=redSpace+w*(1+second)
    const videoX=62+w*(1-swap),docX=62+videoWidth*swap
    const across=Math.sin(Math.PI*swap)
    function pageTab(b,n,x,active,alpha=1,dy=0){
      const label=b.titles[n].slice(0,w<109?2:6)
      return group(x,10+dy,rect(0,0,w-4,30,active?'#fffefa':'#f5f0e5',6)+
        group(5,6,b.logo,1,18/32)+text(28,20,label,12,active?ink:muted)+
        (w>=126?path('M'+(w-23)+' 12l7 7m0-7-7 7','#9e978a',1.2):''),alpha)
    }
    const tabs=pageTab(docs,0,docX+blueSpace,false,1-.97*across,10*across)+
      pageTab(video,0,videoX+redSpace,second<.5)+
      pageTab(video,1,Math.min(512-w,videoX+redSpace+w),second>=.5&&fourth<.5,second,10*(1-second))+
      pageTab(docs,1,512-w,fourth>=.5,fourth,10*(1-fourth))+
      tabBand(videoX,videoWidth-4,video.name,video.color,ramp(red,.8,1),78)+
      tabBand(docX,512-docX,docs.name,docs.color,ramp(blue,.8,1),94)
    function row(y,b,extra,formed){
      const show=ramp(formed,.28,1)
      return group(54,y,rect(0,0,432,72,'#f6f2e9',8)+rect(0,0,432*formed,72,b.bg,8)+
        group(15,20,b.logo)+text(61,29,b.host,16,ink,600)+
        text(61,54,b.titles[0],14,muted)+
        group(14*(1-extra),0,circle(158,49,1.6,muted)+text(170,54,b.titles[1],14,muted),extra)+
        text(414,28,(extra>.5?'2':'1')+' 页',14,muted,500,'end')+
        group(0,0,path('M220 24h25m-5-5 5 5-5 5',b.color,1.8)+
          rect(259,9,111,30,b.color,6)+text(314,30,b.name,15,'white',600,'middle'),show))
    }
    const total=2+Number(second>.5)+Number(fourth>.5),groups=Number(red>.8)+Number(blue>.8)
    const card=overlay(32,165,476,228)+text(55,203,'当前窗口',21,ink,700,'start',serif)+
      text(484,202,total+' 个标签页'+(groups?' · '+groups+' 个组':''),15,muted,500,'end')+
      row(221,video,second,red)+row(304,docs,fourth,blue)
    return [chrome(tabs,total===4?docs.host:video.host)+group(0,85,drawing)+rect(0,239,540,175,'#f6f1e6')+card,
      t<.85?'视频和文档各开了一页':t<2.16?'同站第 2 页，自动建组':
      t<3.48?'YouTube 用短名称和红色标记':t<5.24?'新文档也自动归到一起':'4 页分成两组，站名和颜色一眼可认']
  }
  // Reorder the same three sites in another window. Colours are bound to
  // each site, independent of its position or the current document title.
  function brandColors(t){
    const windowView=(order,second)=>{
      const elapsed=second?t-3.66:t
      let top='',rows=''
      order.forEach((id,i)=>{
        const b=brands[id],p=ramp(elapsed,.14+i*.53,.86+i*.53)
        const w=id===1?96:80
        const mark=(x,y,size)=>group(x,y,b.logo,1,size/32)
        top+=group(62+i*151,0,rect(0,13,w,25,'#89867d',6)+
          group(0,0,rect(0,13,w,25,b.color,6),p)+text(w/2,30,b.name,13,'white',600,'middle')+
          rect(w+4,10,141-w,30,i===0?'#fffefa':'#f3eee6',6)+mark((w+129)/2,16,18)+
          rect(0,40,145*p,3,b.color,1.5))
        rows+=group(55,207+59*i,rect(0,0,430,52,'#f6f2e9',8)+rect(0,0,430*p,52,b.bg,8)+
          mark(14,11,30)+text(60,22,b.titles[Number(second)],16,ink,600)+
          text(60,41,b.host,13,muted)+
          group(9*(1-p),0,rect(299,9,116,34,b.color,7)+text(357,32,b.name,16,'white',600,'middle'),p))
      })
      const header=text(56,186,'Chrome 标签组',20,ink,700,'start',serif)+
        group(366,163,[0,1].map(i=>rect(i*60,0,59,28,i===Number(second)?'#e4eadc':'#f5f2e9',5)+
          text(i*60+29,19,'窗口 '+(i+1),13,i===Number(second)?green:muted,550,'middle')).join(''))
      return chrome(top,brands[order[0]].host)+group(0,85,drawing)+
        rect(0,239,540,175,'#f6f1e6')+overlay(33,144,474,252)+header+rows
    }
    const shift=ramp(t,2.94,3.79)
    return [(shift<1?group(-540*shift,0,windowView([0,1,2],false)):'')+
      (shift>0?group(540*(1-shift),0,windowView([2,0,1],true)):''),
      t<1.16?'YouTube 用红色，文档用蓝色':t<3?'Spotify 的标签组是绿色':
      t<4.75?'换个窗口，网站顺序变了':'同一网站，换个窗口也同色']
  }
  function autoGroup(t){
    const second=ramp(t,.86,1.54),pair=ramp(t,2.12,3.18)
    const third=ramp(t,3.92,4.62),join=ramp(t,4.83,5.55)
    const swap=Math.sin(Math.PI*pair)
    const mapX=mix(287-75*second,62,pair)
    const mapW=mix(225-75*second,106-19*third,pair)
    const groupX=mapX+mapW+2
    const start=mix(62,groupX+106,pair)
    const w=mix(225-75*second,(513-start)/(2+third),pair)
    const cafeX=mix(62+2*(225-75*second),start+w,pair)
    const top=tab(map,mapX,mapW,false,1-.92*swap,8*swap)+
      tab(note,start,w,t<1.17,1,-7*swap,false,pair>.4)+
      tab(cafe,cafeX,w,t>=1.17&&t<4.24,second,9*(1-second),false,pair>.4)+
      tab(book,start+2*w,w,true,third,10*(1-third),false,join>.45)+
      tabBand(groupX,513-groupX-w*third*(1-join),'手记',green,ramp(t,3,3.42))
    const url=notesSite+(t<1.17?'/kyoto':t<4.24?'/cafe':'/books')
    const card=(item,href,x,y,grouped,fresh,alpha=1)=>{
      const rowColor=fresh>.1?'#fbebdc':grouped>.4?'#f0f6eb':'#f6f2e9'
      return group(x,y,rect(0,0,438,35,rowColor,6)+tile(item,11,7,21)+
        text(44,23,item[0],15,ink,550)+text(159,23,href,14,muted)+
        group(0,0,badge(352,5,'新标签','#f6d7be',rust,76),fresh>.35?fresh:0)+
        group(0,0,check(405,17),fresh>.35?0:grouped),alpha)
    }
    const rowY=244,offset=40*(2-second-third)
    const cards=overlay(31,183,478,214-offset)+
      text(51,215,'当前窗口',19,ink,700,'start',serif)+
      (pair>.88?badge(339,195,'同站 '+(join>.88?3:2)+' 页 · 已归组','#e4efdc',green,148):
        text(486,214,second>.6?'发现同一网站的第 2 页':'2 页 · 2 个网站',14,second>.6?rust:muted,550,'end'))+
      group(0,0,rect(44,rowY+21,4,76+40*join,green,2),pair)+
      card(map,atlasSite+'/map',51+9*swap,rowY-18+40*(1-pair),0,0,1-.97*swap)+
      card(note,urlForNote,51-5*swap,rowY-18+40*pair,pair,0)+
      card(cafe,notesSite+'/cafe',51+75*(1-second),rowY+62,pair,second*(1-pair),second)+
      card(book,notesSite+'/books',51+75*(1-third),rowY+102,join,third*(1-join),third)
    return [chrome(top,url)+group(0,85,drawing)+rect(0,239,540,175,'#f6f1e6')+
      group(0,offset,cards),
      t<.9?'手记和地图各开了一页':t<2.38?'新开咖啡清单，和手记来自同一网站':
      t<4?'同站第 2 页，自动建成标签组':t<5.28?'再打开一页古书店笔记':'第 3 页自动排到组内最右侧']
  }
  function oneClick(t){
    const launch=ramp(t,.75,1.2),approach=ramp(t,1.6,2.78)
    const clickAt=2.91,press=Math.sin(Math.PI*ramp(t,clickAt-.09,clickAt+.28))
    const move=ramp(t,3.13,4.05),settle=ramp(t,4.12,4.7)
    const blue=map[2]
    const stripTabs=[note,map,cafe,river].map((item,i)=>{
      const order=[0,2,1,3][i]
      const x=mix(62+112.5*i,(order<2?163:391)+60*(order%2),move)
      return tab(item,x,mix(112.5,60,move),i===0,1,
        (i===1?11:i===2?-11:0)*Math.sin(Math.PI*move),false,false)
    }).join('')+tabBand(62,220,'手记',green,settle,96)+tabBand(290,220,'地图',blue,settle,96)
    const site=(y,domain,a,b,color)=>{
      const done=settle>.45
      return group(56,y,rect(0,0,427,29,done?(color===green?'#e8f0df':'#e5eef3'):'#f5f1e7',5)+
        path('M10 12l4 4 4-4',muted)+tile(a,27,5,18)+text(54,20,domain,15,ink,600)+
        text(188,20,'2 页',13,muted)+
        (done?circle(356,14,5,color)+text(412,20,'已入组',13,color,600,'end'):text(411,20,'建组',13,green,500,'end'))+
        path('M36 34v43m0-35h10m-10 26h10','#d3caba')+
        text(56,48,a[0],14)+text(56,74,b[0],14)+
        group(0,0,check(395,43)+check(395,68),settle))
    }
    const board=overlay(39,92,462,312)+
      '<use href="#robin" x="56" y="101" width="26" height="26"/>'+
      text(90,121,'栖页',19,ink,700,'start',serif)+
      text(140,120,'快速搜索',14,muted)+badge(403,102,'⌥ ⇧ K','#f1ece1','#615644',79)+
      text(58,157,'共 4 个标签页 · 2 个网站',14,muted)+
      group(367+press*2,133+press,rect(0,0,116-4*press,32-2*press,settle>.5?'#edece5':'#e1ecd9',6)+
        path('M13 10h6l3 3h8v10H13ZM19 18h6m-3-3v6',green,1.3)+
        text(39,21,'一键建组',15,green,650))+
      site(176,'手记',note,cafe,green)+site(263,'地图',map,river,blue)+
      line(56,350,427)+
      (settle>.42?group(55,357,rect(0,0,429,36,'#eaf0e2',6)+check(22,18)+
        text(44,24,'已将 4 页归入 2 个标签组',15,green,550)+
        text(414,24,'撤销入组',14,rust,600,'end'),settle):
        text(59,380,'按网站整理，保留已有的手动分组',14,muted))
    const mouse=cursor(mix(mix(450,509,ramp(t,.04,.62)),442,approach),
      mix(mix(126,61,ramp(t,.04,.62)),153,approach),t,t<1.5?.68:clickAt,
      ramp(t,.02,.26)*(1-ramp(t,3.28,3.78)))
    return [chrome(stripTabs,urlForNote)+page+group(0,0,mask,launch)+
      group(32*(1-launch),-10*(1-launch),board,launch)+mouse,
      t<1?'点开栖页，查看散落的标签':t<3?'在快速搜索中点「一键建组」':
      t<4.5?'手记和地图按网站分开排列':'4 页归入 2 个组，还能撤销入组']
  }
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
    const p=ramp(t,2.62,3.68),s=ramp(t,4.68,5.32)
    const ids=[0,3,1,4,2]
    const tabs=[note,map,cafe,photo,book].map((item,i)=>{
      const same=item[2]===note[2]
      const x=mix(62+i*90,168+ids[i]*69,p)
      return tab(item,mix(x,ids[i]<3?88:168+(ids[i]-3)*172,s),mix(90-21*p,172,s),item===map,
        same?1-s:1,(same?-1:1)*10*Math.sin(Math.PI*p),false,same&&p>0)
    }).join('')+tabBand(62,310-209*s,'手记',green,ramp(t,3.47,3.76))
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
    const point=ramp(t,3.76,4.52)
    return [chrome(tabs,'atlas.example/map')+mapPage+intro(mask+board,t,-1,3.5)+
      cursor(mix(221,126,point),mix(126,25,point),t,4.6,ramp(t,3.76,4)*(1-ramp(t,4.93,5.28)))+
      intro(overlay(64,171,253,45)+check(85,193)+text(106,199,'已折叠 3 页，再次点组名可展开',14,green),t,5.34),
      t<2.5?'找到同一窗口的三个同站页面':t<4.7?'建好组，点击顶部的组名':'折起整个标签组，其他页面仍然打开']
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
  const renderers={'smart-group':smartGroup,'smart-naming':smartNaming,'brand-colors':brandColors,
    'auto-group':autoGroup,'one-click':oneClick,duplicates,reuse,search,organize,archive,sleep}
  return (key,seconds)=>{
    const [content,label]=renderers[key](seconds)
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
