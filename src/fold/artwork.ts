import type {AlbumBackup} from './Covers';
import type {Artist,Card} from './shared';

export function fullDate(value:string){
  if(!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value))return false;
  const stamp=Date.parse(value+'T00:00:00Z');
  return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value;
}

// Calendar months, independent of the device time zone. Clamp anniversaries
// to the last day of shorter months, including February in non-leap years.
export function ageAt(birth:string|undefined,date:string){
  if(!birth||!fullDate(birth)||!fullDate(date)||birth>date)return '';
  const [y,m,d]=birth.split('-').map(Number);
  const [year,month,day]=date.split('-').map(Number);
  const last=new Date(Date.UTC(year,month,0)).getUTCDate();
  const total=(year-y)*12+month-m-Number(day<Math.min(d,last));
  const years=Math.floor(total/12),months=total%12;
  if(!total)return 'Under 1 month';
  return [years&&years+(years===1?' year':' years'),months&&months+(months===1?' month':' months')].filter(Boolean).join(', ');
}

// Older scans store one profile or a handwritten name.
export function artistsOf(card:Card):Artist[]{
  return card.artists??(card.artistId||card.artist?[{id:card.artistId,name:card.artist??''}]:[]);
}

export function creditArtists(card:Card,artists:Artist[]):Card{
  // Keep the printable credit readable in older clients and in search.
  const artist=artists.map(a=>a.name.trim()).filter(Boolean).join(' & ');
  return {...card,artists,artist,artistId:artists.length===1?artists[0].id:undefined};
}

export function refreshArtists(card:Card,lookup:(id:string)=>string|undefined):Card{
  const artists=artistsOf(card);
  const updated=artists.map(a=>{
    const name=a.id&&lookup(a.id);
    return name&&name!==a.name?{...a,name}:a;
  });
  return updated.some((a,i)=>a!==artists[i])?creditArtists(card,updated):card;
}

export function byline(card:Card){
  return card.artist?.trim()?'By '+card.artist.trim():'Artwork';
}

export function childMemories(cards:Card[],id:string){
  return cards.filter(c=>c.format==='artwork'?artistsOf(c).some(a=>a.id===id):!c.sent&&c.recipientChildId===id)
    .sort((a,b)=>b.date.localeCompare(a.date));
}

// A selected album is a template, never a request to move its other memories.
export function artworkAlbums(card:Card,records:ReadonlyMap<string,AlbumBackup[number][1]>,
  profiles:ReadonlyMap<string,string>,newId:()=>string){
  const created:AlbumBackup=[];
  if(card.format!=='artwork')return {card,created};
  const artists=new Set(artistsOf(card).map(a=>a.id));
  const owners=[...profiles].filter(([id])=>artists.has(id));
  const children=owners.map(([id])=>id);
  if(!children.length)return {card,created};

  const key=(name:string)=>name.trim().replace(/\s+/g,' ').toLowerCase();
  const matches=new Map<string,string>();
  for(const [id,album] of records){
    if(album.children.length===children.length&&children.every(child=>album.children.includes(child)))
      matches.set(key(album.title),id);
  }
  const selected=new Set<string>();
  for(const id of card.albums??[card.album]){
    if(!id||key(id)==='other')continue;
    const source=records.get(id);
    // A personal album shared with these artists is an explicit choice, even
    // when other children share it too. Keep this single album and its cover.
    if(source?.includeMe&&children.every(child=>source.children.includes(child))){
      selected.add(id);
      continue;
    }
    const title=source?.title??id;
    let target=matches.get(key(title));
    if(!target){
      target=newId();
      created.push([target,{title,children,design:source?.design??null},owners]);
      matches.set(key(title),target);
    }
    selected.add(target);
  }
  const albums=[...selected];
  return {card:albums.length?{...card,album:albums[0],albums}:card,created};
}
