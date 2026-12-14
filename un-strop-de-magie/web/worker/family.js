// Family accounts, memberships and invitations. Identity comes from Sites dispatch.
const LEGACY_FAMILY_ID='family';

const DAY=86400000;
const MAX_DOCUMENT=1700000;
const uuid=value=>typeof value==='string'&&/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
const apiError=(message,status=400,code='invalid_request')=>Object.assign(new Error(message),{status,code});
const apiJSON=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
const requireValue=(condition,message,status=422,code)=>{if(!condition)throw apiError(message,status,code);};
function cleanString(value,max,required=false){requireValue(typeof value==='string'&&value.length<=max,'Verifică datele introduse.');const result=value.trim();requireValue(!required||!!result,'Completează câmpurile obligatorii.');return result;}
function cleanEmail(value){const email=cleanString(value,254,true).toLowerCase();requireValue(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email),'Introdu o adresă de e-mail validă.');return email;}

function checkMutation(request){requireValue(request.method==='POST','Metodă neacceptată.',405);requireValue(request.headers.get('Origin')===new URL(request.url).origin&&request.headers.get('X-Magie-Client')==='family-v1','Cerere neautorizată.',403);requireValue(!['cross-site','none'].includes(request.headers.get('Sec-Fetch-Site')),'Cerere neautorizată.',403);requireValue((request.headers.get('Content-Type')||'').startsWith('application/json'),'Format neacceptat.',415);}
async function readInput(request,max=1500000){const reader=request.body?.getReader();if(!reader)return {};const parts=[];let size=0;while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw apiError('Datele depășesc limita permisă.',413);}parts.push(value);}const bytes=new Uint8Array(size);let offset=0;for(const p of parts){bytes.set(p,offset);offset+=p.length;}try{return JSON.parse(new TextDecoder().decode(bytes));}catch{throw apiError('Date invalide.');}}
function database(env){requireValue(env.DB,'Salvarea comună nu este disponibilă momentan.',503,'database_unavailable');return env.DB;}

async function takeLimit(env,key,max,windowMs){const now=Date.now(),bucket=Math.floor(now/windowMs),db=database(env);const result=await db.prepare('INSERT INTO request_limits (key, count, expires_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = count + 1 WHERE count < ? RETURNING count').bind(key+':'+bucket,now+windowMs*2,max).first();requireValue(result,'Prea multe încercări. Revino mai târziu.',429,'rate_limited');}

