import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {activeReminders,allReminderIds,markReminder,setReminderDate,thankRecord,noteMode,editNote,changeSenders} from '../src/fold/senders.ts';
import {preferenceStore} from '../src/fold/preferenceStore.ts';
const base={sender:'Anya',additionalSenders:['Kai'],thank:true,thanked:false,sent:false,reminder:'after dinner'};
const add=(card,name,date='2030-07-14')=>setReminderDate(card,name,date,randomUUID);

test('shared reminder survives serialization, date changes, clear and undo sent',()=>{
 const card=JSON.parse(JSON.stringify(thankRecord(add(base))));
 const [active]=activeReminders(card);
 assert.equal(active.name,'Anya & Kai');
 assert.equal(card.reminder,'after dinner');
 const changed=add(card,undefined,'2030-07-15');
 assert.equal(activeReminders(changed)[0].id,active.id);
 for(const hidden of [add(card,undefined,''),markReminder(card,active.id),{...card,thank:false},{...card,sent:true}]){
   assert.deepEqual(activeReminders(hidden),[]);
   assert.deepEqual(allReminderIds(hidden),[active.id]);
 }
 assert.deepEqual(activeReminders({...markReminder(card,active.id),thanked:false}),[active]);
 assert.deepEqual(activeReminders(add(card,undefined,'2030-02-29')),[]);
});
test('inactive senders cannot receive alerts and only the selected person is marked sent',()=>{
 const card=add(add(noteMode(add(base),true),'Anya'),'Kai');
 assert.equal(new Set(allReminderIds(card)).size,3);
 const [a,k]=activeReminders(card);
 const restored=JSON.parse(JSON.stringify(thankRecord(editNote(card,'Anya',{draft:'Hi'}))));
 assert.deepEqual(activeReminders(changeSenders(restored,'Kai',['Anya'])),[k,a]);
 assert.deepEqual(activeReminders(changeSenders(restored,'Kai',[])),[k]);
 const sent=markReminder(restored,k.id);
 assert.deepEqual(activeReminders(sent),[a]);
 assert.equal(sent.thanked,false);
 assert.equal(markReminder(sent,a.id).thanked,true);
 assert.equal(markReminder(sent,card.thankReminder.id),sent);
 assert.deepEqual(activeReminders(noteMode(sent,false)),activeReminders(addWithOriginal()));
 function addWithOriginal(){return {...base,thankReminder:card.thankReminder};}
});
test('draft suggestions default off, survive restart, and never leak into samples or another account',async()=>{
 const data=new Map();
 let current;
 const storage={getItem:async k=>data.get(k),setItem:async(k,v)=>data.set(k,v)};
 const store=preferenceStore(storage,v=>current=v);
 const end=store.attach('A');
 assert.equal(current.suggestions,false);
 store.change({suggestions:true});
 end();
 store.attach('B');
 await store.settled();
 assert.equal(current.suggestions,false);
 store.attach();store.change({theme:2});
 store.attach('A');store.change({reduceMotion:true});
 await store.settled();
 assert.deepEqual(current,{theme:0,suggestions:true,reduceMotion:true});
 assert.equal(data.size,1);
 store.change({suggestions:false});
 await store.settled();
 const fresh=preferenceStore(storage,v=>current=v);
 fresh.attach('A');await fresh.settled();
 assert.equal(current.suggestions,false);
});
