/* ==========================================================================
   PointCalc 2.0 — AI provider client (server-side proxy only)
   The browser never holds an API key. If no provider is configured the
   client reports it honestly and the UI keeps the local analysis engine.
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;

  var cache = { at: 0, value: null };
  var CACHE_MS = 20000;

  function endpoint() {
    var configured = (PC.store && PC.store.prefs && PC.store.prefs.aiEndpoint) || 'server/api/ai.php';
    if (/^https?:/i.test(configured)) return configured;
    try {
      return new URL(configured, global.location.href).toString();
    } catch (e) {
      return configured;
    }
  }

  function request(path, options) {
    var url = endpoint();
    var sep = url.indexOf('?') >= 0 ? '&' : '?';
    var full = path ? url + sep + path : url;
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, options && options.timeout || 25000) : null;
    return fetch(full, {
      method: options && options.method || 'GET',
      headers: options && options.body ? { 'Content-Type': 'application/json' } : undefined,
      body: options && options.body ? JSON.stringify(options.body) : undefined,
      signal: controller ? controller.signal : undefined,
      credentials: 'same-origin',
      cache: 'no-store'
    }).then(function (response) {
      if (timer) clearTimeout(timer);
      return response.text().then(function (text) {
        var data = PC.safeParse(text, null);
        if (!response.ok) {
          return { ok: false, error: (data && (data.error || data.message)) || ('HTTP ' + response.status), status: response.status };
        }
        if (data === null) return { ok: false, error: 'invalid-json' };
        return data;
      });
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      return { ok: false, error: /abort/i.test(String(err && err.name)) ? 'timeout' : 'unreachable' };
    });
  }

  /** Ask the server whether a provider is configured. Cached briefly. */
  function status(force) {
    if (!force && cache.value && Date.now() - cache.at < CACHE_MS) return Promise.resolve(cache.value);
    if (global.location.protocol === 'file:') {
      var offline = { configured: false, vision: false, reason: 'no-server', localOnly: true };
      cache = { at: Date.now(), value: offline };
      return Promise.resolve(offline);
    }
    return request('action=status').then(function (res) {
      var value;
      if (res && res.ok && res.configured) {
        value = {
          configured: true,
          vision: !!res.vision,
          model: res.model || '',
          provider: res.provider || '',
          reason: ''
        };
      } else {
        value = {
          configured: false,
          vision: false,
          reason: (res && res.error) || 'not-configured',
          localOnly: true
        };
      }
      cache = { at: Date.now(), value: value };
      return value;
    });
  }

  function chat(messages, system) {
    return request('', {
      method: 'POST',
      body: { action: 'chat', messages: messages, system: system || '' },
      timeout: 45000
    }).then(function (res) {
      if (!res || res.ok === false) return { ok: false, error: (res && res.error) || 'provider-error' };
      var text = res.text || (res.choices && res.choices[0] && res.choices[0].message && res.choices[0].message.content) || '';
      if (!text) return { ok: false, error: 'empty-response' };
      return { ok: true, text: String(text).slice(0, 20000) };
    });
  }

  function vision(imageDataUrl, prompt) {
    return request('', {
      method: 'POST',
      body: { action: 'vision', image: imageDataUrl, prompt: prompt || '' },
      timeout: 60000
    }).then(function (res) {
      if (!res || res.ok === false) return { ok: false, error: (res && res.error) || 'provider-error' };
      var text = res.text || '';
      if (res.rows && Array.isArray(res.rows)) return { ok: true, rows: res.rows };
      var parsed = PC.safeParse(text, null);
      if (!parsed) {
        var match = String(text).match(/\[[\s\S]*\]/);
        if (match) parsed = PC.safeParse(match[0], null);
      }
      if (!parsed || !Array.isArray(parsed)) return { ok: false, error: 'unparsable' };
      return { ok: true, rows: parsed };
    });
  }

  function test() {
    return status(true).then(function (st) {
      if (!st.configured) return { ok: false, status: st };
      return chat([{ role: 'user', content: 'Reply with the single word: ready' }], 'You are a connectivity test.')
        .then(function (res) {
          return { ok: !!res.ok, status: st, sample: res.text || '', error: res.error };
        });
    });
  }

  PC.aiClient = {
    status: status,
    chat: chat,
    vision: vision,
    test: test,
    endpoint: endpoint,
    reset: function () { cache = { at: 0, value: null }; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
