/* Offline support.
   App files: network first, so updates arrive whenever there's signal; the saved copy is used offline.
   Firebase SDK files (versioned URLs on gstatic): saved copy first, since a given version never changes.
   Firestore data is not handled here: Firestore keeps its own copy on the device.
   Bump VERSION on every release, and add any new app file to APP.
   Icons: home screens keep the icon they were given, so a changed icon gets a new file name (icon-180-v4.png …). */
const VERSION="touchline-v31";
const APP=["./","index.html","css/app.css","css/federo.woff2","js/app.js","js/data.js","js/library.js","js/plan.js","js/saved.js","js/calendar.js","js/notes.js","js/board.js","js/insights.js","js/run.js","js/cloud.js","js/firebase-config.js",
  "img/crest.svg","manifest-v4.webmanifest","icons/icon-180-v3.png","icons/icon-192-v3.png","icons/icon-512-v3.png","icons/maskable-512-v3.png"];
const SDK=["firebase-app.js","firebase-auth.js","firebase-firestore.js"].map(f=>"https://www.gstatic.com/firebasejs/13.4.0/"+f);

self.addEventListener("install",e=>{
  e.waitUntil(caches.open(VERSION).then(async c=>{
    /* cache:"reload" skips the browser's own 10-minute copy, so a new release never stores old files */
    await c.addAll(APP.map(u=>new Request(u,{cache:"reload"})));
    /* The SDK is also cached on first use; failing here (no signal) shouldn't block the install. */
    await Promise.all(SDK.map(u=>c.add(u).catch(()=>{})));
  }).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});

function timeout(ms){return new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),ms))}

self.addEventListener("fetch",e=>{
  const req=e.request;
  if(req.method!=="GET")return;
  const url=new URL(req.url);

  if(url.hostname==="www.gstatic.com"&&url.pathname.startsWith("/firebasejs/")){
    e.respondWith(caches.open(VERSION).then(async c=>{
      const hit=await c.match(req,{ignoreVary:true});if(hit)return hit;
      const res=await fetch(req);if(res.ok)c.put(req,res.clone());return res;
    }));
    return;
  }

  if(url.origin!==location.origin)return;

  e.respondWith((async()=>{
    const c=await caches.open(VERSION);
    try{
      /* no-cache: always check with the server (cheap if unchanged), so updates show on the next open
         instead of waiting out GitHub Pages' 10-minute browser cache */
      const res=await Promise.race([fetch(req.url,{cache:"no-cache",credentials:"same-origin"}),timeout(4000)]);
      if(res.ok)c.put(req,res.clone());
      return res;
    }catch(err){
      return (await c.match(req,{ignoreSearch:true}))||(req.mode==="navigate"?c.match("index.html"):Response.error());
    }
  })());
});
