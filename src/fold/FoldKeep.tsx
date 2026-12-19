import {CardPhoto,fittedPhoto} from './CardPhoto';
import {DraftProvider,DraftShelf,CloudLibrary} from './Drafts';
import {accent as color, usePreferences} from './preferences';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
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
import {person,outstanding,thankRecord,type ThankRecord} from './senders';

import {useAdminTools,testRoute} from './AdminTools';

type Route = { name: string; data?: Card | string };
type Navigate = (name: string, data?: Card | string) => void;

function Welcome({size,route}:{size:number;route:Navigate}) {
  const accent=color();
  const admin=useAdminTools();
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
      <Text style={{fontFamily:fonts.italic,color:'#FFF6E7',fontSize:size*.067,lineHeight:size*.077,paddingLeft:'6%'}}>A lifetime of{'\n'}cards, always{'\n'}with you.</Text>
    </View>
    <View style={{gap:6}}>
      <Text style={[s.heading,{fontSize:size*.084}]}>Welcome to Fold &amp; Keep</Text>
      <Text style={[s.label,{fontSize:Math.max(15,size*.04),lineHeight:23,color:'#674d44'}]}>Start with a card you love. Photograph each side, then open it again whenever you like.</Text>
    </View>
    <View style={{gap:10}}>
      <Pressable style={[s.cta,{backgroundColor:accent}]} accessibilityLabel="Scan your first card" accessibilityRole="button" onPress={()=>route('scan')}>
        <Ionicons name="scan-outline" size={22} color="white"/><Text style={[s.label,{fontSize:16,color:'white'}]}>Scan your first card</Text>
      </Pressable>
      <Pressable style={[s.cta,{borderWidth:1,borderColor:accent}]} accessibilityLabel="Browse albums" accessibilityRole="button" onPress={()=>route('albums')}>
        <Ionicons name="albums-outline" size={21} color={accent}/><Text style={[s.label,{fontSize:16,color:accent}]}>Browse albums</Text>
      </Pressable>
      {admin&&<Pressable style={[s.cta,{minHeight:42}]} accessibilityLabel="View demo collection" accessibilityRole="button" onPress={()=>route('demo')}>
        <Text style={[s.label,{fontSize:14,color:accent}]}>View demo collection</Text><Ionicons name="chevron-forward" size={15} color={accent}/>
      </Pressable>}
    </View>
  </>;
}

