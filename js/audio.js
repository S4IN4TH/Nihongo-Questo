import {packVoices,packPanel,clip} from './packs.js'
import {P} from './store.js'
import {t,toast,iconbtn,$,options,select,btn} from './ui.js'
import {spoken} from '../audio/readings.js'
import {AUDIO_RATES,DEFAULT_RATE,DEFAULT_VOICE} from './core.js'
const synth=globalThis.speechSynthesis
export const devices=()=>synth?.getVoices?.().filter(v=>/^ja([-_]|$)/i.test(v.lang)).sort((a,b)=>Number(b.localService)-Number(a.localService))||[]
export const voices=()=>[
 ...(typeof Audio!=='undefined'?packVoices.map(v=>({...v,name:v.name+t(v.key==='m001'?'Male|पुरुष|Male|पुरुष':'Female|महिला|Female|स्त्री'),localService:true})):[]),
 ...devices()]
export const Speech=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition
function vo(){
 const choices=voices().map(v=>[v.voiceURI,v.name+' · '+(v.key?t('Audio pack|ऑडियो पैक|Audio pack|ऑडिओ पॅक'):v.localService?t('Device|डिवाइस|Device|फोन'):t('Online|ऑनलाइन|Online|ऑनलाइन'))])
 // Some browsers populate getVoices() asynchronously. Saving a different
 // field before voiceschanged fires must preserve the saved device voice.
 if(P.voice&&!choices.some(([uri])=>uri===P.voice)){
  choices.unshift([P.voice,t('Saved voice currently unavailable|सहेजी हुई आवाज़ अभी उपलब्ध नहीं है|Saved voice abhi available nahi hai|जतन केलेला आवाज सध्या उपलब्ध नाही')])
 }
 return choices.length?choices:[['',t('noVoice')]]
}
export const voiceSelect=()=>select('voice',vo(),P.voice)
synth?.addEventListener?.('voiceschanged',()=>{
 const v=$('#voice');if(v)v.innerHTML=options(vo(),P.voice)
})
export const voiceHelp=()=>'<div class="callout">'+t('On Android, search Settings for “Text-to-speech output”. Open the engine settings, choose Install voice data → Japanese, then reopen this app. Voice choice and offline playback depend on the phone.|Android सेटिंग में “Text-to-speech output” खोजें। इंजन सेटिंग में Install voice data → Japanese चुनकर ऐप फिर खोलें। आवाज़ और ऑफ़लाइन सुविधा फ़ोन पर निर्भर हैं।|Android Settings mein “Text-to-speech output” search karo. Engine settings mein Install voice data → Japanese chuno, phir app dobara kholo. Voices aur offline playback phone par depend karte hain.|Android सेटिंग्जमध्ये “Text-to-speech output” शोधा. इंजिनच्या सेटिंग्जमध्ये Install voice data → Japanese निवडा. अ‍ॅप पुन्हा उघडा. आवाज व ऑफलाइन सुविधा फोननुसार बदलतात.')+'</div>'
export const speedSelect=()=>select('rate',AUDIO_RATES.map(r=>[r,r+'×']),P.rate,'Learning speed|सीखने की गति|Learning speed|शिकण्याचा वेग')+
 '<small>'+t('Exam listening plays at 1×.|परीक्षा में ऑडियो 1× पर चलता है।|Exam audio 1× par chalega.|परीक्षेतील ऑडिओ 1× वेगाने वाजतो.')+'</small>'
