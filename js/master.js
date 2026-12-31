import {readingCue,readingNote} from './reading.js'
import {P,save,attemptId} from './store.js'
import {clean,shuffled,stages,clock} from './core.js'
import {kanjiGoals,masterSkills,masterPlan,secureSkill,weakSkill} from './master-core.js'
import {pool,kanjiReadings,wordQ} from './content.js'
import {levelTabs,kanjiRow,readingChip} from './learn.js'
import {startQuiz} from './quiz.js'
import {audio,bar,btn,esc,iconbtn,link,t,tag,tr} from './ui.js'

const levels=stages.slice(1)
const skillNames={
 meaning:'Meaning|अर्थ|Matlab|अर्थ',reading:'reading',listening:'listen',writing:'write',
 context:'Sentence use|वाक्य में प्रयोग|Sentence mein use|वाक्यात वापर'
}
const stepNames=[
 'Character & meaning|अक्षर और अर्थ|Kanji aur matlab|अक्षर आणि अर्थ',
 'On’yomi & Kun’yomi|ऑनयोमी और कुनयोमी|On’yomi aur Kun’yomi|ओनयोमी आणि कुनयोमी',
 'Words & compounds|शब्द और यौगिक|Words aur compounds|शब्द व जोडशब्द',
 'Use, listen & write|प्रयोग, सुनना और लिखना|Use karo, suno aur likho|वापर, ऐकणे व लेखन',
 'Mixed JLPT practice|मिश्रित JLPT अभ्यास|Mixed JLPT practice|मिश्र JLPT सराव'
]
const testNames={
 daily:'Daily test|आज की जाँच|Aaj ka test|आजची चाचणी',
 weekly:'Weekly cumulative test|साप्ताहिक संचयी जाँच|Weekly cumulative test|साप्ताहिक एकत्रित चाचणी',
 weak:'Weak kanji test|कमज़ोर कांजी की जाँच|Weak kanji test|अवघड कांजींची चाचणी',
 level:'Level completion test|स्तर की अंतिम जाँच|Level completion test|पातळीची अंतिम चाचणी'
}
const mastered='Mastered|पक्के|Pakka yaad|आत्मसात'
const newSet='Learn new kanji|नई कांजी सीखें|Naye kanji seekho|नवीन कांजी शिका'
const weakLabel='Weak kanji|कमज़ोर कांजी|Weak kanji|अवघड कांजी'
const note=w=>w[0]+' · '+w[1]+' — '+tr(w[2])
const bare=s=>clean(s.replace(/[.・-]/gu,''))

