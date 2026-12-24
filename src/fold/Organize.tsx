import MemoryDateField from './MemoryDateField';
import {ageAt,fullDate,artistsOf,creditArtists} from './artwork';
import ThankTracker,{NoteMode} from './ThankTracker';
import {changeSenders,individual,statusFor} from './senders';
import {accent,filled,tinted} from './preferences';
import React, { useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SenderPrompts,type CardListProps } from './Sending';
import { Ionicons } from '@expo/vector-icons';
import { Card, colors, fonts } from './shared';
import { ChildPicker, Cover, CoverEditor, useAlbums } from './Covers';
import {Avatar, ChildAvatar, OwnerAvatar} from './PersonPhotos';
import {correspondents,distinctNames} from './senders';

export function validDate(value: string) {
  return /^[1-9]\d{3}$/.test(value)||fullDate(value);
}

export function memberships(card: Card) {
  return (card.albums ?? [card.album]).filter(a => a && a.toLowerCase() !== 'other');
}

function Choice({ text, selected, press }: {text: string; selected: boolean; press: () => void}) {
  return <Pressable onPress={press} accessibilityRole="checkbox" accessibilityLabel={text}
    accessibilityState={{checked:selected}} style={s.choiceTarget}>
    <View style={[s.choice,selected&&filled()]}>
      <Ionicons name={selected?'checkmark-circle':'ellipse-outline'} color={selected?'white':accent()} size={16} />
      <Text style={[s.label,{flexShrink:1,fontSize:13},selected&&{color:'white'}]}>{text}</Text>
    </View>
  </Pressable>;
}

const albumOrder = new Intl.Collator(undefined, {sensitivity: 'base', numeric: true});
export const AlbumNames = React.createContext<string[]>([]);

type Props = CardListProps & { card: Card; cards: Card[]; onChange: (card:Card)=>void };
type PeopleMenu={
  names:string[];demo:boolean;row:number|null;show:(row:number|null)=>void;
};
type PersonProps={menu:PeopleMenu;index:number;value:string;change:(name:string)=>void;remove?:()=>void};
function PeopleField({menu,index,value,change,remove}:PersonProps){
  const recipient=index<0;
  const label=recipient?'Recipient':index?'Sender '+(index+1):'Sender';
  const expanded=menu.row===index;
  const current=value.trim();
  const toggle=()=>{Keyboard.dismiss();menu.show(expanded?null:index);};
  return <View style={s.album}>
    <View style={[s.personRow,expanded&&tinted()]}>
      <View style={{width:30}}>
        {current?<Avatar name={current} demo={menu.demo} size={30}/>:
          <View style={s.emptyPortrait}><Ionicons name="person-outline" color={colors.sage} size={16}/></View>}
      </View>
      <TextInput value={value} accessibilityLabel={recipient?'To':index?label:'From'}
        autoFocus={index>0&&!value} placeholder={label} placeholderTextColor="#806f67"
        autoCapitalize="words" maxLength={100} onChangeText={change} onFocus={()=>menu.show(null)}
        style={[s.label,s.expand,{height:52,padding:0,marginLeft:12}]}/>
      {remove&&<Pressable accessibilityRole="button"
        accessibilityLabel={'Remove sender '+(index+1)+(value?', '+value:'')}
        style={s.removeSender} onPress={()=>{menu.show(null);remove();}}>
        <Ionicons name="remove-circle-outline" color="#974750" size={22}/>
      </Pressable>}
      <Pressable accessibilityRole="button" accessibilityLabel={recipient?'Choose from People':'Choose sender '+(index+1)+' from People'}
        accessibilityState={{expanded}} style={s.choosePerson} onPress={toggle}>
        <Text style={[s.note,{color:accent()}]}>People</Text>
        <Ionicons name={expanded?'chevron-up':'chevron-down'} size={19} color={accent()}/>
      </Pressable>
    </View>
    {expanded&&<>
      <View style={[s.divider,{paddingHorizontal:13,paddingVertical:10}]}>
        <Text style={s.note}>{menu.names.length?'Choose from People or type a new name above.':'Type a name above to add someone new.'}</Text>
      </View>
      {menu.names.map(person=>{
        const active=person.toLowerCase()===current.toLowerCase();
        return <Pressable key={person} accessibilityRole="button" accessibilityLabel={person}
          accessibilityState={{selected:active}} style={[s.albumRow,s.divider,active&&tinted()]}
          onPress={()=>{change(person);menu.show(null);}}>
          <Avatar name={person} demo={menu.demo} size={30}/>
          <Text style={[s.label,s.expand]}>{person}</Text>
          {active&&<Ionicons name="checkmark" size={20} color={accent()}/>}
        </Pressable>;
      })}
    </>}
  </View>;
}

