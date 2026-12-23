import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import ts from 'typescript';
const source=readFileSync(new URL('../src/notifications/reminderPlan.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exports={};new Function('exports',compiled)(exports);
const {planReminders,todayReminder,laterReminder,REMINDER_DAYS}=exports;

// Wednesday 2 December 2026, 08:00 local time.
const wednesday=new Date(2026,11,2,8,0);
const all={reminders_enabled:true,streak_notifications_enabled:true,quiz_notifications_enabled:true,reminder_time:'19:00'};
const goalOnly={...all,streak_notifications_enabled:false,quiz_notifications_enabled:false};
const fresh={daily_word_goal:5,words_learned_today:0,study_minutes_today:0,streak_days:0,due_reviews:0};

test('plans one reminder a day for a week at the reminder time',()=>{
  const plan=planReminders(goalOnly,fresh,wednesday);
  assert.equal(plan.length,REMINDER_DAYS);
  assert.equal(new Set(plan.map((r)=>r.id)).size,REMINDER_DAYS);
  assert.equal(plan[0].id,'fidel-reminder-2026-12-02');
  for(const [i,r] of plan.entries()){
    const at=new Date(r.timestamp);
    assert.equal(at.getHours(),19);assert.equal(at.getMinutes(),0);assert.equal(at.getDate(),2+i);
  }
});

test('skips today once the reminder time has passed',()=>{
  const plan=planReminders(goalOnly,fresh,new Date(2026,11,2,20,0));
  assert.equal(plan.length,REMINDER_DAYS-1);
  assert.equal(plan[0].id,'fidel-reminder-2026-12-03');
});

test('no reminder today once the goal is met, later days still planned',()=>{
  const plan=planReminders(all,{...fresh,words_learned_today:5,study_minutes_today:6,streak_days:3,due_reviews:9},wednesday);
  assert.equal(plan[0].id,'fidel-reminder-2026-12-03');
  assert.equal(plan.length,REMINDER_DAYS-1);
});

test('streak at risk wins over words left and a due quiz',()=>{
  const r=todayReminder(all,{...fresh,streak_days:6,due_reviews:9});
  assert.equal(r.kind,'streak');assert.match(r.title,/6 days/);assert.equal(r.to,'learn');
});

test('no streak warning once the learner studied today',()=>{
  const r=todayReminder(all,{...fresh,streak_days:6,words_learned_today:2,study_minutes_today:3});
  assert.equal(r.kind,'goal');assert.match(r.body,/3 words left/);
});

test('quiz reminder needs enough due words and opens Review',()=>{
  const quizOnly={...all,reminders_enabled:false,streak_notifications_enabled:false};
  assert.equal(todayReminder(quizOnly,{...fresh,due_reviews:4}),null);
  const r=todayReminder(quizOnly,{...fresh,due_reviews:8});
  assert.equal(r.kind,'quiz');assert.equal(r.to,'review');assert.match(r.body,/8 words are/);
});

test('nothing planned when every reminder is off or the time is invalid',()=>{
  const off={...all,reminders_enabled:false,streak_notifications_enabled:false,quiz_notifications_enabled:false};
  assert.deepEqual(planReminders(off,fresh,wednesday),[]);
  assert.deepEqual(planReminders({...all,reminder_time:'7pm'},fresh,wednesday),[]);
});

test('days the alarm rings are left to the alarm',()=>{
  // Alarm on Wednesday (bit 2) and Thursday (bit 3).
  const plan=planReminders(goalOnly,fresh,wednesday,(1<<2)|(1<<3));
  assert.equal(plan.length,REMINDER_DAYS-2);
  assert.ok(!plan.some((r)=>r.id==='fidel-reminder-2026-12-02'||r.id==='fidel-reminder-2026-12-03'));
});

test('later days use general wording; tomorrow guards a streak started today',()=>{
  const studied={...fresh,words_learned_today:2,study_minutes_today:3,streak_days:4};
  assert.equal(laterReminder(all,studied,1).kind,'streak');
  assert.equal(laterReminder(all,studied,2).kind,'goal');
  assert.match(laterReminder(goalOnly,undefined,3).body,/Noel/);
  assert.equal(laterReminder({...all,reminders_enabled:false,streak_notifications_enabled:false},undefined,2),null);
});

test('without loaded progress today uses general wording',()=>{
  const plan=planReminders(goalOnly,undefined,wednesday);
  assert.equal(plan.length,REMINDER_DAYS);
  assert.equal(plan[0].title,'Time for your Fidel words');
});
