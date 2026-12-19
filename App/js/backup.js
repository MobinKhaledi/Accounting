/* پشتیبان‌گیری و بازیابی JSON با ساختار نسخه‌بندی‌شده */
window.OB = window.OB || {};
(function (OB) {
  const { DB, Store, state } = OB;
  const FORMAT = 'order-accounting-backup';
  const SCHEMA = 1;

  const hash = (str) => { // FNV-1a 32bit برای کشف خرابی فایل
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, '0');
  };

  /** آینده: مهاجرت نسخه‌های قدیمی‌تر به ساختار فعلی */
  const migrations = { /* 1: (data) => data  — نمونه برای نسخه‌های بعدی */ };
  const migrate = (payload, from) => { let d = payload; for (let v = from; v < SCHEMA; v++) if (migrations[v]) d = migrations[v](d); return d; };

  const Backup = {
    FORMAT, SCHEMA,

    snapshotObject() {
      const data = {
        customers: state.customers.map((c) => ({ ...c })),
        orders: state.orders.map(OB.clean),
        counter: state.counter,
      };
      const body = JSON.stringify(data);
      return {
        format: FORMAT, schemaVersion: SCHEMA, appVersion: '1.0.0', createdAt: new Date().toISOString(),
        createdAtJalali: OB.J.fmt(OB.J.today()),
        summary: { customers: data.customers.length, orders: data.orders.length },
        checksum: hash(body), data,
      };
    },
    toJSON() { return JSON.stringify(Backup.snapshotObject(), null, 1); },

    download() {
      const j = OB.J.fromISO(OB.J.today());
      const name = `backup-${j.y}${String(j.m).padStart(2, '0')}${String(j.d).padStart(2, '0')}-${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.json`;
      OB.download(new Blob([Backup.toJSON()], { type: 'application/json' }), name);
      return name;
    },

    /** اعتبارسنجی کامل: {ok, errors[], summary, data} */
    validate(text) {
      const errors = [];
      let obj;
      try { obj = JSON.parse(text); } catch (e) { return { ok: false, errors: ['فایل JSON معتبر نیست یا خراب شده است.'] }; }
      if (!obj || typeof obj !== 'object' || obj.format !== FORMAT) return { ok: false, errors: ['این فایل، پشتیبان این نرم‌افزار نیست.'] };
      if (!Number.isInteger(obj.schemaVersion) || obj.schemaVersion < 1) return { ok: false, errors: ['نسخه فایل پشتیبان نامعتبر است.'] };
      if (obj.schemaVersion > SCHEMA) return { ok: false, errors: [`این پشتیبان با نسخه جدیدتری از نرم‌افزار (ساختار ${obj.schemaVersion}) ساخته شده و در این نسخه قابل بازیابی نیست.`] };
      let data = obj.data;
      if (!data || !Array.isArray(data.orders) || !Array.isArray(data.customers)) return { ok: false, errors: ['ساختار داده‌های فایل ناقص است.'] };
      if (typeof obj.checksum !== 'string' || obj.checksum !== hash(JSON.stringify(data))) return { ok: false, errors: ['فایل تغییر کرده یا خراب شده است (عدم تطابق کنترل صحت).'] };
      data = migrate(data, obj.schemaVersion);

      const cids = new Set(), oids = new Set();
      data.customers.forEach((c, i) => {
        if (!c || typeof c.id !== 'string' || typeof c.name !== 'string' || !c.name.trim()) errors.push(`مشتری ردیف ${i + 1} نامعتبر است.`);
        else if (cids.has(c.id)) errors.push(`شناسه مشتری تکراری: ردیف ${i + 1}`); else cids.add(c.id);
      });
      data.orders.forEach((o, i) => {
        const date = typeof o?.date === 'string' ? o.date : '';
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
        const validDate = !!match && +match[2] >= 1 && +match[2] <= 12 && +match[3] >= 1 && +match[3] <= 31;
        const bad = !o || typeof o.id !== 'string' || !o.id || !validDate || typeof o.title !== 'string' || !o.title.trim() || typeof o.customerName !== 'string' ||
          !Number.isSafeInteger(o.total) || !Number.isSafeInteger(o.paid) || o.total < 0 || o.paid < 0 ||
          (o.customerId != null && (typeof o.customerId !== 'string' || !cids.has(o.customerId)));
        if (bad) errors.push(`سفارش ردیف ${i + 1} نامعتبر است.`);
        else if (oids.has(o.id)) errors.push(`شناسه سفارش تکراری: ردیف ${i + 1}`); else oids.add(o.id);
      });
      if (errors.length) return { ok: false, errors: errors.slice(0, 8).concat(errors.length > 8 ? [`و ${errors.length - 8} خطای دیگر…`] : []) };

      const t = OB.Acc.totals(data.orders);
      return {
        // Ignore settings from legacy v1 backups: restoring business data must never mutate preferences.
        ok: true, errors: [], data: { customers: data.customers, orders: data.orders, counter: data.counter || 1 },
        summary: { createdAt: obj.createdAt, createdAtJalali: obj.createdAtJalali, schemaVersion: obj.schemaVersion, customers: data.customers.length, orders: data.orders.length, totals: t },
      };
    },

    /* ---------- نسخه‌های خودکار داخل پایگاه داده ---------- */
    async createSnapshot(kind) {
      const json = Backup.toJSON();
      const rec = { id: OB.uid(), kind, createdAt: Date.now(), orders: state.orders.length, customers: state.customers.length, size: json.length, json };
      await DB.tx({ put: { snapshots: [rec] } }, { silentMeta: true });
      await Backup.prune();
      if (OB.Folder) await OB.Folder.writeBackup(rec);
      return rec;
    },
    async listSnapshots() { return (await DB.getAll('snapshots')).sort((a, b) => b.createdAt - a.createdAt); },
    async prune() {
      const all = await Backup.listSnapshots();
      const keep = Math.max(1, +state.settings.backup.keep || 10);
      const del = [];
      const auto = all.filter((s) => s.kind !== 'pre-restore'); auto.slice(keep).forEach((s) => del.push(s.id));
      all.filter((s) => s.kind === 'pre-restore').slice(3).forEach((s) => del.push(s.id));
      if (del.length) await DB.tx({ del: { snapshots: del } }, { silentMeta: true });
    },
    async deleteSnapshot(id) { await DB.tx({ del: { snapshots: [id] } }, { silentMeta: true }); },

    /** بازیابی: قبل از جایگزینی، از وضعیت فعلی نسخه پشتیبان خودکار گرفته می‌شود */
    async restore(data) {
      await Backup.createSnapshot('pre-restore');
      await Store.replaceAll(data);
    },

    _timer: null, lastAuto: 0,
    startAuto() {
      clearInterval(Backup._timer);
      Backup._timer = setInterval(async () => {
        const b = state.settings.backup;
        if (!b.auto || !state.dirty) return;
        if (Date.now() - Backup.lastAuto < Math.max(1, +b.intervalMin || 15) * 60000) return;
        try { await Backup.createSnapshot('auto'); Backup.lastAuto = Date.now(); state.dirty = false; Backup.onAuto && Backup.onAuto(); } catch (e) { console.error(e); }
      }, 30000);
    },
  };
  OB.Backup = Backup;
})(window.OB);
