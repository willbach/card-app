import {HintTarget} from './Hints';
import {EdgeBack,useEdgeBack} from './EdgeBack';
import * as remote from './reminderApi';
import * as device from './deviceReminders';
import {randomUUID} from 'expo-crypto';
import {localTime,parseTime,postpone,reminderSnapshot,restoreSnapshot} from './planner';
import {accent,filled} from './preferences';
import React, {useContext, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Linking, Alert, AppState, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Card, colors, fonts} from './shared';
import {useAlbums} from './Covers';
import {distinctNames,peopleNames} from './senders';
import {usePortraitCatalog} from './PersonPhotos';
import {Avatar} from './PersonPhotos';
import {birthdays, blank, calendarEvent, christmas, Entry, keyFor, localDay, members, Recipient, recipientChoices, sharedAddressChange, validBirthday} from './planner';

type Notice={id:string;action:'mark'|'later'|'view'};
let writes=Promise.resolve();
function usePlanner(scope:string,demo:boolean) {
  const connected=!demo&&scope!=='preview'&&remote.configured;
  const native=device.supported&&connected;
  // A retry only re-reads an unopened plan. Once editing starts, retry the
  // pending write instead, retaining its original optimistic version.
  const [phase,setPhase]=useState<'loading'|'retrying'|'failed'|'ready'>(connected?'loading':'ready');
  const [authError,setAuthError]=useState(false);
  const ready=phase==='ready';
  const [error,warn]=useState('');
  const [tokenError,tokenWarn]=useState('');
  const [notice,showNotice]=useState<Notice>();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [custom, setCustom] = useState<string[]>([]);
  const [defaults,setDefaults]=useState(new Map<string,string>());
  const [time,setTime]=useState('09:00');
  const [enabled,enable]=useState(false);
  const [today,setToday] = useState(()=>new Date());
  const [refresh,tick]=useState(0);
  const version=useRef(0);
  const saved=useRef('');
  const savedZone=useRef('');
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  const plan={entries,custom,defaults:[...defaults] as [string,string][],time,enabled};
  const snapshot=reminderSnapshot(plan);
  const retry=React.useCallback(()=>{
    setPhase(previous=>previous==='failed'?'retrying':previous);
    tick(x=>x+1);
  },[]);
  useEffect(()=>{
    if(!connected||(phase!=='loading'&&phase!=='retrying'))return;
    let active=true;
    writes.then(()=>active?remote.readPlan(scope):null).then(value=>{
      if(!active)return;
      if(value){
        const restored=restoreSnapshot(JSON.stringify(value));
        version.current=value.version;
        savedZone.current=value.zone;
        saved.current=reminderSnapshot(restored);
        setEntries(restored.entries);setCustom(restored.custom);setDefaults(new Map(restored.defaults));
        setTime(restored.time);enable(restored.enabled);
      }else{
        saved.current=snapshot;
        savedZone.current=zone;
      }
      setPhase('ready');
    }).catch(error=>{
      if(!active)return;
      setAuthError(error?.status===401);
      setPhase('failed');
    });
    return ()=>{active=false;};
  },[connected,scope,phase]);
  useEffect(()=>{
    const update=()=>setToday(new Date());
    const timer=setInterval(update,15000);
    const subscription=AppState.addEventListener('change',state=>{
      if(state==='active'){update();retry();}
    });
    return ()=>{clearInterval(timer);subscription.remove();};
  },[retry]);
  useEffect(()=>{
    if(!connected||!ready)return;
    let active=true;
    writes=writes.then(async()=>{
      if(saved.current===snapshot&&savedZone.current===zone)return;
      try{
        const response=await remote.writePlan(scope,snapshot,version.current,zone);
        version.current=response.version;
        saved.current=snapshot;
        savedZone.current=zone;
        if(active)warn('');
      }catch(e){
        if(active)warn(e instanceof remote.Conflict?'This list changed on another device. Reopen the app before editing. Your changes have not synced.':'Changes have not synced. Check your connection and try again.');
      }
    });
    return ()=>{active=false;};
  },[snapshot,ready,connected,refresh,scope,zone]);
  useEffect(()=>{
    if(!native||!ready)return;
    let active=true;
    const sync=async(tokenOverride?:Parameters<typeof device.token>[0])=>{
      try{
        if(!enabled)await remote.unregister(scope);
        else if(await device.permission()){
          const token=await device.token(tokenOverride);
          if(active)await remote.register(scope,token);
        }else{
          await remote.unregister(scope);
          if(active)tokenWarn('Allow notifications in device settings to receive alerts.');
          return;
        }
        if(active)tokenWarn('');
      }catch{if(active)tokenWarn('We couldn’t update your notifications. Check your connection and notification settings.');}
    };
    void sync();
    const remove=enabled?device.onTokenChange(value=>{void sync(value);}):undefined;
    return ()=>{active=false;remove?.();};
  },[enabled,native,ready,scope,refresh]);
  const year = today.getFullYear();
  const lists = [...new Set([birthdays, christmas(year), christmas(year+1), ...custom,...defaults.keys(),
    ...entries.flatMap(e=>e.memberships.map(m=>m.list))])];
  const find = (name:string) => entries.find(e=>keyFor(e.person.name)===keyFor(name));
  const save = (list:string, details:Recipient, original?:Entry, date?:string) => {
    const existing = original ?? find(details.name);
    const person = {...details, name:details.name.trim(),address:details.address.trim(),notes:details.notes.trim()};
    const memberships = existing?.memberships ?? [];
    const previous = memberships.find(m=>m.list===list);
    const reminderDate=list===birthdays?undefined:date||undefined;
    const changed=list===birthdays ? existing?.person.month!==person.month||existing?.person.day!==person.day||existing?.person.lead!==person.lead
      : previous?.reminderDate!==reminderDate;
    const membership = {list, id:previous&&!changed?previous.id:randomUUID(), sent:previous?.sent??'',
      reminderDate,later:changed?undefined:previous?.later};
    const next = {person, memberships:previous ? memberships.map(m=>m===previous?membership:m) : [...memberships,membership]};
    setEntries(existing ? entries.map(e=>e===existing ? next : e) : [...entries,next]);
  };
  const change = (entry:Entry,list:string,sent?:string) => {
    const memberships = sent===undefined ? entry.memberships.filter(m=>m.list!==list)
      : entry.memberships.map(m=>m.list===list ? {...m,sent,later:undefined} : m);
    setEntries(entries.map(e=>e===entry ? {...e,memberships} : e).filter(e=>e.memberships.length));
  };
  const snooze=(id:string,stamp:string,at?:number)=>{
    setEntries(items=>items.map(entry=>({...entry,memberships:entry.memberships.map(m=>m.id===id?
      {...m,later:at?{at,stamp}:undefined}:m)})));
    showNotice(undefined);
    setToday(new Date());
  };
  const rows=lists.flatMap(list=>members(entries,list,today,time));
  const handler=useRef((response:device.Response)=>{});
  handler.current=response=>{
    const row=rows.find(r=>r.membership.id===response.id&&r.stamp===response.stamp);
    if(!row?.alert||row.done||+row.alert.due!==response.at)return;
    if(response.action==='mark')change(row.entry,row.membership.list,row.stamp);
    showNotice({action:response.action,id:response.id});
  };
  useEffect(()=>{
    if(native&&ready)return device.listen(r=>handler.current(r));
  },[native,ready]);
  return {entries,lists,today,year,find,save,change,create:(name:string)=>setCustom([...custom,name]),
    defaults,setDefault:(list:string,date:string,apply=false)=>{
      setDefaults(old=>{
        const next=new Map(old);if(date)next.set(list,date);else next.delete(list);return next;
      });
      if(apply)setEntries(all=>all.map(e=>({...e,memberships:e.memberships.map(m=>m.list===list?
        {...m,id:randomUUID(),reminderDate:date||undefined,later:undefined}:m)})));
    },time,setTime,enabled,enable,ready,demo,native,notice,showNotice,snooze,rows,
    connected,retry,phase,authError,error:error||tokenError};
}

