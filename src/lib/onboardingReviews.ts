type Review={quote:string;author?:string};

export async function loadReviews(baseUrl:string):Promise<Review[]>{
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),2500);
  try{
    const response=await fetch(baseUrl+'/api/onboarding/v1/reviews',{signal:controller.signal});
    if(!response.ok)return [];
    const data=await response.json();
    if(!Array.isArray(data?.reviews))return [];
    const reviews:Review[]=[];
    for(const row of data.reviews){
      if(typeof row?.quote!=='string'||!row.quote.trim())continue;
      const author=typeof row.author==='string'?row.author.trim():'';
      reviews.push({quote:row.quote.trim(),...(author?{author}:{})});
      if(reviews.length===5)break;
    }
    return reviews.length>=3?reviews:[];
  }catch{
    return [];
  }finally{
    clearTimeout(timer);
  }
}

export function tourDocument(template:string,variant:'A'|'B',reviews:Review[]){
  // Keep review text inside the script literal even for closing tags or $&.
  const json=JSON.stringify(reviews).replace(/</g,'\\u003c');
  return template.replace('__VARIANT__',variant).replace('/* REVIEWS */[]',()=>json);
}
