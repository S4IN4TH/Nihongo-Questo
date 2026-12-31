import {readingCue} from './reading.js'
import {P,save} from './store.js'
import {t,tr,esc,link,btn,iconbtn,tag,head,list,sentence,audio,bar,tab,select,choices,empty,jp,$,i,toast} from './ui.js'
import {lessonURL,group,lessons,lesson,kanjis,nextLesson,sequence,words,grammar,kanji,pool,card,data} from './content.js'
import {catalog} from './catalog.js'
import {stages,clean} from './core.js'

export const levelTabs=(name,level,levels=stages)=>'<div class="tabs">'+levels.map(l=>tab(name+'/'+l,l,l===level)).join('')+'</div>'
const furigana=()=>btn('ruby','ふりがな',P.ruby?'chosen':'')+btn('roman','Rōmaji',P.roman?'chosen':'')
const lessonLine=(l,current)=>'<a class="line" href="#lesson/'+l.id+'"><span class="dotnum" '+(P.done[l.id]?'style="--tone:var(--good)"':'')+'>'+(P.done[l.id]?i('check'):l.id.split('-')[1])+'</span><div class="grow"><b>'+esc(tr(l.title))+'</b><small lang="ja">'+esc(l.rule)+'</small></div>'+(l.id===current?i('circle-play',27):P.skip[l.id]?tag('Skip|छोड़ा|Skip|वगळले'):i('chevron-right',17))+'</a>'
const bonusLabel='Extra reading|अतिरिक्त पठन|Extra reading|अधिक वाचन'
export async function road(level){
 const ls=await lessons(level),n=ls.filter(l=>P.done[l.id]).length,current=nextLesson()
 const jump=ls.length>20?select('jumpLesson',[['',t('Choose a lesson|पाठ चुनें|Lesson chuno|धडा निवडा')],...ls.map(l=>[l.id,l.id+' · '+tr(l.title)])],'','lessons'):''
 const extra=catalog[level].supplements
 const extraIndex=Object.keys(extra).length?'<details class="panel"><summary>'+t(bonusLabel)+' · '+Object.keys(extra).length+'</summary>'+ls.filter(l=>extra[l.id]).map(l=>'<a class="line" href="#'+lessonURL(extra[l.id])+'">'+tag(l.id)+'<span>'+esc(tr(l.title))+'</span></a>').join('')+'</details>':''
 return '<div class="stack">'+levelTabs('learn',level)+'<div class="panel stack"><div class="between"><h2>'+t(level)+'</h2><b>'+n+' / '+ls.length+'</b></div>'+bar(n,ls.length)+'<div class="wrap">'+(P.stage!==level?btn('adopt:'+level,'Set as current|वर्तमान स्तर चुनें|Current level banao|चालू पातळी ठेवा','primary'):link('lesson/'+current,'recommend','primary','play'))+link('placement','placement','ghost')+'</div></div><div class="wrap">'+['words',...(level==='F'?['kana']:[]),'grammar','kanji'].map(k=>link(k+'/'+(k==='kanji'&&level==='F'?'N5':level),k)).join('')+'</div>'+jump+extraIndex+Array.from({length:Math.ceil(ls.length/10)},(_,n)=>'<div class="panel">'+ls.slice(n*10,n*10+10).map(l=>lessonLine(l,current)).join('')+'</div>').join('')+'</div>'
}
export const steps=['learn','Understand|समझें|Samjho|समजून घ्या','practice','Apply|इस्तेमाल|Use karo|वापरा','test','review']
const note=l=>'<div class="stack"><p class="formula" lang="ja">'+esc(l.rule)+'</p><p>'+esc(tr(l.explain))+'</p>'+(l.tip?'<div class="callout">'+esc(tr(l.tip))+'</div>':'')+'</div>'
const samples=l=>'<div>'+l.examples.map(e=>sentence(e)).join('')+'</div>'
const marks=id=>iconbtn('mark:'+id,'bookmark','book',P.marks[id])
function kanaGrid(l){return '<div class="kanagrid">'+l.words.map(([j,k,m])=>'<button data-a="say:0:'+esc(k)+'"><span class="jp" lang="ja">'+esc(j)+'</span>'+(P.roman?'<small>'+tr(m)+'</small>':'')+'</button>').join('')+'</div>'}
function wordRows(l){return l.kana?kanaGrid(l):'<div>'+words([l]).map(c=>'<div class="line"><div class="grow">'+jp(c.w[0],c.w[1])+'<small>'+esc(tr(c.w[2]))+'</small></div>'+audio(c.w[1])+marks(c.id)+'</div>').join('')+'</div>'}
const readBody=l=>'<p class="jp" lang="ja">'+esc(l.read[0])+'</p><details><summary>'+t('transcript')+'</summary><p class="jp">'+esc(l.read[1])+'</p></details>'+btn('say:0:'+l.read[1],'play','','volume-2')
export async function table(){
 const d=await data('drills')
 return '<details class="panel"><summary>'+t('verb')+'</summary><div class="stack"><p>'+t('Group 1 changes the final sound. Group 2 drops る. Learn する and 来る separately. ます is polite, dictionary forms are plain.|पहले समूह में अंतिम ध्वनि बदलती है। दूसरे में る हटता है। する और 来る अलग सीखें। ます विनम्र और शब्दकोश रूप सामान्य है।|Group 1 ka last sound badalta hai. Group 2 mein る hatao. する aur 来る alag seekho. ます polite hai, dictionary form plain hai.|पहिल्या गटाचा शेवटचा उच्चार बदलतो. दुसऱ्यात る काढा. する व 来る वेगळे शिका. ます नम्र, शब्दकोशातील रूप साधे आहे.')+'</p>'+d.verbs.map(([j,g,forms])=>'<div><b>'+j+' · '+g+'</b><div class="table">'+['ます','ない','て','た','ません','ました'].map((x,n)=>'<span><small>'+x+'</small>'+forms[n]+'</span>').join('')+'</div></div>').join('')+link('verb','verb')+'</div></details>'
}
export async function player(id,num){
 const l=await lesson(id),step=Number(num??P.resume[id]??0)
 if(!l||!steps[step])return link('learn','learn')
 const level=group(id),seq=sequence(),next=seq[seq.indexOf(id)+1]
 P.resume[id]=step
 if(!P.done[id]&&!P.skip[id])P.lastLesson=id
 save()
 let body='',action=link('lesson/'+id+'/'+(step+1),'next','primary grow')
 const header='<div class="between"><span class="kicker">'+t(level)+'　/　'+id.split('-')[1]+'</span><div class="wrap noprint">'+furigana()+'</div></div><h1>'+esc(tr(l.title))+'</h1><div class="tabs noprint">'+steps.map((s,n)=>tab('lesson/'+id+'/'+n,s,n===step)).join('')+'</div>'
 if(step===0)body='<div class="panel stack"><strong class="pink">'+t('Goal|लक्ष्य|Goal|ध्येय')+' · '+esc(l.rule)+'</strong><p>'+esc(tr(l.explain))+'</p><hr><h3>'+t(l.kana?'kana':'words')+'</h3>'+wordRows(l)+'</div>'
 if(step===1||step===5){
  let chars=level==='F'?[]:(await kanjis(level)).filter(k=>l.words.some(([j])=>j.includes(k.char))).slice(0,5)
  body='<div class="panel stack">'+note(l)+samples(l)+(chars.length?'<div class="wrap">'+chars.map(k=>link('write/'+level+'/'+k.char,k.char+' · '+tr(k.meaning))).join('')+'</div>':'')+'</div>'+(level!=='F'?await table():'')
 }
 if(step===2){body='<div class="panel stack">'+head('practice')+btn('guided:'+id,'start','primary','play')+btn('deck:'+id,'cards','','layers')+btn('pairlesson:'+id,'matching','','combine')+'</div>'}
 if(step===3){body='<div class="panel stack">'+head('reading')+readBody(l)+btn('apply:'+id,'check','primary')+'</div><div class="panel stack">'+head('listen')+btn('say:0:'+l.examples[0][1],'play','','volume-2')+'<details><summary>'+t('transcript')+'</summary>'+samples(l)+'</details></div>'}
 const supplement=catalog[level].supplements[id]
 if(supplement&&[1,3,5].includes(step))body+=link(lessonURL(supplement),bonusLabel,'left','book-open-text')
 if(step===4){body='<div class="panel stack">'+head('test')+'<p>'+t('Score at least 70% to complete this lesson. You can retry any time.|पाठ पूरा करने के लिए कम से कम 70% पाएँ। फिर से कोशिश कर सकते हैं।|Lesson complete karne ke liye 70% chahiye. Kabhi bhi retry karo.|धडा पूर्ण करण्यासाठी किमान ७०% मिळवा. कधीही पुन्हा प्रयत्न करा.')+'</p>'+btn('chapter:'+id,'start','primary','clipboard-check')+'</div>';action=link('lesson/'+id+'/5','summary','grow')}
 if(step===5){
  body='<div class="between">'+tag(P.done[id]?'done':'summary')+btn('print','print','','printer')+'</div>'+body+'<div class="panel stack">'+wordRows(l)+readBody(l)+btn('deck:'+id,'cards','','layers')+'</div>'
  action=next?link('lesson/'+next+'/0','next','primary grow'):link('awards','awards','primary grow')
 }
 return '<div class="stack">'+header+body+'<div class="wrap">'+link(step?'lesson/'+id+'/'+(step-1):'learn/'+level,'back')+action+'</div>'+(P.done[id]?'':btn('skip:'+id,P.skip[id]?'Undo skip|वापस जोड़ें|Skip hatao|पुन्हा जोडा':'Skip lesson|पाठ छोड़ें|Lesson skip karo|धडा वगळा','ghost'))+'</div>'
}