const Planner = React.createContext<ReturnType<typeof usePlanner>|null>(null);
export function PlannerProvider({children,demo,scope}:{children:React.ReactNode;demo:boolean;scope:string}) {
  const planner=usePlanner(scope,demo);
  return <Planner.Provider value={planner}>{planner.phase!=='loading'?<>{children}<ReminderDialog/></>:<ActivityIndicator style={s.fill} color={accent()}/>}</Planner.Provider>;
}
const useLists=()=>useContext(Planner)!;
const shortDate=(date:Date)=>date.toLocaleDateString('en-GB',{month:'short',day:'numeric',year:'numeric'});

function Button({text,press,primary=false,label,disabled=false}:{text:string;press:()=>void;primary?:boolean;label?:string;disabled?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label||text} disabled={disabled}
    accessibilityState={{disabled}} onPress={press} style={({pressed})=>[s.button,{borderColor:accent()},primary&&filled(),(pressed||disabled)&&{opacity:.55}]}>
    <Text style={[s.action,{color:primary?'white':accent()}]}>{text}</Text>
  </Pressable>;
}

function ListRecovery(){
  const {phase,retry,authError}=useLists();
  return <View style={s.panel}>
    <Text style={s.text} accessibilityLiveRegion="polite">{phase==='retrying'?'Loading sending lists…':'Couldn’t load your sending lists'}</Text>
    {phase==='retrying'?<ActivityIndicator color={accent()}/>:<>
      <Text style={s.note}>{authError?'Try again or sign back in from Settings.':'Check your connection and try again.'}</Text>
      <Button text="Retry sending lists" primary press={retry}/>
    </>}
  </View>;
}

export function SendingLink({open}:{open:()=>void}) {
  const {rows,error,ready}=useLists();
  if(!ready)return <ListRecovery/>;
  const due=rows.filter(m=>!m.done&&m.alert&&m.alert.status!=='Upcoming');
  return <Pressable accessibilityRole="button" accessibilityLabel="Sending lists" onPress={open}
    style={[s.row,{minHeight:56,paddingHorizontal:6,gap:15,borderTopWidth:StyleSheet.hairlineWidth,borderColor:'#d9c6ba'}]}>
    <Ionicons name="calendar-outline" color={accent()} size={29}/>
    <View style={s.fill}><Text style={[s.text,{fontSize:16}]}>Sending lists</Text>
      <Text style={s.note}>{error|| (due.length ? due.length+' card'+(due.length===1?'':'s')+' to send' : rows.some(m=>m.alert&&!m.done)?'Upcoming reminders':'Birthdays, Christmas & more')}</Text>
    </View>
    <Ionicons name="chevron-forward" size={18} color={colors.ink}/>
  </Pressable>;
}