function Recipient({card,onChange,menu}:Props&{menu:PeopleMenu}) {
  const {children,childName,childAlbums}=useAlbums();
  const expanded=menu.row===-1;
  const show=(open:boolean)=>menu.show(open?-1:null);
  const id=card.recipientChildId;
  const option=(key:string)=>childName(key)==='Me'?'Me · Child':childName(key);
  const named=id?option(id):'';
  const stored=card.recipient?.trim()??'';
  const mine=!id&&(!stored||stored==='Me'||!!card.sampleGroup&&stored==='Justine');
  const previous=!mine&&!named;
  const display=mine?'Me':named||stored||'Former child section';
  const pick=(key?:string)=>{
    // Never use the UI label “Me” as an address, signature or contact.
    onChange({...card,recipient:key?childName(key):'',recipientChildId:key});
    show(false);
  };
  if(card.sent)return <View style={s.personGroup}>
    <Text style={s.label}>Recipient (optional)</Text>
    <PeopleField menu={menu} index={-1} value={card.recipient??''} change={recipient=>onChange({...card,recipient})}/>
  </View>;
  const portrait=(key?:string)=>key?<ChildAvatar id={key} name={childName(key)} size={30}/>:<OwnerAvatar size={30}/>;
  return <View style={s.personGroup}>
    <Text style={s.label}>Recipient</Text>
    <View style={s.album}>
      <Pressable accessibilityRole="button" accessibilityLabel="Recipient" accessibilityValue={{text:display}}
        accessibilityState={{expanded}} onPress={()=>{Keyboard.dismiss();show(!expanded);}}
        style={[s.albumRow,{height:52},expanded&&tinted()]}>
        {previous?<View style={s.emptyPortrait}><Ionicons name="person-outline" color={accent()} size={16}/></View>:portrait(id)}
        <Text numberOfLines={1} style={[s.label,s.expand]}>{display}</Text>
        <Ionicons name={expanded?'chevron-up':'chevron-down'} size={19} color={accent()}/>
      </Pressable>
      {expanded&&[undefined,...children].map(key=>{
        const text=key?option(key):'Me';
        const selected=key?id===key:mine;
        return <Pressable key={key??'owner'} accessibilityRole="radio" accessibilityLabel={text}
          accessibilityState={{checked:selected}} aria-checked={selected} onPress={()=>pick(key)}
          style={[s.albumRow,s.divider,selected&&tinted()]}>
          {portrait(key)}<Text style={[s.label,s.expand]}>{text}</Text>
            <Ionicons name={selected?'checkmark-circle':'ellipse-outline'} size={22} color={selected?accent():'#967F73'}/>
        </Pressable>;
      })}
      {childAlbums&&expanded&&<ChildPicker onRecipientCreated={(recipientChildId,recipient)=>{
        // The new profile enters the family context on the next render.
        onChange({...card,recipientChildId,recipient});
        show(false);
      }}/>}
    </View>
    {previous&&<Text style={s.note}>Saved name. Choose a recipient only if you want to change it.</Text>}
  </View>;
}

