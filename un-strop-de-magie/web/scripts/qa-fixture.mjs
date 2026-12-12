// Local-only, explicit opt-in test identities. This file is not bundled into
// the Worker. It never uses production credentials, records, or email services.
import {readFile,readdir} from 'node:fs/promises';
import {makeDB} from '../tests/helpers/local-d1.mjs';
export async function makeFixture(){
  let schema='';for(const name of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')).sort())schema+=await readFile('drizzle/'+name,'utf8')+'\n';
  const DB=makeDB(schema),objects=new Map(),env={DB,APP_ORIGIN:'https://qa.example.invalid',INVITE_SIGNING_KEY:'local-test-only-signing-key-with-32-characters',FAMILY_INVITES_ENABLED:'true',BUCKET:{async put(k,b,m){objects.set(k,{body:b,httpMetadata:m.httpMetadata})},async get(k){return objects.get(k)}}};
  const state={members:[{id:'qa-owner-person',name:'Ana Test',fullName:'Ana Test',color:0},{id:'qa-child-list',name:'Lista copilului',fullName:'Lista copilului',color:2}],gifts:[],reservations:[],santaExchanges:[]};
  DB.sqlite.prepare('INSERT INTO families (id, name, owner_user_id, state_json, revision, created_at) VALUES (?, ?, ?, ?, 1, 1)').run('family','Familia de test','qa-owner',JSON.stringify(state));
  DB.sqlite.prepare('INSERT INTO family_accounts (user_id, family_id, member_id, email, role, joined_at) VALUES (?, ?, ?, ?, ?, 1)').run('qa-owner','family','qa-owner-person','owner@example.test','owner');
  const users={owner:{id:'qa-owner',email:'owner@example.test'},new:{id:'qa-new',email:'new@example.test'},other:{id:'qa-other',email:'other@example.test'}};
  return {env,users};
}
