let roomList=[],editing=false,offlineRows=[],offlineTeams=null;
const roomNames={WED2:'水曜日2限',THU1:'木曜日1限',THU2:'木曜日2限'};
const listed=()=>people.filter(p=>p.owner).sort((a,b)=>a.num-b.num);
function answered(p){
 return Boolean(p.submitted||['issues','approach','value','will','can','role','tryRole'].some(k=>p[k]?.length)
  ||p.style?.some(Boolean)||p.other||p.canText||p.willText||p.states?.slice(1).some(v=>['ready','saved','editing'].includes(v)));
}
function targets(partial){return listed().filter(p=>!p.excluded&&(p.submitted||partial&&answered(p)))}
function targetCount(){const out=$('targetCount');if(!out)return;const n=targets(!!$('partial')?.checked).length;out.textContent='編成対象 '+n+'人 ／ 対象外 '+(listed().length-n)+'人（登録のみ・除外中を含む）'}
document.addEventListener('change',e=>{if(e.target.id==='partial')targetCount()});
const options=(items,getLabel=x=>x)=>items.map(x=>'<option value="'+esc(x)+'">'+esc(getLabel(x))+'</option>').join('');
async function roomMenu(){
 stop();session=null;sid='';roomList=(await rooms()).sort((a,b)=>b.created-a.created);
 screen(pane('授業ルーム','<p>同じ曜日・時限でも、実施回ごとに新しいセッションを作成します。</p>'+roomList.map(r=>'<div class="pickrow">'+btn((roomNames[r.room]||r.room)+'　'+new Date(r.created).toLocaleDateString('ja-JP')+'　'+(r.format===2?'共通QR':'旧・参加券')+'　'+r.id.slice(-5),'open:'+r.id)+'</div>').join(''))+pane('新しい授業を作成','<label>曜日・時限<input id="room" value="WED2" list="rooms" maxlength="40"></label><datalist id="rooms">'+options(Object.keys(roomNames))+'</datalist>'+field('cap','参加上限（1〜90人）',60,'type="number" min="1" max="90"')+btn('新しい授業を作成','new','primary')+Object.keys(roomNames).map(r=>btn(roomNames[r]+'を作成','new:'+r)).join(''))+(live?btn('ログアウト','logout'):''))
}
async function openRoom(id){stop();sid=id;session=null;people=[];plan=null;screen('<p>授業を読み込み中…</p>');await observe()}
function matchControls(){let w=plan?.weights||[50,20,20,10];return '<div class="fields">'+field('size','チームの最大人数',plan?.size||6,'type="number" min="2" max="12"')+field('seed','再現用シード',plan?.seed??13,'type="number"')+'</div><div class="fields">'+['関心','強み・役割','アプローチ','価値観'].map((l,i)=>field('w'+i,l+'の重み',w[i],'type="number" min="0" max="100"')).join('')+'</div><p class="muted">重みは合計に対する比率です。授業用の仮設定です。</p>'}
function settings(){let size=Number($('size').value),seed=Number($('seed').value),weights=[0,1,2,3].map(i=>Number($('w'+i).value));if(!Number.isInteger(size)||size<2||size>12||!Number.isInteger(seed)||weights.some(w=>!Number.isFinite(w)||w<0||w>100)||!weights.some(Boolean))throw Error('人数・シード・重みを確認してください');return {size,seed,weights}}
function dashboard(){
 if(!session)return;let u=sharedURL();
 screen('<div id="dash"><div class="row"><h1>'+esc(roomNames[session.room]||session.room)+'</h1>'+btn('授業一覧','rooms')+'</div><small>セッション '+esc(sid)+'</small><div id="counts"></div>'+
 pane('授業の進行','<div class="row"><strong id="phase"></strong><b id="clock"></b></div><div id="liveProgress"></div><p id="state"></p>'+btn('回答開始','start','primary')+btn('一時停止／再開','pause')+btn('＋30秒','extend:30')+btn('＋60秒','extend:60')+btn('次のステップ','next')+'<details><summary>各ステップの時間（秒）</summary><p>STEP 1は入室時に完了します。回答タイマーはSTEP 2から開始します。</p><div class="fields">'+O.steps.map((n,i)=>field('dur'+i,n,session.durations[i],'type="number" min="5" max="3600"')).join('')+'</div>'+btn('時間設定を保存','durations')+'</details>')+
 pane('参加受付',btn('受付を開く／閉じる','reception')+btn('QRだけを大きく表示','project')+'<details><summary>学生用URL・受付設定</summary>'+qr(u)+link('学生用URLを開く',u)+'<input readonly aria-label="学生用URL" value="'+esc(u)+'">'+(session.format===2?'<p>参加番号を自動発行します。現在の上限 <span id="seatCapacity">'+esc(session.nextNum-1)+'</span>人</p>':btn('個別参加券を印刷','tickets'))+btn('参加上限を1人追加','extra')+'</details>')+
 pane('回答状況','<div id="perStep"></div><div id="dist"></div><details><summary>参加者・代理入力・個別対応</summary><div id="roster"></div>'+btn('代理登録','proxy')+(live?field('supportCode','再参加の控え（本人が教室で提示）','','autocomplete="off" maxlength="32"')+btn('元の参加記録を確認','findSupport'):'')+'</details>')+
 pane('チーム編成',btn('回答を締め切る','lock')+btn('回答を再開','unlock')+matchControls()+'<label><input type="checkbox" id="partial" '+(plan?.partial?'checked':'')+'>回答途中の学生も含める（登録のみは対象外）</label><p id="targetCount" aria-live="polite"></p>'+btn('自動編成を実行','match','primary')+btn('シードを変えて再編成','rematch')+'<div id="teams"></div>'+btn('確認して確定・公開','publish','primary'))+
 pane('データ管理',btn('回答CSV','answers')+btn('チームCSV','teamscsv')+btn('セッション終了','end')+btn('このセッションを削除','erase'))+
 (!live?pane('デモ用の架空データ',field('fakeN','人数',60,'type="number" min="1" max="60"')+btn('架空の回答を追加','generate')):'')+'</div>');telemetry()
}
function telemetry(){
 if(!$('dash')||!session)return;
 targetCount();if($('seatCapacity'))$('seatCapacity').textContent=session.nextNum-1;updateProgress();let rows=listed().filter(p=>!p.excluded),sent=rows.filter(p=>p.submitted).length,started=rows.filter(answered).length;
 $('counts').innerHTML='<div class="metrics">'+[['登録総数',listed().length],['回答中',started-sent],['最終送信済み',sent],['登録のみ',rows.length-started]].map(([l,n])=>'<div><small>'+l+'</small><b>'+n+'</b></div>').join('')+'</div><p>除外中 '+(listed().length-rows.length)+'人 ／ 集計対象 '+rows.length+'人 ／ 送信完了 '+(rows.length?Math.round(sent/rows.length*100):0)+'%</p>';
 $('state').textContent=(session.open?'参加受付中':'受付終了')+' ／ '+({collect:'回答受付',locked:'編成確認中',published:'公開済み',ended:'終了'}[session.stage]);
 let counts=new Map;rows.forEach(p=>p.issues.forEach(id=>counts.set(id,(counts.get(id)||0)+1)));
 $('dist').innerHTML='<details><summary>分野・課題ごとの選択数と進捗</summary>'+[...new Set(ISSUES.map(x=>x.group))].map(g=>{let items=ISSUES.filter(x=>x.group===g&&counts.has(x.id));return '<p><b>'+g+'　'+items.reduce((s,x)=>s+counts.get(x.id),0)+'</b> '+items.map(x=>x.name+' '+counts.get(x.id)).join('、')+'</p>'}).join('')+O.steps.map((x,i)=>esc(x)+'通過 '+rows.filter(p=>i===0?Boolean(p.owner):p.progress>=i+1).length+'人').join(' ／ ')+'</details>';
 $('roster').innerHTML=listed().map(p=>'<div class="pickrow">'+esc(p.num+' '+p.nick)+'　'+esc(statusLine(p))+'　'+esc(p.excluded?'対象外':p.submitted?'送信済み':answered(p)?'回答途中':'登録のみ')+(listed().some(q=>q.id!==p.id&&p.nick&&p.nick===q.nick)?'　同名の登録あり（本人確認）':'')+btn('確認・代理修正','person:'+p.id)+btn(p.supported?'対応完了':'個別対応中にする','support:'+p.id)+btn(p.excluded?'復帰':'除外','exclude:'+p.id)+'</div>').join('');
 $('teams').innerHTML=plan?teamHTML(plan.teams,people):'<p>編成案はまだありません。</p>';tickClock()
}
function teamHTML(ts,rows){
 return ts.map((ids,i)=>{let m=ids.map(id=>rows.find(p=>p.id===id)).filter(Boolean),s=summary(m);let flags=m.filter(p=>mapped(p).issues.some(x=>catalog.has(x))&&!enough(m.filter(q=>q!==p).map(q=>interest(p,q,true))));
 return '<article><h3>'+String(i+1).padStart(2,'0')+'番テーブル　'+m.length+'人</h3><p>'+m.map(p=>esc(p.num+' '+p.nick)).join(' ／ ')+'</p><p>'+esc(s.reason)+'</p><small>'+esc(s.theme)+'</small>'+(m.length<5||m.length>6?'<p class="warn">標準の5〜6人から外れています。</p>':'')+(flags.length?'<p class="warn">関心の接点を要確認　参加番号 '+flags.map(p=>esc(p.num)).join('、')+'</p>':'')+(m.length>2&&!m.some(p=>m.filter(q=>q!==p&&interest(p,q)>=.34).length>=(m.length-1)/2)?'<p class="warn">全体で話せるテーマを確認してください。</p>':'')+'<details><summary>一人ずつ希望の接点を確認</summary>'+m.map(p=>{let known=mapped(p).issues.slice(0,3).filter(x=>catalog.has(x));return '<p>参加番号 '+esc(p.num)+'　'+(known.length?known.map(id=>esc(catalog.get(id).name)+'（'+(m.some(q=>q!==p&&mapped(q).issues.includes(id))?'同じ課題あり':m.some(q=>q!==p&&mapped(q).issues.some(x=>related(id,x)>=.43))?'関連課題あり':'接点を要確認')+'）').join('、'):'未回答・自由記述など。本人と相談')+'</p>'}).join('')+'</details>'+teamLinks(m)+'</article>'}).join('')+'<details><summary>学生の移動・交換</summary><label>移動する学生<select id="moveId">'+options(ts.flat(),id=>{let p=rows.find(x=>x.id===id);return p?p.num+' '+p.nick:id})+'</select></label><label>移動先テーブル<select id="target">'+options(ts.map((_,i)=>i+1))+'</select></label>'+btn('移動','move')+'<label>交換する相手<select id="swapId">'+options(ts.flat(),id=>rows.find(x=>x.id===id)?.num||'')+'</select></label>'+btn('交換','swap')+'</details>'
}
function offlinePage(){screen('<h1>予備のチーム編成</h1>'+pane('回答CSVを読み込む','<p>ファイルはこの端末内で処理します。回答の送信や結果配信は行いません。</p><input id="csvFile" type="file" accept=".csv,text/csv">'+btn('読み込む','import')+btn('CSVテンプレート','template')+btn('架空の60人で試す','offlineDemo')+'<p id="importCount">'+offlineRows.length+'人</p>')+pane('編成条件',matchControls()+btn('チーム編成','offlineMatch','primary'))+'<div id="offlineTeams">'+(offlineTeams?teamHTML(offlineTeams,offlineRows):'')+'</div>'+btn('結果CSVを保存','teamscsv'))}
function allowCollect(){if(session.stage!=='collect')throw Error('先に回答を再開してください')}
function allowPlan(){if(session.stage!=='locked')throw Error('回答を締め切ってから編成してください。公開済みの場合は回答を再開し、再度締め切ってください。')}
function editPerson(p){
 let dlg=$('dialog');dlg.innerHTML='<form method="dialog"><h2>参加番号 '+esc(p.num)+' の代理入力</h2><p>本人に確認して入力してください。複数の回答は | で区切ります。社会課題は課題名またはIDで入力できます。</p>'+field('pNick','ニックネーム',p.nick,'maxlength="24"')+Object.entries(labels).map(([k,l])=>field('p_'+k,l,Array.isArray(p[k])?p[k].join('|'):p[k])).join('')+'<label>自由記述と関連する既存課題<select id="pLinked"><option value="">関連づけなし</option>'+ISSUES.map(x=>'<option value="'+x.id+'" '+(p.linked===x.id?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label><label><input type="checkbox" id="pSent" '+(p.submitted?'checked':'')+'>本人が回答を確認済み</label>'+btn('保存','personSave:'+p.id,'primary')+btn('閉じる','dismiss')+'</form>';dlg.showModal()
}


let displayedPhase=-10;
function showQR(){
 let d=$('dialog');d.innerHTML='<h2>'+esc(roomNames[session.room]||session.room)+'</h2>'+qr(sharedURL())+'<p>授業に参加するQRコード</p>'+btn('閉じる','dismiss');
 d.showModal()
}
function completed(p,i){return i===0?Boolean(p.owner):i===6?p.submitted:p.states?.[i]==='ready'}
function statusLine(p){
 let states=p.states||[],names={new:'未回答',editing:'回答中',saved:'途中保存',ready:'完了・待機',timeout:'時間終了／進行',skipped:'未参加'};
 const last=typeof p.updated==='number'?p.updated:p.updated?.toMillis?.();
 return (p.supported?'教員が個別対応　':'')+O.steps.map((_,i)=>(i+1)+' '+(i===0&&p.owner?'登録完了':i===6&&p.submitted?'送信済':names[states[i]]||(session.format===2?'未回答':'未記録'))).join(' ／ ')+'　最終同期 '+(last?new Date(last).toLocaleTimeString('ja-JP'):'不明')
}
function updateProgress(){
 let out=$('liveProgress');if(!out)return;let rows=listed().filter(p=>!p.excluded),i=Math.min(6,current().i);displayedPhase=current().i;
 let done=rows.filter(p=>completed(p,i)).length,n=rows.length,rate=n?(100*done/n).toFixed(1):'0.0';
 out.innerHTML=session.format===2?(i<0?'<b>開始前　登録 '+n+'人</b>':'<strong>STEP '+(i+1)+'　完了 '+done+' / '+n+'人</strong><progress max="100" value="'+rate+'"></progress><small>完了率 '+rate+'%　回答中・未完了 '+(n-done)+'人</small>'):'旧セッションのステップ別完了は記録されていません。';
 let wasOpen=$('perStep').querySelector?.('details')?.open; $('perStep').innerHTML='<details '+(wasOpen?'open':'')+'><summary>ステップ別の完了人数</summary>'+O.steps.map((x,j)=>'<div class="review"><span>'+esc(x)+'</span><b>'+rows.filter(p=>completed(p,j)).length+' / '+n+'人</b></div>').join('')+'</details><small>除外者は集計対象外。表示は最後に保存できた状態です。端末の現在の接続状態は確認できません。</small>';
 const locks={start:session.stage!=='collect'||session.step!==-1,match:session.stage!=='locked',rematch:session.stage!=='locked',publish:session.stage!=='locked'||!plan?.teams?.length,lock:session.stage!=='collect',pause:session.stage!=='collect'||i<0||current().i>6,next:session.stage!=='collect'||current().i>6};
 for(let [action,disabled] of Object.entries(locks)){let b=document.querySelector?.('[data-do="'+action+'"]');if(b){b.disabled=disabled;b.title=disabled?'現在の授業状態では使用できません':''}}
}

function teamLinks(m){
 const ids=new Set(m.flatMap(p=>mapped(p).issues));
 const found=RELATIONS.filter(e=>ids.has(e.a)&&ids.has(e.b)&&m.some(p=>mapped(p).issues.includes(e.a)&&m.some(q=>q!==p&&mapped(q).issues.includes(e.b))));
 return found.length?'<details><summary>課題をつなぐ理由</summary>'+found.map(e=>'<p><b>'+esc(catalog.get(e.a).name)+' × '+esc(catalog.get(e.b).name)+'</b><br>'+esc(e.reason)+'。</p>').join('')+'</details>':'';
}
