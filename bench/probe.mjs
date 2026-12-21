import {chromium} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import {originServer,install,exercise} from '../src/browser.mjs';
import {read,save,assetPath} from '../src/storage.mjs';
import {createTwoFilesPatch} from 'diff';
const [id,phase]=process.argv.slice(2);
const app=read('bench/apps.json')[id];
const site=path.resolve('upstream',app.root);
const out=path.resolve('evidence',id);
fs.mkdirSync(out,{recursive:true});
const source=fs.readFileSync(path.join(site,'sw.js'),'utf8');
const file=name=>path.join(out,name);
const gate={cut:false};
const server=originServer(site,out,gate);
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const origin='http://taskpack.localhost:'+server.address().port;
const browser=await chromium.launch({args:['--host-resolver-rules=MAP taskpack.localhost 127.0.0.1, MAP * ~NOTFOUND','--no-proxy-server']});
async function probe(label,offline,omit){
  gate.cut=false;
  const ctx=await browser.newContext({baseURL:origin,viewport:app.viewport??{width:1440,height:900},locale:'en-US'});
  const requests=new Set(),misses=new Set();
  let cache=[];
  try{
    if(offline){
      await install(ctx);
      const admin=await ctx.newPage();
      await admin.goto('/__install');
      cache=await admin.evaluate(async victim=>{
        const found=[];
        for(const key of await caches.keys()){
          const c=await caches.open(key);
          for(const req of await c.keys()){
            const u=new URL(req.url);
            if(u.origin!==location.origin)continue;
            const item=u.pathname+u.search;
            found.push(item);
            if(item===victim)await c.delete(req);
          }
        }
        return found;
      },omit);
      if(omit&&!cache.includes(omit))throw Error('Missing control asset');
      await (await ctx.newCDPSession(admin)).send('Network.clearBrowserCache');
      await admin.close();
      gate.cut=true;
      await ctx.setOffline(true);
    }
    const page=await ctx.newPage();
    page.setDefaultTimeout(5500);
    const observe=(request,set)=>{
      const url=new URL(request.url());
      if(url.origin===origin&&['script','stylesheet','document','fetch','xhr'].includes(request.resourceType()))set.add(url.pathname+url.search);
    };
    page.on('response',r=>{if(r.ok())observe(r.request(),requests)});
    page.on('requestfailed',r=>observe(r,misses));
    const errors=[];
    page.on('pageerror',e=>errors.push(e.stack?.split('\n').slice(0,2).join(' ').slice(0,170)||e.name));
    let error=null;
    const response=await page.goto('/index.html',{waitUntil:'domcontentloaded',timeout:18000});
    if(offline&&!response?.fromServiceWorker())throw Error('Offline shell was not served by the native worker');
    try{
      await exercise(page,app);
      await page.locator(app.assert.selector).waitFor({state:'visible'});
      if(id==='sai'){
        await page.waitForFunction(()=>Math.abs(document.querySelector('#sidebar').getBoundingClientRect().left)<1);
        await page.locator('#sidebar-close-btn').click();
        await page.waitForFunction(()=>document.querySelector('#sidebar').getBoundingClientRect().right<1);
        await exercise(page,app);
        await page.waitForFunction(()=>Math.abs(document.querySelector('#sidebar').getBoundingClientRect().left)<1);
      }
    }catch(e){error=e.message.split('\n')[0].slice(0,90)}
    await page.screenshot({path:file(label+'.png'),animations:'disabled'});
    const result={label,pass:!error,error,errors,cache,requests:[...requests],misses:[...misses],omit};
    console.log(label,result.pass,error,errors,cache.length,requests.size,misses.size);
    save(file(label+'.json'),result);
    return result;
  }finally{await ctx.close()}
}
function rewrite(add){
  const anchor='const '+app.array+' = [';
  if(source.split(anchor).length!==2)throw Error('Unsupported precache declaration');
  for(const url of add){
    if(!/^\/[\w./-]+(?:\?v=[\w.-]+)?$/.test(url))throw Error('Unsupported URL');
    assetPath(site,url.split('?')[0]);
  }
  return source.replace(anchor,anchor+'\n'+add.map(url=>'  '+JSON.stringify('.'+url)+',').join('\n'));
}
try{
  save(file('sw.js'),source);
  if(phase==='baseline'||phase==='compare'){
    const online=await probe('online',false);
    const before=await probe('before',true);
    if(!online.pass||before.pass)throw Error('Historical regression not reproduced');
    const options=online.requests.filter(url=>!before.cache.includes(url)).sort((a,b)=>a.localeCompare(b));
    console.log('Uncached requests',options);
    save(file('trace.json'),{task:app.name,options,misses:before.misses});
    if(phase==='compare'){
      const observed=options.filter(url=>before.misses.includes(url));
      const stable=options.filter(url=>!/[?&]v=\d{13}$/.test(url));
      const names=new Set(before.cache.map(url=>url.split('?')[0]));
      const paths=stable.filter(url=>!names.has(url.split('?')[0]));
      const results=[];
      for(const [label,assets] of Object.entries({observed,paths,stable})){
        save(file('sw.js'),rewrite(assets));
        const row=await probe(label,true);
        results.push({label,assets,pass:row.pass,misses:row.misses});
      }
      save(file('comparison.json'),results);
      console.log(results.map(row=>[row.label,row.assets.length,row.pass]));
      if(!results.at(-1).pass)throw Error('Version-aware strategy failed');
      const witness=stable.find(url=>url.includes('.js?')||url.endsWith('.js'));
      if(!witness||(await probe('omitted',true,witness)).pass)throw Error('Missing counterexample');
    }
  }else{
    const {add,omit}=read(file('decision.json'));
    const original=read(file('trace.json'));
    if(!add.includes(omit)||!add.every(url=>original.options.includes(url)))throw Error('Unexpected asset');
    const candidate=rewrite(add);
    save(file('sw.js'),candidate);
    const name=path.posix.join(app.root,'sw.js');
    save(file('repair.patch'),createTwoFilesPatch('a/'+name,'b/'+name,source,candidate));
    const after=await probe('after',true);
    if(!after.pass||!add.every(url=>after.cache.includes(url)))throw Error('Candidate did not restore offline behavior');
    const control=await probe('control',true,omit);
    if(control.pass)throw Error('Omission did not break the workflow');
    console.log('Verified native worker repair and counterexample');
  }
}finally{await browser.close();server.closeAllConnections();server.close()}
