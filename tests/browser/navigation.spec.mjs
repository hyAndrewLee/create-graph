import {test,expect} from './fixtures.mjs';
const measure=(page,id)=>page.evaluate(id=>{const v=document.querySelector('#viewport'),o=v.getBoundingClientRect(),svg=document.querySelector('#drawing'),r=document.querySelector(`[data-item="${id}"]`).getBoundingClientRect();return {x:r.left+r.width/2-(o.left+v.clientLeft+v.clientWidth/2),y:r.top+r.height/2-(o.top+v.clientTop+v.clientHeight/2),scale:svg.getScreenCTM().a,l:v.scrollLeft,t:v.scrollTop};},id);
const overflow=(page,ids)=>page.evaluate(ids=>{const v=document.querySelector('#viewport'),p=v.getBoundingClientRect(),m=document.querySelector('.pg-minimap').getBoundingClientRect();return Math.max(0,...ids.map(id=>{const [item,part]=id.split('/'),el=document.querySelector(`[data-item="${item}"]`),r=(part?el.querySelector(part):el).getBoundingClientRect();return Math.max(Math.max(0,p.left+v.clientLeft)-r.left,r.right-Math.min(innerWidth,p.left+v.clientLeft+v.clientWidth),Math.max(0,p.top+v.clientTop)-r.top,r.bottom-Math.min(innerHeight,p.top+v.clientTop+v.clientHeight),Math.min(r.right-m.left,m.right-r.left,r.bottom-m.top,m.bottom-r.top));}));},ids);
const review=['read','inspect','check','defer','hold','validate/.pg-title','etl/.pg-title'],accepted=['read','inspect','check','pass','write','validate/.pg-title','load/.pg-title'];
async function outline(page){const delta=()=>page.evaluate(()=>{const svg=document.querySelector('#drawing'),v=document.querySelector('#viewport'),r=v.getBoundingClientRect(),b=svg.viewBox.baseVal,m=svg.getScreenCTM().inverse(),xy=(x,y)=>new DOMPoint(x,y).matrixTransform(m),p=xy(r.left+v.clientLeft,r.top+v.clientTop),q=xy(r.left+v.clientLeft+v.clientWidth,r.top+v.clientTop+v.clientHeight);const x=Math.max(0,Math.min(p.x,b.width)),y=Math.max(0,Math.min(p.y,b.height)),expected=[x,y,Math.max(0,Math.min(q.x,b.width))-x,Math.max(0,Math.min(q.y,b.height))-y],s=document.querySelector('[data-mini-range]');return Math.max(...['x','y','width','height'].map((k,i)=>Math.abs(+s.getAttribute(k)-expected[i])));});await expect.poll(delta).toBeLessThan(.1);}
async function zoomForRoute(page){await page.locator('#in').click({clickCount:1});await page.locator('#in').click();await page.locator('#viewport').evaluate(v=>v.scrollTo(0,0));}
test('minimap remains visible and tracks the real viewport, folding, click, keyboard and full view',async({page,exampleUrl})=>{
 await page.goto(exampleUrl+'?plan=batch');const mini=page.locator('#minimap'),fig=mini.locator('..');await expect(fig).toBeInViewport({ratio:1});await outline(page);const before=await fig.boundingBox();await zoomForRoute(page);await outline(page);const after=await fig.boundingBox();expect(after.x).toBeCloseTo(before.x,0);expect(after.y).toBeCloseTo(before.y,0);
 const point=await mini.evaluate(m=>{const b=m.viewBox.baseVal,p=new DOMPoint(b.width*.35,b.height*.45).matrixTransform(m.getScreenCTM());return {x:p.x,y:p.y};});await page.mouse.click(point.x,point.y);await outline(page);
 const center=()=>page.evaluate(()=>{const v=document.querySelector('#viewport'),r=v.getBoundingClientRect(),svg=document.querySelector('#drawing'),m=svg.getScreenCTM().inverse(),b=svg.viewBox.baseVal,p=new DOMPoint(r.left+v.clientLeft+v.clientWidth/2,r.top+v.clientTop+v.clientHeight/2).matrixTransform(m);return [p.x/b.width,p.y/b.height];});const c=await center();expect(c[0]).toBeCloseTo(.35,1);expect(c[1]).toBeCloseTo(.45,1);
 await mini.focus();await page.keyboard.press('ArrowRight');expect((await center())[0]).toBeGreaterThan(c[0]+.05);await outline(page);const count=await mini.locator('g rect').count();await page.locator('[data-fold=intake]').dispatchEvent('click');expect(await mini.locator('g rect').count()).toBeLessThan(count);await outline(page);
 await page.locator('#big').click();await expect(fig).toBeInViewport({ratio:1});await outline(page);await page.keyboard.press('Escape');await expect(fig).toBeInViewport({ratio:1});
});
test('external controls frame the whole route, then only the relevant edge or one-hop neighborhood',async({page,exampleUrl})=>{
 await page.goto(exampleUrl+'?plan=batch');await zoomForRoute(page);await page.locator('#in').click();const before=(await measure(page,'hold')).scale;await page.locator('[data-scenario=review]').click();expect(await overflow(page,review)).toBeLessThan(1);const fitted=(await measure(page,'hold')).scale;expect(fitted).toBeLessThan(before);await expect(page.locator('[data-item=write]')).toHaveAttribute('data-emphasis','quiet');
 await page.locator('#detail button').first().click();await expect(page.locator('[data-item=inspect]')).toHaveAttribute('aria-pressed','true');expect(await overflow(page,['read','inspect','check'])).toBeLessThan(1);expect((await measure(page,'read')).scale).toBeCloseTo(fitted,4);
 await page.locator('#detail').getByRole('button',{name:'To · Check schema'}).click();expect(await overflow(page,[...new Set([...review,...accepted])])).toBeLessThan(1);await outline(page);
 await zoomForRoute(page);await page.getByRole('button',{name:'Clear item selection',exact:true}).click();expect(await overflow(page,review)).toBeLessThan(1);
});
test('external route focus reveals folded participants and leaves unrelated scopes folded',async({page,exampleUrl})=>{
 await page.goto(exampleUrl+'?plan=batch');await page.locator('[data-fold=load]').dispatchEvent('click');await page.locator('[data-fold=validate]').dispatchEvent('click');await page.locator('[data-scenario=review]').click();expect(await overflow(page,review)).toBeLessThan(1);await expect(page.locator('[data-fold=validate]')).toHaveAttribute('aria-expanded','true');await expect(page.locator('[data-fold=load]')).toHaveAttribute('aria-expanded','false');
});
test.describe('handoff bundle',()=>{
 test.use({hasTouch:true});
 test('named connections can be tapped or keyed; the folded count opens a chooser',async({page,exampleUrl})=>{
  await page.goto(exampleUrl+'?plan=handoff');
  const detail=page.locator('#detail'),summary=detail.locator('h2');
  const brief=page.locator('[data-item=brief-input]'),pass=page.locator('[data-item=pass]'),count=page.getByRole('button',{name:'2 connections: Triage worker to Build worker'});
  const triage=page.getByRole('button',{name:'Collapse Triage worker'}),build=page.getByRole('button',{name:'Collapse Build worker'});
  await expect(brief.locator('.pg-guard')).toHaveText('Read brief → Start task · once assigned');
  await expect(pass.locator('.pg-guard')).toHaveText('Check scope → Start task · scope clear');
  await expect(count).toHaveCount(0);
  await brief.locator('.pg-label-hit').tap();await expect(summary).toHaveText('once assigned');
  await expect(brief).toHaveAttribute('aria-pressed','true');await expect(pass).toHaveAttribute('data-emphasis','quiet');
  await pass.focus();await page.keyboard.press('Space');await expect(summary).toHaveText('scope clear');
  await expect(pass).toBeFocused();await expect(brief).toHaveAttribute('data-emphasis','quiet');
  await triage.tap();await expect(count).toHaveCount(0);
  await expect(pass.locator('.pg-guard')).toHaveText('Check scope → Start task · scope clear');
  await build.tap();await expect(count.locator('.pg-guard')).toHaveText('2 connections');
  await expect(pass).toHaveCount(0);await expect(brief).toHaveCount(0);
  await expect(summary).toHaveText('scope clear');await expect(count).toHaveAttribute('data-emphasis','active');
  await count.focus();await page.keyboard.press('Enter');await expect(count).toHaveAttribute('aria-pressed','true');
  await expect(summary).toHaveText('Original connections');
  await expect(detail.getByRole('button',{name:'Check scope → Start task · scope clear'})).toBeVisible();
  await detail.getByRole('button',{name:'Read brief → Start task · once assigned'}).tap();
  await expect(brief).toHaveAttribute('aria-pressed','true');await expect(brief).toBeFocused();await expect(summary).toHaveText('once assigned');
  await expect(triage).toHaveAttribute('aria-expanded','true');await expect(build).toHaveAttribute('aria-expanded','true');
  expect(await overflow(page,['brief','start','brief-input','triage/.pg-title','build/.pg-title'])).toBeLessThan(1);
  await outline(page);
 });
});
test('normal motion glides, a new target wins, and manual input interrupts the glide',async({page,exampleUrl})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});await page.goto(exampleUrl+'?plan=batch');await zoomForRoute(page);const sample=await page.evaluate(async()=>{const v=document.querySelector('#viewport'),next=()=>new Promise(r=>requestAnimationFrame(r)),l=v.scrollLeft;document.querySelector('[data-scenario=review]').click();const initial=v.scrollLeft;await next();await next();return {l,initial,during:v.scrollLeft};});expect(sample.initial).toBe(sample.l);expect(sample.during).toBeGreaterThan(sample.initial);await page.locator('[data-scenario=accepted]').click();await expect.poll(()=>overflow(page,accepted)).toBeLessThan(1);await outline(page);
 const vp=page.locator('#viewport');await vp.evaluate(v=>{v.scrollTo(0,0);document.querySelector('[data-scenario=review]').click();});await expect.poll(()=>vp.evaluate(v=>v.scrollLeft),{intervals:[15]}).toBeGreaterThan(1);await vp.dispatchEvent('pointerdown',{button:0,pointerId:66,isPrimary:true,pointerType:'mouse'});await vp.dispatchEvent('pointerup',{button:0,pointerId:66,isPrimary:true,pointerType:'mouse'});const pose=()=>vp.evaluate(v=>[v.scrollLeft,v.scrollTop,document.querySelector('#drawing').getScreenCTM().a]);const stopped=await pose();await page.waitForTimeout(425);expect(await pose()).toEqual(stopped);await outline(page);
});