function ReminderField({list,date,change,label}:{list:string;date:string;change:(date:string)=>void;label?:string}) {
  const {today}=useLists();
  const chosen=localDay(date);
  const [month,open]=useState<Date|null>(null);
  const [year,index]=month?[month.getFullYear(),month.getMonth()]:[0,0];
  const christmasYear=/^Christmas ([1-9]\d{3})$/.exec(list)?.[1];
  const start=chosen??(christmasYear?new Date(Number(christmasYear),11,1):today);
  const offset=(new Date(year,index,1).getDay()+6)%7;
  const pad=(n:number)=>String(n).padStart(2,'0');
  return <View style={s.field}>
    <Text style={s.text}>{label??'Reminder · optional'}</Text>
    {!label&&<Text style={s.note}>When would you like to send a card for {list}?</Text>}
    <View style={s.row}>
      <TextInput style={[s.input,s.fill]} accessibilityLabel={label??"Reminder"} value={date} placeholder="YYYY-MM-DD"
        placeholderTextColor="#806f67" maxLength={10} keyboardType="number-pad"
        onFocus={()=>open(null)} onChangeText={value=>{
          const digits=value.replace(/\D/g,'').slice(0,8);
          change([digits.slice(0,4),digits.slice(4,6),digits.slice(6)].filter(Boolean).join('-'));
        }}/>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose reminder date" accessibilityState={{expanded:!!month}}
        style={s.back} onPress={()=>{Keyboard.dismiss();open(month?null:start);}}>
        <Ionicons name="calendar-outline" size={24} color={accent()}/>
      </Pressable>
      {!!date&&<Pressable accessibilityRole="button" accessibilityLabel="Clear reminder" style={s.back}
        onPress={()=>{change('');open(null);}}>
        <Ionicons name="close-circle-outline" size={23} color="#85434C"/>
      </Pressable>}
    </View>
    {!!date&&!chosen&&<Text style={s.error}>Enter a valid date in YYYY-MM-DD format.</Text>}
    {month&&<View style={{backgroundColor:colors.paper,borderRadius:12}}>
      <View style={[s.row,{justifyContent:'space-between'}]}>
        <Pressable style={s.back} accessibilityRole="button" accessibilityLabel="Previous month" onPress={()=>open(new Date(year,index-1,1))}>
          <Ionicons name="chevron-back" size={20} color={colors.ink}/>
        </Pressable>
        <Text style={s.text}>{month.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</Text>
        <Pressable style={s.back} accessibilityRole="button" accessibilityLabel="Next month" onPress={()=>open(new Date(year,index+1,1))}>
          <Ionicons name="chevron-forward" size={20} color={colors.ink}/>
        </Pressable>
      </View>
      <View style={{flexDirection:'row',flexWrap:'wrap'}}>
        {['M','T','W','T','F','S','S'].map((day,i)=><Text key={i} style={[s.note,{width:'14.28%',textAlign:'center'}]}>{day}</Text>)}
        {Array.from({length:offset+new Date(year,index+1,0).getDate()},(_,i)=>{
          const day=i-offset+1;
          const key=[year,pad(index+1),pad(day)].join('-');
          if(day<1)return <View key={i} style={{width:'14.28%'}}/>;
          return <Pressable key={i} accessibilityRole="button" accessibilityLabel={shortDate(new Date(year,index,day))}
            accessibilityState={{selected:date===key}} style={[s.back,{width:'14.28%',borderRadius:18},date===key&&filled()]}
            onPress={()=>{change(key);open(null);}}>
            <Text style={[s.text,date===key&&{color:'white'}]}>{day}</Text>
          </Pressable>;
        })}
      </View>
    </View>}
  </View>;
}

type PickerProps={cards:Card[];expanded:boolean;expand:(open:boolean)=>void};
function RecipientPicker({cards,expanded,expand,list,value,choose,manual}:PickerProps&{
  list:string;value:string;choose:(person:Recipient)=>void;manual:()=>void;
}){
  const {entries,find,demo}=useLists();
  const [query,search]=useState('');
  const {people:directory,peopleRevision}=usePortraitCatalog();
  const choices=React.useMemo(()=>{
    // Preserve pinned names and People sorting without inheriting a group filter.
    return recipientChoices(directory.list(peopleNames(cards),'').map(directory.display),entries,list);
  },[cards,entries,list,directory,peopleRevision]);
  const filter=(name:string)=>keyFor(name).includes(keyFor(query));
  const people=choices.people.filter(filter),others=choices.others.filter(filter);
  const close=()=>{Keyboard.dismiss();expand(false);search('');};
  const option=(name:string)=>{
    const selected=keyFor(value)===keyFor(name);
    return <Pressable key={name} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{selected}}
      style={[s.row,s.option]} onPress={()=>{
        if(!selected)choose(find(name)?.person??blank(name));
        close();
      }}>
      <Avatar name={name} demo={demo} size={30}/>
      <Text style={[s.text,s.fill]}>{name}</Text>
      {selected&&<Ionicons name="checkmark" size={20} color={accent()}/>}
    </Pressable>;
  };
  return <View style={s.field}>
    <Text style={s.text}>Recipient</Text>
    <View style={s.dropdown}>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose from People" accessibilityState={{expanded}}
        accessibilityValue={{text:value}} style={[s.row,s.option]} onPress={()=>{
          if(expanded)close();else{Keyboard.dismiss();search('');expand(true);}
        }}>
        <Ionicons name="people-outline" size={21} color={accent()}/>
        <Text style={[s.text,s.fill]}>{value||'Choose from People'}</Text>
        <Ionicons name={expanded?'chevron-up':'chevron-down'} size={19} color={accent()}/>
      </Pressable>
      {expanded&&<>
        {choices.people.length+choices.others.length>6&&<TextInput accessibilityLabel="Search recipients"
          style={[s.input,{margin:8}]} value={query} onChangeText={search} placeholder="Search names" placeholderTextColor="#806f67"/>}
        <Pressable accessibilityRole="button" accessibilityLabel="Enter a new name" style={[s.row,s.option]}
          onPress={()=>{close();manual();}}>
          <Ionicons name="add-circle-outline" size={22} color={accent()}/>
          <Text style={[s.text,{color:accent()}]}>Enter a new name</Text>
        </Pressable>
        {!!people.length&&<Text style={s.group}>People</Text>}
        {people.map(option)}
        {!!others.length&&<Text style={s.group}>Other sending lists</Text>}
        {others.map(option)}
        {!people.length&&!others.length&&<Text style={[s.note,{padding:12}]}>{query?'No matching names.':'No other recipients available. You can enter a new name.'}</Text>}
      </>}
    </View>
  </View>;
}

