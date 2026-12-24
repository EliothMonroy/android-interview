import test from 'node:test';
import assert from 'node:assert/strict';
import { access, cp, mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const html=await readFile('index.html','utf8'),worker=await readFile('sw.js','utf8');
const manifest=JSON.parse(await readFile('manifest.webmanifest','utf8'));
const scripts=await Promise.all([...html.matchAll(/<script[^>]+src="([^"?]+)/g)].map(match=>readFile(match[1],'utf8')));
const SITE='https://guide.test/app/',PDF='docs/study-guides/kotlin-coroutines-study-guide.pdf';
const fileOf=asset=>asset==='./'?'index.html':asset.slice(2).split('?')[0];

// Runs sw.js against a small in-memory Cache Storage. `respond(url,request)` plays the network.
function startWorker(respond) {
 const handlers={},stores=new Map(),requests=[],timers=[];
 class Request {constructor(url,init={}){this.url=new URL(url,SITE).href;this.method='GET';this.mode='cors';Object.assign(this,init);}}
 const key=r=>new URL(typeof r==='string'?r:r.url,SITE).href;
 const network=async request=>{requests.push(request);return respond(key(request),request);};
 const open=async name=>{
  if(!stores.has(name))stores.set(name,new Map());
  const store=stores.get(name);
  return {match:async r=>store.get(key(r))?.clone(),addAll:async list=>{
   const responses=await Promise.all(list.map(network));
   if(responses.some(r=>!r.ok))throw new TypeError('Request failed');
   list.forEach((r,i)=>store.set(key(r),responses[i]));
  }};
 };
 const context=vm.createContext({Request,URL,fetch:network,setTimeout:(run,ms,value)=>timers.push({ms,fire:()=>run(value)}),
  caches:{open,keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name),match:async(r,{cacheName})=>stores.get(cacheName)?.get(key(r))?.clone()},
  self:{location:new URL('sw.js',SITE),registration:{scope:SITE},skipWaiting:async()=>{},clients:{claim:async()=>{}},addEventListener:(type,handler)=>handlers[type]=handler}});
 const {VERSION,CACHE,ASSETS}=vm.runInContext(`${worker};({VERSION,CACHE,ASSETS})`,context);
 const lifecycle=async type=>{let done;handlers[type]({waitUntil:promise=>done=promise});await done;};
 return {VERSION,CACHE,ASSETS:Array.from(ASSETS),stores,requests,timers,install:()=>lifecycle('install'),activate:()=>lifecycle('activate'),
  // Resolves to undefined when the worker leaves the request to the browser.
  get(path,mode='navigate'){let reply;handlers.fetch({request:new Request(path,{mode}),respondWith:promise=>reply=promise});return reply;}};
}
const online=async url=>new Response(url===SITE?html:`network ${url}`);
async function installed() {
 let respond=online;
 const w=startWorker((...args)=>respond(...args));
 await w.install();await w.activate();w.requests.length=0;
 return Object.assign(w,{network(next){respond=next;}});
}
const {VERSION,CACHE,ASSETS}=startWorker(online);

