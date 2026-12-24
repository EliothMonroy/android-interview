import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const html=await readFile('index.html','utf8');
const context={};context.window=context;vm.createContext(context);
for(const [,file] of html.matchAll(/<script[^>]+src="(content-[^"?]+)/g))vm.runInContext(await readFile(file,'utf8'),context);
const primers=['kotlin','structures','algorithms'].map(id=>context.PRIMERS.find(section=>section.id===id));
const normalize=text=>text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();

// The interview answer is revealed directly above the quiz, so repeating its question gives the quiz away.
test('Kotlin, structures and algorithms quizzes do not repeat the interview question',()=>{
 for(const {lessons} of primers)for(const lesson of lessons)assert.notEqual(normalize(lesson.quiz.question),normalize(lesson.question),lesson.id);
});

// Options can be displayed in any order, so text must not depend on where one sits.
test('Kotlin, structures and algorithms quizzes have distinct options and no positional references',()=>{
 for(const {lessons} of primers)for(const {id,quiz} of lessons){
  assert.ok(Number.isInteger(quiz.correct)&&quiz.options[quiz.correct],id);
  assert.equal(new Set(quiz.options.map(option=>option.trim())).size,quiz.options.length,id);
  for(const text of [quiz.explanation,...quiz.options])assert.doesNotMatch(text,/\b(?:option|answer|choice) [a-d1-4]\b|\b(?:first|second|third|last) (?:option|answer|choice)\b|\b(?:all|none|both) of the (?:above|below)\b/i,id);
 }
});
