;(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CropEngine = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function () {
  'use strict';
  const unit=Math.PI/180;
  const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
  function area(points){
    let a=0;
    for(let i=0;i<4;i++){const p=points[i],q=points[(i+1)%4];a+=p.x*q.y-q.x*p.y}
    return a*.5;
  }
  function valid(p){
    if(!Array.isArray(p)||p.length!==4||!p.every(a=>a&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&a.x>=0&&a.x<=1&&a.y>=0&&a.y<=1))return false;
    for(let i=0;i<4;i++){
      const a=p[i],b=p[(i+1)%4],c=p[(i+2)%4];
      if((b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)<1e-6)return false;
    }
    return area(p)>=.001;
  }
  function check(data,w,h){
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||!data||data.length<4*w*h)throw new RangeError('Invalid photo dimensions');
  }

  // Map destination pixels into the original image, without interpolating
  // separately along the two sides. The rational denominator preserves lines.
  function rectify(data,w,h,points,maxEdge=2200,outline){
    check(data,w,h);
    if(!valid(points)||!Number.isFinite(maxEdge)||maxEdge<2)throw new RangeError('Invalid crop');
    const [a,b,c,d]=points.map(p=>({x:p.x*(w-1),y:p.y*(h-1)}));
    const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
    // Mean opposite lengths estimate aspect when no camera calibration exists.
    const sx=(dist(a,b)+dist(c,d))*.5+1,sy=(dist(a,d)+dist(b,c))*.5+1;
    const ux=b.x-c.x,uy=b.y-c.y,vx=d.x-c.x,vy=d.y-c.y;
    const rx=a.x-b.x+c.x-d.x,ry=a.y-b.y+c.y-d.y,den=ux*vy-uy*vx;
    const g=(rx*vy-ry*vx)/den,j=(ux*ry-uy*rx)/den;
    const ax=b.x*(1+g)-a.x,ay=b.y*(1+g)-a.y,bx=d.x*(1+j)-a.x,by=d.y*(1+j)-a.y;
    // Invert the same perspective mapping for each outline point. The outline
    // can extend beyond the detected sheet. Fit the output to its own bounds.
    let left=0,top=0,right=1,bottom=1,polygon;
    if(outline){
      if(outline.length<3)throw new RangeError('Incomplete outline');
      polygon=outline.map(point=>{
        const x=point.x*(w-1),y=point.y*(h-1);
        const u=ax-x*g,v=bx-x*j,r=ay-y*g,s=by-y*j,det=u*s-r*v;
        const px=((x-a.x)*s-(y-a.y)*v)/det,py=(u*(y-a.y)-r*(x-a.x))/det;
        if(!Number.isFinite(px+py)||1+g*px+j*py<=0)throw new RangeError('Invalid outline');
        return {x:px,y:py};
      });
      const xs=polygon.map(p=>p.x),ys=polygon.map(p=>p.y);
      left=Math.min(...xs);right=Math.max(...xs);top=Math.min(...ys);bottom=Math.max(...ys);
    }
    const sw=(sx-1)*(right-left)+1,sh=(sy-1)*(bottom-top)+1;
    const k=Math.min(1,maxEdge/Math.max(sw,sh)),width=Math.max(2,Math.round(sw*k)),height=Math.max(2,Math.round(sh*k));
    const out=new Uint8ClampedArray(width*height*4);
    if(polygon)out.fill(255);
    const step=(right-left)/(width-1),ix=ax*step,iy=ay*step,iz=g*step;
    const stride=w*4;
    for(let row=0;row<height;row++){
      const t=top+(bottom-top)*row/(height-1);
      // Scanline spans preserve concave cutouts and leave white JPEG margins.
      const spans=[];
      if(polygon){
        const line=clamp(t,top+1e-9,bottom-1e-9);
        for(let i=0;i<polygon.length;i++){
          const p=polygon[i],q=polygon[(i+1)%polygon.length];
          if((p.y>line)!==(q.y>line))
            spans.push((p.x+(line-p.y)/(q.y-p.y)*(q.x-p.x)-left)/step);
        }
        spans.sort((a,b)=>a-b);
      }else spans.push(0,width-1);
      for(let n=0;n<spans.length;n+=2){
        const start=Math.max(0,Math.ceil(spans[n]-1e-5)),end=Math.min(width-1,Math.floor(spans[n+1]+1e-5));
        const u=left+start*step;
        let px=a.x+ax*u+bx*t,py=a.y+ay*u+by*t,pz=1+g*u+j*t;
        let offset=(row*width+start)*4;
        for(let col=start;col<=end;col++,px+=ix,py+=iy,pz+=iz){
          const x=clamp(px/pz,0,w-1),y=clamp(py/pz,0,h-1);
          const x0=Math.min(w-2,x|0),y0=Math.min(h-2,y|0);
          const f=x-x0,v=y-y0,u=1-v,ll=f*u,lr=f*v,ul=u-ll,ur=v-lr;
          const p=y0*stride+x0*4,q=p+stride;
          for(let l=0;l<4;l++)out[offset++]=data[p+l]*ul+data[p+4+l]*ll+data[q+l]*ur+data[q+4+l]*lr;
        }
      }
    }
    return {data:out,width,height};
  }

  function intersect(a,b){
    const den=a.x*b.y-a.y*b.x;
    return {x:(a.d*b.y-b.d*a.y)/den,y:(a.x*b.d-b.x*a.d)/den};
  }
  function detect(data,width,height,hint,info){
    if(info)info.crease=false;
    const horizontal=hint==='left'||hint==='right',vertical=hint==='top'||hint==='bottom';
    const leading=hint==='left'||hint==='top';
    check(data,width,height);
    if(Math.min(width,height)<32)return null;
    const scale=Math.min(1,360/Math.max(width,height)),w=Math.round(width*scale),h=Math.round(height*scale);
    if(Math.min(w,h)<32)return null;
    const values=new Float32Array(w*h),red=new Float32Array(w*h),blue=new Float32Array(w*h);
    // Two-by-two supersampling also attenuates fine wood grain and paper texture.
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x,x0=Math.floor((x+.25)*width/w),x1=Math.floor((x+.75)*width/w);
      const y0=Math.floor((y+.25)*height/h),y1=Math.floor((y+.75)*height/h);
      const a=4*(y0*width+x0),b=4*(y0*width+x1),c=4*(y1*width+x0),d=4*(y1*width+x1);
      const r=(data[a]+data[b]+data[c]+data[d])*.25,g=(data[a+1]+data[b+1]+data[c+1]+data[d+1])*.25;
      const bl=(data[a+2]+data[b+2]+data[c+2]+data[d+2])*.25;
      red[i]=r;blue[i]=bl;values[i]=.25*r+.5*g+.25*bl;
    }
    const radius=Math.ceil(Math.hypot(w,h)/2)+3,stride=radius*2;
    const votes=new Float32Array(stride*180),cos=[],sin=[];
    for(let a=0;a<180;a++){cos.push(Math.cos(a*unit));sin.push(Math.sin(a*unit))}
    // Gradient-constrained Hough voting. Each edge pixel only votes for
    // plausible normals, with capped magnitude to suppress high-contrast type.
    for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
      const i=y*w+x;
      let gx=0,gy=0,strength=0;
      for(let k=0;k<3;k++){
        const s=k===0?values:k===1?red:blue;
        const dx=(s[i+1]-s[i-1])*2+s[i+1+w]-s[i-1+w]+s[i+1-w]-s[i-1-w];
        const dy=(s[i+w]-s[i-w])*2+s[i+w+1]-s[i-w+1]+s[i+w-1]-s[i-w-1];
        const power=dx*dx+dy*dy;
        if(power>strength){strength=power;gx=dx;gy=dy}
      }
      if(strength<3600)continue;
      const weight=Math.min(1,Math.sqrt(strength)/235);
      const base=Math.round(Math.atan2(gy,gx)/unit)+180;
      for(let a=base+172;a<=base+188;a++){
        const j=a%180;
        const r=(x+.5-w/2)*cos[j]+(y+.5-h/2)*sin[j]+radius,idx=j*stride+(r|0);
        votes[idx]+=weight*(1-(r%1));votes[idx+1]+=weight*(r%1);
      }
    }
    const candidates=[],minSide=Math.min(w,h);
    for(let j=0;j<180;j++)for(let k=1;k<stride-1;k++){
      const i=j*stride+k,v=votes[i];
      if(v<minSide*.060||v<votes[i-1]||v<votes[i+1])continue;
      const total=v+.5*(votes[i-1]+votes[i+1]);
      candidates.push({x:cos[j],y:sin[j],d:k-radius+.5*(votes[i+1]-votes[i-1])/total,score:total});
    }
    candidates.sort((a,b)=>b.score-a.score);
    const lines=[];
    for(const l of candidates){
      if(lines.some(m=>{const dot=l.x*m.x+l.y*m.y;return Math.abs(dot)>.995&&Math.abs(l.d-(dot<0?-m.d:m.d))<7}))continue;
      lines.push(l);if(lines.length===30)break;
    }
    const pairs=[];
    for(let a=0;a<lines.length;a++)for(let b=a+1;b<lines.length;b++){
      const p=lines[a],q=lines[b],dot=p.x*q.x+p.y*q.y;
      if(Math.abs(dot)>.82&&Math.abs(p.d-(dot>0?q.d:-q.d))>minSide*.24)pairs.push([p,q]);
    }
    // Require visible contrast along all four sides. Sampling multiple strips
    // handles soft shadows without accepting isolated strokes inside the card.
    function support(p,q,minimum=minSide*.2){
      const vx=q.x-p.x,vy=q.y-p.y,len=Math.hypot(vx,vy);
      if(len<minimum)return 0;
      const dx=vy/len,dy=-vx/len;
      let score=0,positive=0,negative=0;
      for(let step=1;step<=36;step++){
        const x=p.x+vx*step/37,y=p.y+vy*step/37;
        const i=Math.floor(x+dx*2.35)+Math.floor(y+dy*2.35)*w;
        const j=Math.floor(x-dx*2.35)+Math.floor(y-dy*2.35)*w;
        const dif=values[j]-values[i];
        const c=Math.max(Math.abs(dif),Math.abs(red[j]-red[i])*.82,Math.abs(blue[j]-blue[i])*.82);
        if(c>14){score+=Math.min(1,c/49);if(dif>0)positive++;else negative++}
      }
      return score/36*(.78+.22*Math.max(positive,negative)/36);
    }
    let best=null,high=.48;
    for(let a=0;a<pairs.length;a++)for(let b=a+1;b<pairs.length;b++){
      const [u,v]=pairs[a],[r,s]=pairs[b];
      if(Math.abs(u.x*r.x+u.y*r.y)>.58||Math.abs(v.x*s.x+v.y*s.y)>.58||Math.abs(u.x*s.x+u.y*s.y)>.58||Math.abs(v.x*r.x+v.y*r.y)>.58)continue;
      const pts=[intersect(u,r),intersect(v,r),intersect(v,s),intersect(u,s)];
      if(pts.some(p=>Math.abs(p.x)>w/2-2||Math.abs(p.y)>h/2-2))continue;
      pts.forEach(p=>{p.x+=w/2;p.y+=h/2});
      const size=area(pts)/(w*h);
      if(Math.abs(size)<.135||Math.abs(size)>.958)continue;
      if(size<0)pts.reverse();
      let sum=0,weak=1;
      for(let i=0;i<4;i++){
        const c=support(pts[i],pts[(i+1)%4]);sum+=c;weak=Math.min(weak,c);if(weak<.28)break;
      }
      if(weak<.28)continue;
      const len=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
      const sides=pts.map((p,i)=>len(p,pts[(i+1)%4]));
      if(Math.abs(Math.log(sides[0]/sides[2]))>.62||Math.abs(Math.log(sides[1]/sides[3]))>.62)continue;
      const lineWeight=(u.score+v.score+r.score+s.score)/(sides[0]+sides[1]+sides[2]+sides[3]);
      const score=(.17*sum+.32*weak)*(.80+.35*Math.abs(size))*(.62+Math.min(.5,lineWeight*.4));
      if(score>high){high=score;best=pts}
    }
    if(!best&&!horizontal&&!vertical)return null;
    // Refine winning edge lines to sub-degree precision. Fit offsets of
    // maximum local colour change, ignoring corners, shadows and weak edges.
    function refine(p,q){
      const vx=q.x-p.x,vy=q.y-p.y,len=Math.hypot(vx,vy),x=vy/len,y=-vx/len;
      let weight=0,X=0,Y=0,XX=0,XY=0;
      for(let i=3;i<78;i++){
        const t=i/80-.5,cx=p.x+(t+.5)*vx,cy=p.y+(t+.5)*vy;
        let sum=0,total=0;
        for(let n=-3;n<=3;n++){
          const a=Math.floor(cx+(n-1)*x)+w*Math.floor(cy+(n-1)*y);
          const b=Math.floor(cx+(n+1)*x)+w*Math.floor(cy+(n+1)*y);
          const change=Math.max(Math.abs(values[a]-values[b]),Math.abs(red[a]-red[b]),Math.abs(blue[a]-blue[b]));
          if(change>12){const wt=change*change;total+=wt;sum+=wt*n}
        }
        if(total<450)continue;
        const wt=Math.min(1,total/7000),dy=sum/total;
        weight+=wt;X+=wt*t;Y+=wt*dy;XX+=wt*t*t;XY+=wt*t*dy;
      }
      const denominator=weight*XX-X*X;
      const slope=denominator>1?clamp((weight*XY-X*Y)/denominator,-3,3):0;
      const shift=weight>6?clamp((Y-slope*X)/weight,-2,2):0;
      const nx=x-slope*vx/(len*len),ny=y-slope*vy/(len*len);
      return {x:nx,y:ny,d:nx*(p.x+q.x)/2+ny*(p.y+q.y)/2+shift};
    }
    function refined(pts){
      const edges=pts.map((p,i)=>refine(p,pts[(i+1)%4]));
      pts=edges.map((line,i)=>intersect(edges[(i+3)%4],line));
      let first=0;
      for(let i=1;i<4;i++)if(pts[i].x+pts[i].y<pts[first].x+pts[first].y)first=i;
      return pts.map((_,i)=>pts[(first+i)%4]);
    }
    const normalized=pts=>pts.map(p=>({x:clamp(p.x/w,0,1),y:clamp(p.y/h,0,1)}));
    const outer=best&&refined(best);
    if(!horizontal&&!vertical){
      const result=normalized(outer);
      return valid(result)?result:null;
    }

    // Work in a local frame: across the fold from the requested page's
    // outside edge to the opposite edge, then along the length of the spine.
    const orient=pts=>({left:[0,1,2,3],right:[1,0,3,2],top:[0,3,2,1],bottom:[3,0,1,2]})[hint].map(i=>pts[i]);
    const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const mix=(p,q,t)=>({x:p.x+t*(q.x-p.x),y:p.y+t*(q.y-p.y)});
    function findFold(frame,partial){
      const [a,b,c,d]=frame;
      const span=(dist(a,b)+dist(d,c))/2,depth=dist(a,d);
      if(span<70||depth<55||span<depth*(partial?.5:.88))return null;
      // Build a ridge response across thin and broad shadows. Requiring
      // *both* neighbouring strips to be lighter rejects ordinary page edges.
      const rows=42,n=Math.round(span),min=Math.ceil(n*(partial?.39:.34)),max=Math.floor(n*(partial?.84:.66));
      const response=new Float32Array(rows*n);
      const offsets=[2,Math.max(4,Math.round(n*.022)),Math.max(8,Math.round(n*.042))];
      const strip=new Float32Array(n);
      for(let i=0;i<rows;i++){
        const t=.035+.93*i/(rows-1),p=mix(a,d,t),q=mix(b,c,t);
        for(let x=min-offsets[2];x<=max+offsets[2];x++){
          const xx=Math.floor(p.x+(q.x-p.x)*x/n),yy=Math.floor(p.y+(q.y-p.y)*x/n);
          strip[x]=xx<0||xx>=w||yy<0||yy>=h?0:values[yy*w+xx];
        }
        for(let x=min;x<=max;x++){
          let ridge=0;
          for(const k of offsets){
            const l=strip[x-k]-strip[x],r=strip[x+k]-strip[x];
            if(l>5&&r>5&&Math.abs(l-r)<38&&Math.abs(strip[x-offsets[2]]-strip[x+offsets[2]])<39)ridge=Math.max(ridge,Math.min(l,r)*.7+(l+r)*.15);
          }
          response[i*n+x]=Math.min(1,ridge/28);
        }
      }
      // A projective view can move the two endpoints by different amounts.
      // Fit a single line and insist on support in all thirds, including the
      // ends, so that a paragraph, illustration or short rule cannot win.
      let high=partial?.70:.63,first=0,last=0;
      const slope=Math.ceil(n*(partial?.18:.12));
      for(let x=min;x<=max;x++)for(let y=Math.max(min,x-slope);y<=Math.min(max,x+slope);y++){
        let total=0,seen=0,groups=0;
        for(let i=0;i<rows;i++){
          const idx=i*n+Math.round(x+(y-x)*(.035+.93*i/(rows-1)));
          const v=Math.max(response[idx],.8*response[idx-1],.8*response[idx+1]);
          total+=v;
          if(v>.25){seen++;groups|=1<<Math.floor(i/7)}
        }
        if(seen<rows*(.85)||groups!==63)continue;
        const score=total/rows-(partial?0:.45*Math.abs((x+y)/(2*n)-.5));
        if(score>high){high=score;first=x;last=y}
      }
      if(!first)return null;
      const f=mix(a,b,first/n),g=mix(d,c,last/n);
      const aspect=(dist(a,f)+dist(d,g))/(depth+dist(f,g));
      if(aspect<.32||aspect>1.8)return null;
      const pts=[a,f,g,d],ordered=Array(4);
      orient([0,1,2,3]).forEach((index,i)=>ordered[index]=pts[i]);
      const result=normalized(ordered);
      return valid(result)?result:null;
    }
    let split=outer&&findFold(orient(outer),false);
    // When the neighbouring page is outside the photo, only three outer
    // lines survive. Extend the two long edges to the frame boundary and
    // search the visible paper for a strong crease, never assuming a midpoint.
    if(!split){
      const across=horizontal?'x':'y',along=horizontal?'y':'x';
      const span=horizontal?w:h,depth=horizontal?h:w;
      const edge=horizontal?{x:1,y:0,d:(leading?1:-1)*w/2}:{x:0,y:1,d:(leading?1:-1)*h/2};
      const crossing=(p,q)=>{const a=intersect(p,q);return {x:a.x+w/2,y:a.y+h/2}};
      let frame=null,rank=.62;
      for(const [u,v] of pairs){
        if(Math.abs(u[along])<.9||Math.abs(v[along])<.9)continue;
        const b=crossing(u,edge),c=crossing(v,edge);
        if([b,c].some(p=>p[along]<1||p[along]>depth-1))continue;
        for(const s of lines){
          if(Math.abs(s[across])<.9)continue;
          const a=crossing(u,s),d=crossing(v,s);
          if([a,d].some(p=>p[along]<2||p[along]>depth-2||p[across]<2||p[across]>span-2))continue;
          if(dist(a,d)<depth*.4||dist(a,b)<span*.55||dist(d,c)<span*.55)continue;
          // The paper edges must continue *past* the crease to the frame,
          // otherwise a border or shadow on a single page could look folded.
          if(support(mix(a,b,.72),b)<.46||support(mix(d,c,.72),c)<.46)continue;
          const scores=[support(a,b),support(d,c),support(a,d)];
          const score=.18*(scores[0]+scores[1]+scores[2])+.35*Math.min(...scores)+.15*dist(a,d)/depth;
          if(score>rank){rank=score;frame=a[along]<d[along]?[a,b,c,d]:[d,c,b,a]}
        }
      }
      if(frame){
        const candidate=findFold(frame,true);
        if(candidate&&(!outer||normalized(outer).every((p,i)=>dist(p,candidate[i])<.08)))split=candidate;
      }
    }
    if(split){if(info)info.crease=true;return split}
    const result=outer&&normalized(outer);
    return valid(result)?result:null;
  }
  return {detect,rectify,valid};
});
