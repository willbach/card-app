;(()=>{
// Local calendar days use integer day numbers for arithmetic across DST and year boundaries.
const day=86400000
const today=()=>{const t=new Date();return Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())/day}
const year=n=>new Date(n*day).getUTCFullYear()
const iso=n=>new Date(n*day).toISOString().slice(0,10)
const monthNames=Array.from({length:12},(_,i)=>new Date(2024,i,1).toLocaleString('en-GB',{month:'long'}))
const fmt=n=>new Date(n*day).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
const pad=n=>String(n).padStart(2,'0')
const clean=s=>String(s??'').trim().replace(/\s+/g,' ')
const key=s=>clean(s).normalize('NFC').toLowerCase()
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const valid=s=>/^\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse('2000-'+s))&&new Date('2000-'+s).toISOString().slice(5,10)===s
let contacts=new Map(),lists=new Map()
let custom=0
function create(id,title){
  if(!lists.has(id))lists.set(id,{id,title,entries:new Map()})
  return lists.get(id)
}
let birthdays=create('birthday','Birthdays')
const christmasYear=()=>year(today()+6)
function christmas(y){return create('christmas-'+y,'Christmas '+y)}
christmas(year(today()));christmas(year(today())+1)
const listStates=[{contacts,lists},{contacts:new Map(),lists:new Map()}]
window.chooseListState=demo=>{
 ;({contacts,lists}=listStates[+demo])
 birthdays=create('birthday','Birthdays')
 christmas(year(today()));christmas(year(today())+1)
}
const validTime=value=>/^([01]\d|2[0-3]):[0-5]\d$/.test(value)
const clockText=t=>new Date('2000-01-01T'+t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
const localMinute=d=>pad(d.getHours())+':'+pad(d.getMinutes())
const localStamp=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+localMinute(d)
const onDate=(n,time)=>new Date(iso(n)+'T'+time).getTime()
const preferences={time:'09:00'}
let updateView
function whenText(r){return fmt(r.reminder)+' · '+clockText(r.time)}
function timed(when,reminder,time=preferences.time,snoozed=false){
  const at=onDate(reminder,time)
  return {when,reminder,time,at,due:at<=Date.now(),snoozed}
}
function advance(list,k){
  const entry=list.entries.get(k)
  if(sent(list,k)){
    entry.sent=false;entry.sentUntil=null
    if(entry.undoLater)Object.assign(entry,entry.undoLater)
    entry.undoLater=null
  }else{
    entry.sent=list===birthdays?(forEntry(list,k)?.when??occurrence(contacts.get(k))??true):true
    // A birthday snoozed past its date can still be marked and undone today.
    if(list===birthdays&&typeof entry.sent==='number'&&entry.sent<today())entry.sentUntil=today()
    entry.undoLater={snooze:entry.snooze,snoozeFor:entry.snoozeFor}
    entry.snooze='';entry.snoozeFor=null
  }
}
function occurrence(person,dayNow=today()){
  if(!valid(person.birthday))return null
  const [m,d]=person.birthday.split('-').map(Number)
  // 29 February birthdays use 28 February during common years.
  const birthday=y=>Math.min(Date.UTC(y,m-1,d),Date.UTC(y,m,0))/day
  let event=birthday(year(dayNow))
  if(event<dayNow)event=birthday(year(dayNow)+1)
  return event
}
function upcoming(person,dayNow=today()){
  const when=occurrence(person,dayNow)
  if(when===null||person.reminder<0)return null
  const reminder=when-person.reminder
  return timed(when,reminder)
}
function sent(list,k,now=today()){
  const record=list.entries.get(k)
  return !!record&&record.sent!==false&&(list!==birthdays||record.sentUntil===now||record.sent===(occurrence(contacts.get(k),now)??true))
}
// Only birthday reminders recur. A dated reminder belongs to one list entry.
function sendDay(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<'1900-01-01'||value>'2200-12-31')return null
  const n=Date.parse(value)/day
  return Number.isFinite(n)&&iso(n)===value?n:null
}
function forEntry(list,k,now=today()){
  const entry=list.entries.get(k)
  const reminder=sendDay(entry?.sendOn)
  const base=list===birthdays?upcoming(contacts.get(k),now):reminder!==null?timed(reminder,reminder):null
  if(!base||!entry?.snooze)return base
  const [date,time]=entry.snooze.split('T')
  const snoozed=sendDay(date)
  if(snoozed===null||!validTime(time))return base
  if(list===birthdays&&base.when!==entry.snoozeFor&&base.reminder<=now)return base
  return timed(entry.snoozeFor??base.when,snoozed,time,true)
}
function reminders(){
  const now=today()
  const queue=[]
  for(const list of lists.values())for(const k of list.entries.keys()){
    if(sent(list,k,now))continue
    const r=forEntry(list,k,now)
    if(r)queue.push({list,p:contacts.get(k),...r})
  }
  return queue.sort((a,b)=>a.at-b.at||a.when-b.when)
}
window.listSummary=()=>{
  const queue=reminders(), due=queue.filter(r=>r.due).length, first=queue[0]
  return {due,upcoming:queue.length-due,total:Array.from(lists.values()).reduce((n,l)=>n+l.entries.size,0),
    next:first?first.p.name+' · '+whenText(first):'',id:first?.list.id||''}
}
window.defaultSendDate=id=>lists.get(id)?.defaultDate||''
window.sendingOptions=()=>Array.from(lists.values(),({id,title})=>({id,title}))
window.sendingContact=name=>{
  const p=contacts.get(key(name));return p?{...p}:null
}
window.getSending=(id,name)=>{
  const entry=lists.get(id)?.entries.get(key(name))
  return entry?{...window.sendingContact(name),sendOn:entry.sendOn||''}:null
}
// Confirm the complete save once, before changing any memberships or contact fields.
const addressText=value=>value.trim().replace(/\r\n?/g,'\n')
window.confirmAddresses=(entries,commit,pending=false)=>{
  const changes=[]
  for(const {id,name,address} of entries){
    const k=key(name),person=contacts.get(k)
    if(!person?.address||typeof address!=='string'||!lists.has(id))continue
    const before=addressText(person.address),after=addressText(address)
    if(!before||before===after)continue
    const titles=Array.from(lists.values()).filter(l=>l.id===id||l.entries.has(k)).map(l=>l.title)
    if(titles.length>1)changes.push({name:person.name,titles,before,after})
  }
  if(!changes.length)return commit()
  const modal=document.createElement('dialog')
  modal.className='sharedAddress'
  modal.setAttribute('aria-labelledby','addressHeading')
  modal.setAttribute('aria-describedby','addressImpact')
  const single=changes.length===1
  const verb=changes.every(c=>!c.after)?'Clear':single?'Update':'Change'
  const noun=single?'address':'addresses'
  modal.innerHTML='<h2 id="addressHeading">'+verb+' shared '+noun+'?</h2>'+
    '<p id="addressImpact">'+(pending?'When you save this card, the change will apply':'This change applies')+' to all the lists shown below.</p>'+
    changes.map(({name,titles,before,after})=>'<section><strong>'+esc(name)+'</strong><p>'+titles.map(esc).join(' · ')+'</p>'+
      '<div><small>Current address</small>'+esc(before)+'</div><div><small>New address</small>'+(after?esc(after):'<i>No mailing address</i>')+'</div></section>').join('')+
    '<footer><button autofocus data-address-cancel>Cancel</button><button data-address-confirm>'+verb+' '+noun+'</button></footer>'
  modal.onclose=()=>modal.remove()
  modal.querySelector('[data-address-cancel]').onclick=()=>modal.close()
  modal.querySelector('[data-address-confirm]').onclick=()=>{modal.close();commit()}
  document.body.append(modal)
  modal.showModal()
}
window.addToList=(id,name,fields={})=>{
  const k=key(name)
  if(!k)return false
  if(/^christmas-[1-9]\d{3}$/.test(id))christmas(Number(id.slice(-4)))
  const list=lists.get(id)
  if(!list)return false
  const p=contacts.get(k)||{name:clean(name),birthday:'',address:'',notes:'',reminder:7}
  const prior=list===birthdays?p.birthday+'|'+p.reminder:list.entries.get(k)?.sendOn
  if(list===birthdays&&fields.birthday!==undefined&&(fields.birthday===''||valid(fields.birthday)))p.birthday=fields.birthday
  if(list===birthdays&&Number.isInteger(fields.reminder)&&fields.reminder>=-1&&fields.reminder<=365)p.reminder=fields.reminder
  for(const field of ['address','notes'])if(typeof fields[field]==='string')p[field]=fields[field].trim()
  contacts.set(k,p)
  if(!list.entries.has(k))list.entries.set(k,{sent:false,sendOn:list.defaultDate||''})
  if(list!==birthdays&&(fields.sendOn===''||sendDay(fields.sendOn)!==null))list.entries.get(k).sendOn=fields.sendOn
  const entry=list.entries.get(k)
  if(prior!==(list===birthdays?p.birthday+'|'+p.reminder:entry.sendOn)){
    entry.undoLater=null;entry.snooze='';entry.snoozeFor=null
  }
  return true
}