// Give precedence to readings encountered in the card's practical words, then
// use the dictionary order. Multi-kanji words are always taught as whole words.
export function focusReadings(k,kind){
 const forms=kanjiReadings(k,kind)
 const score=v=>k.vocabulary.reduce((n,[word,kana])=>{
  if(k.usage?.[word])return n
  const key=bare(v),value=clean(kana)
  return n+(value===key?3:(word.startsWith(k.char)&&value.startsWith(key))||
     (word.endsWith(k.char)&&value.endsWith(key))?1:0)
 },0)
 return forms.map(v=>[v,score(v)]).sort((a,b)=>b[1]-a[1]).map(([v])=>v)
}
function options(answer,all,pick,omit=[],normalize=clean){
 const seen=new Set([answer,...omit].map(normalize)),list=[answer]
 for(const c of shuffled(all)){
  const v=pick(c)
  if(!v||seen.has(normalize(v)))continue
  list.push(v);seen.add(normalize(v))
  if(list.length===4)break
 }
 return shuffled(list)
}
const modes=['meaning','reading','vocab','context','listening']
const vocabularyIndexes=new WeakMap()
function wordIndex(all){
 if(!vocabularyIndexes.has(all)){
  const spellings=new Map(),readings=new Map()
  for(const {detail:k} of all)for(const [word,kana] of k.vocabulary){
   const voice=clean(kana)
   if(!spellings.has(voice))spellings.set(voice,new Set())
   if(!readings.has(word))readings.set(word,new Set())
   spellings.get(voice).add(word)
   readings.get(word).add(kana)
  }
  vocabularyIndexes.set(all,{spellings,readings})
 }
 return vocabularyIndexes.get(all)
}
function readingOrder(row,kind){
 const key=kind==='on'?'kon':'kkun',cues=row.skills.reading?.cues
 const info=v=>cues?.[key+':'+v]
 const miss=row.weak.includes('reading')&&row.missedReading
 const priority=v=>Number(Boolean(info(v)?.missed||miss&&miss.id.endsWith('@'+key)&&miss.a===v))
 return focusReadings(row.card.detail,kind).sort((a,b)=>priority(b)-priority(a)||(info(a)?.seen||0)-(info(b)?.seen||0))
}
function readingMode(row,index){
 const k=row.card.detail,miss=row.missedReading
 if(row.weak.includes('reading')&&miss){
  if(miss.id.includes('@kon')&&kanjiReadings(k,'on').length)return 'on'
  if(miss.id.includes('@kkun')&&kanjiReadings(k,'kun').length)return 'kun'
  return 'word'
 }
 const choices=['on','kun'].filter(kind=>kanjiReadings(k,kind).length)
 if(!choices.length)return 'word'
 const cues=row.skills.reading?.cues
 if(!cues)return choices[index%choices.length]
 // On a single-card review both families must eventually be practised.
 const modes=[...choices,'word']
 const latest=kind=>Math.max(0,...Object.entries(cues)
  .filter(([key])=>key.startsWith((kind==='word'?kind:'k'+kind)+':')).map(([,v])=>v.seen))
 return modes.sort((a,b)=>latest(a)-latest(b))[0]
}
export function masterQuestion(row,all,mode,index=0){
 const c=row.card,k=c.detail,level=c.id.split(':')[0]
 if(mode==='meaning')return {...wordQ(c,all),masterSkill:'meaning'}
 if(mode==='reading')mode=readingMode(row,index)
 const q={card:c.id,kind:'kanji',level,id:c.id+'@'+mode}
 if(mode==='on'||mode==='kun'){
  const forms=readingOrder(row,mode),key=mode==='on'?'kon':'kkun'
  if(!forms.length)return masterQuestion(row,all,'word',index)
  const a=forms[0]
  const cue=readingCue(k.char,a)
  return {...q,id:c.id+'@'+key,masterSkill:'reading',prompt:t(key)+' · '+k.char,a,
   opts:options(a,all,x=>kanjiReadings(x.detail,mode)[0],forms,bare),
   why:k.char+' · '+forms.join('、')+readingNote(cue),afterAudio:cue?.[1]}
 }
 if(mode==='context'){
  const example=k.examples[index%k.examples.length],a=tr(example[2])
  return {...q,masterSkill:'context',prompt:t('translation')+'\n'+example[0],a,afterAudio:example[1],
   opts:options(a,all,x=>x.id!==c.id&&x.detail.example[0]!==example[0]&&tr(x.detail.example[2])),
   why:note(example)}
 }
 // Use the exact reading/meaning of the vocabulary item, not the gloss of a
 // constituent character. Disambiguate words with multiple known readings.
 const prior=row.weak.includes('reading')&&row.missedReading
 const position=(row.skills.meaning?.reps||0)>1?index:0
 const lastUse=w=>row.skills.reading?.cues?.['word:'+w[1]]?.seen||0
 const word=mode==='word'?(prior&&k.vocabulary.find(w=>w[1]===prior.a))||
   [...k.vocabulary].sort((a,b)=>lastUse(a)-lastUse(b))[0]:
   k.vocabulary[(position+Number(mode==='vocab'))%k.vocabulary.length]
 const [jp,kana,meaning]=word
 const why=note(word)
 if(mode==='listening'){
  const homophones=wordIndex(all).spellings.get(clean(kana))
  return {...q,kind:'listen',masterSkill:'listening',audio:kana,prompt:t('Choose the word you hear|सुना हुआ शब्द चुनें|Jo suna woh word chuno|ऐकलेला शब्द निवडा'),
   a:jp,opts:options(jp,all,x=>x.id!==c.id&&x.detail.compound[0],[...homophones]),why}
 }
 if(mode==='word'){
  const otherReadings=wordIndex(all).readings.get(jp)
  return {...q,id:c.id+'@kread@'+jp,masterSkill:'reading',prompt:jp+' · '+tr(meaning),a:kana,
   opts:options(kana,all,x=>x.id!==c.id&&x.detail.compound[1],otherReadings),why,afterAudio:kana}
 }
 const a=tr(meaning)
 return {...q,masterSkill:'meaning',prompt:jp+' · '+kana,a,
  opts:options(a,all,x=>x.id!==c.id&&x.detail.compound[0]!==jp&&tr(x.detail.compound[2])),why,afterAudio:kana}
}

