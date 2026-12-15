const columns=['num','nick',...Object.keys(labels),'linked','progress','submitted'];
function csvCell(x){let s=String(x??'');if(/^[\s]*[=+@-]|^[\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
function csvText(rows){return '\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')}
function download(name,s,type='text/csv;charset=utf-8'){let a=document.createElement('a'),u=URL.createObjectURL(new Blob([s],{type}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}
function exportAnswers(p){return csvText([columns,...p.map(x=>columns.map(k=>Array.isArray(x[k])?x[k].join('|'):x[k]))])}
function parseCSV(s){s=s.replace(/^\uFEFF/,'');let rows=[],r=[],v='',q=false;for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(q&&s[i+1]==='"'){v+='"';i++}else q=!q}else if(c===','&&!q){r.push(v);v=''}else if((c==='\n'||c==='\r')&&!q){if(c==='\r'&&s[i+1]==='\n')i++;r.push(v);rows.push(r);r=[];v=''}else v+=c}if(q)throw Error('CSVの引用符が閉じていません');if(r.length||v)rows.push([...r,v]);return rows}
function importAnswers(s){
 let [head,...records]=parseCSV(s);if(!head||columns.some(k=>k!=='linked'&&!head.includes(k))||new Set(head).size!==head.length)throw Error('テンプレートの列名を確認してください');
 let seen=new Set;return records.filter(r=>r.some(Boolean)).map((r,i)=>{let src=Object.fromEntries(head.map((k,j)=>[k,r[j]||''])),p=blank(),num=Number(src.num);
 function bad(k){throw Error((i+2)+'行目の '+k+' を確認してください')}
 if(!Number.isSafeInteger(num)||num<1||seen.has(num))bad('num');seen.add(num);
 for(let k of Object.keys(caps)){let a=src[k].split('|').filter(Boolean);if(k==='issues')a=a.map(x=>ISSUES.find(t=>t.name===x)?.id||x);
 let opts=k==='issues'?[...catalog.keys(),'その他','探索中']:[...O[k==='tryRole'?'role':k],uncertain,...(['will','can'].includes(k)?['その他']:[])];
 if(a.length>caps[k]||new Set(a).size!==a.length||a.some(x=>!opts.includes(x)))bad(k);p[k]=a}
 if(src.style){p.style=src.style.split('|').map(Number);if(p.style.length!==5||p.style.some(v=>!Number.isInteger(v)||v<0||v>5))bad('style')}
 for(let k of ['nick','other','willText','canText']){if(src[k].length>(k==='nick'?24:80))bad(k);p[k]=src[k]}
 p.linked=src.linked||'';if(p.linked&&!catalog.has(p.linked))bad('linked');
 p.progress=Number(src.progress||0);if(!Number.isInteger(p.progress)||p.progress<0||p.progress>7)bad('progress');
 if(!['true','false',''].includes(src.submitted))bad('submitted');return {...p,num,id:'csv'+num,owner:'proxy',submitted:src.submitted==='true'};
 })
}
function exportTeams(teams,rows){return csvText([['テーブル','参加番号','ニックネーム'],...teams.flatMap((t,i)=>t.map(id=>{let p=rows.find(x=>x.id===id);return [i+1,p.num,p.nick]}))])}

