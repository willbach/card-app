export const day = 86400000;
export function newer(candidate:string,current:string){
  const valid=/^\d+(\.\d+){0,2}$/;
  if(!valid.test(candidate)||!valid.test(current))return false;
  const a=candidate.split('.').map(Number), b=current.split('.').map(Number);
  for(let i=0;i<3;i++)if((a[i]||0)!==(b[i]||0))return (a[i]||0)>(b[i]||0);
  return false;
}
export function updateDue(last:number,now:number){
  return !last || now-last>=31*day;
}
export function reviewDue(opens:number,last:number,askedVersion:string,current:string,now:number){
  return opens>=50 && askedVersion!==current && (!last||now-last>=30*day);
}
export function releaseDue(previous:string|null,current:string){
  return !!previous && newer(current,previous);
}
