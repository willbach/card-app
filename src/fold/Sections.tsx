import {FormScrollView,KeyboardViewport} from '../components/KeyboardViewport';
import {HintTarget} from './Hints';
import {byline,ageAt,childMemories} from './artwork';
import {confirmBack} from './confirmBack';
import {useEdgeBack} from './EdgeBack';
import {canPreviewCollection,useAdminTools,testRoute} from './AdminTools';
import {useAuthContext} from '../context/AuthContext';
import {store} from './promotions';
import {tracking} from '../lib/tourTracking';
import {deletionNotice,finishDeletion} from '../lib/accountDeletion';
import {deleteAccount,freeMembership} from '../lib/api';
import {CardPhoto} from './CardPhoto';
import ThankTracker,{ThankDate,NoteMode,NoteProgress,SentCheck} from './ThankTracker';
import {activeNotes,individual,editNote,outstanding,activeReminders,allReminderIds} from './senders';
import {pendingOrder} from './thankOrder';
import {thankDue} from './planner';
import {useThankSchedule,type RecipientFormHandle} from './Sending';
import {useBook} from './Drafts';
import {accent,preferences,updatePreferences,usePreferences,savePreferences} from './preferences';
import React, { useState } from 'react';
import { Image, type ImageSource } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import {
  Alert, Modal, Keyboard, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch,
  Text, TextInput, View, useWindowDimensions, type ImageSourcePropType,
} from 'react-native';
import { Card, images, colors, fonts } from './shared';
import { correspondents, peopleNames, greeting, normalizeSenders, person, cardByline, senderNames, updatedDraft } from './senders';
import {ReminderSettings,type ReminderSettingsHandle} from './Sending';
import {catalogId} from './draftBook';
import {saveSettings,type SaveResult} from './saveSettings';
import EditDetails from './EditDetails';
import {usePortraitCatalog} from './PersonPhotos';
import {Avatar, PhotoEditor, OwnerPhotoEditor} from './PersonPhotos';
import { spots } from './coverArt';
import Svg, {Path} from 'react-native-svg';
import Organize, { AlbumNames, memberships, validDate } from './Organize';
import { Cover, CoverEditor, ChildPicker, OwnerBadges, matchesFilter, useAlbums, inspiration } from './Covers';

type Props = {
  name: string;
  data?: any;
  cards: Card[];
  route: (name: string, data?: any,gallery?:Card[]) => void;
  update: (card: Card) => void;
  onDeleted?: (cardId: string) => void;
};
type Icon = React.ComponentProps<typeof Ionicons>['name'];
const who = (c: Card) => c.format==='artwork'?byline(c):cardByline(c);
const date = (c: Card) => c.date.length===4 ? c.date : new Date(c.date + 'T12:00:00').toLocaleDateString('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric',
});

function Glyph({ icon, color = colors.ink, size = 22 }: { icon: Icon; color?: string; size?: number }) {
  return <Ionicons name={icon} size={size} color={color} />;
}

function Tool({ icon, label, press, color }: { icon: Icon; label: string; press: () => void; color?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press} style={s.tool}>
    <Glyph icon={icon} color={color} />
  </Pressable>;
}

function Action({ label, press, secondary = false }: { label: string; press: () => void; secondary?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={press} style={({ pressed }) => [
    s.button, secondary ? [s.secondary,{borderColor:accent()}] : { backgroundColor: accent() }, pressed && { opacity: 0.65 },
  ]}><Text style={[s.text, { color: secondary ? accent() : '#fff' }]}>{label}</Text></Pressable>;
}

function Favorite({ card, update }: { card: Card; update: Props['update'] }) {
  const book=useBook();
  return <Tool icon={card.favorite ? 'heart' : 'heart-outline'} color={accent()}
    label={(card.favorite ? 'Unfavorite ' : 'Favorite ') + card.title}
    press={()=>{const next={...card,favorite:!card.favorite};book.updateSaved(next);update(next);}} />;
}

function Bar({ title, back, right }: { title: string; back: () => void; right?: React.ReactNode }) {
  useEdgeBack(back);
  return <View style={[s.line, { marginHorizontal: -10, marginBottom: 8 }]}>
    <Tool icon="chevron-back" label="Back" press={back} />
    <Text style={[s.sub, s.center, s.fill]}>{title}</Text>
    {right ?? <View style={s.tool} />}
  </View>;
}

function SectionTitle({ title, caption }: { title: string; caption?: string }) {
  return <>
    <Text style={s.title}>{title}</Text>
    {caption && <Text style={[s.italic, { marginBottom: 12 }]}>{caption}</Text>}
  </>;
}

function Segments({ options, value, set }: { options: string[]; value: number; set: (index: number) => void }) {
  return <View style={s.tabs}>{options.map((option, i) =>
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: i === value }} key={option}
      onPress={() => set(i)} style={[s.tab, value === i && { backgroundColor: accent() }]}>
      <Text adjustsFontSizeToFit numberOfLines={1} style={[s.text, { fontSize: 14 }, i === value && { color: 'white' }]}>{option}</Text>
    </Pressable>)}</View>;
}

function Grid({ cards, route, update }: Pick<Props, 'cards' | 'route' | 'update'>) {
  return <View style={s.wrap}>{cards.map(c =>
    <View key={c.id} style={s.memoryTile}>
      <Pressable style={s.memoryBody} accessibilityRole="button" accessibilityLabel={['Open '+c.title,who(c)].filter(Boolean).join(', ')} onPress={() => route('viewer', c,cards)}>
        <View style={[s.shadow,s.memoryFrame]}>
          <Image source={c.images[0] as ImageSource} cachePolicy="none" contentFit="contain"
            contentPosition="bottom center" style={StyleSheet.absoluteFill}/>
        </View>
        <Text numberOfLines={2} style={[s.text, { marginTop: 6, fontSize: 13 }]}>{c.format==='artwork'?c.title:who(c)||c.title}</Text>
        {c.format==='artwork'&&!!c.artist&&<Text numberOfLines={1} style={s.small}>{byline(c)}</Text>}
        <Text numberOfLines={1} style={[s.italic, s.memoryDate]}>{date(c)}</Text>
      </Pressable>
      <EditDetails card={c} compact press={()=>route('details',c)}/>
      <View style={{ position: 'absolute', right: -9, bottom: 0 }}>
        <Favorite card={c} update={update} />
      </View>
    </View>)}</View>;
}

