import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {afterEach,test} from 'node:test';
import ts from 'typescript';
import {load} from './load.mjs';

const i18n=load('i18n/translate.ts');
const labels=load('i18n/labels.ts');
const {am}=load('i18n/am.ts');
const {planReminders}=load('notifications/reminderPlan.ts');
afterEach(()=>i18n.setCurrentLanguage('en'));

/** Every English text passed to t, tn, msg, tParts or errorText in the app. */
function sourceTexts(){
  const texts=new Set();
  const calls=[];
  const root=new URL('../src/',import.meta.url);
  for(const file of readdirSync(root,{recursive:true})){
    if(!/\.tsx?$/.test(file)||/^(previews|i18n[\\/](am|translate)\.ts)/.test(file))continue;
    const source=ts.createSourceFile(file,readFileSync(new URL(file.replaceAll('\\','/'),root),'utf8'),99,true,file.endsWith('x')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
    const visit=(node)=>{
      if(ts.isCallExpression(node)&&ts.isIdentifier(node.expression)){
        const picked={t:[0],msg:[0],tParts:[0],tn:[1,2],errorText:[1]}[node.expression.text];
        for(const index of picked??[]){
          const argument=node.arguments[index];
          if(argument&&ts.isStringLiteralLike(argument)){texts.add(argument.text);calls.push({file,name:node.expression.text,text:argument.text,values:node.arguments[index===0?1:3]});}
        }
      }
      ts.forEachChild(node,visit);
    };
    visit(source);
  }
  return {texts,calls};
}
const {texts,calls}=sourceTexts();
const placeholders=(text)=>[...text.matchAll(/\{(\w+)\}/g)].map((match)=>match[1]).sort();

test('every placeholder in the app text is given a value',()=>{
  for(const {file,name,text,values} of calls){
    if(name==='msg'||name==='tParts')continue;
    const given=new Set(name==='tn'?['count']:[]);
    if(values&&ts.isObjectLiteralExpression(values))for(const property of values.properties)given.add(property.name?.getText());
    else if(values)continue;
    for(const needed of placeholders(text))assert.ok(given.has(needed),`${file}: {${needed}} has no value in "${text}"`);
  }
});

test('the Amharic list has no leftover entries and keeps every placeholder',()=>{
  for(const [english,amharic] of Object.entries(am)){
    assert.ok(texts.has(english),`"${english}" is no longer used`);
    assert.deepEqual(placeholders(amharic),placeholders(english),`Placeholders differ in "${english}"`);
  }
});

test('a language learners can choose has every text translated',()=>{
  if(!i18n.appLanguages.includes('am'))return;
  const missing=[...texts].filter((text)=>!(text in am));
  assert.deepEqual(missing,[]);
});

test('missing entries fall back to English and values are filled in',()=>{
  i18n.setCurrentLanguage('am');
  assert.equal(i18n.t('Not in any list {name}',{name:'Noel'}),'Not in any list Noel');
  assert.equal(i18n.tn(1,'{count} odd word','{count} odd words'),'1 odd word');
  assert.equal(i18n.tn(3,'{count} odd word','{count} odd words'),'3 odd words');
});

test('only languages that are ready can be used',()=>{
  assert.equal(i18n.supportedLanguage('am-ET',['en','am']),'am');
  assert.equal(i18n.supportedLanguage('am-ET',['en']),undefined);
  assert.equal(i18n.supportedLanguage('om',['en','am']),undefined);
  assert.equal(i18n.supportedLanguage(null),undefined);
});

test('errors keep their message in English and never show unknown English text in Amharic',()=>{
  const error=new Error('Some server detail');
  assert.equal(i18n.errorText(error,'Try again'),'Some server detail');
  assert.equal(i18n.errorText('no error object','Try again'),'Try again');
  i18n.setCurrentLanguage('am');
  assert.notEqual(i18n.errorText(error,'Try again'),'Some server detail');
  assert.equal(i18n.errorText(new i18n.TranslatedError('ready'),'Try again'),'ready');
});

test('topic names keep the wording the API sent in English',()=>{
  assert.equal(labels.topicText('Common Expressions'),'Common Expressions');
  assert.equal(labels.topicText('Something New'),'Something New');
});

test('the results heading matches the website',()=>{
  assert.deepEqual(labels.resultCopy(5,10,false),{title:'Let’s fix these 5.',detail:'You need 7 of 10 to pass.'});
  assert.deepEqual(labels.resultCopy(1,2,false),{title:'Let’s fix this word.',detail:'You need 2 of 2 to pass.'});
  assert.deepEqual(labels.resultCopy(10,10,false),{title:'Every word remembered.',detail:null});
});

test('reminders are planned in the app language',()=>{
  const choices={reminders_enabled:true,streak_notifications_enabled:false,quiz_notifications_enabled:false,reminder_time:'19:00'};
  const progress={daily_word_goal:5,words_learned_today:4,study_minutes_today:3,streak_days:0,due_reviews:0};
  const title=()=>planReminders(choices,progress,new Date(2026,11,2,8,0))[0].title;
  assert.equal(title(),'A few words for today');
  i18n.setCurrentLanguage('am');
  assert.equal(title(),am['A few words for today']??'A few words for today');
});

test('the Amharic meaning leads only in the Amharic app, and only when there is one',()=>{
  assert.deepEqual(labels.orderedMeanings('Water','ውሃ'),['Water','ውሃ']);
  i18n.setCurrentLanguage('am');
  assert.deepEqual(labels.orderedMeanings('Water','ውሃ'),['ውሃ','Water']);
  assert.deepEqual(labels.orderedMeanings('Water',null),['Water',null]);
  assert.equal(labels.meaningLine('Water',null,'No Amharic yet'),'Water · No Amharic yet');
});

test('the Home topic and the Home tab have their own Amharic',()=>{
  assert.equal(labels.topicText('home'),'home');
  i18n.setCurrentLanguage('am');
  assert.equal(labels.topicText('home'),am['House and home']);
  assert.notEqual(am['House and home'],am.Home);
});
