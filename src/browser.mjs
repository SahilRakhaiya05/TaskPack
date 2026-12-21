import {compare} from './selection.mjs';
import {save} from './storage.mjs';
import { chromium } from 'playwright';
import { generateSW } from 'workbox-build';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { assetPath } from './storage.mjs';

const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.pdf':'application/pdf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
export async function buildCache(site,files,dir){
  files.forEach(url=>assetPath(site,url));
  const {count,size,warnings}=await generateSW({
    globDirectory:site,globPatterns:files.map(x=>x.slice(1)),swDest:path.join(dir,'sw.js'),
    sourcemap:false,inlineWorkboxRuntime:true,skipWaiting:true,clientsClaim:true,maximumFileSizeToCacheInBytes:16*1024**2
  });
  if(count!==files.length || warnings.length)throw Error('Manifest mismatch: '+warnings.join(' '));
  return {count,bytes:size};
}
function originServer(site,dir,gate){
  return http.createServer((req,res)=>{
    if(gate.cut){req.socket.destroy();return}
    const pathname=new URL(req.url,'http://localhost').pathname;
    const url=pathname==='/'?'/index.html':pathname;
    if(url==='/__install')return res.writeHead(200,{'Content-Type':'text/html'}).end('<title>Installing</title>');
    try{
      const file=url==='/sw.js'?path.join(dir,'sw.js'):assetPath(site,url);
      res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
      res.end(fs.readFileSync(file));
    }catch{res.writeHead(404).end()}
  });
}
async function install(ctx,omit){
  const page=await ctx.newPage();
  page.setDefaultTimeout(15000);
  await page.goto('/__install');
  await page.evaluate(async victim=>{
    await navigator.serviceWorker.register('/sw.js');
    await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Worker not ready')),12000))]);
    if(!victim)return;
    for(const key of await caches.keys()){
      const cache=await caches.open(key);
      for(const request of await cache.keys()){
        if(new URL(request.url).pathname===victim && await cache.delete(request))return;
      }
    }
    throw Error('Control file absent: '+victim);
  },omit);
  await page.close();
}
async function exercise(page,workflow){
  for(const action of workflow.actions){
    if(action.click)await page.locator(action.click).click();
    else if(action.fill)await page.locator(action.fill).fill(action.value);
    else if(action.press)await page.keyboard.press(action.press);
    else throw Error('Unsupported action');
  }
  await page.waitForFunction(({selector,text})=>document.querySelector(selector)?.innerText.includes(text),workflow.assert);
}
async function probe(browser,origin,gate,config,dir,index,phase,omit){
  gate.cut=false;
  const ctx=await browser.newContext({baseURL:origin,viewport:{width:1060,height:670},locale:'en-US'});
  try{
    const offline=phase!=='online';
    if(offline)await install(ctx,omit);
    const page=await ctx.newPage();
    page.setDefaultTimeout(3000);
    const hits=new Set(),misses=new Set();
    page.on('requestfailed',r=>{if(r.url().startsWith(origin))misses.add(new URL(r.url()).pathname)});
    page.on('response',r=>{
      if(!r.url().startsWith(origin))return;
      const url=new URL(r.url()).pathname;
      if(r.ok())hits.add(url);
      else if(r.status()>=400)misses.add(url);
    });
    if(offline){
      await (await ctx.newCDPSession(page)).send('Network.clearBrowserCache');
      gate.cut=true;
      await ctx.setOffline(true);
    }
    const workflow=config.workflows[index];
    const start=Date.now();
    let error=null;
    let startup=true;
    try{
      await page.goto(config.entry,{waitUntil:'domcontentloaded'});
      if(config.ready)await page.locator(config.ready).waitFor({state:'attached'});
      startup=false;
      await exercise(page,workflow);
    }
    catch(e){error=e.message.split('\n')[0].slice(0,200)}
    const img=phase+'-'+index+'.png';
    if(!['selection','exhaustive'].includes(phase))await page.screenshot({path:path.join(dir,img),timeout:3500});
    return {startup,index,name:workflow.name,pass:!error,error,ms:Date.now()-start,requests:[...hits],misses:[...misses],img,omit:omit||null};
  }finally{await ctx.close()}
}
export async function matrix(config,dir,phase,files,onRow,control=null,baseline=null){
  const cache=phase==='online'?null:await buildCache(config.site,files,dir);
  const gate={cut:false};
  const server=originServer(config.site,dir,gate);
  await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try{

    const channel=process.env.TASKPACK_BROWSER || undefined;
    browser=await chromium.launch({channel,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
    if(phase==='sweep'){
      const measure=async (file,index,arm)=>{
        const target=path.join(dir,arm+'-'+files.indexOf(file)+'-'+index+'.json');
        if(fs.existsSync(target))return JSON.parse(fs.readFileSync(target,'utf8'));
        const r=await probe(browser,origin,gate,config,dir,index,arm,file);
        save(target,r);
        onRow({...r,name:arm+' · '+file+' · '+r.name});
        return r;
      };
      return await compare(files,baseline,measure,plan=>save(path.join(dir,'predictions.json'),plan));
    }
    const rows=[];
    for(let i=0;i<config.workflows.length;i++){
      if(control&&control.index!==i)continue;
      const row=await probe(browser,origin,gate,config,dir,i,phase,control?.omit);
      rows.push(row);
      onRow(row);
    }
    return {rows,cache,browser:browser.version()};
  }finally{await browser?.close();server.closeAllConnections();server.close()}
}
 
export {originServer,install,exercise};
