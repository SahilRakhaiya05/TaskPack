import {runAgent} from '@future-agi/omega-core';

export async function consult(name,instructions,input,invoke){
  const model={id:'tirion',supports:['text'],generate:async request=>({content:JSON.stringify(await invoke(request.messages.map(m=>m.content).join('\n')))})};
  const result=await runAgent({name,instructions,model:model.id,maxTurns:1,tools:[]},JSON.stringify(input),{providers:[model]});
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
