import {host,normalized,web} from './core.js'

export const previewCount = 3
export const largeGroup = 6

// Only add evidence missing from visible titles and site headings. Never
// reproduce query strings, fragments, credentials or local paths in a hint.
export function matchHint(tab,terms,visible){
  if(!terms.length)return ''
  const label=normalized(visible)
  let missing=terms.filter(term=>!label.includes(term))
  if(!missing.length)return ''
  const extra=[]
  function show(value,prefix=''){
    if(!value||!missing.length)return
    const text=normalized(value)
    const rest=missing.filter(term=>!text.includes(term))
    if(rest.length<missing.length)extra.push(prefix+value)
    missing=rest
  }
  show(tab.group?.title,'标签组 · ')
  show(tab.siteName,'网站 · ')
  show(tab.windowName)
  if(missing.length){
    const domain=host(tab.url)
    let path=''
    if(web(tab.url)){
      try{path=decodeURI(new URL(tab.url).pathname)}catch{}
    }
    show(domain+(path==='/'?'':path))
  }
  if(missing.length)extra.push('网址匹配')
  return extra.join(' · ')
}

// Look up the old tab in the refreshed list by identity, not by array index.
// If it disappeared, continue in the old reading order, then look backwards.
export function nextCursor(before,index,after){
  if(!after.length||!before[index])return 0
  const positions=new Map(after.map((t,i)=>[t.id,i]))
  for(let i=index;i<before.length;i++){
    if(positions.has(before[i].id))return positions.get(before[i].id)
  }
  for(let i=index-1;i>=0;i--){
    if(positions.has(before[i].id))return positions.get(before[i].id)
  }
  return Math.min(index,after.length-1)
}
