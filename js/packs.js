import {t,esc,btn,head,tag,toast} from './ui.js'
export const packVoices=[
 {voiceURI:'nq:m001',name:'M001 · ',key:'m001'},
 {voiceURI:'nq:mei',name:'Mei · ',key:'mei'}
]
const cacheName='nihongo-pronunciation-v1'
const url=name=>'./audio/'+name
async function getCache(){
 try{return await globalThis.caches?.open(cacheName)}catch{return null}
}
// The legacy cache name is shared by installations under one origin. A pack
// saved by /class-a/ does not make /class-b/ ready and must survive pruning.
const appRoot=new URL('../',import.meta.url)
const audioRoot=new URL('audio/',appRoot).href
function localName(request){
 const href=new URL(request.url,appRoot).href
 if(!href.startsWith(audioRoot))return ''
 const name=href.slice(audioRoot.length)
 return /^(?:N3|N4|N5)-(?:mei|m001)-[a-f0-9]+\.bin$/.test(name)?name:''
}
async function storedNames(cache){
 try{return new Set((await cache?.keys()||[]).map(localName).filter(Boolean))}
 catch{return new Set()}
}
let pending,latest
async function downloadFile(path,kind){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000)
 try{
  const response=await fetch(path,{cache:'no-cache',signal:controller.signal})
  if(!response.ok)throw Error('Audio unavailable')
  return await response[kind]()
 }finally{clearTimeout(timer)}
}
export function manifest(){
 if(!pending)pending=downloadFile(url('index.json'),'json').catch(async error=>{
  // A freshly opened offline tab can read the starter cache before the
  // service worker takes control.
  try{
   const cached=await globalThis.caches?.match(url('index.json'))
   if(cached?.ok)return await cached.json()
  }catch{}
  pending=null;throw error
 })
 return pending
}
const lookup=async (file,starter=false)=>{
 const path=url(file)
 if(starter&&globalThis.caches)return caches.match(path)
 return (await getCache())?.match(path)
}
async function verified(data,size,digest){
 if(data.byteLength!==size)throw Error('Truncated pack')
 if(globalThis.crypto?.subtle){
  const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('')
  if(actual!==digest)throw Error('Incorrect audio')
 }
 return data
}
async function checked([name,size,digest],starter=false,keep=false){
 const path=url(name)
 if(!keep&&latest?.name===name)return latest.data
 let data,repair=false
 const cached=await lookup(name,starter).catch(()=>null)
 if(cached){
  try{data=await verified(await cached.arrayBuffer(),size,digest)}
  catch{repair=!starter}
 }
 if(!data){
  data=await verified(await downloadFile(path,'arrayBuffer'),size,digest)
  if(keep||repair){
   const cache=await getCache()
   if(!cache&&keep)throw Error('Storage')
   try{await cache?.put(path,new Response(data))}catch(e){if(keep)throw e}
  }
 }
 if(!keep)latest={name,data}
 return data
}
export async function clip(kana,voice){
 const packs=await manifest()
 const hits=Object.entries(packs).filter(([key,p])=>key.endsWith('-'+voice)&&Object.hasOwn(p.entries,kana))
 // Some readings occur in several levels. Prefer a locally saved copy.
 if(hits.length>1){
  const cache=await getCache()
  const saved=await storedNames(cache)
  const stored=([key,p])=>Number(key.startsWith('F-')||saved.has(p.chunks[p.entries[kana][0]][0]))
  hits.sort((a,b)=>stored(b)-stored(a))
 }
 for(const [key,p] of hits){
  const [n,offset,len]=p.entries[kana]
  try{
   const data=await checked(p.chunks[n],key.startsWith('F-'))
   if(offset<0||len<36||offset+len>data.byteLength)continue
   const block=data.slice(offset,offset+len)
   if(new DataView(block).getUint32(0)!==0x4f676753)continue // OggS
   return block
  }catch{continue}
 }
 throw Error('No audio for this text')
}
const failed='Pack unavailable. Check the connection and storage.|पैक नहीं मिला। कनेक्शन और खाली जगह जाँचें।|Pack nahi mila. Connection aur storage check karo.|पॅक मिळाला नाही. कनेक्शन आणि जागा तपासा.'
export const label='Offline audio packs|ऑफ़लाइन ऑडियो पैक|Offline audio packs|ऑफलाइन ऑडिओ पॅक'
const download='Download|डाउनलोड करें|Download karo|डाउनलोड करा'
const remove='Remove|हटाएँ|Hatao|काढा'
export async function packPanel(){
 let packs
 try{packs=await manifest()}catch{return '<p>'+t(failed)+'</p>'+btn('refresh','retry')}
 const cache=await getCache()
 const saved=await storedNames(cache)
 const rows=[]
 for(const [key,p] of Object.entries(packs)){
  const [lv,v]=key.split('-'),base=lv==='F'
  const ready=base?(await Promise.all(p.chunks.map(([f])=>lookup(f,true).catch(()=>null)))).every(Boolean):p.chunks.every(([n])=>saved.has(n))
  const size=(p.chunks.reduce((s,c)=>s+c[1],0)/1048576).toFixed(1)
  rows.push('<div class="line"><div class="grow"><b>'+t(lv)+' · '+(v==='mei'?'Mei':'M001')+'</b><small>'+size+' MB '+(ready?' · '+t('Offline ready|ऑफ़लाइन तैयार|Offline ready|ऑफलाइन तयार'):'')+'</small></div>'+
   (base?tag(t('Starter|शुरुआती|Starter|प्रारंभिक')):cache?btn((ready?'unpack:':'pack:')+key,ready?remove:download,ready?'ghost':''):'')+'</div>')
 }
 return '<div class="panel">'+head(label)+'<small>'+t('Foundation and dialogues are cached with the app. Download a level and voice before studying offline. Use that same voice during tests.|ऐप के साथ शुरुआत और संवाद सहेजे जाते हैं। ऑफ़लाइन के लिए स्तर और आवाज़ डाउनलोड करें। टेस्ट में वही आवाज़ चुनें।|Foundation aur dialogues app ke saath save hote hain. Offline padhne se pehle level aur voice download karo. Test mein wahi voice chuno.|पाया व संवाद अ‍ॅपसोबत साठवले जातात. ऑफलाइन अभ्यासासाठी स्तर आणि आवाज डाउनलोड करा. चाचणीत तोच आवाज निवडा.')+'</small>'+rows.join('')+
 '<small>Mei · MMDAgent / M001 · NITech, Tokyo Tech · <a class="pink" href="./audio/credits.txt" target="_blank" rel="noopener">CC BY 3.0</a></small></div>'
}
export async function changePack(key,keep,el){
 el.disabled=true
 try{
  const packs=await manifest(),p=packs[key],cache=await getCache()
  if(!cache||!p||key.startsWith('F-'))throw Error('Pack')
  for(const [i,c] of p.chunks.entries()){
   el.textContent=i+' / '+p.chunks.length
   if(keep)await checked(c,false,true)
   else await cache.delete(url(c[0]))
  }
  latest=null
  // Prune retired chunks only after a successful operation.
  const valid=new Set(Object.values(packs).flatMap(p=>p.chunks.map(c=>c[0])))
  for(const r of await cache.keys()){
   const name=localName(r)
   if(name&&!valid.has(name))await cache.delete(r)
  }
  toast('done')
 }catch{toast(failed)}
 finally{el.disabled=false}
}