function ArtistPicker({card,onChange,names}:Pick<Props,'card'|'onChange'>&{names:string[]}){
  const {childAlbums,children,childName}=useAlbums();
  const [expanded,show]=useState(false);
  const artists=artistsOf(card);
  const linked=artists.filter(a=>a.id);
  const written=artists.find(a=>!a.id)?.name??'';
  const options=new Set(childAlbums?children:[]);
  // Keep old credits removable even if a profile was deleted or hidden.
  for(const a of linked)if(a.id)options.add(a.id);
  const add=(id:string,name:string)=>onChange(creditArtists(card,[...artists,{id,name}]));
  const display=card.artist||'Choose artists or enter a name';
  const close=()=>{Keyboard.dismiss();show(false);};
  return <View style={s.personGroup}>
    <Text style={s.label}>Artist</Text>
    <View style={s.album}>
      <Pressable accessibilityRole="button" accessibilityLabel="Artist" accessibilityValue={{text:display}}
        accessibilityState={{expanded}} style={[s.albumRow,expanded&&tinted()]}
        onPress={()=>{Keyboard.dismiss();show(!expanded);}}>
        <Ionicons name="brush-outline" size={22} color={accent()}/>
        <Text style={[s.label,s.expand]}>{display}</Text>
        <Ionicons name={expanded?'chevron-up':'chevron-down'} size={19} color={accent()}/>
      </Pressable>
      {expanded&&<>
        {[...options].map(id=>{
          const selected=linked.find(a=>a.id===id);
          const name=childName(id)||selected?.name||'Saved artist';
          return <Pressable key={id} accessibilityRole="checkbox" accessibilityLabel={name}
            accessibilityState={{checked:!!selected}} style={[s.albumRow,s.divider,selected&&tinted()]}
            onPress={()=>selected?onChange(creditArtists(card,artists.filter(a=>a.id!==id))):add(id,name)}>
            <ChildAvatar id={id} name={name} size={30}/>
            <Text style={[s.label,s.expand]}>{name}</Text>
              <Ionicons name={selected?'checkmark-circle':'ellipse-outline'} size={22} color={selected?accent():'#967F73'}/>
          </Pressable>;
        })}
        {childAlbums&&<ChildPicker artist albums={names} onRecipientCreated={add}/>}
        <View style={[s.divider,s.createForm]}>
          <Text style={s.label}>Enter another name</Text>
          <TextInput value={written} accessibilityLabel="Artist name" placeholder="Name or nickname"
            placeholderTextColor="#806f67" style={s.input} maxLength={100} returnKeyType="done" onSubmitEditing={close}
            onChangeText={name=>onChange(creditArtists(card,name?[...linked,{name}]:linked))}/>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Done choosing artists"
          style={[s.albumRow,s.divider,{justifyContent:'center'}]} onPress={close}>
          <Text style={[s.label,{color:accent()}]}>Done</Text>
        </Pressable>
      </>}
    </View>
  </View>;
}

