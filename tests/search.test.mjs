import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
const html=await readFile('index.html','utf8');
const scripts=await Promise.all([...html.matchAll(/<script[^>]+src="([^"?]+)/g)].map(match=>readFile(match[1],'utf8')));
function boot(hash='',{saved}={}) {
 const dom=new JSDOM(html,{url:`https://guide.test/${hash}`,runScripts:'outside-only'}),w=dom.window,d=w.document;
 w.matchMedia=()=>({matches:false,addEventListener(){}});
 // jsdom has the dialog element but not its methods.
 const proto=w.HTMLDialogElement.prototype;
 proto.showModal=function(){this.setAttribute('open','');};proto.close=function(){this.removeAttribute('open');};
 if(saved)w.localStorage.setItem('aifg-completed',JSON.stringify(saved));
 for(const js of scripts)w.eval(js);
 const $=id=>d.getElementById(id);
 return {w,d,$,close:()=>w.close(),links:()=>[...$('find-results').querySelectorAll('a')],
  type(text){$('find-input').value=text;$('find-input').dispatchEvent(new w.Event('input',{bubbles:true}));},
  key(target,key,init={}){const event=new w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...init});target.dispatchEvent(event);return event;}};
}
const shared=boot(),{LessonSearch,PRIMERS}=shared.w,entries=LessonSearch.index(PRIMERS);
const search=(query,limit)=>LessonSearch.find(entries,query,limit);
const ids=(query,count)=>search(query).results.slice(0,count).map(r=>`${r.section.id}/${r.lesson.id}`);
const text=parts=>parts.map(p=>p.text).join('');
const hits=parts=>parts.filter(p=>p.hit).map(p=>p.text);
test.after(()=>shared.close());

