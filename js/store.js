import {recallKey} from './master-core.js'
import {day,apply,scheduleCard,reconcile} from './changes.js'
import {fresh,clock,nameOf,validated} from './core.js'
export let P=fresh(),db=null,active='',profiles=[]
let saving=0,locked=false,epoch=0,revision=0,lastSaved=''
const key=id=>'profile/'+id
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('')
// Routing and learner data commit together. A tab left open before a switch
// must never overwrite the next learner's progress, including on pagehide.
function transaction(fn,mode='readwrite'){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('state',mode),s=tx.objectStore('state')
  let result,error
  // Do not hold the full profile in a completed transaction's callbacks.
  const release=()=>{tx.oncomplete=tx.onabort=null;result=error=undefined}
  tx.oncomplete=()=>{resolve(result);release()}
  tx.onabort=()=>{reject(error||tx.error||Error('interrupted'));release()}
  const get=(id,then)=>{
   const req=s.get(id)
   req.onsuccess=()=>{req.onsuccess=null;try{then(req.result)}catch(e){error=e;tx.abort()}}
  }
  fn(s,get,value=>result=value)
 })
}
function look(i){
 if(!i||active!==i.active||epoch!==i.epoch||revision!==(i.revision||0)){
  setTimeout(()=>refreshShared(),0)
  throw Error('Profile changed in another tab')
 }
}
function adopt(i,p){
 pending=[];active=i.active;epoch=i.epoch;revision=i.revision||0;profiles=i.rows;P=p;lastSaved=JSON.stringify(P);locked=false
}
// The state store and schema stay compatible with existing installations.
// Mirror the current record and directory in the SAME transaction. Keep a
// separate pre-migration / pre-restore snapshot that autosave cannot replace.
const mirror=id=>'mirror/'+id,previous=id=>'previous/'+id
export let recovered=false
function putIndex(s,i){s.put(i,'profiles');s.put(i,'profiles-copy')}
function putProfile(s,id,p){s.put(p,key(id));s.put(p,mirror(id))}
function erase(s,id){for(const field of [key,mirror,previous])s.delete(field(id))}
function local(raw){
 if(!raw||raw.schema!==1)throw Error('Unsupported profile')
 const p=validated(raw)
 if(!p.ready&&(p.learner||p.xp||p.history.length||['done','cards','resume','stats'].some(k=>Object.keys(p[k]).length)))p.ready=true
 return {...raw,...p}
}
function loadProfile(s,get,id,done){
 function load(n){
  get([key,mirror,previous][n](id),raw=>{
   if(raw?.schema>1)throw Error('A newer version is required')
   let p
   try{p=local(raw)}catch(error){
    if(n===2)throw error
    return load(n+1)
   }
   const migrated=JSON.stringify(p)!==JSON.stringify(raw)
   if(n){recovered=true;putProfile(s,id,p)}
   else if(migrated){s.put(raw,previous(id));putProfile(s,id,p)}
   else s.put(p,mirror(id))
   done(p,migrated||!!n)
  })
 }
 load(0)
}
function validIndex(i){
 return i&&Array.isArray(i.rows)&&i.rows.length&&i.rows.every(r=>typeof r?.id==='string'&&/^[a-z0-9_-]+$/i.test(r.id)&&typeof r.name==='string')&&
  !new Set(i.rows.map(r=>r.id)).has('')&&new Set(i.rows.map(r=>r.id)).size===i.rows.length&&i.rows.some(r=>r.id===i.active)&&Number.isSafeInteger(i.epoch)
}
export async function init(){
 db?.close();db=null;recovered=false
 const conn=await new Promise((resolve,reject)=>{
  const op=indexedDB.open('nihongo-quest')
  let expired=false
  const fail=()=>{expired=true;reject(op.error||Error('Storage blocked'))}
  const timeout=setTimeout(()=>{expired=true;reject(Error('Storage timeout'))},12000)
  op.onupgradeneeded=()=>{if(!op.result.objectStoreNames.contains('state'))op.result.createObjectStore('state')}
  op.onsuccess=()=>{clearTimeout(timeout);if(expired)op.result.close();else resolve(op.result)}
  op.onerror=()=>{clearTimeout(timeout);fail()}
  op.onblocked=()=>{clearTimeout(timeout);expired=true;reject(Error('DB blocked'))}
 })
 db=conn
 conn.onversionchange=()=>{conn.close();if(db===conn){db=null;window.dispatchEvent(new Event('staleprofile'))}}
 const [index,p]=await transaction((s,get,done)=>get('profiles',original=>{
  const use=i=>loadProfile(s,get,i.active,(data,changed)=>{
   if(changed||i!==original)i.revision=(i.revision||0)+1
   i.rows.find(r=>r.id===i.active).name=data.learner
   putIndex(s,i);done([i,data])
  })
  if(validIndex(original))return use(original)
  get('profiles-copy',copy=>{
   if(validIndex(copy)){recovered=true;return use(copy)}
   // Only enumerate local keys if both directories are missing.
   const req=s.getAllKeys()
   req.onsuccess=()=>{
    const ids=[...new Set(req.result.filter(k=>/^(profile|mirror|previous)\/[a-z0-9_-]+$/i.test(k)).map(k=>k.split('/')[1]))]
    if(ids.length){
     recovered=true
     const rows=[]
     const collect=j=>loadProfile(s,get,ids[j],p=>{
      rows.push({id:ids[j],name:p.learner})
      if(j+1<ids.length)return collect(j+1)
      use({rows,active:ids.includes(original?.active)?original.active:ids[0],epoch:Date.now()})
     })
     return collect(0)
    }
    get('personal',old=>{
     if(!old&&(original||copy))throw Error('Missing learner records')
     const p=old?local(old):fresh(),id=uid()
     const index={active:id,epoch:1,rows:[{id,name:p.learner}]}
     if(old){s.put(old,previous(id));s.delete('personal')}
     putProfile(s,id,p);putIndex(s,index);done([index,p])
    })
   }
  })
 }))
 adopt(index,p);connect()
}
export async function snapshot(){
 if(!db||!active)return null
 return transaction((s,get,done)=>get(previous(active),raw=>done(raw?local(raw):null)),'readonly')
}
let pending=[],channel,notifyTimer,watching=false
const channelName='nihongo-quest.tab.v1',tab=uid()
function send(kind){
 const msg={kind,tab,epoch,revision,at:Date.now()}
 try{
  if(channel)channel.postMessage(msg)
  else window.localStorage?.setItem(channelName,JSON.stringify(msg))
 }catch{}
}
function signal(name,detail){
 if(typeof window.dispatchEvent!=='function')return
 window.dispatchEvent(typeof CustomEvent==='function'?new CustomEvent(name,{detail}):new Event(name))
}
let audioAt=0
function inbound(msg){
 if(!msg||msg.tab===tab)return
 if(msg.kind==='audio'){
  if(msg.at>audioAt||msg.at===audioAt&&msg.tab>tab)signal('nqaudiostop')
  return
 }
 if(msg.kind==='progress'&&msg.epoch===epoch&&msg.revision<=revision)return
 clearTimeout(notifyTimer)
 notifyTimer=setTimeout(()=>{if(!locked&&db)refreshShared()},70)
}
function connect(){
 if(watching)return
 watching=true
 if(window.BroadcastChannel)try{
  channel=new window.BroadcastChannel(channelName)
  channel.onmessage=e=>inbound(e.data)
  channel.unref?.()
 }catch{}
 if(!channel)window.addEventListener('storage',storageMessage)
 window.addEventListener('nqaudiostart',audioMessage)
 for(const name of activityEvents)window.addEventListener(name,engaged,{passive:true})
}
const storageMessage=e=>{if(e.key===channelName&&e.newValue)try{inbound(JSON.parse(e.newValue))}catch{}}
const audioMessage=()=>{audioAt=Date.now();send('audio')}
export function disconnect(){
 clearTimeout(notifyTimer);channel?.close();channel=null;db?.close();db=null;watching=false
 window.removeEventListener?.('storage',storageMessage)
 window.removeEventListener?.('nqaudiostart',audioMessage)
 for(const name of activityEvents)window.removeEventListener?.(name,engaged)
}
function updateView(old,changedProfile=false){
 signal('profilesync',{changedProfile,ready:old.ready!==P.ready,exam:!old.exam!==!P.exam,
  preferences:old.lang!==P.lang||old.theme!==P.theme||old.voice!==P.voice||old.rate!==P.rate||old.ruby!==P.ruby||old.calm!==P.calm})
}
function reflect(data){
 if(P.exam&&data.exam&&data.exam.attempt===P.exam.attempt){
  Object.assign(P.exam,data.exam);data.exam=P.exam
 }
 Object.assign(P,data)
}
export const refreshShared=()=>save(true)
export async function save(force=false){
 if(!db||locked)return false
 if(!force&&!saving&&!pending.length&&JSON.stringify(P)===lastSaved)return true
 saving++
 try{
  const result=await transaction((s,get,done)=>get('profiles',i=>{
   if(!validIndex(i))throw Error('Cannot read directory')
   const before=lastSaved,mine=JSON.stringify(P),count=pending.length
   const different=i.active!==active||i.epoch!==epoch
   if(different){
    // A switch/restore is a barrier. Never replay edits on a different person.
    return loadProfile(s,get,i.active,data=>done({i,data,barrier:true,dirty:mine!==before}))
   }
   const concurrent=revision!==(i.revision||0)
   const write=raw=>{
    const dirty=mine!==before||count
    if(!dirty&&!concurrent)return done({same:true})
    const base=JSON.parse(before),wanted=JSON.parse(mine)
    const events=pending.slice(0,count)
    let data
    if(!dirty)data=local(raw)
    else if(concurrent||count)data=reconcile(base,wanted,concurrent?local(raw):JSON.parse(before),events,i)
    else data=wanted
    if(dirty){
     if(data.learner&&i.rows.some(r=>r.id!==active&&r.name.toLowerCase()===data.learner.toLowerCase()))throw Error('Duplicate learner')
     i.rows.find(x=>x.id===active).name=data.learner
     i.revision=(i.revision||0)+1
     putProfile(s,active,data);putIndex(s,i)
    }
    done({i,data,concurrent,dirty,mine,count})
   }
   if(concurrent)get(key(active),write)
   else write()
  }))
  if(result.same)return true
  const {i,data,barrier,concurrent,dirty,mine,count}=result
  const old={...P}
  if(barrier){
   adopt(i,data);updateView(old,true);return !dirty
  }
  pending.splice(0,count)
  profiles=i.rows;revision=i.revision||0;lastSaved=JSON.stringify(data)
  if(lastSaved!==mine){
   // Keep actions that occurred while the IndexedDB commit was in flight.
   const recent=JSON.stringify(P)
   const current=recent===mine?data:reconcile(JSON.parse(mine),JSON.parse(recent),data,pending.slice(),{active})
   reflect(current)
  }
  if(dirty)send('progress')
  if(concurrent||lastSaved!==mine)updateView(old)
  return true
 }catch(e){signal('saveerror',{reason:e.message});return false}finally{saving--}
}
export async function replace(next){
 if(!db||locked)throw Error('Storage unavailable')
 const start=active,guard=epoch
 if(!await refreshShared()||locked||active!==start||guard!==epoch)throw Error('Profile changed')
 locked=true
 try{
  const index=await transaction((s,get,done)=>get('profiles',i=>{
   look(i);next=validated(next)
   next.learner=uniqueName(next.learner,i.rows.filter(x=>x.id!==active))
   i.rows.find(x=>x.id===active).name=next.learner
   s.put(P,previous(active));i.epoch++;putProfile(s,active,next);putIndex(s,i);done(i)
  }))
  adopt(index,next);send('switch')
 }finally{locked=false}
}
function uniqueName(value,rows){
 let v=nameOf(value).slice(0,48),n=2
 const base=v
 while(rows.some(r=>r.name.toLowerCase()===v.toLowerCase()))v=base.slice(0,39)+' ('+(n++)+')'
 return v
}
export async function switchTo(id,{add=[],select=0,remove=false}={}){
 if(!db||locked)throw Error('Storage unavailable')
 const start=active,guard=epoch
 if(!await refreshShared()||locked||active!==start||guard!==epoch)throw Error('Profile changed')
 locked=true
 try{
  const [i,p]=await transaction((s,get,done)=>get('profiles',i=>{
   look(i)
   if(!remove&&add.length&&i.rows.length===1&&!P.learner&&!P.ready&&!P.xp&&!P.exam&&
      ['done','resume','marks','cards','days','stats','skip','history','errors'].every(k=>!Object.keys(P[k]).length)){
    i.rows=[];erase(s,active)
   }else if(remove){
    i.rows=i.rows.filter(r=>r.id!==active);erase(s,active)
    id=i.rows[0]?.id
    if(!id)add=[fresh()]
   }else{
    i.rows.find(x=>x.id===active).name=P.learner;putProfile(s,active,P)
   }
   for(const [n,copy] of add.entries()){
    const name=uniqueName(copy.learner,i.rows),k=uid()
    putProfile(s,k,{...copy,learner:name});i.rows.push({id:k,name})
    if(n===select)id=k
   }
   if(!i.rows.some(r=>r.id===id))throw Error('Unknown learner')
   loadProfile(s,get,id,p=>{
    i.active=id;i.epoch++;putIndex(s,i);done([i,p])
   })
  }))
  adopt(i,p);send('switch')
 }finally{locked=false}
}
export async function addLearner(value){
 const name=nameOf(value)
 if(!name||name.length>48||profiles.some(r=>r.name.toLowerCase()===name.toLowerCase()))throw Error('Name')
 return switchTo(null,{add:[{...fresh(),ready:true,learner:name,lang:P.lang}]})
}
export const removeLearner=()=>switchTo(null,{remove:true})
export const exportCurrent=()=>JSON.parse(JSON.stringify(P))
export async function exportEveryone(){
 if(!await refreshShared())throw Error('Save failed')
 return transaction((_,get,done)=>get('profiles',i=>{
  look(i)
  const result={type:'NihongoQuest-profiles',version:1,active:i.rows.findIndex(r=>r.id===active),learners:[]}
  for(const [pos,row] of i.rows.entries())get(key(row.id),v=>{
   if(!v)throw Error('Missing learner')
   result.learners[pos]=local(v)
  })
  done(result)
 }),'readonly')
}
export function readArchive(raw){
 if(raw?.type!=='NihongoQuest-profiles')return {add:[validated(raw)],select:0}
 if(raw.version!==1||!Array.isArray(raw.learners)||!Number.isInteger(raw.active)||raw.active<0||raw.active>=raw.learners.length)throw Error('Invalid archive')
 return {add:raw.learners.map(validated),select:raw.active}
}
export async function importCopies(raw){
 return switchTo(null,readArchive(raw))
}
export const today=()=>day(P,clock())
function action(event){
 const e={...event,now:Date.now(),date:clock()}
 if(db&&active)pending.push(e)
 apply(P,e)
}
export function earn(amount,lesson){action({type:'award',amount,lesson,key:lesson?'lesson:'+lesson:''})}
export function reviewCard(id,r,skill=''){action({type:'review',id,r,skill,key:'review:'+id+':'+skill})}
export const due=()=>Object.keys(P.cards).filter(k=>P.cards[k].due<=Date.now()).sort((a,b)=>P.cards[a].due-P.cards[b].due)
export function rate(id,r){scheduleCard(P,id,r,Date.now())}
export function record(q,x,ok,exam=false){
 const cue=recallKey(q)
 action({type:'answer',q,x,ok,exam,key:exam?'':'q:'+q.id+(cue?'|'+cue:'')})
}
export function attemptId(){return uid()}
let activity=0,lastTick=Date.now()
export function track(enabled){
 const now=Date.now()
 if(activity&&now-activity<75000&&document.visibilityState==='visible'&&document.hasFocus?.()!==false&&enabled&&now-lastTick<20000){
   today().seconds+=(now-lastTick)/1000;save()
 }
 lastTick=now
}
const activityEvents=['click','input','pointerdown','scroll','keydown']
const engaged=()=>activity=Date.now()
