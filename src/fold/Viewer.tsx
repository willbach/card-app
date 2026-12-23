import {hasInsideSpread} from './scanFaces';
import {HintTarget} from './Hints';
import {byline} from './artwork';
import {EdgeBack} from './EdgeBack';
import {photoRatio} from './CardPhoto';
import { cardByline } from './senders';
import { preferences,accent,filled } from './preferences';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  GestureResponderEvent,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image, ImageSource } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Card, colors, fonts } from './shared';

const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
const inner = (i: number) => i === 1 || i === 2;
type Face = { i: number; shift: number; angle: number; opacity: number; seam: number };
type Turn = { from: number; to: number; progress: number };
type Zoom = { index: number; scale: number; x: number; y: number };

// Keep each decoded page mounted while the card is open. Only its wrapper
// moves during a turn, so crossing the fold never starts a new image request.
const PageImage=React.memo(function PageImage({source,front}:{
  source:ImageSource|number;front:boolean;
}){
  return <Image source={source} cachePolicy="memory" priority={front?'high':'normal'}
    enforceEarlyResizing contentFit="contain" transition={0} style={StyleSheet.absoluteFill}/>;
});

function sheets({ from: a, to: b, progress: t }: Turn, wide: boolean): Face[] {
  const face = (i: number, shift = 0, angle = 0, opacity = 1, seam = 0) => ({
    i,
    shift,
    angle,
    opacity,
    seam,
  });
  if (a === b) return wide && inner(a) ? [face(1, -0.5, 0, 1, 1), face(2, 0.5, 0, 1, 1)] : [face(a)];
  if (inner(a) !== inner(b)) {
    // Both sides of the moving sheet pivot about the same travelling spine.
    const cover = inner(a) ? b : a,
      inside = inner(a) ? a : b,
      q = inner(a) ? 1 - t : t;
    const front = cover === 0,
      dir = front ? 1 : -1,
      near = front ? 1 : 2,
      far = front ? 2 : 1;
    const f = q * q * (3 - 2 * q),
      hinge = dir * (f * (wide ? 0.5 : inside === near ? 1 : 0) - 0.5);
    const angle = (q < 0.5 ? -q : 1 - q) * 180 * dir;
    const shift = hinge + (q < 0.5 ? 1 : -1) * dir * 0.5 * Math.cos((angle * Math.PI) / 180);
    return [
      face(far, hinge + dir * 0.5, 0, wide || inside === far ? 1 : 1 - f, q),
      face(q < 0.5 ? cover : near, shift, angle, wide || inside === near ? 1 : 1 - f, q),
    ];
  }
  if (inner(a)) {
    const f = a === 1 ? t : 1 - t;
    return [face(1, -f, 0, Math.min(1, 2 * (1 - f)), 1), face(2, 1 - f, 0, Math.min(1, 2 * f), 1)];
  }
  return [face(t < 0.5 ? a : b, 0, (t < 0.5 ? t : t - 1) * 180 * (a === 0 ? 1 : -1))];
}
// Only interior pages pair up. An odd last insert gets its own view.
function group(page:number,last:number,wide:boolean,folded:boolean) {
  if(folded&&inner(page))return [1,2];
  if(!wide||page===0||page===last)return [page];
  const left=page%2?page:page-1;
  return left+1<last?[left,left+1]:[left];
}
function insertSheets({from,to,progress}:Turn,last:number,wide:boolean,folded:boolean):Face[] {
  const dir=to>from?1:-1;
  const stack=(page:number,travel:number,opacity:number)=>{
    const pages=group(page,last,wide,folded);
    return pages.map((i,n)=>({
      i, shift:(pages.length===2?n-.5:0)-dir*travel*.42,
      angle:dir*travel*52,opacity,seam:pages.length===2?1:0,
    }));
  };
  if(from===to)return stack(from,0,1);
  return [...stack(from,progress,1-progress),...stack(to,progress-1,progress)];
}