function Home({ cards, route, shelf }: { cards: Card[]; route: Navigate; shelf?:React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  const size = Math.min(width, 480);
  const demo = cards.some(c=>c.sampleGroup);
  const recent = demo ? cards.filter(c=>['2','3','4'].includes(c.id)) : cards.slice(1,4);
  const featured = cards[0];
  const pending = cards.reduce((sum,c)=>sum+outstanding(c),0);
  const heroHeight = Math.min(size * 0.51, Math.max(height * 0.27, size * 0.4));
  const gap = Math.min(20, Math.max(12, height * .018));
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
      <View style={s.row}>
        <Image source={images.mark} style={{width: size*.142, aspectRatio: .9}} />
        <Text style={[s.wordmark, {fontSize: size*.092}]}>Fold<Text style={s.amp}>&amp;</Text>Keep</Text>
        {!!featured&&<Pressable accessibilityRole="button" accessibilityLabel="Search cards" style={s.tool} onPress={() => route('cards', 'search')}>
          <Ionicons name="search-outline" size={24} color={colors.ink} />
        </Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Settings" style={s.tool} onPress={() => route('settings')}>
          <Ionicons name="settings-outline" size={23} color={colors.ink} />
        </Pressable>
      </View>
      {shelf}
      {!featured?<Welcome size={size} route={route}/>:<>
      <View>
        <Text adjustsFontSizeToFit numberOfLines={1} style={[s.heading, {fontSize:size*.085}]}>Good {greeting}{demo?', Justine':''}.</Text>
        <Text style={[s.byline, {fontSize:size*.0495}]}>Welcome back to your little collection of love.</Text>
      </View>
      <View style={[s.featured, {minHeight:heroHeight}]}>
          <Image source={images.linen} style={[StyleSheet.absoluteFill, { borderRadius:18, opacity:0.36 }]} />
          <Pressable style={s.preview} accessibilityRole="button" accessibilityLabel={'Open card, ' + featured.title} onPress={() => route('viewer', featured)}>
            <View style={[s.paper,{...fittedPhoto(featured.images[0],Math.min(size*.40,heroHeight*.95),heroHeight*.91),transform:[{rotate:'-8deg'}]}]}>
              <Image source={featured.images[0] as ImageSource} cachePolicy="none" contentFit="contain" style={s.fill} />
            </View>
          </Pressable>
          <View style={s.caption}>
            <Pressable accessibilityRole="button" onPress={() => route('viewer', featured)}>
            <Text adjustsFontSizeToFit numberOfLines={2} minimumFontScale={.76} style={[s.heading, {fontSize:size*.067}]}>{featured.sent?'To':'From'} {person(featured)}</Text>
            <Text numberOfLines={2} style={[s.byline,{fontSize:size*.05}]}>{featured.title}</Text>
            <View style={[s.open,{marginTop:heroHeight*.05}]}>
              <Text style={[s.label,{fontSize:size*.041}]}>Open card</Text>
              <Ionicons name="arrow-up-outline" size={18} color={colors.ink} style={{transform:[{rotate:'45deg'}]}} />
            </View>
            </Pressable>
            <EditDetails card={featured} press={()=>route('details',featured)} />
          </View>
        </View>
      {!!recent.length&&<View>
        <Text style={[s.heading,{fontSize:size*.066,marginBottom:10}]}>Recently added</Text>
        <View style={[s.row,{gap:size*.026,alignItems:'flex-end'}]}>
          {recent.map(c => <View key={c.id} style={{width:'31%'}}>
          <Pressable style={[s.paper,{width:'100%'}]} accessibilityRole="button" accessibilityLabel={c.title} onPress={()=>route('viewer',c)}>
            <CardPhoto photo={c.images[0]}/>
          </Pressable>
          <EditDetails card={c} compact={size<400} press={()=>route('details',c)} />
          </View>)}
        </View>
      </View>}
      </>}
      <SendingLink open={()=>route('sending')}/>
      {!!featured&&<Pressable style={s.todo} accessibilityRole="button" onPress={()=>route('thanks')}>
        <Ionicons name="mail-outline" size={30} color={color()} />
        <Text style={[s.label,{flex:1,fontSize:size*.041}]}>{pending ? pending+' thank-you note'+(pending===1?'':'s')+' to send' : 'Thank-you notes'}</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.ink} />
      </Pressable>}
    </ScrollView>
  );
}

const tabs = [
  ['home', 'Home', 'home-outline'], ['cards', 'Cards', 'copy-outline'],
  ['scan','Scan a card','add'], ['albums', 'Albums', 'albums-outline'],
  ['people','People','people-outline'],
] as const;

function Tabs({ current, route }: { current: string; route: Navigate }) {
  const accent = color();
  return <View style={s.tabs}>{tabs.map(([name, label, icon]) => {
    const chosen = name === current;
    const tint = chosen ? accent : '#71615B';
    return <Pressable key={name} accessibilityRole="tab" accessibilityState={{selected:chosen}}
      accessibilityLabel={label} onPress={()=>route(name)} style={s.tab}>
      {name === 'scan' ? <View style={[s.add,{backgroundColor:accent}]}>
        <Ionicons name={icon} color="white" size={35} />
      </View> : <>
        <Ionicons name={chosen && name==='home' ? 'home' : icon} color={tint} size={24} />
        <Text style={[s.label,{fontSize:12,color:tint}]}>{label}</Text>
      </>}
    </Pressable>
  })}</View>;
}

export default function FoldKeep({ signedIn = false,scope }: { signedIn?: boolean; scope?:string }) {
  usePreferences();
  const [loaded,error] = useFonts({...fontFiles,...Ionicons.font});
  return <SafeAreaView style={s.safe}>
    {!loaded && !error ? <ActivityIndicator color={color()} style={{flex:1}} /> : <Collection key={scope} scope={scope} signedIn={signedIn}/>}
  </SafeAreaView>;
}

