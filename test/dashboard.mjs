import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync("output",{recursive:true});
const browser=await chromium.launch();
try{
  for(const width of [1440,390]){
    const page=await browser.newPage({viewport:{width,height:900}});
    page.setDefaultTimeout(7000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto('http://127.0.0.1:4318');
    await page.locator('.hero').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:'output/home-'+width+'.png'});
    await page.locator('nav a[href="#lab"]').click();
    await page.getByRole('button',{name:'Connect an app'}).waitFor();
    await page.screenshot({path:'output/lab-'+width+'.png'});
    if(fs.existsSync('web/proof/results.json')){
      for(const toggle of await page.locator('.choice').all()){
        await toggle.click();
        for(const n of [0,1,2,3]){
          await page.locator('.probe').nth(n).click();
          await page.locator('.frame img').evaluate(img=>img.decode());
          assert.equal(await page.locator('.caption .pill').innerText(),n%2?'Failed':'Passed');
        }
      }
      await page.locator('.frame button').click();
      await page.locator('dialog img').waitFor();
      await page.keyboard.press('Escape');
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.locator('[data-act=setup]').click();
    for(const [name,value] of Object.entries({project:'Reading',task:'Open list',selector:'#open',result:'#list',expected:'Saved'}))await page.locator('[name='+name+']').fill(value);
    for(const file of ['taskpack.json','precache.json']){
      const dl=page.waitForEvent('download');
      await page.locator('button[value="'+file+'"]').click();
      const result=await dl;
      assert.equal(result.suggestedFilename(),file);
      const data=JSON.parse(fs.readFileSync(await result.path(),'utf8'));
      if(data.files)assert.deepEqual(data.files,['/index.html']);
      else assert.equal(data.workflows[0].actions[0].click,'#open');
    }
    assert.deepEqual(errors,[]);
    console.log('Dashboard passed at',width);
    await page.close();
  }
}finally{await browser.close()}
