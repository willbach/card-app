const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright-core')

// Exercise the exact embedded page, with network access disabled from launch.
async function test(file) {
 const browser = await chromium.launch({channel:'chrome'})
 try {
  const page = await browser.newPage({offline:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const errors = [], external = []
  page.on('pageerror',err=>errors.push(err.message))
  page.on('request',req=>{
   const url=req.url()
   if(!url.startsWith('blob:')&&!url.startsWith('data:')&&url!==pathToFileURL(file).href)external.push(url.slice(0,100))
  })
  await page.goto(pathToFileURL(file).href)
  assert.equal(await page.evaluate(()=>typeof window.cv),'undefined','OpenCV should load lazily')
  assert.match(await page.locator('#fold-opencv-notice').textContent(),/Apache License/)
  const metrics = await page.evaluate(async()=>{
   const started=performance.now()
   const [cv,other]=await Promise.all([window.loadOpenCV(),window.loadOpenCV()])
   if(cv!==other||cv!==await window.loadOpenCV())throw Error('Multiple WASM instances')
   const ready=performance.now()
   const mats=[]
   const use=mat=>{mats.push(mat);return mat}
   try{
    const src=use(cv.Mat.zeros(450,900,cv.CV_8UC4))
    const white=new cv.Scalar(255,255,255,255)
    cv.rectangle(src,new cv.Point(50,40),new cv.Point(850,410),white,-1)
    cv.line(src,new cv.Point(450,40),new cv.Point(450,410),new cv.Scalar(30,30,30,255),4)
    const gray=use(new cv.Mat()),edges=use(new cv.Mat()),lines=use(new cv.Mat()),sobel=use(new cv.Mat())
    const contours=use(new cv.MatVector()),hierarchy=use(new cv.Mat())
    cv.cvtColor(src,gray,cv.COLOR_RGBA2GRAY)
    cv.Sobel(gray,sobel,cv.CV_32F,1,0,3)
    cv.Canny(gray,edges,35,110)
    cv.findContours(edges,contours,hierarchy,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)
    cv.HoughLinesP(edges,lines,1,Math.PI/180,40,130,10)
    const from=use(cv.matFromArray(4,1,cv.CV_32FC2,[51,41,849,41,849,409,51,409]))
    const to=use(cv.matFromArray(4,1,cv.CV_32FC2,[0,0,799,0,799,369,0,369]))
    const transform=use(cv.getPerspectiveTransform(from,to)),warped=use(new cv.Mat())
    cv.warpPerspective(gray,warped,transform,new cv.Size(800,370))
    return {build:cv.getBuildInformation().match(/OpenCV \d+\.\d+\.\d+/)[0],ms:Math.round(ready-started),
     contours:contours.size(),lines:lines.rows,paper:warped.ucharPtr(180,200)[0],crease:warped.ucharPtr(180,400)[0]}
   }finally{mats.reverse().forEach(mat=>mat.delete())}
  })
  assert.equal(metrics.build,'OpenCV 4.12.0')
  assert(metrics.contours>0&&metrics.lines>=4&&metrics.paper>240&&metrics.crease<50)
  assert.deepEqual(errors,[])
  assert.deepEqual(external,[])
  console.log('Offline OpenCV check passed',metrics)
 }finally{await browser.close()}
}
test(process.argv[2]).catch(error=>{console.error(error);process.exitCode=1})
