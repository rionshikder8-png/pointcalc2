/* ==========================================================================
   PointCalc 2.0 — core utilities
   Global namespace: window.PC  (classic scripts, works from file:// too)
   ========================================================================== */
(function (global) {
  'use strict';

  var PC = global.PC = global.PC || {};
  PC.version = '2.0.0';

  /* ------------------------------- identity ------------------------------- */
  PC.uid = function (prefix) {
    var rnd;
    if (global.crypto && global.crypto.getRandomValues) {
      var a = new Uint32Array(2);
      global.crypto.getRandomValues(a);
      rnd = a[0].toString(36) + a[1].toString(36);
    } else {
      rnd = Math.random().toString(36).slice(2, 10);
    }
    return (prefix || 'id') + '_' + Date.now().toString(36) + rnd.slice(0, 6);
  };

  /* --------------------------------- text --------------------------------- */
  PC.escapeHtml = function (value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };
  var esc = PC.escapeHtml;

  /** Attribute-safe escape (same as html escape; quotes are encoded). */
  PC.escapeAttr = esc;

  /** Strip anything that could become markup, collapse whitespace. */
  PC.cleanText = function (value, max) {
    if (value === null || value === undefined) return '';
    var s = String(value)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (max && s.length > max) s = s.slice(0, max);
    return s;
  };

  PC.slug = function (value) {
    return String(value || '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'item';
  };

  PC.truncate = function (value, len) {
    var s = String(value == null ? '' : value);
    return s.length > len ? s.slice(0, Math.max(0, len - 1)) + '…' : s;
  };

  /* -------------------------------- numbers ------------------------------- */
  PC.clamp = function (n, min, max) {
    n = Number(n);
    if (!isFinite(n)) n = min;
    return Math.min(max, Math.max(min, n));
  };

  PC.toInt = function (value, fallback) {
    var n = parseInt(value, 10);
    return isFinite(n) ? n : (fallback === undefined ? 0 : fallback);
  };

  PC.toNum = function (value, fallback) {
    var n = parseFloat(value);
    return isFinite(n) ? n : (fallback === undefined ? 0 : fallback);
  };

  PC.round = function (n, digits) {
    var p = Math.pow(10, digits || 0);
    return Math.round((Number(n) + Number.EPSILON) * p) / p;
  };

  /* --------------------------------- time --------------------------------- */
  PC.now = function () { return new Date().toISOString(); };

  PC.formatDate = function (iso, lang) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    try {
      return d.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    } catch (e) {
      return d.toISOString().slice(0, 16).replace('T', ' ');
    }
  };

  PC.formatDateShort = function (iso, lang) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    try {
      return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch (e) { return d.toISOString().slice(0, 10); }
  };

  PC.relativeTime = function (iso, lang) {
    var d = new Date(iso).getTime();
    if (!isFinite(d)) return '—';
    var diff = Math.round((d - Date.now()) / 1000);
    var abs = Math.abs(diff);
    var rtf = (typeof Intl !== 'undefined' && Intl.RelativeTimeFormat)
      ? new Intl.RelativeTimeFormat(lang === 'bn' ? 'bn' : 'en', { numeric: 'auto' })
      : null;
    function say(v, unit) {
      if (rtf) { try { return rtf.format(v, unit); } catch (e) { /* fall through */ } }
      return v + ' ' + unit;
    }
    if (abs < 60) return say(diff, 'second');
    if (abs < 3600) return say(Math.round(diff / 60), 'minute');
    if (abs < 86400) return say(Math.round(diff / 3600), 'hour');
    if (abs < 2592000) return say(Math.round(diff / 86400), 'day');
    if (abs < 31536000) return say(Math.round(diff / 2592000), 'month');
    return say(Math.round(diff / 31536000), 'year');
  };

  /* -------------------------------- objects ------------------------------- */
  PC.clone = function (value) {
    if (value === undefined) return undefined;
    if (typeof structuredClone === 'function') {
      try { return structuredClone(value); } catch (e) { /* fall through */ }
    }
    return JSON.parse(JSON.stringify(value));
  };

  PC.deepGet = function (obj, path, fallback) {
    var parts = String(path).split('.');
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined) return fallback;
      cur = cur[parts[i]];
    }
    return cur === undefined ? fallback : cur;
  };

  PC.deepSet = function (obj, path, value) {
    var parts = String(path).split('.');
    var cur = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      var k = parts[i];
      if (typeof cur[k] !== 'object' || cur[k] === null) cur[k] = {};
      cur = cur[k];
    }
    cur[parts[parts.length - 1]] = value;
    return obj;
  };

  /* -------------------------------- timing -------------------------------- */
  PC.debounce = function (fn, wait) {
    var t;
    return function () {
      var ctx = this, args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  };

  PC.throttle = function (fn, wait) {
    var last = 0, timer;
    return function () {
      var ctx = this, args = arguments, now = Date.now();
      var remaining = wait - (now - last);
      if (remaining <= 0) {
        clearTimeout(timer);
        last = now;
        fn.apply(ctx, args);
      } else if (!timer) {
        timer = setTimeout(function () {
          last = Date.now();
          timer = null;
          fn.apply(ctx, args);
        }, remaining);
      }
    };
  };

  PC.nextFrame = function (fn) {
    if (global.requestAnimationFrame) global.requestAnimationFrame(fn);
    else setTimeout(fn, 16);
  };

  /* --------------------------------- math --------------------------------- */
  PC.mean = function (arr) {
    if (!arr.length) return 0;
    var s = 0;
    for (var i = 0; i < arr.length; i++) s += arr[i];
    return s / arr.length;
  };

  PC.stdDev = function (arr) {
    if (arr.length < 2) return 0;
    var m = PC.mean(arr), s = 0;
    for (var i = 0; i < arr.length; i++) s += Math.pow(arr[i] - m, 2);
    return Math.sqrt(s / arr.length);
  };

  PC.median = function (arr) {
    if (!arr.length) return 0;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var mid = Math.floor(a.length / 2);
    return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
  };

  /* ------------------------ string similarity (teams) --------------------- */
  /** Normalise a team name for comparison: lowercase, strip punctuation/space. */
  PC.normalizeName = function (name) {
    var tokens = String(name || '')
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean);
    // drop a trailing generic suffix ("NIGHTFALL FF" -> "nightfall") but never
    // shorten the only token, so "WOLFF" stays "wolff".
    while (tokens.length > 1 && /^(esports|esport|gaming|official|team|ff)$/.test(tokens[tokens.length - 1])) {
      tokens.pop();
    }
    return tokens.join('');
  };

  PC.levenshtein = function (a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    var prev = new Array(b.length + 1);
    var cur = new Array(b.length + 1);
    var i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur[0] = i;
      for (j = 1; j <= b.length; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
      }
      var tmp = prev; prev = cur; cur = tmp;
    }
    return prev[b.length];
  };

  /** Similarity in 0..1 blending edit distance and token overlap. */
  PC.similarity = function (a, b) {
    var na = PC.normalizeName(a), nb = PC.normalizeName(b);
    if (!na || !nb) return 0;
    if (na === nb) return 1;
    var dist = PC.levenshtein(na, nb);
    var editSim = 1 - dist / Math.max(na.length, nb.length);
    var ta = na.match(/.{1,3}/g) || [], tb = nb.match(/.{1,3}/g) || [];
    var setB = {}, hits = 0;
    tb.forEach(function (t) { setB[t] = true; });
    ta.forEach(function (t) { if (setB[t]) hits++; });
    var tokenSim = (2 * hits) / (ta.length + tb.length || 1);
    var containment = (na.indexOf(nb) >= 0 || nb.indexOf(na) >= 0) ? 0.92 : 0;
    return PC.clamp(Math.max(editSim * 0.72 + tokenSim * 0.28, containment), 0, 1);
  };

  /* -------------------------------- storage ------------------------------- */
  PC.storage = {
    get: function (key, fallback) {
      try {
        var raw = global.localStorage.getItem(key);
        if (raw === null) return fallback;
        return JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try {
        global.localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (e) {
        console.warn('[PointCalc] localStorage write failed', e);
        return false;
      }
    },
    remove: function (key) {
      try { global.localStorage.removeItem(key); } catch (e) { /* ignore */ }
    }
  };

  /* -------------------------------- files --------------------------------- */
  PC.download = function (blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1200);
  };

  PC.downloadText = function (text, filename, mime) {
    PC.download(new Blob([text], { type: mime || 'text/plain;charset=utf-8' }), filename);
  };

  PC.bytes = function (n) {
    if (!isFinite(n) || n <= 0) return '0 KB';
    var units = ['B', 'KB', 'MB', 'GB'];
    var i = Math.floor(Math.log(n) / Math.log(1024));
    i = Math.min(i, units.length - 1);
    return (n / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + ' ' + units[i];
  };

  var ALLOWED_IMAGE = /^image\/(png|jpeg|jpg|webp|svg\+xml)$/i;

  /**
   * Validate + normalise an uploaded image file.
   * Returns { ok, dataUrl, width, height, bytes, error }
   * Rules: real image MIME only, <= maxBytes, dimensions checked after decode,
   * raster images downscaled to maxDim to keep IndexedDB payloads sane.
   */
  PC.readImageFile = function (file, opts) {
    opts = opts || {};
    var maxBytes = opts.maxBytes || 6 * 1024 * 1024;
    var maxDim = opts.maxDim || 1400;
    return new Promise(function (resolve) {
      if (!file) return resolve({ ok: false, error: 'no-file' });
      if (!file.type || !ALLOWED_IMAGE.test(file.type)) return resolve({ ok: false, error: 'type' });
      if (file.size > maxBytes) return resolve({ ok: false, error: 'size', limit: maxBytes });
      var reader = new FileReader();
      reader.onerror = function () { resolve({ ok: false, error: 'read' }); };
      reader.onload = function () {
        var dataUrl = String(reader.result || '');
        if (!/^data:image\//.test(dataUrl)) return resolve({ ok: false, error: 'type' });
        if (/^data:image\/svg\+xml/.test(dataUrl)) {
          // SVG: keep as-is (vector), report nominal size
          var img = new Image();
          img.onload = function () {
            resolve({ ok: true, dataUrl: dataUrl, width: img.naturalWidth || 0, height: img.naturalHeight || 0, bytes: file.size, vector: true });
          };
          img.onerror = function () { resolve({ ok: false, error: 'decode' }); };
          img.src = dataUrl;
          return;
        }
        var image = new Image();
        image.onerror = function () { resolve({ ok: false, error: 'decode' }); };
        image.onload = function () {
          var w = image.naturalWidth, h = image.naturalHeight;
          if (w < 8 || h < 8) return resolve({ ok: false, error: 'tiny' });
          if (w > 8000 || h > 8000) return resolve({ ok: false, error: 'huge' });
          if (w <= maxDim && h <= maxDim) {
            return resolve({ ok: true, dataUrl: dataUrl, width: w, height: h, bytes: file.size });
          }
          var scale = Math.min(maxDim / w, maxDim / h);
          var cw = Math.round(w * scale), ch = Math.round(h * scale);
          var canvas = document.createElement('canvas');
          canvas.width = cw; canvas.height = ch;
          var ctx = canvas.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(image, 0, 0, cw, ch);
          var mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          var out;
          try { out = canvas.toDataURL(mime, 0.92); } catch (e) { out = dataUrl; }
          resolve({ ok: true, dataUrl: out, width: cw, height: ch, bytes: Math.round(out.length * 0.75) });
        };
        image.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  };

  PC.loadImage = function (src) {
    return new Promise(function (resolve, reject) {
      if (!src) return reject(new Error('empty-src'));
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('image-load-failed')); };
      if (!/^data:|^blob:|^https?:/.test(src)) return reject(new Error('unsupported-src'));
      img.src = src;
    });
  };

  /* --------------------------------- misc --------------------------------- */
  PC.teamInitials = function (name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  PC.csvCell = function (value) {
    var s = value === null || value === undefined ? '' : String(value);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  };

  PC.csv = function (rows) {
    return rows.map(function (row) { return row.map(PC.csvCell).join(','); }).join('\r\n');
  };

  /** Safe JSON parse that never throws. */
  PC.safeParse = function (text, fallback) {
    try {
      var v = JSON.parse(text);
      return v === undefined ? fallback : v;
    } catch (e) { return fallback; }
  };

  /** Recursively strip prototype-polluting keys from untrusted JSON. */
  PC.sanitizeObject = function (value, depth) {
    depth = depth || 0;
    if (depth > 24) return null;
    if (Array.isArray(value)) return value.slice(0, 5000).map(function (v) { return PC.sanitizeObject(v, depth + 1); });
    if (value && typeof value === 'object') {
      var out = {};
      Object.keys(value).forEach(function (k) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
        out[k] = PC.sanitizeObject(value[k], depth + 1);
      });
      return out;
    }
    if (typeof value === 'string') return value.slice(0, 200000);
    return value;
  };

  PC.copyText = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return false; });
    }
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Promise.resolve(ok);
    } catch (e) { return Promise.resolve(false); }
  };

  PC.detectLang = function () {
    var saved = PC.storage.get('pc2.lang', null);
    if (saved === 'en' || saved === 'bn') return saved;
    var nav = (navigator.language || 'en').toLowerCase();
    return nav.indexOf('bn') === 0 ? 'bn' : 'en';
  };

  PC.prefersReducedMotion = function () {
    return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  };

  PC.sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  PC.escapeRegExp = function (s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };

})(typeof window !== 'undefined' ? window : globalThis);
