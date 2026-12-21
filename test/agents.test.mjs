import test from 'node:test';
import assert from 'node:assert/strict';
import {challenge} from '../src/agents.mjs';
test('Omega routes evidence and rejects unsupported witness tests',async()=>{
  const online={rows:[{index:0,requests:['/check']}]};
  const candidate={added:['/check']};
  const result=await challenge(online,candidate,async prompt=>{
    assert.match(prompt,/Choose a workflow/);
    assert.match(prompt,/"index":0/);
    return {tests:[{file:'/check',index:0}]};
  });
  assert(result.trace);
  await assert.rejects(challenge(online,candidate,async()=>({tests:[{file:'/check',index:1}]})),/unsupported/);
});
