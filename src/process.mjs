import path from 'node:path';
import {spawn} from 'node:child_process';
import {read,update,exists} from './storage.mjs';

export async function launch(dir,track=()=>{}){
  const state=()=>read(path.join(dir,'state.json'));
  const drill=state().drill&&!exists(path.join(dir,'drilled'));
  const worker=spawn(process.execPath,['src/worker.mjs',dir],{stdio:'inherit',windowsHide:true});
  track(worker);
  const code=await new Promise((resolve,reject)=>{
    worker.once('error',reject);
    worker.once('close',resolve);
  });
  track(null);
  const last=state();
  if(last.status==='done'&&code===0)return last;
  if(drill&&last.status==='interrupted'&&exists(path.join(dir,'drilled'))){
    update(dir,{},'Supervisor detected the crash · starting a new process');
    return launch(dir,track);
  }
  if(last.status==='failed')return last;
  return update(dir,{status:'interrupted'},'Worker stopped. Resume from the last checkpoint.');
}
