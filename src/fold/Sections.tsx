import {confirmBack} from './confirmBack';
import {useEdgeBack} from './EdgeBack';
import {useAdminTools,testRoute} from './AdminTools';
import {useAuthContext} from '../context/AuthContext';
import {deleteAccount} from '../lib/api';
import {CardPhoto} from './CardPhoto';
import ThankTracker,{NoteMode,NoteProgress,SentCheck} from './ThankTracker';
import {activeNotes,individual,editNote,outstanding} from './senders';
import {useBook} from './Drafts';
import {accent,preferences,updatePreferences,usePreferences} from './preferences';
import React, { useState } from 'react';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import {
  Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch,
  Text, TextInput, View, useWindowDimensions, type ImageSourcePropType,
} from 'react-native';
import { Card, images, colors, fonts } from './shared';
import { correspondents, distinctNames, greeting, normalizeSenders, person, senderNames, updatedDraft } from './senders';
import {ReminderSettings} from './Sending';
import EditDetails from './EditDetails';
import directories from './people';
import {Avatar, PhotoEditor, OwnerPhotoEditor} from './PersonPhotos';
import { spots } from './coverArt';
import Svg, {Path} from 'react-native-svg';
import Organize, { AlbumNames, memberships, validDate } from './Organize';
import { Cover, CoverEditor, ChildPicker, OwnerBadges, matchesFilter, useAlbums, inspiration } from './Covers';

type Props = {
  name: string;
  data?: any;
  cards: Card[];
  route: (name: string, data?: any) => void;
  update: (card: Card) => void;
};
type Icon = React.ComponentProps<typeof Ionicons>['name'];
const who = (c: Card) => (c.sent ? 'To ' : 'From ') + person(c);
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
  return <Tool icon={card.favorite ? 'heart' : 'heart-outline'} color={accent()}
    label={(card.favorite ? 'Unfavorite ' : 'Favorite ') + card.title}
    press={() => update({ ...card, favorite: !card.favorite })} />;
}

function Bar({ title, back, right }: { title: string; back: () => void; right?: React.ReactNode }) {
  useEdgeBack(back);
  return <View style={[s.line, { marginHorizontal: -10, marginBottom: 8 }]}>
    <Tool icon="chevron-back" label="Back" press={back} />
    <Text style={[s.sub, s.center, s.fill]}>{title}</Text>
    {right ?? <View style={s.tool} />}
  </View>;
}

