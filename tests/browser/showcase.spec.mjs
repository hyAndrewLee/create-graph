import {test,expect} from './fixtures.mjs';
import {writeFile} from 'node:fs/promises';
import {verifyPlate} from '../../examples/verify.js';

test('showcase opens expanded at readable zoom and keeps the reference plates reachable', async ({page,exampleUrl})=>{
  await page.goto(exampleUrl);
  await expect(page.getByRole('heading',{name:'Moonfern Market',exact:true})).toBeVisible();
  await expect(page.locator('#zoom')).toHaveText('100%');
  await expect(page.locator('#minimap')).toBeInViewport();
  expect((await page.evaluate(verifyPlate)).routesChecked).toBeGreaterThan(32);

  const examples=page.getByRole('navigation',{name:'Other examples'});
  await examples.getByRole('link',{name:/Batch admission/}).click();
  await expect(page.getByRole('heading',{name:'Batch admission',exact:true})).toBeVisible();
  await examples.getByRole('link',{name:/Worker handoff/}).click();
  await expect(page.getByRole('heading',{name:'Worker handoff',exact:true})).toBeVisible();
  await examples.getByRole('link',{name:/Moonfern Market/}).click();
  await expect(page.getByRole('heading',{name:'Moonfern Market',exact:true})).toBeVisible();
});

test('showcase repeats the same overview and retry captures and inspects exact endpoints', async ({page,exampleUrl},testInfo)=>{
  const capture = async (url) => {
    const fresh=await page.context().newPage();
    try {
      await fresh.emulateMedia({reducedMotion:'reduce'});
      await fresh.goto(url);
      await fresh.locator('#minimap [data-mini-range][height]').waitFor({state:'attached'});
      return await fresh.screenshot({animations:'disabled',caret:'hide',scale:'css'});
    } finally {
      await fresh.close();
    }
  };
  for (const [state,url] of [['overview',exampleUrl],['retry',exampleUrl+'?scenario=retry-card']]) {
    const first=await capture(url),second=await capture(url);
    const matches=second.equals(first);
    if(!matches){
      await writeFile(testInfo.outputPath(state+'-first.png'),first);
      await writeFile(testInfo.outputPath(state+'-second.png'),second);
    }
    expect.soft(matches,`repeatable ${state}`).toBe(true);
  }

  const detail = page.locator('#detail');
  await page.goto(exampleUrl);
  await page.locator('[data-scenario=retry-card]').click();
  await expect(page.locator('[data-item=retry-timeout]')).toHaveAttribute('data-emphasis','active');
  await expect(page.locator('[data-item=switch-processor]')).toHaveAttribute('data-emphasis','quiet');
  await expect(detail.getByRole('button',{name:/Send authorization → Juniper Pay/})).toHaveCount(2);
  await page.locator('[data-fold=authorize]').dispatchEvent('click');
  await page.locator('[data-fold=card-service]').dispatchEvent('click');
  await expect(page.locator('[data-item=retry-timeout]')).toHaveCount(0);
  await detail.getByRole('button',{name:/Juniper Pay → Wait for retry/}).click();
  await expect(page.locator('[data-fold=card-service]')).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('[data-fold=authorize]')).toHaveAttribute('aria-expanded','true');
  await expect(detail.getByRole('heading',{name:'first timeout'})).toBeVisible();
  await expect(detail.getByText('retry · schedules')).toBeVisible();
  await expect(detail.getByRole('button',{name:'From · Juniper Pay'})).toBeVisible();
  await expect(detail.getByRole('button',{name:'To · Wait for retry'})).toBeVisible();
  await expect(page.locator('[data-item=retry-timeout]')).toBeFocused();
});

test('showcase search finds a folded node by ID and frames its local context', async ({page,exampleUrl})=>{
  await page.goto(exampleUrl);
  await page.locator('[data-fold=delivery]').dispatchEvent('click');
  await page.getByRole('searchbox',{name:'Find a node'}).fill('backup-carrier');
  await page.locator('#detail').getByRole('button',{name:'Cloudpost',exact:true}).click();
  await expect(page.locator('[data-fold=delivery]')).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('#detail').getByRole('heading',{name:'Cloudpost'})).toBeVisible();
  await expect(page.locator('[data-item=backup-carrier]')).toBeInViewport({ratio:1});
  await expect(page.locator('#minimap')).toBeInViewport();
});