test('index.html and the worker use the same version for every versioned asset',()=>{
 const versions=[...html.matchAll(/\?v=(\d+)/g)].map(match=>Number(match[1]));
 assert.ok(versions.length);assert.deepEqual([...new Set(versions)],[VERSION],'run `npm run bump`');
 assert.equal(CACHE,`android-field-guide-v${VERSION}`);
});
test('the page, worker, manifest and repository agree on the shipped files',async()=>{
 const local=[...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)].map(match=>`./${match[1]}`);
 const icons=manifest.icons.map(icon=>`./${icon.src}`);
 assert.equal(new Set(ASSETS).size,ASSETS.length);
 assert.deepEqual([...new Set(['./',`./${PDF}`,...local,...icons])].sort(),[...ASSETS].sort());
 const sources=(await readdir('.')).filter(file=>/\.(?:js|css|svg|webmanifest)$/.test(file)&&file!=='sw.js');
 const shippedIcons=(await readdir('icons')).filter(file=>!file.startsWith('.')).map(file=>`icons/${file}`);
 for(const file of [...sources,...shippedIcons])assert.ok(ASSETS.map(fileOf).includes(file),`${file} is not cached by sw.js`);
});
test('build output is exactly the shipped files, without leftovers',async()=>{
 const root=await mkdtemp(join(tmpdir(),'guide-build-'));
 try {
  for(const file of ['sw.js',...ASSETS.map(fileOf)])await cp(file,join(root,file));
  await mkdir(join(root,'dist/old'),{recursive:true});await writeFile(join(root,'dist/old/removed.js'),'stale');
  execFileSync(process.execPath,[resolve('scripts/build.mjs')],{cwd:root});
  const built=(await readdir(join(root,'dist'),{recursive:true,withFileTypes:true})).filter(e=>e.isFile()).map(e=>join(e.parentPath,e.name).slice(join(root,'dist/').length));
  assert.deepEqual(built.sort(),['sw.js',...ASSETS.map(fileOf)].sort());
 } finally {await rm(root,{recursive:true});}
});
test('npm run bump raises the version in both files and nothing else',async()=>{
 const root=await mkdtemp(join(tmpdir(),'guide-bump-'));
 try {
  for(const file of ['sw.js','index.html'])await cp(file,join(root,file));
  execFileSync(process.execPath,[resolve('scripts/bump.mjs')],{cwd:root});
  const next=VERSION+1;
  assert.equal(await readFile(join(root,'sw.js'),'utf8'),worker.replace(`VERSION = ${VERSION};`,`VERSION = ${next};`));
  assert.equal(await readFile(join(root,'index.html'),'utf8'),html.replaceAll(`?v=${VERSION}`,`?v=${next}`));
 } finally {await rm(root,{recursive:true});}
});
test('install bypasses the HTTP cache and activation removes only older guide caches',async()=>{
 const w=startWorker(online);
 w.stores.set('android-field-guide-v1',new Map());w.stores.set('unrelated',new Map());
 await w.install();
 assert.equal(w.requests.length,w.ASSETS.length);
 for(const request of w.requests)assert.equal(request.cache,'reload',request.url);
 await w.activate();assert.deepEqual([...w.stores.keys()].sort(),[CACHE,'unrelated'].sort());
});
test('install fails when a file is missing or the page belongs to another version',async()=>{
 await assert.rejects(startWorker(async url=>url.includes('course.js')?new Response('',{status:404}):online(url)).install());
 const oldPage=html.replaceAll(`?v=${VERSION}`,`?v=${VERSION-1}`);
 await assert.rejects(startWorker(async url=>url===SITE?new Response(oldPage):online(url)).install(),/does not match/);
});
test('opening the guide prefers the network and falls back when it fails, errors or stalls',async()=>{
 const w=await installed();
 for(const path of ['./','./index.html','./?from=home#android/compose']){
  w.network(async()=>new Response('newer page'));assert.equal(await (await w.get(path)).text(),'newer page');
  w.network(async()=>{throw new TypeError('offline');});assert.equal(await (await w.get(path)).text(),html,path);
  for(const status of [429,500,503]){w.network(async()=>new Response('server error',{status}));assert.equal(await (await w.get(path)).text(),html);}
  // Sign-in and removal responses are deliberate answers, not outages.
  for(const status of [401,404]){w.network(async()=>new Response('answer',{status}));assert.equal((await w.get(path)).status,status);}
 }
 w.network(()=>new Promise(()=>{}));w.timers.length=0;
 const stalled=w.get('./');await new Promise(setImmediate);
 assert.equal(w.timers.length,1);assert.ok(w.timers[0].ms>=1000&&w.timers[0].ms<=5000);
 w.timers[0].fire();
 const shown=await Promise.race([stalled,new Promise(setImmediate)]);assert.ok(shown,'a stalled network must not block the guide');assert.equal(await shown.text(),html);
 assert.equal(await w.stores.get(CACHE).get(SITE).clone().text(),html,'network answers must never replace the installed page');
});
test('without a saved page the network answer is shown unchanged',async()=>{
 const w=startWorker(async()=>new Response('down',{status:503}));
 assert.equal((await w.get('./')).status,503);
});
test('other pages are left to the browser, while the PDF and assets come from the cache',async()=>{
 const w=await installed();w.network(async()=>{throw new TypeError('offline');});
 for(const path of ['nope','docs/study-guides/coroutines-web-migration.html','docs/','index.html/extra','README.md'])assert.equal(w.get(path),undefined,path);
 assert.equal(w.get('https://kotlinlang.org/'),undefined);
 for(const path of [PDF,`${PDF}#page=3`])assert.equal(await (await w.get(path)).text(),`network ${SITE}${PDF}`);
 for(const asset of w.ASSETS)assert.ok(await w.get(asset,'no-cors'),asset);
 assert.equal(w.get('app.js?v=1','no-cors'),undefined);
});

