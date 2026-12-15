// Exercise the live joinShared client against a local, serializable transaction model.
// The model does not evaluate Security Rules, latency or Firebase retries.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const source=fs.readFileSync(path.resolve(__dirname,'../store.js'),'utf8');
const gate='f'.repeat(32), base='sessions/class/',docs=new Map(),u=base+'invites/'+gate+'/free/';
let tail=Promise.resolve(),reads=0;
const get=p=>{reads++;return{exists:docs.has(p),data:()=>docs.get(p),id:p.split('/').at(-1),ref:ref(p)}};
const ref=p=>({p,get:async()=>get(p),collection:n=>col(p+'/'+n)});
function col(p,start='',limit=Infinity){return {doc:k=>ref(p+'/'+k),orderBy:()=>col(p),startAt:k=>col(p,k),limit:n=>col(p,start,n),get:async()=>{
 if(p+'/'!==u||!docs.get('sessions/class').open)throw Error('受付終了・無効なURL');
 let list=[...docs.keys()].filter(k=>k.startsWith(p+'/')&&k.split('/').at(-1)>=start).sort().slice(0,limit).map(get);return {size:list.length,empty:!list.length,docs:list};
}}}
const db={collection:col,runTransaction:fn=>{const task=tail.then(async()=>{let changes=[];const v=await fn({get:r=>Promise.resolve(get(r.p)),update:(r,x)=>changes.push(()=>docs.set(r.p,{...docs.get(r.p),...x})),set:(r,x)=>changes.push(()=>docs.set(r.p,x)),delete:r=>changes.push(()=>docs.delete(r.p))});changes.forEach(f=>f());return v});tail=task.catch(()=>{});return task}};
function join(id,code=gate){const ctx=vm.createContext({crypto,location:new URL('https://example.test/?mode=live&s=class'),URLSearchParams,localStorage:{setItem(){}},testDB:db,identity:id,firebase:{firestore:{FieldValue:{serverTimestamp:()=>1},FieldPath:{documentId:()=>1}}}});return vm.runInContext(source+";db=testDB;auth={currentUser:{isAnonymous:true,uid:identity}};calibrate=async()=>{};observe=async()=>{};joinShared('"+code+"','架空').then(()=>key)",ctx)}
(async()=>{for(let trial=0;trial<6;trial++){docs.clear();docs.set('sessions/class',{open:true});for(let i=0;i<60;i++){let k=crypto.randomUUID().replaceAll('-','').slice(0,16);docs.set(u+k,{num:i+1});docs.set(base+'slots/'+k,{num:i+1,owner:''})}
 await assert.rejects(()=>join('invalid','0'.repeat(32)));
 let ids=await Promise.all(Array.from({length:60},(_,i)=>join('u'+i)));
 assert.equal(new Set(ids).size,60);assert.equal(new Set(ids.map(k=>docs.get(base+'slots/'+k).num)).size,60);assert.equal(await join('u0'),ids[0]);await assert.rejects(()=>join('overflow'));docs.set('sessions/class',{open:false});await assert.rejects(()=>join('late'));assert.equal(await join('u1'),ids[1]);
}console.log('PASS 6 × 60 concurrent enrollment requests, unique numbers, same-UID recovery, full/closed/invalid admission; model read count '+reads)})().catch(e=>{console.error(e);process.exitCode=1})