type FormProps={list:string;initial:string;close:()=>void;fixed?:boolean;picker?:PickerProps};
function RecipientForm({list,initial,close,fixed,picker}:FormProps) {
  const {find,save,defaults}=useLists();
  const [manual,typeName]=useState(false);
  const original=find(initial);
  const [p,set]=useState<Recipient>(original?.person??blank(initial));
  const match=find(p.name);
  const [confirming,confirm]=useState(false);
  const change=sharedAddressChange(original??match,list,p.address);
  const editing=original?.memberships.find(m=>m.list===list);
  const [date,setDate]=useState(editing?editing.reminderDate??'':defaults.get(list)??'');
  const duplicate=match && match!==original && (original || match.memberships.some(m=>m.list===list));
  const invalid=list===birthdays?!validBirthday(p):!!date&&!localDay(date);
  const commit=()=>{save(list,p,original,date);close();};
  const submit=()=>{
    if(!change){commit();return;}
    Keyboard.dismiss();
    confirm(true);
  };
  const field=(key:Exclude<keyof Recipient,'lead'>,label:string,placeholder='',multi=false)=>{
    const date=key==='day'||key==='month';
    return <View style={[s.field,date&&s.fill]}>
      <Text style={s.text}>{label}</Text>
      <TextInput value={p[key]} accessibilityLabel={label} autoCapitalize={key==='name'?'words':'sentences'}
        keyboardType={date?'number-pad':'default'} maxLength={date?2:key==='name'?100:600}
        multiline={multi} placeholder={placeholder} placeholderTextColor="#806f67" style={[s.input,multi&&s.area,key==='address'&&{minHeight:108}]}
        onChangeText={value=>{
          const found=key==='name'&&!original&&find(value);
          if(found) set({...found.person,name:value});
          else if(key==='name'&&!original&&match&&keyFor(value)!==keyFor(p.name)) set(blank(value));
          else set({...p,[key]:value});
        }}/>
    </View>;
  };
  return <View style={fixed?{gap:9}:s.panel}>
    <Text style={s.sub}>{fixed ? p.name : editing?'Edit recipient':'Add to '+list}</Text>
    {picker&&<RecipientPicker {...picker} list={list} value={manual?'':p.name}
      choose={person=>{typeName(false);set(person);}}
      manual={()=>{if(!manual)set(blank());typeName(true);}}/>}
    {!fixed&&(!picker||manual)&&field('name','Name')}
    {duplicate&&<Text style={s.error}>{original?'Another recipient already uses this name.':'Already on this list.'}</Text>}
    {(original||match)&&<Text style={s.note}>Name, address and notes are shared across lists. Reminders are separate.</Text>}
    {(!fixed||list!==birthdays)&&<>
      {field('address','Mailing address (optional)','Copy from the envelope',true)}
      {fixed&&!!p.address&&<Text style={s.note}>Copy from the envelope</Text>}
    </>}
    {list===birthdays?<>
    <Text style={s.text}>Birthday</Text>
    <View style={s.row}>{field('month','Month','MM')}{field('day','Day','DD')}</View>
    {invalid&&!!(p.month||p.day)&&<Text style={s.error}>Enter a valid birthday month and day.</Text>}
    {+p.day===29&&+p.month===2&&<Text style={s.note}>In non-leap years, we use 28 February.</Text>}
      <Text style={s.text}>Remind me before their birthday</Text>
      <View style={s.wrap}>{[0,3,7,14,21,30].map(n=><Pressable key={n} accessibilityRole="radio"
        accessibilityState={{checked:p.lead===n}} onPress={()=>set({...p,lead:n})}
        style={[s.button,p.lead===n&&filled()]}>
        <Text style={[s.action,{color:p.lead===n?'white':accent()}]}>{n?n+' days':'On the day'}</Text>
      </Pressable>)}</View>
      <Text style={s.note}>View reminders in Sending lists.</Text>
    </>:<ReminderField list={list} date={date} change={setDate}/>}
    {!fixed&&field('notes','Notes','Optional',true)}
    <View style={s.wrap}>
      <Button text="Cancel" press={close}/>
      <Button text={editing?'Save recipient':'Add to list'} primary disabled={!p.name.trim()||!!duplicate||!!invalid}
        press={submit}/>
    </View>
    {confirming&&change&&<Modal transparent animationType="fade" onRequestClose={()=>confirm(false)}>
      <EdgeBack style={s.scrim} back={()=>confirm(false)}>
        <View accessibilityViewIsModal style={s.dialog}>
          <ScrollView contentContainerStyle={{gap:10}} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={s.sub}>{change.after?'Update':'Clear'} shared address?</Text>
            <Text style={s.text}>{change.name} uses one mailing address across these lists.</Text>
            <View style={s.wrap}>
              {change.lists.map(title=><Text key={title} style={[s.note,s.badge]}>{title}</Text>)}
            </View>
            <Text style={s.note}>Current address</Text>
            <Text style={s.text}>{change.before}</Text>
            {change.after?<><Text style={s.note}>New address for all these lists</Text>
              <Text style={s.text}>{change.after}</Text></>:
              <Text style={s.error}>This will remove the mailing address from every list above.</Text>}
          </ScrollView>
          <View style={s.wrap}>
            <Button text="Cancel" label="Cancel address change" press={()=>confirm(false)}/>
            <Button text={change.after?'Update address':'Clear address'} primary press={commit}/>
          </View>
        </View>
      </EdgeBack>
    </Modal>}
  </View>;
}

