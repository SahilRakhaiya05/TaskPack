import {read,save} from '../src/storage.mjs';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [folder,run,revision,only,comparison,compareRun,agentRun=run]=process.argv.slice(2);
assert(/^\d+$/.test(run)&&/^[a-f0-9]{40}$/.test(revision));
const destFile='web/proof/results.json';
const rows=fs.existsSync(destFile)?read(destFile).filter(item=>item.id!==only):[];
for(const [id,config] of Object.entries(read('bench/apps.json'))){
  if(id!==only)continue;
  const result=path.join(folder,'verified-'+id,id);
  const baseline=fs.existsSync(path.join(result,'before.png'))?result:path.join(folder,'baseline-'+id,id);
  const decision=read(path.join(result,'decision.json'));
  const states=['online','before','after','control'].map((stage,i)=>{
    const dir=i<2?baseline:result;
    const row=read(path.join(dir,stage+'.json'));
    assert.equal(row.pass,i%2===0);
    assert.equal(row.label,stage);
    return row;
  });
  assert.equal(decision.omit,states[3].omit);
  assert(decision.add.every(url=>states[2].cache.includes(url)));
  const dest='web/proof/'+id;
  const strategies=read(path.join(comparison,'comparison-'+id,id,'comparison.json')).map(x=>({label:x.label,pass:x.pass,files:x.assets.length,misses:x.misses.length}));
  fs.mkdirSync(dest,{recursive:true});
  for(const [i,row] of states.entries())fs.copyFileSync(path.join(i<2?baseline:result,row.label+'.png'),dest+'/'+row.label+'.png');
  rows.push({id,repo:config.repo,task:config.name,revision:config.revision,run,commit:revision,strategies,compareRun,agentRun,
    ...decision,stages:states.map(row=>({label:row.label,pass:row.pass})),
    misses:states[1].misses,remaining:states[2].misses});
}
assert(rows.some(r=>r.id===only));
save(destFile,rows.sort((a,b)=>a.id.localeCompare(b.id)));
