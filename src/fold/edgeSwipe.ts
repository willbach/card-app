// Distances are in points. The gesture recognizer limits where a pan can start.
export const edgeWidth=24;
export function isBackSwipe({translationX:x,translationY:y,velocityX:v}:{
  translationX:number;translationY:number;velocityX:number;
}){
  return x>Math.abs(y)*1.5 && v>=-100 && (x>=72 || (x>=32 && v>=550));
}
