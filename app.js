(() => {
'use strict';
const sections = ['kotlin','coroutines','structures','algorithms','android','design'].map(id => window.PRIMERS.find(s => s.id === id));
const $ = id => document.getElementById(id);
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const own = (object, name) => object && Object.prototype.hasOwnProperty.call(object, name) ? object[name] : undefined;
let completed = new Set(), unsaved = false;
// Another tab may have written since this one last looked, so read before every change.
function readCompleted() {
 if(unsaved) return;
 let saved;
 try { saved=localStorage.getItem('aifg-completed'); } catch { return; }
 try { saved=JSON.parse(saved); } catch { saved=[]; }
 completed=new Set(Array.isArray(saved)?saved.filter(x=>typeof x==='string'):[]);
}
function writeCompleted() {
 try { localStorage.setItem('aifg-completed',JSON.stringify([...completed]));unsaved=false; } catch { unsaved=true;notify('Storage is unavailable. Changes last for this visit.'); }
}
readCompleted();
let section, lesson;
let resourceRoute=false, resourceAlias=false, chapterRedirect=false;
let feedback = {};
let toastTimer;
function notify(message) { $('toast').textContent=message; clearTimeout(toastTimer); toastTimer=setTimeout(() => $('toast').textContent='',3000); }
const keyFor = (s,l) => `${s.id}/${l.id}`;
function route() {
 const [sid,lid,anchor] = location.hash.slice(1).split('/');
 const previous=lesson;
 section=sections.find(s=>s.id===sid)||sections[0];
 const alias=own(section.aliases,lid);
 const redirect=own(section.redirects,lid);
 chapterRedirect=Boolean(redirect);
 resourceAlias=Boolean(alias);
 resourceRoute=section.type==='course'&&(resourceAlias||anchor==='resources');
 lesson=section.lessons.find(l=>l.id===(alias||redirect||lid))||section.lessons[0];
 // Moving within a lesson (for example to its resources) keeps open answers and quiz state.
 if(lesson!==previous)render();
 $('route-note').innerHTML=chapterRedirect?'<p class="study-note" id="course-redirect-note">This saved link opens the related reference topic. Your review history is unchanged.</p>'
  :resourceAlias?'<p class="study-note" id="course-route-note">The former resources chapters now appear in the relevant chapter footer. This link opens a related chapter and its resources; existing review history is unchanged.</p>':'';
 if(resourceRoute||chapterRedirect)focusLesson();
}
const hashFor=(s,l)=>`#${s.id}/${l.id}`;
function navigate(s,l) { location.hash=hashFor(s,l); }
$('navigation').innerHTML=sections.map((s,i)=>`<a class="nav-item" data-section="${s.id}" href="${hashFor(s,s.lessons[0])}"><span class="nav-icon" aria-hidden="true">${({kotlin:'Kt',coroutines:'Co',structures:'{}',algorithms:'↗',android:'A',design:'◈'})[s.id]}</span><span class="nav-text">${escape(s.title)}<small>${s.lessons.length} ${s.type==='course'?'chapters':'lessons'}</small></span><span class="nav-count">${String(i+1).padStart(2,'0')}</span></a>`).join('');
// Scroll only the container: scrollIntoView would also move the page.
function reveal(container,item) {
 const c=container.getBoundingClientRect(),r=item.getBoundingClientRect();
 if(r.left<c.left||r.right>c.right)container.scrollLeft+=r.left-c.left-(c.width-r.width)/2;
 if(r.top<c.top||r.bottom>c.bottom)container.scrollTop+=r.top-c.top-(c.height-r.height)/4; // The lower part may start below the fold.
}
function revealCurrent() {
 const primer=$('navigation').querySelector('.active'),list=document.querySelector('.lesson-list');
 reveal($('navigation'),primer);reveal(document.querySelector('.sidebar'),primer);
 reveal(list,list.querySelector('.active'));
}
function updateProgress() {
 const done=section.lessons.filter(l=>completed.has(keyFor(section,l))).length,isDone=completed.has(keyFor(section,lesson));
 $('reviewed-count').textContent=`${done} / ${section.lessons.length} reviewed`;
 const track=$('main').querySelector('.progress-track');
 track.setAttribute('aria-valuenow',done);track.firstElementChild.style.width=`${done/section.lessons.length*100}%`;
 $('main').querySelectorAll('[data-lesson]').forEach(tab=>{const reviewed=completed.has(`${section.id}/${tab.dataset.lesson}`);tab.querySelector('.lesson-status').innerHTML=`<span aria-hidden="true">${reviewed?'✓':'·'}</span><span class="sr-only">${reviewed?'Reviewed':'Not reviewed'}</span>`;});
 $('mark').textContent=isDone?'✓ Reviewed':'Mark as reviewed';
 $('mark').classList.toggle('reviewed',isDone);$('mark').setAttribute('aria-pressed',String(isDone));
}
function setReviewed(reviewed) {
 const key=keyFor(section,lesson);
 readCompleted();
 if(reviewed)completed.add(key);else completed.delete(key);
 writeCompleted();updateProgress();
}
// Position is derived from the lesson ID, so it never changes between visits. Options such as
// "Neither by itself" only make sense after the others and stay last.
function optionOrder(key,options) {
 const rank=i=>{let h=2166136261;for(const c of `${i}/${key}`)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h;};
 const last=i=>/^(?:both|neither|none|all of)\b/i.test(options[i]);
 return options.map((_,i)=>i).sort((a,b)=>last(a)-last(b)||rank(a)-rank(b));
}
function render() {
 const index=section.lessons.indexOf(lesson);
 const isCourse=section.type==='course';
 const oldList=document.querySelector(`.lesson-list[data-list="${section.id}"]`),listScroll=[oldList?.scrollLeft||0,oldList?.scrollTop||0];
 $('navigation').querySelectorAll('[data-section]').forEach(link=>{const current=link.dataset.section===section.id;link.classList.toggle('active',current);if(current)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});
 $('current-section').textContent=section.title;
 document.title=`${lesson.title} · Android Interview`;
 $('main').innerHTML=`<div class="eyebrow">${isCourse?'COURSE':'PRIMER'} ${String(sections.indexOf(section)+1).padStart(2,'0')} <span> / </span> ANDROID INTERVIEW</div>
 <div class="section-heading"><h1>${escape(section.title)}</h1><p>${escape(section.subtitle)}</p></div>
 ${section.id==='kotlin'?`<div class="study-resource"><a class="button" href="#coroutines">Study Kotlin Coroutines</a><a class="button" href="docs/study-guides/kotlin-coroutines-study-guide.pdf" target="_blank" rel="noopener noreferrer">Open coroutines study guide</a><span class="muted">42-page PDF · Opens in a new tab</span></div>`:''}
 <div id="route-note"></div>
 <div class="section-meta"><span>${section.lessons.length} ${isCourse?'complete chapters':'bite-sized lessons'}</span><span id="reviewed-count"></span></div><div class="progress-track" role="progressbar" aria-label="${isCourse?'Chapters':'Lessons'} reviewed" aria-valuemin="0" aria-valuemax="${section.lessons.length}" aria-valuenow="0"><div></div></div>
 ${isCourse?`<label class="chapter-picker">Jump to chapter <select id="chapter-picker">${section.groups.map(group=>`<optgroup label="${escape(group.label)}">${group.ids.map(id=>{const l=section.lessons.find(l=>l.id===id),i=section.lessons.indexOf(l);return `<option value="${l.id}" ${l===lesson?'selected':''}>${String(i+1).padStart(2,'0')} · ${escape(l.title)}</option>`;}).join('')}</optgroup>`).join('')}</select></label>`:''}
 <div class="lesson-layout"><nav class="lesson-list" data-list="${section.id}" aria-label="Lessons">${section.lessons.map((l,i)=>`${isCourse&&l.group!==section.lessons[i-1]?.group?`<span class="lesson-group">${escape(l.group)}</span>`:''}<a class="lesson-tab ${l===lesson?'active':''}" data-lesson="${l.id}" href="${hashFor(section,l)}" ${l===lesson?'aria-current="true"':''}><span class="lesson-number">${String(i+1).padStart(2,'0')}</span><span class="lesson-title">${escape(l.title)}</span><span class="lesson-status"></span></a>`).join('')}</nav>
 <article class="lesson-card ${isCourse?'course-lesson':''}">${isCourse?window.CoroutineCourse.render(lesson,highlight):`<div class="lesson-topline"><span class="badge">THE CONCEPT</span><span>LESSON ${String(index+1).padStart(2,'0')}</span></div><h2 class="lesson-heading">${escape(lesson.title)}</h2><p class="summary">${escape(lesson.summary)}</p><div class="use-case"><strong>When to use it</strong><p>${escape(lesson.useCase)}</p></div>
 <div class="code-header"><span>KOTLIN <span class="muted">/ example snippet</span></span><button class="copy-button" id="copy-code" data-copy-code="0">Copy code</button></div><pre tabindex="0" role="group" aria-label="Kotlin example"><code>${highlight(lesson.code)}</code></pre>
 <p class="pitfall"><strong>Watch out</strong> ${escape(lesson.pitfall)}</p>
 <details class="answer-card"><summary><span><span class="eyebrow">INTERVIEW PROMPT</span>${escape(lesson.question)}</span><span aria-hidden="true">+</span></summary><p>${escape(lesson.answer)}</p></details>
 ${section.id==='algorithms'?visualizerMarkup():''}
 <section class="quiz-card" aria-label="Knowledge check"><div class="eyebrow">CHECK YOUR UNDERSTANDING</div><h3>${escape(lesson.quiz.question)}</h3><div class="quiz-options">${optionOrder(keyFor(section,lesson),lesson.quiz.options).map((answer,i)=>`<button class="quiz-option" data-answer="${answer}"><span>${String.fromCharCode(65+i)}</span>${escape(lesson.quiz.options[answer])}</button>`).join('')}</div><p class="quiz-feedback" id="quiz-feedback" aria-live="polite"></p></section>`}
 <div class="lesson-actions"><button class="mark-button" id="mark"></button><button class="next-button" id="previous" ${index===0?'disabled':''}><span aria-hidden="true">←</span> Previous ${isCourse?'chapter':'lesson'}</button><button class="next-button" id="next">${index===section.lessons.length-1?'Next section':isCourse?'Next chapter':'Next lesson'} <span aria-hidden="true">→</span></button></div></article></div>
 <p class="study-note study-tip">${isCourse?'Read by topic. Examples explain behavior and tradeoffs; each chapter links to relevant official documentation.':'Use the quizzes for recall. Before an interview, write the examples from scratch, explain tradeoffs, and complete the practice lessons.'}</p>
 ${isCourse?window.CoroutineCourse.renderResources(lesson):`<div class="section-sources"><span>GO DEEPER</span>${(section.sources||[]).map(s=>`<a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">${escape(s.title)} ↗</a>`).join('')}<small>Reference links require internet. Examples are focused snippets; Android examples assume the relevant project setup and imports.</small></div>`}`;
 const list=document.querySelector('.lesson-list');[list.scrollLeft,list.scrollTop]=listScroll;
 updateProgress();revealCurrent();
 const examples=isCourse?lesson.blocks.filter(b=>b.type==='code').map(b=>b.code):[lesson.code];
 $('main').querySelectorAll('[data-copy-code]').forEach(button=>button.onclick=async()=>{try {await navigator.clipboard.writeText(examples[Number(button.dataset.copyCode)]);notify('Kotlin example copied.');} catch {notify('Select the code and use your device’s Copy command.');}});
 if($('chapter-picker'))$('chapter-picker').onchange=()=>navigate(section,section.lessons.find(l=>l.id===$('chapter-picker').value));
 $('previous').onclick=()=>navigate(section,section.lessons[index-1]);
 $('mark').onclick=()=>setReviewed($('mark').getAttribute('aria-pressed')!=='true');
 $('next').onclick=()=>{if(index<section.lessons.length-1) navigate(section,section.lessons[index+1]);else{const s=sections[(sections.indexOf(section)+1)%sections.length];navigate(s,s.lessons[0]);}};
 $('main').querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>answer(Number(b.dataset.answer)));
 if(feedback[keyFor(section,lesson)]!==undefined) showAnswer(feedback[keyFor(section,lesson)]);
 if($('step-search')) setupVisualizer();
}
// Kotlin tokens in priority order. Names after a dot and `quoted names` match so that they are left plain;
// words that are also common identifiers only count as keywords where the grammar allows one.
const token=new RegExp([
 /\/\/[^\n]*|\/\*[\s\S]*?\*\//,
 /"""[\s\S]*?"""(?!")/,
 /"(?:\\.|\$\{(?:[^{}"\n]|\{[^{}\n]*\}|"(?:\\.|[^"\\\n])*")*\}|\$(?!\{)|[^"\\\n$])*"|"(?:\\.|[^"\\\n])*"/,
 /'(?:\\u[\da-fA-F]{4}|\\.|[^'\\\n])'/,
 /`[^`\n]+`|\.[A-Za-z_]\w*/,
 /\b(?:as|break|class|continue|do|else|false|for|fun|if|import|in|interface|is|null|object|package|return|super|suspend|this|throw|true|try|typealias|val|var|when|while)\b/,
 /\b(?:abstract|actual|annotation|companion|const|crossinline|data|enum|expect|external|final|infix|inline|inner|internal|lateinit|noinline|open|operator|out|override|private|protected|public|reified|sealed|tailrec|value|vararg)\b(?=[ \t]+(?!(?:in|is|as|to|until|downTo|step)\b)[\w@])/,
 /\bby\b(?=\s+\w)|\bcatch\b(?=\s*\()|\b(?:finally|init)\b(?=\s*\{)|\bconstructor\b(?=\s*\()|\bget\b(?=\(\)\s*[={])|\bset\b(?=\(\w+\)\s*[={])|\bwhere\b(?=\s+\w+\s*:)/
].map(r=>r.source).join('|'),'g');
function highlight(code) {
 const source=String(code);let html='',end=0;
 for(const match of source.matchAll(token)) {
  const text=match[0],cls=text[0]==='/'?'comment':/["']/.test(text[0])?'string':/[`.]/.test(text[0])?'':'keyword';
  html+=escape(source.slice(end,match.index))+(cls?`<span class="token-${cls}">${escape(text)}</span>`:escape(text));
  end=match.index+text.length;
 }
 return html+escape(source.slice(end));
}
function answer(i) { feedback[keyFor(section,lesson)]=i;showAnswer(i); }
function showAnswer(i) {
 const right=i===lesson.quiz.correct;
 const letter=$('main').querySelector(`[data-answer="${lesson.quiz.correct}"] > span`).textContent;
 $('quiz-feedback').textContent=`${right?'Correct.':`Not quite. The answer is ${letter}.`} ${lesson.quiz.explanation}`;
 $('quiz-feedback').className=`quiz-feedback ${right?'correct':'incorrect'}`;
 $('main').querySelectorAll('[data-answer]').forEach(b=>{const n=Number(b.dataset.answer);b.classList.toggle('selected',n===i);b.classList.toggle('correct',n===lesson.quiz.correct);b.classList.toggle('incorrect',n===i&&!right);b.setAttribute('aria-pressed',String(n===i));});
}
function visualizerMarkup() {return `<section class="practice-panel"><div class="eyebrow">ALGORITHM LAB</div><h3>Watch binary search narrow the field</h3><p>A sorted array. One comparison per step. O(log n) time, O(1) extra space.</p><div class="visualizer-controls"><label>Target <select id="search-target">${[3,7,12,18,24,31,42,56,99].map(n=>`<option value="${n}" ${n===31?'selected':''}>${n}</option>`).join('')}</select></label><button class="button" id="step-search">Step →</button><button class="text-button" id="reset-search">Restart</button></div><div id="array-bars" class="array-bars" role="list" aria-label="Sorted values"></div><p id="search-status" aria-live="polite"></p></section>`;}
function setupVisualizer() {
 const values=[3,7,12,18,24,31,42,56];let low=0,high=7,mid=-1,found=false,finished=false,steps=0;
 const state=i=>i===mid?(found?'found':'active'):i<low||i>high?'discarded':'';
 const stateText={found:'found',active:'just checked',discarded:'ruled out','':'still a candidate'};
 function draw(message) { $('array-bars').innerHTML=values.map((v,i)=>`<div class="array-bar ${state(i)}" role="listitem"><span>${v}</span><small><span class="sr-only">at index </span>${i}<span class="sr-only">, ${stateText[state(i)]}</span></small></div>`).join('');$('search-status').textContent=message;$('step-search').disabled=finished; }
 function reset(){low=0;high=7;mid=-1;found=false;finished=false;steps=0;draw('Choose a target, then step through the comparisons.');}
 $('step-search').onclick=()=>{if(finished)return;mid=Math.floor((low+high)/2);const target=Number($('search-target').value);steps++;let message=`Step ${steps}: index ${mid} holds ${values[mid]}. `;if(values[mid]===target){found=true;finished=true;message+=`Found ${target}!`;}else {if(values[mid]<target){low=mid+1;message+='Search the right half.';}else{high=mid-1;message+='Search the left half.';}if(low>high){finished=true;message+=' No candidates remain: target not found.';}}draw(message);};
 $('reset-search').onclick=reset;$('search-target').onchange=reset;reset();
}
let preference;try {preference=localStorage.getItem('aifg-theme')||'system';}catch{preference='system';}
if(!['system','light','dark'].includes(preference))preference='system';
$('theme').value=preference;
const media=matchMedia('(prefers-color-scheme: dark)');
function applyTheme(){document.documentElement.dataset.theme=preference==='system'?(media.matches?'dark':'light'):preference;}
$('theme').onchange=()=>{preference=$('theme').value;try{localStorage.setItem('aifg-theme',preference);}catch{notify('Theme will last for this visit.');}applyTheme();};
media.addEventListener('change',applyTheme);applyTheme();
$('reset-progress').onclick=()=>{if(confirm('Reset all reviewed lessons on this device?')){notify('Progress reset.');completed.clear();feedback={};writeCompleted();render();}};
function focusLesson() {
 const target=resourceRoute?$('chapter-resources'):document.querySelector('.lesson-heading');
 target.setAttribute('tabindex','-1');target.focus({preventScroll:true});
 const {top}=target.getBoundingClientRect();
 if(top<0||top>innerHeight/2)target.scrollIntoView({block:'start'});
}
document.querySelector('.skip-link').onclick=event=>{event.preventDefault();$('main').focus();};
// The browser ignores a link to the hash it is already on; still take the reader there.
document.addEventListener('click',event=>{
 const link=event.target.closest('a[href^="#"]');
 if(!link||link.hash!==location.hash||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 event.preventDefault();focusLesson();
});
// Built on first use: most visits never search.
let lessonIndex,shown;
const dialog=$('find-dialog'),mac=/mac|iphone|ipad/i.test(navigator.platform);
const marked=parts=>parts.map(part=>part.hit?`<mark>${escape(part.text)}</mark>`:escape(part.text)).join('');
function showResults() {
 const query=$('find-input').value.trim();
 if(query===shown)return;
 shown=query;
 const {total,partial,results}=window.LessonSearch.find(lessonIndex,query);
 const count=`${total} ${total===1?'lesson':'lessons'}`;
 $('find-status').textContent=!query?`Search ${lessonIndex.length} lessons, including their code examples.`
  :!total?`No lessons match “${query}”. Try fewer or shorter words.`
  :`${partial?`No lesson has all of those words. ${count} with some of them`:count}${total>results.length?` · showing the best ${results.length}`:''}`;
 $('find-results').innerHTML=results.map(r=>`<li><a class="find-result" href="${hashFor(r.section,r.lesson)}"><span class="find-title">${marked(r.title)}</span><span class="find-place">${escape(r.section.title)} · ${r.section.type==='course'?'Chapter':'Lesson'} ${r.number}${completed.has(keyFor(r.section,r.lesson))?' · ✓ Reviewed':''}</span><span class="find-snippet">${marked(r.snippet)}</span>${r.note?`<span class="find-note">${escape(r.note)}</span>`:''}</a></li>`).join('');
 $('find-results').scrollTop=0;
}
function openSearch() {
 lessonIndex||=window.LessonSearch.index(sections);
 readCompleted();shown=undefined;showResults();
 if(!dialog.open)dialog.showModal();
 $('find-input').focus();$('find-input').select();
}
$('find-key').textContent=mac?'⌘K':'Ctrl K';
$('find-open').onclick=openSearch;
$('find-close').onclick=()=>dialog.close();
$('find-input').oninput=showResults;
$('find-form').onsubmit=event=>{event.preventDefault();showResults();$('find-results').querySelector('a')?.click();};
// The dialog has no padding, so a click on the element itself is a click on the backdrop.
dialog.onclick=event=>{if(event.target===dialog)dialog.close();};
// Close before the link is followed, so that focus ends on the lesson. Opening a result in a new tab keeps the list.
$('find-results').onclick=event=>{if(event.target.closest('a')&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey)dialog.close();};
dialog.onkeydown=event=>{
 // In a search field the browser would spend the first Escape on clearing the text.
 if(event.key==='Escape'&&!event.isComposing){event.preventDefault();dialog.close();return;}
 const step={ArrowDown:1,ArrowUp:-1}[event.key];
 if(!step||event.isComposing||event.target===$('find-close'))return;
 const stops=[$('find-input'),...$('find-results').querySelectorAll('a')],next=stops[stops.indexOf(document.activeElement)+step];
 event.preventDefault();next?.focus();
};
document.addEventListener('keydown',event=>{
 if((event.metaKey||event.ctrlKey)&&!event.altKey&&!event.shiftKey&&event.key.toLowerCase()==='k'){event.preventDefault();openSearch();}
});
window.addEventListener('storage',event=>{if(event.key==='aifg-completed'||event.key===null){readCompleted();updateProgress();}});
window.addEventListener('pageshow',event=>{if(event.persisted){readCompleted();updateProgress();}});
let width=innerWidth;
window.addEventListener('resize',()=>{if(innerWidth!==width){width=innerWidth;revealCurrent();}});
window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close();route();focusLesson();});route();
// Optional agent access uses the same local reviewed state as the visible UI.
if(document.modelContext?.registerTool) {
 try { Promise.resolve(document.modelContext.registerTool({
  name:'set_current_lesson_reviewed',
  description:'Set whether the currently visible lesson has been reviewed on this device.',
  inputSchema:{type:'object',properties:{reviewed:{type:'boolean'}},required:['reviewed'],additionalProperties:false},
  annotations:{readOnlyHint:false,untrustedContentHint:false},
  execute(input){
   if(!input || typeof input.reviewed!=='boolean' || Object.keys(input).some(k=>k!=='reviewed')) throw new Error('Provide only a boolean reviewed value.');
   const key=keyFor(section,lesson);
   setReviewed(input.reviewed);
   return {lesson:key,reviewed:completed.has(key)};
  }
 })).catch(()=>{}); } catch {}
}
if('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
 // After load, so the offline download never competes with the page itself.
 window.addEventListener('load',async()=>{
  try {
   const registration=await navigator.serviceWorker.register('./sw.js');
   // A worker only becomes active once its cache is complete, and it keeps that cache while an update installs or fails.
   // So only a first install needs watching: it ends up active, or redundant if a download failed.
   if(!registration.active) await new Promise((resolve,reject)=>{
    const worker=registration.installing||registration.waiting;
    const check=()=>{if(worker.state==='activating'||worker.state==='activated')resolve();else if(worker.state==='redundant')reject(new Error('Install failed'));};
    worker.addEventListener('statechange',check);check();
   });
   $('offline-status').textContent='✓ Ready for offline study';
  } catch {$('offline-status').textContent='Offline cache unavailable · local files still work';}
 });
}
})();
