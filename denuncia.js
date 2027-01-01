/* Confección local, con borrador temporal independiente vinculado a la declaración de víctima. */
(function(){
'use strict';
var KEY='acta-victima-draft-v1', RESET='actas.drafts.reset', DRAFT='acta-denuncia-escrito-draft-v1', SPECIES='acta-especies-draft-v1', WITNESS='acta-testigo-draft-v1';
var $=function(id){return document.getElementById(id)}, clean=function(x){return String(x==null?'':x).trim()}, lower=function(x){return clean(x).toLocaleLowerCase('es')};
var fields=['recipient','module','courtCity','offense','date','time','service','shift','origin','destination','leadRank','leadName','compRank','compName','approx'];
var signature=null, epoch=null, active=null, edited=false, extraCompanions=[], species=null, witnesses=[], appliedSpecies="", speciesConflict=false;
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
function interviewee(v){var person=identity(v);return person.indexOf('el ')===0?'al '+person.slice(3):'a '+person}
function recipient(f){var r={fiscalia:'esa Fiscalía',familia:'ese Juzgado de Familia',policia:'ese Juzgado de Policía Local'}[f.recipient];if(!r)return '';if(clean(f.courtCity))r+=(f.recipient==='fiscalia'?' Local de ':' de ')+clean(f.courtCity);return r}
function officer(rank,name){return [clean(rank),clean(name)].filter(Boolean).join(' ')}
function witnessExtra(v){var ids=[];Object.keys(v||{}).forEach(function(k){var m=/^testigo_(?:grado|nombre)_([0-9]+)$/.exec(k),id=m?Number(m[1]):0;if(Number.isSafeInteger(id)&&id>1&&ids.indexOf(id)===-1)ids.push(id)});return ids.sort(function(a,b){return a-b}).map(function(id){return {rank:clean(v['testigo_grado_'+id]),name:clean(v['testigo_nombre_'+id])}}).filter(function(p){return p.rank||p.name})}
function witnessCompanions(v){return [{rank:clean(v.testigo_grado),name:clean(v.testigo_nombre)}].concat(witnessExtra(v)).filter(function(p){return p.name})}
function company(f){var all=[{rank:f.compRank,name:f.compName}].concat(Array.isArray(f.companions)?f.companions:[]);if(all.some(function(p){return clean(p.rank)&&!clean(p.name)}))return null;var people=all.filter(function(p){return clean(p.name)});if(!people.length)return '';if(people.length===1)return ', en compañía del '+officer(people[0].rank||'funcionario',people[0].name);var names=people.map(function(p){return officer(p.rank,p.name)});return ', en compañía de los funcionarios '+names.slice(0,-1).join(', ')+' y '+names[names.length-1]}
// Artículo del tipo de lugar, sin adivinar género de nombres propios.
function destinationPhrase(value){
  var place=clean(value);if(!place)return '';
  // La dirección puede venir escrita ya con "a", "al" o "en".
  var explicit='', prepared=place, prep=/^(a|al|en)\s+/i.exec(prepared);
  if(prep){prepared=prepared.slice(prep[0].length);if(lower(prep[1])==='al')explicit='al'}
  var article=/^(el|la|los|las)\s+/i.exec(prepared);
  var rest=article?prepared.slice(article[0].length):prepared;
  // Orden: abreviaturas y expresiones compuestas antes de palabras sueltas.
  var rules=[
    ['a la',/^(avda\.?|av\.?|avenida)(?=\s|$|[,;:])/i,'avenida'],
    ['al',/^(pje\.?|psje\.?|pasaje)(?=\s|$|[,;:])/i,'pasaje'],
    ['a la',/^(pobl\.?|pob\.?|poblaci[oó]n)(?=\s|$|[,;:])/i,'población'],
    ['al',/^(borde\s+costero)(?=\s|$|[,;:])/i,'borde costero'],
    ['a la',/^(calle|plaza|villa|ruta|autopista|carretera|localidad|comuna|ciudad|intersecci[oó]n|esquina|playa|rotonda|feria|estaci[oó]n|tenencia|comisar[ií]a|subcomisar[ií]a|unidad|v[ií]a|escuela|farmacia|sede|vivienda|casa|habitaci[oó]n|discoteca|tienda|sucursal|bencinera|cancha|parcela|residencia|pista|caleta|quebrada|ribera|entrada|salida|altura)(?=\s|$|[,;:])/i],
    ['al',/^(callej[oó]n|sector|camino|puente|recinto|estadio|local|parque|cerro|t[uú]nel|cruce|kil[oó]metro|terminal|hospital|consultorio|cesfam|ret[eé]n|domicilio|inmueble|paseo|edificio|condominio|supermercado|centro|estacionamiento|cuartel|establecimiento)(?=\s|$|[,;:])/i],
    ['a las',/^(dependencias|instalaciones|oficinas|parcelas|calles|avenidas|inmediaciones|afueras|proximidades)(?=\s|$|[,;:])/i],
    ['a los',/^(departamentos|alrededores|pasajes|sectores|domicilios|locales|edificios)(?=\s|$|[,;:])/i]
  ];
  for(var i=0;i<rules.length;i++){var rule=rules[i],match=rule[1].exec(rest);if(match)return rule[0]+' '+(rule[2]||lower(match[0]))+rest.slice(match[0].length)}
  if(explicit)return 'al '+rest;
  if(article){
    // Si el artículo es parte de un nombre propio, conservarlo (La Ligua, El Asiento).
    if(article[1]!==lower(article[1])&&/^[A-ZÁÉÍÓÚÜÑ]/.test(rest))return 'a '+prepared;
    return lower(article[1])==='el'?'al '+rest:'a '+lower(article[1])+' '+rest;
  }
  return 'a '+prepared;
}
function quoteRelato(value){var original=String(value),wrapped=clean(original);if((wrapped.charAt(0)==='"'&&wrapped.charAt(wrapped.length-1)==='"')||(wrapped.charAt(0)==='“'&&wrapped.charAt(wrapped.length-1)==='”')||(wrapped.charAt(0)==='«'&&wrapped.charAt(wrapped.length-1)==='»'))return original;return '"'+original+'"'}
function speciesState(d,v){
  var result={status:'none',species:'',value:'',returned:false};
  if(!d||d.type!=='reconocimiento-especies'||d.version!==1||!d.values)return result;
  var e=d.values, description=typeof e.especies==='string'?e.especies:'', amount=typeof e.avaluo==='string'?e.avaluo:'';
  var returned=e.devolucion==='Sí';if(!clean(description)&&!clean(amount)&&!returned)return result;
  var normalizeId=function(x){return lower(x).replace(/[.\s-]/g,'')}, normalizeName=function(x){return lower(x).replace(/\s+/g,' ')};
  var a=normalizeId(v&&v.rut),b=normalizeId(e.rut),an=normalizeName(v&&v.nombre),bn=normalizeName(e.nombre);
  // No combinar procedimientos si los antecedentes disponibles contradicen la declaración activa.
  if((a&&b&&a!==b)||((!a||!b)&&an&&bn&&an!==bn)||(v&&clean(v.fecha_hecho)&&clean(e.fecha_hecho)&&clean(v.fecha_hecho)!==clean(e.fecha_hecho))){
    result.status='mismatch';return result;
  }
  result.status='linked';result.species=description;result.value=amount;result.returned=returned;return result;
}
function readSpecies(v){try{return speciesState(JSON.parse(localStorage.getItem(SPECIES)||'null'),v)}catch(e){return {status:'none',species:'',value:'',returned:false}}}
function speciesAppendix(s){if(!s||s.status!=='linked')return '';var parts=[];if(clean(s.species))parts.push('ESPECIES SUSTRAIDAS O DAÑADAS: Conforme al siguiente detalle:\n\n'+s.species);if(clean(s.value))parts.push('AVALUO: '+s.value);if(s.returned===true)parts.push('DEVOLUCION DE ESPECIES: Previa orden del Fiscal, las especies previamente reconocidas fueron entregadas a su propietario o tenedor por el funcionario policial a cargo de la diligencia, mediante acta de reconocimiento, avalúo y devolución de especies, la cual se adjunta. El propietario o tenedor las recibió conforme.');return parts.length?'\n\n'+parts.join('\n\n'):''}
// Consultar cada folio de la declaración independiente, no los firmantes de la diligencia.
function witnessState(doc,v){
  var result={details:[],total:0,pending:0,withoutStory:0,mismatch:0,error:false};
  if(!doc)return result;
  if(doc.type!=='declaracion-testigo'||doc.version!==1){result.error=true;return result}
  var entries=Array.isArray(doc.entries)?doc.entries:null;
  var list=entries?entries.slice(0,20).map(function(rec){return rec&&rec.values||{}}):Array.isArray(doc.witnesses)?doc.witnesses.slice(0,20):doc.values?[doc.values]:[];
  result.total=list.length;
  list.forEach(function(p){
    if(!p||typeof p!=='object'||!clean(p.nombre)){result.pending++;return}
    // La sección TESTIGOS utiliza solamente la identificación de los folios activos.
    // No excluir un declarante porque aún falte su relato o por una fecha distinta.
    if((entries||!Array.isArray(doc.witnesses))&&!clean(p.relato))result.withoutStory++;
    if(v&&clean(v.fecha_hecho)&&clean(p.fecha_hecho)&&clean(v.fecha_hecho)!==clean(p.fecha_hecho))result.mismatch++;
    result.details.push(identity(p));
  });
  return result;
}
function witnessDetails(doc,v){return witnessState(doc,v).details}
function readWitnesses(v){try{return witnessState(JSON.parse(localStorage.getItem(WITNESS)||'null'),v)}catch(e){return {details:[],total:0,pending:0,withoutStory:0,mismatch:0,error:true}}}
function showWitnesses(state){
  var box=$('witness-status');if(!box)return;
  box.hidden=!active;if(!active){box.textContent='';return}
  if(state.error){box.textContent='No fue posible leer la memoria del acta de testigo. Abre esa acta y comprueba el borrador antes de copiar el escrito.';return}
  var n=state.details.length,parts=['TESTIGOS: '+n+' de '+(state.total||0)+' folios incorporados desde el acta de declaración de testigo.'];
  if(state.pending)parts.push(state.pending+' folio(s) sin nombre, no incorporados.');
  if(state.withoutStory)parts.push(state.withoutStory+' folio(s) con relato pendiente; se incluyen sus datos personales.');
  if(state.mismatch)parts.push('Atención: '+state.mismatch+' folio(s) tienen fecha de ocurrencia distinta. Comprueba que pertenezcan al mismo procedimiento.');
  box.textContent=parts.join(' ');
}
function citation(v,f){
  var people=Array.isArray(v)?v:[v], plural=people.length>1, allFemale=people.length>0&&people.every(function(p){return lower(p&&p.sexo)==='femenino'}), anyKnown=people.some(function(p){var sex=lower(p&&p.sexo);return sex==='masculino'||sex==='femenino'});
  var subject=plural?(allFemale?'Las denunciantes':anyKnown?'Los denunciantes':'Las personas denunciantes'):(allFemale?'La denunciante':anyKnown?'El denunciante':'La persona denunciante');
  var target=({fiscalia:'esa Fiscalía Local',familia:'ese Juzgado de Familia',policia:'ese Juzgado de Policía Local'})[f.recipient]||'el organismo destinatario';
  if(clean(f.courtCity))target+=' de '+clean(f.courtCity);
  return subject+(plural?' quedaron':' quedó')+' a la espera de citación por parte de '+target+'.';
}
function closingAppendix(v,f,s,w){
  return speciesAppendix(s)+'\n\nTESTIGOS: '+(w&&w.length?'\n\n'+w.map(function(person,i){return (i+1)+'. '+person}).join('\n\n'):'No hay.')+'\n\nCITACION: '+citation(v,f);
}
function build(v,f,now,s,w){var to=recipient(f), office=f.module==='oficina', day=datePhrase(f.date,office,now);if(!to||!day||!/^([01]\d|2[0-3]):[0-5]\d$/.test(f.time)||!clean(f.offense)||!clean(v.nombre)||!clean(v.relato))return '';
var intro='Doy cuenta a '+to+' que '+day+', ';var text;
if(office){text=intro+'a las '+f.time+' horas, se presentó en la guardia de esta unidad policial '+identity(v)+', quien manifestó lo siguiente:'}
else if(f.module==='terreno'){if(!clean(f.service)||!clean(f.destination)||!clean(f.leadName)||!clean(f.leadRank))return '';
var lead=officer(f.leadRank,f.leadName), comp=company(f);if(comp===null)return '';
text=intro+'siendo las '+f.time+' horas'+(f.approx?' aproximadamente':'')+', '+(clean(f.origin)?clean(f.origin).replace(/[,;.]$/,'')+', ':'')+'personal de '+clean(f.service)+(clean(f.shift)?' y de servicio '+clean(f.shift):'')+', a cargo de '+lead+comp+(comp?', se trasladaron ':', se trasladó ')+destinationPhrase(f.destination)+', con la finalidad de verificar un procedimiento de '+clean(f.offense)+'.\n\nUna vez en el lugar, '+(comp?'se entrevistaron con '+identity(v):'se entrevistó '+interviewee(v))+', quien manifestó lo siguiente:'}
else return '';
return 'DELITO: '+clean(f.offense)+'\n\n'+text+'\n\n'+quoteRelato(v.relato)+closingAppendix(v,f,s,w)}
function moduleFor(v){var place=lower(v&&v.lugar_diligencia);return place==='guardia'?'oficina':place==='población'||place==='poblacion'?'terreno':''}
function fingerprint(d){if(!d)return null;var v=d.values, keys=['fecha_hecho','hora_hecho','lugar_diligencia','fecha_denuncia','hora_denuncia','direccion_hecho','comuna_hecho','nombre','edad','rut','nacimiento','sexo','nacionalidad','fono','celular','dom_part','dom_com','email','civil','estudios','profesion','relato','grado_funcionario','grado','testigo_grado','testigo_nombre'];var base=[keys.map(function(k){return v[k]==null?'':String(v[k])}),clean(d.institution&&d.institution.comuna)],extra=witnessExtra(v);if(extra.length)base.push(extra);return JSON.stringify(base)}
function read(){try{var raw=localStorage.getItem(KEY), reset=localStorage.getItem(RESET)||'';var d=raw?JSON.parse(raw):null;d=d&&d.type==='declaracion-victima'&&d.values&&clean(d.values.nombre)&&clean(d.values.relato)?d:null;var ws=d?readWitnesses(d.values):{details:[],pending:0,mismatch:0};return {source:fingerprint(d),reset:reset,d:d,species:d?readSpecies(d.values):null,witnesses:ws.details,witnessState:ws}}catch(e){return {source:null,reset:null,d:null,species:null,witnesses:[],witnessState:{details:[],pending:0,mismatch:0}}}}
function readDraft(){try{var raw=localStorage.getItem(DRAFT);return raw?JSON.parse(raw):null}catch(e){return null}}
function discard(){try{localStorage.removeItem(DRAFT)}catch(e){}}
function values(){var out={};fields.forEach(function(k){out[k]=k==='module'?moduleFor(active&&active.values):k==='approx'?$(k).checked:$(k).value});out.companions=extraCompanions.map(function(p){return {rank:p.rank.value,name:p.name.value}});return out}
function addCompanion(p,save){p=p||{};var row=document.createElement('div'),head=document.createElement('div'),title=document.createElement('strong'),remove=document.createElement('button'),grid=document.createElement('div');row.className='companion-card';head.className='companion-head';title.textContent='Acompañante adicional';remove.type='button';remove.className='secondary-button';remove.textContent='Quitar';head.appendChild(title);head.appendChild(remove);grid.className='row';
function make(label,value,rank){var box=document.createElement('label'),input=document.createElement('input');box.textContent=label;input.value=value||'';if(rank)input.setAttribute('list','ranks');box.appendChild(input);grid.appendChild(box);input.addEventListener('input',changed);input.addEventListener('change',changed);return input}
var item={rank:make('Grado',p.rank,true),name:make('Nombre y apellidos',p.name,false),row:row};row.appendChild(head);row.appendChild(grid);$('extra-companions').appendChild(row);extraCompanions.push(item);remove.addEventListener('click',function(){row.parentNode.removeChild(row);extraCompanions=extraCompanions.filter(function(x){return x!==item});changed()});if(save)changed()}
function clearCompanions(){extraCompanions=[];$('extra-companions').textContent=''}
function setCompanions(list){clearCompanions();var first=list[0]||{};set('compRank',first.rank);set('compName',first.name);list.slice(1).forEach(function(p){addCompanion(p,false)})}
function set(k,value){if(k==='approx')$(k).checked=!!value;else $(k).value=value||''}
function terrain(){var yes=!!active&&moduleFor(active.values)==='terreno';$('terrain').hidden=!yes;$('terrain').disabled=!yes}
function showSpecies(){var status=$('species-status');if(!active){status.hidden=true;status.textContent='';return}status.hidden=false;status.textContent=species&&species.status==='linked'?'Acta de reconocimiento de especies activa: se incorporan al final del escrito los antecedentes registrados y, si está activada, la devolución.':species&&species.status==='mismatch'?'No se incorporó el acta de especies: sus antecedentes no coinciden con la declaración activa. Revisa ambos borradores.':'No hay especies, avalúo ni devolución registrados en el borrador activo.'}
function updateEditedSpecies(){
  var next=closingAppendix(active.values,values(),species,witnesses),box=$('output'),old=appliedSpecies;
  if(speciesConflict)return;
  if(old===next)return;
  if(!clean(box.value)){appliedSpecies='';return}
  if(old&&!box.value.endsWith(old)){speciesConflict=true;return}
  box.value=(old?box.value.slice(0,-old.length):box.value)+next;
  appliedSpecies=next;
}
function pending(){return speciesConflict?'Los apartados finales cambiaron y fueron editados manualmente. Pulsa Regenerar para actualizar el escrito antes de copiarlo.':edited?'Hay cambios manuales. Pulsa Regenerar para reemplazarlos con los datos actuales.':$('output').value?'Revisa el escrito antes de copiarlo. Puedes editarlo directamente.':'Completa los campos del procedimiento para generar el escrito automáticamente.'}
function persist(){if(!active)return;var current=read();if(current.source!==signature||current.reset!==epoch||!current.d||JSON.stringify(current.species)!==JSON.stringify(species)||JSON.stringify(current.witnesses)!==JSON.stringify(witnesses)){sync(false);return}
try{localStorage.setItem(DRAFT,JSON.stringify({version:1,source:signature,epoch:epoch,values:values(),output:$('output').value,edited:edited,speciesAppendix:appliedSpecies,speciesConflict:speciesConflict}));$('save-status').textContent='Borrador guardado temporalmente en este dispositivo.'}catch(e){$('save-status').textContent='No se pudo guardar el borrador. Copia el escrito antes de salir.'}}
function sync(force){var s=read();if(!force&&signature===s.source&&epoch===s.reset){showWitnesses(s.witnessState);if(JSON.stringify(species)!==JSON.stringify(s.species)||JSON.stringify(witnesses)!==JSON.stringify(s.witnesses)){species=s.species;witnesses=s.witnesses;showSpecies();if(active){if(edited){updateEditedSpecies();$('copy').disabled=speciesConflict||!clean($('output').value);$('hint').textContent=pending();persist()}else refresh(false,true)}}return !!active}signature=s.source;epoch=s.reset;active=s.d;species=s.species;witnesses=s.witnesses;appliedSpecies='';speciesConflict=false;edited=false;clearCompanions();fields.forEach(function(k){set(k,'')});$('output').value='';$('copy').disabled=true;$('save-status').textContent='';$('form').hidden=!active;$('empty').hidden=!!active;showSpecies();showWitnesses(s.witnessState);
var stored=readDraft();if(stored&&(stored.version!==1||stored.source!==signature||stored.epoch!==epoch||!active)){discard();stored=null}
if(!active){$('source').textContent='No hay una declaración de víctima con nombre y relato guardados en la memoria actual.';return false}
var v=active.values, person={}, inst=active.institution||{};try{if(window.ActasConfig){person=ActasConfig.person()||{};if(!inst.comuna)inst=ActasConfig.institution()||{}}}catch(e){}
set('module',moduleFor(v));set('date',v.fecha_denuncia);set('time',v.hora_denuncia);set('courtCity',inst.comuna||v.comuna_hecho);set('destination',[clean(v.direccion_hecho),clean(v.comuna_hecho)].filter(Boolean).join(', '));set('leadRank',v.grado_funcionario||person.grado);set('leadName',v.grado||person.nombre);
if(moduleFor(v)==='terreno')setCompanions(witnessCompanions(v));
$('source').textContent='Declaración activa: '+clean(v.nombre)+'. Se utilizarán sus antecedentes y su relato íntegro.';
if(stored&&stored.values){fields.forEach(function(k){if(k!=='module'&&Object.prototype.hasOwnProperty.call(stored.values,k))set(k,stored.values[k])});if(moduleFor(v)==='terreno'&&Array.isArray(stored.values.companions)){clearCompanions();stored.values.companions.forEach(function(p){if(p&&typeof p==='object')addCompanion(p,false)})}edited=stored.edited===true;if(edited){$('output').value=typeof stored.output==='string'?stored.output:'';appliedSpecies=typeof stored.speciesAppendix==='string'?stored.speciesAppendix:'';speciesConflict=stored.speciesConflict===true;updateEditedSpecies()}$('save-status').textContent='Borrador temporal recuperado de este dispositivo.'}
terrain();$('output').readOnly=!moduleFor(v);if(!moduleFor(v)){$('hint').textContent='Selecciona Guardia o Población en la declaración de víctima para determinar el módulo.';$('copy').disabled=true;return true}
if(!edited)refresh(false,false);else{$('copy').disabled=speciesConflict||!clean($('output').value);$('hint').textContent=pending()}return true}
function refresh(force,save){if(!active||edited&&!force)return;var result=build(active.values,values(),undefined,species,witnesses);$('output').value=result;$('copy').disabled=!result;edited=false;speciesConflict=false;appliedSpecies=result?closingAppendix(active.values,values(),species,witnesses):'';$('hint').textContent=moduleFor(active.values)?pending():'Selecciona Guardia o Población en la declaración de víctima para determinar el módulo.';if(save!==false)persist()}
function changed(){if(!sync(false))return;terrain();if(edited){$('hint').textContent=pending();persist();return}refresh()}
function regenerate(e){
  if(e)e.preventDefault();
  // Leer nuevamente la memoria local aun cuando el formulario no sea válido todavía.
  if(edited&&!window.confirm('¿Reemplazar los cambios manuales del escrito con las actas vigentes?'))return;
  if(!sync(false))return;
  refresh(true);
  var result=$('output').value;
  $('hint').textContent=result?'Escrito regenerado con los datos actuales de víctima, especies y testigos. Revísalo antes de copiarlo.':moduleFor(active.values)?'Actas verificadas. Completa los datos del procedimiento para generar el escrito.':pending();
  if(!result&&$('form').reportValidity)$('form').reportValidity();
}
function init(){sync(true);if($('regenerate'))$('regenerate').addEventListener('click',regenerate);$('add-companion').addEventListener('click',function(){if(sync(false)&&moduleFor(active.values)==='terreno')addCompanion({},true)});fields.forEach(function(k){if(k==='module')return;$(k).addEventListener('input',changed);$(k).addEventListener('change',changed)});$('form').addEventListener('submit',regenerate);$('output').addEventListener('input',function(){if(!sync(false)||!moduleFor(active.values))return;edited=true;$('copy').disabled=speciesConflict||!clean($('output').value);persist()});$('copy').addEventListener('click',function(){if(!sync(false)||!moduleFor(active.values)||speciesConflict||!clean($('output').value))return;var box=$('output'), message=function(ok){$('hint').textContent=ok?'Escrito copiado.':'Selecciona el texto y cópialo manualmente.'};function fallback(){box.focus();box.select();box.setSelectionRange(0,box.value.length);try{message(document.execCommand('copy'))}catch(e){message(false)}}if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(box.value).then(function(){message(true)},fallback);else fallback()});window.addEventListener('storage',function(e){if(e.key===KEY||e.key===SPECIES||e.key===WITNESS||e.key===RESET||e.key===null)sync(false);else if(e.key===DRAFT)sync(true)});window.addEventListener('pageshow',function(){sync(false)});window.addEventListener('focus',function(){sync(false)});document.addEventListener('visibilitychange',function(){if(!document.hidden)sync(false)})}
if(typeof module==='object'&&module.exports){module.exports={build:build,identity:identity,datePhrase:datePhrase,company:company,witnessCompanions:witnessCompanions,fingerprint:fingerprint,destinationPhrase:destinationPhrase,speciesState:speciesState,speciesAppendix:speciesAppendix,witnessDetails:witnessDetails,witnessState:witnessState,citation:citation,closingAppendix:closingAppendix};return}
if(window.ActasConfig)ActasConfig.ready.then(function(){ActasConfig.renderHeader();init()},init);else init();
if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('./sw.js').catch(function(){});
})();
