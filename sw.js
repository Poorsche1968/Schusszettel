const NS='schusszettel-'+self.registration.scope+'-',V=NS+'v38.3-liga',F=['./','clock.js?v=38.3','liga.js?v=38.3','liga-export.js','liga-core.js','liga.css?v=38.3','index.html','style.css','core.js','vision.js','extras.js?v=38.3','profiles.js?v=38.3','app.js?v=38.3','manifest.json','icon.svg','icon-180.png','icon-192.png','icon-512.png','icon-maskable-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>(x.startsWith(NS)&&x!==V)||x==='sz-v35-compact-nav').map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{
if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
e.respondWith(caches.open(V).then(async cache=>{
const cached=await cache.match(e.request);if(cached)return cached;
try{const r=await fetch(e.request);if(r.ok)await cache.put(e.request,r.clone());return r;}
catch(err){if(e.request.mode==='navigate')return cache.match('index.html');throw err;}
}));
});