function Brand({ route, title, caption }: { route: Props['route']; title: string; caption?: string }) {
  const size=Math.max(22,Math.min(38,(useWindowDimensions().width-146)/5.65));
  return <>
    <View style={[s.line, { marginBottom: 14 }]}>
      <Image source={images.mark} style={{ width: 43, height: 58 }} contentFit="contain" />
      <Text style={[s.title,s.fill,{fontSize:size}]} numberOfLines={1} adjustsFontSizeToFit>Fold <Text style={{ color: colors.pink, fontFamily: fonts.italic }}>&amp;</Text> Keep</Text>
      <Tool icon="settings-outline" label="Settings" press={() => route('settings')} />
    </View>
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
    <View key={c.id} style={s.tile}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Open ' + c.title + ', ' + who(c)} onPress={() => route('viewer', c)}>
        <View style={s.shadow}><CardPhoto photo={c.images[0]}/></View>
        <Text numberOfLines={2} style={[s.text, { marginTop: 6, fontSize: 13 }]}>{who(c)}</Text>
        <Text numberOfLines={1} style={[s.italic, { fontSize: 15 }]}>{date(c)}</Text>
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
    <Brand title={directory?'People':'Your cards'} route={route} />
    <View style={{paddingTop:height*(compact?.02:.08)}}>
      <View style={{alignSelf:'center',marginBottom:height*(compact?.014:.03)}}>
        <Svg width={size} height={size*160/220} viewBox="0 0 220 160" aria-hidden={true}>
          {spots[directory?'people':'cards'].map(([d,stroke,fill,transform,weight],i)=>
            <Path key={i} d={d} stroke={stroke} fill={fill} transform={transform||undefined}
              strokeWidth={weight??1.5} strokeLinecap="round" strokeLinejoin="round"/>)}
        </Svg>
      </View>
      <Text style={[s.sub,s.center,{fontSize:compact?23:28}]}>{directory?'The people behind the cards':'Start with a card you love'}</Text>
      <Text style={[s.text,s.center,{fontSize:compact?15:16,color:'#674d44',lineHeight:compact?21:24,
        marginTop:compact?8:12,marginBottom:compact?7:19,maxWidth:320,alignSelf:'center'}]}>
        {directory?'Add a sender when you scan a card. You’ll find all their cards together here.':
          'Scan the front, the handwritten message and the back. You can open it again whenever you like.'}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Scan your first card" onPress={()=>route('scan')}
        style={[s.button,s.line,{backgroundColor:accent()}]}>
        <Glyph icon="camera-outline" color="white"/><Text style={[s.text,{color:'white'}]}>Scan your first card</Text>
      </Pressable>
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
  const [query, search] = useState('');
  useEdgeBack(()=>query?search(''):route('home'));
  if(!cards.length)return <FirstVisit route={route}/>;
  const hits = cards.filter(c => (filter === 2 ? c.favorite : c.sent === (filter === 1)) &&
    [...senderNames(c),person(c),c.recipient,c.title,...memberships(c).map(label),c.date,c.gift,c.occasion,c.event,c.relationship,...(c.tags??[]),c.memory,(!memberships(c).length?'Other':'')].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <Brand title="Cards" route={route} />
    <View style={[s.line, s.input, { borderRadius: 28, paddingVertical: 0 }]}>
      <Glyph icon="search-outline" color={accent()} />
      <TextInput autoFocus={data === 'search'} value={query} onChangeText={search} style={[s.text, s.fill, { minHeight: 44 }]}
        accessibilityLabel="Search cards" placeholder="Search your cards" placeholderTextColor="#806f67" returnKeyType="search" />
      {!!query && <Tool press={() => search('')} icon="close-circle-outline" label="Clear search" />}
    </View>
    <Segments options={['Received', 'Sent', 'Favorites']} value={filter} set={setFilter} />
    <Grid cards={hits} route={route} update={update} />
    {!hits.length && <><Text style={[s.center, s.sub]}>No matching cards</Text>
      <Action label="Show received cards" secondary press={() => { search(''); setFilter(0); }} /></>}
  </>;
}

const byAlbumTitle=new Intl.Collator(undefined,{sensitivity:'base',numeric:true});

function Albums({ data, cards, route, update }: Props) {
  const admin=useAdminTools();
  const [creating,show]=useState<boolean|typeof inspiration[number]>(false);
  const [showChildren,choose]=useState(false);
  const {filter,childrenFor,label,childName,children,title}=useAlbums();
  const groupsFor=(card:Card)=>{
    const groups=memberships(card);
    return groups.length?groups:['Other'];
  };
  const names=new Set([...React.useContext(AlbumNames),...cards.flatMap(groupsFor)]);
  const visible=Array.from(names).filter(id=>matchesFilter(filter,childrenFor(id)));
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
    showChildren={showChildren} suggestion={typeof creating==='object'?creating:undefined} close={close}
    finish={id=>{close();if(!data)route('albums',id);}}/>;
  const count=(n:number)=>n+' card'+(n===1?'':'s');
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
      {data!=='Other'&&<Pressable accessibilityRole="button" accessibilityLabel="Edit children"
        style={[s.button,s.line,s.secondary,{borderColor:accent(),paddingHorizontal:10}]} onPress={()=>{choose(true);show(true);}}>
        <Glyph icon="people-outline" color={accent()}/><Text style={[s.text,{color:accent(),flexShrink:1}]}>{childrenFor(data).length?'Children · '+childrenFor(data).map(childName).join(' & '):'My albums · Choose children'}</Text>
        <Glyph icon="create-outline" size={18} color={accent()}/>
      </Pressable>}
      {data==='Other'&&<Text style={[s.small,{marginBottom:15}]}>Tap Edit to file a card in one or more albums.</Text>}
      {list.length?<>{!cards.some(c=>c.sampleGroup)&&<Action label="Scan into this album" press={()=>route('scan')}/>}
        <View style={{marginTop:12}}><Grid cards={list} route={route} update={update}/></View>
      </>:<View style={s.box}>
        <View style={{alignItems:'center',marginVertical:12}}><Glyph icon="albums-outline" size={40} color={accent()}/></View>
        <Text style={[s.sub,s.center]}>Add your first card</Text>
        <Text style={[s.small,s.center]}>Scan a new card here, or open Edit details on an existing card and choose this album.</Text>
        <Action label="Scan into this album" press={()=>route('scan')}/>
        <Action label="Browse cards" secondary press={()=>route('cards')}/>
      </View>}
    </>;
  }
  return <>
    <Brand title="Your albums" caption={fresh?"Every collection starts with a memory.":"Keep your cards beautifully organized."} route={route}/>
    {picker}
    <ChildPicker albums={names}/>
    <Pressable onPress={()=>show(true)} accessibilityRole="button" accessibilityLabel={createLabel}
        style={[s.button,s.line,{backgroundColor:accent(),marginBottom:14}]}>
      <Glyph icon="add" color="white"/><Text style={[s.text,{color:'white',flexShrink:1}]}>{createLabel}</Text>
    </Pressable>
    {visible.length>0&&<View style={s.wrap}>{visible.map(n=>
      <Pressable key={n} accessibilityRole="button" accessibilityLabel={childrenFor(n).length?label(n):label(n)+' · My albums'} onPress={()=>route('albums',n)}
        style={{width:'46%',margin:'2%',marginBottom:12}}>
        <View style={s.shadow}>
          <Cover name={n}/>
          {filter?.length!==1&&<OwnerBadges ids={childrenFor(n)}/>}
        </View>
        <Text style={[s.small,s.center]}>{count(cards.filter(c=>groupsFor(c).includes(n)).length)}</Text>
      </Pressable>)}</View>}
    {fresh&&<>
      <Text style={s.sub}>A little inspiration</Text>
      <Text style={[s.small,{marginBottom:15}]}>Tap a cover to make it your own.</Text>
      <View style={s.wrap}>{inspiration.map(idea=>
        <Pressable key={idea.name} accessibilityRole="button" accessibilityLabel={'Start with '+idea.name}
          style={({pressed})=>[s.tile,pressed&&{opacity:.7}]} onPress={()=>show(idea)}>
          <View style={s.shadow}><Cover name={idea.name} design={idea}/></View>
        </Pressable>)}</View>
    </>}
    {admin&&!cards.some(c=>c.sampleGroup)&&<Pressable onPress={()=>route('demo')} style={[s.button,s.line]} accessibilityRole="button" accessibilityLabel="View demo collection">
      <Text style={[s.text,{color:accent()}]}>View demo collection</Text><Glyph icon="chevron-forward" size={16} color={accent()}/>
    </Pressable>}
  </>;
}