function FirstVisit({route, directory=false}: { route: Props['route']; directory?: boolean }) {
  const {height,width}=useWindowDimensions();
  const compact=height<700;
  const size=Math.min(290,width*.7,height*(compact?.24:.31));
  return <>
    <SectionTitle title={directory?'People':'Your memories'} />
    <View style={{paddingTop:height*(compact?.02:.08)}}>
      <View style={{alignSelf:'center',marginBottom:height*(compact?.014:.03)}}>
        <Svg width={size} height={size*160/220} viewBox="0 0 220 160" aria-hidden={true}>
          {spots[directory?'people':'cards'].map(([d,stroke,fill,transform,weight],i)=>
            <Path key={i} d={d} stroke={stroke} fill={fill} transform={transform||undefined}
              strokeWidth={weight??1.5} strokeLinecap="round" strokeLinejoin="round"/>)}
        </Svg>
      </View>
      <Text style={[s.sub,s.center,{fontSize:compact?23:28}]}>{directory?'The people behind the cards':'Keep a little memory'}</Text>
      <Text style={[s.text,s.center,{fontSize:compact?15:16,color:'#674d44',lineHeight:compact?21:24,
        marginTop:compact?8:12,marginBottom:compact?7:19,maxWidth:320,alignSelf:'center'}]}>
        {directory?'Add a sender when you scan a card. You’ll find all their cards together here.':
          'Save the words in a card or the colors of a favorite drawing.'}
      </Text>
      <HintTarget screen={directory?'people':'cards'} message={directory?
        'Add a sender when you save a card. Their name and cards will appear here.':
        'Save a card or drawing to start your collection. You can search and filter it here.'}><Pressable accessibilityRole="button" accessibilityLabel="Save your first memory" onPress={()=>route('scan')}
        style={[s.button,s.line,{backgroundColor:accent()}]}>
        <Glyph icon="camera-outline" color="white"/><Text style={[s.text,{color:'white'}]}>Save your first memory</Text>
      </Pressable></HintTarget>
      {directory&&<Pressable accessibilityRole="button" accessibilityLabel="Sending lists" onPress={()=>route('sending')}
        style={[s.button,s.line,s.secondary,{borderColor:accent()}]}>
        <Glyph icon="paper-plane-outline" color={accent()}/><Text style={[s.text,{color:accent()}]}>Sending lists</Text>
      </Pressable>}
    </View>
  </>;
}

