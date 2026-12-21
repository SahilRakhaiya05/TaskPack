import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {applyPatch} from 'diff';
import {loadConfig,assetPath} from '../src/storage.mjs';
import {propose,validateCandidate,repair} from '../src/repair.mjs';
import {compare} from '../src/selection.mjs';
import {decide} from '../src/report.mjs';
const config=loadConfig();
const flow=(pass,requests=[])=>({pass,index:0,requests});
const online={rows:[flow(true,['/index.html','/data/checklist.json'])]};
const offline={rows:[flow(false)]};
test('detects an unlisted public file only for a failing task',()=>{
  assert.deepEqual(propose(config,online,offline),[{file:'/data/checklist.json',index:0}]);
  assert.deepEqual(propose(config,online,online),[]);
});
test('invalid control is never diagnosed as missing cache',()=>assert.throws(()=>propose(config,offline,offline)));
test('candidate cannot remove, duplicate or invent paths',()=>{
  for(const paths of [[],['b'],['a','a'],['a','c'],['a']])assert.throws(()=>validateCandidate(['a'],paths,['b']));
  assert.deepEqual(validateCandidate(['a'],['b','a'],['b']),['a','b']);
});
test('rejects paths outside the public build',()=>{
  assert.throws(()=>assetPath(config.site,'/../taskpack.json'));
  assert.throws(()=>assetPath(config.site,'https://outside.invalid/'));
});
test('patch replays without changing the source file',async()=>{
  const dir=mkdtempSync(path.join(os.tmpdir(),'taskpack-'));
  try{
    const original=readFileSync(config.manifestPath,'utf8');
    const fixed=await repair(config,dir,'rules',online,offline);
    assert.equal(fixed.author,'Manifest rule');
    assert.equal(applyPatch(original,readFileSync(path.join(dir,'repair.patch'),'utf8')),readFileSync(path.join(dir,'candidate.json'),'utf8'));
    assert.equal(readFileSync(config.manifestPath,'utf8'),original);
    assert.equal((await repair(config,dir,'audit',online,offline)).patch,false);
  }finally{rmSync(dir,{recursive:true,force:true})}
});
test('a shared startup failure is reusable but a task failure is isolated',async()=>{
  const rows=[{index:0,requests:['boot','one']},{index:1,requests:['boot','two']}];
  let frozen=false;
  const out=await compare(['boot','one','two'],rows,async(file,i,arm)=>{
    if(arm==='exhaustive')assert(frozen);
    return {pass:file!=='boot'&&file!==['one','two'][i],startup:file==='boot'};
  },()=>{frozen=true});
  assert.equal(out.probes,3);assert.equal(out.total,6);assert.equal(out.falsePass+out.falseFail,0);
});
test('exhaustive comparison flags a missing trace',async()=>{
  const out=await compare(['x'],[{index:0,requests:[]}],async()=>({pass:false}),()=>{});
  assert.equal(out.falsePass,1);
});
test('review rejects budget, controls, disagreement and functional failures',()=>{
  const state={online,after:{...online,cache:{bytes:9}},budget:10,repair:{patch:true},controls:[flow(false)]};
  assert.equal(decide(state),'Review patch');
  assert.equal(decide({...state,controls:[flow(true)]}),'Inconclusive');
  assert.equal(decide({...state,budget:8}),'Over budget');
  assert.equal(decide({...state,after:offline}),'Blocked');
  assert.equal(decide({...state,sweep:{falsePass:1}}),'Inconclusive');
});
