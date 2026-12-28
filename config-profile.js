/* V60: datos locales del usuario actuante y dependencia institucional. */
(function(){
'use strict';
const KEY='actas.config.v60';
const LEGACY={prefectura:'PREFECTURA ACONCAGUA NRO. 7',unidad:'2DA COM SAN FELIPE',comuna:'San Felipe'};
const EMPTY={prefectura:'',unidad:'',comuna:''};
const PERSONAL=['grado','nombre','rut','codigo','nacimiento','sexo','nacionalidad','civil','estudios','profesion','fono','celular','email','dom_part','dom_com'];
const RANKS=['Carabinero','Cabo 2do.','Cabo 1ro.','Sargento 2do.','Sargento 1ro.','Suboficial','Suboficial Mayor','Subteniente','Teniente','Capitán','Mayor'];
const SEX=['Masculino','Femenino','Otro','No informa'];
const CIVIL=['Soltero(a)','Casado(a)','Conviviente civil','Separado(a)','Divorciado(a)','Viudo(a)','Otro','No informa'];
const STUDIES=['Sin estudios','Básica incompleta','Básica completa','Media incompleta','Media completa','Técnica','Superior incompleta','Superior completa','Otro','No informa'];
const clean=(v,max=250)=>typeof v==='string'?v.trim().slice(0,max):'';
function unit(v){v=v||{};return {prefectura:clean(v.prefectura,160),unidad:clean(v.unidad,160),comuna:clean(v.comuna,100)}}
function normalize(v){v=v||{};const p={};for(const k of PERSONAL)p[k]=clean(v.personal&&v.personal[k]);if(p.nacimiento&&!/^\d{4}-\d{2}-\d{2}$/.test(p.nacimiento))p.nacimiento='';return {version:1,institution:unit(v.institution),personal:p}}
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
window.ActasConfig={KEY,LEGACY,PERSONAL,RANKS,SEX,CIVIL,STUDIES,normalize,get,save:persist,age,person,institution,newDocument,setDocumentInstitution,headerLines,renderHeader,configured,fill,ready};
})();