// Keep personal state and providers mounted while exploring a separate demo.
// A scan from the demo always starts in the personal collection.
function Collection({signedIn=false,scope="preview",demoTab,exit}:{scope?:string;signedIn?:boolean;demoTab?:string;exit?:(scan:boolean)=>void}) {
  const admin=useAdminTools();
  const [preview,setPreview]=useState('');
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
  const [screen,setScreen] = useState<Route>({name:demoTab||'home'});
  const [viewing,setViewing] = useState<Card | null>(null);
  const [scanId,setScanId] = useState<string|null>(null);
  const scanCard=cards.find(c=>c.id===scanId);
  const [editing,setEditing] = useState<Card | null>(null);
  const [returnViewer,setReturnViewer] = useState(false);
  const { name, data } = screen;
  useEffect(()=>{
    if(!admin){
      setPreview('');
      if(testRoute(name))setScreen({name:'settings'});
    }
  },[admin,name]);
  const latestView=cards.find(c=>c.id===viewing?.id);
  const viewedCard=viewing&&editing?{...viewing,faceLabels:latestView?.faceLabels??viewing.faceLabels,images:latestView?.images??viewing.images}:latestView??viewing;
  const closeEditor = () => {
    setEditing(null);
    setReturnViewer(false);
  };
  const route: Navigate = (next, args) => {
    if(!admin&&testRoute(next))return;
    if(next!=='home')setToast('');
    if(next==='demo'){setPreview(name);return;}
    if(next==='scan'){
      if(exit){exit(true);return;}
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
      setReturnViewer(false);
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
    if(!demoTab&&previous&&(previous.thank||c.thank||previous.individualNotes||previous.draft)){
      const record=thankRecord(c);
      if(JSON.stringify(record)!==JSON.stringify(thankRecord(previous)))editThanks(old=>new Map(old).set(c.id,record));
    }
    setAlbums(old=>[...new Set([...old,...memberships(c)])]);
    setCards(old => old.some(item=>item.id===c.id)
      ? old.map(item => item.id === c.id ? c : item)
      : [c,...old]);
  };
  useEffect(()=>{
    if(preview||scanId)return;
    if (!editing && (viewing || (name==='home'&&!exit) || name==='scan' || name==='sending')) return;
    if (viewing && !returnViewer) return;
    const handler = BackHandler.addEventListener('hardwareBackPress',()=>{
      if(editing)closeEditor();
      else if ((name==='people'||name==='albums') && data) setScreen({name});
      else if(name==='home'&&exit)exit(false);
      else if(name==='thanksDraft')setScreen({name:'thanks',data:typeof data==='object'&&cards.find(c=>c.id===data.id)?.thanked?'sent':undefined});
      else if(name==='draft') setScreen({name:'details',data});
      else if(name==='membership')setScreen({name:'welcome'});
      else if(name==='welcome')setScreen({name:'settings'});
      else setScreen({name:'home'});
      return true;
    });
    return ()=>handler.remove();
  },[name,data,viewing,editing,returnViewer,scanId,preview,exit,cards]);
  const active = name==='people'||name==='cards'||name==='albums'?name:'home';
  return <DraftProvider scope={demoTab?'preview':scope}><PersonPhotoProvider><PlannerProvider scope={scope} demo={!!demoTab}><CoverProvider renamed={(id,name)=>setCards(old=>old.map(card=>
        !card.sent&&card.recipientChildId===id?{...card,recipient:name}:card))} add={name=>setAlbums(old=>old.includes(name)?old:[...old,name])}>
      <CloudLibrary setCards={setCards} thankEdits={thankEdits}/>
      <AlbumNames.Provider value={albums}>
      {admin&&preview?<Collection demoTab={preview} exit={scan=>{setPreview('');if(scan)setScreen({name:'scan'});}}/>:<>
      {exit&&<Pressable style={[s.banner,s.row,{justifyContent:'center',gap:20,minHeight:44}]}
        accessibilityRole="button" accessibilityLabel="Exit demo" onPress={()=>exit(false)}>
        <Text style={s.label}>Demo collection</Text><Text style={[s.label,{color:color()}]}>Exit demo ×</Text>
      </Pressable>}
      <View style={[s.container,name==='scan'&&{maxWidth:960},(!!viewing||!!editing||!!scanCard)&&{display:'none'}]}>
        {signedIn && name!=='scan' && <Pressable style={s.banner} onPress={()=>router.back()}>
          <Text style={s.label}>Return to account</Text>
        </Pressable>}
        <View style={{flex:1}}>
          {name==='home' ? <Home cards={cards} route={route} shelf={!demoTab&&<DraftShelf
            resume={(id,album)=>{setDraftId(id);setScreen({name:'scan',data:album});}}/>}/> :
            name==='sending' ? <Sending back={()=>route('home')}/> :
            name==='scan' ? <Scanner resumeId={draftId} saveExit={cloud=>{
                route('home');
                setToast(cloud?'Scan progress saved':'Scan progress saved for this session only');
              }} cards={cards} route={route} initialAlbum={typeof data==='string'&&data!=='Other'?data:undefined}
              suspended={!!viewing||!!editing||!!scanCard} onClose={()=>typeof data==='string'?route('albums',data):route('home')} onSave={update} /> :
              <Sections key={name+':'+(typeof data==='string'?data:data?.id??'')} name={name} data={data} cards={cards} route={route} update={update} />}
        </View>
        {!!toast&&name==='home'&&<View pointerEvents="none" style={{position:'absolute',bottom:86,alignSelf:'center',backgroundColor:'#432F27',borderRadius:24,maxWidth:'92%',paddingHorizontal:20,paddingVertical:12}}>
          <Text accessibilityLiveRegion="polite" style={[s.label,{color:'white',textAlign:'center'}]}>{toast}</Text>
        </View>}
        {!['scan','welcome','membership'].includes(name) && <Tabs current={active} route={route}/>}
      </View>
      {editing && <View style={[s.container,((!!viewing&&!returnViewer)||!!scanCard)&&{display:'none'}]}>
        <Sections name="details" data={editing} cards={cards} route={route} update={update} />
      </View>}
      {viewedCard && !returnViewer && <Viewer key={viewedCard.id+':'+viewedCard.images.length} card={viewedCard}
        suspended={!!scanCard}
        onScans={()=>setScanId(viewedCard.id)}
        onEdit={()=>{
          if(editing || name==='details'){setViewing(null);return;}
          setEditing(viewedCard);
          setReturnViewer(true);
        }}
        onClose={()=>setViewing(null)} />}
      {scanCard&&<View style={[s.container,{maxWidth:960}]}>
        <Scanner cards={cards} route={route} existing={scanCard} onClose={()=>setScanId(null)} onSave={update}/>
      </View>}
      </>}
      </AlbumNames.Provider></CoverProvider></PlannerProvider></PersonPhotoProvider></DraftProvider>;
}

const s=StyleSheet.create({
  cta:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,minHeight:50,borderRadius:26},
  safe:{flex:1,backgroundColor:colors.paper},
  container:{flex:1,width:'100%',maxWidth:480,alignSelf:'center'},
  home:{flexGrow:1,paddingHorizontal:'5%',paddingTop:14,justifyContent:'space-evenly'},
  banner:{alignItems:'center',padding:9,backgroundColor:'#F3E0D9'},
  row:{flexDirection:'row',alignItems:'center'},
  tool:{width:42,height:44,justifyContent:'center',alignItems:'center'},
  wordmark:{fontFamily:fonts.serif,color:colors.ink,letterSpacing:-1.6,flex:1,marginLeft:8},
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
  todo:{flexDirection:'row',alignItems:'center',gap:15,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#d9c6ba',paddingHorizontal:6,minHeight:56},
  tabs:{flexDirection:'row',alignItems:'center',borderTopColor:'#d9c6ba',borderTopWidth:StyleSheet.hairlineWidth,paddingVertical:8,paddingHorizontal:6},
  tab:{flex:1,gap:4,alignItems:'center',justifyContent:'center',minHeight:50},
  add:{width:52,height:52,borderRadius:26,alignItems:'center',justifyContent:'center',elevation:4},
});
