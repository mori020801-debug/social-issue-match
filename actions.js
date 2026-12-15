async function action(cmd){
 let [op,a,b]=cmd.split(':');
 switch(op){
 case 'demoStudent':{let id=await create('体験用',1),k='join-'+readLocal(demoKey(id)).s.invite;location.href=url('student','demo',id)+'&solo=1#'+k;return}
 case 'login':{let creds=await auth.signInWithEmailAndPassword($('mail').value,$('pass').value);uid=creds.user.uid;if(!(await db.collection('teachers').doc(uid).get()).exists){await auth.signOut();throw Error('教員として登録されていません')}await calibrate();if(!(await rooms()).length)for(let r of Object.keys(roomNames))await create(r);return roomMenu()}
 case 'logout':await auth.signOut();location.reload();return;
 case 'rooms':return roomMenu();
 case 'new':{let room=(a||$('room').value).trim();if(!room)throw Error('授業ルーム名を入力してください');return openRoom(await create(room,Number($('cap')?.value||60)))}
 case 'open':return openRoom(a);
 case 'join':{if(live&&sharedGate()&&!solo&&!$('firstJoin')?.checked)throw Error('初参加の場合は確認欄を選んでください。参加済みの場合は先生に控えを見せてください。');let nick=$('nick').value.trim(),token=$('ticket')?.value.trim().toLowerCase()||'';if(!nick)throw Error('ニックネームを入力してください');if(sharedGate())await joinShared(sharedGate(),nick);else {if(!/^[a-f0-9]{16}$/.test(token))throw Error('参加券の16桁を確認してください');await join(token,nick)}if(solo&&session?.step<0)await startAnswers();
 if(live&&!draft){screen(pane('参加情報を読み込んでいます','<p>登録を受け付けました。授業の進行状況を確認しています。</p>'+btn('授業の進行状況を更新する','refresh')));return}
 student();return}
 case 'refresh':await resync(true);return;
 case 'retryOpen':location.reload();return;
 case 'showSupport':{
  const code=await supportCode(uid),d=$('dialog');d.innerHTML='<h2>再参加の控え</h2><p>参加番号 '+esc(my.num)+'。この画面をスクリーンショットで保存してください。別のブラウザで参加情報を失った場合は、教室で先生だけに見せてください。</p><p><strong>'+esc(code.match(/.{4}/g).join('-'))+'</strong></p>'+btn('閉じる','dismiss');d.showModal();return}
 case 'findSupport':{
  const code=$('supportCode').value.trim().replace(/[-\s]/g,'').toLowerCase();
  if(!/^[a-f0-9]{24}$/.test(code))throw Error('控えの24桁を確認してください');
  const verified=await Promise.all(listed().filter(p=>p.owner!=='proxy').map(async p=>(await supportCode(p.owner))===code?p:null));
  const p=verified.find(Boolean);if(!p)throw Error('この授業では該当する控えがありません');
  $('supportCode').value='';let table=plan?.teams?.findIndex(t=>t.includes(p.id));
  let d=$('dialog');d.innerHTML='<h2>参加記録を確認しました</h2><p>参加番号 '+esc(p.num)+'　'+esc(p.nick)+'</p><p>'+esc(statusLine(p))+'</p>'+(session.stage==='published'&&table>=0?'<p>'+esc(table+1)+'番テーブルに案内してください。</p>':'')+(session.stage==='collect'?btn('この番号の回答を代理入力','supportEdit:'+p.id):'')+btn('閉じる','dismiss');d.showModal();return}
 case 'supportEdit':$('dialog').close();allowCollect();editPerson(people.find(p=>p.id===a));return;
 case 'allGroups':group='';explore();return;
 case 'group':group=[...new Set(ISSUES.map(x=>x.group))][Number(a)];detail='';explore();return;
 case 'issue':showSheet(a);return;
 case 'ranks':showSheet('ranks');return;
 case 'close':closeSheet();return;
 case 'pick':{let arr=draft[a],v=b;if(arr.includes(v))arr.splice(arr.indexOf(v),1);else{if(v===uncertain||v==='探索中')arr.splice(0);else for(let marker of [uncertain,'探索中'])if(arr.includes(marker))arr.splice(arr.indexOf(marker),1);if(arr.length>=caps[a])throw Error('最大'+caps[a]+'項目です。選択済みの項目を解除してください');arr.push(v)}
 if(!arr.includes('その他')){if(a==='issues')draft.other='';if(a==='can'||a==='will')draft[a+'Text']=''}touchStep();changed();message('');if(a==='issues'){explore();if(sheet==='ranks'||(v==='その他'&&arr.includes(v)))showSheet('ranks');else closeSheet()}else student();return}
 case 'up':{let i=Number(a),v=draft.issues;[v[i-1],v[i]]=[v[i],v[i-1]];touchStep();changed();explore();if(sheet==='ranks')showSheet('ranks');return}
 case 'axis':draft.style[a]=draft.style[a]===Number(b)?0:Number(b);touchStep();changed();student();return;
 case 'ready':{let i=current().i;if(i!==lastPhase){commitTransition();student();return}if(i<0||i>5)return;setState(i,'ready');draft.progress=Math.max(draft.progress,i+1);changed();await flush();if(dirty)throw Error('未同期です。接続後に保存してください');if(solo)await advance();else waiting=i;student();return}
 case 'unwait':waiting=-1;setState(current().i,'editing');changed();student();await flush();return;
 case 'edit':review=Number(a);student();return;
 case 'review':review=-1;student();return;
 case 'submit':await flush(true);student();return;
 case 'project':showQR();return;
 case 'reception':allowCollect();return sessionUpdate({open:!session.open});
 case 'durations':{allowCollect();let durations=O.steps.map((_,i)=>Number($('dur'+i).value));if(durations.some(n=>!Number.isInteger(n)||n<5||n>3600))throw Error('5〜3600秒で入力してください');let p=current(),obj={durations};if(p.i>=0&&p.i<7){let left=Math.max(0,p.left+(durations[p.i]-session.durations[p.i])*1000);Object.assign(obj,{step:p.i,end:now()+left,left})}return sessionUpdate(obj)}
 case 'start':allowCollect();if(session.step!==-1)throw Error('開始済みです');return startAnswers();
 case 'next':allowCollect();return advance();
 case 'pause':{allowCollect();let p=current();if(p.i<0||p.i>6)throw Error('回答時間内に操作してください');return sessionUpdate({step:p.i,left:p.left,end:now()+p.left,paused:!session.paused})}
 case 'extend':{allowCollect();let p=current();if(p.i<0||p.i>6)throw Error('回答時間内に操作してください');let left=p.left+Number(a)*1000;return sessionUpdate({step:p.i,end:now()+left,left})}
 case 'extra':allowCollect();return extraTicket();
 case 'tickets':{let u=url('student');let win=window.open('','_blank');if(!win)throw Error('印刷用ウィンドウの表示を許可してください');win.document.write('<!doctype html><meta charset="utf-8"><title>個別参加券</title><style>body{font-family:sans-serif;display:grid;grid-template-columns:repeat(3,1fr)}article{border:1px dashed;padding:8px;text-align:center;break-inside:avoid}svg{width:105px;display:block;margin:auto}button{grid-column:1/-1}@media print{button{display:none}}</style><button onclick="window.print()">印刷する</button>'+people.filter(p=>!p.owner).sort((x,y)=>x.num-y.num).map(p=>'<article><b>'+esc(session.room)+'　参加番号 '+p.num+'</b>'+qr(u+'#'+p.id)+'<code>'+esc(p.id)+'</code><br>他の人に見せずに読み取り</article>').join(''));win.document.close();return}
 case 'lock':allowCollect();if(!confirm('未送信の回答を含め、学生からの保存を締め切りますか？'))return;return sessionUpdate({stage:'locked',open:false,round:randomKey()});
 case 'unlock':if(!confirm('学生への結果表示を終了し、回答受付を再開しますか？編成をやり直してください。'))return;await sessionUpdate({stage:'collect',open:true});return;
 case 'support':allowCollect();return patchPerson(a,{supported:!people.find(p=>p.id===a).supported});
 case 'exclude':return toggleExcluded(a);
 case 'proxy':case 'person':{allowCollect();let p=op==='proxy'?people.find(p=>!p.owner):people.find(p=>p.id===a);if(!p)throw Error('空き参加券がありません');editPerson(p);return}
 case 'dismiss':$('dialog').close();return;
 case 'personSave':{allowCollect();let p=people.find(p=>p.id===a),r={...p,nick:$('pNick').value.trim()};for(let k of Object.keys(labels))r[k]=$('p_'+k).value;r.submitted=$('pSent').checked;r.progress=r.submitted?7:p.progress;let v=importAnswers(exportAnswers([r]))[0];delete v.id;delete v.num;v.linked=$('pLinked').value;v.owner=p.owner||'proxy';if(session.format===2){v.supported=true;v.updated=live?firebase.firestore.FieldValue.serverTimestamp():now()};await patchPerson(a,v);$('dialog').close();return}
 case 'generate':{if(live)throw Error('デモ専用です');allowCollect();let n=Number($('fakeN').value),empty=people.filter(p=>!p.owner);if(!Number.isInteger(n)||n<1||n>empty.length)throw Error('空き参加券は'+empty.length+'枚です');let vals=sample(n);mutate(d=>empty.slice(0,n).forEach((p,i)=>Object.assign(d.p[p.id],vals[i],{num:p.num,id:p.id,owner:'demo',states:Array(7).fill('ready'),updated:now()})));return}
 case 'match':case 'rematch':{allowPlan();let s=settings();if(op==='rematch'){$('seed').value=++s.seed}let partial=$('partial').checked,rows=targets(partial);if(!rows.length)throw Error('編成対象がいません。途中の学生を含める設定も確認してください');let teams=arrange(rows,s.size,s.weights,s.seed);return savePlan({...s,partial,teams})}
 case 'move':case 'swap':{if(!offline)allowPlan();let ts=structuredClone(offline?offlineTeams:plan.teams),id=$('moveId').value,t=ts.find(x=>x.includes(id));if(op==='swap'){let other=$('swapId').value,group=ts.find(x=>x.includes(other)),i=t.indexOf(id),j=group.indexOf(other);t[i]=other;group[j]=id}else{let target=ts[Number($('target').value)-1];if(t===target)return;if(t.length<=1)throw Error('空のチームになる移動はできません');target.push(id);t.splice(t.indexOf(id),1)}if(offline){offlineTeams=ts;offlinePage();return}return savePlan({...plan,teams:ts})}
 case 'publish':{allowPlan();if(!plan?.teams?.length)throw Error('先に編成してください');let target=targets(plan.partial),ids=plan.teams.flat();if(ids.length!==target.length||new Set(ids).size!==target.length||target.some(p=>!ids.includes(p.id)))throw Error('参加者が変わりました。再編成してください');if(confirm(ids.length+'人の編成を確定し、学生に公開しますか？'))await publish();return}
 case 'answers':download(session.room+'-'+sid+'-answers.csv',exportAnswers(listed()));return;
 case 'teamscsv':{let ts=offline?offlineTeams:plan?.teams;if(!ts?.length)throw Error('先に編成してください');download((offline?'offline':session.room+'-'+sid)+'-teams.csv',exportTeams(ts,offline?offlineRows:people));return}
 case 'end':if(confirm('結果表示を終了して授業を閉じますか？'))await sessionUpdate({stage:'ended',open:false});return;
 case 'erase':if(prompt('CSVは保存しましたか？ 削除するにはセッション末尾 '+sid.slice(-5)+' を入力してください')===sid.slice(-5)){stop();await erase();await roomMenu()}return;
 case 'template':download('template.csv',csvText([columns]));return;
 case 'offlineDemo':offlineRows=sample(60);offlineTeams=null;offlinePage();return;
 case 'import':{let f=$('csvFile').files[0];if(!f||f.size>1024*1024)throw Error('1MB以下のUTF-8 CSVを選んでください');let rows=importAnswers(await f.text());if(!rows.length||rows.length>180)throw Error('1〜180人の回答を用意してください');offlineRows=rows;offlineTeams=null;offlinePage();return}
 case 'offlineMatch':{let s=settings();offlineTeams=arrange(offlineRows,s.size,s.weights,s.seed);offlinePage();return}
 }}
