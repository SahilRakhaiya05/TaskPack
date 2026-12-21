import assert from 'node:assert/strict';
import {runList} from '../src/storage.mjs';
const state=runList()[0];
assert.equal(state.repair.author,'Tirion',state.error);
assert.equal(state.mode,'tirion');
assert.equal(state.challenge.confirmed,true);
assert.notEqual(state.challenge.trace,state.repair.trace);
console.log('Omega agent traces',state.repair.trace,state.challenge.trace);