export function masterQuestions(rows,all,stage){
 const list=rows.flatMap((row,n)=>{
  let tests
  if(stage===1)tests=['meaning']
  else if(stage===2)tests=['on','kun'].filter(kind=>kanjiReadings(row.card.detail,kind).length)
  else if(stage===3)tests=['vocab','word']
  else if(stage===4)tests=['context','listening']
  else if(stage==='due'||stage==='weak'){
   const skill=row[stage].find(s=>s!=='writing')
   tests=skill?[skill]:[]
  }else tests=[modes[n%modes.length]]
  return tests.map(mode=>masterQuestion(row,all,mode,n))
 })
 return shuffled(list)
}

// Sample across the full selected level, with at most one item per character.
// Weekly tests mix the last seven calendar days with older material.
export function assessmentRows(plan,type){
 switch(type){
  case 'daily':return shuffled(plan.daily).slice(0,20)
  case 'weekly':{
   const recent=shuffled(plan.recent),older=shuffled(plan.earlier)
   const n=Math.min(older.length,Math.max(5,25-recent.length))
   return shuffled([...older.slice(0,n),...recent.slice(0,25-n)])
  }
  case 'weak':return plan.weak.slice(0,20)
  case 'level':{
   const size=Math.min(plan.rows.length,25)
   return Array.from({length:size},(_,i)=>shuffled(plan.rows.slice(Math.floor(i*plan.rows.length/size),Math.floor((i+1)*plan.rows.length/size)))[0])
  }
  default:return []
 }
}

let session=null,result=null
function remember(level){
 if(!session){delete P.kanjiSessions[level];return}
 const {date,stage,ids,index}=session
 const saved=P.kanjiSessions[level]
 const same=saved&&saved.date===date&&saved.stage===stage&&saved.ids.join()===ids.join()
 P.kanjiSessions[level]={date,stage,ids:[...ids],index,level}
 if(same&&saved.check)P.kanjiSessions[level].check=saved.check
}
async function checkpoint(level){
 remember(level)
 await save()
 return true
}
const label=skill=>t(skillNames[skill])
const writingLink=card=>link('write/'+card.id.split(':')[0]+'/'+card.detail.char,'write','','pen-line')
const detailLink=card=>link('entry/'+encodeURIComponent(card.id),'library','ghost','book-open')
const displayTime=timestamp=>new Date(timestamp).toLocaleString(['en-GB','hi-IN','en-IN','mr-IN'][P.lang],
 {day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})
const text=s=>'<small>'+esc(t(s))+'</small>'
const name=stage=>t('level')+' '+stage+' · '+t(stepNames[stage-1])
const count=(title,n)=>t(title)+' · '+n
const goBtn=(action,title,cls='',icon='',disabled=false)=>btn('master:'+action,title,cls,icon,disabled?'disabled':'')
const returnBtn=()=>goBtn('end','Back to my plan|मेरी योजना पर लौटें|Plan par wapas|माझ्या योजनेकडे परत','ghost','chevron-left')