function calendar(p,reminder,list){
  const shorten=(text,n)=>text.length>n?text.slice(0,n-1).replace(/[\ud800-\udbff]$/,'')+'…':text
  const title=(list===birthdays?'Send a birthday card to '+shorten(p.name,96):'Send a card to '+shorten(p.name,51)+' · '+shorten(list.title,51)).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu,' ')
  const date=list===birthdays?Math.max(today(),reminder):reminder
  if(typeof window.FoldCalendar?.compose==='function'){
    window.FoldCalendar.compose(iso(date),title);return
  }
  // Fold iCalendar lines before the RFC 5545 UTF-8 byte limit. Escape all text fields.
  const encode=s=>s.replace(/([\\,;])/g,'\\$1').replace(/[\r\n]/g,' ')
  const fold=s=>{
    let n=0,out=''
    for(const c of s){const bytes=new TextEncoder().encode(c).length;if(n+bytes>74){out+='\r\n ';n=1}n+=bytes;out+=c}
    return out
  }
  const compact=n=>iso(n).replaceAll('-','')
  const rows=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Fold and Keep//Sending lists//EN','BEGIN:VEVENT',
    'UID:'+Date.now()+'-'+Math.random().toString(36).slice(2)+'@fold-and-keep.local',
    'DTSTAMP:'+new Date().toISOString().replaceAll('-','').replaceAll(':','').replace(/\.\d+Z$/,'Z'),
    'DTSTART;VALUE=DATE:'+compact(date),'DTEND;VALUE=DATE:'+compact(date+1),'SUMMARY:'+encode(title),
    'END:VEVENT','END:VCALENDAR','']
  const link=document.createElement('a')
  link.download=list===birthdays?'birthday-reminder.ics':'card-reminder.ics'
  link.href=URL.createObjectURL(new Blob([rows.map(fold).join('\r\n')],{type:'text/calendar;charset=utf-8'}))
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

