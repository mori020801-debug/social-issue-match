const catalog=new Map(ISSUES.map(i=>[i.id,i]));
const clean=a=>(a||[]).filter(x=>x!==uncertain&&x!=="その他"&&x!=="探索中");
const overlap=(a,b)=>a.filter(x=>b.includes(x)).length;
const pairKey=(a,b)=>a<b?a+'|'+b:b+'|'+a;
const links=new Map(RELATIONS.map(e=>[pairKey(e.a,e.b),e]));
function related(a,b){
 if(a===b)return 1;
 let x=catalog.get(a),y=catalog.get(b);
 if(!x||!y)return 0;
 return links.get(pairKey(a,b))?.weight??(x.group===y.group?.12:0);
}
function mapped(p){return p.linked&&catalog.has(p.linked)?{...p,issues:p.issues.map(x=>x==='その他'?p.linked:x)}:p}
function interest(a,b,topOnly=false){
 a=mapped(a);b=mapped(b);
 let best=0;
 (topOnly?a.issues.slice(0,3):a.issues).forEach((x,i)=>b.issues.forEach((y,j)=>{
 if(catalog.has(x)&&catalog.has(y))best=Math.max(best,related(x,y)*[1,.95,.90,.68,.68][i]*[1,.95,.90,.68,.68][j]);
 }));
 return best;
}
function rng(seed){let n=Number(seed)>>>0;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}
function shuffle(a,r){a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function sample(n,seed=13){let r=rng(seed);return Array.from({length:n},(_,i)=>{let p={...blank(),id:'D'+(i+1),num:i+1,nick:'学生'+(i+1),submitted:true,progress:7};for(let k of Object.keys(caps)){let opts=k==='issues'?ISSUES.map(x=>x.id):O[k==='tryRole'?'role':k];p[k]=shuffle(opts,r).slice(0,1+Math.floor(r()*Math.min(3,caps[k])))}return p})}
function enough(scores){return scores.some(x=>x>=.60)||scores.filter(x=>x>=.38).length>=2}
function evaluator(rows,w){
 rows=rows.map(mapped);
 const pairs=rows.map(a=>rows.map(b=>interest(a,b)));
 const wishes=rows.map(a=>rows.map(b=>interest(a,b,true)));
 function stats(team){
 const members=team.map(i=>rows[i]);
 const measured=team.filter(i=>rows[i].issues.some(k=>catalog.has(k)));
 const best=measured.map(i=>Math.max(0,...measured.filter(j=>i!==j).map(j=>pairs[i][j])));
 const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:.5;
 let cohesion=measured.length>1?Math.max(...measured.map(i=>avg(measured.filter(j=>j!==i).map(j=>pairs[i][j])))):.5;
 function variation(k){let active=members.map(p=>clean(p[k])).filter(a=>a.length);return active.length>1?new Set(active.flat()).size/active.flat().length:null}
 function common(k){let scores=[];members.forEach((p,i)=>{let a=clean(p[k]);if(a.length)for(let q of members.slice(i+1)){let b=clean(q[k]);if(b.length)scores.push(overlap(a,b)/Math.min(a.length,b.length))}});return avg(scores)}
 let roles=avg(['can','role','tryRole'].map(variation).filter(x=>x!==null));
 let styles=[];for(let i=0;i<5;i++){let v=members.map(p=>p.style[i]).filter(x=>x>0);if(v.length>1)styles.push(1-(Math.max(...v)-Math.min(...v))/4)}
 let parts=[.67*avg(best)+.33*cohesion,.91*roles+.06*common('will')+.03*avg(styles),.65*common('approach')+.35*(variation('approach')??.5),common('value')];
 const low=measured.filter(i=>rows[i].issues.slice(0,3).some(x=>catalog.has(x))&&!enough(measured.filter(j=>i!==j).map(j=>wishes[i][j]))).length;
 return {low,quality:parts.reduce((s,x,i)=>s+x*w[i],0)/(w.reduce((s,x)=>s+x,0)||1),best,cohesion,roles};
 }
 return stats;
}
function arrange(input,size=6,w=[50,20,20,10],seed=13){
 if(!input.length)throw Error('編成対象がいません');
 let rows=input.slice().sort((a,b)=>a.num-b.num), n=rows.length,r=rng(seed),stats=evaluator(rows,w);
 let count=Math.max(1,Math.ceil(n/size)),scores=new Map();
 function score(t){let key=t.slice().sort((a,b)=>a-b).join(',');if(!scores.has(key)){let s=stats(t);scores.set(key,s.quality*t.length-s.low*(n+1))}return scores.get(key)}
 let winner,total=-Infinity;
 for(let trial=0;trial<5;trial++){
 let order=shuffle(rows.map((_,i)=>i),r),teams=Array.from({length:count},(_,i)=>order.splice(0,Math.floor(n/count)+(i<n%count?1:0)));
 for(let iter=0;iter<n*14&&count>1;iter++){
 let i=Math.floor(r()*count),j=(i+1+Math.floor(r()*(count-1)))%count;
 let a=teams[i],b=teams[j],x=Math.floor(r()*a.length),y=Math.floor(r()*b.length);
 let base=score(a)+score(b);[a[x],b[y]]=[b[y],a[x]];
 if(score(a)+score(b)<base)[a[x],b[y]]=[b[y],a[x]];
 }
 let val=teams.reduce((s,t)=>s+score(t),0);if(val>total){total=val;winner=teams}
 }
 return winner.map(t=>t.map(i=>rows[i].id));
}
function summary(m){
 m=m.map(mapped);
 function repeated(fn){let counts=new Map;for(let p of m)for(let v of new Set(fn(p)))counts.set(v,(counts.get(v)||0)+1);return m.length<4?[]:[...counts].filter(x=>x[1]>=Math.max(2,Math.ceil(m.length/2))).sort((a,b)=>b[1]-a[1]).map(x=>x[0]).slice(0,5)}
 let interests=repeated(p=>p.issues.filter(x=>catalog.has(x))).map(x=>catalog.get(x).name);
 const counts=new Map();for(const p of m)for(const id of new Set(p.issues))counts.set(id,(counts.get(id)||0)+1);
 let candidates=m.length<4?[]:RELATIONS.filter(e=>(counts.get(e.a)||0)>=2&&(counts.get(e.b)||0)>=2)
  .map(e=>({e,coverage:m.filter(p=>p.issues.includes(e.a)||p.issues.includes(e.b)).length}))
  .filter(x=>x.coverage>=Math.ceil(m.length*.66)).sort((a,b)=>b.coverage-a.coverage||b.e.weight-a.e.weight);
 let best=candidates[0]?.e,common=interests[0];
 return {size:m.length,interests,strengths:repeated(p=>[...clean(p.can),...clean(p.role)]),values:repeated(p=>clean(p.value)),
 reason:best?best.reason+'。':common?'複数の人が「'+common+'」を選びました。':'関心を一つずつ紹介して、接点を探しましょう。',
 theme:best?best.theme:common?'「'+common+'」が身近に現れる場面を調べる':'テーマは最初の対話で一緒に決めましょう。'};

}
function phase(s,now){let i=s.step,end=s.end;if(s.paused||i<0||i>6)return {i,left:s.paused?s.left:0};while(i<=6&&now>=end){i++;if(i<=6)end+=s.durations[i]*1000}return {i,left:Math.max(0,end-now)}}

