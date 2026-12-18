
(function(){
  var META = window.__ZAI_META, CSS = window.__ZAI_PAGE_CSS, map = window.__zaiMap;
  var pageStyle = document.getElementById('zai-page-css');
  var setRouteRef = null;
  function applyPage(r){
    pageStyle.textContent = map(CSS[r.page] || '');
    document.title = META[r.page].title;
    window.__route = r;
  }
  function go(r, push){
    var url = location.pathname + (r.hash ? '#' + r.hash : '');
    if (push) history.pushState(r, '', url); else history.replaceState(r, '', url);
    applyPage(r);
    if (setRouteRef) setRouteRef(r);
    if (!r.hash) window.scrollTo(0, 0);
  }
  window.__zaiGo = go;
  document.addEventListener('click', function(e){
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var m = /^([A-Za-z]+)\.html(\?[^#]*)?(?:#(.*))?$/.exec(a.getAttribute('href'));
    if (!m || !META[m[1]]) return;
    e.preventDefault();
    var r = { page: m[1], search: m[2] || '', hash: m[3] || '', n: Date.now() };
    var same = window.__route && window.__route.page === r.page && window.__route.search === r.search;
    if (same && r.hash) { history.pushState(r, '', location.pathname + '#' + r.hash); window.__route = r; window.dispatchEvent(new HashChangeEvent('hashchange')); var el = document.getElementById(r.hash); if (el && r.page !== 'Shop' && r.page !== 'Events') el.scrollIntoView({behavior:'smooth'}); return; }
    go(r, true);
  }, true);
  window.addEventListener('popstate', function(e){ if (e.state && e.state.page) go(e.state, false); });
  var safeState = function(){ try { return history.state; } catch (e) { return null; } };
  function App(){
    var s = React.useState(window.__route), r = s[0];
    setRouteRef = s[1];
    var P = window[META[r.page].comp];
    return React.createElement(P, { key: r.page + r.search + (r.n || '') });
  }
  var st = safeState(); var init = (st && st.page && META[st.page]) ? st : { page: 'Home', search: '', hash: '' };
  go(init, false);
  ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(App));
})();