function Gallery({ data, cards, route, update }: Props) {
  const {label}=useAlbums();
  const [filter, setFilter] = useState(data === 'sent' ? 1 : 0);
  const [direction,setDirection]=useState(data==='sent'?2:0);
  const [query, search] = useState('');
  useEdgeBack(()=>query?search(''):route('home'));
  if(!cards.length)return <FirstVisit route={route}/>;
  const hits = cards.filter(c => (filter===0||filter===1&&c.format!=='artwork'&&(!direction||c.sent===(direction===2))||
      filter===2&&c.format==='artwork'||filter===3&&c.favorite) &&
    [...(c.format==='artwork'?[c.artist,c.medium]:senderNames(c)),person(c),c.recipient,c.title,...memberships(c).map(label),c.date,c.gift,c.occasion,c.event,c.relationship,...(c.tags??[]),c.memory,(!memberships(c).length?'Other':'')].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <SectionTitle title="Memories" />
    <HintTarget screen="cards"><View style={[s.line, s.input, { borderRadius: 28, paddingVertical: 0 }]}>
      <Glyph icon="search-outline" color={accent()} />
      <TextInput autoFocus={data === 'search'} value={query} onChangeText={search} style={[s.text, s.fill, { minHeight: 44 }]}
        accessibilityLabel="Search memories" placeholder="Search memories" placeholderTextColor="#806f67" returnKeyType="search" />
      {!!query && <Tool press={() => search('')} icon="close-circle-outline" label="Clear search" />}
    </View>
    <Segments options={['All','Cards','Artwork','Favorites']} value={filter} set={setFilter} /></HintTarget>
    {filter===1&&<Segments options={['All cards','Received','Sent']} value={direction} set={setDirection}/>}
    <Grid cards={hits} route={route} update={update} />
    {!hits.length && <><Text style={[s.center, s.sub]}>No matching memories</Text>
      <Action label="Show all memories" secondary press={() => { search(''); setFilter(0); }} /></>}
  </>;
}

function ChildCollection({id,cards,route,update,children}:React.PropsWithChildren<{id:string}&Pick<Props,'cards'|'route'|'update'>>){
  const {birthdays,childName}=useAlbums();
  const [mode,select]=useState(0);
  // All shows album covers. The other tabs follow the child across albums.
  const items=mode===0?[]:childMemories(cards,id);
  const drawings=items.filter(c=>c.format==='artwork');
  const list=mode===1?items.filter(c=>c.format!=='artwork'):drawings;
  const birthday=birthdays.get(id);
  const [group,change]=useState(0);
  return <View style={{marginVertical:14}}>
    <Segments options={['All','Cards','Artwork','Timeline']} value={mode} set={select}/>
    {mode===0?children:mode===3?<>
      <Text style={s.sub}>{childName(id)}’s timeline</Text>
      <Text style={s.small}>Artwork from newest to oldest.</Text>
      <Segments options={['By year','By age']} value={group} set={change}/>
      {group===1&&!birthday&&<Text style={s.small}>Add a birthday in Edit child to see ages.</Text>}
      {drawings.map((item,i)=>{
        const age=ageAt(birthday,item.date);
        const heading=group&&age?age:item.date.slice(0,4);
        return <View key={item.id}>
          {(!i||(group&&ageAt(birthday,drawings[i-1].date)||drawings[i-1].date.slice(0,4))!==heading)?<Text style={s.group}>{heading}</Text>:null}
          <Pressable accessibilityRole="button" onPress={()=>route('viewer',item,drawings)}
            style={{padding:14,backgroundColor:'#fffdf8',marginVertical:10,borderRadius:12,gap:6}}>
            <CardPhoto photo={item.images[0]} width={270} height={254}/>
            <Text style={s.sub}>{item.title}</Text>
            <Text style={s.small}>{[date(item),age,item.medium].filter(Boolean).join(' · ')}</Text>
            {!!item.memory&&<Text style={s.text}>{item.memory}</Text>}
          </Pressable>
        </View>;
      })}
    </>:<Grid cards={list} route={route} update={update}/>}
    {mode!==0&&!list.length&&<Text style={s.small}>{mode===1?
      'Choose '+childName(id)+' as the recipient of a card to see it here.':
      'Choose '+childName(id)+' as the artist on a drawing to see it here.'}</Text>}
  </View>;
}

const byAlbumTitle=new Intl.Collator(undefined,{sensitivity:'base',numeric:true});

function Albums({ data, cards, route, update }: Props) {
  const canDemo=canPreviewCollection(useAdminTools(),Platform.OS);
  const [creating,show]=useState<boolean|'artwork'|typeof inspiration[number]>(false);
  const [showChildren,choose]=useState(false);
  const {filter,childrenFor,includesMe,label,childName,children,title,childAlbums}=useAlbums();
  const groupsFor=(card:Card)=>{
    const groups=memberships(card);
    return groups.length?groups:['Other'];
  };
  const names=new Set([...React.useContext(AlbumNames),...cards.flatMap(groupsFor)]);
  const visible=Array.from(names).filter(id=>matchesFilter(filter,childrenFor(id),includesMe(id)));
  if(filter===null){
    // Ownerless albums rank -1. A shared album stays in one group, independent
    // of the order in which the user selected its owners.
    const rank=new Map(visible.map(id=>[id,children.findIndex(key=>childrenFor(id).includes(key))]));
    visible.sort((a,b)=>rank.get(a)!-rank.get(b)!||byAlbumTitle.compare(title(a),title(b)));
  }
  const fresh=!visible.some(name=>name!=='Other');
  const first=!Array.from(names).some(name=>name!=='Other');
  const createLabel=filter?.length===1?'New album for '+childName(filter[0]):filter?.length?'New shared album':first?'Create your first album':'New album';
  const close=()=>{show(false);choose(false);};
  const picker=creating&&<CoverEditor names={names} initialName={data} preselected={filter??undefined}
    artwork={creating==='artwork'} showChildren={showChildren} suggestion={typeof creating==='object'?creating:undefined} close={close}
    finish={id=>{close();if(!data)route('albums',id);}}/>;
  const count=(n:number)=>n+(n===1?' memory':' memories');
  if(data&&names.has(data)){
    const list=cards.filter(c=>groupsFor(c).includes(data));
    return <>
      <Bar title={label(data)} back={()=>route('albums')}/>
      {picker}
      <View style={[s.line,{justifyContent:'center',marginBottom:14,gap:20}]}>
        <Pressable style={[s.shadow,{width:74}]} accessibilityLabel="Customize cover" accessibilityRole="button"
          onPress={()=>show(true)}><Cover name={data}/></Pressable>
        <View>
          <Text style={[s.small,s.center]}>{count(list.length)}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit cover" style={[s.button,s.secondary,s.line,{paddingHorizontal:15,borderColor:accent()}]}
            onPress={()=>show(true)}>
            <Glyph icon="color-palette-outline" size={18} color={accent()}/><Text style={[s.text,{color:accent()}]}>Edit cover</Text>
          </Pressable>
        </View>
      </View>
      {childAlbums&&data!=='Other'&&<Pressable accessibilityRole="button" accessibilityLabel="Edit children"
        style={[s.button,s.line,s.secondary,{borderColor:accent(),paddingHorizontal:10}]} onPress={()=>{choose(true);show(true);}}>
        <Glyph icon="people-outline" color={accent()}/><Text style={[s.text,{color:accent(),flexShrink:1}]}>{childrenFor(data).length?[...(includesMe(data)?['My albums']:[]),...childrenFor(data).map(childName)].join(' · '):'My albums · Choose children'}</Text>
        <Glyph icon="create-outline" size={18} color={accent()}/>
      </Pressable>}
      {data==='Other'&&<Text style={[s.small,{marginBottom:15}]}>Tap Edit to file a memory in one or more albums.</Text>}
      {list.length?<><Action label="Add to this album" press={()=>route('scan')}/>
        <View style={{marginTop:12}}><Grid cards={list} route={route} update={update}/></View>
      </>:<View style={s.box}>
        <View style={{alignItems:'center',marginVertical:12}}><Glyph icon="albums-outline" size={40} color={accent()}/></View>
        <Text style={[s.sub,s.center]}>Add your first memory</Text>
        <Text style={[s.small,s.center]}>Save a card or artwork here, or open Edit details on an existing memory and choose this album.</Text>
        <Action label="Add to this album" press={()=>route('scan')}/>
        <Action label="Browse memories" secondary press={()=>route('cards')}/>
      </View>}
    </>;
  }
  const albumList=<>
    <HintTarget screen="albums"><Pressable onPress={()=>show(true)} accessibilityRole="button" accessibilityLabel={createLabel}
        style={[s.button,s.line,{backgroundColor:accent(),marginBottom:14}]}>
      <Glyph icon="add" color="white"/><Text style={[s.text,{color:'white',flexShrink:1}]}>{createLabel}</Text>
    </Pressable>
    <Pressable onPress={()=>show('artwork')} accessibilityRole="button" accessibilityLabel="New artwork album"
      style={[s.button,s.secondary,s.line,{borderColor:accent(),marginBottom:14}]}>
      <Glyph icon="color-palette-outline" color={accent()}/>
      <Text style={[s.text,{color:accent()}]}>New artwork album</Text>
    </Pressable></HintTarget>
    {!!filter?.length&&!visible.length&&<Text style={[s.small,s.center]}>
      {filter.length===1?'No albums for '+childName(filter[0])+' yet.':'No albums for these children yet.'}
    </Text>}
    {visible.length>0&&<View style={s.wrap}>{visible.map(n=>
      <Pressable key={n} accessibilityRole="button" accessibilityLabel={childrenFor(n).length?label(n):label(n)+' · My albums'} onPress={()=>route('albums',n)}
        style={{width:'46%',margin:'2%',marginBottom:12}}>
        <View style={s.shadow}>
          <Cover name={n}/>
          {filter?.length!==1&&<OwnerBadges ids={childrenFor(n)} includeMe={includesMe(n)}/>}
        </View>
        <Text style={[s.small,s.center]}>{count(cards.filter(c=>groupsFor(c).includes(n)).length)}</Text>
      </Pressable>)}</View>}
    {fresh&&!filter?.length&&<>
      <Text style={s.sub}>A little inspiration</Text>
      <Text style={[s.small,{marginBottom:15}]}>Tap a cover to make it your own.</Text>
      <View style={s.wrap}>{inspiration.map(idea=>
        <Pressable key={idea.name} accessibilityRole="button" accessibilityLabel={'Start with '+idea.name}
          style={({pressed})=>[s.tile,pressed&&{opacity:.7}]} onPress={()=>show(idea)}>
          <View style={s.shadow}><Cover name={idea.name} design={idea}/></View>
        </Pressable>)}</View>
    </>}
    {canDemo&&!filter?.length&&!cards.some(c=>c.sampleGroup)&&<Pressable onPress={()=>route('demo')} style={[s.button,s.line]} accessibilityRole="button" accessibilityLabel="View demo collection">
      <Text style={[s.text,{color:accent()}]}>View demo collection</Text><Glyph icon="chevron-forward" size={16} color={accent()}/>
    </Pressable>}
  </>;
  return <>
    <SectionTitle title="Your albums" caption={fresh?"Every collection starts with a memory.":"Keep cards and artwork together."}/>
    {picker}
    {childAlbums&&<ChildPicker albums={names}/>}
    {childAlbums&&filter?.length===1?
      <ChildCollection key={filter[0]} id={filter[0]} cards={cards} route={route} update={update}>
        {albumList}
      </ChildCollection>:albumList}
  </>;
}

function GroupChip({ text, active, press }: { text: string; active: boolean; press: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={press}
    style={{ backgroundColor: active ? accent() : '#f2ebe2', borderRadius: 24, paddingHorizontal: 13,
      minHeight: 44, alignItems: 'center', justifyContent: 'center', maxWidth: '100%' }}>
    <Text style={[s.text, { color: active ? 'white' : '#614336', fontSize: 14 }]}>{text}</Text>
  </Pressable>;
}

function GroupInput({add,cancel}:{add:(name:string)=>void;cancel:()=>void}){
  const field=React.useRef<TextInput>(null);
  const [value,set]=useState('');
  const clean=value.trim().replace(/\s+/g,' ');
  const submit=()=>{if(clean)add(clean);};
  return <Modal transparent animationType="fade" onRequestClose={cancel} onShow={()=>field.current?.focus()}>
    <KeyboardViewport>
    <FormScrollView style={{flex:1,backgroundColor:'#22161066'}} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{flexGrow:1,paddingHorizontal:20,paddingTop:Platform.OS==='web'?'26%':16,paddingBottom:16,
        justifyContent:Platform.OS==='web'?'flex-start':'center'}}>
      <View style={{backgroundColor:'#fffcf8',padding:18,gap:12,borderRadius:18}}>
        <Text style={s.sub}>Add group</Text>
        <TextInput ref={field} defaultValue="" onChangeText={set} maxLength={40} style={[s.text,s.input]}
          accessibilityLabel="New group name" placeholder="New group name" autoCorrect={false}
          returnKeyType="done" onSubmitEditing={submit}/>
        <View style={[s.line,{justifyContent:'flex-end',gap:20}]}>
          <Pressable accessibilityRole="button" onPress={cancel} style={{minHeight:44,justifyContent:'center',paddingHorizontal:6}}>
            <Text style={s.text}>Cancel</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={submit} disabled={!clean}
            style={[s.button,{paddingHorizontal:24,backgroundColor:accent(),opacity:clean?1:.4}]}>
            <Text style={[s.text,{color:'white'}]}>Add</Text>
          </Pressable>
        </View>
      </View>
    </FormScrollView>
    </KeyboardViewport>
  </Modal>;
}

function PersonFields({name,done}:{name:string;done:()=>void}){
  const {people,savePeople}=usePortraitCatalog();
  const entry=people.get(name);
  const [first,setFirst]=useState(people.first(name));
  const [last,setLast]=useState(entry.last);
  const [groups,setGroups]=useState(()=>new Set(entry.groups));
  const [adding,show]=useState(false);
  const choices=[...new Set([...people.groups,...groups])];
  const add=(clean:string)=>{
    const group=choices.find(g=>people.key(g)===people.key(clean))||clean;
    setGroups(new Set(groups).add(group));
    show(false);
  };
  const save=()=>{
    if(!first.trim())return;
    entry.first=first.trim();
    entry.last=last.trim();
    entry.groups=new Set();
    for(const g of groups)people.addGroup(name,g);
    savePeople(name);
    done();
  };
  return <View style={{padding:14,borderWidth:1,borderColor:'#63473131',borderRadius:15,marginVertical:12,backgroundColor:'#fffcf8',gap:8}}>
    <Text style={s.small}>First name</Text>
    <TextInput accessibilityLabel="First name" autoCorrect={false} returnKeyType="done" defaultValue={people.first(name)} onChangeText={setFirst} onEndEditing={e=>setFirst(e.nativeEvent.text)} maxLength={100} style={[s.input,s.text]}/>
    <Text style={s.small}>Last name for sorting</Text>
    <TextInput accessibilityLabel="Last name for sorting" autoCorrect={false} returnKeyType="done" defaultValue={entry.last} onChangeText={setLast} onEndEditing={e=>setLast(e.nativeEvent.text)} maxLength={100}
      placeholder={name.trim().includes(' ')?people.surname(name):'Last name'} style={[s.input,s.text]}/>
    <Text style={s.small}>Groups</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>
      {choices.map(g=><GroupChip key={g} text={g} active={groups.has(g)} press={()=>{
        const next=new Set(groups);
        if(next.has(g))next.delete(g);else next.add(g);
        setGroups(next);
      }}/>)}
      <Pressable accessibilityRole="button" style={s.line} onPress={()=>show(!adding)}>
        <Text style={[s.text,{color:accent(),fontSize:15}]}>{adding?'Cancel':'+ Add group'}</Text>
      </Pressable>
    </View>
    {adding&&<GroupInput add={add} cancel={()=>show(false)}/>}
    {!first.trim()&&<Text style={s.small}>Enter a first name.</Text>}
    <Pressable accessibilityRole="button" disabled={!first.trim()} onPress={save}
      style={[s.button,{backgroundColor:accent(),opacity:first.trim()?1:.4}]}>
      <Text style={[s.text,{color:'white'}]}>Save changes</Text>
    </Pressable>
  </View>;
}

function People({ data, cards, route }: Props) {
  const [menu,open]=useState('');
  const {people,savePeople}=usePortraitCatalog();
  if(!cards.length)return <FirstVisit route={route} directory/>;
  const demo = cards.some(c=>!!c.sampleGroup);
  const names = peopleNames(cards);
  const personName = data && names.find(n => people.key(n) === people.key(data));
  const pin = (name: string) => {
    const entry = people.get(name);
    return <Pressable accessibilityRole="button" accessibilityLabel={(entry.pinned ? 'Unpin ' : 'Pin ') + people.display(name)}
      accessibilityState={{ selected: entry.pinned }} style={s.tool}
      onPress={() => { entry.pinned = !entry.pinned; savePeople(name); }}>
      <View style={{ transform: [{rotate:'32deg'}] }}>
        <Glyph icon={entry.pinned ? 'pin' : 'pin-outline'} size={22} color={entry.pinned ? accent() : '#846c5f'} />
      </View>
    </Pressable>;
  };
  if (!personName) {
    const visible = people.list(names);
    const manual = people.sort === 2;
    const move = (index: number, up: boolean) => {
      const current = visible[index], next = visible[index + (up ? -1 : 1)];
      const disabled = !people.canMove(current, next);
      return <Pressable accessibilityRole="button" accessibilityLabel={'Move ' + current + (up ? ' up' : ' down')}
        disabled={disabled} accessibilityState={{disabled}} style={[s.tool, disabled && {opacity:.32}]}
        onPress={() => { people.move(current, next); savePeople(current,next); }}>
        <Glyph icon={up ? 'arrow-up' : 'arrow-down'} size={20} color={accent()} />
      </Pressable>;
    };
    const toggle=(panel:string)=>open(menu===panel?'':panel);
    const add=(newGroup:string)=>{
      const group=people.createGroup(newGroup);
      if(group){savePeople();open('groups');}
    };
    return <>
      <SectionTitle title="People" />
      <View style={{flexDirection:'row',alignItems:'center',gap:12,marginBottom:6}}>
        {(['groups','sort'] as const).map(panel=>{
          const group=panel==='groups';
          const value=group?people.filter||'All people':people.sorts[people.sort];
          return <Pressable key={panel} accessibilityRole="button" accessibilityState={{expanded:menu===panel}}
            accessibilityLabel={(group?'Filter by group, ':'Sort by ')+value} onPress={()=>toggle(panel)}
            style={{flex:1,minHeight:44,flexDirection:'row',alignItems:'center',gap:5}}>
            <Glyph icon={group?'people-outline':'swap-vertical'} size={16} color={accent()}/>
            <Text numberOfLines={1} style={[s.text,{fontSize:14,flexShrink:1}]}>{value}</Text>
            <Glyph icon={menu===panel?'chevron-up':'chevron-down'} size={13} color={accent()}/>
          </Pressable>;
        })}
      </View>
      {menu==='add'&&<GroupInput add={add} cancel={()=>open('groups')}/>}
      {menu==='sort'&&<Segments options={people.sorts} value={people.sort} set={i=>{people.sort=i;open('');}}/>}
      {menu==='groups'&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:6,marginBottom:10}}>
        {['',...people.groups].map(group=><GroupChip key={group} text={group||'All people'}
          active={group===people.filter} press={()=>{people.filter=group;open('');}}/>)}
        <Pressable accessibilityRole="button" accessibilityLabel="Add group" onPress={()=>open('add')}
          style={{minHeight:44,justifyContent:'center',paddingHorizontal:10}}>
          <Text style={[s.text,{fontSize:14,color:accent()}]}>+ Add group</Text>
        </Pressable>
      </View>}
      {manual&&<Text style={s.small}>Use the arrows to reorder. Pinned people stay first.</Text>}
      {visible.map((name, i) => {
        const labels = Array.from(people.get(name).groups).join(' · ');
        const row=<View key={name} style={[s.line, s.row, {gap:0}]}>
          <Pressable accessibilityRole="button" accessibilityLabel={people.display(name)} onPress={() => route('people', name)}
            style={[s.line, s.fill, {minHeight:44}]}>
            <Avatar demo={demo} name={name} initials={Array.from(people.display(name))[0]?.toUpperCase()}/>
            <View style={s.fill}>
              <Text style={s.text}>{people.display(name)}</Text>
              {!!labels && <Text numberOfLines={1} style={[s.small,{color:accent(),marginVertical:2}]}>{labels}</Text>}
            </View>
          </Pressable>
          {pin(name)}{manual && <>{move(i,true)}{move(i,false)}</>}
        </View>;
        return i===0?<HintTarget key={name} screen="people">{row}</HintTarget>:row;
      })}
      {!visible.length && <Text style={[s.sub,s.center]}>{people.filter?'No people in this group':'Add a sender or recipient to a card to see them here.'}</Text>}
    </>;
  }
  const list = cards.filter(c => correspondents(c).some(n => people.key(n) === people.key(personName))).sort((a,b) => b.date.localeCompare(a.date));
  const sent = list.filter(c => c.sent).length;
  return <>
    <Bar title={people.display(personName)} back={() => route('people')} />
    <PhotoEditor name={personName} initials={Array.from(people.display(personName))[0]?.toUpperCase()} demo={demo} summary={list.length-sent+' received · '+sent+' sent'} pin={pin(personName)}/>
    <PersonFields name={personName} done={()=>route('people')}/>
    {list.map(c => <View key={c.id}>
      <Text style={[s.center, s.italic, { marginVertical: 18 }]}>{date(c)}</Text>
      <Pressable accessibilityLabel={'Open ' + c.title} onPress={() => route('viewer', c)} style={{ flexDirection: 'row', alignItems:'center', padding: 5 }}>
        {(c.images.length===1?c.images:[c.images[0], c.images[2] ?? c.images[1]]).map((img, i) =>
          <View key={i} style={[s.fill, s.shadow, !i && { transform: [{ rotate: '-3deg' }] }]}>
            <CardPhoto photo={img}/>
          </View>)}
      </Pressable>
      <View style={[s.row,s.line]}>
        <Text numberOfLines={2} style={[s.fill,s.text]}>{c.title}</Text>
        <EditDetails card={c} press={()=>route('details',c)}/>
      </View>
    </View>)}
  </>;
}