function skillLine(row,skill){
 const state=row.skills[skill]
 const status=!state?t('New|नया|Naya|नवीन'):weakSkill(state)?t('again'):secureSkill(state)?t(mastered):t('practice')
 return '<div class="line"><div class="grow"><b>'+esc(label(skill))+'</b>'+
  (state?text(row.due.includes(skill)?'due':displayTime(state.due)):'')+'</div>'+tag(status)+'</div>'
}
export function cardProgress(card){
 const row=masterPlan(P,[card]).rows[0]
 const cues=row.skills.reading?.cues||{}
 const missed=Object.entries(cues).filter(([,v])=>v.missed).map(([key])=>key.split(':')[1])
 const score=masterSkills.filter(skill=>secureSkill(row.skills[skill])).length
 return '<div class="panel stack"><div class="between"><b>'+t('progress')+' · '+score+' / 5</b>'+
  goBtn('single:'+card.id,t('Practise this kanji|इस कांजी का अभ्यास करें|Is kanji ki practice karo|या कांजीचा सराव करा'),'','clipboard-check')+'</div>'+
  (missed.length?'<small>'+t('Readings to revisit|फिर से पढ़ें|Phir se padho|पुन्हा वाचा')+' · <span lang="ja">'+esc(missed.join('、'))+'</span></small>':'')+
  '<details><summary>'+t('Your review schedule|दोहराने का समय|Revision schedule|उजळणीचे वेळापत्रक')+'</summary>'+
  masterSkills.map(skill=>skillLine(row,skill)).join('')+'</details></div>'
}
function focusLine(row,skills){
 const {card,missedReading,weak}=row
 const forgotten=weak.includes('reading')&&missedReading?.a
 return '<div class="line"><a class="grow" href="#entry/'+encodeURIComponent(card.id)+'"><big lang="ja">'+esc(card.detail.char)+'</big> · '+
  esc(tr(card.detail.meaning))+text(skills.map(label).join(' · '))+
  (forgotten?'<b class="amber" lang="ja">'+esc(forgotten)+'</b>':'')+'</a>'+
  (skills.includes('writing')?writingLink(card):'')+'</div>'
}
function goalPanel(plan,level){
 const n=plan.introduced,goal=plan.goal,need=plan.due.length>0
 const next=plan.fresh.length,remaining=plan.partial.length
 const actions=[]
 if(need)actions.push(goBtn('due:'+level,count('due',plan.due.length),'primary','refresh-cw'))
 if(next)actions.push(goBtn('new:'+level,count(newSet,next),need?'':'primary','play'))
 if(remaining)actions.push(goBtn('resume:'+level,count('Continue training|अभ्यास जारी रखें|Practice jaari rakho|सराव पुढे चालू ठेवा',Math.min(5,remaining)),need||next?'':'primary','layers'))
 return '<section class="panel stack"><div class="between"><div class="grow"><h2>'+t('New kanji today|आज की नई कांजी|Aaj ke naye kanji|आजच्या नवीन कांजी')+'</h2>'+
  text('Across all levels · 5 per session|सभी स्तर मिलाकर · एक बार में 5|Sabhi levels milaakar · ek session mein 5|सर्व पातळ्या मिळून · एका सत्रात ५')+
  '</div><div class="ring" style="--amt:'+Math.min(100,100*n/goal)+'%"><b>'+n+' / '+goal+'</b></div></div>'+
  '<div class="choices" role="group" aria-label="'+esc(t('daily'))+'">'+kanjiGoals.map(v=>btn('master:goal:'+v,String(v),goal===v?'chosen':'','','aria-pressed="'+(goal===v)+'"')).join('')+'</div>'+
  (n>=goal?'<b class="good">'+t('Daily goal reached|आज का लक्ष्य पूरा|Aaj ka goal poora|आजचे ध्येय पूर्ण')+'</b>':'')+
  (plan.known.length===plan.rows.length?text('All kanji in this level introduced|इस स्तर की सभी कांजी देख लीं|Is level ke sabhi kanji dekh liye|या पातळीवरील सर्व कांजी पाहिल्या'):'')+
  (need?text('Review due skills first, in sets of up to five.|पहले पाँच तक के समूह में दोहराएँ।|Pehle 5 tak ke set mein revision karo.|आधी पाचपर्यंतच्या गटात उजळणी करा.'):'')+
  actions.join('')+'</section>'
}

