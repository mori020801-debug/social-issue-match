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
 const a=env.authenticatedContext('a').firestore(),b=env.authenticatedContext('b').firestore(),admin=env.authenticatedContext('instructor').firestore(),guest=env.unauthenticatedContext().firestore();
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
 console.log('PASS Firestore Rules regression suite');
}finally{await env.cleanup()}

