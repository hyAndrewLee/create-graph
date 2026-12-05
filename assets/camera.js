// A viewport pans the paper, never the layout. Wrap the SVG in .pg-sheet, inside a scrollable viewport.
window.createGraphCamera = function(port,svg,output){
  'use strict';
  const sheet=svg.parentElement;let z=1,w=port.clientWidth,h=port.clientHeight,padX=0,padY=0,fitted=false,drag=null,moved=false;
  function measure(){w=port.clientWidth;h=port.clientHeight;padX=w;padY=h;sheet.style.padding=`${padY}px ${padX}px`;}
  function draw(){const b=svg.viewBox.baseVal;svg.style.width=b.width*z+'px';svg.style.height=b.height*z+'px';output.textContent=Math.round(z*100)+'%';}
  function world(x=w/2,y=h/2){return [(port.scrollLeft+x-padX)/z,(port.scrollTop+y-padY)/z];}
  function center(x,y,atX=w/2,atY=h/2){port.scrollTo(padX+x*z-atX,padY+y*z-atY);}
  function zoom(next,x=w/2,y=h/2){const p=world(x,y);fitted=false;z=Math.min(5,Math.max(Math.min(.025,z),next));draw();center(...p,x,y);}
  function fit(){const b=svg.viewBox.baseVal;if(!w||!h||!b.width||!b.height)return;zoom(Math.min((w-12)/b.width,(h-12)/b.height));fitted=true;center(b.width/2,b.height/2);}
  measure();new ResizeObserver(()=>{if(!port.clientWidth||!port.clientHeight||(w===port.clientWidth&&h===port.clientHeight))return;const p=world();measure();if(fitted)fit();else center(...p);}).observe(port);
  port.addEventListener('wheel',e=>{if(!e.deltaX&&!e.deltaY)return;e.preventDefault();const sideways=e.shiftKey||(!e.ctrlKey&&Math.abs(e.deltaX)>Math.abs(e.deltaY)),unit=e.deltaMode===1?16:e.deltaMode===2?(sideways?w:h):1;
    if(sideways){fitted=false;port.scrollLeft+=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*unit;return;}
    const r=port.getBoundingClientRect();zoom(z*Math.exp(-Math.max(-300,Math.min(300,e.deltaY*unit))*.002),e.clientX-r.left-port.clientLeft,e.clientY-r.top-port.clientTop);
  },{passive:false});
  port.addEventListener('pointerdown',e=>{if(drag||e.button!==0||!e.isPrimary||e.pointerType==='touch')return;const r=port.getBoundingClientRect();if(e.clientX>=r.left+port.clientLeft+w||e.clientY>=r.top+port.clientTop+h)return;
    moved=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,l:port.scrollLeft,t:port.scrollTop};if(e.isTrusted)e.target.setPointerCapture(e.pointerId);});
  port.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!moved&&Math.hypot(dx,dy)<5)return;moved=true;fitted=false;port.classList.add('pg-panning');port.scrollTo(drag.l-dx,drag.t-dy);});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])port.addEventListener(type,e=>{if(drag?.id===e.pointerId){drag=null;port.classList.remove('pg-panning');}});
  port.addEventListener('click',e=>{if(moved&&e.detail){moved=false;e.preventDefault();e.stopImmediatePropagation();}},true);
  // Unlike manual zoom, an explicit frame may need to go below the wheel's minimum.
  function viewAt(scale,x,y,atX,atY){fitted=false;if(z!==scale){z=scale;draw();}center(x,y,atX,atY);}
  return {draw,fit,center,zoom,viewAt,get scale(){return z;}};
};
