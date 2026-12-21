import {runAgent} from '@future-agi/omega-core';

export async function consult(name,instructions,input,invoke){
  const evidence=Array.isArray(input)?input.join('\n'):JSON.stringify(input);
  const model={id:'tirion',supports:['text'],generate:async request=>{
    const prompt=request.messages.map(m=>typeof m.content==='string'?m.content:JSON.stringify(m.content)).join('\n');
    if(!prompt.includes(evidence))throw Error('Incomplete Omega handoff');
    console.log(name,'evidence characters',evidence.length);
    return {content:JSON.stringify(await invoke(prompt))};
  }};
  const result=await runAgent({name,instructions,model:model.id,maxTurns:1,tools:[]},evidence,{providers:[model]});
  if(!result.traceId)throw Error('Missing Omega trace');
  return {answer:JSON.parse(result.content),trace:result.traceId};
}
export async function challenge(online,repair,invoke){
  const input={added:repair.added,workflows:online.rows.map(r=>({index:r.index,requests:r.requests}))};
  const {answer,trace}=await consult('Witness','Choose a workflow to retest for each added file. Return only JSON with a tests array of objects with file and numeric index. Each workflow must have requested that file. Give exactly one test per file.',input,invoke);
  const tests=answer.tests;
  if(!Array.isArray(tests)||tests.length!==repair.added.length||!repair.added.every(file=>tests.some(t=>t.file===file&&Number.isInteger(t.index)&&online.rows[t.index]?.requests.includes(file))))throw Error('Witness proposed an unsupported control');
  return {tests:tests.map(({file,index})=>({file,index})),trace,confirmed:true};
}
