import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

export const root = process.cwd();
export const runs = path.join(root, 'runs');
export const exists = fs.existsSync;
export const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
export const now = () => new Date().toISOString();
export const runId = () => now().replace(/[-:.TZ]/g, '').slice(0,14) + '-' + randomUUID().slice(0,6);
export function save(file, value) {
  fs.mkdirSync(path.dirname(file), {recursive:true});
  const tmp = file + '.' + randomUUID() + '.tmp';
  fs.writeFileSync(tmp, typeof value === 'string' ? value : JSON.stringify(value,null,2)+'\n', {flush:true});
  fs.renameSync(tmp,file);
}
export function inside(base, relative) {
  const absolute = path.resolve(base,relative);
  if (!absolute.startsWith(base+path.sep)) throw Error('Expected a path within the project.');
  return absolute;
}
export function assetPath(site, url){
  if (!/^\/[\w./-]+$/.test(url) || url.split('/').includes('..') || url.includes('//')) throw Error('Invalid asset path: '+url);
  const file = inside(site,url.slice(1));
  if (!fs.realpathSync(file).startsWith(fs.realpathSync(site)+path.sep) || !fs.statSync(file).isFile()) throw Error('Not a site file: '+url);
  return file;
}
export function loadConfig(){
  const config = read('taskpack.json');
  const site = inside(root,config.site);
  const manifestPath = inside(root,config.manifest);
  const manifest = read(manifestPath);
  if (!Array.isArray(config.workflows) || !config.workflows.length || !Number.isSafeInteger(config.budget) || config.budget<=0) throw Error('Configure workflows and a positive byte budget.');
  for(const w of config.workflows){
    if(!w.name || !Array.isArray(w.actions) || !w.assert?.selector || !w.assert?.text) throw Error('Every workflow needs steps and an expected result.');
  }
  if(!Array.isArray(manifest.files) || new Set(manifest.files).size!==manifest.files.length) throw Error('Expected a unique list of files.');
  for(const p of [...manifest.files,config.entry])assetPath(site,p);
  return {...config,site,manifestPath,files:manifest.files};
}
export function fingerprint(config){
  const hash = createHash('sha256').update(JSON.stringify(config));
  const files = fs.readdirSync(config.site,{recursive:true}).sort();
  for (const name of files){
    const file = path.join(config.site,name);
    if(fs.lstatSync(file).isSymbolicLink())throw Error('Symlinks are not supported.');
    if(fs.statSync(file).isFile())hash.update(name).update(fs.readFileSync(file));
  }
  for(const name of fs.readdirSync('src').sort().filter(x=>['storage.mjs','browser.mjs','selection.mjs','repair.mjs','report.mjs','worker.mjs','endurance.mjs','agents.mjs'].includes(x)))hash.update(fs.readFileSync(path.join('src',name)));
  return hash.digest('hex');
}
export function startRun(id,mode,drill=false,sweep=false){
  const config=loadConfig();
  if(!['rules','tirion','audit'].includes(mode))throw Error('Unknown repair mode');
  const dir=inside(runs,id);
  fs.mkdirSync(runs,{recursive:true});
  fs.mkdirSync(dir);
  const state={id,mode,drill,enduranceRequested:process.env.TASKPACK_ENDURANCE==='yes',sweepRequested:sweep,app:config.name,budget:config.budget,started:now(),status:'queued',fingerprint:fingerprint(config),workflows:config.workflows.map(w=>w.name),events:[],completed:[],attempts:0};
  save(path.join(dir,'state.json'),state);
  return dir;
}
export function update(dir,changes,message){
  const file=path.join(dir,'state.json');
  const state={...read(file),...changes,updated:now()};
  if(message)state.events.push({time:state.updated,message});
  save(file,state);
  return state;
}
export function runList(){
  if(!exists(runs))return [];
  return fs.readdirSync(runs).filter(id=>/^\d{14}-[a-f0-9]{6}$/.test(id)).sort().reverse().flatMap(id=>{
    try{return [read(path.join(runs,id,'state.json'))]}catch{return []}
  });
}
