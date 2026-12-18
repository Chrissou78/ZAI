
(function(){
  // 0. Some viewers (e.g. sandboxed previews) forbid history URL changes: never let that stop the page
  ['pushState','replaceState'].forEach(function(fn){
    var orig = history[fn];
    history[fn] = function(state, title, url){
      try { return orig.call(history, state, title, url); }
      catch (e) { try { return orig.call(history, state, title); } catch (e2) {} }
    };
  });
  // 1. Embedded assets -> blob URLs
  var A = JSON.parse(document.getElementById('zai-assets').textContent), U = {};
  Object.keys(A).forEach(function(k){
    var d = A[k], i = d.indexOf(','), mime = d.slice(5, d.indexOf(';')), bin = atob(d.slice(i+1)), n = bin.length, u = new Uint8Array(n);
    for (var j=0;j<n;j++) u[j]=bin.charCodeAt(j);
    U[k] = URL.createObjectURL(new Blob([u], {type: mime}));
  });
  var RX = /(?:\.\.\/)?assets\/[A-Za-z0-9_\-\/.]+\.(?:jpe?g|png|svg|mp4|webp)/g;
  var map = function(s){ return typeof s === 'string' && s.indexOf('assets/') > -1 ? s.replace(RX, function(m){ var k = m.replace(/^\.\.\//,''); return U[k] || m; }) : s; };
  window.__zaiAsset = map;
  // 2. Route every asset path React renders (src, poster, inline styles) to its embedded copy
  var ce = React.createElement;
  React.createElement = function(type, props){
    if (props) {
      var p = null;
      ['src','poster'].forEach(function(a){ if (typeof props[a]==='string' && props[a].indexOf('assets/')>-1){ p = p || Object.assign({}, props); p[a] = map(props[a]); } });
      if (props.style && typeof props.style==='object') {
        var st = null;
        for (var key in props.style) { var v = props.style[key]; if (typeof v==='string' && v.indexOf('assets/')>-1){ st = st || Object.assign({}, props.style); st[key] = map(v); } }
        if (st){ p = p || Object.assign({}, props); p.style = st; }
      }
      if (p) { arguments[1] = p; }
    }
    return ce.apply(React, arguments);
  };
  // 3. Styles
  var css = JSON.parse(document.getElementById('zai-css').textContent);
  document.getElementById('zai-base-css').textContent = map(css.__base);
  var pageStyle = document.getElementById('zai-page-css');
  var META = JSON.parse(document.getElementById('zai-pages').textContent);
  window.__ZAI_PAGE_CSS = css;
  window.__ZAI_META = META;
  window.__zaiMap = map;
})();