function Check({ label, checked, toggle, compact }: { label: string; checked: boolean; toggle: () => void; compact?: boolean }) {
  return <Pressable onPress={toggle} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }}
    style={[s.line, compact ? s.tool : s.row]}>
    <Glyph icon={checked ? 'checkbox' : 'square-outline'} size={25} color={accent()} />
    {!compact && <Text style={s.text}>{label}</Text>}
  </Pressable>;
}

function Thanks({ data, cards, route, update }: Props) {
  const [tab, select] = useState(data === 'sent' ? 1 : 0);
  const [direction,setDirection]=useState(data==='sent'?2:0);
  const all = cards.filter(c => !c.sent && c.thank);
  const done = all.filter(c => c.thanked).length;
  const schedule=useThankSchedule();
  const order=tab?undefined:pendingOrder(all.filter(c=>!c.thanked),schedule,activeReminders,thankDue);
  const list=order?.cards??all.filter(c=>c.thanked);
  const total=all.reduce((count,c)=>count+(individual(c)?senderNames(c).length:1),0);
  const sent=total-all.reduce((count,c)=>count+outstanding(c),0);
  return <>
    <SectionTitle title="Thank-you notes" />
    <View style={s.box}>
      <Text style={s.sub}>{sent} of {total} sent</Text>
      <View style={{ marginTop: 10, backgroundColor: colors.paper, borderRadius: 8 }}>
        <View style={{ backgroundColor: accent(), width: (100 * sent / (total || 1)) + '%' as `${number}%`, height: 10, borderRadius: 8 }} />
      </View>
    </View>
    <HintTarget screen="thanks"><Segments value={tab} set={select} options={['Pending (' + (all.length - done) + ')', 'Sent (' + done + ')']} /></HintTarget>
    {list.map(c => <View key={c.id} style={s.row}>
      <View style={s.line}>
      {!individual(c)&&<Check compact checked={c.thanked} toggle={() => update({ ...c, thanked: !c.thanked })} label={person(c)?'Thank-you sent to '+person(c):'Thank-you sent'} />}
      <Pressable style={[s.fill, s.line]} accessibilityRole="button" accessibilityLabel={'Open '+c.title} onPress={() => route('viewer', c)}>
        <CardPhoto photo={c.images[0]} width={52} height={70}/>
        <View style={s.fill}><Text style={s.sub} numberOfLines={2}>{person(c)}</Text><Text style={s.italic}>{c.gift || c.title}</Text>
          {!!c.reminder && !tab && <Text style={s.small}>Previous note · {c.reminder}</Text>}
        </View>
      </Pressable>
      </View>
      <NoteMode card={c} update={update}/>
      <ThankTracker card={c} update={update} order={order}/>
      <View style={[s.line,{justifyContent:'space-between',gap:4,flexWrap:'wrap'}]}>
        <EditDetails card={c} press={()=>route('details',c)}/>
        <Pressable accessibilityRole="button" accessibilityLabel={person(c)?'Write a thank you to '+person(c):'Write a thank you'}
          onPress={()=>route('thanksDraft',c)} style={{minHeight:44,flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:4}}>
          <Glyph icon="mail-outline" size={16} color={accent()}/>
          <Text style={[s.small,{color:accent()}]}>Write a thank you</Text>
        </Pressable>
      </View>
    </View>)}
    {!list.length && <Text style={[s.italic, s.center]}>{tab ? 'No notes marked sent yet.' : 'You’re all caught up.'}</Text>}
  </>;
}

