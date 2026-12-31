// Forms are built locally. The source slot stays attached to the question
// after grading, so an older mistake still identifies the same learning item.
import {data,studyRows,kanjis,words,gapQ,readQ} from './content.js'
import {shuffled,clean,minutes} from './core.js'
import {t,tr} from './ui.js'

export const forms={
 N5:{count:10,vocab:21,readings:7,spell:5,grammar:8,stars:4,cloze:5,read:4,hear:4,sentences:18},
 N4:{count:10,vocab:28,readings:7,spell:5,grammar:10,stars:4,cloze:7,read:6,hear:4,sentences:22},
 N3:{count:15,vocab:35,readings:8,spell:6,grammar:10,stars:5,cloze:8,read:10,hear:0,sentences:26}
}
const labels=[
 'Easy|आसान|Aasaan|सोपे',
 'Easy to Moderate|आसान से मध्यम|Aasaan se medium|सोपे ते मध्यम',
 'Moderate|मध्यम|Medium|मध्यम',
 'Hard|कठिन|Mushkil|कठीण',
 'Advanced and Exam-Ready|उन्नत और परीक्षा की तैयारी|Advanced aur exam ki taiyaari|प्रगत आणि परीक्षेची तयारी'
]
const pad=n=>String(n).padStart(2,'0')
export function difficulty(level,num){
 const spec=Object.hasOwn(forms,level)&&forms[level]
 if(!spec||!Number.isInteger(num)||num<1||num>spec.count)throw Error('Unknown paper')
 return Math.ceil(num/(spec.count/labels.length))
}
export function paperTitle(level,num){
 const band=difficulty(level,num)
 return level+' · '+t('Set|सेट|Set|संच')+' '+pad(num)+' · '+band+'/5 '+t(labels[band-1])
}
const unique=(rows,key)=>{
 const seen=new Set()
 return rows.filter(r=>{const v=clean(key(r));if(!v||seen.has(v))return false;seen.add(v);return true})
}
function choices(a,rest){
 const options=[a],seen=new Set([clean(a)])
 for(const x of rest){
  const k=clean(x)
  if(!k||seen.has(k))continue
  seen.add(k);options.push(x)
  if(options.length===4)return shuffled(options)
 }
 throw Error('Insufficient distinct choices for '+a)
}

// Rank only within a level and task. Count the material to process, clauses,
// contrasts, conditions, sequencing and negation. These are practice bands,
// not a learner's predicted ability or an estimate of a scaled JLPT score.
const textLoad=s=>clean(s).length+2*(s.match(/[、。？！]/g)||[]).length+
 5*(s.match(/けれど|けど|ところが|しかし|でも|それなのに|のに|一方|ただし|場合|なら|たら|れば|限り|だけ|しか|より|までに|てから|前に|後で|なく|ない|ません|ずに|ため|ので|わけ|はず|が、/g)||[]).length
const passageLoad=b=>textLoad(b.text||b.lines.map(x=>x[1]).join(''))+
 b.items.reduce((n,[question,key])=>n+textLoad(question)+textLoad(key),0)
const gapLoad=l=>textLoad(l.gap[0])+l.gap[1].length+
 l.gap[2].filter(x=>x.length===l.gap[1].length||x[0]===l.gap[1][0]).length*2
