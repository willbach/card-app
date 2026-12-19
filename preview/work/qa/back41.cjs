const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
let b=await chromium.launch({channel:'chrome'})
try{
for(const width of [320,390]){
 const p=await b.newPage({viewport:{width,height:width===320?640:844},hasTouch:true,isMobile:true})
 await p.addInitScript(()=>localStorage.setItem('fold.keep.setup.1',JSON.stringify({complete:true,discovery:true,variant:'B'})))
 const errors=[]
 p.on('pageerror',e=>{errors.push(e);console.log(String(e))})
 await p.goto(process.argv[2]||'http://127.0.0.1:8734/',{timeout:100000})
 p.setDefaultTimeout(7500)
 const label=n=>p.getByRole('button',{name:n,exact:true}).filter({visible:true}).first()
 const tap=n=>label(n).tap()
 const press=n=>p.getByText(n,{exact:true}).filter({visible:true}).first().tap()
 const pick=async()=>{const [f]=await Promise.all([p.waitForEvent('filechooser'),tap('Gallery')]);await f.setFiles('../demo/sophie.jpg')}
 await tap('Scan a card');await press('Postcard');await press('Start scan')
 await pick();await label('Back to retake photo').waitFor()
 await p.screenshot({path:'back41-'+width+'.png'})
 await tap('Back to retake photo');await label('Gallery').waitFor()
 await pick();await press('Use photo')
 await pick();await tap('Back to retake photo');await label('Gallery').waitFor()
 await pick();await press('Retake');await label('Gallery').waitFor()
 await press('Skip back');await label('Preview Front').waitFor()
 assert.deepEqual(errors,[])
 console.log('PASS',width,'Front and optional back arrow, Retake, skip back, original front retained')
 await p.close()
}
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
