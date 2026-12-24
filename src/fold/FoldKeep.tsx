import {useKeyboardTyping} from '../components/KeyboardViewport';
import {openedMemory} from './releasePrompts';
import {HintTarget,HintLayer} from './Hints';
import {collectionTip} from './hintState';
import {holdDemoScan} from './demoScan';
import {sampleAlbums} from './tourMessage';
import {byline,refreshArtists} from './artwork';
import {EdgeBack} from './EdgeBack';
import {CardPhoto,fittedPhoto} from './CardPhoto';
import {DraftProvider,DraftShelf,CloudLibrary} from './Drafts';
import {accent as color, useAccountPreferences} from './preferences';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image, type ImageSource } from 'expo-image';
import { useFonts } from 'expo-font';
import Svg,{Defs,LinearGradient,Rect,Stop} from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Card, colors, fontFiles, fonts, images, sampleCards } from './shared';
import {PlannerProvider, SendingLink, Sending} from './Sending';
import Scanner from './Scanner';
import Sections from './Sections';
import Viewer from './Viewer';
import EditDetails from './EditDetails';
import { AlbumNames, memberships } from './Organize';
import {PersonPhotoProvider} from './PersonPhotos';
import {CoverProvider} from './Covers';
import {cardByline,outstanding,thankRecord,type ThankRecord} from './senders';

import {canPreviewCollection,useAdminTools,testRoute} from './AdminTools';

type Route = { name: string; data?: (Card & {reminderId?:string}) | string };
type Navigate = (name: string, data?: Card | string, gallery?:Card[]) => void;

function Welcome({size,route}:{size:number;route:Navigate}) {
  const accent=color();
  const canDemo=canPreviewCollection(useAdminTools(),Platform.OS);
  return <>
    <View style={[s.row,{height:size*.44,borderRadius:18,overflow:'hidden',backgroundColor:'#A54951'}]}>
      <Image source={images.icon} style={{position:'absolute',right:0,height:'100%',aspectRatio:1}}/>
      <Svg width="65%" height="100%" style={{position:'absolute',left:0}}>
        <Defs><LinearGradient id="tint" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor="#833841"/><Stop offset="79%" stopColor="#A54A52"/>
          <Stop offset="100%" stopColor="#A54A52" stopOpacity={0}/>
        </LinearGradient></Defs>
        <Rect width="100%" height="100%" fill="url(#tint)"/>
      </Svg>
      <Text style={{fontFamily:fonts.italic,color:'#FFF6E7',fontSize:size*.067,lineHeight:size*.077,paddingLeft:'6%'}}>A lifetime of{'\n'}memories, always{'\n'}with you.</Text>
    </View>
    <View style={{gap:6}}>
      <Text style={[s.heading,{fontSize:size*.084}]}>Welcome to Fold &amp; Keep</Text>
      <Text style={[s.label,{fontSize:Math.max(15,size*.04),lineHeight:23,color:'#674d44'}]}>Photograph a card you love or a drawing you want to keep. Revisit it whenever you like.</Text>
    </View>
    <View style={{gap:10}}>
      <HintTarget screen="home" direct><Pressable style={[s.cta,{backgroundColor:accent}]} accessibilityLabel="Save your first memory" accessibilityRole="button" onPress={()=>route('scan')}>
        <Ionicons name="scan-outline" size={22} color="white"/><Text style={[s.label,{fontSize:16,color:'white'}]}>Save your first memory</Text>
      </Pressable></HintTarget>
      <Pressable style={[s.cta,{borderWidth:1,borderColor:accent}]} accessibilityLabel="Browse albums" accessibilityRole="button" onPress={()=>route('albums')}>
        <Ionicons name="albums-outline" size={21} color={accent}/><Text style={[s.label,{fontSize:16,color:accent}]}>Browse albums</Text>
      </Pressable>
      {canDemo&&<Pressable style={[s.cta,{minHeight:42}]} accessibilityLabel="View demo collection" accessibilityRole="button" onPress={()=>route('demo')}>
        <Text style={[s.label,{fontSize:14,color:accent}]}>View demo collection</Text><Ionicons name="chevron-forward" size={15} color={accent}/>
      </Pressable>}
    </View>
  </>;
}

