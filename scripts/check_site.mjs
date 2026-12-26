// Smoke-test either the production preview or the published GitHub Pages URL.
// Usage: node scripts/check_site.mjs https://gatonivan.github.io/dqm-monster-atlas/
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const base = process.argv[2] || 'http://127.0.0.1:5188/dqm-monster-atlas/';
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  const page = await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  await page.goto(base);
  await page.waitForSelector('.monster-card');
  assert.equal(await page.locator('.monster-card').count(),30);
  const search=page.getByRole('combobox',{name:'Search all monsters'});
  await search.fill('#003');
  await page.getByRole('option',{name:/Shell Slime/}).click();
  assert.match(await page.locator('.detail-title h1').innerText(),/Shell Slime/);
  await page.reload();
  await page.waitForSelector('.tree-canvas');
  await page.goto(base+'#slime');
  await page.getByRole('tab',{name:/Scouting & maps/}).click();
  await page.locator('.location-card').first().scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>{
    const img=document.querySelector('.location-card img');
    return img?.complete && img.naturalWidth>0;
  });
  const image=await page.locator('.location-card img').first().getAttribute('src');
  assert.ok(image.startsWith('/dqm-monster-atlas/assets/'),image);
  const license=await page.request.get(new URL('licenses/MetalKid-MIT.txt',base).href);
  assert.equal(license.status(),200);
  assert.match(await license.text(),/MIT License/);
  const favicon=await page.locator('link[rel=icon]').getAttribute('href');
  assert.equal((await page.request.get(new URL(favicon,base).href)).status(),200);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log('PASS: '+base+' — mobile catalogue, global search, deep links, synthesis tree, scouting map, favicon and license.');
} finally {await browser.close();}