function GroupChip({ text, active, press }: { text: string; active: boolean; press: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={press}
    style={{ backgroundColor: active ? accent() : '#f2ebe2', borderRadius: 24, paddingHorizontal: 13,
      minHeight: 44, alignItems: 'center', justifyContent: 'center', maxWidth: '100%' }}>
    <Text style={[s.text, { color: active ? 'white' : '#614336', fontSize: 14 }]}>{text}</Text>
  </Pressable>;
}

function People({ data, cards, route }: Props) {
  const [, refresh] = React.useReducer(n => n + 1, 0);
  const [newGroup, setNewGroup] = useState('');
  const [showLast, setShowLast] = useState(false);
  if(!cards.length)return <FirstVisit route={route} directory/>;
  const demo = cards.some(c=>!!c.sampleGroup);
  const people = demo ? directories.demo : directories;
  const names = distinctNames(cards.flatMap(correspondents));
  const personName = data && names.find(n => people.key(n) === people.key(data));
  const pin = (name: string) => {
    const entry = people.get(name);
    return <Pressable accessibilityRole="button" accessibilityLabel={(entry.pinned ? 'Unpin ' : 'Pin ') + name}
      accessibilityState={{ selected: entry.pinned }} style={s.tool}
      onPress={() => { entry.pinned = !entry.pinned; refresh(); }}>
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
        onPress={() => { people.move(current, next); refresh(); }}>
        <Glyph icon={up ? 'arrow-up' : 'arrow-down'} size={20} color={accent()} />
      </Pressable>;
    };
    return <>
      <Brand title="People" route={route} caption="Every story, by sender and recipient." />
      <Segments options={people.sorts} value={people.sort} set={i => { people.sort = i; refresh(); }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7}}>
        {['', ...people.groups].map(group => <GroupChip key={group} text={group || 'All people'}
          active={group === people.filter} press={() => { people.filter = group; refresh(); }} />)}
      </ScrollView>
      <Text style={[s.small,{marginVertical:10}]}>{manual ?
        'Use the arrows to reorder. Pinned people stay first.' : 'Tap a person to add a photo or edit groups.'}</Text>
      {visible.map((name, i) => {
        const labels = Array.from(people.get(name).groups).join(' · ');
        return <View key={name} style={[s.line, s.row, {gap:0}]}>
          <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={() => route('people', name)}
            style={[s.line, s.fill, {minHeight:44}]}>
            <Avatar demo={demo} name={name} />
            <View style={s.fill}>
              <Text style={s.text}>{name}</Text>
              {!!labels && <Text numberOfLines={1} style={[s.small,{color:accent(),marginVertical:2}]}>{labels}</Text>}
            </View>
          </Pressable>
          {pin(name)}{manual && <>{move(i,true)}{move(i,false)}</>}
        </View>;
      })}
      {!visible.length && <>
        <Text style={[s.sub,s.center]}>No people in this group</Text>
        <Action secondary label="All people" press={() => { people.filter=''; refresh(); }} />
      </>}
    </>;
  }
  const entry = people.get(personName);
  const add = () => {
    people.addGroup(personName,newGroup);
    setNewGroup('');
    refresh();
  };
  const list = cards.filter(c => correspondents(c).some(n => people.key(n) === people.key(personName))).sort((a,b) => b.date.localeCompare(a.date));
  const sent = list.filter(c => c.sent).length;
  return <>
    <Bar title={personName} back={() => route('people')} />
    <PhotoEditor name={personName} demo={demo} summary={list.length-sent+' received · '+sent+' sent'} pin={pin(personName)}/>
    <View style={{ padding:12, borderWidth:1, borderColor:'#63473131', borderRadius:15, marginVertical:12, backgroundColor:'#fffcf8' }}>
      <Text style={s.sub}>Groups</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:7,marginVertical:10}}>
        {people.groups.map(group => <GroupChip key={group} text={group} active={entry.groups.has(group)}
          press={() => { people.toggle(personName,group); refresh(); }} />)}
      </View>
      <View style={s.line}>
        <TextInput value={newGroup} onChangeText={setNewGroup} maxLength={40} style={[s.text,s.input,s.fill]}
          accessibilityLabel="New group name" placeholder="New group name" onSubmitEditing={add} />
        <Pressable accessibilityRole="button" onPress={add} disabled={!newGroup.trim()} style={s.tool}>
          <Text style={[s.text,{color:accent(),opacity:newGroup.trim()?1:.35}]}>Add</Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{expanded:showLast}} onPress={() => setShowLast(!showLast)}
        style={[s.line,{minHeight:44}]}>
        <Glyph icon={showLast ? 'chevron-down' : 'chevron-forward'} size={17} color={accent()}/>
        <Text style={[s.text,{color:accent(),fontSize:15}]}>Sort by last name</Text>
      </Pressable>
      {showLast && <>
        <Text style={s.small}>Choose a surname for sorting. The displayed name stays the same.</Text>
        <TextInput accessibilityLabel="Sort surname" maxLength={100} style={[s.input,s.text]}
          defaultValue={entry.last} placeholder={people.surname(personName)} onChangeText={text => { entry.last = text; }} />
      </>}
    </View>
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
  const all = cards.filter(c => !c.sent && c.thank);
  const done = all.filter(c => c.thanked).length;
  const list = all.filter(c => c.thanked === !!tab);
  const total=all.reduce((count,c)=>count+(individual(c)?senderNames(c).length:1),0);
  const sent=total-all.reduce((count,c)=>count+outstanding(c),0);
  return <>
    <Brand title="Thank-you notes" route={route} />
    <View style={s.box}>
      <Text style={s.sub}>{sent} of {total} sent</Text>
      <View style={{ marginTop: 10, backgroundColor: colors.paper, borderRadius: 8 }}>
        <View style={{ backgroundColor: accent(), width: (100 * sent / (total || 1)) + '%' as `${number}%`, height: 10, borderRadius: 8 }} />
      </View>
    </View>
    <Segments value={tab} set={select} options={['Pending (' + (all.length - done) + ')', 'Sent (' + done + ')']} />
    {list.map(c => <View key={c.id} style={s.row}>
      <View style={s.line}>
      {!individual(c)&&<Check compact checked={c.thanked} toggle={() => update({ ...c, thanked: !c.thanked })} label={'Thank-you sent to ' + person(c)} />}
      <Pressable style={[s.fill, s.line]} accessibilityRole="button" accessibilityLabel={'Open '+c.title} onPress={() => route('viewer', c)}>
        <CardPhoto photo={c.images[0]} width={52} height={70}/>
        <View style={s.fill}><Text style={s.sub} numberOfLines={2}>{person(c)}</Text><Text style={s.italic}>{c.gift || c.title}</Text>
          {!!c.reminder && !tab && <Text style={s.small}>Reminder · {c.reminder}</Text>}
        </View>
      </Pressable>
      </View>
      <NoteMode card={c} update={update}/>
      <ThankTracker card={c} update={update}/>
      <View style={[s.line,{justifyContent:'space-between',gap:4,flexWrap:'wrap'}]}>
        <EditDetails card={c} press={()=>route('details',c)}/>
        <Pressable accessibilityRole="button" accessibilityLabel={'Write a thank you to '+person(c)}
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
    <View style={s.fill}><Text style={s.sub} numberOfLines={2}>{who(card)}</Text><Text style={s.italic}>{card.title}</Text></View>
    <Glyph icon="chevron-forward" />
  </Pressable>;
}

function Details({ data, cards, route, update }: Props) {
  const [draftCard, set] = useState<Card>(() => cards.find(c => c.id === data?.id) ?? cards[0]);
  const original=React.useRef(draftCard);
  const previousScreen=()=>{
    const leave=()=>route('back');
    if(!confirmBack(draftCard!==original.current,leave))leave();
  };
  // Scan replacements commit separately. Keep unsaved metadata, but never
  // overwrite a newly saved photo with a stale copy from this form.
  const current=cards.find(c=>c.id===draftCard.id)??draftCard;
  const card={...draftCard,images:current.images,faceLabels:current.faceLabels};
  const [invalid, setInvalid] = useState(false);
  const save = (draft = false) => {
    if (!validDate(card.date)) { setInvalid(true); return; }
    const previous = cards.find(c => c.id === card.id) ?? card;
    const saved: Card = { ...card, ...normalizeSenders(card), draft: updatedDraft(previous, card),
      recipient: card.recipient?.trim(), title: card.title.trim() || 'New card',
      albums: memberships(card), album: memberships(card)[0] ?? '',
      thank: !card.sent && (draft || card.thank), thanked: !card.sent && card.thanked };
    update(saved);
    if (draft) route('draft', saved);
    else route('back');
  };
  return <>
    <Bar title="Card details" back={previousScreen} />
    <Summary card={card} route={route} />
    <Action label="Edit scans" secondary press={()=>route('scans',card)}/>
    <Organize cards={cards} card={card} onChange={set} />
    {card.thank&&!card.sent&&<Action label="Write a thank-you" secondary press={() => save(true)} />}
    {invalid&&!validDate(card.date)&&<Text style={s.small}>Check the date or year above before saving.</Text>}
    <Action label="Save changes" press={() => save()} />
  </>;
}

function Draft({ name, data, cards, route, update }: Props) {
  const c = cards.find(card => card.id === data?.id) ?? cards[0];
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
      {activeNotes(c).map(note=><View key={note.name} style={{marginVertical:6}}>
        <Text style={s.sub}>{note.name}</Text>
        <Text style={s.small}>{preferences.suggestions&&note.draft===undefined?'Sample suggestion':'Your draft'}</Text>
        {editor(note.draft??initial('Dear '+note.name+','),'Thank-you draft for '+note.name,
          draft=>update(editNote(c,note.name,{draft})))}
        <SentCheck label={'Thank-you sent to '+note.name} checked={note.sent}
          toggle={()=>update(editNote(c,note.name,{sent:!note.sent}))}/>
      </View>)}
    </>:<>
      <Text style={s.sub}>{preferences.suggestions&&c.draft===undefined?'Sample suggestion':'Your draft'}</Text>
      {editor(shared,'Thank-you draft',draft=>update({...c,draft}))}
      {senderNames(c).length>1&&<SentCheck label="Thank-you sent" checked={c.thanked} toggle={()=>update({...c,thanked:!c.thanked})}/>}
    </>}
    <Text style={s.small}>Touch and hold the text to select and copy it.</Text>
    <Action label="Done" press={done} />
  </>;
}

