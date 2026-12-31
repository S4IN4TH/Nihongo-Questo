import {forms,paper,paperTitle} from './papers.js'
import {P,due} from './store.js'
import {t,tr,esc,link,btn,iconbtn,tag,head,list,sentence,audio,bar,tab,select,choices,empty,jp,$,i,toast,tile,sym} from './ui.js'
import {studyRows,lessonURL,data,lessons,lesson,kanjis,nextLesson,sequence,words,grammar,kanji,pool,card,build,group} from './content.js'
import {catalog} from './catalog.js'
import {stages,clean,pct,minutes,shuffled} from './core.js'
import {voices,voiceHelp,Speech,play,recognize} from './audio.js'
import {levelTabs,table} from './learn.js'
import {weakness} from './personal.js'
import {startQuiz,startCards,breakdownHTML,bonusText} from './quiz.js'
const grid=items=>'<div class="tiles">'+items.map(k=>tile(k,k)).join('')+'</div>'
const drill=(k,l,n=k)=>btn('drill:'+k+':'+l,n,'left',sym[n]||sym[k])
const promptVoice=()=>voices().length?'':'<div class="stack">'+head('noVoice')+voiceHelp()+link('voice','voice')+'</div>'
export function practice(l){
 return '<div class="stack">'+levelTabs('practice',l)+link('master/'+(l==='F'?'N5':l),'master','left','pen-line')+btn('drill:mix:'+l,'mix','primary','shuffle')+
 '<div class="tiles">'+['cards','errors','listen','talk','write','speak'].map(k=>tile(k+(k==='listen'||k==='write'?'/'+l:''),k,k==='cards'?t('due')+' · '+due().length:'')).join('')+'</div>'+head('library')+'<div class="panel">'+['words','kanji','grammar','kana','book'].map(k=>list(k,k+'/'+l)).join('')+'</div>'+head('practice',tag(l))+'<div class="double nest">'+['words','grammar','reading','translation','type','matching',...(l==='F'?['kana']:['contrast']),...(catalog[l].kanji?['kanji','kread','kon','kkun','kvocab','kcontext']:[])].map(k=>drill(k,l,k==='kread'?'Kanji readings|कांजी पढ़ें|Kanji readings|कांजी वाचन':k)).join('')+'</div>'+head('N5 · '+t('practice'))+grid(['verb','particle','order','correction'])+list('sensei')+'</div>'
}
export async function trainer(k){
 const d=await data('drills')
 return '<div class="stack"><div class="panel stack">'+tag('N5')+drill(k,'N5','start')+'</div>'+(k==='verb'?await table():'')+'<div class="panel">'+d[k].slice(0,k==='verb'?6:12).map(([id,p,a,_,why])=>'<details class="line" style="display:block"><summary>'+esc(tr(p))+'</summary><b class="pink">'+esc(a)+'</b><p>'+esc(tr(why))+'</p></details>').join('')+'</div></div>'
}
function phrases(kana){
 const parts=(kana.match(/[^。！？!?]+[。！？!?]?/g)||[]).filter(s=>/[ぁ-んァ-ン]/.test(s))
 return parts.length<2?'':parts.map((s,n)=>btn('say:0:'+s,t('Line|वाक्य|Line|वाक्य')+' '+(n+1),'','volume-2')).join('')
}
export async function listening(l){
 const ls=await studyRows(l)
 return '<div class="stack">'+levelTabs('listen',l)+promptVoice()+(voices().length?'<div class="double nest">'+drill('listen',l)+drill('hear',l,'Comprehension|सुनकर समझें|Sunkar samjho|ऐकून समजा')+drill('dictation',l)+link('voice','voice')+'</div>':'')+
 '<div class="panel">'+ls.map(z=>'<div class="line"><div class="grow"><b>'+esc(tr(z.title))+'</b><details><summary>'+t('transcript')+'</summary><p class="jp">'+esc(z.read[0])+'</p><small>'+esc(z.read[1])+'</small><div class="wrap">'+phrases(z.read[1])+'</div>'+btn('read:'+z.id,'reading')+'</details></div>'+audio(z.read[1])+'</div>').join('')+'</div></div>'
}
let dialogue,expected
export async function speak(index,line,mode){
 const scenes=await data('talk')
 if(index===undefined)return '<div class="stack">'+(mode==='speak'?'<p>'+t('Choose a scene to shadow the speakers and try a reply.|आवाज़ के साथ बोलने और जवाब देने के लिए प्रसंग चुनें।|Scene chuno, saath bolo aur reply try karo.|सोबत बोलण्यासाठी आणि उत्तर देण्यासाठी प्रसंग निवडा.')+'</p>':'')+'<div class="tiles">'+scenes.map((s,n)=>tile(mode+'/'+n+'/'+(mode==='talk'?0:1),tr(s.title),s.lines[0][0])).join('')+'</div></div>'
 const scene=scenes[+index];dialogue=scene.lines;expected=dialogue[+line]
 const end=+line===dialogue.length-1
 return '<div class="stack">'+head(tr(scene.title),link(mode,'all','ghost'))+promptVoice()+'<div class="panel stack">'+(voices().length?btn('dialogue','Play dialogue|बातचीत सुनें|Dialogue suno|संवाद ऐका','','headphones'):'')+
 dialogue.map((d,n)=>n===+line?'<div class="callout"><div class="between"><b>'+t('Your line|आपकी बारी|Tumhari baari|तुमची पाळी')+' · '+(n%2?'B':'A')+'</b>'+audio(d[1],n)+'</div><p>'+esc(tr(d[2]))+'</p><details><summary>'+t('transcript')+'</summary>'+jp(d[0],d[1],true)+'</details></div>':'<a class="row" href="#'+mode+'/'+index+'/'+n+'"><span class="tag">'+(n%2?'B':'A')+'</span><div>'+jp(d[0],d[1])+'<small>'+esc(tr(d[2]))+'</small></div></a>').join('')+
 '<div class="row">'+link(mode+'/'+index+'/'+((+line+3)%4),'back')+link(end?mode:mode+'/'+index+'/'+(+line+1),end?'done':'next','grow')+'</div></div><div class="panel stack">'+head('Shadowing · '+t('speak'))+'<small>'+t('Repeat the line. Match the script by typing or speaking. Only the text is compared. No pronunciation score.|सुनकर दोहराएँ। बोलकर या लिखकर पाठ मिलाएँ। केवल शब्द जाँचे जाते हैं, उच्चारण नहीं।|Suno, repeat karo aur type ya speak karo. Sirf text match hota hai. Pronunciation score nahi hai.|ऐकून पुन्हा म्हणा. बोलून किंवा लिहून मजकूर जुळवा. उच्चारांना गुण दिले जात नाहीत.')+'</small><input aria-label="'+t('type')+'" lang="ja" id="reply" autocomplete="off"><div class="wrap">'+btn('compare','check','primary')+(Speech?btn('speak','speak','','mic'):'')+'</div><div id="comparison" role="status"></div></div></div>'
}
export function talkAction(a){
 if(a==='dialogue'){play(dialogue.map((d,n)=>[d[1],n]));return}
 const compare=xs=>{
  const yes=xs.some(x=>expected.slice(0,2).some(v=>clean(x)===clean(v)))
  if($('#comparison'))$('#comparison').innerHTML='<b class="'+(yes?'good':'pink')+'">'+t(yes?'Text matches|पाठ मेल खाता है|Text match hua|मजकूर जुळला':'Different text|पाठ अलग है|Text alag hai|मजकूर वेगळा आहे')+'</b><p>'+esc(xs[0])+'</p>'+sentence(expected,true)
 }
 if(a==='speak')recognize(compare);else compare([$('#reply').value])
}
export function cardsPage(l){
 const n=due().length
 return '<div class="stack"><div class="panel stack"><div class="between"><h2>'+t('due')+'</h2><big>'+n+'</big></div>'+(n?btn('review:due','start','primary','play'):empty('No cards due. Pick a deck below.|अभी कोई कार्ड बाकी नहीं। नीचे से चुनें।|Abhi koi card due nahi. Neeche deck chuno.|सध्या कार्ड बाकी नाही. खाली संच निवडा.'))+'</div>'+levelTabs('cards',l)+'<div class="tiles">'+['mix','words','grammar',...(l==='F'?['kana']:['contrast']),...(catalog[l].kanji?['kanji']:[])].map(k=>btn('fresh:'+k+':'+l,k,'left',sym[k])).join('')+'</div><div class="panel stack">'+head('review')+['book','hard','kanji','grammar','weak'].map((k,n)=>btn('review:'+k,[t('book'),t('Difficult words|कठिन शब्द|Mushkil words|कठीण शब्द'),t('Forgotten kanji|भूले कांजी|Bhoole kanji|विसरलेले कांजी'),t('Grammar mistakes|व्याकरण की गलतियाँ|Grammar mistakes|व्याकरणाच्या चुका'),t('weak')][n],'left',sym[k]||'star')).join('')+'</div></div>'
}
export function review(k){
 if(k==='due')return startCards(due())
 if(k==='book')return startCards(Object.keys(P.marks).filter(id=>P.marks[id]))
 return startCards(Object.keys(P.cards).filter(id=>P.cards[id].last<2&&(k==='weak'||id.includes(({hard:':w:',kanji:':k:',grammar:':g'})[k]))).sort((a,b)=>P.cards[b].lapses-P.cards[a].lapses))
}
export async function freshCards(k,l){
 let all=[]
 for(const type of k==='mix'?['words','grammar','kanji',...(l==='F'?['kana']:[])]:[k])all.push(...await pool(l,type))
 const order=shuffled(all.map(c=>c.id)).sort((a,b)=>Number(!!P.cards[a])-Number(!!P.cards[b]))
 startCards(order.slice(0,15),'cards/'+l)
}
export function notebook(){
 return '<div class="stack">'+(P.errors.length?btn('review:weak','review','primary','layers'):'')+(P.errors.map((e,n)=>'<details class="panel"><summary>'+tag(e.level)+' '+esc(t(e.kind))+' · '+esc(e.date)+'</summary><p>'+esc(e.prompt)+'</p>'+(e.audio?audio(e.audio):'')+'<p class="amber">'+esc(e.input||'—')+'</p><h3 class="good">'+esc(e.a)+'</h3>'+bonusText(e)+'<div class="wrap">'+(e.card?btn('one:'+e.card,'cards'):'')+btn('resolve:'+n,'done','ghost','check')+'</div></details>').join('')||empty())+'</div>'
}
let knowledge=[]
export async function sensei(l){
 const ls=await studyRows(l),weak=weakness(l)[0]?.[0],next=await lesson(nextLesson())
 knowledge=ls
 return '<div class="stack">'+levelTabs('sensei',l)+'<div class="panel stack"><div class="row"><img alt="" src="icons/crest.svg" width="46"><p>'+t('I search the offline lessons and your mistakes. I am a curriculum guide, not a chat model.|मैं ऑफ़लाइन पाठों और गलतियों में खोजता हूँ। मैं पाठ्यक्रम गाइड हूँ, चैट मॉडल नहीं।|Main offline lessons aur galtiyon mein dhoondhti hoon. Yeh curriculum guide hai, chat AI nahi.|मी ऑफलाइन धडे व चुका शोधते. हा अभ्यासक्रम मार्गदर्शक आहे, चॅट मॉडेल नाही.')+'</p></div><input type="search" aria-label="'+t('search')+'" id="ask" placeholder="は · が · です · '+t('search')+'"></div><div class="stack" id="findings"></div><div class="panel stack">'+head('recommend')+link('lesson/'+next.id,tr(next.title),'primary','book-open')+(weak?drill(['words','kana','grammar','kanji','reading','verb','particle','order','correction','translation'].includes(weak)?weak:'mix',l,t('weak')+' · '+t(weak)):'')+list('errors')+(P.errors.length?'<div class="callout">'+esc(P.errors[0].prompt)+'<br><b>'+esc(P.errors[0].a)+'</b>'+bonusText(P.errors[0])+'</div>':'')+'</div></div>'
}
export function matchSensei(){
 const x=clean($('#ask').value)
 return x?knowledge.filter(l=>clean([l.rule,...l.title,...l.explain,...(l.words||[]).flat(2),...l.examples.flat(2)].join(' ')).includes(x)).slice(0,12).map(l=>'<div class="panel stack"><h2>'+esc(l.rule)+'</h2><p>'+esc(tr(l.explain))+'</p>'+(l.tip?'<div class="callout">'+esc(tr(l.tip))+'</div>':'')+sentence(l.examples[0])+'<div class="wrap">'+link(lessonURL(l.id),tr(l.title))+btn((l.parent?'extra:':'guided:')+l.id,'practice','primary')+'</div></div>').join('')||empty():''
}
export function exams(l){
 const h=P.history.filter(z=>z.level===l)
 return '<div class="stack">'+levelTabs('exams',l,stages.slice(1))+'<div class="panel stack">'+head('JLPT '+l)+
 '<small>'+t('Original practice papers. Some tasks use translated choices. Results show raw accuracy, not an official scaled score.|मौलिक अभ्यास पत्र। कुछ प्रश्नों में अनुवादित विकल्प हैं। नतीजे सही उत्तरों का प्रतिशत हैं, आधिकारिक स्कोर नहीं।|Original practice papers hain. Kuch sawaalon ke options translated hain. Result sahi answers ka percentage hai, official score nahi.|स्वतंत्र सराव प्रश्नपत्रिका. काही प्रश्नांत भाषांतरित पर्याय आहेत. निकाल म्हणजे बरोबर उत्तरांची टक्केवारी आहे, अधिकृत गुण नाहीत.')+'</small>'+
 ['words',t('grammar')+' + '+t('reading'),'listen'].map((k,n)=>'<div class="between"><b>'+t(k)+'</b>'+tag(minutes[l][n]+' '+t('min'))+'</div>').join('')+'</div><div class="panel stack">'+
 head('Full mock exam|पूरी मॉक परीक्षा|Full mock exam|संपूर्ण सराव परीक्षा')+
 select('paper',Array.from({length:forms[l].count},(_,i)=>[i+1,paperTitle(l,i+1)]),1,'Level · Set · Difficulty|स्तर · सेट · कठिनाई|Level · Set · Difficulty|पातळी · संच · काठिण्य')+
 '<output id="paperSummary" for="paper" class="lilac" aria-live="polite">'+esc(paperTitle(l,1))+'</output>'+
 '<small>'+t('Within each level, later sets use longer passages and closer choices. Difficulty is a practice guide.|हर स्तर के आगे के सेट में लंबे पाठ और ज़्यादा मिलते-जुलते विकल्प आते हैं। कठिनाई अभ्यास के लिए एक संकेत है।|Har level ke aage ke sets mein lambe passages aur zyaada milte-julte options hain. Difficulty practice ke liye ek guide hai.|प्रत्येक पातळीवर पुढील संचांत मोठे उतारे आणि अधिक जवळचे पर्याय येतात. काठिण्य हे सरावासाठी मार्गदर्शक आहे.')+'</small>'+
 select('paperTiming',[['timer',t('timer')],['free',t('free')]],'timer','time')+
 '<small>'+t('Check playback first. Save the level audio before going offline.|पहले आवाज़ जाँचें। ऑफ़लाइन होने से पहले स्तर का ऑडियो सहेजें।|Pehle audio check karo. Offline jaane se pehle level ka audio save karo.|आधी आवाज तपासा. ऑफलाइन जाण्यापूर्वी पातळीचा ऑडिओ साठवा.')+'</small>'+
 '<div class="wrap">'+btn('say:0:おはようございます。','play','','volume-2')+link('voice','voice','ghost')+'</div><small id="voiceStatus" role="status"></small>'+btn('mock:'+l,'start','primary','clipboard-check')+'</div><div class="panel stack">'+head('Section practice|खंड अभ्यास|Section practice|विभागाचा सराव')+select('section',['words',['section',t('grammar')+' + '+t('reading')],'grammar','reading',...(catalog[l].kanji?['kanji']:[]),...(voices().length?['listen']:[])],'words','practice')+select('quantity',[[5,5],[10,10],[20,20]],10,'Questions (up to)|प्रश्न (अधिकतम)|Max questions|प्रश्न (कमाल)')+select('timing',[['free',t('free')],['timer',t('timer')+' · '+t('Section time|खंड का समय|Section time|विभाग वेळ')],['5','5 '+t('min')],['10','10 '+t('min')]],'free','time')+btn('exam:'+l,'start','primary','clipboard-check')+(!voices().length?link('voice',t('listen')+' · '+t('noVoice'),'ghost'):'')+'</div>'+head('history')+(h.map(r=>'<details class="panel"><summary>'+esc(r.date)+' · '+esc(t(r.topic))+' · '+r.hit+'/'+r.n+'　'+pct(r.hit,r.n)+'</summary>'+breakdownHTML(r)+'</details>').join('')||empty())+'</div>'
}
export async function startExam(l){
 const k=$('#section').value,max=+$('#quantity').value,time=$('#timing').value
 const qs=await build(l,k==='listen'?'hear':k,max)
 const mins=time==='timer'?minutes[l][['words','kanji'].includes(k)?0:k==='listen'?2:1]:time==='free'?0:Number(time)
 startQuiz(qs,'exam',{topic:k,deadline:mins?Date.now()+mins*60000:0})
}
export async function startPaper(level){
 const selector=$('#paper')
 const {qs,opts}=await paper(level,Number(selector.value),$('#paperTiming').value==='timer')
 if(selector.isConnected&&!P.exam)startQuiz(qs,'exam',opts)
}
