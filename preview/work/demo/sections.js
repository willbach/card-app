;(()=>{
const panel=()=>document.getElementById('panel')
const style=document.createElement('style')
style.textContent=`
.fk{padding:10px 5% 30px;overflow-wrap:anywhere;line-height:1.35;color:var(--ink);font-size:1rem}
.fk *{box-sizing:border-box}
.fk h2,.fk h3{margin:0;font:600 2.45em/1.1 var(--serif);letter-spacing:-.04em}
.fk h3{font-size:1.6em}
.fk em{font:italic 550 1.21em/1.2 var(--serif)}
.fk .bar{display:grid;grid-template-columns:44px 1fr 44px;text-align:center;align-items:center;margin:0 -10px 20px}
.fk .bar h2{font-size:1.82em}
.fk .bar button{font-size:1.6em}
.fk .bar svg{width:24px}
.fk .bar button:last-child{color:var(--accent)}
.fk .strap{display:flex;align-items:center;gap:12px;margin:6px 0 16px}
.fk .strap img{width:2.9em;border-radius:22%}
.fk .strap b{font:600 2.15em/1 var(--serif);letter-spacing:-.05em}
.fk .strap i{color:var(--pink)}
.fk .strap button{margin-left:auto}
.fk input:not([type=checkbox]),.fk textarea{font:inherit;color:inherit;min-width:0;width:100%;padding:11px 13px;border:1px solid #67403155;background:#fffcf6;border-radius:10px;display:block;margin:7px 0 14px;outline-color:var(--pink);user-select:text;-webkit-user-select:text}
.fk textarea{line-height:1.4;font:550 1.28em/1.28 var(--serif);resize:vertical}
.fk input[type=search]{border-radius:28px!important;margin:15px 0!important}
.fk .seg{display:flex;background:#fffcf6;border:1px solid #67403155;border-radius:15px;margin:16px 0;overflow:hidden}
.fk .seg button{flex:1;font-size:.86em;gap:.3em}
.fk .seg svg{width:1.2em}
.fk .seg [aria-pressed=true],.fk .primary{background:var(--accent);color:white;border-radius:14px}
.fk .primary,.fk .secondary{display:flex;width:100%;margin:12px 0;border-radius:30px;min-height:50px;padding:8px 14px;font-size:1.06em}
.fk .secondary{border:1px solid var(--accent);color:var(--accent)}
.fk .grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:15px 10px}
.fk .tile{position:relative;min-width:0;align-self:end}
.fk .tile>button:first-child{width:100%;display:block;text-align:left;overflow:hidden}
.fk .tile img,.fk .preview{width:auto;height:auto;max-width:100%;max-height:min(50cqw,250px);margin:auto;object-fit:contain;border-radius:5px;box-shadow:0 3px 6px #331f141e;display:block}
.fk .tile span,.fk .tile em{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fk .tile span{padding:6px 17px 0 0;font-size:.77em}
.fk .tile em{font-size:.96em}
.fk .tile .fav{position:absolute;bottom:10px;right:-6px;min-width:33px;min-height:32px;color:var(--accent-deep)}
.fk .fav svg{width:17px}
.fk .active svg{fill:var(--accent);color:var(--accent)}
.fk .empty{text-align:center;padding:32px 0}
.fk .row,.fk label,.fk .pair{display:flex;align-items:center;gap:12px;min-height:52px;width:100%;text-align:left;justify-content:flex-start}
.fk .row,.fk label{border-bottom:1px solid #754d3626;padding:8px 0}
.fk .row:last-child,.fk label:last-child{border-bottom:none}
.fk .row small,.fk .pair small,.fk small{display:block;font-size:.8em;color:#674d44}
.fk .trail{margin-left:auto;display:inline-flex;align-items:center;font-size:.88em;color:var(--accent)}
.fk input[type=checkbox]{width:22px;height:22px;accent-color:var(--accent);flex:none;cursor:pointer}
.fk .box{border-radius:16px;background:#f3dfd8;padding:15px;margin:16px 0}
.fk .box h3{font-size:1.4em}
.fk .box img{width:32%;border-radius:2px;box-shadow:0 4px 10px #48241f33;transform:rotate(-4deg);margin:0 5%}
.fk .box .row{padding:0}
.fk .noteThumb{width:16%;border-radius:3px;box-shadow:0 3px 8px #55372620}
.fk .firstVisit{text-align:center;padding-top:clamp(8px,8dvh,74px)}
.fk .firstVisit>svg{display:block;width:min(78%,31dvh,290px);height:auto;margin:0 auto 3dvh}
.fk .firstVisit h3{font-size:clamp(23px,7cqw,31px);text-wrap:balance}
.fk .firstVisit p{max-width:320px;margin:12px auto 3.2dvh;line-height:1.55;font-size:clamp(15px,4cqw,17px);color:#674d44;text-wrap:pretty}
.fk .firstVisit button svg{width:21px;height:21px}
@media(max-height:700px){.fk .firstVisit{padding-top:2dvh}.fk .firstVisit>svg{width:25dvh;margin-bottom:1.4dvh}.fk .firstVisit p{margin:8px auto 2dvh;line-height:1.4}.fk .firstVisit button{min-height:44px;margin:7px 0}}
.fk #peopleControls .seg{margin:14px 0 8px}
.fk #peopleControls small{margin:5px 0 7px;line-height:1.4}
.fk .peopleGroups{display:flex;gap:7px;overflow-x:auto;scrollbar-width:none;padding:1px 0}
.fk .peopleGroups button{font-size:.875em;padding:0 14px;min-height:44px;background:#f2ebe2;border-radius:24px;color:#614336;flex:none;white-space:nowrap}
.fk .peopleGroups button[aria-pressed=true]{background:var(--accent);color:#fff}
.fk .directoryRow{display:flex;align-items:center;min-height:67px;border-bottom:1px solid #754d3626}
.fk .directoryRow [data-person]{flex:1;min-width:0;justify-content:flex-start;text-align:left;padding:9px 0}
.fk .contactName{min-width:0}
.fk .contactName small{color:#596747;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fk .pinPerson svg,.fk [data-shift] svg{width:20px;height:20px}
.fk .pinPerson{color:#846c5f;transform:rotate(32deg)}
.fk .pinPerson[aria-pressed=true]{color:var(--accent-deep)}
.fk .pinPerson[aria-pressed=true] svg{fill:var(--accent)}
.fk [data-shift]{color:var(--accent)}
.fk .peopleEditor{margin:14px 0;background:#fffcf8;border:1px solid #63473131;border-radius:15px;padding:12px}
.fk .peopleEditor .peopleGroups{margin:10px 0;flex-wrap:wrap}
.fk .peopleEditor .peopleGroups button{white-space:normal;max-width:100%}
.fk .peopleEditor input:not([type=checkbox]){margin:0;flex:1}
.fk .peopleEditor button[type=submit],.fk .peopleEditor form button{color:var(--accent-deep)}
.fk .peopleEditor summary{min-height:44px;line-height:44px;font-size:.92em;cursor:pointer}
.fk .peopleEditor details small{margin-bottom:8px}
.fk .directoryRow button:disabled,.fk .peopleEditor button:disabled{opacity:.34}
.familyName .childPhotoHolder{margin-top:15px}
.familyName .profileHead{display:flex;align-items:center;gap:14px}
.familyName .profileHead button{padding:0;background:none;color:var(--accent,#914449);flex:none;border:none;min-height:44px;font-size:14px}
.familyName .profileHead .profilePortrait{position:relative;width:72px;height:72px}
.familyName .profilePortrait .person{display:block;width:100%;height:100%;font-size:35px}
.familyName .photoBadge{position:absolute;right:0;bottom:0;background:var(--accent,#aa5e64);border:2px solid #fff9f3;color:white;width:28px;height:28px;display:grid;place-items:center;border-radius:50%}
.familyName .photoBadge svg{width:16px;height:16px}
.familyName .photoActions{display:flex;align-items:center;flex-wrap:wrap;column-gap:12px}
.familyName .photoActions button[data-photo-remove]{color:#745344}
.familyName .photoNotice{font-size:13px;font-weight:450;margin-top:8px}
.familyName button[type=submit]:disabled{opacity:.5}
.fk .profilePortrait{position:relative}
.fk .profilePortrait .person{width:82px;height:82px;font-size:42px}
.fk .profilePortrait .photoBadge{position:absolute;right:0;bottom:0;background:var(--accent,#aa5e64);border:2px solid #fff9f3;color:white;width:30px;height:30px;display:grid;place-items:center;border-radius:50%}
.fk .photoBadge svg{width:17px;height:17px}
.fk .photoText{flex:1;min-width:0}
.fk .photoText h3{font-size:1.35em}
.fk .photoActions{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.fk .photoActions button{font-size:14px;color:var(--accent,#914449)}
.fk .photoActions button[data-photo-remove]{color:#745344}
.fk .photoNotice{margin:10px 0 0}
.fk .photoNotice[role=alert]{color:#923b41}
@media(max-width:365px){.fk .profileHead{gap:8px}.fk .profilePortrait .person{width:65px;height:65px;font-size:35px}.fk .photoActions{gap:8px}.fk .photoActions button{font-size:13px}}
.fk .person{border-radius:50%;background:#e2e4d7;color:#526243;font:600 1.6em var(--serif);width:1.7em;height:1.7em;display:grid;place-items:center;flex:none}
.fk .year{display:flex;align-items:center;gap:12px;margin:22px 0 10px;font:550 1.3em var(--serif)}
.fk .year:before,.fk .year:after{content:'';flex:1;border-top:1px solid #8e61574a}
.fk .openPair{display:flex;width:100%;gap:0}
.fk .openPair img{max-width:49%;max-height:min(75cqw,370px);width:auto;height:auto;object-fit:contain;box-shadow:0 4px 11px #4e32242a}
.fk .openPair img:first-child:not(:only-child){transform:rotate(-3deg)}
.fk .openPair img:only-child{max-width:96%}
.fk .shelf{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px 18px;margin:23px 0}
.fk .shelf button{display:block;text-align:left;min-width:0}
.fk .firstAlbums{text-align:center;display:flex;flex-direction:column;align-items:center;padding-top:clamp(8px,2.4dvh,28px)}
.fk .firstAlbums h2{font-size:clamp(36px,11.4cqw,52px);letter-spacing:-.04em}
.fk .firstAlbums em{display:block;color:#70534a;font-size:clamp(18px,5.4cqw,24px);margin-top:5px}
.fk .firstAlbums .primary{margin:clamp(15px,3.2dvh,34px) 0 clamp(22px,4.4dvh,49px);min-height:clamp(48px,6.6dvh,61px);font-size:1.12em;width:95%}
.fk .firstAlbums .primary span{font-size:1.36em;font-weight:400;line-height:1}
.fk .firstAlbums h3{display:flex;align-items:center;width:100%;gap:13px;font-size:clamp(22px,6.7cqw,32px)}
.fk .firstAlbums h3:before,.fk .firstAlbums h3:after{content:'';flex:1;background:#bc9a6d75;height:1px}
.fk .firstAlbums p{font-size:.9em;color:#705b50;margin:6px auto 0}
.fk .inspiration{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(14px,2.8dvh,26px) 3.6cqw;width:100%;margin:clamp(14px,2.7dvh,27px) 0}
.fk .inspiration button{min-width:0;display:block;text-align:left;width:100%}
.fk .inspiration button:active .boundBook{transform:translateY(2px)}
.fk .inspiration .boundBook .foilFrame{outline-offset:-3px}
.fk .inspiration .boundBook .foilFrame.medium span{font-size:12.45cqw}
.fk .demoAlbums{font-size:.88em;color:#706253;display:flex;margin-inline:auto;gap:4px}
.fk .demoAlbums svg{height:1.1em}
.fk .firstAlbums+.otherLink{color:var(--accent);border-block:1px solid #d5c8b7}
.fk .demoShelf em{display:block;text-align:center;margin-bottom:18px}
.fk .albumStart h2{font-size:clamp(29px,8.6cqw,40px)}
@media(max-height:690px){.fk:has(.firstAlbums){padding-block:5px}.fk:has(.firstAlbums) .strap{margin:3px 0 7px}.fk .firstAlbums{padding-top:2px}.fk .firstAlbums .primary{margin:12px 0 14px;min-height:44px}.fk .firstAlbums p{margin-top:3px;font-size:.81em}.fk .inspiration{margin-block:12px 8px;gap:13px 3.5cqw}}
.fk .shelf .countLabel{display:block;color:#716057;text-align:center;margin-top:8px;font-size:.88em}
.fk .albumStart{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
.fk .albumStart button{width:auto;margin:0;font-size:.93em;min-height:44px}
.fk .emptyAlbum{text-align:center;padding:0 6px}
.fk .emptyAlbum .album{width:min(38vw,22dvh,148px);margin:14px auto 24px}
.fk .album span.longAlbum{font-size:.94em;line-height:1.04;gap:4px}
.fk .album span.longAlbum svg{display:none}
.fk .emptyAlbum p{margin:8px 0 16px}
.fk .emptyAlbum select{display:block;width:100%;border:1px solid #67403155;background:#fffcf6;color:inherit;padding:12px;border-radius:12px;font:inherit;text-overflow:ellipsis}
.fk .emptyAlbum .primary:disabled{opacity:.55}
.fk .group{background:#fffcf699;border:1px solid #63473129;border-radius:15px;overflow:hidden;padding:0 13px;margin:16px 0}
.fk .mySetup{margin:13px 0 18px}
.fk .mySetup label[for]{display:block;border:0;padding:0;min-height:auto;font-size:.92em;font-weight:550}
.fk .mySetup .childToggle{border-bottom:0;padding-bottom:3px;min-height:44px}
.fk .mySetup small,.fk .tourPreview small{line-height:1.45}
.fk .mySetup input[type=text]{font-size:16px;margin-bottom:6px}
.fk .tourPreview select{width:100%;margin:7px 0 3px;padding:12px 8px;min-width:0;font:inherit;font-size:.92em;color:inherit;background:#fffcf6;border:1px solid #67403155;border-radius:10px}
.fk .tourPreview label{display:block;min-height:auto;border:0;font-size:.92em;padding:12px 0 0}
.fk .tourPreview small{margin:10px 0 14px}
.fk .tourPreview .row{justify-content:space-between}
#aboutFold summary{cursor:pointer;padding:15px 0;color:var(--ink);font-weight:550}
#aboutFold summary span{float:right;font-size:.88em;color:#755e50}
#accountAccess{padding:9px 0}
#accountAccess [role=status]{font-size:.92em;line-height:1.45}
#accountAccess strong{display:block;color:var(--accent-deep);padding:10px;font-size:1.4em}
.fk .group h3{background:#ebeddf;font-size:1.3em;padding:8px 13px;margin:0 -13px}
.fk .center{text-align:center}
.fk .account{width:min(36%,145px);border-radius:24%;margin:12px auto}
.fk .center p{font:italic 600 1.55em var(--serif);margin:12px 0 24px}
.fk .btnlink{font-size:.95em;text-decoration:underline;color:var(--accent)}
.fk progress{width:100%;accent-color:var(--accent);margin-top:8px}
.fk .notice{font-size:.88em;background:#eceddf;color:#414c35;padding:12px;margin:12px 0;border-radius:10px}
@media(max-width:350px){.fk .seg svg{display:none}.fk .tile span{font-size:.72em}}
`
document.head.append(style)
let filter=0,query='',sent=false,ai=true,theme=0
const accents=['rose','sage','espresso']
const preferences=()=>window.previewPreferences?.get()||{}
window.applyPreviewSettings=()=>{
 const pref=preferences()
 theme=Math.max(0,accents.indexOf(pref.accent))
 document.documentElement.dataset.accent=accents[theme]
 window.fkReduce=!!pref.reduceMotion
 ai=pref.suggestions!==false
}
const icons={pin:'M6 3H18L16 6V12L20 16H4L8 12V6ZM12 16V22',up:'M5 11L12 4L19 11M12 4V20',down:'M5 13L12 20L19 13M12 4V20',back:'M15 3L6 12l9 9',right:'M9 3l9 9-9 9',heart:'M12 21S2 14 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-10 13-10 13Z',mail:'M2 5H22V19H2ZM2 5L12 13 22 5',send:'M21 3L3 11l8 3 3 7ZM11 14L21 3',gear:'M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2M12 6A3 3 0 1 1 12 12A3 3 0 1 1 12 6M5 19Q12 8 19 19',tree:'M12 1L6 9h3l-5 5h4l-6 6h20l-6-6h4l-5-5h3ZM12 20v3',cake:'M3 11H21V21H3ZM7 7V11M12 7V11M17 7V11M3 15q3 4 6 0q3 4 6 0q3 4 6 0M7 3v1M12 3v1M17 3v1'}
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[n]+'"/></svg>'
const esc=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const mark='mark.jpg'
const brand=()=>'<div class="strap"><img style="width:2.55em;border-radius:0" src="'+mark+'" alt=""><b>Fold <i>&amp;</i> Keep</b><button data-r="settings" aria-label="Settings">'+icon('gear')+'</button></div>'
const next='<span class="trail">'+icon('right')+'</span>'
const senders=c=>c.senders??[c.sent?c.otherPerson:c.sender].filter(Boolean)
// Display names and array offsets can both change on restore. A section key
// prevents an old card from being assigned to a namesake after deletion.
const childKeys=[[],[]]
const keys=()=>childKeys[+!!window.isDemo]
const childKey=i=>keys()[i]??=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
const childFor=c=>c.recipientKey?keys().indexOf(c.recipientKey):-1
const recipient=c=>c.sent?c.sender:window.FamilyAlbums.current().children[childFor(c)]||c.otherPerson
window.cardRecipient=c=>!c.sent&&c.recipientKey&&!families.enabled()?'':recipient(c)
function recipientChooser(form,card){
 const select=form.querySelector('#fk-recipient'),note=form.querySelector('#fk-retained')
 let retained=!card.sent&&card.otherPerson||'',priorIndex=card.recipientChild??null
 let choice=card.sent||(!retained&&!card.recipientKey)?'me':card.recipientKey||'legacy'
 const refresh=()=>{
  const children=window.FamilyAlbums.current().children
  select.replaceChildren(new Option('Me','me'))
  let active=choice==='me'?'me':''
  if(families.enabled())children.forEach((name,i)=>{
   const value='child:'+i
   select.add(new Option(name,value))
   if(choice===childKey(i)){active=value;retained=name;priorIndex=i}
  })
  if(families.enabled())select.add(new Option('Add a new child','add-child'))
  select.value=active
  note.hidden=!!active
  note.textContent=active?'':'Keeping '+retained+'. Choose a recipient to change it.'
  select.classList.toggle('unlisted',!active)
 }
 select.onchange=()=>{
  if(select.value==='add-child'){
   // An action isn't a recipient. Keep the prior choice through Cancel,
   // Android Back, validation errors and automatic draft checkpoints.
   refresh()
   window.FamilyAlbums.addChild(index=>{
    choice=childKey(index)
    refresh()
    form.querySelector('#fk-children')?.refreshFamily?.()
    select.dispatchEvent(new Event('change',{bubbles:true}))
   },undefined,undefined,{recipient:true})
   return
  }
  priorIndex=select.value==='me'?null:+select.value.slice(6)
  choice=priorIndex===null?'me':childKey(priorIndex)
  retained=priorIndex===null?'':select.selectedOptions[0].textContent
  note.hidden=true;select.classList.remove('unlisted')
 }
 refresh()
 form.refreshRecipients=refresh
 return ()=>{
  const i=keys().indexOf(choice),name=window.FamilyAlbums.current().children[i]
  if(choice==='me')return {otherPerson:'',recipientKey:null,recipientChild:null}
  if(name)return {otherPerson:name,recipientKey:choice,recipientChild:i}
  return {otherPerson:retained,recipientKey:choice==='legacy'?null:choice,recipientChild:priorIndex}
 }
}
const joinNames=(names,and=' & ')=>names.length>1?names.slice(0,-1).join(', ')+and+names.at(-1):names[0]||'Unknown'
const displayName=c=>c.sent?recipient(c):joinNames(senders(c))
window.cardByline=c=>(c.sent?'To ':'From ')+displayName(c)
const who=c=>esc(window.cardByline(c))
const unique=values=>{
 const labels=new Map()
 for(const text of values)if(text&&!labels.has(text.toLowerCase()))labels.set(text.toLowerCase(),text)
 return [...labels.values()]
}
const albumsOf=c=>c.albums??(c.album?[c.album]:[])
const grouped=c=>albumsOf(c).length?albumsOf(c):['Other']
const peopleOf=c=>unique([...senders(c),window.cardRecipient(c)])
// Preserve the legacy primary contact (recipient for sent cards) and track each
// sender separately. Never split names at punctuation or conjunctions.
window.cardContacts=(outgoing,primary,other,extra=[])=>{
 const names=unique([outgoing?other:primary,...extra].map(n=>n?.trim()))
 if(!outgoing&&!names.length)names.push('Unknown')
 return {sent:outgoing,senders:names,sender:outgoing?(primary.trim()||'Unknown'):names[0],otherPerson:outgoing?(names[0]||''):(other||'').trim()}
}
const albumName=text=>text.trim().replace(/\s+/g,' ').normalize('NFC')
const ownAlbums=new Set(),sampleAlbums=new Set(['Christmas','Birthdays','Our wedding','Family'])
let sessionAlbums=ownAlbums
window.chooseSectionState=demo=>{
 sessionAlbums=demo?sampleAlbums:ownAlbums
 filter=3;query='';sent=false
}
const inspiration=[
 ['Birthdays','cake','rose'],['Christmas','tree','forest'],['Family','house','denim'],
 ['Weddings','rings','violet'],['Anniversaries','flutes','plum'],['Special moments','butterfly','teal']
].map(([name,motif,color])=>({name,look:{motif,color,original:false}}))
const compareAlbumNames=new Intl.Collator(undefined,{sensitivity:"base",numeric:true}).compare
const families=window.FamilyAlbums
window.starterCovers=()=>inspiration.map(({name,look})=>({name,html:AlbumCovers.cover(name,look)}))
window.createStarterAlbum=(title,childNames=[])=>{
 if(window.isDemo)return null
 const kids=families.current().children
 const count=kids.length
 const names=unique(childNames.map(name=>albumName(name).slice(0,36)).filter(name=>name&&!/^(all|my) albums$/i.test(name)))
 const children=names.map(childIndex).sort((a,b)=>a-b)
 const name=albumName(title||'').slice(0,48)
 let id=null,changed=kids.length!==count
 if(name&&name.toLowerCase()!=='other'){
  const group={name,children},all=allAlbums()
  id=families.existing(group,all)
  if(!id){
   id=families.allocate(name,all)
   ownAlbums.add(id)
   families.put(id,group)
   const suggestion=inspiration.find(item=>item.name.toLowerCase()===name.toLowerCase())
   if(suggestion)AlbumCovers.save(id,suggestion.look)
   changed=true
  }
 }
 if(changed)albumsChanged()
 return id
}
const allAlbums=()=>unique([...sessionAlbums,...window.cards.flatMap(albumsOf)])
const fieldsOf=c=>({
 Album:grouped(c).map(id=>families.label(id)),Year:[c.date?.slice(0,4)||c.year||'Undated'],Occasion:[c.occasion],Event:[c.event],
 Person:peopleOf(c),Relationship:[c.relationship],Tag:c.tags||[]
})
const editGlyph='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l5-1L21 7l-4-4L5 15z M14 6l4 4"/></svg>'
const fieldStyle=document.createElement('style')
fieldStyle.textContent=`
.fk .editMeta{font-size:.92em;color:var(--accent-deep);gap:7px;min-height:44px}
.fk .editMeta svg{width:1.15em}
.fk .thankItem{flex:1;min-width:0}
.fk .noteMode{margin:12px 0}
.fk .noteMode button{padding:5px 7px;line-height:1.28}
.fk .noteChecks{display:flex;flex-wrap:wrap;gap:0 12px;border-radius:12px;background:#f0ede3;margin-top:8px;padding:8px 11px 1px}
.fk .noteChecks small{flex-basis:100%}
.fk .noteChecks label,.fk .noteTools label,.fk .noteCheck{min-height:44px;width:auto;gap:6px;border:none;padding:4px 0;font-size:.92em;min-width:0}
.fk .noteChecks label{max-width:100%}
.fk .noteTools{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px}
.fk .noteTools button{flex:none}
.fk .noteEditor textarea{margin:12px 0 0;font-size:1.15em}
.fk .noteEditor .group{margin:10px 0}
.fk .noteEditor .noteCount{color:var(--sage);text-align:center;font-size:.92em}
.fk .noteEditor .group small:not(:empty){padding-bottom:10px}
.fk #fk-thanksMode small{margin:8px 0}
.fk .thankItem .row{border:0;padding-bottom:0}
.fk .thankActions{display:flex;align-items:center;justify-content:space-between;gap:6px;border-bottom:1px solid #754d3626;padding:2px 0 5px}
.fk .thankActions .editMeta{font-size:clamp(13px,3.8vw,15px);gap:5px}
.fk .thankActions [data-write]{background:#f4e5dc;border-radius:22px;padding:0 12px;font-weight:550}
@media(max-width:350px){.fk .thankActions [data-write]{padding:0 8px}}
.fk .tile .fav{bottom:51px}
.fk .tile .editMeta{font-size:.77em;min-height:41px;width:100%;gap:5px;color:var(--accent-deep)}
.fk .tile .editMeta svg{width:1.14em}
.fk .tile em{min-height:1.25em}
.fk .grid{row-gap:7px}
.fk .filters{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.fk .filters select{max-width:100%;min-width:0;background:#fffaf4;border:1px solid #815b4655;color:#644841;border-radius:20px;padding:8px;font:inherit;font-size:.88em}
.fk summary{cursor:pointer;color:#754648;padding:5px 0}
.fk .albumPicker{border:1px solid #67403155;background:#fffcf6;border-radius:14px;overflow:hidden;margin:7px 0}
.fk .albumPicker:focus-within{border-color:var(--accent)}
.fk .albumPicker button:focus-visible{outline-offset:-3px}
.fk #fk-toggle{width:100%;text-align:left;padding:12px;min-height:50px;color:var(--accent-deep);gap:10px}
.fk #fk-toggle span{flex:1;overflow-wrap:anywhere;line-height:1.35}
.fk #fk-toggle svg{width:20px}
.fk #fk-toggle svg:last-child{transform:rotate(90deg)}
.fk #fk-toggle[aria-expanded=true]{background:var(--accent-soft)}
.fk #fk-toggle[aria-expanded=true] svg:last-child{transform:rotate(-90deg)}
.fk #fk-options{max-height:clamp(110px,29dvh,260px);overflow-y:auto;overscroll-behavior:contain}
.fk #fk-options label{min-height:47px;padding:7px 14px;gap:11px;cursor:pointer;overflow-wrap:anywhere}
.fk #fk-options label:focus-within{background:#f9eee7}
.fk #fk-options input{margin:0;accent-color:var(--accent);width:21px;height:21px}
.fk #fk-new{color:var(--accent-deep);border-top:1px solid #71483627;width:100%;font-weight:600;min-height:48px;justify-content:flex-start;padding:0 12px}
.fk #fk-new span{font-size:1.4em}
.fk #fk-create{padding:10px 12px;background:#fcf4ef;border-top:1px solid #71483627}
.fk #fk-create input{margin-bottom:4px}
.fk #fk-create .pair{justify-content:flex-end;gap:10px}
.fk #fk-create #fk-add{background:var(--accent);color:white;border:0;padding:0 20px}
.fk #fk-create #fk-abort{border:0}
.fk #fk-error{color:#923e44}
.fk #fk-error:empty{display:none}
.fk .albumPicker,.fk #fk-create{scroll-margin-bottom:78px;scroll-margin-top:10px}
.fk .fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 10px}
.fk .editor input:not([type=checkbox]){font-size:16px;max-width:100%;padding:10px}
.fk .editor .pair input{flex:1;margin:0}
.fk .editor .pair button{font-size:.95em;color:var(--accent);border:1px solid;border-radius:24px;padding:0 12px}
.fk .editor h3{margin-top:12px}
.fk #fk-mailing{background:var(--accent-soft);padding:10px 12px;border-radius:15px;margin-bottom:14px}
.fk #fk-mailing h3{margin:0 0 6px}
.fk #fk-mailing select{display:block;width:100%;min-height:46px;font:inherit;color:var(--ink);border:1px solid #67403155;padding:6px;border-radius:10px;background:#fffcf6;min-width:0}
.fk #fk-mailing fieldset{margin:0;border:0;padding:2px;min-width:0}
.fk #fk-mailing fieldset legend{display:none}
.fk #fk-mailing .lead{width:70px;margin:0}
.fk #fk-mailing fieldset label{display:flex;flex-wrap:wrap;border:0;gap:7px}
.fk #fk-mailing .sendWho small{margin:2px 0}
.fk #fk-mailing .fields{margin:6px 0}
.fk #fk-mailing textarea{margin-bottom:5px}
.fk .listShortcut{border:1px solid var(--accent);border-radius:26px;margin-top:12px;padding:0 14px;display:flex;width:100%;color:var(--accent)}
.fk #fk-names{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start}
.fk #fk-names>div{min-width:0}
.fk #fk-names>div>span[id^=label-]{display:block;margin-bottom:7px}
.fk #fk-names #fk-recipient,.fk #fk-names input:not([type=checkbox]){display:block;box-sizing:border-box;width:100%;height:46px;min-height:46px;min-width:0;margin:0;padding:0 10px;border-radius:10px;border:1px solid #67403155;background:#fffcf6;color:inherit;font:500 16px/1.2 Body,sans-serif;text-overflow:ellipsis}
.fk #fk-names #fk-recipient,.fk #fk-names .named input:not([type=checkbox]){appearance:none;padding-right:35px}
.fk #fk-retained{font-size:.8em;color:#674d44}
.fk #fk-picker,.fk #fk-names .named{position:relative;display:block;margin:0 0 5px}
.fk #fk-picker:has(.unlisted)::after{content:'Change…';position:absolute;inset:50% auto auto 10px;transform:translateY(-50%);pointer-events:none;color:#714f40}
.fk #fk-picker::before,:is(.fk,.fks) .showSenders::before{content:'';position:absolute;right:13px;top:17px;width:7px;height:7px;border:solid var(--ink);border-width:0 1.7px 1.7px 0;transform:rotate(45deg);pointer-events:none}
:is(.fk,.fks) .showSenders[aria-expanded=true]::before{top:21px;transform:rotate(225deg)}
:is(.fk,.fks) .showSenders,.fk .removeSender{position:absolute;top:1px;right:1px;width:36px;min-width:36px;height:44px;color:#8c4545;font-size:1.26em;border-radius:10px}
:is(.fk,.fks) .showSenders::before{right:12px;top:16px}
.fk .removeSender{left:1px;right:auto}
.fk #fk-names .named:has(.removeSender:not([hidden])) input:not([type=checkbox]){padding-left:34px}
:is(.fk,.fks) .named:has(.showSenders[aria-expanded=true]) input{outline:2px solid var(--accent)}
:is(.fk,.fks) .senderChoices{position:absolute;z-index:6;left:0;top:calc(100% + 5px);width:calc(200% + 10px);max-height:min(286px,38dvh);overflow-y:auto;overscroll-behavior:contain;background:#fffaf4;box-shadow:0 6px 22px #4e322b2e;border:1px solid #67403130;border-radius:13px;padding:4px}
:is(.fk,.fks) .senderChoices.above{top:auto;bottom:calc(100% + 5px)}
.fk #fk-senderColumn.sent .senderChoices{left:auto;right:0}
:is(.fk,.fks) .senderChoices [role=option]{display:flex;align-items:center;text-align:left;justify-content:start;min-height:46px;border-radius:9px;padding:6px 12px;cursor:pointer;gap:8px;overflow-wrap:anywhere}
:is(.fk,.fks) .senderChoices [aria-selected=true]::after{content:'✓';margin-left:auto;color:var(--accent)}
:is(.fk,.fks) .senderChoices [data-active],:is(.fk,.fks) .senderChoices [role=option]:hover{background:var(--accent-soft)}
:is(.fk,.fks) .senderChoices [data-new-name]{color:var(--accent-deep);font-weight:600;border-bottom:1px solid #67403128}
:is(.fk,.fks) .senderChoices [aria-disabled=true]{color:#826e63;cursor:default}
.fk #fk-addSender{min-height:44px;color:var(--accent-deep);font-size:.92em;justify-content:start;padding:0 2px}
.fk #fk-extras small{margin-top:3px}
.fk .thankItem .row>div,.fk .box .row>div{min-width:0;overflow-wrap:anywhere}
.fk .tile span{line-height:1.3}

.fk .savebar{position:sticky;bottom:0;background:#fcf6efeb;backdrop-filter:blur(8px);padding:4px 0;z-index:3}
.fk .savebar .primary{margin:4px 0}
.fk.editing{padding-bottom:max(5px,env(safe-area-inset-bottom))}
.fk .editor small{margin-bottom:10px}
.fk .editor textarea{font:inherit}
.fk .editor .bar{margin-bottom:4px}
.fk .editor .bar.canPause{grid-template-columns:44px 1fr 86px}
.fk .editor .bar .pauseEditor{font-size:14px;font-weight:600}
@media(max-width:380px){.fk .editor .bar.canPause h2{font-size:1.52em}}
.fk .batchSummary{display:flex;justify-content:safe center;gap:8px;overflow-x:auto;padding-block:6px}
.fk .batchSummary button{flex:none;flex-direction:column;gap:4px;width:clamp(57px,18vw,82px);font-size:.77em}
.fk .batchSummary img{width:auto;height:auto;max-width:100%;max-height:clamp(68px,10dvh,102px);margin:auto;object-fit:contain;box-shadow:0 2px 6px #371a121f;border-radius:4px}
.fk .batchSummary+small{text-align:center;display:block}
.fk dialog.batchPhoto{padding:10px;border:none;border-radius:16px;background:var(--paper,#fff9f3);width:min(96vw,800px);margin:auto;max-height:96dvh}
.fk .batchPhoto::backdrop{background:#251710dc}
.fk .batchPhoto div{height:calc(94dvh - 100px);overflow:auto}
.fk .batchPhoto div button,.fk .batchPhoto div img{display:block;width:100%;height:100%;object-fit:contain;max-width:none;max-height:none}
.fk .batchPhoto div button.zoomed{width:230%;height:auto}
.fk .batchPhoto div .zoomed img{height:auto}
.fk .batchPhoto .primary{margin:8px auto 0}
.fk .editor .bar img{width:auto;height:auto;max-width:36px;max-height:48px;object-fit:contain;justify-self:center}
`
document.head.append(fieldStyle)
// Adapt to sender changes without committing a list entry before Save.
const nextChristmas=()=> 'christmas-'+(new Date().getFullYear()+1)
const mailingKey=(id,name)=>id+'|'+name.toLowerCase()
function mailingEditor(root,initial=[]){
 const staged=new Map(initial.map(item=>[mailingKey(item.id,item.name),{...item}]))
 let names=[],target='',manual=false
 const box=root.querySelector('.mailOptions'),select=root.querySelector('select')
 const show=()=>{
  box.replaceChildren()
  if(!names.length){box.innerHTML='<small>Enter the sender’s name above to add them to a list.</small>';return}
  for(const name of names){
   const key=mailingKey(target,name),member=window.getSending(target,name)
   const record=staged.get(key)||member||window.sendingContact(name)||{}
   const item=document.createElement('div')
   const birthday=target==='birthday'
   const [m,d]=(record.birthday||'-').split('-')
   const options=(count,selected,month=false)=>Array.from({length:count},(_,i)=>{
    const val=String(i+1).padStart(2,'0')
    const label=month?new Date(2000,i,1).toLocaleString('en',{month:'short'}):val
    return '<option value="'+val+'" '+(val===selected?'selected':'')+'>'+label+'</option>'
   }).join('')
   item.innerHTML='<label class="sendWho"><input type="checkbox" class="sendCheck">'+
      '<span>'+esc(name)+(member?'<small>Already on this list</small>':'')+'</span></label>'+
      '<fieldset hidden><legend>'+esc(name)+'</legend>'+
      (birthday?'<div class="ownBirthday">Sender’s birthday</div><div class="fields">'+
      '<select aria-label="Birth month" class="birthMonth"><option value="">Month</option>'+options(12,m,true)+'</select>'+
      '<select aria-label="Birth day" class="birthDay"><option value="">Day</option>'+options(31,d)+'</select></div>'+
      '<small>Use their own birthday, not the card date. You can add it later.</small>'+
      '<label>Remind me <input type="number" aria-label="Reminder lead in days" min="-1" max="365" value="'+esc(record.reminder??7)+'" class="lead"> days before</label><small>Use 0 for the day itself or −1 to turn off.</small>':'')+
      (birthday?'':'<label>Reminder · optional<input class="mailSendOn" type="date" min="1900-01-01" max="2200-12-31" value="'+esc(record.sendOn??window.defaultSendDate(target))+'"></label><small>Change or clear this date for '+esc(name)+'.</small>')+
      '<span>Mailing address · Optional</span><small>Copy from the envelope</small><textarea rows="4" placeholder="Street, city, postal code, country" aria-label="Mailing address" maxlength="800" class="mailAddress">'+esc(record.address||'')+'</textarea></fieldset>'
   box.append(item)
   const check=item.querySelector('input'),fields=item.querySelector('fieldset')
   check.checked=!!member||staged.has(key)
   check.disabled=!!member
   const month=item.querySelector('.birthMonth'),day=item.querySelector('.birthDay')
   const save=()=>{
    if(!check.checked){staged.delete(key);return}
    const data={id:target,name,address:item.querySelector('.mailAddress').value.trim()}
    if(birthday){
     const isValid=!!month.value===!!day.value&&(!month.value||Number(day.value)<=new Date(2000,Number(month.value),0).getDate())
     day.setCustomValidity(isValid?'':'Choose a valid birthday month and day, or clear both.')
     data.birthday=isValid&&month.value?month.value+'-'+day.value:undefined
     data.reminder=Number(item.querySelector('.lead').value||7)
    }else data.sendOn=item.querySelector('.mailSendOn').value
    staged.set(key,data)
   }
   const expand=()=>{fields.hidden=fields.disabled=!check.checked}
   expand()
   check.onchange=()=>{expand();save()}
   fields.oninput=save
   fields.onchange=save
  }
 }
 select.onchange=()=>{target=select.value;manual=true;show()}
 const update=(values,occasion,cardTitle,sent)=>{
  root.hidden=sent
  if(sent){box.replaceChildren();return}
  names=unique(values.filter(n=>n&&n.toLowerCase()!=='unknown'))
  const type=occasion||cardTitle
  const suggested=/birthday/i.test(type)?'birthday':/christmas|xmas/i.test(type)?nextChristmas():''
  if(!manual)target=suggested||initial[0]?.id||nextChristmas()
  const choices=window.sendingOptions().slice()
  if(!choices.find(o=>o.id===nextChristmas()))choices.unshift({id:nextChristmas(),title:'Christmas '+(new Date().getFullYear()+1)})
  select.innerHTML=choices.map(o=>'<option value="'+esc(o.id)+'">'+esc(o.title)+'</option>').join('')
  select.value=target
  if(!select.value)target=select.value=choices[0].id
  show()
 }
 return {update,read:()=>root.hidden?[]:names.map(name=>staged.get(mailingKey(target,name))).filter(Boolean)}
}
window.applySending=c=>{
 if(!c.sent){
  for(const entry of c.pendingSending||[]){
   const {id,name,...data}=entry
   if(!senders(c).some(n=>n.toLowerCase()===name.toLowerCase()))continue
   window.addToList(id,name,data)
  }
 }
 delete c.pendingSending
}

// Album IDs are stable across renames. Children have stable positions, including
// a hole for each deleted section. Never include portraits or card images here.
const assignments=new Map(),aliases=new Map(),recipients=new Map()
function trackRecipient(card){
 if(!window.isDemo&&card.cloudId&&!card.sent){
  const {recipientChild=null,recipientKey=null,otherPerson=''}=card
  recipients.set(card.cloudId,{recipientChild,recipientKey,otherPerson})
 }
}
function sectionChanged(index){
 const name=families.current().children[index]
 if(name){
  const key=childKey(index)
  for(const card of window.cards)if(!card.sent&&card.recipientKey===key&&card.otherPerson!==name){
   card.otherPerson=name;trackRecipient(card)
  }
  if(!window.isDemo)for(const item of recipients.values())if(item.recipientKey===key)item.otherPerson=name
 }else delete keys()[index]
 panel().querySelector('.editor')?.refreshRecipients?.()
 albumsChanged()
}
const owns=id=>!window.isDemo&&ownAlbums.has(id)
const albumsChanged=()=>{if(!window.isDemo)window.DraftCloud?.saveAlbums()}
const memberChanged=card=>{
 if(window.isDemo||!card.cloudId)return
 assignments.set(card.cloudId,[...albumsOf(card)])
 albumsChanged()
}
function snapshotAlbums(){
 if(window.isDemo)throw Error('Demo albums are separate')
 const family=families.current()
 const albums=Array.from(ownAlbums,id=>{
  const {name,children}=families.metadata(id)
  return {id,name,children:[...children],cover:AlbumCovers.snapshot(id)}
 })
 return {schema:1,children:Array.from(family.children,name=>name||null),albums,
  childKeys:Array.from(family.children,(name,i)=>name?childKey(i):null),recipients:[...recipients],otherCover:AlbumCovers.snapshot('Other'),
  assignments:Array.from(assignments,([key,ids])=>[key,[...ids]]),aliases:[...aliases]}
}
function childIndex(name){
 const children=families.current().children
 const index=children.findIndex(child=>child&&albumName(child).toLowerCase()===albumName(name).toLowerCase())
 return index<0?children.push(name)-1:index
}
const applyAlbums=(card,ids)=>{
 card.albums=unique(ids);card.album=card.albums[0]||''
}
function restoreAlbums(data){
 if(window.isDemo||!data)return
 if(data.schema!==1||!Array.isArray(data.children)||!Array.isArray(data.albums))throw Error('Unsupported album library')
 const prior=snapshotAlbums(),family=families.current(),pictures=new Map(childStore())
 // Install the saved catalog before resolving any locally created items. The
 // same display title can legitimately belong to two independent children.
 keys().length=0
 family.children.length=data.children.length
 for(let i=0;i<data.children.length;i++){
  if(data.children[i]){
   family.children[i]=data.children[i]
   if(data.childKeys?.[i])keys()[i]=data.childKeys[i]
   else childKey(i)
  }
  else delete family.children[i]
 }
 ownAlbums.clear();family.albums.clear();childStore().clear()
 assignments.clear();aliases.clear();recipients.clear()
 for(const [key,item] of data.recipients||[])recipients.set(key,item)
 const put=({id,name,children,cover})=>{
  ownAlbums.add(id)
  family.albums.set(id,{name,children:children.filter(i=>Number.isInteger(i)&&family.children[i])})
  AlbumCovers.save(id,cover||{original:true})
 }
 data.albums.forEach(put)
 AlbumCovers.save('Other',prior.otherCover||data.otherCover||{original:true})
 for(const [key,ids] of data.assignments||[])assignments.set(key,ids)
 for(const [key,id] of data.aliases||[])aliases.set(key,id)
 const indices=prior.children.map((name,i)=>{
  if(!name)return null
  const to=childIndex(name)
  if(!keys()[to])keys()[to]=prior.childKeys[i]
  if(pictures.has(String(i)))childStore().set(String(to),pictures.get(String(i)))
  return to
 })
 if(Array.isArray(family.active))family.active=family.active.map(i=>indices[i]).filter(Number.isInteger)
 const localIds=new Map()
 for(const album of prior.albums){
  const metadata={name:album.name,children:album.children.map(i=>indices[i]).filter(Number.isInteger)}
  const known=[...ownAlbums]
  const id=families.existing(metadata,known)||families.allocate(album.id,known)
  put({...metadata,id,cover:album.cover})
  localIds.set(album.id,id)
 }
 const resolve=id=>localIds.get(id)||id
 for(const [key,ids] of prior.assignments)assignments.set(key,ids.map(resolve))
 for(const [key,id] of prior.aliases)aliases.set(key,resolve(id))
 const remap=card=>{
  if(card.recipientKey){
   const i=indices[prior.childKeys.indexOf(card.recipientKey)]
   if(Number.isInteger(i)){card.recipientChild=i;card.recipientKey=childKey(i)}
  }
 }
 for(const [key,item] of prior.recipients){remap(item);recipients.set(key,item)}
 for(const card of window.cards){
  remap(card)
  if(card.recipientKey)trackRecipient(card)
  applyAlbums(card,assignments.get(card.cloudId)||albumsOf(card).map(resolve))
 }
}
function restoreScanAlbums(state,source=''){
 if(window.isDemo)return
 const mapped=new Map()
 let dirty=false
 for(const {id,name,children=[],cover,catalog} of state.albumRecords||[]){
  if(!id||id==='Other')continue
  // Older scan documents used album titles as identifiers, so two sources
  // could each have a different “Birthday”. Keep that mapping after edits.
  const key=JSON.stringify([source,id])
  const resolved=catalog?id:aliases.get(key)
  if(owns(resolved)){mapped.set(id,resolved);continue}
  const metadata={name:name||id,children:[...new Set(children.filter(Boolean).map(childIndex))]}
  const known=[...ownAlbums],existing=families.existing(metadata,known)
  const target=existing||families.allocate(id,known)
  mapped.set(id,target)
  if(!existing){
   families.current().albums.set(target,metadata);ownAlbums.add(target)
   if(cover)AlbumCovers.save(target,cover)
   dirty=true
  }
  if(!catalog&&source){aliases.set(key,target);dirty=true}
 }
 const resolve=id=>mapped.get(id)||id
 for(const card of [...(state.completed||[]),...(state.queue||[]),state.details]){
  if(!card)continue
  if(!card.sent){
   if(recipients.has(card.cloudId))Object.assign(card,recipients.get(card.cloudId))
   const index=childFor(card)
   if(index>=0){card.recipientChild=index;card.otherPerson=families.current().children[index]}
  }
  const ids=assignments.get(card.cloudId)||albumsOf(card).map(resolve)
  if(ids.length||card.album||card.albums)applyAlbums(card,ids)
  for(const id of ids)if(id!=='Other'&&!owns(id)){ownAlbums.add(id);dirty=true}
 }
 state.initialAlbum=resolve(state.initialAlbum)
 if(dirty)albumsChanged()
}
window.albumLibrary={snapshot:snapshotAlbums,restore:restoreAlbums,restoreScan:restoreScanAlbums,changed:albumsChanged,sectionChanged,owns}
window.restoreScanAlbums=restoreScanAlbums
// Sender order can change. Match people by normalized name, never position,
// and keep the shared and individual drafts independent.
const senderKey=name=>name.trim().replace(/\s+/g,' ').normalize('NFC').toLowerCase()
const greeting=name=>'Dear '+name+','
function thankYouState(card){
 const names=unique(senders(card).map(name=>name.trim().replace(/\s+/g,' ').normalize('NFC')).filter(Boolean))
 if(!names.length)names.push('Unknown')
 const previous=card.thankNotes
 const mode=previous?.mode==='individual'?'individual':'shared'
 const copy=(prior,name)=>{
  const note={name,sent:!!prior?.sent}
  if(typeof prior?.text==='string'){
   note.text=prior.text
   const old=greeting(prior.name)
   if(name!==prior.name&&note.text.startsWith(old))note.text=greeting(name)+note.text.slice(old.length)
  }
  return note
 }
 const shared=copy(previous?.shared||{sent:card.thanked},joinNames(names,' and '))
 if(previous?.names&&names.some(n=>!previous.names.some(m=>senderKey(m)===senderKey(n))))shared.sent=false
 const priorNotes=new Map([...(previous?.inactive||[]),...(previous?.individual||[])].map(note=>[senderKey(note.name),note]))
 const individual=names.map(n=>{
  const note=copy(priorNotes.get(senderKey(n)),n)
  priorNotes.delete(senderKey(n))
  return note
 })
 // Preserve a written or sent note when its sender is removed and later
 // restored. Inactive notes never contribute to progress or another greeting.
 const inactive=[...priorNotes.values()].filter(note=>note.sent||note.text)
 const entries=mode==='shared'?[shared]:individual
 const record={names,mode,shared,individual,inactive}
 return {record,mode,entries,total:entries.length,done:entries.filter(e=>e.sent).length}
}
window.thankYouState=thankYouState
window.thankYouPendingCount=()=>window.cards.reduce((count,c)=>{
 if(c.sent||!c.thank)return count
 const {done,total}=thankYouState(c)
 return count+total-done
},0)
function saveThanks(card,record){
 card.thankNotes=record
 const {done,total}=thankYouState(card)
 card.thanked=!!card.thank&&done===total
 if(!window.isDemo&&card.cloudId)window.DraftCloud?.saveThankYou?.(card)
}
const noteCount=({done,total})=>done+' of '+total+' '+(total===1?'thank-you':'thank-yous')+' sent'
const modePicker=({record,mode})=>record.names.length<2&&mode==='shared'&&!record.individual.some(item=>item.text||item.sent)?'':'<div class="seg noteMode" role="group" aria-label="Thank-you style">'+
 [['shared','One shared note'],['individual','Individual notes']].map(([value,label])=>'<button type="button" data-mode="'+value+'" aria-pressed="'+(value===mode)+'">'+label+'</button>').join('')+'</div>'
const sentBox=(entry,i)=>'<label class="noteCheck"><input data-note-sent="'+i+'" type="checkbox" '+(entry.sent?'checked':'')+'>Sent to '+esc(entry.name)+'</label>'
// Mutations stay inside the form until the user applies their changes.
function setupThankEditor(card,q,names){
 const area=q('thanksMode')
 let working=card.thankNotes
 const read=()=>thankYouState({...card,senders:names(),thankNotes:working})
 function refresh(){
  const state=read()
  area.hidden=!q('thank').checked
  q('done').parentElement.hidden=state.mode==='individual'&&!area.hidden
  q('done').checked=state.done===state.total&&q('thank').checked
  area.innerHTML=modePicker(state)+(state.mode==='individual'?'<small>'+noteCount(state)+'</small>'+state.entries.map(sentBox).join(''):'')
 }
 area.onclick=e=>{
  const b=e.target.closest('[data-mode]')
  if(!b)return
  working=read().record;working.mode=b.dataset.mode;refresh()
 }
 area.onchange=e=>{
  if(!e.target.hasAttribute('data-note-sent'))return
  const state=read()
  state.entries[+e.target.dataset.noteSent].sent=e.target.checked
  working=state.record;refresh()
 }
 q('done').onchange=()=>{
  const state=read()
  for(const entry of state.entries)entry.sent=q('done').checked
  working=state.record
  if(q('done').checked)q('thank').checked=true
  refresh()
 }
 q('thank').onchange=refresh
 refresh()
 return {refresh,read}
}
// Both the review shortcut and organizer use the same accessible combobox.
// Read the directory on each opening to include accepted batch senders.
function senderPickerGroup(form,otherNames,earlierCards=()=>[]){
 const host=panel()
 // Keep text entry available for new names. The arrow shows the full
 // current collection even when a group filter is active on People.
 const senderChoices=()=>{
  const directory=window.isDemo?window.FoldPeople.demo:window.FoldPeople
  return directory.list(unique([...window.cards,...earlierCards()].flatMap(peopleOf)),true)
 }
 let closeSender=null
 function mount(row,value){
  row.innerHTML='<input role="combobox" aria-expanded="false" aria-autocomplete="list" maxlength="100" placeholder="Name" autocomplete="off"><button type="button" class="showSenders" aria-haspopup="listbox" aria-expanded="false"></button><button type="button" class="removeSender">×</button><div class="senderChoices" role="listbox" aria-label="People" hidden></div>'
  const name=row.querySelector('input'),toggle=row.querySelector('.showSenders'),menu=row.querySelector('.senderChoices')
  let current=-1,selecting=false
  name.value=value
  const hide=()=>{
   menu.hidden=true;current=-1
   name.removeAttribute('aria-activedescendant')
   for(const el of [name,toggle])el.setAttribute('aria-expanded','false')
   if(closeSender===hide)closeSender=null
  }
  const choose=option=>{
   if(!option||option.hasAttribute('aria-disabled'))return
   hide()
   const fresh=option.hasAttribute('data-new-name')
   selecting=true;name.value=fresh?'':option.textContent
   name.dispatchEvent(new Event('input',{bubbles:true}))
   name.dispatchEvent(new Event('change',{bubbles:true}))
   selecting=false
   if(fresh)name.focus()
   else toggle.focus({preventScroll:true})
  }
  const show=(filter='')=>{
   closeSender?.()
   const key=window.FoldPeople.key
   const choices=senderChoices().filter(person=>key(person).includes(key(filter)))
   if(filter&&!choices.length)return
   const used=new Set(otherNames(name).map(key))
   menu.replaceChildren()
   for(const person of [null,...choices]){
    const option=document.createElement('div')
    option.id=menu.id+'-'+menu.children.length
    option.setAttribute('role','option')
    option.textContent=person||'+ Enter a new name'
    if(!person)option.dataset.newName=''
    else if(used.has(key(person)))option.setAttribute('aria-disabled','true')
    else option.setAttribute('aria-selected',String(key(person)===key(name.value)))
    menu.append(option)
   }
   menu.hidden=false;menu.scrollTop=0;closeSender=hide
   for(const el of [name,toggle])el.setAttribute('aria-expanded','true')
   const top=host.getBoundingClientRect().top+6
   const limit=(form.querySelector('.savebar')||host).getBoundingClientRect()
   const bottom=(form.querySelector('.savebar')?limit.top:limit.bottom)-6
   const bounds=row.getBoundingClientRect()
   const upward=bounds.top-top>bottom-bounds.bottom&&bottom-bounds.bottom<menu.offsetHeight+5
   menu.classList.toggle('above',upward)
   const gap=menu.getBoundingClientRect()
   if(upward&&gap.top<top)host.scrollTop-=Math.min(top-gap.top,Math.max(0,bottom-bounds.bottom))
   if(!upward&&gap.bottom>bottom)host.scrollTop+=Math.min(gap.bottom-bottom,Math.max(0,bounds.top-top))
  }
  name.oninput=()=>{if(!selecting)show(name.value.trim())}
  name.onclick=()=>{if(menu.hidden)show()}
  toggle.onclick=()=>menu.hidden?show():hide()
  menu.onmousedown=e=>e.preventDefault()
  menu.onclick=e=>choose(e.target.closest('[role=option]'))
  row.onkeydown=e=>{
   if(e.key==='Escape'&&!menu.hidden){e.preventDefault();hide();return}
   if(e.key==='Tab'){hide();return}
   if(e.key==='Enter'&&!menu.hidden){e.preventDefault();current>=0?choose(menu.children[current]):hide();return}
   if(!['ArrowDown','ArrowUp'].includes(e.key))return
   e.preventDefault()
   if(menu.hidden)show()
   const delta=e.key==='ArrowDown'?1:-1
   if(current>=0)delete menu.children[current].dataset.active
   if(current<0&&delta===-1)current=0
   do{current=(current+delta+menu.children.length)%menu.children.length}while(menu.children[current].hasAttribute('aria-disabled'))
   const option=menu.children[current]
   option.dataset.active=''
   name.setAttribute('aria-activedescendant',option.id)
   option.scrollIntoView({block:'nearest'})
  }
  return {name,toggle,menu,show}
 }
 return {mount,close:()=>closeSender?.()}
}
window.mountQuickSender=(root,others)=>{
 const row=root.querySelector('.quickName')
 const {mount,close}=senderPickerGroup(root,()=>others)
 const {name,toggle,menu}=mount(row,'')
 row.querySelector('.removeSender').remove()
 name.id='quickSender';name.placeholder='Sender'
 name.setAttribute('aria-labelledby','quickSenderLabel')
 menu.id='quickSenderChoices'
 name.setAttribute('aria-controls',menu.id)
 toggle.setAttribute('aria-controls',menu.id)
 toggle.setAttribute('aria-label','Choose sender from People')
 root.onpointerdown=root.onfocusin=e=>{if(!row.contains(e.target))close()}
}
window.organizeCard=(c,{pending=false,back,save,turn=0,batchAlbums,earlierCards})=>{
 const host=panel()
 let outgoing=!!c.sent
 const stagedAlbums=batchAlbums?.metadata||new Map()
 const choiceText=id=>families.label(id,stagedAlbums)
 const compareChoices=(a,b)=>compareAlbumNames(choiceText(a),choiceText(b))
 const albums=unique([...allAlbums(),...stagedAlbums.keys(),...albumsOf(c)]).sort(compareChoices)
 const selected=new Set(albumsOf(c))
 const field=(id,label,v,attrs='')=>'<div><span id="label-'+id+'">'+label+'</span><input id="fk-'+id+'" value="'+esc(v)+'" aria-labelledby="label-'+id+'" maxlength="100" '+attrs+'></div>'
 const input=(key,title,values)=>field(key,title,c[key],'list="list-'+key+'"')+'<datalist id="list-'+key+'">'+unique(values).map(v=>'<option value="'+esc(v)+'"></option>').join('')+'</datalist>'
 const people=window.cards.flatMap(peopleOf)
 const first=senders(c)[0]||''
 const options=unique(people).map(v=>'<option value="'+esc(v)+'"></option>').join('')
 main('<form autocomplete="off" class="editor"><div class="bar"><button type="button" aria-label="Cancel" id="fk-cancel">'+icon('back')+'</button><h2>'+(pending?'Organize card':'Edit details')+'</h2><img style="transform:rotate('+(turn*90)+'deg)" src="'+esc(c.images[0])+'" alt=""></div>'+
 field('title','Title',c.title)+seg(['Received','Sent'],Number(outgoing))+
 '<div id="fk-names"><div id="fk-senderColumn"><span id="label-sender">Sender</span><div id="fk-senders"></div><button type="button" id="fk-addSender">+ Add sender</button></div>'+
 '<div id="fk-received"><span id="label-recipient">Recipient</span><span id="fk-picker"><select id="fk-recipient" aria-labelledby="label-recipient" aria-describedby="fk-retained"></select></span><span id="fk-retained" hidden></span></div>'+
 field('otherPerson','Recipient',recipient(c),'list="fk-people"')+'</div><datalist id="fk-people">'+options+'</datalist>'+
 '<h3 id="fk-heading">Albums</h3><div class="albumPicker"><button type="button" id="fk-toggle" aria-expanded="false" aria-controls="fk-menu" aria-labelledby="fk-heading fk-selection"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14M7 1h10M3 8h18v13H3zM10 12h4"/></svg><span id="fk-selection"></span>'+icon('right')+'</button>'+
 '<div hidden id="fk-menu"><div id="fk-options" role="group" aria-labelledby="fk-heading"></div>'+
 '<button type="button" id="fk-new" aria-controls="fk-create"><span aria-hidden="true">+</span> Create new album</button>'+
 '<div hidden id="fk-create"><span id="fk-new-label">New album name</span><input id="fk-album" placeholder="e.g. Birthday cards 2026" maxlength="48" aria-labelledby="fk-new-label" aria-describedby="fk-error">'+
 '<small id="fk-error" role="alert"></small><div class="familyPicker" id="fk-children"></div><details id="fk-coverOptions" class="inlineCover"><summary>Choose a cover</summary><div id="fk-coverPicker" class="coverChooser"></div></details><div class="pair"><button type="button" id="fk-abort">Cancel</button><button type="button" id="fk-add">Create</button></div></div></div></div>'+
 '<small id="fk-status" role="status"></small>'+
 '<div class="fields">'+field('date','Date',c.date,'type="date"')+field('year','Or year only',c.year,'inputmode="numeric" pattern="[0-9]{4}" placeholder="YYYY"')+'</div><small>Leave both blank if you’re unsure.</small>'+
 input('occasion','Occasion',['Christmas','Birthday','Wedding','Anniversary','Thank you',...window.cards.map(t=>t.occasion)])+
 '<div id="fk-mailing"><h3>Sending lists</h3><small>Choose who to add for a future card.</small><select aria-label="Sending list"></select><div class="mailOptions"></div></div>'+
 input('event','Event',window.cards.map(t=>t.event))+input('relationship','Relationship',window.cards.map(t=>t.relationship))+
 field('tags','Tags',(c.tags||[]).join(', '),'placeholder="Family, handwritten"')+
 option('Favorite','favorite',c.favorite)+
 '<h3>Memories</h3><textarea rows="3" id="fk-memory" placeholder="A memory or the story behind this card" aria-label="Memory or story">'+esc(c.memory)+'</textarea>'+
 '<div id="fk-extras">'+option('Send a thank-you','thank',c.thank)+'<div id="fk-thanksMode"></div>'+option('Thank-you sent','done',c.thanked)+
 field('gift','Gift',c.gift)+field('reminder','Reminder',c.reminder,'type="date"')+
 '<small>Demo only · No notifications will be sent.</small>'+(pending?'':'<button type="button" id="fk-draft" class="secondary">Write a thank-you</button>')+'</div>'+
 '<div class="savebar"><button class="primary" type="submit">'+(pending?'Apply & review':'Save changes')+'</button></div></form>')
 host.firstElementChild.classList.add('editing')
 const form=host.querySelector('form'),q=k=>form.querySelector('#fk-'+k),val=k=>q(k).value.trim()
 const readRecipient=recipientChooser(form,c)
 const draw=()=>{
  q('selection').textContent=selected.size?[...selected].map(choiceText).join(', '):'Choose albums'
  q('status').textContent=selected.size?'In '+selected.size+' album'+(selected.size===1?'':'s')+'. Deselect all to move to Other.':'No albums selected. This card appears in Other.'
 }
 const stagedCovers=batchAlbums?.covers||new Map()
 let inlinePicker=null,inlineChildren=null
 const appendOption=(a,i)=>{
  const row=document.createElement('label'),check=document.createElement('input')
  check.type='checkbox';check.dataset.choice=i;check.checked=selected.has(a)
  check.onchange=()=>{check.checked?selected.add(a):selected.delete(a);draw()}
  const thumb=document.createElement('span')
  thumb.className='albumMini';thumb.setAttribute('aria-hidden','true')
  thumb.innerHTML=AlbumCovers.cover(a,stagedCovers.get(a),families.metadata(a,stagedAlbums).name)
  thumb.querySelector('.foilFrame span')?.remove()
  row.append(check,thumb,document.createTextNode(choiceText(a)));q('options').append(row)
 }
 albums.forEach(appendOption)
 host.firstElementChild.refreshAlbums=()=>{
  closeSender?.();form.refreshRecipients()
  for(const id of [...allAlbums(),...stagedAlbums.keys()])if(!albums.includes(id))albums.push(id)
  albums.sort(compareChoices)
  q('options').replaceChildren();albums.forEach(appendOption)
 }
 const showMenu=open=>{
  q('menu').hidden=!open;q('toggle').setAttribute('aria-expanded',String(open))
  if(open)q('toggle').parentElement.scrollIntoView({block:'nearest'})
 }
 const setCreating=on=>{
  q('new').hidden=on;q('create').hidden=!on;q('options').hidden=on
  q('error').textContent='';q('album').value=''
  q('coverOptions').open=false
  if(on){
   inlineChildren=families.picker(q('children'),null,false)
   inlinePicker=AlbumCovers.mount(q('coverPicker'),()=>albumName(val('album')))
   q('album').focus();q('create').scrollIntoView({block:'nearest'})
  }
  else q('new').focus({preventScroll:true})
 }
 const add=()=>{
  const text=albumName(val('album'))
  if(!text||text.toLowerCase()==='other'){
   showMenu(true)
   q('error').textContent=text?'Other is automatic. Deselect all albums to use it.':'Enter an album name.'
   q('album').focus();q('create').scrollIntoView({block:'nearest'});return false
  }
  const metadata=inlineChildren(text)
  const existing=families.existing(metadata,albums,stagedAlbums)
  const name=existing||families.allocate(text,albums)
  if(!existing){
   stagedAlbums.set(name,metadata)
   stagedCovers.set(name,inlinePicker.read())
   albums.push(name);albums.sort(compareChoices)
   q('options').replaceChildren();albums.forEach(appendOption)
  }
  selected.add(name);q('options').querySelectorAll('input')[albums.indexOf(name)].checked=true
  setCreating(false);draw();showMenu(false);q('toggle').focus()
  if(existing)q('status').textContent='Existing album selected: '+choiceText(name)
  return true
 }
 q('toggle').onclick=()=>showMenu(q('menu').hidden)
 q('new').onclick=()=>setCreating(true)
 q('abort').onclick=()=>setCreating(false)
 q('add').onclick=add
 q('toggle').parentElement.onkeydown=e=>{
  if(e.key==='Escape'&&!q('menu').hidden){
   e.preventDefault();e.stopPropagation()
   if(!q('create').hidden)setCreating(false)
   else{showMenu(false);q('toggle').focus()}
  }
  if(e.key==='ArrowDown'&&e.target===q('toggle')){
   e.preventDefault();showMenu(true)
   const first=q('create').hidden?q('options').querySelector('input'):q('album')
   first.focus()
  }
  if(e.key==='Enter'&&e.target.type==='checkbox'){e.preventDefault();e.target.click()}
 }
 const mailing=mailingEditor(q('mailing'),c.pendingSending||[])
 const syncMail=()=>mailing.update(senderFields().map(el=>el.value.trim()),val('occasion'),val('title'),outgoing)
 q('title').oninput=q('occasion').oninput=q('senders').oninput=syncMail
 const senderFields=()=>Array.from(q('senders').querySelectorAll('input'))
 const {mount,close:closeSender}=senderPickerGroup(form,name=>senderFields().filter(field=>field!==name).map(field=>field.value),earlierCards)
 const renumber=()=>{
  const rows=Array.from(q('senders').children)
  rows.forEach((row,i)=>{
   const name=row.querySelector('input'),remove=row.querySelector('.removeSender')
   const toggle=row.querySelector('.showSenders'),menu=row.querySelector('[role=listbox]')
   name.id=i?'fk-sender'+(i+1):'fk-sender'
   name.setAttribute('aria-label',i?'Sender '+(i+1):'Sender')
   menu.id=name.id+'-choices'
   name.setAttribute('aria-controls',menu.id)
   toggle.setAttribute('aria-controls',menu.id)
   toggle.setAttribute('aria-label','Choose sender '+(i+1)+' from People')
   remove.hidden=rows.length===1
   remove.setAttribute('aria-label','Remove sender '+(i+1))
  })
  form.querySelector('#label-sender').textContent=rows.length>1?'Senders':'Sender'
 }
 const appendSender=(value='',focus=false)=>{
  const row=document.createElement('div')
  row.className='named'
  const {name,show}=mount(row,value)
  row.querySelector('.removeSender').onclick=()=>{
   closeSender?.();row.remove();renumber();syncMail();thankEditor.refresh();senderFields().at(-1).focus()
  }
  q('senders').append(row);renumber()
  if(focus){name.focus();show()}
 }
 form.addEventListener('pointerdown',e=>{if(!e.target.closest('.named'))closeSender?.()},true)
 form.addEventListener('focusin',e=>{if(!e.target.closest('.named'))closeSender?.()})
 appendSender(first)
 senders(c).slice(1).forEach(n=>appendSender(n))
 q('addSender').onclick=()=>appendSender('',true)
 const direction=()=>{
  form.querySelectorAll('[data-seg]').forEach(n=>{n.type='button';n.setAttribute('aria-pressed',String(+n.dataset.seg===Number(outgoing)))})
  q('senderColumn').classList.toggle('sent',outgoing)
  q('senderColumn').style.order=outgoing?'1':'0'
  q('received').hidden=q('recipient').disabled=outgoing||!families.enabled()
  q('senderColumn').style.gridColumn=!outgoing&&!families.enabled()?'1 / -1':''
  q('otherPerson').parentElement.hidden=q('otherPerson').disabled=!outgoing
  q('extras').hidden=outgoing;syncMail()
 }
 direction();draw()
 host.onclick=e=>{
  const b=e.target.closest('button');if(!b||!host.contains(b))return
  if(b===q('cancel')){e.preventDefault();back();return}
  if('seg'in b.dataset){outgoing=!!Number(b.dataset.seg);direction()}
 }
 q('album').oninput=()=>{q('error').textContent='';inlinePicker?.paint()}
 q('album').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add()}}
 q('date').oninput=()=>{if(val('date'))q('year').value=''}
 q('year').oninput=()=>{if(val('year'))q('date').value=''}
 const thankEditor=setupThankEditor(c,q,()=>senderFields().map(el=>el.value))
 q('senders').addEventListener('input',thankEditor.refresh)
 form.onsubmit=e=>{e.preventDefault();commit(false)}
 if(q('draft'))q('draft').onclick=()=>{if(form.reportValidity())commit(true)}
 const owner=host.firstElementChild
 owner.recoveryDetails=()=>readDetails(false,true)
 owner.stagedAlbums=stagedAlbums
 owner.stagedCovers=stagedCovers
 function readDetails(draft,partial=false){
  const names=senderFields().map(el=>el.value.trim())
  const to=val('otherPerson')
  const contacts=window.cardContacts(outgoing,outgoing?to:names[0],outgoing?names[0]:to,names.slice(1))
  const received=outgoing?{recipientKey:null,recipientChild:null}:readRecipient()
  const updated={...contacts,...received,pendingSending:mailing.read(),title:val('title')||'New card',
    date:val('date'),year:val('year'),occasion:val('occasion'),event:val('event'),relationship:val('relationship'),memory:val('memory'),
    tags:unique(val('tags').split(',').map(s=>s.trim())),albums:[...selected],album:[...selected][0]||'',favorite:q('favorite').checked,
    gift:val('gift'),reminder:val('reminder'),thank:!outgoing&&(draft||q('thank').checked),thanked:!outgoing&&q('done').checked}
  if(!outgoing&&(updated.thank||c.thankNotes||c.thank)){
   const state=thankEditor.read()
   updated.thankNotes=state.record
   updated.thanked=updated.thank&&state.done===state.total
  }
  if(partial){
   updated.title=val('title')
   updated.senders=names
   updated.sender=outgoing?to:names[0]
  }
  return updated
 }
 function commit(draft){
  if(!q('create').hidden&&val('album')&&!add())return
  const updated=readDetails(draft)
  window.confirmAddresses(updated.pendingSending,()=>{
   const commitAlbums=ids=>{
    let changed=false
    for(const a of ids){
     if(!sessionAlbums.has(a))changed=true
     sessionAlbums.add(a)
     if(stagedCovers.has(a)){AlbumCovers.save(a,stagedCovers.get(a));families.put(a,stagedAlbums.get(a))}
    }
    if(changed)albumsChanged()
   }
   if(batchAlbums)batchAlbums.commit=()=>commitAlbums([...stagedAlbums.keys()])
   else commitAlbums(selected)
   save(updated,draft)
  },pending)
 }
}

