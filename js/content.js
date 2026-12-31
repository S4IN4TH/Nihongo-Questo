import {t,tr} from './ui.js'
import {readingCue,readingNote} from './reading.js'
import {P} from './store.js'
import {shuffled,stages,clean} from './core.js'
import {catalog} from './catalog.js'
let queue=new Map()
export function data(name){
 if(!/^[A-Za-z0-9-]+$/.test(name))throw Error('Invalid data file')
 if(!queue.has(name)){
   if(queue.size>=4)queue.delete(queue.keys().next().value)
   const path='./data/'+name+'.json'
   const request=(async()=>{
    let failure
    for(let attempt=0;attempt<2;attempt++){
     const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000)
     try{
      const r=await fetch(path,{signal:controller.signal,cache:attempt?'reload':'default'})
      if(!r.ok)throw Error('Missing '+name)
      return await r.json()
     }catch(e){failure=e}
     finally{clearTimeout(timer)}
     try{
      const r=await globalThis.caches?.match(path)
      if(r?.ok)return await r.json()
     }catch{}
    }
    throw Object.assign(new Error('Lesson file unavailable: '+name,{cause:failure}),{asset:path})
   })()
   queue.set(name,request)
   request.catch(()=>{if(queue.get(name)===request)queue.delete(name)})
 }
 const hit=queue.get(name)
 // The learner's current level stays hot. Evict the least recently used
 // module when changing lessons, library, practice and exam sections.
 queue.delete(name);queue.set(name,hit)
 return hit
}
export const group=id=>id.split('-')[0]
export const lessons=l=>data(l)
export const kanjis=l=>catalog[l]?.kanji?data('kanji-'+l):Promise.resolve([])
// Keep additional reading and grammar practice out of the numbered lesson path.
export const supplements=level=>Object.keys(catalog[level]?.supplements||{}).length?data(level+'-plus'):Promise.resolve([])
export const studyRows=async level=>[...await lessons(level),...await supplements(level)]
export const lesson=async id=>typeof id==='string'&&/^(?:F|N[345])-R?\d{2,3}$/.test(id)?(await (id.includes('-R')?supplements:lessons)(group(id))).find(l=>l.id===id):undefined
export const lessonURL=id=>id.includes('-R')?'entry/'+id+':g':'lesson/'+id+'/1'
export const sequence=()=>stages.flatMap(l=>catalog[l].ids)
export function nextLesson(){
 const ids=sequence(),n=ids.findIndex(id=>group(id)===P.stage)
 if(ids.includes(P.lastLesson)&&!P.skip[P.lastLesson]&&!P.done[P.lastLesson])return P.lastLesson
 return ids.slice(n).find(id=>!P.done[id]&&!P.skip[id])||ids.find(id=>!P.done[id]&&!P.skip[id])||ids[n]
}
export const words=ls=>ls.flatMap(l=>l.words.map(w=>({w,id:l.id+':w:'+w[0],lesson:l.id,kind:l.kana?'kana':'words',kana:l.kana?(/[ァ-ヺ]/.test(w[0])?'カタカナ':'ひらがな'):null,topic:l.title})))
export const grammar=l=>({id:l.id+':g',lesson:l.id,kind:'grammar',w:[l.rule,l.examples[0][1],l.explain],detail:l})
export const kanji=(k,level)=>({id:level+':k:'+k.char,kind:'kanji',w:[k.char,k.compound[1],k.meaning],detail:k})
export async function card(id){
 const [unit,type,key]=id.split(':')
 if(!stages.includes(group(unit)))return
 if(type==='k'){const k=(await kanjis(unit)).find(k=>k.char===key);if(k)return kanji(k,unit);return}
 const l=await lesson(unit)
 if(!l)return
 return type==='g'?grammar(l):words([l]).find(x=>x.id===id)
}
// Share read-only cards and their word/search indices for the lifetime of
// a level's data. A WeakMap lets the browser release an evicted level.
const kanjiPools=new WeakMap()
export async function pool(level,kind){
 if(kind==='kanji'){
  const rows=await kanjis(level)
  if(!kanjiPools.has(rows))kanjiPools.set(rows,Object.freeze(rows.map(k=>kanji(k,level))))
  return kanjiPools.get(rows)
 }
 const ls=await lessons(level)
 if(kind==='grammar')return [...ls,...await supplements(level)].filter(l=>!l.kana).map(grammar)
 return words(ls).filter(x=>kind==='all'||kind===x.kind)
}
const note=(w)=>w[0]+' · '+w[1]+' — '+tr(w[2])
function choices(a,wrong){let seen=new Set([clean(a)]),out=[a]
 for(let v of shuffled(wrong)){if(!v||seen.has(clean(v)))continue;seen.add(clean(v));out.push(v);if(out.length===4)break}
 return shuffled(out)
}
// Keep okurigana visible. Filter other valid forms of the target before
// drawing distractors, including alternate uses of punctuation and kana.
export function kanjiReadings(k,kind){
 const forms=k.readings?.[kind]?.map(v=>v[0])||k[kind]?.split('、')||[]
 return forms.filter(v=>v&&v!=='—'&&/[ぁ-ゖァ-ヺ]/u.test(v))
}
const bareReading=v=>clean(v.replace(/[.・-]/gu,''))
function kanjiPractice(c,all,mode){
 const k=c.detail,kind=mode==='kon'?'on':'kun'
 const q={id:c.id+'@'+mode,kind:'kanji',card:c.id,level:group(c.id.split(':')[0])}
 if(mode==='kon'||mode==='kkun'){
  const options=kanjiReadings(k,kind),valid=new Set(options.map(bareReading))
  const a=shuffled(options)[0],wrong=all.flatMap(x=>kanjiReadings(x.detail,kind)).filter(r=>!valid.has(bareReading(r)))
  const cue=readingCue(k.char,a)
  return {...q,prompt:t(mode)+' · '+k.char,a,opts:choices(a,wrong),why:k.char+' · '+options.join('、')+readingNote(cue),afterAudio:cue?.[1]}
 }
 const examples=k.vocabulary||[k.compound]
 if(mode==='kvocab'){
  const w=shuffled(examples)[0],a=tr(w[2])
  return {...q,id:q.id+'@'+w[0],prompt:w[0]+' · '+w[1],a,opts:choices(a,all.filter(x=>x.id!==c.id&&x.detail.compound[0]!==w[0]).map(x=>tr(x.detail.compound[2]))),why:note(w),afterAudio:w[1]}
 }
 const [w,x]=shuffled(contextPairs(k))[0]
 return {...q,id:q.id+'@'+w[0],prompt:x[0]+'\n\n'+w[0]+' → ？',a:w[1],
  opts:choices(w[1],all.filter(v=>v.detail.compound[0]!==w[0]).map(v=>v.detail.compound[1])),
  why:note(w)+'\n'+note(x),afterAudio:x[1]}
}
function contextPairs(k){
 if(k.contextForms?.length)return k.contextForms.map(([row,n])=>[row,k.examples[n]])
 return (k.vocabulary||[k.compound]).flatMap(w=>(k.examples||[k.example])
  .filter(x=>x[0].includes(w[0])&&clean(x[1]).includes(clean(w[1]))).map(x=>[w,x]))
}
export function wordQ(c,all,mode='words'){
 if(['kon','kkun','kvocab','kcontext'].includes(mode))return kanjiPractice(c,all,mode)
 const [j,k,m]=c.w,kan=c.kind==='kanji',obj=kan?c.detail.compound:c.w
 let kind=mode==='words'?c.kind:mode
 const q={id:c.id+'@'+mode,kind,card:c.id,lesson:c.lesson||'',level:group(c.id.split(':')[0]),prompt:j,a:tr(m),why:kan?note(obj)+' · '+tr(c.detail.memo):note(c.w)}
 let map=x=>tr(x.w[2])
 if(mode==='type'||mode==='dictation'){
   q.prompt=mode==='type'?t('Type the reading|उच्चारण लिखें|Reading likho|वाचन लिहा')+' · '+obj[0]:t('dictation')
   q.a=obj[1];q.alt=mode==='dictation'?[obj[0]]:[];q.typed=true
   if(mode==='dictation'){
    q.audio=obj[1]
    // Identical readings can have more than one valid spelling in a context-free dictation.
    q.alt=all.filter(x=>clean(x.w[1])===clean(obj[1])).map(x=>x.w[0])
   }
 }else if(mode==='translation'){
   q.prompt=tr(m);q.a=j;map=x=>x.w[0]
   all=all.filter(x=>clean(tr(x.w[2]))!==clean(q.prompt)&&(!c.kana||c.kana===x.kana))
   if(c.kana)q.prompt=c.kana+' · '+q.prompt
 }else if(mode==='listen'){
   q.prompt=t('Which meaning did you hear?|सुने हुए शब्द का अर्थ चुनें|Sune hue word ka matlab chuno|ऐकलेल्या शब्दाचा अर्थ निवडा');q.audio=k
   all=all.filter(x=>clean(x.w[1])!==clean(k))
 }else if(mode==='kread'){
   q.kind='kanji';q.prompt=obj[0];q.a=obj[1];map=x=>x.detail.compound[1]
 }
 if(!q.typed){
  // Draw a small pool rather than shuffling thousands of meanings on each item.
  const sample=all.length>80?Array.from({length:24},()=>all[Math.floor(Math.random()*all.length)]):all
  const makeOptions=xs=>choices(q.a,xs.filter(x=>x.id!==c.id&&x.w[0]!==j).map(map))
  q.opts=makeOptions(sample)
  if(q.opts.length<4&&sample!==all)q.opts=makeOptions(all)
 }
 return q
}
export function gapQ(l){
 const [prompt,a,no,why]=l.gap
 return {id:l.id+':gap',level:group(l.id),lesson:l.id,kind:l.kana?'kana':'grammar',card:l.kana?undefined:l.id+':g',prompt,a,opts:choices(a,no),why:tr(why)+' · '+l.rule}
}
export function readQ(l,audio=false){
 const [body,k,prompt,a,no,why]=l.read
 return {id:l.id+(audio?':hear':':read'),kind:audio?'listen':'reading',level:group(l.id),lesson:l.id,prompt:(audio?'':body+'\n\n')+prompt,a,audio:audio?k:'',opts:choices(a,no),why:tr(why)+' · '+body}
}
export function exampleQ(l,n,all,audio=false){
 const ex=l.examples[n]
 const q={id:l.id+':ex'+n+(audio?'s':'t'),kind:audio?'listen':'translation',lesson:l.id,level:group(l.id),prompt:audio?t('listen'):ex[0],a:tr(ex[2]),audio:audio?ex[1]:'',why:note(ex)+' · '+tr(l.tip||l.explain)}
 q.opts=choices(q.a,all.flatMap(z=>z.examples.map(e=>tr(e[2]))))
 return q
}
export function chapter(l,ls){
 const all=words(ls).filter(x=>x.kind===(l.kana?'kana':'words')),batch=shuffled(words([l])).slice(0,l.kana?7:4).map((c,n)=>wordQ(c,all,n%2?'translation':'words'))
 return shuffled([...batch,gapQ(l),exampleQ(l,1,ls),readQ(l)])
}
export async function build(level,kind,limit=10,filterIDs=null){
 let ls=await lessons(level),batch=[]
 const take=list=>shuffled(list).slice(0,limit)
 if(kind==='contrast'){
   const pairs=(await data('contrasts')).filter(p=>p.level===level)
   batch=pairs.flatMap(row=>row.uses.map(([a,j,k,lesson])=>({
    id:lesson+':contrast:'+a,level,kind:'words',card:lesson+':w:'+a,lesson,
    prompt:j.replace(a,'（　）'),a,opts:shuffled(row.uses.map(u=>u[0])),
    why:j+' · '+tr(row.explain),afterAudio:k
   })))
 }else if(kind==='grammar'||kind==='reading'||kind==='hear'||kind==='section'){
   const rows=[...ls,...await supplements(level)].filter(x=>kind!=='grammar'||!x.kana)
   batch=kind==='section'?[...take(rows.filter(x=>!x.kana)).slice(0,Math.ceil(limit*.6)).map(gapQ),...take(rows).slice(0,Math.floor(limit*.4)).map(l=>readQ(l))]:
   take(rows).map(l=>kind==='grammar'?gapQ(l):readQ(l,kind==='hear'))
 }else if(kind==='listen'||kind==='translationEx'){
   ls=await studyRows(level)
   batch=take(ls.flatMap(l=>l.examples.map((_,n)=>[l,n]))).map(([l,n])=>exampleQ(l,n,ls,kind==='listen'))
 }else if(kind==='mix'){
   for(const k of ['words','grammar','reading','kanji',...(level==='F'?['kana']:[])])batch.push(...await build(level,k,Math.ceil(limit/3)))
 }else if(kind==='particle'||kind==='verb'||kind==='correction'||kind==='order'){
   const rows=await data('drills')
   batch=take(rows[kind]).map((r,n)=>{
     const [id,prompt,a,others,why]=r
     return {id,level:'N5',kind,prompt:tr(prompt),a,why:tr(why),...(kind==='order'?{tiles:shuffled(others)}:{opts:choices(a,others)})}
   })
 }else{
   let all=await pool(level,['kread','kanji','kon','kkun','kcontext','kvocab'].includes(kind)?'kanji':kind==='kana'?'kana':'words')
   if(kind==='kon'||kind==='kkun')all=all.filter(c=>kanjiReadings(c.detail,kind==='kon'?'on':'kun').length)
   if(kind==='kcontext')all=all.filter(c=>contextPairs(c.detail).length)
   const chosen=filterIDs?all.filter(c=>filterIDs.includes(c.id)):all
   batch=take(chosen).map(c=>wordQ(c,all,kind))
 }
 return shuffled(batch).slice(0,limit)
}
export async function placement(){
 const list=[]
 for(let lv of stages){
   const ls=await lessons(lv)
   if(lv==='F')list.push(...await build(lv,'kana',3),gapQ(ls.at(-1)))
   else for(let v of [.1,.35,.6,.85])list.push(gapQ(ls[Math.floor(ls.length*v)]))
 }
 return list
}
export function advice(qs,answers,check){
 for(let level of stages){
  const set=qs.filter(q=>q.level===level)
  if(set.filter(q=>check(q,answers[qs.indexOf(q)])).length<Math.ceil(set.length*.75))return level
 }
 return 'N3'
}
