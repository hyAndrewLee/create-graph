// Reference plate, not a general-purpose router. Two authored tracks; layout is remeasured on disclosure.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const svg = byId('drawing'), viewport = byId('viewport'), detail = byId('detail');
  const plans=JSON.parse(byId('plans').textContent),query=new URLSearchParams(location.search);
  const model=plans.find(m=>m.id===query.get('plan'))||plans[0];
  const {nodes:items,edges}=model,root=items.find(n=>!n.parent).id;
  const scenarios=Object.fromEntries(model.scenarios.map(s=>[s.id,s])),connections=model.projection.connections;
  const bundleId=c=>'bundle:'+c.originals[0],bundles=new Map(connections.filter(c=>c.originals.length>1).map(c=>[bundleId(c),c.originals]));
  document.title=model.title+' · Plan atlas';document.querySelector('h1').textContent=model.title;document.querySelector('.pg-heading p').textContent=model.caption;
  for(const other of plans.filter(plan=>plan!==model)){
    const link=document.createElement('a');link.href='?plan='+encodeURIComponent(other.id);link.textContent=other.title+' →';byId('other-plans').append(link);
  }
  const camera=window.createGraphCamera(viewport,svg,byId('zoom')),nav=window.createGraphNavigator(viewport,svg,byId('minimap'),camera);
  for(const s of model.scenarios){
    const button=document.createElement('button');button.dataset.scenario=s.id;button.textContent=s.title;byId('scenarios').append(button);
  }
  const node = Object.fromEntries(items.map(n => [n.id,n])), edge = Object.fromEntries(edges.map(e => [e.id,e]));
  const pair=e=>`${node[e.from].title} → ${node[e.to].title}`;
  const children = id => items.filter(n => n.parent===id);
  const lineage = id => id ? [...lineage(node[id].parent),id] : [];
  const inScope = (id,parent) => lineage(id).includes(parent);
  const folded = new Set();
  let scenario=model.scenarios.some(s=>s.id===query.get('scenario'))?query.get('scenario'):'all', selected=null, boxes, wires, width, height;
  const style=getComputedStyle(document.body), unit=name=>parseFloat(style.getPropertyValue('--pg-'+name));
  const pad=unit('scope-pad'), band=unit('header'), gap=unit('sibling-gap'), lane=unit('label-lane'), grid=unit('grid');
  const showcase=model.id==='showcase'?createShowcaseLayout({pad,band,gap,lane,bend:unit('bend')}):null;
  const ns='http://www.w3.org/2000/svg';
  const el=(tag,attrs,parent,text) => {
    const n=document.createElementNS(ns,tag); for(const [k,v] of Object.entries(attrs)) n.setAttribute(k,v);
    if(text!=null) n.textContent=text; parent.append(n); return n;
  };
  const article=(tag,text,cls='')=>{ const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;detail.append(n);return n; };
  const action=(text,fn,cls='pg-step')=>{const b=article('button',text,cls);b.onclick=fn;return b;};
  const pick=id=>{selected=selected===id?null:id;paint();};
  const itemEl=id=>svg.querySelector(`[data-item="${CSS.escape(id)}"]`);
  const visibleNode=id=>lineage(id).reverse().map(itemEl).find(Boolean);
  function frameSelection(reveal=true,unfold=true){const t=trace();if(!t)return;let changed=false;
    if(unfold)for(const id of t.subjects)for(const p of lineage(id).slice(0,-1))if(folded.delete(p))changed=true;
    if(changed)paint();const subjects=[...t.subjects],scopeTitles=subjects.map(id=>node[id].parent&&itemEl(node[id].parent)?.querySelector('.pg-title'));
    nav.focus([...subjects.map(visibleNode),...wires.filter(w=>w.ids.some(id=>t.ids.has(id))).map(w=>itemEl(w.id)),...scopeTitles],reveal);
  }
  const switchTo=id=>{scenario=id;selected=null;paint();frameSelection();};
  const fold=id=>{if(folded.has(id))folded.delete(id);else folded.add(id);paint();};
  const memberList=id=>items.filter(n=>inScope(n.id,id)).map(n=>n.id);
  const measure=id=>{
    const kids=children(id), box={id,w:showcase?168:160,h:grid*8,axis:grid*4,kids:[],x:0,y:0};
    if(!kids.length||folded.has(id)){ if(kids.length)box.w=showcase?208:192;return box; }
    const parts=kids.map(n=>measure(n.id));
    if(showcase)return {...box,kids:parts,...showcase.arrange(id,parts)};
    const [a,b,c]=parts; const row=c&&id===root?[a,b]:parts;
    const axis=Math.max(...row.map(q=>q.axis));let x=pad;
    // Authored gutter for the handoff pair names and guards, not arbitrary label sizing.
    const gutter=connections.some(c=>c.scope===id&&c.originals.length>1)?288:id===root?lane:gap;
    for(const q of row){q.x=x;q.y=band+axis-q.axis;x+=q.w+gutter;}
    if(c&&id===root){c.x=b.x;c.y=Math.max(...row.map(q=>q.y+q.h))+gap;}
    return {...box,kids:parts,axis:band+axis,w:Math.max(...parts.map(q=>q.x+q.w))+pad,h:Math.max(...parts.map(q=>q.y+q.h))+pad};
  };
  const place=(q,x,y)=>{const b={x:x+q.x,y:y+q.y,w:q.w,h:q.h,axis:q.axis,columnRight:x+q.columnRight};boxes.set(q.id,b);for(const k of q.kids)place(k,b.x,b.y);};
  const geometry=()=>{
    boxes=new Map(); const top=measure(root);place(top,pad,pad);width=top.w+2*pad;height=top.h+2*pad;
    wires=[];
    for(const c of connections){
      const {source:src,target:dst,originals}=c,left=boxes.get(src),right=boxes.get(dst);if(!left||!right)continue;
      const bundled=originals.length>1,count=bundled&&folded.has(src)&&folded.has(dst);
      const rows=count?[bundleId(c)]:originals;
      rows.forEach((id,i)=>{
        const e=edge[originals[count?0:i]],offset=28*(i-(rows.length-1)/2);
        const label=count?`${originals.length} connections`:bundled?pair(e)+(e.guard?' · '+e.guard:''):e.guard;
        const description=count?`${originals.length} connections: ${node[src].title} to ${node[dst].title}`:bundled?pair(e)+(e.guard?', '+e.guard:''):`${node[e.from].title} ${e.verb} ${node[e.to].title}${e.guard?', '+e.guard:''}`;
        const wire={id,ids:count?originals:[id],bundled,label,description};
        if(showcase){
          wires.push({...wire,...showcase.route(e,left,right),alt:e.alternate});
          return;
        }
        const y=right.y+right.axis+offset,alt=e.id==='defer';
        const x=alt?left.x+left.w-pad:left.x+left.w, startY=alt?left.y+left.h:left.y+left.axis+offset, end=right.x;
        const r=Math.min(unit('bend'),Math.abs(y-startY)/2,(end-x)/2);
        const d=alt?`M${x} ${startY} V${y-r} Q${x} ${y} ${x+r} ${y} H${end}`:`M${x} ${startY} H${end}`;
        wires.push({...wire,d,x,startY,alt,lx:(x+end)/2,ly:y-(bundled?8:10)});
      });
    }
  };
  const trace=()=>{
    let ids=[],bright=[];
    if(bundles.has(selected))ids=bundles.get(selected);
    else if(edge[selected])ids=[selected];
    else if(node[selected]){
      bright=memberList(selected);ids=edges.filter(e=>bright.includes(e.from)||bright.includes(e.to)).map(e=>e.id);
    }else if(scenarios[scenario])ids=scenarios[scenario].route;
    else return null;
    for(const id of ids)bright.push(edge[id].from,edge[id].to);
    return {ids:new Set(ids),subjects:new Set(bright),nodes:new Set(bright.flatMap(lineage))};
  };
  const attrs=(id,description)=>({'data-item':id,tabindex:0,role:'button','aria-label':description,'aria-pressed':selected===id});
  const renderBox=(id,b,t)=>{
    const n=node[id], group=children(id).length>0, g=el('g',{...attrs(id,`${n.kind}: ${n.title}`),'data-emphasis':!t?'normal':t.nodes.has(id)?'active':'quiet'},svg);
    el('rect',{x:b.x,y:b.y,width:b.w,height:b.h,rx:unit('radius'),class:group?'pg-scope':'pg-node','data-kind':n.kind},g);
    el('text',{x:b.x+unit('card-pad'),y:b.y+21,class:'pg-kind'},g,n.kind.toUpperCase());
    el('text',{x:b.x+unit('card-pad'),y:b.y+44,class:'pg-title'},g,n.title);
    if(group){const cx=b.x+b.w-24,cy=b.y+25;
      const sw=el('g',{role:'button',tabindex:0,'data-fold':id,'data-emphasis':t&&!t.nodes.has(id)?'quiet':'normal','aria-expanded':!folded.has(id),'aria-label':`${folded.has(id)?'Expand':'Collapse'} ${n.title}`},svg);
      el('rect',{x:cx-14,y:cy-14,width:28,height:28,rx:6,class:'pg-toggle-face'},sw);
      el('text',{x:cx,y:cy+6,'text-anchor':'middle',class:'pg-toggle-text'},sw,folded.has(id)?'+':'−');
    }
  };
  const renderWire=(w,t)=>{
    const {id,ids,x,startY,alt,lx,ly,anchor='middle',bundled,label,description}=w, mood=!t?'normal':ids.some(id=>t.ids.has(id))?'active':'quiet';
    const g=el('g',{...attrs(id,description),class:'pg-edge','data-emphasis':mood},svg);
    el('path',{d:w.d,class:'pg-wire-hit'},g);el('path',{d:w.d,class:'pg-route'+(alt?' pg-alt':''),'marker-end':`url(#arr-${mood==='active'?'active':'base'})`},g);
    el('circle',{cx:x,cy:startY,r:3,class:'pg-port'},g);
    if(label){
      const text=el('text',{x:lx,y:ly,'text-anchor':anchor,class:'pg-guard'},g,label);
      if(bundled){const b=text.getBBox();el('rect',{x:b.x-4,y:b.y-2,width:b.width+8,height:b.height+4,fill:'transparent',class:'pg-label-hit'},g);}
    }
  };
  const renderDetail=()=>{
    detail.replaceChildren();
    const selectItem=id=>{
      selected=id;paint();frameSelection();itemEl(id)?.focus({preventScroll:true});
    };
    const link=(id,label)=>action(label||node[id]?.title||id,()=>selectItem(id));
    if(node[selected]){
      const n=node[selected];article('h2',n.title);article('span',lineage(n.id).map(i=>showcase&&i!==n.id?node[i].title:node[i].kind).join(' / '),'pg-tag');article('p',n.what);article('h3','Why');article('p',n.why);
      const kids=children(n.id);if(kids.length){article('h3','Inside this scope');kids.forEach(k=>link(k.id,k.title));action((folded.has(n.id)?'Expand':'Collapse')+' this scope',()=>{fold(n.id);frameSelection(true,false);});}
      const involved=edges.filter(e=>inScope(e.from,n.id)||inScope(e.to,n.id));if(involved.length){article('h3','Original connections');involved.forEach(e=>link(e.id,pair(e)));}
    }else if(bundles.has(selected)){
      article('h2','Original connections');for(const id of bundles.get(selected))link(id,pair(edge[id])+(edge[id].guard?' · '+edge[id].guard:''));
    }else if(edge[selected]){
      const e=edge[selected];article('h2',e.guard||pair(e));article('span',e.kind?`${e.kind} · ${e.verb}`:e.verb,'pg-tag');article('p',e.why);article('h3','Original endpoints');link(e.from,'From · '+node[e.from].title);link(e.to,'To · '+node[e.to].title);
    }else if(scenarios[scenario]){
      const s=scenarios[scenario];article('h2',s.title);article('p',s.why);article('h3','Ordered route');s.route.forEach((id,i)=>link(id,`${i+1}. ${pair(edge[id])}`));
    }else{
      article('h2',showcase?'Order routes':'Two possible paths');article('p',model.intro);
      if(showcase){
        const label=article('label','Find a node','pg-tag');label.htmlFor='diagram-search';
        const input=article('input','','pg-search');input.id='diagram-search';input.type='search';input.placeholder='Name or ID';
        const results=article('div','');results.setAttribute('aria-label','Matching nodes');
        input.oninput=()=>{
          const term=input.value.trim().toLowerCase();
          const matches=term?items.filter(n=>n.title.toLowerCase().includes(term)||n.id.includes(term)):[];
          results.replaceChildren();
          if(term&&!matches.length)results.textContent='No matching nodes';
          for(const n of matches){
            const button=document.createElement('button');button.className='pg-step';button.textContent=n.title;
            button.onclick=()=>selectItem(n.id);results.append(button);
          }
        };
      }
      article('h3','Trace a scenario');model.scenarios.forEach(s=>action(s.title,()=>switchTo(s.id)));
      article('h3','Read the boundaries');article('p',model.boundary);
    }
    if(selected){article('h3','View');action('Clear item selection',()=>switchTo(scenario));}
  };
  const paint=()=>{
    const focus=document.activeElement,previous=focus?.dataset?.fold||focus?.dataset?.item,wasFold=focus?.hasAttribute('data-fold'),wasDetails=detail.contains(focus);
    nav.stop();geometry();const t=trace();svg.replaceChildren();svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
    const defs=el('defs',{},svg);for(const [id,c] of [['base','--pg-route'],['active','--pg-accent']]){
      const marker=el('marker',{id:'arr-'+id,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:8,markerHeight:8,orient:'auto',markerUnits:'userSpaceOnUse'},defs);el('path',{d:'M0,0 L10,5 L0,10 Z',fill:`var(${c})`},marker);
    }
    for(const [id,b] of boxes)renderBox(id,b,t);for(const w of wires)renderWire(w,t);
    document.querySelectorAll('[data-scenario]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.scenario===scenario));renderDetail();camera.draw();nav.redraw();
    if(previous)svg.querySelector(`[data-${wasFold?'fold':'item'}="${previous}"]`)?.focus({preventScroll:true});
    else if(wasDetails){const next=detail.querySelector('h2');if(next){next.tabIndex=-1;next.focus({preventScroll:true});}}
  };
  const activate=t=>{const b=t.closest('[data-fold],[data-item]');if(!b)return false;if(b.hasAttribute('data-fold'))fold(b.dataset.fold);else pick(b.dataset.item);return true;};
  viewport.addEventListener('click',e=>{if(!activate(e.target)){selected=null;paint();}});
  svg.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(e.target);} });
  const panel=byId('chart-panel'),full=byId('big');full.onclick=()=>{nav.stop();const on=panel.classList.toggle('pg-max');for(const child of panel.parentElement.children)if(child!==panel)child.inert=on;full.setAttribute('aria-pressed',String(on));full.textContent=on?'Exit full view':'Fill window';};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(panel.classList.contains('pg-max')){full.click();full.focus();}else if(selected){selected=null;paint();}else switchTo('all');}});
  document.querySelectorAll('[data-scenario]').forEach(b=>b.onclick=()=>switchTo(b.dataset.scenario));
  for(const [id,k] of [['in',1.25],['out',.8]])byId(id).onclick=()=>{nav.stop();camera.zoom(camera.scale*k);};
  byId('fit').onclick=()=>{nav.stop();camera.fit();};paint();
  if(showcase)camera.viewAt(1,0,0,0,0);
  else if(viewport.clientWidth>=760)camera.fit();
  else{camera.zoom(1.1);camera.center(Math.min(width/2,viewport.clientWidth/2/camera.scale),height/2);}
  frameSelection(false);
})();
