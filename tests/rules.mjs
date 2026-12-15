import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,updateDoc,collection,getDocs,writeBatch,serverTimestamp} from 'firebase/firestore';
const projectId='demo-social-issue-match';
const env=await initializeTestEnvironment({projectId,firestore:{rules:readFileSync(new URL('../firestore.rules',import.meta.url),'utf8')}});
await env.clearFirestore();
const tokenA='0123456789abcdef',tokenB='1123456789abcdef';
const slot={owner:'',nick:'',num:1,excluded:false,issues:[],approach:[],value:[],will:[],can:[],role:[],tryRole:[],other:'',willText:'',canText:'',style:[0,0,0,0,0],progress:0,submitted:false};
const root='sessions/test',sa=root+'/slots/'+tokenA,sb=root+'/slots/'+tokenB;
try{
 await env.withSecurityRulesDisabled(async ctx=>{let d=ctx.firestore();
 for(let [p,v] of [[root,{open:true,stage:'collect'}],['sessions/other',{open:true,stage:'collect'}],[sa,{...slot,id:tokenA}],[sb,{...slot,id:tokenB,num:2}],['sessions/other/slots/'+tokenA,slot],['teachers/instructor',{active:true}],[root+'/results/'+tokenA,{table:1}],[root+'/private/plan',{teams:[]}]])await setDoc(doc(d,p),v)});
 const a=env.authenticatedContext('a',{firebase:{sign_in_provider:'anonymous'}}).firestore(),b=env.authenticatedContext('b',{firebase:{sign_in_provider:'anonymous'}}).firestore(),admin=env.authenticatedContext('instructor').firestore(),guest=env.unauthenticatedContext().firestore();
 const claim=(db,uid,token,session='test')=>{let batch=writeBatch(db),r='sessions/'+session;batch.update(doc(db,r+'/slots/'+token),{owner:uid,nick:'架空'});batch.set(doc(db,r+'/members/'+uid),{slot:token,clock:serverTimestamp()});return batch.commit()};
 await assertFails(getDoc(doc(guest,root)));await assertFails(getDoc(doc(a,root)));
 await assertFails(setDoc(doc(a,'teachers/a'),{active:true}));
 await assertFails(claim(a,'a','0000000000000000'));await assertSucceeds(claim(a,'a',tokenA));
 await assertFails(claim(b,'b',tokenA));await assertSucceeds(claim(b,'b',tokenB));
 await assertSucceeds(getDoc(doc(a,sa)));await assertSucceeds(getDoc(doc(a,root)));
 await assertFails(getDoc(doc(a,sb)));await assertFails(getDocs(collection(a,root+'/slots')));await assertFails(updateDoc(doc(a,sb),{nick:'不可'}));
 await assertFails(getDoc(doc(a,'sessions/other/slots/'+tokenA)));await assertFails(updateDoc(doc(a,root),{stage:'published'}));
 await assertFails(getDoc(doc(a,root+'/private/plan')));await assertFails(getDoc(doc(a,root+'/results/'+tokenA)));
 await assertFails(updateDoc(doc(a,sa),{style:[0,2,9,0,0]}));await assertFails(updateDoc(doc(a,sa),{issues:['Q01','Q02','Q03','Q04','Q05','Q06']}));
 await assertFails(updateDoc(doc(a,sa),{other:'長'.repeat(81)}));await assertFails(updateDoc(doc(a,sa),{excluded:true}));await assertFails(updateDoc(doc(a,sa),{issues:['任意文字']}));await assertSucceeds(updateDoc(doc(a,sa),{issues:['Q01'],progress:2}));await assertSucceeds(updateDoc(doc(a,sa),{submitted:true}));await assertFails(updateDoc(doc(a,sa),{submitted:false}));
 await assertSucceeds(updateDoc(doc(admin,root),{stage:'published',open:false}));await assertSucceeds(getDoc(doc(a,root+'/results/'+tokenA)));await assertFails(getDoc(doc(b,root+'/results/'+tokenA)));await assertFails(updateDoc(doc(b,sb),{progress:3}));
 const v='sessions/v2',gate='0123456789abcdef0123456789abcdef',free=k=>v+'/invites/'+gate+'/free/'+k;
 await env.withSecurityRulesDisabled(async ctx=>{let f=ctx.firestore();await setDoc(doc(f,v),{format:2,invite:gate,open:true,stage:'collect'});for(let [j,k] of [tokenA,tokenB].entries()){await setDoc(doc(f,v+'/slots/'+k),{...slot,id:k,num:j+1});await setDoc(doc(f,free(k)),{num:j+1})}});
 const shared=(d,uid,k,g=gate)=>{let b=writeBatch(d);b.update(doc(d,v+'/slots/'+k),{owner:uid,nick:'架空'});b.set(doc(d,v+'/members/'+uid),{slot:k,gate:g,clock:serverTimestamp()});b.delete(doc(d,free(k)));return b.commit()};
 await assertFails(getDocs(collection(guest,v+'/invites/'+gate+'/free')));
 await assertSucceeds(getDocs(collection(a,v+'/invites/'+gate+'/free')));
 await assertFails(shared(a,'a',tokenA,'wrong'));await assertSucceeds(shared(a,'a',tokenA));
 await assertFails(shared(b,'b',tokenA));await assertFails(shared(a,'a',tokenB));
 await assertFails(getDoc(doc(b,v+'/slots/'+tokenA)));
 const save={issues:['Q01'],states:['ready','saved','new','new','new','new','new'],updated:serverTimestamp()};
 await assertSucceeds(updateDoc(doc(a,v+'/slots/'+tokenA),save));await assertFails(updateDoc(doc(a,v+'/slots/'+tokenA),{...save,num:12}));
 await assertSucceeds(updateDoc(doc(admin,v),{open:false}));await assertFails(shared(b,'b',tokenB));
 await assertSucceeds(updateDoc(doc(admin,v+'/slots/'+tokenA),{excluded:true}));
 await assertFails(updateDoc(doc(a,v+'/slots/'+tokenA),save));await assertSucceeds(updateDoc(doc(admin,v),{stage:'published'}));await assertFails(getDoc(doc(a,v+'/results/'+tokenA)));
 // A fresh anonymous browser cannot look up the old member, list answers,
 // transfer ownership or claim the existing seat, even with its public classroom number.
 const returning=env.authenticatedContext('new-device',{firebase:{sign_in_provider:'anonymous'}}).firestore();
 await assertFails(getDoc(doc(returning,v+'/members/a')));
 await assertFails(getDocs(collection(returning,v+'/slots')));
 await assertFails(getDoc(doc(returning,v+'/slots/'+tokenA)));
 await assertFails(updateDoc(doc(returning,v+'/slots/'+tokenA),{owner:'new-device'}));
 await assertFails(setDoc(doc(returning,v+'/members/new-device'),{slot:tokenA,clock:serverTimestamp(),gate}));
 console.log('PASS Firestore Rules regression suite including new-device isolation');
}finally{await env.cleanup()}

