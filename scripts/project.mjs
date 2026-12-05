// Validate original relationships, then project edges to sibling ports. No browser, clocks or network.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
const key=(v,where)=>{need(typeof v==='string'&&v.trim()===v&&v.length>0,`Expected a nonempty ID: ${where}`);return v;};
function index(rows,kind){need(Array.isArray(rows),`Expected ${kind} array`);const m=new Map();for(const row of rows){const id=key(row?.id,kind);need(!m.has(id),`Duplicate ${kind} ID: ${id}`);m.set(id,row);}return m;}
export function project(model){
  const nodes=index(model.nodes,'nodes'),edges=index(model.edges,'edges'),scenarios=index(model.scenarios??[],'scenarios');
  need(nodes.size,'Expected at least one node');
  for(const id of edges.keys())need(!nodes.has(id),`Duplicate node/edge item ID: ${id}`);
  const paths=new Map();
  for(const id of nodes.keys()){
    const ancestors=[],seen=new Set();let n=id;
    while(n!=null){need(nodes.has(n),`Unknown parent ${n} for ${id}`);need(!seen.has(n),`Containment cycle at ${n}`);seen.add(n);ancestors.push(n);n=nodes.get(n).parent;}
    paths.set(id,ancestors.reverse());
  }
  const bundles=new Map(),connections=[],adjacent=new Map([...nodes.keys()].map(id=>[id,[]]));
  for(const id of [...edges.keys()].sort()){
    const {from,to}=edges.get(id);need(nodes.has(from)&&nodes.has(to),`Unknown endpoint on edge ${id}`);adjacent.get(from).push(to);
    const a=paths.get(from),b=paths.get(to);let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;
    // A scope-to-descendant link is real but has no pair of sibling ports: leave it inspectable, not drawable.
    const loop=from===to,boundary=!loop&&(i===a.length||i===b.length);
    const group=[loop?(nodes.get(from).parent??null):(a[i-1]??null),loop?from:(a[i]??from),loop?to:(b[i]??to),loop?'self-loop':boundary?'scope-endpoint':'sibling'];
    const k=JSON.stringify(group);if(!bundles.has(k)){const [scope,source,target,kind]=group;bundles.set(k,{scope,source,target,kind,originals:[]});connections.push(bundles.get(k));}bundles.get(k).originals.push(id);
  }
  const routes=[];
  for(const id of [...scenarios.keys()].sort()){
    const s=scenarios.get(id);need((s.route!==undefined)!==(s.branches!==undefined),`Use either route or branches for ${id}`);
    const lists=s.route!==undefined?[s.route]:s.branches;need(Array.isArray(lists)&&lists.length,`Empty scenario ${id}`);
    for(const route of lists){need(Array.isArray(route)&&route.length,`Empty route in ${id}`);let previous;for(const e of route){need(edges.has(e),`Unknown scenario edge ${e} in ${id}`);const cur=edges.get(e);need(!previous||previous.to===cur.from,`Disconnected route ${previous?.id} -> ${e} in ${id}`);previous=cur;}}
    routes.push(s.route!==undefined?{id,route:[...s.route]}:{id,branches:s.branches.map(r=>[...r])});
  }
  // Iterative DFS: deterministic witnesses, not an enumeration of every possible cycle.
  const done=new Set(),active=new Map(),cycleWitnesses=[];
  for(const start of [...nodes.keys()].sort()){
    if(done.has(start))continue;const stack=[];function enter(id){active.set(id,stack.length);stack.push({id,next:0});}enter(start);
    while(stack.length){const f=stack.at(-1),targets=adjacent.get(f.id);if(f.next===targets.length){done.add(f.id);active.delete(f.id);stack.pop();continue;}
      const next=targets[f.next++];if(active.has(next))cycleWitnesses.push([...stack.slice(active.get(next)).map(v=>v.id),next]);else if(!done.has(next))enter(next);}
  }
  return {connections,scenarios:routes,cycleWitnesses};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{need(process.argv.length===3,'Usage: node scripts/project.mjs graph.json');console.log(JSON.stringify(project(JSON.parse(readFileSync(process.argv[2],'utf8'))),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
