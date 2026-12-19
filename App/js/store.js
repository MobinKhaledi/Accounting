/* وضعیت برنامه (حافظه) + عملیات داده‌ای که همیشه ابتدا در IndexedDB ذخیره می‌شوند */
window.OB = window.OB || {};
(function (OB) {
  const { DB, Acc } = OB;

  /* ---------- تنظیمات پیش‌فرض و تایپوگرافی مستقل هر بخش ---------- */
  const FF = 'Vazirmatn';
  OB.FONTS = ['Vazirmatn', 'Tahoma', 'Segoe UI', 'Arial', 'Noto Naskh Arabic', 'Noto Sans Arabic', 'B Nazanin', 'B Titr', 'B Koodak', 'IRANSans', 'serif', 'monospace'];
  OB.WEIGHTS = [[300, 'نازک'], [400, 'معمولی'], [500, 'متوسط'], [600, 'نیمه‌ضخیم'], [700, 'ضخیم'], [800, 'خیلی ضخیم'], [900, 'سیاه']];
  OB.TYPO = [
    { k: 'appTitle', g: 'نرم‌افزار', label: 'عنوان‌های اصلی صفحات', ff: FF, fs: 22, fw: 800 },
    { k: 'appHeading', g: 'نرم‌افزار', label: 'سرتیترها (عنوان کارت‌ها و بخش‌ها)', ff: FF, fs: 16, fw: 700 },
    { k: 'appBody', g: 'نرم‌افزار', label: 'متن عمومی و فرم‌ها', ff: FF, fs: 14, fw: 400 },
    { k: 'table', g: 'نرم‌افزار', label: 'نوشته‌های جدول', ff: FF, fs: 14, fw: 400 },
    { k: 'invOrgT', g: 'فاکتور', label: 'اطلاعات مجموعه — عنوان (نام مجموعه)', ff: FF, fs: 18, fw: 800 },
    { k: 'invOrgX', g: 'فاکتور', label: 'اطلاعات مجموعه — متن (تماس، آدرس)', ff: FF, fs: 11, fw: 400 },
    { k: 'invCustT', g: 'فاکتور', label: 'مشخصات مشتری — عنوان', ff: FF, fs: 12, fw: 700 },
    { k: 'invCustX', g: 'فاکتور', label: 'مشخصات مشتری — متن', ff: FF, fs: 13, fw: 500 },
    { k: 'invOrdT', g: 'فاکتور', label: 'مشخصات سفارش — عنوان', ff: FF, fs: 12, fw: 700 },
    { k: 'invOrdX', g: 'فاکتور', label: 'مشخصات سفارش — متن', ff: FF, fs: 13, fw: 500 },
    { k: 'invFinT', g: 'فاکتور', label: 'اطلاعات مالی — عنوان', ff: FF, fs: 12, fw: 700 },
    { k: 'invFinX', g: 'فاکتور', label: 'اطلاعات مالی — متن و ارقام', ff: FF, fs: 14, fw: 700 },
    { k: 'invNoteT', g: 'فاکتور', label: 'توضیحات — عنوان', ff: FF, fs: 11, fw: 700 },
    { k: 'invNoteX', g: 'فاکتور', label: 'توضیحات — متن', ff: FF, fs: 11, fw: 400 },
  ];
  OB.typoDefaults = () => Object.fromEntries(OB.TYPO.map((t) => [t.k, { ff: t.ff, fs: t.fs, fw: t.fw }]));
  OB.defaults = () => ({
    biz: { name: '', phone: '', phones: '', address: '', extra: '', logo: '', invoiceNote: '', footer: 'با تشکر از اعتماد شما' },
    fin: { allowOverpay: false },
    backup: { auto: true, intervalMin: 15, keep: 10 },
    ui: { pageSize: 25 },
    typo: OB.typoDefaults(),
  });
  const deepMerge = (base, over) => {
    if (over == null || typeof over !== 'object' || Array.isArray(over)) return base;
    const out = { ...base };
    for (const k of Object.keys(base)) {
      if (!Object.prototype.hasOwnProperty.call(over, k)) continue;
      const value = over[k];
      if (value === undefined) continue;
      out[k] = (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]))
        ? deepMerge(base[k], value) : value;
    }
    return out;
  };
  OB.mergeSettings = (s) => deepMerge(OB.defaults(), s);

  OB.Typo = {
    apply(typo) {
      let css = '';
      for (const t of OB.TYPO) {
        const v = (typo && typo[t.k]) || t;
        const ff = `'${String(v.ff || t.ff).replace(/'/g, '')}', Vazirmatn, Tahoma, sans-serif`;
        css += `.t-${t.k}{font-family:${ff};font-size:${+v.fs || t.fs}px;font-weight:${+v.fw || t.fw}}\n`;
      }
      let el = document.getElementById('typoStyle');
      if (!el) { el = document.createElement('style'); el.id = 'typoStyle'; document.head.appendChild(el); }
      el.textContent = css;
    },
  };

  /* ---------- وضعیت ---------- */
  const state = { orders: [], sorted: [], customers: [], settings: OB.defaults(), counter: 1, dirty: false, undo: null };
  OB.state = state;
  const listeners = [];

  const decorate = (o) => { o._ks = OB.norm(`${o.customerName} ${o.title}`); return o; };
  const clean = (o) => { const c = {}; for (const k of Object.keys(o)) if (k[0] !== '_') c[k] = o[k]; return c; };
  OB.clean = clean;

  const Store = {
    on(fn) { listeners.push(fn); },
    emit(kind) {
      if (kind !== 'settings' && kind !== 'external') state.dirty = true;
      state.sorted = null;
      listeners.forEach((f) => f(kind));
      if (kind !== 'external' && OB.Folder) OB.Folder.schedule(kind);
    },
    sorted() { return state.sorted || (state.sorted = Acc.sortNewest(state.orders)); },

    async init() { await DB.open(); await Store.reload(); },
    async reload() {
      const [c, o, s, cnt, ls] = await Promise.all([DB.getAll('customers'), DB.getAll('orders'), DB.kvGet('settings', null), DB.kvGet('counter', 1), DB.kvGet('lastSaved', 0)]);
      state.customers = c; state.orders = o.map(decorate);
      state.settings = OB.mergeSettings(s);
      state.counter = Math.max(cnt, state.orders.reduce((m, x) => Math.max(m, x.no || 0), 0) + 1);
      DB.lastSaved = ls; state.sorted = null; state.dirty = false;
      OB.Typo.apply(state.settings.typo);
    },

    findCustomerByName(name) { const n = OB.norm(name); return state.customers.find((c) => OB.norm(c.name) === n); },
    customerById(id) { return state.customers.find((c) => c.id === id); },
    sizes() { return [...new Set(state.orders.map((o) => o.size).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fa')); },

    async saveOrder(d, id) {
      const e = Acc.validate(d, { allowOverpay: state.settings.fin.allowOverpay });
      if (Object.keys(e).length) throw Object.assign(new Error('اطلاعات نامعتبر'), { fields: e });
      const now = Date.now();
      let cust = Store.findCustomerByName(d.customerName), newCust = null;
      if (!cust) { cust = newCust = { id: OB.uid(), name: d.customerName.trim().replace(/\s+/g, ' '), phone: '', address: '', note: '', createdAt: now, updatedAt: now }; }
      const old = id ? state.orders.find((x) => x.id === id) : null;
      const rec = {
        id: old ? old.id : OB.uid(), no: old ? old.no : state.counter,
        date: d.date, customerId: cust.id, customerName: cust.name, size: (d.size || '').trim(), title: d.title.trim(),
        total: d.total, paid: d.paid, note: (d.note || '').trim(),
        createdAt: old ? old.createdAt : now, updatedAt: now,
      };
      const put = { orders: [rec] };
      if (newCust) put.customers = [newCust];
      if (!old) put.kv = [{ key: 'counter', value: state.counter + 1 }];
      await DB.tx({ put });
      if (!old) state.counter++;
      if (newCust) state.customers.push(newCust);
      decorate(rec);
      if (old) state.orders[state.orders.indexOf(old)] = rec; else state.orders.push(rec);
      Store.emit('order');
      return rec;
    },

    async setPaid(id, paid) {
      const o = state.orders.find((x) => x.id === id);
      if (!o) throw new Error('سفارش موردنظر یافت نشد.');
      return Store.saveOrder({ date: o.date, customerName: o.customerName, size: o.size, title: o.title, total: o.total, paid, note: o.note }, id);
    },

    async removeOrders(ids) {
      const set = new Set(ids);
      const removed = state.orders.filter((o) => set.has(o.id));
      await DB.tx({ del: { orders: [...set] } });
      state.orders = state.orders.filter((o) => !set.has(o.id));
      state.undo = { orders: removed, customers: [], at: Date.now() };
      Store.emit('order');
      return removed;
    },
    async restoreOrders(list) {
      await DB.tx({ put: { orders: list.map(clean) } });
      for (const o of list) { if (!state.orders.some((x) => x.id === o.id)) state.orders.push(decorate(o)); }
      state.undo = null; Store.emit('order');
    },

    async saveCustomer(d, id) {
      const name = (d.name || '').trim().replace(/\s+/g, ' ');
      if (!name) throw Object.assign(new Error('x'), { fields: { name: 'نام مشتری را وارد کنید.' } });
      const dup = Store.findCustomerByName(name);
      if (dup && dup.id !== id) throw Object.assign(new Error('x'), { fields: { name: 'مشتری دیگری با این نام وجود دارد.' } });
      const now = Date.now();
      const old = id ? Store.customerById(id) : null;
      const rec = { id: old ? old.id : OB.uid(), name, phone: (d.phone || '').trim(), address: (d.address || '').trim(), note: (d.note || '').trim(), createdAt: old ? old.createdAt : now, updatedAt: now };
      const put = { customers: [rec] };
      let changed = [];
      if (old && old.name !== name) {
        changed = state.orders.filter((o) => o.customerId === rec.id).map((o) => ({ ...clean(o), customerName: name, updatedAt: now }));
        if (changed.length) put.orders = changed;
      }
      await DB.tx({ put });
      if (old) state.customers[state.customers.indexOf(old)] = rec; else state.customers.push(rec);
      for (const c of changed) state.orders[state.orders.findIndex((o) => o.id === c.id)] = decorate(c);
      Store.emit('customer');
      return rec;
    },

    async removeCustomer(id) {
      const c = Store.customerById(id);
      const linked = state.orders.filter((o) => o.customerId === id);
      const upd = linked.map((o) => ({ ...clean(o), customerId: null }));
      await DB.tx({ del: { customers: [id] }, put: upd.length ? { orders: upd } : {} });
      state.customers = state.customers.filter((x) => x.id !== id);
      for (const u of upd) state.orders[state.orders.findIndex((o) => o.id === u.id)] = decorate(u);
      state.undo = { orders: [], customers: [c], relink: linked.map((o) => o.id), at: Date.now() };
      Store.emit('customer');
      return c;
    },
    async restoreCustomer(c, orderIds) {
      const ids = new Set(orderIds || []);
      const upd = state.orders.filter((o) => ids.has(o.id)).map((o) => ({ ...clean(o), customerId: c.id }));
      await DB.tx({ put: { customers: [c], orders: upd } });
      if (!state.customers.some((x) => x.id === c.id)) state.customers.push(c);
      for (const u of upd) state.orders[state.orders.findIndex((o) => o.id === u.id)] = decorate(u);
      state.undo = null; Store.emit('customer');
    },

    async setSettings(patch) {
      const next = deepMerge(state.settings, patch);
      await DB.tx({ put: { kv: [{ key: 'settings', value: next }] } });
      state.settings = next;
      OB.Typo.apply(state.settings.typo);
      Store.emit('settings');
    },

    /** فقط اطلاعات مجموعه (درج در فاکتور) را ریست می‌کند — سایر تنظیمات (typo, fin, backup, ui) حفظ می‌شوند */
    async resetBusiness() {
      await Store.setSettings({ biz: { ...OB.defaults().biz, footer: '' } });
    },

    /**
     * بازنشانی کارخانه‌ای: همهٔ داده‌ها و تنظیمات مرورگر و فایل‌های متعلق به برنامه
     * حذف می‌شوند؛ سایر فایل‌های پوشهٔ انتخاب‌شده حفظ می‌شوند.
     */
    async wipeAllData() {
      // ابتدا فایل‌های برنامه را پاک کن؛ در صورت نداشتن مجوز، داده‌های مرورگر دست‌نخورده بمانند.
      if (OB.Folder && OB.Folder.handle) await OB.Folder.wipeAppFiles();

      // همهٔ object storeها، از جمله kv (تنظیمات، شناسه پوشه و زمان‌ها)، پاک می‌شوند.
      await DB.tx({ clear: ['customers', 'orders', 'snapshots', 'kv'] }, { silentMeta: true });
      DB.lastSaved = 0;
      state.customers = [];
      state.orders = [];
      state.sorted = null;
      state.settings = OB.defaults();
      state.counter = 1;
      state.undo = null;
      state.dirty = false;
      OB.Typo.apply(state.settings.typo);
      Store.emit('restore');
    },

    /**
     * پاک‌سازی فقط زباله‌های داخلی مرورگر (snapshots + timestamp).
     * IndexedDB رکوردها (orders, customers, settings) دست‌نخورده می‌مانند.
     * پوشهٔ دیسک به هیچ عنوان لمس نمی‌شود.
     */
    async cleanupLeftovers() {
      await DB.tx({ del: { kv: ['lastSaved', 'lastBackup'] } }, { silentMeta: true });
      const snaps = await DB.getAll('snapshots');
      if (snaps.length) {
        await DB.tx({ del: { snapshots: snaps.map((s) => s.id) } }, { silentMeta: true });
      }
      state.undo = null;
      Store.emit('restore');
    },

    async fullSave() {
      await DB.tx({
        put: {
          customers: state.customers, orders: state.orders.map(clean),
          kv: [{ key: 'settings', value: state.settings }, { key: 'counter', value: state.counter }],
        },
      });
      if (OB.Folder) await OB.Folder.writeSave(true);
    },
    async replaceSettings(s) {
      const next = OB.mergeSettings(s);
      await DB.tx({ put: { kv: [{ key: 'settings', value: next }] } });
      state.settings = next;
      OB.Typo.apply(state.settings.typo);
      Store.emit('settings');
    },

    async replaceAll(data) {
      // Data restores are deliberately isolated from settings.json / IndexedDB settings.
      const orders = data.orders.map(clean);
      const customers = data.customers.map((c) => ({ ...c }));
      const counter = Math.max(Number.isSafeInteger(data.counter) && data.counter > 0 ? data.counter : 1,
        orders.reduce((m, x) => Math.max(m, Number.isSafeInteger(x.no) ? x.no : 0), 0) + 1);
      await DB.tx({
        clear: ['customers', 'orders'],
        put: { customers, orders, kv: [{ key: 'counter', value: counter }] },
      });
      state.customers = customers;
      state.orders = orders.map(decorate);
      state.counter = counter;
      state.undo = null;
      Store.emit('restore');
    },
  };
  OB.Store = Store;
})(window.OB);