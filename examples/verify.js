// Runs inside the real page via Playwright's page.evaluate. No dependencies or network calls.
export function verifyPlate(){
  const q=s=>document.querySelector(s), el=id=>q(`[data-item="${id}"]`), sw=id=>q(`[data-fold="${id}"]`);
  const assert=(ok,msg)=>{if(!ok)throw Error(msg);};const hit=e=>e.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  const models=JSON.parse(q('#plans').textContent),m=models.find(p=>p.id===new URLSearchParams(location.search).get('plan'))||models[0];
  const parent=Object.fromEntries(m.nodes.map(n=>[n.id,n.parent??null]));
  const ends=Object.fromEntries(m.edges.map(e=>[e.id,[e.from,e.to]]));
  const groups=[...new Set(Object.values(parent).filter(Boolean))];const ids=Object.keys(parent);const lineage=id=>id?[...lineage(parent[id]),id]:[];
  assert(groups.every(id=>sw(id)?.getAttribute('aria-expanded')==='true'),'Every scope must be expanded on load');
  assert(q('[data-scenario="all"]').getAttribute('aria-pressed')==='true'&&[...ids,...Object.keys(ends)].every(id=>el(id)?.dataset.emphasis==='normal'),'All blocks and both branches must be drawn without emphasis on load');
  const box=id=>el(id)?.querySelector('rect').getBBox(), inside=(x,y,r)=>x>r.x+.01&&x<r.x+r.width-.01&&y>r.y+.01&&y<r.y+r.height-.01;
  const touches=(p,r)=>p.x>=r.x-.1&&p.y>=r.y-.1&&p.x<=r.x+r.width+.1&&p.y<=r.y+r.height+.1&&Math.min(Math.abs(p.x-r.x),Math.abs(p.x-r.x-r.width),Math.abs(p.y-r.y),Math.abs(p.y-r.y-r.height))<.1;
  const collide=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
  const header=parseFloat(getComputedStyle(document.body).getPropertyValue('--pg-header'));let routed=0;
  const foldTo=(id,expand)=>{const s=sw(id);if(s&&(s.getAttribute('aria-expanded')==='true')!==expand)hit(s);};
  const geometry=()=>{
    const visible=ids.filter(id=>el(id));
    for(const id of visible){const r=box(id),p=parent[id];if(p){const b=box(p);assert(r.x>b.x&&r.y>=b.y+header&&r.x+r.width<b.x+b.width&&r.y+r.height<b.y+b.height,'Containment '+id);}
      const title=el(id).querySelector('.pg-title').getBBox(), toggle=sw(id)?.querySelector('rect').getBBox();assert(title.x>=r.x&&title.x+title.width<=r.x+r.width-8&&(!toggle||!collide(title,toggle)),'Clipped title '+id);
      for(const other of visible.filter(v=>v!==id&&parent[v]===p))assert(!collide(box(other),r),'Sibling overlap '+id+' / '+other);
    }
    const checked=new Set(),labelBoxes=new Map([...document.querySelectorAll('.pg-guard')].map(text=>{
      const b=text.getBBox();return [text,{x:b.x-2.5,y:b.y-2.5,width:b.width+5,height:b.height+5}];
    })),labels=[...labelBoxes.values()];
    for(const [id,[from,to]] of Object.entries(ends)){
      const a=lineage(from),b=lineage(to);let i=0;while(i<a.length&&a[i]===b[i])i++;
      const u=a[i],v=b[i],connection=m.projection.connections.find(c=>c.originals.includes(id));
      const grouped=connection.originals.length>1&&[u,v].every(k=>sw(k)?.getAttribute('aria-expanded')==='false');
      const e=el(grouped?'bundle:'+connection.originals[0]:id);
      assert(!!e===(!!el(u)&&!!el(v))&&(!grouped||!el(id)),'Wrong visibility '+id);if(!e||checked.has(e))continue;
      checked.add(e);
      const path=e.querySelector('.pg-route'),len=path.getTotalLength();assert(touches(path.getPointAtLength(0),box(u))&&touches(path.getPointAtLength(len),box(v)),'Wrong border ports '+id);
      const common=a.slice(0,i),scope=box(common.at(-1)),obstacles=visible.map(k=>{const r=box(k);return common.includes(k)?{x:r.x,y:r.y,width:r.width,height:header}:r;});
      const labelEl=e.querySelector('.pg-guard'),label=labelBoxes.get(labelEl);
      if(connection.originals.length>1){const title=k=>m.nodes.find(n=>n.id===k).title;assert(labelEl?.textContent.startsWith(grouped?`${connection.originals.length} connections`:`${title(from)} → ${title(to)}`),'Wrong bundle label '+id);}
      if(label){assert(!obstacles.some(o=>collide(o,label))&&labels.every(b=>b===label||!collide(b,label)),'Overlapping label '+id);assert(inside(label.x,label.y,scope)&&inside(label.x+label.width,label.y+label.height,scope),'Label outside scope '+id);}
      for(let at=1;at<len;at+=1){const pt=path.getPointAtLength(at);assert(inside(pt.x,pt.y,scope)&&![...obstacles,...labels].some(r=>inside(pt.x,pt.y,r)),'Route through obstacle on '+id);}
      routed++;
    }
    assert(checked.size===document.querySelectorAll('.pg-edge').length,'Unexpected drawn connection');
  };
  if(m.id==='showcase'){
    geometry();
    for(const group of groups){
      foldTo(group,false);geometry();foldTo(group,true);
    }
    foldTo('authorize',false);foldTo('card-service',false);geometry();
    foldTo('card-service',true);geometry();foldTo('authorize',true);
    assert(document.documentElement.scrollWidth<=innerWidth+1,'Horizontal page overflow');
    return {routesChecked:routed};
  }
  for(let mask=0;mask<2**groups.length;mask++){
    groups.forEach(g=>foldTo(g,true));[...groups].reverse().forEach((g,i)=>{if(mask&(1<<i))foldTo(g,false);});geometry();
  }
  groups.forEach(g=>foldTo(g,true));hit(q('[data-scenario="accepted"]'));
  assert(el('pass').dataset.emphasis==='active'&&el('inspect').dataset.emphasis==='active'&&el('defer').dataset.emphasis==='quiet','Primary trace');
  const d=el('pass').querySelector('.pg-route').getAttribute('d');hit(q('[data-scenario="review"]'));
  assert(el('pass').dataset.emphasis==='quiet'&&el('defer').dataset.emphasis==='active'&&el(ends.pass[1]).dataset.emphasis==='quiet','Alternate trace');assert(el('pass').querySelector('.pg-route').getAttribute('d')===d,'Scenario moved geometry');
  hit(el('pass'));assert(el('pass').dataset.emphasis==='active'&&el('inspect').dataset.emphasis==='quiet'&&el(ends.inspect[0]).dataset.emphasis==='quiet','Exact endpoints in selection');
  foldTo(groups[1],false);hit(el('pass'));hit(el('pass'));assert(q('#detail').textContent.includes(el(ends.pass[1]).getAttribute('aria-label').split(': ')[1]),'Original endpoint lost');
  q('#detail button').click();assert(el(ends.pass[0])?.getAttribute('aria-pressed')==='true','Inspector did not reveal original source');
  hit(q('[data-scenario="all"]'));groups.forEach(g=>foldTo(g,true));assert(!q('[data-emphasis=quiet]'),'Reset left dimming');
  assert(document.documentElement.scrollWidth<=innerWidth+1,'Horizontal page overflow');return {plate:document.title,viewport:innerWidth,foldCombinations:2**groups.length,routesChecked:routed};
}
