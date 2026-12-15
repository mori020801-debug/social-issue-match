// Simulated clients exercise the app and storage adapter. No browser or Firebase is used.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
process.chdir(path.join(__dirname,'..'));
function storage(){let store={};for(let [k,f] of Object.entries({getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k]}))Object.defineProperty(store,k,{value:f});return store}
const localStorage=storage();
function client(view,id='',shared=storage()){
 let nodes={},get=id=>nodes[id]||=({innerHTML:'',textContent:'',value:'',classList:{toggle(){}},scrollIntoView(){}});
 const document={getElementById:id=>['app','notice','mode'].includes(id)||Object.values(nodes).some(n=>n.innerHTML.includes('id="'+id+'"'))?get(id):null,addEventListener(){}};
 let env={document,localStorage,sessionStorage:shared,URLSearchParams,URL,location:new URL('https://example.test/index.html?mode=demo&view='+view+'&s='+id),crypto,Date,Math,console,structuredClone,navigator:{onLine:true},confirm:()=>true,setInterval(){},setTimeout(){},clearTimeout(){},window:{addEventListener(){}}};
 let ctx=vm.createContext(env);for(let f of ['data/catalog.js','options.js','match.js','csv.js','vendor/qr.js','store.js','ui.js','admin.js','actions.js'])vm.runInContext(fs.readFileSync(f,'utf8').replace('main().catch(', 'Promise.resolve().catch('),ctx);
 return {run:code=>vm.runInContext(code,ctx),get,shared};
}
(async()=>{
 let t=client('teacher'),ids=[];
 for(let r of ['WED2','THU1','THU2'])ids.push(await t.run("create('"+r+"')"));
 for(let [idx,id] of ids.entries()){
 await t.run("openRoom('"+id+"')");let tokens=t.run('people.map(p=>p.id)'),gate=t.run('session.invite');
 let clients=Array.from(tokens,()=>client('student',id));
 await Promise.all(clients.map((c,i)=>c.run("joinShared('"+gate+"','学生"+i+"')")));
 t.run('refreshDemo()');assert.equal(t.run('listed().length'),60);await t.run("action('start')");clients.forEach(c=>c.run('refreshDemo()'));
 await t.run("action('extend:30')");await t.run("action('pause')");assert.ok(t.run('session.paused'));await t.run("action('pause')");
 assert.equal(t.run('current().i'),1);assert.equal(t.run('listed().filter(p=>completed(p,0)).length'),60);
 let c=clients[0];await c.run("action('ready')");t.run('refreshDemo()');assert.equal(t.run("listed().filter(p=>completed(p,1)).length"),1);await c.run("action('unwait')");t.run('refreshDemo()');assert.equal(t.run("listed().filter(p=>completed(p,1)).length"),0);
 await c.run("action('pick:issues:Q01')");let reload=client('student',id,c.shared);await reload.run("joinShared('"+gate+"','')");assert.equal(reload.run('draft.issues[0]'),'Q01');clients[0]=reload;
 for(let s=2;s<=6;s++){
  await t.run("action('next')");clients.forEach(c=>c.run('refreshDemo()'));
  let first=clients[0];
  if(s===2)await first.run("action('pick:approach:直接支援')"); 
  if(s===3){await first.run("action('pick:value:貢献')");await first.run("action('pick:value:協調')")}
  if(s===4){await first.run("action('pick:will:料理')");await first.run("action('pick:can:情報収集')")}
  if(s===5){await first.run("action('pick:role:調べる')");await first.run("action('pick:tryRole:つなぐ')");await first.run("action('axis:0:3')");assert.equal(first.run("draft.style.join('|')"),'3|0|0|0|0')}
 }
 await clients[0].run("action('edit:2')");await clients[0].run("action('pick:approach:直接支援')");await clients[0].run("action('review')");

 await Promise.all(clients.map(async(c,i)=>{c.run('refreshDemo()');await c.run("action('edit:2')");for(let k of ['直接支援','情報発信・啓発','調査・研究'])await c.run("action('pick:approach:"+k+"')");await assert.rejects(()=>c.run("action('pick:approach:イベント・体験')"));await c.run("action('review')");await c.run("action('submit')");assert.ok(c.run('my.submitted'));}));
 t.run('refreshDemo()');assert.equal(t.run('listed().filter(p=>p.submitted).length'),60);await t.run("action('lock')");
 for(let [k,v] of Object.entries({w0:50,w1:20,w2:20,w3:10,size:6,seed:13}))t.get(k).value=v;
 await t.run("action('match')");let plan=t.run('plan.teams');assert.equal(plan.flat().length,60);
 t.get('moveId').value=plan[0][0];t.get('swapId').value=plan[1][0];await t.run("action('swap')");assert.equal(t.run('plan.teams[0][0]'),plan[1][0]);
 assert.equal(c.run('Object.keys(demo().results).length'),0);await t.run("action('publish')");for(let c of clients){c.run('refreshDemo()');let r=await c.run('getResult()');assert.ok(r.table&&r.size===6);assert.ok(!('nick' in r))}
 assert.equal(t.run('importAnswers(exportAnswers(listed())).length'),60);
 assert.equal(t.run('qr("https://example.test/").includes("<svg")'),true);
 }
 await t.run("openRoom('"+ids[0]+"')");await t.run('erase()');assert.equal((await t.run('rooms()')).length,2);
 for(let id of ids.slice(1)){await t.run("openRoom('"+id+"')");assert.equal(t.run('listed().length'),60);assert.equal(t.run('session.stage'),'published')}
 let retry=client('student','timing');
 retry.run("sid='timing';key='local';draft=blank();draft.nick='架空';dirty=true;patchPerson=async()=>{throw Error('接続中断')}");
 await assert.rejects(()=>retry.run('flush(true)'));assert.equal(retry.run('draft.submitted'),false);assert.equal(retry.run('dirty'),true);
 retry.run("patchPerson=async(id,payload)=>{my=payload}");
 await retry.run('flush(true)');assert.equal(retry.run('my.submitted'),true);assert.equal(retry.run('dirty'),false);
 console.log('PASS 3 isolated sessions × 60 simulated clients; claims, controls, local draft recovery, seven phases, caps, explicit submit, manual swap, publication, QR creation, CSV, isolated deletion.');
})().catch(e=>{console.error(e);process.exitCode=1});

