import {FormScrollView,KeyboardViewport} from '../components/KeyboardViewport';
import type {SampleAlbums} from './tourMessage';
import {artworkAlbums,fullDate} from './artwork';
import type {Card} from './shared';
import {confirmBack} from './confirmBack';
import {EdgeBack} from './EdgeBack';
import {randomUUID} from 'expo-crypto';
import {OwnerAvatar,ChildAvatar,ChildPhotoEditor,useChildPhotos} from './PersonPhotos';
import {accent,filled} from './preferences';
import React,{createContext,useContext,useId,useState} from 'react';
import {KeyboardAvoidingView,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {Image} from 'expo-image';
import {Ionicons} from '@expo/vector-icons';
import Svg,{Defs,LinearGradient,Path,Pattern,Rect,Stop} from 'react-native-svg';
import {colors,fonts,images} from './shared';
import {starterAlbums,themes,motifs,colors as cloth,gold} from './coverArt';

export const albumCovers = new Map([
  ['Christmas', images.album1], ['Birthdays', images.album2],
  ['Our wedding', images.album3], ['Family', images.album4],
]);

type Design={color:string;motif:string};
export const inspiration = [
  {name:'Birthdays',motif:'cake',color:'rose'},
  {name:'Christmas',motif:'tree',color:'forest'},
  {name:'Family',motif:'house',color:'denim'},
  {name:'Weddings',motif:'rings',color:'violet'},
  {name:'Anniversaries',motif:'flutes',color:'plum'},
  {name:'Special moments',motif:'butterfly',color:'teal'},
  ...themes.filter(t=>t.category==='Artwork'),
];
export function starterDesign(title:string):Design|null {
  const match=starterAlbums.find(a=>a.name===title);
  return match?{color:match.color,motif:match.motif}:null;
}
const first={color:cloth[0].id,motif:motifs[0].id};
// Child IDs stay separate from the account owner. Older albums with no children are personal.
type Album={title:string;children:string[];includeMe?:boolean;design:Design|null};
export type AlbumBackup=[string,Album,[string,string][]][];
type Filter=string[]|null;
export const matchesFilter=(filter:Filter,ids:string[],includeMe=false)=>filter===null ||
  (filter.length===0 ? !ids.length||includeMe : ids.some(id=>filter.includes(id)));
const cleanName=(value:string)=>value.trim().replace(/\s+/g,' ');
const Covers=createContext<{
  records:Map<string,Album>;
  backup:(ids:string[])=>AlbumBackup;
  fileArtwork:(card:Card,preview?:boolean)=>ReturnType<typeof artworkAlbums>;
  restore:(albums:AlbumBackup,sections?:[string,string][],catalog?:boolean,childAlbums?:boolean,birthdays?:[string,string][])=>void;
  childAlbums:boolean;
  setChildAlbums:(enabled:boolean)=>void;
  enableChildProfilesIfUnset:()=>boolean;
  revision:number;
  childrenFor:(id:string)=>string[];
  includesMe:(id:string)=>boolean;
  title:(id:string)=>string;
  label:(id:string)=>string;
  children:string[];
  childName:(id:string)=>string;
  birthdays:Map<string,string>;
  saveChild:(id:string,name:string,birthday:string)=>string;
  removeChild:(id:string,names:Iterable<string>)=>void;
  filter:Filter;
  filterBy:(child:Filter)=>void;
  save:(id:string|undefined,album:Album)=>string;
}|null>(null);

export const useAlbums=()=>useContext(Covers)!;

export function CoverProvider({children,add,renamed,demoChoice}:{demoChoice?:SampleAlbums;children:React.ReactNode;add:(name:string)=>void;renamed:(id:string,name:string)=>void}) {
  const [records,set]=useState(new Map<string,Album>());
  const [revision,edited]=React.useReducer((n:number)=>n+1,0);
  const localChanges=React.useRef(new Set<string>()).current;
  const [names,setNames]=useState(new Map<string,string>());
  const childName=(id:string)=>names.get(id)??'';

  const [birthdays,setBirthdays]=useState(new Map<string,string>());
  const saveChild=(current:string,name:string,birthday:string)=>{
    edited();
    const id=current||'child-'+randomUUID();
    localChanges.add(id);
    setNames(old=>new Map(old).set(id,name));
    setBirthdays(old=>{
      const next=new Map(old);
      if(birthday)next.set(id,birthday);else next.delete(id);
      return next;
    });
    if(current)renamed(id,name);
    return id;
  };
  // null means All albums, an empty array means My albums.
  const [filter,filterBy]=useState<Filter>(null);
  // Keep the controls available for older catalogs with child sections.
  const [choice,setChoice]=useState(demoChoice?.enabled);
  const changedChoice=React.useRef(false);
  const childAlbums=choice??(names.size>0);
  const setChildAlbums=(enabled:boolean)=>{
    if(demoChoice)demoChoice.enabled=enabled;
    changedChoice.current=true;
    if(!enabled)filterBy(null);
    setChoice(enabled);
    edited();
  };
  // Onboarding is a default only. Never undo a stored opt-out or a
  // switch change made while the account catalog was loading.
  const enableChildProfilesIfUnset=()=>{
    if(choice!==undefined||changedChoice.current||childAlbums)return false;
    setChildAlbums(true);
    return true;
  };
  const title=(id:string)=>records.get(id)?.title??id;
  const childrenFor=(id:string)=>records.get(id)?.children??[];
  const includesMe=(id:string)=>!childrenFor(id).length||records.get(id)?.includeMe===true;
  const label=(id:string)=>{
    const ids=childrenFor(id);
    return ids.length?[title(id),[...(includesMe(id)?['Me']:[]),...ids.map(childName)].join(' & ')].join(' · '):title(id);
  };
  const removeChild=(id:string,albums:Iterable<string>)=>{
    edited();
    localChanges.add(id);
    const next=new Map(records);
    // Keep existing names first, including unmodified demo albums. When removing a
    // child creates a collision, disambiguate only the newly moved album.
    const retained=[...albums].filter(key=>!childrenFor(key).includes(id));
    for(const [key,record] of records){
      if(!record.children.includes(id))continue;
      const owners=record.children.filter(child=>child!==id);
      let value=record.title;
      const base=record.title.replace(/ \(\d{1,5}\)$/,'')||record.title;
      let suffix=2;
      while(retained.some(other=>{
        const album=next.get(other);
        const ids=album?.children??[];
        return (album?.title??other).toLowerCase()===value.toLowerCase()&&
          ids.length===owners.length&&ids.every(owner=>owners.includes(owner));
      }))value=base+' ('+(suffix++)+')';
      localChanges.add(key);
      next.set(key,{...record,title:value,children:owners});
      retained.push(key);
    }
    set(next);
    setNames(old=>{const left=new Map(old);left.delete(id);return left;});
    setBirthdays(old=>{const next=new Map(old);next.delete(id);return next;});
    const remaining=filter?.filter(child=>child!==id);
    filterBy(remaining?.length?remaining:null);
  };
  const save=(current:string|undefined,album:Album)=>{
    edited();
    // Original demo albums retain their legacy keys. New IDs never depend on
    // names so cards remain filed when the child assignment or title changes.
    const id=current??'album-'+randomUUID();
    localChanges.add(id);
    set(old=>new Map(old).set(id,album));
    if(id!=='Other')add(id);
    if(!matchesFilter(filter,album.children,album.includeMe))filterBy(album.children);
    return id;
  };
  const fileArtwork=(card:Card,preview=false)=>{
    const result=artworkAlbums(card,records,names,()=>'album-'+randomUUID());
    for(const [id,album] of result.created){
      album.design??=starterDesign(album.title);
      if(!preview)save(id,album);
    }
    return result;
  };
  const backup=(ids:string[]):AlbumBackup=>[...new Set(ids)].filter(id=>records.has(id)).map(id=>{
    const record=records.get(id)!;
    return [id,record,record.children.map(child=>[child,childName(child)])];
  });
  const restore=(saved:AlbumBackup,sections:[string,string][]=[],catalog=false,enabled?:boolean,dates:[string,string][]=[])=>{
    if(catalog)setBirthdays(old=>new Map([...dates.filter(([id])=>!localChanges.has(id)),...Array.from(old).filter(([id])=>localChanges.has(id))]));
    if(catalog&&!changedChoice.current&&typeof enabled==='boolean')setChoice(enabled);
    // Even an empty catalog needs a render to apply pending onboarding choices
    // after CloudLibrary finishes merging the incoming snapshot.
    if(!catalog&&!saved.length&&!sections.length)return;
    for(const [id] of saved)if(id!=='Other')add(id);
    set(old=>{
      const next=new Map(old);
      for(const [id,record] of saved)if(!next.has(id)||catalog&&!localChanges.has(id))next.set(id,record);
      return next;
    });
    setNames(old=>{
      // A late catalog retry supersedes older embedded titles and owner order,
      // while keeping changes already made by the user in this session.
      const next=new Map<string,string>();
      for(const [id,name] of sections)if(!localChanges.has(id))next.set(id,name);
      for(const [id,name] of old)if(!next.has(id))next.set(id,name);
      for(const [id,,owners] of saved)if(!records.has(id))for(const [child,name] of owners)
        if(!next.has(child)&&!localChanges.has(child))next.set(child,name);
      return next;
    });
  };
  return <Covers.Provider value={{records,revision,backup,fileArtwork,restore,childAlbums,setChildAlbums,enableChildProfilesIfUnset,title,label,childrenFor,includesMe,filter,filterBy,save,
    children:[...names.keys()],childName,birthdays,saveChild,removeChild}}>{children}</Covers.Provider>;
}

function OwnerPortrait({id,size}:{id:string;size:number}){
  const {children,childName}=useAlbums();
  const name=childName(id);
  const letters=Array.from(name.toUpperCase());
  const others=children.filter(key=>key!==id).map(key=>Array.from(childName(key).toUpperCase()))
    .filter(word=>word[0]===letters[0]);
  const distinct=letters.find((letter,i)=>i>0&&letter.trim()&&others.every(other=>other[i]!==letter));
  const initials=others.length?letters[0]+(distinct??letters[1]??''):letters[0];
  return <ChildAvatar id={id} name={name} size={size} initials={initials}/>;
}

export function OwnerBadges({ids,includeMe}:{ids:string[];includeMe?:boolean}){
  return <View style={s.badges} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
    {(includeMe||!ids.length)&&<View style={s.badge}><OwnerAvatar size={22}/></View>}
    {ids.slice(0,2).map(id=><View key={id} style={s.badge}><OwnerPortrait id={id} size={22}/></View>)}
    {ids.length>2&&<View style={s.badge}><Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}
      style={{fontFamily:fonts.sans,fontSize:10,color:'#49593A'}}>+{ids.length-2}</Text></View>}
  </View>;
}