const readLoad=l=>textLoad(l.read[0])+clean(l.read[0]).length+textLoad(l.read[2])+textLoad(l.read[3])
const phraseLoad=([,,parts])=>textLoad(parts.join(''))+parts.length
function plan(b,ks){
 const {count,vocab,readings,spell,grammar,stars,cloze,read,hear,sentences}=forms[b.level]
 const width=count/labels.length
 const sets=Array.from({length:count},()=>({}))
 const strokes=new Map(ks.map(k=>[k.char,k.count]))
 const wordLoad=({w:[j,k]})=>k.length*3+[...j].reduce((n,c)=>n+(/[一-龯々]/u.test(c)?(strokes.get(c)||10):0),0)
 // Sort by demand, splitting neighbours across the two or three parallel
 // forms in each band. The original source index still encodes its v1 ID.
 function distribute(name,pool,size,load,start=0){
  const items=pool.slice(start*count,(start+size)*count).map((item,index)=>({item,index,load:load(item)}))
  if(items.length!==size*count)throw Error('Incomplete '+name+' pool')
  items.sort((a,b)=>a.load-b.load||a.index-b.index)
  for(let form=0;form<count;form++){
   const from=Math.floor(form/width)*width*size+form%width
   sets[form][name]=Array.from({length:size},(_,i)=>items[from+i*width])
  }
 }
 distribute('reading',b.vocab,readings,wordLoad)
 distribute('spelling',b.vocab,spell,wordLoad,readings)
 distribute('meaning',b.vocab,vocab-readings-spell,wordLoad,readings+spell)
 distribute('grammar',b.rows,grammar,gapLoad)
 distribute('stars',b.stars,stars,phraseLoad)
 distribute('cloze',b.gaps,cloze,phraseLoad)
 distribute('read',b.rows,read,readLoad)
 if(b.articles)distribute('article',b.articles,1,passageLoad)
 distribute('notice',b.notices,1,passageLoad)
 distribute('dialogue',b.conversations,1,passageLoad)
 distribute('hear',b.rows,hear,l=>textLoad(l.read[1])+textLoad(l.read[2]),read)
 distribute('listen',b.examples,sentences,x=>textLoad(x.ex[1]))
 // A written task must never supply the transcript of a listening question
 // in that paper. Prefer a swap within the band, then the nearest valid cue.
 const written=sets.map(s=>new Set([...s.stars,...s.cloze].map(({item:[id,n]})=>clean(b.units.get(id).examples[n][1]))))
 const conflicts=(i,x)=>written[i].has(clean(x.item.ex[1]))
 for(const [i,s] of sets.entries())for(const [j,x] of s.listen.entries()){
  if(!conflicts(i,x))continue
  let best,minimum=Infinity
  for(const [m,other] of sets.entries()){
   if(m===i||conflicts(m,x))continue
   for(const [k,y] of other.listen.entries()){
    if(conflicts(i,y))continue
    const cost=Math.abs(x.load-y.load)+1000*Math.abs(Math.floor(i/width)-Math.floor(m/width))
    if(cost<minimum){minimum=cost;best={other,k}}
   }
  }
  if(!best)throw Error('No independent listening cue')
  s.listen[j]=best.other.listen[best.k]
  best.other.listen[best.k]=x
 }
 return sets
}
let previous
async function bank(level){
 if(previous?.level===level)return previous
 const [rows,ks,phrases,notices,conversations,cues,articles]=await Promise.all([
  studyRows(level),kanjis(level),data('phrases'),data('notices'),data('comprehension'),data('paper-cues'),level==='N3'?data('articles'):null])
 const units=new Map(rows.map(r=>[r.id,r]))
 const vocab=unique(words(rows.filter(x=>x.words)).filter(c=>/[一-龯々]/u.test(c.w[0])),c=>c.w[1])
 const examples=cues[level].map(([id,n])=>id==='k'?{ex:ks[n].example,lesson:''}:{ex:units.get(id).examples[n],lesson:id})
 const b={level,units,rows,vocab,examples,...phrases[level],notices:notices[level],conversations:conversations[level],articles}
 b.sets=plan(b,ks)
 return previous=b
}
const reading='Choose the reading|सही उच्चारण चुनें|Sahi reading chuno|योग्य वाचन निवडा'
const spelling='Choose the spelling|सही वर्तनी चुनें|Sahi spelling chuno|योग्य लेखन निवडा'
const meaning='Choose the meaning|अर्थ चुनें|Matlab chuno|अर्थ निवडा'
const star='Which part belongs at ★ in the example?|उदाहरण में ★ पर क्या आएगा?|Example mein ★ par kya aayega?|उदाहरणात ★ च्या जागी काय येईल?'
const heard='What did you hear?|आपने क्या सुना?|Kya suna?|काय ऐकलं?'
// Context fixes a specific sense when the bare written form has alternatives.
const contexts={
 私:'私は学生です。',人:'あの人はだれですか。',方:'あの方は先生です。',本:'本を読みます。',何か:'何か食べますか。',
 時:'午前九【じ】です。',何分:'駅まで【なんぷん】かかりますか。',家:'ここが私の【いえ】です。',
 今日:'今日は学校へ行きます。',間:'机といすの間です。',中:'箱の中にあります。',上:'机の上に本があります。',下:'いすの下にいます。',
 空:'空が青いです。',風:'風が強いです。',楽:'このいすは楽です。',床:'床をふきます。',空く:'昼すぎには電車が空く。',夕べ:'夕べはよく眠れました。',
 額:'額に汗をかいた。',縁:'友人の紹介で縁ができた。',最中:'会議の最中に電話が鳴った。',吐く:'気分が悪くて食べた物を吐く。',
 目下:'目下の人にも丁寧に話す。',実:'木に赤い実がなっている。',番:'次は私の番です。',役:'劇で父の役を演じる。',
 盛る:'皿にご飯を盛る。',一方:'兄は朝型だ。一方、弟は夜型だ。',見方:'問題の見方を変えよう。',都:'京都は日本の古い都です。'
}
// Increase the similarity of distractors across bands. Use Japanese
// features so switching teaching language does not change the intended task.
function near(pool,value,answer,band,script=false){
 const pattern=new Set(answer)
 const ranked=pool.map(x=>{
  const v=value(x)
  let same=0
  for(const c of v)if(pattern.has(c))same++
  return [x,(same+1)/(1+Math.max(v.length,answer.length))-.05*Math.abs(v.length-answer.length)]
 })
 ranked.sort((a,b)=>b[1]-a[1])
 // Short script answers have many ties with zero shared characters.
 // Move into the closer end of that list earlier than for sentences.
 const start=Math.floor(ranked.length*(script?(5-band)**2/40:(5-band)/10))
 return ranked.slice(start).concat(ranked.slice(0,start)).map(x=>x[0])
}
function word(c,index,b,band){
 const [j,k,m]=c.w,a=tr(c.w[index])
 const context=contexts[j]
 const cue=index===0?k+' ('+tr(m)+')':j
 const prompt=t([spelling,reading,meaning][index])+' · '+cue+(context?'\n'+(index===0?context.replace(j,'【'+k+'】'):context):'')
 const offset=b.vocab.indexOf(c)
 const pool=Array.from({length:100},(_,n)=>b.vocab[(offset+n*17+1)%b.vocab.length])
 const field=index===1?1:0
 const ranked=near(pool,x=>x.w[field],c.w[field],band,index!==2)
 const opts=index===2?translatedChoices(c.w,ranked.map(x=>x.w)):choices(a,ranked.map(x=>x.w[index]))
 return {kind:'words',lesson:c.lesson,card:c.id,prompt,a,opts,why:j+' · '+k+' · '+tr(m)+(context?' · '+context.replace('【'+k+'】',j):'')}
}
// Some different Japanese prompts permit equivalent translations. Keep
// these contrasts for grammar and script work, never as rival meanings.
const related=[
 /^明日は早く起き/,/^高.{1,3}物が必ずしも/,/手を洗/,/^(講演|演説)$/,
 /^(習慣|慣習)$/, /^(眺める|見つめる)$/, /^(見直す|改める)$/,
 /^(家主|大家)$/, /^(変わる|変化)$/, /^(方法|やり方)$/, /^(交通費|運賃)$/,
 /^(思い出|記憶)$/, /^(違う|異なる)$/, /^(回復|治る)$/, /^(決心|意志)$/,
 /^(不快|不愉快|不満)$/, /^(教員|教師|先生)$/, /^(選択|選ぶ)$/, /^(資料|教材)$/
]
function translatedChoices(key,pool){
 const selected=[key]
 for(const next of pool){
  if(next===key||selected.some(x=>related.some(re=>re.test(x[0])&&re.test(next[0]))))continue
  // Select one concept set for all four teaching languages. Reject glosses
  // that collapse to the same answer in any of them.
  if(selected.some(x=>x[2].some((m,i)=>{
   const a=clean(m),b=clean(next[2][i])
   return a===b||Math.min(a.length,b.length)>=3&&(a.includes(b)||b.includes(a))
  })))continue
  selected.push(next)
  if(selected.length===4)return shuffled(selected.map(x=>tr(x[2])))
 }
 throw Error('Insufficient contrast for '+key[0])
}
// Keep polite/plain equivalents, optional particles and interchangeable
// obligation expressions out of each other's translation-guided gaps.
const sameEnding=[
 ['しれない','しれません'],['そうだ','そうです'],['なります','なりました'],
 ['いいよ','いいです','いいですね'],['起きなければならない','起きなくてはいけません'],
 ['できない','できません'],['いかない','いきません'],['ありました','あります'],
 ['取ります','取った'],['多い','ある'],['動かない','いかない'],['着いた','届いていた']
]
// An opening constraint resolves mobile adverbials and object/topic order.
// Most stars can be solved directly from syntax without an extra cue.
const startWith=[
 '駅の隣に','本屋へ本を','食事の前に','犬と猫と','家族の中で','朝起きて','出かける前に','母',
 '会議の前に','妹は一人で','寮では十時に','一度も海外に','早めに切符を','夏に免許を','隣の人が','妹に折り紙の','監督は選手に','母は私に',
 '帰り道は行きほど','小さな屋台に','どうして靴に','田中さんは午後に','店長は鍵が','ベランダから','弟はうれしそうな','少女は悲しそうに','明日は水族館を','最近は夜に',
 '録音している最中に','辞書を引かずに','留守の間に','母が昼寝をしている','高価な物が','努力がすぐに','大雨で川が','私にとって','店長は新人に','交流を通じて',
 '部長の代わりに','彼は重い','読みかけの小説を','急に風が','案内係は客に','夏には祖父母の','まず本人に','外見だけで','開館前に','勝手に合鍵を',
 '駅の近くに','夜から','西日本から','駅を中心に','費用に関して','手続きをする際に','発表者に代わって','社長に代わって','この機械は','新しい発電方法が',
 '仕事を通して','海外の読者向けに','妹は急に','家賃を振り込むついでに','ここから五分おきに','高い物が'
]
function phrase([id,index,parts],isStar,b,band){
 const l=b.units.get(id),ex=l.examples[index]
 const pos=isStar?2:parts.length-1,a=parts[pos]
 const cue=tr(ex[2])
 let opts,prompt
 if(isStar){
  // Japanese permits several topic/adjunct orders. Anchor the opening
  // where a second natural order could put a different piece at the star.
  const first=startWith.find(x=>parts.slice(0,2).join('').startsWith(x))
  const lead=first?t('Start with|शुरुआत करें|Shuruaat karo|सुरुवात करा')+' 「'+first+'」\n':''
  prompt=t(star)+'\n'+cue+'\n'+lead+parts.map((x,n)=>n>=4?x:n===2?' ★ ':' ＿ ').join('')+'。'
  opts=choices(a,parts.slice(0,4))
 }else{
  prompt=cue+'\n'+parts.slice(0,-1).join('')+'（　）。'
  const endings=near(b.gaps,x=>x[2].at(-1),a,band).map(x=>x[2].at(-1))
  opts=choices(a,endings.filter(x=>!sameEnding.some(group=>group.includes(a)&&group.includes(x))))
 }
 return {kind:'grammar',lesson:id,card:id+':g',prompt,a,opts,why:ex[0]+' · '+cue+' · '+l.rule+' · '+tr(l.explain)}
}
function comprehension(block,listen=false){
 const audio=listen?block.lines.map(x=>x[1]).join('／'):''
 const transcript=listen?block.lines.map(x=>x[0]).join(' '):block.text
 return block.items.map(([question,a,wrong,reason])=>({
  kind:listen?'listen':'reading',audio,prompt:(listen?'':block.text+'\n\n')+question,a,opts:choices(a,wrong),
  why:Array.isArray(reason)?tr(reason)+(listen?' · '+transcript:''):t('Evidence from the notice|सूचना में देखें|Notice mein dekho|सूचनेतील पुरावा')+' · '+reason
 }))
}
function listen({ex,lesson},b,band){
 const [jp,audio,m]=ex,a=tr(m)
 const ranked=near(b.examples,x=>x.ex[1],audio,band)
 const opts=translatedChoices(ex,ranked.map(x=>x.ex))
 return {kind:'listen',lesson,prompt:t(heard),audio,a,opts,why:jp+' · '+audio+' · '+a}
}
export async function paper(level,num,timed=true){
 const band=difficulty(level,num),spec=forms[level],b=await bank(level),s=b.sets[num-1]
 const sections=[[],[],[]]
 function add(section,items,make){
  const out=sections[section],offset=out.length
  for(const {item,index} of items){
   const qs=[make(item)].flat()
   const source=pad(index%spec.count+1),pos=offset+Math.floor(index/spec.count)*qs.length
   for(const [n,q] of qs.entries())out.push({...q,level,id:level+'-'+source+'-'+(section+1)+'-'+pad(pos+n+1)})
  }
 }
 add(0,s.reading,x=>word(x,1,b,band))
 add(0,s.spelling,x=>word(x,0,b,band))
 add(0,s.meaning,x=>word(x,2,b,band))
 add(1,s.grammar,l=>{
  const q=gapQ(l)
  q.why=q.prompt.replace('＿',q.a)+' · '+q.why
  return q
 })
 add(1,s.stars,x=>phrase(x,true,b,band))
 add(1,s.cloze,x=>phrase(x,false,b,band))
 add(1,s.read,x=>readQ(x))
 if(s.article)add(1,s.article,x=>comprehension(x))
 add(1,s.notice,x=>comprehension(x))
 add(2,s.dialogue,x=>comprehension(x,true))
 add(2,s.hear,x=>readQ(x,true))
 add(2,s.listen,x=>listen(x,b,band))
 // Shuffle only after assigning IDs. Leave multi-item blocks together.
 sections[0]=shuffled(sections[0])
 sections[1].splice(0,spec.grammar,...shuffled(sections[1].slice(0,spec.grammar)))
 sections[2].splice(2+spec.hear,spec.sentences,...shuffled(sections[2].slice(2+spec.hear)))
 return {qs:sections[0],opts:{topic:paperTitle(level,num),paper:num,section:0,past:[],upcoming:sections.slice(1),timed,between:false,deadline:timed?Date.now()+minutes[level][0]*60000:0}}
}