function Masthead({search,settings,close}:{search?:()=>void;settings:()=>void;close:boolean}){
  const {width,height}=useWindowDimensions();
  const compact=height<660||height<width;
  return <View style={[s.row,s.header,{height:compact?44:56}]}>
    <Image source={images.mark} contentFit="contain" style={{width:compact?34:42,height:compact?40:50}}/>
    <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}
      style={[s.wordmark,{fontSize:Math.min(compact?29:36,width*.084)}]}>
      Fold <Text style={s.amp}>&amp;</Text> Keep
    </Text>
    {search&&<Pressable accessibilityRole="button" accessibilityLabel="Search memories" style={s.tool} onPress={search}>
      <Ionicons name="search-outline" size={23} color={colors.ink}/>
    </Pressable>}
    <Pressable accessibilityRole="button" accessibilityLabel={close?'Close settings':'Settings'} style={s.tool} onPress={settings}>
      <Ionicons name={close?'close':'settings-outline'} size={24} color={colors.ink}/>
    </Pressable>
  </View>;
}

function Home({ cards, route, shelf }: { cards: Card[]; route: Navigate; shelf?:React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  const size = Math.min(width, 480);
  const demo = cards.some(c=>c.sampleGroup);
  const featured = (demo&&cards.find(c=>c.format==='folded'))||cards[0];
  const recent = cards.filter(c=>c!==featured).slice(0,3);
  const featuredByline=featured&&(featured.format==='artwork'?byline(featured):cardByline(featured));
  const pending = cards.reduce((sum,c)=>sum+outstanding(c),0);
  const heroHeight = Math.min(size * 0.47, Math.max(height * 0.235, size * 0.39));
  const gap = demo ? 8 : Math.min(16, Math.max(8, height * .015));
  const [hour, setHour] = useState(()=>new Date().getHours());
  useEffect(()=>{
    const refresh = () => setHour(new Date().getHours());
    const timer = setInterval(refresh, 15000);
    const subscription = AppState.addEventListener('change', refresh);
    return ()=>{clearInterval(timer);subscription.remove();};
  },[]);
  const greeting = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[s.home, { gap }]}>
      {!featured?<>{shelf}<Welcome size={size} route={route}/></>:<>
      <View>
        <Text adjustsFontSizeToFit numberOfLines={1} style={[s.heading, {fontSize:size*.08}]}>Good {greeting}{demo?', Justine':''}.</Text>
        <Text style={[s.byline, {fontSize:size*.046}]}>Welcome back to your little collection of love.</Text>
      </View>
      {shelf}
      <View style={[s.featured, {minHeight:heroHeight}]}>
          <Image source={images.linen} style={[StyleSheet.absoluteFill, { borderRadius:18, opacity:0.36 }]} />
          <Pressable style={s.preview} accessibilityRole="button" accessibilityLabel={'Open memory, ' + featured.title} onPress={() => route('viewer', featured)}>
            <View style={[s.paper,{...fittedPhoto(featured.images[0],Math.min(size*.40,heroHeight*.95),heroHeight*.91),transform:[{rotate:'-8deg'}]}]}>
              <Image source={featured.images[0] as ImageSource} cachePolicy="none" contentFit="contain" style={s.fill} />
            </View>
          </Pressable>
          <View style={s.caption}>
            <Pressable accessibilityRole="button" onPress={() => route('viewer', featured)}>
            <Text adjustsFontSizeToFit numberOfLines={2} minimumFontScale={.76} style={[s.heading, {fontSize:size*.067}]}>{featuredByline||featured.title}</Text>
            {!!featuredByline&&<Text numberOfLines={2} style={[s.byline,{fontSize:size*.05}]}>{featured.title}</Text>}
            <View style={[s.open,{marginTop:heroHeight*.05}]}>
              <Text style={[s.label,{fontSize:size*.041}]}>{featured.format==='artwork'?'View artwork':'Open card'}</Text>
              <Ionicons name="arrow-up-outline" size={18} color={colors.ink} style={{transform:[{rotate:'45deg'}]}} />
            </View>
            </Pressable>
            <EditDetails card={featured} press={()=>route('details',featured)} />
          </View>
        </View>
      {!!recent.length&&<View>
        <Text style={[s.heading,{fontSize:size*.062,marginBottom:7}]}>Recently added</Text>
        <View style={[s.row,{gap:size*.026,alignItems:'flex-end'}]}>
          {recent.map(c => <View key={c.id} style={{width:'31%'}}>
          <Pressable style={[s.paper,{width:'100%'}]} accessibilityRole="button" accessibilityLabel={c.title} onPress={()=>route('viewer',c)}>
            <CardPhoto photo={c.images[0]}/>
          </Pressable>
          <EditDetails card={c} compact={size<400} press={()=>route('details',c)} />
          </View>)}
        </View>
      </View>}
      <Pressable style={s.todo} accessibilityRole="button" onPress={()=>route('thanks')}>
        <Ionicons name="mail-outline" size={23} color={color()} />
        <Text style={[s.label,{flex:1,fontSize:Math.min(16,Math.max(14,size*.04))}]}>{pending ? pending+' thank-you note'+(pending===1?'':'s')+' to send' : 'Thank-you notes'}</Text>
        <Ionicons name="chevron-forward" size={16} color={color()} />
      </Pressable>
      </>}
      <SendingLink open={()=>route('sending')}/>
    </ScrollView>
  );
}