export function ChildPicker({selected,includeMe,toggle,albums=[],onRecipientCreated,artist=false}:{
  artist?:boolean;albums?:Iterable<string>;selected?:string[];includeMe?:boolean;toggle?:(id:string)=>void;
  onRecipientCreated?:(id:string,name:string)=>void;
}) {
  const {children,childName,birthdays,saveChild,removeChild,filter,filterBy}=useAlbums();
  const photos=useChildPhotos();
  const draftId='draft-'+useId();
  const [busy,setBusy]=useState(false);
  const [editing,show]=useState<string|null>(null);
  const [choosing,choose]=useState(false);
  const [confirming,confirm]=useState(false);
  const [draft,type]=useState('');
  const [dob,setDob]=useState('');
  const now=new Date();
  const today=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const invalidDob=!!dob&&(!fullDate(dob)||dob>today);
  const clean=cleanName(draft);
  const exists=['All albums','My albums',...children.filter(id=>id!==editing).map(childName)]
    .some(name=>name.toLowerCase()===clean.toLowerCase());
  const open=(id:string)=>{
    choose(false);confirm(false);setBusy(false);
    if(id)photos.begin(id,draftId);
    else photos.cancel(draftId);
    setDob(birthdays.get(id)??'');
    type(id?childName(id):'');
    show(id);
  };
  const cancel=()=>{photos.cancel(draftId);choose(false);confirm(false);show(null);};
  const previous=()=>{if(!busy){if(confirming)confirm(false);else cancel();}};
  const erase=()=>{
    if(!editing||!confirming)return;
    removeChild(editing,albums);
    photos.cancel(editing);
    cancel();
  };
  const submit=()=>{
    if(busy||invalidDob||!clean||exists||editing===null)return;
    const id=saveChild(editing,clean,dob);
    photos.commit(draftId,id);
    if(onRecipientCreated)onRecipientCreated(id,clean);
    else if(toggle)toggle(id);else if(!editing)filterBy([id]);
    show(null);
  };
  const pick=(id:string|null)=>{
    if(toggle)return toggle(id??'');
    if(!id)return filterBy(id===null?null:[]);
    const next=filter?.includes(id)?filter.filter(item=>item!==id):[...filter??[],id];
    filterBy(next.length?next:null);
  };
  const chip=(id:string|null)=>{
    const text=id===null?'All albums':id?childName(id):'My albums';
    const current=selected??filter;
    const active=id===null?current===null:id?!!current?.includes(id):(includeMe??current?.length===0);
    return <Pressable key={id??'all'} accessibilityRole="checkbox" accessibilityLabel={text}
      accessibilityState={{checked:active}} aria-checked={active}
      onPress={()=>pick(id)} style={[s.person,id!==null&&{paddingLeft:5,gap:7},active&&filled()]}>
      {!!id&&<OwnerPortrait id={id} size={32}/>}
      {id===''&&<OwnerAvatar size={32}/>}
      {!!(selected||id)&&active&&<Ionicons name="checkmark" size={16} color="white"/>}
      <Text style={[s.text,{fontSize:14,flexShrink:1},active&&{color:'white'}]}>{text}</Text>
    </Pressable>;
  };
  return <View style={!onRecipientCreated?{gap:7,marginBottom:8}:undefined}>
    {onRecipientCreated?
      <Pressable accessibilityRole="button" accessibilityLabel="Add a new child" onPress={()=>open('')}
        style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:52,paddingHorizontal:13,
          borderTopWidth:1,borderTopColor:'#e6d9cd'}}>
        <Ionicons name="add-circle-outline" size={26} color={accent()} style={{width:30,textAlign:'center'}}/>
        <Text style={[s.text,{color:accent(),fontSize:15}]}>Add a new child</Text>
      </Pressable>:
    <View style={[s.grid,{gap:6}]}>
      {!selected&&chip(null)}
      {chip('')}
      {children.map(chip)}
      <Pressable accessibilityRole="button" accessibilityLabel="Add child" style={[s.person,{backgroundColor:'transparent',borderColor:accent()}]} onPress={()=>open('')}>
        <Ionicons name="add" size={17} color={accent()}/><Text style={[s.text,{fontSize:14,color:accent()}]}>Add child</Text>
      </Pressable>
      {!selected&&!!filter?.length&&<Pressable accessibilityRole="button" accessibilityLabel="Edit child" style={[s.person,{backgroundColor:'transparent'}]} onPress={()=>filter.length===1?open(filter[0]):choose(true)}>
        <Ionicons name="create-outline" size={17} color={accent()}/><Text style={[s.text,{fontSize:14,color:accent()}]}>Edit child</Text>
      </Pressable>}
    </View>}
    {(choosing||editing!==null)&&<Modal visible transparent animationType="fade" onRequestClose={previous}>
      <KeyboardViewport>
      <EdgeBack style={{flex:1}} enabled={!busy} back={previous}>
        <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS==='ios'?'padding':undefined}>
          <View style={s.childForm} accessibilityViewIsModal>
            <FormScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:12,padding:16}}>
              {choosing?<><Text style={s.title}>Edit child</Text>
                {filter?.map(id=><Pressable key={id} accessibilityRole="button" accessibilityLabel={'Edit '+childName(id)}
                  onPress={()=>open(id)} style={[s.person,{paddingLeft:6,gap:8}]}>
                  <OwnerPortrait id={id} size={32}/><Text style={[s.text,{flex:1}]}>{childName(id)}</Text>
                  <Ionicons name="create-outline" size={18} color={accent()}/>
                </Pressable>)}
                <Pressable accessibilityRole="button" onPress={cancel} style={s.button}><Text style={s.text}>Cancel</Text></Pressable>
              </>:confirming&&editing?<><Text style={s.title}>Delete {childName(editing)}’s section?</Text>
                <Text style={s.text}>No memories or albums will be deleted. Shared albums stay with the other children. Albums only in this section move to My albums.</Text>
                <Text style={s.value}>The child’s photo will be removed. Albums with matching names will be numbered to keep them distinct.</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Confirm delete section" onPress={erase} style={[s.button,s.primary,{backgroundColor:'#92373A'}]}>
                  <Text style={[s.text,{color:'white'}]}>Delete section</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Keep section" onPress={()=>confirm(false)} style={s.button}><Text style={s.text}>Keep section</Text></Pressable>
              </>:<>
              <Text style={s.title}>{editing?'Edit child':'Add child'}</Text>
              <Text style={s.value}>{editing?'Changing the name or photo keeps every album in this section.':artist?'Create a profile in Albums and select this child as the artist.':onRecipientCreated?'This adds a child to Albums and selects them as the recipient.':'Create a section for a child’s albums. No contact or card needed.'}</Text>
              <TextInput accessibilityLabel="Child’s name" placeholder="Child’s name" maxLength={40}
                value={draft} onChangeText={type} returnKeyType="done"
                placeholderTextColor="#806f67" style={[s.input,s.text]}/>
              {exists&&<Text style={s.error}>That section already exists.</Text>}
              <Text style={s.value}>Birthday (optional) · Shows age on artwork</Text>
              <TextInput accessibilityLabel="Child’s birthday" placeholder="YYYY-MM-DD" maxLength={10} value={dob}
                onChangeText={setDob} placeholderTextColor="#806f67" style={[s.input,s.text]}/>
              {invalidDob&&<Text style={s.error}>Enter a valid birthday up to today in YYYY-MM-DD format.</Text>}
              <ChildPhotoEditor id={draftId} name={clean} onBusy={setBusy}/>
              <View style={{flexDirection:'row',justifyContent:'space-between',gap:8}}>
                <Pressable accessibilityRole="button" accessibilityLabel={editing?'Cancel editing child':'Cancel adding child'} onPress={cancel} style={s.button}><Text style={s.text}>Cancel</Text></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={editing?'Save child':'Create section'} disabled={busy||invalidDob||exists||!clean}
                  style={[s.button,s.primary,filled(),(busy||invalidDob||exists||!clean)&&{opacity:.45}]} onPress={submit}>
                  <Text style={[s.text,{color:'white'}]}>{editing?'Save child':'Create section'}</Text>
                </Pressable>
              </View>
              {!!editing&&<Pressable accessibilityRole="button" accessibilityLabel="Delete child section" disabled={busy}
                onPress={()=>confirm(true)} style={s.button}><Text style={[s.text,{color:'#92373A'}]}>Delete child section</Text></Pressable>}
              </>}
            </FormScrollView>
          </View>
        </KeyboardAvoidingView>
      </EdgeBack>
      </KeyboardViewport>
    </Modal>}
  </View>;
}

