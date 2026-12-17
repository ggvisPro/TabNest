import assert from 'node:assert/strict'
import {keywords,matches} from '../extension/core.js'
import {nextCursor,matchHint} from '../extension/quick-list.js'

const old=Array.from({length:100},(_,i)=>({id:i+1}))
const without=(...ids)=>old.filter(t=>!ids.includes(t.id))
for(const [index,list,expected] of [
  [19,without(20),21],
  [19,without(19,20,21),22],
  [19,[...without(20)].reverse(),21],
  [99,without(100),99],
  [3,without(1),4],
  [19,old.slice(0,4),4],
  [0,without(1).slice(0,3),2]
]){
  assert.equal(list[nextCursor(old,index,list)].id,expected)
}
assert.equal(nextCursor(old,0,[]),0)
assert.equal(nextCursor([],0,old),0)

const tab={
  title:'Travel plan',group:{title:'散步'},windowName:'窗口 3',
  url:'https://maps.example.org/guide/%E4%BA%AC%E9%83%BD?ref=private#section'
}
const hint=query=>matchHint(tab,keywords(query),tab.title)
assert.ok(matches(tab,'ｐＬＡＮ　京都 散步'))
assert.equal(hint('PLAN'), '')
assert.equal(hint('散步'),'标签组 · 散步')
assert.equal(hint('窗口'),'窗口 3')
assert.equal(hint('京都'),'maps.example.org/guide/京都')
assert.equal(hint('private'),'网址匹配')
assert.equal(hint('section'),'网址匹配')
assert.ok(!hint('京都 private').includes('private'))
assert.equal(matchHint({...tab,url:'file:///directory/sample.pdf'},['sample'],'Local document'),'网址匹配')
assert.ok(!matches(tab,'散步 xyzz'))

// The UI module registers one capture-phase listener for missing favicons.
globalThis.document={addEventListener(){}}
const {marked}=await import('../extension/ui.js')
delete globalThis.document
assert.equal(marked('AbCdef',keywords('Ｂc')),'A<mark>bC</mark>def')
assert.equal(marked('<a> & "<b>"',keywords('<b>')),'&lt;a&gt; &amp; &quot;<mark>&lt;b&gt;</mark>&quot;')
assert.equal(marked('< >',[]),'&lt; &gt;')
assert.equal(marked('京都散步',keywords('京都 京都散步')),'<mark>京都散步</mark>')
assert.equal(marked('Manage tabs and windows - Chrome',['chrome'],10),'Manage tabs and windows - <mark>Chrome</mark>')
assert.ok(marked('a'.repeat(100)+'京都',['京都'],8).startsWith('…aaaaaaaa<mark>京都</mark>'))
console.log('Quick list navigation, match context and escaping passed')
