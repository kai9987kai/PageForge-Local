import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';

test('toolbar action opens the side panel in the clicked window without opting into automatic routing', async () => {
  const calls=[];
  let install, startup, click;
  const js=readFileSync(new URL('../extension/background.js',import.meta.url),'utf8');
  runInNewContext(js,{console,chrome:{
    runtime:{onInstalled:{addListener:fn=>{install=fn;}},onStartup:{addListener:fn=>{startup=fn;}}},
    action:{onClicked:{addListener:fn=>{click=fn;}}},
    sidePanel:{
      setPanelBehavior:async options=>{calls.push(['behavior',options.openPanelOnActionClick]);},
      open:async options=>{calls.push(['open',options.windowId]);}
    }
  }});
  await install();
  await startup();
  assert.deepEqual(calls,[['behavior',false],['behavior',false]],'Existing installations must disable Chrome automatic side-panel routing');
  assert.equal(typeof click,'function');
  click({id:4,windowId:12});
  assert.deepEqual(calls.at(-1),['open',12],'Open synchronously during the toolbar gesture');
  click({});
  assert.equal(calls.length,3);
});