function Profile() {
  const {user} = useAuthContext();
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ');
  return <View style={[s.box,{backgroundColor:'#F7EAE1',marginBottom:0}]}>
    <PhotoEditor owner demo={false} name="" summary={name || 'My profile'} detail={user?.email || undefined}/>
  </View>;
}

function AccountActions() {
  const {signOut} = useAuthContext();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  function confirm(remove: boolean) {
    const title = remove ? 'Delete account' : 'Sign out';
    const message = remove
      ? 'Permanently delete your account, cards, scans, photos and reminders? This cannot be undone.'
      : 'Sign out of Fold & Keep on this device?';
    async function proceed() {
      setBusy(true);
      setError('');
      let deleted = false;
      try {
        if (remove) {
          await deleteAccount();
          deleted = true;
        }
        await signOut();
      } catch {
        setError(deleted ? 'Deletion requested. Close the app to end this session.' :
          remove ? 'Could not confirm deletion. Try again or contact support.' : 'Could not sign out. Try again.');
        setBusy(false);
      }
    }
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void proceed();
    } else {
      Alert.alert(title, message, [
        {text:'Cancel',style:'cancel'},
        {text:title,style:remove?'destructive':'default',onPress:()=>void proceed()},
      ]);
    }
  }
  return <>
    <Text style={s.group}>Account</Text>
    {['Sign out','Delete account'].map((title,i)=>
      <Pressable key={title} accessibilityRole="button" disabled={busy} onPress={()=>confirm(i===1)}
        style={[s.row,s.line,{paddingHorizontal:10,opacity:busy?0.5:1}]}>
        <Glyph icon={i?'trash-outline':'log-out-outline'} color={i?'#943E48':colors.ink}/>
        <Text style={[s.text,{color:i?'#943E48':colors.ink}]}>{title}</Text>
      </Pressable>)}
    {!!error && <Text accessibilityRole="alert" style={s.small}>{error}</Text>}
  </>;
}

