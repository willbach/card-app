import {Image, type ImageSourcePropType} from 'react-native';

// Native photos are already EXIF-normalized, in-memory JPEGs. Use an in-memory
// CPU surface so detection never has to transfer full camera pixels into JS.
export async function pixels(photo:ImageSourcePropType, limit:number) {
  const {Skia,ColorType,AlphaType,FilterMode,MipmapMode}=await import('@shopify/react-native-skia');
  const uri=Image.resolveAssetSource(photo).uri;
  const bytes=uri.startsWith('data:') ? Skia.Data.fromBase64(uri.slice(uri.indexOf(',')+1))
    : await Skia.Data.fromURI(uri);
  const image=Skia.Image.MakeImageFromEncoded(bytes);
  bytes.dispose();
  if(!image)throw Error('Decode failed');
  try {
    const w=image.width(), h=image.height(), scale=Math.min(1,limit/Math.max(w,h));
    const width=Math.max(1,Math.round(w*scale)), height=Math.max(1,Math.round(h*scale));
    const surface=Skia.Surface.Make(width,height);
    if(!surface)throw Error('Insufficient memory');
    try {
      surface.getCanvas().drawImageRectOptions(image,Skia.XYWHRect(0,0,w,h),Skia.XYWHRect(0,0,width,height),
        FilterMode.Linear,MipmapMode.None);
      const snapshot=surface.makeImageSnapshot();
      try {
        const rgba=snapshot.readPixels(0,0,{width,height,colorType:ColorType.RGBA_8888,alphaType:AlphaType.Premul});
        if(!rgba||rgba.byteLength!==width*height*4)throw Error('Unreadable image');
        return {width,height,data:new Uint8ClampedArray(rgba.buffer,rgba.byteOffset,rgba.byteLength)};
      } finally { snapshot.dispose(); }
    } finally { surface.dispose(); }
  } finally { image.dispose(); }
}

export async function encode({data,width,height}:{data:Uint8ClampedArray;width:number;height:number}) {
  const {Skia,ColorType,AlphaType,ImageFormat}=await import('@shopify/react-native-skia');
  const bytes=Skia.Data.fromBytes(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));
  const output=Skia.Image.MakeImage({width,height,colorType:ColorType.RGBA_8888,alphaType:AlphaType.Opaque},bytes,width*4);
  bytes.dispose();
  if(!output)throw Error('Encoding failed');
  try {
    return {uri:'data:image/jpeg;base64,'+output.encodeToBase64(ImageFormat.JPEG,96),width,height};
  } finally { output.dispose(); }
}
