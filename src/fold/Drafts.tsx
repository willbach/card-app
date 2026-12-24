import {sampleDrafts} from './sampleDrafts';
import {takeDemoScan} from './demoScan';
import {refreshArtists} from './artwork';
import {takeAlbumChoice} from './tourMessage';
import {usePortraitCatalog} from './PersonPhotos';
import {statusFor,type ThankRecord} from './senders';
import React,{createContext,useContext,useEffect,useState,useSyncExternalStore} from 'react';
import {AppState,Platform,Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {randomUUID} from 'expo-crypto';
import {DraftBook,catalogId,type Entry} from './draftBook';
import {draftTransport} from './draftApi';
import {accent,filled} from './preferences';
import {colors,fonts,type Card} from './shared';
import {starterDesign,useAlbums} from './Covers';

const Context=createContext<DraftBook|null>(null);
export const useBook=()=>useContext(Context)!;
export function DraftProvider({scope,children}:{scope:string;children:React.ReactNode}){
  const [book]=useState(()=>new DraftBook(randomUUID,draftTransport(scope)));
  useEffect(()=>{
    void book.list();
    const sub=AppState.addEventListener('change',state=>{
      book.flushAll();
      if(state==='active')void book.list();
    });
    return ()=>{sub.remove();book.flushAll();};
  },[book]);
  return <Context.Provider value={book}>{children}</Context.Provider>;
}

const labels={
  oversize:'This scan is too large to save. Try fewer photos.',session:'This session only',pending:'Saving…',saved:'Saved to cloud storage',error:'We couldn’t save your changes. Tap to retry.',
  conflict:'Changed elsewhere · Save a copy',loading:'Opening…',removing:'Discarding…',
  removeError:'We couldn’t discard this scan. Tap to retry.',loadError:'We couldn’t open this scan. Tap to retry.'
};
function Status({entry}:{entry:Entry}){
  const book=useBook();
  const canRetry=['oversize','error','conflict','removeError'].includes(entry.status);
  const label=labels[entry.status];
  return canRetry?<Pressable accessibilityRole="button" onPress={()=>book.retry(entry.id)} style={s.link}>
    <Text style={[s.small,{color:'#953744'}]}>{label}</Text>
  </Pressable>:<Text accessibilityLiveRegion="polite" style={s.small}>{label}</Text>;
}

export function SaveStrip({id,exit,busy,guest}:{guest?:boolean;id:string;exit:()=>void;busy:boolean}){
  const book=useBook();
  useSyncExternalStore(book.subscribe,book.read);
  const entry=book.entries.get(id);
  const completed=entry?.summary.kind==='completed'&&entry.status==='saved';
  const until=completed?entry.confirmationUntil:undefined;
  const [expired,setExpired]=useState<number>();
  useEffect(()=>{
    if(!until)return;
    const timer=setTimeout(()=>setExpired(until),Math.max(0,until-Date.now()));
    return ()=>clearTimeout(timer);
  },[until]);
  if(!entry||(completed&&(!until||expired===until||until<=Date.now())))return null;
  return <View style={[s.row,{backgroundColor:'#F3E6DB',paddingHorizontal:12}]}>
    <View style={{flex:1}}>{guest?<Text style={s.small}>Save a draft to finish later</Text>:<Status entry={entry}/>}</View>
    {entry.summary.kind!=='completed'&&<Pressable disabled={busy} accessibilityRole="button" style={s.link} onPress={exit}>
      <Text style={[s.action,{color:accent()}]}>Save &amp; exit</Text>
    </Pressable>}
  </View>;
}

// Keep hydration alive when people navigate away from Home while scans load.
// Only user edits trigger catalog writes, so reading never overwrites the server.
export function CloudLibrary({session,setCards,thankEdits}:{session?:string;setCards:React.Dispatch<React.SetStateAction<Card[]>>;thankEdits:Map<string,ThankRecord>}){
  const book=useBook();
  const albums=useAlbums();
  const {photos,update:restorePhotos,people,peopleRevision}=usePortraitCatalog();
  const savedPeople=React.useRef(0);
  const previousPhotos=React.useRef(photos);
  const savedRevision=React.useRef(0);
  const lastThankEdits=React.useRef(thankEdits);
  const transfers=React.useRef(new Map<string,string>());
  const loadedNotes=React.useRef(new Map<string,ThankRecord>());
  const revision=useSyncExternalStore(book.subscribe,book.read);
  React.useLayoutEffect(()=>{
    if(!book.cloud)return;
    // Keep the editable local copy through network failures and cloud retries.
    for(const [cloudId,localId] of transfers.current){
      const entry=book.entries.get(cloudId);
      if(entry?.status==='saved'&&entry.version>0&&!entry.dirty){
        transfers.current.delete(cloudId);
        void sampleDrafts.remove(localId).catch(()=>{});
      }
    }
    for(const id of loadedNotes.current.keys())if(book.deletedCards.has(id))loadedNotes.current.delete(id);
    const incoming=book.takeIncoming();
    let draftId:string|undefined;
    const scan=session&&takeDemoScan(session,id=>{draftId=id;});
    if(scan){
      const id=randomUUID();
      book.put(id,scan);
      incoming.snapshots.push(scan);
      incoming.cards.unshift(...scan.completed);
      if(draftId)transfers.current.set(id,draftId);
      void book.flush(id);
    }
    if(incoming.snapshots.length){
      const merged=new Map<string,(typeof incoming.snapshots)[number]['albums'][number]>();
      const sections=new Map<string,string>();
      for(const data of incoming.snapshots){
        if(data.catalog && data.portraits && !photos.size){
          const restored=new Map(data.portraits.map(([key,image])=>[key,image?.uri??null]));
          previousPhotos.current=restored;
          restorePhotos(restored);
        }
        for(const [id,record] of data.thankYous??[])if(!book.deletedCards.has(id)&&!loadedNotes.current.has(id))loadedNotes.current.set(id,record);
        for(const [id,name] of data.catalog??[])if(!sections.has(id))sections.set(id,name);
        for(const item of data.albums)if(!merged.has(item[0]))merged.set(item[0],item);
      }
      const catalog=incoming.snapshots.find(s=>s.catalog);
      if(catalog?.people)people.restore(catalog.people);
      albums.restore([...merged.values()],[...sections],!!catalog,catalog?.childAlbums,catalog?.birthdays);
      const notes=new Map([...loadedNotes.current,...thankEdits]);
      setCards(previous=>{
        const existing=new Set(previous.map(c=>c.id));
        return [...previous,...incoming.cards.filter(c=>!existing.has(c.id))].filter(card=>!book.deletedCards.has(card.id)).map(card=>{
          const record=notes.get(card.id);
          if(record)card=statusFor({...card,...record,id:card.id,images:card.images});
          if(card.format==='artwork')return refreshArtists(card,id=>albums.childName(id)||sections.get(id));
          const id=card.recipientChildId;
          const name=id&&!card.sent&&(albums.childName(id)||sections.get(id));
          return name&&name!==card.recipient?{...card,recipient:name}:card;
        });
      });
      return;
    }
    if(book.listing||book.listError||!book.catalogReady)return;
    if(session){
      let created=false;
      const choice=takeAlbumChoice(session,names=>{
        const existing=new Set([...albums.records.values()].map(album=>album.title.toLowerCase()));
        for(const name of new Set(names)){
          if(existing.has(name.toLowerCase()))continue;
          albums.save(undefined,{title:name,children:[],design:starterDesign(name)});
          created=true;
        }
      });
      if(choice&&albums.enableChildProfilesIfUnset())return;
      if(created)return;
    }
    const libraryChanged=savedRevision.current!==albums.revision;
    const peopleChanged=savedPeople.current!==peopleRevision;
    if(!peopleChanged&&!libraryChanged&&lastThankEdits.current===thankEdits&&previousPhotos.current===photos)return;
    savedPeople.current=peopleRevision;
    previousPhotos.current=photos;
    savedRevision.current=albums.revision;
    lastThankEdits.current=thankEdits;
    const notes=new Map([...loadedNotes.current,...thankEdits]);
    book.put(catalogId,{schema:1,people:people.snapshot(),birthdays:[...albums.birthdays],childAlbums:albums.childAlbums,completed:[],portraits:[...photos].map(([key,uri])=>[key,uri?{uri}:null]),thankYous:[...notes].filter(([id])=>!book.deletedCards.has(id)),catalog:albums.children.map(id=>[id,albums.childName(id)]),
      albums:albums.backup([...albums.records.keys()])});
    if(libraryChanged||peopleChanged)void book.flush(catalogId);
  },[session,book,revision,albums,setCards,thankEdits,photos,restorePhotos,people,peopleRevision]);
  return null;
}

type ShelfProps={resume:(id:string,album?:string)=>void;guest?:boolean};
type DraftRow={id:string;title:string;updatedAt:number;entry?:Entry};
function CompactDrafts({rows,guest=false,busy=false,open,discard}:{
  rows:DraftRow[];guest?:boolean;busy?:boolean;open:(id:string)=>void;discard:(id:string)=>void;
}){
  const [expanded,setExpanded]=useState(false);
  const [confirm,ask]=useState('');
  const {width,fontScale}=useWindowDimensions();
  const stack=width/fontScale<305;
  // Only fold away drafts that are safely saved. In particular a retry,
  // an in-flight save or a local-only scan must never disappear into a count.
  const visible=rows.filter(({entry},i)=>i===0||(entry&&entry.status!=='saved'));
  const collapsible=visible.length<rows.length;
  return <View style={s.compact}>
    {rows.length>1&&<Pressable disabled={!collapsible} accessibilityRole={collapsible?'button':'header'}
      accessibilityState={collapsible?{expanded}:undefined} style={[s.row,s.count]}
      onPress={()=>{ask('');setExpanded(!expanded);}}>
      <Text style={[s.action,{flex:1}]}>{rows.length} drafts{guest?' on this device':''}</Text>
      {collapsible&&<View style={s.more}>
        <Text style={[s.small,{color:accent()}]}>{expanded?'Show less':'Show all'}</Text>
        <Ionicons name={expanded?'chevron-up':'chevron-down'} size={16} color={accent()}/>
      </View>}
    </Pressable>}
    {(expanded?rows:visible).map(({id,title,updatedAt,entry},i)=>{
      const confirming=confirm===id;
      const retry=entry?.status==='loadError';
      const action=retry?'Retry':'Resume';
      const date=new Date(updatedAt);
      const stamp=date.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})+
        ' · '+date.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
      const label=rows.length===1?(guest?'Draft on this device':'Draft')+' · '+title:title;
      return <View key={id} style={[s.draft,i>0&&s.divider]}>
        <View style={stack?{gap:4}:s.line}>
          <View style={stack?undefined:{flex:1}}>
            <Text style={s.action} numberOfLines={confirming?undefined:2} accessibilityLabel={label}>{label}</Text>
            {!!entry?.summary.subtitle&&<Text style={s.small}>{entry.summary.subtitle}</Text>}
            <Text style={s.small}>{stamp}</Text>
          </View>
          {!entry?.removing&&entry?.status!=='loading'&&!confirming&&<View style={s.buttons}>
            <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel={action+' draft, '+title}
              style={[s.resume,filled()]} onPress={()=>open(id)}>
              <Text style={[s.action,{color:'white'}]}>{action}</Text>
            </Pressable>
            <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel={'Discard draft, '+title}
              style={s.trash} onPress={()=>ask(id)}>
              <Ionicons name="trash-outline" size={19} color="#953744"/>
            </Pressable>
          </View>}
        </View>
        {retry?<Text accessibilityRole="alert" style={s.small}>We couldn’t open this scan.</Text>
          :entry&&entry.status!=='saved'&&<Status entry={entry}/>}
        {confirming&&<View>
          <Text style={s.small}>{guest?'Permanently discard these photos and details?':'Discard these unfinished scans and details? Saved cards stay in your collection.'}</Text>
          <View style={[s.row,{flexWrap:'wrap'}]}>
            <Pressable disabled={busy} accessibilityRole="button" style={s.link} onPress={()=>ask('')}><Text style={s.action}>Keep draft</Text></Pressable>
            <Pressable disabled={busy||entry?.removing||entry?.status==='loading'} accessibilityRole="button" style={s.link} onPress={()=>{ask('');discard(id);}}>
              <Text style={[s.action,{color:'#953744'}]}>Discard draft</Text>
            </Pressable>
          </View>
        </View>}
      </View>;
    })}
  </View>;
}
function SampleDraftShelf({resume}:ShelfProps){
  const book=useBook();
  const albums=useAlbums();
  const [rows,setRows]=useState<Awaited<ReturnType<typeof sampleDrafts.list>>>([]);
  const [error,setError]=useState('');
  const [confirm,ask]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let active=true;
    sampleDrafts.list().then(items=>{if(active)setRows(items);})
      .catch(()=>{if(active)setError('Couldn’t load your drafts. Reopen the sample collection to try again.');});
    return ()=>{active=false;};
  },[]);
  async function act(id:string,remove=false){
    if(busy)return;
    setBusy(true);
    setError('');
    try{
      if(remove){
        await sampleDrafts.remove(id);
        setRows(old=>old.filter(row=>row.id!==id));
        ask('');
      }else{
        const data=await sampleDrafts.open(id);
        albums.restore(data.albums);
        book.put(id,data);
        resume(id,data.state?.initialAlbum);
      }
    }catch{setError(remove?'Couldn’t discard this draft. Try again.':'Couldn’t open this draft. Try again.');}
    finally{setBusy(false);}
  }
  if(!rows.length&&!error)return null;
  if(Platform.OS==='android')return <View>
    {!!error&&<Text accessibilityRole="alert" style={s.small}>{error}</Text>}
    {!!rows.length&&<CompactDrafts rows={rows} guest busy={busy} open={id=>void act(id)} discard={id=>void act(id,true)}/>}
  </View>;
  return <View style={{gap:8}}>
    <Text style={s.title}>Drafts on this device</Text>
    {!!error&&<Text accessibilityRole="alert" style={s.small}>{error}</Text>}
    {rows.map(row=><View key={row.id} style={s.item}>
      <Text style={s.action} numberOfLines={2}>{row.title}</Text>
      <Text style={s.small}>{confirm===row.id?'Permanently discard these photos and details?':new Date(row.updatedAt).toLocaleString()}</Text>
      <View style={s.row}>
        <Pressable disabled={busy} accessibilityRole="button" style={[s.primary,filled()]}
          onPress={()=>confirm===row.id?ask(''):void act(row.id)}>
          <Text style={[s.action,{color:'white'}]}>{confirm===row.id?'Keep draft':'Resume'}</Text>
        </Pressable>
        <Pressable disabled={busy} accessibilityRole="button" style={s.link}
          onPress={()=>confirm===row.id?void act(row.id,true):ask(row.id)}>
          <Text style={[s.action,{color:'#953744'}]}>{confirm===row.id?'Discard draft':'Discard'}</Text>
        </Pressable>
      </View>
    </View>)}
  </View>;
}
export function DraftShelf(props:ShelfProps){
  return props.guest?<SampleDraftShelf {...props}/>:<AccountDraftShelf {...props}/>;
}
function AccountDraftShelf({resume}:ShelfProps){
  const book=useBook();
  useSyncExternalStore(book.subscribe,book.read);
  const [confirm,ask]=useState('');
  const entries=[...book.entries.values()].sort((a,b)=>b.updatedAt-a.updatedAt);
  const drafts=entries.filter(e=>e.summary.kind==='single'||e.summary.kind==='batch');
  const backups=entries.filter(e=>(e.summary.kind==='completed'||e.summary.kind==='catalog')&&
    ['error','oversize','conflict','removeError','loadError'].includes(e.status));
  const open=async(id:string)=>{
    const data=await book.open(id);
    if(!data)return;
    if(data.state)resume(id,data.state.initialAlbum);
  };
  const render=(e:Entry)=>{
    return <View style={s.item} key={e.id}>
      <Text numberOfLines={2} style={s.action}>{e.summary.title}</Text>
      <Text style={s.small}>{e.summary.subtitle} · {new Date(e.updatedAt).toLocaleString()}</Text>
      {e.status==='loadError'?<Text style={s.small}>We couldn’t open this scan.</Text>:e.status!=='saved'&&<Status entry={e}/>}
      {!e.removing&&e.status!=='loading'&&(
        confirm===e.id?<><Text style={s.small}>Discard these unfinished scans and details? Saved cards stay in your collection.</Text>
          <View style={s.row}>
            <Pressable accessibilityRole="button" style={s.link} onPress={()=>ask('')}><Text style={s.action}>Keep draft</Text></Pressable>
            <Pressable accessibilityRole="button" style={s.link} onPress={()=>{ask('');void book.discard(e.id);}}>
              <Text style={[s.action,{color:'#953744'}]}>Discard draft</Text>
            </Pressable>
          </View>
        </>:<View style={s.row}>
          <Pressable accessibilityRole="button" style={[s.primary,filled()]} onPress={()=>void open(e.id)}>
            <Text style={[s.action,{color:'white'}]}>{e.status==='loadError'?'Retry':'Resume'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={s.link} onPress={()=>ask(e.id)}><Text style={s.action}>Discard</Text></Pressable>
        </View>
      )}
    </View>;
  };
  if(!drafts.length&&!backups.length&&!book.listError&&!book.listing)return null;
  return <View style={{gap:8}}>
    {book.listError?<View style={s.item}>
      <Text style={s.action} accessibilityRole="alert">Couldn’t load your collection</Text>
      <Text style={s.small}>{book.listStatus===401?'Try again or sign back in from Settings.':'Check your connection and try again.'}</Text>
      <Pressable accessibilityRole="button" style={[s.primary,filled()]} onPress={()=>void book.list()}>
        <Text style={[s.action,{color:'white'}]}>Retry collection</Text>
      </Pressable>
    </View>:book.listing?<Text style={s.small}>Loading your collection…</Text>:null}
    {!!drafts.length&&(Platform.OS==='android'
      ?<CompactDrafts rows={drafts.map(entry=>({id:entry.id,title:entry.summary.title,updatedAt:entry.updatedAt,entry}))}
        open={id=>void open(id)} discard={id=>void book.discard(id)}/>
      :<><Text style={s.title}>Unfinished scans</Text>{drafts.map(render)}</>)}
    {backups.map(e=><View key={e.id} style={s.item}>
      {e.status==='loadError'?<Pressable accessibilityRole="button" style={s.link} onPress={()=>void book.list()}>
        <Text style={s.action}>Couldn’t load {e.summary.title} · Retry</Text>
      </Pressable>:<><Text style={s.action}>{e.summary.title}</Text><Status entry={e}/></>}
    </View>)}
  </View>;
}
const s=StyleSheet.create({
  compact:{backgroundColor:'#F5E9DF',borderRadius:15},
  count:{paddingHorizontal:13,minHeight:44},
  more:{flexDirection:'row',alignItems:'center',gap:4},
  draft:{paddingLeft:13,paddingRight:4,paddingVertical:7},
  divider:{borderTopColor:'#dbcbbc',borderTopWidth:StyleSheet.hairlineWidth},
  line:{flexDirection:'row',alignItems:'center',gap:6},
  buttons:{flexDirection:'row',alignItems:'center',justifyContent:'flex-end'},
  resume:{paddingHorizontal:12,minHeight:44,justifyContent:'center',borderRadius:22},
  trash:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
  title:{fontFamily:fonts.serif,fontSize:27,color:colors.ink},
  action:{fontFamily:fonts.sans,fontSize:15,color:colors.ink},
  small:{fontFamily:fonts.sans,fontSize:13,color:'#644A3B'},
  link:{minHeight:44,justifyContent:'center',paddingHorizontal:4},
  primary:{minHeight:44,alignItems:'center',justifyContent:'center',paddingHorizontal:20,borderRadius:24},
  item:{borderRadius:15,padding:14,gap:5,backgroundColor:'#F5E9DF'},
});
