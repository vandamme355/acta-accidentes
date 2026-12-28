/* Actas Digitales V59 — compatibilidad local de PDF y de impresión iOS. */
(function () {
  'use strict';
  var KEY = 'actas.pdf.renderMode.v59';
  var SAMPLE = 'Derechos ÁÉÍÓÚ Ñ gyp 123';
  var SIZING = '-webkit-text-size-adjust:100%!important;text-size-adjust:100%!important;';
  function getMode() {
    try {
      var value = localStorage.getItem(KEY);
      return value === 'normal' || value === 'compatible' ? value : 'auto';
    } catch (_) { return 'auto'; }
  }
  function setMode(value) {
    if (['auto', 'normal', 'compatible'].indexOf(value) === -1) return false;
    try { localStorage.setItem(KEY, value); return true; } catch (_) { return false; }
  }
  function isIOS() {
    return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function fontMetricsAvailable(doc) {
    var ctx = doc.createElement('canvas').getContext('2d');
    if (!ctx) return false;
    ctx.font = '12px Arial';
    var m = ctx.measureText(SAMPLE);
    return Number.isFinite(m.fontBoundingBoxAscent) &&
      Number.isFinite(m.fontBoundingBoxDescent) &&
      m.fontBoundingBoxAscent + m.fontBoundingBoxDescent > 0;
  }
  function probe(doc) {
    if (!doc.body) return false;
    var span = doc.createElement('span');
    span.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;white-space:nowrap;font:12px Arial;line-height:16px;';
    span.textContent = SAMPLE;
    doc.body.appendChild(span);
    try {
      var range = doc.createRange(), tops = [];
      for (var i=0;i<SAMPLE.length;i++) {
        if (/\s/.test(SAMPLE[i])) continue;
        range.setStart(span.firstChild,i);
        range.setEnd(span.firstChild,i+1);
        var r = range.getBoundingClientRect();
        if (r.width && r.height) tops.push(r.top);
      }
      return tops.length > 1 && Math.max.apply(null,tops)-Math.min.apply(null,tops) > 0.6;
    } finally { span.remove(); }
  }
  function shouldUse(doc) {
    var mode = getMode();
    if (mode !== 'auto') return mode === 'compatible';
    if (!isIOS()) return false;
    // Known affected compact iPhone family (SE/6/7/8); screen is a heuristic, not model ID.
    var w = Math.min(screen.width,screen.height), h = Math.max(screen.width,screen.height);
    if (/iPhone|iPod/i.test(navigator.userAgent) && w === 375 && h === 667) return true;
    try { return !fontMetricsAvailable(doc) || probe(doc); } catch (_) { return false; }
  }
  function applyFrame(doc) {
    var active = shouldUse(doc);
    if (active) {
      var style = doc.createElement('style');
      style.textContent = 'html,body,body *{' + SIZING + '}';
      doc.head.appendChild(style);
    }
    return active;
  }
  function median(values) {
    var sorted = values.slice().sort(function(a,b){return a-b;});
    return sorted[Math.floor(sorted.length/2)];
  }
  // Use Range only for placement; group full runs and share one reference line.
  // Preserve hard/soft wrapping and justified gaps; never depend on glyph-specific ascent.
  function collect(doc, node, style, nodes, lines) {
    var source = node.textContent, range = doc.createRange();
    var size = parseFloat(style.fontSize) || 12, line = null;
    function flush() {
      if (!line) return;
      var top = median(line.tops), height = median(line.heights);
      lines.push([Math.min.apply(null,line.tops),Math.max.apply(null,line.bottoms)]);
      line.runs.forEach(function(run){
        nodes.push({kind:'text',text:run.text,x:run.x,end:run.end,y:top,h:height,s:style});
      });
      line = null;
    }
    for (var i=0;i<source.length;) {
      var cp = source.codePointAt(i), len = cp > 65535 ? 2 : 1, ch = source.slice(i,i+len);
      range.setStart(node,i); range.setEnd(node,i+len); i += len;
      var q = range.getBoundingClientRect();
      if (!q.width || !q.height) {
        if (/^[\r\n]$/.test(ch) && /pre|break-spaces/.test(style.whiteSpace || '')) flush();
        continue;
      }
      var mid = (q.top+q.bottom)/2;
      if (line && (Math.abs(mid-line.center)>Math.max(2,size*.75) ||
        q.left < line.lastLeft - Math.max(1,size*.15))) flush();
      if (!line) line = {center:mid,tops:[],bottoms:[],heights:[],runs:[],lastLeft:q.left};
      line.tops.push(q.top); line.bottoms.push(q.bottom); line.heights.push(q.height); line.lastLeft=q.left;
      // Update from the line's first real characters, not each individual glyph.
      if (line.tops.length <= 4) line.center = median(line.tops.map(function(t,j){return t+line.heights[j]/2;}));
      var run = line.runs[line.runs.length-1];
      if (run && Math.abs(q.left-run.end)<2) { run.text+=ch; run.end=q.right; }
      else line.runs.push({text:ch,x:q.left,end:q.right});
    }
    flush();
  }
  function baseline(ctx,n) {
    // Constant sample for EVERY run of this font, including single capitals.
    var m=ctx.measureText(SAMPLE), size=parseFloat(n.s.fontSize)||12;
    var a=m.fontBoundingBoxAscent, b=m.fontBoundingBoxDescent;
    if (!Number.isFinite(a)||!Number.isFinite(b)||a+b<=0) {
      // Unlike actualBoundingBox of the run, this sample is stable across glyphs.
      a=m.actualBoundingBoxAscent; b=m.actualBoundingBoxDescent;
    }
    if (!Number.isFinite(a)||!Number.isFinite(b)||a+b<=0) {a=size*.8;b=size*.2;}
    return n.y+(n.h-a-b)/2+a;
  }
  // Native print remains native; only suppress iOS automatic font resizing in print.
  window.addEventListener('beforeprint',function(){
    var active=shouldUse(document);
    var style=document.getElementById('actas-pdf-print-compat');
    if (!style && active) {
      style=document.createElement('style');style.id='actas-pdf-print-compat';
      style.textContent='@media print{html,body,body *{'+SIZING+'}}';
      document.head.appendChild(style);
    }
    if (style && !active) style.remove();
  });
  window.addEventListener('afterprint',function(){
    var style=document.getElementById('actas-pdf-print-compat');
    if (style) style.remove();
  });
  window.ActasPDFCompat={getMode:getMode,setMode:setMode,shouldUse:shouldUse,applyFrame:applyFrame,collect:collect,baseline:baseline};
})();