function schedulePanel(plan){
 const next=plan.upcoming.slice(0,5),weak=plan.weak.slice(0,5)
 const missed=plan.weak.filter(r=>r.weak.includes('reading')&&r.skills.reading?.last===0)
 return '<section class="panel stack"><div class="between"><h2>'+t('Your review schedule|आपकी दोहराई|Tumhara revision schedule|तुमची उजळणी')+'</h2>'+tag(count('due',plan.due.length))+'</div>'+
  (plan.due.length?'<div>'+plan.due.slice(0,5).map(r=>focusLine(r,r.due)).join('')+'</div>':'')+
  (weak.length?'<details><summary>'+count(weakLabel,plan.weak.length)+
   (missed.length?' · '+count('Forgotten readings|भूले हुए उच्चारण|Bhooli hui readings|विसरलेली वाचने',missed.length):'')+'</summary>'+
   weak.map(r=>focusLine(r,r.weak)).join('')+'</details>':'')+
  (next.length?'<details><summary>'+t('Next review|अगली दोहराई|Agla revision|पुढील उजळणी')+' · '+esc(displayTime(next[0].due))+'</summary>'+
   next.map(r=>'<div class="line"><div class="grow"><b lang="ja">'+esc(r.card.detail.char)+'</b> · '+esc(label(r.skill))+'</div>'+text(displayTime(r.due))+'</div>').join('')+'</details>':'')+
  (!plan.due.length&&!next.length?text('Your first answers set the review dates.|पहले उत्तरों से दोहराई की तारीखें तय होंगी।|Pehle answers se revision dates set hongi.|पहिल्या उत्तरांनुसार उजळणीच्या तारखा ठरतील.'):'')+'</section>'
}

function testsPanel(plan,level){
 const counts={daily:Math.min(20,plan.daily.length),weekly:Math.min(25,plan.known.length),
  weak:assessmentRows(plan,'weak').length,level:Math.min(25,plan.rows.length)}
 return '<section class="panel stack"><h2>'+esc(level)+' · '+t('test')+'</h2><div class="double nest">'+
  Object.entries(testNames).map(([k,v])=>goBtn('test:'+k+':'+level,count(v,counts[k]),'','clipboard-check',!counts[k])).join('')+'</div>'+
  text('Daily covers today’s practice. Weekly mixes the past 7 days with earlier kanji. The level test samples the full level.|आज की जाँच में आज का अभ्यास है। साप्ताहिक जाँच में पिछले 7 दिन और पुरानी कांजी हैं। अंतिम जाँच पूरे स्तर से चुनी जाती है।|Daily test aaj ki practice ka hai. Weekly mein pichhle 7 din aur purane kanji aayenge. Level test poore level se hai.|आजच्या चाचणीत आजचा सराव आहे. साप्ताहिक चाचणीत मागील ७ दिवस व आधीच्या कांजी येतात. अंतिम चाचणी संपूर्ण पातळीतून निवडली जाते.')+
  '</section>'
}

function progressPanel(plan,level){
 const total=plan.rows.length,done=plan.rows.filter(r=>r.mastered).length
 return '<section class="panel stack"><div class="between"><h2>'+level+' · '+t(mastered)+'</h2><b>'+done+' / '+total+'</b></div>'+bar(done,total)+
  text('Each skill needs two successful scheduled recalls in separate sessions. Writing is self-assessed.|हर कौशल को अलग सत्रों में तय समय पर दो बार सही करें। लिखावट खुद जाँचें।|Har skill alag sessions mein scheduled time par do baar sahi karo. Writing khud check karo.|प्रत्येक कौशल्याची वेगवेगळ्या सत्रांत ठरलेल्या वेळी दोनदा अचूक उजळणी करा. लेखन स्वतः तपासा.')+
  '<details><summary>'+t('progress')+' · '+plan.known.length+' / '+total+'</summary>'+
  masterSkills.map(skill=>'<div class="line"><span class="grow">'+esc(label(skill))+'</span><b>'+plan.rows.filter(r=>secureSkill(r.skills[skill])).length+' / '+total+'</b></div>').join('')+
  '</details><details><summary>'+t('help')+'</summary>'+stepNames.map((_,n)=>'<div class="line">'+esc(name(n+1))+'</div>').join('')+
  text('An error brings review back in 10 minutes. A correct first recall comes back in one day. Early practice does not advance the schedule.|गलती पर 10 मिनट में दोहराएँ। पहला सही उत्तर एक दिन बाद लौटेगा। जल्दी अभ्यास करने पर तारीख आगे नहीं बढ़ती।|Galti par 10 minute mein revise karo. Pehla sahi answer ek din baad lautega. Early practice se date aage nahi badhti.|चुकीनंतर १० मिनिटांनी उजळणी करा. पहिले योग्य उत्तर एका दिवसाने पुन्हा येते. लवकर केलेल्या सरावाने तारीख पुढे जात नाही.')+
  '</details>'+link('kanji/'+level,'library','ghost','book-open')+'</section>'
}

