// Draw a deterministic, layered mountain panorama at the size of the masthead.
;(()=>{
  const canvas=document.getElementById('land')
  const c=canvas.getContext('2d')
  let last=''
  function paint(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    const d=Math.min(2,window.devicePixelRatio||1)
    const key=[w,h,d].join('-')
    if(!w||!h||last===key)return
    last=key
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
    c.setTransform(d,0,0,d,0,0)
    const phone=w<=800
    let seed=387
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const range=(a,b)=>a+rnd()*(b-a)
    function line(x1,y1,x2,y2,col,size=.6){
      c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2)
      c.strokeStyle=col;c.lineWidth=size;c.stroke()
    }
    function circle(x,y,r,col){
      c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
    }
    const sunX=w*(phone?.92:.867),sunY=h*(phone?.335:.24)
    const r=Math.min(w*(phone?.23:.102),148)
    circle(sunX,sunY,r,'#edaa70')
    for(let i=0;i<360;i++){
      const a=range(-1,1),half=r*Math.sqrt(1-a*a)
      const x=range(-half,half)
      line(sunX+x,sunY+a*r,sunX+Math.min(half,x+range(5,60)),sunY+a*r,'#fff4d639',range(.2,1.2))
    }
    for(let i=0;i<22;i++){
      const x=range(sunX-r,sunX+r),y=range(sunY-10,sunY+r)
      line(x-15,y,x+range(40,200),y,'#fbf5eaa6',range(.5,2))
    }
    function bird(x,y,k,angle){
      c.save();c.translate(x,y);c.scale(k,k);c.rotate(angle)
      c.fillStyle='#413c2f'
      const p=new Path2D('M-36 -18 Q-18 -16 -1 -2 L7 -4 L12 -2 L7 0 L3 1 Q17 -12 34 -11 Q20 -9 10 0 L3 4 L-15 10 L-7 4 L-18 5 L-5 0 Q-18 -12 -36 -18Z')
      c.fill(p);c.restore()
    }
    const flock=phone?[[.85,.096,.46,.2],[.91,.129,.27,-.12],[.81,.156,.23,.14]]:
      [[.425,.31,.32,.05],[.456,.251,.72,-.17],[.496,.183,.44,.28],[.435,.195,.23,.18],[.47,.345,.25,-.22],[.525,.108,.19,.18],[.928,.139,.37,.19],[.954,.186,.22,-.13]]
    for(const [x,y,s,a] of flock)bird(w*x,h*y,s,a)
    const sky=phone?.46:0
    function height(y){return h*(sky+(1-sky)*y)}
    function terrain(points,rough){
      const arr=new Float32Array(w+1)
      function fractal(a,b,l,r,amount){
        if(b-a<2){arr[a]=l;arr[b]=r;return}
        const m=(a+b)>>1,mid=(l+r)/2+range(-amount,amount)
        fractal(a,m,l,mid,amount*.57)
        fractal(m,b,mid,r,amount*.57)
      }
      for(let i=1;i<points.length;i++){
        const [u,v]=points[i-1],[x,y]=points[i]
        fractal(Math.round(u*w),Math.round(x*w),height(v),height(y),rough)
      }
      return arr
    }
    function pine(x,y,size,color){
      line(x,y+1,x,y-size,color,Math.max(.3,size*.023))
      const n=Math.max(5,Math.floor(size*.46))
      c.fillStyle=color
      for(let i=0;i<n;i++){
        const t=(i+1)/n
        const by=y-size*(1-.88*t),bw=size*(.014+.125*t)
        for(const sign of [-1,1]){
          const dx=sign*bw*range(.52,1.18)
          c.beginPath();c.moveTo(x,by-size*.1)
          c.lineTo(x+dx*.7,by);c.lineTo(x+dx,by+size*range(.01,.07))
          c.lineTo(x+dx*.5,by+size*.025);c.lineTo(x,by+size*.05)
          c.fill()
        }
      }
    }
    function ridge(points,color,rough,trees=0,hatch=false){
      const a=terrain(points,rough)
      c.fillStyle=color;c.beginPath();c.moveTo(0,h)
      for(let x=0;x<=w;x++)c.lineTo(x,a[x])
      c.lineTo(w,h);c.fill()
      if(hatch){
        for(let x=0;x<w;x+=2){
          const slope=a[Math.min(w,x+8)]-a[Math.max(x-8,0)]
          if(slope>0&&rnd()>.16)continue
          const len=range(4,50)
          line(x,a[x]+1,x-len*.65,a[x]+len,'#72502a22',range(.4,1))
        }
      }
      if(trees)for(let x=0;x<w;x+=range(1.4,3.8)){
        const k=trees*range(.25,1)*(1+1.6*Math.pow(Math.abs(x/w-.44)*1.86,3))
        pine(x,a[Math.floor(x)]+2,k,color)
      }
      return a
    }
    ridge([[0,.61],[.1,.72],[.19,.81],[.33,.79],[.47,.62],[.56,.56],[.67,.27],[.76,.46],[.94,.35],[1,.23]],'#f0e4ce',16,0,true)
    ridge([[0,.71],[.14,.81],[.35,.89],[.53,.67],[.66,.56],[.81,.61],[.94,.45],[1,.39]],'#e1d5bb',15,0,true)
    ridge([[0,.79],[.16,.84],[.25,.91],[.43,.85],[.65,.68],[.78,.71],[.94,.59],[1,.54]],'#c2c3a8',10,5)
    ridge([[0,.82],[.14,.90],[.3,.945],[.46,.904],[.57,.85],[.78,.84],[.92,.71],[1,.63]],'#96a58e',9,9)
    const lake=height(.926)
    c.fillStyle='#ece4cf';c.fillRect(0,lake,w,h-lake)
    for(let i=0;i<420;i++){
      const x=rnd()*w,y=range(lake,h)
      line(x,y,x+range(3,80),y,i%2?'#fff9e6':'#a5997740',range(.25,1))
    }
    ridge([[0,.88],[.09,.92],[.28,.964],[.39,1.02],[.5,.97],[.62,.932],[.81,.91],[.95,.81],[1,.74]],'#637d6d',4,13)
    const a=ridge([[0,.91],[.08,.98],[.17,1.017],[.63,1.05],[.76,.986],[.93,.91],[1,.845]],'#354e46',4,17)
    for(let i=0;i<(phone?15:47);i++){
      const x=Math.round((i%3===0?range(0,.08):range(.873,1))*w)
      pine(x,a[x]+4,range(30,phone?72:116),i%4?'#354e46':'#566d5a')
    }
    for(const [x,size] of [[.015,122],[.048,71],[.969,144],[.938,107],[.91,69],[.989,190]]){
      pine(x*w,a[Math.floor(x*w)]+3,size*(phone?.51:1),'#273e36')
    }
    const data=c.getImageData(0,0,canvas.width,canvas.height),pixels=data.data
    for(let n=0;n<pixels.length;n+=4){
      if(!pixels[n+3])continue
      const grain=range(-8,8)
      pixels[n]+=grain;pixels[n+1]+=grain;pixels[n+2]+=grain
    }
    c.putImageData(data,0,0)
  }
  new ResizeObserver(paint).observe(canvas)
  paint()
})()
