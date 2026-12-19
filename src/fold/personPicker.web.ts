// Decode locally. Discard the original, its metadata and the picker URL.
export function choosePortrait(): Promise<string | undefined> {
  return new Promise((resolve,reject) => {
    const input=document.createElement('input');
    input.type='file';
    input.accept='image/*';
    input.oncancel=()=>resolve(undefined);
    input.onchange=async()=>{
      const file=input.files?.[0];
      input.value='';
      if(!file) return resolve(undefined);
      const url=URL.createObjectURL(file);
      try {
        const img=new Image();
        img.src=url;
        await img.decode();
        const side=Math.min(img.naturalWidth,img.naturalHeight);
        if (!side) throw new Error('Empty photo');
        const canvas=document.createElement('canvas');
        const size=Math.min(side,320);
        canvas.width=canvas.height=size;
        const ctx=canvas.getContext('2d')!;
        ctx.fillStyle='#fffcf5';ctx.fillRect(0,0,size,size);
        ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,size,size);
        resolve(canvas.toDataURL('image/jpeg',.89));
      } catch(error) { reject(error); }
      finally { URL.revokeObjectURL(url); }
    };
    input.click();
  });
}
