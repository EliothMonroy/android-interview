import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const html=await readFile('index.html','utf8');
const context={};context.window=context;vm.createContext(context);
for(const [,file] of html.matchAll(/<script[^>]+src="(content-[^"?]+)/g))vm.runInContext(await readFile(file,'utf8'),context);
const normalize=text=>text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();

test('Android and design quizzes do not repeat the interview question answered above them',()=>{
 for(const id of ['android','design'])for(const lesson of context.PRIMERS.find(s=>s.id===id).lessons){
  assert.notEqual(normalize(lesson.quiz.question),normalize(lesson.question),`${id}/${lesson.id}`);
  assert.equal(new Set(lesson.quiz.options.map(normalize)).size,lesson.quiz.options.length,`${id}/${lesson.id} has duplicate options`);
 }
});
