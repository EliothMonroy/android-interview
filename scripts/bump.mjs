import { readFile, writeFile } from 'node:fs/promises';
const worker=await readFile('sw.js','utf8'),page=await readFile('index.html','utf8');
const current=/const VERSION = (\d+);/;
const version=Number(worker.match(current)[1])+1;
await writeFile('sw.js',worker.replace(current,`const VERSION = ${version};`));
await writeFile('index.html',page.replace(/\?v=\d+/g,`?v=${version}`));
console.log(`Now at version ${version}`);