function Summary({ card, route }: { card: Card; route: Props['route'] }) {
  return <Pressable onPress={() => route('viewer', card)} style={[s.box, s.line]}>
    <View style={[s.shadow, { width: '29%', marginHorizontal: 10, transform: [{rotate: '-4deg'}] }]}>
      <CardPhoto photo={card.images[0]}/>
    </View>
    <View style={s.fill}>{!!who(card)&&<Text style={s.sub} numberOfLines={2}>{who(card)}</Text>}<Text style={s.italic}>{card.title}</Text></View>
    <Glyph icon="chevron-forward" />
  </Pressable>;
}

function DeleteMemory({card,onDeleted}:{card:Card;onDeleted:(id:string)=>void}) {
  const book=useBook();
  const [dialog,setDialog]=useState<'closed'|'confirm'|'busy'|'failed'>('closed');
  const pending=React.useRef(false);
  const label=card.format==='artwork'?'Delete artwork':'Delete card';
  const cancel=()=>{if(!pending.current)setDialog('closed');};
  const remove=async()=>{
    if(pending.current||dialog==='closed')return;
    pending.current=true;
    setDialog('busy');
    let removed=false;
    try{
      removed=await book.deleteCard(card.id,allReminderIds(card));
    }catch{
      // Keep the editor and its unsaved changes available for a retry.
    }
    if(removed){onDeleted(card.id);return;}
    pending.current=false;
    setDialog('failed');
  };
  return <>
    <Pressable accessibilityRole="button" onPress={()=>{Keyboard.dismiss();setDialog('confirm');}}
      style={[s.line,{minHeight:48,justifyContent:'center',marginTop:12}]}>
      <Glyph icon="trash-outline" color="#9B303C" size={18}/>
      <Text style={[s.text,{color:'#9B303C'}]}>{label}</Text>
    </Pressable>
    {dialog!=='closed'&&<Modal transparent visible onRequestClose={cancel}>
      <KeyboardViewport><View style={s.deleteBackdrop}>
        <ScrollView accessibilityViewIsModal style={s.deleteSheet} contentContainerStyle={{padding:22,gap:12}}>
          <Text style={[s.sub,s.center]} accessibilityRole="header">{label}?</Text>
          <Text style={[s.text,s.center]}>{card.title}</Text>
          <Text style={[s.text,s.center]}>This removes it from your collection and all albums, including its scans and notes. You can’t undo this.</Text>
          {dialog==='failed'&&<Text accessibilityRole="alert" style={[s.small,s.center,{color:'#9B303C'}]}>
            We couldn’t confirm deletion. Check your connection and try again.
          </Text>}
          {dialog==='busy'?<Text accessibilityLiveRegion="polite" style={[s.text,s.center]}>Deleting…</Text>:<>
            <Action label="Cancel" secondary press={cancel}/>
            <Pressable accessibilityRole="button" onPress={remove} style={[s.button,{backgroundColor:'#9B303C'}]}>
              <Text style={[s.text,{color:'white'}]}>{label}</Text>
            </Pressable>
          </>}
        </ScrollView>
      </View></KeyboardViewport>
    </Modal>}
  </>;
}

