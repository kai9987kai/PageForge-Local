import test from 'node:test';
import assert from 'node:assert/strict';
import { createBridge } from '../extension/page-core.mjs';
test('page engine scopes all work to inspected nodes',()=>{
  const doc={querySelectorAll(){return []},location:{href:'https://example.test/'}};
  const run=createBridge(doc,{});
  assert.deepEqual(run('scan',{}).targets,[]);
  assert.throws(()=>run('apply',{op:'hide',id:'n1',guard:{}}),/stale|no longer/i);
  assert.throws(()=>run('fetch',{}),/unknown/i);
});