const colorFor=(design:Design)=>cloth.find(c=>c.id===design.color)??cloth[0];
const artFor=(design:Design)=>motifs.find(m=>m.id===design.motif)??motifs[0];

function Emblem({path,small=false}:{path:string;small?:boolean}){
  return <Svg width="100%" height="100%" viewBox="0 0 100 100">
    <Path d={path} fill="none" stroke="#351C0A" strokeOpacity={.56} strokeWidth={small?3:2.6}
      strokeLinejoin="round" strokeLinecap="round" transform="translate(0 1)"/>
    <Path d={path} fill="none" stroke={gold} strokeWidth={small?2.8:2}
      strokeLinejoin="round" strokeLinecap="round"/>
  </Svg>;
}

// Layer the cloth, spine and stamped border so the title and drawing remain
// sharp on both the shelf and the live preview.
function Binding() {
  const id='cover'+useId().replace(/[^a-zA-Z0-9]/g,'');
  return <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 156 208">
    <Defs>
      <Pattern id={id+'weave'} patternUnits="userSpaceOnUse" width={4} height={4}>
        <Path d="M0 .6H4M0 2.4H4M1 0V4M3 0V4" stroke="white" strokeWidth={.4} opacity={.27}/>
        <Path d="M0 1.3H4M0 3.2H4M.3 0V4M2.4 0V4" stroke="#170B05" strokeWidth={.55} opacity={.3}/>
        <Path d="M0 1H1.5M2 3H3.5" stroke="white" opacity={.09}/>
      </Pattern>
      <LinearGradient id={id+'spine'} x1="0%" x2="100%" y1="0%" y2="0%">
        <Stop offset="0%" stopColor="#16070a" stopOpacity={.6}/>
        <Stop offset="2.5%" stopColor="white" stopOpacity={.16}/>
        <Stop offset="6%" stopColor="#1f0e03" stopOpacity={.17}/>
        <Stop offset="7.5%" stopColor="#1f0e03" stopOpacity={.42}/>
        <Stop offset="9%" stopColor="#ffe8be" stopOpacity={.12}/>
        <Stop offset="15%" stopColor="#fff7df" stopOpacity={.02}/>
        <Stop offset="85%" stopColor="#0d0807" stopOpacity={.05}/>
        <Stop offset="98%" stopColor="#1f0f09" stopOpacity={.12}/>
        <Stop offset="100%" stopColor="#0c0500" stopOpacity={.35}/>
      </LinearGradient>
    </Defs>
    <Rect width={156} height={208} fill={'url(#'+id+'weave)'}/>
    <Rect width={156} height={208} fill={'url(#'+id+'spine)'}/>
    <Rect x={18} y={7} width={131} height={194} rx={2} fill="none" stroke={gold} strokeWidth={.95}/>
    <Rect x={21} y={10} width={125} height={188} fill="none" stroke={gold} strokeOpacity={.82} strokeWidth={.5}/>
    <Path d="M21 21Q30 19 32 10 M135 10Q137 19 146 21 M21 187Q30 189 32 198 M135 198Q137 189 146 187"
      stroke={gold} strokeWidth={.85} fill="none"/>
    <Path d="M83.5 176l3 4-3 4-3-4Z M68 180l10-.7v1.4Z M99 180l-10-.7v1.4Z" fill={gold}/>
  </Svg>;
}