function Details(props:Props){
  const card=props.cards.find(c=>c.id===props.data?.id);
  if(!card)return <Bar title="Memory unavailable" back={()=>props.route('back')}/>;
  return <DetailsForm {...props} current={card}/>;
}

function DetailsForm({ current, cards, route, update, onDeleted }: Props & {current:Card}) {
  const book=useBook();
  const albums=useAlbums();
  const [draftCard, set] = useState<Card>(current);
  const original=React.useRef(draftCard);
  const listForm=React.useRef<RecipientFormHandle>(null);
  const previousScreen=()=>{
    const leave=()=>route('back');
    if(!confirmBack(draftCard!==original.current||!!listForm.current,leave))leave();
  };
  // Scan replacements commit separately. Keep unsaved metadata, but never
  // overwrite a newly saved photo with a stale copy from this form.
  const card={...draftCard,format:current.format,images:current.images,faceLabels:current.faceLabels};
  const [invalid, setInvalid] = useState(false);
  const save = (draft = false) => {
    if (!validDate(card.date)) { setInvalid(true); return; }
    if(listForm.current)listForm.current.submit(()=>commit(draft));
    else commit(draft);
  };
  const commit = (draft:boolean) => {
    const previous = cards.find(c => c.id === card.id) ?? card;
    const {card:saved,created}=albums.fileArtwork({ ...card, ...normalizeSenders(card), draft: updatedDraft(previous, card),
      recipient: card.recipient?.trim(), title: card.title.trim() || (card.format==='artwork'?'Artwork':'New card'),
      albums: memberships(card), album: memberships(card)[0] ?? '',
      thank: !card.sent && (draft || card.thank), thanked: !card.sent && card.thanked });
    book.updateSaved(saved,false,[...albums.backup(memberships(saved)),...created]);
    update(saved);
    if (draft) route('draft', saved);
    else route('back');
  };
  return <>
    <Bar title={card.format==='artwork'?'Artwork details':'Card details'} back={previousScreen} />
    <HintTarget screen="details"><Summary card={card} route={route} /></HintTarget>
    <Action label="Edit scans" secondary press={()=>route('scans',card)}/>
    <Organize cards={cards} card={card} onChange={set} formRef={listForm} />
    {card.thank&&!card.sent&&<Action label="Write a thank-you" secondary press={() => save(true)} />}
    {invalid&&!validDate(card.date)&&<Text style={s.small}>Check the date or year above before saving.</Text>}
    <Action label="Save changes" press={() => save()} />
    {onDeleted&&!current.sampleGroup&&<DeleteMemory card={current} onDeleted={onDeleted}/>}
  </>;
}

function Draft({ name, data, cards, route, update }: Props) {
  const [manual,setManual]=useState(false);
  const current=usePreferences();
  const c = cards.find(card => card.id === data?.id);
  if(!c)return <Bar title="Note unavailable" back={()=>route('thanks')}/>;
  if(!current.suggestions&&!manual)return <>
    <Bar title="Settings" back={()=>name==='thanksDraft'?route('thanks',c.thanked?'sent':undefined):route('details',c)}/>
    <Text style={s.group}>Privacy</Text>
    <SuggestionSetting/>
    <Text style={s.italic}>Turn on suggestions to continue with a sample, or write your own note. Existing drafts stay as you wrote them.</Text>
    <Action label="Write without suggestions" secondary press={()=>setManual(true)}/>
  </>;
  const suggestion = 'Thank you for ' + (c.gift ? 'the lovely ' + c.gift : 'your lovely card') +
    '. It was so thoughtful of you and really made my day.';
  const direct=name==='thanksDraft';
  const split=individual(c);
  const initial=(salutation:string)=>salutation+'\n\n'+(preferences.suggestions?suggestion:'')+'\n\nLove,\n'+(c.recipient??'');
  const shared=c.draft??initial(greeting(c));
  const saveDraft=()=>{
    let changed=c;
    if(split){
      for(const note of activeNotes(c)){
        if(note.draft===undefined)changed=editNote(changed,note.name,{draft:initial('Dear '+note.name+',')});
      }
    }else changed={...c,draft:shared};
    update(changed);
    return changed;
  };
  const done=()=>{
    const changed=saveDraft();
    if(direct)route('thanks',changed.thanked?'sent':undefined);
    else route('details',changed);
  };
  const editor=(value:string,label:string,write:(value:string)=>void)=>
    <TextInput value={value} onChangeText={write} accessibilityLabel={label} multiline
      style={[s.text,s.input,{minHeight:split?176:225,textAlignVertical:'top',fontFamily:fonts.serif,fontSize:22}]}/>;
  return <>
    <Bar title="Write a thank-you" back={done} />
    <Summary card={c} route={route} />
    <EditDetails card={c} press={()=>route('details',saveDraft())} />
    <NoteMode card={c} update={update}/>
    {split?<><NoteProgress card={c}/>
      {activeNotes(c).sort((a,b)=>data?.reminderId?
        Number(b.thankReminder?.id===data.reminderId)-Number(a.thankReminder?.id===data.reminderId):0)
        .map(note=><View key={note.name} style={{marginVertical:6}}>
        <Text style={s.sub}>{note.name}</Text>
        <Text style={s.small}>{preferences.suggestions&&note.draft===undefined?'Sample suggestion':'Your draft'}</Text>
        {editor(note.draft??initial('Dear '+note.name+','),'Thank-you draft for '+note.name,
          draft=>update(editNote(c,note.name,{draft})))}
        <SentCheck label={'Thank-you sent to '+note.name} checked={note.sent}
          toggle={()=>update(editNote(c,note.name,{sent:!note.sent}))}/>
        <ThankDate card={c} update={update} name={note.name}/>
      </View>)}
    </>:<>
      <Text style={s.sub}>{preferences.suggestions&&c.draft===undefined?'Sample suggestion':'Your draft'}</Text>
      {editor(shared,'Thank-you draft',draft=>update({...c,draft}))}
      <SentCheck label="Thank-you sent" checked={c.thanked} toggle={()=>update({...c,thanked:!c.thanked})}/>
      <ThankDate card={c} update={update}/>
    </>}
    <Text style={s.small}>Touch and hold the text to select and copy it.</Text>
    <Action label="Done" press={done} />
  </>;
}

