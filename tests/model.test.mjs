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
const batch=JSON.parse(await read('examples/models/batch.json'));
test('lifts only the endpoints and keeps the original route, independent of inventory order',()=>{
 const p=project(batch);const lane=p.connections.find(c=>c.originals.includes('pass'));
 assert.deepEqual(lane,{scope:'etl',source:'intake',target:'load',kind:'sibling',originals:['pass']});
 assert.deepEqual(p.scenarios,[{id:'accepted',route:['inspect','pass']},{id:'review',route:['inspect','defer']}]);
 assert.deepEqual(project({...batch,nodes:[...batch.nodes].reverse(),edges:[...batch.edges].reverse(),scenarios:[...batch.scenarios].reverse()}),p);
});
test('handoff groups two distinct original pairs without adding the brief input to either scenario',async()=>{
 const handoff=JSON.parse(await read('examples/models/handoff.json')),p=project(handoff);
 assert.deepEqual(p.connections.find(c=>c.source==='triage'&&c.target==='build'),{scope:'assign',source:'triage',target:'build',kind:'sibling',originals:['brief-input','pass']});
 assert.deepEqual(handoff.edges.filter(e=>['brief-input','pass'].includes(e.id)).map(e=>[e.from,e.to]),[['scope','start'],['brief','start']]);
 assert.deepEqual(p.scenarios,[{id:'accepted',route:['inspect','pass']},{id:'review',route:['inspect','defer']}]);
});
test('showcase projects the paid order across domains and retains the authorization retry', async () => {
 const showcase = JSON.parse(await read('examples/models/showcase.json'));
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
 const change=f=>{const m=structuredClone(batch);f(m);return ()=>project(m);};
 for(const [f,msg] of [[m=>m.nodes.push(m.nodes[0]),/Duplicate/],[m=>m.edges.push(m.edges[0]),/Duplicate/],[m=>m.edges[0].id=m.nodes[0].id,/Duplicate/],[m=>m.nodes[0].parent='absent',/Unknown parent/],[m=>m.nodes[0].parent='check',/Containment cycle/],[m=>m.edges[0].to='absent',/endpoint/],[m=>m.scenarios[0].route=['absent'],/Unknown scenario edge/],[m=>m.scenarios[0].route=['pass','defer'],/Disconnected/]])assert.throws(change(f),msg);
});
test('keeps legitimate loops, repeated edges, parallel branches and explicit scope endpoints',()=>{
 const edges=[...batch.edges,{id:'again',from:'check',to:'check'},{id:'announce',from:'intake',to:'validate'}];
 const p=project({...batch,edges,scenarios:[{id:'fork',branches:[['inspect','again','again','pass'],['inspect','defer']]}]});
 assert.ok(p.cycleWitnesses.some(c=>c.join(' ')==='check check'));assert.equal(p.connections.find(c=>c.originals.includes('announce')).kind,'scope-endpoint');assert.equal(p.connections.find(c=>c.originals.includes('again')).kind,'self-loop');assert.deepEqual(p.scenarios[0].branches[0],['inspect','again','again','pass']);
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