function readingLine(row,kind){
 const k=row.card.detail,forms=readingOrder(row,kind)
 if(!forms.length)return ''
 const key=kind==='on'?'kon':'kkun',cue=readingCue(k.char,forms[0])
 const roma=k.readings?.[kind]?.find(([v])=>v===forms[0])?.[1]
 return '<div class="line"><div class="grow">'+text(key)+'<big lang="ja">'+esc(forms[0])+'</big>'+
  (P.roman&&roma?' · '+esc(roma):'')+(forms.length>1?'<details><summary lang="ja">'+esc(forms.slice(1).join('、'))+'</summary><div class="wrap">'+
   forms.slice(1).map(form=>readingChip(k.readings[kind].find(r=>r[0]===form),k.char)).join('')+'</div></details>':'')+
  (cue?.[0]?'<small lang="ja">'+esc(cue[0])+'（'+esc(cue[1])+'）</small>':'')+'</div>'+
  (cue?audio(cue[1]):'')+'</div>'
}
function studyCard(row,stage){
 const card=row.card,k=card.detail
 let body=''
 if(stage===1)body='<div class="callout">'+esc(tr(k.memo))+'</div>'+kanjiRow(k,k.vocabulary[0],0)
 if(stage===2)body='<div>'+readingLine(row,'on')+readingLine(row,'kun')+'</div>'+kanjiRow(k,k.vocabulary[0],0)
 if(stage===3)body='<div>'+k.vocabulary.slice(0,3).map((w,n)=>kanjiRow(k,w,n)).join('')+'</div>'+
  (k.vocabulary.length>3?'<details><summary>'+t('see')+'</summary>'+k.vocabulary.slice(3).map((w,n)=>kanjiRow(k,w,n+3)).join('')+'</details>':'')
 if(stage===4)body='<div>'+k.examples.map((w,n)=>kanjiRow(k,w,n+k.vocabulary.length)).join('')+'</div>'+writingLink(card)+
  text('Write from memory with Trace off. Compare with the model and rate yourself.|ट्रेस हटाकर याद से लिखें। नमूने से मिलाकर खुद जाँचें।|Trace off karke yaad se likho. Model se milaakar khud check karo.|गिरवा बंद करून आठवणीने लिहा. नमुन्याशी तुलना करून स्वतः तपासा.')
 return '<article class="panel stack"><div class="between"><span lang="ja" class="bigchar">'+esc(k.char)+'</span><big class="grow">'+esc(tr(k.meaning))+'</big>'+
  iconbtn('mark:'+card.id,'bookmark','book',P.marks[card.id])+'</div><small role="status" id="voiceStatus"></small>'+body+'<div class="between">'+detailLink(card)+
  (stage!==4?writingLink(card):'')+'</div><details><summary>'+t('progress')+'</summary>'+
  masterSkills.map(skill=>skillLine(row,skill)).join('')+'</details></article>'
}
function reviewSession(rows,stage){
 const n=rows.filter(r=>r[stage].some(s=>s!=='writing')).length
 return '<div class="stack"><section class="panel stack"><h2>'+t(stage==='due'?'due':testNames.weak)+' · '+rows.length+'</h2>'+
  rows.map(r=>focusLine(r,r[stage])).join('')+(n?goBtn('check',count('review',n),'primary','refresh-cw'):'')+
  (!rows.length?text('done'):'')+'</section>'+returnBtn()+'</div>'
}
function guidedSession(rows){
 const {stage,index}=session
 const steps=stepNames.map((s,n)=>btn('master:step:'+(n+1),String(n+1),stage===n+1?'chosen':'','',
  'aria-label="'+esc(name(n+1))+'" aria-pressed="'+(stage===n+1)+'"')).join('')
 const glyphs=rows.map((r,n)=>btn('master:card:'+n,r.card.detail.char,'jp '+(index===n?'chosen':''),'',
  'lang="ja" aria-pressed="'+(index===n)+'"')).join('')
 const mixed=stage===5
 const attempt=P.kanjiSessions[session.level]?.check
 const caption=attempt?.lang===P.lang?t('Resume check|जाँच जारी रखें|Check jaari rakho|चाचणी पुढे चालू ठेवा')+
  ' · '+Object.keys(attempt.answers).length+' / '+attempt.qs.length:mixed?'test':'check'
 const ungraded=rows.filter(r=>!r.skills.writing)
 return '<div class="stack"><div class="kanagrid">'+steps+'</div><h2>'+esc(name(stage))+'</h2>'+
  (mixed?'<div class="panel stack"><div class="center jp" lang="ja">'+esc(rows.map(r=>r.card.detail.char).join('　'))+'</div>'+
   text('Choose meanings, readings and words, follow a sentence and listen. This is a practice set.|अर्थ, उच्चारण और शब्द चुनें, वाक्य समझें और सुनें। यह अभ्यास है।|Matlab, readings aur words chuno, sentence samjho aur suno. Yeh practice hai.|अर्थ, वाचने व शब्द निवडा, वाक्य समजून घ्या आणि ऐका. हा सराव आहे.')+'</div>':
   '<div class="kanagrid">'+glyphs+'</div>'+studyCard(rows[index],stage))+
  '<div class="wrap">'+(!mixed&&index+1<rows.length?goBtn('card:'+(index+1),t('next')+' · '+rows[index+1].card.detail.char,'primary grow','chevron-right'):'')+
  goBtn('check',caption,(mixed||index+1===rows.length?'primary ':'')+'grow','clipboard-check')+'</div>'+
  (stage>=4&&ungraded.length?'<div class="panel stack"><b>'+t('write')+'</b>'+
   '<div class="wrap">'+ungraded.map(r=>link('write/'+session.level+'/'+r.card.detail.char,r.card.detail.char,'jp','pen-line')).join('')+'</div></div>':'')+
  returnBtn()+'</div>'
}
const eligible=(x,level)=>x&&x.owner===P&&x.level===level&&x.date===clock()
const isSaved=x=>{
 if(!x||!eligible(x,x.level))return false
 const cursor=P.kanjiSessions[x.level]
 return cursor?.date===x.date&&cursor.stage===x.stage&&cursor.index===x.index&&
  x.ids.length===cursor.ids.length&&x.ids.every((id,i)=>id===cursor.ids[i])
}
const sessionRows=plan=>session.ids.map(id=>plan.rows.find(r=>r.card.id===id)).filter(Boolean)
const getLevel=l=>levels.includes(l)?l:'N5'
export async function master(level){
 level=getLevel(level)
 const all=await pool(level,'kanji'),plan=masterPlan(P,all)
 const stored=P.kanjiSessions[level]
 if(!eligible(session,level)||!isSaved(session)){
  session=null
  if(stored?.date===clock()){
   const ids=stored.ids.filter(id=>plan.rows.some(r=>r.card.id===id))
   if(ids.length)session={...stored,ids,index:Math.min(stored.index,ids.length-1),owner:P}
   if(ids.length!==stored.ids.length)remember(level)
  }
 }
 const score=eligible(result,level)?'<div class="callout" role="status">'+esc(result.title)+' · <b>'+result.hit+' / '+result.n+'</b></div>':''
 if(eligible(session,level)){
  const rows=sessionRows(plan)
  if(rows.length){
   const {stage}=session
   return '<div class="stack">'+score+(typeof stage==='number'?guidedSession(rows):reviewSession(rows.filter(r=>r[stage].length),stage))+'</div>'
  }
 }
 return '<div class="stack">'+levelTabs('master',level,levels)+score+goalPanel(plan,level)+
  schedulePanel(plan)+testsPanel(plan,level)+progressPanel(plan,level)+'</div>'
}

