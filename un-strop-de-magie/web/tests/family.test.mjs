import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeDB} from './helpers/local-d1.mjs';
import {readFile,readdir} from 'node:fs/promises';
import {familyAPI} from '../worker/family.js';
const origin='https://family.example';
const owner={id:'owner-account',email:'owner@example.com'};
const alex={id:'alex-account',email:'alex@example.com'};
const timea={id:'timea-account',email:'timea@example.com'};
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';
let schema='';for(const name of (await readdir(new URL('../drizzle/',import.meta.url))).filter(x=>x.endsWith('.sql')).sort())schema+=await readFile(new URL('../drizzle/'+name,import.meta.url),'utf8')+'\n';
async function fixture({legacy=false,empty=false}={}){
  const DB=makeDB(schema),objects=new Map(),selected={};
  const env={DB,OWNER_EMAIL:owner.email,APP_ORIGIN:origin,INVITE_SIGNING_KEY:'test-only-signing-key-with-at-least-32-characters',FAMILY_INVITES_ENABLED:'true',BUCKET:{async put(k,b,m){objects.set(k,{body:b,httpMetadata:m.httpMetadata})},async get(k){return objects.get(k)}}};
  async function call(path,who=owner,body,extra={}){
    const headers=new Headers(body===undefined?{}:{Origin:origin,'Content-Type':'application/json','X-Magie-Client':'family-v1'});
    if(who){headers.set('oai-authenticated-user-id',who.id);headers.set('oai-authenticated-user-email',who.email);if(selected[who.id])headers.set('X-Magie-Family',selected[who.id]);}
    for(const [k,v]of Object.entries(extra))headers.set(k,v);
    const response=await familyAPI(new Request(origin+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)}),env);
    if(!response)return {status:200,data:null};
    const data=(response.headers.get('Content-Type')||'').includes('json')?await response.json():await response.arrayBuffer();return {status:response.status,data,headers:response.headers};
  }
  async function profile(who,name){const r=await call('/api/account/profile',who,{name});assert.equal(r.status,200,JSON.stringify(r.data));}
  async function create(who,name){const result=await call('/api/families/create',who,{name});assert.equal(result.status,200,JSON.stringify(result));selected[who.id]=result.data.familyId;return result.data.familyId;}
  async function state(who=owner){const r=await call('/api/family',who);assert.equal(r.status,200,JSON.stringify(r));return r.data;}
  async function action(who,action,fields={}){const data=await state(who);return call('/api/family/action',who,{revision:data.revision,action,...fields});}
  async function invite(email,id=crypto.randomUUID(),delivery='manual'){const result=await call('/api/invitations/create',owner,{email,requestId:id,delivery});assert.equal(result.status,200,JSON.stringify(result));if(!result.data.url)return result.data;const parts=new URL(result.data.url).hash.slice(1).split('/');return {...result.data,id:parts[1],token:parts[2]};}
  async function join(who,name=who.id){await profile(who,name);const i=await invite(who.email);const r=await call('/api/invitations/accept',who,{id:i.id,token:i.token});assert.equal(r.status,200,JSON.stringify(r));selected[who.id]=r.data.familyId;return {invitation:i,memberId:(await state(who)).current};}
  if(legacy){
    const document={members:[{id:'owner',name:'Original owner',fullName:'Original Owner',color:0},{id:'old-list',name:'Alex',fullName:'Alex',color:1},{id:'old-alex',name:'Old member',fullName:'Old Member',color:2}],gifts:[{id:'legacy-gift',owner:'old-list',title:'Saved gift',url:'https://shop.example/gift',price:50,note:'Keep this note',created:123,archived:false}],reservations:[],santaExchanges:[]};
    DB.sqlite.prepare('INSERT INTO families (id, owner_user_id, state_json, revision, created_at) VALUES (?, ?, ?, 7, 10)').run('family',owner.id,JSON.stringify(document));
    DB.sqlite.prepare('INSERT INTO family_accounts (user_id, family_id, member_id, email, role, joined_at) VALUES (?, ?, ?, ?, ?, 10)').run(owner.id,'family','owner',owner.email,'owner');selected[owner.id]='family';
  }else if(!empty){await profile(owner,'Owner');await create(owner,'Our family');}
  return {env,call,profile,create,state,action,invite,join,selected,objects};
}

