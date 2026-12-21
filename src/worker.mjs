import fs from 'node:fs';
import path from 'node:path';
import {exists,read,save,now,loadConfig,fingerprint,update} from './storage.mjs';
import {repair} from './repair.mjs';
import {report} from './report.mjs';

const dir=path.resolve(process.argv[2]);
const file=name=>path.join(dir,name);
const state=()=>read(file('state.json'));
function record(changes,message){
  update(dir,changes,message);
  console.log(now(),message);
}
async function work(){
  const c=loadConfig();
  const initial=state();
  if(initial.fingerprint!==fingerprint(c))throw Error('Project changed. Start a new check to avoid using stale evidence.');
  const resume=exists(file('checkpoint.json'));
  record({status:'running',attempts:initial.attempts+1,pid:process.pid,error:null},resume?'Restoring the Omega checkpoint':'Starting the Omega workflow');
  const [{AgentWorkflowRunner,createOmega,defineWorkflow,tool,toolStep,inputStep,outputStep,FileOmegaDurableTaskJournalStore},{matrix}]=await Promise.all([import('@future-agi/omega-core'),import('./browser.mjs')]);
  const tools=[],steps=[inputStep()];
  function ensureFresh(){
    if(fingerprint(loadConfig())!==initial.fingerprint){
      const message='Project files changed during verification. Start a new check.';
      record({error:message},message);
      throw Error(message);
    }
  }
  const seen=state();
  const snapshot=phase=>read(file(phase+'.json'));
  const add=(name,label,fn)=>{
    const t=tool({name,description:label,inputSchema:{},execute:async()=>{
      if(exists(file(name+'.json'))){
        record({[name]:snapshot(name)},'Restored completed '+name+' result');
        return {stored:name};
      }
      ensureFresh();
      record({phase:name,progress:[]},label);
      const log=row=>{
        const progress=state().progress;
        record({progress:[...progress,row]},row.name+' · '+(row.pass?'passed':name==='controls'||name==='sweep'?'omission detected':'failed'));
      };
      let result;
      try{result=await fn(log)}
      catch(e){record({error:e.message},e.message);throw e}
      ensureFresh();
      save(file(name+'.json'),result);
      record({[name]:result,completed:[...new Set([...state().completed,name])]},label+' · complete');
      return {stored:name};
    }});
    tools.push(t);
    steps.push(toolStep(name,t,{arguments:{}}));
  };
  add('online','Record online workflows',log=>matrix(c,dir,'online',c.files,log));
  add('before','Test with the server disconnected',log=>{
    if(!snapshot('online').rows.every(r=>r.pass))throw Error('Online baseline failed. Check your workflow selectors.');
    return matrix(c,dir,'before',c.files,log);
  });
  add('repair',initial.mode==='tirion'?'Ask Tirion for a manifest patch':initial.mode==='audit'?'Inspect cache coverage':'Prepare a manifest patch',
    ()=>repair(c,dir,initial.mode,snapshot('online'),snapshot('before')));
  if(initial.mode==='tirion')add('challenge','Witness chooses omission tests',async()=>{
    const candidate=snapshot('repair');
    if(!candidate.patch)return {tests:[],confirmed:false};
    const {challenge}=await import('./agents.mjs');
    const {invoke}=await import('./repair.mjs');
    return challenge(snapshot('online'),candidate,prompt=>invoke(dir,prompt));
  });
  add('after','Retest a clean installation',log=>matrix(c,dir,'after',snapshot('repair').files,log));
  add('controls','Remove required files to challenge the tests',async log=>{
    const {files,targets:defaults}=snapshot('repair');
    const targets=initial.mode==='tirion'?snapshot('challenge').tests:defaults;
    if(!files.includes(c.entry)||!snapshot('after').rows.every(x=>x.pass))return [];
    const rows=[];
    for(const [i,t] of [{index:0,file:c.entry},...targets].entries()){
      const check=await matrix(c,dir,'control'+i,files,log,{index:t.index,omit:t.file});
      rows.push(...check.rows);
    }
    return rows;
  });
  if(initial.sweepRequested)add('sweep','Compare selection against all file removals',async log=>{
    const baseline=snapshot('after').rows;
    if(!baseline.every(r=>r.pass))return {skipped:true};
    return matrix(c,dir,'sweep',snapshot('repair').files,log,null,baseline);
  });
  if(initial.enduranceRequested)add('endurance','Retest the same offline installation over time',async log=>{
    if(!snapshot('after').rows.every(row=>row.pass))throw Error('Cannot start endurance with a broken installation');
    const {endurance}=await import('./endurance.mjs');
    return endurance(c,dir,snapshot('repair').files,log);
  });
  add('review','Write the review report',()=>report(dir));
  steps.push(outputStep('final',{inputFrom:'nodes.review.content'}));
  const workflow=defineWorkflow({name:'TaskPack',steps}).workflow;
  const runner=new AgentWorkflowRunner({
    runtime:createOmega({tools}).runtime,agents:[],
    journal:{store:new FileOmegaDurableTaskJournalStore(file('journal.json')),runId:initial.id},
    onEvent:async event=>{
      if(event.kind!=='workflow.checkpointed')return;
      const cp=event.checkpoint;
      if(cp.phase!=='after_superstep')return;
      save(file('checkpoint.json'),cp);
      if(seen.drill && cp.completedNodeIds.includes('before')&&!exists(file('drilled'))){
        save(file('drilled'),now());
        record({status:'interrupted'},'Crash drill · terminating worker after the offline test');
        process.kill(process.pid,'SIGKILL');
      }
    }
  });
  const result=resume?await runner.resume(workflow,{input:{}},{checkpoint:read(file('checkpoint.json'))}):await runner.run(workflow,{input:{}});
  if(!state().review || result.error)throw Error(state().error||'Omega did not complete the review. See the last completed stage.');
  record({status:'done',phase:null,finished:now()},'Review ready · '+state().review.decision);
}
work().catch(error=>{
  record({status:'failed',error:error.message},error.message);
  process.exitCode=1;
});
