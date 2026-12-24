import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
const html=await readFile('index.html','utf8');
const scripts=await Promise.all([...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(async match=>{const path=match[1].split('?')[0];return {path,js:await readFile(path,'utf8')};}));
function boot(hash='',{saved,prepare}={}) {
 const dom=new JSDOM(html,{url:`https://guide.test/${hash}`,runScripts:'outside-only'}),w=dom.window;
 w.matchMedia=()=>({matches:false,addEventListener(){}});w.confirm=()=>true;
 if(saved)w.localStorage.setItem('aifg-completed',JSON.stringify(saved));
 for(const {path,js} of scripts){if(path==='app.js')prepare?.(w);w.eval(js);}
 return {w,d:w.document,close:()=>w.close(),saved:()=>JSON.parse(w.localStorage.getItem('aifg-completed'))};
}
function go(w,hash){w.location.hash=hash;w.dispatchEvent(new w.HashChangeEvent('hashchange'));}
const quizLessons=w=>w.PRIMERS.filter(s=>s.type!=='course').flatMap(s=>s.lessons.map(l=>({key:`${s.id}/${l.id}`,quiz:l.quiz})));

test('primer and lesson navigation are links to their own hash',()=>{
 const {w,d,close}=boot('#android/compose');
 try {
  const primers=[...d.querySelectorAll('#navigation a')];
  assert.deepEqual(primers.map(a=>a.dataset.section),['kotlin','coroutines','structures','algorithms','android','design']);
  for(const a of primers)assert.equal(a.getAttribute('href'),`#${a.dataset.section}/${w.PRIMERS.find(s=>s.id===a.dataset.section).lessons[0].id}`);
  assert.deepEqual([...d.querySelectorAll('#navigation [aria-current="page"]')].map(a=>a.dataset.section),['android']);
  const tabs=[...d.querySelectorAll('a[data-lesson]')];assert.equal(tabs.length,31);
  for(const a of tabs)assert.equal(a.getAttribute('href'),`#android/${a.dataset.lesson}`);
  assert.deepEqual([...d.querySelectorAll('[data-lesson][aria-current="true"]')].map(a=>a.dataset.lesson),['compose']);
  go(w,'design/rest');
  assert.deepEqual([...d.querySelectorAll('#navigation [aria-current="page"]')].map(a=>a.dataset.section),['design']);
 } finally {close();}
});
test('primers offer a previous lesson button like the course',()=>{
 const {w,d,close}=boot('#kotlin/kotlin-null');
 try {
  assert.equal(d.getElementById('previous').disabled,true);
  const [,second]=w.PRIMERS.find(s=>s.id==='kotlin').lessons;go(w,`kotlin/${second.id}`);
  assert.match(d.getElementById('previous').textContent,/Previous lesson/);
  d.getElementById('previous').click();assert.equal(w.location.hash,'#kotlin/kotlin-null');
 } finally {close();}
});
test('the active item is scrolled into its own container',()=>{
 const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
 const {d,close}=boot('#android/compose',{prepare(w){
  w.Element.prototype.getBoundingClientRect=function(){
   if(this.matches('.active'))return rect(900,900,100,40);
   return this.matches('.lesson-list,.nav-list')?rect(0,0,300,400):rect(0,0,2000,2000);
  };
  w.Element.prototype.scrollIntoView=()=>assert.fail('the page must not scroll');
 }});
 try {
  for(const list of ['.lesson-list','.nav-list']){assert.equal(d.querySelector(list).scrollLeft,800);assert.equal(d.querySelector(list).scrollTop,810);}
  assert.equal(d.querySelector('.sidebar').scrollTop,0);
 } finally {close();}
});
test('marking a lesson updates progress without rebuilding the lesson',()=>{
 const {d,close,saved}=boot('#algorithms/algorithms-binary');
 try {
  const details=d.querySelector('details'),mark=d.getElementById('mark');details.open=true;
  d.getElementById('step-search').click();const status=d.getElementById('search-status').textContent;assert.match(status,/^Step 1/);
  mark.focus();mark.click();
  assert.ok(details.isConnected&&details.open);assert.equal(d.getElementById('search-status').textContent,status);
  assert.equal(d.activeElement,mark);assert.equal(mark.textContent,'✓ Reviewed');assert.ok(mark.classList.contains('reviewed'));
  assert.equal(d.getElementById('reviewed-count').textContent,'1 / 19 reviewed');
  assert.equal(d.querySelector('.progress-track').getAttribute('aria-valuenow'),'1');
  assert.equal(d.querySelector('.lesson-tab.active .lesson-status .sr-only').textContent,'Reviewed');
  assert.deepEqual(saved(),['algorithms/algorithms-binary']);
  mark.click();assert.equal(mark.textContent,'Mark as reviewed');assert.deepEqual(saved(),[]);
 } finally {close();}
});
test('two open tabs merge progress and follow each other',()=>{
 const {w,d,close,saved}=boot('#kotlin/kotlin-null',{saved:['design/rest']});
 const otherTab=(value,key='aifg-completed')=>{if(value)w.localStorage.setItem('aifg-completed',JSON.stringify(value));else w.localStorage.clear();return ()=>w.dispatchEvent(new w.StorageEvent('storage',{key}));};
 const pressed=()=>d.getElementById('mark').getAttribute('aria-pressed');
 try {
  otherTab(['design/rest','android/compose']);
  d.getElementById('mark').click();assert.deepEqual(saved(),['design/rest','android/compose','kotlin/kotlin-null']);
  otherTab([])();assert.equal(pressed(),'false');assert.equal(d.getElementById('reviewed-count').textContent,'0 / 19 reviewed');
  otherTab(['kotlin/kotlin-null'])();assert.equal(pressed(),'true');
  otherTab(null,null)();assert.equal(pressed(),'false');
 } finally {close();}
});
test('progress works for the visit when storage is unavailable',()=>{
 const {w,d,close}=boot('#kotlin/kotlin-null',{prepare(w){Object.defineProperty(w,'localStorage',{get(){throw new Error('denied');}});}});
 try {
  d.getElementById('mark').click();assert.match(d.getElementById('toast').textContent,/Storage is unavailable/);
  go(w,'kotlin/kotlin-collections');assert.equal(d.getElementById('reviewed-count').textContent,'1 / 19 reviewed');
  d.getElementById('mark').click();assert.equal(d.getElementById('reviewed-count').textContent,'2 / 19 reviewed');
 } finally {close();}
});
test('chapter resources link keeps the chapter as it is and works repeatedly',async()=>{
 const {w,d,close}=boot('#coroutines/coroutines-15');
 try {
  const details=d.querySelector('details'),link=d.querySelector('.lesson-topline a');assert.ok(details);details.open=true;
  await new Promise(done=>{w.addEventListener('hashchange',done,{once:true});link.click();});
  assert.equal(w.location.hash,'#coroutines/coroutines-15/resources');assert.equal(d.activeElement.id,'chapter-resources');
  d.getElementById('theme').focus();link.click();assert.equal(d.activeElement.id,'chapter-resources');
  assert.ok(details.isConnected&&details.open);
  go(w,'coroutines/coroutines-41');assert.ok(d.getElementById('course-route-note'));
  go(w,'coroutines/coroutines-07');assert.equal(d.getElementById('course-route-note'),null);
 } finally {close();}
});
test('inherited object names in the hash are unknown lessons, not redirects',()=>{
 for(const name of ['constructor','toString','__proto__']){
  const {d,close}=boot(`#coroutines/${name}`);
  try {assert.equal(d.querySelector('[data-lesson][aria-current]').dataset.lesson,'coroutines-01');assert.equal(d.getElementById('route-note').textContent,'');assert.notEqual(d.activeElement.id,'chapter-resources');} finally {close();}
 }
});
test('quiz options are shuffled the same way every time and scored by original index',()=>{
 const read=()=>{
  const {w,d,close}=boot(),orders={},positions=[0,0,0];
  try {
   for(const {key,quiz} of quizLessons(w)){
    go(w,key);const buttons=[...d.querySelectorAll('[data-answer]')],order=buttons.map(b=>Number(b.dataset.answer));
    assert.deepEqual([...order].sort(),Array.from(quiz.options,(_,i)=>i),key);
    buttons.forEach((b,i)=>assert.equal(b.textContent,String.fromCharCode(65+i)+quiz.options[order[i]],key));
    order.forEach((n,i)=>{if(/^(both|neither|none|all of) /i.test(quiz.options[n]))assert.equal(i,order.length-1,`${key}: "${quiz.options[n]}" must follow the options it refers to`);});
    const place=order.indexOf(quiz.correct);positions[place]++;orders[key]=order.join('');
    buttons.find((_,i)=>i!==place).click();assert.ok(d.getElementById('quiz-feedback').textContent.startsWith(`Not quite. The answer is ${'ABC'[place]}.`),key);
    buttons[place].click();assert.match(d.getElementById('quiz-feedback').textContent,/^Correct\./);
   }
  } finally {close();}
  return {orders,positions};
 };
 const first=read();assert.deepEqual(read().orders,first.orders);
 const total=first.positions.reduce((a,b)=>a+b);
 for(const count of first.positions)assert.ok(count>total*.2&&count<total*.47,`unbalanced answer positions: ${first.positions}`);
});
function highlighted(samples) {
 const {w,d,close}=boot('',{prepare(w){samples.forEach((code,i)=>{w.PRIMERS.find(s=>s.id==='kotlin').lessons[i].code=code;});}});
 try {return samples.map((code,i)=>{
  go(w,`kotlin/${w.PRIMERS.find(s=>s.id==='kotlin').lessons[i].id}`);const node=d.querySelector('pre code');
  assert.equal(node.textContent,code);assert.ok([...node.querySelectorAll('*')].every(e=>e.matches('span[class^="token-"]')));
  return [...node.children].map(e=>`${e.className.slice(6)}:${e.textContent}`);
 });} finally {close();}
}
test('highlighting recognises Kotlin literals, comments and keywords',()=>{
 const cases=[
  ['val a = """say "hi" ${x}\n// text""" // end',['keyword:val','string:"""say "hi" ${x}\n// text"""','comment:// end']],
  [`val q = '"'; val r = '\\''; val s = "x"`,['keyword:val',`string:'"'`,'keyword:val',`string:'\\''`,'keyword:val','string:"x"']],
  ['/* if "a */ val b = 1',['comment:/* if "a */','keyword:val']],
  ['val broken = "open\nval c = 1',['keyword:val','keyword:val']],
  ['"${map["key"]} and ${list.map { it }}" + x',['string:"${map["key"]} and ${list.map { it }}"']],
  ['try { throw e } catch (e: E) { } finally { }',['keyword:try','keyword:throw','keyword:catch','keyword:finally']],
  ['do { break } while (true)',['keyword:do','keyword:break','keyword:while','keyword:true']],
  ['abstract class A { internal inline fun <reified T> f() }',['keyword:abstract','keyword:class','keyword:internal','keyword:inline','keyword:fun','keyword:reified']],
  ['open class B { protected val x by lazy { 1 }; init { } }',['keyword:open','keyword:class','keyword:protected','keyword:val','keyword:by','keyword:init']],
  ['enum class C { X; companion object }',['keyword:enum','keyword:class','keyword:companion','keyword:object']],
  ['flow.catch { data = value }; open(init); s.value to value in data',['keyword:in']],
  ['fun `returns null when in range`() = 1',['keyword:fun']],
  ['<img src=x onerror="a()"> & \'<\'',['string:"a()"',`string:'<'`]]
 ];
 highlighted(cases.map(c=>c[0])).forEach((tokens,i)=>assert.deepEqual(tokens,cases[i][1]));
});
test('highlighted code is exactly the source in all 134 lessons, and labels sit on elements with a role',()=>{
 const {w,d,close}=boot();
 try {
  let count=0;
  for(const s of w.PRIMERS)for(const l of s.lessons){
   count++;go(w,`${s.id}/${l.id}`);
   const source=l.blocks?Array.from(l.blocks).filter(b=>b.type==='code').map(b=>b.code):[l.code];
   const nodes=[...d.querySelectorAll('pre code')];assert.deepEqual(nodes.map(n=>n.textContent),source,l.id);
   for(const n of nodes)assert.ok([...n.querySelectorAll('*')].every(e=>e.matches('span[class^="token-"]')&&!e.children.length),l.id);
   for(const e of d.querySelectorAll('main :is(div,span,pre,p,footer):is([aria-label],[aria-labelledby])'))assert.ok(e.getAttribute('role'),`${l.id}: ${e.outerHTML.slice(0,80)}`);
  }
  assert.equal(count,134);
 } finally {close();}
});
test('binary search bars expose their state as text',()=>{
 const {d,close}=boot('#algorithms');
 try {
  const states=()=>[...d.querySelectorAll('#array-bars [role="listitem"]')].map(b=>b.textContent);
  assert.equal(states()[0],'3at index 0, still a candidate');
  d.getElementById('step-search').click();
  assert.deepEqual(states().map(s=>s.split(', ')[1]),['ruled out','ruled out','ruled out','just checked',...Array(4).fill('still a candidate')]);
  d.getElementById('step-search').click();assert.equal(states()[5],'31at index 5, found');
 } finally {close();}
});