export function SenderPrompts({card}:{card:Card}) {
  const {year,find,ready}=useLists();
  const {title}=useAlbums();
  const [form,setForm]=useState('');
  if(card.sent)return null;
  const names=distinctNames([card.sender,...(card.additionalSenders??[])]).filter(n=>keyFor(n)!=='unknown');
  const hint=[card.occasion,card.event,card.title,...(card.albums??[card.album]).map(title),...(card.tags??[])].join(' ');
  const lists=[];
  if(/\b(christmas|xmas)\b/i.test(hint))lists.push(christmas(year+1));
  if(/\bbirthdays?\b/i.test(hint))lists.push(birthdays);
  if(!names.length||!lists.length)return null;
  if(!ready)return <ListRecovery/>;
  return <View style={s.panel}>
    <Text style={s.sub}>Sending lists</Text>
    <Text style={s.note}>List changes are saved separately from this card.</Text>
    {lists.map(list=><View key={list} style={{gap:4}}>
      <Text style={s.text}>{list}</Text>
      {list===birthdays&&<Text style={s.note}>Enter each sender’s own birthday.</Text>}
      {names.map(name=>{
        const id=list+'|'+name;
        const added=find(name)?.memberships.some(m=>m.list===list);
        return form===id ? <RecipientForm key={id} fixed list={list} initial={name} close={()=>setForm('')}/> :
          <Button key={id} text={added?'✓ '+name+' · Edit':'+ Add '+name}
            label={(added?'Edit '+name+' in ':'Add '+name+' to ')+list} press={()=>setForm(id)}/>;
      })}
    </View>)}
  </View>;
}

const canCompose = Platform.OS==='android'||(Platform.OS==='ios'&&parseInt(String(Platform.Version),10)>=17);

function compose(name:string,list:string,due:Date) {
  const event=calendarEvent(name,list,due,clock(due));
  const {title,startDate}=event;
  Alert.alert('Open Calendar?', title+'\n'+startDate.toLocaleString()+
    '\n\nReview and save the event in Calendar. Your calendar may sync across accounts and devices.',[
    {text:'Cancel',style:'cancel'},
    {text:'Open Calendar',onPress:async()=>{
      try {
        const {createEventInCalendarAsync}=await import('expo-calendar');
        await createEventInCalendarAsync(event);
      } catch {
        Alert.alert('Calendar unavailable','You can still see this reminder in Sending lists.');
      }
    }},
  ]);
}