const style=document.createElement('style')
style.textContent=`
#slSettings label:first-of-type{justify-content:space-between}
#slSettings input[type=time]{width:auto;margin:0;padding:8px;font-size:16px}
#slSettings small{font-size:.84em;line-height:1.35}
.sl .slDateLink,.sl .slPreset,.sl .slAlertLink{display:flex;width:100%;justify-content:space-between;align-items:center;font-size:.96em;text-align:left;gap:8px;color:var(--accent-deep)}
.sl .slDateLink,.sl .slAlertLink{font-size:.9em;padding:8px 0}
.sl .slDateLink span,.sl .slAlertLink span{font-size:.95em;text-align:right}
.sl .slPreset{min-height:51px;border-bottom:1px solid #79584435}
.sl .slPreset span{font-size:.9em;color:#685549}
.sl .slWho{margin:12px 0;background:var(--accent-soft);padding:14px 18px;border-radius:16px;overflow-wrap:anywhere}
.sl .slWho h3{margin:0 0 4px}
.sl .slWho small{margin-top:5px}
.sl .slCustom{margin-top:18px}
.sl .slDates{display:grid;grid-template-columns:1.36fr 1fr;gap:10px}
.sl .slDates label{min-width:0;margin:6px 0}
.sl .slDates input{padding:9px 5px}
.sl .slPerson{border-bottom:1px solid #78523628;padding:8px 0}
.sl .slPerson .slRow{border:0;padding:0}
.sl .slSnooze{margin-left:48px;color:var(--accent-deep);gap:8px;font-weight:600;font-size:.9em}
.sl .slSnooze svg{width:18px}
.sl .slDim{overflow-wrap:anywhere}
.sl .slHero span{min-width:0}

dialog.sharedAddress{background:#fffbf5;color:var(--ink);border:0;border-radius:22px;box-shadow:0 12px 52px #301a1655;width:min(91vw,402px);max-height:88dvh;overflow:auto;overscroll-behavior:contain;padding:22px 20px 0;margin:auto;font:450 16px/1.35 Body;overflow-wrap:anywhere}
.sharedAddress::backdrop{background:#36221f80;backdrop-filter:blur(3px)}
.sharedAddress h2{font:600 1.65em/1.12 var(--serif);letter-spacing:-.02em}
.sharedAddress p{margin:7px 0 0;color:#745e53;font-size:.94em}
.sharedAddress section{border-top:1px solid #79584435;margin:16px 0 0;padding-top:14px}
.sharedAddress section strong{font:600 1.35em/1.2 var(--serif)}
.sharedAddress section p{color:#5d6e4a;margin-top:3px;font-weight:600}
.sharedAddress section div{white-space:pre-wrap;padding:10px 12px;background:#f3ede6;border-radius:12px;margin:12px 0}
.sharedAddress section div:last-child{background:#e8ecdf}
.sharedAddress small{display:block;color:#614f45;margin-bottom:4px;font-weight:600}
.sharedAddress footer{width:100%;margin:0;min-width:0;position:sticky;bottom:0;background:#fffbf5;display:flex;gap:8px;padding:8px 0 20px}
.sharedAddress footer button{border:1px solid #b1aa96;border-radius:32px;min-height:48px;flex:1;padding:4px 8px;font-size:.92em;font-weight:600}
.sharedAddress footer button:last-child{flex:1.75;color:white;background:var(--accent);border-color:transparent}
.fk.sl{font-size:clamp(16px,4.4cqw,18px);padding-top:16px}
.sl .slHero{background:linear-gradient(110deg,#efe8d9,#e8ead9);border-radius:16px;margin:12px 0 16px;padding:17px;text-align:left;width:100%;display:flex;gap:14px;align-items:center}
.sl .slHero img{width:23%;border-radius:3px;box-shadow:0 6px 12px #36231a20;transform:rotate(-6deg)}
.sl .slTitle{font:600 1.49em/1.12 var(--serif);display:block;letter-spacing:-.02em;color:var(--ink)}
.sl .slHero .slTitle{margin:.16em 0}
.sl .slHero>*:nth-child(2){flex:1}
.sl .slKicker{color:#4b573e;letter-spacing:.08em;text-transform:uppercase;font:700 .68em Body}
.sl .slRow{display:flex;gap:10px;border-bottom:1px solid #78523628;padding:11px 0;align-items:center}
.sl .slRow button{gap:12px;min-width:0}
.sl .slMain{flex:1;display:flex;align-items:center;justify-content:flex-start;text-align:left;overflow-wrap:anywhere;min-width:0}
.sl .slMain>span:last-child{flex:1;min-width:0}
.sl .slMark{width:2.72em;height:3.26em;background:#a65d63;color:#fff4db;box-shadow:inset 4px 0 4px #311c1126,0 3px 4px #783c1818;border-radius:4px 7px 7px 4px;display:grid;place-items:center;flex:none}
.sl .slMark svg{stroke-width:1.15;width:1.7em;height:1.7em}
.sl .slMark.christmas{background:#687653}.sl .slMark.custom{background:#687d8b}
.sl .slDim{font:450 .85em/1.4 Body;color:#745e53;margin-top:.2em;display:block}
.sl .slDue{color:#944448;font-weight:650}
.sl label.slField{display:block;border:0;padding:0;min-height:auto;margin:12px 0;font-size:.95em}
.sl .slField input,.sl .slField select,.sl .slField textarea,.sl .slSplit select{width:100%;min-width:0;background:#fffcf6;color:var(--ink);border:1px solid #67403155;padding:11px 10px;display:block;font:450 16px/1.3 Body;border-radius:10px;margin:6px 0 0}
.sl .slField textarea{resize:vertical;min-height:82px}
.sl .slSplit{display:grid;gap:8px;grid-template-columns:1.5fr 1fr}
.sl .slError{color:#8e3f42;font-size:.9em}
.sl .slReminder{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.sl .slReminder .slInfo{flex:1;margin:0;font-size:.81em}
.sl .slReminder button{color:#91434a;font-size:.83em}
.sl .primary.removeConfirmed{background:#96464e}
.sl .slRemove{display:flex;color:#91434a;margin:5px auto;min-height:44px}
.sl .slInfo{font-size:.84em;color:#61534c;line-height:1.45;margin:12px 0 0}
.sl .slCalendar{margin-top:16px;text-align:left;border:1px solid #54684844;border-radius:16px;padding:12px}
.sl .slCalendar .secondary{margin-bottom:0}
.sl .slCheck{display:flex;flex-direction:column;justify-content:center;align-items:center;flex:none;min-width:50px!important;min-height:58px;font-size:.75em;color:#546548;gap:3px!important;padding:0 4px}
.sl .slCheck svg{width:23px;height:23px}
.sl .slCheck[aria-pressed=true] svg{background:var(--accent);color:white;border-radius:50%}
.sl .slBadge{display:grid;place-items:center;width:39px;height:39px;border-radius:50%;background:#f3ded9;color:#7a4346;font:650 1.2em var(--serif);flex:none}
.sl .slScroll{max-height:180px;overflow:auto}
.sl .slRow .slChevron{margin-left:auto;color:var(--accent);width:20px;align-self:center}
.sl .bar{grid-template-columns:44px 1fr 44px}
.sl .slNo{font:italic 600 1.3em/1.25 var(--serif);text-align:center;padding:24px 6px}
.sl .slBar{height:6px;border-radius:10px;background:#fff9ed;margin:9px 0 2px;overflow:hidden}
.sl .slBar span{display:block;background:var(--accent);height:100%}
.sl .slCalendar small{margin-top:6px}
.sl .slMsg{background:#e8ead9;color:#415134;padding:10px 12px;margin:8px 0;border-radius:10px;font-size:.9em}
.sl .slAdd{margin-top:14px}
.sl .slAdd .slTitle{font-size:1.2em}
.sl details{border:1px solid #79584435;border-radius:12px;padding:9px 12px;margin-top:12px}
.sl summary{cursor:pointer;line-height:1.4}
`
document.head.append(style)
const icons={back:'M15 4L7 12l8 8',arrow:'M9 5l7 7-7 7',tree:'M12 2L6 10h3l-5 5h4l-5 5h18l-5-5h4l-5-5h3ZM12 20v2',cake:'M3 11H21V21H3ZM7 7V11M12 7V11M17 7V11M3 15q3 4 6 0 3 4 6 0 3 4 6 0M7 3V4M12 2V4M17 3V4',letter:'M2 5h20v14H2zM2 5l10 8L22 5',tick:'M5 12l5 5 9-10',dot:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20',calendar:'M3 5h18v16H3zM7 3v4M17 3v4M3 10h18M8 15h2M14 15h2'}
const icon=(name,cls='')=>'<svg aria-hidden="true" class="'+cls+'" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>'
const button=(action,text,cls='',attrs='')=>'<button type="button" class="'+cls+'" data-sl="'+action+'" '+attrs+'>'+text+'</button>'
const header=title=>'<div class="bar">'+button('back',icon('back'),'','aria-label="Back"')+'<h2>'+esc(title)+'</h2></div>'
const privacy='<p class="slInfo">This preview shows reminders only while open. Sending lists stay in this session and clear on reload. Push notifications require the connected app.</p>'
const opt=(v,label,selected=false)=>'<option value="'+esc(v)+'"'+(selected?' selected':'')+'>'+esc(label)+'</option>'
const info=(p,r)=>r?(r.due?'Due now · ':r.snoozed?'Snoozed · ':'Reminder · ')+whenText(r):p.birthday?'Reminders off':'No birthday yet'
const allPeople=()=>{
  const options=new Map()
  for(const c of window.cards||[])for(const n of [c.sender,...(c.senders||[]),c.sent?c.otherPerson:window.cardRecipient(c)])if(clean(n)&&key(n)!=='unknown')options.set(key(n),clean(n))
  for(const [k,p] of contacts)options.set(k,p.name)
  return Array.from(options.values()).sort((a,b)=>a.localeCompare(b))
}
const stats=l=>{const total=l.entries.size,done=Array.from(l.entries.keys()).filter(k=>sent(l,k)).length;return {total,done,text:total?done+' of '+total+' sent':'No recipients yet'}}
window.reminderSettings=()=>'<div class="group" id="slSettings"><h3>Card reminders</h3>'+
    '<label>Default time<input type="time" required id="slClock" value="'+preferences.time+'"></label>'+
    '<small>Local time for all sending lists. Snoozes keep their own time.</small>'+
    '<label><input id="slAlerts" type="checkbox" disabled>Push notifications</label>'+
    '<small>Push notifications require the connected app. This preview shows reminders only while open.</small></div>'
window.wireReminders=()=>{
  const clock=document.getElementById('slClock')
  clock.onchange=()=>{
    if(validTime(clock.value))preferences.time=clock.value
    else clock.value=preferences.time
  }
}
function refreshScreens(){
  window.refreshHomeReminders?.()
  if(document.querySelector('.sl')&&!document.querySelector('dialog[open]'))updateView?.()
}
window.reminderRefresh=refreshScreens
function tick(){
  if(!document.hidden)refreshScreens()
  setTimeout(tick,60010-Date.now()%60000)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)window.reminderRefresh()})
