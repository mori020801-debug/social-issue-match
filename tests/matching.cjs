const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
let ctx={console,assert:require('node:assert/strict'),performance,write:(p,s)=>fs.writeFileSync(p,s)};
vm.runInNewContext(['data/catalog.js','options.js','match.js','csv.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n')+`
assert.equal(ISSUES.length,80);assert.equal(O.value.length,30);
for(let x of ISSUES)for(let k of x.related)assert.ok(catalog.has(k));
let sessions=['WED2','THU1','THU2'];for(let [i,s] of sessions.entries())write('data/'+s+'-sample.csv',exportAnswers(sample(60,211+i)));
write('data/template.csv',csvText([columns]));
let report=['条件,人数,最大人数,接点弱い人数_本方式,無作為,一致順,平均評価_本方式,無作為,一致順,役割の広がり,秒'];
for(let [label,n] of [['標準',50],['標準',53],['標準',55],['標準',57],['標準',60],['集中',60],['分散',60],['少数関心',60],['役割集中',60],['価値観集中',60],['既知の接点が乏しい',60],['未回答多数',60],['全員同一',60],['自由記述',60]]){
 let rows=sample(n,21);
 rows.forEach((p,i)=>{if(label==='集中'&&i<45||label==='全員同一')p.issues=['Q01'];if(label==='分散')p.issues=[ISSUES[i].id];if(label==='少数関心')p.issues=[i?'Q01':'Q68'];if(label==='価値観集中')p.value=['協調'];if(label==='既知の接点が乏しい')p.issues=i<6?[['Q01','Q16','Q29','Q49','Q67','Q72'][i]]:['探索中'];if(label==='役割集中'){p.can=['情報収集'];p.role=p.tryRole=['調べる']}if(label==='未回答多数'&&i%4!==0)Object.assign(p,blank());if(label==='自由記述'&&i%4!==0){p.issues=['その他'];p.other='架空の課題'+i}});
 let start=performance.now(),teams=arrange(rows),elapsed=(performance.now()-start)/1000;
 assert.equal(teams.flat().length,n);assert.equal(new Set(teams.flat()).size,n);assert.ok(teams.every(t=>t.length>=5&&t.length<=6));
 assert.deepEqual(teams,arrange(rows.slice().reverse()));let metric=evaluator(rows,[50,20,20,10]);
 let idx=new Map(rows.map((p,i)=>[p.id,i]));let order=shuffle(rows.map((_,i)=>i),rng(13)),sorted=rows.map((_,i)=>i).sort((a,b)=>(rows[a].issues[0]||'').localeCompare(rows[b].issues[0]||''));
 let actual=teams.map(t=>metric(t.map(id=>idx.get(id)))),rand=teams.map(t=>metric(order.splice(0,t.length))),exact=teams.map(t=>metric(sorted.splice(0,t.length)));
 let sum=(ts,k)=>ts.reduce((s,t)=>s+t[k],0);
 report.push([label,n,Math.max(...teams.map(t=>t.length)),...[actual,rand,exact].map(t=>sum(t,'low')),...[actual,rand,exact].map(t=>(sum(t,'quality')/t.length).toFixed(3)),(sum(actual,'roles')/actual.length).toFixed(3),elapsed.toFixed(3)].join(','));
}
assert.equal(related('Q72','Q04'),0);assert.equal(related('Q19','Q07'),0);assert.ok(related('Q70','Q72')>.8);
assert.ok(!enough([.55]));assert.ok(enough([.55,.55]));
let team=sample(6);team.forEach((p,i)=>{p.issues=[i<3?'Q01':'Q36'];p.can=i===0?['デザイン']:['情報収集'];p.value=['信頼'];});
let result=summary(team);assert.equal(result.size,6);assert.ok(result.theme.includes('食品'));assert.ok(!result.strengths.includes('デザイン'));assert.deepEqual(result.values,['信頼']);assert.ok(!JSON.stringify(result).includes('学生1'));
let scattered=team.map((p,i)=>({...p,issues:[['Q01','Q16','Q29','Q49','Q67','Q72'][i]],value:[],can:[]}));assert.ok(summary(scattered).theme.includes('対話'));
let start=initialTime=10000,s={step:0,end:start+30000,paused:false,durations:O.seconds};assert.equal(phase(s,start+29999).i,0);assert.equal(phase(s,start+30000).i,1);assert.equal(phase(s,start+810000).i,7);assert.equal(phase({...s,paused:true,left:500},999999).left,500);
let records=sample(60);records[0].nick='架空,"改行\\nテスト';assert.equal(importAnswers(exportAnswers(records))[0].nick,records[0].nick);assert.throws(()=>importAnswers(exportAnswers([records[0],records[0]])));assert.ok(csvCell('=1+2').includes("'="));
write('tests/benchmark.csv',report.join('\\n'));console.log(report.join('\\n'));
`,ctx);

