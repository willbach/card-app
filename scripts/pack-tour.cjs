// Bundle the existing walkthrough and its artwork locally. The isolated preview
// doesn't need network access, Clerk credentials, or the Pixel storage bridge.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const demo = path.join(root, 'preview/work/demo');
const read = file => fs.readFileSync(file, 'utf8');
const data = (file, type) => 'data:' + type + ';base64,' + fs.readFileSync(file).toString('base64');

function documentTemplate() {
  const script = read(path.join(demo, 'onboarding.js'));
  const shell = read(path.join(root, 'src/fold/tour-shell.html'));
  const art = read(path.join(demo, 'index.html')).split('\n')
    .filter(line=>line.startsWith('.welcomeArt')).join('\n')
    .replace(/url\(([\w-]+\.jpg)\)/g, (_, file) =>
      'url(' + data(path.join(root, 'assets/fold', file), 'image/jpeg') + ')');
  if (!art) throw Error('Missing welcome artwork');
  const names = new Set((script + shell).match(/[\w-]+\.jpg/g));
  const images = Object.fromEntries([...names].map(name =>
    [name, data(path.join(root, 'assets/fold', name), 'image/jpeg')]));
  const {starterAlbums,colors,motifs,gold}=require('../src/fold/coverArt.js');
  const covers=starterAlbums.map(({name,motif,color})=>({
    name, background:colors.find(c=>c.id===color).hex, gold, path:motifs.find(m=>m.id===motif).path,
  }));
  return shell.replace('/* COVERS */',()=>JSON.stringify(covers)).replace(/url\((\w+\.woff2)\)/g, (_, file) =>
    'url(' + data(path.join(demo, file), 'font/woff2') + ')')
    .replace('</style>', () => art + '\n</style>')
    .replace('/* IMAGES */', () => JSON.stringify(images))
    .replace('/* TOUR */', () => script);
}

function pack() {
  const target = path.join(root,'src/fold/tour.generated.json');
  const content = JSON.stringify({html:documentTemplate()});
  if (!fs.existsSync(target) || read(target) !== content) fs.writeFileSync(target, content);
}
module.exports = {documentTemplate, pack};