window.addEventListener('pageshow',window.reminderRefresh)
window.addEventListener('focus',window.reminderRefresh)
setTimeout(tick,60010-Date.now()%60000)
window.renderLists=(data={})=>{
  data=data||{}
  const panel=document.getElementById('panel')
  const root=document.createElement('div')
  root.className='fk sl';panel.replaceChildren(root)
  const exit=()=>typeof data.back==='function'?data.back():window.route('home')
  function show(html,actions){
    updateView=null
    root.innerHTML=html;panel.scrollTop=0
    root.onclick=e=>{
      const b=e.target.closest('button[data-sl]')
      if(b&&root.contains(b)){e.stopPropagation();actions[b.dataset.sl]?.(b,e)}
    }
  }
  function overview(){
    const first=reminders()[0]
    const hero=first?'<span class="slKicker">'+(first.due?'Due now':'Next reminder')+'</span><span class="slTitle">'+esc(first.p.name)+'</span><span class="slDim">'+esc(first.list.title)+' · '+whenText(first)+'</span>':'<span class="slKicker">Plan ahead</span><span class="slTitle">Plan your next card</span><span class="slDim">Choose when to send a card.</span>'
    const actions={back:exit,new:createList,settings:()=>window.route('settings',{lists:true}),birth:()=>detail(first?.list||birthdays)}
    const rows=Array.from(lists.values()).map((l,i)=>{
      const type=l===birthdays?'birthday':l.id.startsWith('christmas-')?'christmas':'custom'
      actions['open'+i]=()=>data.person?edit(l,data.person):detail(l)
      return button('open'+i,'<span class="slMark '+type+'">'+icon(type==='birthday'?'cake':type==='christmas'?'tree':'letter')+'</span><span><span class="slTitle">'+esc(l.title)+'</span><span class="slDim">'+(data.person&&l.entries.has(key(data.person))?'Already added · ':'')+stats(l).text+'</span></span>'+icon('arrow','slChevron'),'slMain slRow','style="width:100%"')
    }).join('')
    show(header('Sending lists')+(data.person?'<h3>Choose a list for '+esc(data.person)+'</h3>':button('birth','<img alt="" src="'+(first&&first.list!==birthdays?'icon.jpg':'sophie.jpg')+'"><span>'+hero+'</span>'+icon('arrow','slChevron'),'slHero'))+rows+button('new','+ New list','primary')+
      button('settings',icon('calendar')+'Reminder settings<span>'+clockText(preferences.time)+' ›</span>','slAlertLink')+privacy,actions)
    updateView=()=>{const scroll=panel.scrollTop;overview();panel.scrollTop=scroll}
  }
  function createList(){
    const y=christmasYear()
    show(header('New list')+'<form><label class="slField">Type<select name="kind">'+opt('custom','Custom list')+opt('christmas','Christmas by year')+'</select></label><label class="slField" id="slCustom">List name<input name="title" maxlength="70" placeholder="Wedding invitations"></label><label class="slField" id="slYear" hidden>Year<input name="year" type="text" inputmode="numeric" maxlength="4" value="'+(lists.has('christmas-'+(y+1))?y+2:y+1)+'"></label>'+
      '<label class="slField">Default reminder date · optional<input type="date" name="defaultDate" min="1900-01-01" max="2200-12-31"></label>'+
      '<small>New recipients start with this date at '+clockText(preferences.time)+'. You can change or clear it for each person.</small>'+
      '<p class="slError" role="alert"></p><button class="primary">Create list</button></form>',{back:overview})
    const form=root.querySelector('form'),fields=form.elements
    fields.kind.onchange=()=>{root.querySelector('#slYear').hidden=fields.kind.value!=='christmas';root.querySelector('#slCustom').hidden=fields.kind.value==='christmas'}
    form.onsubmit=e=>{
      e.preventDefault()
      const xmas=fields.kind.value==='christmas',y=fields.year.value,name=xmas?'Christmas '+y:clean(fields.title.value)
      const error=message=>root.querySelector('.slError').textContent=message
      if(xmas&&!/^[1-9]\d{3}$/.test(y))return error('Enter a four-digit year.')
      if(!name)return error('Enter a list name.')
      if(Array.from(lists.values()).some(l=>key(l.title)===key(name)))return error('That list already exists. Choose another name or year.')
      const list=xmas?christmas(y):create('custom-'+(++custom),name)
      list.defaultDate=fields.defaultDate.value
      data.person?edit(list,data.person):detail(list)
    }
  }
  function setDefault(list,date=list.defaultDate||''){
    const leave=()=>detail(list)
    const apply=(value,everyone)=>{
      list.defaultDate=value
      if(everyone){
        for(const entry of list.entries.values()){
          entry.sendOn=value;entry.undoLater=null;entry.snooze='';entry.snoozeFor=null
        }
      }
      detail(list,(value?'Reminder date updated':'Reminder date cleared')+(everyone?' for everyone.':' for new recipients.'))
    }
    const chooseScope=value=>{
      if(!list.entries.size)return apply(value,false)
      const cancel=()=>setDefault(list,value)
      show(header('Who should this affect?')+'<section class="slWho"><h3>'+esc(list.title)+'</h3>'+
        (value?fmt(sendDay(value))+' · '+clockText(preferences.time):'No default reminder')+'</section>'+
        '<p class="slInfo">Keep current recipients’ dates and snoozes as they are.</p>'+button('newOnly','New recipients only','primary')+
        '<p class="slInfo">Applying to everyone '+(value?'replaces individual dates, even if previously cleared':'clears all individual dates')+
        '. It removes snoozes for '+list.entries.size+(list.entries.size===1?' recipient.':' recipients.')+' Sent status stays unchanged.</p>'+
        button('everyone','Apply to everyone','secondary')+button('cancelScope','Cancel','slRemove'),
        {back:cancel,cancelScope:cancel,newOnly:()=>apply(value,false),everyone:()=>apply(value,true)})
    }
    show(header('List reminder')+'<h3>'+esc(list.title)+'</h3><form class="slDefault"><label class="slField">Default date · optional<input type="date" name="defaultDate" min="1900-01-01" max="2200-12-31" value="'+date+'"></label>'+
      '<p class="slInfo">New recipients start with this date at '+clockText(preferences.time)+'. You can change or clear it for each person.</p>'+
      button('clearDefault','Clear date','slRemove')+'<button class="primary">'+(list.entries.size?'Continue':'Save default')+'</button></form>',
      {back:leave,clearDefault:()=>{root.querySelector('input').value=''}})
    root.querySelector('form').onsubmit=e=>{e.preventDefault();chooseScope(e.target.elements.defaultDate.value)}
  }
  function snooze(list,k){
    const entry=list.entries.get(k),r=forEntry(list,k),person=contacts.get(k)
    if(!entry||!r||sent(list,k))return detail(list)
    const later=new Date(Date.now()+2*3600000)
    const sameDay=localStamp(later).slice(0,10)===iso(today())
    const tomorrow=iso(today()+1)
    const set=value=>{
      const stamp=new Date(value)
      if(!Number.isFinite(+stamp)||localStamp(stamp)!==value||stamp<=new Date()){
        root.querySelector('.slError').textContent='Choose a future date and time.';return
      }
      entry.snooze=value;entry.snoozeFor=list===birthdays?r.when:null
      detail(list,'Snoozed until '+whenText(forEntry(list,k))+'.')
    }
    const actions={back:()=>detail(list),later:()=>set(localStamp(later)),undo:()=>{entry.snooze='';entry.snoozeFor=null;detail(list,'Original reminder restored.')}}
    const presets=[[1,'Tomorrow'],[3,'In 3 days'],[7,'In a week']].map(([n,label])=>{
      actions['delay'+n]=()=>set(iso(today()+n)+'T'+preferences.time)
      return button('delay'+n,label+'<span>'+clockText(preferences.time)+'</span>','slPreset')
    }).join('')
    show(header('Remind me later')+'<section class="slWho"><h3>'+esc(person.name)+'</h3>'+esc(list.title)+'<small>'+whenText(r)+'</small></section>'+
      (sameDay?button('later','Later today<span>'+clockText(localMinute(later))+'</span>','slPreset'):'')+presets+
      '<form class="slCustom"><h3>Choose a date and time</h3><div class="slDates"><label class="slField">Date<input type="date" name="date" min="'+iso(today())+'" max="2200-12-31" value="'+tomorrow+'" required></label>'+
      '<label class="slField">Time<input type="time" name="time" value="'+preferences.time+'" required></label></div>'+
      '<p class="slError" role="alert"></p><button class="primary">Snooze reminder</button></form>'+
      (r.snoozed?button('undo','Restore original reminder','slRemove'):'')+
      '<p class="slInfo">Only this reminder changes.'+(list===birthdays?' Each birthday still repeats annually.':'')+'</p>',actions)
    root.querySelector('form').onsubmit=e=>{e.preventDefault();const f=e.target.elements;set(f.date.value+'T'+f.time.value)}
  }
  function detail(list,message=''){
    const {total,done,text}=stats(list)
    const actions={back:overview,add:()=>edit(list),defaults:()=>setDefault(list)}
    const keys=Array.from(list.entries.keys())
    keys.sort((a,b)=>Number(sent(list,a))-Number(sent(list,b))||(forEntry(list,a)?.at??Infinity)-(forEntry(list,b)?.at??Infinity))
    const rows=keys.map((k,i)=>{
      const p=contacts.get(k),r=forEntry(list,k),checked=sent(list,k)
      actions['person'+i]=()=>edit(list,p.name)
      actions['snooze'+i]=()=>snooze(list,k)
      actions['toggle'+i]=()=>{const scroll=panel.scrollTop;advance(list,k);detail(list);panel.scrollTop=scroll}
      const lead=checked?'Sent':list===birthdays||r?info(p,r):p.address.split('\n')[0]||'Add mailing address'
      return '<section class="slPerson"><div class="slRow">'+button('person'+i,'<span class="slBadge">'+esc(Array.from(p.name)[0])+'</span><span><span class="slTitle">'+esc(p.name)+'</span><span class="slDim '+(r?.due&&!checked?'slDue':'')+'">'+esc(lead)+'</span></span>','slMain')+button('toggle'+i,icon(checked?'tick':'dot')+(checked?'Undo':'Mark sent'),'slCheck','aria-label="'+(checked?'Undo sent for ':'Mark sent for ')+esc(p.name)+'" aria-pressed="'+checked+'"')+'</div>'+
        (r&&!checked&&(r.due||r.snoozed)?button('snooze'+i,icon('calendar')+(r.due?'Remind me later':'Change snooze'),'slSnooze'):'')+'</section>'
    }).join('')
    show(header(list.title)+(message?'<p role="status" class="slMsg">'+esc(message)+'</p>':'')+'<div class="box"><h3>'+text+'</h3><div class="slBar"><span style="width:'+(total?100*done/total:0)+'%"></span></div></div>'+
      (list===birthdays?'':button('defaults','Default reminder<span>'+(list.defaultDate?fmt(sendDay(list.defaultDate)):'Set a date')+' ›</span>','slDateLink'))+
      button('add','+ Add recipient','primary')+(rows||'<p class="slNo">Who would you like to send a card to?</p>')+(list===birthdays?'<p class="slInfo">Tap a name to set a reminder or add it to your calendar. Sent birthdays restart after the birthday.</p>':'<p class="slInfo">Tap a name to set a reminder for this list or add it to your calendar.</p>')+privacy,actions)
    updateView=()=>{const scroll=panel.scrollTop;detail(list);panel.scrollTop=scroll}
  }
  function edit(list,name=''){
    const original=contacts.get(key(name)),existing=list.entries.has(key(name))
    const leave=()=>data.person?overview():detail(list)
    const native=typeof window.FoldCalendar?.compose==='function'
    const calendarData=existing&&!sent(list,key(name))&&forEntry(list,key(name))
    const actions={back:leave,remove:()=>{root.querySelector('[data-sl="remove"]').hidden=true;root.querySelector('.slConfirm').hidden=false},
      yes:()=>{list.entries.delete(key(name));detail(list,name+' removed from this list.')},no:()=>{root.querySelector('.slConfirm').hidden=true;root.querySelector('[data-sl="remove"]').hidden=false},
      calendar:(_,e)=>{if(!e.isTrusted||!calendarData)return;calendar(original,calendarData.reminder,list);if(!native)root.querySelector('.slExport').textContent='Open the .ics file and save it in your calendar.'}}
    const names=allPeople()
    const savedCalendar=calendarData?'<div class="slCalendar">'+icon('calendar')+' '+fmt(list===birthdays?Math.max(today(),calendarData.reminder):calendarData.reminder)+(native?' · 9 am':'')+'<small>Separate calendar event. Your calendar may sync the event title and date. Save it there to finish.</small>'+button('calendar',native?'Add to calendar':'Add to calendar (.ics)','secondary')+'<small role="status" class="slExport"></small></div>':''
    show(header(existing?'Recipient details':'Add recipient')+'<h3>'+esc(list.title)+'</h3><form autocomplete="off">'+
      (!existing&&names.length?'<label class="slField">Choose a person<select name="existing">'+opt('','New recipient')+names.map(n=>opt(n,n,key(n)===key(name))).join('')+'</select></label>':'')+
      '<label class="slField">Name<input name="person" required maxlength="100" placeholder="Full name" value="'+esc(name)+'" '+(existing?'readonly':'')+'></label><p class="slDim slMatch"></p>'+
      '<label class="slField">Mailing address · optional<textarea name="address" placeholder="Street address&#10;City, postal code&#10;Country" rows="3" maxlength="800"></textarea></label>'+
      (list===birthdays?'<div class="slField">Birthday · optional<div class="slSplit"><select aria-label="Birthday month" name="month">'+opt('','Month')+monthNames.map((m,i)=>opt(pad(i+1),m)).join('')+'</select><select name="day" aria-label="Birthday day">'+opt('','Day')+Array.from({length:31},(_,i)=>opt(pad(i+1),i+1)).join('')+'</select></div></div>'+
      '<label class="slField">Birthday reminder<select name="lead"></select></label><div class="slInfo slPreview" aria-live="polite"></div>':
      '<label class="slField">Reminder · optional<input name="sendOn" type="date" min="1900-01-01" max="2200-12-31" aria-describedby="sendHint"></label>'+
      '<p class="slDim" id="sendHint">Choose when to send a card for '+esc(list.title)+'.</p><div class="slReminder"><div class="slInfo slPreview" aria-live="polite"></div>'+button('clear','Clear reminder','','hidden')+'</div>')+
      '<label class="slField">Notes · optional<textarea rows="2" name="notes" maxlength="1400"></textarea></label>'+
      '<small>Address and notes are shared across lists. Reminders apply only to this list.</small><p class="slError" role="alert"></p><button class="primary slSave">Save recipient</button></form>'+
      savedCalendar+(existing?button('remove','Remove from this list','slRemove')+'<div class="slConfirm" hidden><p>Remove '+esc(name)+' from this list? Other lists will stay unchanged.</p>'+button('yes','Remove','primary removeConfirmed')+button('no','Cancel','secondary')+'</div>':'')+privacy,actions)
    const form=root.querySelector('form'),f=form.elements
    let current=null
    actions.clear=()=>{f.sendOn.value='';f.sendOn.dispatchEvent(new Event('input',{bubbles:true}))}
    const preview=()=>{
      if(list!==birthdays){
        const sendOn=f.sendOn.value,n=sendDay(sendOn)
        root.querySelector('[data-sl=clear]').hidden=!sendOn
        root.querySelector('.slPreview').textContent=n===null?'':sent(list,key(f.person.value))?'Marked sent. Undo sent to reactivate this reminder.':(onDate(n,preferences.time)<=Date.now()?'Due now · ':'Send on ')+fmt(n)+' · '+clockText(preferences.time)
        return {sendOn}
      }
      const birthday=f.month.value&&f.day.value?f.month.value+'-'+f.day.value:''
      const reminder=Number(f.lead.value),r=upcoming({birthday,reminder})
      root.querySelector('.slPreview').textContent=(r?'Next birthday · '+fmt(r.when)+' · '+(r.due?'Due now':'Reminder '+whenText(r)):birthday&&!valid(birthday)?'Check the day and month.':reminder<0?'Birthday reminders are off.':'Add a birthday for in-app reminders.')+(birthday==='02-29'?' We use 28 February in non-leap years.':'')
      return {birthday,reminder}
    }
    const populate=(n,force=false)=>{
      const p=contacts.get(key(n))
      if(!force&&!p&&!current)return
      if(!force&&current===p)return
      current=p
      const value=p?.reminder??7
      f.address.value=p?.address||'';f.notes.value=p?.notes||''
      if(list===birthdays){
        f.month.value=p?.birthday.slice(0,2)||'';f.day.value=p?.birthday.slice(-2)||''
        f.lead.innerHTML=Array.from(new Set([-1,0,1,3,7,10,14,21,30,value])).map(v=>opt(v,v<0?'Off':!v?'On the day':v+' day'+(v===1?'':'s')+' before',v===value)).join('')
      }else f.sendOn.value=list.entries.get(key(n))?.sendOn??list.defaultDate??''
      root.querySelector('.slMatch').textContent=list.entries.has(key(n))?'Already on this list. Saving updates their details.':p?'Using your saved contact.':''
      preview()
    }
    populate(name,true)
    if(f.existing)f.existing.onchange=()=>{f.person.value=f.existing.value;populate(f.person.value,true)}
    f.person.onchange=()=>populate(f.person.value)
    form.oninput=()=>{const cal=root.querySelector('.slCalendar');if(cal)cal.hidden=true;preview()}
    form.onsubmit=e=>{
      e.preventDefault()
      const n=clean(f.person.value),error=t=>root.querySelector('.slError').textContent=t
      if(!n)return error('Enter a name first.')
      if(contacts.get(key(n))!==current){populate(n,true);return error('Check the existing contact before saving.')}
      const fields=preview()
      if(list===birthdays&&(f.month.value||f.day.value)&&!valid(fields.birthday))return error('Select a valid birthday month and day.')
      const address=f.address.value,notes=f.notes.value
      window.confirmAddresses([{id:list.id,name:n,address}],()=>{
        window.addToList(list.id,n,{address,notes,...fields})
        detail(list,n+' saved.')
      })
    }
  }
  const requested=lists.get(data.id)
  if(requested&&data.person)edit(requested,data.person)
  else if(requested&&data.snooze&&data.focus)snooze(requested,data.focus)
  else if(requested)detail(requested)
  else overview()
}
})()
