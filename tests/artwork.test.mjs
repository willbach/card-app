import coverArt from '../src/fold/coverArt.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {artworkAlbums,ageAt,childMemories,creditArtists,refreshArtists,artistsOf,byline} from '../src/fold/artwork.ts';
import {activateWithAlbumChoice,receiveTourMessage,takeAlbumChoice} from '../src/fold/tourMessage.ts';

test('calendar ages use completed months and require two exact dates',()=>{
  assert.equal(ageAt('2020-02-29','2021-02-28'),'1 year');
  assert.equal(ageAt('2020-05-31','2024-08-30'),'4 years, 2 months');
  assert.equal(ageAt('2020-05-31','2024-08-31'),'4 years, 3 months');
  assert.equal(ageAt('2024-08-31','2024-09-01'),'Under 1 month');
  for(const date of ['2024','2024-02-31','2021-03-20',''])assert.equal(ageAt('2021-03-21',date),'');
  assert.equal(ageAt(undefined,'2025-01-02'),'');
});

test('child timeline uses identity and excludes other artists and sent cards',()=>{
  const a={format:'artwork',date:'2025-12-01',artist:'S',artistId:'a'};
  const b={...a,artistId:'b'};
  const card={format:'folded',date:'2023',recipientChildId:'a'};
  const items=[a,b,card,{...card,sent:true}];
  assert.deepEqual(childMemories(items,'a'),[a,card]);
  assert.equal(items[0],a);
});

test('child artwork runs newest first across albums and within each year',()=>{
  const items=['2024-01-03','2025','2025-03-01','2025-11-02','2023'].map((date,i)=>({
    format:'artwork',album:i%2?'School':'Drawings',artists:[{id:'a',name:'Mia'}],date
  }));
  assert.deepEqual(childMemories(items,'a').map(c=>c.date),
    ['2025-11-02','2025-03-01','2025','2024-01-03','2023']);
  assert.equal(items[0].date,'2024-01-03');
});

test('artwork example and selected albums follow the matching session only',async()=>{
  let step,kind;
  const props={done:value=>{step=value},openSample:k=>{kind=k}};
  receiveTourMessage('sample:artwork',props);
  assert.equal(kind,'artwork');
  receiveTourMessage('account:10:#9e5259:children:Unknown',props);
  assert.equal(step,undefined);
  receiveTourMessage('account:10:#9e5259:children:Arts & crafts|First drawings',props);
  await activateWithAlbumChoice('art',step.childAlbums,async()=>{},step.albums);
  let names;
  assert.equal(takeAlbumChoice('other',x=>{names=x}),undefined);
  assert.equal(names,undefined);
  assert.equal(takeAlbumChoice('art',x=>{names=x}),true);
  assert.deepEqual(names,['Arts & crafts','First drawings']);
  assert.equal(takeAlbumChoice('art'),undefined);
});

test('all starter covers have unique illustrations and pass through sign-in',()=>{
  const {starterAlbums,colors,motifs}=coverArt;
  const names=starterAlbums.map(a=>a.name);
  assert.equal(new Set(starterAlbums.map(a=>a.motif)).size,10);
  for(const album of starterAlbums){
    assert.ok(colors.some(c=>c.id===album.color));
    assert.ok(motifs.some(m=>m.id===album.motif&&m.path));
  }
  let step;
  receiveTourMessage('account:10:#9e5259:own:'+names.join('|'),{done:value=>{step=value}});
  assert.deepEqual(step.albums,names);
});

