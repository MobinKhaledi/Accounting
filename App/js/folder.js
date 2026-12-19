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
    supported: !!(window.desktop && window.desktop.isDesktop) || typeof window.showDirectoryPicker === 'function',
    handle: null, status: 'none', lastWrite: 0, lastError: '', _t: null,
    onChange(fn) { subs.push(fn); },
    _set(s, err) { F.status = s; F.lastError = err || ''; subs.forEach((f) => f()); },
    label: { none: 'متصل نیست', ready: 'متصل و فعال', 'needs-permission': 'نیاز به اتصال مجدد (مجوز مرورگر)', error: 'خطا' },

    async init() {
      if (window.desktop && window.desktop.isDesktop) {
        try { const info = await window.desktop.getAppInfo(); F.handle = info.databasePath; F._set('ready', info.warning || ''); } catch (e) { F._set('error', e.message); }
        return;
      }
      if (!F.supported) return;
      try { const h = await DB.kvGet('dirHandle', null); if (h) { F.handle = h; await F.check(false); } } catch (e) { F._set('error', e.message); }
    },
    async check(request) {
      if (window.desktop && window.desktop.isDesktop) { F._set('ready'); return true; }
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
      if (window.desktop && window.desktop.isDesktop) {
        const selected = await window.desktop.chooseBackupDirectory();
        if (!selected) return null;
        F.handle = selected; F._set('ready'); await F._guard(() => F.writeSettings()); return selected;
      }
      const h = await window.showDirectoryPicker({ id: 'ob-database', mode: 'readwrite' });
      F.handle = h;
      await h.getDirectoryHandle('Save', { create: true }); await h.getDirectoryHandle('Backup', { create: true });
      await DB.tx({ put: { kv: [{ key: 'dirHandle', value: h }] } }, { silentMeta: true });
      F._set('ready');
      await F._guard(() => F.writeSettings());
      return h;
    },
    async disconnect() { if (window.desktop && window.desktop.isDesktop) return; F.handle = null; await DB.tx({ del: { kv: ['dirHandle'] } }, { silentMeta: true }); F._set('none'); },

    async _dir(sub) { return sub ? F.handle.getDirectoryHandle(sub, { create: true }) : F.handle; },
    async write(sub, name, text) {
      if (window.desktop && window.desktop.isDesktop) return window.desktop.writeBackupFile((sub ? sub + '/' : '') + name, text);
      const fh = await (await F._dir(sub)).getFileHandle(name, { create: true });
      const w = await fh.createWritable(); await w.write(text); await w.close();
    },
    async read(sub, name) {
      if (window.desktop && window.desktop.isDesktop) return window.desktop.readBackupFile((sub ? sub + '/' : '') + name);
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
      if (window.desktop && window.desktop.isDesktop) {
        const files = await window.desktop.listBackupFiles(sub);
        const names = files.filter(x => !x.directory && x.name.startsWith(prefix) && x.name.endsWith('.json')).map(x => x.name).sort().reverse();
        for (const n of names.slice(keep)) await window.desktop.removeBackupEntry(sub + '/' + n);
        return;
      }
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
     * حذف فایل‌های متعلق به برنامه؛ فقط مسیرهای اختصاصی Save و Backup
     * و فایل settings.json در ریشه پاک می‌شوند. سایر محتویات پوشه دست‌نخورده‌اند.
     */
    async wipeAppFiles() {
      if (!F.handle) return;
      if (window.desktop && window.desktop.isDesktop) {
        await window.desktop.removeBackupEntry('Save');
        await window.desktop.removeBackupEntry('Backup');
        await window.desktop.removeBackupEntry('settings.json');
        F.lastWrite = 0; F._set('ready'); return;
      }
      if (!(await F.check(true))) throw new Error('برای حذف فایل‌های برنامه، ابتدا مجوز پوشهٔ انتخاب‌شده را دوباره تأیید کنید.');
      for (const name of ['Save', 'Backup']) {
        try { await F.handle.removeEntry(name, { recursive: true }); }
        catch (e) { if (!e || e.name !== 'NotFoundError') throw e; }
      }
      try { await F.handle.removeEntry('settings.json'); }
      catch (e) { if (!e || e.name !== 'NotFoundError') throw e; }
      clearTimeout(F._t);
      F.handle = null;
      F.lastWrite = 0;
      F._set('none');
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