function Profile(props:{onBusy:(busy:boolean)=>void;onError:(error:boolean)=>void}) {
  const {user} = useAuthContext();
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ');
  return <View style={[s.box,{backgroundColor:'#F7EAE1',marginBottom:0}]}>
    <PhotoEditor {...props} owner demo={false} name="" summary={name || 'My profile'} detail={user?.email || undefined}/>
  </View>;
}

function Membership(){
  const [status,setStatus]=useState('');
  const [restoring,setRestoring]=useState(false);
  React.useEffect(()=>{
    let active=true;
    async function check(){
      const grant=await freeMembership();
      const paid=await store?.membership();
      if(active)setStatus([grant.free?'Free membership':'',paid?'Annual subscription via Apple':''].filter(Boolean).join(' · '));
    }
    void check().catch(()=>{if(active)setStatus('Couldn’t check your membership.');});
    return ()=>{active=false;};
  },[]);
  async function restore(){
    if(!store||restoring)return;
    setRestoring(true);
    try{
      if(await store.restore())setStatus('Annual subscription via Apple');
      else Alert.alert('No active Apple subscription found');
    }catch{Alert.alert('Couldn’t restore purchases','Check your connection and try again.');}
    finally{setRestoring(false);}
  }
  return <>
    {!!status&&<Text style={s.small}>{status}</Text>}
    {!!store&&<Pressable accessibilityRole="button" disabled={restoring} style={[s.row,s.line,{paddingHorizontal:10}]} onPress={()=>void restore()}>
      <Text style={s.text}>{restoring?'Restoring…':'Restore purchases'}</Text>
    </Pressable>}
  </>;
}

function AccountActions() {
  const {userId,signOut} = useAuthContext();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [retryExit, setRetryExit] = useState(false);
  const working = React.useRef(false);
  async function proceed(remove:boolean) {
    if (working.current || !userId) return;
    working.current = true;
    setBusy(true);
    setError('');
    if (remove) {
      const result = await finishDeletion({
        request:()=>deleteAccount(userId),
        resetTour:tracking.reset,
        signOut,
        notifyAccepted:()=>{
          if (Platform.OS === 'web') window.alert(deletionNotice);
          else Alert.alert('Deletion in progress', deletionNotice);
        },
      }, retryExit);
      if (result === 'signedOut') return;
      if (result === 'retrySignOut') {
        setRetryExit(true);
        setError('Deletion is in progress. We couldn’t sign you out on this device. Please try again.');
      } else {
        setError('Could not confirm deletion. Try again or contact support.');
      }
    } else {
      try { await signOut(); return; }
      catch { setError('Could not sign out. Try again.'); }
    }
    working.current = false;
    setBusy(false);
  }
  function confirm(remove: boolean) {
    const title = remove ? 'Delete account' : 'Sign out';
    const message = remove
      ? 'Permanently delete your account, cards, scans, photos and reminders? This cannot be undone. Deletion can take a few minutes.'
      : 'Sign out of Fold & Keep on this device?';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void proceed(remove);
    } else {
      Alert.alert(title, message, [
        {text:'Cancel',style:'cancel'},
        {text:title,style:remove?'destructive':'default',onPress:()=>void proceed(remove)},
      ]);
    }
  }
  return <>
    <Text style={s.group}>Account</Text>
    {retryExit ? <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void proceed(true)} style={[s.row,s.line]}>
      <Text style={s.text}>{busy?'Signing out…':'Try signing out again'}</Text>
    </Pressable> : <>
      <Membership/>
      {['Sign out','Delete account'].map((title,i)=>
        <Pressable key={title} accessibilityRole="button" disabled={busy} onPress={()=>confirm(i===1)}
          style={[s.row,s.line,{paddingHorizontal:10,opacity:busy?0.5:1}]}>
          <Glyph icon={i?'trash-outline':'log-out-outline'} color={i?'#943E48':colors.ink}/>
          <Text style={[s.text,{color:i?'#943E48':colors.ink}]}>{title}</Text>
        </Pressable>)}
    </>}
    {!!error && <Text accessibilityRole="alert" style={s.small}>{error}</Text>}
  </>;
}

function SuggestionSetting(){
  const {suggestions}=usePreferences();
  return <>
    <View style={[s.row,s.line]}>
      <Text style={[s.fill,s.text]}>Draft suggestions</Text>
      <Switch accessibilityLabel="Draft suggestions" value={suggestions} onValueChange={value=>updatePreferences({suggestions:value})}
        trackColor={{true:accent()}}/>
    </View>
    <Text style={s.small}>Uses sample wording for new drafts. No messages are submitted to AI.</Text>
  </>;
}

const saveMessages:Record<SaveResult,string>={
  saved:'Changes saved.',session:'Changes saved for this session.',
  loading:'Still loading your settings. Try again in a moment.',
  catalog:'Couldn’t confirm your profile and album settings. Check your connection and try again.',
  reminders:'Check your reminder settings and try saving again.',
  preferences:'Couldn’t save your preferences on this device. Please try again.',
};

