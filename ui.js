const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(label,action,kind='')=>'<button type="button" class="'+kind+'" data-do="'+esc(action)+'" '+(kind==='chosen'?'aria-pressed="true"':'')+'>'+esc(label)+'</button>';
const field=(id,label,value='',extra='')=>'<label>'+esc(label)+'<input id="'+id+'" value="'+esc(value)+'" '+extra+'></label>';
const pane=(title,html)=>'<section><h2>'+esc(title)+'</h2>'+html+'</section>';
const link=(text,href)=>'<a class="link" href="'+esc(href)+'">'+esc(text)+'</a>';
function url(view,mode=live?'live':'demo',s=sid){let u=new URL(location.href);u.hash='';u.search='';u.searchParams.set('view',view);u.searchParams.set('mode',mode);if(s)u.searchParams.set('s',s);return u.href}
function message(t){$('notice').textContent=t}
function screen(html){$('app').innerHTML=html}
let busy=false;
document.addEventListener('click',async e=>{let b=e.target.closest('[data-do]');if(!b)return;if(busy){if(b.dataset.do==='refresh')resync(true).catch(e=>message(e.message));return;}busy=true;try{message('');await action(b.dataset.do,b)}catch(err){message(err.message||String(err));if(sheet&&$('sheetMsg'))$('sheetMsg').textContent=err.message}finally{busy=false}});
function qr(text){let q=new QR(-1,1);q.addData(text);q.make();let n=q.getModuleCount(),d='';for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+='M'+(c+4)+' '+(r+4)+'h1v1h-1z';return '<svg class="qr" viewBox="0 0 '+(n+8)+' '+(n+8)+'" aria-label="学生用URLのQRコード" role="img"><rect width="100%" height="100%" fill="white"/><path d="'+d+'"/></svg>'}
function home(){screen('<div class="hero"><span class="mark">✳</span><h1>Social Issue Match</h1><p>関心でつながり、違いを力にする。</p></div>'+pane('授業に参加する','<p>先生が配った授業用QRコードまたはURLを開き、ニックネームで参加してください。</p>'+link('教員ログイン',url('teacher','live',''))+link('教員用ガイド','guide.html'))+pane('授業前に試す','<p>架空の回答を使って、このブラウザの中で操作できます。</p>'+btn('学生として体験','demoStudent','primary')+link('教員デモ',url('teacher','demo',''))+link('通信障害時のCSV編成',url('offline','demo',''))))}
function formatMs(ms){let n=Math.max(0,Math.ceil(ms/1000));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
let renderedPhase=null,localDraftAvailable=true;
let draft,lastPhase=-9,dirty=false,version=0,pending=null,saveTimer,waiting=-1,review=-1,group='',search='',detail='',solo=false,result=null,loadingResult=false;
const draftKey=()=>'SIM.draft.'+live+'.'+sid+'.'+key;
const sharedGate=()=>location.hash.startsWith('#join-')?location.hash.slice(6):'';
function setState(i,value){if(i>=0&&i<7){draft.states??=Array(7).fill('new');draft.states[i]=value}}
function touchStep(){let i=review>=0?review:current().i;if(i>=0&&i<7)setState(i,'saved')}
let sheet='',sheetY=0,returnFocus=null,displayStep=null;
function closeSheet(){let dialog=$('dialog');if(!sheet)return;sheet='';if(dialog?.open)dialog.close();window.scrollTo?.(0,sheetY);(returnFocus?.isConnected?returnFocus:[...(document.querySelectorAll?.('[data-do]')||[])].find(el=>el.dataset.do===returnFocus?.dataset?.do))?.focus?.({preventScroll:true})}
function showSheet(id){
 const dlg=$('dialog');if(!sheet){sheetY=window.scrollY||0;returnFocus=document.activeElement}
 sheet=id;let v=draft.issues,d=catalog.get(id),body;
 if(id==='ranks')body='<h2>選択内容・希望順位</h2>'+v.map((x,i)=>'<div class="pickrow"><b>'+(i<3?'第'+(i+1)+'希望':'その他')+'</b>'+esc(catalog.get(x)?.name||x)+(i?btn('順位を上げる','up:'+i):'')+btn('解除','pick:issues:'+x)+'</div>').join('')+(v.includes('その他')?field('other','課題の内容',draft.other,'data-text="other" maxlength="80"'):'');
 else if(d)body='<h2>'+esc(d.name)+'</h2><h3>どのような課題？</h3><p>'+esc(d.about)+'</p><h3>例えば、こんな場面</h3><p>'+esc(d.example)+'</p><h3>活動の例</h3><p>'+esc(d.action)+'</p>'+btn(v.includes(id)?'選択を解除':'この課題を選ぶ','pick:issues:'+id,'primary')+'<h3>関連する課題</h3>'+d.related.map(x=>btn(catalog.get(x).name,'issue:'+x)).join('');
 dlg.setAttribute('aria-label',d?.name||'選択内容と希望順位');dlg.innerHTML=body+'<p role="status" id="sheetMsg"></p>'+btn('閉じる','close');if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
}
document.addEventListener('cancel',e=>{if(sheet){e.preventDefault();closeSheet()}},true);
function changed(){
 version++;dirty=true;localDraftAvailable=remember(draftKey(),JSON.stringify({data:draft,dirty:true}));
 saveStatus(localDraftAvailable?'端末に保存済み':'端末保存ができません。このタブを開いたままにしてください');if(!saveTimer)saveTimer=setTimeout(()=>{saveTimer=null;flush().catch(e=>message(e.message))},45000)
}
function saveStatus(s){if($('saved'))$('saved').textContent=s}
async function flush(submit=false){
 if(pending){await pending;if(submit||dirty)return flush(submit);return}
 if(!dirty&&!submit)return;
 if(my?.submitted||my?.excluded||session&&session.stage!=='collect'){if(submit)throw Error('回答受付状態を確認してください');return}
 if(!navigator.onLine&&live){saveStatus(localDraftAvailable?'オフライン・端末に保存済み':'オフライン・このタブを閉じないでください');if(submit)throw Error('未送信です。接続後にもう一度送信してください');return}
 let v=version,payload=Object.fromEntries(Object.keys(blank()).map(k=>[k,structuredClone(draft[k])]));payload.submitted=submit;
 if(submit)payload.progress=7;
 if(session?.format===2){payload.states=[...(draft.states||Array(7).fill('new'))];if(submit)payload.states[6]='ready';payload.updated=live?firebase.firestore.FieldValue.serverTimestamp():now()}
 saveStatus(submit?'送信を確認中…':'保存中…');
 pending=patchPerson(key,payload);try{await pending;if(version===v){dirty=false;try{localStorage.removeItem(draftKey())}catch{}}saveStatus(dirty?(localDraftAvailable?'端末に保存済み':'未同期・このタブを閉じないでください'):'保存済み')}catch(e){saveStatus(localDraftAvailable?'未同期・端末に保存済み':'未同期・このタブを閉じないでください');throw e}finally{pending=null}
}
function initDraft(){if(!draft&&my){let cached=readLocal(draftKey());draft={...blank(),...my,...(!my.submitted?cached?.data:{})};dirty=!!cached?.dirty&&!my.submitted}}
function onData(){
 if(teacher){if(session){if(!$('dash'))dashboard();else telemetry()}return}
 if(!key||!my||!session)return;
 initDraft();if(session.stage!=='published')result=null;
 if(session.stage==='published'&&!my.excluded&&!result&&!loadingResult){loadingResult=true;getResult().then(r=>{result=r||{missing:true};student()}).catch(e=>{message(e.message)}).finally(()=>loadingResult=false)}
 if(my.submitted||session.stage!=='collect'||lastPhase===-9||my.excluded)student();
}
function current(){return phase(session,now())}
function student(){
 if(!session||!draft)return;
 let {i,left}=current();renderedPhase=i;lastPhase=i;let step=review>=0&&i>=6?review:i;
 let display=step+':'+session.stage+':'+session.paused;if(display!==displayStep){closeSheet();window.scrollTo?.(0,0);displayStep=display}
 let heading='<header class="stephead"><small>'+esc(session.room)+'　参加番号 '+esc(my.num)+'</small><div class="row"><strong>'+(i>=0&&i<=6?'STEP '+(i+1)+' / 7':'授業の進行')+'</strong>'+(step===1?'<button id="countPick" data-do="ranks">選択中</button>':'')+'<b id="clock">'+formatMs(left)+'</b></div><progress max="7" value="'+Math.max(0,i+1)+'"></progress><small id="saved">'+(dirty?(localDraftAvailable?'端末に保存済み':'未同期・このタブを閉じないでください'):'保存済み')+'</small>'+supportButton()+'</header>';
 if(session.stage==='published'&&result&&!result.missing&&!my.excluded){let r=result;screen(pane('チームが決まりました','<h1>'+esc(r.table)+'番テーブルへ</h1><p>'+esc(r.size)+'人で活動します。</p>'+['interests','strengths','values'].map((k,i)=>'<h3>'+['チームの社会的関心','チームに集まった強み','共通する価値観'][i]+'</h3><p>'+(r[k].map(x=>'<span class="tag">'+esc(x)+'</span>').join('')||'自己紹介で聞いてみましょう')+'</p>').join('')+'<h3>テーマ候補</h3><p>'+esc(r.theme)+'</p><p>'+esc(r.reason)+'</p><h3>最初の対話</h3><p>気になった課題を一つずつ紹介しましょう。みんなの好きなことや得意なことを組み合わせると、何ができそうですか？</p>'));return}
 if((session.stage==='published'&&result?.missing)||my.excluded||session.stage==='ended'){screen(heading+pane('先生に確認してください','<p>参加番号を先生に伝えてください。</p>'));return}
 if(my.submitted||session.stage!=='collect'){screen(heading+pane(my.submitted?'回答を受け付けました':'回答を締め切りました','<p>チーム編成が完了するまでお待ちください。</p>'+btn('結果を確認','refresh')+(solo?'<p><a target="_blank" rel="noopener" href="'+esc(url('teacher','demo',sid))+'">この体験の教員画面を開く</a></p>':'')));return}
 if(i<0){screen(heading+pane('参加登録ができました','参加番号 '+esc(my.num)+'。先生が開始するまで、この画面でお待ちください。'+(live?'<p>今のうちに「再参加の控え」を開き、スクリーンショットを保存しておくと、同じ番号で先生に相談できます。</p>':'')+btn('授業の進行状況を更新する','refresh')));return}
 if(session.paused||waiting===i||(draft.states?.[i]==='ready'&&!dirty&&i<6)){screen(heading+pane(session.paused?'一時停止中':'このステップの回答を保存しました',session.paused?'再開をお待ちください。':'<p>次のステップが始まるまで、この画面でお待ちください。</p>'+btn('回答を見直す','unwait')));return}
 step=Math.min(step,6);let h='';
 if(step===0)h='<p>あなたの参加番号は '+esc(my.num)+' です。</p>'+field('nick','ニックネーム（本名は不要です）',draft.nick,'maxlength="24" data-text="nick"');
 if(step===1)h='<p>気になる分野を開き、最大5つ選んでください。上から第1〜第3希望です。</p><div id="selected"></div>'+field('search','課題名・キーワードで探す',search,'type="search" placeholder="例　子ども、居場所"')+'<div id="browser"></div>';
 if(step===2)h='<p>社会課題に対して、どのような方法で関わってみたいですか？</p>'+choices('approach',O.approach,O.approachHelp);
 if(step===3)h='<p>自分史や価値観のワークを思い出し、大切にしている言葉を選んでください。空欄でも進めます。</p>'+choices('value',O.value,O.valueHelp)+'<small>授業独自の分類です。</small>';
 if(step===4)h='<p>誰かの困りごと（Need）とつながりそうな、好きなこと（Will）や得意なこと（Can）を考えてみましょう。</p>'+choices('will',O.will)+choices('can',O.can);
 if(step===5)h=choices('role',O.role,O.roleHelp)+choices('tryRole',O.role,O.roleHelp)+'<h3>今回の協働スタイル</h3><p>今の自分に近い位置を選んでください。3はどちらともいえない、空欄も選べます。</p>'+O.axes.map((a,i)=>'<fieldset><legend>1：'+esc(a.split('／')[0])+'　／　5：'+esc(a.split('／')[1])+'</legend>'+[1,2,3,4,5].map(n=>btn(n,'axis:'+i+':'+n,draft.style[i]===n?'chosen':'')).join('')+'</fieldset>').join('');
 if(step===6)h='<p>空欄があっても送信できます。内容を確認してください。</p>'+Object.entries(labels).map(([k,l])=>'<div class="review"><strong>'+l+'</strong><span>'+esc(show(k,draft[k]))+'</span></div>').join('')+'<div>'+O.steps.slice(0,6).map((s,j)=>btn(s+'を修正','edit:'+j)).join('')+'</div>';
 let foot=step===6?btn('確認して回答を送信','submit','primary'):review>=0?btn('確認画面に戻る','review','primary'):btn(solo?'保存して次へ':'保存して待機','ready','primary');
 screen(heading+pane(O.steps[step],h)+foot);if(step===1)explore();tickClock()
}
function show(k,v){if(k==='issues')return v.map((x,i)=>(i<3?'第'+(i+1)+'希望 ':'')+(catalog.get(x)?.name||x)).join('、')||'未回答';if(k==='style')return v.map((x,i)=>O.axes[i]+' '+(x||'未回答')).join(' ／ ');return (Array.isArray(v)?v.join('、'):v)||'未回答'}
function choices(k,opts,helps=[]){
 let v=draft[k],extra=['role','tryRole'].includes(k)?[]:['will','can'].includes(k)?['その他',uncertain]:[uncertain];
 const cards=[...opts,...extra].map((x,i)=>{
 let group=k==='value'&&i%6===0&&i<30?'<h4>'+['他者への関心','人との関係','社会への姿勢','成長・探究','活動の進め方'][i/6]+'</h4>':'';
 let active=v.includes(x),name=k==='approach'&&x===uncertain?'まだわからない・仲間と考えたい':x;
 return group+'<button type="button" class="option" aria-pressed="'+active+'" data-do="'+esc('pick:'+k+':'+x)+'"><b>'+esc(name)+'</b>'+(helps[i]?'<small>'+esc(helps[i])+'</small>':'')+'</button>'
 }).join('');
 return '<h3>'+labels[k]+'　'+v.length+' / '+caps[k]+'</h3><div class="cards '+(k==='approach'?'single':'')+'">'+cards+'</div>'+(['will','can'].includes(k)&&v.includes('その他')?field(k+'Text','その他の内容',draft[k+'Text'],'maxlength="80" data-text="'+k+'Text"'):'');

}
function explore(){
 let v=draft.issues;$('selected').innerHTML=btn('選択中 '+v.length+' / 5　希望順位を確認','ranks');if($('countPick'))$('countPick').textContent='選択中 '+v.length+'/5';
 let list=ISSUES.filter(x=>search?[x.name,x.group,...x.tags].join(' ').includes(search):x.group===group);
 let d=catalog.get(detail);
 $('browser').innerHTML=(!search&&!group?'<div class="grid">'+[...new Set(ISSUES.map(x=>x.group))].map((g,i)=>btn(g+'　'+ISSUES.filter(x=>x.group===g).length,'group:'+i,g===group?'chosen':'category')).join('')+'</div>':group&&!search?btn('分野一覧に戻る','allGroups'):'')+'<h3>'+esc(search?'検索結果 '+list.length+'件':group)+'</h3>'+list.map(x=>btn((v.includes(x.id)?'✓ ':'')+x.name,'issue:'+x.id)).join('')+'<hr>'+btn('その他（自由入力）','pick:issues:その他',v.includes('その他')?'chosen':'')+btn('まだ関心のある課題を探している','pick:issues:探索中',v.includes('探索中')?'chosen':'');
}
function commitTransition(){let phaseNow=current().i;if(phaseNow===lastPhase||my?.submitted||session.stage!=='collect')return;if(lastPhase>=0&&phaseNow>lastPhase){for(let j=lastPhase;j<Math.min(phaseNow,7);j++)if(draft.states?.[j]!=='ready')setState(j,j===lastPhase?'timeout':'skipped')}
 lastPhase=phaseNow;draft.progress=Math.max(draft.progress,Math.min(6,phaseNow));changed();flush().catch(e=>message(e.message))}
function tickClock(){if(!session)return;let p=current(),c=$('clock');if(c){c.textContent=(session.paused?'一時停止 ':p.i>=7?'回答時間終了 ':p.i<0?'開始前 ':p.left<=30000?'残りわずか ':'')+formatMs(p.left);c.classList.toggle('warn',p.i>=0&&p.i<7&&p.left<=30000)}
 if(!teacher&&draft){if(p.i!==lastPhase)commitTransition();if(renderedPhase!==p.i)student()}
 if(teacher&&$('dash')&&p.i!==displayedPhase)updateProgress();
 if(teacher&&$('phase'))$('phase').textContent=O.steps[p.i]||(p.i<0?'開始前':'確認・送信待ち')
}
setInterval(tickClock,300);
window.addEventListener('storage',e=>{if(!live&&e.key===demoKey(sid))refreshDemo()});
let lastResync=0;
async function resync(force=false){
 if(teacher||!key)return;
 if(live&&auth.currentUser?.uid!==uid){connectionNote('元の参加情報が見つかりません。同じブラウザで開くか、先生に相談してください。');return}
 if(live&&!navigator.onLine){connectionNote('通信が切れています。接続が戻ったら更新してください。');return}
 if(!force&&Date.now()-lastResync<10000)return;
 lastResync=Date.now();result=null;
 await observe();
 if(live&&Date.now()-lastCalibration>90000){lastCalibration=Date.now();calibrate().catch(()=>{})}
 if(dirty&&!my?.submitted&&session?.stage==='collect')flush().catch(e=>message(e.message));
}
function supportButton(){return live&&uid?btn('再参加の控え','showSupport'):''}
async function supportCode(owner){
 const bytes=new TextEncoder().encode('SIM classroom support v2.1/'+sid+'/'+owner);
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 return Array.from(hash.slice(0,12),n=>n.toString(16).padStart(2,'0')).join('');
}
window.addEventListener('online',()=>{if(teacher){message('接続が戻りました');return}resync(true).catch(e=>message(e.message))});
window.addEventListener('offline',()=>{lastResync=0;connectionNote('通信が切れています。このタブを閉じずに、接続が戻ったら保存状況を確認してください。')});
window.addEventListener('pageshow',e=>{if(e.persisted)resync().catch(e=>message(e.message))});
document.addEventListener('input',e=>{let k=e.target.dataset.text;if(k&&draft){draft[k]=e.target.value;touchStep();changed()}if(e.target.id==='search'){search=e.target.value.trim();detail='';explore()}});


let lastCalibration=Date.now();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&live&&uid&&navigator.onLine)resync().catch(e=>message(e.message))});