const tabs = [
  ['home', 'Home', 'home-outline'], ['cards', 'Memories', 'copy-outline'],
  ['scan','Add a memory','add'], ['albums', 'Albums', 'albums-outline'],
  ['people','People','people-outline'],
] as const;

function Tabs({ current, route, demo }: { current: string; route: Navigate; demo:boolean }) {
  const accent = color();
  return <View style={s.tabs}>{tabs.map(([name, label, icon]) => {
    const chosen = name === current;
    const tint = chosen ? accent : '#71615B';
    const tab=<Pressable key={name} accessibilityRole="tab" accessibilityState={{selected:chosen}}
      accessibilityLabel={label} onPress={()=>route(name)} style={s.tab}>
      {name === 'scan' ? <View style={[s.add,{backgroundColor:accent}]}>
        <Ionicons name={icon} color="white" size={35} />
      </View> : <>
        <Ionicons name={chosen && name==='home' ? 'home' : icon} color={tint} size={24} />
        <Text style={[s.label,{fontSize:12,color:tint}]}>{label}</Text>
      </>}
    </Pressable>;
    return demo&&name==='scan'&&current==='home'
      ? <HintTarget key={name} screen="demoAdd" style={{flex:1}}>{tab}</HintTarget>
      : tab;
  })}</View>;
}

export default function FoldKeep({ start = "home",scope, session, sample }: { start?: "home"|"albums"|"settings"|"sending"; scope?:string; session?:string; sample?:"home"|"albums"|"cards"|"people" }) {
  const [loaded,error] = useFonts({...fontFiles,...Ionicons.font});
  return <View style={s.safe}>
    {!loaded && !error ? <ActivityIndicator color={color()} style={{flex:1}} /> : sample ? <Collection demoTab={sample} exit={()=>router.canGoBack()?router.back():router.replace('/(auth)/sign-in')}/> :
      <Collection key={scope} scope={scope} session={session} start={start}/>}
  </View>;
}

