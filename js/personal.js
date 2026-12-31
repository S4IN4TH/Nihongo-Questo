import {installControl} from './install.js'
import {isMastered} from './master-core.js'
import {P,today,due,active,profiles} from './store.js'
import {t,tr,langs,esc,link,btn,tag,head,bar,select,choices,i,iconbtn,list,tile,emblem,empty,$,sym} from './ui.js'
import {brand,creator} from '../config.js'
import {nameOf,clock,targetRange,targetAllowed,progressStreak,stages,pct,dayDiff,plan} from './core.js'
import {catalog} from './catalog.js'
import {nextLesson,lesson,group,sequence} from './content.js'
import {voiceSelect,speedSelect} from './audio.js'
const credit='Created by '+creator.name
const langNames=langs.map((v,n)=>[n,v])
export const langChoices=()=>choices('lang',langNames,P.lang)
const count=()=>sequence().filter(id=>P.done[id]).length
export const levelXP=()=>Math.floor(Math.sqrt(P.xp/100))+1
const dateLabel=(date,format)=>new Intl.DateTimeFormat(['en-IN','hi-IN','en-IN','mr-IN'][P.lang],format).format(new Date(date+'T12:00:00'))
const opt='Optional|वैकल्पिक|Optional|ऐच्छिक'
const nameField=(blank=false)=>'<label>'+t('learner')+'<input name="learner" type="text" required autocomplete="off" maxlength="48" pattern=".*\\S.*" value="'+esc(blank?'':P.learner)+'"></label>'
const displayName=()=>esc(P.learner||t('anonymous'))
export function setup(first){
 const [min,max]=targetRange(),date=targetAllowed(P.date)?P.date:''
 const personalDate=t('Personal target. Dates are projections until the JLPT organizer confirms them.|अपना लक्ष्य चुनें। आयोजक की पुष्टि तक तारीख अनुमानित है।|Apna target chuno. Organizer ki confirmation tak date estimated hai.|तुमचे लक्ष्य निवडा. आयोजकांच्या पुष्टीपर्यंत तारीख अंदाजित आहे.')
 return (first?'<section class="welcome"><span class="kicker">'+brand.edition+'</span><h1>'+brand.title+'</h1><big lang="ja">'+brand.japanese+'</big><b>'+brand.tagline+'</b></section>':'')+
 '<form id="setup" class="panel stack">'+nameField()+'<h2>'+t('lang')+'</h2>'+langChoices()+'<hr><div class="between"><h2>'+t('Your study plan|आपकी पढ़ाई|Apna study plan|तुमची अभ्यास योजना')+'</h2>'+btn('place','placement','ghost','compass')+'</div><div class="double">'+select('stage',stages,P.stage,'Current level|वर्तमान स्तर|Abhi ka level|सध्याची पातळी')+select('goal',stages.slice(1))+'</div><div class="double">'+select('priority',['mix','words','kanji','grammar','listen','review'],'priority' in P?P.priority:'mix','focus')+'<label>'+t('date')+' <small style="display:inline">('+t(opt)+')</small><input name="date" type="date" min="'+min+'" max="'+max+'" value="'+esc(date)+'"><small>'+personalDate+(P.date&&!date?' · '+esc(P.date):'')+'</small></label></div><label>'+t('daily')+' · '+t('min')+'</label><div class="row"><div class="choices grow">'+[15,30,45,60].map(n=>btn('dur:'+n,String(n),n===P.duration?'chosen':'')).join('')+'</div><input type="number" id="duration" name="duration" required min="6" max="360" style="max-width:84px;margin-top:0" aria-label="'+t('daily')+'" value="'+P.duration+'"></div>'+
 '<details><summary>'+t('voice')+'</summary><div class="stack">'+voiceSelect()+speedSelect()+btn('say:0:おはようございます。','play','','volume-2')+'<small id="voiceStatus" role="status"></small></div></details><button class="primary wide">'+i(first?'sparkles':'check')+t(first?'Start learning|सीखना शुरू करें|Seekhna shuru karo|शिकायला सुरुवात करा':'save')+'</button></form>'+(first?btn('importCopy','Add backup · Restore JSON|बैकअप वापस लाएँ|Backup restore karo|बॅकअप परत आणा','wide','upload')+'<input type="file" id="restoreCopy" hidden accept=".json,application/json,text/plain">':'')
}
export function setupValues(){
 let f=$('#setup')
 if(!f)return
 let a=Object.fromEntries(new FormData(f)),name=nameOf(a.learner)
 if(!targetAllowed(a.date)){f.elements.date.reportValidity();return false}
 if(profiles.some(r=>r.id!==active&&r.name.toLowerCase()===name.toLowerCase())){
  f.elements.learner.setCustomValidity(t('Choose a different name|कोई और नाम चुनें|Dusra naam chuno|वेगळे नाव निवडा'))
  f.reportValidity();return false
 }
 if(P.stage!==a.stage)P.lastLesson=''
 Object.assign(P,a,{learner:name,rate:Number(a.rate??P.rate),duration:Math.min(360,Math.max(6,Math.round(+a.duration||30)))})
}
const statSum=(kind,level)=>Object.entries(P.stats).filter(([key])=>(!level||key.startsWith(level+'|'))&&(!kind||key.endsWith('|'+kind))).reduce((a,[k,s])=>({n:a.n+s.n,hit:a.hit+s.hit}),{n:0,hit:0})
export const weakness=(lv=P.stage)=>Object.keys(P.stats).filter(k=>k.startsWith(lv+'|')).map(k=>[k.split('|')[1],P.stats[k]]).filter(([,s])=>s.hit<s.n).sort((a,b)=>a[1].hit/a[1].n-b[1].hit/b[1].n)
const left=()=>P.date?dayDiff(P.date,clock()):null
function countdown(){
 if(!P.date)return link('setup','date','ghost','calendar')
 return tag(P.goal+' · '+t('Target|लक्ष्य|Target|लक्ष्य')+' · '+(left()>=0?left()+' '+t('days left|दिन बाकी|din baaki|दिवस बाकी'):t('Choose a new date|नई तारीख चुनें|Nayi date chuno|नवी तारीख निवडा')))
}
export function week(){
 const start=-((new Date().getDay()+6)%7)
 return '<div class="week">'+Array.from({length:7},(_,n)=>{
 const date=clock(start+n),yes=P.days[date]?.xp>0
 return '<div><small>'+dateLabel(date,{weekday:'short'})+'</small><span class="'+(date===clock()?'now ':'')+(yes?'achieved':'')+'">'+(yes?i('check',17):Number(date.slice(-2)))+'</span></div>'
 }).join('')+'</div>'
}
function daily(){
 const done=Math.floor(today().seconds/60)
 return '<div class="panel"><div class="row"><div class="ring" style="--amt:'+Math.min(360,today().seconds*6/P.duration)+'deg"><b>'+pct(Math.min(P.duration,done),P.duration)+'</b></div><div class="grow"><h3>'+t('daily')+'</h3><big>'+done+' <small style="display:inline">/ '+P.duration+' '+t('min')+'</small></big></div><a href="#plan" aria-label="'+t('plan')+'">'+emblem('plan','violet')+'</a></div>'+week()+'</div>'
}
function quests(){
 const d=today(),n=Object.values(P.done).filter(x=>x===clock()).length
 return '<div class="panel">'+[[n,1,'lesson','learn'],[d.answers,10,'practice','practice'],[d.reviews,5,'cards','cards']].map(([x,max,key,path])=>'<a class="line" href="#'+path+'">'+emblem(x>=max?'check':key)+'<div class="grow">'+t(key)+bar(x,max)+'</div><small>'+x+'/'+max+'</small></a>').join('')+'</div>'
}
export async function home(){
 const id=nextLesson(),unit=await lesson(id),lv=group(id),n=catalog[lv].ids.filter(k=>P.done[k]).length
 const batches=Object.values(P.kanjiSessions).filter(s=>s.date===clock())
 const kanjiLevel=batches.find(s=>s.level===lv)?.level||batches.at(-1)?.level||(lv==='F'?'N5':lv)
 return '<div class="between" style="margin-bottom:19px"><div><small>'+dateLabel(clock(),{weekday:'long',day:'numeric',month:'long'})+'</small><h1 style="margin-top:4px">こんにちは'+(P.learner?'、'+esc(P.learner):'')+'</h1></div>'+installControl()+'</div><div class="hero"><div class="stack"><span class="kicker">'+t(lv)+'　·　'+t('lessons')+' '+id.split('-')[1]+'</span><h1>'+esc(tr(unit.title))+'</h1><small lang="ja">'+esc(unit.rule)+'</small>'+link('lesson/'+id,P.resume[id]||P.done[id]?'Continue|जारी रखें|Aage badho|पुढे चला':'Start lesson|पाठ शुरू करें|Lesson shuru karo|धडा सुरू करा','primary','play')+'</div></div>'+
 '<div class="dash" style="margin-top:26px"><div>'+head('Quick practice|फटाफट अभ्यास|Quick practice|झटपट सराव',link('practice','see','ghost'))+'<div class="tiles">'+tile('cards','cards',due().length+' · '+t('due'))+tile('write','write','漢字')+tile('listen','listen','聴解')+tile('talk','talk','会話')+'</div>'+link('master/'+kanjiLevel,'master','wide left','book-open')+head('library',link('book','book','ghost'))+'<div class="panel">'+['words','kanji','grammar','sensei'].map(k=>list(k)).join('')+'</div></div><div>'+head('Today|आज|Aaj|आज',countdown())+daily()+head('Daily quests|आज के काम|Aaj ke quests|आजची उद्दिष्टे')+quests()+head('progress',link('progress','see','ghost'))+'<div class="panel stack"><div class="between"><b>'+t(lv)+'</b><small>'+n+' / '+catalog[lv].lessons+'</small></div>'+bar(n,catalog[lv].lessons)+'</div></div></div>'
}
export const badge=()=>'<div class="panel stack"><div class="row"><img width="60" src="icons/crest.svg" alt=""><div class="grow"><h2>'+displayName()+'</h2><small>'+t('level')+' '+levelXP()+' · '+P.xp+' XP · '+t(P.stage)+'</small></div>'+tag(P.goal)+'</div>'+bar(P.xp-(levelXP()-1)**2*100,(2*levelXP()-1)*100)+'</div>'
export function profile(){
 return '<div class="stack">'+badge()+link('profiles','profiles','left','user-round')+'<div class="double nest"><div class="panel">'+['plan','progress','awards','errors','book'].map(k=>list(k)).join('')+'</div><div class="panel">'+list('settings')+list('language','language',langs[P.lang])+list('voice')+list('offline')+list('about')+'</div></div></div>'
}
export function settings(){
 const toggle=(k,label)=>'<div class="line"><b class="grow">'+t(label)+'</b>'+btn('toggle:'+k,P[k]?'On|चालू|On|सुरू':'Off|बंद|Off|बंद',P[k]?'chosen':'')+'</div>'
 return '<div class="stack">'+installControl('settings')+'<form class="panel stack" id="rename">'+nameField()+ '<button class="primary">'+t('save')+'</button></form><div class="panel">'+list('profiles')+list('plan','setup')+list('language','language',langs[P.lang])+list('voice')+list('placement')+'</div><div class="panel">'+head('Display|दिखावट|Display|दृश्य')+choices('theme',[['dark',t('Dark|गहरा|Dark|गडद')],['light',t('Light|हल्का|Light|फिकट')]])+toggle('ruby','ふりがな')+toggle('roman','Rōmaji')+toggle('soundFeedback','Voice on correct answers|सही जवाब पर आवाज़|Sahi jawab par voice|योग्य उत्तरावर आवाज')+toggle('vibration','Vibrate on wrong answers|गलत जवाब पर कंपन|Galat jawab par vibration|चुकीच्या उत्तरावर कंपन')+toggle('calm','Reduce motion|कम गति|Motion kam karo|हालचाल कमी करा')+'</div><div class="panel">'+list('offline')+list('about')+'</div></div>'
}
export function about(){
 return '<div class="stack"><div class="welcome"><div class="kicker">'+brand.edition+' · '+brand.version+'</div><h1>'+brand.title+'</h1><big>'+brand.japanese+'</big>'+brand.tagline+'</div><div class="panel stack"><div class="row"><img src="icons/crest.svg" width="54" alt=""><div><h2>'+esc(credit)+'</h2><span class="pink">'+esc(creator.handle)+'</span></div></div><div class="double">'+Object.entries(creator.social).map(([site,url])=>'<a class="btn" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(site)+'</a>').join('')+'</div><small>'+t('Creator-provided links. Accounts are unverified. Internet required.|निर्माता ने लिंक दिए हैं। खाते सत्यापित नहीं हैं। इंटरनेट चाहिए।|Creator ke diye hue links hain. Accounts verify nahi hue. Internet chahiye.|निर्मात्याने दिलेल्या खात्यांची पडताळणी झालेली नाही. इंटरनेट लागते.')+'</small></div><div class="panel stack"><h2>'+t('library')+'</h2>'+stages.map(l=>'<p><b>'+t(l)+'</b> · '+catalog[l].lessons+' '+t('lessons')+' · '+catalog[l].words+' '+t('words')+' · '+catalog[l].kanji+' '+t('kanji')+'</p>').join('')+'<small>'+t('Independent study material. Levels are approximate. The course is still in development.|स्वतंत्र अध्ययन सामग्री। स्तर अनुमानित हैं। पाठ्यक्रम अभी पूरा नहीं है।|Independent material hai. Levels approximate hain. Course abhi complete nahi hai.|स्वतंत्र अभ्यास साहित्य. पातळ्या अंदाजे आहेत. अभ्यासक्रम अजून अपूर्ण आहे.')+'</small><small>KanjiVG © Ulrich Apel · CC BY-SA 3.0 · KANJIDIC2 &amp; JMdict © EDRDG · CC BY-SA 4.0 · <a href="data/sources.md">Sources</a><br><a href="icons/LICENSE.txt">Lucide</a> · <a href="icons/FONT-LICENSE.txt">Plus Jakarta Sans</a></small></div></div>'
}
export let monthOffset=0
export function shiftMonth(n){monthOffset+=n}
function calendar(){
 const d=new Date();d.setDate(1);d.setMonth(d.getMonth()+monthOffset)
 const year=d.getFullYear(),m=d.getMonth(),len=new Date(year,m+1,0).getDate(),key=n=>[year,String(m+1).padStart(2,'0'),String(n).padStart(2,'0')].join('-')
 return '<div class="panel stack"><div class="between">'+iconbtn('month:-1','chevron-left','back')+'<b>'+dateLabel(key(1),{month:'long',year:'numeric'})+'</b>'+iconbtn('month:1','chevron-right','next')+'</div><div class="calendar">'+Array.from({length:7},(_,z)=>'<small>'+dateLabel(clock(z-new Date().getDay()),{weekday:'narrow'})+'</small>').join('')+'<b></b>'.repeat(d.getDay())+Array.from({length:len},(_,i)=>'<span class="'+(P.days[key(i+1)]?.xp?'achieved ':'')+(key(i+1)===clock()?'now':'')+'">'+(i+1)+'</span>').join('')+'</div></div>'
}
export async function planner(){
 const last=progressStreak(P.days).last,miss=last&&dayDiff(clock(),last)>1,lv=P.stage,weak=weakness()[0]?.[0],all=sequence().filter(k=>stages.indexOf(group(k))>=stages.indexOf(lv)&&stages.indexOf(group(k))<=stages.indexOf(P.goal)&&!P.done[k]&&!P.skip[k]),pace=left()>0?all.length/left():0
 const weight=plan(P.duration,P.priority,({kana:'words',reading:'lesson',particle:'grammar',verb:'grammar',dictation:'listen'})[weak]||weak,due().length,miss,pace>1)
 const next=await lesson(nextLesson()),target=Math.min(all.length,Math.ceil(pace?7*pace:Math.max(1,P.duration/8)))
 const weekDone=Object.values(P.done).filter(d=>dayDiff(clock(),d)>=0&&dayDiff(clock(),d)<7).length
 return '<div class="stack"><div class="between">'+countdown()+link('setup','change','ghost','pencil')+'</div><div class="columns"><div class="stack">'+daily()+'<div class="panel">'+head('Checklist|कार्य सूची|Aaj ki list|आजची यादी',tag(P.duration+' '+t('min')))+Object.entries(weight).map(([k,n])=>'<div class="line">'+iconbtn('task:'+k,today().tasks[k]?'circle-check':'circle',t(k))+'<a class="grow" href="#'+(k==='lesson'?'lesson/'+next.id:k==='review'?'cards':k)+'">'+t(k)+'</a><b>'+n+' '+t('min')+'</b></div>').join('')+'</div></div><div class="stack"><div class="panel stack">'+head('recommend')+'<b>'+esc(tr(next.title))+'</b>'+link('lesson/'+next.id,'start','primary')+(miss?'<p>'+t('Welcome back. Extra review time is built into today’s plan.|वापसी पर आज दोहराने के लिए ज़्यादा समय है।|Welcome back! Aaj revision ke liye extra time rakha hai.|पुन्हा स्वागत. आज उजळणीसाठी जास्त वेळ ठेवला आहे.')+'</p>':'')+(weak?'<small>'+t('weak')+' · '+t(weak)+'</small>':'')+'<p>'+t('Next 7 days|अगले 7 दिन|Agle 7 din|पुढील ७ दिवस')+' · '+target+' '+t('lessons')+'<br>'+t('Next 30 days|अगले 30 दिन|Agle 30 din|पुढील ३० दिवस')+' · '+Math.min(all.length,Math.ceil(pace?30*pace:target*30/7))+' '+t('lessons')+'</p><small>'+t('Based on available lessons only. Last 7 days|केवल उपलब्ध पाठों पर आधारित। पिछले 7 दिन|Sirf available lessons ke hisaab se. Pichhle 7 din|उपलब्ध धड्यांवर आधारित. मागील ७ दिवस')+' · '+weekDone+'</small></div>'+calendar()+'</div></div></div>'
}
export function analytics(){
 const streak=progressStreak(P.days),seconds=Object.values(P.days).reduce((sum,d)=>sum+d.seconds,0),ex=P.history.filter(h=>h.level===P.goal),c=Object.entries(P.cards)
 const examSum=ex.reduce((v,r)=>[v[0]+r.hit,v[1]+r.n],[0,0])
 const recent=ex.slice(0,5),sample=recent.reduce((v,r)=>v+r.n,0)
 const mastery=[['words',':w:'],['kanji',':k:'],['grammar',':g']].map(([name,marker])=>{
  const seen=c.filter(([k])=>k.includes(marker)&&!(name==='words'&&/^F-0[1-9]:|^F-10:/.test(k))&&P.cards[k].reps)
  return '<div class="line">'+emblem(name)+'<b class="grow">'+t(name)+'</b>'+seen.length+' · '+(name==='kanji'?Object.values(P.mastery).filter(isMastered).length:seen.filter(([,s])=>s.interval>=21&&s.reps>=3).length)+'</div>'
 }).join('')
 return '<div class="stack">'+badge()+'<div class="tiles">'+[['lessons',count()+' / '+sequence().length],['time',Math.floor(seconds/60)+' '+t('min')],['streak',streak.current],['due',due().length],...['reading','listen'].map(k=>[k,pct(statSum(k).hit,statSum(k).n)]),['exams',pct(...examSum)],['accuracy',pct(statSum().hit,statSum().n)]].map(([k,v])=>'<div class="panel"><small>'+t(k)+'</small><big>'+v+'</big></div>').join('')+'</div><div class="panel stack">'+head('Course progress|पाठ्यक्रम प्रगति|Course progress|अभ्यासक्रम प्रगती',tag(pct(count(),sequence().length)))+stages.map(l=>'<div class="between"><b>'+t(l)+'</b>'+bar(catalog[l].ids.filter(x=>P.done[x]).length,catalog[l].lessons)+'</div>').join('')+week()+'</div><div class="panel">'+head('Learned · Mastered|सीखे · पक्के हुए|Seekhe · Mastered|शिकलेले · पक्के')+mastery+'<small>'+t('Kanji need two spaced recalls in each of five skills. Words and grammar need three successful reviews and a 21-day interval.|कांजी के पाँचों कौशल में अंतराल के बाद दो बार सही जवाब दें। शब्द और व्याकरण के लिए तीन सफल अभ्यास और 21 दिन का अंतर चाहिए।|Kanji ki har skill mein gap ke saath 2 sahi recalls chahiye. Words aur grammar ke liye 3 reviews aur 21 din ka gap chahiye.|कांजीच्या पाचही कौशल्यांत अंतर ठेवून दोनदा योग्य उत्तर द्या. शब्द व व्याकरणासाठी तीन यशस्वी उजळण्या व २१ दिवसांचे अंतर हवे.')+'</small></div><div class="panel stack">'+head(P.goal+' · '+t('Readiness|तैयारी|Taiyaari|तयारी'))+'<p>'+(sample>=20?pct(recent.reduce((v,r)=>v+r.hit,0),sample)+' · '+t('score'):t('Complete 20 exam questions first.|पहले 20 परीक्षा प्रश्न हल करें।|Pehle 20 exam questions karo.|आधी २० परीक्षा प्रश्न सोडवा.'))+'</p><small>'+t('Based on up to five recent tests. This cannot predict passing.|हाल की पाँच परीक्षाओं तक का अभ्यास आँकड़ा। पास होने की भविष्यवाणी नहीं।|Last 5 tests tak ki accuracy hai. Pass prediction nahi hai.|अलीकडील पाच चाचण्यांपर्यंतचा अंदाज. उत्तीर्ण होण्याचे भाकीत नाही.')+'</small>'+link('exams','exams')+'</div><div class="panel">'+head('weak',tag(P.stage))+(weakness().map(([k,s])=>'<div class="line"><b class="grow">'+t(k)+'</b>'+pct(s.hit,s.n)+'</div>').join('')||empty())+'</div></div>'
}
export function awards(){
 const streak=progressStreak(P.days),week=Array.from({length:7},(_,n)=>P.days[clock(-n)]?.xp||0).filter(Boolean).length
 let items=[[count(),1,'First lesson|पहला पाठ|Pehla lesson|पहिला धडा'],[week,5,'Study 5 of 7 days|7 में 5 दिन पढ़ें|7 mein se 5 din padho|७ पैकी ५ दिवस शिका'],[streak.best,7,'Best streak|सबसे लंबी लड़ी|Best streak|सलग अभ्यासाचा विक्रम'],[statSum('reading').hit,20,'reading'],[statSum('listen').hit,20,'listen'],[Object.entries(P.cards).filter(([id,s])=>!id.includes(':k:')&&s.interval>=21&&s.reps>=3).length+Object.values(P.mastery).filter(isMastered).length,25,'Mastery|महारत|Mastery|प्रभुत्व']]
 return '<div class="stack">'+badge()+items.map(([v,m,key])=>'<div class="panel row">'+emblem(v>=m?'trophy':'target')+'<div class="grow"><div class="between"><b>'+t(key)+'</b>'+v+'/'+m+'</div>'+bar(v,m)+'</div></div>').join('')+stages.map(l=>catalog[l].ids.every(id=>P.done[id])?'<div class="cert panel stack">'+i('award',50)+'<h2>'+displayName()+'</h2><b>'+t(l)+' · '+catalog[l].lessons+' '+t('lessons')+'</b><p>'+t('Unofficial certificate of completion for included lessons only|शामिल पाठों का अनौपचारिक पूर्णता प्रमाणपत्र|Included lessons ka unofficial completion certificate|समाविष्ट धडे पूर्ण केल्याचे अनधिकृत प्रमाणपत्र')+'</p>'+btn('print','print')+'</div>':'').join('')+'</div>'
}

export function profilesPage(){
 const add=t('New learner|नया विद्यार्थी|Naya learner|नवीन विद्यार्थी')
 return '<div class="stack"><div class="panel stack">'+head('profiles')+
 '<small>'+t('Everyone using this browser can switch profiles. Progress and settings are separate.|इस ब्राउज़र में कोई भी प्रोफ़ाइल बदल सकता है। प्रगति और सेटिंग अलग रहेंगी।|Is browser mein koi bhi profile switch kar sakta hai. Progress aur settings alag rahengi.|या ब्राउझरमध्ये कोणीही प्रोफाइल बदलू शकतं. प्रगती आणि सेटिंग्ज स्वतंत्र राहतात.')+'</small>'+
 profiles.map(r=>'<div class="line"><b class="grow">'+esc(r.name||t('anonymous'))+'</b>'+(r.id===active?link('settings','change','ghost','pencil'):btn('switch:'+r.id,'Switch|बदलें|Switch karo|बदला'))+'</div>').join('')+
 '</div><form id="createProfile" class="panel stack"><h2>'+add+'</h2>'+nameField(true)+'<button class="primary">'+add+'</button></form><div class="panel stack">'+head('offline')+
 btn('exportAll','Back up all profiles|सभी प्रोफ़ाइल सहेजें|Sabka backup lo|सर्व प्रोफाइल साठवा','','download')+
 btn('importCopy','Restore as new profiles|अलग प्रोफ़ाइल में वापस लाएँ|Nayi profiles mein restore karo|नवीन प्रोफाइल म्हणून परत आणा','','upload')+
 '<input type="file" id="restoreCopy" hidden accept=".json,application/json,text/plain">'+link('offline','offline')+'</div></div>'
}
