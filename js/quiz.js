import {P,record,save,earn,reviewCard,profiles,active,attemptId} from './store.js'
import {tr,t,i,esc,btn,answerButton,link,iconbtn,$,tag,head,bar,toast,audio,empty,jp,sentence} from './ui.js'
import {advice,card,group,lessonURL} from './content.js'
import {correct,pct,clock,shuffled,schedule,minutes} from './core.js'
import {stop,playFeedback} from './audio.js'

function answerSignal(ok){
 if(P.exam)return
 if(ok){if(P.soundFeedback)playFeedback()}
 else if(P.vibration)try{globalThis.navigator?.vibrate?.(200)}catch{}
}

let Q,flash,pairs,refresh,go
export function clearSession(){Q=flash=pairs=null}
export function setupQuiz(render,navigate){refresh=render;go=navigate}
export function startQuiz(qs,kind='practice',opts={}){
 if(!qs.length){toast('empty');return}
 if(P.exam&&kind==='exam'){go('quiz');return}
 Q={qs,kind,index:0,answers:{},flags:{},pieces:[],...opts}
 if(kind==='exam'){Q.attempt=attemptId();P.exam=Q;save()}
 go('quiz')
}
export function bonusText(q){
 return '<small>'+esc(q.why)+'</small>'+(q.afterAudio?audio(q.afterAudio):'')+(q.lesson?link(lessonURL(q.lesson),q.lesson,'ghost','book-open'):'')
}
const feedback=(q,x)=>'<div class="panel stack '+(correct(q,x)?'success':'warn')+'"><b>'+t(correct(q,x)?'correct':'retry')+' · '+esc(q.a)+'</b>'+bonusText(q)+'</div>'
const timed=()=>Q?.deadline?Math.max(0,Math.ceil((Q.deadline-Date.now())/1000)):0
const displayTime=()=>Math.floor(timed()/60)+':'+String(timed()%60).padStart(2,'0')
export function tick(){
 if(P.exam?.deadline&&P.exam.deadline<=Date.now()){Q=P.exam;finish();return}
 const el=$('#clock');if(el)el.textContent=displayTime()
}
function finish(){
 if(!Q||Q.result||Q.between)return
 stop()
 if(Q.upcoming?.length){
  Q.past.push({qs:Q.qs,answers:Q.answers})
  Q.section++
  Object.assign(Q,{qs:Q.upcoming.shift(),index:0,answers:{},flags:{},pieces:[],between:true,deadline:0})
  save();go('quiz');return
 }
 if(Q.paper){
  const parts=[...Q.past,{qs:Q.qs,answers:Q.answers}]
  Q.qs=[];Q.answers={}
  for(const part of parts){
   const offset=Q.qs.length
   for(const [n,x] of Object.entries(part.answers))Q.answers[offset+Number(n)]=x
   Q.qs.push(...part.qs)
  }
  Q.past=[]
 }
 const {qs,answers,kind}=Q
 let hit=0,breakdown={}
 qs.forEach((q,n)=>{
  const ok=correct(q,answers[n]),s=breakdown[q.kind]??={hit:0,n:0}
  s.n++;if(ok){hit++;s.hit++}
  if(kind==='exam'||kind==='placement')record(q,answers[n],ok,kind==='exam')
 })
 Q.result={n:qs.length,hit,breakdown,level:qs[0].level,date:clock(),topic:Q.topic||'mix',timed:!!Q.deadline}
 if(kind==='exam'){
  Q.result.attempt=Q.attempt||'legacy-'+Q.qs[0].id;P.exam=null;P.history.unshift(Q.result)
 }
 if(kind==='master')Q.onFinish?.(Q.result,answers)
 if(kind==='chapter'){
  if(hit/qs.length>=.7){
   if(!P.done[Q.lesson])earn(30,Q.lesson)
   P.done[Q.lesson]=clock();delete P.skip[Q.lesson];P.resume[Q.lesson]=5
  }else P.resume[Q.lesson]=1
 }
 save();go('quiz')
}
export const breakdownHTML=r=>Object.entries(r.breakdown).map(([k,s])=>'<div class="line"><div class="grow">'+esc(t(k))+'</div><b>'+s.hit+' / '+s.n+'</b>'+tag(pct(s.hit,s.n))+'</div>').join('')
function results(){
 const {qs,answers,result:r,kind,lesson:id}=Q
 let actions=link('practice','practice','primary')
 if(kind==='placement'){
  const rec=advice(qs,answers,correct)
  actions='<p>'+t('recommend')+' · <b>'+t(rec)+'</b></p>'+btn('adopt:'+rec,'start','primary')+link('learn','learn')
 }else if(kind==='chapter'){
  actions=(P.done[id]?link('lesson/'+id+'/5','review','primary'):link('lesson/'+id+'/1','retry','primary'))+link('learn','learn')
 }else if(kind==='apply'||kind==='guided')actions=link('lesson/'+id+'/'+(kind==='apply'?4:3),'next','primary')+link('lesson/'+id+'/1','review')
 else if(kind==='exam')actions=link('exams/'+r.level,'exams','primary')+link('errors','errors')
 else if(Q.topic)actions=btn('more:'+Q.topic+':'+r.level,'again','primary')+link('practice','practice')
 else if(Q.from)actions=link(Q.from,'back','primary')
 return '<div class="stack"><div class="panel stack center">'+(P.learner?'<h2>'+esc(P.learner)+'</h2>':'')+'<span class="kicker">'+(Q.paper?esc(Q.topic)+' · ':'')+t('score')+'</span><h1>'+pct(r.hit,r.n)+'</h1><div>'+r.hit+' / '+r.n+'</div><div>'+breakdownHTML(r)+'</div><div class="wrap" style="justify-content:center">'+actions+'</div></div>'+
 qs.map((q,n)=>'<details class="panel"><summary><span class="'+(correct(q,answers[n])?'good':'amber')+'">'+(correct(q,answers[n])?'✓':'×')+' '+(n+1)+'</span>　'+esc(q.prompt)+'</summary><div class="stack"><p>'+esc(answers[n]||'—')+'　·　<b class="good">'+esc(q.a)+'</b></p>'+bonusText(q)+(q.audio?audio(q.audio):'')+'</div></details>').join('')+'</div>'
}
function examControls(){
 return '<div class="stack">'+btn('abandon','Discard this attempt|यह प्रयास छोड़ें|Ye attempt chhodo|हा प्रयत्न सोडा','ghost')+
  (profiles.length<2?'':'<details><summary>'+t('profiles')+'</summary><small>'+t('The timer keeps running if you switch.|बदलने पर भी समय चलता रहेगा।|Switch karne par bhi timer chalta rahega.|प्रोफाइल बदलल्यावरही वेळ सुरू राहील.')+'</small><div class="wrap">'+profiles.filter(r=>r.id!==active).map(r=>answerButton('switch:'+r.id,r.name||t('anonymous'))).join('')+'</div></details>')+'</div>'
}
function sectionTitle(){
 const labels=[t('words'),t('grammar')+' + '+t('reading'),t('listen')]
 return '<div class="between"><b>'+esc(Q.topic)+' · '+(Q.section+1)+'/3</b>'+tag(labels[Q.section])+'</div>'
}
export function quizPage(){
 if(P.exam)Q=P.exam
 if(!Q){
  const open=Object.values(P.kanjiSessions).find(s=>s.date===clock()&&s.check?.lang===P.lang)
  return (open?link('master/'+open.level,'master','primary'):'')+link('practice','practice')
 }
 if(Q.result)return results()
 if(Q.between)return '<div class="panel stack">'+sectionTitle()+'<small>'+t('Last section saved. Start when ready.|पिछला खंड सहेजा। तैयार होने पर शुरू करें।|Pichhla section save ho gaya. Ready ho toh start karo.|मागील विभाग जतन झाला. तयार असाल तेव्हा सुरू करा.')+'</small><b>'+Q.qs.length+' '+t('Questions|प्रश्न|Sawaal|प्रश्न')+' · '+(Q.timed?minutes[Q.qs[0].level][Q.section]+' '+t('min'):t('free'))+'</b>'+btn('beginSection','start','primary')+examControls()+'</div>'
 const {qs,index:n,kind,flags,answers,pieces}=Q,q=qs[n],x=answers[n],exam=kind==='exam',blind=exam||kind==='placement',locked=!blind&&x!=null
 let prompt='<div class="q" lang="ja">'+esc(q.prompt)+'</div>'
 if(q.audio)prompt+=btn('say:0:'+q.audio,'play','primary','volume-2')+'<small id="voiceStatus" role="status"></small>'
 let opts=''
 if(q.typed)opts='<form id="answer-form" class="stack"><input id="typed" required autocomplete="off" autocapitalize="off" lang="ja" aria-label="'+t('answer')+'" value="'+esc(x)+'" '+(locked?'disabled':'')+'>'+(locked?'':'<button class="primary">'+t('check')+'</button>')+'</form>'
 else if(q.tiles){
  const selected=pieces.map(z=>q.tiles[z]).join('')
  opts='<div class="panel jp">'+esc(selected||'…')+'</div><div class="wrap">'+q.tiles.map((v,j)=>btn('piece:'+j,v,'jp','',pieces.includes(j)||locked?'disabled':'')).join('')+'</div>'+(locked?'':'<div class="row">'+btn('undo','back','','undo-2')+btn('assemble','check','primary grow','',pieces.length!==q.tiles.length?'disabled':'')+'</div>')
 }else opts='<div class="stack">'+q.opts.map((v,j)=>answerButton('choose:'+j,v,'opt '+(x===v?'selected ':'')+(locked?(q.a===v?'success':v===x?'warn':''):''),'',locked?'disabled style="opacity:1"':'')).join('')+'</div>'
 let buttons=''
 if(exam){
   buttons='<div class="wrap">'+btn('jump:'+Math.max(0,n-1),'back','','',n?'':'disabled')+btn('flag','flag',flags[n]?'warn':'','flag')+(n<qs.length-1?btn('jump:'+(n+1),'next','primary grow'):'')+'</div><div class="wrap">'+qs.map((a,j)=>btn('jump:'+j,''+(j+1),'num '+(j===n?'chosen ':answers[j]?'success ':'')+(flags[j]?'warn':''),flags[j]?'flag':'')).join('')+'</div>'+btn('submit','submit','wide '+(n===qs.length-1?'primary':'')) 
 }else if(locked)buttons=feedback(q,x)+btn('advance',n===qs.length-1?'results':'next','primary')
 else if(!blind)buttons='<details><summary>'+t('hint')+'</summary><small>'+esc(q.tiles?t('Look for the final verb or です.|अंत में क्रिया या です देखें।|End mein verb ya です dhoondo.|शेवटी क्रियापद किंवा です शोधा.'):(q.a.length>1?t('First character|पहला अक्षर|Pehla character|पहिले अक्षर')+' · '+Array.from(q.a)[0]:t('Think about the role of the preceding word.|पहले वाले शब्द की भूमिका सोचें।|Pichhle word ka role socho.|आधीच्या शब्दाचे काम आठवा.')))+'</small></details>'
 return '<div class="panel stack">'+(Q.paper?sectionTitle():'')+'<div class="between">'+(Q.paper&&Q.section!==1?'':tag(q.kind))+'<b>'+(n+1)+' / '+qs.length+'</b>'+(Q.deadline?'<b id="clock" class="amber">'+displayTime()+'</b>':'')+'</div>'+bar(exam?Object.keys(answers).length:n+1,qs.length)+prompt+opts+buttons+(exam?examControls():'')+'</div>'
}
export function respond(x){
 if(!Q||Q.result||Q.between||typeof x!=='string'||!x.trim())return
 const n=Q.index,q=Q.qs[n]
 if(Q.kind==='exam'){if(Q.deadline&&timed()===0){finish();return}
 Q.answers[n]=x;save();refresh(true);return}
 if(Q.answers[n]!=null)return
 if(Q.kind==='master'&&Q.onAnswer&&!Q.onAnswer(n,x)){go(Q.from);return}
 Q.answers[n]=x
 if(Q.kind==='placement'){advance();return}
 const ok=correct(q,x)
 record(q,x,ok);save();refresh(true);answerSignal(ok)
}
function advance(){if(!Q||Q.result||Q.kind==='exam'||Q.answers[Q.index]==null)return;stop();if(Q.index===Q.qs.length-1)finish();else{Q.index++;Q.pieces=[];refresh()}}
export function quizAction(a,b){
 switch(a){
  case 'abandon':
   if(P.exam&&confirm(t('Discard this test without scoring it?|बिना अंक के यह टेस्ट छोड़ें?|Bina score ke test chhodna hai?|गुण न मोजता चाचणी सोडायची?'))){
    const level=P.exam.qs[0].level;stop();P.exam=null;Q=null;save();go('exams/'+level)
   }
   break
  case 'beginSection':
   if(!Q?.between)break
   Q.between=false
   Q.deadline=Q.timed?Date.now()+minutes[Q.qs[0].level][Q.section]*60000:0
   save();refresh()
   break
  case 'choose':respond(Q.qs[Q.index].opts[+b]);break
  case 'jump':if(Q?.qs[+b]&&!Q.result&&!Q.between){stop();Q.index=+b;save();refresh()}break
  case 'advance':advance();break
  case 'flag':Q.flags[Q.index]=!Q.flags[Q.index];save();refresh(true);break
  case 'submit':if(confirm(t('Submit including unanswered questions?|अनुत्तरित प्रश्नों सहित जमा करें?|Unanswered questions ke saath submit karein?|न सोडवलेल्या प्रश्नांसह जमा करायचे?')))finish();break
  case 'piece':Q.pieces.push(+b);refresh(true);break
  case 'undo':Q.pieces.pop();refresh(true);break
  case 'assemble':respond(Q.pieces.map(n=>Q.qs[Q.index].tiles[n]).join(''));break
  case 'flip':flash.back=true;refresh(true);break
  case 'rating':{
    if(!flash?.back||!flash.ids.length)break
    let id=flash.ids.shift()
    reviewCard(id,+b);flash.back=false;save();refresh();break
  }
  case 'pair':{
   if(!pairs||pairs.done.includes(+b%100))break
   const side=+b>=100?'b':'a';pairs[side]=+b%100
   if(pairs.a!=null&&pairs.b!=null){
    const yes=pairs.a===pairs.b,c=pairs.list[pairs.a]
    record({prompt:c.w[0],a:tr(c.w[2]),why:c.w[1],id:c.id+'@matching',level:group(c.lesson),kind:c.kind,lesson:c.lesson,card:c.id},tr(pairs.list[pairs.b].w[2]),yes)
    if(yes)pairs.done.push(pairs.a)
    else toast('retry')
    pairs.a=pairs.b=null;save();answerSignal(yes)
   }
   refresh(true);break
  }
  default:return false
 }
 return true
}
export function startCards(ids,from='cards'){
 if(!ids.length){toast('empty');return}
 flash={ids:[...new Set(ids)].slice(0,30),from,back:false};flash.total=flash.ids.length;go('flash')
}
export async function flashPage(){
 if(!flash||!flash.ids.length)return '<div class="panel stack center">'+t('done')+link(flash?.from||'cards','back','primary')+'</div>'
 const id=flash.ids[0],c=await card(id)
 if(!c){flash.ids.shift();return flashPage()}
 const [j,k,m]=c.w,detail=c.detail,can=P.cards[id]?.due>Date.now()
 const intervals=[0,1,2,3].map(r=>{let d=(can&&r?P.cards[id].due-Date.now():schedule(P.cards[id],r).interval*86400000)
 return d<86400000?Math.ceil(d/60000)+' '+t('min'):Math.ceil(d/86400000)+' '+t('days|दिन|din|दिवस')})
 return '<div class="stack"><div class="between">'+tag(c.kind)+'<b>'+(flash.total-flash.ids.length+1)+' / '+flash.total+'</b></div>'+bar(flash.total-flash.ids.length,flash.total)+'<div class="panel flash"><div class="jp" lang="ja">'+esc(j)+'</div>'+(flash.back?'<big>'+esc(tr(m))+'</big>'+(detail?(detail.char?'<small>'+esc([['音',detail.on],['訓',detail.kun]].filter(([,v])=>v&&v!=='—').map(([key,v])=>key+' '+v).join(' · '))+'</small>':'')+sentence(detail.compound||detail.examples[0],true):'<div class="row">'+esc(k)+audio(k)+'</div>'):'')+'</div>'+(flash.back?'<div class="double">'+['again','hard','good','easy'].map((k,n)=>btn('rating:'+n,t(k)+' · '+intervals[n],n===2?'primary':'')).join('')+'</div>'+(can?'<small>'+t('Early review keeps the due date unless you forget.|जल्दी दोहराने पर भूलने की स्थिति में ही तारीख बदलेगी।|Early review mein bhoolne par hi due date badlegi.|लवकर उजळणी केल्यास विसरलात तरच तारीख बदलेल.')+'</small>':''):btn('flip','Show answer|उत्तर दिखाएँ|Answer dekho|उत्तर पाहा','primary'))+'</div>'
}
export function startMatch(cs){
 const list=[]
 for(const c of shuffled(cs))if(!list.some(k=>tr(k.w[2])===tr(c.w[2]))&&list.length<5)list.push(c)
 if(list.length<2)return toast('empty')
 pairs={list,done:[],order:shuffled(list.map((_,n)=>n))};go('pairs')
}
export function pairPage(){
 if(!pairs||pairs.list.length===pairs.done.length)return '<div class="stack center">'+t('done')+link('practice','practice','primary')+'</div>'
 const side=b=>(b?pairs.order:pairs.list.map((_,n)=>n)).map(j=>answerButton('pair:'+(b?100+j:j),b?tr(pairs.list[j].w[2]):pairs.list[j].w[0],(pairs[b?'b':'a']===j?'selected ':'')+(pairs.done.includes(j)?'success':''),'',pairs.done.includes(j)?'disabled':'')).join('')
 return '<div class="double"><div class="stack">'+side(false)+'</div><div class="stack">'+side(true)+'</div></div>'
}
