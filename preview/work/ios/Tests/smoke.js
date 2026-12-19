try {
 const find=s=>document.querySelector(s), wait=ms=>new Promise(r=>setTimeout(r,ms));
 if(window.FoldDrafts || window.DraftCloud) return 'unexpected native bridge'
 if (!find('#add')) return 'no scan button'
 find('#add').click()
 const start=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Start scan')
 if(!start) return 'no Start scan'
 start.click()
 if(find('[data-source=camera]').getAttribute('capture')!=='environment') return 'camera missing'
 const input=find('[data-source=file]')
 if(input.accept!=='image/*') return 'gallery missing'
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=840
 const ctx=canvas.getContext('2d');ctx.fillStyle='salmon';ctx.fillRect(0,0,640,840)
 const data=new DataTransfer()
 data.items.add(new File([await new Promise(r=>canvas.toBlob(r,'image/jpeg'))],'sample.jpg',{type:'image/jpeg'}))
 input.files=data.files;input.dispatchEvent(new Event('change',{bubbles:true}))
 for(let i=0;i<60&&!find('.confirmPhoto img');i++)await wait(50)
 if(!find('.confirmPhoto img'))return 'missing preview'
 await find('.confirmPhoto img').decode()
 const back=find('[aria-label^="Back to retake"]'); if(!back)return [...document.querySelectorAll('.fks button')].map(e=>e.ariaLabel||e.textContent).join('|').slice(0,200); back.click()
 if(!find('[data-source=file]'))return 'missing retake'
 const cv=await window.loadOpenCV()
 if (!cv?.warpPerspective) return 'missing OpenCV'
 return 'PASS'
} catch(e) {return e.message.slice(0,200)}
