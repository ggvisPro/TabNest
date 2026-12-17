import {host,normalized} from './core.js'
export const $ = s=>document.querySelector(s)
export const esc = s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const paths={
  panel:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM14 4v16',
  tabs:'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z',
  window:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM3 9h18M6.5 6.5h.1m2.5 0h.1',
  site:'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0ZM3 12h18M12 3c-5 4-5 14 0 18 5-4 5-14 0-18Z',
  time:'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0ZM12 7v5l3 2',
  copy:'M10 9h9q2 0 2 2v8q0 2-2 2h-9q-2 0-2-2v-8q0-2 2-2ZM15 5V4q0-1-2-1H5Q3 3 3 5v8q0 2 2 2',
  moon:'M21 14A9.4 9.4 0 0 1 10 3a9.3 9.3 0 1 0 11 11Z',
  sound:'M3 9v6h4l5 4V5L7 9ZM16 9q3 3 0 6M19 6q6 6 0 12',
  stash:'M3 4h18v4H3zM5 8v12h14V8M10 12h4',
  history:'M3 4v6h6M4 9a8.7 8.7 0 1 1 1 8M12 7v5l3 2',
  settings:'M4 6h4m4 0h8M4 12h9m4 0h3M4 18h3m4 0h9M8 4v4h4V4zM13 10v4h4v-4zM7 16v4h4v-4z',
  search:'M17 10.5a6.8 6.8 0 1 1-13.6 0 6.8 6.8 0 0 1 13.6 0ZM15.6 15.6 21 21',
  close:'m6 6 12 12M18 6 6 18',
  pin:'M8 3h8l-1 7 4 4H5l4-4ZM12 14v7',
  down:'m6 9 6 6 6-6', right:'m9 6 6 6-6 6',
  camera:'M3 7h5l2-3h4l2 3h5v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  clean:'M13 2q0 9 9 9-9 0-9 10 0-10-9-10 9 0 9-9ZM5 2v5M2.5 4.5h5M5 16v6M2 19h6',
  move:'M13 4H4v16h9M9 12h12m-5-5 5 5-5 5',
  expand:'M14 4h6v6M20 4l-8 8m-2-7H4v15h15v-6',
  group:'M3 6q0-2 2-2h5l3 3h6q2 0 2 2v9q0 2-2 2H5q-2 0-2-2ZM12 10v7m-3.5-3.5h7',
  edit:'M4 16 16 4l4 4L8 20l-5 1ZM14 6l4 4',
  delete:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
  upload:'M4 16v4h16v-4M12 16V3m-5 5 5-5 5 5',
  download:'M4 16v4h16v-4M12 3v13m-5-5 5 5 5-5',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  enter:'M20 5v9H4m5-5-5 5 5 5',
  shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM8.5 12l2.5 2.5 5-5',
  check:'m4 12 5 5L20 6',
  fold:'M6 3l6 6 6-6M6 21l6-6 6 6',
  unfold:'M6 9l6-6 6 6M6 15l6 6 6-6',
  keys:'M3 5h18v14H3zM6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M9 15h6'
}
export function icon(key,size=17){
  return '<svg class="ico" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[key]+'"/></svg>'
}
export const logo='<div class="logo"><img src="icons/bird.svg" alt="">栖页<i>TabNest</i></div>'
export function btn(action,title,key,label='',cls='',value=''){
  return '<button type="button" class="'+cls+(label?'':' square')+'" data-act="'+action+'" data-val="'+esc(value)+'" title="'+esc(title)+'" aria-label="'+esc(title)+'">'+(key?icon(key):'')+esc(label)+'</button>'
}
export function favicon(t){
  const src=chrome.runtime.getURL('_favicon/?pageUrl='+encodeURIComponent(t.url)+'&size=32'+(t.favIconUrl?'&ready=1':''))
  return '<span class="favicon">'+icon('site',16)+'<img loading="lazy" alt="" src="'+esc(src)+'"></span>'
}
// A native group can span different sites. Prefer a loaded page for each
// site's Chrome-cached favicon, never load an icon from a remote service.
export function siteIcons(tabs){
  const chosen=new Map()
  for(const t of tabs){
    const key=host(t.url)
    if(!chosen.has(key)&&chosen.size>=3)continue
    if(!chosen.has(key)||!chosen.get(key).favIconUrl&&t.favIconUrl)chosen.set(key,t)
  }
  return '<span class="siteIcons" aria-hidden="true">'+[...chosen.values()].map(favicon).join('')+'</span>'
}
// Escape both ordinary and matched text before inserting markup.
export function marked(value,terms=[],context=0){
  if(!terms.length)return esc(value)
  const text=normalized(value)
  const ranges=[]
  for(const term of terms){
    let at=text.indexOf(term)
    while(at>=0){
      ranges.push([at,at+term.length])
      at=text.indexOf(term,at+term.length)
    }
  }
  if(!ranges.length)return esc(value)
  ranges.sort((a,b)=>a[0]-b[0]||b[1]-a[1])
  // A compatibility character may expand to several normalized characters.
  const display=text.length===value.length?value:text
  const first=ranges[0][0]
  // Leave short titles intact. Long prefixes in CJK text take more space.
  const prefixWidth=context?display.slice(0,first).replace(/[^\x00-\xff]/g,'xx').length:0
  let end=context&&prefixWidth>context*3?Math.max(0,first-context):0
  if(end&&/[\uDC00-\uDFFF]/.test(display[end]))end--
  let html=end?'…':''
  for(const [a,b] of ranges){
    if(b<=end)continue
    html+=esc(display.slice(end,a))+'<mark>'+esc(display.slice(Math.max(a,end),b))+'</mark>'
    end=b
  }
  return html+esc(display.slice(end))
}
export function title(t,terms){
  return '<span class="cut title">'+marked(t.title || host(t.url),terms,10)+'</span>'
}
export function status(t){
  return (t.pinned?'<span title="已固定">'+icon('pin',14)+'</span>':'')+
    (t.audible?'<span class="audio" title="正在播放">'+icon('sound',15)+'</span>':'')+
    (t.discarded?'<span title="已休眠">'+icon('moon',14)+'</span>':'')
}
document.addEventListener('error',e=>{if(e.target.matches?.('.favicon img')) e.target.remove()},true)
