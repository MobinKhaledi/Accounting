/* منطق حسابداری، اعتبارسنجی، فیلتر و مرتب‌سازی — مستقل از رابط کاربری
   همه مبالغ اعداد صحیح (تومان) هستند؛ بنابراین خطای اعشار/گرد کردن وجود ندارد. */
window.OB = window.OB || {};
(function (OB) {
  const Acc = {
    /** مانده = قیمت کل − پرداختی */
    remaining: (o) => o.total - o.paid,
    /** settled | due | credit */
    status(o) { const r = o.total - o.paid; return r === 0 ? 'settled' : r > 0 ? 'due' : 'credit'; },
    statusLabel: { settled: 'تسویه شده', due: 'دارای مانده', credit: 'اضافه‌پرداخت' },

    validate(d, opts = {}) {
      const e = {};
      if (!d.date || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) e.date = 'تاریخ شمسی معتبر وارد کنید.';
      if (!OB.norm(d.customerName)) e.customerName = 'نام مشتری را وارد کنید.';
      if (!OB.norm(d.title)) e.title = 'نام سفارش را وارد کنید.';
      if (!Number.isSafeInteger(d.total) || d.total < 0) e.total = 'قیمت کل باید عدد صحیح و نامنفی باشد.';
      if (!Number.isSafeInteger(d.paid) || d.paid < 0) e.paid = 'مبلغ پرداختی باید عدد صحیح و نامنفی باشد.';
      if (!e.total && !e.paid && d.paid > d.total && !opts.allowOverpay)
        e.paid = 'مبلغ پرداختی نمی‌تواند از قیمت کل بیشتر باشد (برای مجاز کردن، «اجازه اضافه‌پرداخت» را در تنظیمات فعال کنید).';
      return e;
    },

    totals(list) {
      const t = { count: list.length, total: 0, paid: 0, remaining: 0, settled: 0, unsettled: 0 };
      for (const o of list) {
        t.total += o.total; t.paid += o.paid;
        if (o.total - o.paid > 0) t.unsettled++; else t.settled++;
      }
      t.remaining = t.total - t.paid;
      return t;
    },

    /** جدیدترین → قدیمی‌ترین */
    sortNewest(list) {
      return list.slice().sort((a, b) =>
        a.date < b.date ? 1 : a.date > b.date ? -1 :
        (b.createdAt || 0) - (a.createdAt || 0) || (b.no || 0) - (a.no || 0));
    },

    emptyFilters: () => ({ q: '', from: '', to: '', size: '', tMin: '', tMax: '', pMin: '', pMax: '', rMin: '', rMax: '', status: '', customerId: '' }),

    isFiltered(f) { return Object.keys(f).some((k) => f[k] !== '' && f[k] != null); },

    /** فیلترها قابل ترکیب هستند (AND). مقادیر min/max عدد یا رشته خالی. */
    filter(list, f) {
      const q = OB.norm(f.q), sz = OB.norm(f.size);
      const num = (v) => (v === '' || v == null || Number.isNaN(v) ? null : v);
      const tMin = num(f.tMin), tMax = num(f.tMax), pMin = num(f.pMin), pMax = num(f.pMax), rMin = num(f.rMin), rMax = num(f.rMax);
      return list.filter((o) => {
        if (q && !o._ks.includes(q)) return false;
        if (f.from && o.date < f.from) return false;
        if (f.to && o.date > f.to) return false;
        if (sz && !OB.norm(o.size).includes(sz)) return false;
        if (f.customerId && o.customerId !== f.customerId) return false;
        if (tMin !== null && o.total < tMin) return false;
        if (tMax !== null && o.total > tMax) return false;
        if (pMin !== null && o.paid < pMin) return false;
        if (pMax !== null && o.paid > pMax) return false;
        const r = o.total - o.paid;
        if (rMin !== null && r < rMin) return false;
        if (rMax !== null && r > rMax) return false;
        if (f.status === 'settled' && r !== 0) return false;
        if (f.status === 'due' && r <= 0) return false;
        if (f.status === 'credit' && r >= 0) return false;
        return true;
      });
    },

    /** آمار هر مشتری بر اساس customerId */
    customerStats(orders) {
      const m = new Map();
      for (const o of orders) {
        if (!o.customerId) continue;
        let s = m.get(o.customerId);
        if (!s) m.set(o.customerId, (s = { count: 0, total: 0, paid: 0, remaining: 0 }));
        s.count++; s.total += o.total; s.paid += o.paid; s.remaining += o.total - o.paid;
      }
      return m;
    },
  };
  OB.Acc = Acc;
})(window.OB);
