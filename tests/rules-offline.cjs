// Offline regression of the predicates used in this project's rules.
// This small adapter does not implement Firebase evaluation limits or IAM.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const rules=fs.readFileSync(path.join(__dirname,'../firestore.rules'),'utf8');
function translate(x){
 return x.replace(/root\(\)\.get\('([a-z]+)',([^)]*)\)/g,'(root().$1??$2)').replace('existsAfter(','afterExists(').replace(/\/databases\/\$\(database\)\/documents\/[\w/$.()]+/g,p=>{
 // Match path segments only; trailing parentheses belong to the calling function.
 let found=p.match(/^\/databases\/\$\(database\)\/documents\/((?:(?:\$\([\w.]+\)|[A-Za-z0-9_]+)(?:\/(?=\$|[A-Za-z0-9_])|(?=\)|$)))+)/);
 if(!found)throw Error('Path syntax '+p);
 return '`'+found[1].replace(/\$\(([\w.]+)\)/g,'${$1}')+'`'+p.slice(found[0].length)
 }).replace(/([\w.]+) is (string|int|bool|list)/g,'isType($1,"$2")')
 .replace(/([\w.]+)\.keys\(\)/g,'Object.keys($1)').replace(/request.resource.data.diff\(resource.data\).affectedKeys\(\)/g,'diff(request.resource.data,resource.data)').replace(/([\w.]+)\.matches\(([^)]+)\)/g,'new RegExp("^"+$2+"$").test($1)')
}
const matches=[...rules.matchAll(/^\s*match (\S+) \{/gm)];const blocks=new Map;
for(let [i,m] of matches.entries())blocks.set(m[1],rules.slice(m.index+m[0].length,matches[i+1]?.index));
const root=blocks.get('/databases/{database}/documents'),session=blocks.get('/sessions/{s}');
const fns=s=>[...s.matchAll(/function (\w+)\(([^)]*)\)\s*\{\s*return ([\s\S]*?);\s*\}/g)].map(m=>'function '+m[1]+'('+m[2]+'){return '+translate(m[3])+'}').join('\n');
const empty={owner:'',num:1,excluded:false,nick:'',other:'',willText:'',canText:'',issues:[],value:[],approach:[],role:[],tryRole:[],can:[],will:[],style:[0,0,0,0,0],submitted:false,progress:0};
const token='0123456789abcdef',other='0123456789abcdee',sessionID='A',base='sessions/A/',slot=base+'slots/'+token,user=base+'members/u';
let records={'teachers/t':{},'sessions/A':{stage:'collect',open:true},'sessions/B':{stage:'collect',open:true},[slot]:{...empty},[base+'slots/'+other]:{...empty,num:2},['sessions/B/slots/'+token]:{...empty}};
let count=0;
function check(expected,uid,method,target,data={},batch={}){
 let parts=target.split('/'),sub=parts.length===2?'/'+parts[0]+'/{'+(parts[0]==='sessions'?'s':'id')+'}':'/'+parts[2]+'/{'+(parts[2]==='members'?'u':'k')+'}',block=blocks.get(sub);assert.ok(block,sub);
 let cond=[...block.matchAll(/allow ([\w,]+): if ([\s\S]*?);/g)].filter(m=>m[1].split(',').some(k=>k===method||k==='read'&&['get','list'].includes(method)||k==='write'&&['create','update','delete'].includes(method))).map(m=>'('+translate(m[2])+')');
 let fixture=JSON.stringify({s:parts[1],id:parts[1],k:parts[3],u:parts[3],request:{auth:uid?{uid,token:{firebase:{sign_in_provider:'anonymous'}}}:null,time:42,resource:{data}},resource:{data:records[target]},records,after:{...records,...batch}});
 let script='const {s,id,k,u,request,resource,records,after}='+fixture+';'+
 'const afterExists=k=>!!after[k],exists=k=>Object.hasOwn(records,k),get=k=>({data:records[k]}),getAfter=k=>({data:after[k]});const isType=(x,t)=>t==="int"?Number.isInteger(x):t==="list"?Array.isArray(x):typeof x===(t==="bool"?"boolean":t); const diff=(a,b)=>[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])); Array.prototype.hasAny=function(a){return this.some(x=>a.includes(x))};Array.prototype.hasOnly=function(a){return this.every(x=>a.includes(x))};Array.prototype.toSet=function(){return [...new Set(this)]};Array.prototype.size=String.prototype.size=function(){return this.length};'+
 fns(root)+(parts[0]==='sessions'?fns(session):'')+(block===session?'':fns(block))+';Boolean('+ (cond.join('||')||'false') +')';
 let actual=vm.runInNewContext(script);
 assert.equal(actual,expected,uid+' '+method+' '+target);count++;
}
check(false,null,'get','sessions/A');check(false,'u','get','sessions/A');check(false,'u','create','teachers/u');check(false,'u','list',slot);check(false,'u','get',slot);
let claimed={...empty,owner:'u',nick:'架空'},member={slot:token,clock:42},batch={[slot]:claimed,[user]:member};
check(true,'u','update',slot,claimed,batch);check(true,'u','create',user,member,batch);
Object.assign(records,batch);
check(false,'v','update',slot,{...claimed,owner:'v'});check(true,'u','get','sessions/A');check(true,'u','get',slot);check(false,'v','get',slot);check(false,'u','get','sessions/B');check(false,'u','get','sessions/B/slots/'+token);
check(true,'u','update',slot,{...claimed,issues:['Q01']});check(false,'u','update',slot,{...claimed,owner:'t'});check(false,'u','update',slot,{...claimed,excluded:true});check(false,'u','update',slot,{...claimed,issues:['x']});check(false,'u','update',slot,{...claimed,issues:['Q01','Q02','Q03','Q04','Q05','Q06']});check(false,'u','update',slot,{...claimed,style:[1,2,3,4,9]});check(false,'u','update',slot,{...claimed,other:'x'.repeat(81)});check(false,'u','update',base+'slots/'+other,{...empty,issues:['Q01']});
check(false,'u','get',base+'results/'+token);check(false,'u','get',base+'private/plan');check(false,'u','update','sessions/A',{stage:'published'});check(true,'t','update','sessions/A',{stage:'published'});check(true,'t','list',slot);check(true,'t','create',base+'private/plan',{});
records['sessions/A'].stage='published';check(true,'u','get',base+'results/'+token);check(false,'u','get',base+'results/'+other);check(false,'u','update',slot,{...claimed,issues:['Q01']});
const gate='1234567890abcdef0123456789abcdef', free=base+'invites/'+gate+'/free/'+token;
records['sessions/A']={format:2,stage:'collect',open:true,invite:gate};records[slot]={...empty};delete records[user];records[free]={num:1};
let member2={...member,gate},change={[slot]:claimed,[user]:member2,[free]:null};
check(false,'u','create',user,member,batch);check(false,'u','create',user,{...member2,gate:'invalid'},change);
check(false,'u','create',user,member2,{[slot]:claimed,[user]:member2});check(true,'u','create',user,member2,change);
Object.assign(records,change);
let answer={...claimed,states:['ready','saved','new','new','new','new','new'],updated:42};
check(true,'u','update',slot,answer);check(false,'u','update',slot,{...answer,states:['ready']});check(false,'u','update',slot,{...answer,updated:1});
records[slot]={...claimed,excluded:true};check(false,'u','update',slot,{...answer,excluded:true});
records['sessions/A'].stage='published';check(false,'u','get',base+'results/'+token);
console.log('PASS '+count+' offline rules predicate cases (not the official emulator).');
