const CACHE = 'actas-v30-shell-43';
const CORE = ['index.html','accidentes.html','victima.html','minuta.html','salud.html','especies.html','personal.html','fuerza.html','entrada.html','manifest.webmanifest','pdf-compat.js','config-profile.js','configuracion.html'];
const OPTIONAL = ['icon-180.png','icon-192.png','icon-512.png','icon-maskable.png'];
const urlFor = name => new URL(name,self.registration.scope).href;
const legacy = name => /^(acta-v27-shell-|acta-v28-shell-|actas-v29-shell-)/.test(name);
async function cached(name) {
  const current = await caches.open(CACHE);
  const hit = await current.match(urlFor(name));
  if(hit) return hit;
  for(const key of (await caches.keys()).filter(k=>legacy(k)&&k!==CACHE).reverse()) {
    const old = await caches.open(key);
    const response = await old.match(urlFor(name));
    if(response) return response;
  }
}
self.addEventListener('install', event => event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  // Never activate an incomplete application shell.
  await cache.addAll(CORE.map(name=>new Request(urlFor(name),{cache:'reload'})));
  await Promise.allSettled(OPTIONAL.map(name=>cache.add(new Request(urlFor(name),{cache:'reload'}))));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event=>event.waitUntil((async()=>{
  // Keep the preceding working shell as a recovery option. Do not touch IndexedDB or localStorage.
  await self.clients.claim();
  const old=(await caches.keys()).filter(k=>legacy(k)&&k!==CACHE);
  await Promise.allSettled(old.slice(0,-1).map(k=>caches.delete(k)));
})()));
async function network(request) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),4500);
  try {return await fetch(request,{signal:controller.signal,cache:'no-cache'});} finally {clearTimeout(timer);}
}
function recovery(){return new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Actas digitales</title><style>body{font:16px system-ui;background:#f1f5f3;color:#172b25;margin:24px}a,button{display:block;padding:12px;margin:12px 0;background:#155748;color:white;border:0;border-radius:8px;text-decoration:none;font:inherit}main{max-width:500px;margin:auto}</style><main><h1>No se pudo abrir el acta</h1><p>Compruebe la conexión a Internet y vuelva a intentar. No se han eliminado los borradores.</p><button onclick="location.reload()">Reintentar</button><a href="${urlFor('index.html')}">Ir al inicio</a></main></html>`,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})}
self.addEventListener('fetch',event=>{
  const r=event.request,u=new URL(r.url),scope=new URL(self.registration.scope);
  if(r.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
  const name=u.pathname.slice(scope.pathname.length)||'index.html';
  if(![...CORE,...OPTIONAL].includes(name))return;
  event.respondWith((async()=>{
    if(r.mode==='navigate'){
      try {const res=await network(r);if(res.ok){try{const c=await caches.open(CACHE);await c.put(urlFor(name),res.clone());}catch{}return res;}}catch{}
      return (await cached(name))||recovery();
    }
    const hit=await cached(name);if(hit)return hit;
    try{return await fetch(r)}catch{return new Response('',{status:503})}
  })());
});
