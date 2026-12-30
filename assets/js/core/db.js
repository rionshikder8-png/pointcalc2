/* ==========================================================================
   PointCalc 2.0 — local persistence (IndexedDB with localStorage fallback)
   Projects (including embedded image data URLs) live in IndexedDB.
   Small preferences live in localStorage.
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;

  var DB_NAME = 'pointcalc2';
  var DB_VERSION = 1;
  var STORE_PROJECTS = 'projects';
  var STORE_KV = 'kv';

  var dbPromise = null;
  var mode = 'idb'; // 'idb' | 'ls'

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      if (!global.indexedDB) { mode = 'ls'; return resolve(null); }
      var req;
      try { req = global.indexedDB.open(DB_NAME, DB_VERSION); }
      catch (e) { mode = 'ls'; return resolve(null); }
      req.onupgradeneeded = function (event) {
        var db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
          db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV, { keyPath: 'key' });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () {
        console.warn('[PointCalc] IndexedDB unavailable, using localStorage', req.error);
        mode = 'ls';
        resolve(null);
      };
      req.onblocked = function () { mode = 'ls'; resolve(null); };
    });
    return dbPromise;
  }

  function tx(db, store, mode2, fn) {
    return new Promise(function (resolve, reject) {
      var transaction = db.transaction(store, mode2);
      var objectStore = transaction.objectStore(store);
      var request = fn(objectStore);
      transaction.oncomplete = function () { resolve(request ? request.result : undefined); };
      transaction.onerror = function () { reject(transaction.error || new Error('tx-error')); };
      transaction.onabort = function () { reject(transaction.error || new Error('tx-abort')); };
    });
  }

  /* ------------------------------ localStorage ---------------------------- */
  var LS_PREFIX = 'pc2.project.';
  var ls = {
    put: function (project) {
      try {
        global.localStorage.setItem(LS_PREFIX + project.id, JSON.stringify(project));
        return true;
      } catch (e) {
        console.error('[PointCalc] localStorage project write failed (quota?)', e);
        return false;
      }
    },
    get: function (id) {
      var raw = global.localStorage.getItem(LS_PREFIX + id);
      return raw ? PC.safeParse(raw, null) : null;
    },
    all: function () {
      var out = [];
      for (var i = 0; i < global.localStorage.length; i++) {
        var key = global.localStorage.key(i);
        if (key && key.indexOf(LS_PREFIX) === 0) {
          var p = PC.safeParse(global.localStorage.getItem(key), null);
          if (p && p.id) out.push(p);
        }
      }
      return out;
    },
    remove: function (id) { global.localStorage.removeItem(LS_PREFIX + id); }
  };

  PC.db = {
    get mode() { return mode; },

    init: function () {
      return openDb().then(function (db) {
        return { mode: db ? 'idb' : 'ls' };
      });
    },

    saveProject: function (project) {
      return openDb().then(function (db) {
        if (!db) {
          var ok = ls.put(project);
          if (!ok) throw new Error('quota');
          return { mode: 'ls' };
        }
        return tx(db, STORE_PROJECTS, 'readwrite', function (store) { return store.put(project); })
          .then(function () { return { mode: 'idb' }; })
          .catch(function (err) {
            console.error('[PointCalc] project save failed', err);
            if (err && (err.name === 'QuotaExceededError' || /quota/i.test(String(err.message)))) {
              throw new Error('quota');
            }
            throw err;
          });
      });
    },

    loadProject: function (id) {
      return openDb().then(function (db) {
        if (!db) return ls.get(id);
        return tx(db, STORE_PROJECTS, 'readonly', function (store) { return store.get(id); });
      });
    },

    listProjects: function () {
      return openDb().then(function (db) {
        var p = db
          ? tx(db, STORE_PROJECTS, 'readonly', function (store) { return store.getAll(); })
          : Promise.resolve(ls.all());
        return p.then(function (items) {
          return (items || []).filter(Boolean).map(function (project) {
            return {
              id: project.id,
              name: project.name,
              title: project.title,
              updatedAt: project.updatedAt,
              createdAt: project.createdAt,
              teamCount: (project.teams || []).length,
              matchCount: (project.matches || []).length,
              orgName: (project.org && project.org.name) || '',
              logo: (project.org && project.org.logo) || ''
            };
          }).sort(function (a, b) {
            return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
          });
        });
      });
    },

    deleteProject: function (id) {
      return openDb().then(function (db) {
        if (!db) { ls.remove(id); return true; }
        return tx(db, STORE_PROJECTS, 'readwrite', function (store) { return store.delete(id); }).then(function () { return true; });
      });
    },

    setKV: function (key, value) {
      return openDb().then(function (db) {
        if (!db) { PC.storage.set('pc2.kv.' + key, value); return true; }
        return tx(db, STORE_KV, 'readwrite', function (store) { return store.put({ key: key, value: value }); }).then(function () { return true; });
      });
    },

    getKV: function (key, fallback) {
      return openDb().then(function (db) {
        if (!db) return PC.storage.get('pc2.kv.' + key, fallback);
        return tx(db, STORE_KV, 'readonly', function (store) { return store.get(key); }).then(function (row) {
          return row && row.value !== undefined ? row.value : fallback;
        });
      });
    },

    /** Wipe every locally stored project (used by Settings → local data). */
    clearAll: function () {
      return openDb().then(function (db) {
        if (!db) {
          ls.all().forEach(function (p) { ls.remove(p.id); });
          return true;
        }
        return tx(db, STORE_PROJECTS, 'readwrite', function (store) { return store.clear(); })
          .then(function () { return tx(db, STORE_KV, 'readwrite', function (store) { return store.clear(); }); })
          .then(function () { return true; });
      });
    },

    estimate: function () {
      if (navigator.storage && navigator.storage.estimate) {
        return navigator.storage.estimate().then(function (e) {
          return { usage: e.usage || 0, quota: e.quota || 0 };
        }).catch(function () { return { usage: 0, quota: 0 }; });
      }
      return Promise.resolve({ usage: 0, quota: 0 });
    }
  };

})(typeof window !== 'undefined' ? window : globalThis);
