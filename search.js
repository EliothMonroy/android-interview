/* Dependency-free search over the lesson text that is already on the page. */
(() => {
'use strict';
const WEIGHT={title:40,summary:12,prompt:8,text:4,section:2},SNIPPET=150;
// Words that carry no meaning in a question such as "how does a coroutine work".
const FILLER=new Set('a an and are be can do does for how i in is it of on or the to vs what when which why with work works'.split(' '));
// Interview shorthand that the lessons spell out.
const SPELLED_OUT={di:'dependency injection',vm:'viewmodel',gc:'garbage collection',db:'database'};
// Keeps the length, so a position in the folded text is also a position in the original.
const fold=text=>text.replace(/[A-Z]+|[^\x00-\x7f]/g,c=>{const f=c.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[‘’]/,"'").replace(/[“”]/,'"');return f.length===c.length?f:c;});
const plain=runs=>runs.map(run=>run.text).join('');
const field=(kind,text,hidden='')=>{const clean=text.replace(/\s+/g,' ').trim();return {kind,text:clean,folded:fold(clean),hidden};};
// Answers stay hidden in a lesson until the reader opens them, so results must not quote them.
function blockFields(block) {
 switch(block.type) {
  case 'heading':return [field('prompt',block.text)];
  case 'code':return [field('text',block.code)];
  case 'note':return [field('prompt',block.title),field('text',plain(block.runs))];
  case 'checkpoint':return [field('prompt',block.prompt),field('text',plain(block.runs),'a checkpoint answer')];
  case 'table':return [field('text',[block.headers,...block.rows].map(row=>row.join(' · ')).join(' · '))];
  default:return [field('text',plain(block.runs))];
 }
}
function index(sections) {
 return sections.flatMap(section=>section.lessons.map((lesson,i)=>({section,lesson,number:i+1,fields:[
  field('title',lesson.title),field('summary',lesson.summary),
  ...(lesson.blocks?lesson.blocks.flatMap(blockFields)
   :[field('text',lesson.useCase),field('text',lesson.pitfall),field('prompt',lesson.question),field('text',lesson.code),field('text',lesson.answer,'the interview answer')]),
  field('section',`${section.title} ${lesson.group||''}`,'the section name')
 ]})));
}
// Each term is a list of accepted spellings: the word itself and its full form, or its simple singular or plural.
function parse(query) {
 const words=fold(query).replace(/([a-z0-9])-(?=[a-z0-9])/g,'$1 ').split(/\s+/)
  .map(word=>word.replace(/^["'(]+(?=[a-z0-9])/,'').replace(/([a-z0-9)])["'?!,;:.]+$/,'$1')).filter(Boolean);
 const useful=words.filter(word=>!FILLER.has(word));
 return [...new Set(useful.length?useful:words)].map(word=>
  Object.hasOwn(SPELLED_OUT,word)?[word,SPELLED_OUT[word]]
  :/[a-z]{2}ies$/.test(word)?[word,`${word.slice(0,-3)}y`]
  :/[a-z]{2}[^aeiou\W]y$/.test(word)?[word,`${word.slice(0,-1)}ies`]
  :/[a-z]{2}[^s\W]s$/.test(word)?[word,word.slice(0,-1)]:[word]);
}
const wordChar=/[a-z0-9]/;
// 3: whole word, 2: start of a word or of a camelCase part, 1: inside a word, 0: not worth showing.
function quality({text,folded},at,word) {
 const end=at+word.length,hump=i=>/[a-z0-9]/.test(text[i-1]||'')&&/[A-Z]/.test(text[i]||'');
 const starts=!wordChar.test(word[0])||!wordChar.test(folded[at-1]||'')||hump(at);
 const ends=!wordChar.test(word.at(-1))||!wordChar.test(folded[end]||'')||hump(end);
 return starts?(ends?3:2):word.length>4?1:0;
}
function hits(target,term) {
 const found=[];
 for(const word of term)for(let at=target.folded.indexOf(word);at>=0;at=target.folded.indexOf(word,at+1)) {
  const q=quality(target,at,word);if(q)found.push({at,end:at+word.length,q});
 }
 return found;
}
function score(entry,terms,phrase,needAll) {
 let total=0;
 for(const term of terms) {
  let best=0,count=0;
  for(const f of entry.fields){const found=hits(f,term);count+=found.length;for(const {q} of found)best=Math.max(best,WEIGHT[f.kind]*q);}
  if(count)total+=best+Math.min(count,10);else if(needAll)return 0;
 }
 if(phrase.includes(' '))total+=Math.max(0,...entry.fields.map(f=>f.folded.includes(phrase)?(f.kind==='title'?100:20):0));
 return total+(entry.fields[0].folded===phrase?100:0);
}
// Splits text into parts so that the page can mark the matches without ever handling raw HTML.
function parts(target,terms,from=0,to=target.text.length) {
 const result=[];let end=from;
 for(const hit of terms.flatMap(term=>hits(target,term)).sort((a,b)=>a.at-b.at||b.end-a.end)) {
  if(hit.at<end||hit.end>to)continue;
  if(hit.at>end)result.push({text:target.text.slice(end,hit.at)});
  result.push({text:target.text.slice(hit.at,hit.end),hit:true});end=hit.end;
 }
 if(end<to)result.push({text:target.text.slice(end,to)});
 return result;
}
function snippet(entry,terms) {
 const matched=f=>terms.filter(term=>hits(f,term).length).length;
 const [title,summary]=entry.fields,visible=entry.fields.filter(f=>f!==title&&!f.hidden);
 const best=visible.reduce((a,b)=>matched(b)>matched(a)?b:a),target=matched(best)?best:summary;
 const holders=terms.map(term=>entry.fields.filter(f=>hits(f,term).length)).find(found=>found.length&&found.every(f=>f.hidden));
 const first=terms.flatMap(term=>hits(target,term)).sort((a,b)=>a.at-b.at)[0]||{at:0,end:0};
 let from=0,to=target.text.length;
 if(to>SNIPPET) {
  if(first.at>SNIPPET/2)from=target.text.lastIndexOf(' ',Math.min(first.at-40,to-SNIPPET))+1;
  if(from+SNIPPET<to)to=Math.max(target.text.lastIndexOf(' ',from+SNIPPET),first.end);
 }
 const shown=parts(target,terms,from,to);
 if(from)shown.unshift({text:'… '});if(to<target.text.length)shown.push({text:' …'});
 return {snippet:shown,note:holders?`Also matches ${holders[0].hidden}`:''};
}
function find(entries,query,limit=30) {
 const terms=parse(query),phrase=fold(query).replace(/\s+/g,' ').trim();
 if(!terms.length)return {total:0,partial:false,results:[]};
 const rank=needAll=>entries.map(entry=>({entry,score:score(entry,terms,phrase,needAll)})).filter(match=>match.score).sort((a,b)=>b.score-a.score);
 let ranked=rank(true);
 // Rather than nothing, offer the lessons that have some of the words.
 const partial=!ranked.length&&terms.length>1;
 if(partial)ranked=rank(false);
 return {partial:partial&&ranked.length>0,total:ranked.length,results:ranked.slice(0,limit).map(({entry})=>({section:entry.section,lesson:entry.lesson,number:entry.number,title:parts(entry.fields[0],terms),...snippet(entry,terms)}))};
}
window.LessonSearch={index,find};
})();