export function Cover({name,design,mini=false}:{name:string;design?:Design|null;mini?:boolean}) {
  const {records,title:albumTitle}=useAlbums();
  const [w,setWidth]=useState(130);
  const value=design===undefined?albumTitle(name):name;
  const original=albumCovers.get(value);
  const selected=design===undefined?records.get(name)?.design:design;
  if(original&&!selected)return <Image style={s.book} source={original} contentFit="fill"/>;
  const choice=selected??starterDesign(value)??first;
  const title=value||'My album';
  const longest=Math.max(...title.split(/\s+/).map(word=>word.length));
  const size=w*Math.min(title.length>28?.103:title.length>14?.13:.158, Math.max(.095,1.66/longest));
  return <View style={[s.book,{backgroundColor:colorFor(choice).hex}]} onLayout={e=>{
    if(e.nativeEvent.layout.width)setWidth(e.nativeEvent.layout.width);
  }}>
    <Binding/>
    <View style={[s.image,mini&&{top:'21%',width:'68%',left:'20%'}]}>
      <Emblem path={artFor(choice).path} small={mini}/>
    </View>
    {!mini&&<View style={s.caption}>
      <Text style={[s.name,{fontSize:size,lineHeight:size*1.09}]} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={.6}>{title}</Text>
    </View>}
  </View>;
}

