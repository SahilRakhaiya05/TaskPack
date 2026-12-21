import {read,save} from '../src/storage.mjs';
import {invoke} from '../src/repair.mjs';
import {consult} from '../src/agents.mjs';
import fs from 'node:fs';
const dir='evidence/'+process.argv[2];
const {task,options,misses}=read(dir+'/trace.json');
if(!options.length||options.length>100||options.some(x=>!/^\/[\w./-]+(?:\?v=[\w.-]+)?$/.test(x)))throw Error('Unsupported asset set');
const evidence=['Task: '+task,'Required online requests absent from Cache Storage:',...options.map((x,i)=>i+' '+x+(misses.includes(x)?' [offline error]':''))];
fs.mkdirSync('work',{recursive:true});
async function choose(name,prompt,input,validate){
  for(let i=0;i<2;i++){
    try{
      const reply=await consult(name,prompt,input,text=>invoke('work',text));
      if(validate(reply.answer))return reply;
    }catch{console.log(name,'request failed')}
  }
  throw Error(name+' returned no valid decision');
}
const repair=await choose('Repairer','Fix this broken offline page. Select the numbered assets needed for a complete styled app including transitive imports and styles. Return only a JSON object with key indices containing an array of integers. Use zero-based indices from the trace.',evidence,a=>Array.isArray(a.indices)&&a.indices.length>0&&a.indices.every(i=>Number.isInteger(i)&&options[i]));
const add=[...new Set(repair.answer.indices)].map(i=>options[i]);
const witness=await choose('Witness','Select one essential JavaScript file whose removal would break this task. Reply only with a JSON object with key index and one integer value from the numbered list.',[task,...add.map((x,i)=>i+' '+x)],a=>Number.isInteger(a.index)&&Boolean(add[a.index]));
save(dir+'/decision.json',{add,omit:add[witness.answer.index],repairTrace:repair.trace,witnessTrace:witness.trace});
console.log('Tirion and Omega selected',add.length,'assets and one control');
