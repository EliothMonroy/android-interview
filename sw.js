// `npm run bump` raises VERSION together with the ?v= URLs in index.html.
const VERSION = 13;
const CACHE = `android-field-guide-v${VERSION}`;
const NAVIGATION_TIMEOUT_MS = 3000;
const SHELL = './';
const STUDY_GUIDE = './docs/study-guides/kotlin-coroutines-study-guide.pdf';
// Everything the site ships except this worker. scripts/build.mjs packages the same list.
const ASSETS = [
 SHELL,
 ...['styles.css','app.js','course.js','search.js','content-coroutines.js','content-android-architecture.js','content-kotlin.js','content-android.js','content-design-extra.js','content-interview-extra.js','content-kotlin-review.js','content-android-review.js','content-design-review.js'].map(file=>`./${file}?v=${VERSION}`),
 './icon.svg','./icons/apple-touch-icon.png','./icons/icon-192.png','./icons/icon-512.png','./icons/icon-maskable-512.png',
 './manifest.webmanifest',
 STUDY_GUIDE
];
const inScope=path=>new URL(path,self.registration.scope);
const cached=path=>caches.match(path,{cacheName:CACHE});

async function install() {
 const cache=await caches.open(CACHE);
 // 'reload' skips the HTTP cache, which may still hold files from the previous release.
 await cache.addAll(ASSETS.map(asset=>new Request(asset,{cache:'reload'})));
 // A CDN can also return an old page. Fail (the browser retries later) rather than keep a page whose scripts are not cached.
 const page=await (await cache.match(SHELL)).text();
 if(!page.includes(`app.js?v=${VERSION}"`))throw new Error(`index.html does not match version ${VERSION}`);
 await self.skipWaiting();
}
async function activate() {
 const old=(await caches.keys()).filter(key=>key.startsWith('android-field-guide-')&&key!==CACHE);
 await Promise.all(old.map(key=>caches.delete(key)));
 await self.clients.claim();
}
// Network first, but a server that is failing or too slow must not block a guide that is already on the device.
async function openGuide(request) {
 const saved=await cached(SHELL);
 if(!saved)return fetch(request);
 const online=fetch(request).then(response=>response.status>=500||response.status===429?saved:response,()=>saved);
 const timeout=new Promise(resolve=>setTimeout(resolve,NAVIGATION_TIMEOUT_MS,saved));
 return Promise.race([online,timeout]);
}

self.addEventListener('install',event=>event.waitUntil(install()));
self.addEventListener('activate',event=>event.waitUntil(activate()));
self.addEventListener('fetch',event=>{
 const {request}=event,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin)return;
 const cacheFirst=path=>event.respondWith(cached(path).then(saved=>saved||fetch(request)));
 if(url.pathname===inScope(STUDY_GUIDE).pathname)cacheFirst(STUDY_GUIDE);
 else if(request.mode==='navigate') {
  // Any other address in scope is a real page or a real 404, so the browser handles it.
  if([SHELL,'./index.html'].some(path=>inScope(path).pathname===url.pathname))event.respondWith(openGuide(request));
 } else if(ASSETS.some(asset=>inScope(asset).href===url.href))cacheFirst(request);
});