const date=c=>c.date?new Date(c.date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):esc(c.year||'Undated')
const bar=(title,back='home',card)=>'<div class="bar"><button aria-label="Back" data-r="'+back+'">'+icon('back')+'</button><h2>'+esc(title)+'</h2>'+(card?fav(card):'<span></span>')+'</div>'
const fav=c=>'<button data-f="'+c.id+'" class="fav '+(c.favorite?'active':'')+'" aria-label="Favorite '+esc(displayName(c))+'" aria-pressed="'+!!c.favorite+'">'+icon('heart')+'</button>'
const editButton=(c,label='Edit details')=>'<button class="editMeta" aria-label="Edit details for '+esc(c.title)+'" data-details="'+c.id+'">'+editGlyph+label+'</button>'
const grid=list=>list.length?'<div class="grid">'+list.map(c=>'<div class="tile"><button data-v="'+c.id+'"><img src="'+esc(c.images[0])+'" alt="'+esc(c.title)+'"><span>'+who(c)+'</span><em>'+date(c)+'</em></button>'+fav(c)+editButton(c,'Edit')+'</div>').join('')+'</div>':'<div class="empty"><h3>No matching cards</h3><button data-clear class="btnlink">Show all cards</button></div>'
const box=c=>'<div class="box"><button class="row" data-v="'+c.id+'"><img src="'+esc(c.images[0])+'" alt=""><div><h3>'+who(c)+'</h3><em>'+esc(c.title)+'</em></div>'+next+'</button>'+editButton(c)+'</div>'
const seg=(labels,index)=>'<div class="seg">'+labels.map((n,i)=>'<button data-seg="'+i+'" aria-pressed="'+(i===index)+'">'+n+'</button>').join('')+'</div>'
const main=(html)=>{panel().innerHTML='<div class="fk">'+html+'</div>';panel().scrollTop=0}
const row=(text,r)=>'<button class="row" data-r="'+r+'">'+text+next+'</button>'
const route=(...args)=>window.route(...args)
const primary=(text,r)=>'<button class="primary" data-r="'+r+'">'+text+'</button>'
const option=(text,id,value)=>'<label><input id="fk-'+id+'" type="checkbox" '+(value?'checked':'')+'>'+text+'</label>'
const byId=id=>window.cards.find(c=>String(c.id)===String(id))
const firstVisit=people=>{
 const paths=window.CoverArt.spots[people?'people':'cards']
 const heading=people?'People':'Your cards'
 const title=people?'The people behind the cards':'Start with a card you love'
 const copy=people?'Add a sender when you scan a card. You’ll find all their cards together here.':'Scan the front, the handwritten message and the back. You can open it again whenever you like.'
 return brand()+'<h2>'+heading+'</h2><section class="firstVisit">'+
   '<svg aria-hidden="true" viewBox="0 0 220 160">'+paths.map(([d,stroke,fill,transform='',weight=1.5])=>'<path d="'+d+'" stroke="'+stroke+'" fill="'+fill+'" transform="'+transform+'" stroke-width="'+weight+'"/>').join('')+'</svg>'+
   '<h3>'+title+'</h3><p>'+copy+'</p>'+
   '<button class="primary" data-r="scan"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6H7L9 3H15L17 6H20Q22 6 22 8V18Q22 20 20 20H4Q2 20 2 18V8Q2 6 4 6Z"/><circle cx="12" cy="13" r="4"/></svg>Scan your first card</button>'+
   (people?'<button class="secondary" data-mailing>'+icon('send')+'Sending lists</button>':'')+'</section>'
}
function mountPortrait(host,avatar,portrait,save){
 const photoButton=host.querySelector('.profilePortrait'),imageField=host.querySelector('input[type=file]')
 const photoNotice=host.querySelector('.photoNotice'),actions=host.querySelector('.photoActions')
 const updatePhoto=()=>{
   photoButton.innerHTML=avatar()+'<span class="photoBadge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6H7L9 3H15L17 6H20Q22 6 22 8V18Q22 20 20 20H4Q2 20 2 18V8Q2 6 4 6Z"/><circle cx="12" cy="13" r="4"/></svg></span>'
   actions.innerHTML='<button type="button" data-photo-pick>'+(portrait()?'Change photo':'Add photo')+'</button>'+
     (portrait()?'<button type="button" aria-label="Remove photo" data-photo-remove>Remove</button>':'')
   photoNotice.setAttribute('role','status')
   photoNotice.textContent='Your photo stays in this session only.'
 }
 updatePhoto()
 imageField.onchange=async()=>{
   const file=imageField.files?.[0]
   imageField.value=''
   if(!file)return
   const url=URL.createObjectURL(file)
   photoNotice.textContent='Opening photo…'
   const submit=photoButton.closest('form')?.querySelector('[type=submit]')
   if(submit)submit.disabled=true
   photoButton.disabled=true
   actions.querySelectorAll('button').forEach(button=>button.disabled=true)
   try{
     const img=new Image()
     img.src=url
     await img.decode()
     const side=Math.min(img.naturalWidth,img.naturalHeight)
     if(!side)throw Error('Empty image')
     // Keep only a small, metadata-free thumbnail in this collection's memory.
     const canvas=document.createElement('canvas'),size=Math.min(320,side)
     canvas.width=canvas.height=size
     const ctx=canvas.getContext('2d')
     ctx.fillStyle='#fffcf5';ctx.fillRect(0,0,size,size)
     ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,size,size)
     if(!photoButton.isConnected)return
     save(canvas.toDataURL('image/jpeg',.89))
     updatePhoto()
   }catch{
     photoNotice.setAttribute('role','alert')
     photoNotice.textContent='Couldn’t open this photo. Try another image.'
   }finally{
     URL.revokeObjectURL(url)
     if(submit)submit.disabled=false
     photoButton.disabled=false
     actions.querySelectorAll('button').forEach(button=>button.disabled=false)
   }
 }
 const choose=e=>{e.stopPropagation();imageField.click()}
 photoButton.onclick=choose
 actions.onclick=e=>{
   e.stopPropagation()
   const b=e.target.closest('button')
   if(b?.hasAttribute('data-photo-pick'))choose(e)
   if(b?.hasAttribute('data-photo-remove')){
     save(null)
     updatePhoto()
     actions.querySelector('button').focus({preventScroll:true})
   }
 }
 return updatePhoto
}

