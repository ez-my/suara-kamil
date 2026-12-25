import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const names=(await readdir('.',{withFileTypes:true})).filter(x=>x.isFile()&&x.name!=='demo-data.js'&&/\.(?:html|js|css|png|webp|jpg|svg)$/.test(x.name)).map(x=>x.name).sort();
const assets={};
for(const name of names)assets['/'+name]=await readFile(name,/\.(?:png|webp|jpg)$/.test(name)?'base64':'utf8');
/* Versioned addresses stop a browser from mixing new pages with cached old scripts or styles. */
const version=createHash('sha256').update(JSON.stringify(assets)).digest('hex').slice(0,10);
for(const path of Object.keys(assets))if(path.endsWith('.html'))assets[path]=assets[path].replace(/(?:href|src)="[^":]+\.(?:css|js)(?=")/g,m=>m+'?v='+version);
const demo=await readFile('demo-data.js','utf8');
const {albums,activities}=JSON.parse(demo.slice(demo.indexOf('{'),demo.lastIndexOf('}')+1));
await mkdir('.output',{recursive:true});
const worker=(await readFile('worker-source.mjs','utf8')).replace(/^import[^\n]+\n/,'');
await writeFile('.output/index.mjs','const assets='+JSON.stringify(assets)+';\nconst defaults='+JSON.stringify({albums,activities})+';\n'+worker);
