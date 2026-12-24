import { mkdir, copyFile, readFile, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import vm from 'node:vm';
// The service worker's ASSETS is the one list of shipped files, so packaging and offline use cannot drift apart.
const assets=vm.runInNewContext(`${await readFile('sw.js','utf8')};ASSETS`,{self:{addEventListener(){}}});
const files=['sw.js',...Array.from(assets,asset=>asset==='./'?'index.html':asset.slice(2).split('?')[0])];
await rm('dist',{recursive:true,force:true});
await Promise.all(files.map(async file=>{const target=`dist/${file}`;await mkdir(dirname(target),{recursive:true});await copyFile(file,target);}));
console.log(`Built ${files.length} self-contained static assets in dist/`);
