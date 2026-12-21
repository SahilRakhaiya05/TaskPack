import {mkdirSync,writeFileSync} from 'node:fs';
import {invoke} from '../src/repair.mjs';
mkdirSync('draft',{recursive:true});
const task='Write a pure JavaScript ES module for TaskPack. Return just a JSON object with a single string property source containing the complete source code. Export function summarizeOffline(rows) where rows is an array of objects with name (workflow string), round (nonnegative integer), restart (boolean), pass (boolean). Return an object with exactly checks (number of rows), failures (number of failed rows), restarts (count of DISTINCT rounds with restart true), failedTasks (unique names of failed workflows in order of first failure). No imports or external dependencies. Do not mutate input. Include no markdown.';
const answer=await invoke('draft',task,'build');
if(typeof answer.source!=='string'||answer.source.length>4000)throw Error('Unexpected source response');
if(/gsk_|token|api.key|process\.|import\s|require\(/i.test(answer.source))throw Error('Unexpected dependency');
writeFileSync('draft/summary.mjs',answer.source+'\n');
console.log('Tirion wrote a draft for human review. No generated code was executed.');
