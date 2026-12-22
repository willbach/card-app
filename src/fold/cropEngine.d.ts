export type Point = { x:number; y:number };
type RGBA=Uint8ClampedArray|Uint8Array;
export function valid(points:ReadonlyArray<Point>):boolean;
export type DetectionInfo = {crease?:boolean};
export type FoldHint = 'left'|'right'|'top'|'bottom';
export function detect(rgba:RGBA,width:number,height:number,hint?:FoldHint,info?:DetectionInfo):Point[]|null;
export function rectify(rgba:RGBA,width:number,height:number,points:ReadonlyArray<Point>,maxEdge?:number,outline?:ReadonlyArray<Point>):{data:Uint8ClampedArray;width:number;height:number};
