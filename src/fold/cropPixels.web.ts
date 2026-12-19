import type {ImageSourcePropType} from 'react-native';
import {Asset} from 'expo-asset';

function canvas2d(width:number,height:number) {
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvas unavailable');
  return ctx;
}

export async function pixels(photo:ImageSourcePropType,limit:number) {
  const image=new Image();
  image.src=typeof photo==='number' ? Asset.fromModule(photo).uri : Array.isArray(photo)?'':photo.uri??'';
  await image.decode();
  const scale=Math.min(1,limit/Math.max(image.naturalWidth,image.naturalHeight));
  const width=Math.max(1,Math.round(image.naturalWidth*scale)), height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas2d(width,height);
  ctx.drawImage(image,0,0,width,height);
  return ctx.getImageData(0,0,width,height);
}

export async function encode({data,width,height}:{data:Uint8ClampedArray;width:number;height:number}) {
  const ctx=canvas2d(width,height);
  const output=ctx.createImageData(width,height);
  output.data.set(data);
  ctx.putImageData(output,0,0);
  return {uri:ctx.canvas.toDataURL('image/jpeg',.96),width,height};
}
