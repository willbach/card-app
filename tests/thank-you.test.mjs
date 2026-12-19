import test from 'node:test';
import assert from 'node:assert/strict';
import {changeSenders,noteMode,editNote,activeNotes,progress,outstanding,thankRecord} from '../src/fold/senders.ts';
const card={sender:'Mum',additionalSenders:['Dad'],thank:true,thanked:true,draft:'A family note',sent:false,images:['never export me']};

test('shared draft and status survive individual editing and cloud metadata restoration',()=>{
  let split=noteMode(card,true);
  split=editNote(split,'Dad',{draft:'For Dad',sent:true});
  split=editNote(split,'Mum',{draft:'For Mum'});
  assert.equal(split.thanked,false);
  assert.equal(progress(split),'1 of 2 thank-yous sent');
  assert.equal(outstanding(split),1);
  const record=JSON.parse(JSON.stringify(thankRecord(split)));
  assert(!('images' in record));
  const shared=noteMode(record,false);
  assert.equal(shared.thanked,true);
  assert.equal(shared.draft,'A family note');
  split=noteMode(shared,true);
  assert.equal(split.thanked,false);
  assert.equal(activeNotes(split)[1].draft,'For Dad');
  assert.equal(editNote(split,'Mum',{sent:true}).thanked,true);
});

test('matching senders retain drafts through reorder, removal and re-addition',()=>{
  const split=editNote(noteMode(card,true),'Dad',{draft:'Private',sent:true});
  const added=changeSenders(split,'  DAD ',['Mum','Nina','Dad']);
  assert.equal(progress(added),'1 of 3 thank-yous sent');
  assert.equal(activeNotes(added)[0].draft,'Private');
  const removed=changeSenders(added,'Mum',['Nina']);
  assert.equal(progress(removed),'0 of 2 thank-yous sent');
  assert(activeNotes(removed).every(n=>n.draft===undefined));
  assert.equal(activeNotes(changeSenders(removed,'Mum',['Dad']))[1].draft,'Private');
});
test('a new co-sender does not inherit a previously sent note',()=>{
  const single={...card,additionalSenders:[],draft:'Dear Mum'};
  const paired=changeSenders(single,'Mum',['Dad']);
  assert.equal(paired.thanked,false);
  assert.equal(activeNotes(noteMode(paired,true))[0].draft,'Dear Mum');
  assert.equal(progress(noteMode(paired,true)),'1 of 2 thank-yous sent');
});
