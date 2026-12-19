from pathlib import Path
import base64
import hashlib
src=Path('work/demo')
html=(src/'index.html').read_text()
for f in src.glob('*.js'):
 html=html.replace('<script src="'+f.name+'"></script>', '<script>\n'+f.read_text()+'\n</script>')
for f in sorted(src.iterdir(),key=lambda f:-len(f.name)):
 if f.suffix in ('.woff2','.jpg'):
  mime = 'font/woff2' if f.suffix=='.woff2' else 'image/jpeg'
  html=html.replace(f.name,'data:'+mime+';base64,'+base64.b64encode(f.read_bytes()).decode())
 if f.suffix=='.txt':
  html+='\n<!--\n'+f.read_text()+'\n-->\n'
# Insert last, after normal filename substitutions, to keep the JS/WASM bytes intact.
vendor=src/'vendor'
cv=(vendor/'opencv-4.12.0.js').read_bytes()
if hashlib.sha256(cv).hexdigest()!='bd0c3e6448043de04f6a64a12cb7b759f78c3ab8f7c35c9f2e0f71c88bb17103':
 raise ValueError('Unexpected OpenCV bundle. Check its source and license before updating the hash.')
notice=(vendor/'NOTICE.txt').read_text()+'\n'+(vendor/'LICENSE-OpenCV.txt').read_text()
if html.count('<!--offline-opencv-->')!=1 or b'</script' in cv.lower() or '</script' in notice.lower():
 raise ValueError('Invalid offline OpenCV embedding')
html=html.replace('<!--offline-opencv-->', '<script type="text/plain" id="fold-opencv-notice">'+notice+'</script>'+
 '<script type="text/plain" id="fold-opencv">'+cv.decode()+'</script>')
Path('outputs/Fold-and-Keep.html').write_text(html)
