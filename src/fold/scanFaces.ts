import type {Card} from './shared';
import type {Face} from './draftBook';

export function faceLabels(format:Card['format']) {
  if(format==='artwork')return ['Artwork'];
  return ['Front',...(format==='folded'?['Inside left','Inside right']:
    format==='top'?['Inside top','Inside bottom']:[]),'Back'];
}

export function savedFaces(card:Card):Face[] {
  // Before faceLabels, two photos meant front and back, as in Viewer.
  const labels=card.faceLabels??(card.images.length===2&&card.format!=='artwork'
    ?['Front','Back']:faceLabels(card.format));
  return card.images.map((original,i)=>({
    original,label:labels[i]??'Page '+(i+1),extra:card.format==='artwork'?i>0:!!labels[i]?.startsWith('Insert '),turns:0,
  }));
}

export type InsideAction={slot:1|2;index:number;title:string;both:boolean};
export function insideActions(format:Card['format'],faces:Face[]):InsideAction[]{
  if((format!=='folded'&&format!=='top')||faces[0]?.label!=='Front')return [];
  const [,first,second]=faceLabels(format);
  const a=faces.findIndex(f=>f.label===first),b=faces.findIndex(f=>f.label===second);
  const actions:InsideAction[]=[];
  if(a<0&&b<0)actions.push({slot:1,index:1,title:'Add both inside pages',both:true});
  if(a<0)actions.push({slot:1,index:1,title:'Add '+first.toLowerCase(),both:false});
  if(b<0)actions.push({slot:2,index:a<0?1:a+1,title:'Add '+second.toLowerCase(),both:false});
  return actions;
}

// A spread added to a saved front must insert both halves, never replace
// whatever already follows the front (including a back or an insert).
export function acceptFaces(faces:Face[],index:number,adding:boolean,captured:Face[]){
  const next=faces.slice();
  next.splice(index,adding?0:captured.length,...captured);
  return next;
}

export function canChooseFold(format:Card['format'],faces:Face[]){
  return (format==='photo'||format==='postcard'||format==='invitation')&&
    faces[0]?.label==='Front'&&(faces.length===1||faces.length===2&&faces[1].label==='Back');
}

export function hasInsideSpread(card:Card){
  if(card.format!=='folded'&&card.format!=='top'||card.images.length<3)return false;
  const labels=faceLabels(card.format);
  return !card.faceLabels||(card.faceLabels[1]===labels[1]&&card.faceLabels[2]===labels[2]);
}
