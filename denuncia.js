/* Confección local; no modifica el borrador de víctima. */
(function(){
'use strict';
var KEY='acta-victima-draft-v1', RESET='actas.drafts.reset';
var $=function(id){return document.getElementById(id)}, clean=function(x){return String(x==null?'':x).trim()}, lower=function(x){return clean(x).toLocaleLowerCase('es')};
var fields=['recipient','module','courtCity','offense','date','time','service','shift','origin','destination','leadRank','leadName','compRank','compName','approx'];
var signature=null, epoch=null, active=null, edited=false;
function parseDate(s){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(clean(s));if(!m)return null;var d=new Date(+m[1],+m[2]-1,+m[3]);return d.getFullYear()===+m[1]&&d.getMonth()===+m[2]-1&&d.getDate()===+m[3]?d:null}
function pad(n){return ('0'+n).slice(-2)}
function datePhrase(s,weekday,now){var d=parseDate(s);if(!d)return '';now=now||new Date();var today=d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth()&&d.getDate()===now.getDate();var day=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'][d.getDay()];var month=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][d.getMonth()];return 'el día '+(today?'de hoy, ':'')+(weekday?day+' ':'')+pad(d.getDate())+' de '+month+' de '+d.getFullYear()}
function identity(v){var sex=lower(v.sexo), fem=sex==='femenino', masc=sex==='masculino', who=fem?'la ciudadana':masc?'el ciudadano':'la persona';var parts=[who+' '+clean(v.nombre).toLocaleUpperCase('es')];
function add(prefix,value){if(clean(value))parts.push(prefix+clean(value))}
var rut=clean(v.rut);if(rut){var compact=rut.replace(/\./g,'');var r=/^(\d{1,8})-([\dKk])$/.exec(compact);if(r){parts.push('RUT Nro. '+r[1].replace(/\B(?=(\d{3})+(?!\d))/g,'.')+'-'+r[2].toUpperCase())}else add('documento de identidad Nro. ',rut)}
add('de nacionalidad ',lower(v.nacionalidad));if(sex&&sex!=='no informa')add('sexo ',sex);
var born=parseDate(v.nacimiento);if(born)add(fem?'nacida el ':masc?'nacido el ':'con fecha de nacimiento ',pad(born.getDate())+'.'+pad(born.getMonth()+1)+'.'+born.getFullYear());
if(/^\d{1,3}$/.test(clean(v.edad)))add('de ',clean(v.edad)+' años de edad');
var civil=lower(v.civil);if(civil&&civil!=='no informa'){if(fem)civil=civil.replace(/o\(a\)/g,'a');else if(masc)civil=civil.replace(/\(a\)/g,'');add('estado civil ',civil)}
var level=lower(v.estudios);var levels={'media incompleta':'medios incompletos','media completa':'medios completos','básica incompleta':'básicos incompletos','básica completa':'básicos completos','superior incompleta':'superiores incompletos','superior completa':'superiores completos','técnica':'técnicos'};if(level&&level!=='no informa')add('nivel de estudios ',levels[level]||level);
add('profesión ',lower(v.profesion));add('con domicilio particular en ',v.dom_part);add('domicilio comercial en ',v.dom_com);add('teléfono fijo Nro. ',v.fono);add('teléfono celular Nro. ',v.celular);add('correo electrónico ',v.email);return parts.join(', ')}
function recipient(f){var r={fiscalia:'esa Fiscalía',familia:'ese Juzgado de Familia',policia:'ese Juzgado de Policía Local'}[f.recipient];if(!r)return '';if(clean(f.courtCity))r+=(f.recipient==='fiscalia'?' Local de ':' de ')+clean(f.courtCity);return r}
function officer(rank,name){return [clean(rank),clean(name)].filter(Boolean).join(' ')}
function build(v,f,now){var to=recipient(f), office=f.module==='oficina', day=datePhrase(f.date,office,now);if(!to||!day||!/^([01]\d|2[0-3]):[0-5]\d$/.test(f.time)||!clean(f.offense)||!clean(v.nombre)||!clean(v.relato))return '';
var intro='Doy cuenta a '+to+' que '+day+', ';var text;
if(office){text=intro+'a las '+f.time+' horas, se presentó en la guardia de esta unidad policial '+identity(v)+', quien manifestó lo siguiente:'}
else if(f.module==='terreno'){if(!clean(f.service)||!clean(f.destination)||!clean(f.leadName)||!clean(f.leadRank))return '';
var lead=officer(f.leadRank,f.leadName), comp=officer(f.compRank,f.compName);if(clean(f.compRank)&&!clean(f.compName))return '';
text=intro+'siendo las '+f.time+' horas'+(f.approx?' aproximadamente':'')+', '+(clean(f.origin)?clean(f.origin).replace(/[,;.]$/,'')+', ':'')+'personal de '+clean(f.service)+(clean(f.shift)?' y de servicio '+clean(f.shift):'')+', a cargo de '+lead+(comp?', en compañía de '+comp:'')+', se trasladó a '+clean(f.destination)+', con la finalidad de verificar un procedimiento de '+clean(f.offense)+'.\n\nSe recibió declaración de '+identity(v)+', quien manifestó lo siguiente:'}
else return '';
return 'DELITO: '+clean(f.offense)+'\n\n'+text+'\n\n'+String(v.relato)}
function read(){try{var raw=localStorage.getItem(KEY), reset=localStorage.getItem(RESET);var d=raw?JSON.parse(raw):null;return {raw:raw,reset:reset,d:d&&d.type==='declaracion-victima'&&d.values&&clean(d.values.nombre)&&clean(d.values.relato)?d:null}}catch(e){return {raw:null,reset:null,d:null}}}
function values(){var out={};fields.forEach(function(k){out[k]=k==='approx'?$(k).checked:$(k).value});return out}
function set(k,value){if(k==='approx')$(k).checked=!!value;else $(k).value=value||''}
function terrain(){var yes=$('module').value==='terreno';$('terrain').hidden=!yes;$('terrain').disabled=!yes}
function sync(force){var s=read();if(!force&&signature===s.raw&&epoch===s.reset)return !!active;signature=s.raw;epoch=s.reset;active=s.d;edited=false;fields.forEach(function(k){set(k,'')});$('output').value='';$('copy').disabled=true;$('form').hidden=!active;$('empty').hidden=!!active;
if(!active){$('source').textContent='No hay una declaración de víctima con nombre y relato guardados en la memoria actual.';return false}
var v=active.values, person={}, inst=active.institution||{};try{if(window.ActasConfig){person=ActasConfig.person()||{};if(!inst.comuna)inst=ActasConfig.institution()||{}}}catch(e){}
set('module',v.lugar_diligencia==='Guardia'?'oficina':v.lugar_diligencia==='Población'?'terreno':'');set('date',v.fecha_denuncia);set('time',v.hora_denuncia);set('courtCity',inst.comuna||v.comuna_hecho);set('destination',[clean(v.direccion_hecho),clean(v.comuna_hecho)].filter(Boolean).join(', '));set('leadRank',v.grado_funcionario||person.grado);set('leadName',v.grado||person.nombre);
$('source').textContent='Declaración activa: '+clean(v.nombre)+'. Se utilizarán sus antecedentes y su relato íntegro.';terrain();refresh();return true}
function refresh(force){if(!active||edited&&!force)return;var result=build(active.values,values());$('output').value=result;$('copy').disabled=!result;$('hint').textContent=result?'Revisa el escrito antes de copiarlo. Puedes editarlo directamente.':'Completa los campos del procedimiento para generar el escrito automáticamente.';edited=false}
function init(){sync(true);fields.forEach(function(k){$(k).addEventListener('input',function(){if(!sync(false))return;terrain();if(edited){$('hint').textContent='Hay cambios manuales. Pulsa Regenerar para reemplazarlos con los datos actuales.';return}refresh()});$(k).addEventListener('change',function(){if(sync(false)){terrain();if(!edited)refresh()}})});$('form').addEventListener('submit',function(e){e.preventDefault();if(!sync(false))return;if(edited&&!window.confirm('¿Reemplazar los cambios manuales del escrito?'))return;refresh(true)});$('output').addEventListener('input',function(){edited=true;$('copy').disabled=!clean($('output').value)});$('copy').addEventListener('click',function(){if(!sync(false)||!clean($('output').value))return;var box=$('output'), message=function(ok){$('hint').textContent=ok?'Escrito copiado.':'Selecciona el texto y cópialo manualmente.'};function fallback(){box.focus();box.select();box.setSelectionRange(0,box.value.length);try{message(document.execCommand('copy'))}catch(e){message(false)}}if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(box.value).then(function(){message(true)},fallback);else fallback()});window.addEventListener('storage',function(e){if(e.key===KEY||e.key===RESET||e.key===null)sync(false)});window.addEventListener('pageshow',function(){sync(false)});window.addEventListener('focus',function(){sync(false)});document.addEventListener('visibilitychange',function(){if(!document.hidden)sync(false)})}
if(typeof module==='object'&&module.exports){module.exports={build:build,identity:identity,datePhrase:datePhrase};return}
if(window.ActasConfig)ActasConfig.ready.then(function(){ActasConfig.renderHeader();init()},init);else init();
if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('./sw.js').catch(function(){});
})();
