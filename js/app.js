import {kanaWriting} from './kana.js'
import {P,save,init,recovered,switchTo,addLearner,profiles,active as learnerID,track,today,reviewCard,refreshShared} from './store.js'
import {nameOf,stages,shuffled} from './core.js'
import {t,tr,esc,i,btn,link,iconbtn,sym,toast,$,head,emblem} from './ui.js'
import {brand} from '../config.js'
import {lessons,lesson,words,group,sequence,readQ,gapQ,wordQ,placement,chapter,build,exampleQ} from './content.js'
import {player,road,library,libHTML,libIDs,entry,writing,attachCanvas,penAction} from './learn.js'
import {setup,setupValues,home,profile,langChoices,settings,analytics,about,planner,awards,profilesPage,shiftMonth} from './personal.js'
import {practice,trainer,listening,speak,talkAction,cardsPage,review,freshCards,notebook,sensei,matchSensei,exams,startExam,startPaper} from './study.js'
import {setupQuiz,clearSession,quizPage,quizAction,respond,startQuiz,startCards,startMatch,flashPage,pairPage,tick} from './quiz.js'
import {changePack} from './packs.js'
import {voicePage,audioAction,stop} from './audio.js'
import {enable,offline,offlineAction,restore} from './offline.js'
import {progressStreak} from './core.js'

let page='',parts=[],renderId=0,booted=false,rendering=false
const tabs=['home','learn','practice','exams','profile']
const label={kwrite:'write',lesson:'learn',entry:'library',flash:'cards',pairs:'matching',quiz:'test',setup:'plan'}
const stage=x=>stages.includes(x)?x:P.stage
const active=k=>tabs.includes(k)?k:['lesson','words','entry','kanji','grammar','kana','kwrite','master','write'].includes(k)?'learn':['profile','profiles','settings','about','plan','progress','awards','offline','voice','language','setup'].includes(k)?'profile':'practice'
const links=()=>'<nav><div class="navbar">'+tabs.map(k=>'<a href="#'+k+'" class="'+(active(page)===k?'active':'')+'"><span>'+i(sym[k],23)+'</span>'+t(k)+'</a>').join('')+'</div></nav>'
const header=()=>'<header><div class="top"><a class="brand" href="#home"><img alt="" src="icons/crest.svg">'+brand.title+'</a><div class="row stats">'+
 '<a href="#awards" class="btn" aria-label="'+t('streak')+'"><span class="amber">'+i('flame')+progressStreak(P.days).current+'</span></a><a class="btn" href="#progress"><span class="lilac">'+i('zap')+P.xp+' XP</span></a><a href="#settings" aria-label="'+t('settings')+'">'+emblem('settings')+'</a></div></div></header>'
