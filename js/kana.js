import {P} from './store.js'
import {data,lessons} from './content.js'
import {t,tr,esc,btn,iconbtn,link,tag,options} from './ui.js'

// A small kana or a length mark needs a neighbouring sound to hear its effect.
const context={'ゃ':'きゃ','ゅ':'きゅ','ょ':'きょ','ャ':'キャ','ュ':'キュ','ョ':'キョ','っ':'きって','ッ':'キット','ー':'コーヒー'}
const timing=['っ','ッ','ー']
const small='Small kana|छोटे काना|Chhote kana|लहान काना'
const strokeLabel='Stroke order|स्ट्रोक क्रम|Stroke order|रेषांचा क्रम'
const beats='Compare the beats|ध्वनि की अवधि सुनें|Beats compare karo|ध्वनीची लांबी ऐका'
const examples=['きて','きって','キット','おばさん','おばあさん','おじさん','おじいさん','ゆき','ゆうき','おねえさん','おとうさん','コーヒー']
const listen=word=>btn('say:0:'+word,word,'jp','volume-2')
const writeLink=c=>link('kwrite/'+c,c,'jp','pen-line')
const choose=(title,rows,selected)=>'<optgroup label="'+esc(t(title))+'">'+options(rows,selected)+'</optgroup>'

export async function kanaWriting(request){
 const [units,paths]=await Promise.all([lessons('F'),data('kana-strokes')])
 const sets=units.filter(l=>l.kana)
 const groups=sets.map(l=>[tr(l.title),l.words.map(([j,,m])=>[j,j+(P.roman?' · '+(/[をヲ]/.test(j)?'o':tr(m)):'')])])
 groups.push([small,Object.entries(context).map(([j,s])=>[j,j+' · '+s])])
 const all=groups.flatMap(([,rows])=>rows.map(([j])=>j))
 const n=Math.max(0,all.indexOf(request)),char=all[n],cue=context[char]||char
 const lesson=timing.includes(char)?units.find(l=>l.id==='F-11'):sets.find(l=>l.words.some(w=>w[0]===cue))
 const selector='<label>'+t('kana')+'<select id="kanaGlyph" lang="ja">'+groups.map(([title,rows])=>choose(title,rows,char)).join('')+'</select></label>'
 // Each source path is in a 109-unit square. Keep both cells of a contraction
 // at the same scale so the small ゃ, ゅ, ょ retain their original proportions.
 let index=0
 const svg=Array.from(char,(c,col)=>'<g'+(char.length>1?' transform="translate('+(col*54.5)+' 27.25) scale(.5)"':'')+'>'+
  paths[c].map(d=>'<path d="'+esc(d)+'" pathLength="1" style="--delay:'+(index++*.58).toFixed(2)+'s"/>').join('')+'</g>').join('')
 const sheet='<div class="sheet"><svg aria-hidden="true" class="strokes" viewBox="0 0 109 109" stroke="currentColor" fill="none" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">'+svg+'</svg><canvas id="ink" width="672" height="672" aria-label="'+esc(t('write')+' · '+char)+'"></canvas></div>'
 const controls=btn('animate',strokeLabel,'','play')+btn('trace','Trace|ट्रेस|Trace|गिरवा','chosen','','id="trace"')+
  iconbtn('erase','undo-2','Undo stroke|पिछला स्ट्रोक हटाएँ|Last stroke hatao|शेवटची रेषा पुसा')+iconbtn('reset','rotate-ccw','Reset|साफ़ करें|Clear|पुसा')
 let more=''
 if(timing.includes(char))more='<h3>'+t(beats)+'</h3><div class="wrap">'+examples.map(listen).join('')+'</div><div class="wrap">'+timing.map(writeLink).join('')+'</div>'
 else if(cue.length===2)more='<div class="wrap">'+Array.from(cue,writeLink).join('')+writeLink(cue)+'</div><div class="wrap">'+listen('きや')+listen('きゃ')+'</div>'
 const previous=all[(n+all.length-1)%all.length],next=all[(n+1)%all.length]
 return '<div class="stack"><div class="panel stack">'+selector+
  '<div class="between">'+tag(index+' '+t('strokes|स्ट्रोक|strokes|रेषा'))+listen(cue)+'</div>'+sheet+
  '<div class="wrap">'+controls+'</div><small>'+t('Turn Trace off to write from memory. Compare your strokes with the guide.|याद से लिखने के लिए ट्रेस बंद करें। फिर नमूने से मिलाएँ।|Yaad se likhne ke liye Trace off karo. Phir guide se milao.|आठवून लिहिण्यासाठी गिरवणे बंद करा. मग नमुन्याशी तुलना करा.')+'</small>'+
  '<div class="between">'+link('kwrite/'+previous,t('back')+' · '+previous)+link('kwrite/'+next,t('next')+' · '+next,'primary')+'</div></div>'+
  '<div class="panel stack"><h2>'+esc(tr(lesson.title))+'</h2><p>'+esc(tr(lesson.explain))+'</p>'+more+link('lesson/'+lesson.id+'/0','lesson','ghost','book-open')+'</div>'+
  '<small><a href="./data/sources.md" target="_blank" rel="noopener">KanjiVG · Ulrich Apel · CC BY-SA 3.0</a></small></div>'
}
