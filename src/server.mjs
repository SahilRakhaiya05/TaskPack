import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {loadConfig,runList,runId,runs,inside,startRun,update,exists} from './storage.mjs';
import {hasTirion} from './repair.mjs';
import {launch} from './process.mjs';
const port=Number(process.env.PORT||4317);
const base='http://127.0.0.1:'+port;
const assets={
  '/lab.css':'web/lab.css','/lab.js':'web/lab.js',
  '/':'web/index.html','/style.css':'web/style.css','/ui.js':'web/ui.js','/mark.svg':'web/mark.svg',
  '/icons.js':'node_modules/lucide/dist/umd/lucide.min.js',
  '/sans.woff2':'node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
  '/mono.woff2':'node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2'
};
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.md':'text/markdown; charset=utf-8','.json':'application/json','.patch':'text/plain; charset=utf-8'};
function sendFile(res,file){
  if(!exists(file))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'text/plain'});
  fs.createReadStream(file).pipe(res);
}
const reply=(res,value,code=200)=>res.writeHead(code,{'Content-Type':'application/json'}).end(JSON.stringify(value));
let busy=null,child=null,connected=false;
async function refresh(){connected=await hasTirion()}
void refresh();
function processAlive(pid){try{process.kill(pid,0);return true}catch{return false}}
for(const state of runList()){
  if(['queued','running'].includes(state.status)&&!processAlive(state.pid))update(inside(runs,state.id),{status:'interrupted'},'Previous worker ended. Resume is available.');
}
function begin(dir){
  busy=path.basename(dir);
  launch(dir,worker=>{child=worker})
    .catch(e=>update(dir,{status:'failed',error:e.message},'Worker launch failed'))
    .finally(()=>{busy=null;child=null});
}
const server=http.createServer(async(req,res)=>{
  try{
    if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))return res.writeHead(403).end();
    const url=new URL(req.url,base);
    const route=url.pathname;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    if(req.method==='GET'){
      if(Object.hasOwn(assets,route))return sendFile(res,assets[route]);
      if(/^\/proof\/(hush|sai)\/(online|before|after|control)\.png$/.test(route))return sendFile(res,'web'+route);
      const evidence=route.match(/^\/runs\/(\d{14}-[a-f0-9]{6})\/(report\.md|state\.json|repair\.patch|candidate\.json|(?:online|before|after|control\d+)-\d+\.png)$/);
      if(evidence)return sendFile(res,path.join(runs,evidence[1],evidence[2]));
      if(route==='/api/state'){
        const config=loadConfig();
        const list=runList();
        const selected=list.find(x=>x.id===url.searchParams.get('id'))||list.find(x=>x.id===busy)||list[0];
        const proofs=exists('web/proof/results.json')?JSON.parse(fs.readFileSync('web/proof/results.json','utf8')):[];
        return reply(res,{proofs,name:config.name,site:config.site,manifest:config.manifest,budget:config.budget,workflows:config.workflows.map(x=>x.name),busy,connected,gateConfigured:!!process.env.SONAR_PROJECT_KEY,selected,
          history:list.map(({id,status,started,review,mode,attempts})=>({id,status,started,decision:review?.decision,mode,attempts}))});
      }
    }
    if(req.method==='POST'){
      if(req.headers.origin!=='http://'+req.headers.host || req.headers['x-taskpack']!=='dashboard')return res.writeHead(403).end();
      if(route==='/api/refresh'){await refresh();return reply(res,{connected})}
      if(route==='/api/stop'&&child&&busy===url.searchParams.get('id')){
        child.kill('SIGKILL');
        return reply(res,{ok:true});
      }
      if(busy||runList().some(r=>r.status==='running'&&processAlive(r.pid)))return reply(res,{error:'A workflow is already running.'},409);
      if(route==='/api/start'){
        const mode=url.searchParams.get('mode');
        if(mode==='tirion'&&!connected)return reply(res,{error:'Connect Tirion before running this mode.'},409);
        const id=runId();
        begin(startRun(id,mode,url.searchParams.get('drill')==='1',url.searchParams.get('sweep')==='1'));
        return reply(res,{id});
      }
      if(route==='/api/resume'){
        const previous=runList().find(x=>x.id===url.searchParams.get('id'));
        if(!previous||!['failed','interrupted'].includes(previous.status))return reply(res,{error:'No interrupted run found.'},409);
        begin(inside(runs,previous.id));
        return reply(res,{id:previous.id});
      }
    }
    res.writeHead(404).end();
  }catch(e){reply(res,{error:e.message},400)}
});
server.listen(port,'127.0.0.1',()=>console.log('TaskPack listening on '+base));
