import {DatabaseSync} from 'node:sqlite';
export function makeDB(schema){
  const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');sqlite.exec(schema);let queue=Promise.resolve();
  return {sqlite,prepare(sql){const make=values=>({async first(){const row=sqlite.prepare(sql).get(...values);return row?{...row}:null},async all(){return {results:sqlite.prepare(sql).all(...values).map(x=>({...x}))}},async run(){if(/^SELECT\b/i.test(sql.trim()))return {results:sqlite.prepare(sql).all(...values).map(x=>({...x})),meta:{changes:0}};const result=sqlite.prepare(sql).run(...values);return {success:true,meta:{changes:Number(result.changes)}}},bind(...values){return make(values)}});return make([])},batch(statements){const work=queue.then(async()=>{sqlite.exec('BEGIN');try{const results=[];for(const stmt of statements)results.push(await stmt.run());sqlite.exec('COMMIT');return results}catch(e){sqlite.exec('ROLLBACK');throw e}});queue=work.catch(()=>{});return work}};
}
