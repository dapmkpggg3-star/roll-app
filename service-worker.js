const root=new URL('./',self.location.href).pathname;
const name='roll-app-v68-backup-clock';
const assets=[
  "index.html",
  "css/styles.css?v=20261025-summary-counts",
  "css/v61.css?v=66",
  "css/v65.css?v=66",
  "js/recovery67.js?v=68c",
  "js/online-safety.js?v=20260805-online-safety",
  "js/sync-r66.js?v=68",
  "js/csv.js?v=66",
  "js/v65-r66.js?v=68c",
  "js/v61-r67.js?v=68c",
  "js/fit62.js?v=62",
  "js/rotation68.js?v=68",
  "js/app-r66.js?v=68"
].map(f=>root+f);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(name);
 await Promise.all(assets.map(async key=>{
  const res=await fetch(key,{cache:'reload'});
  if(!res.ok||(key===root+'index.html'&&!(await res.clone().text()).includes('js/recovery67.js?v=68c')))throw Error('v68 unavailable');
  await cache.put(key,res)
 }));
 await self.skipWaiting()
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 for(const k of await caches.keys())if(k.startsWith('roll-app-')&&k!==name)await caches.delete(k);
 for(const c of await self.clients.matchAll())c.postMessage({type:'SW_UPDATED'})
})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin)return;
 const index=u.pathname===root||u.pathname===root+'index.html';
 const key=index?root+'index.html':u.pathname+u.search;
 if(!assets.includes(key))return;
 e.respondWith((async()=>{
  try{const r=await fetch(e.request);if(r.ok)return r}catch{}
  return (await (await caches.open(name)).match(key))||Response.error()
 })())
});
self.addEventListener('message',e=>{if(e.data?.type==='SKIP_WAITING')self.skipWaiting()});
