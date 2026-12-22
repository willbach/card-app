import test from 'node:test';
import assert from 'node:assert/strict';
import {peopleNames,cardByline,normalizeSenders} from '../src/fold/senders.ts';
import directory from '../src/fold/people.js';
import { recipientChoices, birthdays, blank, calendarEvent, christmas, localDay, members, sharedAddressChange } from '../src/fold/planner.ts';

test('one recipient has independent dates and sent status on each list', () => {
  const xmas = christmas(2027);
  const entry = {
    person: {...blank('Mae'), day:'3', month:'1', lead:7},
    memberships: [
      {list:birthdays, sent:''},
      {list:xmas, sent:'sent', reminderDate:'2027-12-10'},
      {list:'Graduation', sent:'', reminderDate:'2027-12-12'},
      {list:'Invitations', sent:''},
    ],
  };
  const row = list => members([entry],list,new Date(2027,11,12,22))[0];
  assert.equal(row('Invitations').alert,undefined);
  assert.equal(row('Graduation').alert.status,'Due today');
  assert.equal(row(xmas).alert.status,'Overdue');
  assert.equal(row(xmas).alert.birthday,undefined);
  assert.equal(row(xmas).done,true);
  assert.equal(row(birthdays).done,false);
  assert.deepEqual(row(birthdays).alert.due,new Date(2027,11,27));
  assert.deepEqual(row(birthdays).alert.birthday,new Date(2028,0,3));
  assert.equal(members([entry],christmas(2028),new Date()).length,0);
});

test('one-off reminders use the selected local day with no birthday inference', () => {
  assert.equal(localDay('2027-02-29'),undefined);
  assert.equal(localDay('2027-13-01'),undefined);
  assert.equal(localDay(''),undefined);
  const day=localDay('2028-02-29');
  const event=calendarEvent('Mae','Graduation',day);
  assert.deepEqual(event,{
    title:'Send a card to Mae · Graduation',
    startDate:new Date(2028,1,29,9),
    endDate:new Date(2028,1,29,9,15),
  });
  assert.equal(calendarEvent('Mae',birthdays,day).title,'Send a birthday card to Mae');
});

test('address confirmation includes a prospective list and excludes unchanged or unshared addresses', () => {
  const entry = {
    person:{...blank('Mae'),address:'34 Rose Street\nLisboa'},
    memberships:[{list:birthdays, sent:'2027-2-3'}],
  };
  assert.equal(sharedAddressChange(entry,birthdays,''),undefined);
  assert.equal(sharedAddressChange(entry,christmas(2027),' 34 Rose Street\nLisboa '),undefined);
  assert.equal(sharedAddressChange(undefined,christmas(2027),'New'),undefined);
  const lists=[birthdays,christmas(2027)];
  assert.deepEqual(sharedAddressChange(entry,christmas(2027),'New'),{
    name:'Mae', before:entry.person.address, after:'New', lists,
  });
  entry.memberships.push({list:christmas(2027),sent:'sent',reminderDate:'2027-12-10'});
  assert.deepEqual(sharedAddressChange(entry,christmas(2027),'  '),{
    name:'Mae', before:entry.person.address, after:'', lists,
  });
  entry.person.address='';
  assert.equal(sharedAddressChange(entry,birthdays,'New'),undefined);
});

test('sending choices include all People, skip duplicates and separate other lists',()=>{
  const cards=[{sender:'Robin',additionalSenders:['Pat','RobIN']},{sent:true,recipient:'Kim'},
    {format:'artwork',artist:'Artist'},{sender:''},{sender:'Sam'}];
  const names=peopleNames(cards);
  const entry=(name,list)=>({person:blank(name),memberships:[{list}]});
  const entries=[entry('  robin ',birthdays),entry('pat','Party'),entry('Chris','Party')];
  directory.filter='Family';
  directory.get('Sam').pinned=true;
  try{
    const options=recipientChoices(directory.list(names,''),entries,birthdays);
    assert.deepEqual(options,{people:['Sam','Kim','Pat'],others:['Chris']});
    assert.equal(directory.filter,'Family');
    assert.deepEqual(recipientChoices([],[],birthdays),{people:[],others:[]});
  }finally{directory.filter='';directory.get('Sam').pinned=false;}
});

test('missing recipients and senders do not create an Unknown contact',()=>{
  assert.deepEqual(peopleNames([{sent:true},{sent:true,recipient:'   '},{sender:''},{sender:'Unknown'},
    {sender:'Anna',additionalSenders:['Unknown','Mum']}]),['Anna','Mum']);
});

test('People edits survive a catalog reload without changing the card identity',()=>{
  const people=directory.create(false);
  people.createGroup('School');
  people.addGroup('Anna Smith',' Book   club ');
  people.addGroup('Anna Smith','book CLUB');
  Object.assign(people.get('Anna Smith'),{first:'Zoe',last:'Adams'});
  const saved=JSON.parse(JSON.stringify(people.snapshot()));
  const restored=directory.create(false);
  restored.restore(saved);
  assert.equal(restored.display('Anna Smith'),'Zoe Smith');
  assert.deepEqual(restored.groups,['Family','Friends','School','Book club']);
  const names=['Anna Smith','Jane Jones','Unknown'];
  assert.deepEqual(restored.list(names),['Jane Jones','Anna Smith']);
  restored.sort=1;
  assert.deepEqual(restored.list(names),['Anna Smith','Jane Jones']);
  assert.deepEqual(restored.list(names,'Book club'),['Anna Smith']);
  assert.equal(directory.create(false).display('Anna Smith'),'Anna Smith');
});

test('sent cards in any album can show the family without a recipient',()=>{
  const card={format:'folded',album:'Family',sent:true,sender:'Me',additionalSenders:['Mia','Leo','Mia']};
  assert.deepEqual(normalizeSenders(card),{sender:'Me',additionalSenders:['Mia','Leo']});
  for(const recipient of ['',undefined,'  ','Unknown']){
    const sent={...card,recipient};
    assert.equal(cardByline(sent),'From Me, Mia & Leo');
    assert.deepEqual(peopleNames([sent]),[]);
  }
  assert.equal(cardByline({...card,recipient:'Gran'}),'To Gran');
  assert.equal(cardByline({sent:true,sender:'Me'}),'From Me');
  assert.equal(cardByline({sender:'Gran',sent:false}),'From Gran');
});

test('blank and legacy placeholder senders leave no byline or contact',()=>{
  for(const sender of ['', '   ', 'Unknown', ' unknown ']){
    const card={format:'folded',sent:false,sender};
    assert.equal(cardByline(card),'');
    assert.equal(cardByline({...card,sent:true}),'');
    assert.equal(cardByline({...card,sent:true,recipient:'Gran'}),'To Gran');
    assert.deepEqual(normalizeSenders(card),{sender:'',additionalSenders:[]});
    assert.deepEqual(peopleNames([card]),[]);
    assert.equal(cardByline({...card,additionalSenders:['Mia','Leo']}),'From Mia & Leo');
  }
});
