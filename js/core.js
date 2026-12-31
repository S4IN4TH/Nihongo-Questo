import {validateMastery} from './master-core.js'
export const stages=['F','N5','N4','N3'], minutes={N5:[20,40,30],N4:[25,55,35],N3:[30,70,40]}
export const DEFAULT_VOICE='nq:m001'
export const DEFAULT_RATE=.75
export const AUDIO_RATES=[.5,DEFAULT_RATE,1,1.25]
// Before the speed setting was versioned every new profile stored 1×.
// Once migrated, an explicit selection of 1× must survive every restart.
export function upgradeSpeed(p){
 if(!p||Object.hasOwn(p,'speedVersion'))return p
 return {...p,speedVersion:1,rate:p.rate===1||p.rate===undefined?DEFAULT_RATE:p.rate}
}
export function fresh(){
 return {schema:1,learner:"",ready:false,lang:0,kanjiGoal:15,kanjiSessions:{},mastery:{},soundFeedback:true,vibration:true,stage:'F',goal:'N5',date:'',duration:30,priority:'mix',voice:DEFAULT_VOICE,speedVersion:1,rate:DEFAULT_RATE,theme:'dark',ruby:true,roman:true,calm:false,done:{},skip:{},marks:{},cards:{},days:{},stats:{},errors:[],history:[],resume:{},lastLesson:'',xp:0,exam:null}
}
export const clock=(offset=0)=>{let d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function targetRange(today=clock()){
 const [y,m,d]=today.split('-').map(Number)
 const day=Math.min(d,new Date(y+50,m,0).getDate())
 return [today,[y+50,m,day].map(v=>String(v).padStart(2,'0')).join('-')]
}
export function targetAllowed(value,today=clock()){
 if(!value)return true
 const [min,max]=targetRange(today)
 return /^\d{4}-\d{2}-\d{2}$/.test(value)&&value>=min&&value<=max&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value
}
export const dayDiff=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000)
export const pct=(n,d)=>d?Math.round(100*n/d)+'%':'—'
export const shuffled=l=>{let a=l.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function schedule(old,r,now=Date.now()){
 // A lapse re-enters learning. Use actual elapsed time only for the overdue bonus.
 let {ease=2.5,interval=0,reps=0,lapses=0,due=now}=old||{}
 const late=Math.max(0,(now-due)/86400000)
 let next
 if(r===0){reps=0;lapses++;ease-=.2;next=10/1440}
 else {
   if(r===1){ease-=.15;next=reps?Math.max(1,Math.round(interval*1.2)):30/1440}
   if(r===2)next=!reps?1:reps===1?3:Math.max(2,Math.round((interval+late*.25)*ease))
   if(r===3){next=!reps?4:Math.max(5,Math.round((interval+late*.5)*ease*1.3));ease+=.15}
   if(next>=1) reps++
 }
 return {ease:Math.min(3.2,Math.max(1.3,ease)),interval:next,reps,lapses,due:now+Math.round(next*86400000),last:r}
}
export function plan(duration,focus,weak,due,missed,urgent){
 const weights={lesson:5,words:3,kanji:3,grammar:3,listen:3,review:3}
 if(weights[focus])weights[focus]+=3
 if(weights[weak])weights[weak]+=2
 if(due)weights.review+=Math.min(6,1+Math.floor(due/8))
 if(missed)weights.review+=3
 if(urgent)weights.lesson+=2
 let rest=duration-6,sum=Object.values(weights).reduce((a,b)=>a+b),result={}
 const keys=Object.keys(weights)
 for(const k of keys)result[k]=1+Math.floor(rest*weights[k]/sum)
 let more=duration-Object.values(result).reduce((a,b)=>a+b)
 keys.sort((a,b)=>(rest*weights[b]%sum)-(rest*weights[a]%sum)).slice(0,more).forEach(k=>result[k]++)
 return result
}
export const clean=s=>String(s??'').normalize('NFKC').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).toLowerCase().replace(/[\s.,?!。、！？「」『』]/gu,'')
export const correct=(q,x)=>x!=null&&[q.a,...q.alt||[]].some(y=>clean(y)===clean(x))
export function progressStreak(days){
 const list=Object.keys(days).filter(k=>days[k].xp>0).sort()
 let best=0,run=0,prev=''
 for(const k of list){run=dayDiff(k,prev)===1?run+1:1;best=Math.max(best,run);prev=k}
 return {best,current:prev&&dayDiff(clock(),prev)<=1?run:0,last:prev}
}
export const nameOf=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/gu,' ').trim().replace(/\s+/gu,' '):''
export function validated(raw){
 const plain=x=>x&&typeof x==='object'&&!Array.isArray(x)
 const safe=(x,depth=0)=>{if(depth>24)throw Error('Invalid depth');if(!x||typeof x!=='object')return
 for(const k in x){if(['__proto__','prototype','constructor'].includes(k))throw Error('Unsafe key');safe(x[k],depth+1)}}
 const n=x=>Number.isFinite(x)&&x>=0&&x<=Number.MAX_SAFE_INTEGER
 const int=x=>Number.isSafeInteger(x)&&x>=0
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x
 const bools=x=>plain(x)&&Object.values(x).every(v=>typeof v==='boolean')
 const str=x=>typeof x==='string'
 const strings=(x,fields)=>fields.every(k=>x[k]==null||str(x[k]))
 const score=x=>plain(x)&&int(x.n)&&int(x.hit)&&x.n>=x.hit
 const check=x=>{if(!x)throw Error('Invalid backup')}
 safe(raw);check(plain(raw)&&raw.schema===1)
 raw=upgradeSpeed(raw)
 const p=fresh()
 for(let k in p){if(k==='exam'||(['learner','voice','lastLesson','soundFeedback','vibration','kanjiGoal','kanjiSessions','mastery'].includes(k)&&!Object.hasOwn(raw,k)))continue
   let a=raw[k];check(typeof a===typeof p[k]&&(Array.isArray(p[k])?Array.isArray(a):typeof p[k]!=='object'||plain(a)));p[k]=a}
 check([5,10,15,20].includes(p.kanjiGoal)&&validateMastery(p.mastery))
 for(const [level,s] of Object.entries(p.kanjiSessions)){
  check(stages.slice(1).includes(level)&&plain(s)&&date(s.date)&&s.level===level&&
    ([1,2,3,4,5,'due','weak'].includes(s.stage))&&Array.isArray(s.ids)&&
    s.ids.length<=(s.stage==='weak'?20:5)&&int(s.index)&&s.index<s.ids.length&&
    new Set(s.ids).size===s.ids.length&&s.ids.every(id=>str(id)&&id.startsWith(level+':k:')&&/^N[345]:k:[一-龯]$/u.test(id)))
 }
 check(p.learner.length<=48&&(!p.lastLesson||/^(?:F|N[345])-\d{2,3}$/.test(p.lastLesson)))
 p.learner=nameOf(p.learner)
 // Earlier installs stored an empty selection until the first explicit choice.
 if(!p.voice.trim())p.voice=DEFAULT_VOICE
 check([0,1,2,3].includes(p.lang)&&stages.includes(p.stage)&&stages.slice(1).includes(p.goal)&&Number.isInteger(p.duration)&&p.duration>=6&&p.duration<=360&&p.speedVersion===1&&AUDIO_RATES.includes(p.rate)&&['light','dark'].includes(p.theme)&&n(p.xp)&&(!p.date||/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&Number.isFinite(Date.parse(p.date))))
 check(['mix','lesson','words','grammar','kanji','review','listen'].includes(p.priority))
 check((!p.date||date(p.date))&&bools(p.marks)&&bools(p.skip)&&Object.values(p.done).every(date))
 for(const c of Object.values(p.cards)) check(plain(c)&&['due','interval','ease'].every(k=>n(c[k]))&&int(c.reps)&&int(c.lapses)&&[0,1,2,3].includes(c.last))
 for(const [k,d] of Object.entries(p.days))check(date(k)&&plain(d)&&n(d.seconds)&&n(d.xp)&&bools(d.tasks)&&int(d.answers)&&int(d.reviews))
 for(const [k,x] of Object.entries(p.stats))check(/^(F|N[345])\|[a-z]+$/i.test(k)&&score(x))
 for(const e of p.errors)check(plain(e)&&str(e.id)&&str(e.prompt)&&str(e.a)&&stages.includes(e.level)&&str(e.kind)&&strings(e,['lesson','input','card','audio','why','date']))
 for(const h of p.history)check(score(h)&&plain(h.breakdown)&&stages.includes(h.level)&&Object.values(h.breakdown).every(score)&&strings(h,['date','topic','attempt']))
 const list=qs=>Array.isArray(qs)&&qs.length>0&&qs.length<=120&&qs.every(q=>
  plain(q)&&str(q.id)&&str(q.prompt)&&str(q.a)&&str(q.why)&&stages.slice(1).includes(q.level)&&
  ['words','kanji','grammar','reading','listen'].includes(q.kind)&&strings(q,['card','lesson','audio'])&&
  !q.typed&&!q.tiles&&!q.alt&&Array.isArray(q.opts)&&q.opts.length>=2&&q.opts.length<=6&&q.opts.every(str)&&q.opts.includes(q.a))
 const part=y=>plain(y)&&list(y.qs)&&plain(y.answers)&&Object.entries(y.answers).every(([i,v])=>/^\d+$/.test(i)&&y.qs[i]?.opts.includes(v))
 for(const [level,s] of Object.entries(p.kanjiSessions))if(s.check!=null){
  const x=s.check
  check(typeof s.stage==='number'&&part(x)&&x.qs.length<=2*s.ids.length&&
    str(x.attempt)&&/^[a-f0-9]{24}$/.test(x.attempt)&&[0,1,2,3].includes(x.lang)&&
    x.qs.every(q=>q.level===level&&s.ids.includes(q.card)&&q.id.startsWith(q.card+'@')&&
      ['meaning','reading','listening','context'].includes(q.masterSkill)&&
      ['kanji','listen'].includes(q.kind)&&strings(q,['afterAudio']))&&
    Object.keys(x.answers).every((k,i)=>k===String(i)))
 }
 if(raw.exam!=null){
  const x=raw.exam
  check(strings(x,['attempt'])&&(!x.attempt||x.attempt.length<=100))
  check(p.ready&&part(x)&&x.kind==='exam'&&!x.result&&int(x.index)&&x.index<x.qs.length&&bools(x.flags)&&n(x.deadline)&&str(x.topic))
  if(x.paper){
   check(int(x.paper)&&x.paper>0&&x.paper<=(x.qs[0].level==='N3'?15:10)&&int(x.section)&&x.section<=2&&typeof x.timed==='boolean'&&typeof x.between==='boolean')
   check(Array.isArray(x.past)&&x.past.length===x.section&&x.past.every(part)&&Array.isArray(x.upcoming)&&x.upcoming.length===2-x.section&&x.upcoming.every(list))
  }else check(!x.upcoming&&!x.past&&!x.between)
  const qs=[...x.qs,...(x.past||[]).flatMap(s=>s.qs),...(x.upcoming||[]).flat()]
  check(qs.every(q=>q.level===x.qs[0].level)&&qs.length<=120)
  p.exam=x
 }
 for(const [id,v] of Object.entries(p.resume))check(/^(?:F|N[345])-R?\d{2,3}$/.test(id)&&Number.isInteger(v)&&v>=0&&v<6)
 return p
}