// A child's album identity is unrelated to contacts, even for identical names.
// Keep edits local to the dialog and publish the thumbnail only upon Save.
const childPictures=[new Map(),new Map()]
const childStore=()=>childPictures[window.isDemo?1:0]
const childCircle=(src,name)=>src?'<img alt="" style="border-radius:50%;object-fit:cover;display:block;width:100%;height:100%" src="'+esc(src)+'">':
  '<span style="display:grid;place-items:center;background:#e2e4d7;color:#526243;border-radius:50%;font-family:var(--serif);width:100%;height:100%">'+esc(Array.from((name||'').trim())[0]?.toUpperCase()||'♡')+'</span>'
// The account owner is distinct from children and similarly named contacts.
const ownerPictures=[null,null]
window.ownerAvatar=()=>{
 const src=ownerPictures[window.isDemo?1:0]
 return src?childCircle(src,''):''
}
const mountOwner=mount=>{
 const index=window.isDemo?1:0
 const fallback='<svg aria-hidden="true" viewBox="0 0 24 24" style="width:54%;height:54%"><circle cx="12" cy="8" r="4"/><path d="M4 21C4 12 20 12 20 21"/></svg>'
 mount.innerHTML='<div class="pair profileHead"><button type="button" class="profilePortrait" aria-label="Choose my profile photo"></button><div class="photoText"><h3>My profile</h3><div class="photoActions"></div></div></div><input hidden type="file" accept="image/*"><small class="photoNotice"></small>'
 mountPortrait(mount,()=>'<span class="person">'+(window.ownerAvatar()||fallback)+'</span>',
   ()=>ownerPictures[index],value=>ownerPictures[index]=value)
}
window.childAvatar=(id,name)=>childCircle(childStore().get(String(id)),name)
window.removeChildPhoto=id=>childStore().delete(String(id))
window.childPhoto=(mount,{id,name})=>{
 const store=childStore(),key=String(id)
 let photo=store.get(key)
 mount.innerHTML='<div class="pair profileHead"><button type="button" class="profilePortrait" aria-label="Choose child photo"></button><div class="photoText"><div class="photoActions"></div></div></div><input hidden type="file" accept="image/*"><small class="photoNotice"></small>'
 const render=mountPortrait(mount,()=>'<span class="person">'+childCircle(photo,name)+'</span>',()=>photo,value=>photo=value)
 return {
   commit(){if(photo)store.set(key,photo);else store.delete(key)},
   setName(value){name=value;if(!photo)render()}
 }
}
document.addEventListener('foldAccess',()=>document.getElementById('accountAccess')?.repaintTools?.())
window.renderSection=(name,data)=>{
 if(['welcome','membership'].includes(name)&&!FoldAccess.admin())return
 const cards=window.cards,host=panel()
 let inner=()=>{}
 host.onclick=e=>{
 const b=e.target.closest('button');if(!b||!host.contains(b))return
 const d=b.dataset
 if(d.r==='thanks'&&data?.thanksCard){route('thanks');host.scrollTop=data.top;return}
 if(d.r)return route(d.r,d.r==='details'?data:undefined)
 if('mailing'in d)return route('lists',{person:data||undefined,back:()=>route('people',data)})
 if(d.details!==undefined)return route('details',byId(d.details))
 if(d.v!==undefined)return route('viewer',byId(d.v))
 if(d.f!==undefined){const c=byId(d.f);c.favorite=!c.favorite;b.classList.toggle('active',c.favorite);b.setAttribute('aria-pressed',String(c.favorite));if(name==='cards'&&filter===2)inner('refresh');return}
 if(d.clear!==undefined){filter=0;query='';route('cards');return}
 inner(b)
 }
 if(!cards.length&&(name==='cards'||name==='people'))return main(firstVisit(name==='people'))
 if(name==='cards'){

 if(data==='search'||data===undefined){filter=3;query=''}
 const facets=Object.keys(fieldsOf({}))
 const selections=facets.map(key=>'<select aria-label="'+key+'" data-key="'+key+'"><option value="">All '+(key==='Person'?'people':key.toLowerCase()+'s')+'</option>'+unique(cards.flatMap(c=>fieldsOf(c)[key])).sort(key==='Album'?compareAlbumNames:undefined).map(v=>'<option>'+esc(v)+'</option>').join('')+'</select>').join('')
 main(brand()+'<h2>Cards</h2><input placeholder="Search cards, people, tags or memories" aria-label="Search your cards" type="search" value="'+esc(query)+'">'+
 '<details><summary>Filter by album, year, person and more</summary><div class="filters">'+selections+'</div><button data-clear class="btnlink">Clear filters</button></details>'+
 '<div class="seg">'+[3,0,1,2].map(n=>'<button data-seg="'+n+'" aria-pressed="'+(filter===n)+'">'+['Received','Sent','Favorites','All'][n]+'</button>').join('')+'</div><div id="fk-results"></div>')
 const selects=[...host.querySelectorAll('select')]
 const update=()=>{host.querySelector('#fk-results').innerHTML=grid(cards.filter(c=>{
   const fields=fieldsOf(c),matches=filter===3||(filter===2?c.favorite:!!c.sent===!!filter)
   const terms=[...Object.values(fields).flat(),displayName(c),c.title,c.date,date(c),c.gift,c.memory].join(' ').toLowerCase()
   return matches&&terms.includes(query.trim().toLowerCase())&&selects.every(n=>!n.value||fields[n.dataset.key].some(v=>v?.toLowerCase()===n.value.toLowerCase()))
 }))}
 host.onchange=e=>{if(e.target.matches('select'))update()}
 const input=host.querySelector('input');input.oninput=()=>{query=input.value;update()};update()
 if(data?.resume){
   for(const el of selects)if(data.resume[el.dataset.key])el.value=data.resume[el.dataset.key]
   host.querySelector('details').open=data.open;update()
 }
 if(data==='search')input.focus()
 inner=b=>{if(b==='refresh')return update();if('seg'in b.dataset){filter=+b.dataset.seg;host.querySelectorAll('[data-seg]').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));update()}}
 }else if(name==='albums'){
 const {cover,original:covers}=AlbumCovers
 const familyState=families.current()
 const shelfBack=()=>route('albums')
 const links=id=>{
  if(!families.enabled())return ''
  const names=families.names(id)
  if(!names.length&&familyState.children.some(Boolean)&&id!=='Other')return '<span class="familyLink">My albums</span>'
  return names.length?'<span class="familyLink">'+esc(names.join(' & '))+'</span>':''
 }
 const illustrations=()=>'<div class="inspiration">'+inspiration.map(({name,look},i)=>'<button data-inspire="'+i+'" aria-label="Create an album inspired by '+esc(name)+'">'+cover(name,look)+'</button>').join('')+'</div>'

 const groups=unique([...sessionAlbums,...cards.flatMap(grouped)]).sort((a,b)=>Object.keys(covers).indexOf(families.title(a))-Object.keys(covers).indexOf(families.title(b)))
 const members=n=>cards.filter(c=>grouped(c).includes(n))
 const demoLink=window.isDemo||!FoldAccess.admin()?'':'<button class="demoAlbums" data-demo-albums>View demo collection'+icon('right')+'</button>'
 if(typeof data==='string'&&groups.includes(data)){
  const list=members(data)
  const intro=bar(families.title(data),'albums')+'<div class="albumIntro"><div class="albumHero">'+cover(data,undefined,families.title(data))+'</div><div><h3>'+list.length+(list.length===1?' card':' cards')+'</h3>'+links(data)+'<button data-edit-cover class="editMeta">'+editGlyph+(data==='Other'?'Edit cover':'Edit album')+'</button></div></div>'
  main(intro+(list.length?grid(list):
   '<div class="emptyAlbum"><p>'+(cards.length?'Choose your first card or scan a new one for this album.':'Scan your first card to add it to this album.')+'</p>'+
    (cards.length?'<select aria-label="Choose an existing card"><option value="">Choose an existing card…</option>'+cards.map(c=>'<option value="'+c.id+'">'+esc(c.title)+' · '+who(c)+'</option>').join('')+'</select>'+
    '<button class="primary" data-add-existing disabled>Add to album</button>':'')+'<button class="secondary" data-scan-album>Scan into this album</button></div>'))
  const select=host.querySelector('select'),add=host.querySelector('[data-add-existing]')
  if(select)select.onchange=()=>add.disabled=!select.value
  inner=b=>{
   if(b.hasAttribute('data-edit-cover'))return route('albums',{editCover:data})
   if(b.hasAttribute('data-scan-album'))return route('scan',{initialAlbum:data})
   if(b!==add||!select?.value)return
   const c=byId(select.value)
   c.albums=unique([...albumsOf(c),data]);c.album=c.albums[0]
   memberChanged(c)
   route('albums',data)
  }
  return
 }
 if(data?.creating||data?.editCover){
  const existing=data.editCover
  main('<div class="bar"><button aria-label="Back" data-cover-back>'+icon('back')+'</button><h2>'+(existing?existing==='Other'?'Edit cover':'Edit album':'New album')+'</h2></div>'+
   '<form class="createAlbum" autocomplete="off">'+
   (existing==='Other'?'':'<label for="albumName">Album name</label><input id="albumName" maxlength="48" placeholder="e.g. Birthday cards 2026" aria-describedby="albumProblem"><span id="albumProblem" role="alert"></span>')+
   (existing==='Other'?'':'<div class="familyPicker"></div>')+
   '<div class="coverChooser"></div><div class="pair bookActions"><button type="button" class="secondary" data-cover-back>Cancel</button><button class="primary" type="submit">'+(existing?existing==='Other'?'Save cover':'Save changes':'Create album')+'</button></div></form>')
  const form=host.querySelector('form'),input=form.querySelector('input'),error=form.querySelector('[role=alert]')
  if(existing&&input)input.value=families.title(existing)
  const title=()=>input?albumName(input.value):families.title(existing)
  const linked=existing==='Other'?null:families.picker(host.querySelector('.familyPicker'),existing)
  const suggestion=inspiration[data.inspiration]
  if(suggestion&&input)input.value=suggestion.name
  const picker=AlbumCovers.mount(host.querySelector('.coverChooser'),title,existing,suggestion?.look)
  inner=b=>{if(b.hasAttribute('data-cover-back'))route('albums',existing)}
  if(input)input.oninput=()=>{error.textContent='';input.removeAttribute('aria-invalid');picker.paint()}
  form.onkeydown=e=>{if(e.key==='Escape')route('albums',existing)}
  form.onsubmit=e=>{
   e.preventDefault()
   const text=title()
   if(!linked){AlbumCovers.save(existing,picker.read());albumsChanged();return route('albums',existing)}
   const metadata=linked(text)
   const all=allAlbums()
   const problem=!text?'Enter an album name.':text.toLowerCase()==='other'?'Other is reserved for cards without an album.':
    families.existing(metadata,all.filter(n=>n!==existing))?(families.enabled()?'This name is already in use for these sections. Choose a different name or section.':'This album name is already in use.') :''
   if(problem){
    error.textContent=problem;error.scrollIntoView({block:'center'})
    if(input){input.setAttribute('aria-invalid','true');input.focus()}
    return
   }
   const id=existing||families.allocate(text,all)
   sessionAlbums.add(id)
   families.put(id,metadata)
   AlbumCovers.save(id,picker.read());albumsChanged();route('albums',id)
  }
  return
 }
 const visible=families.filter(groups)
 const active=families.enabled()?familyState.active:'all'
 if(active==='all'){
  // Child indices follow creation order and stay stable through renames and deletions.
  const owner=id=>!families.enabled()?-1:families.metadata(id).children.reduce((first,i)=>first<0||i<first?i:first,-1)
  visible.sort((a,b)=>owner(a)-owner(b)||compareAlbumNames(families.title(a),families.title(b)))
 }
 const setup=(!families.enabled()||!familyState.children.some(Boolean))&&!groups.some(n=>n!=='Other')
 if(setup){
  const unfiled=members('Other').length
  main(brand()+'<div class="firstAlbums"><h2>Your albums</h2><em>Every collection starts with a memory.</em>'+
   '<button class="primary" data-new-album><span>+</span> Create your first album</button>'+
   (families.enabled()?'<button class="familyIntro" data-family-new>'+icon('heart')+' Add a child’s section</button>':'')+
   '<h3>A little inspiration</h3><p>Tap a cover to make it your own.</p>'+illustrations()+'</div>'+
   (unfiled?'<button class="row otherLink" data-other>Other · '+unfiled+(unfiled===1?' card':' cards')+next+'</button>':'')+demoLink)
 }else{
  const emptyLabel=Array.isArray(active)?'Albums for '+esc(active.map(i=>familyState.children[i]).join(' & ')):active==='none'?'My albums':'Your first album'
  main(brand()+'<div class="albumStart"><h2>Your albums</h2><button class="primary" data-new-album>+ New album</button></div>'+
   families.filters()+(visible.length?'<div class="shelf">'+visible.map((n,i)=>{
    const count=members(n).length
    const owner=families.enabled()?families.names(n).join(' & ')||'My albums':families.label(n),countText=count+(count===1?' card':' cards')
    return '<button data-album="'+i+'" aria-label="'+esc(families.label(n))+'" aria-description="'+esc(owner)+' · '+countText+'"><div class="albumFrame">'+cover(n,undefined,families.enabled()?families.title(n):families.label(n))+families.badges(n)+'</div><span class="countLabel">'+countText+'</span></button>'
   }).join('')+'</div>':'<div class="familyEmpty"><h3>'+emptyLabel+'</h3><p>Choose a cover to start an album here.'+
    (groups.some(n=>n!=='Other')?' To move an existing album, open it in All albums and tap Edit album.':'')+'</p>'+illustrations()+'</div>')+demoLink)
 }
 inner=b=>{
  if(families.navigate(b,shelfBack,groups))return
  if(b.hasAttribute('data-new-album'))route('albums',{creating:true})
  else if(b.hasAttribute('data-inspire'))route('albums',{creating:true,inspiration:+b.dataset.inspire})
  else if(b.hasAttribute('data-other'))route('albums','Other')
  else if(b.hasAttribute('data-album'))route('albums',visible[+b.dataset.album])
  else if(b.hasAttribute('data-demo-albums'))window.openDemo()
 }
 }else if(name==='people'){
 const names=unique(cards.flatMap(peopleOf)),people=window.isDemo?window.FoldPeople.demo:window.FoldPeople
 const selected=data&&names.find(n=>people.key(n)===people.key(data))
 const shortcut='<button class="listShortcut" data-mailing>'+icon('send')+(selected?'Add to sending list':'Sending lists')+next+'</button>'
 const mumPhoto='mum.jpg'
 const portrait=n=>{
   const photo=people.get(n).photo
   return photo===undefined&&window.isDemo&&people.key(n)==='mum'?mumPhoto:photo
 }
 const avatar=n=>portrait(n)?'<img alt="" class="person" style="object-fit:cover" src="'+esc(portrait(n))+'">':'<span class="person">'+esc(Array.from(n)[0]?.toUpperCase()||'?')+'</span>'
 const pin=n=>{
   const pinned=people.get(n).pinned
   return '<button class="pinPerson" data-pin aria-pressed="'+pinned+'" aria-label="'+(pinned?'Unpin ':'Pin ')+esc(n)+'">'+icon('pin')+'</button>'
 }
 const chip=(n,i,on)=>'<button data-group="'+i+'" aria-pressed="'+on+'">'+esc(n||'All people')+'</button>'
 const togglePin=n=>{const p=people.get(n);p.pinned=!p.pinned}
 if(!selected){
   const filters=['',...people.groups]
   main(brand()+'<h2>People</h2><em>Every story, by sender and recipient.</em>'+shortcut+
     '<div id="peopleControls"></div><div id="peopleRows"></div>')
   const controls=host.querySelector('#peopleControls'),rows=host.querySelector('#peopleRows')
   let visible=[]
   const drawControls=()=>{
     controls.innerHTML=seg(people.sorts,people.sort)+'<div class="peopleGroups" role="group" aria-label="Filter by group">'+
       filters.map((g,i)=>chip(g,i,people.filter===g)).join('')+'</div><small>'+
       (people.sort===2?'Use the arrows to reorder. Pinned people stay first.':'Tap a person to add a photo or edit groups.')+'</small>'
     const chosen=controls.querySelector('[data-group][aria-pressed=true]')
     chosen.parentElement.scrollLeft=chosen.offsetLeft-chosen.parentElement.offsetLeft-14
   }
   const drawRows=()=>{
     visible=people.list(names)
     rows.innerHTML=visible.map((n,i)=>{
       const groups=[...people.get(n).groups].join(' · ')
       const shift=d=>'<button aria-label="Move '+esc(n)+(d<0?' up':' down')+'" data-shift="'+d+'" '+
         (people.canMove(n,visible[i+d])?'':'disabled')+'>'+icon(d<0?'up':'down')+'</button>'
       return '<div class="directoryRow" data-entry="'+i+'"><button data-person="'+i+'" aria-label="'+esc(n)+'">'+avatar(n)+
         '<span class="contactName">'+esc(n)+(groups?'<small>'+esc(groups)+'</small>':'')+'</span></button>'+
         pin(n)+(people.sort===2?shift(-1)+shift(1):'')+'</div>'
     }).join('')||'<div class="empty"><h3>No people in this group</h3><button data-group="0" class="btnlink">All people</button></div>'
   }
   drawControls();drawRows()
   inner=b=>{
     const d=b.dataset
     if('person'in d)return route('people',visible[+d.person])
     if('seg'in d||'group'in d){
       if('seg'in d)people.sort=+d.seg
       else people.filter=filters[+d.group]
       drawControls();drawRows()
       controls.querySelector('['+('seg'in d?'data-seg':'data-group')+'][aria-pressed=true]').focus({preventScroll:true})
       return
     }
     const i=+b.closest('[data-entry]').dataset.entry,n=visible[i]
     if('pin'in d)togglePin(n)
     else if('shift'in d)people.move(n,visible[i+Number(d.shift)])
     drawRows()
     const row=rows.children[visible.indexOf(n)]
     const control=row.querySelector('pin'in d?'[data-pin]':'[data-shift="'+d.shift+'"]')
     ;(control.disabled?row.querySelector('[data-person]'):control).focus({preventScroll:true})
     row.scrollIntoView({block:'nearest'})
   }
   return
 }
 const list=cards.filter(c=>peopleOf(c).some(n=>people.key(n)===people.key(data))).sort((a,b)=>String(b.date).localeCompare(String(a.date)))
 const entry=people.get(data)
 main(bar(data,'people')+'<div class="pair profileHead"><button data-photo-pick class="profilePortrait" aria-label="Choose a photo for '+esc(data)+'"></button><div class="photoText"><h3>'+list.filter(c=>senders(c).some(n=>people.key(n)===people.key(data))).length+' from · '+list.filter(c=>people.key(recipient(c)||'')===people.key(data)).length+' to</h3><div class="photoActions"></div></div><span id="profilePin">'+pin(data)+'</span></div><input hidden type="file" id="personImage" accept="image/*"><small role="status" class="photoNotice" id="photoNotice"></small>'+
 '<section class="peopleEditor"><h3>Groups</h3><div class="peopleGroups" role="group" aria-label="Groups for '+esc(data)+'"></div>'+
 '<form class="pair"><input maxlength="40" aria-label="New group name" placeholder="New group name"><button disabled>Add</button></form>'+
 '<details><summary>Sort by last name</summary><small>Use a different surname for sorting. Your display name stays the same.</small><input aria-label="Sort surname" maxlength="100" placeholder="'+esc(people.surname(data))+'" value="'+esc(entry.last)+'"></details></section>'+
 shortcut+list.map(c=>'<div class="year">'+date(c)+'</div><button class="openPair" data-v="'+c.id+'"><img src="'+esc(c.images[0])+'" alt="'+esc(c.title)+'">'+(c.images.length>1?'<img src="'+esc(c.images[2]||c.images[1])+'" alt="">':'')+'</button><div class="pair"><span style="flex:1">'+esc(c.title)+'</span>'+editButton(c)+'</div>').join(''))
 mountPortrait(host,()=>avatar(data),()=>portrait(data),photo=>entry.photo=photo)
 const chips=host.querySelector('.peopleGroups'),form=host.querySelector('.peopleEditor form'),field=form.querySelector('input')
 const refresh=()=>chips.innerHTML=people.groups.map((g,i)=>chip(g,i,entry.groups.has(g))).join('')
 refresh()
 field.oninput=()=>form.querySelector('button').disabled=!field.value.trim()
 form.onsubmit=e=>{
   e.preventDefault()
   if(!field.value.trim())return
   people.addGroup(data,field.value)
   field.value='';field.oninput();refresh()
 }
 host.querySelector('[aria-label="Sort surname"]').oninput=e=>entry.last=e.target.value
 inner=b=>{
   if('pin'in b.dataset){
     togglePin(data);host.querySelector('#profilePin').innerHTML=pin(data)
     host.querySelector('[data-pin]').focus({preventScroll:true})
   }
   if('group'in b.dataset){
     const g=people.groups[+b.dataset.group]
     people.toggle(data,g);b.setAttribute('aria-pressed',String(entry.groups.has(g)))
   }
 }
 }else if(name==='thanks'){
 const all=cards.filter(c=>c.thank&&!c.sent).map(card=>({card,...thankYouState(card)}))
 const done=all.reduce((n,item)=>n+item.done,0),total=all.reduce((n,item)=>n+item.total,0)
 const complete=all.filter(item=>item.done===item.total).length
 const list=all.filter(item=>(item.done===item.total)===sent)
 const row=state=>{
  const {card:c,entries,mode}=state
  const check=(entry,i)=>'<input type="checkbox" aria-label="Thank-you sent to '+esc(entry.name)+'" data-done="'+esc(c.id)+'" data-index="'+i+'" '+(entry.sent?'checked':'')+'>'
  const separate=mode==='individual'
  const status=separate?'<div class="noteChecks"><small>'+noteCount(state)+'</small>'+entries.map((note,i)=>'<label>'+check(note,i)+esc(note.name)+'</label>').join('')+'</div>':''
  return '<div class="pair">'+(separate?'':check(entries[0],0))+'<div class="thankItem"><button class="row" data-v="'+esc(c.id)+'"><img class="noteThumb" alt="" src="'+esc(c.images[0])+'"><div><h3>'+esc(displayName(c))+'</h3><em>'+esc(c.gift||c.title)+'</em>'+(c.reminder&&!sent?'<small>Reminder · '+esc(c.reminder)+'</small>':'')+'</div>'+next+'</button>'+status+
   '<div class="thankActions">'+editButton(c)+'<button class="editMeta" data-write="'+esc(c.id)+'" aria-label="Write a thank you to '+esc(displayName(c))+'">Write a thank you</button></div></div></div>'
 }
 main(brand()+'<h2>Thank-you notes</h2><div class="box"><h3>'+noteCount({done,total})+'</h3><progress max="'+(total||1)+'" value="'+done+'"></progress></div>'+seg(['Pending ('+(all.length-complete)+')','Sent ('+complete+')'],Number(sent))+(list.map(row).join('')||'<div class="empty">'+(sent?'No notes marked sent yet.':'You’re all caught up.')+'</div>'))
 host.querySelectorAll('[data-done]').forEach(x=>x.onchange=()=>{
  const card=byId(x.dataset.done),state=thankYouState(card),top=host.scrollTop
  state.entries[+x.dataset.index].sent=x.checked
  saveThanks(card,state.record)
  route('thanks');host.scrollTop=top
 })
 inner=b=>{if('seg'in b.dataset){sent=!!Number(b.dataset.seg);route('thanks')}else if('write'in b.dataset)route('draft',{thanksCard:byId(b.dataset.write),top:host.scrollTop})}
 }else if(name==='details'){
 const c=data||cards[0]
 const finish=()=>window.leaveDetails(c)
 window.organizeCard(c,{back:finish,save:(updated,draft)=>{
   const reassigned=JSON.stringify(albumsOf(c))!==JSON.stringify(albumsOf(updated))
   const changedRecipient=!c.sent&&!updated.sent&&((c.recipientKey||null)!==updated.recipientKey||(c.otherPerson||'')!==updated.otherPerson)
   Object.assign(c,updated);window.applySending(c)
   if(!c.sent&&!window.isDemo&&c.cloudId)window.DraftCloud?.saveThankYou?.(c)
   if(changedRecipient){trackRecipient(c);albumsChanged()}
   if(reassigned)memberChanged(c)
   if(window.editSource==='thanks')sent=c.thanked
   if(draft)route('draft',c)
   else finish()
 }})
 }else if(name==='draft'){
 const c=data?.thanksCard||data||cards[0],back=data?.thanksCard?'thanks':'details'
 main(bar('Write a thank you',back)+box(c)+'<div class="noteEditor"></div>'+primary('Done',back))
 const container=host.querySelector('.noteEditor')
 const suggestion=name=>greeting(name)+'\n\n'+(ai?'Thank you for '+(c.gift?'the lovely '+c.gift:'your lovely card')+'. It was so thoughtful of you and really made my day.':'')+'\n\nLove,\n'
 function renderNotes(){
  const state=thankYouState(c)
  container.innerHTML=modePicker(state)+'<small class="noteCount" role="status">'+noteCount(state)+'</small>'+
   state.entries.map((entry,i)=>'<section class="group" data-note-index="'+i+'"><h3>To '+esc(entry.name)+'</h3>'+
    '<textarea rows="6" aria-label="Thank-you draft'+(state.mode==='individual'?' for '+esc(entry.name):'')+'">'+esc(entry.text??suggestion(entry.name))+'</textarea>'+
    '<div class="noteTools">'+sentBox(entry,i)+'<button class="editMeta" data-copy="'+i+'">Copy text</button></div><small role="status"></small></section>').join('')
  const persist=()=>{
    saveThanks(c,state.record)
    if(data?.thanksCard||window.editSource==='thanks')sent=c.thanked
    container.querySelector('.noteCount').textContent=noteCount(thankYouState(c))
  }
  container.querySelectorAll('[data-note-index]').forEach((group,i)=>{
   const field=group.querySelector('textarea'),entry=state.entries[i]
   field.oninput=()=>{entry.text=field.value;persist()}
   group.querySelector('input').onchange=e=>{entry.sent=e.target.checked;persist()}
   group.querySelector('[data-copy]').onclick=async()=>{
    const msg=group.querySelector('[role=status]')
    try{await navigator.clipboard.writeText(field.value);msg.textContent='Copied to clipboard.'}
    catch{field.focus();field.select();msg.textContent='Text selected. Choose Copy.'}
   }
  })
  for(const b of container.querySelectorAll('[data-mode]'))b.onclick=()=>{
   if(b.dataset.mode===state.mode)return
   state.record.mode=b.dataset.mode
   persist();renderNotes()
  }
 }
 renderNotes()
 }else if(name==='settings'){
 const prefs=window.previewPreferences
 const personal=prefs&&!window.isDemo
 const storage=window.isDemo?'Sample cards stay in this demo. Nothing you change here is saved to cloud storage.':window.DraftCloud?'Cloud storage keeps saved scans, albums, recipient assignments and thank-you notes for this installation. Profile photos stay in this session.':'This preview keeps scans and card details only until you reload. Cloud storage is unavailable.'
 const profile=personal?'<div class="mySetup"><label for="fk-firstName">First name</label>'+
  '<input type="text" id="fk-firstName" value="'+esc(preferences().firstName)+'" autocomplete="off" maxlength="40" placeholder="How should we greet you?">'+
  '<small>'+(window.DraftCloud?'For your greeting. Saved in cloud storage.':'For your greeting this session.')+'</small>'+
  '<label class="childToggle"><input id="fk-childrenEnabled" type="checkbox" '+(families.enabled()?'checked':'')+'>Show child profiles</label>'+
  '<small>Organize albums by child and choose who received a card. Turning this off keeps existing profiles and assignments.</small></div>':''
 const preview=()=>personal&&FoldAccess.admin()?'<div class="group tourPreview"><h3>Admin tools</h3><button class="row" id="fk-demo">View demo collection'+next+'</button><h3>Preview the welcome tour</h3>'+
  '<label for="fk-variant">When to show the trial offer</label>'+
  '<select id="fk-variant"><option value="random">Choose at random</option><option value="B">After the example card</option><option value="C">After the first scan</option></select>'+
  '<button class="row" id="fk-replay">Replay welcome tour'+next+'</button>'+
  '<button class="row" id="fk-paywall">Preview trial offer'+next+'</button>'+
  '<small>No payment or trial will start.</small></div>': ''
 main(bar('Settings',data?.lists?'lists':'home')+'<section class="ownerProfile"></section>'+profile+window.reminderSettings()+
  '<div class="group"><h3>Appearance</h3>'+seg(['Rose','Sage','Espresso'],theme)+
  '<small>Button and selection color throughout the app</small>'+option('Reduce motion','motion',!!window.fkReduce)+
  '</div><div class="group"><h3>Privacy</h3>'+option('Draft suggestions','ai',ai)+
  '<small>Uses editable sample wording. You choose when to copy and send each note.</small></div><div id="adminTools"></div><div class="notice">'+storage+'</div>'+
  '<details id="aboutFold" class="group" hidden><summary>About Fold &amp; Keep <span></span></summary><section id="accountAccess"></section></details>')
 if(personal){
  const first=host.querySelector('#fk-firstName')
  first.oninput=()=>prefs.set({firstName:albumName(first.value)})
  first.onblur=()=>{
   first.value=preferences().firstName||''
   window.DraftCloud?.flushAlbums?.()
  }
  host.querySelector('#fk-childrenEnabled').onchange=e=>{
   prefs.set({childrenEnabled:e.target.checked})
   families.current().active='all'
  }
 }
 mountOwner(host.querySelector('.ownerProfile'))
 window.wireReminders()
 const account=host.querySelector('#accountAccess')
 const tools=host.querySelector('#adminTools')
 const paintTools=()=>{
  tools.replaceChildren()
  if(!personal||!FoldAccess.admin())return
  tools.innerHTML=preview()
  tools.querySelector('#fk-demo').onclick=()=>window.openDemo()
  tools.querySelector('#fk-replay').onclick=()=>prefs.replay(tools.querySelector('#fk-variant').value)
  tools.querySelector('#fk-paywall').onclick=()=>prefs.paywall()
  if(FoldAccess.enrolled()){
   const testing=document.createElement('section')
   testing.id='splitBench';testing.className='group';tools.append(testing)
   window.DraftCloud?.mountBench(testing)
  }else tools.insertAdjacentHTML('beforeend','<small>Inside-page scan tests are available only on the enrolled device.</small>')
 }
 if(personal){
  account.repaintTools=paintTools
  FoldAccess.paint()
  paintTools()
 }
 inner=b=>{
  if(!('seg'in b.dataset))return
  theme=Number(b.dataset.seg)
  document.documentElement.dataset.accent=accents[theme]
  prefs?.set({accent:accents[theme]})
  host.querySelectorAll('[data-seg]').forEach(t=>t.setAttribute('aria-pressed',String(t===b)))
 }
 host.querySelector('#fk-ai').onchange=e=>{ai=e.target.checked;prefs?.set({suggestions:ai})}
 host.querySelector('#fk-motion').onchange=e=>{window.fkReduce=e.target.checked;prefs?.set({reduceMotion:window.fkReduce})}
 }else if(name==='welcome'){
 main(bar('Welcome','settings')+'<div class="center"><h2>Fold <i style="color:var(--pink)">&amp;</i> Keep</h2><img class="account" src="'+window.demoIcon+'" alt=""><p>A lifetime of cards,<br>always with you.</p><small>Account preview · No sign-in required here.</small>'+primary('Continue with Apple','membership')+row('Continue with Google','membership')+row('Use email','membership')+'<button class="btnlink" data-r="home">Preview signed-in home</button></div>')
 }else if(name==='membership'){
 main(bar('Membership','welcome')+'<div class="center"><img class="account" src="'+window.demoIcon+'" alt=""><h2>Keep every card</h2></div><div class="group"><div class="row">Unlimited cards</div><div class="row">Cloud storage</div><div class="row">Full-resolution originals</div></div><div class="center box"><em>7 days free, then</em><h2>$29.99 a year</h2></div>'+primary('Preview free trial','home')+'<small class="center">Demo only · No purchase or trial will start.</small><div class="center"><button class="btnlink" data-r="settings">Back to settings</button></div>')
 }
}
})()
