// Both numbers use dp. A window that already resized ends at or above the IME.
export function keyboardOverlap(height:number,keyboardTop?:number){
  return keyboardTop!==undefined&&keyboardTop>0?Math.max(0,height-keyboardTop):0;
}

// Leave room for the next action if it fits. Never sacrifice the field itself
// for extra space, particularly on a landscape phone or with a long note.
export function fieldScroll(top:number,fieldHeight:number,viewport:number){
  if(viewport<=0||fieldHeight<=0)return 0;
  if(fieldHeight>viewport)return top>0||top+fieldHeight<viewport?top:0;
  const margin=Math.min(12,(viewport-fieldHeight)/2);
  if(top<margin)return top-margin;
  const spare=Math.min(60,viewport-fieldHeight-margin);
  return Math.max(0,top+fieldHeight+spare-viewport);
}
