// Joins src/ into one self-contained file: dist/index.html. Run: node build.mjs (no packages needed)
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('src/'+p,import.meta.url),'utf8');
let html=read('index.html');
html=html.replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,p)=>'<style>\n'+read(p).replace(/url\(\.\.\/(assets\/[^)]+)\)/g,(_,f)=>'url(data:font/woff2;base64,'+readFileSync(new URL('src/'+f,import.meta.url)).toString('base64')+')')+'</style>');
html=html.replace(/<script src="([^"]+)"><\/script>/g,(_,p)=>'<script>\n'+read(p).replace(/<\/script/gi,'<\\/script')+'</script>');
const png=readFileSync(new URL('src/assets/evc-letterhead.png',import.meta.url)).toString('base64');
html=html.replace('src="assets/evc-letterhead.png"',()=>'src="data:image/png;base64,'+png+'"');
html=html.replace(/src="(assets\/objects\/[^"]+)"/g,(_,f)=>'src="data:image/webp;base64,'+readFileSync(new URL('src/'+f,import.meta.url)).toString('base64')+'"');
mkdirSync(new URL('dist/',import.meta.url),{recursive:true});
writeFileSync(new URL('dist/index.html',import.meta.url),html);
for(const f of ['manifest.webmanifest','sw.js','icon-180.png','icon-192.png','icon-512.png'])copyFileSync(new URL('src/'+f,import.meta.url),new URL('dist/'+f,import.meta.url));
console.log('dist/index.html',(html.length/1024).toFixed(0)+' KB');
