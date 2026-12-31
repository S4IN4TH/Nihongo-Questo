const FAMILY='nq-pe-scope:'+new URL(self.registration.scope).pathname+':'
const VERSION=FAMILY+'0b3884b5e79bb0', ASSETS=["./app.webmanifest", "./audio/F-m001-2810b0214bf2750c.bin", "./audio/F-m001-d26a0817dca69fd8.bin", "./audio/F-m001-fc4b1abe64df9a7d.bin", "./audio/F-mei-0bfc18b75fa5c4b0.bin", "./audio/F-mei-1a83ed65cf2232de.bin", "./audio/F-mei-c8ccc8f3c0ecf847.bin", "./audio/credits.txt", "./audio/index.json", "./audio/readings.js", "./config.js", "./data/EDRDG-licence.html", "./data/F.json", "./data/KANJIDIC2-dtd.txt", "./data/KanjiVG-COPYING.txt", "./data/N3-plus.json", "./data/N3.json", "./data/N4-plus.json", "./data/N4.json", "./data/N5-plus.json", "./data/N5.json", "./data/articles.json", "./data/bound-readings.json", "./data/comprehension.json", "./data/contrasts.json", "./data/drills.json", "./data/kana-strokes.json", "./data/kanji-N3.json", "./data/kanji-N4.json", "./data/kanji-N5.json", "./data/notices.json", "./data/paper-cues.json", "./data/phrases.json", "./data/sources.md", "./data/talk.json", "./icons/FONT-LICENSE.txt", "./icons/LICENSE.txt", "./icons/app.svg", "./icons/crest.svg", "./icons/dusk.webp", "./icons/font.woff2", "./icons/icon-192.png", "./icons/icon-512.png", "./index.html", "./js/app.js", "./js/audio.js", "./js/bound.js", "./js/catalog.js", "./js/changes.js", "./js/content.js", "./js/core.js", "./js/icons.js", "./js/install.js", "./js/kana.js", "./js/learn.js", "./js/master-core.js", "./js/master.js", "./js/offline.js", "./js/packs.js", "./js/papers.js", "./js/personal.js", "./js/quiz.js", "./js/reading.js", "./js/store.js", "./js/study.js", "./js/ui.js", "./manifest.json", "./open.html", "./style.css"]
// Finish the entire download before activation. Old tabs keep their matching worker.
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(VERSION)
 await cache.addAll(ASSETS.map(path=>new Request(path,{cache:'reload'})))
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 // Cleanup is best-effort. A storage failure must not prevent activation.
 let keys=[]
 try{keys=await caches.keys()}catch{}
 for(const key of keys){
  if(key===VERSION)continue
  try{
   const legacy=key.startsWith('nq-pe-')&&!key.startsWith('nq-pe-scope:')
   if(key.startsWith(FAMILY)||(legacy&&await (await caches.open(key)).match('./index.html')))await caches.delete(key)
  }catch{}
 }
 await self.clients.claim()
})()))
self.addEventListener('message',e=>{
 const port=e.ports?.[0]
 if(!port||e.data?.type!=='nq-offline-count')return
 e.waitUntil((async()=>{
  try{
   const cache=await caches.open(VERSION)
   const urls=new Set((await cache.keys()).map(r=>r.url))
   const found=ASSETS.filter(path=>urls.has(new URL(path,self.registration.scope).href)).length
   port.postMessage({found,total:ASSETS.length})
  }catch{port.postMessage(null)}
 })())
})
// Static hosts can redirect index.html to the folder URL. A navigation uses
// manual redirect mode and may not consume a previously followed redirect.
// Keep the body stream and security headers, discard the redirect history.
// Never re-origin content from another site or an out-of-scope login page.
function forLaunch(stored){
 if(!stored.redirected)return stored
 const scope=self.registration.scope
 if(!stored.url?.startsWith(scope)||!stored.ok||
    !/^text\/html(?:;|$)/i.test(stored.headers.get('content-type')||''))return null
 const headers=new Headers(stored.headers)
 for(const key of ['content-encoding','content-length','transfer-encoding'])headers.delete(key)
 return new Response(stored.body,{status:stored.status,statusText:stored.statusText,headers})
}
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return
 const rel='./'+url.href.slice(self.registration.scope.length).split('?')[0]
 const target=rel==='./'?'./index.html':rel==='./open'?'./open.html':rel
 if(!ASSETS.includes(target))return
 e.respondWith((async()=>{
   let cache
   try{
    cache=await caches.open(VERSION)
    const stored=await cache.match(target)
    if(stored){
     const result=target==='./index.html'||target==='./open.html'?forLaunch(stored):stored
     if(result)return result
    }
   }catch{}
   const result=await fetch(e.request)
   if(cache&&result.status===200&&result.clone&&cache.put){
    try{await cache.put(target,result.clone())}catch{}
   }
   return result
 })())
})
