const params=new URLSearchParams(location.search),live=params.get('mode')==='live',teacher=params.get('view')==='teacher',offline=params.get('view')==='offline'||location.pathname.endsWith('/offline.html');
let sid=params.get('s')||'',key='',offset=0,db,auth,user,stops=[],session,people=[],my=null,uid='',plan=null;
const now=()=>Date.now()+offset;
const randomKey=(n=12)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>v.toString(16).padStart(2,'0')).join('');
const demoKey=id=>'SIM.demo.2.'+id, readLocal=(k,d=null)=>JSON.parse(localStorage.getItem(k)||JSON.stringify(d));
function initial(room){return {room,open:true,stage:'collect',step:-1,end:0,paused:false,left:0,durations:[...O.seconds],created:Date.now()}}
function path(col,id){let root=db.collection('sessions').doc(sid);return col?root.collection(col).doc(id):root}
function demo(){return readLocal(demoKey(sid))}
function mutate(fn){let d=demo();if(!d)throw Error('授業が見つかりません');fn(d);localStorage.setItem(demoKey(sid),JSON.stringify(d));refreshDemo()}
function refreshDemo(){if(live||!sid)return;let d=demo();if(!d)return;let old=session;session=d.s;people=teacher?Object.values(d.p):[];my=key?d.p[key]:null;plan=teacher?d.plan:null;if(!teacher&&draft&&old&&JSON.stringify(old)!==JSON.stringify(session))commitTransition();onData();if(!teacher&&draft&&JSON.stringify(old)!==JSON.stringify(session))student()}
function watch(ref,fn){stops.push(ref.onSnapshot({includeMetadataChanges:true},s=>{if(s.metadata.hasPendingWrites)return;if(s.metadata.fromCache){if($('connection'))$('connection').textContent='接続を確認中です。表示は前回同期時の状態です。';return}if($('connection'))$('connection').textContent='';fn(s)},err=>message('同期できません。接続・参加資格を確認してください。 '+err.code)))}
function stop(){stops.splice(0).forEach(f=>f())}
async function loadCloud(){
 if(!window.FIREBASE_CONFIG)await new Promise((ok,no)=>{let script=document.createElement('script');script.src='config.js';script.onload=ok;script.onerror=()=>no(Error('公開済みのconfig.jsを確認してください'));document.head.append(script)});
 if(!window.FIREBASE_CONFIG?.projectId)throw Error('本番設定が必要です。教員用マニュアルの初期設定を確認してください。');
 for(let mod of ['app','auth','firestore'])await new Promise((ok,no)=>{let s=document.createElement('script');s.src='https://www.gstatic.com/firebasejs/10.14.1/firebase-'+mod+'-compat.js';s.onload=ok;s.onerror=()=>no(Error('Firebaseに接続できません'));document.head.append(s)});
 firebase.initializeApp(window.FIREBASE_CONFIG);db=firebase.firestore();auth=firebase.auth();
 await new Promise(ok=>{let unsub=auth.onAuthStateChanged(u=>{user=u;unsub();ok()})});
}
async function calibrate(){
 if(!live)return;let ref=teacher?db.collection('clocks').doc(uid):path('members',uid);
 let start=Date.now();await ref.set({clock:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
 let snap=await ref.get({source:'server'});offset=snap.data().clock.toMillis()-(start+Date.now())/2;
}
async function rooms(){
 if(live){let q=await db.collection('sessions').get();return q.docs.map(d=>({id:d.id,...d.data()}))}
 return Object.keys(localStorage).filter(k=>k.startsWith(demoKey(''))).map(k=>({id:k.slice(demoKey('').length),...readLocal(k).s}));
}
async function create(room,n=60){
 if(!Number.isInteger(n)||n<1||n>90)throw Error('参加上限は1〜90人で指定してください');
 let id=randomKey(),s={...initial(room),format:2,invite:randomKey(16),nextNum:n+1},p={};for(let i=1;i<=n;i++){let id=randomKey(8);p[id]={id,num:i,owner:'',excluded:false,...blank()}}
 if(live){let root=db.collection('sessions').doc(id),b=db.batch();b.set(root,s);for(let v of Object.values(p)){b.set(root.collection('slots').doc(v.id),v);b.set(root.collection('invites').doc(s.invite).collection('free').doc(v.id),{num:v.num})}await b.commit()}
 else localStorage.setItem(demoKey(id),JSON.stringify({s,p,plan:null,results:{}}));
 return id;
}
async function extraTicket(){
 let id=randomKey(8);
 const slot=num=>({id,num,owner:'',excluded:false,...blank()});
 if(live){await db.runTransaction(async tx=>{let ref=path(),s=(await tx.get(ref)).data();if(s.stage!=='collect'||s.nextNum>90)throw Error('参加券を追加できません');tx.set(path('slots',id),slot(s.nextNum));if(s.format===2)tx.set(free(s.invite).doc(id),{num:s.nextNum});tx.update(ref,{nextNum:s.nextNum+1})})}
 else mutate(d=>{if(d.s.nextNum>90)throw Error('参加券は90枚までです');d.p[id]=slot(d.s.nextNum++)});
}
async function sessionUpdate(obj){
 if(live){let expected=session;await db.runTransaction(async tx=>{let snap=await tx.get(path()),current=snap.data();if(!current||['stage','step','end','paused','open','left'].some(k=>current[k]!==expected[k]))throw Error('別の操作で授業の状態が変わりました。画面を確認してください');tx.update(path(),obj);if(obj.stage==='collect')tx.delete(path('private','plan'))})}else mutate(d=>{Object.assign(d.s,obj);if(obj.stage==='collect')d.plan=null});
}
async function observe(){
 stop();if(!live){refreshDemo();return}
 watch(path(),s=>{let previous=session;session=s.data();if(!session){stop();screen(pane('授業は終了しました',''));return}if(!teacher&&my&&draft&&previous)commitTransition();onData();if(!teacher&&my&&draft)student()});
 if(teacher){watch(path().collection('slots'),q=>{people=q.docs.map(d=>d.data());onData()});watch(path('private','plan'),s=>{plan=s.exists?{...s.data(),teams:s.data().teams.map(t=>t.ids)}:null;onData()})}
 else watch(path('slots',key),s=>{my=s.data();onData()});
}
function free(invite){return path('invites',invite).collection('free')}
function sharedURL(){return url('student')+(session.format===2?'&room='+encodeURIComponent(session.room)+'#join-'+session.invite:'')}
async function joinShared(invite,nick){
 if(!/^[0-9a-f]{32}$/.test(invite))throw Error('教室のQRコードを読み取り直してください');
 let slot;
 if(live){
  if(auth.currentUser&&!auth.currentUser.isAnonymous)throw Error('学生用には別のブラウザをお使いください');
  if(!auth.currentUser)await auth.signInAnonymously();
  uid=auth.currentUser.uid;
  let member=path('members',uid);
  const existing=await member.get({source:'server'});
  if(existing.exists)slot=existing.data().slot;
  else{
   for(let attempt=0;attempt<16&&!slot;attempt++){
    if(!nick.trim())throw Error('ニックネームを入力して再参加してください');
    const pool=free(invite).orderBy(firebase.firestore.FieldPath.documentId());
    let seats=await pool.startAt(randomKey(8)).limit(4).get({source:'server'});
    if(seats.empty)seats=await pool.limit(4).get({source:'server'});
    if(seats.empty)throw Error('参加上限に達しました。先生にお知らせください。');
    const seat=seats.docs[crypto.getRandomValues(new Uint32Array(1))[0]%seats.size];
    slot=await db.runTransaction(async tx=>{
     const joined=await tx.get(member);if(joined.exists)return joined.data().slot;
     const available=await tx.get(seat.ref);if(!available.exists)return null;
     tx.update(path('slots',seat.id),{owner:uid,nick});
     tx.set(member,{slot:seat.id,gate:invite,clock:firebase.firestore.FieldValue.serverTimestamp()});
     tx.delete(seat.ref);return seat.id;
    });
   }
   if(!slot)throw Error('登録が集中しています。もう一度「授業に参加する」を押してください。');
  }
 }else{
  uid=sessionStorage.getItem('demo.uid')||randomKey();sessionStorage.setItem('demo.uid',uid);
  mutate(d=>{if(d.s.invite!==invite)throw Error('この授業のQRコードを確認してください');
   const old=Object.values(d.p).find(p=>p.owner===uid);if(old){slot=old.id;return}
   if(!d.s.open||d.s.stage!=='collect')throw Error('参加受付は終了しています');
   let p=Object.values(d.p).find(p=>!p.owner);if(!p)throw Error('参加上限に達しました');slot=p.id;Object.assign(p,{owner:uid,nick});
  })
 }
 key=slot;localStorage.setItem('SIM.join.'+live+sid,key);await calibrate();await observe()
}
async function join(token,nick){
 if(!sid||!token)throw Error('授業URLと個別参加券を確認してください');
 if(live){
 if(auth.currentUser&&!auth.currentUser.isAnonymous)throw Error('学生の体験には別のブラウザまたはプライベートウィンドウをお使いください');if(!auth.currentUser)await auth.signInAnonymously();uid=auth.currentUser.uid;
 let ref=path('members',uid),m=await ref.get({source:'server'});
 if(m.exists){if(m.data().slot!==token)throw Error('このブラウザでは別の参加券を使用済みです')}
 else{let b=db.batch();b.update(path('slots',token),{owner:uid,nick});b.set(ref,{slot:token,clock:firebase.firestore.FieldValue.serverTimestamp()});await b.commit()}
 }else{let p=demo()?.p[token];if(!p||(!p.owner&&!demo().s.open))throw Error('参加券または受付状態を確認してください');uid=sessionStorage.getItem('demo.uid')||randomKey();sessionStorage.setItem('demo.uid',uid);if(p.owner&&p.owner!==uid)throw Error('使用済みの参加券です');mutate(d=>Object.assign(d.p[token],{owner:uid,nick:nick||p.nick}))}
 key=token;localStorage.setItem('SIM.join.'+live+sid,key);await calibrate();await observe()
}
async function patchPerson(id,obj){if(live&&obj.owner==='proxy'&&session.format===2){
 await db.runTransaction(async tx=>{const ref=path('slots',id),snap=await tx.get(ref);
 if(snap.data().owner&&snap.data().owner!=='proxy')throw Error('登録状況が変わりました');
 tx.update(ref,obj);tx.delete(free(session.invite).doc(id))})
 }else if(live)await path('slots',id).update(obj);else mutate(d=>Object.assign(d.p[id],obj))}
async function savePlan(obj){
 let version=randomKey(),expected=plan?.version||null,packed={...obj,version,teams:obj.teams.map(ids=>({ids}))};
 if(live)await db.runTransaction(async tx=>{
  let root=await tx.get(path()),ref=path('private','plan'),old=await tx.get(ref);
  if(root.data().stage!=='locked'||root.data().round!==session.round||(old.data()?.version||null)!==expected)throw Error('編成条件が変わりました。最新の状態を確認してください');
  tx.set(ref,packed);
 });else mutate(d=>d.plan={...obj,version})
}
async function publish(){
 if(session.stage!=='locked'||!plan)throw Error('回答を締め切り、編成を確認してください');
 let results={};plan.teams.forEach((t,i)=>{let m=t.map(id=>people.find(p=>p.id===id));let res={table:i+1,...summary(m)};for(let id of t)results[id]=res});
 if(live){let version=plan.version;await db.runTransaction(async tx=>{
 let root=await tx.get(path()),candidate=await tx.get(path('private','plan'));
 if(root.data().stage!=='locked'||candidate.data()?.version!==version)throw Error('編成案が変わりました。最新の内容を確認してください');
 for(let p of people){let ref=path('results',p.id);if(results[p.id])tx.set(ref,results[p.id]);else tx.delete(ref)}
 tx.update(path(),{stage:'published',open:false})
 })}
 else mutate(d=>{d.results=results;d.s.stage='published';d.s.open=false})
}
async function getResult(){return live?(await path('results',key).get({source:'server'})).data():demo().results[key]}
async function erase(){
 if(!live){localStorage.removeItem(demoKey(sid));return}
 await sessionUpdate({open:false,stage:'ended'});
 if(session.format===2){let q=await free(session.invite).get(),b=db.batch();q.forEach(v=>b.delete(v.ref));await b.commit()}
 for(let col of ['slots','results','private','members']){let docs=await path().collection(col).get(),b=db.batch();docs.forEach(d=>b.delete(d.ref));await b.commit()}
 await path().delete()
}

