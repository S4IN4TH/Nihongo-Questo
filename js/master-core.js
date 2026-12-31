import {schedule} from './core.js'

export const masterSkills=['meaning','reading','context','listening','writing']
export const kanjiGoals=[5,10,15,20]
const validID=id=>typeof id==='string'&&/^N[345]:k:[一-龯]$/u.test(id)
const time=v=>Number.isSafeInteger(v)&&v>=0
const plain=v=>v!=null&&typeof v==='object'&&!Array.isArray(v)

// The character owns the spaced interval. Remember the exact kana in
// each failed recall, even when the learner clears the mistake notebook.
const validCue=key=>/^(kon|kkun|word):[ぁ-ゖァ-ヶー.・-]{1,48}$/u.test(key)
export function recallKey(q){
 if(!q?.card||!validID(q.card))return ''
 const mode=q.id?.split('@')[1]
 const key=(mode==='kread'?'word':mode)+':'+q.a
 return validCue(key)?key:''
}
const validCues=map=>plain(map)&&Object.keys(map).length<=64&&Object.entries(map)
 .every(([key,info])=>validCue(key)&&plain(info)&&time(info.seen)&&typeof info.missed==='boolean')
export function validateMastery(map){
 if(!plain(map)||Object.keys(map).length>650)return false
 return Object.entries(map).every(([id,skills])=>validID(id)&&plain(skills)&&Object.keys(skills).length&&
  Object.entries(skills).every(([skill,s])=>masterSkills.includes(skill)&&plain(s)&&
   (!Object.hasOwn(s,'cues')||skill==='reading'&&validCues(s.cues))&&
   [s.first,s.seen,s.due,s.reps,s.lapses].every(time)&&s.first<=s.seen&&s.seen<s.due&&
   Number.isFinite(s.interval)&&s.interval>0&&Number.isFinite(s.ease)&&s.ease>=1.3&&s.ease<=3.2&&[0,1,2,3].includes(s.last)))
}

// A correct early preview is practice only. A genuine lapse can bring the next
// review forward immediately, but repeated taps cannot keep resetting its timer.
export function applyMastery(p,id,skill,rating,now=Date.now(),key=''){
 if(!validID(id)||!masterSkills.includes(skill)||![0,1,2,3].includes(rating)||!time(now))return false
 const map=p.mastery??={},skills=map[id]??={},old=skills[skill]
 const early=old&&old.due>now
 let cues=old?.cues
 if(skill==='reading'&&key&&validCue(key)){
  const prior=cues?.[key]
  if(prior?.seen>now||old?.seen>now||prior?.missed&&early&&rating>0)return false
  if(prior||Object.keys(cues||{}).length<64){
   cues={...cues,[key]:{seen:now,missed:rating===0||Boolean(prior?.missed&&(early||rating<2))}}
   if(old)old.cues=cues
  }
 }
 // An unrelated correct answer must never clear a missed compound. Keep
 // the remaining retry due until every missed cue has been recalled.
 if(old&&rating>0&&cues&&Object.values(cues).some(v=>v.missed))return false
 if(early&&(rating!==0||old.last===0||old.seen>now))return false
 const next=schedule(old,rating,now)
 if(rating===1)next.reps=old?.reps||0
 if(cues)next.cues=cues
 skills[skill]={...next,first:old?.first??(p.cards?.[id]?Math.min(now,oldReview(p.cards[id])):now),seen:now}
 return rating>=2
}

const unresolved=s=>!!s?.cues&&Object.values(s.cues).some(c=>c.missed)
export const secureSkill=s=>!!s&&s.reps>=2&&s.last>=2&&s.seen>s.first&&!unresolved(s)
export const isMastered=entry=>masterSkills.every(skill=>secureSkill(entry?.[skill]))
export const weakSkill=s=>!!s&&(s.last<2||s.lapses>0&&s.reps<2||unresolved(s))

function midnight(now,offset=0){
 const d=new Date(now)
 d.setHours(0,0,0,0)
 return d.setDate(d.getDate()+offset)
}
function oldReview(s){
 return s?Math.max(0,s.due-Math.round(s.interval*86400000)):0
}

// Daily introductions are shared across N5–N3. Reviews and tests stay in the
// selected level. Calendar boundaries use local time, including DST changes.
export function masterPlan(p,cards,now=Date.now()){
 const start=midnight(now),end=midnight(now,1),week=midnight(now,-6)
 const map=p.mastery||{},goal=kanjiGoals.includes(p.kanjiGoal)?p.kanjiGoal:15
 const introduced=Object.values(map).filter(skills=>{
  const first=Math.min(...Object.values(skills).map(s=>s.first))
  return first>=start&&first<end
 }).length
 const missed=new Map()
 for(const e of p.errors||[])if(e.card&&!missed.has(e.card)&&/@(?:kon|kkun|kread|word|type)(?:@|$)/.test(e.id))missed.set(e.card,e)
 const rows=cards.map(card=>{
  const skills=map[card.id]||{},legacy=p.cards?.[card.id],entries=Object.entries(skills)
  const seen=Math.max(oldReview(legacy),...entries.map(([,s])=>s.seen))
  const known=!!legacy||!!entries.length
  const pending=Object.entries(skills.reading?.cues||{}).filter(([,v])=>v.missed).sort((a,b)=>a[1].seen-b[1].seen)
  const [key,answer]=pending[0]?.[0].split(':')||[]
  const missedReading=key?{id:card.id+'@'+key,a:answer}:missed.get(card.id)
  const priority=([skill,s])=>(weakSkill(s)?100:0)+(skill==='reading'?10:0)+Math.min(s.lapses,8)
  const order=(a,b)=>priority(b)-priority(a)||a[1].due-b[1].due
  const weak=entries.filter(([,s])=>weakSkill(s)).sort(order).map(([k])=>k)
  const due=entries.filter(([,s])=>s.due<=now).sort(order).map(([k])=>k)
  // Legacy flashcards keep their existing date; no skill is inferred as passed.
  if(!entries.length&&legacy){
   const skill=missedReading?'reading':'meaning'
   if(weakSkill(legacy))weak.push(skill)
   if(legacy.due<=now)due.push(skill)
  }
  const focus=due[0]||weak[0]||masterSkills.find(k=>!skills[k])||
   entries.slice().sort((a,b)=>a[1].due-b[1].due)[0][0]
  const next=skills[focus]?.due??legacy?.due??0
  return {card,skills,seen,known,weak,due,focus,next,missedReading,mastered:isMastered(skills)}
 })
 const byNeed=(a,b)=>b.weak.length-a.weak.length||Number(b.weak.includes('reading'))-Number(a.weak.includes('reading'))||a.next-b.next
 const due=rows.filter(r=>r.due.length).sort(byNeed)
 const weak=rows.filter(r=>r.weak.length).sort(byNeed)
 const fresh=rows.filter(r=>!r.known).slice(0,Math.max(0,Math.min(5,goal-introduced)))
 const known=rows.filter(r=>r.known)
 const daily=known.filter(r=>r.seen>=start&&r.seen<end)
 const recent=known.filter(r=>r.seen>=week&&r.seen<end)
 const earlier=known.filter(r=>r.seen<week)
 const partial=known.filter(r=>masterSkills.some(k=>!r.skills[k])).sort((a,b)=>b.seen-a.seen)
 const upcoming=known.flatMap(r=>Object.entries(r.skills).map(([skill,s])=>({card:r.card,skill,due:s.due})))
  .filter(r=>r.due>now).sort((a,b)=>a.due-b.due)
 return {rows,known,goal,introduced,fresh,due,weak,daily,recent,earlier,partial,upcoming,start}
}
