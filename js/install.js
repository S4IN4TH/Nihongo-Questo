import {$,t,btn,esc} from './ui.js'

// A deferred browser prompt is one-use and belongs to this document.
// Never store an "installed" flag in a learner profile or assume a download.
let pending=null,busy=false,installed=false,started=false
const modes=['standalone','minimal-ui','fullscreen','window-controls-overlay']
const label='Install app|ऐप इंस्टॉल करें|App install karo|अ‍ॅप इन्स्टॉल करा'
const home='Add to Home screen|होम स्क्रीन पर जोड़ें|Home screen par jodo|होम स्क्रीनवर जोडा'
const chrome='Open ⋮ → Install and create shortcut or Add to Home screen → Install. On a computer, look for the install icon in the address bar.|⋮ खोलें। Install and create shortcut या Add to Home screen चुनें और Install दबाएँ। कंप्यूटर पर पता बार में इंस्टॉल का चिह्न देखें।|⋮ kholo. Install and create shortcut ya Add to Home screen chuno, phir Install dabao. Computer par address bar mein install icon dekho.|⋮ उघडा. Install and create shortcut किंवा Add to Home screen निवडा आणि Install दाबा. संगणकावर पत्ता पट्टीतील इन्स्टॉल चिन्ह पहा.'
const edge='Look for App available in the address bar and choose Install. On Android, check the browser menu for Add to phone or Add to Home screen.|पता बार में App available चुनें और Install दबाएँ। Android में मेन्यू में Add to phone या Add to Home screen देखें।|Address bar mein App available se Install chuno. Android par menu mein Add to phone ya Add to Home screen dekho.|पत्ता पट्टीत App available निवडून Install दाबा. Android वर मेनूमध्ये Add to phone किंवा Add to Home screen पहा.'
const firefox='On Android, open ⋮ → Install → Add. If only Add to Home screen appears, you can save a shortcut. On a computer, use the web app icon if available or bookmark the site.|Android में ⋮ → Install → Add दबाएँ। अगर सिर्फ़ Add to Home screen दिखे तो शॉर्टकट बना सकते हैं। कंप्यूटर पर वेब ऐप का चिह्न दिखे तो चुनें, या बुकमार्क करें।|Android par ⋮ → Install → Add dabao. Sirf Add to Home screen dikhe toh shortcut bana sakte ho. Computer par web app icon dikhe toh chuno ya bookmark karo.|Android वर ⋮ → Install → Add दाबा. फक्त Add to Home screen दिसत असल्यास शॉर्टकट तयार करा. संगणकावर वेब अ‍ॅप चिन्ह उपलब्ध असल्यास वापरा किंवा बुकमार्क करा.'
const ios='On iPhone or iPad, open the page in Safari. Tap Share → Add to Home Screen. Enable Open as Web App if shown, then tap Add.|iPhone या iPad पर Safari में यह पेज खोलें। Share → Add to Home Screen चुनें। Open as Web App दिखे तो चालू करें और Add दबाएँ।|iPhone ya iPad par Safari mein page kholo. Share → Add to Home Screen chuno. Open as Web App dikhe toh on karke Add dabao.|iPhone किंवा iPad वर Safari मध्ये हे पान उघडा. Share → Add to Home Screen निवडा. Open as Web App दिसल्यास सुरू करा आणि Add दाबा.'
const embedded='Open this page in your main browser using the app menu. In Chrome, open ⋮ → Add to Home screen or Install and create shortcut → Install.|ऐप के मेन्यू से यह पेज अपने मुख्य ब्राउज़र में खोलें। Chrome में ⋮ → Add to Home screen या Install and create shortcut → Install चुनें।|App menu se yeh page apne main browser mein kholo. Chrome mein ⋮ → Add to Home screen ya Install and create shortcut → Install chuno.|अ‍ॅपच्या मेनूमधून हे पान मुख्य ब्राउझरमध्ये उघडा. Chrome मध्ये ⋮ → Add to Home screen किंवा Install and create shortcut → Install निवडा.'
const generic='Look in the browser menu for Install app or Add to Home screen. If neither is offered, open this address in Chrome or Edge, or save a bookmark.|मेन्यू में Install app या Add to Home screen देखें। दोनों न हों तो यह पता Chrome या Edge में खोलें या बुकमार्क करें।|Menu mein Install app ya Add to Home screen dekho. Dono na milein toh Chrome ya Edge mein yeh address kholo ya bookmark karo.|मेनूमध्ये Install app किंवा Add to Home screen पहा. दोन्ही नसतील तर हा पत्ता Chrome किंवा Edge मध्ये उघडा किंवा बुकमार्क करा.'
const tip='A shortcut can open in a browser tab. Before changing browsers, back up your progress in Profile.|शॉर्टकट ब्राउज़र टैब में खुल सकता है। ब्राउज़र बदलने से पहले प्रोफ़ाइल से बैकअप लें।|Shortcut browser tab mein khul sakta hai. Browser badalne se pehle Profile se backup lo.|शॉर्टकट ब्राउझर टॅबमध्ये उघडू शकतो. ब्राउझर बदलण्यापूर्वी प्रोफाइलमधून बॅकअप घ्या.'
const guides={Chrome:chrome,'Microsoft Edge':edge,Firefox:firefox,'Safari · iOS':ios,
 'In-app browser|ऐप के अंदर का ब्राउज़र|App ke andar ka browser|अ‍ॅपमधील ब्राउझर':embedded,
 'Other browsers|अन्य ब्राउज़र|Doosre browsers|इतर ब्राउझर':generic}