const clock=(date:Date)=>date.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const atLabel=(date:Date)=>shortDate(date)+' · '+clock(date);
function TimeField({value,change,label}:{value:string;change:(time:string)=>void;label:string}){
  return <View style={[s.row,{flexWrap:'wrap'}]}>
    <Text style={[s.text,s.fill]}>{label} (24h)</Text>
    <TextInput value={value} onChangeText={text=>{
      const digits=text.replace(/\D/g,'').slice(0,4);
      change(digits.slice(0,2)+(digits.length>2?':'+digits.slice(2):''));
    }} maxLength={5} keyboardType="number-pad" accessibilityLabel={label} placeholder="09:00" style={[s.input,{minWidth:88}]}/>
  </View>;
}

export function ReminderSettings(){
  const {native,demo,time,setTime,enabled,enable,error,connected,retry,ready}=useLists();
  const [value,set]=useState(time);
  const [busy,wait]=useState(false);
  const [blocked,block]=useState(false);
  useEffect(()=>set(time),[time]);
  if(!ready)return <ListRecovery/>;
  const toggle=async()=>{
    if(enabled){enable(false);block(false);return;}
    wait(true);
    try{
      const allowed=await device.permission(true);
      block(!allowed);enable(allowed);
    }catch{block(true);}finally{wait(false);}
  };
  return <View style={[s.panel,{marginVertical:14}]}>
    <Text style={s.sub}>Card reminders</Text>
    <Text style={s.note}>{demo?'The demo never sends notifications.':native?
      'Server reminders can reach this device when the app is closed. Notifications hide recipient names.':
      'Reminders appear in Sending lists. Push requires a signed-in native build and a configured server.'}</Text>
    {native&&<Button text={busy?'Checking…':enabled?'Turn off notifications':'Enable notifications'} press={toggle} disabled={busy} primary={!enabled}/>}
    {!!error&&<Text style={s.error}>{error}</Text>}
    {connected&&!!error&&<Button text="Retry sync" press={retry}/>}
    {native&&(blocked||!!error)&&<>
      {blocked&&<Text style={s.error}>Notifications unavailable. Check your device permissions.</Text>}
      <Button text="Open device settings" press={()=>Linking.openSettings()}/>
    </>}
    <TimeField label="Reminder time" value={value} change={set}/>
    {value!==time&&<>
      {!parseTime(value)&&<Text style={s.error}>Use HH:MM, for example 09:00.</Text>}
      <View style={s.wrap}>
        <Button text="Cancel" press={()=>set(time)}/>
        <Button text="Save time" primary disabled={!parseTime(value)} press={()=>setTime(value)}/>
      </View>
    </>}
    <Text style={s.note}>{connected?'Your account syncs names, list titles, dates, status and alert settings. Enabling notifications registers a device token. Photos, addresses and notes are excluded.':'This preview clears when you reload.'}</Text>
  </View>;
}

function ReminderDialog(){
  const {notice,showNotice,rows,time,snooze,change,today}=useLists();
  const [custom,show]=useState(false);
  const [date,setDate]=useState('');
  const [hour,setHour]=useState(time);
  useEffect(()=>{show(false);setDate('');setHour(time);},[notice,time]);
  if(!notice)return null;
  const row=rows.find(m=>m.membership.id===notice.id);
  if(!row)return null;
  const {membership,entry,stamp}=row;
  const close=()=>showNotice(undefined);
  const day=localDay(date);
  const at=day&&parseTime(hour)?localTime(day,hour):undefined;
  const later=postpone(today,0,time);
  const save=(value:Date)=>{
    if(+value<=Date.now()){Alert.alert('Choose a future time');return;}
    snooze(membership.id,stamp,+value);
  };
  return <Modal transparent animationType="fade" onRequestClose={close}>
    <EdgeBack back={close} style={s.scrim}><View style={s.dialog}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:10}}>
        <Text style={s.sub}>{row.done?'Marked sent':notice.action==='later'?'Remind me later':'Send a card'}</Text>
        <Text style={s.text}>{entry.person.name} · {membership.list}</Text>
        {row.done?<Button text="Undo sent" press={()=>{change(entry,membership.list,'');close();}}/>:
          notice.action==='view'?<>
            <Button text="Mark sent" primary press={()=>{change(entry,membership.list,stamp);close();}}/>
            <Button text="Remind me later" press={()=>showNotice({...notice,action:'later'})}/>
          </>:custom?<>
            <ReminderField label="Date" list={membership.list} date={date} change={setDate}/>
            <TimeField label="Time" value={hour} change={setHour}/>
            {(!at||+at<=+today)&&<Text style={s.note}>Choose a future date and time.</Text>}
            <Button text="Save reminder" primary disabled={!at||+at<=+today} press={()=>at&&save(at)}/>
          </>:<>
            {+later>+today&&<Button text={'Later today · '+clock(later)} label="Later today" press={()=>save(postpone(new Date(),0,time))}/>}
            {[1,3,7].map((days,i)=>{
              const name=['Tomorrow','In 3 days','In a week'][i];
              return <Button key={days} text={name+' · '+atLabel(postpone(today,days,time))} label={name}
                press={()=>save(postpone(new Date(),days,time))}/>;
            })}
            <Button text="Custom date & time" press={()=>show(true)}/>
          </>}
      </ScrollView>
      <Button text={row.done?'Done':'Cancel'} press={close}/>
    </View></EdgeBack>
  </Modal>;
}

