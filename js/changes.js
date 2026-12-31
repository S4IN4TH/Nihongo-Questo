// IDB serializes writers. A second writer replays only the study events and
// form fields it changed since its last known revision, never a stale profile.
import {schedule,correct} from './core.js'
import {applyMastery,recallKey} from './master-core.js'
export const day=(p,date)=>p.days[date]??={seconds:0,xp:0,answers:0,reviews:0,tasks:{}}
const same=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)
export function scheduleCard(p,id,r,now){
 const old=p.cards[id]
 if(!old||old.due<=now||r===0)p.cards[id]=schedule(old,r,now)
}
export function apply(p,e){
 const {date,now}=e,d=day(p,date)
 let amount=e.amount||0
 if(e.type==='review'){
  scheduleCard(p,e.id,e.r,now);d.reviews++
  const credit=!e.skill||applyMastery(p,e.id,e.skill,e.r,now)
  amount=credit?2:0
 }
 if(e.type==='answer'){
  const {q,ok,x}=e,key=q.level+'|'+q.kind,stat=p.stats[key]??={hit:0,n:0}
  stat.n++;d.answers++
  if(ok){stat.hit++;amount=5}else{
   amount=1
   p.errors.unshift({id:q.id,prompt:q.prompt,kind:q.kind,level:q.level,a:q.a,why:q.why,lesson:q.lesson||'',input:x||'',date,card:q.card||'',audio:q.audio||q.afterAudio||''})
   p.errors.length=Math.min(500,p.errors.length)
  }
  if(q.card){
   scheduleCard(p,q.card,ok?2:0,now)
   if(q.card.includes(':k:')){
    const skill=q.masterSkill||(q.kind==='listen'?'listening':q.id.includes('@kcontext')?'context':/@(kkun|kon|kread)/.test(q.id)?'reading':'meaning')
    const credit=applyMastery(p,q.card,skill,ok?2:0,now,skill==='reading'?recallKey(q):'')
    if(q.masterSkill&&!credit)amount=0
   }
  }
 }
 d.xp+=amount;p.xp+=amount
}
function patch(base,mine,out){
 for(const k of new Set([...Object.keys(base),...Object.keys(mine)])){
  if(same(base[k],mine[k]))continue
  if(!Object.hasOwn(mine,k))delete out[k]
  else out[k]=mine[k]
 }
}
function copyChanges(base,mine,out,fields){
 for(const name of fields)if(!same(base[name],mine[name]))out[name]=mine[name]
}
function notes(old,ours,remote){
 const keys=new Set(ours.map(x=>JSON.stringify(x)))
 const erased=new Set(old.filter(x=>!keys.has(JSON.stringify(x))).map(x=>JSON.stringify(x)))
 return erased.size?remote.filter(x=>!erased.has(JSON.stringify(x))):remote
}
function mergeExam(base,mine,out){
 const prev=base.exam,edit=mine.exam,current=out.exam
 if(same(prev,edit))return
 if(!prev){if(!current)out.exam=edit;return}
 if(!current||current.attempt!==prev.attempt||current.section!==prev.section)return
 if(!edit){out.exam=null;return}
 if(edit.section!==prev.section){
  const past=edit.past.at(-1)
  if(past){const combined={...current.answers};patch(prev.answers,past.answers,combined);past.answers=combined}
  out.exam=edit
  return
 }
 for(const k of ['answers','flags'])patch(prev[k],edit[k],current[k])
 // Never restart a timer already begun in another window.
 if(prev.between&&!current.between)return
 copyChanges(prev,edit,current,['index','deadline','between'])
}
// Recent receipts stay in the local directory. XP is derived from operations,
// never from adding two whole profile totals. A completed exam is idempotent
// even when a suspended tab submits after the short receipt window.
export function reconcile(base,mine,out,events,index,now=Date.now()){
 if(!base.ready&&out.ready)return out
 const finishing=mine.history.length>base.history.length?mine.history[0]:null
 const staleExam=base.exam&&(!out.exam||out.exam.attempt!==base.exam.attempt||out.exam.section!==base.exam.section)
 const duplicate=finishing&&(staleExam||out.history.some(h=>h.attempt&&h.attempt===finishing.attempt))
 const receipts=new Map((index.recent||[]).filter(([,time])=>time>now-3500))
 if(!events.length&&base.xp!==mine.xp&&out.xp!==base.xp)throw Error('Conflicting raw progress')
 if(events.length===0){
  copyChanges(base,mine,out,['xp'])
  for(const k of ['cards','stats'])patch(base[k],mine[k],out[k])
  for(const id of Object.keys(mine.mastery))patch(base.mastery[id]||{},mine.mastery[id],out.mastery[id]??={})
 }
 copyChanges(base,mine,out,['ready','learner','lang','stage','goal','date','duration','priority','voice','rate','theme','ruby','roman','calm','lastLesson','soundFeedback','vibration','kanjiGoal'])
 // Treat the guided position as one cursor per level. A stale tab cannot
 // erase another tab's newer batch, or roll back any card's recall history.
 for(const level of ['N5','N4','N3']){
  if(!same(base.kanjiSessions[level],out.kanjiSessions[level]))continue
  if(mine.kanjiSessions[level])out.kanjiSessions[level]=mine.kanjiSessions[level]
  else delete out.kanjiSessions[level]
 }
 for(const k of ['marks','skip','resume'])patch(base[k],mine[k],out[k])
 for(const [date,v] of Object.entries(mine.days)){
  const d=day(out,date),old=base.days[date]
  if(same(v,old))continue
  patch(old?.tasks||{},v.tasks,d.tasks)
  d.seconds+=Math.max(0,v.seconds-(old?.seconds||0))
  if(!events.length)for(const k of ['answers','reviews','xp'])d[k]+=v[k]-(old?.[k]||0)
 }
 out.errors=notes(base.errors,mine.errors,out.errors)
 if(!duplicate&&finishing){
  // Include answers from the other tab received before the final submission.
  const start=events.length-(base.exam?.qs?.length||0)
  const other=out.exam
  if(base.exam&&other&&start>=0){
   for(const [j,value] of Object.entries(other.answers)){
    const event=events[start+Number(j)]
    if(!event?.q||event.q.id!==other.qs[j].id||event.x!==base.exam.answers[j])continue
    const ok=correct(event.q,value),delta=Number(ok)-Number(event.ok)
    finishing.hit+=delta;finishing.breakdown[event.q.kind].hit+=delta
    event.ok=ok;event.x=value
   }
  }
  out.history.unshift(finishing)
 }
 if(!duplicate)mergeExam(base,mine,out)
 for(const e of events){
  if(e.exam&&duplicate)continue
  if(e.lesson&&out.done[e.lesson])continue
  const id=e.key&&index.active+'|'+e.key
  if(id&&receipts.has(id)&&Math.abs(e.now-receipts.get(id))<3000)continue
  if(id)receipts.set(id,e.now)
  apply(out,e)
 }
 index.recent=[...receipts].slice(-160)
 for(const [k,v] of Object.entries(mine.done))if(base.done[k]!==v&&!out.done[k])out.done[k]=v
 return out
}
