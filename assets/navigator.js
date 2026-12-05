// Connect a pinned SVG minimap to a scrolling diagram. Both use the real drawing's coordinates.
window.createGraphNavigator = function(port, drawing, mini, camera) {
  'use strict';
  const ns='http://www.w3.org/2000/svg', motion=matchMedia('(prefers-reduced-motion: reduce)');
  const make=(name,attrs,parent)=>{const e=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e;};
  const paper=make('g',{'aria-hidden':'true'},mini),range=make('rect',{'data-mini-range':'',class:'pg-mini-range','vector-effect':'non-scaling-stroke','aria-hidden':'true'},mini);
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));let pairs=[],frame=0;
  function stop(){cancelAnimationFrame(frame);frame=0;}
  const origin=()=>{const r=port.getBoundingClientRect();return {x:r.left+port.clientLeft,y:r.top+port.clientTop};};
  function update(){const m=drawing.getScreenCTM(),v=drawing.viewBox.baseVal;if(!m?.a||!v.width)return;const {x,y}=origin(),inv=m.inverse(),a=new DOMPoint(x,y).matrixTransform(inv),b=new DOMPoint(x+port.clientWidth,y+port.clientHeight).matrixTransform(inv);
    const x1=clamp(a.x,v.x,v.x+v.width),y1=clamp(a.y,v.y,v.y+v.height);for(const [k,val] of Object.entries({x:x1,y:y1,width:clamp(b.x,v.x,v.x+v.width)-x1,height:clamp(b.y,v.y,v.y+v.height)-y1}))range.setAttribute(k,val);
  }
  function mark(){for(const [item,glyph] of pairs)glyph.classList.toggle('is-active',item?.dataset.emphasis==='active');}
  function redraw(){paper.replaceChildren();pairs=[];const v=drawing.viewBox.baseVal,ctm=drawing.getScreenCTM();if(!ctm?.a||!v.width)return;mini.setAttribute('viewBox',`${v.x} ${v.y} ${v.width} ${v.height}`);const inv=ctm.inverse();
    for(const el of drawing.querySelectorAll('rect.pg-scope,rect.pg-node,path.pg-route')){const path=el.localName==='path',b=path?null:el.getBBox(),m=inv.multiply(el.getScreenCTM());const glyph=make(el.localName,{...(path?{d:el.getAttribute('d')}:{x:b.x,y:b.y,width:b.width,height:b.height}),class:path?'pg-mini-wire':el.matches('.pg-scope')?'pg-mini-scope':'pg-mini-node',transform:`matrix(${[m.a,m.b,m.c,m.d,m.e,m.f].join(' ')})`,'vector-effect':'non-scaling-stroke'},paper);pairs.push([el.closest('[data-emphasis]'),glyph]);}mark();update();
  }
  function glide(distance,move){stop();if(motion.matches||distance<2){move(1);return;}
    const start=performance.now(),duration=clamp(180+distance*.12,180,380);function tick(now){const t=Math.min(1,(now-start)/duration);move(t*t*(3-2*t));frame=t<1?requestAnimationFrame(tick):0;}frame=requestAnimationFrame(tick);
  }
  function pan(left,top,reveal=true){const r=port.getBoundingClientRect(),reduced=motion.matches;
    // Reveal the chart on a phone without scrolling its inner viewport to a different item.
    if(reveal&&Math.min(innerHeight,r.bottom)-Math.max(0,r.top)<Math.min(200,r.height*.45))port.scrollIntoView({block:'center',inline:'nearest',behavior:reduced?'instant':'smooth'});
    const x=port.scrollLeft,y=port.scrollTop,dx=clamp(left,0,port.scrollWidth-port.clientWidth)-x,dy=clamp(top,0,port.scrollHeight-port.clientHeight)-y;
    glide(Math.hypot(dx,dy),t=>{port.scrollTo({left:x+dx*t,top:y+dy*t,behavior:'instant'});update();});
  }
  function at(x,y,reveal=true){const m=drawing.getScreenCTM();if(!m?.a)return;const p=new DOMPoint(x,y).matrixTransform(m),o=origin();pan(port.scrollLeft+p.x-o.x-port.clientWidth/2,port.scrollTop+p.y-o.y-port.clientHeight/2,reveal);}
  // Frame the semantic selection, not its destination or the bounds of its decorative ancestors.
  function focus(items,reveal=true){
    const list=[...new Set(items)].filter(el=>el?.isConnected);if(!list.length)return;
    const portBox=port.getBoundingClientRect();if(reveal&&(portBox.top<0||portBox.bottom>innerHeight||portBox.left<0||portBox.right>innerWidth))port.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    const m=drawing.getScreenCTM();if(!m?.a)return;const inv=m.inverse(),world=(x,y)=>new DOMPoint(x,y).matrixTransform(inv),o=origin();
    const rs=list.map(el=>el.getBoundingClientRect()),l=Math.min(...rs.map(r=>r.left)),r=Math.max(...rs.map(r=>r.right)),t=Math.min(...rs.map(r=>r.top)),b=Math.max(...rs.map(r=>r.bottom));
    const w=r-l,h=b-t,z=camera.scale,to=world((l+r)/2,(t+b)/2),miniBox=mini.parentElement.getBoundingClientRect();
    const left=Math.max(o.x,0),top=Math.max(o.y,0),right=Math.min(o.x+port.clientWidth,innerWidth),bottom=Math.min(o.y+port.clientHeight,innerHeight);
    const pad=12,room=(x,y,x2,y2)=>({cx:(x+x2)/2,cy:(y+y2)/2,k:Math.min(1,(x2-x-2*pad)/Math.max(1,w),(y2-y-2*pad)/Math.max(1,h))});
    let best=room(left,top,right,bottom);if(best.k<=0)return;
    const hw=w*best.k/2+pad,hh=h*best.k/2+pad;
    if(best.cx+hw>miniBox.left&&best.cx-hw<miniBox.right&&best.cy+hh>miniBox.top&&best.cy-hh<miniBox.bottom){
      // The minimap owns this corner. Use the largest remaining frame, not a covered endpoint.
      const candidates=[room(left,Math.max(top,miniBox.bottom),right,bottom),room(left,top,Math.min(right,miniBox.left),bottom),room(left,top,right,Math.min(bottom,miniBox.top))];
      best=candidates.reduce((best,p)=>p.k>best.k?p:best);if(best.k<=0)return;
    }
    const from=world(best.cx,best.cy),dx=to.x-from.x,dy=to.y-from.y;
    glide(Math.max(z*Math.hypot(dx,dy),(1-best.k)*Math.max(w,h)),f=>{camera.viewAt(z*best.k**f,from.x+dx*f,from.y+dy*f,best.cx-o.x,best.cy-o.y);update();});
  }
  mini.addEventListener('click',e=>{const m=mini.getScreenCTM(),v=drawing.viewBox.baseVal;if(!m?.a)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());at(clamp(p.x,v.x,v.x+v.width),clamp(p.y,v.y,v.y+v.height),false);});
  mini.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(d){e.preventDefault();e.stopPropagation();pan(port.scrollLeft+d[0]*port.clientWidth*.5,port.scrollTop+d[1]*port.clientHeight*.5,false);}});
  for(const k of ['wheel','pointerdown','keydown'])port.addEventListener(k,stop,{capture:true,passive:true});port.addEventListener('scroll',update,{passive:true});// Measure after the camera's resize callback has adjusted the paper margins.
  const resize=new ResizeObserver(()=>requestAnimationFrame(update));resize.observe(port);resize.observe(drawing);resize.observe(drawing.parentElement,{box:'border-box'});
  return {redraw,mark,focus,at,stop,update};
};
