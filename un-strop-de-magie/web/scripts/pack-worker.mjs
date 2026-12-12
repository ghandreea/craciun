import {readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import {join,extname} from 'node:path';
const root=new URL('../',import.meta.url);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const files={};
async function walk(dir,base=''){for(const entry of await readdir(dir,{withFileTypes:true})){const relative=join(base,entry.name);if(entry.isDirectory())await walk(join(dir,entry.name),relative);else{const body=await readFile(join(dir,entry.name));files['/'+relative.replaceAll('\\','/')]={type:types[extname(entry.name)]||'application/octet-stream',body:body.toString('base64')};}}}
await walk(new URL('app/',root).pathname);
const handler=await readFile(new URL('worker/handler.js',root),'utf8');
const backend=await readFile(new URL('worker/family.js',root),'utf8');
await mkdir(new URL('worker/',root),{recursive:true});
await writeFile(new URL('worker/index.js',root),handler.replace('__STATIC_FILES__',JSON.stringify(files)).replace('__FAMILY_BACKEND__',backend));
console.log(`Embedded ${Object.keys(files).length} frontend files in the Worker.`);