// Keep personal state and providers mounted while exploring a separate demo.
// Signed-out samples scan locally. Admin previews return to the signed-in scanner.
function Collection({start="home",scope="preview",session,demoTab,exit}:{scope?:string;session?:string;start?:string;demoTab?:string;exit?:(scan:boolean)=>void}) {
  const admin=useAdminTools();
  const canDemo=canPreviewCollection(admin,Platform.OS);
  const guest=!!demoTab&&!admin;
  const [demoChoice]=useState(()=>guest?sampleAlbums():undefined);
  const [replays,setReplays]=useState(0);
  const [preview,setPreview]=useState('');
  useAccountPreferences(!demoTab&&!preview?scope:undefined);
  const [scanBackground,setScanBackground]=useState('');
  const [draftId,setDraftId]=useState<string>();
  const [toast,setToast]=useState('');
  useEffect(()=>{
    if(!toast)return;
    const timer=setTimeout(()=>setToast(''),2800);
    return ()=>clearTimeout(timer);
  },[toast]);
  const [thankEdits,editThanks]=useState(new Map<string,ThankRecord>());
  const [cards, setCards] = useState<Card[]>(()=>demoTab?sampleCards():[]);
  const [albums,setAlbums] = useState<string[]>(()=>[...new Set(cards.flatMap(memberships))]);
  const [screen,setScreen] = useState<Route>({name:demoTab||(start==='settings'?'home':start)});
  // Keep the entire originating page mounted. Settings has its own back stack
  // so leaving it cannot discard a scan, reset a form or change viewer pages.
  const [panel,setPanel]=useState(start==='settings'?'settings':'');
  const panelRoute:Navigate=next=>{
    Keyboard.dismiss();
    setPanel(next==='settings'||(admin&&(next==='welcome'||next==='membership'))?next:'');
  };
  const [galleryIds,showGallery]=useState<string[]>();
  const [viewing,setViewing] = useState<Card | null>(null);
  const [scanId,setScanId] = useState<string|null>(null);
  const scanCard=cards.find(c=>c.id===scanId);
  const [editing,setEditing] = useState<Card | null>(null);
  const [returnViewer,setReturnViewer] = useState(false);
  const { name, data } = screen;
  useEffect(()=>{
    if(!admin){
      setPreview('');
      if(testRoute(panel))setPanel('settings');
    }
  },[admin,panel]);
  const latestView=cards.find(c=>c.id===viewing?.id);
  const viewedCard=viewing&&editing?{...viewing,format:latestView?.format??viewing.format,faceLabels:latestView?.faceLabels??viewing.faceLabels,images:latestView?.images??viewing.images}:latestView??viewing;
  const closeEditor = () => {
    setEditing(null);
    setReturnViewer(false);
  };
  const route: Navigate = (next, args, gallery) => {
    if(!admin&&testRoute(next))return;
    if(next==='settings'){panelRoute(next);return;}
    if(next!=='home')setToast('');
    if(next==='demo'){if(canDemo)setPreview(name);return;}
    if(next==='scan'){
      if(exit&&!guest){exit(true);return;}
      // Both the album action and the central + enter the same scanner.
      // Keep the origin independent of any later membership edits.
      const album = name==='albums' && typeof data==='string' ? data : undefined;
      setDraftId(undefined);
      setScreen({name:'scan',data:album});
      return;
    }
    if (next==='scans'&&typeof args==='object') {
      setScanId(args.id);
    } else if (next==='viewer' && typeof args==='object') {
      if(!demoTab)openedMemory();
      setReturnViewer(false);
      showGallery(gallery?.filter(c=>c.format==='artwork').map(c=>c.id));
      setViewing(args);
    } else if (next==='details' && typeof args==='object' && name!=='draft') {
      setEditing(args);
    } else if (next==='back') {
      if(editing) closeEditor();
      else setScreen({name:'cards'});
    } else {
      closeEditor();
      setViewing(null);
      setScreen({name:next,data:args});
    }
  };
  const update = (c: Card) => {
    const previous=cards.find(card=>card.id===c.id);
    if(!demoTab&&previous){
      const record=thankRecord(c);
      if(JSON.stringify(record)!==JSON.stringify(thankRecord(previous)))editThanks(old=>new Map(old).set(c.id,record));
    }
    // Sample albums are derived from their contents. Drop the example's empty
    // placeholder when its last drawing moves, keeping user-created albums.
    setAlbums(old=>{
      const template=previous?.sampleGroup;
      const keep=demoTab&&template&&!cards.some(other=>other.id!==c.id&&memberships(other).includes(template))
        ?old.filter(id=>id!==template):old;
      return [...new Set([...keep,...memberships(c)])];
    });
    setCards(old => old.some(item=>item.id===c.id)
      ? old.map(item => item.id === c.id ? c : item)
      : [c,...old]);
  };
  const onDeleted=demoTab?undefined:(id:string)=>{
    setCards(old=>old.filter(c=>c.id!==id));
    editThanks(old=>{
      if(!old.has(id))return old;
      const next=new Map(old);
      next.delete(id);
      return next;
    });
    closeEditor();
    setViewing(null);
    showGallery(undefined);
    setScanId(null);
    // A saved scan and a note editor hold their own snapshot. Retire that
    // screen so Back cannot reopen the deleted memory or write it back.
    if(name==='scan'||name==='details'||name==='draft'||name==='thanksDraft'){
      setDraftId(undefined);
      setScreen({name:name==='scan'?'home':name==='details'?'cards':'thanks'});
    }
  };
  const showViewer=!!viewedCard&&!returnViewer;
  const showEditor=!!editing&&!showViewer&&!scanCard;
  const showBase=!showViewer&&!editing&&!scanCard;
  const typing=useKeyboardTyping();
  const banner=!typing&&!!exit&&showBase&&name!=='scan';
  const exitLabel=guest?'Exit demo to create your account':'Exit demo';
  const hintScreen=scanCard?'':collectionTip(showViewer?'viewer':showEditor?'details':name,!!demoTab);
  const active = name==='people'||name==='cards'||name==='albums'?name:'home';
  return <DraftProvider scope={demoTab?'preview':scope}><PersonPhotoProvider demo={!!demoTab}><PlannerProvider scope={scope} session={session} demo={!!demoTab} cards={cards}
      onThankSent={update} openThank={(card,reminderId)=>{
        setPreview('');setViewing(null);closeEditor();
        setScreen({name:'thanksDraft',data:{...card,reminderId}});
      }} canOpen={!panel&&!editing&&!viewing&&!scanCard&&!preview&&name!=='scan'&&name!=='details'&&name!=='draft'&&name!=='thanksDraft'}><CoverProvider demoChoice={demoChoice} renamed={(id,name)=>setCards(old=>old.map(card=>
        card.format==='artwork'?refreshArtists(card,key=>key===id?name:undefined):!card.sent&&card.recipientChildId===id?{...card,recipient:name}:card))} add={name=>setAlbums(old=>old.includes(name)?old:[...old,name])}>
      <CloudLibrary session={session} setCards={setCards} thankEdits={thankEdits}/>
      <AlbumNames.Provider value={albums}>
      {canDemo&&preview?<Collection demoTab={preview} exit={scan=>{setPreview('');if(scan)setScreen({name:'scan'});}}/>:<>
      <HintLayer replays={replays} scope={demoTab?'demo':scope} startScan={()=>route('scan')}
        screen={panel||hintScreen}>
      <SafeAreaView style={[s.safe,!!scanBackground&&!panel&&{backgroundColor:scanBackground}]}>
      <Masthead close={panel==='settings'} settings={()=>panelRoute(panel==='settings'?'home':'settings')}
        search={!panel&&showBase&&name==='home'&&cards.length?()=>route('cards','search'):undefined}/>
      <View style={s.safe}>
      <View style={[s.safe,!!scanBackground&&{backgroundColor:scanBackground}]} pointerEvents={panel?'none':'auto'}
        importantForAccessibility={panel?'no-hide-descendants':'auto'} accessibilityElementsHidden={!!panel}>
      {banner&&<View style={s.banner}>
        <Text style={[s.label,s.bannerLabel]}>Sample collection</Text>
        {name==='home'&&<Pressable accessibilityRole="button" onPress={()=>setReplays(n=>n+1)} style={s.bannerAction}>
          <Text style={s.bannerText}>Replay tips</Text>
        </Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel={exitLabel}
          onPress={()=>exit(false)} style={[s.bannerAction,guest&&Platform.OS==='android'&&s.bannerExit]}>
          <Text style={s.bannerText}>{Platform.OS==='android'?exitLabel:'Exit demo'}</Text>
        </Pressable>
      </View>}
      <EdgeBack enabled={!panel&&showBase&&(name!=='home'||!!exit)}
        back={()=>name==='home'?exit?.(false):route('home')}
        style={[s.container,name==='scan'&&{maxWidth:960},!showBase&&{display:'none'}]}>
        <View style={{flex:1}}>
          {name==='home' ? <Home cards={cards} route={route} shelf={(!demoTab||guest)&&<DraftShelf guest={guest}
            resume={(id,album)=>{setDraftId(id);setScreen({name:'scan',data:album});}}/>}/> :
            name==='sending' ? <Sending cards={cards} back={()=>route('home')}/> :
            name==='scan' ? <Scanner setBackground={setScanBackground} resumeId={draftId} guestSave={guest&&exit?(scan,draft,items)=>{
                holdDemoScan(scan,draft,items);
                exit(true);
              }:undefined} saveExit={cloud=>{
                route('home');
                setToast(guest?'Draft saved on this device':cloud?'Scan progress saved':'Scan progress saved for this session only');
              }} cards={cards} route={route} initialAlbum={typeof data==='string'&&data!=='Other'?data:undefined}
              suspended={!!panel||!!viewing||!!editing||!!scanCard} onClose={()=>typeof data==='string'?route('albums',data):route('home')} onSave={update} /> :
              <Sections key={name+':'+(typeof data==='string'?data:data?.id??'')} name={name} data={data} cards={cards} route={route} update={update} onDeleted={onDeleted} />}
        </View>
        {!!toast&&name==='home'&&<View pointerEvents="none" style={{position:'absolute',bottom:86,alignSelf:'center',backgroundColor:'#432F27',borderRadius:24,maxWidth:'92%',paddingHorizontal:20,paddingVertical:12}}>
          <Text accessibilityLiveRegion="polite" style={[s.label,{color:'white',textAlign:'center'}]}>{toast}</Text>
        </View>}
        {!typing&&name!=='scan' && <Tabs current={active} route={route} demo={!!demoTab}/>}
      </EdgeBack>
      {editing && <EdgeBack enabled={!panel&&showEditor} style={[s.container,!showEditor&&{display:'none'}]}>
        <Sections name="details" data={editing} cards={cards} route={route} update={update} onDeleted={onDeleted} />
      </EdgeBack>}
      {showViewer && <Viewer key={viewedCard.id+':'+viewedCard.images.length} card={viewedCard}
        gallery={!editing&&name!=='details'&&viewedCard.format==='artwork'?
          (galleryIds?.map(id=>cards.find(c=>c.id===id)).filter((c):c is Card=>!!c)??cards.filter(c=>c.format==='artwork')):undefined}
        changeArtwork={setViewing}
        suspended={!!scanCard||!!panel}
        onScans={()=>setScanId(viewedCard.id)}
        onEdit={()=>{
          if(editing || name==='details'){setViewing(null);return;}
          setEditing(viewedCard);
          setReturnViewer(true);
        }}
        onClose={()=>setViewing(null)} />}
      {scanCard&&<EdgeBack enabled={!panel} style={[s.container,{maxWidth:960}]}>
        <Scanner suspended={!!panel} setBackground={setScanBackground} cards={cards} route={route} existing={scanCard} onClose={()=>setScanId(null)} onSave={update}/>
      </EdgeBack>}
      </View>
      {!!panel&&<View accessibilityViewIsModal style={[StyleSheet.absoluteFill,s.panel]}>
        <EdgeBack style={s.container} back={()=>panelRoute('home')}>
          <Sections name={panel} cards={cards} route={panelRoute} update={update}/>
        </EdgeBack>
      </View>}
      </View>
      </SafeAreaView>
      </HintLayer>
      </>}
      </AlbumNames.Provider></CoverProvider></PlannerProvider></PersonPhotoProvider></DraftProvider>;
}

const s=StyleSheet.create({
  cta:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,minHeight:50,borderRadius:26},
  safe:{flex:1,backgroundColor:colors.paper},
  container:{flex:1,width:'100%',maxWidth:480,alignSelf:'center'},
  panel:{backgroundColor:colors.paper,zIndex:10},
  header:{backgroundColor:colors.paper,width:'100%',maxWidth:480,alignSelf:'center',paddingLeft:14,paddingRight:8,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#e7d8ca'},
  home:{flexGrow:1,paddingHorizontal:'5%',paddingVertical:10},
  banner:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'center',columnGap:Platform.OS==='android'?8:12,paddingHorizontal:Platform.OS==='android'?6:0,backgroundColor:'#F3E0D9'},
  bannerLabel:Platform.OS==='android'?{fontSize:16,textAlign:'center',maxWidth:'100%',paddingVertical:5}:{fontSize:12},
  bannerAction:{minHeight:Platform.OS==='android'?40:36,justifyContent:'center',paddingHorizontal:4,maxWidth:'100%'},
  bannerExit:{width:'100%',paddingVertical:4},
  bannerText:{fontFamily:fonts.sans,fontSize:Platform.OS==='android'?16:12,textAlign:'center',textDecorationLine:'underline',color:colors.ink},
  row:{flexDirection:'row',alignItems:'center'},
  tool:{width:44,height:44,justifyContent:'center',alignItems:'center'},
  wordmark:{fontFamily:fonts.serif,color:colors.ink,letterSpacing:-1,flex:1,marginLeft:8},
  amp:{fontFamily:fonts.italic,color:colors.pink},
  heading:{fontFamily:fonts.serif,color:colors.ink,letterSpacing:-.9},
  byline:{fontFamily:fonts.italic,color:colors.ink,marginTop:3},
  label:{fontFamily:fonts.sans,color:colors.ink},
  featured:{borderRadius:18,backgroundColor:'#F5E0D8',flexDirection:'row',alignItems:'center'},
  preview:{width:'51%',alignItems:'center',justifyContent:'center'},
  paper:{elevation:5,shadowColor:'#4b2d1f',shadowOffset:{width:0,height:4},shadowOpacity:.23,shadowRadius:5,borderRadius:4},
  fill:{width:'100%',height:'100%',borderRadius:4},
  caption:{flex:1,paddingLeft:'4%',paddingRight:'3%',borderLeftColor:'#b99c94',borderLeftWidth:StyleSheet.hairlineWidth},
  open:{flexDirection:'row',gap:4,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:colors.ink,alignItems:'center',alignSelf:'flex-start',paddingBottom:2},
  todo:{flexDirection:'row',alignItems:'center',gap:10,borderWidth:StyleSheet.hairlineWidth,borderColor:'#dbcbbc',borderRadius:14,backgroundColor:'#FBF4EB',paddingHorizontal:12,minHeight:46},
  tabs:{flexDirection:'row',alignItems:'center',borderTopColor:'#d9c6ba',borderTopWidth:StyleSheet.hairlineWidth,paddingVertical:8,paddingHorizontal:6},
  tab:{flex:1,gap:4,alignItems:'center',justifyContent:'center',minHeight:50},
  add:{width:52,height:52,borderRadius:26,alignItems:'center',justifyContent:'center',elevation:4},
});