// Runs the real app with a fake registration and returns the visible offline status.
async function offlineStatus({active=null,ending,rejects}={}) {
 const dom=new JSDOM(html,{url:SITE,runScripts:'outside-only'}),w=dom.window;let calls=0;
 w.matchMedia=()=>({matches:false,addEventListener(){}});
 const installing=Object.assign(new w.EventTarget(),{state:'installing'});
 Object.defineProperty(w.navigator,'serviceWorker',{value:{register:async()=>{calls++;if(rejects)throw new Error('blocked');return {active,installing,waiting:null};}}});
 const text=()=>w.document.getElementById('offline-status').textContent,settle=()=>new Promise(setImmediate);
 try {
  for(const script of scripts)w.eval(script);
  await null;assert.equal(calls,0,'registration must wait for load');await new Promise(done=>w.addEventListener('load',done));
  await settle();assert.equal(calls,1);
  const during=text();
  if(ending){installing.state=ending;installing.dispatchEvent(new w.Event('statechange'));await settle();}
  return {during,after:text()};
 } finally {w.close();}
}
test('the offline status is only "ready" once a complete cache exists',async()=>{
 const ready=/Ready for offline study/,failed=/Offline cache unavailable/;
 let status=await offlineStatus({ending:'activated'});assert.doesNotMatch(status.during,ready);assert.match(status.after,ready);
 status=await offlineStatus({ending:'redundant'});assert.doesNotMatch(status.during,ready);assert.match(status.after,failed);
 status=await offlineStatus({active:{},ending:'redundant'});assert.match(status.after,ready,'a failed update keeps the working version');
 status=await offlineStatus({rejects:true});assert.match(status.after,failed);
});
test('the saved or system theme and browser bar colour are set before the app starts',async()=>{
 for(const [saved,systemDark,expected] of [[null,false,'light'],[null,true,'dark'],['system',true,'dark'],['light',true,'light'],['dark',false,'dark'],['bogus',true,'dark'],['blocked',true,'dark']]){
  const dom=new JSDOM(html,{url:SITE,runScripts:'dangerously',beforeParse(w){
   w.matchMedia=()=>({matches:systemDark,addEventListener(){}});
   if(saved==='blocked')Object.defineProperty(w,'localStorage',{get(){throw new Error('blocked');}});
   else if(saved)w.localStorage.setItem('aifg-theme',saved);
  }});
  const root=dom.window.document.documentElement,bar=dom.window.document.querySelector('meta[name="theme-color"]');
  const label=`${saved}, system ${systemDark?'dark':'light'}`,first=bar.content;
  assert.equal(root.dataset.theme,expected,label);
  root.dataset.theme=expected==='dark'?'light':'dark';await new Promise(setImmediate);
  assert.notEqual(bar.content,first,'the bar follows a later appearance change');
  dom.window.close();
 }
});
test('manifest and social images exist with the declared size',async()=>{
 const size=async file=>{const png=await readFile(file);assert.equal(png.toString('latin1',1,4),'PNG',file);return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;};
 for(const icon of manifest.icons.filter(icon=>icon.type==='image/png'))assert.equal(await size(icon.src),icon.sizes);
 assert.equal(await size('icons/apple-touch-icon.png'),'180x180');
 assert.ok(manifest.icons.some(icon=>icon.purpose==='maskable'));
 assert.doesNotMatch(await readFile('icon.svg','utf8'),/<text/,'the icon must not depend on installed fonts');
 const live='https://eliothmonroy.github.io/android-interview/',image=html.match(/property="og:image" content="([^"]+)"/)[1];
 assert.ok(image.startsWith(live));await access(image.slice(live.length));
 assert.equal(manifest.id,new URL(live).pathname);
});