function resumeStage(rows){
 if(rows.some(r=>!r.skills.meaning))return 1
 if(rows.some(r=>!r.skills.reading))return 2
 if(rows.some(r=>!r.skills.context&&!r.skills.listening))return 3
 return 4
}
function launch(all,rows,level,stage){
 const owner=P,date=clock(),active=session
 const guided=active&&typeof stage==='number'
 const cursor=guided?P.kanjiSessions[level]:null
 let check=cursor?.check?.lang===P.lang?cursor.check:null
 const qs=check?.qs||masterQuestions(rows,all,stage)
 if(!qs.length)return true
 if(cursor&&!check){
  check=cursor.check={lang:P.lang,attempt:attemptId(),qs,answers:{}}
  save()
 }
 const answers={...check?.answers}
 const current=()=>owner===P&&date===clock()&&active===session&&(!active||isSaved(active))&&
  (!check||check.lang===P.lang&&P.kanjiSessions[level]?.check?.attempt===check.attempt)
 const title=typeof stage==='number'?name(stage):stage==='due'?t('review'):t(testNames[stage])
 result=null
 startQuiz(qs,'master',{from:'master/'+level,answers,index:Math.min(Object.keys(answers).length,qs.length-1),
  onAnswer:(n,value)=>{
   if(!current())return false
   if(check){
    const checkpoint=P.kanjiSessions[level].check
    if(Object.keys(checkpoint.answers).length!==n||!qs[n].opts.includes(value))return false
    checkpoint.answers[n]=value
   }
   return true
  },onFinish:({hit,n})=>{
  if(!current())return
  result={owner,date,level,title,hit,n}
  if(active&&typeof stage==='number'&&stage<5){
   active.stage=stage+1
   active.index=0
  }else session=null
  if(active)remember(level)
 }})
 return false
}