export function browserGuide(ua=navigator.userAgent||'',touch=navigator.maxTouchPoints||0){
 if(/;\s*wv\b|FBAN|FBAV|Instagram|Line\/|Telegram|ChatGPT|GSA\//i.test(ua))return embedded
 if(/iP(hone|ad|od)/i.test(ua)||/Macintosh/.test(ua)&&touch>1)return ios
 if(/Edg(A|e)?\//.test(ua))return edge
 if(/Firefox|Fennec/.test(ua))return firefox
 if(/Chrome|Chromium/.test(ua)&&!/SamsungBrowser|OPR\//.test(ua))return chrome
 return generic
}
function display(mode){
 try{return globalThis.matchMedia?.('(display-mode: '+mode+')')}catch{return null}
}
export function inApp(){
 return installed||navigator.standalone===true||modes.some(mode=>display(mode)?.matches)
}
export function installControl(where='dashboard'){
 if(inApp())return ''
 const name=where==='dashboard'?label:home
 return btn('install',name,'install-action '+(where==='dashboard'?'':'wide'),'download',
  'title="'+esc(t(home))+'"'+(busy?' disabled':''))
}
function updateControls(){
 const hidden=inApp()
 for(const button of globalThis.document?.querySelectorAll?.('[data-a="install"]')||[]){
  if(hidden)button.remove()
  else button.disabled=busy
 }
 const dialog=$('#dialog')
 if(hidden&&dialog?.querySelector?.('[data-guide]'))dialog.close?.()
}
export function setupInstall(){
 if(started)return
 started=true
 window.addEventListener('beforeinstallprompt',e=>{
  if(inApp())return
  e.preventDefault()
  pending=e
  updateControls()
 })
 window.addEventListener('appinstalled',()=>{pending=null;installed=true;updateControls()})
 for(const mode of modes)display(mode)?.addEventListener?.('change',updateControls)
 window.addEventListener('pageshow',updateControls)
}
export function guideHTML(){
 const guide=browserGuide()
 return '<div class="stack" data-guide><div class="row"><img width="48" height="48" alt="" src="./icons/crest.svg"><div><small>Nihongo Quest</small><h2 id="install-title">'+
  esc(t(home))+'</h2></div></div><p>'+esc(t(guide))+'</p><details><summary>'+t('Other browsers|अन्य ब्राउज़र|Doosre browsers|इतर ब्राउझर')+'</summary>'+
  Object.entries(guides).filter(([,text])=>text!==guide&&text!==generic).map(([browser,text])=>'<p><b>'+esc(t(browser))+'</b><br>'+esc(t(text))+'</p>').join('')+
  '</details><small>'+esc(t(tip))+'</small>'+btn('close','close','primary')+'</div>'
}
function manual(){
 if(inApp())return
 const d=$('#dialog')
 if(!d?.showModal){globalThis.alert?.(t(browserGuide())+'\n\n'+t(tip));return}
 if(d.open)return
 d.innerHTML=guideHTML()
 d.setAttribute('aria-labelledby','install-title')
 d.addEventListener('close',()=>d.removeAttribute('aria-labelledby'),{once:true})
 d.showModal()
}
export async function installApp(){
 if(inApp()||busy)return
 const prompt=pending
 pending=null
 if(!prompt)return manual()
 busy=true
 try{
  // This call must occur on the actual tap, before any asynchronous work.
  const result=prompt.prompt()
  updateControls()
  const choice=(await result)??await prompt.userChoice
  if(choice?.outcome==='accepted')installed=true
  else if(choice?.outcome!=='dismissed')manual()
 }catch{manual()}
 finally{busy=false;updateControls()}
}