function DefaultDate({list}:{list:string}){
  const {defaults,setDefault,rows}=useLists();
  const current=defaults.get(list)??'';
  const [editing,show]=useState(false);
  const [confirming,confirm]=useState(false);
  const [date,set]=useState(current);
  const count=rows.filter(r=>r.membership.list===list).length;
  const submit=(all=false)=>{setDefault(list,date,all);confirm(false);show(false);};
  return <View style={s.panel}>
    {confirming?<><Text style={s.sub}>Who should this change apply to?</Text>
      <Text style={s.note}>Applying to everyone will {date?'replace individual dates with '+shortDate(localDay(date)!):'clear individual reminders'} and reset snoozes for {count} {count===1?'recipient':'recipients'}. Sent status stays the same.</Text>
      <Button text="New recipients only" primary press={()=>submit()}/>
      <Button text="Apply to everyone" press={()=>submit(true)}/>
      <Button text="Cancel" press={()=>confirm(false)}/>
    </>:editing?<><ReminderField label="Default reminder" list={list} date={date} change={set}/>
      <Text style={s.note}>New recipients start with this date. You can change or clear it for each person.</Text>
      <View style={s.wrap}>
        <Button text="Cancel" press={()=>show(false)}/>
        <Button text="Save default" disabled={!!date&&!localDay(date)} primary press={()=>count&&date!==current?confirm(true):submit()}/>
      </View></>:<>
      <Text style={s.text}>Default reminder · {current?shortDate(localDay(current)!):'Off'}</Text>
      <Button text={current?'Edit default reminder':'Set default reminder'} press={()=>{set(current);show(true);}}/>
    </>}
  </View>;
}

export function Sending({back,cards}:{back:()=>void;cards:Card[]}) {
  const [expanded,expand]=useState(false);
  const {entries,lists,today,change,create,setDefault,showNotice,time,snooze,native,error,enabled,connected,ready,retry}=useLists();
  const [list,select]=useState('');
  const [form,setForm]=useState<string|null>(null);
  const [remove,setRemove]=useState('');
  const [creating,show]=useState(false);
  const [name,type]=useState('');
  const [firstDate,setFirstDate]=useState('');
  const duplicate=lists.some(l=>keyFor(l)===keyFor(name));
  const rows=members(entries,list,today,time);
  const close=()=>{expand(false);setForm(null);setRemove('');show(false);type('');setFirstDate('');};
  const go=(destination:string)=>{close();select(destination);};
  const previous=()=>expanded?expand(false):form!==null||creating||remove?close():list?go(''):back();
  useEdgeBack(previous);
  return <KeyboardAvoidingView style={s.fill} behavior={Platform.OS==='ios'?'padding':undefined}>
    <ScrollView key={list+'|'+form} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
      <View style={s.row}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" style={s.back} onPress={previous}>
          <Ionicons name="chevron-back" size={24} color={colors.ink}/>
        </Pressable>
        <Text style={[s.heading,s.fill]}>{list||'Sending lists'}</Text>
      </View>
      {!ready?<ListRecovery/>:<>
      {!list?<>
        {lists.map((title,index)=>{
          const all=members(entries,title,today,time);
          const next=all.find(m=>!m.done)?.alert;
          const item=<Pressable key={title} accessibilityLabel={title} accessibilityRole="button"
            style={[s.row,s.panel]} onPress={()=>go(title)}>
            <Ionicons name={title===birthdays?'gift-outline':title.startsWith('Christmas ')?'snow-outline':'mail-outline'}
              size={25} color={accent()}/>
            <View style={s.fill}>
              <Text style={s.sub}>{title}</Text>
              <Text style={s.note}>{all.length?all.filter(m=>m.done).length+' of '+all.length+' sent':'No recipients yet'}</Text>
              {next&&<Text style={next.status==='Upcoming'?s.note:s.error}>{next.status} · {atLabel(next.due)}</Text>}
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.ink}/>
          </Pressable>;
          return index===0?<HintTarget key={title} screen="sending">{item}</HintTarget>:item;
        })}
        {creating?<View style={s.panel}>
          <TextInput autoFocus accessibilityLabel="List name" style={s.input} placeholder="List name"
            value={name} onChangeText={type} maxLength={70} placeholderTextColor="#806f67" />
          {duplicate&&<Text style={s.error}>That list already exists.</Text>}
          <ReminderField label="Default reminder" list={name.trim()} date={firstDate} change={setFirstDate}/>
          <Text style={s.note}>Optional. You can change the date for each recipient.</Text>
          <View style={s.wrap}>
            <Button text="Cancel" press={close}/>
            <Button text="Create list" disabled={duplicate||!name.trim()||!!firstDate&&!localDay(firstDate)} primary press={()=>{
              create(name.trim());if(firstDate)setDefault(name.trim(),firstDate);go(name.trim());
            }}/>
          </View>
        </View>:<Button text="+ Create a list" primary press={()=>show(true)}/>}
      </>:form!==null?<RecipientForm initial={form} list={list} close={close}
        picker={form===''?{cards,expanded,expand}:undefined}/>:<>
        <Text style={s.note}>{rows.filter(m=>m.done).length} of {rows.length} sent{list===birthdays?' · Renews after each birthday':''}</Text>
        {list!==birthdays&&<DefaultDate key={list} list={list}/>}
        <Button text="+ Add recipient"  primary press={()=>{close();setForm('');}}/>
        {rows.map(({entry,alert,done,stamp,membership,later})=>{
          const p=entry.person;
          return <View style={s.panel} key={p.name}>
            <View style={s.row}>
              <Text style={[s.sub,s.fill]}>{p.name}</Text>
              <Pressable style={s.back} accessibilityLabel={'Edit '+p.name} accessibilityRole="button" onPress={()=>{close();setForm(p.name);}}>
                <Ionicons name="create-outline" size={23} color={accent()}/>
              </Pressable>
            </View>
            {alert&&<>
              {alert.birthday&&<Text style={s.text}>Birthday · {shortDate(alert.birthday)}</Text>}
              {!done&&<Text style={alert.status==='Upcoming'?s.note:s.error}>{alert.status} · Send by {atLabel(alert.due)}</Text>}
            </>}
            {alert&&!done&&<>
              {later&&<Button text="Undo snooze" press={()=>snooze(membership.id,stamp)}/>}
              <Button text="Remind me later" press={()=>showNotice({id:membership.id,action:'later'})}/>
            </>}
            {canCompose&&alert&&!done&&<Button text="Open in Calendar" label={'Open Calendar for '+p.name}
              press={()=>compose(p.name,list,alert.due)}/>}
            {!!p.address&&<Text selectable style={s.text}>{p.address}</Text>}
            {!!p.notes&&<Text style={s.note}>{p.notes}</Text>}
            {remove===p.name?<>
              <Text style={s.error}>Remove {p.name} from this list?{entry.memberships.length===1?' Their details will also be cleared.':''}</Text>
              <View style={s.wrap}>
                <Button text="Cancel" press={close}/>
                <Button text="Remove" primary press={()=>{change(entry,list);close();}}/>
              </View>
            </>:<View style={s.wrap}>
              <Button text={done?'✓ Sent · Undo':'Mark sent'} label={(done?'Undo sent for ':'Mark sent for ')+p.name}
                primary={!done} press={()=>{change(entry,list,done?'':stamp);close();}}/>
              <Button text="Remove" label={'Remove '+p.name} press={()=>setRemove(p.name)}/>
            </View>}
          </View>;
        })}
      </>}
      {!!error&&<><Text style={s.error}>{error}</Text><Button text="Retry sync" press={retry}/></>}
      <Text style={s.note}>{connected?(native&&!enabled?'Enable push in Settings. ':'')+'Reminder details sync with your account. Addresses and notes clear on reload.':'Preview only. Lists and reminders clear when you reload. No notifications are sent.'}</Text>
      </>}
    </ScrollView>
  </KeyboardAvoidingView>;
}

