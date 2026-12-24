// Memory dates are calendar labels, not instants. Only Today uses local time.
export function calendarDate(year:number,month:number,day:number){
  return [year,String(month).padStart(2,'0'),String(day).padStart(2,'0')].join('-');
}

export function todayLabel(date=new Date()){
  return calendarDate(date.getFullYear(),date.getMonth()+1,date.getDate());
}

export function monthGrid(year:number,month:number){
  const offset=(new Date(Date.UTC(year,month-1,1)).getUTCDay()+6)%7;
  const count=new Date(Date.UTC(year,month,0)).getUTCDate();
  return Array.from({length:offset+count},(_,index)=>index<offset?0:index-offset+1);
}
