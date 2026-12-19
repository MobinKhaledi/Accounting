/* لایه ذخیره‌سازی پایدار — IndexedDB
   هر عملیات نوشتن در یک تراکنش اتمیک انجام می‌شود (قطع برق/بستن مرورگر وسط کار، داده نیمه‌کاره نمی‌گذارد). */
window.OB = window.OB || {};
(function (OB) {
  const NAME = 'order-accounting', VER = 1;
  const STORES = { customers: 'id', orders: 'id', kv: 'key', snapshots: 'id' };
  let db = null, pending = 0;
  const listeners = [];
  const DB = {
    status: 'idle', lastSaved: 0, lastError: '',
    onStatus(fn) { listeners.push(fn); },
    _set(s, err) { DB.status = s; DB.lastError = err || ''; listeners.forEach((f) => f(s)); },
    hasPending: () => pending > 0,

    open() {
      return new Promise((res, rej) => {
        if (!window.indexedDB) return rej(new Error('این مرورگر IndexedDB را پشتیبانی نمی‌کند.'));
        const r = indexedDB.open(NAME, VER);
        r.onupgradeneeded = () => {
          const d = r.result;
          for (const [s, k] of Object.entries(STORES)) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: k });
        };
        r.onsuccess = () => {
          db = r.result;
          db.onversionchange = () => { db.close(); };
          res(db);
        };
        r.onerror = () => rej(r.error || new Error('خطا در باز کردن پایگاه داده'));
        r.onblocked = () => rej(new Error('پایگاه داده توسط تب دیگری قفل شده است.'));
      });
    },
    getAll(store) {
      return new Promise((res, rej) => {
        const q = db.transaction(store).objectStore(store).getAll();
        q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
      });
    },
    get(store, key) {
      return new Promise((res, rej) => {
        const q = db.transaction(store).objectStore(store).get(key);
        q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
      });
    },
    async kvGet(key, def) { const r = await DB.get('kv', key); return r ? r.value : def; },

    /** ops: { put:{store:[...]}, del:{store:[ids]}, clear:[stores] } — همگی در یک تراکنش */
    tx(ops, opt = {}) {
      const stores = new Set([...(ops.clear || []), ...Object.keys(ops.put || {}), ...Object.keys(ops.del || {})]);
      if (!opt.silentMeta) stores.add('kv');
      pending++; DB._set('saving');
      return new Promise((resolve, reject) => {
        let t;
        try { t = db.transaction([...stores], 'readwrite'); } catch (e) { pending--; DB._set('error', e.message); return reject(e); }
        const now = Date.now();
        for (const s of ops.clear || []) t.objectStore(s).clear();
        for (const [s, arr] of Object.entries(ops.put || {})) { const os = t.objectStore(s); for (const o of arr) os.put(o); }
        for (const [s, arr] of Object.entries(ops.del || {})) { const os = t.objectStore(s); for (const id of arr) os.delete(id); }
        if (!opt.silentMeta) t.objectStore('kv').put({ key: 'lastSaved', value: now });

        let settled = false;
        const fail = () => {
          if (settled) return;
          settled = true;
          pending = Math.max(0, pending - 1);
          const err = t.error || new Error('خطا در ذخیره‌سازی');
          DB._set('error', err.message || 'خطا در ذخیره‌سازی');
          reject(err);
        };
        t.oncomplete = () => {
          if (settled) return;
          settled = true;
          pending = Math.max(0, pending - 1);
          DB.lastSaved = now;
          DB._set(pending ? 'saving' : 'saved');
          resolve();
        };
        t.onerror = fail;
        t.onabort = fail;
      });
    },
    async requestPersistence() {
      try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) { /* ignore */ }
      return false;
    },
  };
  OB.DB = DB;
})(window.OB);
