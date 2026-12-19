;(()=>{
// In a release the verified local bundle sits in a non-executable script.
// Development loads the same pinned file from this page's vendor directory.
const embedded=document.getElementById('fold-opencv')
let loading
window.loadOpenCV=()=>loading??=new Promise((resolve,reject)=>{
 const script=document.createElement('script')
 const fail=()=>{clearTimeout(timer);script.remove();reject(new Error('OpenCV is unavailable'))}
 const timer=setTimeout(fail,20000)
 const ready=module=>{
  if(!['Mat','Canny','findContours','HoughLinesP','getPerspectiveTransform','warpPerspective','Sobel'].every(key=>typeof module?.[key]==='function'))return fail()
  clearTimeout(timer)
  script.remove()
  embedded?.remove()
  // Emscripten 4.12's module.then returns the same module. Hide the thenable
  // from promise assimilation to avoid an infinite recursive resolution.
  resolve(Object.create(module,{then:{value:undefined}}))
 }
 const initialize=()=>{
  if(window.cv?.Mat)ready(window.cv)
  else if(window.cv?.then)window.cv.then(ready,fail)
  else fail()
 }
 if(!window.WebAssembly)return fail()
 if(embedded){
  script.textContent=embedded.textContent
  document.head.append(script)
  initialize()
 }else{
  script.src='vendor/opencv-4.12.0.js'
  script.onload=initialize
  script.onerror=fail
  document.head.append(script)
 }
})
})()
