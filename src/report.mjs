import fs from 'node:fs';
import path from 'node:path';
import { save,read } from './storage.mjs';

export function decide(state) {
  if(!state.online.rows.every(r=>r.pass))return 'Invalid baseline';
  if(!state.after.rows.every(r=>r.pass))return 'Blocked';
  if(state.after.cache.bytes>state.budget)return 'Over budget';
  if(state.sweep?.falsePass||state.sweep?.falseFail)return 'Inconclusive';
  if(!state.controls.length||!state.controls.every(x=>!x.pass))return 'Inconclusive';
  return state.repair.patch?'Review patch':'Verified';
}
export async function sonarStatus(){
  const key=process.env.SONAR_PROJECT_KEY;
  if(!key)return {status:'Unconfigured'};
  const url=new URL('https://sonarcloud.io/api/qualitygates/project_status');
  url.searchParams.set('projectKey',key);
  const headers=process.env.SONAR_TOKEN?{Authorization:'Bearer '+process.env.SONAR_TOKEN}:{};
  try {
    const response=await fetch(url,{headers,signal:AbortSignal.timeout(8000),redirect:'error'});
    if(!response.ok)throw Error();
    const {projectStatus}=await response.json();
    return {status:projectStatus.status,key,conditions:projectStatus.conditions?.length||0};
  } catch {return {status:'Unavailable',key}}
}
export async function report(dir){
  const state=read(path.join(dir,'state.json'));
  const gate=await sonarStatus();
  const decision=decide(state);
  const rows=state.after.rows.map((r,i)=>'| '+r.name.replaceAll('|','/')+' | '+(state.before.rows[i].pass?'Pass':'Fail')+' | '+(r.pass?'Pass':'Fail')+' |');
  const lines=['# TaskPack / '+state.app,'','**'+decision+'**','', 'Run '+state.id+' · '+state.started, '',
    '| Workflow | Original offline | Candidate offline |','| --- | --- | --- |',...rows,'',
    'Repair source — '+state.repair.author,
    'Added files — '+(state.repair.added.join(', ')||'None'),
    'Precache — '+state.before.cache.bytes+' to '+state.after.cache.bytes+' bytes, budget '+state.budget,
    'Negative controls — '+state.controls.filter(x=>!x.pass).length+' of '+state.controls.length+' failed as expected.',
    ...(state.sweep?.total?['Single-file sweep — '+state.sweep.probes+' selected / '+state.sweep.total+' exhaustive. False passes '+state.sweep.falsePass+', false failures '+state.sweep.falseFail+'.']:[]),
    'SonarQube Cloud (project snapshot only) — '+gate.status,
    'The candidate has not been merged or approved. Run the quality gate on the actual proposed commit.',
    '', '## Run history','',...state.events.map(e=>'- '+e.time+' '+e.message)];
  save(path.join(dir,'report.md'),lines.join('\n')+'\n');
  const patch=path.join(dir,'repair.patch');
  return {decision,gate,diff:fs.existsSync(patch)?fs.readFileSync(patch,'utf8'):''};
}
