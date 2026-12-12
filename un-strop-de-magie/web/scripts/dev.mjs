import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['scripts/pack-worker.mjs'],{stdio:'inherit'});
const source=await readFile(new URL('../worker/index.js',import.meta.url),'utf8');
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
let fixture=null;try{if((await readFile('.sites-runtime/qa-enabled','utf8')).trim()==='on')fixture=await(await import('./qa-fixture.mjs')).makeFixture();}catch(error){if(error.code!=='ENOENT')throw error;}
const portIndex=process.argv.indexOf('--port'),hostIndex=process.argv.indexOf('--host');
const port=Number(portIndex>=0?process.argv[portIndex+1]:process.env.PORT||4173),host=hostIndex>=0?process.argv[hostIndex+1]:'127.0.0.1';
createServer(async(req,res)=>{try{
  const url=new URL(`http://${req.headers.host}${req.url}`);
  if(fixture&&url.pathname.startsWith('/__qa__/')){const role=url.pathname.slice('/__qa__/'.length);if(role==='anon'||fixture.users[role]){res.writeHead(302,{Location:'/', 'Set-Cookie':`MAGIE_QA_ROLE=${role}; Path=/; HttpOnly; SameSite=Lax`});res.end();return;}}
  let body;if(!['GET','HEAD'].includes(req.method)){const chunks=[];for await(const chunk of req)chunks.push(chunk);body=Buffer.concat(chunks);}
  const headers=new Headers();for(const [key,value]of Object.entries(req.headers))if(value&&!key.startsWith('oai-authenticated-'))headers.set(key,Array.isArray(value)?value.join(','):value);
  if(fixture){const role=(req.headers.cookie||'').match(/(?:^|;\s*)MAGIE_QA_ROLE=(owner|new|other)/)?.[1],user=fixture.users[role];if(user){headers.set('oai-authenticated-user-id',user.id);headers.set('oai-authenticated-user-email',user.email);}}
  const response=await worker.fetch(new Request(url,{method:req.method,headers,body}),fixture?.env||{},{});
  let bytes=Buffer.from(await response.arrayBuffer());
  if(fixture&&response.headers.get('Content-Type')?.includes('text/html')){const banner='<div id="qa-test-banner" style="position:fixed;bottom:0;left:0;right:0;z-index:2000;padding:8px;background:#ffe8b5;color:#3b321d;font:13px system-ui;text-align:center">Verificare locală · date de test: <a href="/__qa__/anon">Neconectat</a> · <a href="/__qa__/owner">Organizator</a> · <a href="/__qa__/new">Utilizator nou</a> · <a href="/__qa__/other">Alt utilizator</a></div>';bytes=Buffer.from(bytes.toString().replace('</body>',banner+'</body>'));}
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(bytes);
}catch(error){console.error(error);res.writeHead(500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Nu am putut prelua datele.'}));}}).listen(port,host,()=>console.log(`Family wishlist preview on ${port}${fixture?' (local test fixtures)':''}`));
