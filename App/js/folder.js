/* ذخیره در پوشهٔ دلخواه روی دیسک (File System Access API — Chrome/Edge)
   <پوشه>/Save/data.json            ← ذخیرهٔ خودکار (آخرین وضعیت)
   <پوشه>/Save/manual-*.json        ← ذخیره‌های دستی
   <پوشه>/Backup/*.json             ← پشتیبان‌های اضطراری خودکار
   <پوشه>/settings.json             ← تنظیمات و شخصی‌سازی‌ها (فونت‌ها، لوگو، اطلاعات مجموعه …) */
window.OB = window.OB || {};
(function (OB) {
  const { DB, state } = OB;
  const p2 = (n) => String(n).padStart(2, '0');
  const ts = () => { const d = new Date(); return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`; };
  const subs = [];
  const F = {
    supported: typeof window.showDirectoryPicker === 'function',
    handle: null, status: 'none', lastWrite: 0, lastError: '', _t: null,
    onChange(fn) { subs.push(fn); },
    _set(s, err) { F.status = s; F.lastError = err || ''; subs.forEach((f) => f()); },
    label: { none: 'متصل نیست', ready: 'متصل و فعال', 'needs-permission': 'نیاز به اتصال مجدد (مجوز مرورگر)', error: 'خطا' },

    async init() {
      if (!F.supported) return;
      try { const h = await DB.kvGet('dirHandle', null); if (h) { F.handle = h; await F.check(false); } } catch (e) { F._set('error', e.message); }
    },
    async check(request) {
      if (!F.handle) { F._set('none'); return false; }
      try {
        const o = { mode: 'readwrite' };
        let p = await F.handle.queryPermission(o);
        if (p !== 'granted' && request) p = await F.handle.requestPermission(o);
        if (p === 'granted') { F._set('ready'); return true; }
        F._set('needs-permission'); return false;
      } catch (e) { F._set('error', e.message); return false; }
    },
    async choose() {
      const h = await window.showDirectoryPicker({ id: 'ob-database', mode: 'readwrite' });
      F.handle = h;
      await h.getDirectoryHandle('Save', { create: true }); await h.getDirectoryHandle('Backup', { create: true });
      await DB.tx({ put: { kv: [{ key: 'dirHandle', value: h }] } }, { silentMeta: true });
      F._set('ready');
      await F._guard(() => F.writeSettings());
      return h;
    },
    async disconnect() { F.handle = null; await DB.tx({ del: { kv: ['dirHandle'] } }, { silentMeta: true }); F._set('none'); },

    async _dir(sub) { return sub ? F.handle.getDirectoryHandle(sub, { create: true }) : F.handle; },
    async write(sub, name, text) {
      const fh = await (await F._dir(sub)).getFileHandle(name, { create: true });
      const w = await fh.createWritable(); await w.write(text); await w.close();
    },
    async read(sub, name) {
      try { const fh = await (await F._dir(sub)).getFileHandle(name); return await (await fh.getFile()).text(); }
      catch (e) { if (e && e.name === 'NotFoundError') return null; throw e; }
    },
    async _guard(fn) {
      if (F.status !== 'ready' || !F.handle) return false;
      try { await fn(); F.lastWrite = Date.now(); F._set('ready'); return true; }
      catch (e) {
        F.lastError = e.message;
        F._set(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'needs-permission' : 'error', e.message);
        return false;
      }
    },
    async _prune(sub, prefix, keep) {
      const dir = await F._dir(sub), names = [];
      for await (const [name] of dir.entries()) if (name.startsWith(prefix) && name.endsWith('.json')) names.push(name);
      names.sort().reverse();
      for (const n of names.slice(keep)) await dir.removeEntry(n);
    },

    async writeSettings() {
      return F.write(null, 'settings.json', JSON.stringify({ format: 'order-accounting-settings', schemaVersion: 1, savedAt: new Date().toISOString(), settings: state.settings }, null, 1));
    },
    writeSave(manual) {
      return F._guard(async () => {
        const text = OB.Backup.toJSON();
        await F.write('Save', 'data.json', text);
        if (manual) { await F.write('Save', `manual-${ts()}.json`, text); await F._prune('Save', 'manual-', 30); }
        await F.writeSettings();
      });
    },
    writeBackup(rec) {
      return F._guard(async () => {
        await F.write('Backup', `${rec.kind}-${ts()}.json`, rec.json);
        const keep = Math.max(1, +state.settings.backup.keep || 10);
        await F._prune('Backup', 'auto-', keep); await F._prune('Backup', 'manual-', keep); await F._prune('Backup', 'pre-restore-', 3);
      });
    },
    schedule(kind) {
      if (F.status !== 'ready') return;
      clearTimeout(F._t);
      F._t = setTimeout(async () => {
        if (kind === 'settings') await F._guard(() => F.writeSettings());
        else if (kind === 'all') {
          await F.writeSave(false);
          await F._guard(() => F.writeSettings());
        } else await F.writeSave(false);
      }, 1200);
    },
    async flush() {
      clearTimeout(F._t);
      const saved = await F.writeSave(false);
      const settingsSaved = await F._guard(() => F.writeSettings());
      return saved && settingsSaved;
    },

    /**
     * حذف کامل فایل‌های پوشهٔ انتخاب‌شده به‌جز settings.json.
     * فقط برای دکمهٔ «حذف کامل داده‌ها» استفاده می‌شود.
     */
    async wipeFolderExceptSettings() {
      return F._guard(async () => {
        // Save: همهٔ فایل‌های .json را پاک کن، سپس data.json خالی بنویس
        const sdir = await F._dir('Save');
        for await (const [name] of sdir.entries()) {
          if (name.endsWith('.json')) await sdir.removeEntry(name);
        }
        // Backup: همهٔ فایل‌ها را پاک کن
        const bdir = await F._dir('Backup');
        for await (const [name] of bdir.entries()) {
          if (name.endsWith('.json')) await bdir.removeEntry(name);
        }
        // settings.json دست‌نخورده می‌ماند (در ریشهٔ پوشه)
        // data.json خالی بنویس تا وضعیت فعلی (خالی) ذخیره شود
        await F.write('Save', 'data.json', OB.Backup.toJSON());
      });
    },

    async loadSettingsFile() {
      const t = await F.read(null, 'settings.json');
      if (t == null) throw new Error('فایل settings.json در پوشه یافت نشد.');
      let o; try { o = JSON.parse(t); } catch (e) { throw new Error('فایل settings.json خراب است.'); }
      if (!o || o.format !== 'order-accounting-settings' || !o.settings || typeof o.settings !== 'object' || Array.isArray(o.settings)) throw new Error('فایل settings.json معتبر نیست.');
      await OB.Store.replaceSettings(o.settings);
    },
  };
  OB.Folder = F;
})(window.OB);