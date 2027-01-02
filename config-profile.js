/* V60: datos locales del usuario actuante y dependencia institucional. */
(function(){
'use strict';
const KEY='actas.config.v60';
// Solo los borradores activos de las actas y del set fotográfico, no la configuración ni las preferencias PDF.
const DRAFT_KEYS = ['acta-accidentes-draft-v18','acta-victima-draft-v1','acta-minuta-entrega-v1','acta-salud-draft-v1','acta-especies-draft-v1','acta-personal-carabineros-draft-v1','acta-fuerza-cosas-draft-v1','acta-entrada-registro-draft-v1','acta-derechos-detenido-v1','acta-denuncia-escrito-draft-v1','acta-testigo-draft-v1','acta-suspension-condicional-draft-v1','acta-pauta-domicilio-draft-v1','acta-consentimiento-informado-draft-v1','acta-fotografico-draft-v1'];
const DRAFT_RESET_KEY = 'actas.drafts.reset';
function draftEpoch(){try{return localStorage.getItem(DRAFT_RESET_KEY)||''}catch(e){return ''}}
const openedDraftEpoch=draftEpoch();
const isActPage=/^(consentimiento|pauta-domicilio|suspension|accidentes|victima|testigo|minuta|salud|especies|personal|fuerza|entrada|derechos|fotografico)\.html$/.test(location.pathname.split('/').pop());
let refreshingDraft=false;
function refreshStaleDraft(){
 if(!isActPage||openedDraftEpoch===draftEpoch()||refreshingDraft)return;
 refreshingDraft=true;
 location.reload();
}
// Evita recuperar los datos de una pantalla antigua al volver atrás o reactivar una pestaña.
if(isActPage){
 window.addEventListener('storage',e=>{if(e.key===DRAFT_RESET_KEY)refreshStaleDraft()});
 window.addEventListener('pageshow',refreshStaleDraft);
 window.addEventListener('focus',refreshStaleDraft);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshStaleDraft()});
 window.addEventListener('pagehide',e=>{if(openedDraftEpoch!==draftEpoch())e.stopImmediatePropagation()},true);
}
// La copia de accidentes en IndexedDB debe borrarse también. Se espera
// el fin de la transacción y se conserva cualquier otra clave de la base.
function clearPhotoBackups(){
 return new Promise((resolve,reject)=>{
  if(!window.indexedDB){reject(new Error('IndexedDB no disponible'));return}
  let settled=false;
  const fail=()=>{if(!settled){settled=true;reject(new Error('No se pudieron borrar las copias fotográficas'))}};
  let request;
  try{request=indexedDB.open('ActaAccidentesLocal',1)}catch(e){fail();return}
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('drafts'))request.result.createObjectStore('drafts')};
  request.onerror=request.onblocked=fail;
  request.onsuccess=()=>{
   const db=request.result;
   if(settled){db.close();return}
   try{
    const tx=db.transaction('drafts','readwrite'),store=tx.objectStore('drafts');
    const found=[];
    for(const key of [DRAFT_KEYS[0],DRAFT_KEYS[DRAFT_KEYS.length-1]]){
      const existing=store.get(key);
      existing.onsuccess=()=>{if(existing.result!==undefined)found.push(key);store.delete(key)};
    }
    tx.oncomplete=()=>{db.close();if(!settled){settled=true;resolve(found)}};
    tx.onabort=tx.onerror=()=>{db.close();fail()};
   }catch(e){db.close();fail()}
  };
 });
}
async function clearDrafts(){
 const removed=new Set();
 // Cambiar primero la generación invalida las escrituras pendientes de
 // páginas abiertas y los viejos respaldos, incluso si IndexedDB falla.
 localStorage.setItem(DRAFT_RESET_KEY,'v75:'+Date.now()+'-'+Math.random().toString(36).slice(2));
 for(const key of DRAFT_KEYS){
  if(localStorage.getItem(key)!==null){localStorage.removeItem(key);removed.add(key)}
 }
 for(const key of await clearPhotoBackups())removed.add(key);
 return removed.size;
}
const LEGACY={prefectura:'PREFECTURA ACONCAGUA NRO. 7',unidad:'2DA COM SAN FELIPE',comuna:'San Felipe'};
const EMPTY={prefectura:'',unidad:'',comuna:''};
const PERSONAL=['grado','nombre','rut','codigo','nacimiento','sexo','nacionalidad','civil','estudios','profesion','fono','celular','email','dom_part','dom_com'];
const RANKS=['Carabinero','Cabo 2do.','Cabo 1ro.','Sargento 2do.','Sargento 1ro.','Suboficial','Suboficial Mayor','Subteniente','Teniente','Capitán','Mayor'];
const SEX=['Masculino','Femenino','Otro','No informa'];
const CIVIL=['Soltero(a)','Casado(a)','Conviviente civil','Separado(a)','Divorciado(a)','Viudo(a)','Otro','No informa'];
const STUDIES=['Sin estudios','Básica incompleta','Básica completa','Media incompleta','Media completa','Técnica','Superior incompleta','Superior completa','Otro','No informa'];
const clean=(v,max=250)=>typeof v==='string'?v.trim().slice(0,max):'';
function unit(v){v=v||{};return {prefectura:clean(v.prefectura,160),unidad:clean(v.unidad,160),comuna:clean(v.comuna,100)}}
function validSignature(v){return typeof v==="string"&&v.length<=500000&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(v)?v:""}
function normalize(v){v=v||{};const p={};for(const k of PERSONAL)p[k]=clean(v.personal&&v.personal[k]);if(p.nacimiento&&!/^\d{4}-\d{2}-\d{2}$/.test(p.nacimiento))p.nacimiento='';return {version:1,institution:unit(v.institution),personal:p,signature:p.nombre&&p.grado?validSignature(v.signature):""}}
function load(){try{let v=JSON.parse(localStorage.getItem(KEY)||'null');return v&&v.version===1?normalize(v):null}catch(e){return null}}
function oldLocal(){try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||'';if(/^(acta-|actas\.pdf\.renderMode\.v59)/.test(k))return true}}catch(e){}return false}
let profile=load();
let known=!!profile;
if(!profile)profile=normalize({institution:oldLocal()?LEGACY:EMPTY});
let docUnit=null;
function persist(v){const p=normalize(v);localStorage.setItem(KEY,JSON.stringify(p));profile=p;known=true;return p}
function get(){return normalize(profile)}
function age(birth,now=new Date()){if(!/^\d{4}-\d{2}-\d{2}$/.test(birth||''))return '';const [y,m,d]=birth.split('-').map(Number);const date=new Date(y,m-1,d);if(date.getFullYear()!==y||date.getMonth()!==m-1||date.getDate()!==d||date>now)return '';let n=now.getFullYear()-y;if(now.getMonth()+1<m||(now.getMonth()+1===m&&now.getDate()<d))n--;return n>=0&&n<=120?String(n):''}
function person(){const p=get().personal;return Object.assign(p,{edad:age(p.nacimiento),gradoNombre:[p.grado,p.nombre].filter(Boolean).join(' ')})}
function institution(){return unit(docUnit||profile.institution)}
function setDocumentInstitution(v){docUnit=v?unit(v):unit(LEGACY);renderHeader()}
function newDocument(){docUnit=unit(profile.institution);renderHeader();return institution()}
function headerLines(){const u=institution();return ['CARABINEROS DE CHILE',u.prefectura||'PREFECTURA SIN CONFIGURAR',u.unidad||'UNIDAD SIN CONFIGURAR']}
function renderHeader(){const el=document.querySelector('[data-institution-header]');if(!el)return;const lines=headerLines();const ps=el.querySelectorAll('p');if(ps.length===3){lines.forEach((line,i)=>ps[i].textContent=line);return}while(el.firstChild)el.removeChild(el.firstChild);lines.forEach((line,i)=>{if(i)el.appendChild(document.createElement('br'));el.appendChild(document.createTextNode(line))})}
function configured(){const u=profile.institution;return !!(u.prefectura&&u.unidad&&u.comuna)}
function fill(map,fields){const p=person();for(const key of Object.keys(map)){const field=fields[key],e=field&&field.e;if(e&&p[map[key]])e.value=p[map[key]]}}
const ready=(async()=>{
 if(!known){
  let legacy=oldLocal();
  try{if(window.caches){const names=await caches.keys();legacy=legacy||names.some(n=>/^(acta-v27-shell-|acta-v28-shell-|actas-v29-shell-|actas-v30-shell-(?:[0-9]|[12][0-9]|30)$)/.test(n))}}catch(e){}
  const concurrent=load();
  if(concurrent){profile=concurrent;known=true}
  else{profile=normalize({institution:legacy?LEGACY:EMPTY});try{persist(profile)}catch(e){}}
 }
 renderHeader();return get()
})();
document.addEventListener('DOMContentLoaded',renderHeader);
// Automatic signatures are scoped to one role, and removed if identity is changed.
function signatureBinding(canvas,owner,profileOwner,clearHistory){
 let tracked=null, fingerprint='';
 const key=v=>JSON.stringify(v.map(x=>String(x||'').trim()));
 function check(){
  if(!tracked)return;
  if(canvas.toDataURL()!==fingerprint){tracked=null;fingerprint='';return;}
  if(key(owner())!==tracked){canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);if(clearHistory)clearHistory();tracked=null;fingerprint='';}
 }
 function metadata(){check();return tracked?{owner:tracked}:null}
 function restore(meta){tracked=meta&&typeof meta.owner==='string'&&meta.owner.length<=2000?meta.owner:null;fingerprint=tracked?canvas.toDataURL():'';check()}
 async function apply(){
  const p=person(),src=profile.signature,expected=key(profileOwner(p));
  if(!src||!p.nombre||!p.grado||key(owner())!==expected)return false;
  const ctx=canvas.getContext('2d'),pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  for(let i=3;i<pixels.length;i+=4)if(pixels[i])return false;
  const before=canvas.toDataURL();
  try{
   const im=new Image();im.src=src;await im.decode();
   if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth>1800||im.naturalHeight>600||key(owner())!==expected||canvas.toDataURL()!==before)return false;
   const scale=Math.min(canvas.width/im.naturalWidth,canvas.height/im.naturalHeight),w=im.naturalWidth*scale,h=im.naturalHeight*scale;
   ctx.drawImage(im,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
   tracked=expected;fingerprint=canvas.toDataURL();if(clearHistory)clearHistory();return true;
  }catch(e){return false}
 }
 return {apply,metadata,restore,check};
}
// Complete the designated officer in a local active draft without replacing entered data.
function draftRole(mapping,fields,binding,canvas){
 let state={data:false,signature:false,locked:false};
 const norm=v=>String(v||'').trim().replace(/\s+/g,' ').toLocaleLowerCase();
 function restore(meta,external,previousSignature){
  state={data:!!(meta&&meta.data),signature:!!(previousSignature||(meta&&meta.signature)),locked:!!(external||(meta&&meta.locked))};
 }
 function metadata(){return Object.assign({},state)}
 async function apply(){
  if(state.locked)return false;
  const p=person();
  if(!p.nombre&&!p.grado)return false;
  // Existing handwritten or automatic signatures are never replaced.
  if(canvas){const rgba=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;for(let i=3;i<rgba.length;i+=4)if(rgba[i])return false;}
  const map=typeof fields==='function'?fields():fields;
  if(!map)return false;
  const entries=Object.keys(mapping).map(k=>({e:map[k]&&map[k].e,value:p[mapping[k]]||''}));
  if(entries.some(x=>!x.e||norm(x.e.value)&&norm(x.e.value)!==norm(x.value)))return false;
  let changed=false;
  if(!state.data){
   for(const x of entries)if(!String(x.e.value||'').trim()&&x.value){if(x.e.tagName==='SELECT'&&!Array.from(x.e.options).some(o=>o.value===x.value))continue;x.e.value=x.value;if(x.e._print)x.e._print.textContent=x.e.value;changed=true}
   if(p.nombre&&p.grado){state.data=true;changed=true}
  }
  if(binding&&!state.signature&&profile.signature&&await binding.apply()){state.signature=true;changed=true}
  return changed;
 }
 return {restore,metadata,apply};
}
window.ActasConfig={draftResetVersion:97,clearDrafts,draftRole,signatureBinding,validSignature,KEY,LEGACY,PERSONAL,RANKS,SEX,CIVIL,STUDIES,normalize,get,save:persist,age,person,institution,newDocument,setDocumentInstitution,headerLines,renderHeader,configured,fill,ready};
})();