export default function Organize({card, cards, onChange, formRef, onListSave}: Props) {
  const [open, setOpen] = useState(false);
  const [row,show]=useState<number|null>(null);
  const demo=!!card.sampleGroup;
  const contacts=React.useMemo(()=>distinctNames(cards.filter(c=>!!c.sampleGroup===demo).flatMap(correspondents))
    .filter(n=>!['Me','Unknown'].includes(n)).sort(albumOrder.compare),[cards,demo]);
  const [creating, setCreating] = useState(false);
  const [more, expand] = useState(false);
  const [tagText, typeTags] = useState((card.tags ?? []).join(', '));
  const {label,childName,children,birthdays,childAlbums}=useAlbums();
  const menu:PeopleMenu={names:contacts,demo,row,show};
  const senderMenu:PeopleMenu=card.sent?{...menu,
    names:distinctNames(['Me',...children.map(childName),...contacts]),
  }:menu;
  const art=card.format==='artwork';
  const artistIds=art?artistsOf(card).flatMap(a=>a.id&&children.includes(a.id)?[a.id]:[]):[];
  const currentName=card.recipientChildId?childName(card.recipientChildId):'';
  React.useEffect(()=>{
    if(!card.sent&&currentName&&currentName!==card.recipient)onChange({...card,recipient:currentName});
  },[currentName,card.sent]);
  const selected = memberships(card);
  const names = [...new Set([...React.useContext(AlbumNames), ...cards.flatMap(memberships), ...selected])].sort((a,b)=>albumOrder.compare(label(a),label(b)));
  const patch = (change: Partial<Card>) => onChange({...card,...change});
  const toggle = (name:string) => {
    const albums = selected.includes(name) ? selected.filter(n => n !== name) : [...selected, name];
    patch({albums,album:albums[0]??''});
  };
  const senders = [card.sender, ...(card.additionalSenders ?? [])].map(name=>name.trim().toLowerCase()==='unknown'?'':name);
  const setSenders = ([sender, ...additionalSenders]: string[]) => onChange(changeSenders(card,sender,additionalSenders));
  const calendar=Platform.OS==='android'||Platform.OS==='ios';
  const field = (key: 'medium'|'title'|'date'|'recipient'|'occasion'|'event'|'relationship'|'memory'|'gift'|'reminder', label:string, placeholder='') =>
    key==='date'&&calendar
      ? <MemoryDateField key={card.id} label={label} value={card.date} change={date=>patch({date})}/>
      : <View key={key} style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput value={card[key]??''} accessibilityLabel={label} placeholder={placeholder} placeholderTextColor="#806f67"
        multiline={key==='memory'} maxLength={key==='memory'?4000:key==='date'?10:100}
        onChangeText={value => patch({[key]:value})} style={[s.input, key==='memory'&&s.large]}/>
    </View>;
  return <View style={s.container}>
    {art?<>

      <Text style={s.heading}>About the artwork</Text>
      {field('title','Title','My first rainbow')}
      <ArtistPicker card={card} names={names} onChange={onChange}/>
      {field('date','Date created or year','YYYY-MM-DD')}
      {artistIds.map(id=>{
        const age=ageAt(birthdays.get(id),card.date);
        return age?<Text key={id} style={s.note}>{artistIds.length>1?childName(id)+' · ':''}Age when made · {age}</Text>:null;
      })}
      {field('medium','Medium','Crayon, watercolor, collage…')}
      {field('memory','Notes','What’s the story behind this piece?')}
    </>:<>
    <Text style={s.heading}>Organize card</Text>
    <View style={s.row}>
      {['Received','Sent'].map((label,index) => {
        const sent=!!index;
        return <Pressable key={label} accessibilityRole="tab" accessibilityState={{selected:card.sent===sent}}
          style={[s.direction,card.sent===sent&&filled()]} onPress={() => {
            show(null);
            if(card.sent!==sent)patch({sent,sender:card.recipient??'',
              recipient:!sent&&senders[0]==='Me'?'':senders[0],
              recipientChildId:sent||card.sender===currentName?card.recipientChildId:undefined,
              thank:false,thanked:false});
          }}>
          <Text style={[s.label,card.sent===sent&&{color:'white'}]}>{label}</Text>
        </Pressable>;
      })}
    </View>
    {field('title','Title','Give this card a title')}
    <View style={s.personGroup}>
      <Text style={s.label}>Sender</Text>
      {senders.map((name,i)=><React.Fragment key={i}>
        <PeopleField menu={senderMenu} index={i} value={name}
          change={value=>setSenders(senders.map((n,j)=>i===j?value:n))}
          remove={senders.length>1?()=>setSenders(senders.filter((_,j)=>j!==i)):undefined}/>
        {i===0&&<Pressable accessibilityRole="button" accessibilityLabel="Add sender"
          onPress={() => {show(null);setSenders([...senders, '']);}} style={s.addSender}>
          <Ionicons name="add" size={18} color={accent()} />
          <Text style={[s.label,{color:accent()}]}>Add sender</Text>
        </Pressable>}
      </React.Fragment>)}
    </View>
    <Recipient key={card.sent?'sent':'received'} menu={menu} card={card} cards={cards} onChange={onChange}/>
    <View style={calendar?{gap:12}:s.row}>{field('date','Date or year','YYYY-MM-DD')}{field('occasion','Occasion','Birthday')}</View>
    </>}
    {!validDate(card.date)&&<Text style={s.error}>Enter a year or a full date, e.g. 2025 or 2025-12-25.</Text>}
    <View style={{gap:6}}>
      <Text style={s.label}>Albums</Text>
      <View style={s.album}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose albums"
          accessibilityHint="Select one or more albums, or create a new album."
          accessibilityValue={{text:selected.map(label).join(', ')||'Other'}}
          accessibilityState={{expanded:open}}
          style={[s.albumRow, open && tinted()]}
          onPress={() => {
            Keyboard.dismiss();
            setOpen(!open);
          }}>
          <Ionicons name="albums-outline" size={22} color={accent()} />
          <Text style={[s.label,s.expand]} accessibilityLiveRegion="polite">
            {selected.length ? selected.map(label).join(', ') : 'Choose albums'}
          </Text>
          <Ionicons name={open?'chevron-up':'chevron-down'} size={19} color={accent()} />
        </Pressable>
        {open && <>
          {names.map(n=>{
            const checked = selected.includes(n);
            return <Pressable key={n} accessibilityRole="checkbox" accessibilityLabel={label(n)}
              aria-checked={checked} accessibilityState={{checked}} onPress={()=>toggle(n)}
              style={[s.albumRow,s.divider,checked && tinted()]}>
              <View style={{width:28}}><Cover name={n} mini/></View>
              <Text style={[s.label,s.expand]}>{label(n)}</Text>
              <Ionicons name={checked?'checkmark-circle':'ellipse-outline'} size={23}
                color={checked?accent():'#967F73'} />
            </Pressable>;
          })}
          {creating&&<CoverEditor names={names} artwork={art} preselected={childAlbums?artistIds:undefined} close={()=>setCreating(false)}
            finish={name=>{toggle(name);setCreating(false);setOpen(false);}}/>}
            <Pressable accessibilityRole="button" accessibilityLabel="Create new album"
              style={[s.albumRow,s.divider]} onPress={()=>setCreating(true)}>
              <Ionicons name="add" size={24} color={accent()}/>
              <Text style={[s.label,s.expand,{color:accent()}]}>Create new album</Text>
            </Pressable>
        </>}
      </View>
      <Text style={s.note}>{!selected.length?'In Other until you choose an album.':
        artistIds.length?'These albums will appear under '+artistIds.map(childName).join(' & ')+'.':'Choose as many as you like.'}</Text>
    </View>
    <View style={s.wrap}>
      <Choice text="Favorite" selected={card.favorite} press={()=>patch({favorite:!card.favorite})}/>
      {!art&&!card.sent&&<Choice text="Send a thank-you" selected={card.thank} press={()=>onChange(statusFor({...card,thank:!card.thank}))}/>}
      {!art&&!card.sent&&card.thank&&!individual(card)&&<Choice text="Thank-you sent" selected={card.thanked} press={()=>patch({thanked:!card.thanked})}/>}
    </View>
    {card.thank&&!card.sent&&<>
      <NoteMode card={card} update={onChange}/>
      <ThankTracker card={card} update={onChange}/>
      {field('gift','Gift','Optional')}
      {!!card.reminder&&field('reminder','Previous reminder note','Optional')}
    </>}
    {!art&&<SenderPrompts card={card} formRef={formRef} onListSave={onListSave}/>}
    {!art&&<Pressable style={s.more} onPress={()=>expand(!more)} accessibilityRole="button" accessibilityState={{expanded:more}}>
      <Text style={[s.label,{flex:1}]}>Event, relationship, tags &amp; memories</Text>
      <Ionicons name={more?'chevron-up':'chevron-down'} size={19} color={accent()}/>
    </Pressable>}
    {more&&<>
      {field('event','Event','Our first Christmas')}{field('relationship','Relationship','Family')}
      <View style={s.field}>
        <Text style={s.label}>Tags</Text>
        <TextInput value={tagText} placeholder="Separate tags with commas" placeholderTextColor="#806f67" accessibilityLabel="Tags"
          style={s.input} maxLength={500} onChangeText={value=>{
            typeTags(value);patch({tags:[...new Set(value.split(',').map(t=>t.trim()).filter(Boolean))]});
          }}/>
      </View>
      {field('memory','Written memory','What makes this card special?')}
    </>}
  </View>;
}