function Settings({ route }: Props) {
  const admin=useAdminTools();
  const book=useBook();
  const current = usePreferences();
  const change = updatePreferences;
  const toggle = (label: string, key: 'suggestions'|'reduceMotion') =>
    <View style={[s.row,s.line]}>
      <Text style={[s.fill,s.text]}>{label}</Text>
      <Switch accessibilityLabel={label} value={current[key]} onValueChange={v => change({ [key]: v })} trackColor={{ true: accent() }} />
    </View>;
  return <>
    <Bar title="Settings" back={() => route('home')} />
    {book.cloud ? <Profile/> : <OwnerPhotoEditor/>}
    <Text style={s.group}>Appearance</Text>
    <Segments options={['Rose','Sage','Espresso']} value={current.theme} set={theme => change({ theme })} />
    <Text style={s.small}>Button and selection color</Text>
    {toggle('Reduce motion','reduceMotion')}
    <ReminderSettings/>
    <Text style={s.group}>Privacy</Text>
    {toggle('Draft suggestions','suggestions')}
    <Text style={s.small}>Uses sample wording for new drafts. No messages are submitted to AI.</Text>
    {admin&&<>
    <Text style={s.group}>Account previews</Text>
    {['Welcome','Membership'].map(label => <Pressable key={label} style={[s.line,s.row]} onPress={() => route(label.toLowerCase())}>
      <Text style={[s.fill,s.text]}>{label}</Text><Glyph icon="chevron-forward" />
    </Pressable>)}
    </>}
    <Action label="Privacy Policy" secondary press={()=>void Linking.openURL('https://card-keeper.justinetien.com/privacy')}/>
    <Action label="Support" secondary press={()=>void Linking.openURL('https://card-keeper.justinetien.com/support')}/>
    <Text style={[s.small,s.box]}>{book.cloud?'Your account saves scans, albums, portraits, card details and thank-you notes. Check the save status before leaving.':'Changes to the sample collection last only for this session.'}</Text>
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
        <Text style={[s.title,s.center]}>$29.99 a year</Text></View>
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
  const key = props.name + ':' + (props.data?.id ?? props.data ?? '');
  return <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView key={key} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <Screen {...props} />
    </ScrollView>
  </KeyboardAvoidingView>;
}

const s = StyleSheet.create({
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
  tile: { alignSelf:'flex-end', width:'33.33%', paddingHorizontal: 4, marginBottom: 15 },
  shadow: { shadowColor: '#3e2418', shadowOpacity: 0.18, shadowOffset: {width:0,height:3}, shadowRadius: 4, elevation: 3 },
  box: { backgroundColor:'#f3dfd8', borderRadius: 15, padding: 14, marginVertical:12 },
});