test('every lesson is indexed and is the first result for its own title',()=>{
 assert.equal(entries.length,PRIMERS.flatMap(s=>s.lessons).length);
 for(const {section,lesson} of entries){const [first]=search(lesson.title).results;assert.equal(first?.lesson,lesson,`${section.id}/${lesson.id}`);}
});
test('common interview queries put the expected lesson first',()=>{
 for(const [query,id] of [
  ['memory leaks','android/anrs-leaks'],['hash map','structures/structures-hashing'],['binary search','algorithms/algorithms-binary'],
  ['offline-first','design/offline-sync'],['DI','android/dependency-injection'],['BFS','algorithms/algorithms-bfs'],['room migration','android/room'],
  ['How does garbage collection work?','android/runtime-threads'],['recyclerview','android/views']
 ])assert.equal(ids(query,1)[0],id,query);
 assert.ok(ids('stateflow',2).includes('coroutines/coroutines-23'));
});
test('matching ignores case, accents, spacing, quotes and plurals, and understands operators',()=>{
 assert.deepEqual(ids('  STATEFLOW  '),ids('stateflow'));assert.deepEqual(ids('státeflow'),ids('stateflow'));
 assert.deepEqual(ids('"stateflow"'),ids('stateflow'));
 assert.deepEqual(new Set(ids('dependencies')),new Set(ids('dependency')));
 for(const operator of ['?.','?:','!!','List<*>','O(log n)'])assert.ok(search(operator).total>0,operator);
 for(const query of ['',' ','\n'])assert.deepEqual([search(query).total,search(query).results.length],[0,0]);
 for(const query of ['a','the',')','\\','[','<script>','constructor','__proto__','toString'])assert.doesNotThrow(()=>search(query),query);
});
test('words must all match, and otherwise the closest lessons are offered and labelled',()=>{
 assert.equal(search('room migration').partial,false);
 const partial=search('race condition');assert.equal(partial.partial,true);assert.ok(partial.total>0);
 const none=search('zzzz qqqq');assert.deepEqual([none.partial,none.total],[false,0]);
 // "rate" inside "enumerate" is noise, but a camelCase part is a word.
 assert.ok(!search('rate').results.some(r=>hits(r.snippet).includes('rate')&&/[a-z]rate/.test(text(r.snippet))));
 assert.ok(search('flow').results.some(r=>/State$/.test(r.title[r.title.findIndex(p=>p.hit)-1]?.text||'')));
});
test('results never reveal hidden answers or quizzes',()=>{
 const hidden=l=>l.blocks?l.blocks.filter(b=>b.type==='checkpoint').map(b=>b.runs.map(r=>r.text).join('')):[l.answer];
 const clean=value=>value.replace(/\s+/g,' ').trim();
 for(const {lesson} of entries)for(const answer of hidden(lesson)) {
  const query=clean(answer).split(' ').slice(0,8).join(' '),result=search(query,200).results.find(r=>r.lesson===lesson);
  assert.ok(result,`${lesson.id} is found by its answer`);
  assert.ok(!clean(text(result.snippet)).includes(query),`${lesson.id} quotes its answer`);
 }
 const noted=search('garbage collection').results.find(r=>r.lesson.id==='anrs-leaks');assert.match(noted.note,/interview answer/);
 const quizOnly=PRIMERS[0].lessons[0].quiz.explanation;assert.ok(!search(quizOnly).results.some(r=>text(r.snippet).includes(quizOnly)));
});
test('snippets are short, mark their matches and keep the original text',()=>{
 for(const query of ['flow','cancel','state','O(n)'])for(const r of search(query,200).results) {
  assert.ok(text(r.snippet).length<=160,`${query}: ${r.lesson.id}`);
  assert.equal(text(r.title),r.lesson.title.replace(/\s+/g,' ').trim());
  assert.ok(r.note||hits(r.title).length||hits(r.snippet).length,`${query}: ${r.lesson.id} shows why it matched`);
 }
 assert.equal(search('coroutine',5).results.length,5);assert.ok(search('coroutine',5).total>5);
});
test('the search panel opens from the button and the keyboard and lists linked results',()=>{
 const {w,d,$,type,key,links,close}=boot('#kotlin',{saved:['android/anrs-leaks']});
 try {
  assert.equal($('find-dialog').open,false);$('find-open').click();assert.equal($('find-dialog').open,true);assert.equal(d.activeElement,$('find-input'));
  assert.match($('find-status').textContent,/^Search 134 lessons/);assert.equal(links().length,0);
  type('memory leak');assert.equal(links()[0].getAttribute('href'),'#android/anrs-leaks');
  assert.match(links()[0].textContent,/Android.*Lesson \d+ · ✓ Reviewed/);assert.ok(links()[0].querySelector('mark'));assert.match($('find-status').textContent,/^\d+ lessons$/);
  type('coroutine');assert.equal(links().length,30);assert.match($('find-status').textContent,/showing the best 30/);
  type('race condition');assert.match($('find-status').textContent,/^No lesson has all of those words/);
  type('<img src=x>zz');assert.equal(d.querySelector('#find-dialog img'),null);assert.match($('find-status').textContent,/^No lessons match “<img/);
  type('');assert.equal(links().length,0);
  $('find-close').click();assert.equal($('find-dialog').open,false);
  assert.equal(key(d.body,'k',{ctrlKey:true}).defaultPrevented,true);assert.equal($('find-dialog').open,true);
  key($('find-input'),'Escape');assert.equal($('find-dialog').open,false);
  assert.equal(key(d.body,'k',{metaKey:true}).defaultPrevented,true);assert.equal($('find-dialog').open,true);$('find-close').click();
  assert.equal(key(d.body,'k').defaultPrevented,false);assert.equal(key(d.body,'k',{ctrlKey:true,shiftKey:true}).defaultPrevented,false);assert.equal($('find-dialog').open,false);
 } finally {close();}
});
test('results are reachable with arrow keys and open the lesson',async()=>{
 const {w,d,$,type,key,links,close}=boot('#kotlin');
 try {
  $('find-open').click();type('binary search');const input=$('find-input');
  key(input,'ArrowDown');assert.equal(d.activeElement,links()[0]);key(links()[0],'ArrowDown');assert.equal(d.activeElement,links()[1]);
  key(links()[1],'ArrowUp');key(links()[0],'ArrowUp');assert.equal(d.activeElement,input);key(input,'ArrowUp');assert.equal(d.activeElement,input);
  const moved=new Promise(done=>w.addEventListener('hashchange',done,{once:true}));
  $('find-form').dispatchEvent(new w.Event('submit',{cancelable:true}));await moved;
  assert.equal(d.activeElement,d.querySelector('.lesson-heading'));
  assert.equal(w.location.hash,'#algorithms/algorithms-binary');assert.equal($('find-dialog').open,false);
  // A new tab leaves the results in place; browser navigation closes them.
  $('find-open').click();assert.equal(links().length>0,true);
  links()[0].dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true,ctrlKey:true}));assert.equal($('find-dialog').open,true);
  w.dispatchEvent(new w.HashChangeEvent('hashchange'));assert.equal($('find-dialog').open,false);
 } finally {close();}
});