const s=StyleSheet.create({
  personGroup:{gap:6,width:'100%'},
  personRow:{flexDirection:'row',alignItems:'center',height:52,paddingLeft:13},
  emptyPortrait:{width:30,height:30,borderRadius:15,backgroundColor:'#e2e4d7',justifyContent:'center',alignItems:'center'},
  choosePerson:{flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:6,minWidth:44,height:52,paddingRight:13},
  addSender:{alignSelf:'flex-start',minHeight:44,flexDirection:'row',alignItems:'center',gap:4,paddingHorizontal:5},
  removeSender:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},
  container:{width:'100%',gap:12,paddingVertical:8},
  heading:{fontFamily:fonts.serif,fontSize:26,color:colors.ink,letterSpacing:-.5},
  label:{fontFamily:fonts.sans,fontSize:15,color:colors.ink},
  note:{fontFamily:fonts.sans,fontSize:13,color:'#695047'},
  error:{fontFamily:fonts.sans,fontSize:14,color:'#942F39'},
  row:{flexDirection:'row',gap:9,alignItems:'center'},
  direction:{flex:1,minHeight:44,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:'#F3E2DE'},
  field:{flexGrow:1,flexShrink:1,gap:5,minWidth:0},
  input:{borderWidth:1,borderRadius:11,borderColor:'#d8c6bc',backgroundColor:'#fffcf8',minHeight:45,padding:10,color:colors.ink,fontFamily:fonts.sans,fontSize:16},
  large:{minHeight:105,textAlignVertical:'top'},
  album:{borderRadius:13,borderWidth:1,borderColor:'#d8c6bc',overflow:'hidden',backgroundColor:'#fffcf8'},
  albumRow:{flexDirection:'row',alignItems:'center',gap:12,minHeight:52,paddingVertical:9,paddingHorizontal:13},
  expand:{flex:1,minWidth:0},
  cover:{width:25,height:31,borderRadius:3},
  blank:{alignItems:'center',justifyContent:'center',backgroundColor:colors.sage},
  divider:{borderTopWidth:StyleSheet.hairlineWidth,borderColor:'#d8c6bc'},
  createForm:{padding:12,gap:9,backgroundColor:'#f6eee7'},
  cancel:{flex:1,minWidth:0,backgroundColor:'#fffcf8',borderWidth:1,borderColor:'#d8c6bc'},
  wrap:{flexDirection:'row',flexWrap:'wrap',columnGap:4},
  choiceTarget:{minHeight:44,maxWidth:'100%',justifyContent:'center'},
  choice:{flexDirection:'row',alignItems:'center',gap:3,paddingHorizontal:4,paddingVertical:6,maxWidth:'100%',backgroundColor:'#fffdf8',borderColor:'#d8c6bc',borderWidth:1,borderRadius:22},
  add:{alignItems:'center',justifyContent:'center',backgroundColor:colors.sage,paddingHorizontal:12,minHeight:44,borderRadius:11},
  more:{gap:10,alignItems:'center',flexDirection:'row',paddingVertical:12,borderTopWidth:1,borderColor:'#e7d5ca'},
});