const tabs=['Custom','Life events','Holidays','Artwork'] as const;

type Props={
  names:Iterable<string>;
  initialName?:string;
  preselected?:string[];
  showChildren?:boolean;
  artwork?:boolean;
  suggestion?:Design & {name:string};
  close:()=>void;
  finish:(name:string)=>void;
};

function AlbumPreview({landscape,children}:{landscape:boolean;children:React.ReactNode}){
  if(Platform.OS!=='android')return <View style={[s.preview,landscape&&s.side]}>{children}</View>;
  return <FormScrollView keyboardShouldPersistTaps="handled"
    style={landscape?{width:'33%',flexGrow:0}:{flexGrow:0,maxHeight:'68%'}}
    contentContainerStyle={{flexGrow:1}}>
    <View style={[s.preview,landscape&&s.side,landscape&&{width:undefined,flexGrow:1}]}>{children}</View>
  </FormScrollView>;
}

export function CoverEditor({names,initialName,suggestion,preselected,showChildren,artwork,close,finish}:Props){
  const {height,width}=useWindowDimensions();
  const {records,title,childrenFor,includesMe,save,children,childName,childAlbums}=useAlbums();
  const [expanded,expand]=useState(childAlbums&&!!showChildren);
  const [assigned,assign]=useState(initialName?childrenFor(initialName):preselected??[]);
  const [includeMe,setIncludeMe]=useState(initialName?includesMe(initialName):!assigned.length);
  const toggle=(id:string)=>{
    if(!id)setIncludeMe(value=>!value);
    else assign(old=>old.includes(id)?old.filter(n=>n!==id):[...old,id]);
  };
  const owners=[...(includeMe?['My albums']:[]),...assigned.map(childName)].join(' · ');
  const [tab,setTab]=useState<typeof tabs[number]>(artwork?'Artwork':'Custom');
  const landscape=width>height&&width>=540;
  const [value,type]=useState(initialName?title(initialName):suggestion?.name??'');
  const [selection,set]=useState<Design|null>(()=>initialName?records.get(initialName)?.design??starterDesign(title(initialName)):suggestion??(artwork?themes.find(t=>t.category==='Artwork'):undefined)??first);
  const design=selection??first;
  const clean=cleanName(value);
  const exists=Array.from(names).some(id=>id!==initialName&&title(id).toLowerCase()===clean.toLowerCase()&&
    childrenFor(id).length===assigned.length&&childrenFor(id).every(name=>assigned.includes(name)));
  const reserved=clean.toLowerCase()==='other'&&initialName!=='Other';
  const invalid=!clean||exists||reserved||!owners;
  const original=initialName===clean&&albumCovers.has(clean);
  const pristine=original&&!selection;
  const commit=()=>{
    if(invalid)return;
    const id=save(initialName,{title:clean,design:selection,children:children.filter(n=>assigned.includes(n)),
      ...(includeMe&&assigned.length?{includeMe:true}:{})});
    finish(id);
  };
  const error=!owners?'Choose My albums or a child.':reserved?'Other is reserved for unfiled cards.':exists?'This album already exists.':'Enter an album name.';
  const current=colorFor(design);
  const motif=artFor(design);
  const preview=landscape?Math.min(138,Math.max(52,(height-200)*.65)):Math.min(148,Math.max(74,height*.166),width*.34);
  const initial=React.useRef({value,selection,assigned,includeMe});
  const previous=()=>{
    if(expanded){expand(false);return;}
    const before=initial.current;
    const changed=value!==before.value || selection!==before.selection || includeMe!==before.includeMe ||
      assigned.length!==before.assigned.length || assigned.some(id=>!before.assigned.includes(id));
    if(!confirmBack(changed,close))close();
  };
  return <Modal visible animationType="fade" onRequestClose={previous}>
    {/* The full-screen modal has its own native view hierarchy on iOS. */}
    <KeyboardViewport>
    <SafeAreaProvider>
      <SafeAreaView style={s.safe}>
        <EdgeBack style={{flex:1}} back={previous}>
          <KeyboardAvoidingView style={[s.main,landscape&&{maxWidth:820}]} behavior={Platform.OS==='ios'?'padding':undefined}>
            <View style={s.actions}>
              <Pressable style={s.button} accessibilityRole="button" onPress={close}>
                <Text style={s.text}>Cancel</Text>
              </Pressable>
              <Text style={s.title} numberOfLines={1} adjustsFontSizeToFit>{initialName?'Edit album':artwork?'New artwork album':'New album'}</Text>
              <Pressable style={[s.button,s.primary,filled(),invalid&&{opacity:.52}]} accessibilityRole="button" onPress={commit}
                disabled={invalid} accessibilityState={{disabled:invalid}}>
                <Text style={[s.text,{color:'white'}]}>{initialName?'Save':'Create'}</Text>
              </Pressable>
            </View>
            <View style={{flex:1,flexDirection:landscape?'row':'column'}}>
              <AlbumPreview landscape={landscape}>
                <View style={[s.shadow,{width:preview}]} accessible accessibilityRole="image"
                  accessibilityLabel={pristine?'Original cover':current.name+' cover with '+motif.name}>
                  <Cover name={clean} design={selection}/>
                </View>
                <View style={[{gap:6},landscape?{width:'100%'}:{flex:1}]}>
                  {initialName==='Other'?<Text style={s.albumTitle} numberOfLines={2}>{clean}</Text>:<>
                    <Text style={s.text}>Album name</Text>
                    <TextInput value={value} onChangeText={type} accessibilityLabel={initialName?"Album name":"New album name"} maxLength={48}
                      style={[s.text,s.input]} placeholder={artwork?'e.g. First drawings':'e.g. Birthday cards 2026'} placeholderTextColor="#806f67" returnKeyType="done"/>
                    {!!value&&invalid&&<Text style={s.error} accessibilityLiveRegion="polite">{error}</Text>}
                  </>}
                  {original&&<Pressable disabled={pristine} accessibilityRole="button" style={s.restore} onPress={()=>set(null)}>
                    <Text style={[s.text,{fontSize:13,color:accent()}]}>{pristine?'Original cover':'Restore original'}</Text>
                  </Pressable>}
                </View>
              </AlbumPreview>
              <View style={{flex:1}}>
                {childAlbums&&initialName!=='Other'&&<Pressable accessibilityRole="button" accessibilityLabel="Choose children" accessibilityState={{expanded}}
                  onPress={()=>expand(!expanded)} style={[s.sectionToggle,{borderColor:accent()+'55'}]}>
                  <Ionicons name="people-outline" size={19} color={accent()}/>
                  <Text numberOfLines={1} style={[s.text,{flex:1,fontSize:14}]}>{owners||'Choose where to show this album'}</Text>
                  <Ionicons name={expanded?'chevron-up':'chevron-down'} size={18} color={accent()}/>
                </Pressable>}
                {expanded?<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
                  <Text style={s.value}>Choose My albums, one or more children, or both. Changes to this album appear everywhere you select.</Text>
                  <ChildPicker selected={assigned} includeMe={includeMe} toggle={toggle}/>
                  <Pressable accessibilityRole="button" style={[s.button,s.primary,filled()]} onPress={()=>expand(false)}>
                    <Text style={[s.text,{color:'white'}]}>Back to cover</Text>
                  </Pressable>
                </ScrollView>:<>
                <View style={s.tabs} accessibilityRole="tablist">
                  {tabs.map(name=><Pressable key={name} accessibilityRole="tab" accessibilityState={{selected:tab===name}}
                    accessibilityLabel={name} onPress={()=>setTab(name)} style={[s.tab,tab===name&&filled()]}>
                    <Text numberOfLines={1} adjustsFontSizeToFit style={[s.text,{fontSize:14},tab===name&&{color:'white'}]}>{name}</Text>
                  </Pressable>)}
                </View>
                <ScrollView key={tab} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.body}>
                  {tab!=='Custom'?<>
                    <Text style={s.value}>Choose a design. Fine-tune it in Custom.</Text>
                    <View style={s.grid}>
                      {themes.filter(t=>t.category===tab).map(t=>{
                        const checked=!pristine&&design.color===t.color&&design.motif===t.motif;
                        return <Pressable key={t.name} accessibilityRole="radio" aria-checked={checked} accessibilityState={{checked}}
                          accessibilityLabel={t.name+' theme'} onPress={()=>set({color:t.color,motif:t.motif})} style={s.theme}>
                          <View style={[s.frame,{flexBasis:78,flexGrow:0,flexShrink:0,height:78},checked&&{borderColor:accent()}]}>
                            <View style={[s.symbol,{backgroundColor:colorFor(t).hex}]}>
                              <Emblem path={artFor(t).path}/>
                              {checked&&<View style={[s.check,filled()]}><Ionicons name="checkmark" size={12} color="white"/></View>}
                            </View>
                          </View>
                          <Text style={[s.text,{fontSize:13,textAlign:'center'}]}>{t.name}</Text>
                        </Pressable>;
                      })}
                    </View>
                  </>:<>
                    <Text style={s.section}>Cloth color{!pristine&&<Text style={s.value}>   {current.name}</Text>}</Text>
                    <View style={s.palette}>
                      {cloth.map(c=>{
                        const checked=!pristine&&current.id===c.id;
                        return <Pressable key={c.id} accessibilityRole="radio" accessibilityLabel={c.name}
                          aria-checked={checked} accessibilityState={{checked}} onPress={()=>set({...design,color:c.id})} style={s.colorHit}>
                          <View style={[s.ring,checked&&{borderColor:c.hex}]}>
                            <View style={[s.swatch,{backgroundColor:c.hex}]}>
                              {checked&&<Ionicons name="checkmark" size={18} color="white"/>}
                            </View>
                          </View>
                        </Pressable>;
                      })}
                    </View>
                    <Text style={s.section}>Illustration{!pristine&&<Text style={s.value}>   {motif.name}</Text>}</Text>
                    <View style={s.grid}>
                      {motifs.map(m=>{
                        const checked=!pristine&&m.id===motif.id;
                        return <Pressable key={m.id} accessibilityRole="radio" accessibilityLabel={m.name}
                          aria-checked={checked} accessibilityState={{checked}} onPress={()=>set({...design,motif:m.id})} style={s.tile}>
                          <View style={[s.frame,checked&&{borderColor:accent()}]}>
                            <View style={[s.symbol,{backgroundColor:current.hex}]}>
                              <Emblem path={m.path}/>
                              {checked&&<View style={[s.check,filled()]}><Ionicons name="checkmark" size={12} color="white"/></View>}
                            </View>
                          </View>
                        </Pressable>;
                      })}
                    </View>
                  </>}
                </ScrollView>
                </>}
              </View>
            </View>
          </KeyboardAvoidingView>
        </EdgeBack>
      </SafeAreaView>
    </SafeAreaProvider>
    </KeyboardViewport>
  </Modal>;
}