function Settings({ route }: Props) {
  const admin=useAdminTools();
  const book=useBook();
  const {childAlbums,setChildAlbums}=useAlbums();
  const current = usePreferences();
  const {photos}=usePortraitCatalog();
  const [photoBusy,onBusy]=useState(false);
  const [photoError,onError]=useState(false);
  const [saving,setSaving]=useState(false);
  const [result,report]=useState<SaveResult>();
  const reminders=React.useRef<ReminderSettingsHandle>(null);
  const revision=React.useRef(0);
  const pending=React.useRef(false);
  const changed=React.useCallback(()=>{revision.current++;report(undefined);},[]);
  React.useLayoutEffect(changed,[current.theme,current.reduceMotion,current.suggestions,childAlbums,photos,photoBusy,photoError,changed]);
  const success=result==='saved'||result==='session';
  React.useEffect(()=>{
    if(!success)return;
    const timeout=setTimeout(()=>report(undefined),3500);
    return ()=>clearTimeout(timeout);
  },[success]);
  const save=async()=>{
    if(pending.current||photoBusy||photoError)return;
    const start=revision.current;
    pending.current=true;
    setSaving(true);
    report(undefined);
    try{
      const status=await saveSettings(book,catalogId,savePreferences,
        ()=>reminders.current?.save()??Promise.resolve(false));
      if(revision.current===start)report(status);
    }finally{
      pending.current=false;
      setSaving(false);
    }
  };
  const change = updatePreferences;
  const toggle = (label: string, key: 'suggestions'|'reduceMotion') =>
    <View style={[s.row,s.line]}>
      <Text style={[s.fill,s.text]}>{label}</Text>
      <Switch accessibilityLabel={label} value={current[key]} onValueChange={v => change({ [key]: v })} trackColor={{ true: accent() }} />
    </View>;
  return <>
    <Bar title="Settings" back={() => route('home')} />
    {book.cloud ? <Profile onBusy={onBusy} onError={onError}/> : <OwnerPhotoEditor onBusy={onBusy} onError={onError}/>}
    <Text style={s.group}>Appearance</Text>
    <Segments options={['Rose','Sage','Espresso']} value={current.theme} set={theme => change({ theme })} />
    <Text style={s.small}>Button and selection color</Text>
    {toggle('Reduce motion','reduceMotion')}
    <Text style={s.group}>Albums</Text>
    <HintTarget screen="settings"><View style={[s.row,s.line]}>
      <Text style={[s.fill,s.text]}>Show child profiles</Text>
      <Switch accessibilityLabel="Show child profiles" value={childAlbums} onValueChange={setChildAlbums} trackColor={{true:accent()}}/>
    </View></HintTarget>
    <Text style={s.small}>Add a child in Albums to group their cards and see artwork by age. Turning this off keeps saved memories and profiles.</Text>
    <ReminderSettings ref={reminders} onChange={changed}/>
    <Text style={s.group}>Privacy</Text>
    <SuggestionSetting/>
    <Pressable accessibilityRole="button" accessibilityLabel="Save changes"
      accessibilityState={{busy:saving,disabled:saving||photoBusy||photoError}}
      disabled={saving||photoBusy||photoError} onPress={()=>void save()}
      style={({pressed})=>[s.button,{backgroundColor:accent(),opacity:(saving||photoBusy||photoError) ? .55 : pressed ? .7 : 1}]}>
      <Text style={[s.text,{color:'#fff'}]}>{saving?'Saving…':'Save changes'}</Text>
    </Pressable>
    {(result||photoError)&&<Text accessibilityRole="alert" accessibilityLiveRegion="polite"
      style={[s.small,s.center,{color:success?colors.ink:'#923b41'}]}>
      {photoError?'Choose another photo or keep your current profile before saving.':result&&saveMessages[result]}
    </Text>}
    {admin&&<>
    <Text style={s.group}>Account previews</Text>
    {['Welcome','Membership'].map(label => <Pressable key={label} style={[s.line,s.row]} onPress={() => route(label.toLowerCase())}>
      <Text style={[s.fill,s.text]}>{label}</Text><Glyph icon="chevron-forward" />
    </Pressable>)}
    </>}
    <Action label="Privacy Policy" secondary press={()=>void Linking.openURL('https://card-keeper.justinetien.com/privacy')}/>
    <Action label="Support" secondary press={()=>void Linking.openURL('https://card-keeper.justinetien.com/support')}/>
    {!book.cloud&&<Text style={[s.small,s.box]}>Changes to the sample collection last only for this session.</Text>}
    {book.cloud && <AccountActions/>}
  </>;
}

function Account({ name, route }: Props) {
  const welcome = name === 'welcome';
  return <>
    <Bar title={welcome ? 'Welcome' : 'Membership'} back={() => route(welcome ? 'settings' : 'welcome')} />
    <Image source={images.icon} style={{width:124,height:124,borderRadius:26,alignSelf:'center',marginVertical:16}} />
    {welcome ? <>
      <Text style={[s.title,s.center]}>Fold <Text style={{color:colors.pink,fontFamily:fonts.italic}}>&amp;</Text> Keep</Text>
      <Text style={[s.italic,s.center,{fontSize:26,marginVertical:20}]}>{'A lifetime of cards,\nalways with you.'}</Text>
      <Text style={[s.small,s.center]}>Account preview · No sign-in required here.</Text>
      {['Continue with Apple','Continue with Google','Use email'].map((label,i) =>
        <Action key={label} label={label} secondary={i!==0} press={() => route('membership')} />)}
      <Action label="Preview signed-in home" secondary press={() => route('home')} />
    </> : <>
      <Text style={[s.title,s.center]}>Keep every card</Text>
      {['Unlimited cards','Cloud storage','Full-resolution originals'].map(label =>
        <View key={label} style={[s.row,s.line]}><Glyph icon="checkmark-circle-outline" color={accent()} /><Text style={s.text}>{label}</Text></View>)}
      <View style={s.box}><Text style={[s.italic,s.center]}>7 days free, then</Text>
        <Text style={[s.title,s.center]}>$19.99 a year</Text></View>
      <Action label="Preview free trial" press={() => route('home')} />
      <Text style={[s.small,s.center]}>Demo only · No purchase or trial will start.</Text>
      <Action secondary label="Back to settings" press={() => route('settings')} />
    </>}
  </>;
}

const screens: Record<string, React.ComponentType<Props>> = {
  cards: Gallery, albums: Albums, people: People, thanks: Thanks, details: Details, draft: Draft, thanksDraft: Draft,
  settings: Settings, welcome: Account, membership: Account,
};

export default function Sections(props: Props) {
  const admin=useAdminTools();
  const Screen = !admin&&testRoute(props.name) ? Settings : screens[props.name] ?? Gallery;
  const key = props.name + ':' + (props.data?.id ?? props.data ?? '') + ':' + (props.data?.reminderId??'');
  return <View style={s.fill}>
    <FormScrollView key={key} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <Screen {...props} cards={props.name==='people'?props.cards.filter(c=>c.format!=='artwork'):props.cards} />
    </FormScrollView>
  </View>;
}

const s = StyleSheet.create({
  deleteBackdrop:{flex:1,padding:18,justifyContent:'center',alignItems:'center',backgroundColor:'#34271CAD'},
  deleteSheet:{flexGrow:0,width:'100%',maxWidth:400,maxHeight:'90%',borderRadius:22,backgroundColor:colors.paper},
  fill: { flex: 1 },
  center: { textAlign: 'center' },
  container: { width: '100%', maxWidth: 480, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 36, alignSelf: 'center' },
  title: { fontFamily: fonts.serif, fontSize: 38, letterSpacing: -1, color: colors.ink },
  sub: { fontFamily: fonts.serif, fontSize: 25, letterSpacing: -0.5, color: colors.ink },
  text: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
  small: { fontFamily: fonts.sans, fontSize: 13, color: '#674d44', marginVertical: 5 },
  italic: { fontFamily: fonts.italic, fontSize: 20, color: colors.ink },
  group: { marginTop: 20, backgroundColor: '#ebeddf', color: colors.ink, fontFamily: fonts.serif,
    fontSize: 23, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 10, overflow: 'hidden' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  row: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#754d3644', paddingVertical: 10, minHeight: 50 },
  tool: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44, borderWidth: 1,
    borderColor: '#67403155', backgroundColor: '#fffcf6', marginTop: 7, marginBottom: 12 },
  button: { minHeight: 49, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginVertical: 6 },
  secondary: { borderWidth: 1 },
  tabs: { flexDirection: 'row', marginVertical: 12, borderRadius: 14, borderColor: '#67403155', borderWidth: 1, overflow: 'hidden' },
  tab: { flex: 1, minHeight: 42, borderRadius: 13, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  // Stretch each row to its tallest caption. Keep the photo baseline and actions aligned.
  memoryTile: { width:'33.33%', paddingHorizontal:4, marginBottom:15 },
  memoryBody: { flexGrow:1 },
  memoryFrame: { width:'100%', aspectRatio:3/4 },
  memoryDate: { fontSize:15, marginTop:'auto' },
  tile: { alignSelf:'flex-end', width:'33.33%', paddingHorizontal: 4, marginBottom: 15 },
  shadow: { shadowColor: '#3e2418', shadowOpacity: 0.18, shadowOffset: {width:0,height:3}, shadowRadius: 4, elevation: 3 },
  box: { backgroundColor:'#f3dfd8', borderRadius: 15, padding: 14, marginVertical:12 },
});