const s=StyleSheet.create({
  scrim:{flex:1,padding:18,justifyContent:'center',alignItems:'center',backgroundColor:'#24150FAC'},
  dialog:{width:'100%',maxWidth:420,maxHeight:'85%',padding:17,gap:16,borderRadius:18,backgroundColor:colors.paper},
  badge:{paddingVertical:5,paddingHorizontal:9,borderRadius:9,overflow:'hidden',backgroundColor:'#F3E4DE'},
  container:{paddingHorizontal:18,paddingTop:14,paddingBottom:32,gap:12},
  fill:{flex:1},
  row:{flexDirection:'row',alignItems:'center',gap:10},
  wrap:{flexDirection:'row',flexWrap:'wrap',gap:7},
  back:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  dropdown:{borderWidth:1,borderColor:'#DABDB0',borderRadius:10,backgroundColor:'#FFFCF8',overflow:'hidden'},
  option:{minHeight:50,paddingHorizontal:12,paddingVertical:9},
  group:{fontFamily:fonts.sans,fontSize:13,color:'#695449',paddingVertical:7,paddingHorizontal:12,backgroundColor:'#F3E4DE'},
  panel:{gap:10,padding:12,backgroundColor:'#F7EDE5',borderRadius:14},
  heading:{fontFamily:fonts.serif,fontSize:34,color:colors.ink},
  sub:{fontFamily:fonts.serif,fontSize:24,color:colors.ink},
  text:{fontFamily:fonts.sans,fontSize:15,color:colors.ink},
  action:{fontFamily:fonts.sans,fontSize:14,textAlign:'center'},
  note:{fontFamily:fonts.sans,fontSize:13,color:'#695449'},
  error:{fontFamily:fonts.sans,fontSize:14,color:'#963E46'},
  field:{gap:5},
  button:{minHeight:44,maxWidth:'100%',justifyContent:'center',alignItems:'center',borderRadius:23,
    borderColor:'#DABDB0',borderWidth:1,paddingHorizontal:13,paddingVertical:6,backgroundColor:colors.paper},
  input:{minHeight:44,paddingHorizontal:11,paddingVertical:8,backgroundColor:'#FFFCF8',borderWidth:1,
    borderColor:'#DABDB0',borderRadius:10,fontFamily:fonts.sans,fontSize:16,color:colors.ink},
  area:{minHeight:66,textAlignVertical:'top'},
});
