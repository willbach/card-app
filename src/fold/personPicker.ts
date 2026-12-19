import * as Files from 'expo-file-system/legacy';
import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// The picker and image manipulator may both return an app-owned cache copy.
// Only delete the specific files they return, never a library/content URI.
async function releaseCopy(uri: string) {
  const canonical = (value: string) => value.replace(/^file:\/+/, 'file:///');
  const cache = Files.cacheDirectory && canonical(Files.cacheDirectory);
  if (!cache || !canonical(uri).startsWith(cache)) return;
  const path = canonical(uri).slice(cache.length);
  if (/^(?:(?:ImagePicker|ImageManipulator)\/)?[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/i.test(path)) {
    await Files.deleteAsync(uri, { idempotent: true });
  }
}

export async function choosePortrait(): Promise<string | undefined> {
  const result = await Picker.launchImageLibraryAsync({mediaTypes:['images'],quality:1});
  if (result.canceled) return;
  const uri = result.assets[0].uri;
  try {
    const context = ImageManipulator.manipulate(uri);
    try {
      // Read the decoded dimensions after EXIF orientation is applied.
      const source = await context.renderAsync();
      const {width,height} = source;
      source.release();
      const side = Math.min(width,height);
      if (!side) throw new Error('Empty image');
      context.crop({originX:Math.floor((width-side)/2),originY:Math.floor((height-side)/2),
        width:side,height:side});
      if (side > 320) context.resize({width:320,height:320});
      const portrait = await context.renderAsync();
      try {
        const image = await portrait.saveAsync({format:SaveFormat.JPEG,compress:.89,base64:true});
        try {
          if (!image.base64) throw new Error('Invalid photo');
          return 'data:image/jpeg;base64,'+image.base64;
        } finally { await releaseCopy(image.uri); }
      } finally { portrait.release(); }
    } finally { context.release(); }
  } finally { await releaseCopy(uri); }
}