let browsing=[],visible=[],currentKind,libraryRequest=0,page=0
const searchText=new WeakMap()
const topicsByName={
 people:'People & family|लोग और परिवार|Log aur family|लोक व कुटुंब',society:'Society|समाज|Samaaj|समाज',
 study:'Learning|शिक्षा|Padhai|शिक्षण',work:'Work|काम|Kaam|काम',health:'Health & feelings|सेहत और भावनाएँ|Sehat aur feelings|आरोग्य व भावना',
 time:'Time & quantity|समय और मात्रा|Time aur quantity|वेळ व प्रमाण',life:'Daily life|रोज़मर्रा|Roz ki life|दैनंदिन जीवन',
 verbs:'Actions|क्रियाएँ|Actions|कृती',world:'Nature & places|प्रकृति और जगहें|Nature aur jagah|निसर्ग व ठिकाणे',tech:'Science|विज्ञान|Science|विज्ञान',
 arts:'Culture|संस्कृति|Culture|संस्कृती',quality:'Descriptions|वर्णन|Description|वर्णन'
}
const kanaPractice=(char='あ')=>link('kwrite/'+char,t('kana')+' · '+t('write'),'','pen-line')
const dailyPractice=level=>link('master/'+level,'Daily kanji|रोज़ की कांजी|Roz ki kanji|रोजची कांजी','','calendar-days')
const libraryQuery=s=>clean(s).replace(/[・'’\-]/gu,'')
function searchIndex(c){
 const k=c.detail
 const fields=[c.w[0],c.w[1],...c.w[2],...c.topic||[],...k?.title||[]]
 if(c.kind==='kanji'){
  fields.push(k.radical,k.parts,k.on,k.kun,...k.wordRoma)
  for(const [reading,roman] of Object.values(k.readings).flat())fields.push(reading,roman)
  for(const [j,q,m] of [...k.vocabulary,...k.examples,...k.contextUsage||[]])fields.push(j,q,...m)
 }
 // Keep field boundaries when normalizing spaces. A reading should never
 // match the end of the English gloss joined to the next translation.
 return fields.map(libraryQuery).join('\n')
}
export async function library(kind,level){
 if(kind==='kana')level='F'
 if(kind==='kanji'&&!catalog[level]?.kanji)level='N5'
 const request=++libraryRequest
 let cards=[]
 if(kind==='book'){
   for(const id of Object.keys(P.marks).filter(id=>P.marks[id])){
    const c=await card(id)
    if(request!==libraryRequest)return ''
    if(c)cards.push(c)
   }
 }else cards=await pool(level,kind)
 if(request!==libraryRequest)return ''
 const topics=kind==='words'?[['',t('all')],...Object.entries(topicsByName).filter(([k])=>cards.some(c=>c.w[3]===k)).map(([k,v])=>[k,tr(v)]),...(await lessons(level)).filter(l=>!l.kana).map(l=>[l.id,tr(l.title)])]:[]
 if(request!==libraryRequest)return ''
 // Commit the index only when the complete, most recent request is ready.
 browsing=cards;currentKind=kind;page=0
 const tabs=kind==='book'||kind==='kana'?'':levelTabs(kind,level,kind==='kanji'?stages.filter(l=>catalog[l].kanji):stages)
 const practice=kind==='kanji'?dailyPractice(level)+link('write/'+level,'write','','pen-line'):kind==='kana'?kanaPractice():''
 const hint=kind==='kanji'?({N5:'食 · たべる · taberu',N4:'言 · いう · iu',N3:'変 · かえる · kaeru'}[level]):'日本語 · '+t(kind)
 return '<div class="stack">'+tabs+'<div class="row"><label class="grow">'+t('search')+'<input type="search" id="query" placeholder="'+esc(hint)+'"></label>'+(topics.length?'<div style="max-width:43%">'+select('topic',topics,'','Topic or lesson|विषय या पाठ|Topic ya lesson|विषय किंवा धडा')+'</div>':'')+'</div><div class="wrap">'+practice+btn('libcards','cards','','layers')+(kind==='book'?'':link('book','book','ghost','bookmark'))+'</div><div class="stack" id="matches">'+libHTML(null)+'</div></div>'
}
export function libHTML(change=0){
 const val=change===null?'':libraryQuery($('#query')?.value),topic=change===null?'':$('#topic')?.value
 visible=browsing.filter(c=>{
  if(topic&&topic!==c.lesson&&topic!==c.w[3])return false
  if(!val)return true
  if(!searchText.has(c))searchText.set(c,searchIndex(c))
  return searchText.get(c).includes(val)
 })
 if(val&&currentKind==='kanji')visible.sort((a,b)=>Number(b.w[0]===val)-Number(a.w[0]===val))
 const total=visible.length
 page=Number.isSafeInteger(change)&&change?Math.max(0,Math.min(page+change,Math.ceil(total/20)-1)):0
 const rows=visible.slice(page*20,page*20+20)
 return '<div class="between">'+tag(total+' · '+t(currentKind))+'<div class="wrap">'+(page?btn('page:-1','back'):'')+((page+1)*20<total?btn('page:1','next'):'')+'</div></div>'+(total?'<div class="panel">'+rows.map(c=>{
   let [j,k,m]=c.w
   const cue=c.kind==='kanji'?'<small lang="ja">'+esc(c.detail.compound[0]+' · '+k)+'</small>':''
   return '<div class="line"><a class="grow" href="#entry/'+encodeURIComponent(c.id)+'"><b class="jp" lang="ja">'+esc(j)+'</b><small>'+esc(c.kind==='grammar'?tr(c.detail.title):(c.kind==='kanji'?'':k+' · ')+tr(m))+'</small>'+cue+'</a>'+audio(k)+marks(c.id)+'</div>'
 }).join('')+'</div>':empty())
}
export const libIDs=()=>visible.slice(page*20,page*20+20).map(c=>c.id)

const usageNotes={
 whole:'Learn this reading as a whole word.|इस पूरे शब्द की रीडिंग साथ सीखें।|Poore word ki reading saath seekho.|पूर्ण शब्दाचे वाचन एकत्र शिका.',
 voiced:'Listen for voicing in the later part of this word.|यहाँ दूसरे भाग की शुरुआत घोष ध्वनि से होती है।|Yahaan doosra part voiced sound se shuru hota hai.|येथे दुसरा भाग सघोष ध्वनीने सुरू होतो.',
 small:'Give っ one beat before the next consonant.|अगले व्यंजन से पहले っ को एक मात्रा दें।|Agle consonant se pehle っ ko ek beat do.|पुढच्या व्यंजनाआधी っ ला एक मात्रा द्या.',
 counter:'Listen for the sound change when counting.|गिनते समय ध्वनि में बदलाव सुनें।|Ginte waqt sound ka change suno.|मोजताना उच्चारातील बदल ऐका.',
 clock:'Use this reading to tell the time.|समय बताते समय ऐसे पढ़ें।|Time bataate waqt aise padho.|वेळ सांगताना असे वाचा.',
 date:'Use this reading for a calendar date.|तारीख बताने के लिए ऐसे पढ़ें।|Date bataane ke liye aise padho.|तारीख सांगताना असे वाचा.',
 month:'The month ends in がつ.|महीने का नाम がつ पर खत्म होता है।|Month ka naam がつ par khatam hota hai.|महिन्याचे नाव がつ ने संपते.',
 through:'Read 中 as じゅう for the whole time span.|पूरी अवधि के लिए 中 को じゅう पढ़ें।|Poori duration ke liye 中 ko じゅう padho.|पूर्ण कालावधीसाठी 中 चे वाचन じゅう आहे.',
 first:'ついたち is the first of the month. One day is いちにち.|ついたち महीने की पहली तारीख है। एक दिन को いちにち कहते हैं।|ついたち mahine ki pehli tareekh hai. Ek din ko いちにち bolte hain.|ついたち म्हणजे महिन्याची पहिली तारीख. एक दिवस म्हणजे いちにち.',
 minutes:'じゅっぷん counts minutes. じゅうぶん means enough.|じゅっぷん दस मिनट हैं। じゅうぶん का अर्थ पर्याप्त है।|じゅっぷん das minute hain. じゅうぶん ka matlab kaafi hai.|じゅっぷん म्हणजे दहा मिनिटे. じゅうぶん म्हणजे पुरेसे.',
 time:'なんじ asks for the hour. いつ asks when.|なんじ से समय और いつ से कब पूछते हैं।|なんじ se time aur いつ se kab poochhte hain.|なんじ म्हणजे किती वाजता आणि いつ म्हणजे कधी.',
 sunday:'The first 日 is にち. The last is び.|पहला 日 にち है। आखिरी び है।|Pehla 日 にち hai. Aakhri び hai.|पहिले 日 म्हणजे にち आणि शेवटचे び.',
 school:'ガク becomes がっ before こう here.|यहाँ こう से पहले ガク बदलकर がっ हो जाता है।|Yahaan こう se pehle ガク badalkar がっ hota hai.|इथे こう च्या आधी ガク चे がっ होते.',
 fireworks:'Here 火 changes from ひ to び after 花.|यहाँ 花 के बाद 火 की ध्वनि ひ से び हो जाती है।|Yahaan 花 ke baad 火 ka ひ se び ho jaata hai.|इथे 花 नंतर 火 चा ひ बदलून び होतो.',
 come:'来 changes in 来る（くる）, 来ます（きます）and 来ない（こない）.|来 का उच्चारण बदलता है। 来る（くる）, 来ます（きます）, 来ない（こない）。|来 ki reading badalti hai. 来る（くる）, 来ます（きます）, 来ない（こない）.|来 चा उच्चार बदलतो. 来る（くる）, 来ます（きます）, 来ない（こない）.',
 eat:'Kun reading. 食 supplies た and べる follows in kana.|कुन रीडिंग। 食 को た पढ़ें। べる काना में है।|Kun reading. 食 ko た padho. べる kana mein hai.|कुन वाचन. 食 म्हणजे た आणि पुढे べる कानामध्ये आहे.',
 meal:'食 is read ショク in this compound.|इस शब्द में 食 को ショク पढ़ें।|Is word mein 食 ko ショク padho.|या शब्दात 食 चे वाचन ショク आहे.',
 go:'行く means to go. The past form is 行った（いった）.|行く का अर्थ जाना है। भूतकाल में 行った（いった）।|行く yaani jaana. Past mein 行った（いった）.|行く म्हणजे जाणे. भूतकाळात 行った（いった）.',
 conduct:'With う, read 行 as おこな.|う के साथ 行 को おこな पढ़ें।|う ke saath 行 ko おこな padho.|う सोबत 行 चे वाचन おこな आहे.',
 open:'A door opens with あく. Opening a meeting uses ひらく.|दरवाज़ा खुलने के लिए あく और बैठक शुरू करने के लिए ひらく।|Darwaaza khulne ke liye あく, meeting shuru karne ke liye ひらく.|दार उघडते तेव्हा あく, सभा सुरू करताना ひらく.',
 live:'生 is read い before きる.|きる से पहले 生 को い पढ़ें।|きる se pehle 生 ko い padho.|きる च्या आधी 生 चे वाचन い आहे.',
 student:'生 is read セイ here, as in 先生.|यहाँ 生 को 先生 की तरह セイ पढ़ें।|Yahaan 生 ko 先生 ki tarah セイ padho.|येथे 先生 प्रमाणे 生 चे वाचन セイ आहे.',
 adult:'Read 大人 together as おとな.|大人 को एक साथ おとな पढ़ें।|大人 ko ek saath おとな padho.|大人 एकत्र おとな असे वाचा.',
 one:'Count one person as ひとり and two as ふたり.|एक व्यक्ति ひとり, दो लोग ふたり।|Ek insaan ひとり, do log ふたり.|एक व्यक्ती ひとり, दोन माणसे ふたり.',
 two:'Count two people as ふたり and three as さんにん.|दो लोग ふたり, तीन लोग さんにん।|Do log ふたり, teen log さんにん.|दोन माणसे ふたり, तीन माणसे さんにん.',
 friends:'The ending here is だち. 友達 can mean one friend.|अंत में だち है। 友達 एक दोस्त भी हो सकता है।|End mein だち hai. 友達 ek dost bhi ho sakta hai.|शेवट だち होतो. 友達 म्हणजे एक मित्रही असू शकतो.',
 uncrowded:'すく describes thinning crowds. あく can describe a seat becoming free.|भीड़ घटे तो すく। सीट खाली हो तो あく।|Bheed kam ho toh すく. Seat khaali ho toh あく.|गर्दी कमी झाली तर すく. जागा रिकामी झाली तर あく.',
 chill:'さむけ describes chills. かんき refers to cold air.|सिहरन के लिए さむけ और ठंडी हवा के लिए かんき।|Thand lagne par さむけ, thandi hawa ke liye かんき.|हुडहुडीसाठी さむけ आणि थंड हवेसाठी かんき.',
 thanks:'Here 御 is the polite prefix お.|यहाँ 御 विनम्र उपसर्ग お है।|Yahaan 御 polite prefix お hai.|येथे 御 हा आदरार्थी उपसर्ग お आहे.'
}
const readingHint='On readings often occur in compounds. Kun readings often occur with kana endings. Check each word.|ऑन रीडिंग अक्सर संयुक्त शब्दों में होती है। कुन रीडिंग के बाद अक्सर काना आते हैं। हर शब्द अलग जाँचें।|On readings aksar compounds mein aati hain. Kun ke baad aksar kana aate hain. Har word alag check karo.|ओन वाचन अनेकदा संयुक्त शब्दांत येते. कुन वाचनानंतर अनेकदा काना येतात. प्रत्येक शब्द तपासा.'
const marksHint='In た.べる, the dot marks the start of okurigana. Write 食べる. A hyphen marks an attached form. A final ッ signals a doubled consonant in a compound.|た.べる में बिंदु के बाद ओकुरिगाना है। लिखें 食べる। छोटा डैश शब्द से जुड़ना दिखाता है। अंत का ッ अगली व्यंजन ध्वनि को लंबा करता है।|た.べる mein dot ke baad okurigana hai. Likho 食べる. Hyphen kisi aur hissa se judna dikhaata hai. Last ッ agle consonant ko lamba karta hai.|た.べる मध्ये बिंदूनंतर ओकुरिगाना आहे. लिहा 食べる. छोटी आडवी रेघ शब्दाला जोडणे दाखवते. शेवटचे ッ पुढील व्यंजन लांबवते.'
export const readingChip=([form,roman],char)=>{
 const cue=char?readingCue(char,form):null
 const [base,ending]=form.split('.')
 return '<span><b lang="ja">'+esc(base)+(ending?'<span class="lilac">.'+esc(ending)+'</span>':'')+'</b>'+(P.roman?' <span class="muted">'+esc(roman)+'</span>':'')+
  (cue?.[0]?'<small lang="ja">'+esc(cue[0])+'（'+esc(cue[1])+'）</small>':'')+(cue?audio(cue[1]):'')+'</span>'
}
const readingGroup=(key,arr,char)=>'<div><small>'+esc(t(key))+'</small><div class="wrap">'+(arr.length?arr.map(r=>readingChip(r,char)).join(''):'<small>— '+esc(t('None selected|कोई चयनित नहीं|Koi select nahi|निवडलेले नाही'))+'</small>')+'</div></div>'
const renderRuby=(j,runs)=>{
 let n=0
 return '<span class="jp" lang="ja">'+(P.ruby?esc(j).replace(/[一-龯々]+/gu,group=>'<ruby>'+group+'<rt>'+esc(runs[n++])+'</rt></ruby>'):esc(j))+'</span>'
}
export function kanjiRow(k,[j,q,m],n){
 const usage=k.usage[j],roman=k.wordRoma[n]
 return '<div class="sentence"><div class="grow">'+renderRuby(j,k.ruby[n])+
  (P.roman&&roman?'<small class="lilac">'+esc(roman)+'</small>':'')+
  '<small>'+esc(tr(m))+'</small>'+(usage?'<small class="pink">'+esc(t(usageNotes[usage]))+'</small>':'')+
  '</div>'+audio(q)+'</div>'
}
function compareKanji(k){
 if(!k.compare)return ''
 return '<div class="panel stack"><h3>'+t('Compare shapes|आकार की तुलना|Shapes compare karo|आकारांची तुलना करा')+'</h3>'+
  (k.contrast||[]).map(note=>'<p>'+esc(tr(note))+'</p>').join('')+
  '<div>'+k.compare.map(([c,lv,parts,m])=>'<a class="line" href="#entry/'+encodeURIComponent(lv+':k:'+c)+'"><big lang="ja">'+esc(c)+'</big><div class="grow">'+esc(tr(m))+'<small lang="ja">'+esc(parts)+'</small></div>'+tag(lv)+i('chevron-right',17)+'</a>').join('')+'</div></div>'
}
export function kanjiInfo(k){
 const other=(k.contextUsage||[]).map(([j,q,m,source],n)=>'<div><small>'+esc(t(source==='gov'?'Also in the Jōyō list|जोयो सूची में भी|Jōyō list mein bhi|जोयो यादीतही':'Other dictionary usage|शब्दकोश में अन्य प्रयोग|Dictionary mein aur use|शब्दकोशातील इतर वापर'))+'</small>'+
  readingChip(k.readings.context[n])+' · <span lang="ja">'+esc(j)+'（'+esc(q)+'）</span> · '+esc(tr(m))+audio(q)+'</div>').join('')
 return '<div class="panel stack"><div class="between"><span lang="ja" class="bigchar">'+esc(k.char)+'</span><big class="grow">'+esc(tr(k.meaning))+'</big></div>'+
 '<div class="wrap">'+tag(k.count+' '+t('strokes|स्ट्रोक|strokes|रेषा'))+tag(t('Index radical|शब्दकोश मूल|Dictionary radical|शब्दकोशातील मूलचिन्ह')+' · '+k.radical+' #'+k.radicalNo)+'</div>'+
 '<div><small>'+t('Shape cues|आकार के संकेत|Shape hints|आकाराच्या खुणा')+'</small><span class="jp" lang="ja">'+esc(k.parts)+'</span></div>'+
 '<div class="callout"><small>'+t('Memory aid|याद रखने की तरकीब|Yaad rakhne ki trick|आठवण्याची युक्ती')+'</small>'+esc(tr(k.memo))+'</div>'+
 '<div class="wrap noprint">'+furigana()+'</div>'+
 '<div class="double nest">'+readingGroup('kon',k.readings.on,k.char)+readingGroup('kkun',k.readings.kun,k.char)+'</div>'+other+
 '<details><summary>'+t('Reading guide|पढ़ने का तरीका|Kaise padhein|वाचन मार्गदर्शक')+'</summary><p>'+t(readingHint)+'</p><p>'+t(marksHint)+'</p>'+(k.char==='大'?'<p>'+t('大いに is an adverb that can stand alone.|大いに अलग से इस्तेमाल होने वाला क्रिया विशेषण है।|大いに apne aap mein ek adverb hai.|大いに हे स्वतंत्रपणे वापरता येणारे क्रियाविशेषण आहे.')+'</p>':'')+'</details></div>'+
 '<div class="panel stack"><h3>'+t('kvocab')+'</h3><div>'+k.vocabulary.map((r,n)=>kanjiRow(k,r,n)).join('')+'</div></div>'+
 '<div class="panel stack"><h3>'+t('kcontext')+'</h3><div>'+k.examples.map((r,n)=>kanjiRow(k,r,k.vocabulary.length+n)).join('')+'</div></div>'+compareKanji(k)
}
export async function entry(id){
 const c=await card(id)
 if(!c)return empty()
 let h='',lev=group(id.split(':')[0])
 if(c.kind==='kanji')h='<div class="wrap">'+link('write/'+lev+'/'+c.w[0],'write','primary','pen-line')+dailyPractice(lev)+'</div>'+(await import('./master.js')).cardProgress(c)+'<small id="voiceStatus" role="status"></small>'+kanjiInfo(c.detail)
 else {
  const l=await lesson(c.lesson)
  if(c.kind==='grammar')h='<div class="panel stack">'+note(l)+samples(l)+'</div>'+await table()
  else{
   const match=l.examples.filter(e=>e[0].includes(c.w[0])||(c.kind==='kana'&&e[1].includes(c.w[1])))
   h='<div class="panel stack">'+sentence(c.w,true)+'<hr><h3>'+t(match.length?'Examples|उदाहरण|Examples|उदाहरणे':'Lesson context|पाठ का संदर्भ|Lesson ka context|धड्याचा संदर्भ')+'</h3>'+(match.length?match.map(x=>sentence(x)).join(''):samples(l))+'</div>'
   if(c.kind==='kana')h+=kanaPractice(c.w[0])
   if(c.kind==='words'){
    const pair=(await data('contrasts')).find(r=>r.uses.some(u=>u[0]===c.w[0]))
    if(pair)h+='<div class="panel stack">'+head('contrast')+'<p>'+esc(tr(pair.explain))+'</p>'+
     pair.uses.map(([w,j,k,unit])=>'<div class="line"><div class="grow">'+link('entry/'+encodeURIComponent(unit+':w:'+w),w,'ghost')+'<p>'+jp(j,k)+'</p></div>'+audio(k)+'</div>').join('')+
     btn('drill:contrast:'+pair.level,'practice','primary')+'</div>'
   }
  }
  if(l.parent){
   const parent=await lesson(l.parent)
   h='<div class="between">'+tag(bonusLabel)+'<b>'+esc(tr(l.title))+'</b></div>'+h
   h+='<div class="panel stack">'+head('reading')+readBody(l)+btn('extra:'+l.id,'practice','primary','play')+'</div>'
   h+=link(lessonURL(l.parent),parent.id+' · '+tr(parent.title),'','book-open')
  }else h+=link(lessonURL(l.id),tr(l.title),'','book-open')
 }
 return '<div class="stack"><div class="between">'+link(c.kind+'/'+lev,c.kind,'ghost')+marks(id)+'</div>'+h+btn('one:'+id,'cards','','layers')+'</div>'
}
let strokes=[],canvas,current
function redraw(){
 const ctx=canvas.getContext('2d')
 ctx.clearRect(0,0,672,672);ctx.lineWidth=13;ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--txt');ctx.lineCap=ctx.lineJoin='round'
 for(const s of strokes){
  ctx.beginPath();ctx.moveTo(...s[0]);for(const p of s)ctx.lineTo(...p);ctx.stroke()
 }
}
export function attachCanvas(){
 canvas=$('#ink');if(!canvas)return
 strokes=[]
 const point=e=>{let r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*672/r.width,(e.clientY-r.top)*672/r.height]}
 canvas.onpointerdown=e=>{if(e.isPrimary){canvas.setPointerCapture(e.pointerId);strokes.push([point(e)])}}
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)&&strokes.length){strokes.at(-1).push(point(e));redraw()}}
}
export function penAction(a){
 const svg=$('.sheet svg')
 if(a==='trace'){svg.style.display=svg.style.display==='none'?'block':'none';svg.classList.remove('animate');$('#trace').classList.toggle('chosen',svg.style.display!=='none')}
 if(a==='animate'){svg.style.display='block';$('#trace').classList.add('chosen');svg.classList.remove('animate');void svg.getBoundingClientRect();svg.classList.add('animate')}
 if(a==='erase'||a==='reset'){if(a==='erase')strokes.pop();else strokes=[];redraw()}
}
export async function writing(lev,char){
 if(lev==='F'||!catalog[lev]?.kanji)lev='N5'
 const list=await kanjis(lev),n=Math.max(0,list.findIndex(k=>k.char===char)),k=list[n]
 return '<div class="stack">'+levelTabs('write',lev,stages.filter(l=>catalog[l].kanji))+'<div class="wrap">'+dailyPractice(lev)+kanaPractice()+'</div><div class="panel stack">'+select('glyph',list.map(x=>[x.char,x.char+' · '+tr(x.meaning)]),k.char,'kanji')+'<div class="sheet"><svg class="strokes" viewBox="0 0 109 109" stroke="currentColor" fill="none" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">'+k.paths.map((d,j)=>'<path d="'+esc(d)+'" pathLength="1" style="--delay:'+j*.58+'s"/>').join('')+'</svg><canvas id="ink" width="672" height="672" aria-label="'+t('write')+'"></canvas></div><div class="wrap">'+btn('animate','Stroke order|स्ट्रोक क्रम|Stroke order|रेषांचा क्रम','','play')+btn('trace','Trace|ट्रेस|Trace|गिरवा','chosen','','id="trace"')+iconbtn('erase','undo-2','back')+iconbtn('reset','rotate-ccw','Reset|साफ़ करें|Clear|पुसा')+'</div><small>'+t('Toggle Trace for free writing. Compare your strokes yourself.|स्वतंत्र लेखन के लिए ट्रेस हटाएँ। अपनी रेखाएँ खुद जाँचें।|Free writing ke liye Trace off karo. Strokes khud compare karo.|मोकळ्या लेखनासाठी गिरवा बंद करा. रेषा स्वतः तपासा.')+'</small><div class="row">'+btn('self:'+lev+':'+k.char+':0','again','grow')+btn('self:'+lev+':'+k.char+':2','good','primary grow')+link('write/'+lev+'/'+list[(n+1)%list.length].char,'next')+'</div></div>'+kanjiInfo(k)+'<small><a href="./data/sources.md" target="_blank" rel="noopener">KanjiVG · Ulrich Apel · CC BY-SA 3.0</a></small></div>'
}
