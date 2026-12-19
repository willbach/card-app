;(()=>{
// Album keys stay unchanged when children or album names change. Sections do
// not create contacts, affect senders or copy photos into another collection.
const state=()=>({children:[],albums:new Map(),active:'all'})
const stores=[state(),state()]
const current=()=>stores[+!!window.isDemo]
window.hasChildren=()=>stores[0].children.some(Boolean)
// Existing profiles remain available until the owner explicitly opts out.
// Keeping the switch separate from metadata preserves assignments on edits.
const enabled=()=>window.previewPreferences?.get()?.childrenEnabled??window.hasChildren()
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const clean=s=>s.trim().replace(/\s+/g,' ').normalize('NFC')
const key=s=>clean(s).toLowerCase()
const metadata=(id,staged)=>staged?.get(id)||current().albums.get(id)||{name:id,children:[]}
const title=id=>metadata(id).name
const names=(id,staged)=>metadata(id,staged).children.map(i=>current().children[i])
const label=(id,staged)=>{
 const name=metadata(id,staged).name
 if(!enabled()){
  // Different children can own albums with the same title.
  const matches=[...new Map([...current().albums,...(staged||[])])].filter(([,a])=>key(a.name)===key(name))
  const index=matches.findIndex(([album])=>album===id)
  return index>0?name+' ('+(index+1)+')':name
 }
 const linked=names(id,staged)
 return linked.length?name+' · '+linked.join(' & '):name
}
const allocate=(title,albums)=>{
 let id=title,n=1
 const used=new Set(albums.map(key))
 while(used.has(key(id)))id=title+' #'+(++n)
 return id
}
const existing=(album,albums,staged)=>albums.find(id=>{
 const other=metadata(id,staged)
 return key(album.name)===key(other.name)&&
  album.children.length===other.children.length&&album.children.every(child=>other.children.includes(child))
})
const filter=ids=>!enabled()?ids:ids.filter(id=>{
 const active=current().active,kids=metadata(id).children
 return active==='all'||(active==='none'?!kids.length:kids.some(i=>active.includes(i)))
})
const put=(id,data)=>{
 const state=current()
 state.albums.set(id,data)
 if(!filter([id]).length)state.active=data.children.length?[...data.children]:'none'
}
function deleteChild(index,ids){
 const s=current()
 // Never compact the indices. Every new profile receives a fresh ID.
 delete s.children[index]
 window.removeChildPhoto(String(index))
 for(const id of ids){
  const album=metadata(id)
  if(!album.children.includes(index))continue
  album.children=album.children.filter(i=>i!==index)
  const base=album.name,others=ids.filter(other=>other!==id)
  let suffix=2
  while(existing(album,others))album.name=base+' ('+(suffix++)+')'
 }
 if(Array.isArray(s.active)){
  s.active=s.active.filter(i=>i!==index)
  if(!s.active.length)s.active='all'
 }
}
function addChild(done,editing,ids,{recipient=false}={}){
 if(!enabled())return
 const state=current(),inputId='childName'
 const dialog=document.createElement('dialog')
 dialog.className='sharedAddress familyName'
 dialog.setAttribute('aria-labelledby','childTitle')
 dialog.innerHTML='<form autocomplete="off"><h2 id="childTitle">'+(recipient?'Add a child':editing==null?'Add a child’s section':'Edit child')+'</h2>'+
   '<p>'+(recipient?'Your child will be selected as the recipient and added to Albums.':'Group albums by child, whoever sent the cards. An album can belong to siblings too.')+'</p>'+
   '<div class="childPhotoHolder"></div><label for="'+inputId+'">Child’s name</label><input id="'+inputId+'" autofocus maxlength="36" placeholder="e.g. Olivia" value="'+esc(state.children[editing]||'')+'">'+
   '<small id="nameError" role="alert"></small><footer><button type="button" data-address-cancel>Cancel</button><button type="submit">'+(recipient?'Add child':editing==null?'Add section':'Save changes')+'</button></footer></form>'+
   (editing==null?'':'<button type="button" class="deleteSection" data-remove-child>Delete child section</button>'+
   '<div hidden class="confirmChild"><h2>Delete '+esc(state.children[editing])+'’s section?</h2>'+
   '<p>This removes the section and its profile photo. All cards and albums are kept.</p>'+
   '<p>Shared albums stay with the other children. Albums for this child alone move to My albums. If two titles match, we’ll add a number to keep both.</p>'+
   '<footer><button data-keep-child>Cancel</button><button data-delete-child>Delete section</button></footer></div>')
 const input=dialog.querySelector('#childName')
 const index=editing??state.children.length
 const photo=window.childPhoto(dialog.querySelector('.childPhotoHolder'),{id:String(index),name:input.value})
 input.oninput=()=>photo.setName(clean(input.value))
 dialog.onclose=()=>dialog.remove()
 const warning=dialog.querySelector('.confirmChild')
 const form=dialog.querySelector('form')
 function revert(){
  form.hidden=false;warning.hidden=true
  dialog.querySelector('[data-remove-child]').focus()
 }
 if(warning){
  dialog.querySelector('[data-remove-child]').onclick=()=>{
    form.hidden=true;warning.hidden=false
    dialog.querySelector('[data-keep-child]').focus()
    dialog.scrollTop=0
  }
  dialog.querySelector('[data-keep-child]').onclick=revert
  dialog.querySelector('[data-delete-child]').onclick=()=>{deleteChild(index,ids);window.albumLibrary?.sectionChanged(index);dialog.close();done()}
  dialog.oncancel=e=>{if(!warning.hidden){e.preventDefault();revert()}}
 }
 dialog.querySelector('[data-address-cancel]').onclick=()=>warning&&!warning.hidden?revert():dialog.close()
 dialog.querySelector('form').onsubmit=e=>{
   e.preventDefault()
   const name=clean(input.value)
   const error=!name?'Enter a name.':state.children.some((n,i)=>i!==editing&&key(n)===key(name))||['all albums','my albums'].includes(key(name))?(recipient?'Choose a different name for this child.':'Choose a different name for this section.'):''
   if(error){dialog.querySelector('#nameError').textContent=error;input.focus();return}
   photo.commit()
   state.children[index]=name
   window.albumLibrary?.sectionChanged(index)
   dialog.close();done(index)
 }
 document.body.append(dialog);dialog.showModal()
}
const portrait=(i,name)=>'<span class="familyPortrait" aria-hidden="true">'+window.childAvatar(String(i),name)+'</span>'
function badges(album){
 if(!enabled())return ''
 const {children,active}=current()
 if(Array.isArray(active)&&active.length===1)return ''
 const ids=metadata(album).children
 const badge=i=>{
  const name=children[i],avatar=window.childAvatar(String(i),name)
  if(avatar.includes('<img'))return '<span class="albumBadge">'+avatar+'</span>'
  const letters=Array.from(name.toUpperCase())
  const same=children.filter(n=>n.toUpperCase().startsWith(letters[0]))
  const initials=same.length===1?letters[0]:same.filter(n=>n.toUpperCase().startsWith(letters.slice(0,2).join(''))).length===1?
   letters.slice(0,2).join(''):letters[0]+(same.indexOf(name)+1)
  return '<span class="albumBadge">'+esc(initials)+'</span>'
 }
 const photo=window.ownerAvatar()
 const person=photo?'<span class="albumBadge">'+photo+'</span>':'<span class="albumBadge"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/></svg></span>'
 return '<span class="albumOwners" aria-hidden="true">'+(ids.length?ids.slice(0,2).map(badge).join(''):person)+
  (ids.length>2?'<span class="albumBadge more">+'+(ids.length-2)+'</span>':'')+'</span>'
}
function filters(){
 if(!enabled())return ''
 const {children,active}=current()
 const pill=(id,label)=>'<button data-family-filter="'+id+'" aria-pressed="'+(Array.isArray(active)?active.includes(id):id===active)+'">'+
  (typeof id==='number'?portrait(id,label):'')+'<span>'+esc(label)+'</span></button>'
 return '<section class="familyFilters"><div role="group" aria-label="Show albums for" class="familyScope">'+pill('all','All albums')+pill('none','My albums')+'</div>'+
  '<div role="group" aria-label="Filter by child" class="familyFaces">'+children.map((name,i)=>pill(i,name)).join('')+
  '<button class="addChild" data-family-new>+ Add child</button></div>'+
  (Array.isArray(active)?'<button class="familyRename" data-family-rename><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 20l5-1L21 7l-4-4L5 15z M14 6l4 4"/></svg>Edit child</button>':'')+'</section>'
}
function navigate(button,refresh,ids){
 if(!enabled())return false
 const d=button.dataset,s=current()
 const select=value=>{s.active=value;refresh()}
 if('familyNew'in d)addChild(index=>select([index]))
 else if('familyRename'in d){
  const edit=i=>addChild(refresh,i,ids)
  if(s.active.length===1)edit(s.active[0])
  else{
   const chooser=document.createElement('dialog')
   chooser.className='sharedAddress familyName'
   chooser.setAttribute('aria-label','Edit child')
   chooser.innerHTML='<h2>Edit child</h2><p>Choose the child whose section you want to edit.</p>'+
    s.active.map(i=>'<button class="childChoice" data-child-choice="'+i+'">'+portrait(i,s.children[i])+esc(s.children[i])+'</button>').join('')+
    '<button class="deleteSection" data-address-cancel>Cancel</button>'
   chooser.onclick=e=>{
    const b=e.target.closest('button');if(!b)return
    chooser.close()
    if('childChoice'in b.dataset)edit(+b.dataset.childChoice)
   }
   chooser.onclose=()=>chooser.remove()
   document.body.append(chooser);chooser.showModal()
  }
 }else if('familyFilter'in d){
  const id=Number(d.familyFilter)
  if(Number.isInteger(id)){
    const selected=new Set(Array.isArray(s.active)?s.active:[])
    if(selected.has(id))selected.delete(id);else selected.add(id)
    select(selected.size?[...selected]:'all')
  }else select(d.familyFilter)
 }else return false
 return true
}
function picker(root,id,preselect=true){
 root.hidden=!enabled()
 if(root.hidden){
  root.replaceChildren();root.onclick=null;root.refreshFamily=null
  return name=>({name,children:id?[...metadata(id).children]:[]})
 }
 const s=current()
 const selected=new Set(id?metadata(id).children:preselect&&Array.isArray(s.active)?s.active:[])
 function paint(){
  root.innerHTML='<div class="familyHead"><strong>Children · optional</strong><button type="button" data-family-new>+ Add child</button></div>'+
   (s.children.some(Boolean)?'<div class="familyChips" role="group" aria-label="Album sections"><button type="button" data-my-albums aria-pressed="'+!selected.size+'">My albums</button>'+
    s.children.map((name,i)=>'<button type="button" aria-pressed="'+selected.has(i)+'" data-kid="'+i+'">'+portrait(i,name)+'<span>'+(selected.has(i)?'✓ ':'')+esc(name)+'</span></button>').join('')+
    '</div><small>Choose one or more children. With none selected, this album belongs to My albums.</small>':'<small>This album will appear in My albums.</small>')
 }
 root.onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  e.stopPropagation()
  const i=+b.dataset.kid
  if('familyNew'in b.dataset)addChild(index=>{selected.add(index);paint()})
  else if('myAlbums'in b.dataset){selected.clear();paint();root.querySelector('[data-my-albums]').focus({preventScroll:true})}
  else if(Number.isInteger(i)){
   if(selected.has(i))selected.delete(i);else selected.add(i)
   paint();root.querySelector('[data-kid="'+i+'"]').focus({preventScroll:true})
  }
 }
 root.refreshFamily=paint
 paint()
 return name=>({name,children:[...selected].sort((a,b)=>a-b)})
}
const style=document.createElement('style')
style.textContent=`
.fk .familyFilters{margin:12px 0 16px;padding:8px 13px 14px;background:#f1ede1;border-radius:16px;text-align:left;width:100%}
.fk .familyHead,.fk .familyChips{display:flex;align-items:center;gap:8px}
.fk .familyHead{justify-content:space-between}
.fk .familyHead h3{font-size:clamp(20px,5.8cqw,26px)}
.fk .familyHead button,.fk .familyRename{color:var(--accent-deep);font-weight:600;font-size:.86em;flex-shrink:0}
.fk .familyChips{flex-wrap:wrap;margin-top:3px;gap:6px}
.fk .familyChips button{border:1px solid #85655052;background:#fffaf4;border-radius:30px;font-size:.81em;padding:6px 9px;max-width:100%;overflow-wrap:anywhere}
.fk .familyChips [aria-pressed=true]{background:var(--accent);border-color:transparent;color:white}
.fk .familyFilters small,.fk .familyPicker small{display:block;color:#70584b;font-size:.82em;line-height:1.35}
.fk .familyPicker small{margin:5px 0 8px}
.fk .familyPicker .familyHead strong{font:600 1.24em var(--serif)}
.fk .familyPicker .familyHead button{padding-left:6px}
.fk .familyPicker{margin:4px 0 12px}
.fk .familyLink{display:block;text-align:center;line-height:1.3;color:var(--accent-deep);font-size:.87em;margin:6px auto 0;font-weight:600}
.fk .albumFrame{position:relative;display:block;width:100%;aspect-ratio:3/4}
.fk .shelf .albumFrame>.boundBook,.fk .shelf .albumFrame>.preview{position:absolute;inset:0;width:100%;height:100%}
.fk .albumOwners{display:flex;position:absolute;top:-5px;right:-4px;align-items:center;pointer-events:none}
.fk .albumBadge{height:clamp(25px,6.8cqw,30px);aspect-ratio:1;border-radius:100%;border:2px solid #fffaf0;box-shadow:0 1px 5px #23190945;display:grid;place-items:center;grid-template:100%/100%;background:#e5e9d8;color:#435338;font:700 11px/1 Body;overflow:hidden}
.fk .albumBadge+.albumBadge{margin-left:-6px}
.fk .albumBadge.more{background:#ffefd6;color:#60412b}
.fk .albumBadge svg{width:75%;height:75%;stroke-width:2}
.fk .familyFaces button.addChild{color:var(--accent-deep);justify-content:center;flex:0 0 auto;padding-inline:9px;font-size:.81em;border-style:dashed;font-weight:600}
.fk .familyFaces button.addChild:only-child{width:100%}
.fk .familyFaces button{font-size:.87em;gap:6px}
.fk .familyFilters .familyFaces{margin-top:10px}
@media(max-width:365px){.fk .familyFaces button:not(.addChild){flex-basis:44%}.fk .familyFaces button.addChild{flex-grow:1}}
.fk .familyRename{font-size:.86em;margin:4px auto -8px;display:flex;gap:6px}
.fk .familyRename svg{width:1.04em}
.fk .familyScope{display:flex;padding:3px;background:#fffcf6;border-radius:26px;margin:3px 0 6px}
.fk .familyScope button{border-radius:24px;flex:1;font-size:.92em;color:var(--accent-deep)}
.fk .familyScope [aria-pressed=true]{color:white;background:var(--accent)}
.fk .familyFaces{display:flex;gap:8px;flex-wrap:wrap}
.fk .familyFaces button{display:flex;justify-content:start;padding:5px 10px 5px 6px;flex:1 1 29%;min-width:0;max-width:100%;border:1px solid #81614b40;border-radius:44px;background:#fffaf4;font-size:.95em;gap:9px}
.fk .familyFaces button[aria-pressed=true]{background:var(--accent-soft);border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.fk .familyPortrait{flex:none;width:clamp(32px,8.6cqw,42px);height:clamp(32px,8.6cqw,42px);border-radius:50%;display:grid;grid-template:100% / 100%;overflow:hidden}
.fk .familyChips .familyPortrait{width:30px;height:30px}
.fk .familyChips [data-kid]{gap:5px}
.fk .familyChips button span:last-child,.fk .familyFaces button span:last-child{min-width:0;word-break:break-word}
.fk .familyChips [data-kid] .familyPortrait{margin-left:-3px}
.fk .familyPortrait img{width:100%;height:100%;object-fit:cover}
@media(max-width:350px){.fk .familyFaces button{gap:5px;font-size:.85em;padding:4px 6px}}
.fk .familyIntro{display:flex;align-items:center;justify-content:center;gap:6px;margin:-1.4dvh auto 1.2dvh;font-size:.95em;color:var(--accent-deep)}
.fk .familyIntro svg{width:1.2em}
.fk .albumIntro>div:last-child{min-width:0;max-width:64%}
.fk .albumIntro .familyLink{max-width:100%}
.fk .albumIntro .editMeta{padding:0 10px}
.fk .familyEmpty{text-align:center}
.fk .familyEmpty h3{font-size:1.5em}
.fk .familyEmpty p{font-size:.9em;margin:10px auto;color:#685549}
.familyName .deleteSection{color:#943f48;display:flex;margin:-5px auto 15px;font-size:.94em}
.familyName form[hidden]+.deleteSection{display:none}
.familyName .confirmChild footer{margin-top:16px}
.familyName .confirmChild [data-delete-child]{background:#923b48}
.familyName .childChoice{display:flex;width:100%;padding:12px 0;border-bottom:1px solid #79584435;justify-content:start}
.familyName .childChoice .familyPortrait{width:44px;height:44px;display:block;flex:none}
.familyName .childChoice+.deleteSection{margin-top:12px}
.fk .familyFaces button[aria-pressed=true]{position:relative}
.fk .familyFaces button[data-family-filter]:first-child:nth-last-child(2){flex:0 1 auto;padding-right:15px}
.fk .familyFaces:has(>[data-family-filter]:first-child:nth-last-child(2)) .addChild{flex-grow:0}
.fk .familyFaces button[aria-pressed=true]:after{content:'✓';font-size:11px;position:absolute;bottom:2px;left:calc(8.6cqw - 4px);border:1px solid #fffaf4;border-radius:50%;display:grid;place-items:center;background:var(--accent);color:white;width:16px;height:16px}
.familyName label[for=childName]{display:block;margin:18px 0 5px}
.familyName #childName{width:100%;font:inherit;font-size:16px;border:1px solid #67403155;padding:12px;border-radius:12px;background:#fffefa;color:var(--ink);user-select:text;-webkit-user-select:text}
.familyName [role=alert]{color:#923e44;margin-top:5px}
.fk .familyHelp{margin:0 auto 10px;text-align:center;display:block;font-size:.88em;color:#6b564a}
@media(max-width:350px){.fk .familyFilters{padding:7px 9px 10px}.fk .familyHead h3{font-size:18px}.fk .familyHead button{font-size:.81em}.fk .familyChips button{padding:5px 9px}}
`
document.head.append(style)
window.FamilyAlbums={enabled,badges,metadata,title,names,label,allocate,existing,filter,put,addChild,filters,navigate,picker,current}
})()