function startAnswers(){return sessionUpdate({step:1,end:now()+session.durations[1]*1000,paused:false,left:0})}
async function advance(){if(session.step<0)return startAnswers();let i=current().i+1;if(i>7)throw Error('最終ステップです');await sessionUpdate({step:i,end:now()+(session.durations[i]||0)*1000,paused:false,left:0})}
async function main(){
 $('mode').textContent=offline?'オフライン予備ツール':live?'本番モード':params.has('view')?'デモ・架空データ専用':'CCCスタートアップ講座';
 if(offline){offlinePage();return}if(!params.has('view')){home();return}
 if(live)await loadCloud();
 if(teacher){
 if(live){if(!user||user.isAnonymous||!(await db.collection('teachers').doc(user.uid).get()).exists){screen(pane('教員ログイン',field('mail','教員メールアドレス','','type="email" autocomplete="username"')+field('pass','パスワード','','type="password" autocomplete="current-password"')+btn('ログイン','login','primary')));return}uid=user.uid;await calibrate()}
 if(!(await rooms()).length)for(let r of Object.keys(roomNames))await create(r);
 if(sid)await openRoom(sid);else await roomMenu();return
 }
 if(!sid)throw Error('先生が配った授業用URLを開いてください');
 solo=!live&&params.has('solo');let token=location.hash.slice(1)||localValue('SIM.join.'+live+sid)||'';
 if(sharedGate()){
  let returning=false;
  const known=localValue('SIM.join.'+live+sid);
  if(live&&user?.isAnonymous)returning=(await path('members',user.uid).get({source:'server'})).exists;
  else if(!live){let old=sessionStorage.getItem('demo.uid');returning=!!old&&Object.values(demo()?.p||{}).some(p=>p.owner===old)}
  if(returning){await joinShared(sharedGate(),'');return}
  if(live&&known){screen(pane('以前の参加記録があります','<p>この端末に以前の登録が残っています。元のSafariのタブを開いてください。開けない場合は教室で先生に再参加の控えを見せ、元の番号で代理入力を依頼してください。</p>'+btn('参加情報を再確認','retryOpen')));return}
 }

 if(!sharedGate()&&token&&token===localValue('SIM.join.'+live+sid)&&(live?user:sessionStorage.getItem('demo.uid'))){await join(token,'');return}
 screen(pane('授業に参加する','<p>関心や強みを授業のチーム編成に使います。教員は回答を確認できます。チームには共通項目だけを表示します。</p>'+(sharedGate()?'<h3>'+esc(roomNames[params.get('room')]||params.get('room')||'授業への参加')+'</h3>':field('ticket','個別参加券（16桁）',token,'maxlength="16" autocomplete="off"'))+field('nick','ニックネーム（本名は不要です）','','maxlength="24"')+(live&&sharedGate()?'<p>すでに参加した方は、元のタブを開いてください。見つからないときは再登録せず、先生にご相談ください。</p><label><input type="checkbox" id="firstJoin" checked>この授業には初めて参加します</label>':'')+btn('授業に参加する','join','primary')));
}
main().catch(e=>{screen(pane('接続の確認','<p>本番用の設定・授業URL・通信状態をご確認ください。</p>'+btn('同じ授業の参加情報を再確認','retryOpen')));message(e.message)});