// Return true for an in-place render. startQuiz owns navigation on launch.
export async function masterAction(a,b,tail=''){
 if(a!=='master'||P.exam)return false
 if(b==='single'){
  const [level,kind,char]=tail.split(':'),owner=P
  if(!levels.includes(level)||kind!=='k'||!char)return false
  const all=await pool(level,'kanji'),card=all.find(c=>c.id===tail)
  if(owner!==P||P.exam||!card)return false
  const row=masterPlan(P,[card]).rows[0]
  const modes=['meaning',...['on','kun'].filter(key=>kanjiReadings(card.detail,key).length),'word','context','listening']
  startQuiz(shuffled(modes.map((mode,i)=>masterQuestion(row,all,mode,i))),'master',{from:'entry/'+encodeURIComponent(tail)})
  return false
 }
 if(b==='goal'){
  if(!kanjiGoals.includes(Number(tail)))return false
  P.kanjiGoal=Number(tail)
  await save()
  return true
 }
 // A delayed tap after a cross-tab move must not rewind or close the newer set.
 if(session&&['end','card','step','check'].includes(b)&&!isSaved(session))return true
 if(b==='end'){
  const level=session?.owner===P?session.level:''
  session=null;result=null
  return level?checkpoint(level):true
 }
 if(['step','card','check'].includes(b)){
  if(!eligible(session,session?.level))return true
  const n=Number(tail)
  if(b==='step'||b==='card'){
   if(typeof session.stage!=='number'||!Number.isInteger(n))return false
   if(b==='step'&&n>=1&&n<=5){session.stage=n;session.index=0}
   else if(b==='card'&&n>=0&&n<session.ids.length)session.index=n
   else return false
   result=null
   return checkpoint(session.level)
  }
  const current=session,all=await pool(session.level,'kanji')
  if(session!==current||!isSaved(current))return true
  return launch(all,sessionRows(masterPlan(P,all)),current.level,current.stage)
 }
 if(!['new','due','test','resume'].includes(b))return false
 const [kind,level]=b==='test'?tail.split(':'):[b,tail]
 if(!levels.includes(level)||b==='test'&&!Object.hasOwn(testNames,kind))return false
 const owner=P,all=await pool(level,'kanji')
 if(owner!==P||P.exam)return false
 const plan=masterPlan(P,all)
 result=null
 session=null
 if(b==='test'){
  const rows=assessmentRows(plan,kind)
  // A drawing can only be rated by the learner in the writing view.
  if(kind==='weak'&&rows.some(r=>r.weak.includes('writing'))){
   session={owner,level,date:clock(),ids:rows.map(r=>r.card.id),index:0,stage:kind}
   return checkpoint(level)
  }
  return launch(all,rows,level,kind)
 }
 const rows=(b==='new'?plan.fresh:b==='due'?plan.due:plan.partial).slice(0,5)
 if(!rows.length)return true
 session={owner,level,date:clock(),ids:rows.map(r=>r.card.id),index:0,
  stage:b==='due'?'due':b==='new'?1:resumeStage(rows)}
 return checkpoint(level)
}