const distance = (e: GestureResponderEvent) => {
  const [a, b] = e.nativeEvent.touches;
  return b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
};
function Btn({
  name,
  label,
  press,
}: {
  name: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  press: () => void;
}) {
  return (
    <Pressable onPress={press} accessibilityRole="button" accessibilityLabel={label} style={s.btn}>
      <Ionicons name={name} size={26} color={colors.ink} />
    </Pressable>
  );
}
export default function Viewer({
  card,
  onClose,
  onEdit,
  onScans,
  gallery,changeArtwork,
  suspended,
}: {
  gallery?:Card[];changeArtwork?:(card:Card)=>void;
  onScans?:()=>void;
  suspended:boolean;
  card: Card;
  onClose: () => void;
  onEdit?: () => void;
}) {
  const art=card.format==='artwork';
  const senderLine=art?[byline(card),card.medium,card.date].filter(Boolean).join(' · '):cardByline(card);
  const position=gallery?.findIndex(c=>c.id===card.id)??-1;
  const { width, height } = useWindowDimensions(),
    landscape = width > height,
    top = card.format === 'top',
    single = card.images.length===1,
    hasBack = card.faceLabels ? card.faceLabels[card.images.length-1]==='Back'
      : !single && !((top||card.format==='folded')&&card.images.length===3),
    folded = hasInsideSpread(card),
    two = hasBack && card.images.length === 2,
    multiple = !two && (!hasBack||card.images.length!==4||card.format==='invitation'||!!card.faceLabels?.some(l=>l.startsWith('Insert '))),
    last = multiple ? card.images.length-1 : 3,
    // group() expects the exclusive end of the interior pages.
    interiorEnd = hasBack ? last : last+1;
  const [wide, setWide] = useState(false),
    [turn, setTurn] = useState<Turn>({ from: 0, to: 0, progress: 0 });
  const [zoom, setZoom] = useState<Zoom | null>(null),
    [box, setBox] = useState({ w: width, h: height / 2 });
  const page = turn.from,
    visible=group(page,interiorEnd,wide&&!art,folded),
    spread = visible.length===2,
    destination=group(turn.to,interiorEnd,wide&&!art,folded);
  const ratios=useMemo(()=>card.images.map(image=>photoRatio(image)),[card.images]);
  const ratio=(i:number)=>ratios[two&&i===3?1:i];
  // Use one physical height for a side-by-side spread, or one width for
  // a top fold. The crease moves off centre if the two scans differ.
  function fit(indices:number[]) {
    const [first,second]=indices;
    const one=ratio(first),two=second===undefined?0:ratio(second);
    const maxW=Math.max(1,box.w-20),maxH=Math.max(1,box.h-18);
    if(top){
      const w=Math.min(530,maxW,maxH/(1/one+(two?1/two:0)));
      const h=w/one,other=two?w/two:h;
      return {w,h:Math.max(h,other),spine:(h-other)/2};
    }
    const h=Math.min(maxH,maxW/(one+two),530/Math.max(one,two));
    const w=one*h,other=two?two*h:w;
    return {w:Math.max(w,other),h,spine:(w-other)/2};
  }
  const fromSize=fit(visible),toSize=fit(destination);
  const t=turn.progress,blend=t*t*(3-2*t);
  const lerp=(a:number,b:number)=>a+(b-a)*blend;
  const w=lerp(fromSize.w,toSize.w),h=lerp(fromSize.h,toSize.h);
  const spine=lerp(fromSize.spine,toSize.spine);
  const hinge=folded&&((!page&&inner(turn.to))||(!turn.to&&inner(page)));
  const atEnd=visible[visible.length-1]===last;
  const zoomAspect = ratio(zoom?.index ?? page);
  const zw = Math.min(box.w, box.h * zoomAspect),
    zh = zw / zoomAspect;
  const labels = multiple ? card.faceLabels??card.images.map((_,i)=>i===0?'Front':hasBack&&i===last?'Back':'Page '+(i+1)) : [
    'Front',
    top ? 'Inside top' : 'Inside left',
    top ? 'Inside bottom' : 'Inside right',
    'Back',
  ];
  const layers=multiple&&!hinge?insertSheets(turn,interiorEnd,wide&&!art,folded):sheets(turn,wide||folded);
  const running = useRef<Animated.Value | null>(null),
    reduce = useRef(false);
  const cancel = () => {
    const v = running.current;
    running.current = null;
    v?.stopAnimation();
    v?.removeAllListeners();
  };
  function move(to: number, start = 0, revert = false) {
    if (running.current || to === page) return;
    const end = revert ? 0 : 1,
      finalPage = revert ? page : to;
    const finish = () => setTurn({ from: finalPage, to: finalPage, progress: 0 });
    if (reduce.current || preferences.reduceMotion) {
      finish();
      return;
    }
    const value = new Animated.Value(start);
    running.current = value;
    value.addListener(({ value: progress }) => setTurn({ from: page, to, progress }));
    Animated.timing(value, {
      toValue: end,
      duration: Math.max(110, Math.abs(start - end) * 600),
      useNativeDriver: false,
      easing: Easing.inOut(Easing.sin),
    }).start(({ finished }) => {
      value.removeAllListeners();
      if (running.current !== value) return;
      running.current = null;
      if (finished) finish();
    });
  }
  const next = (d: number) => {
    if(two)return page===0?3:0;
    const edge=d>0?visible[visible.length-1]:visible[0];
    return (edge+d+last+1)%(last+1);
  };
  function rotate(show: boolean) {
    cancel();
    setWide(show);
    setZoom(null);
    setTurn({ from: page, to: page, progress: 0 });
    if (show && page === 0 && !two && !single) move(1);
  }
  function enlarge(i: number, k = 1.35) {
    if (running.current) return;
    setTurn({ from: i, to: i, progress: 0 });
    setZoom({ index: i, scale: k, x: 0, y: 0 });
  }
  function adjust(z: Zoom, k: number, x = z.x, y = z.y) {
    const scale = clamp(k, 1, 5),
      mx = Math.max(0, (zoomMetrics.current.zw * scale - box.w) / 2),
      my = Math.max(0, (zoomMetrics.current.zh * scale - box.h) / 2);
    setZoom({ ...z, scale, x: clamp(x, -mx, mx), y: clamp(y, -my, my) });
  }
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((v) => (reduce.current = v));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => (reduce.current = v));
    return () => {
      sub.remove();
      cancel();
    };
  }, []);
  useEffect(() => {
    rotate(landscape&&!single);
  }, [landscape]);
  const previous=()=>zoom ? setZoom(null) : wide ? rotate(false) : onClose();
  const start = useRef({
    index: 0,
    zoom: null as Zoom | null,
    pinch: 0,
    progress: 0,
    target: 0,
    ignore: false,
  });
  // Keep the same responder throughout a drag. Recreating it as frames render
  // would discard Android's accumulated gesture displacement.
  const currentZoom = useRef(zoom);
  currentZoom.current = zoom;
  const zoomMetrics = useRef({ zw, zh });
  zoomMetrics.current = { zw, zh };
  // Artwork is flat. Swipe through details, then continue in the same filtered collection.
  const artworkStep=(delta:number)=>{
    const target=page+delta;
    if(target>=0&&target<card.images.length){
      setTurn({from:target,to:target,progress:0});
    }else if(gallery&&position>=0&&gallery[position+delta]){
      changeArtwork?.(gallery[position+delta]);
    }
  };
  const stepRef=useRef(artworkStep);
  stepRef.current=artworkStep;
  const handlers = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const { locationX, locationY } = e.nativeEvent;
          const index = spread ? ((top ? locationY < box.h / 2 + fromSize.spine : locationX < box.w / 2 + fromSize.spine) ? visible[0] : visible[1]) : page;
          start.current = {
            index,
            zoom: currentZoom.current,
            pinch: distance(e),
            progress: 0,
            target: page,
            ignore: !!running.current,
          };
        },
        onPanResponderMove: (e, g) => {
          const d = start.current;
          if (d.ignore) return;
          const dist = distance(e);
          if (dist) {
            if (!d.pinch) d.pinch = dist;
            if (!d.zoom) {
              d.zoom = { index: d.index, x: 0, y: 0, scale: 1 };
              enlarge(d.index, 1);
            }
            adjust(d.zoom, (d.zoom.scale * dist) / d.pinch);
            return;
          }
          if (d.pinch) return;
          if (d.zoom) {
            adjust(d.zoom, d.zoom.scale, d.zoom.x + g.dx, d.zoom.y + g.dy);
            return;
          }
          const dx = top && Math.abs(g.dy) > Math.abs(g.dx) ? g.dy : g.dx;
          if (art || single || (Math.abs(dx) < 5 && !d.progress)) return;
          d.target = next(dx < 0 ? 1 : -1);
          d.progress = Math.min(0.99, Math.abs(dx) / (top ? h : w));
          if (!reduce.current && !preferences.reduceMotion)
            setTurn({ from: page, to: d.target, progress: d.progress });
        },
        onPanResponderRelease: (_, g) => {
          const d = start.current;
          if (d.ignore || d.pinch) return;
          if(art&&!d.zoom&&Math.abs(g.dx)>35&&Math.abs(g.dx)>Math.abs(g.dy)){
            stepRef.current(g.dx<0?1:-1);
            return;
          }
          if (d.progress) {
            move(d.target, d.progress, d.progress < 0.21 && Math.max(Math.abs(g.vx), Math.abs(g.vy)) < 0.4);
            return;
          }
          if (Math.hypot(g.dx, g.dy) > 8) return;
          if (d.zoom) adjust(d.zoom, d.zoom.scale > 1 ? 1 : 2, 0, 0);
          else enlarge(d.index);
        },
        onPanResponderTerminate: () => {
          if (!running.current) setTurn({ from: page, to: page, progress: 0 });
        },
      }).panHandlers,
    [page, wide, box.w, box.h, top, two, card.id, width],
  );
  const compact = height < 650;
  const shortLandscape=landscape&&height<500;
  const openingHint=two?'Swipe to flip':top?'Swipe up or turn sideways':'Swipe or turn sideways';
  const pageHint=atEnd?null:spread?'Tap a page to zoom':inner(page)?'Tap to zoom':openingHint;
  const caption=multiple ? spread ? 'Pages '+(visible[0]+1)+'–'+(visible[1]+1)+' of '+(last+1) :
    labels[page]+' · '+(page+1)+' of '+(last+1) : spread ? (wide?'Tap a page to zoom':'Inside') : labels[page];
  const editActions=!zoom && onEdit && onScans && (
    <HintTarget screen="viewer" style={s.editActions}>
      <Pressable
        onPress={onEdit}
        style={s.edit}
        accessibilityRole="button"
        accessibilityLabel="Edit details"
      >
        <Ionicons name="create-outline" size={17} color={accent()} />
        <Text style={[s.editText,{color:accent()}]}>Edit details</Text>
      </Pressable>
      <Pressable onPress={onScans} style={s.edit} accessibilityRole="button" accessibilityLabel="Edit scans">
        <Ionicons name="scan-outline" size={17} color={accent()}/>
        <Text style={[s.editText,{color:accent()}]}>Edit scans</Text>
      </Pressable>
    </HintTarget>
  );
  return (
    <EdgeBack enabled={!suspended} back={previous} style={[s.wrap,suspended&&{display:'none'}]}>
      <View style={s.row}>
        <Btn
          name={zoom || wide ? 'close' : 'chevron-back'}
          label={zoom ? 'Close zoom' : wide ? 'Exit full screen' : 'Back'}
          press={previous}
        />
        <View style={s.title}>
          <Text
            style={[s.heading, compact && { fontSize: 24 }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
          >
            {card.title}
          </Text>
          {!!senderLine&&<Text
            style={[s.sender,art&&{fontSize:19,textAlign:'center'}, (compact || width < 375) && { fontSize: 16 }]}
            numberOfLines={art?2:1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {senderLine}
          </Text>}
        </View>
        {shortLandscape&&editActions}
        {zoom ? (
          <Btn name="refresh" label="Reset zoom" press={() => adjust(zoom, 1, 0, 0)} />
        ) : wide || two || single ? (
          <Btn name="search" label="Zoom" press={() => enlarge(spread ? visible[1] : page)} />
        ) : onEdit ? (
          <Btn name="expand-outline" label="Turn sideways" press={() => rotate(true)} />
        ) : <View style={s.btn}/> }
      </View>
      {!shortLandscape&&editActions}
      <View
        style={s.stage}
        onLayout={({ nativeEvent: { layout } }) => {if(layout.width&&layout.height)setBox({ w: layout.width, h: layout.height });}}
        {...handlers}
        accessible
        accessibilityRole="button"
        accessibilityLabel={zoom ? 'Enlarged image' : spread ? 'Inside spread, tap to zoom' : caption + ', tap to zoom'}
        onAccessibilityTap={() => (zoom ? setZoom(null) : enlarge(spread ? visible[1] : page))}
      >
        {card.images.map((image,index)=>{
          // Two-sided cards use the folded-card animation's back slot.
          const i=two&&index===1?3:index;
          const order=layers.findIndex(layer=>layer.i===i);
          const layer=layers[order];
          const {shift=0,angle=0,seam=0}=zoom?{}:layer??{};
          const aspect=ratios[index];
          const pageWidth=Math.min(box.w,box.h*aspect);
          const pageHeight=pageWidth/aspect;
          const opacity=zoom?Number(zoom.index===i):layer?.opacity??0;
          return (
            <View
              pointerEvents="none"
              key={i}
              style={[
                s.sheet,
                {
                  width:pageWidth,height:pageHeight,
                  opacity,zIndex:order+1,
                  transform:zoom?[
                    {translateX:zoom.x},{translateY:zoom.y},{scale:zoom.scale*zw/pageWidth},
                  ]:[
                    top
                      ? { translateY: spine + shift*h + seam*(i%2?1:-1)*Math.max(0,h-w/aspect)/2 }
                      : { translateX: spine + shift*w + seam*(i%2?1:-1)*Math.max(0,w-h*aspect)/2 },
                    { perspective: 1750 },
                    top ? { rotateX: -angle + 'deg' } : { rotateY: angle + 'deg' },
                    {scale:Math.min(w/pageWidth,h/pageHeight)},
                  ],
                },
              ]}
            >
              <PageImage source={image as ImageSource|number} front={index===0}/>
              {(multiple||inner(i)) &&
                seam > 0 &&
                [1, 3, 7, 15].map((size) => (
                  <View
                    key={size}
                    style={{
                      position: 'absolute',
                      backgroundColor: '#503011',
                      opacity: seam * 0.045,
                      ...(top
                        ? { height: size, width: '100%', ...(i % 2 ? { bottom: 0 } : { top: 0 }) }
                        : { width: size, height: '100%', ...(i % 2 ? { right: 0 } : { left: 0 }) }),
                    }}
                  />
                ))}
              {!!angle && (
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    { backgroundColor: '#241302', opacity: Math.abs(angle) / 430 },
                  ]}
                />
              )}
            </View>
          );
        })}
      </View>
      {zoom ? (
        <View style={s.row}>
          <Btn name="remove-circle-outline" label="Zoom out" press={() => adjust(zoom, zoom.scale / 1.35)} />
          <Text style={s.text}>{Math.round(zoom.scale * 100)}%</Text>
          <Btn name="add-circle-outline" label="Zoom in" press={() => adjust(zoom, zoom.scale * 1.35)} />
        </View>
      ) : art ? (
        <View style={s.row}>
          {(page>0||position>0)&&<Btn name="chevron-back" label="Previous image" press={()=>artworkStep(-1)}/>}
          <Text style={s.hint}>{single?'Tap or pinch to zoom':(page+1)+' of '+card.images.length+' · Tap to zoom'}</Text>
          {(page<card.images.length-1||position>=0&&position+1<(gallery?.length??0))&&<Btn name="chevron-forward" label="Next image" press={()=>artworkStep(1)}/>}
        </View>
      ) : single ? (
        <Text style={s.hint}>Tap to zoom</Text>
      ) : (
        <>
          <View style={s.row}>
            <Btn name="chevron-back" label="Previous page" press={() => move(next(-1))} />
            <Text accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit style={[s.text,{flexShrink:1}]}>
              {caption}
            </Text>
            <Btn name="chevron-forward" label="Next page" press={() => move(next(1))} />
          </View>
          {!wide && !shortLandscape && (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0,maxWidth:'96%',alignSelf:'center'}}>
                {(two ? [0, 3] : labels.map((_,i)=>i).filter(i=>!folded||i!==2)).map((i) => (
                  <Pressable
                    accessibilityLabel={folded&&i===1?'Inside spread':labels[i]}
                    accessibilityRole="button"
                    key={i}
                    onPress={() => move(i)}
                    style={s.dotArea}
                  >
                    <View style={[s.dot, { backgroundColor: visible[0] === i ? accent() : '#d9c8bd' }]} />
                  </Pressable>
                ))}
              </ScrollView>
              {!compact && (
                <View style={s.hintSlot}>
                  {/* Lay out the longest hint even on the back. This tracks
                      font scaling and line wraps without announcing a spacer. */}
                  <Text style={[s.hint,s.hintText,pageHint!==openingHint&&{opacity:0}]}
                    aria-hidden={pageHint!==openingHint} accessibilityElementsHidden={pageHint!==openingHint}
                    importantForAccessibility={pageHint===openingHint?'auto':'no-hide-descendants'}>
                    {openingHint}
                  </Text>
                  {!!pageHint&&pageHint!==openingHint&&<View style={[StyleSheet.absoluteFill,{justifyContent:'center'}]}>
                    <Text style={[s.hint,s.hintText]}>{pageHint}</Text>
                  </View>}
                </View>
              )}
              <Pressable
                style={[s.open, filled()]}
                accessibilityRole="button"
                onPress={() => move(next(1))}
              >
                <Text numberOfLines={1} adjustsFontSizeToFit style={[s.text,{color:'white',flexShrink:1}]}>
                  {atEnd?'Back to front':!page?(two?'Flip card':'Open card'):
                    hasBack&&next(1)===last?'View back':'Next page'}
                </Text>
              </Pressable>
            </>
          )}
        </>
      )}
    </EdgeBack>
  );
}
const s = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', paddingVertical: 6, backgroundColor: colors.paper },
  row: {
    width: '96%',
    maxWidth: 550,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { flex: 1, alignItems: 'center' },
  heading: { fontFamily: fonts.serif, fontSize: 34, color: colors.ink },
  sender: { fontFamily: fonts.italic, fontSize: 24, color: colors.ink },
  editActions: { flexDirection:'row',alignItems:'center',justifyContent:'center',gap:20 },
  edit: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 3 },
  editText: { fontFamily: fonts.sans, fontSize: 13 },
  btn: { height: 46, width: 46, alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  sheet: {
    position: 'absolute',
    backgroundColor: 'transparent',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  text: { fontFamily: fonts.sans, fontSize: 19, color: colors.ink },
  hint: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink, marginVertical: 10 },
  hintSlot:{width:'94%'},
  hintText:{textAlign:'center'},
  dotArea: { width: 28, height: 26, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 6 },
  open: {
    width: '84%',
    maxWidth: 420,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 40,
  },
});
