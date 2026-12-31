import {P,refreshShared,snapshot,replace,removeLearner,exportCurrent,exportEveryone,readArchive,switchTo} from './store.js'
import {clock,validated,fresh} from './core.js'
import {label as audioPacks} from './packs.js'
import {t,btn,head,$,esc,toast,link} from './ui.js'
import {installControl,installApp,setupInstall} from './install.js'
const supported=!!workers()
export let reg
let registering
function workers(){
 try{return navigator.serviceWorker}catch{return null}
}
function canPersist(){
 try{return !!navigator.storage?.persist}catch{return false}
}
async function safe(read){
 try{return await read()}catch{return null}
}
function register(){
 if(!supported)return
 if(!registering)registering=safe(()=>workers().register('./sw.js',{scope:'./',updateViaCache:'none'}))
   .then(r=>{if(r)reg=r;return r}).finally(()=>{registering=null})
 return registering
}
export function enable(){
 setupInstall()
 register()
}
// Ask the active worker about its own cache. Do not mistake an older
// shell or another project on the same origin for a complete download.
export async function offlineCount(){
 const registration=reg||await safe(()=>workers()?.getRegistration())
 const active=registration?.active
 if(!active||typeof MessageChannel==='undefined')return null
 const {port1,port2}=new MessageChannel()
 return new Promise(resolve=>{
  const finish=value=>{clearTimeout(timer);port1.close();port2.close();resolve(value)}
  const timer=setTimeout(()=>finish(null),1250)
  port1.onmessage=({data:d})=>finish(Number.isSafeInteger(d?.found)&&d.found>=0&&Number.isSafeInteger(d.total)&&d.total>=d.found?d:null)
  try{active.postMessage({type:'nq-offline-count'},[port2])}catch{finish(null)}
 })
}
export async function offline(){
 const [sizes,persistent,count]=await Promise.all([safe(()=>navigator.storage?.estimate?.()),safe(()=>navigator.storage?.persisted?.()),offlineCount()])
 const protect=persistent?'<b>'+t('Persistent storage enabled|स्थायी स्टोरेज चालू है|Persistent storage on hai|कायमस्वरूपी साठवण चालू आहे')+'</b>':canPersist()?btn('persist','Request persistent storage|स्थायी स्टोरेज का अनुरोध करें|Storage ko persistent rakho|कायमस्वरूपी साठवणीची विनंती करा') :''
 const ready=count&&count.found===count.total&&count.total>0
 const old=await snapshot().catch(()=>null)
 const recover=old?btn('recover','Open previous snapshot as a copy|पुराना स्नैपशॉट अलग खोलें|Purana snapshot copy mein kholo|मागील प्रत वेगळी उघडा')+'<small>'+esc(old.learner||t('anonymous'))+' · '+old.xp+' XP</small>':''
 return '<div class="stack">'+installControl('offline')+'<div class="panel stack">'+head('offline')+link('voice',audioPacks,'left','headphones')+'<b>'+t(ready?'Content cached|सामग्री सहेजी गई|Content cached hai|साहित्य जतन झाले':'Offline cache not confirmed|ऑफ़लाइन की पुष्टि नहीं हुई|Offline cache confirm nahi hua|ऑफलाइन साठा निश्चित नाही')+(count?' · '+count.found+' / '+count.total:'')+'</b><small>'+t('Lessons, tests and cards are saved together. Speech depends on device support. Social links and updates require a connection.|पाठ, टेस्ट और कार्ड साथ सहेजे जाते हैं। आवाज़ फ़ोन पर निर्भर है। लिंक और अपडेट के लिए कनेक्शन चाहिए।|Lessons, tests aur cards saath save hote hain. Speech device par depend karti hai. Links aur updates ke liye connection chahiye.|धडे, चाचण्या व कार्ड एकत्र जतन होतात. आवाज फोनवर अवलंबून आहे. दुवे व अद्यतनांसाठी जोडणी हवी.')+'</small>'+(sizes?'<b>'+t('Browser storage|ब्राउज़र स्टोरेज|Browser storage|ब्राउझर साठा')+' · '+(sizes.usage/1048576).toFixed(2)+' MB</b>':'')+protect+(supported?btn('update','Check for updates|अपडेट जाँचें|Update check karo|अद्यतने तपासा','','refresh-cw')+btn('refresh','Refresh|फिर जाँचें|Refresh|ताजे करा'):'')+'</div><div class="panel stack">'+head('JSON · Backup')+'<p>'+t('Progress stays in this browser. Export before changing devices, addresses or clearing site data.|प्रगति इसी ब्राउज़र में है। फ़ोन, पता बदलने या डेटा साफ़ करने से पहले बैकअप लें।|Progress isi browser mein hai. Device ya address badalne aur data clear karne se pehle export karo.|प्रगती या ब्राउझरमध्ये आहे. फोन किंवा पत्ता बदलण्यापूर्वी व डेटा पुसण्यापूर्वी निर्यात करा.')+'</p>'+btn('export','Export JSON|JSON सहेजें|JSON export karo|JSON निर्यात करा','primary','download')+btn('import','Restore JSON|JSON वापस लाएँ|JSON restore karo|JSON पुनर्संचयित करा','','upload')+'<input type="file" accept=".json,application/json" id="restore" style="display:none">'+recover+btn('delete','Delete progress|प्रगति हटाएँ|Progress delete karo|प्रगती पुसा','warn','trash-2')+'</div></div>'
}
export async function offlineAction(a){
 if(a==='install')return installApp()
 if(a==='recover'){
  const old=await snapshot()
  if(old)await confirmCopies(readArchive(old))
 }else if(a==='persist'){
  const kept=await safe(()=>navigator.storage.persist())
  if(kept)$('#shell [data-a="persist"]').textContent=t('Persistent storage enabled|स्थायी स्टोरेज चालू है|Persistent storage on hai|कायमस्वरूपी साठवण चालू आहे')
  else toast('Browser declined. Keep a JSON backup.|ब्राउज़र ने अनुमति नहीं दी। JSON बैकअप रखें।|Browser ne allow nahi kiya. JSON backup rakho.|ब्राउझरने परवानगी दिली नाही. JSON बॅकअप ठेवा.')
 }else if(a==='update'){
  try{
   const r=reg||await workers()?.getRegistration()||await register()
   if(!r)throw Error('Worker unavailable')
   await r.update()
   toast(r.waiting||r.installing?'Reopen after closing all tabs to update.|अपडेट के लिए सारे टैब बंद कर फिर खोलें।|Update ke liye saare tabs band karke phir kholo.|अद्यतनासाठी सर्व टॅब बंद करून पुन्हा उघडा.':'Up to date|अद्यतित है|Latest version hai|अद्ययावत आहे')
  }catch{toast('Update failed. Check the connection.|अपडेट विफल। कनेक्शन देखें।|Update nahi hua. Connection check karo.|अद्यतन झाले नाही. जोडणी तपासा.')}
 }else if(a==='export'||a==='exportAll'){
 if(a==='export')await refreshShared()
 const file=new Blob([JSON.stringify(a==='export'?exportCurrent():await exportEveryone())],{type:'application/json'})
 const url=URL.createObjectURL(file),anchor=document.createElement('a')
 anchor.href=url;anchor.download='NihongoQuest-'+(a==='exportAll'?'all':P.learner.replace(/[^\p{L}\p{M}\d-]/gu,'_')||'learner')+'-'+clock()+'.json'
 document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
 }else if(a==='importCopy')$('#restoreCopy').click()
 else if(a==='import')$('#restore').click()
 else if(a==='delete'&&confirm(t('Delete this learner and their progress permanently?|इस विद्यार्थी और उसकी प्रगति को हमेशा के लिए हटाएँ?|Sirf is learner aur uski progress ko hamesha ke liye hata dein?|हा विद्यार्थी आणि त्याची प्रगती कायमची हटवायची का?'))){await removeLearner();reset()}
}
function reset(){try{navigator.storage?.persist?.().catch(()=>{})}catch{}history.replaceState(null,'','#home');location.reload()}
async function confirmCopies(copies){
 const summary=copies.add.slice(0,6).map(p=>(p.learner||t('anonymous'))+' · '+p.xp+' XP').join('\n')
 if(!confirm(t('profiles')+' · '+copies.add.length+'\n'+summary+'\n\n'+t('Restore as separate profiles? Existing progress stays.|नई प्रोफ़ाइल में वापस लाएँ? पुरानी प्रगति सुरक्षित रहेगी।|Nayi profiles mein restore karein? Purani progress safe rahegi.|नवीन प्रोफाइलमध्ये परत आणायचं? जुनी प्रगती जपली जाईल.')))return false
 await switchTo(null,copies);reset();return true
}
export async function restore(file,copy=false){
 if(!file)return
 try{
 if(file.size>32*1048576)throw Error('Oversize file')
 const source=file.text?await file.text():await new Promise((res,rej)=>{
  const reader=new FileReader();reader.onload=()=>res(reader.result);reader.onerror=()=>rej(reader.error);reader.readAsText(file)
 })
 const raw=JSON.parse(source.replace(/^\uFEFF/,''))
 if(copy||!P.ready||raw?.type==='NihongoQuest-profiles')return await confirmCopies(readArchive(raw))
 const p=validated(raw)
 if(confirm((P.learner||t('anonymous'))+' · '+P.xp+' XP ➜ '+(p.learner||t('anonymous'))+' · '+p.xp+' XP\n\n'+t('Replace current progress with this backup?|वर्तमान प्रगति को इस बैकअप से बदलें?|Current progress ko is backup se replace karein?|चालू प्रगती या बॅकअपने बदलायची?'))){await replace(p);reset()}
 }catch{toast('Invalid backup or storage error|बैकअप अमान्य या स्टोरेज समस्या|Backup invalid hai ya storage issue hai|चुकीचा बॅकअप किंवा साठ्यात त्रुटी')}
}
