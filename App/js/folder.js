/* Folder persistence adapter: browser File System Access API or restricted Electron IPC. */
window.OB = window.OB || {};
(function (OB) {
  const { DB, state } = OB;
  const desktop = window.desktopBridge || null;
  const p2 = n => String(n).padStart(2, '0');
  const ts = () => { const d = new Date(); return `${d.getFullYear()}${p2(d.getMonth()+1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`; };
  const subs = [];
  const F = {
    supported: !!desktop || typeof window.showDirectoryPicker === 'function',
    handle: null, databasePath: null, status: 'none', lastWrite: 0, lastError: '', _t: null,
    onChange(fn) { subs.push(fn); },
    _set(s, err) { F.status = s; F.lastError = err || ''; subs.forEach(fn => fn()); },
    label: { none: 'متصل نیست', ready: 'متصل و فعال', 'needs-permission': 'نیاز به اتصال مجدد (مجوز مرورگر)', error: 'خطا' },
    async init() {
      if (desktop) {
        try {
          F.databasePath = await DB.kvGet('electronDatabasePath', null);
          let firstRun = !F.databasePath;
          if (!F.databasePath) {
            F.databasePath = await desktop.chooseDatabaseDirectory();
            if (!F.databasePath) {
              F.databasePath = await desktop.getDefaultDatabaseDirectory();
              OB.UI.toast('پوشه امن انتخاب نشد؛ اطلاعات در مسیر پیش‌فرض ProgramData ذخیره می‌شود. در صورت حذف داده‌های ویندوز یا نصب مجدد، احتمال از دست رفتن اطلاعات وجود دارد.', 'err');
            }
            await DB.tx({ put: { kv: [{ key: 'electronDatabasePath', value: F.databasePath }] } }, { silentMeta: true });
          }
          F._set('ready');
          if (firstRun) {
            location.hash = '#/backup';
            OB.UI.toast('مسیر پایگاه داده تنظیم شد. از بخش پشتیبان‌گیری، خروجی جداگانه و امن تهیه کنید.');
          }
        } catch (e) { F._set('error', e.message); }
        return;
      }
      if (!F.supported) return;
      try { const h = await DB.kvGet('dirHandle', null); if (h) { F.handle = h; await F.check(false); } } catch (e) { F._set('error', e.message); }
    },
    async check(request) {
      if (desktop) { F._set(F.databasePath ? 'ready' : 'none'); return !!F.databasePath; }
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
      if (desktop) {
        const p = await desktop.chooseDatabaseDirectory();
        if (!p) return null;
        F.databasePath = p;
        await DB.tx({ put: { kv: [{ key: 'electronDatabasePath', value: p }] } }, { silentMeta: true });
        F._set('ready');
        await F._guard(() => F.writeSettings());
        return p;
      }
      const h = await window.showDirectoryPicker({ id: 'ob-database', mode: 'readwrite' });
      F.handle = h;
      await h.getDirectoryHandle('Save', { create: true }); await h.getDirectoryHandle('Backup', { create: true });
      await DB.tx({ put: { kv: [{ key: 'dirHandle', value: h }] } }, { silentMeta: true });
      F._set('ready');
      await F._guard(() => F.writeSettings());
      return h;
    },
    async disconnect() {
      F.handle = null; F.databasePath = null;
      await DB.tx({ del: { kv: ['dirHandle', 'electronDatabasePath'] } }, { silentMeta: true });
      F._set('none');
    },
    async _dir(sub) { return sub ? F.handle.getDirectoryHandle(sub, { create: true }) : F.handle; },
    async write(sub, name, text) {
      if (desktop) return desktop.writeDatabaseFile(F.databasePath, [sub, name].filter(Boolean).join('/'), text);
      const fh = await (await F._dir(sub)).getFileHandle(name, { create: true });
      const w = await fh.createWritable(); await w.write(text); await w.close();
    },
    async read(sub, name) {
      if (desktop) return desktop.readDatabaseFile(F.databasePath, [sub, name].filter(Boolean).join('/'));
      try { const fh = await (await F._dir(sub)).getFileHandle(name); return await (await fh.getFile()).text(); }
      catch (e) { if (e && e.name === 'NotFoundError') return null; throw e; }
    },
    async _guard(fn) {
      if (F.status !== 'ready' || (!desktop && !F.handle)) return false;
      try { await fn(); F.lastWrite = Date.now(); F._set('ready'); return true; }
      catch (e) {
        F.lastError = e.message;
        F._set(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'needs-permission' : 'error', e.message);
        return false;
      }
    },
    async _prune(sub, prefix, keep) {
      if (desktop) return;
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
        else if (kind === 'all') { await F.writeSave(false); await F._guard(() => F.writeSettings()); }
        else await F.writeSave(false);
      }, 1200);
    },
    async flush() {
      clearTimeout(F._t);
      const saved = await F.writeSave(false);
      const settingsSaved = await F._guard(() => F.writeSettings());
      return saved && settingsSaved;
    },
    async wipeAppFiles() {
      if (desktop) {
        await desktop.removeOwnedData(F.databasePath);
        F._set('ready');
        return;
      }
      if (!F.handle) return;
      if (!(await F.check(true))) throw new Error('برای حذف فایل‌های برنامه، ابتدا مجوز پوشهٔ انتخاب‌شده را دوباره تأیید کنید.');
      for (const name of ['Save', 'Backup']) {
        try { await F.handle.removeEntry(name, { recursive: true }); }
        catch (e) { if (!e || e.name !== 'NotFoundError') throw e; }
      }
      try { await F.handle.removeEntry('settings.json'); } catch (e) { if (!e || e.name !== 'NotFoundError') throw e; }
      clearTimeout(F._t); F.handle = null; F.lastWrite = 0; F._set('none');
    },
    async loadSettingsFile() {
      const t = await F.read(null, 'settings.json');
      if (t == null) throw new Error('فایل settings.json در پوشه یافت نشد.');
      let o; try { o = JSON.parse(t); } catch (e) { throw new Error('فایل settings.json خراب است.'); }
      if (!o || o.format !== 'order-accounting-settings' || !o.settings || typeof o.settings !== 'object' || Array.isArray(o.settings)) throw new Error('فایل settings.json معتبر نیست.');
      await OB.Store.replaceSettings(o.settings);
    }
  };
  OB.Folder = F;
})(window.OB);
