import {read,save} from '../src/storage.mjs';
import {invoke} from '../src/repair.mjs';
import {consult} from '../src/agents.mjs';
import fs from 'node:fs';
const dir='evidence/'+process.argv[2];
const {task,options,misses}=read(dir+'/trace.json');
if(!options.length||options.length>100||options.some(x=>!/^\/[\w./-]+(?:\?v=[\w.-]+)?$/.test(x)))throw Error('Unsupported asset set');
const evidence=['Task: '+task,'Required online requests absent from Cache Storage:',...options.map((x,i)=>i+' '+x+(misses.includes(x)?' [offline error]':''))];
fs.mkdirSync('work',{recursive:true});
async function witness(prompt){
  const schema={type:'object',properties:{index:{type:'integer',enum:add.map((_,i)=>i)}},required:['index'],additionalProperties:false};
  const res=await fetch('https://api.groq.com/openai/v1/chat/completions',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(50000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+process.env.GROQ_API_KEY},
    body:JSON.stringify({model:'openai/gpt-oss-20b',reasoning_effort:'low',messages:[{role:'user',content:prompt}],
      response_format:{type:'json_schema',json_schema:{name:'witness',strict:true,schema}}})
  });
  if(!res.ok)throw Error('Groq status '+res.status);
  return JSON.parse((await res.json()).choices[0].message.content);
}
async function choose(name,prompt,input,validate,provider){
  for(let i=0;i<2;i++){
    try{
      const reply=await consult(name,prompt,input,provider);
      if(validate(reply.answer))return reply;
    }catch(e){console.log(name,/^(Groq status \d+|Tirion failed \([\w ]+\)\. No fallback was applied\.)$/.test(e.message)?e.message:'request failed')}
    if(!i)await new Promise(resolve=>setTimeout(resolve,30000));
  }
  throw Error(name+' returned no valid decision');
}
const repair=await choose('Repairer','Fix this broken offline page. Select the numbered assets needed for a complete styled app including transitive imports and styles. Keep distinct query versions. Ignore volatile update checks. Return only a JSON object with key indices containing an array of integers. Use zero-based indices from the trace.',evidence,a=>Array.isArray(a.indices)&&a.indices.length>0&&a.indices.every(i=>Number.isInteger(i)&&options[i]),text=>invoke('work',text));
const add=[...new Set(repair.answer.indices)].map(i=>options[i]);
save(dir+'/repairer.json',{add,repairTrace:repair.trace});
const choice=await choose('Witness','Select one essential JavaScript file whose removal would break this task. Reply only with a JSON object with key index and one integer value from the numbered list.',[task,...add.map((x,i)=>i+' '+x)],a=>Number.isInteger(a.index)&&Boolean(add[a.index]),witness);
save(dir+'/decision.json',{add,omit:add[choice.answer.index],repairTrace:repair.trace,witnessTrace:choice.trace});
console.log('Tirion and Omega selected',add.length,'assets and one control');
