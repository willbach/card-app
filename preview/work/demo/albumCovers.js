;(()=>{
const art=window.CoverArt
const original={'Christmas':'album1.jpg','Birthdays':'album2.jpg','Our wedding':'album3.jpg','Family':'album4.jpg'}
const defaultLooks={'Christmas':['tree','forest'],'Birthdays':['cake','rose'],'Our wedding':['rings','sage'],'Family':['house','navy']}
const choices=[new Map(),new Map()]
let chosen=choices[0]
const chooseState=demo=>{chosen=choices[+demo]}
const esc=s=>String(s).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const motif=id=>art.motifs.find(item=>item.id===id)||art.motifs[0]
const color=id=>art.colors.find(item=>item.id===id)||art.colors[0]
const icon=id=>'<svg aria-hidden="true" viewBox="0 0 100 100"><path d="'+motif(id).path+'"/></svg>'
const defaults=name=>{
 const [motif,color]=Object.hasOwn(defaultLooks,name)?defaultLooks[name]:['sprig','sage']
 return {motif,color,original:Object.hasOwn(original,name)}
}
const save=(name,look)=>{if(look.original)chosen.delete(name);else chosen.set(name,{...look})}
const cover=(id,look=chosen.get(id)||defaults(id),name=id)=>{
 if(look.original&&Object.hasOwn(original,name))return '<img class="preview" alt="'+esc(name)+'" src="'+original[name]+'">'
 const size=name.length>33?'small':name.length>20||name.split(/\s+/).some(word=>word.length>10)?'medium':''
 return '<div class="boundBook" style="--cloth:'+color(look.color).hex+';--foil:'+art.gold+'"><div class="foilFrame '+size+'">'+icon(look.motif)+'<span>'+esc(name)+'</span></div></div>'
}
const style=document.createElement('style')
style.textContent=`
.fk .boundBook{position:relative;container-type:inline-size;width:100%;aspect-ratio:3/4;display:grid;grid-template-rows:minmax(0,1fr);grid-template-columns:minmax(0,1fr);padding:6% 6% 6% 10%;border-radius:4px 7px 7px 4px;color:var(--foil);background:
 linear-gradient(90deg,#2c180e55,#fff4 1.8%,#61392136 4%,#19080550 6.4%,#fff2 7.5%,transparent 10%,#ffffff0d 80%,#15080620 100%),
 repeating-linear-gradient(86deg,#fff8eb13 0 1px,transparent 1px 2.5px),
 repeating-linear-gradient(1deg,#12060815 0 1px,transparent 1px 2.7px),var(--cloth);
 box-shadow:inset 0 1px 2px #fff3,inset -2px -2px 3px #24100230,0 2px 2px #36190642,0 6px 11px -4px #36190654}
.fk .boundBook .foilFrame{display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;border:1px solid currentColor;outline:1px solid #ffde8fab;outline-offset:-4px;margin:2%;padding:5%;gap:8cqw;min-height:0;box-shadow:0 1px 1px #24090040}
.fk .boundBook .foilFrame span{font:italic 600 15.2cqw/1.04 var(--serif);text-shadow:0 1px 1px #25100080;overflow-wrap:anywhere;letter-spacing:-.03em}
.fk .foilFrame svg,.fk .motifChoice svg{stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;fill:none;width:32px;height:32px}
.fk .foilFrame svg{width:63cqw;height:63cqw;flex-shrink:1;min-height:26cqw;filter:drop-shadow(0 1px 0 #36170066)}
.fk .foilFrame.medium span{font-size:12cqw}.fk .foilFrame.small span{font-size:10cqw}
.fk .foilFrame:is(.medium,.small) svg{width:48cqw;height:48cqw}
.fk .albumMini{display:block;width:25px;flex-shrink:0}
.fk .albumMini img,.fk .albumMini .boundBook{border-radius:2px;box-shadow:0 2px 3px #29120a29}
.fk .albumMini .foilFrame{outline:none;border:0;gap:0}
.fk .albumMini .foilFrame span{display:none}
.fk .albumMini .foilFrame svg{width:80cqw;height:80cqw}
.fk .albumIntro{display:flex;align-items:center;gap:16px;margin:0 auto 23px;justify-content:center;text-align:center}
.fk .albumIntro .albumHero{width:min(27%,104px)}
.fk .albumIntro .editMeta{border-radius:24px;padding:0 15px;border:1px solid #ab726e82;margin-top:8px;font-size:.95em}
.fk .coverChooser{margin-top:7px;container-type:inline-size;scroll-margin-top:6px}
.fk .coverTabs{display:grid;grid-template-columns:1.25fr 1fr .95fr .95fr;padding:3px;gap:2px;background:#eee3db;border-radius:22px;margin-top:3px}
.fk .coverTabs button{font-size:.84em;border-radius:20px;letter-spacing:-.02em;min-height:42px}
.fk .coverTabs [aria-pressed=true]{background:var(--accent-soft);box-shadow:0 1px 5px #34170526;color:var(--accent-deep);font-weight:650}
.fk .coverChooser .motifName{display:block;color:#70574a;font-size:.81em;text-align:center;margin:8px 0 0}
.fk .coverChooser .motifGrid{max-height:clamp(164px,calc(100dvh - 618px),310px);overflow-y:auto;scrollbar-color:#ad9581 #ede4da;scrollbar-width:thin;padding:2px 6px 6px 2px}
.fk .coverChooser .motifGrid[hidden]{display:none}
.fk .motifGrid .motifChoice{min-height:70px}
.fk .motifGrid .motifChoice:focus-visible{outline-offset:-3px}
.fk .coverChooser .presetGrid{grid-template-columns:repeat(3,minmax(0,1fr))}
.fk .presetGrid .motifChoice{position:relative;background:var(--cover);color:var(--foil);padding:7px 3px;min-height:82px}
.fk .presetGrid .motifChoice svg{width:37px;height:37px}
.fk .presetGrid .motifChoice span{color:white;letter-spacing:0;text-shadow:0 1px 1px #35180368}
.fk .presetGrid .motifChoice[aria-pressed=true]{background:var(--cover);box-shadow:inset 0 0 0 2px var(--foil),inset 0 0 0 4px var(--cover),inset 0 0 0 5px #ffe4a073}
.fk .presetGrid .motifChoice[aria-pressed=true]:after{content:'✓';position:absolute;top:3px;right:7px;font-size:13px;font-weight:bold}
.fk .coverChooser .swatchGrid{margin-top:5px}
.fk .coverChooser .swatchGrid button{min-height:42px}
@media(min-height:660px){.fk .createAlbum .coverSwatches{position:sticky;top:0;background:#fcf6ef;z-index:2;border-radius:12px;padding:8px 6px}}
@media(max-height:650px){.fk .coverTabs button{min-height:38px;font-size:.79em}.fk .coverChooser .swatchGrid button{min-height:36px}.fk .coverSwatches{padding-block:3px}.fk .coverChooser .motifGrid{max-height:137px}.fk .motifGrid .motifChoice{min-height:63px}.fk .coverChooser .restoreCover{min-height:36px}}

.fk .coverSwatches{display:grid;grid-template-columns:41% 1fr;align-items:center;gap:6%;padding:8px 0 12px}
.fk .coverSwatches .liveBook{width:100%;max-width:151px;justify-self:center}
.fk .coverChooser h3{display:flex;align-items:baseline;gap:8px;justify-content:space-between;font-size:1.55em}
.fk .coverChooser h3 small{font:500 .54em Body,sans-serif;letter-spacing:.01em;color:#694b43;text-align:right}
.fk .swatchGrid,.fk .motifGrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:8px 0 0}
.fk .swatchGrid{gap:3px}
.fk .swatchGrid button{min-width:0;width:100%;border-radius:50%;position:relative}
.fk .swatchGrid i{display:grid;place-items:center;width:min(78%,36px);aspect-ratio:1;border-radius:50%;background:var(--tone);box-shadow:inset 0 1px 3px #230e0a40,0 1px 2px #3a150e26}
.fk .swatchGrid [aria-pressed=true] i{outline:2px solid var(--tone);outline-offset:3px}
.fk .swatchGrid [aria-pressed=true] i:after{content:'';border-right:2px solid white;border-bottom:2px solid white;width:6px;height:12px;transform:translateY(-1px) rotate(45deg)}
.fk .motifChoice{padding:6px 1px 5px;flex-direction:column;gap:3px;border-radius:12px;border:1px solid #82675840;background:#fffaf4;color:#79522c;min-width:0}
.fk .motifChoice span{font-size:.77em;line-height:1.1;color:#56423c;letter-spacing:-.02em}
.fk .motifChoice[aria-pressed=true]{color:var(--foil);background:var(--tone);box-shadow:inset 0 0 0 2px #ffffff42}
.fk .motifChoice[aria-pressed=true] span{color:white;text-shadow:0 1px 2px #41231188}
.fk .restoreCover{display:block;font-size:.83em;color:var(--accent-deep);text-decoration:underline;width:100%}
.fk .restoreCover:disabled{color:#675749;text-decoration:none}
.fk:has(.createAlbum){padding-bottom:0}
.fk:has(.createAlbum) .bar{margin-bottom:10px}
.fk .createAlbum label{display:block;min-height:0;text-align:left;font:600 1.4em var(--serif)}
.fk .createAlbum input{margin-bottom:3px}
.fk .createAlbum [role=alert]{color:#8c3341;display:block;font-size:.9em}
.fk .createAlbum .bookActions{padding:12px 0 7px;position:sticky;bottom:0;background:linear-gradient(transparent,#fcf6ef 15%);z-index:3}
.fk .bookActions button{margin:0;font-size:1em}
.fk .inlineCover summary{padding:8px 0;font-size:.96em;text-align:left}
.fk .inlineCover .coverChooser{margin-bottom:15px}
@media(max-height:650px){.fk .createAlbum .bookActions{position:static}.fk .createAlbum label{font-size:1.2em}.fk .createAlbum input{margin-block:2px}.fk:has(.createAlbum) .bar{margin-bottom:3px}}
@container (max-width:320px){
 .fk .coverChooser h3{font-size:1.36em}
 .fk .motifGrid{gap:4px}
 .fk .motifChoice span{font-size:.72em}
 .fk .motifChoice svg{width:27px;height:27px}
 .fk .swatchGrid{gap:0}
 .fk .swatchGrid i{width:69%}
}
`
document.head.append(style)
function mount(root,getTitle,existing,initial){
 let look={...(initial||chosen.get(existing)||defaults(existing))}
 const canRestore=existing&&Object.hasOwn(original,existing)
 const group=(cls,label,html)=>'<div class="'+cls+'" role="group" aria-label="'+label+'">'+html+'</div>'
 root.innerHTML='<div class="coverSwatches"><div class="liveBook"></div><div><h3>Colour <small class="colorName"></small></h3>'+
  group('swatchGrid','Cover colour',art.colors.map(c=>'<button type="button" aria-label="'+esc(c.name)+'" title="'+esc(c.name)+'" data-tone="'+c.id+'"><i style="--tone:'+c.hex+'"></i></button>').join(''))+
  (canRestore?'<button class="restoreCover" type="button" data-original>Restore original</button>':'')+'</div></div>'+
  group('coverTabs','Cover options',['Illustrations','Life events','Holidays','Artwork'].map((t,i)=>'<button type="button" data-section="'+i+'" aria-pressed="'+(i===0)+'">'+t+'</button>').join(''))+
  '<span class="motifName" aria-live="polite"></span>'+
  group('motifGrid','Gold illustration',art.motifs.map(m=>'<button type="button" class="motifChoice" data-motif="'+m.id+'">'+icon(m.id)+'<span>'+esc(m.name)+'</span></button>').join(''))+
  ['Life events','Holidays','Artwork'].map(category=>group('motifGrid presetGrid',category,art.themes.map((t,i)=>category===t.category?'<button type="button" class="motifChoice" data-preset="'+i+'" style="--cover:'+color(t.color).hex+'">'+icon(t.motif)+'<span>'+esc(t.name)+'</span></button>':'').join(''))).join('')
 let section=0
 const grids=[...root.querySelectorAll('.motifGrid')]
 const q=s=>root.querySelector(s)
 function paint(){
  q('.liveBook').innerHTML=cover(getTitle()||'Your album',look)
  q('.colorName').textContent=look.original?'Original':color(look.color).name
  q('.motifName').textContent=section?'Choose a colour and illustration together.':look.original?'Original artwork':'Gold foil · '+motif(look.motif).name
  grids.forEach((g,i)=>g.hidden=i!==section)
  root.querySelectorAll('[data-section]').forEach((b,i)=>b.setAttribute('aria-pressed',section===i))
  root.querySelectorAll('[data-preset]').forEach(b=>{
   const t=art.themes[+b.dataset.preset]
   b.setAttribute('aria-pressed',!look.original&&t.motif===look.motif&&t.color===look.color)
  })
  root.style.setProperty('--tone',color(look.color).hex)
  root.style.setProperty('--foil',art.gold)
  root.querySelectorAll('button[data-tone],button[data-motif]').forEach(b=>{
   b.setAttribute('aria-pressed',!look.original&&(b.dataset.tone===look.color||b.dataset.motif===look.motif))
  })
  if(canRestore){
   const b=q('[data-original]')
   b.disabled=look.original
   b.textContent=look.original?'Original cover':'Restore original'
  }
 }
 root.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  e.stopPropagation()
  if(b.hasAttribute('data-section'))section=Number(b.dataset.section)
  else if(b.hasAttribute('data-preset')){
   const t=art.themes[+b.dataset.preset]
   look={original:false,color:t.color,motif:t.motif}
  }
  else if(b.hasAttribute('data-original'))look=defaults(existing)
  else look={original:false,color:b.dataset.tone||look.color,motif:b.dataset.motif||look.motif}
  paint()
  const viewport=root.closest('#panel').getBoundingClientRect()
  if(root.getBoundingClientRect().top<viewport.top||grids[section].getBoundingClientRect().bottom>viewport.bottom-64)root.scrollIntoView({block:'start'})
 }
 paint()
 return {paint,read:()=>({...look})}
}
window.AlbumCovers={snapshot:id=>chosen.get(id),cover,mount,save,original,chooseState}
})()
