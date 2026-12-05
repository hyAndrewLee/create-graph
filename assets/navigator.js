// Connect a pinned SVG minimap to a scrolling diagram. Both use the real drawing's coordinates.
window.createGraphNavigator = function(port, drawing, mini) {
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
  function pan(left,top,reveal=true){stop();const r=port.getBoundingClientRect(),reduced=motion.matches;
    // Reveal the chart on a phone without scrolling its inner viewport to a different item.
    if(reveal&&Math.min(innerHeight,r.bottom)-Math.max(0,r.top)<Math.min(200,r.height*.45))port.scrollIntoView({block:'center',inline:'nearest',behavior:reduced?'instant':'smooth'});
    const x=port.scrollLeft,y=port.scrollTop,dx=clamp(left,0,port.scrollWidth-port.clientWidth)-x,dy=clamp(top,0,port.scrollHeight-port.clientHeight)-y;
    const move=t=>{port.scrollTo({left:x+dx*t,top:y+dy*t,behavior:'instant'});update();};if(reduced||Math.hypot(dx,dy)<2){move(1);return;}
    const start=performance.now(),duration=clamp(180+Math.hypot(dx,dy)*.12,180,380);function tick(now){const t=Math.min(1,(now-start)/duration);move(t*t*(3-2*t));frame=t<1?requestAnimationFrame(tick):0;}frame=requestAnimationFrame(tick);
  }
  function at(x,y,reveal=true){const m=drawing.getScreenCTM();if(!m?.a)return;const p=new DOMPoint(x,y).matrixTransform(m),o=origin();pan(port.scrollLeft+p.x-o.x-port.clientWidth/2,port.scrollTop+p.y-o.y-port.clientHeight/2,reveal);}
  // Frame a short route without altering zoom/layout; for a larger route lead to its named destination.
  function focus(items,destination,reveal=true){const list=[...(Array.isArray(items)?items:[items])].filter(Boolean);if(!list.length)return;const rs=list.map(el=>el.getBoundingClientRect());let l=Math.min(...rs.map(r=>r.left)),t=Math.min(...rs.map(r=>r.top)),r=Math.max(...rs.map(r=>r.right)),b=Math.max(...rs.map(r=>r.bottom));const w=port.clientWidth,h=port.clientHeight;
    if((r-l>w*.88||b-t>h*.88)&&destination){const box=destination.getBoundingClientRect();({left:l,top:t,right:r,bottom:b}=box);}const o=origin(),cx=r-l>w*.88?l+w*.44:(l+r)/2,cy=b-t>h*.88?t+h*.4:(t+b)/2;pan(port.scrollLeft+cx-o.x-w/2,port.scrollTop+cy-o.y-h/2,reveal);
  }
  mini.addEventListener('click',e=>{const m=mini.getScreenCTM(),v=drawing.viewBox.baseVal;if(!m?.a)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());at(clamp(p.x,v.x,v.x+v.width),clamp(p.y,v.y,v.y+v.height),false);});
  mini.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(d){e.preventDefault();e.stopPropagation();pan(port.scrollLeft+d[0]*port.clientWidth*.5,port.scrollTop+d[1]*port.clientHeight*.5,false);}});
  for(const k of ['wheel','pointerdown','keydown'])port.addEventListener(k,stop,{capture:true,passive:true});port.addEventListener('scroll',update,{passive:true});// Measure after the camera's resize callback has adjusted the paper margins.
  const resize=new ResizeObserver(()=>requestAnimationFrame(update));resize.observe(port);resize.observe(drawing);resize.observe(drawing.parentElement,{box:'border-box'});
  return {redraw,mark,focus,at,stop,update};
};