const s=StyleSheet.create({
  overlay:{flex:1,padding:16,backgroundColor:'#331E1890',justifyContent:'center',alignItems:'center'},
  childForm:{maxHeight:'90%',width:'100%',maxWidth:420,backgroundColor:colors.paper,borderRadius:18,overflow:'hidden'},
  person:{alignSelf:'flex-start',flexGrow:0,flexShrink:0,flexBasis:'auto',width:'auto',minHeight:44,maxWidth:'100%',flexDirection:'row',gap:4,alignItems:'center',paddingHorizontal:13,borderRadius:24,borderWidth:1,borderColor:'transparent',backgroundColor:'#F3E6DB'},
  sectionToggle:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,marginHorizontal:12,paddingHorizontal:12,marginBottom:8,borderRadius:12,borderWidth:1},
  badges:{position:'absolute',right:6,top:5,flexDirection:'row'},
  badge:{width:26,height:26,borderRadius:13,borderColor:colors.paper,borderWidth:2,marginLeft:-4,
    backgroundColor:'#E2E4D7',alignItems:'center',justifyContent:'center'},
  book:{width:'100%',aspectRatio:3/4,overflow:'hidden',borderRadius:5},
  image:{position:'absolute',top:'15%',width:'53%',aspectRatio:1,left:'27%'},
  caption:{position:'absolute',top:'55%',height:'26%',width:'76%',left:'15.5%',justifyContent:'center'},
  name:{fontFamily:fonts.italic,color:gold,textAlign:'center',textShadowColor:'#33191088',textShadowOffset:{width:0,height:1},textShadowRadius:1},
  safe:{flex:1,backgroundColor:colors.paper},
  main:{flex:1,maxWidth:480,width:'100%',alignSelf:'center'},
  actions:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:12,paddingVertical:9,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#DBCCBC'},
  title:{fontFamily:fonts.serif,fontSize:25,textAlign:'center',flex:1,color:colors.ink},
  text:{fontFamily:fonts.sans,fontSize:15,color:colors.ink},
  button:{minWidth:69,minHeight:44,alignItems:'center',justifyContent:'center'},
  primary:{borderRadius:24,paddingHorizontal:14},
  body:{padding:14,paddingBottom:30,gap:8},
  preview:{flexDirection:'row',alignItems:'center',gap:18,padding:12,backgroundColor:'#F3E6DB',borderRadius:16,margin:12},
  side:{flexDirection:'column',width:'33%',gap:6,marginRight:0,justifyContent:'center',padding:8},
  tabs:{flexDirection:'row',backgroundColor:'#F3E6DB',marginHorizontal:12,padding:3,borderRadius:24},
  tab:{flex:1,minHeight:42,alignItems:'center',justifyContent:'center',borderRadius:22},
  theme:{width:'33.33%',padding:2,marginBottom:10},
  shadow:{elevation:5,shadowColor:'#402411',shadowOffset:{width:2,height:4},shadowRadius:5,shadowOpacity:.29},
  albumTitle:{fontFamily:fonts.serif,color:colors.ink,fontSize:24},
  input:{backgroundColor:colors.paper,borderColor:'#CDB4A1',borderWidth:1,borderRadius:10,minHeight:46,padding:10},
  error:{fontFamily:fonts.sans,fontSize:13,color:'#893B43'},
  restore:{minHeight:44,justifyContent:'center'},
  section:{fontFamily:fonts.serif,fontSize:23,color:colors.ink,paddingHorizontal:3},
  value:{fontFamily:fonts.sans,fontSize:14,color:'#705247'},
  palette:{flexDirection:'row',flexWrap:'wrap',alignItems:'center'},
  colorHit:{width:'16.666%',minHeight:44,alignItems:'center',justifyContent:'center'},
  ring:{width:'94%',maxWidth:44,aspectRatio:1,borderWidth:1.5,borderColor:'transparent',padding:2,borderRadius:25},
  swatch:{flex:1,borderRadius:25,alignItems:'center',justifyContent:'center'},
  grid:{flexDirection:'row',flexWrap:'wrap'},
  tile:{width:'25%',height:72,padding:2},
  frame:{flex:1,borderRadius:13,borderWidth:2,padding:2,borderColor:'transparent'},
  symbol:{flex:1,borderRadius:9,padding:6,alignItems:'center',justifyContent:'center'},
  check:{position:'absolute',right:1,top:1,width:17,height:17,borderRadius:9,alignItems:'center',justifyContent:'center'},
});