function memberRecord(input){const id=cleanString(input.id,80,true),name=cleanString(input.name,80,true),familyName=cleanString(input.familyName||'',40);requireValue(/^[\w-]+$/.test(id),'Profil invalid.');const day=String(input.day||''),month=String(input.month||'');if(day||month){const d=new Date(Date.UTC(2000,Number(month)-1,Number(day)));requireValue(day&&month&&d.getUTCDate()===Number(day)&&d.getUTCMonth()===Number(month)-1,'Dată de naștere invalidă.');}return {id,name,familyName,fullName:familyName?`${familyName} ${name}`:name,nickname:cleanString(input.nickname||'',40),role:cleanString(input.role||'Membru al familiei',80),group:['ghiura','costache','materni','paterni','invitati'].includes(input.group)?input.group:'invitati',color:Math.abs(Number(input.color)||0)%4,day,month};}
function productURL(value){const str=cleanString(value,2000,true);let u;try{u=new URL(str)}catch{throw apiError('Linkul produsului nu este valid.',422)}requireValue(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password,'Linkul produsului nu este valid.');return u.href;}
function photoURL(value){if(!value)return '';const path=cleanString(value,2100);if(/^\/assets\/[\w.-]+$/.test(path)||/^\/api\/images\/(?:(?:family|[\da-f-]{36})\/)?[\da-f-]{36}$/.test(path))return path;let u;try{u=new URL(path)}catch{return ''}return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}
async function savePhoto(value,env,familyId){if(!value)return '';requireValue(typeof value==='string'&&value.length<1400000,'Imaginea depășește 1 MB.');const match=value.match(/^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/);requireValue(match,'Format de imagine neacceptat.');let bytes;try{bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0))}catch{throw apiError('Imagine invalidă.',422)}requireValue(bytes.length>10&&bytes.length<=1048576,'Imaginea depășește 1 MB.');const sig=String.fromCharCode(...bytes.slice(0,12));const type=match[1];requireValue(type==='png'?bytes[0]===137&&sig.slice(1,4)==='PNG':type==='jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:type==='gif'?/^GIF8[79]a/.test(sig):sig.startsWith('RIFF')&&sig.slice(8,12)==='WEBP','Conținutul imaginii nu corespunde formatului.');requireValue(env.BUCKET,'Încărcarea fotografiilor nu este disponibilă momentan.',503);const id=crypto.randomUUID();await env.BUCKET.put(familyId+'/'+id,bytes,{httpMetadata:{contentType:'image/'+type}});return '/api/images/'+familyId+'/'+id;}
async function giftRecord(input,owner,env,existing,familyId){const title=cleanString(input.title,90,true),url=productURL(input.url),note=cleanString(input.note||'',500),price=input.price===null||input.price===''||input.price===undefined?null:Number(input.price);requireValue(price===null||Number.isFinite(price)&&price>=0&&price<=1000000,'Preț invalid.');const imageUrl=input.image?await savePhoto(input.image,env,familyId):photoURL(input.imageUrl);if(imageUrl.startsWith('/api/images/')){const suffix=imageUrl.slice('/api/images/'.length).split('/');requireValue(suffix.length===1?familyId===LEGACY_FAMILY_ID:suffix[0]===familyId,'Această fotografie aparține altei familii.',403);}
return {id:existing?.id||'g'+crypto.randomUUID(),owner,title,url,note,price,imageUrl,art:'surprise',created:existing?.created||Date.now(),archived:existing?.archived||false};}
function serializeState(state){const value=JSON.stringify(state);requireValue(new TextEncoder().encode(value).length<=MAX_DOCUMENT,'Familia a atins limita de date. Arhivează listele vechi sau contactează organizatorul.',413);return value;}

function santaAssignments(ids){const rand=max=>{const values=new Uint32Array(1),ceiling=4294967296-4294967296%max;do{crypto.getRandomValues(values)}while(values[0]>=ceiling);return values[0]%max;};for(let attempt=0;attempt<128;attempt++){const shuffled=[...ids];for(let i=shuffled.length-1;i>0;i--){const j=rand(i+1);[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}if(ids.every((id,i)=>id!==shuffled[i]))return Object.fromEntries(ids.map((id,i)=>[id,shuffled[i]]));}throw apiError('Extragerea nu a reușit. Încearcă din nou.',503);}

const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
async function hashToken(token){return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));}
async function invitationToken(id,env){requireValue(typeof env.INVITE_SIGNING_KEY==='string'&&env.INVITE_SIGNING_KEY.length>=32,'Invitațiile nu sunt configurate încă.',503,'invite_setup_required');const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.INVITE_SIGNING_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode('family-invite-v1:'+id)));}
function equalToken(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
function inviteURL(env,id,token){const u=new URL(env.APP_ORIGIN);requireValue(u.protocol==='https:'&&!u.username&&!u.password,'Adresa aplicației nu este configurată.',503);u.pathname='/';u.search='';u.hash='invite/'+id+'/'+token;return u.href;}

function identity(request){
  const userId=request.headers.get('oai-authenticated-user-id'),email=request.headers.get('oai-authenticated-user-email');
  if(!userId||!email)return null;
  let suggestedName='';
  if(request.headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8'){
    try{suggestedName=decodeURIComponent(request.headers.get('oai-authenticated-user-full-name')||'').slice(0,80);}catch{}
  }
  return {userId,email:email.trim().toLowerCase(),suggestedName};
}
function requireIdentity(request){const user=identity(request);if(!user)throw apiError('Conectează-te pentru a continua.',401,'sign_in_required');return user;}
function ownerOnly(account){requireValue(account.role==='owner','Doar organizatorul poate administra familia.',403);}
async function profileFor(user,env){return database(env).prepare('SELECT * FROM user_profiles WHERE user_id = ?').bind(user.userId).first();}
async function requireProfile(user,env){const profile=await profileFor(user,env);requireValue(profile,'Confirmă mai întâi numele tău.',409,'profile_required');return profile;}
async function familyFor(account,env){const row=await database(env).prepare('SELECT * FROM families WHERE id = ?').bind(account.family_id).first();requireValue(row,'Familia nu mai este disponibilă.',404);return {...row,state:JSON.parse(row.state_json)};}
async function accountFor(request,env,explicitFamilyId){
  const user=requireIdentity(request),db=database(env),requested=explicitFamilyId||request.headers.get('X-Magie-Family');
  if(requested){
    requireValue(requested===LEGACY_FAMILY_ID||uuid(requested),'Familie invalidă.',403);
    const account=await db.prepare('SELECT * FROM family_memberships WHERE family_id = ? AND user_id = ?').bind(requested,user.userId).first();
    requireValue(account,'Nu ai acces la această familie.',403,'membership_required');return {...account,user};
  }
  const all=await db.prepare('SELECT * FROM family_memberships WHERE user_id = ? ORDER BY joined_at LIMIT 21').bind(user.userId).all();
  requireValue(all.results.length===1,all.results.length?'Alege familia în care vrei să intri.':'Acceptă o invitație sau creează o familie.',all.results.length?409:403,all.results.length?'family_required':'membership_required');
  return {...all.results[0],user};
}
async function membershipIds(familyId,env){const all=await database(env).prepare('SELECT member_id FROM family_memberships WHERE family_id = ?').bind(familyId).all();return new Set(all.results.map(a=>a.member_id));}
async function session(request,env){
  const user=identity(request);if(!user)return {authenticated:false};
  const db=database(env),profile=await profileFor(user,env);
  const all=await db.prepare('SELECT m.family_id, m.member_id, m.role, f.name FROM family_memberships m JOIN families f ON f.id = m.family_id WHERE m.user_id = ? ORDER BY m.joined_at LIMIT 21').bind(user.userId).all();
  const legacy=await db.prepare('SELECT user_id FROM family_accounts WHERE user_id = ? AND migrated_at IS NULL').bind(user.userId).first();
  return {authenticated:true,userId:user.userId,email:user.email,suggestedName:user.suggestedName,profile:profile?{name:profile.display_name}:null,legacyAccount:!!legacy,memberships:all.results,mailReady:!!(env.RESEND_API_KEY&&env.INVITE_FROM),invitesEnabled:env.FAMILY_INVITES_ENABLED==='true'};
}
// One-time import of existing grants. The old row is marked in the same batch so
// removing a membership cannot resurrect it on the next sign-in.
async function prepareAccount(user,env){
  const db=database(env),old=await db.prepare('SELECT * FROM family_accounts WHERE user_id = ? AND migrated_at IS NULL').bind(user.userId).first();
  if(!old)return {ok:true};
  const family=await db.prepare('SELECT state_json FROM families WHERE id = ?').bind(old.family_id).first();
  requireValue(family,'Familia existentă nu este disponibilă.',409);
  const person=JSON.parse(family.state_json).members.find(m=>m.id===old.member_id);requireValue(person,'Profilul existent nu este disponibil.',409);
  const name=String(person.fullName||person.name).slice(0,80),now=Date.now();
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO user_profiles (user_id, email, display_name, created_at) VALUES (?, ?, ?, ?)').bind(user.userId,user.email,name,now),
    db.prepare('INSERT OR IGNORE INTO family_memberships (family_id, user_id, member_id, email, role, joined_at) SELECT family_id, user_id, member_id, email, role, joined_at FROM family_accounts WHERE user_id = ? AND migrated_at IS NULL').bind(user.userId),
    db.prepare('UPDATE family_accounts SET migrated_at = ? WHERE user_id = ? AND EXISTS (SELECT 1 FROM family_memberships WHERE family_id = family_accounts.family_id AND user_id = family_accounts.user_id AND member_id = family_accounts.member_id)').bind(now,user.userId)
  ]);
  return {ok:true};
}
async function saveAccountProfile(user,env,input){
  const name=cleanString(input.name,80,true),db=database(env);await takeLimit(env,'profile:'+user.userId,30,3600000);
  await db.prepare('INSERT INTO user_profiles (user_id, email, display_name, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET display_name = excluded.display_name, email = excluded.email').bind(user.userId,user.email,name,Date.now()).run();
  return {ok:true};
}
async function createFamily(user,env,input){
  const profile=await requireProfile(user,env),name=cleanString(input.name,60,true),db=database(env),count=await db.prepare("SELECT COUNT(*) AS n FROM family_memberships WHERE user_id = ? AND role = 'owner'").bind(user.userId).first();
  requireValue(count.n<5,'Poți administra maximum 5 familii.',422);const total=await db.prepare('SELECT COUNT(*) AS n FROM family_memberships WHERE user_id = ?').bind(user.userId).first();requireValue(total.n<20,'Ai atins limita de familii.',422);await takeLimit(env,'family-create:'+user.userId,5,DAY);
  const id=crypto.randomUUID(),memberId='p'+crypto.randomUUID(),now=Date.now();
  const state={members:[memberRecord({id:memberId,name:profile.display_name,role:'Organizator'})],gifts:[],reservations:[],santaExchanges:[]};
  await db.batch([
    db.prepare('INSERT INTO families (id, name, owner_user_id, state_json, revision, created_at) VALUES (?, ?, ?, ?, 1, ?)').bind(id,name,user.userId,serializeState(state),now),
    db.prepare('INSERT INTO family_memberships (family_id, user_id, member_id, email, role, joined_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id,user.userId,memberId,user.email,'owner',now)
  ]);return {familyId:id};
}
function stateFor(account,family,connected){
  const source=family.state,me=account.member_id;
  const editable=source.members.filter(m=>m.id===me||account.role==='owner'&&!connected.has(m.id)).map(m=>m.id);
  return {version:5,current:me,revision:family.revision,family:{id:family.id,name:family.name},role:account.role,editableMemberIds:editable,
    cleanupSummary:account.role==='owner'?{members:source.members.filter(m=>m.id!==me).length,gifts:source.gifts.filter(g=>g.owner!==me).length,exchanges:source.santaExchanges.length}:null,
    canUndoCleanup:account.role==='owner'&&!!source.cleanup?.previous&&source.cleanup.revision===family.revision,
    members:source.members.map(m=>({...m,kind:connected.has(m.id)?'member':'list'})),
    gifts:source.gifts.filter(g=>!g.archived||editable.includes(g.owner)||source.reservations.some(r=>r.gift===g.id&&r.buyer===me)),
    reservations:source.reservations.filter(r=>source.gifts.some(g=>g.id===r.gift&&g.owner!==me&&(!g.archived||r.buyer===me))).map(r=>r.buyer===me?r:{id:'reserved-'+r.gift,gift:r.gift,buyer:null,status:'reserved',occasion:''}),
    santaExchanges:source.santaExchanges.filter(e=>e.createdBy===me||e.participants.includes(me)).map(({assignments,...e})=>({...e,assignments:assignments?{}:null}))};
}
async function readFamily(account,env){const family=await familyFor(account,env);return stateFor(account,family,await membershipIds(account.family_id,env));}
// Keep recovery data server-side. The public DTO exposes only a summary and
// whether undo is still possible; membership emails and Santa assignments stay private.
async function cleanupFamily(account,env,input){
  ownerOnly(account);
  const db=database(env),family=await familyFor(account,env),me=account.member_id;
  requireValue(family.owner_user_id===account.user_id,'Doar organizatorul poate administra familia.',403);
  requireValue(Number.isInteger(input.revision)&&input.revision===family.revision,'Lista s-a schimbat pe alt dispozitiv. Încearcă din nou.',409,'stale_revision');
  const id=crypto.randomUUID(),revision=family.revision+1,now=Date.now();
  const changed="EXISTS (SELECT 1 FROM families WHERE id = ? AND revision = ? AND json_extract(state_json, '$.cleanup.id') = ?)";
  let state,statements,connected;
  if(input.action==='family-cleanup'){
    const person=family.state.members.find(m=>m.id===me);requireValue(person,'Profilul tău nu este disponibil.',409);
    const [accounts,legacy]=await db.batch([
      db.prepare('SELECT user_id, member_id, email, role, joined_at FROM family_memberships WHERE family_id = ? AND user_id != ?').bind(account.family_id,account.user_id),
      db.prepare('SELECT user_id, migrated_at FROM family_accounts WHERE family_id = ? AND user_id != ?').bind(account.family_id,account.user_id)
    ]);
    const previous={members:family.state.members,gifts:family.state.gifts,reservations:family.state.reservations,santaExchanges:family.state.santaExchanges};
    state={members:[person],gifts:previous.gifts.filter(g=>g.owner===me),reservations:[],santaExchanges:[],cleanup:{id,revision,createdAt:now,previous,accounts:accounts.results,legacy:legacy.results}};
    connected=new Set([me]);
    statements=[
      db.prepare('DELETE FROM family_memberships WHERE family_id = ? AND user_id != ? AND '+changed).bind(account.family_id,account.user_id,account.family_id,revision,id),
      db.prepare('UPDATE family_accounts SET migrated_at = COALESCE(migrated_at, ?) WHERE family_id = ? AND user_id != ? AND '+changed).bind(now,account.family_id,account.user_id,account.family_id,revision,id),
      db.prepare("UPDATE invitations SET status = 'revoked' WHERE family_id = ? AND status != 'revoked' AND "+changed).bind(account.family_id,account.family_id,revision,id)
    ];
  }else{
    const backup=family.state.cleanup;
    requireValue(backup?.previous&&backup.revision===family.revision,'Nu mai poți anula ștergerea după alte modificări în familie.',409,'cleanup_changed');
    state={...backup.previous,cleanup:{id,restored:true}};
    connected=new Set([me,...backup.accounts.map(a=>a.member_id)]);
    statements=[
      db.prepare("INSERT INTO family_memberships (family_id, user_id, member_id, email, role, joined_at) SELECT ?, json_extract(value, '$.user_id'), json_extract(value, '$.member_id'), json_extract(value, '$.email'), json_extract(value, '$.role'), json_extract(value, '$.joined_at') FROM json_each(?) WHERE "+changed).bind(account.family_id,JSON.stringify(backup.accounts),account.family_id,revision,id),
      db.prepare("UPDATE family_accounts SET migrated_at = (SELECT json_extract(value, '$.migrated_at') FROM json_each(?) WHERE json_extract(value, '$.user_id') = family_accounts.user_id) WHERE family_id = ? AND migrated_at = ? AND user_id IN (SELECT json_extract(value, '$.user_id') FROM json_each(?)) AND "+changed).bind(JSON.stringify(backup.legacy),account.family_id,backup.createdAt,JSON.stringify(backup.legacy),account.family_id,revision,id)
    ];
  }
  const results=await db.batch([
    db.prepare('UPDATE families SET state_json = ?, revision = revision + 1 WHERE id = ? AND revision = ?').bind(serializeState(state),account.family_id,family.revision),
    ...statements
  ]);
  requireValue(results[0].meta.changes===1,'Lista s-a schimbat între timp. Încearcă din nou.',409,'stale_revision');
  return stateFor(account,{...family,revision,state},connected);
}
async function mutateFamily(account,env,input){
  if(['family-cleanup','family-cleanup-undo'].includes(input.action))return cleanupFamily(account,env,input);
  const db=database(env),family=await familyFor(account,env),connected=await membershipIds(account.family_id,env);
  requireValue(Number.isInteger(input.revision)&&input.revision===family.revision,'Lista s-a schimbat pe alt dispozitiv. Încearcă din nou.',409,'stale_revision');
  const state=family.state,me=account.member_id,canEdit=id=>id===me||account.role==='owner'&&!connected.has(id);
  const gift=()=>{const g=state.gifts.find(g=>g.id===input.id);requireValue(g,'Cadoul nu mai există.',404);return g;};
  const ownGift=()=>{const g=gift();requireValue(canEdit(g.owner),'Nu poți modifica această listă.',403);return g;};
  const ownReservation=()=>{const r=state.reservations.find(r=>r.id===input.id);requireValue(r&&r.buyer===me,'Rezervarea nu îți aparține.',403);return r;};
  switch(input.action){
    case 'gift-save':{
      const g=input.id?ownGift():null,owner=g?.owner||input.owner||me;
      requireValue(state.members.some(m=>m.id===owner)&&canEdit(owner),'Nu poți modifica această listă.',403);
      requireValue(g||state.gifts.length<500,'Limita de cadouri a fost atinsă.');
      const saved=await giftRecord(input.gift,owner,env,g,account.family_id);if(g)Object.assign(g,saved);else state.gifts.push(saved);break;
    }
    case 'gift-archive':ownGift().archived=true;break;
    case 'gift-restore':ownGift().archived=false;break;
    case 'reserve':{const g=gift();requireValue(g.owner!==me&&!g.archived,'Acest cadou nu poate fi rezervat.',403);requireValue(!state.reservations.some(r=>r.gift===g.id),'Cadoul a fost rezervat între timp.',409);state.reservations.push({id:'r'+crypto.randomUUID(),gift:g.id,buyer:me,occasion:cleanString(input.occasion,70,true),status:'reserved'});break;}
    case 'reservation-status':{const r=ownReservation();requireValue(['reserved','bought'].includes(input.status),'Stare invalidă.');r.status=input.status;break;}
    case 'reservation-cancel':ownReservation();state.reservations=state.reservations.filter(r=>r.id!==input.id);break;
    case 'profile':{const p=state.members.find(m=>m.id===me);Object.assign(p,memberRecord({...p,name:input.name,day:input.day,month:input.month}));break;}
    case 'member-add':{ownerOnly(account);requireValue(state.members.length<50,'Limita de liste a fost atinsă.');state.members.push(memberRecord({id:'p'+crypto.randomUUID(),name:input.name,familyName:input.familyName||'',role:'Listă administrată',color:state.members.length%4}));break;}
    case 'santa-create':{
      requireValue(state.santaExchanges.length<50,'Limita de grupuri a fost atinsă.');
      const name=cleanString(input.name,60,true),date=cleanString(input.date,10,true),budget=input.budget===null?null:Number(input.budget),participants=input.participants;
      requireValue(/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(new Date(date+'T12:00:00Z').getTime())&&new Date(date+'T12:00:00Z').toISOString().slice(0,10)===date,'Alege o dată validă.');
      requireValue(budget===null||Number.isFinite(budget)&&budget>=1&&budget<=1000000,'Buget invalid.');
      requireValue(Array.isArray(participants)&&participants.length>=3&&new Set(participants).size===participants.length&&participants.every(id=>connected.has(id)),'Alege cel puțin 3 membri care au acceptat invitația.');
      state.santaExchanges.unshift({id:crypto.randomUUID(),name,date,budget,participants,createdBy:me,assignments:null});break;
    }
    case 'santa-draw':{
      const e=state.santaExchanges.find(e=>e.id===input.id);requireValue(e&&e.createdBy===me,'Doar organizatorul poate extrage numele.',403);requireValue(!e.assignments,'Numele au fost deja extrase.',409);requireValue(e.participants.every(id=>connected.has(id)),'Fiecare participant trebuie să aibă acces la familie.');e.assignments=santaAssignments(e.participants);break;
    }
    default:throw apiError('Acțiune necunoscută.');
  }
  const result=await db.prepare('UPDATE families SET state_json = ?, revision = revision + 1 WHERE id = ? AND revision = ?').bind(serializeState(state),account.family_id,input.revision).run();
  requireValue(result.meta.changes===1,'Lista s-a schimbat între timp. Încearcă din nou.',409,'stale_revision');
  return stateFor(account,{...family,revision:family.revision+1,state},connected);
}
function invitationView(row){return {id:row.id,email:row.email,status:['queued','sent','uncertain'].includes(row.status)&&row.expires_at<Date.now()?'expired':row.status,delivery:row.delivery,expiresAt:row.expires_at,createdAt:row.created_at};}
async function receivedInvites(user,env){
  const rows=await database(env).prepare("SELECT i.id, i.expires_at, f.id AS family_id, f.name AS family_name, p.display_name AS inviter_name FROM invitations i JOIN families f ON f.id = i.family_id LEFT JOIN user_profiles p ON p.user_id = i.created_by WHERE i.email = ? AND i.status IN ('queued','sent','uncertain') AND i.expires_at > ? AND NOT EXISTS (SELECT 1 FROM family_memberships m WHERE m.family_id = i.family_id AND m.user_id = ?) ORDER BY i.created_at DESC LIMIT 50").bind(user.email,Date.now(),user.userId).all();return {invitations:rows.results};
}
async function listInvites(account,env){
  ownerOnly(account);const db=database(env);
  const [invites,people]=await db.batch([db.prepare('SELECT * FROM invitations WHERE family_id = ? ORDER BY created_at DESC LIMIT 100').bind(account.family_id),db.prepare('SELECT user_id, member_id, email, role FROM family_memberships WHERE family_id = ?').bind(account.family_id)]);
  return {invitations:invites.results.map(invitationView),accounts:people.results,mailReady:!!(env.RESEND_API_KEY&&env.INVITE_FROM),enabled:env.FAMILY_INVITES_ENABLED==='true'};
}
async function createInvite(account,env,input){
  ownerOnly(account);requireValue(env.FAMILY_INVITES_ENABLED==='true','Invitațiile nu sunt activate momentan.',503,'invite_setup_required');
  const db=database(env),email=cleanEmail(input.email),id=input.requestId,delivery=input.delivery==='email'?'email':'manual';
  requireValue(uuid(id),'Cerere invalidă.');
  if(delivery==='email')requireValue(env.RESEND_API_KEY&&env.INVITE_FROM,'Trimiterea automată nu este configurată. Poți trimite invitația din e-mailul tău.',503,'mail_setup_required');
  const token=await invitationToken(id,env),url=inviteURL(env,id,token),family=await familyFor(account,env);
  requireValue(!await db.prepare('SELECT user_id FROM family_memberships WHERE family_id = ? AND email = ?').bind(account.family_id,email).first(),'Această adresă face deja parte din familie.',409);
  let existing=await db.prepare('SELECT * FROM invitations WHERE id = ?').bind(id).first();
  if(existing){
    requireValue(existing.family_id===account.family_id&&existing.email===email&&existing.delivery===delivery,'Cererea nu corespunde invitației.',409);
    requireValue(['queued','sent','uncertain'].includes(existing.status)&&existing.expires_at>Date.now(),'Invitația nu mai este activă. Creează una nouă.',409);
    if(existing.status==='sent'||delivery==='manual')return {invitation:invitationView(existing),url:delivery==='manual'?url:undefined};
    requireValue(existing.created_at>Date.now()-23*3600000,'Anulează invitația și creează una nouă înainte de retrimitere.',409);
  }else{
    await takeLimit(env,'invites:'+account.user_id,30,3600000);await takeLimit(env,'invite-email:'+account.family_id+':'+await hashToken(email),2,600000);
    const now=Date.now();
    await db.batch([
      db.prepare("UPDATE invitations SET status = 'revoked' WHERE family_id = ? AND email = ? AND status IN ('queued','sent','uncertain')").bind(account.family_id,email),
      db.prepare('INSERT INTO invitations (id, family_id, email, member_id, token_hash, created_by, created_at, expires_at, status, delivery) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id,account.family_id,email,'',await hashToken(token),account.user_id,now,now+3*DAY,'queued',delivery)
    ]);existing=await db.prepare('SELECT * FROM invitations WHERE id = ?').bind(id).first();
  }
  if(delivery==='manual')return {invitation:invitationView(existing),url,familyName:family.name};
  let response;
  try{response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'family-invite/'+id},body:JSON.stringify({from:env.INVITE_FROM,to:[email],subject:'Invitație · Un strop de magie',text:`Ai fost invitat în familia „${family.name}” din Un strop de magie.\n\nAcceptă invitația: ${url}\n\nConectează-te cu adresa ${email} și confirmă numele tău. Linkul expiră în 3 zile. Dacă nu te așteptai la invitație, o poți ignora.`}),signal:AbortSignal.timeout(10000)});}
  catch{await db.prepare("UPDATE invitations SET status = 'uncertain' WHERE id = ? AND status = 'queued'").bind(id).run();throw apiError('Serviciul de e-mail nu a confirmat trimiterea. Poți reîncerca aceeași invitație; nu trimitem duplicate.',502,'delivery_uncertain');}
  let result;try{result=await response.json()}catch{result={}}
  if(!response.ok||!result.id){await db.prepare("UPDATE invitations SET status = ? WHERE id = ? AND status IN ('queued','uncertain')").bind(response.status>=500?'uncertain':'failed',id).run();throw apiError('Serviciul de e-mail nu a confirmat trimiterea. Verifică expeditorul sau încearcă mai târziu.',502,'mail_failed');}
  await db.prepare("UPDATE invitations SET status = 'sent', provider_id = ? WHERE id = ? AND status IN ('queued','uncertain')").bind(String(result.id).slice(0,100),id).run();
  return {invitation:invitationView({...existing,status:'sent'}),acceptedByProvider:true};
}
async function validInvite(request,env,input){
  const user=requireIdentity(request);requireValue(uuid(input.id),'Invitație invalidă.',410);await takeLimit(env,'accept:'+user.userId,40,600000);
  const row=await database(env).prepare('SELECT * FROM invitations WHERE id = ?').bind(input.id).first();
  requireValue(row,'Invitația nu mai este disponibilă.',410,'invite_expired');
  if(input.token!==undefined){requireValue(typeof input.token==='string'&&/^[\da-f]{64}$/.test(input.token)&&equalToken(row.token_hash,await hashToken(input.token)),'Invitație invalidă.',410,'invite_expired');}
  requireValue(row.email===user.email,'Conectează-te cu adresa de e-mail care a primit invitația.',403,'invite_email_mismatch');
  const membership=await database(env).prepare('SELECT member_id FROM family_memberships WHERE family_id = ? AND user_id = ?').bind(row.family_id,user.userId).first();
  if(row.status==='accepted'&&row.accepted_by===user.userId&&membership)return {row,user,alreadyMember:true};
  requireValue(['queued','sent','uncertain'].includes(row.status)&&row.expires_at>Date.now(),'Invitația a expirat, a fost anulată sau a fost deja folosită.',410,'invite_expired');
  return {row,user,alreadyMember:!!membership};
}
async function previewInvite(request,env,input){
  const {row,alreadyMember}=await validInvite(request,env,input),db=database(env);
  const family=await db.prepare('SELECT name FROM families WHERE id = ?').bind(row.family_id).first(),inviter=await db.prepare('SELECT display_name FROM user_profiles WHERE user_id = ?').bind(row.created_by).first();
  return {id:row.id,familyId:row.family_id,familyName:family.name,inviterName:inviter?.display_name||'Organizator',email:row.email,expiresAt:row.expires_at,alreadyMember};
}
async function acceptInvite(request,env,input){
  const {row,user,alreadyMember}=await validInvite(request,env,input),db=database(env),profile=await requireProfile(user,env);
  if(alreadyMember)return {familyId:row.family_id};
  const count=await db.prepare('SELECT COUNT(*) AS n FROM family_memberships WHERE user_id = ?').bind(user.userId).first();requireValue(count.n<20,'Ai atins limita de familii.',422);
  for(let attempt=0;attempt<3;attempt++){
    const family=await db.prepare('SELECT * FROM families WHERE id = ?').bind(row.family_id).first(),state=JSON.parse(family.state_json);
    requireValue(state.members.length<50,'Familia a atins limita de liste.',422);
    const id='p'+crypto.randomUUID(),now=Date.now();state.members.push(memberRecord({id,name:profile.display_name,color:state.members.length%4}));
    const results=await db.batch([
      db.prepare("UPDATE families SET state_json = ?, revision = revision + 1 WHERE id = ? AND revision = ? AND EXISTS (SELECT 1 FROM invitations WHERE id = ? AND email = ? AND expires_at > ? AND status IN ('queued','sent','uncertain')) AND NOT EXISTS (SELECT 1 FROM family_memberships WHERE family_id = ? AND (user_id = ? OR email = ?))").bind(serializeState(state),row.family_id,family.revision,row.id,user.email,now,row.family_id,user.userId,user.email),
      db.prepare("INSERT INTO family_memberships (family_id, user_id, member_id, email, role, joined_at) SELECT ?, ?, ?, ?, 'member', ? WHERE EXISTS (SELECT 1 FROM families f, json_each(f.state_json, '$.members') m WHERE f.id = ? AND f.revision = ? AND json_extract(m.value, '$.id') = ?)").bind(row.family_id,user.userId,id,user.email,now,row.family_id,family.revision+1,id),
      db.prepare("UPDATE invitations SET status = 'accepted', accepted_by = ? WHERE id = ? AND EXISTS (SELECT 1 FROM family_memberships WHERE family_id = ? AND user_id = ?)").bind(user.userId,row.id,row.family_id,user.userId)
    ]);
    if(results[1].meta.changes===1)return {familyId:row.family_id};
    if(await db.prepare('SELECT user_id FROM family_memberships WHERE family_id = ? AND user_id = ?').bind(row.family_id,user.userId).first())return {familyId:row.family_id};
    const current=await db.prepare('SELECT status, expires_at FROM invitations WHERE id = ?').bind(row.id).first();
    requireValue(current&&['queued','sent','uncertain'].includes(current.status)&&current.expires_at>Date.now(),'Invitația nu mai este disponibilă.',410,'invite_expired');
  }
  throw apiError('Familia s-a actualizat între timp. Încearcă din nou.',409,'stale_revision');
}
async function privateImage(request,env,path){
  const parts=path.split('/'),familyId=parts.length===1?LEGACY_FAMILY_ID:parts[0],id=parts.at(-1);
  requireValue(parts.length<=2&&uuid(id),'Imagine indisponibilă.',404);
  const account=await accountFor(request,env,familyId),family=await familyFor(account,env),connected=await membershipIds(familyId,env);
  const dto=stateFor(account,family,connected),url='/api/images/'+path;
  requireValue(dto.gifts.some(g=>g.imageUrl===url),'Imagine indisponibilă.',404);
  const object=await env.BUCKET?.get(familyId+'/'+id);requireValue(object,'Imagine indisponibilă.',404);
  return new Response(object.body,{headers:{'Content-Type':object.httpMetadata?.contentType||'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
async function familyAPI(request,env){
  const path=new URL(request.url).pathname;if(!path.startsWith('/api/'))return null;
  try{
    if(path==='/api/session'&&request.method==='GET')return apiJSON(await session(request,env));
    if(path==='/api/invitations/received'&&request.method==='GET')return apiJSON(await receivedInvites(requireIdentity(request),env));
    if(path==='/api/family'&&request.method==='GET')return apiJSON(await readFamily(await accountFor(request,env),env));
    if(path==='/api/invitations'&&request.method==='GET')return apiJSON(await listInvites(await accountFor(request,env),env));
    if(path.startsWith('/api/images/')&&request.method==='GET')return await privateImage(request,env,path.slice('/api/images/'.length));
    if(path==='/api/link-preview'){const a=await accountFor(request,env);checkMutation(request);await takeLimit(env,'product:'+a.user_id,90,600000);return null;}
    checkMutation(request);const user=requireIdentity(request),input=await readInput(request);
    if(path==='/api/account/prepare')return apiJSON(await prepareAccount(user,env));
    if(path==='/api/account/profile')return apiJSON(await saveAccountProfile(user,env,input));
    if(path==='/api/families/create')return apiJSON(await createFamily(user,env,input));
    if(path==='/api/invitations/preview')return apiJSON(await previewInvite(request,env,input));
    if(path==='/api/invitations/accept')return apiJSON(await acceptInvite(request,env,input));
    const account=await accountFor(request,env);
    if(path==='/api/family/action'){await takeLimit(env,'write:'+account.user_id,120,600000);return apiJSON(await mutateFamily(account,env,input));}
    if(path==='/api/invitations/create')return apiJSON(await createInvite(account,env,input));
    if(path==='/api/invitations/revoke'){ownerOnly(account);requireValue(uuid(input.id),'Invitație invalidă.');await database(env).prepare("UPDATE invitations SET status = 'revoked' WHERE id = ? AND family_id = ? AND status != 'accepted'").bind(input.id,account.family_id).run();return apiJSON({ok:true});}
    if(path==='/api/accounts/revoke'){ownerOnly(account);requireValue(typeof input.userId==='string'&&input.userId!==account.user_id,'Contul organizatorului nu poate fi eliminat.');await database(env).prepare("DELETE FROM family_memberships WHERE user_id = ? AND family_id = ? AND role != 'owner'").bind(input.userId,account.family_id).run();return apiJSON({ok:true});}
    if(path==='/api/santa/reveal'){const family=await familyFor(account,env),e=family.state.santaExchanges.find(e=>e.id===input.id);requireValue(e?.assignments&&e.participants.includes(account.member_id),'Nu ai un nume extras în acest grup.',403);return apiJSON({recipient:e.assignments[account.member_id]});}
    throw apiError('Pagina nu există.',404);
  }catch(error){return apiJSON({error:error.status?error.message:'Nu am putut salva acum. Încearcă din nou.',code:error.code||'server_error'},error.status||500);}
}
export {familyAPI,identity,stateFor,santaAssignments};
