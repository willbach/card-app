import React,{createContext,useContext,useState} from 'react';
import {Image} from 'expo-image';
import {View,Text,Pressable,StyleSheet,useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {choosePortrait} from './personPicker';
import {images,colors,fonts} from './shared';
import {accent} from './preferences';
import directories from './people';

type Photos=Map<string,string|null>;
const Portraits=createContext<{people:ReturnType<typeof directories.create>;peopleRevision:number;savePeople:(...names:string[])=>void;photos:Photos;update:React.Dispatch<React.SetStateAction<Photos>>}|null>(null);

export function usePortraitCatalog(){return useContext(Portraits)!;}
// The collection owns the thumbnails, separate from synced planner records.
// Replacing or removing a photo drops the previous image. A null value also
// clears the built-in photo for the sample contact without changing user data.
export function PersonPhotoProvider({children,demo=false}:{children:React.ReactNode;demo?:boolean}) {
  const [people]=useState(()=>directories.create(demo));
  const [peopleRevision,bump]=React.useReducer(n=>n+1,0);
  const savePeople=(...names:string[])=>{people.changed(...names);bump();};
  const [photos,setPhotos]=useState<Photos>(()=>new Map());
  return <Portraits.Provider value={{photos,update:setPhotos,people,peopleRevision,savePeople}}>
    {children}
  </Portraits.Provider>;
}

type Props={owner?:boolean;name:string;demo:boolean;childId?:string;initials?:string};
const childKey=(id:string)=>'child:'+id;

// Drafts and saved profiles use album IDs. Never use a child's name as a key.
export function useChildPhotos(){
  const {update}=useContext(Portraits)!;
  return React.useMemo(()=>{
    const copy=(from:string,to:string,remove:boolean)=>update(current=>{
      const next=new Map(current),photo=current.get(childKey(from));
      if(remove)next.delete(childKey(from));
      if(photo)next.set(childKey(to),photo);
      else next.delete(childKey(to));
      return next;
    });
    return {
      begin:(id:string,draftId:string)=>copy(id,draftId,false),
      commit:(draftId:string,id:string)=>copy(draftId,id,true),
      cancel:(id:string)=>update(current=>{const next=new Map(current);next.delete(childKey(id));return next}),
    };
  },[update]);
}

function usePortrait({name,demo,childId,owner}:Props) {
  const {photos,update}=useContext(Portraits)!;
  const key=owner?'owner':childId===undefined?'person:'+directories.key(name):childKey(childId);
  const local=photos.get(key);
  const source=local?{uri:local}:local===undefined&&demo&&key==='person:mum'?images.mum:null;
  return {source,save:(value:string|null)=>update(old=>new Map(old).set(key,value))};
}

export function ChildAvatar({name,id,size,initials}:{name:string;id:string;size?:number;initials?:string}){
  return <Avatar name={name.trim()||'♡'} childId={id} demo={false} size={size} initials={initials}/>;
}

export function ChildPhotoEditor({name,id,onBusy}:{name:string;id:string;onBusy?:(busy:boolean)=>void}){
  return <PhotoEditor key={id} name={name.trim()||'♡'} childId={id} demo={false} onBusy={onBusy}/>;
}

export function OwnerAvatar({size=52}:{size?:number}){
  return <Avatar name="" owner demo={false} size={size}/>;
}

type PhotoStatus={onBusy?:(busy:boolean)=>void;onError?:(error:boolean)=>void};
export function OwnerPhotoEditor(props:PhotoStatus){
  return <PhotoEditor name="" owner demo={false} summary="My profile" {...props}/>;
}

export function Avatar({name,demo,size=52,childId,initials,owner}:Props&{size?:number}) {
  const {source}=usePortrait({name,demo,childId,owner});
  const style={width:size,height:size,borderRadius:size/2};
  return source?<Image cachePolicy="none" contentFit="cover" style={style} source={source}/>:
    <View style={[style,{alignItems:'center',justifyContent:'center',backgroundColor:'#e2e4d7'}]}>
      {owner?<Ionicons name="person-outline" size={size*.51} color="#526243"/>:
      <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{fontFamily:fonts.serif,fontSize:size*(initials?.length===2?.44:.5),color:'#526243'}}>{initials||Array.from(name)[0]?.toUpperCase()||'?'}</Text>}
    </View>;
}

export function PhotoEditor({name,demo,childId,initials,summary,detail,pin,onBusy,onError,owner}:Props&PhotoStatus&{summary?:string;detail?:string;pin?:React.ReactNode}) {
  const portrait=usePortrait({name,demo,childId,owner});
  const mounted=React.useRef(true);
  React.useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[]);
  const [error,showError]=useState(false);
  const setError=(failed:boolean)=>{showError(failed);onError?.(failed);};
  const [busy,setBusy]=useState(false);
  const narrow=useWindowDimensions().width<360;
  const title=portrait.source?'Change photo':'Add photo';
  const choose=async()=>{
    if(busy)return;
    setError(false);setBusy(true);onBusy?.(true);
    try {
      const photo=await choosePortrait();
      if(photo&&mounted.current)portrait.save(photo);
    }catch{if(mounted.current)setError(true);}
    finally{if(mounted.current){setBusy(false);onBusy?.(false);}}
  };
  return <>
    <View style={{flexDirection:'row',alignItems:'center',gap:narrow?8:14}}>
      <Pressable disabled={busy} onPress={choose} accessibilityRole="button" accessibilityLabel={owner?'Choose my profile photo':'Choose a photo for '+name}>
        <Avatar name={name} initials={initials} demo={demo} childId={childId} owner={owner} size={narrow?68:82}/>
        <View style={[s.badge,{backgroundColor:accent()}]}><Ionicons name="camera-outline" color="white" size={17}/></View>
      </Pressable>
      <View style={{flex:1}}>
        {!!summary&&<Text style={{fontFamily:fonts.serif,fontSize:narrow?19:22,color:colors.ink}}>{summary}</Text>}
        {!!detail&&<Text selectable style={{fontFamily:fonts.sans,fontSize:13,color:'#674d44',marginVertical:4}}>{detail}</Text>}
        <View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:6}}>
          <Pressable disabled={busy} accessibilityRole="button" onPress={choose} style={s.btn}>
            <Text style={[s.label,{color:accent()}]}>{busy?'Opening…':title}</Text>
          </Pressable>
          {!!portrait.source&&<Pressable disabled={busy} accessibilityRole="button" accessibilityLabel="Remove photo"
            onPress={()=>{portrait.save(null);setError(false);}} style={s.btn}>
            <Text style={[s.label,{color:'#765348'}]}>Remove</Text>
          </Pressable>}
        </View>
      </View>
      {pin}
    </View>
    {(error||!owner)&&<Text accessibilityLiveRegion="polite" style={[s.label,{marginTop:10,color:error?'#923b41':'#675249'}]}>
      {error?'Couldn’t open this photo. Try another image.':'Tap the camera to choose a photo.'}
    </Text>}
    {owner&&error&&<Pressable accessibilityRole="button" onPress={()=>setError(false)} style={s.btn}>
      <Text style={s.label}>Keep profile as it was</Text>
    </Pressable>}
  </>;
}

const s=StyleSheet.create({
  badge:{position:'absolute',bottom:0,right:0,width:30,height:30,borderRadius:15,
    alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:colors.paper},
  btn:{minHeight:44,minWidth:44,justifyContent:'center'},
  label:{fontSize:13,fontFamily:fonts.sans},
});