function go(path){
 if(location.hash==='#'+path){render();return}
 location.hash=path
}
function appearance(){
 document.documentElement.className=(P.theme==='light'?'light ':'')+(P.calm?'calm':'')
 document.documentElement.lang=['en','hi','en-IN','mr'][P.lang]
 document.querySelector('[name=theme-color]').content=P.theme==='light'?'#f8f6fc':'#11121b'
}
function content(){
 const [_,x,y]=parts,l=stage(x)
 switch(page){
 case 'home':return home()
 case 'setup':return setup(!P.ready)
 case 'language':return '<div class="panel stack">'+head('lang')+langChoices()+'</div>'
 case 'placement':return '<div class="panel stack"><p>'+t('16 questions across four stages. Get 3 out of 4 at a stage to move up. You choose whether to follow the suggestion.|चार स्तरों के 16 सवाल हैं। हर स्तर पर चार में तीन सही हों तो अगला स्तर सुझाया जाएगा। चुनाव आपका है।|4 levels ke 16 sawaal. Har level par 4 mein se 3 sahi toh aage badho. Recommendation follow karna tumhari choice hai.|चार पातळ्यांवरील १६ प्रश्न. प्रत्येक पातळीवर चारपैकी तीन बरोबर असल्यास पुढे जा. शिफारस मानणे ऐच्छिक आहे.')+'</p>'+btn('beginPlace','start','primary')+link('learn','learn')+'</div>'
 case 'learn':return road(l)
 case 'lesson':return x&&!x.includes('-R')?player(x,y):road(l)
 case 'words':case 'kanji':case 'grammar':case 'book':case 'kana':return library(page,l)
 case 'entry':return x?entry(x):road(l)
 case 'master':return import('./master.js').then(m=>m.master(l==='F'?'N5':l))
 case 'kwrite':return kanaWriting(x)
 case 'write':return writing(l,y)
 case 'practice':return practice(l)
 case 'verb':case 'particle':case 'order':case 'correction':return trainer(page)
 case 'listen':return listening(l)
 case 'talk':case 'speak':return speak(x,y,page)
 case 'cards':return cardsPage(l)
 case 'flash':return flashPage()
 case 'pairs':return pairPage()
 case 'quiz':return quizPage()
 case 'errors':return notebook()
 case 'sensei':return sensei(l)
 case 'exams':return exams(stages.slice(1).includes(x)?x:P.goal)
 case 'profile':return profile()
 case 'profiles':return profilesPage()
 case 'plan':return planner()
 case 'settings':return settings()
 case 'about':return about()
 case 'progress':return analytics()
 case 'awards':return awards()
 case 'voice':return voicePage()
 case 'offline':return offline()
 default:return home()
 }
}
function render(keep=false){
 const id=++renderId,scroll=window.scrollY
 rendering=true
 appearance()
 if(!keep)stop()
 try{parts=(location.hash.slice(1)||'home').split('/').map(decodeURIComponent)}catch{parts=['home']}
 page=!P.ready?'setup':P.exam?'quiz':parts[0]
 const exam=!!P.exam,first=!P.ready
 const entryLevel=stage(group(parts[1]?.split(':')[0]||P.stage))
 const back=({master:'kanji/'+entryLevel,kwrite:'kana/F',entry:(parts[1]?.includes(':k:')?'kanji/':'learn/')+entryLevel,quiz:'practice',lesson:'learn/'+group(parts[1]||P.stage),setup:'profile',flash:'cards'})[page]||active(page)
 const title=first||page==='home'||page==='lesson'?'':'<div class="row" style="margin-bottom:20px">'+(tabs.includes(page)||exam?'':'<a class="btn square" href="#'+esc(back)+'" aria-label="'+t('back')+'">'+i('chevron-left')+'</a>')+'<h1>'+esc(t(exam?'exam':label[page]||page))+'</h1></div>'
 return Promise.resolve().then(content).then(body=>{
  if(id!==renderId)return
  const wide=['home','profile','practice','plan'].includes(page)
  $('#shell').innerHTML=(first||exam?'':header())+'<main class="'+(first?'setup':wide?'':'narrow')+'" '+(keep?'style="animation:none"':'')+'>'+title+body+'</main>'+(first||exam?'':links())
  attachCanvas()
  document.querySelector('.tabs .chosen')?.scrollIntoView({block:'nearest',inline:'nearest'})
  window.scrollTo(0,keep?scroll:0)
  if(page==='lesson'&&parts[1]){$('main .between')?.insertAdjacentHTML('afterbegin','<a class="btn square" href="#learn/'+esc(stage(group(parts[1])))+'" aria-label="'+t('back')+'">'+i('chevron-left')+'</a>')}
 }).catch(e=>{
  if(id!==renderId)return
  console.error(e)
  const note=e.asset?'Connect once to retrieve this file.|फ़ाइल पाने के लिए इंटरनेट से जुड़ें।|File ke liye ek baar connect karo.|फाइल मिळवण्यासाठी इंटरनेट जोडा.':'This view could not load. Try again or open your profile.|पेज नहीं खुला। फिर कोशिश करें या प्रोफ़ाइल खोलें।|Page nahi khula. Retry karo ya profile kholo.|पान उघडले नाही. पुन्हा प्रयत्न करा किंवा प्रोफाइल उघडा.'
  $('#shell').innerHTML='<main class="stack"><p>'+t(note)+'</p><small>'+esc(e.asset||page)+'</small>'+btn('refresh','retry','primary')+link('home','home')+link('profile','profile')+link('offline','offline')+'</main>'
 }).finally(()=>{if(id===renderId)rendering=false})
}
setupQuiz(render,go)
async function action(el){
 const [a,b,...rest]=el.dataset.a.split(':'),c=rest[0],tail=rest.join(':'),full=[b,...rest].join(':')
 if(a==='master'){
  const {masterAction}=await import('./master.js')
  if(await masterAction(a,b,tail))return render()
  return
 }
 if(audioAction(a,b,tail)||quizAction(a,b))return
 if(['export','exportAll','import','importCopy','delete','update','persist','recover','install'].includes(a))return offlineAction(a)
 if(['trace','animate','reset','erase'].includes(a))return penAction(a)
 if(['dialogue','compare','speak'].includes(a))return talkAction(a)
 if(a==='read')return startQuiz([readQ(await lesson(b))],'practice',{from:'listen/'+group(b)})
 if(['guided','chapter','apply','deck','pairlesson'].includes(a)){
   const l=await lesson(b),ls=await lessons(group(b)),mine=words([l])
   if(a==='deck')return startCards([...mine.map(c=>c.id),...(l.kana?[]:[l.id+':g'])],'lesson/'+b+'/5')
   if(a==='pairlesson')return startMatch(mine)
   const qs=a==='chapter'?chapter(l,ls):a==='apply'?[readQ(l),exampleQ(l,0,ls)]:[...shuffled(mine).slice(0,4).map(v=>wordQ(v,words(ls).filter(z=>z.kind===v.kind))),gapQ(l)]
   return startQuiz(shuffled(qs),a,{lesson:b})
 }
 switch(a){
 case 'reload':restart('home');break
 case 'switch':await switchTo(b);restart('home');break
 case 'pack':case 'unpack':await changePack(b,a==='pack',el);if(page==='voice')render(true);break
 case 'close':$('#dialog').close();break
 case 'extra':{
  const l=await lesson(b)
  return startQuiz(shuffled([gapQ(l),readQ(l)]),'practice',{from:'entry/'+b+':g'})
 }
 case 'lang':{
   const form=$('#setup')
   const values=form?Object.fromEntries(new FormData(form)):null
   P.lang=+b;await save();await render(true)
   if(values&&$('#setup'))for(const [key,v] of Object.entries(values)){
    const field=$('#setup').elements.namedItem(key)
    if(field)field.value=v
   }
   if(values)$('#duration')?.dispatchEvent(new Event('input',{bubbles:true}))
   break
 }
 case 'dur':$('#duration').value=b;el.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('chosen',x===el));break
 case 'place':if($('#setup').reportValidity())await completeSetup('placement');break
 case 'beginPlace':startQuiz(await placement(),'placement');break
 case 'adopt':P.stage=b;P.lastLesson='';save();go('learn/'+b);break
 case 'toggle':case 'ruby':case 'roman':{let k=b||a;P[k]=!P[k];save();render(true);break}
 case 'theme':P.theme=b;save();render(true);break
 case 'refresh':render(true);break
 case 'print':window.print();break
 case 'skip':P.skip[b]=!P.skip[b];save();go('learn/'+group(b));break
 case 'mark':P.marks[full]=!P.marks[full];save();el.classList.toggle('on',!!P.marks[full]);if(page==='book')render(true);break
 case 'self':reviewCard(b+':k:'+c,+rest[1],'writing');save();toast('done');break
 case 'libcards':startCards(libIDs(),location.hash.slice(1));break
 case 'one':startCards([full],location.hash.slice(1));break
 case 'page':$('#matches').innerHTML=libHTML(+b);scrollTo(0,0);break
 case 'fresh':await freshCards(b,c);break
 case 'review':review(b);break
 case 'resolve':P.errors.splice(+b,1);save();render(true);break
 case 'task':today().tasks[b]=!today().tasks[b];save();render(true);break
 case 'month':shiftMonth(+b);render(true);break
 case 'drill':case 'more':{
  if(b==='matching'){startMatch(words(await lessons(c)).filter(w=>w.kind==='words'));break}
  startQuiz(await build(c,b),'practice',{topic:b});break
 }
 case 'exam':await startExam(b);break
 case 'mock':el.disabled=true;try{await startPaper(b)}finally{el.disabled=false}break
 default:throw Error('Action '+a)
 }
}
function restart(route){
 booted=false;stop()
 history.replaceState(null,'','#'+route)
 location.reload()
}
function failed(e){console.error(e);toast('retry')}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-a]')
 if(!el||!el.isConnected||el.disabled||(rendering&&el.closest('main')&&!/^(say|stop|pause):?/.test(el.dataset.a)))return
 e.preventDefault()
 const hold=/^(?:master|rating|advance|piece|jump|pair|switch|chapter|exam|mock|beginSection|review|exportAll|recover)(:|$)/.test(el.dataset.a)
 if(hold)el.disabled=true
 action(el).catch(failed).finally(()=>{if(hold&&el.isConnected)el.disabled=false})
})
async function completeSetup(route){
 const ready=P.ready
 if(setupValues()===false||!P.learner)return
 P.ready=true
 if(!await save()){P.ready=ready;toast('error');return}
 persist()
 go(route)
}
document.addEventListener('submit',async e=>{
 e.preventDefault()
 if(e.target.id==='createProfile'){
  try{await addLearner(e.target.elements.learner.value);restart('home')}catch{toast('error')}
  return
 }
 if(e.target.id==='rename'){
  const name=nameOf(e.target.elements.learner.value)
  if(!name)return
  if(profiles.some(r=>r.id!==learnerID&&r.name.toLowerCase()===name.toLowerCase()))return toast('Choose a different name|कोई और नाम चुनें|Dusra naam chuno|वेगळे नाव निवडा')
  P.learner=name
  if(await save())go('profile')
  else toast('error')
 }
 if(e.target.id==='answer-form')respond($('#typed').value)
 if(e.target.id==='setup')await completeSetup('home')
})
document.addEventListener('input',e=>{
 if(e.target.name==='learner')e.target.setCustomValidity('')
 if(e.target.id==='query')$('#matches').innerHTML=libHTML()
 if(e.target.id==='ask')$('#findings').innerHTML=matchSensei()
 if(e.target.id==='duration')document.querySelectorAll('[data-a^="dur:"]').forEach(el=>el.classList.toggle('chosen',el.dataset.a==='dur:'+e.target.value))
})
document.addEventListener('change',e=>{
 const {id,value,files}=e.target
 if(id==='paper'&&$('#paperSummary'))$('#paperSummary').textContent=e.target.selectedOptions[0].textContent
 if(id==='kanaGlyph')go('kwrite/'+value)
 if(id==='voice'||id==='rate'){P[id]=id==='voice'?value:+value;save()}
 if(id==='restore'||id==='restoreCopy'){const file=files?.[0];e.target.value='';restore(file,id==='restoreCopy')}
 if(id==='topic')$('#matches').innerHTML=libHTML()
 if(id==='jumpLesson'&&value)go('lesson/'+value)
 if(id==='glyph')go('write/'+(['N5','N4','N3'].includes(parts[1])?parts[1]:P.stage==='F'?'N5':P.stage)+'/'+value)
})
let timers=[],refreshOnShow=false
function pauseTimers(){for(const timer of timers)clearInterval(timer);timers=[]}
function startTimers(){
 pauseTimers()
 if(document.hidden||!booted)return
 timers=[setInterval(()=>{if(booted&&P.exam)tick()},750),setInterval(()=>{if(booted)track(studying())},10000)]
}
function persist(){try{navigator.storage?.persist?.().catch(()=>{})}catch{}}
const studying=()=>P.ready&&!['setup','settings','about','offline','home','profile','plan','progress','awards','voice','language'].includes(page)
window.addEventListener('hashchange',()=>{if(booted){track(studying());render().catch(failed)}})
window.addEventListener('saveerror',()=>toast('Could not save. Export your progress before closing.|सेव नहीं हुआ। बंद करने से पहले बैकअप लें।|Save nahi hua. Band karne se pehle backup lo.|जतन झाले नाही. बंद करण्यापूर्वी बॅकअप घ्या.'))
window.addEventListener('nqaudiostop',stop)
window.addEventListener('profilesync',e=>{
 if(!booted)return
 const {changedProfile,ready,exam,preferences}=e.detail
 if(changedProfile||ready||exam){
  clearSession();stop()
  history.replaceState(null,'','#'+(P.exam?'quiz':changedProfile||ready?'home':'exams/'+P.goal))
  render().catch(failed);return
 }
 if(document.hidden){refreshOnShow=true;return}
 syncView(preferences)
})
function syncView(preferences){
 appearance()
 const h=$('header')
 if(h)h.outerHTML=header()
 if(document.activeElement?.matches('input,textarea,[contenteditable]'))return
 if(page==='write'||page==='kwrite'||page==='pairs'||page==='flash'||(page==='quiz'&&!P.exam))return
 if(page==='lesson'&&!preferences)return
 if(preferences||P.exam||['home','plan','master','settings','language','progress','profile','profiles','cards','awards','errors','exams','learn'].includes(page))
   render(true).catch(failed)
}
async function foreground(){
 if(!booted||document.hidden)return
 await refreshShared()
 if(refreshOnShow){refreshOnShow=false;syncView(true)}
 if(booted){tick();startTimers()}
}
window.addEventListener('focus',foreground)
window.addEventListener('pageshow',e=>{if(e.persisted)foreground()})
window.addEventListener('staleprofile',()=>{
 if(!booted||$('#stale'))return
 booted=false;stop()
 const pane=document.createElement('dialog')
 pane.id='stale';pane.innerHTML='<div class="stack"><p>'+t('Another tab changed this profile. Reload to see the saved progress.|दूसरे टैब में बदलाव हुआ। सहेजी हुई प्रगति के लिए फिर खोलें।|Dusre tab mein change hua. Saved progress dekhne ke liye reload karo.|दुसऱ्या टॅबमध्ये बदल झाला. जतन केलेली प्रगती पाहण्यासाठी पुन्हा उघडा.')+'</p>'+btn('reload','Refresh|फिर खोलें|Reload karo|पुन्हा उघडा','primary')+'</div>'
 pane.oncancel=e=>e.preventDefault()
 document.body.append(pane);pane.showModal()
})
document.addEventListener('visibilitychange',()=>{
 if(!booted)return
 track(studying())
 if(document.hidden){pauseTimers();stop();save()}
 else foreground()
})
window.addEventListener('pagehide',()=>{pauseTimers();if(booted){stop();save()}})
async function boot(){
 try{enable()}catch{}
 window.clearTimeout(window.nqBootTimeout)
 try{await init()}catch(e){
  console.error(e)
  $('#splash')?.remove()
  $('#shell').innerHTML='<main class="stack"><h1>'+brand.title+'</h1><p>'+t('Local storage is unavailable or damaged. Close other tabs and retry in your original browser. Do not clear site data.|स्थानीय डेटा नहीं खुला। दूसरे टैब बंद करके उसी ब्राउज़र में फिर कोशिश करें। डेटा न मिटाएँ।|Local data nahi khula. Dusre tabs band karke usi browser mein retry karo. Site data mat mitao.|स्थानिक डेटा उघडला नाही. इतर टॅब बंद करून मूळ ब्राउझरमध्ये पुन्हा प्रयत्न करा. डेटा पुसू नका.')+'</p>'+btn('reload','retry','primary')+'</main>'
  return
 }
 if(!location.hash||P.ready&&location.hash==='#setup'&&performance.getEntriesByType?.('navigation')?.[0]?.type==='reload')history.replaceState(null,'','#home')
 booted=true;await render()
 if(recovered)toast('Recovered your saved progress|सहेजी हुई प्रगति वापस मिली|Saved progress recover ho gayi|जतन केलेली प्रगती परत मिळाली')
 startTimers()
 const splash=$('#splash')
 if(splash)setTimeout(()=>{splash.classList.add('hide');setTimeout(()=>splash.remove(),350)},P.calm?50:900)
}
boot().catch(e=>{console.error(e);window.nqBootFailed?.()})
