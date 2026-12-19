import {readFile,writeFile,readdir,mkdir,copyFile,cp} from 'node:fs/promises';
const names=(await readdir('.',{withFileTypes:true})).filter(x=>x.isFile()&&/\.(?:html|js|css|png|webp|jpg|svg)$/.test(x.name));
const assets={};
for(const {name} of names)assets['/'+name]=await readFile(name,/\.(?:png|webp|jpg)$/.test(name)?'base64':'utf8');
const albums=JSON.parse(await readFile('demo-albums.json','utf8'));
const activities=JSON.parse(await readFile('demo-events.json','utf8'));
await mkdir(".output",{recursive:true});
const worker=(await readFile('worker-source.mjs','utf8')).replace(/^import[^\n]+\n/,'');
await writeFile('.output/index.mjs','const assets='+JSON.stringify(assets)+';\nconst defaults='+JSON.stringify({albums,activities})+';\n'+worker);
