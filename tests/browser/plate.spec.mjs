import {test,expect} from '@playwright/test';
import {verifyPlate} from '../../examples/verify.js';
const example=new URL('../../examples/batch.html',import.meta.url);
for(const [plan,card,title] of [['batch','read','Batch admission'],['handoff','brief','Worker handoff']]){
 test(`${plan}: overview and selected branch`,async({page})=>{
  await page.goto(example.href+'?plan='+plan);await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
  await expect(page).toHaveScreenshot(`${plan}-overview.png`);
  await page.locator('[data-scenario=review]').click();await expect(page.locator('[data-item=defer]')).toHaveAttribute('data-emphasis','active');await expect(page.locator('[data-item=pass]')).toHaveAttribute('data-emphasis','quiet');
  if(page.viewportSize().width<500)await page.getByRole('button',{name:'Fit',exact:true}).click();
  await expect(page).toHaveScreenshot(`${plan}-branch.png`);
 });
 test(`${plan}: boundaries, curved routes and guards across all fold states`,async({page})=>{
  await page.goto(example.href+'?plan='+plan);const report=await page.evaluate(verifyPlate);expect(report.foldCombinations).toBe(plan==='batch'?16:8);expect(report.routesChecked).toBeGreaterThan(0);
 });
 test(`${plan}: real mouse zoom, Shift-wheel, pan from a card, keyboard, fill window`,async({page})=>{
  await page.goto(example.href+'?plan='+plan);const vp=page.locator('#viewport'),rect=page.locator(`[data-item=${card}] rect`),summary=page.locator('#detail h2');
  await rect.scrollIntoViewIfNeeded();const bounds=await rect.boundingBox(),p={x:Math.round(bounds.x+bounds.width/2),y:Math.round(bounds.y+bounds.height/2)};
  const state=()=>vp.evaluate((v,p)=>{const m=document.querySelector('#drawing').getScreenCTM(),q=new DOMPoint(p.x,p.y).matrixTransform(m.inverse());return {x:q.x,y:q.y,scale:m.a,l:v.scrollLeft,t:v.scrollTop,page:scrollY};},p);
  await page.mouse.move(p.x,p.y);const a=await state();await page.mouse.wheel(0,-120);await expect.poll(async()=>(await state()).scale).toBeGreaterThan(a.scale);const b=await state();expect(Math.abs(b.x-a.x)).toBeLessThan(1.5);expect(Math.abs(b.y-a.y)).toBeLessThan(1.5);expect(b.page).toBe(a.page);
  await page.mouse.wheel(0,120);await expect.poll(async()=>(await state()).scale).toBeCloseTo(a.scale,2);const c=await state();await page.keyboard.down('Shift');await page.mouse.wheel(0,88);await page.keyboard.up('Shift');await expect.poll(async()=>(await state()).l-c.l).toBeCloseTo(88,0);const d=await state();expect(d.scale).toBeCloseTo(c.scale,3);expect(d.t).toBe(c.t);
  await rect.click();await expect(summary).toHaveText(plan==='batch'?'Read header':'Read brief');const k=await rect.boundingBox(),x=k.x+k.width/2,y=k.y+k.height/2;await page.mouse.move(x,y);const start=await state();await page.mouse.down();await page.mouse.move(x+36,y+23,{steps:5});await page.mouse.up();await expect.poll(async()=>(await state()).l-start.l).toBeCloseTo(-36,0);expect((await state()).t-start.t).toBeCloseTo(-23,0);await expect(page.locator(`[data-item=${card}]`)).toHaveAttribute('aria-pressed','true');
  await page.keyboard.press('Escape');await expect(page.locator(`[data-item=${card}]`)).toHaveAttribute('aria-pressed','false');await page.locator('[data-fold]').first().focus();await page.keyboard.press('Enter');await expect(page.locator('[data-fold]').first()).toHaveAttribute('aria-expanded','false');await page.keyboard.press('Space');
  await page.getByRole('button',{name:'Fill window'}).click();await expect(page.locator('#big')).toHaveAttribute('aria-pressed','true');const full=await page.locator('#chart-panel').boundingBox();expect(full.x).toBe(0);expect(full.y).toBe(0);expect(full.height).toBe(page.viewportSize().height);await page.keyboard.press('Escape');await expect(page.locator('#big')).toHaveAttribute('aria-pressed','false');
 });
}
