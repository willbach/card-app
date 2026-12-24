import {FormScrollView} from '../components/KeyboardViewport';
import type {RecipientFormHandle} from './Sending';
import {keyFor,type RecipientEdit} from './planner';
import {senderNames} from './senders';
import {acceptFaces,canChooseFold,faceLabels,insideActions,savedFaces} from './scanFaces';
import {sampleDrafts,draftError,draftLabel} from './sampleDrafts';
import type {DraftRef} from './localDrafts';
import {StatusBar} from 'expo-status-bar';
import {HintTarget} from './Hints';
import type {AlbumBackup} from './Covers';
import {byline} from './artwork';
import {confirmBack} from './confirmBack';
import {useEdgeBack} from './EdgeBack';
import {CardPhoto} from './CardPhoto';
import {randomUUID} from 'expo-crypto';
import {useBook,SaveStrip} from './Drafts';
import {useAlbums} from './Covers';
import type {Face,Pending,ScanState,Snapshot} from './draftBook';
import {accent,filled,tinted} from './preferences';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ImageSourcePropType,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Picker from 'expo-image-picker';
import * as Files from 'expo-file-system/legacy';
import { Ionicons } from '@expo/vector-icons';
import { normalizeSenders, cardByline } from './senders';
import ReviewPhoto from './ReviewPhoto';
import {fitCrease,insideHint} from './cropGeometry';
import Crease, {centered} from './Crease';
import Crop, {detectInside,detectPair,cropPair,type CapturedPhoto,type CropEdit} from './Crop';
import EditDetails from './EditDetails';
import Organize, { validDate } from './Organize';
import { birthday, Card, images, colors, fonts } from './shared';

const formats = { artwork:'Artwork', folded: 'Folded card', top: 'Top-fold card', postcard: 'Postcard', photo: 'Photo card', invitation: 'Invitation or multi-page card' };
type Format = keyof typeof formats;
// Instructional artwork is never a capture. Only an in-memory photo returned by
// the camera or gallery and accepted on the confirmation screen can enter a face.
type Picture = CapturedPhoto;

// A seeded artwork may remain on its own saved card. Only user photos are
// eligible for rotation and crop, never the bundled instructional art.
function photoUri(source:ImageSourcePropType) {
  return typeof source==='object'&&!Array.isArray(source)&&source.uri?.startsWith('data:image/')
    ? source.uri : undefined;
}

const source = (p: ImageSourcePropType) => p as ImageSource | number;