test('new users confirm their own name and create an independent empty family',async()=>{
  const f=await fixture({empty:true});const before=await f.call('/api/session',alex);assert.equal(before.data.profile,null);assert.deepEqual(before.data.memberships,[]);
  assert.equal((await f.call('/api/families/create',alex,{name:'Alex family'})).data.code,'profile_required');
  await f.profile(alex,'Alex New');const id=await f.create(alex,'Alex family');const s=await f.state(alex);assert.equal(s.family.id,id);assert.equal(s.family.name,'Alex family');assert.equal(s.role,'owner');assert.equal(s.members.length,1);assert.equal(s.members[0].name,'Alex New');assert.equal(s.members[0].kind,'member');assert.deepEqual(s.gifts,[]);assert.deepEqual(s.reservations,[]);
});
test('email-only invitation creates no profile until the recipient accepts',async()=>{
  const f=await fixture();const before=await f.state();const i=await f.invite(alex.email);assert.equal((await f.state()).members.length,before.members.length);assert.equal(f.env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM family_memberships').get().n,1);
  const row=f.env.DB.sqlite.prepare('SELECT * FROM invitations').get();assert.equal(row.member_id,'');assert.equal(row.token_hash.length,64);assert.notEqual(row.token_hash,i.token);assert.equal(i.invitation.memberId,undefined);
  assert.equal((await f.call('/api/invitations/accept',alex,{id:i.id,token:i.token})).data.code,'profile_required');
  await f.profile(alex,'My chosen name');const accept=await f.call('/api/invitations/accept',alex,{id:i.id,token:i.token});assert.equal(accept.status,200);f.selected[alex.id]=accept.data.familyId;const s=await f.state(alex);assert.equal(s.members.find(m=>m.id===s.current).name,'My chosen name');assert.deepEqual(s.gifts,[]);
});
test('direct sign-in discovers only invitations for the verified email and accepts without a pasted token',async()=>{
  const f=await fixture();await f.invite(alex.email);await f.invite(timea.email);await f.profile(alex,'Alex');const inbox=await f.call('/api/invitations/received',alex);assert.equal(inbox.data.invitations.length,1);assert.equal(inbox.data.invitations[0].family_name,'Our family');assert.ok(!JSON.stringify(inbox.data).includes(timea.email));assert.ok(!JSON.stringify(inbox.data).includes('token'));
  const r=await f.call('/api/invitations/accept',alex,{id:inbox.data.invitations[0].id});assert.equal(r.status,200);f.selected[alex.id]=r.data.familyId;assert.equal((await f.state(alex)).members.length,2);
});
test('pending invitations bind to verified email and reject altered or expired tokens',async()=>{
  const f=await fixture(),i=await f.invite(alex.email);await f.profile(alex,'Alex');await f.profile(timea,'Timea');
  assert.equal((await f.call('/api/invitations/preview',timea,{id:i.id,token:i.token})).status,403);
  assert.equal((await f.call('/api/invitations/accept',timea,{id:i.id})).status,403);
  assert.equal((await f.call('/api/invitations/accept',alex,{id:i.id,token:'a'.repeat(64)})).status,410);
  f.env.DB.sqlite.prepare('UPDATE invitations SET expires_at = 0 WHERE id = ?').run(i.id);assert.equal((await f.call('/api/invitations/accept',alex,{id:i.id,token:i.token})).status,410);
});
test('cancelled invitations cannot be accepted',async()=>{const f=await fixture(),i=await f.invite(alex.email);await f.profile(alex,'Alex');await f.call('/api/invitations/revoke',owner,{id:i.id});assert.equal((await f.call('/api/invitations/accept',alex,{id:i.id,token:i.token})).status,410);assert.equal((await f.state()).members.length,1);});
test('acceptance retries are idempotent and cannot create duplicate people',async()=>{
  const f=await fixture(),i=await f.invite(alex.email);await f.profile(alex,'Alex');const args={id:i.id,token:i.token};const results=await Promise.all([f.call('/api/invitations/accept',alex,args),f.call('/api/invitations/accept',alex,args)]);assert.ok(results.every(r=>r.status===200),JSON.stringify(results));f.selected[alex.id]=results[0].data.familyId;assert.equal((await f.state()).members.length,2);assert.equal(f.env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM family_memberships').get().n,2);
});
test('two recipients joining concurrently preserve both new profiles',async()=>{
  const f=await fixture(),a=await f.invite(alex.email),b=await f.invite(timea.email);await f.profile(alex,'Alex');await f.profile(timea,'Timea');const results=await Promise.all([f.call('/api/invitations/accept',alex,{id:a.id}),f.call('/api/invitations/accept',timea,{id:b.id})]);assert.ok(results.every(r=>r.status===200),JSON.stringify(results));assert.equal((await f.state()).members.length,3);assert.equal(f.env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM family_memberships').get().n,3);
});
test('legacy accounts upgrade once without changing gift records or adopting unclaimed lists',async()=>{
  const f=await fixture({legacy:true});const original=f.env.DB.sqlite.prepare('SELECT state_json,revision FROM families').get();const before=await f.call('/api/session');assert.equal(before.data.legacyAccount,true);
  await f.call('/api/account/prepare',owner,{});await f.call('/api/account/prepare',owner,{});const after=await f.call('/api/session');assert.equal(after.data.profile.name,'Original Owner');assert.equal(after.data.memberships.length,1);assert.equal(after.data.legacyAccount,false);assert.deepEqual(f.env.DB.sqlite.prepare('SELECT state_json,revision FROM families').get(),original);
  const state=await f.state();assert.equal(state.current,'owner');assert.equal(state.members.find(m=>m.id==='old-list').kind,'list');assert.equal(state.gifts[0].note,'Keep this note');
  const i=await f.invite(alex.email);f.env.DB.sqlite.prepare('UPDATE invitations SET member_id = ? WHERE id = ?').run('old-list',i.id);await f.profile(alex,'Alex');const r=await f.call('/api/invitations/accept',alex,{id:i.id});assert.equal(r.status,200);f.selected[alex.id]='family';const joined=await f.state(alex);assert.notEqual(joined.current,'old-list');assert.equal(joined.gifts[0].owner,'old-list');
});
test('revoked legacy memberships cannot resurrect on the next sign-in',async()=>{
  const f=await fixture({legacy:true});f.env.DB.sqlite.prepare('INSERT INTO family_accounts (user_id, family_id, member_id, email, role, joined_at) VALUES (?, ?, ?, ?, ?, 10)').run(alex.id,'family','old-alex',alex.email,'member');await f.call('/api/account/prepare',owner,{});await f.call('/api/account/prepare',alex,{});f.selected[alex.id]='family';assert.equal((await f.call('/api/family',alex)).status,200);await f.call('/api/accounts/revoke',owner,{userId:alex.id});await f.call('/api/account/prepare',alex,{});assert.equal((await f.call('/api/family',alex)).status,403);
});
test('one account can belong to multiple families, and family data never crosses memberships',async()=>{
  const f=await fixture(),first=f.selected[owner.id];await f.join(alex,'Alex');const second=await f.create(owner,'Other family');await f.action(owner,'gift-save',{gift:{title:'Private in second family',url:'https://shop.example/second'}});const s=await f.call('/api/session',owner);assert.equal(s.data.memberships.length,2);
  assert.equal((await f.call('/api/family',alex,undefined,{'X-Magie-Family':second})).status,403);assert.equal((await f.state(alex)).family.id,first);assert.ok(!(await f.state(alex)).gifts.some(g=>g.title==='Private in second family'));assert.equal((await f.call('/api/family',owner,undefined,{'X-Magie-Family':first})).data.gifts.length,0);
  const invitation=await f.invite(alex.email);const join=await f.call('/api/invitations/accept',alex,{id:invitation.id});assert.equal(join.status,200);f.selected[alex.id]=second;assert.equal((await f.state(alex)).family.id,second);
});
test('anonymous visitors and signed-in strangers cannot read private family records',async()=>{
  const f=await fixture();assert.deepEqual((await f.call('/api/session',null)).data,{authenticated:false});for(const path of ['/api/family','/api/invitations','/api/images/'+crypto.randomUUID()]){assert.equal((await f.call(path,null)).status,401);assert.equal((await f.call(path,alex)).status,403);}assert.deepEqual((await f.call('/api/invitations/received',alex)).data.invitations,[]);
});
test('owner can manage lists, but cannot edit another connected member’s wishes',async()=>{
  const f=await fixture();const a=await f.join(alex,'Alex');const gift=await f.action(alex,'gift-save',{gift:{title:'Alex gift',url:'https://shop.example/alex'}});assert.equal((await f.action(owner,'gift-archive',{id:gift.data.gifts[0].id})).status,403);assert.equal((await f.action(alex,'member-add',{name:'Not allowed'})).status,403);
  const list=await f.action(owner,'member-add',{name:'Child list'});const child=list.data.members.find(m=>m.kind==='list');assert.ok(child);const saved=await f.action(owner,'gift-save',{owner:child.id,gift:{title:'For child',url:'https://shop.example/child'}});assert.equal(saved.status,200);assert.equal(saved.data.gifts.at(-1).owner,child.id);assert.equal((await f.action(alex,'gift-save',{owner:child.id,gift:{title:'Forbidden',url:'https://shop.example/forbidden'}})).status,403);assert.notEqual(a.memberId,child.id);
});
test('reservations are hidden from recipients; other members see availability only',async()=>{
  const f=await fixture();await f.join(alex,'Alex');await f.join(timea,'Timea');const saved=await f.action(owner,'gift-save',{gift:{title:'Owner gift',url:'https://shop.example/owner'}}),id=saved.data.gifts[0].id;assert.equal((await f.action(alex,'reserve',{id,occasion:'Birthday'})).status,200);assert.deepEqual((await f.state()).reservations,[]);const third=(await f.state(timea)).reservations[0];assert.equal(third.buyer,null);assert.equal(third.occasion,'');const buyer=(await f.state(alex)).reservations[0];assert.equal((await f.action(timea,'reservation-status',{id:buyer.id,status:'bought'})).status,403);assert.equal((await f.action(timea,'reserve',{id,occasion:'Other'})).status,409);assert.equal((await f.action(owner,'reserve',{id,occasion:'Mine'})).status,403);
});
test('stale family revisions cannot overwrite newer changes',async()=>{const f=await fixture(),s=await f.state();await f.action(owner,'profile',{name:'Updated',day:'',month:''});const r=await f.call('/api/family/action',owner,{revision:s.revision,action:'member-add',name:'Stale'});assert.equal(r.status,409);assert.equal(r.data.code,'stale_revision');});
test('Secret Santa only uses accepted members and reveals exactly one recipient per account',async()=>{
  const f=await fixture(),a=await f.join(alex,'Alex'),b=await f.join(timea,'Timea');const own=(await f.state()).current;const created=await f.action(owner,'santa-create',{name:'Christmas',date:'2026-12-25',budget:150,participants:[own,a.memberId,b.memberId]}),id=created.data.santaExchanges[0].id;assert.equal((await f.action(alex,'santa-draw',{id})).status,403);assert.equal((await f.action(owner,'santa-draw',{id})).status,200);assert.equal((await f.action(owner,'santa-draw',{id})).status,409);const recipients=[];for(const who of [owner,alex,timea]){const data=await f.state(who);assert.deepEqual(data.santaExchanges[0].assignments,{});const r=await f.call('/api/santa/reveal',who,{id});assert.notEqual(r.data.recipient,data.current);recipients.push(r.data.recipient);}assert.equal(new Set(recipients).size,3);
  const list=await f.action(owner,'member-add',{name:'Unclaimed'}),listId=list.data.members.find(m=>m.kind==='list').id;assert.equal((await f.action(owner,'santa-create',{name:'Invalid',date:'2026-12-25',budget:null,participants:[own,a.memberId,listId]})).status,422);
});
test('private images are scoped to family membership, including legacy image URLs',async()=>{
  const f=await fixture();const bad=await f.action(owner,'gift-save',{gift:{title:'Bad',url:'https://shop.example/bad',image:'data:image/png;base64,'+Buffer.from('not a real png image').toString('base64')}});assert.equal(bad.status,422);
  const saved=await f.action(owner,'gift-save',{gift:{title:'Image',url:'https://shop.example/image',image:png}}),url=saved.data.gifts[0].imageUrl;assert.ok(url.includes(f.selected[owner.id]));assert.equal((await f.call(url,null)).status,401);assert.equal((await f.call(url,alex)).status,403);assert.equal((await f.call(url,owner)).status,200);
  await f.profile(alex,'Alex');await f.create(alex,'Unrelated');assert.equal((await f.call(url,alex)).status,403);assert.equal((await f.action(alex,'gift-save',{gift:{title:'Cross-family',url:'https://shop.example/cross',imageUrl:url}})).status,403);
});
test('cross-origin or missing-CSRF-header writes are rejected',async()=>{const f=await fixture();for(const extra of [{Origin:'https://attacker.example'},{'X-Magie-Client':''},{'Sec-Fetch-Site':'cross-site'}])assert.equal((await f.call('/api/account/profile',owner,{name:'Injected'},extra)).status,403);});
test('email retries keep one invitation and never claim an unconfigured email was sent',async()=>{
  const f=await fixture(),id=crypto.randomUUID(),a=await f.invite(alex.email,id),b=await f.invite(alex.email,id);assert.equal(a.url,b.url);assert.equal(f.env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM invitations').get().n,1);const mail=await f.call('/api/invitations/create',owner,{email:timea.email,requestId:crypto.randomUUID(),delivery:'email'});assert.equal(mail.status,503);assert.equal(mail.data.code,'mail_setup_required');
});
test('only the organizer can read invitation emails and revoke accounts',async()=>{const f=await fixture();await f.join(alex,'Alex');await f.invite(timea.email);const status=await f.call('/api/invitations');assert.equal(status.data.accounts.length,2);assert.equal(status.data.invitations.length,2);assert.equal((await f.call('/api/invitations',alex)).status,403);assert.equal((await f.call('/api/accounts/revoke',alex,{userId:owner.id})).status,403);assert.equal((await f.call('/api/accounts/revoke',owner,{userId:owner.id})).status,422);assert.ok(!JSON.stringify(await f.state(alex)).includes(timea.email));});
test('automatic mail is confirmed only after provider success and uses an idempotency key',async()=>{
  const f=await fixture();f.env.RESEND_API_KEY='test-only-not-real';f.env.INVITE_FROM='Family <invite@example.com>';const realFetch=globalThis.fetch,calls=[];globalThis.fetch=async(url,options)=>{calls.push({url,options});return new Response(JSON.stringify({id:'provider-id'}),{status:200})};try{const input={email:alex.email,requestId:crypto.randomUUID(),delivery:'email'},a=await f.call('/api/invitations/create',owner,input),b=await f.call('/api/invitations/create',owner,input);assert.equal(a.data.acceptedByProvider,true);assert.equal(b.data.invitation.status,'sent');assert.equal(calls.length,1);assert.equal(calls[0].options.headers['Idempotency-Key'],'family-invite/'+input.requestId);}finally{globalThis.fetch=realFetch}
});
test('provider failure remains failed and retrying an uncertain send does not fabricate success',async()=>{
  const f=await fixture();f.env.RESEND_API_KEY='test-only-not-real';f.env.INVITE_FROM='Family <invite@example.com>';const realFetch=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify({message:'Not allowed'}),{status:403});try{const r=await f.call('/api/invitations/create',owner,{email:alex.email,requestId:crypto.randomUUID(),delivery:'email'});assert.equal(r.status,502);assert.equal((await f.call('/api/invitations')).data.invitations[0].status,'failed');}finally{globalThis.fetch=realFetch}
});

test('family cleanup keeps the signed-in organizer and own gifts, and revokes every other grant',async()=>{
  const f=await fixture(),familyId=f.selected[owner.id],own=(await f.state()).current;
  const a=await f.join(alex,'Alex'),b=await f.join(timea,'Timea');
  await f.action(owner,'gift-save',{gift:{title:'Keep my gift',url:'https://shop.example/keep'}});
  const ownGift=(await f.state()).gifts.find(g=>g.owner===own);
  await f.action(alex,'reserve',{id:ownGift.id,occasion:'Private occasion'});
  await f.action(alex,'gift-save',{gift:{title:'Other gift',url:'https://shop.example/other'}});
  const added=await f.action(owner,'member-add',{name:'Managed list'}),list=added.data.members.find(m=>m.kind==='list');
  await f.action(owner,'gift-save',{owner:list.id,gift:{title:'Managed gift',url:'https://shop.example/list'}});
  await f.action(owner,'santa-create',{name:'Exchange',date:'2026-12-25',budget:100,participants:[own,a.memberId,b.memberId]});
  await f.invite('pending@example.com');
  const otherFamily=await f.create(timea,'Unrelated family');
  const unrelated=f.env.DB.sqlite.prepare('SELECT * FROM families WHERE id = ?').get(otherFamily);
  const before=await f.state(),r=await f.call('/api/family/action',owner,{action:'family-cleanup',revision:before.revision,keepMemberId:a.memberId});
  assert.equal(r.status,200,JSON.stringify(r.data));assert.deepEqual(r.data.members.map(m=>m.id),[own]);assert.deepEqual(r.data.gifts,[ownGift]);assert.deepEqual(r.data.reservations,[]);assert.deepEqual(r.data.santaExchanges,[]);assert.equal(r.data.canUndoCleanup,true);
  assert.ok(!JSON.stringify(r.data).includes('pending@example.com'));assert.equal(r.data.cleanup,undefined);
  assert.equal((await f.call('/api/family',alex)).status,403);
  assert.equal((await f.call('/api/family',timea,undefined,{'X-Magie-Family':familyId})).status,403);
  assert.equal(f.env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM family_memberships WHERE family_id = ?').get(familyId).n,1);
  assert.equal(f.env.DB.sqlite.prepare("SELECT COUNT(*) AS n FROM invitations WHERE family_id = ? AND status != 'revoked'").get(familyId).n,0);
  assert.deepEqual(f.env.DB.sqlite.prepare('SELECT * FROM families WHERE id = ?').get(otherFamily),unrelated);
  assert.equal((await f.call('/api/family',timea)).status,200);
  assert.equal(f.env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM user_profiles').get().n,3);
});
test('cleanup undo restores the exact family records and memberships, but keeps old invitation links cancelled',async()=>{
  const f=await fixture(),a=await f.join(alex,'Alex');
  await f.action(alex,'gift-save',{gift:{title:'Saved gift',url:'https://shop.example/saved'}});
  const pending=await f.invite(timea.email),familyId=f.selected[owner.id];
  const previous=JSON.parse(f.env.DB.sqlite.prepare('SELECT state_json FROM families WHERE id = ?').get(familyId).state_json);
  const grants=f.env.DB.sqlite.prepare('SELECT * FROM family_memberships WHERE family_id = ? ORDER BY user_id').all(familyId);
  assert.equal((await f.action(owner,'family-cleanup')).status,200);
  const undone=await f.action(owner,'family-cleanup-undo');assert.equal(undone.status,200,JSON.stringify(undone.data));assert.equal(undone.data.canUndoCleanup,false);
  const restored=JSON.parse(f.env.DB.sqlite.prepare('SELECT state_json FROM families WHERE id = ?').get(familyId).state_json);
  for(const key of ['members','gifts','reservations','santaExchanges'])assert.deepEqual(restored[key],previous[key]);
  assert.deepEqual(f.env.DB.sqlite.prepare('SELECT * FROM family_memberships WHERE family_id = ? ORDER BY user_id').all(familyId),grants);
  assert.equal((await f.state(alex)).current,a.memberId);
  await f.profile(timea,'Timea');assert.equal((await f.call('/api/invitations/accept',timea,{id:pending.id})).status,410);
  assert.equal((await f.action(owner,'family-cleanup-undo')).status,409);
});
test('cleanup is owner-only and stale or unauthorized requests change no family data',async()=>{
  const f=await fixture();await f.join(alex,'Alex');const s=await f.state(),db=f.env.DB.sqlite;
  const snapshot=()=>({families:db.prepare('SELECT * FROM families').all(),accounts:db.prepare('SELECT * FROM family_memberships').all(),invites:db.prepare('SELECT * FROM invitations').all()});
  const before=snapshot();
  assert.equal((await f.call('/api/family/action',null,{action:'family-cleanup',revision:s.revision})).status,401);
  for(const action of ['family-cleanup','family-cleanup-undo'])assert.equal((await f.call('/api/family/action',alex,{action,revision:s.revision})).status,403);
  assert.equal((await f.call('/api/family/action',owner,{action:'family-cleanup',revision:s.revision-1})).status,409);
  assert.deepEqual(snapshot(),before);
});
test('undo cannot overwrite changes made after cleanup',async()=>{
  const f=await fixture();await f.join(alex,'Alex');await f.action(owner,'family-cleanup');
  const saved=await f.action(owner,'gift-save',{gift:{title:'New gift after cleanup',url:'https://shop.example/new'}});assert.equal(saved.data.canUndoCleanup,false);
  assert.equal((await f.action(owner,'family-cleanup-undo')).data.code,'cleanup_changed');
  const current=await f.state();assert.equal(current.members.length,1);assert.equal(current.gifts[0].title,'New gift after cleanup');assert.equal((await f.call('/api/family',alex)).status,403);
});
test('cleanup and invitation acceptance cannot leave an orphaned member or resurrect cancelled access',async()=>{
  const f=await fixture(),i=await f.invite(alex.email);await f.profile(alex,'Alex');const s=await f.state();
  const [clean,join]=await Promise.all([
    f.call('/api/family/action',owner,{action:'family-cleanup',revision:s.revision}),
    f.call('/api/invitations/accept',alex,{id:i.id})
  ]);
  assert.ok([200,409].includes(clean.status),JSON.stringify(clean));assert.ok([200,410].includes(join.status),JSON.stringify(join));
  const current=await f.state(),grants=f.env.DB.sqlite.prepare('SELECT member_id FROM family_memberships WHERE family_id = ?').all(f.selected[owner.id]);
  assert.equal(current.members.length,grants.length);assert.ok(grants.every(g=>current.members.some(m=>m.id===g.member_id)));
  if(clean.status===200){assert.equal(join.status,410);assert.equal(current.members.length,1);}else{assert.equal(join.status,200);assert.equal(current.members.length,2);}
});
test('cleanup disables unmigrated legacy access and undo restores its previous state',async()=>{
  const f=await fixture({legacy:true});f.env.DB.sqlite.prepare('INSERT INTO family_accounts (user_id, family_id, member_id, email, role, joined_at) VALUES (?, ?, ?, ?, ?, 10)').run(alex.id,'family','old-alex',alex.email,'member');
  await f.call('/api/account/prepare',owner,{});await f.action(owner,'family-cleanup');
  await f.call('/api/account/prepare',alex,{});assert.equal((await f.call('/api/session',alex)).data.memberships.length,0);
  assert.equal((await f.action(owner,'family-cleanup-undo')).status,200);
  assert.equal(f.env.DB.sqlite.prepare('SELECT migrated_at FROM family_accounts WHERE user_id = ?').get(alex.id).migrated_at,null);
  await f.call('/api/account/prepare',alex,{});assert.equal((await f.call('/api/session',alex)).data.memberships.length,1);
});
