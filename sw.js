const CACHE = 'actas-v30-shell-75';
const CORE = ['index.html','consentimiento.html','pauta-domicilio.html','suspension.html','accidentes.html','fotografico.html','escritos.html','denuncia.html','denuncia.js','victima.html','testigo.html','minuta.html','derechos.html','salud.html','especies.html','personal.html','fuerza.html','entrada.html','manifest.webmanifest','pdf-compat.js','config-profile.js','configuracion.html'];
const OPTIONAL = ['icon-180.png','icon-192.png','icon-512.png','icon-maskable.png'];
const FILES = CORE.concat(OPTIONAL);
const urlFor = name => new URL(name,self.registration.scope).href;
const ours = name => /^(acta-v27-shell-|acta-v28-shell-|actas-v29-shell-|actas-v30-shell-)/.test(name);
async function current(name) {
  try { return await (await caches.open(CACHE)).match(urlFor(name)); }
  catch(e) { return null; }
}
async function previous(name) {
  try {
    const names=(await caches.keys()).filter(k=>ours(k)&&k!==CACHE).reverse();
    for(const key of names) {
      const hit=await (await caches.open(key)).match(urlFor(name));
      if(hit)return hit;
    }
  }catch(e){}
  return null;
}
self.addEventListener('install', event => event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  // Activar solo cuando todos los documentos y scripts esenciales estén disponibles.
  await cache.addAll(CORE.map(name=>new Request(urlFor(name),{cache:'reload'})));
  // Promise.allSettled no existe en algunas versiones antiguas de Chrome.
  await Promise.all(OPTIONAL.map(name=>cache.add(new Request(urlFor(name),{cache:'reload'})).catch(()=>null)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event=>event.waitUntil((async()=>{
  // Mantener las cachés previas de recuperación; los datos del usuario no se tocan.
  await self.clients.claim();
})()));
async function network(request) {
  let timer,controller;
  try{
    if(typeof AbortController==='function')controller=new AbortController();
    const timeout=new Promise((resolve,reject)=>{
      timer=setTimeout(()=>{if(controller)controller.abort();reject(new Error('Tiempo de espera agotado'))},4500);
    });
    const options=controller?{signal:controller.signal,cache:'no-cache'}:{cache:'no-cache'};
    return await Promise.race([fetch(request,options),timeout]);
  }finally{clearTimeout(timer)}
}
function recovery(){return new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Actas digitales</title><style>body{font:16px system-ui;background:#f1f5f3;color:#172b25;margin:24px}a,button{display:block;padding:12px;margin:12px 0;background:#155748;color:white;border:0;border-radius:8px;text-decoration:none;font:inherit}main{max-width:500px;margin:auto}</style><main><h1>No se pudo abrir el acta</h1><p>Compruebe la conexión a Internet y vuelva a intentar. No se han eliminado los borradores.</p><button onclick="location.reload()">Reintentar</button><a href="${urlFor('index.html')}">Ir al inicio</a><a href="${urlFor('index.html?modo=android8&origen=web')}">Modo compatible Android 8</a></main></html>`,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})}
self.addEventListener('fetch',event=>{
  const r=event.request,u=new URL(r.url),scope=new URL(self.registration.scope);
  if(r.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
  const name=u.pathname.slice(scope.pathname.length)||'index.html';
  if(FILES.indexOf(name)===-1)return;
  event.respondWith((async()=>{
    // Abre de inmediato desde la versión completa instalada, también sin conexión.
    // El control de versiones lo realiza la instalación de un nuevo service worker.
    const hit=await current(name);if(hit)return hit;
    try {
      const res=await network(r);
      if(res&&res.ok){
        try{const cache=await caches.open(CACHE);await cache.put(urlFor(name),res.clone())}catch(e){}
        return res;
      }
    }catch(e){}
    const old=await previous(name);if(old)return old;
    return r.mode==='navigate'?recovery():new Response('',{status:503});
  })());
});

