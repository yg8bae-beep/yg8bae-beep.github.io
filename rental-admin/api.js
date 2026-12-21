/* ============================================================
   통합DB API 클라이언트 (Google Apps Script 웹앱)
   - POST text/plain JSON (CORS preflight 없음)
   - 실패 시 JSONP(GET + script 태그) 자동 우회
   ============================================================ */
(function (root) {
  'use strict';
  var API_URL = (root.MM_CONFIG && root.MM_CONFIG.API_URL) || '';
  var jsonpSeq = 0;

  function jsonpCall(params) {
    return new Promise(function (resolve, reject) {
      var cb = '__mm_cb_' + (++jsonpSeq) + '_' + Date.now();
      var q = ['action=' + encodeURIComponent(params.action)];
      Object.keys(params).forEach(function (k) {
        if (k === 'action' || params[k] === undefined) return;
        q.push(encodeURIComponent(k) + '=' + encodeURIComponent(typeof params[k] === 'object' ? JSON.stringify(params[k]) : String(params[k])));
      });
      var s = document.createElement('script');
      var timer = setTimeout(function () { cleanup(); reject(new Error('timeout')); }, 30000);
      function cleanup() { clearTimeout(timer); delete root[cb]; if (s.parentNode) s.parentNode.removeChild(s); }
      root[cb] = function (res) { cleanup(); resolve(res); };
      s.onerror = function () { cleanup(); reject(new Error('network')); };
      s.src = API_URL + '?' + q.join('&') + '&callback=' + cb;
      document.body.appendChild(s);
    });
  }

  function postCall(params) {
    return new Promise(function (resolve, reject) {
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 28000);
      fetch(API_URL, {
        method: 'POST', redirect: 'follow', signal: ctrl.signal,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(params)
      }).then(function (r) { return r.text(); }).then(function (t) {
        clearTimeout(timer);
        try { resolve(JSON.parse(t)); } catch (e) { reject(new Error('bad response: ' + t.slice(0, 120))); }
      }).catch(function (e) { clearTimeout(timer); reject(e); });
    });
  }

  function call(action, params) {
    params = params || {};
    params.action = action;
    if (!API_URL) return Promise.reject(new Error('API_URL 미설정'));
    return postCall(params).catch(function (err) {
      // CORS/네트워크 오류로 POST 응답을 읽지 못하면 JSONP로 한 번 더 시도
      if (String(err && err.message).indexOf('bad response') === 0) throw err;
      return jsonpCall(params);
    });
  }

  root.MMApi = { call: call, API_URL: API_URL };
})(window);