// Only the exact app cache file returned by a successful capture is ours to remove.
// Never touch an original, content URI, or another file in the user's photo library.
async function removeCopy(uri: string) {
  if (Platform.OS === 'web') {
    if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
    return;
  }
  const canonical = (s: string) => s.replace(/^file:\/+/, 'file:///');
  const cache = Files.cacheDirectory && canonical(Files.cacheDirectory);
  if (!cache || !canonical(uri).startsWith(cache)) return;
  const path = canonical(uri).slice(cache.length);
  if (/^(?:(?:Camera|ImagePicker|ImageManipulator)\/)?[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/i.test(path)) {
    await Files.deleteAsync(uri, { idempotent: true });
  }
}

// The native decoder honours EXIF orientation. Compare decoded dimensions,
// then normalize a landscape capture once. Explicit edits override this default.
async function processPhoto(input: string, turns?: number): Promise<Picture> {
  const ctx = ImageManipulator.manipulate(input);
  try {
    if (turns === undefined) {
      const upright = await ctx.renderAsync();
      const wide = upright.width > upright.height;
      upright.release();
      if (wide) ctx.rotate(90);
    } else ctx.rotate(90 * turns);
    const rendered = await ctx.renderAsync();
    try {
      const data = await rendered.saveAsync({ compress: 0.97, format: SaveFormat.JPEG, base64: true });
      try {
        if (!data.base64) throw new Error('Empty image');
        return { uri: 'data:image/jpeg;base64,' + data.base64, width: data.width, height: data.height };
      } finally {
        await removeCopy(data.uri);
      }
    } finally {
      rendered.release();
    }
  } finally {
    ctx.release();
  }
}

async function transient(asset: { uri: string }, explicit=false) {
  try {
    return await processPhoto(asset.uri,explicit?0:undefined);
  } finally {
    await removeCopy(asset.uri);
  }
}

// Guide artwork never enters the captured face array.
const postcardArt={
  front:require('../../assets/fold/postcard-front.jpg'),
  back:require('../../assets/fold/postcard-back.jpg'),
};
function GuideExample({label,width,wide,photo,postcard}:{label:string;width:number;wide:boolean;photo:boolean;postcard:boolean}) {
  if(postcard)return <Image source={label==='Front'?postcardArt.front:postcardArt.back}
    accessibilityLabel={label+' example'} style={{width,aspectRatio:1.5}} contentFit="contain" cachePolicy="none"/>;
  const hint=insideHint(label);
  const front=label==='Front';
  const page=front?birthday.front:label==='Back'?birthday.back:
    hint==='left'||hint==='top'?birthday.inside:birthday.message;
  return <View style={[{width,aspectRatio:wide?4/3:3/4,backgroundColor:front?'#FAD5CD':'#FCF1DC'},
    photo&&front&&{borderWidth:width*.04,borderBottomWidth:width*.1,borderColor:'white'}]}>
    {wide&&front&&<View style={s.frame}/>}
    <Image source={page} accessibilityLabel={label+' example'} style={{width:'100%',height:'100%'}}
      contentFit="contain" cachePolicy="none"/>
  </View>;
}

function FormatExample({format,size}:{format:Format;size:number}) {
  const insert=format==='invitation';
  const wide=format==='top'||format==='postcard';
  const height=insert?40:size*(wide?.52:.76);
  const width=height*(format==='postcard'?1.5:wide?1.33:.75);
  const page={width,height};
  return <View style={{width:width+16,height:insert?46:size*.83,alignItems:'center',justifyContent:'center'}}>
    {insert&&<View style={[s.paper,page,{transform:[{translateX:9},{rotate:'14deg'}]}]}/>}
    {(format==='folded'||format==='top'||insert)&&<View style={[s.paper,page,{
      backgroundColor:insert?'#FFFAF1':'#D8AD98',
      transform:format==='top'?[{translateY:-5},{rotate:'1deg'}]:[{translateX:insert?5:8},{rotate:'4deg'}],
    }]}/>}
    <View style={[s.thumb,page,format==='photo'&&{borderWidth:4,borderColor:'white',borderBottomWidth:10}]}>
      {format==='top'&&<View style={s.frame}/>}
      <Image source={format==='postcard'?postcardArt.front:birthday.front} contentFit="contain" cachePolicy="none" style={{width:'100%',height:'100%'}}/>
    </View>
  </View>;
}

function Button({ text, press, outline = false }: { text: string; press: () => void; outline?: boolean }) {
  return (
    <Pressable onPress={press} accessibilityRole="button" style={[s.action, filled(), outline && s.outline]}>
      <Text style={[s.buttonLabel, outline && { color: accent() }]}>{text}</Text>
    </Pressable>
  );
}
const lensColor = '#39241d';

function ScannerBackground({setColor}:{setColor:(color:string)=>void}) {
  React.useLayoutEffect(()=>{
    setColor(lensColor);
    return ()=>setColor('');
  },[setColor]);
  return <StatusBar style="light"/>;
}

export default function Scanner({
  setBackground,
  onClose,
  onSave,
  route,
  cards,
  existing,
  initialAlbum,
  suspended=false, resumeId,saveExit,guestSave,
}: {
  setBackground:(color:string)=>void;
  guestSave?:(scan:Snapshot,draft:DraftRef,items:RecipientEdit[])=>void;
  resumeId?:string;saveExit?:(cloud:boolean)=>void;
  existing?:Card;
  initialAlbum?:string;
  suspended?:boolean;
  cards: Card[];
  onClose: () => void;
  onSave: (card: Card) => void;
  route: (name: string, card: Card) => void;
}) {
  const { height, width } = useWindowDimensions();
  const book=useBook();
  const albums=useAlbums();
  const [scanId,changeId]=useState(()=>resumeId??randomUUID());
  const initial=useRef(resumeId?book.entries.get(resumeId)?.local:undefined).current;
  const start=initial?.state;
  const finished=useRef(initial?.completed??[]);
  const snapshot=useRef<Snapshot|undefined>(initial);
  const leaving=useRef(false);
  const [pausing,setPausing]=useState(false);
  const [stage, setStage] = useState<'choose' | 'lens' | 'review' | 'details' | 'saved'>(start?.stage??(existing?'review':'choose'));
  const [format, setFormat] = useState<Format>(start?.format??existing?.format??'folded'),
    [batch, setBatch] = useState(start?.batch??false),
    [count, setCount] = useState(start?.count??0);
  const [later,setLater]=useState(start?.later??false);
  const art=format==='artwork';
  const [choosingType,chooseType]=useState(!start&&!existing);
  const defer=batch&&later;
  const [queue,setQueue]=useState<Card[]>(start?.queue??[]);
  const [position,setPosition]=useState(start?.position??0);
  const current=queue[position];
  const listForm=useRef<RecipientFormHandle>(null);
  const added=useRef(new Map<string,RecipientEdit[]>());
  const remember=(id:string)=>guestSave?(edit:RecipientEdit)=>{
    const others=(added.current.get(id)??[]).filter(old=>old.list!==edit.list||keyFor(old.person.name)!==keyFor(edit.person.name));
    added.current.set(id,[...others,edit]);
  }:undefined;
  const recipientEdits=(scan:Snapshot)=>scan.completed.flatMap(card=>{
    if(card.sent||card.format==='artwork')return [];
    const names=senderNames(card).map(keyFor);
    return (added.current.get(defer?card.id:'draft')??[]).filter(item=>names.includes(keyFor(item.person.name)));
  });
  const queued=queue.length;
  const progressText=[count?count+' saved':'',queued?queued+' queued':''].filter(Boolean).join(' · ');
  const [discard,setDiscard]=useState<'start'|'close'|'photo'|'queue'|'partial'|null>(null);
  const [deleting,setDeleting]=useState(start?.deleting??false);
  const reviewBatch=useRef(start?.reviewBatch??false);
  const reviewLater=useRef(start?.reviewLater??false);
  const [originals,setOriginals]=useState<Face[]|null>(start?.originals??null);
  const [preview,setPreview]=useState<number|null>(null);
  const [crop,setCrop] = useState<number|null>(null);
  const [photoTurns,setPhotoTurns]=useState(start?.photoTurns??0);
  const [both,setBoth]=useState(start?.both??false);
  const [pending,verify]=useState<Pending|null>(start?.pending??null);
  const [checking,check]=useState<0|1|null>(null);
  const [viewfinder,sizeFinder]=useState({width:0,height:0});
  const [choosingFold,chooseFold]=useState(false);
  const [newFold,setNewFold]=useState(start?.newFold);
  const [insideSlot,setInsideSlot]=useState(start?.insideSlot);
  const [addingBack,setAddingBack] = useState(start?.addingBack??false);
  const [adding,setAdding] = useState(start?.adding??false);
  const [removing,setRemoving] = useState<number|null>(null);
  const [faces,setFaces] = useState<Face[]>(()=>start?.faces??(existing?savedFaces(existing):[])),
    [index, setIndex] = useState(start?.index??0),
    [retake, setRetake] = useState(start?.retake??false);
  const [draft, setDraft] = useState<Card | null>(start?.draft??existing??null);
  const saved = stage==='saved' ? cards.find(c=>c.id===draft?.id) : undefined;
  const [notice,setNotice]=useState('');
  const [live, setLive] = useState(false),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false);
  const [permission, request] = useCameraPermissions();
  const cameraFrame=useRef<View>(null);
  const camera = useRef<CameraView>(null),
    scroll = useRef<ScrollView>(null),
    lock = useRef(false);
  const hasWork=!!(faces.length||pending||queued||draft||count);
  function backup(items:Card[]){
    return albums.backup([initialAlbum??'',...items.flatMap(card=>card.albums??[card.album])]);
  }
  React.useLayoutEffect(()=>{
    if(existing||stage==='saved'||leaving.current)return;
    if(!hasWork){
      if(snapshot.current){
        snapshot.current=undefined;
        void book.discard(scanId);
        changeId(randomUUID());
      }
      return;
    }
    const state:ScanState={stage,format,batch,later,count,queue,position,draft,faces,index,photoTurns,both,pending,
      initialAlbum,retake,adding,addingBack,insideSlot,newFold,deleting,originals,reviewBatch:reviewBatch.current,reviewLater:reviewLater.current};
    snapshot.current={schema:1,state,completed:finished.current,
      albums:backup([...finished.current,...queue,...(draft?[draft]:[])])};
    book.put(scanId,snapshot.current);
  },[stage,format,batch,later,count,queue,position,draft,faces,index,photoTurns,both,pending,initialAlbum,retake,adding,addingBack,insideSlot,newFold,deleting,originals,scanId]);
  const [accountScan,setAccountScan]=useState<Snapshot|null>(null);
  function requestAccount(scan:Snapshot){
    Keyboard.dismiss();
    setDiscard(null);
    setDraftFailure(false);
    setAccountScan(scan);
  }
  const [draftFailure,setDraftFailure]=useState(false);
  async function saveLocal(){
    if(!snapshot.current||lock.current||leaving.current)return;
    lock.current=true;
    setPausing(true);
    setDraftFailure(false);
    try{
      await sampleDrafts.save({id:scanId,data:snapshot.current});
      leaving.current=true;
      void book.remove(scanId);
      if(saveExit)saveExit(false);else onClose();
    }catch{
      lock.current=false;
      setPausing(false);
      setDraftFailure(true);
    }
  }
  async function pause(){
    if(lock.current||leaving.current)return;
    if(guestSave&&snapshot.current)return requestAccount(snapshot.current);
    lock.current=true;
    Keyboard.dismiss();
    setDiscard(null);
    setPausing(true);
    try{
      if(!await book.confirm(scanId))return;
      leaving.current=true;
      if(saveExit)saveExit(book.cloud);
      else onClose();
    }finally{
      if(!leaving.current){lock.current=false;setPausing(false);}
    }
  }
  function finish(created:AlbumBackup=[]){
    leaving.current=true;
    if(finished.current.length){
      book.put(scanId,{schema:1,completed:finished.current,albums:[...backup(finished.current),...created]});
      void book.flush(scanId);
    }else if(!existing)void book.discard(scanId);
  }
  function abandon(){
    finish();
    onClose();
  }
  const strip=!existing&&<>
    {accountScan&&<Modal transparent visible animationType="fade" onRequestClose={()=>{if(!pausing)setAccountScan(null);}}>
      <View style={[s.confirm,{backgroundColor:'#34271CAD'}]}>
        <ScrollView style={{flexGrow:0,width:'100%',maxWidth:420,maxHeight:'90%',borderRadius:22,backgroundColor:colors.paper}}
          contentContainerStyle={{padding:22,gap:14}} accessibilityViewIsModal>
          <Text style={s.title}>Save your scan</Text>
          <Text style={[s.text,{textAlign:'center'}]}>Create an account or sign in to save to your collection. Or keep a draft on this device.</Text>
          <Pressable accessibilityRole="button" style={[filled(),{padding:14,borderRadius:32}]} disabled={pausing} onPress={()=>{if(snapshot.current){setAccountScan(null);guestSave?.(accountScan,{id:scanId,data:snapshot.current},recipientEdits(accountScan));}}}>
            <Text style={[s.buttonLabel,{textAlign:"center"}]}>Create an account to save</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={pausing} style={[s.outline,{padding:12,borderRadius:28,borderColor:accent()}]} onPress={saveLocal}>
            <Text style={[s.text,{textAlign:'center',color:accent()}]}>{pausing?'Saving draft…':draftLabel}</Text>
          </Pressable>
          {draftFailure&&<Text accessibilityRole="alert" style={s.text}>{draftError}</Text>}
          <Pressable accessibilityRole="button" disabled={pausing} onPress={()=>setAccountScan(null)} style={{paddingVertical:10}}>
            <Text style={[s.text,{textAlign:'center',color:accent()}]}>Keep editing</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>}
    <SaveStrip guest={!!guestSave} id={scanId} exit={pause} busy={busy||pausing}/>
    {pausing&&!accountScan&&<Modal transparent visible onRequestClose={()=>{}}>
      <View style={[s.confirm,{backgroundColor:'#34271CAD'}]}>
        <View style={[s.paused,{alignItems:'center',padding:24}]}>
          <ActivityIndicator color={accent()}/>
          <Text style={s.text} accessibilityLiveRegion="polite">Saving scan progress…</Text>
        </View>
      </View>
    </Modal>}
  </>;
  // Settings covers the scanner without losing the in-progress scan. Release
  // the camera while hidden and wait for a fresh frame after it remounts.
  React.useLayoutEffect(()=>{if(suspended)setReady(false);},[suspended]);
  // Expo Web announces the stream before the video has a usable frame.
  // Wait for that frame so an immediate shutter tap can't produce a blank file.
  useEffect(()=>{
    if(Platform.OS!=='web'||!live||suspended)return;
    const video=(cameraFrame.current as unknown as HTMLElement|null)?.querySelector('video');
    if(!video)return;
    const firstFrame=()=>{if(video.readyState>=2&&video.videoWidth&&video.videoHeight)setReady(true);};
    firstFrame();
    video.addEventListener('loadeddata',firstFrame);
    return ()=>video.removeEventListener('loadeddata',firstFrame);
  },[live,suspended]);
  const captureFormat=newFold??format;
  const labels = faceLabels(captureFormat);
  const canFold=canChooseFold(format,faces);
  const nextInsert=(art?'Detail ':'Insert ')+(Math.max(0,...faces.filter(f=>f.extra).map(f=>Number(f.label.split(' ')[1])))+1);
  const hasBack=faces[faces.length-1]?.label==='Back';
  const insertAt=faces.length-(hasBack?1:0);
  const insideOptions=insideActions(captureFormat,faces);
  function addInside({slot,index:position,both:pair}:typeof insideOptions[number],fold?:ScanState['newFold']) {
    chooseFold(false);setNewFold(fold);
    setIndex(position);setInsideSlot(slot);setAdding(true);setAddingBack(false);
    setRetake(false);setRemoving(null);go('lens');setBoth(pair);
  }
  const target=insideSlot?labels[insideSlot]:addingBack?'Back':adding?nextInsert:retake||originals?faces[index].label:labels[index];
  const hint=insideHint(target);
  const foldSide=hint&&({left:'right',right:'left',top:'bottom',bottom:'top'} as const)[hint];
  const offerPair=(hint==='left'||hint==='top')&&!retake&&!originals&&
    (!adding||insideSlot===1&&insideOptions.some(option=>option.both));
  const split=offerPair&&both;
  const vertical=captureFormat==='top';
  const keepOrientation=art||captureFormat==='postcard'||split||hint==='left'||hint==='right';
  const patchFace=(i:number,patch:Partial<Face>)=>setFaces(old=>old.map((f,j)=>i===j?{...f,...patch}:f));
  function reorder(i:number,offset:number) {
    const next=faces.slice();
    const [page]=next.splice(i,1);
    if(offset)next.splice(i+offset,0,page);
    setFaces(next);
    setRemoving(null);
  }

  // Measure the actual space between Back and the pinned iOS scan action.
  // Leave the list scrollable for large text, landscape and short windows.
  const [formatHeight,setFormatHeight]=useState(0);
  const fixedStart=Platform.OS==='ios'&&stage==='choose'&&!choosingType;
  const available=formatHeight||height-240;
  const compact=fixedStart&&(available<520||batch||!!draft||!!progressText);
  const maxFit=Math.min(192,(width-65)/2,height*.205);
  const reserved=(compact?248:334)+(batch?76:0)+(format==='invitation'?46:0)
    +(draft?114:0)+(progressText?(draft?36:92):0);
  const fit=fixedStart?Math.max(58,Math.min(maxFit,(available-reserved)/(2*.83))):maxFit;
  const go = (next: typeof stage) => {
    setPhotoTurns(0);
    verify(null);
    setStage(next);
    setBoth(false);
    setNotice('');
    setLive(false);
    setReady(false);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  function reset(next: 'choose' | 'lens') {
    added.current.delete('draft');
    setIndex(0);
    setFaces([]);
    setOriginals(null);
    setDiscard(null);
    setAdding(false);setAddingBack(false);setInsideSlot(undefined);setNewFold(undefined);chooseFold(false);
    setRemoving(null);
    setDraft(null);
    setRetake(false);
    go(next);
  }
  function cancelReplacement() {
    // The existing face stays available to undo until capture accepts a replacement.
    if(originals){setFaces(originals);setOriginals(null);}
    setAdding(false);setAddingBack(false);setInsideSlot(undefined);setNewFold(undefined);chooseFold(false);
    setRetake(false);
    setDeleting(false);
    go('review');
  }
  function rejectPhoto() {verify(null);setPhotoTurns(0);setReady(false);setLive(false);setNotice('');}
  function replacePhoto(remove:boolean,which=preview) {
    if(which===null||lock.current)return;
    setDiscard(null);
    setDeleting(remove);
    setIndex(which);
    setPreview(null);
    setRetake(true);
    go('lens');
  }
  function showDetails(next:number) {
    Keyboard.dismiss();
    setPosition(next);
    go('details');
  }
  function advance(){
    if(!validDate(current.date)){
      scroll.current?.scrollTo({y:0,animated:true});
      return;
    }
    if(listForm.current)listForm.current.submit(advanceCard);
    else advanceCard();
  }
  function advanceCard(){
    if(position+1<queued){showDetails(position+1);return;}
    if(lock.current)return;
    const batchCards=queue.map(card=>({...card,...normalizeSenders(card),
      title:card.title.trim()||formats[card.format],recipient:card.recipient?.trim()}));
    if(guestSave)return requestAccount({schema:1,completed:batchCards,albums:backup(batchCards)});
    lock.current=true;
    finished.current=[...finished.current,...batchCards];
    batchCards.forEach(onSave);
    abandon();
  }
  function back() {
    if (lock.current) return;
    if(choosingFold){chooseFold(false);return;}
    if(accountScan){setAccountScan(null);return;}
    if(checking!==null){check(null);return;}
    if(discard){setDiscard(null);return;}
    if(removing!==null){setRemoving(null);return;}
    if(live){rejectPhoto();return;}
    if(pending){rejectPhoto();return;}
    if(deleting){cancelReplacement();return;}
    if(preview!==null){setPreview(null);return;}
    if(crop!==null){setCrop(null);return;}
    if (stage === 'lens' && (retake||adding||originals)) {
      cancelReplacement();
      return;
    }
    if(stage==='details'){
      Keyboard.dismiss();
      if(position)showDetails(position-1);else go('choose');
      return;
    }
    if(stage==='review') {
      if(existing){
        const changed=faces.length!==existing.images.length ||
          faces.some((face,i)=>face.original!==existing.images[i]||!!face.edit||!!face.turns);
        if(!confirmBack(changed,onClose))onClose();
        return;
      }
      Keyboard.dismiss();
      setRemoving(null);
      reviewBatch.current=batch;
      reviewLater.current=later;
      if(art){setDiscard('close');return;}
      go('choose');
      return;
    }
    if(stage==='choose'&&!draft&&!queued&&!count&&!choosingType){
      chooseType(true);return;
    }
    if(stage==='choose'&&draft){
      setDiscard(queued?'partial':'close');
      return;
    }
    if(stage==='choose'&&count&&!queued){abandon();return;}
    if(stage==='choose'&&queued){setDiscard('queue');return;}
    if (stage === 'lens') {
      if(faces.length){setDiscard('partial');return;}
      if(art){chooseType(true);setFormat('folded');}
      reset('choose');
      return;
    }
    onClose();
  }
  useEdgeBack(()=>{if(!busy&&!pausing&&!suspended)back();});
  function review() {
    setIndex(0);
    setOriginals(null);
    setAdding(false);setAddingBack(false);setInsideSlot(undefined);setNewFold(undefined);chooseFold(false);
    const now = new Date();
    setDraft(
      (old) =>
        old ? {...old,format:captureFormat} : {
          id: 'draft',
          sender: '',
          ...(art&&albums.childAlbums&&albums.filter?.length===1?{artistId:albums.filter[0],artist:albums.childName(albums.filter[0])}:{}),
          title: art?'':format==='invitation'?'Invitation':formats[format],
          format:captureFormat,
          images: [],
          date: new Date(+now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10),
          sent: false,
          favorite: false,
          album: initialAlbum??'',
          albums: initialAlbum?[initialAlbum]:[],
          thank: false,
          thanked: false,
          gift: '',
        },
    );
    setRetake(false);
    go('review');
  }
  const acceptPhoto = (edit=pending?.edit) => {
    if(lock.current||!pending?.confirmed||(split&&!pending.pair))return;
    const face:Face={original:pending.original,edit,turns:photoTurns,label:target,
      extra:adding?!addingBack&&!insideSlot:!!(retake||originals)&&faces[index].extra};
    const captured=split&&pending.pair?[
      {...face,edit:pending.pair[0]},
      {...face,label:labels[2],edit:pending.pair[1]},
    ]:[face];
    const next=acceptFaces(faces,index,adding,captured);
    if(newFold)setFormat(newFold);
    setBoth(false);
    setFaces(next);
    setDeleting(false);
    verify(null);
    setPhotoTurns(0);
    if (adding || retake || index === (originals??labels).length - 1) {
      review();
    } else setIndex(index + (split?2:1));
  };
  async function inspect(original:Picture,turns:number,autoRotate=true) {
    setReady(false);
    setLive(false);
    if(split) {
      const match=await detectPair(original,turns,vertical,autoRotate).catch(()=>undefined);
      if(match&&match.turns!==turns){
        setPhotoTurns(match.turns);
        setNotice('Rotated 90° to match the fold. Check the crease before splitting.');
      }
      const suggestion=match?.guide;
      verify({original,suggestion,guide:suggestion??centered(vertical),confirmed:false,automatic:!!suggestion});
      return;
    }
    let edit:CropEdit|undefined;
    if(hint) {
      // The manual editor is also the fallback if automatic detection fails.
      try {edit=await detectInside(original,turns,hint);} catch {edit=undefined;}
    }
    verify({original,edit,confirmed:!hint||!!edit,automatic:!!edit});
  }
  async function splitPhoto(){
    if(lock.current||!split||!pending)return;
    lock.current=true;
    setBusy(true);
    try {
      const pair=await cropPair(pending.original,photoTurns,vertical,pending.guide??centered(vertical));
      verify({...pending,pair,confirmed:true});
      setNotice('');
    }catch{setNotice('Check the crease or try a smaller photo.');}
    finally {lock.current=false;setBusy(false);}
  }
  async function rotatePhoto() {
    if(lock.current||!pending)return;
    if(split){
      // Rotate the full photo immediately. Never reuse crops from another orientation.
      const next=(photoTurns+1)%4;
      setPhotoTurns(next);
      setNotice('');
      verify({original:pending.original,confirmed:false,automatic:false});
      lock.current=true;
      setBusy(true);
      try {await inspect(pending.original,next,false);}
      finally {lock.current=false;setBusy(false);}
      return;
    }
    const turns=(photoTurns+1)%4;
    setPhotoTurns(turns);
    if(!hint||(pending.confirmed&&!pending.automatic))return;
    lock.current=true;
    setBusy(true);
    try {await inspect(pending.original,turns);}
    finally {lock.current=false;setBusy(false);}
  }
  async function take(mode: 'shutter' | 'gallery' | 'camera') {
    if (lock.current || pending || (mode==='shutter'&&(!live||!ready||!camera.current))) return;
    lock.current = true;
    setBusy(true);
    setNotice('');
    try {
      if (mode === 'camera') {
        if (!permission?.granted && !(await request()).granted) {
          setNotice('Allow camera access in Settings or choose a photo from Gallery.');
          return;
        }
        setReady(false);
        setLive(true);
        return;
      }
      if (mode === 'gallery') {
        const result = await Picker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
        if (!result.canceled) await inspect(await transient(result.assets[0],keepOrientation),photoTurns);
      } else {
        const shot = await camera.current?.takePictureAsync({ quality: 1 });
        if (shot) await inspect(await transient(shot,keepOrientation),photoTurns);
      }
    } catch {
      rejectPhoto();
      setNotice(mode==='camera'?'Camera unavailable. Try Gallery.':'Could not process this photo. Try another image.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function save() {
    if (lock.current || !draft) return;
    if (!existing&&!validDate(draft.date)) {
      Alert.alert('Check the date', 'Enter a year or a full date in YYYY-MM-DD format.');
      return;
    }
    if(listForm.current)listForm.current.submit(()=>commit(draft));
    else void commit(draft);
  }
  async function commit(draft:Card){
    if(lock.current)return;
    lock.current = true;
    setBusy(true);
    try {
      // Review uses transforms only. Encode each edited face once at its final angle.
      const committed = faces.map(f=>f.edit?.photo??f.original);
      for (let i = 0; i < faces.length; i++) {
        if (!faces[i].turns) continue;
        const uri=photoUri(committed[i]);
        if(!uri)throw Error('Missing photo');
        committed[i] = await processPhoto(uri, faces[i].turns);
      }
      if(existing) {
        // Replace only the scan layout and images on this same record. Never rebuild names,
        // dates, album memberships or thank-you state from a scan edit.
        const updated={...existing,format,images:committed,faceLabels:faces.map(f=>f.label)};
        book.updatePhotos(updated);
        onSave(updated);
        onClose();
        return;
      }
      const captured = {
        ...draft,
        id: randomUUID(),
        images: committed,
        faceLabels: faces.map(f=>f.label),
        title: draft.title.trim() || formats[format],
        // Leave unfilled sender rows blank until the deferred details step.
        ...(defer||art?{}:normalizeSenders(draft)),
        recipient: draft.recipient?.trim(),
      };
      if(defer){
        // Keep independently encoded photos and metadata in memory until final confirmation.
        setQueue(old=>[...old,captured]);
        reset('choose');
        return;
      }
      // Include new covers in this snapshot before React publishes the catalog update.
      const {card,created}=albums.fileArtwork(captured,!!guestSave);
      if(guestSave)return requestAccount({schema:1,completed:[card],albums:[...backup([card]),...created]});
      setFaces([]);
      setDraft(card);
      finished.current=[...finished.current,card];
      onSave(card);
      if (batch) {
        setCount(count + 1);
        reset('choose');
      } else {finish(created);go('saved');}
    } catch {
      Alert.alert('Could not rotate photo', 'Your scans are still here. Please try again.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if(discard==='photo'&&preview!==null) {
    return <ScrollView contentContainerStyle={s.confirmScroll}>
      <Ionicons name="trash-outline" size={40} color="#934952"/>
      <Text style={s.title}>Delete this photo?</Text>
      <Text style={[s.text,{textAlign:'center'}]}>You can undo until you replace {faces[preview].label}. All other photos and details will stay as they are.</Text>
      <View style={{width:'100%',gap:10}}>
        <Button text="Keep photo" press={()=>setDiscard(null)}/>
        <Button text="Delete photo" outline press={()=>replacePhoto(true)}/>
      </View>
    </ScrollView>;
  }
  if(discard==='queue')return <ScrollView contentContainerStyle={s.confirmScroll}>
    <Ionicons name="albums-outline" size={40} color={accent()}/>
    <Text style={s.title}>Discard this batch?</Text>
    <Text style={[s.text,{textAlign:'center'}]}>You’ll lose {queued} unsaved {queued===1?'card':'cards'} and their details. Previously saved cards will stay in your collection.</Text>
    <View style={{width:'100%',gap:10}}>
      <Button text="Save & exit" press={pause}/>
      <Button text="Keep batch" outline press={()=>setDiscard(null)}/>
      <Button text="Discard batch" outline press={abandon}/>
    </View>
  </ScrollView>;
  if (discard) {
    return <ScrollView contentContainerStyle={s.confirmScroll}>
      <Ionicons name="albums-outline" size={40} color={accent()}/>
      <Text style={s.title}>Discard this scan?</Text>
      <Text style={[s.text,{textAlign:'center'}]}>You’ll lose these photos and unsaved details.{queued?' Your queued cards will stay in the batch.':''}</Text>
      <View style={{width:'100%',gap:10}}>
        <Button text="Save & exit" press={pause}/>
        <Button text="Keep draft" outline press={()=>setDiscard(null)}/>
        <Button text={discard==='start'?'Discard & start over':discard==='partial'?'Discard this memory':'Discard & close'} outline
          press={()=>{
            if(discard==='partial'&&art){setFormat('folded');chooseType(true);}
            if(discard==='start')reset('lens');else if(discard==='partial')reset('choose');else abandon();
          }}/>
      </View>
    </ScrollView>;
  }
  if(stage==='lens'&&art&&pending)return <>
    {strip}
    <Crop artwork original={pending.original} turns={photoTurns} label={target}
      review={{rotate:()=>setPhotoTurns(t=>(t+1)%4),undoDelete:deleting?()=>{
        rejectPhoto();cancelReplacement();
      }:undefined}}
      cancel={rejectPhoto} apply={acceptPhoto}/>
  </>;
  if(checking!==null&&pending)return <Crop original={pending.original} turns={photoTurns}
    spreadFrame={split&&!pending.pair?pending.guide?.frame:undefined}
    applyFrame={split&&!pending.pair?frame=>{
      const guide=fitCrease(frame,(pending.guide??centered(vertical)).ends,vertical,pending.guide?.frame);
      verify({...pending,guide,suggestion:fitCrease(frame,pending.automatic?pending.suggestion?.ends:undefined,vertical),automatic:false});
      setNotice('Adjust the crease, then split the pages.');
      check(null);
    }:undefined}
    previous={pending.pair?pending.pair[checking]:pending.edit}
    label={pending.pair?labels[checking+1]:split?'Both inside pages':target} cancel={()=>check(null)} apply={edit=>{
      if(pending.pair){
        const pair:[CropEdit,CropEdit]=[...pending.pair];
        // Full photo clears this half's crop without changing the other half.
        pair[checking]=edit??{photo:pending.original,points:[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}]};
        verify({...pending,pair});
      }else verify({...pending,edit,confirmed:true,automatic:false});
      check(null);
    }}/>;
  if (stage === 'lens') {
    const guide=!pending&&!live;
    const captured=!!pending&&!split;
    const rotated=photoTurns%2===1;
    const compact=width>height;
    const angle=photoTurns*90+'deg';
    const availableW=viewfinder.width-24, availableH=viewfinder.height-24;
    const wide=(vertical||captureFormat==='postcard')&&!target.startsWith('Insert ');
    const exampleW=Math.max(1,Math.min(
      availableW/(split&&!vertical?2:1),
      availableH*(captureFormat==='postcard'&&wide?1.5:wide?4/3:3/4)/(split&&vertical?2:1),
      width*(wide?.85:.72),
    ));
    const frameAspect=captureFormat==='postcard'&&wide?1.5:split?(vertical?.66:1.5):.75;
    const frameWidth=Math.max(1,Math.min(availableW*.94,availableH*frameAspect*.94));
    const pageW=Math.max(1,viewfinder.width/(vertical?1:2)-10);
    const pageH=Math.max(1,viewfinder.height/(vertical?2:1)-42);
    const instruction=vertical?'Hold your phone upright (portrait).':
      compact?'Keep your phone sideways (landscape).':'Turn your phone sideways (landscape).';
    const progress=(split?'Both inside pages':target)+' · '+(split?'2–3':index+1)+' of '+
      (adding?faces.length+(split?2:1):retake||originals?faces.length:labels.length)+(batch?' · '+(progressText||(defer?'0 queued':'0 saved')):'');
    const showRotate=<Pressable accessibilityRole="button" disabled={busy} accessibilityLabel="Rotate 90°"
      onPress={rotatePhoto} style={s.rotateControl}>
      <Ionicons name="refresh-outline" size={21} color={colors.ink}/>
      <Text style={s.text}>Rotate 90°</Text>
    </Pressable>;
    return (
      <View style={[s.lens,compact&&{gap:3,paddingVertical:1}]}>
        {!suspended&&<ScannerBackground setColor={setBackground}/>}
        {strip}
        <View style={s.line}>
          <Pressable disabled={busy} onPress={back} accessibilityRole="button"
            accessibilityLabel={captured?'Back to retake '+target:live?'Cancel camera':'Close scanner'} style={s.back}>
            <Ionicons color="white" name={captured?'chevron-back':'close'} size={28} />
          </Pressable>
          {compact?<Text style={s.light}>{progress}</Text>:
          <Text style={[s.lightTitle,deleting&&{fontSize:22}]}>{deleting?(pending?'Check photo':'Replace photo'):pending&&split&&!pending.pair?'Check the crease':pending?'Check your photo':retake ? 'Retake photo' : addingBack?'Add back':art?'Photograph artwork':adding?'Add a page':'Scan a card'}</Text>}
        </View>
        {!compact&&<Text style={s.light}>{progress}</Text>}
        <View style={{flex:1,gap:8,flexDirection:compact?'row':'column'}}>
        <View style={s.photo} onLayout={e=>sizeFinder(e.nativeEvent.layout)}>
          {pending&&split&&!pending.pair&&!busy?<Crease original={pending.original} turns={photoTurns} box={viewfinder}
            top={vertical} guide={pending.guide??centered(vertical)}
            change={guide=>{if(!lock.current){verify({...pending,guide});setNotice('');}}}/>:pending?.pair?<View style={{flexDirection:vertical?'column':'row',alignItems:'center',gap:6}}>
            {pending.pair.map((edit,i)=><Pressable key={i} disabled={busy} accessibilityRole="button"
              accessibilityLabel={'Edit crop '+labels[i+1]} onPress={()=>check(i===0?0:1)} style={{alignItems:'center',gap:4}}>
              <View style={{width:pageW,height:pageH,justifyContent:'center',alignItems:'center'}}>
                <Image source={edit.photo} cachePolicy="none" contentFit="contain"
                  style={{width:rotated?pageH:pageW,height:rotated?pageW:pageH,transform:[{rotate:angle}]}}/>
              </View>
              <View style={{flexDirection:'row',alignItems:'center',gap:4}}>
                <Ionicons name="crop-outline" size={16} color="white"/>
                <Text style={[s.light,{fontSize:14}]}>{labels[i+1]}</Text>
              </View>
            </Pressable>)}
          </View>:pending?(
            <Image source={source(pending.edit?.photo??pending.original)} cachePolicy="none" contentFit="contain"
              style={{width:rotated?viewfinder.height:viewfinder.width,height:rotated?viewfinder.width:viewfinder.height,
                transform:[{rotate:angle}]}}/>
          ):live ? !suspended&&(
            <View ref={cameraFrame} style={StyleSheet.absoluteFill}>
            <CameraView
              ref={camera}
              style={StyleSheet.absoluteFill}
              facing="back"
              onCameraReady={() => {if(Platform.OS!=='web')setReady(true);}}
              onMountError={() => {
                rejectPhoto();
                setNotice('Camera unavailable. Try Gallery.');
              }}
            />
            </View>
          ) : (
            <>
              <Image
                source={images.wood}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                cachePolicy="none"
              />
              <View style={{flexDirection:vertical?'column':'row',gap:2}}>
                {art?<Image source={images.rainbow} contentFit="contain" style={{width:exampleW,aspectRatio:1.5}}/>:(split?labels.slice(1,3):[target]).map(label=>
                  <GuideExample key={label} width={exampleW} label={label} wide={wide} photo={captureFormat==='photo'} postcard={captureFormat==='postcard'&&wide}/>)}
              </View>
            </>
          )}
          {guide&&art&&<View style={s.example} pointerEvents="none">
            <Text style={s.exampleLabel}>Example only</Text>
          </View>}
          {live&&!art&&<View
            pointerEvents="none"
            style={{ position: 'absolute', width:frameWidth,height:frameWidth/frameAspect }}
          >
            {[0, 1, 2, 3].map((n) => (
              <View
                key={n}
                style={[
                  s.corner,
                  n % 2 ? { right: 0, borderRightWidth: 3 } : { left: 0, borderLeftWidth: 3 },
                  n > 1 ? { bottom: 0, borderBottomWidth: 3 } : { top: 0, borderTopWidth: 3 },
                ]}
              />
            ))}
          </View>}
        </View>
        <ScrollView style={compact?{width:'46%',maxWidth:310,flexGrow:0}:{flexGrow:0,maxHeight:'52%'}}
          contentContainerStyle={{flexGrow:1,gap:compact?4:7,justifyContent:'center'}}>
        {guide&&offerPair&&<View style={s.pairChoice}>
          {['One page','Both pages'].map((name,i)=><Pressable key={name}
            accessibilityRole="radio" accessibilityState={{checked:both===!!i}} accessibilityLabel={name}
            disabled={busy} onPress={()=>{setBoth(!!i);setNotice('');}} style={[s.mode,both===!!i&&{backgroundColor:colors.paper}]}>
            <Text style={[s.light,both===!!i&&{color:accent()}]}>{name}</Text>
          </Pressable>)}
        </View>}
        {(!!pending||deleting)&&<View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',alignItems:'center',gap:6}}>
          {pending&&!pending.pair&&<Pressable disabled={busy} style={s.rotateControl}
            accessibilityRole="button" onPress={()=>check(0)}>
            <Ionicons name="crop-outline" size={19} color={colors.ink}/>
            <Text style={s.text}>{pending.edit?'Edit crop':'Crop'}</Text>
          </Pressable>}
          {!!pending&&showRotate}
          {pending&&split&&<Pressable disabled={busy} style={s.undo} accessibilityRole="button"
            onPress={()=>{
              setNotice('');
              verify({...pending,guide:pending.pair?pending.guide:pending.suggestion??centered(vertical),pair:undefined,confirmed:false});
            }}>
            <Text style={[s.light,{fontSize:14}]}>{pending.pair?'Adjust crease':'Reset crease'}</Text>
          </Pressable>}
          {deleting&&<Pressable disabled={busy} onPress={cancelReplacement} accessibilityRole="button"
            accessibilityLabel="Undo delete" style={s.undo}>
            <Ionicons name="arrow-undo-outline" size={18} color="white"/>
            <Text style={s.light}>Undo delete</Text>
          </Pressable>}
        </View>}
        {pending&&split&&<Text style={[s.light,{paddingHorizontal:10}]} accessibilityLiveRegion="polite">
          {busy?'Checking the fold…':pending.pair?'Tap either page to adjust its crop.':
            notice||((pending.automatic?'Fold found. ':'')+'Drag either end to tilt or resize. Drag the center to move the line.')}
        </Text>}
        {pending&&hint&&!split&&<View style={[s.line,{paddingHorizontal:10}]}>
          <Text style={[s.light,{flex:1,fontSize:14}]} accessibilityLiveRegion="polite">
            {busy?'Checking the fold…':pending.automatic?'Fold found · '+hint+' page selected.':
              pending.confirmed?'Check the '+hint+' page before saving.':'Check the crop to keep only the '+hint+' page.'}
          </Text>
        </View>}
        {pending?<View style={[s.line,{paddingHorizontal:12,gap:10}]}>
          <Pressable disabled={busy} style={s.backPhoto} accessibilityRole="button" onPress={rejectPhoto}><Text style={s.light}>Retake</Text></Pressable>
          <Button text={busy?'Checking…':split?(pending.pair?'Use both pages':'Split pages'):pending.confirmed?'Use photo':'Check crop'} press={()=>{
            if(busy)return;
            if(split&&!pending.pair)void splitPhoto();
            else if(pending.confirmed)acceptPhoto();
            else check(0);
          }}/>
        </View>:<>
        <Text style={[s.light,{paddingHorizontal:8}]}>
          {busy
            ? 'Please wait…'
            : notice || (split?instruction+' Keep all four corners and the crease in frame.':hint
              ? 'Photograph the '+hint+' page. Include the crease on the '+foldSide+'.'
              : art?'Include the whole piece. You can keep its original shape.':live ? 'Fit the card inside the frame.' : 'Keep all four corners in the photo.')}
        </Text>
        <Text style={s.tip}>A plain, dark background helps us find the corners.</Text>
        {guide&&<Text style={s.tip}>You can crop and rotate after taking the photo.</Text>}
        {guide?<View style={[s.controls,{paddingHorizontal:10,gap:8}]}>
          <Pressable disabled={busy} style={s.gallery} accessibilityRole="button" accessibilityLabel="Gallery" onPress={()=>take('gallery')}>
            <Ionicons name="images-outline" size={20} color="white"/>
            <Text style={s.light}>Gallery</Text>
          </Pressable>
          <Pressable disabled={busy} style={[s.take,filled(),{borderWidth:1,borderColor:'#FFE9DE'}]} accessibilityRole="button" accessibilityLabel="Take photo" onPress={()=>take('camera')}>
            <Ionicons name="camera-outline" size={21} color="white"/>
            <Text style={[s.text,{color:'white'}]}>Take photo</Text>
          </Pressable>
        </View>:<View style={s.controls}>
          <Pressable disabled={busy} accessibilityRole="button" onPress={rejectPhoto} style={s.tool}>
            <Text style={s.light}>Cancel</Text>
          </Pressable>
          <Pressable
            disabled={busy || !ready}
            accessibilityLabel={'Capture ' + target}
            accessibilityRole="button"
            style={[s.shutter, (busy || !ready) && { opacity: 0.55 }]}
            onPress={() => take('shutter')}
          >
            <View style={s.disc} />
          </Pressable>
          <View style={s.tool}/>
        </View>}
        {guide&&target==='Back'&&!retake&&!adding&&!existing&&
          <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel="Skip back"
            style={[s.undo,{alignSelf:'center',paddingHorizontal:18}]} onPress={()=>{
              if(lock.current)return;
              // Retake all still contains the original back until this step.
              if(originals)setFaces(faces.slice(0,index));
              review();
            }}>
            <Text style={[s.light,{textDecorationLine:'underline'}]}>Skip back</Text>
            <Ionicons name="chevron-forward" size={17} color="white"/>
          </Pressable>}
        </>}
        {pending&&split&&!pending.pair&&<Pressable disabled={busy} style={[s.undo,{alignSelf:'center'}]} accessibilityRole="button"
          onPress={()=>{rejectPhoto();setBoth(false);}}>
          <Text style={[s.light,{fontSize:14}]}>Scan separately</Text>
        </Pressable>}
        </ScrollView>
        </View>
      </View>
    );
  }
  const startButton=<Button text={draft?"Start a new scan":"Start scan"} outline={!!draft} press={() => draft?setDiscard('start'):reset('lens')} />;
  return (
    <>
    <View style={[{ flex: 1 },(crop!==null||preview!==null)&&{display:'none'}]}>
      {strip}
      {stage !== 'saved' && (
        <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back"
          style={[s.line,{alignSelf:'flex-start',paddingHorizontal:12}]}>
          <Ionicons name="chevron-back" size={23} color={colors.ink} />
          <Text style={s.text}>Back</Text>
        </Pressable>
        )}
      <FormScrollView ref={scroll} keyboardShouldPersistTaps="handled"
        onLayout={fixedStart?e=>setFormatHeight(e.nativeEvent.layout.height):undefined}
        contentContainerStyle={[s.wrap,fixedStart&&{paddingVertical:compact?4:8,gap:compact?6:10}]}>
        {stage==='choose'&&choosingType?<>

          <HintTarget screen="scan"><Text style={s.title}>What would you like to keep?</Text></HintTarget>
          {(['folded','artwork'] as const).map(kind=>{
            const drawing=kind==='artwork';
            return <Pressable key={kind} accessibilityRole="button" onPress={()=>{
              setFormat(kind);chooseType(false);setBatch(false);setLater(false);
              if(drawing)reset('lens');
            }} style={({pressed})=>[s.tile,{width:'100%',padding:18,gap:9,opacity:pressed?.72:1}]}>
              <Image source={drawing?images.rainbow:birthday.front} contentFit="contain"
                style={{height:Math.min(height*.17,155),width:'90%',transform:[{rotate:drawing?'3deg':'-4deg'}]}}/>
              <Text style={s.brand}>{drawing?'Artwork':'Greeting card'}</Text>
              <Text style={s.small}>{drawing?'Keep a little masterpiece.':'Keep their words and handwriting.'}</Text>
              <Text style={[s.text,{color:accent()}]}>{drawing?'Photograph artwork':'Scan a card'} →</Text>
            </Pressable>;
          })}
        </>:stage === 'choose' ? (
          <>
            <View>
              <Text style={[s.title,compact&&{fontSize:29}]}>Choose a format</Text>
              {(!compact||!!progressText)&&<Text style={[s.sub,compact&&{fontSize:19}]}>{progressText?progressText+' · Choose the next card’s format.':'What are you scanning?'}</Text>}
            </View>
            {!!progressText&&!draft&&<View style={s.line}>
              <Button text="Finish batch" outline press={()=>queued?showDetails(0):abandon()}/>
              <Button text="Scan next" press={()=>reset('lens')}/>
            </View>}
            {draft&&<View style={s.paused}>
              <Text style={s.small} numberOfLines={1}>{draft.title.trim()||formats[draft.format]} · {faces.length} {faces.length===1?'photo':'photos'}</Text>
              <Button text="Resume review" press={()=>{
                setFormat(draft.format);setBatch(reviewBatch.current);setLater(reviewLater.current);go('review');
              }}/>
            </View>}
            <View style={[s.grid,compact&&{gap:6}]}>
              {(Object.keys(formats) as Format[]).filter(f=>f!=='artwork').map((f) => (
                <Pressable
                  key={f}
                  onPress={() => setFormat(f)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: f === format }} aria-checked={f===format}
                  style={[s.tile, fixedStart?{paddingVertical:compact?4:7,gap:compact?2:5}:{ minHeight: fit + 36 }, f === 'invitation'&&s.invitation, f === format && tinted()]}
                >
                  <FormatExample format={f} size={fit}/>
                  <Text style={[s.text,{flexShrink:1}]}>{formats[f]}</Text>
                  {format === f && (
                    <Ionicons name="checkmark-circle" size={23} color={accent()} style={s.tick} />
                  )}
                </Pressable>
              ))}
            </View>
            {format==='invitation'&&<Text style={s.small}>The back is optional. Add one photo for each insert side during review.</Text>}
            {!queued?<><View style={[s.batch,fixedStart&&{paddingVertical:compact?5:8,borderBottomWidth:0}]}>
              <View style={{ flex: 1 }}>
                <Text style={s.text}>Batch mode</Text>
                <Text style={s.small}>Choose a format for each card.</Text>
              </View>
              <Switch
                accessibilityLabel="Batch mode"
                value={batch}
                onValueChange={setBatch}
                trackColor={{ true: accent() }}
              />
            </View>
            {batch&&<View style={[s.batch,{borderTopWidth:0,paddingTop:0},fixedStart&&{paddingBottom:5,borderBottomWidth:0}]}>
              <View style={{flex:1,paddingRight:6}}>
                <Text style={s.text}>Add details at the end</Text>
                <Text style={s.small}>Review the scans now. Organize each card before saving the batch.</Text>
              </View>
              <Switch accessibilityLabel="Add details at the end" value={later} onValueChange={setLater} trackColor={{true:accent()}}/>
            </View>}</>:<Text style={[s.small,{textAlign:'center'}]}>Batch mode · Add details at the end. Queued cards are unsaved until you save the batch.</Text>}
            {!fixedStart&&startButton}
          </>
        ) : stage==='details' ? (
          <View key={current.id} style={{gap:10}}>
            <Text style={s.title} accessibilityLiveRegion="polite">Card {position+1} of {queued}</Text>
            <Text style={[s.small,{textAlign:'center'}]}>{formats[current.format]} · Details are optional</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>
              {current.images.map((image,i)=><Pressable key={i} style={{alignItems:'center',gap:4}}
                accessibilityRole="button" accessibilityLabel={'Preview '+current.faceLabels?.[i]}
                onPress={()=>{Keyboard.dismiss();setPreview(i);}}>
                <CardPhoto photo={image} width={fit*.85} height={fit}/>
                <Text style={s.small}>{current.faceLabels?.[i]}</Text>
              </Pressable>)}
            </ScrollView>
            <Text style={[s.small,{textAlign:'center'}]}>Tap a photo to enlarge it.</Text>
            {!validDate(current.date)&&<Text accessibilityRole="alert" style={[s.small,{color:'#913E46'}]}>Enter a year or a valid date in YYYY-MM-DD format.</Text>}
            {/* Earlier cards in this batch are available for name suggestions
                before the batch is committed to People. */}
            <Organize key={current.id} cards={cards.concat(queue.slice(0,position))} card={current} formRef={listForm} onListSave={remember(current.id)}
              onChange={card=>setQueue(old=>old.map((item,i)=>i===position?card:item))}/>
          </View>
        ) : stage === 'review' ? (
          <>
            <View>
              <Text style={s.title}>{existing?'Edit scans':'Review scans'}</Text>
              <Text style={s.sub} numberOfLines={2}>{existing?existing.title:'Tap a photo to zoom or retake it.'}</Text>
              {existing&&<Text style={[s.small,{textAlign:'center',marginTop:8}]}>
                {faces.some(face=>!photoUri(face.original))?'Retake a sample page to replace it with your own photo.':'Retake any page. Other photos and details stay the same.'}
              </Text>}
            </View>
            <View style={[s.grid, { flexGrow: 0 }]}>
              {faces.map((face, i) => (
                <View key={i} style={s.review}>
                  <Pressable
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={'Preview ' + face.label}
                    style={{ alignItems: 'center', gap: 3 }}
                    onPress={() => {
                      Keyboard.dismiss();
                      setRemoving(null);
                      setPreview(i);
                    }}
                  >
                    <View style={{width:fit*.68,height:fit*.68,justifyContent:'center'}}>
                      <CardPhoto photo={face.edit?.photo??face.original} width={fit*.68} height={fit*.68} turns={face.turns}/>
                    </View>
                    <Text style={s.small}>{i+1} · {face.label}</Text>
                  </Pressable>
                  {existing&&<Pressable disabled={busy} accessibilityRole="button" accessibilityLabel={'Retake '+face.label}
                    style={[s.rotate,tinted()]} onPress={()=>replacePhoto(false,i)}>
                    <Ionicons name="camera-outline" size={18} color={colors.ink}/>
                    <Text style={s.small}>Retake</Text>
                  </Pressable>}
                  {!!photoUri(face.original)&&<View style={s.faceActions}>
                    <Pressable disabled={busy} accessibilityRole="button"
                      accessibilityLabel={(face.edit?'Edit crop ':'Crop ')+face.label}
                      style={s.faceAction} onPress={()=>{Keyboard.dismiss();setRemoving(null);setCrop(i);}}>
                      <Ionicons name="crop-outline" size={16} color={accent()}/>
                      <Text style={s.faceLabel}>{face.edit?'Edit':'Crop'}</Text>
                    </Pressable>
                    <Pressable disabled={busy} accessibilityRole="button"
                      accessibilityLabel={'Rotate '+face.label+' 90 degrees clockwise'} style={s.faceAction}
                      onPress={()=>{Keyboard.dismiss();setRemoving(null);patchFace(i,{turns:(face.turns+1)%4});}}>
                      <Ionicons name="refresh-outline" size={16} color={accent()}/>
                      <Text style={s.faceLabel}>90°</Text>
                    </Pressable>
                  </View>}
                  {(!existing||art)&&face.extra&&<View style={s.pageTools}>
                    {removing===i?<>
                      <Pressable style={s.choice} onPress={()=>setRemoving(null)}><Text style={s.small}>Keep</Text></Pressable>
                      <Pressable style={s.choice} disabled={busy} onPress={()=>reorder(i,0)}><Text style={[s.small,{color:'#974750'}]}>Remove</Text></Pressable>
                    </>:<>
                      <Pressable style={s.choice} accessibilityRole="button" disabled={i<=1||busy}
                        accessibilityLabel={'Move '+face.label+' earlier'} onPress={()=>reorder(i,-1)}>
                        <Ionicons name="arrow-back" size={21} color={i<=1?'#CBB8AB':accent()}/>
                      </Pressable>
                      <Pressable style={s.choice} accessibilityRole="button" disabled={busy}
                        accessibilityLabel={'Remove '+face.label} onPress={()=>setRemoving(i)}>
                        <Ionicons name="trash-outline" size={20} color="#974750"/>
                      </Pressable>
                      <Pressable style={s.choice} accessibilityRole="button" disabled={i>=insertAt-1||busy}
                        accessibilityLabel={'Move '+face.label+' later'} onPress={()=>reorder(i,1)}>
                        <Ionicons name="arrow-forward" size={21} color={i>=insertAt-1?'#CBB8AB':accent()}/>
                      </Pressable>
                    </>}
                  </View>}
                </View>
              ))}
            </View>
            {choosingFold&&canFold?<View style={s.pageActions}>
              <Text style={s.small}>How does the card open?</Text>
              {(['folded','top'] as const).map(fold=>(
                <Pressable key={fold} accessibilityRole="button" disabled={busy} style={s.addPage}
                  onPress={()=>addInside(insideActions(fold,faces)[0],fold)}>
                  <Text style={[s.small,{color:accent()}]}>{fold==='folded'?'Side fold · left and right':'Top fold · top and bottom'}</Text>
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" style={s.addPage} onPress={()=>chooseFold(false)}>
                <Text style={s.small}>Keep current format</Text>
              </Pressable>
            </View>:(!existing||art||!hasBack||canFold||insideOptions.length>0)&&<View style={s.pageActions}>
              {canFold&&<Pressable accessibilityRole="button" disabled={busy} style={s.addPage} onPress={()=>chooseFold(true)}>
                <Ionicons name="add" size={17} color={accent()}/>
                <Text style={[s.small,{color:accent()}]}>Add inside pages</Text>
              </Pressable>}
              {insideOptions.map(action=>(
                <Pressable key={action.title} accessibilityRole="button" accessibilityLabel={action.title}
                  disabled={busy} style={s.addPage} onPress={()=>addInside(action)}>
                  <Ionicons name="add" size={17} color={accent()}/>
                  <Text style={[s.small,{color:accent()}]}>{action.title}</Text>
                </Pressable>
              ))}
              {!art&&!hasBack&&<Pressable accessibilityRole="button" disabled={busy} style={s.addPage} onPress={()=>{
                setIndex(faces.length);setAdding(true);setAddingBack(true);setRetake(false);setRemoving(null);go('lens');
              }}>
                <Ionicons name="add" size={17} color={accent()}/>
                <Text style={[s.small,{color:accent()}]}>Add back</Text>
              </Pressable>}
              {(!existing||art)&&<Pressable accessibilityRole="button" disabled={busy} style={s.addPage} onPress={()=>{
                setIndex(insertAt);setAdding(true);setAddingBack(false);setRetake(false);setRemoving(null);go('lens');
              }}>
                <Ionicons name="add" size={17} color={accent()}/>
                <Text style={[s.small,{color:accent()}]}>{art?'Add another page':'Add page'}</Text>
              </Pressable>}
            </View>}
            {!existing&&<>
            <Text style={[s.small,{textAlign:'center'}]}>{art?'Add a close-up or photograph the back if you like.':'One photo per side. Inserts go before the optional back. Use the arrows to change their order.'}</Text>
            {defer&&<Text style={[s.text,{textAlign:'center'}]}>Add details after you finish scanning this batch.</Text>}
            {!defer&&draft && (
              <View pointerEvents={busy ? 'none' : 'auto'}>
                <Organize cards={cards} card={draft} onChange={setDraft} formRef={listForm} onListSave={remember(draft.id)} />
              </View>
            )}
            </>}
            {!book.cloud&&<Text style={[s.small, { textAlign: 'center' }]}>Preview · Photos disappear on reload.</Text>}
          </>
        ) : (
          <>
            <View style={s.done}>
              <Ionicons name="checkmark-circle-outline" color={accent()} size={54} />
              <Text style={s.title}>{book.cloud?'Added to your collection':'Saved for this session'}</Text>
              {saved && <>
                <Text style={s.sub}>{saved.images.length} {saved.images.length===1?'photo':'photos'}{!book.cloud?' · No cloud upload':''}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={'Open ' + saved.title}
                  onPress={()=>route('viewer',saved)} style={{alignItems:'center'}}>
                  <CardPhoto photo={saved.images[0]} width={width*.79} height={height*.28}/>
                  {(art||!!cardByline(saved))&&<Text numberOfLines={2} style={[s.brand,{textAlign:'center'}]}>{art?byline(saved):cardByline(saved)}</Text>}
                  <Text style={s.sub}>{saved.title}</Text>
                </Pressable>
                <View style={s.line}>
                  <EditDetails card={saved} press={()=>route('details',saved)}/>
                  <Pressable style={s.rotate} accessibilityLabel="Edit scans" accessibilityRole="button" onPress={()=>route('scans',saved)}>
                    <Ionicons name="scan-outline" size={18} color={accent()}/>
                    <Text style={s.small}>Edit scans</Text>
                  </Pressable>
                </View>
              </>}
              {!book.cloud&&<Text style={s.small}>This preview clears on reload.</Text>}
            </View>
            <Button text="Add another" outline press={() => {
              changeId(randomUUID());finished.current=[];snapshot.current=undefined;leaving.current=false;
              chooseType(true);setFormat('folded');setLater(false);setCount(0);reset('choose');
            }} />
            <Button text="Done" press={onClose} />
          </>
        )}
      </FormScrollView>
      {fixedStart&&<View style={s.saveRow}>{startButton}</View>}
      {stage==='details'&&<View style={s.saveRow}>
        <Button text={position?'Previous':'Back to scans'} outline press={back}/>
        <Button text={position+1===queued?'Save batch':'Next card'} press={advance}/>
      </View>}
      {stage === 'review' && (
        <View style={s.saveRow}>
          <Button
            outline
            text={existing?'Cancel':'Retake all'}
            press={() => {
              if(existing){if(!busy)onClose();return;}
              if (!busy) {
                setOriginals(faces);
                setIndex(0);
                setRetake(false);
                go('lens');
              }
            }}
          />
          <Button text={busy ? 'Saving…' : existing?'Save changes':defer?'Add to batch':art?'Save artwork':'Save card'} press={save} />
        </View>
      )}
    </View>
    {preview!==null&&(stage==='details'?<ReviewPhoto title={current.faceLabels?.[preview]??'Page '+(preview+1)}
      turns={0} photo={current.images[preview]} close={()=>setPreview(null)}/>:
      <ReviewPhoto title={faces[preview].label} turns={faces[preview].turns}
      photo={faces[preview].edit?.photo??faces[preview].original} close={()=>setPreview(null)}
      retake={()=>replacePhoto(false)} remove={()=>setDiscard('photo')}/>)}
    {crop!==null&&<Crop artwork={art} original={faces[crop].original} label={faces[crop].label} turns={faces[crop].turns}
      previous={faces[crop].edit} cancel={()=>setCrop(null)} apply={edit=>{patchFace(crop,{edit});setCrop(null);}}/>}
    </>
  );
}
const s = StyleSheet.create({
  pairChoice:{flexDirection:'row',marginHorizontal:12,borderRadius:24,backgroundColor:'#533B32'},
  mode:{flex:1,minHeight:44,borderRadius:24,alignItems:'center',justifyContent:'center'},
  example:{position:'absolute',top:10,left:10,borderRadius:18,backgroundColor:'#30231CEE',paddingHorizontal:12,paddingVertical:6},
  exampleLabel:{fontFamily:fonts.sans,color:'#fff7ed',fontSize:13},
  take:{flex:1,borderRadius:25,minHeight:50,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,backgroundColor:colors.paper},
  gallery:{flex:.84,borderRadius:25,minHeight:50,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,borderColor:'#FFE9DE',borderWidth:1},
  paused:{borderRadius:16,backgroundColor:'#F3E4DA',padding:12,gap:8},
  confirmScroll:{flexGrow:1,paddingHorizontal:24,paddingVertical:12,justifyContent:'center',alignItems:'center',gap:15},
  confirm:{flex:1,paddingHorizontal:24,justifyContent:'center',alignItems:'center',gap:15},
  wrap: {
    width: '100%',
    maxWidth: 510,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    gap: 12,
    flexGrow: 1,
    backgroundColor: colors.paper,
  },
  line: { flexDirection: 'row', minHeight: 46, justifyContent: 'center', gap: 6, alignItems: 'center' },
  back: {
    position: 'absolute',
    left: 0,
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  title: { fontFamily: fonts.serif, fontSize: 35, textAlign: 'center', color: colors.ink },
  brand: { fontFamily: fonts.serif, fontSize: 30, textAlign: 'center', color: colors.ink },
  sub: { fontFamily: fonts.italic, fontSize: 23, textAlign: 'center', color: colors.ink },
  text: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
  small: { fontFamily: fonts.sans, fontSize: 14, color: '#644c43' },
  grid: {
    flexGrow: 1,
    flexWrap: 'wrap',
    flexDirection: 'row',
    alignContent: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  tile: {
    width: '48%',
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: '#F7EAE1',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    paddingVertical: 8,
    gap: 5,
  },
  invitation:{width:'100%',flexDirection:'row',justifyContent:'center',paddingHorizontal:30,minHeight:60,gap:8},
  pageTools:{flexDirection:'row',width:'100%',alignItems:'center'},
  choice:{flex:1,minHeight:44,alignItems:'center',justifyContent:'center'},
  tick: { position: 'absolute', top: 6, right: 6 },
  thumb: { transform: [{ rotate: '-5deg' }], backgroundColor:'#FAD5CD',shadowColor:'#521E0F',shadowOffset:{width:0,height:2},shadowRadius:3,shadowOpacity:.22,elevation:3 },
  frame:{position:'absolute',top:3,left:3,right:3,bottom:3,borderColor:'#BF7464',borderWidth:StyleSheet.hairlineWidth},
  paper: { position: 'absolute', backgroundColor: '#dbbfa9' },
  batch: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderColor: '#d8c6b8',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    alignItems: 'center',
  },
  action: {
    flexGrow: 1,
    maxHeight: 55,
    minHeight: 48,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outline: { borderWidth: 1, backgroundColor: 'transparent' },
  buttonLabel: { fontFamily: fonts.sans, fontSize: 18, color: 'white' },
  lens: { flex: 1, backgroundColor: lensColor, paddingVertical: 8, gap: 8 },
  photo: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  light: { fontFamily: fonts.sans, fontSize: 15, textAlign: 'center', color: '#fff8f2' },
  tip:{fontFamily:fonts.sans,fontSize:13,textAlign:'center',color:'#F4D8C6',paddingHorizontal:13},
  lightTitle: { fontFamily: fonts.serif, fontSize: 29, color: 'white' },
  corner: { position: 'absolute', width: 23, height: 23, borderColor: '#fff' },
  undo:{flexDirection:'row',alignItems:'center',gap:4,minHeight:44,paddingHorizontal:5},
  backPhoto:{borderRadius:28,borderWidth:1,borderColor:'#FFE9DE',minWidth:'40%',minHeight:48,alignItems:'center',justifyContent:'center'},
  rotateControl:{backgroundColor:colors.paper,borderRadius:24,minHeight:44,flexDirection:'row',alignSelf:'center',
    paddingHorizontal:10,alignItems:'center',gap:4},
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingVertical: 4,
  },
  tool: { width: 78,minHeight:44,justifyContent:'center', alignItems: 'center', gap: 3 },
  shutter: { padding: 4, borderRadius: 44, borderColor: 'white', borderWidth: 3 },
  disc: { width: 56, height: 56, borderRadius: 29, backgroundColor: 'white' },
  rotate: {
    minHeight: 40,
    paddingHorizontal: 9,
    borderRadius: 20,
    backgroundColor: '#F7EAE1',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  faceActions:{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',gap:4},
  faceAction:{flexDirection:'row',alignItems:'center',justifyContent:'center',minWidth:48,minHeight:44,
    borderRadius:22,paddingHorizontal:7,gap:3,backgroundColor:'#F7EAE1'},
  faceLabel:{fontFamily:fonts.sans,fontSize:13,color:'#644c43'},
  pageActions:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'center',gap:10},
  addPage:{flexDirection:'row',alignItems:'center',justifyContent:'center',minHeight:44,gap:3,paddingHorizontal:12,
    borderRadius:22,borderWidth:1,borderColor:'#D8C6BC'},
  review: { width: '48%', alignItems: 'center', gap: 6 },
  saveRow: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.paper,
    width: '100%',
    maxWidth: 510,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#e9d8cb',
  },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
});
