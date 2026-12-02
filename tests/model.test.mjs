import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, plan, validate, parseStyles } from '../extension/model.mjs';
const target={id:'n1', tag:'H1', label:'Demo title'};
test('local learning classifies held-out commands',()=>{
  for(const [input,want] of [['rename heading to "Hello"','text'],['turn headline purple','style'],['hide this section','hide'],['add a heading "News"','insert'],['show current styles','inspect']]) assert.equal(classify(input).intent,want,input);
});
test('plans plain text and safe styles without accepting executable input',()=>{
  assert.deepEqual(plan('rename heading to "Hello"',target).patch,{op:'text',id:'n1',value:'Hello'});
  assert.deepEqual(plan('make the heading purple',target).patch,{op:'style',id:'n1',styles:{color:'purple'}});
  assert.deepEqual(parseStyles('color: rebeccapurple; font-size: 24px'),{color:'rebeccapurple','font-size':'24px'});
  assert.throws(()=>parseStyles('background-image:url(https://example.org/a)'));
  assert.throws(()=>validate({op:'insert',id:'n1',tag:'script',value:'test'}));
  assert.throws(()=>validate({op:'style',id:'n1',styles:{display:'none !important'}}));
});
test('missing edit arguments and unsupported requests do not produce patches',()=>{
  for(const s of ['make it','find my password','submit this form','click the purchase button','send this elsewhere','run javascript','change the heading text']) assert.equal(plan(s,target).patch,undefined,s);
  assert.equal(plan('hide this',null).patch,undefined);
});
test('safe insert and explicit move',()=>{
  assert.deepEqual(plan('insert a paragraph "Welcome"',target).patch,{op:'insert',id:'n1',tag:'p',value:'Welcome'});
  assert.deepEqual(plan('move up',target).patch,{op:'move',id:'n1',direction:'up'});
});
