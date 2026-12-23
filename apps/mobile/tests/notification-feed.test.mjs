import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import ts from 'typescript';
const load=(file,deps={})=>{const source=readFileSync(new URL(`../src/${file}`,import.meta.url),'utf8');
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports={};new Function('exports','require',compiled)(exports,(name)=>deps[name]);return exports;};
const plan=load('notifications/reminderPlan.ts');
const {firedFrom,addToHistory,parseRecords,buildFeed,hasUnread,toRecord}=load('notifications/notificationFeed.ts',{'./reminderPlan':plan});

// Sunday 20 December 2026, 20:00 local time.
const now=new Date(2026,11,20,20,0);
const at=(d,h,m=0)=>new Date(2026,11,d,h,m).getTime();
const rec=(id,kind,time)=>({id,kind,at:time,title:`${kind} title`,body:`${kind} body`});

test('reminders whose time passed in the saved plan count as sent',()=>{
  const previous=[rec('a','streak',at(20,19)),rec('b','goal',at(21,19))];
  assert.deepEqual(firedFrom(previous,now.getTime()).map(r=>r.id),['a']);
});

test('history keeps one entry per reminder, newest first, capped',()=>{
  const history=[rec('x','goal',at(18,19)),rec('a','streak',at(20,19))];
  const merged=addToHistory(history,[rec('a','streak',at(20,19)),rec('y','quiz',at(19,19))],2);
  assert.deepEqual(merged.map(r=>r.id),['a','y']);
});

test('malformed saved history is ignored',()=>{
  assert.deepEqual(parseRecords('not json'),[]);
  assert.deepEqual(parseRecords(JSON.stringify([{id:'a',kind:'nope',at:1,title:'t',body:'b'},rec('b','quiz',5)])).map(r=>r.id),['b']);
});

test('feed splits today and earlier with readable times and unread marks',()=>{
  const history=[rec('t','streak',at(20,19)),rec('y','quiz',at(19,19)),rec('w','goal',at(16,19)),rec('o','goal',at(1,19))];
  const {today,earlier}=buildFeed({history,web:[],goalMetToday:false,lastSeen:at(19,21),now});
  assert.deepEqual(today.map(i=>[i.key,i.when,i.unread]),[['t','19:00',true]]);
  assert.deepEqual(earlier.map(i=>i.when),['Yesterday','Wed','Dec 1']);
  assert.ok(earlier.every(i=>!i.unread));
  assert.equal(earlier[0].to,'review');
});

test('goal met today adds a calm done item; future reminders never show',()=>{
  const {today}=buildFeed({history:[rec('f','goal',at(21,19))],web:[],goalMetToday:true,lastSeen:0,now});
  assert.deepEqual(today.map(i=>[i.kind,i.unread]),[['done',false]]);
});

test('web reminders appear by date and count for the bell',()=>{
  const web=[{kind:'quiz',local_date:'2026-12-20'},{kind:'goal',local_date:'2026-12-18'}];
  const {today,earlier}=buildFeed({history:[],web,goalMetToday:false,lastSeen:at(19,8),now});
  assert.equal(today[0].when,'Today');assert.equal(today[0].unread,true);
  assert.equal(earlier[0].unread,false);
  assert.equal(hasUnread([],web,at(19,8),now),true);
  assert.equal(hasUnread([],web,at(20,9),now),false);
  assert.equal(hasUnread([rec('t','streak',at(20,19))],[],at(20,9),now),true);
});

test('planned reminders convert to compact records',()=>{
  assert.deepEqual(toRecord({id:'i',timestamp:5,kind:'goal',title:'T',body:'B',to:'learn'}),{id:'i',kind:'goal',at:5,title:'T',body:'B'});
});
