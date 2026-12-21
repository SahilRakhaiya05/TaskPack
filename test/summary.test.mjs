import assert from 'node:assert/strict';
import test from 'node:test';
import {summarizeOffline} from '../src/summary.mjs';

test('distinct cold launches and first failure order',()=>{
  const rows=Object.freeze(['brief','parts','brief','stock'].map((name,i)=>Object.freeze({name,round:i<3?1:2,pass:i===3,restart:true})));
  assert.deepEqual(summarizeOffline(rows),{checks:4,failures:3,restarts:2,failedTasks:['brief','parts']});
  assert.deepEqual(summarizeOffline([]),{checks:0,failures:0,restarts:0,failedTasks:[]});
});
