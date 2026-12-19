import React from 'react';
import { Image as NativeImage, type ImageSourcePropType } from 'react-native';
import { Image, type ImageSource } from 'expo-image';

// Scans and restored photos include oriented pixel dimensions. Bundled
// examples use the native asset registry and never need a second fetch.
export function photoRatio(photo: ImageSourcePropType, fallback = .75) {
  const item = typeof photo === 'number' ? NativeImage.resolveAssetSource?.(photo) :
    Array.isArray(photo) ? photo[0] : photo;
  return item?.width && item.height ? item.width / item.height : fallback;
}

export function fittedPhoto(photo: ImageSourcePropType, width: number, height: number, turns = 0) {
  const ratio = photoRatio(photo);
  const w = turns%2 ? Math.min(height,width*ratio) : Math.min(width,height*ratio);
  return {width:w, height:w/ratio};
}

export function CardPhoto({photo,width,height,turns=0}:{
  photo:ImageSourcePropType; width?:number; height?:number; turns?:number;
}){
  const ratio=photoRatio(photo);
  const bounds=width&&height ? fittedPhoto(photo,width,height,turns) :
    {width:(Math.min(1,ratio*1.8)*100+'%') as `${number}%`,aspectRatio:ratio};
  return <Image source={photo as ImageSource} cachePolicy="none" contentFit="contain"
    style={{...bounds,borderRadius:4,alignSelf:'center',transform:[{rotate:turns*90+'deg'}]}}/>;
}