export async function voicePage(){
 return '<div class="panel stack">'+voiceSelect()+speedSelect()+'<div class="wrap">'+btn('say:0:こんにちは。きょうもいっしょにべんきょうしましょう。','play','primary','volume-2')+btn('refresh','Refresh|फिर जाँचें|Refresh|पुन्हा तपासा','','refresh-cw')+'</div><small id="voiceStatus" role="status"></small><small>'+t('Synthetic voices. Online voices may send text to the provider with your permission.|कृत्रिम आवाज़ें। अनुमति पर ऑनलाइन सेवा को पाठ भेजा जा सकता है।|Ye TTS voices hain. Online voice tumhari permission se text provider ko bhej sakti hai.|हे कृत्रिम आवाज आहेत. परवानगी दिल्यास ऑनलाइन सेवेला मजकूर जाऊ शकतो.')+'</small>'+voiceHelp()+'</div>'+await packPanel()
}
let run=0,last=[],current='',paused=false,mic=null,media,objectURL,context,node,waiting,utterance,delay
function release(){
 if(media){
  media.onended=media.onerror=media.onplaying=null
  media.pause?.();media.removeAttribute?.('src');media.load?.();media=null
 }
 if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null}
 if(node){
  node.onended=null
  try{node.stop()}catch{} // Decoding may have been interrupted before start().
  node.disconnect();node=null
 }
 if(utterance){
  utterance.onstart=utterance.onend=utterance.onerror=null
  utterance=null
 }
}
export function stop(){
 run++;current='';last=[];waiting=null;paused=false;clearTimeout(delay);release()
 synth?.cancel();if(synth?.paused)synth.resume()
 if(mic){mic.onend=mic.onerror=mic.onresult=null;mic.abort();mic=null}
 const s=$('#sound');if(s)s.innerHTML=''
 const v=$('#voiceStatus');if(v)v.textContent=''
}
// One notification per request, even for dialogues and decoder fallbacks.
// A stop received from another tab must never broadcast a new start.
function beginAudio(){
 stop()
 if(typeof globalThis.window?.dispatchEvent==='function')window.dispatchEvent(new CustomEvent('nqaudiostart'))
}
if(typeof document!=='undefined')document.addEventListener?.('visibilitychange',()=>{
 if(document.hidden&&(current||mic))stop()
})
function status(v,rate,finished=false){
 const el=$('#voiceStatus')
 if(el)el.textContent=(finished?t('Playback complete|ऑडियो पूरा हुआ|Playback complete hua|ऑडिओ पूर्ण झाला'):t('Playing|चल रहा है|Chal raha hai|सुरू आहे'))+' · '+v.name.replace(/ · $/,'')+' · '+rate+'×'
}
function controls(){
 const sound=$('#sound')
 if(sound)sound.innerHTML=iconbtn('pause',paused?'play':'pause',paused?'play':'Pause|ठहरें|Pause|थांबा')+iconbtn('repeat','repeat-2','again')+iconbtn('stop','square','stop')
}
const failed='No audio here. Download the level in Voice settings or enable Japanese TTS.|यह ऑडियो नहीं मिला। आवाज़ की सेटिंग में स्तर डाउनलोड करें या जापानी TTS चालू करें।|Audio nahi mila. Voice settings mein level download karo ya Japanese TTS chalu karo.|ऑडिओ मिळाला नाही. आवाज सेटिंगमध्ये स्तर उतरवा किंवा जपानी TTS सुरू करा.'
const allow='Allow this online voice to receive the Japanese text?|ऑनलाइन आवाज़ को जापानी पाठ भेजें?|Online voice ko Japanese text bhejein?|ऑनलाइन आवाजासाठी जपानी मजकूर पाठवायचा?'
// 頑張れ！ is a local cue. Never trigger a remote speech service automatically.
export function playFeedback(){
 if(!P.soundFeedback||P.exam||mic||typeof document==='undefined'||document.hidden)return
 play([['がんばれ！',0]],{feedback:true})
}
export function play(lines,{feedback=false,repeat=false}={}){
 if(!lines?.length)return
 const rate=P.exam?1:AUDIO_RATES.includes(P.rate)?P.rate:DEFAULT_RATE
 const key=JSON.stringify([P.voice,rate,lines])
 if(!repeat&&current===key&&!paused)return
 const list=voices().filter(v=>!feedback||v.localService)
 if(feedback&&!list.length)return
 if(!list.length){
  stop()
  toast('noVoice')
  const dialog=$('#dialog')
  if(dialog&&!dialog.open){dialog.innerHTML='<div class="stack">'+voiceHelp()+btn('close','close')+'</div>';dialog.showModal()}
  return
 }
 beginAudio()
 const main=list.find(v=>v.voiceURI===P.voice)||list.find(v=>v.voiceURI===DEFAULT_VOICE)||list[0]
 const other=list.find(v=>v!==main&&!!v.key===!!main.key&&v.localService===main.localService)||main
 const token=run,queue=lines.slice()
 current=key
 if(!feedback)last=lines
 // Unlock Web Audio on the actual tap, before any asynchronous pack fetch.
 try{
  const Decoder=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!context&&Decoder)context=new Decoder()
  if(context?.state==='suspended')context.resume().catch(()=>{})
 }catch{}
 let confirmed=false
 function next(){
  if(token!==run)return
  release()
  if(paused){waiting=next;return}
  if(!queue.length){
   current='';last=[]
   const sound=$('#sound');if(sound)sound.innerHTML=''
   return
  }
  const [text,speaker]=queue.shift(),chosen=+speaker%2?other:main
  const opts=[chosen,...list.filter(v=>v!==chosen)].filter(v=>v.key||v.localService||!chosen.localService||!list.some(z=>!z.key&&z.localService))
  let complete=false
  function ended(v){
   if(run!==token||complete)return
   complete=true
   status(v,rate,true)
   if(queue.length)delay=setTimeout(next,120)
   else next()
  }
  async function attempt(){
   if(run!==token||complete)return
   release()
   if(paused){waiting=attempt;return}
   const v=opts.shift()
   if(!v){stop();if(!feedback)toast(failed);return}
   if(!v.key){
    if(!v.localService&&!confirmed){
     if(!confirm(t(allow))){stop();return}
     confirmed=true
    }
    try{
     const u=utterance=new SpeechSynthesisUtterance(Object.hasOwn(spoken,text)?spoken[text]:text)
     u.voice=v;u.lang='ja-JP';u.rate=rate
     u.onstart=()=>{if(token===run&&u===utterance)status(v,rate)}
     u.onend=()=>{if(u===utterance)ended(v)}
     u.onerror=()=>{if(u===utterance)attempt()}
     synth.speak(u)
    }catch{attempt()}
    return
   }
   let bytes
   try{bytes=await clip(text,v.key)}catch{return attempt()}
   if(run!==token)return
   if(paused){opts.unshift(v);waiting=attempt;return}
   let player,recovering=false
   async function recover(){
    if(recovering||run!==token||complete||media!==player)return
    recovering=true;release()
    if(!context)return attempt()
    try{
     const buffer=await context.decodeAudioData(bytes.slice(0))
     if(run!==token)return
     const start=async()=>{
      if(run!==token)return
      if(paused){waiting=start;return}
      try{
       await context.resume()
       if(run!==token)return
       if(paused){waiting=start;return}
       const source=node=context.createBufferSource()
       source.buffer=buffer;source.playbackRate.value=rate
       source.connect(context.destination)
       source.onended=()=>{if(source===node)ended(v)}
       source.start();status(v,rate)
      }catch{attempt()}
     }
     await start()
    }catch{attempt()}
   }
   // Native media provides pitch correction, Web Audio a second decoder.
   try{
    player=media=new Audio()
    player.onplaying=()=>{if(token===run&&media===player)status(v,rate)}
    player.onended=()=>{if(media===player)ended(v)}
    player.onerror=recover
    objectURL=URL.createObjectURL(new Blob([bytes],{type:'audio/ogg; codecs=opus'}))
    player.defaultPlaybackRate=rate
    player.src=objectURL;player.playbackRate=rate;player.preservesPitch=true
    if('webkitPreservesPitch' in player)player.webkitPreservesPitch=true
    await player.play()
   }catch{if(!player)return attempt();if(!paused)recover()}
  }
  attempt()
 }
 if(!feedback)controls()
 next()
}
export function audioAction(a,k,rest){
 if(a==='say')play(rest.split('／').map((text,i)=>[text,Number(k)+i]))
 else if(a==='pause'){
  if(!current)return true
  paused=!paused
  const token=run
  const failedResume=()=>{if(run===token&&!paused){stop();toast(failed)}}
  if(media){if(paused)media.pause();else media.play().catch(failedResume)}
  else if(node){(paused?context.suspend():context.resume()).catch(failedResume)}
  else if(waiting&&!paused){const fn=waiting;waiting=null;fn()}
  else if(utterance){if(paused)synth.pause();else synth.resume()}
  if(current)controls()
 }
 else if(a==='repeat')play(last,{repeat:true})
 else if(a==='stop')stop()
 else return false
 return true
}
export function recognize(cb){
 if(!Speech||!confirm(t('Your browser may send microphone audio to its speech service. Allow this attempt? Only the transcript is compared.|ब्राउज़र ऑडियो अपनी सेवा पर भेज सकता है। इस बार अनुमति दें? केवल शब्द मिलाए जाते हैं।|Browser mic audio apni speech service ko bhej sakta hai. Is baar allow karein? Sirf text compare hoga.|ब्राउझर ध्वनी त्याच्या सेवेला पाठवू शकतो. यावेळी परवानगी द्याल? फक्त मजकूर तपासला जातो.')))return
 beginAudio();mic=new Speech();mic.lang='ja-JP';mic.maxAlternatives=3
 mic.onresult=e=>cb(Array.from(e.results[0],x=>x.transcript))
 mic.onerror=()=>toast('Use the text box instead|लिखकर कोशिश करें|Type karke dekho|टाइप करून पाहा')
 mic.onend=()=>{mic=null;$('#sound').innerHTML=''}
 $('#sound').innerHTML=btn('stop','stop','','mic')
 try{mic.start()}catch{stop();toast('retry')}
}
