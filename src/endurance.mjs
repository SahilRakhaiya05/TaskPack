import {chromium} from 'playwright';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {save,now} from './storage.mjs';
import {originServer,install,exercise,buildCache} from './browser.mjs';

// Keep one installation across repeated offline launches. Never bring the server back.
export async function endurance(config,dir,files,log){
  const profile=await mkdtemp(path.join(tmpdir(),'taskpack-'));
  const gate={cut:false};
  const server=originServer(config.site,dir,gate);
  const rounds=process.env.TASKPACK_SMOKE==='yes'?2:37;
  const interval=rounds===2?1000:300000;
  let ctx;
  const rows=[];
  try{
    await buildCache(config.site,files,dir);
    await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
    const baseURL='http://127.0.0.1:'+server.address().port;
    const launch=()=>chromium.launchPersistentContext(profile,{baseURL,offline:gate.cut,
      viewport:process.env.TASKPACK_VIEW==='compact'?{width:390,height:844}:{width:1280,height:800}});
    ctx=await launch();
    await install(ctx);
    await (await ctx.newCDPSession(ctx.pages()[0])).send('Network.clearBrowserCache');
    gate.cut=true;
    await ctx.setOffline(true);
    const start=Date.now();
    for(let round=0;round<rounds;round++){
      await delay(Math.max(0,start+round*interval-Date.now()));
      const restart=round%2===1;
      if(restart){
        await ctx.close();
        ctx=await launch();
      }
      for(let n=0;n<config.workflows.length;n++){
        const workflow=config.workflows[(n+round)%config.workflows.length];
        const page=await ctx.newPage();
        page.setDefaultTimeout(8000);
        const row={name:workflow.name,time:now(),round,restart,pass:false};
        try{
          const response=await page.goto(config.entry,{waitUntil:'domcontentloaded'});
          if(!response?.fromServiceWorker())throw Error('Expected the installed service worker to serve the offline entry');
          await exercise(page,workflow);
          row.pass=true;
        }finally{
          rows.push(row);
          save(path.join(dir,'observations.json'),rows);
          log(row);
          await page.close();
        }
      }
    }
    return {rows,elapsedMs:Date.now()-start,rounds};
  }finally{
    server.closeAllConnections();
    server.close();
    await ctx?.close();
    await rm(profile,{recursive:true,force:true,maxRetries:3});
  }
}