test('joint art keeps profile links separate from names, including after a rename',()=>{
  const legacy={format:'artwork',date:'2025-01-15',artistId:'a',artist:'Sam'};
  const joint=creditArtists(legacy,[...artistsOf(legacy),{id:'b',name:'Alex'},{name:'Sam'}]);
  assert.equal(byline(joint),'By Sam & Alex & Sam');
  for(const id of ['a','b'])assert.deepEqual(childMemories([joint],id),[joint]);
  assert.deepEqual(childMemories([joint],'Sam'),[]);
  const renamed=refreshArtists(joint,id=>id==='a'?'Samantha':undefined);
  assert.equal(byline(renamed),'By Samantha & Alex & Sam');
  const removed=creditArtists(renamed,artistsOf(renamed).filter(a=>a.id==='b'));
  assert.equal(removed.artistId,'b');
  assert.equal(removed.artist,'Alex');
  assert.deepEqual(childMemories([removed],'a'),[]);
  assert.equal(byline(creditArtists(removed,[])),'Artwork');
  assert.equal(byline(refreshArtists(legacy,()=> 'Samantha')),'By Samantha');
});

test('saving the example drawing files it under the artist and reuses the album on later saves',()=>{
  const profiles=new Map([['a','Mia'],['b','Leo']]);
  const example={format:'artwork',album:'First drawings',artistId:'a'};
  const {card,created}=artworkAlbums(example,new Map(),profiles,()=>'mia-drawings');
  assert.equal(card.album,'mia-drawings');
  assert.deepEqual(card.albums,['mia-drawings']);
  assert.deepEqual(created,[['mia-drawings',{title:'First drawings',design:null,children:['a']},[['a','Mia']]]]);
  const records=new Map(created);
  const next=artworkAlbums({...example,albums:['First drawings','mia-drawings']},records,profiles,()=>assert.fail());
  assert.deepEqual(next,{card,created:[]});
});

test('same-title albums for other owners stay intact and joint art gets a shared cover',()=>{
  const profiles=new Map([['a','Mia'],['b','Leo']]);
  const design={color:'teal',motif:'palette'};
  const mine={title:'Paintings',children:[],design};
  const mia={title:'Paintings',children:['a'],design:null};
  const records=new Map([['owner',mine],['mia',mia]]);
  const art={format:'artwork',albums:['owner','School artwork'],artists:[{id:'b'},{name:'Gran'},{id:'a'}]};
  let n=0;
  const {card,created}=artworkAlbums(art,records,profiles,()=>String(++n));
  assert.deepEqual(card.albums,['1','2']);
  assert.equal(card.album,'1');
  assert.deepEqual(created[0][1],{...mine,children:['a','b']});
  assert.deepEqual(created[1][1].children,['a','b']);
  assert.deepEqual(mine.children,[]);
  assert.deepEqual(mia.children,['a']);
  records.set('1',created[0][1]);
  const next=artworkAlbums({...art,albums:['paintings'],artists:[{id:'a'},{id:'b'}]},records,profiles,()=>assert.fail());
  assert.equal(next.card.album,'1');
});

test('handwritten names, missing profiles, unfiled artwork and greeting cards do not create albums',()=>{
  const base={format:'artwork',album:'First drawings',artistId:'a'};
  for(const card of [{...base,format:'folded'},{...base,artistId:'deleted'},{...base,artists:[{name:'Mia'}]},
    {...base,album:'Other'},{...base,albums:[]}]){
    const result=artworkAlbums(card,new Map(),new Map([['a','Mia']]),()=>assert.fail());
    assert.equal(result.card,card);
    assert.deepEqual(result.created,[]);
  }
});

test('a shared parent and child album keeps one id for individual and joint artwork',()=>{
  const profiles=new Map([['a','Mia'],['b','Leo']]);
  const album={title:'Paintings',children:['a','b'],includeMe:true,design:null};
  const records=new Map([['mia',{...album,children:['a'],includeMe:false}],['shared',album]]);
  for(const artists of [[{id:'a'}],[{id:'b'}],[{id:'a'},{id:'b'}]]){
    const art={format:'artwork',album:'shared',artists};
    const {card,created}=artworkAlbums(art,records,profiles,()=>assert.fail());
    assert.deepEqual(card.albums,['shared']);
    assert.deepEqual(created,[]);
  }
});
