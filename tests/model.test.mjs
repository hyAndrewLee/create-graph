import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {project} from '../scripts/project.mjs';
import {build,safeModel} from '../scripts/build.mjs';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const showcase=JSON.parse(await read('examples/models/showcase.json'));
test('lifts only the endpoints and keeps the original route, independent of inventory order',()=>{
 const p=project(showcase);const lane=p.connections.find(c=>c.originals.includes('relay-order'));
 assert.deepEqual(lane,{scope:'orders',source:'order-write',target:'publish-pay',kind:'sibling',originals:['relay-order']});
 assert.deepEqual(p.scenarios,[...showcase.scenarios].sort((a,b)=>a.id.localeCompare(b.id)).map(({id,route})=>({id,route})));
 assert.deepEqual(project({...showcase,nodes:[...showcase.nodes].reverse(),edges:[...showcase.edges].reverse(),scenarios:[...showcase.scenarios].reverse()}),p);
});
test('groups two distinct original pairs without adding the extra edge to any scenario',()=>{
 const extra={id:'audit-paid',from:'ledger',to:'inventory-db',kind:'read',verb:'audits',guard:'',why:'Test-only second connection between the same domains.'};
 const p=project({...showcase,edges:[...showcase.edges,extra]});
 assert.deepEqual(p.connections.find(c=>c.source==='payments'&&c.target==='fulfilment'),{scope:'market',source:'payments',target:'fulfilment',kind:'sibling',originals:['audit-paid','enqueue-ship']});
 assert.deepEqual(p.scenarios,project(showcase).scenarios);
 assert.ok(p.scenarios.every(s=>!s.route.includes('audit-paid')));
});
test('showcase projects the paid order across domains and retains the authorization retry', async () => {
 const projection = project(showcase);
 assert.ok(showcase.nodes.length >= 40 && showcase.nodes.length <= 70);
 assert.ok(new Set(showcase.edges.map(edge => edge.kind)).size > 4);
 assert.deepEqual(projection.connections.find(c => c.originals.includes('enqueue-ship')), {
  scope: 'market', source: 'payments', target: 'fulfilment', kind: 'sibling',
  originals: ['enqueue-ship'],
 });
 const retry = projection.scenarios.find(s => s.id === 'retry-card').route;
 const firstAttempt = retry.indexOf('send-primary');
 assert.deepEqual(retry.slice(firstAttempt, firstAttempt + 4),
  ['send-primary', 'retry-timeout', 'retry-primary', 'send-primary']);
 const fallback = projection.scenarios.find(s => s.id === 'backup-card').route;
 assert.ok(fallback.includes('switch-processor') && !fallback.includes('approve-primary'));
 const decline = projection.scenarios.find(s => s.id === 'declined-card').route;
 assert.equal(decline.at(-1), 'decline-payment');
 assert.ok(!decline.includes('enqueue-ship'));
});
test('rejects bad identities, containment, endpoints and disconnected sequential scenarios',()=>{
 const change=f=>{const m=structuredClone(showcase);f(m);return ()=>project(m);};
 for(const [f,msg] of [[m=>m.nodes.push(m.nodes[0]),/Duplicate/],[m=>m.edges.push(m.edges[0]),/Duplicate/],[m=>m.edges[0].id=m.nodes[0].id,/Duplicate/],[m=>m.nodes[0].parent='absent',/Unknown parent/],[m=>m.nodes[0].parent='checkout',/Containment cycle/],[m=>m.edges[0].to='absent',/endpoint/],[m=>m.scenarios[0].route=['absent'],/Unknown scenario edge/],[m=>m.scenarios[0].route=['check-session','enqueue-ship'],/Disconnected/]])assert.throws(change(f),msg);
});
test('keeps legitimate loops, repeated edges, parallel branches and explicit scope endpoints',()=>{
 const edges=[...showcase.edges,{id:'again',from:'verify-session',to:'verify-session'},{id:'announce',from:'gateway',to:'submit'}];
 const p=project({...showcase,edges,scenarios:[{id:'fork',branches:[['check-session','again','again','forward-order'],['check-session','cache-session']]}]});
 assert.ok(p.cycleWitnesses.some(c=>c.join(' ')==='verify-session verify-session'));assert.equal(p.connections.find(c=>c.originals.includes('announce')).kind,'scope-endpoint');assert.equal(p.connections.find(c=>c.originals.includes('again')).kind,'self-loop');assert.deepEqual(p.scenarios[0].branches[0],['check-session','again','again','forward-order']);
});
test('serializes untrusted model text as inert JSON',()=>{
 const m={title:'literal </script> & <example> \u2028'};assert.doesNotMatch(safeModel(m),/[<>&\u2028\u2029]/);assert.deepEqual(JSON.parse(safeModel(m)),m);
});
test('independent builds produce byte-identical standalone HTML', async () => {
 const directory = await mkdtemp(join(tmpdir(), 'create-graph-build-'));
 try {
  const output = join(directory, 'index.html');
  const script = fileURLToPath(new URL('../scripts/build.mjs', import.meta.url));
  execFileSync(process.execPath, [script, output]);
  const html = await readFile(output, 'utf8');
  assert.equal(await build(), html);
  assert.doesNotMatch(html, /<script\s+src=|<link\s+rel="stylesheet"/i);
 } finally {
  await rm(directory, {recursive: true, force: true});
 }
});
