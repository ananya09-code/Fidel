import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import ts from 'typescript';
const source=readFileSync(new URL('../src/alarms/alarmPlan.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exports={};new Function('exports',compiled)(exports);
const {planAlarms,weekdayIndex,toggleDay,daysLabel,parseTime}=exports;

// Wednesday 2 December 2026, 08:00 local time.
const wednesday=new Date(2026,11,2,8,0);

test('weekdays are Monday first',()=>{
  assert.equal(weekdayIndex(wednesday),2);
  assert.equal(weekdayIndex(new Date(2026,11,6)),6);
});

test('plans one weekly alarm per chosen day at its next occurrence',()=>{
  const plan=planAlarms(127,'19:00',wednesday);
  assert.equal(plan.length,7);
  assert.deepEqual(new Date(plan[0].timestamp),new Date(2026,11,2,19,0));
  assert.equal(plan[0].id,'fidel-alarm-2');
  assert.deepEqual(new Date(plan.at(-1).timestamp),new Date(2026,11,8,19,0));
});

test('a time already passed today moves to next week',()=>{
  const plan=planAlarms(1<<2,'07:30',wednesday);
  assert.deepEqual(plan.map(p=>new Date(p.timestamp)),[new Date(2026,11,9,7,30)]);
});

test('skipping today keeps the other days',()=>{
  const plan=planAlarms(127,'19:00',wednesday,true);
  assert.equal(plan.length,7);
  assert.deepEqual(new Date(plan.find(p=>p.weekday===2).timestamp),new Date(2026,11,9,19,0));
  assert.deepEqual(new Date(plan[0].timestamp),new Date(2026,11,3,19,0));
});

test('weekdays only, invalid times and no days',()=>{
  assert.deepEqual(planAlarms(31,'19:00',wednesday).map(p=>p.weekday),[2,3,4,0,1]);
  assert.deepEqual(planAlarms(127,'25:00',wednesday),[]);
  assert.deepEqual(planAlarms(0,'19:00',wednesday),[]);
  assert.equal(parseTime('9:00'),null);
});

test('labels and toggles',()=>{
  assert.equal(daysLabel(127),'Every day');
  assert.equal(daysLabel(31),'Weekdays');
  assert.equal(daysLabel(toggleDay(31,0)),'Tue, Wed, Thu, Fri');
});

const todaySource=readFileSync(new URL('../src/alarms/alarmToday.ts',import.meta.url),'utf8');
const today={};new Function('exports',ts.transpileModule(todaySource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(today);

test('the alarm reason follows the daily goal, then due reviews',()=>{
  assert.equal(today.alarmReason({daily_word_goal:5,words_learned_today:2},3).body,'3 words to reach your daily goal.');
  assert.equal(today.alarmReason({daily_word_goal:5,words_learned_today:4},0).body,'1 word to reach your daily goal.');
  assert.equal(today.alarmReason({daily_word_goal:5,words_learned_today:5},1).kind,'review');
  assert.equal(today.alarmReason({daily_word_goal:5,words_learned_today:6},0),null);
  assert.equal(today.alarmReason(undefined,0).kind,'goal');
});

test('only a known, met goal skips today',()=>{
  assert.equal(today.goalMetToday({daily_word_goal:5,words_learned_today:5}),true);
  assert.equal(today.goalMetToday({daily_word_goal:5,words_learned_today:4}),false);
  assert.equal(today.goalMetToday(undefined),false);
});

test('word of the day is stable within a day',()=>{
  const words=['a','b','c'];
  assert.equal(today.wordOfTheDay(words,new Date(2026,11,2,8)),today.wordOfTheDay(words,new Date(2026,11,2,23)));
  assert.notEqual(today.wordOfTheDay(words,new Date(2026,11,2)),today.wordOfTheDay(words,new Date(2026,11,3)));
  assert.equal(today.wordOfTheDay([],new Date()),undefined);
});
