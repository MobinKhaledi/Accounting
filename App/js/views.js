/* صفحات برنامه: داشبورد، سفارشات، مشتریان، گزارش‌ها، پشتیبان‌گیری، تنظیمات */
window.OB = window.OB || {};
(function (OB) {
  const { esc, icon, Acc, J, UI, Store, state, Actions: A } = OB;
  const V = {};
  const head = (title, sub, right = '') => `<div class="page-head"><div><h1 class="page-title t-appTitle">${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><span class="grow"></span>${right}</div>`;
  const stat = (cls, ic, val, label) => `<div class="card stat ${cls}"><div class="si">${icon(ic)}</div><div><div class="sv">${val}</div><div class="sl">${label}</div></div></div>`;
  const mv = (v) => { v = v.trim(); if (v === '') return ''; const n = OB.parseMoney(v); return Number.isNaN(n) ? '' : n; };
  const chips = (t, filtered) => `<div class="sumbar">${filtered ? '<div class="chip"><span>نتایج فیلترشده</span></div>' : ''}
    <div class="chip"><b>${OB.num(t.count)}</b><span>سفارش</span></div><div class="chip b"><b>${OB.money(t.total)}</b><span>مجموع قیمت کل</span></div>
    <div class="chip g"><b>${OB.money(t.paid)}</b><span>مجموع پرداختی</span></div><div class="chip a"><b>${OB.money(t.remaining)}</b><span>مجموع مانده</span></div>
    <div class="chip"><b>${OB.num(t.settled)}</b><span>تسویه‌شده</span></div><div class="chip"><b>${OB.num(t.unsettled)}</b><span>تسویه‌نشده</span></div></div>`;

  /* ============ داشبورد ============ */
  V.dashboard = {
    title: 'داشبورد',
    mount(el) {
      const t = Acc.totals(state.orders);
      const cur = J.monthRange(J.today()), months = [];
      for (let i = 5; i >= 0; i--) { const r = J.monthRange(J.today(), -i); months.push({ ...r, total: 0, paid: 0 }); }
      const byKey = new Map(months.map((m) => [m.y * 12 + m.m - 1, m]));
      for (const o of state.orders) { const m = byKey.get(J.monthKey(o.date)); if (m) { m.total += o.total; m.paid += o.paid; } }
      const mx = Math.max(1, ...months.map((m) => Math.max(m.total, m.paid)));
      const cs = Acc.customerStats(state.orders);
      const debtors = [...cs.entries()].filter(([, s]) => s.remaining > 0).sort((a, b) => b[1].remaining - a[1].remaining).slice(0, 5);
      const recent = Store.sorted().slice(0, 6);
      el.innerHTML = head('داشبورد مدیریت', `امروز ${J.weekdayName(J.today())} ${J.fmtLong(J.today())}`) + `
        <div class="quick">
          <button class="btn primary" data-go="new">${icon('plus')} ثبت سفارش جدید</button><button class="btn" data-go="#/customers">${icon('users')} مدیریت مشتریان</button>
          <button class="btn" data-go="#/reports">${icon('chart')} گزارش‌ها</button><button class="btn" data-go="invoices">${icon('printer')} چاپ فاکتورها</button>
          <button class="btn" data-go="#/backup">${icon('db')} پشتیبان‌گیری و بازیابی</button></div>
        <div class="cards c6">${stat('c-pri', 'box', OB.num(t.count), 'تعداد کل سفارشات')}${stat('c-blue', 'cash', OB.money(t.total), 'مجموع قیمت کل (تومان)')}
          ${stat('c-green', 'check', OB.money(t.paid), 'مجموع پرداخت‌شده (تومان)')}${stat('c-amber', 'alert', OB.money(t.remaining), 'مجموع مانده حساب‌ها (تومان)')}
          ${stat('c-green', 'check', OB.num(t.settled), 'سفارشات تسویه‌شده')}${stat('c-red', 'alert', OB.num(t.unsettled), 'سفارشات دارای مانده')}</div>
        <div class="two"><div class="card"><h3 class="t-appHeading">فروش و دریافتی ۶ ماه اخیر (تومان)</h3>
          <div class="bars">${months.map((m) => `<div class="bar"><div class="pair"><div class="col" style="height:${Math.max(2, m.total / mx * 100)}%" title="فروش: ${OB.money(m.total)}"></div><div class="col p" style="height:${Math.max(2, m.paid / mx * 100)}%" title="دریافتی: ${OB.money(m.paid)}"></div></div><span>${J.MONTHS[m.m - 1]}</span></div>`).join('')}</div>
          <div class="legend"><span><i style="background:#4f46e5"></i>مجموع سفارشات</span><span><i style="background:#0f9d6b"></i>دریافتی</span></div></div>
        <div class="card"><h3 class="t-appHeading">بیشترین مانده حساب مشتریان</h3>${debtors.length ? `<table class="tbl t-table" style="min-width:0"><tbody>${debtors.map(([id, s]) => `<tr><td><a href="#" data-cust="${id}">${esc((Store.customerById(id) || {}).name || '')}</a></td><td class="n c-rem">${OB.money(s.remaining)}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">مشتری بدهکاری وجود ندارد.</p>'}</div></div>
        <div class="card" style="margin-top:14px"><h3 class="t-appHeading">آخرین سفارشات</h3>${recent.length ? `<div class="tbl-wrap" style="box-shadow:none"><table class="tbl t-table" style="min-width:0"><tbody>${recent.map((o) => `<tr><td>${J.fmt(o.date)}</td><td>${esc(o.customerName)}</td><td class="title">${esc(o.title)}</td><td class="n">${OB.money(o.total)}</td><td><span class="badge ${Acc.status(o)}">${Acc.statusLabel[Acc.status(o)]}</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="hint">هنوز سفارشی ثبت نشده است.</p>'}</div>`;
      el.onclick = (e) => {
        const b = e.target.closest('[data-go]'), c = e.target.closest('[data-cust]');
        if (c) { e.preventDefault(); A.customerRecords(c.dataset.cust); }
        if (!b) return; const g = b.dataset.go;
        if (g === 'new') A.orderForm(); else if (g === 'invoices') A.bulkConfirm({ title: 'چاپ فاکتور تمام سفارشات', verb: 'چاپ فاکتور', list: Store.sorted(), okText: 'ادامه' }).then((ok) => ok && A.printOrders(Store.sorted())); else location.hash = g;
      };
    },
  };

  /* ============ سفارشات ============ */
  const OF = { f: Acc.emptyFilters() };
  V.orders = {
    title: 'سفارشات',
    mount(el) {
      el.innerHTML = head('مدیریت سفارشات', 'جدیدترین سفارشات در بالا نمایش داده می‌شوند', `<button class="btn primary" data-top="new">${icon('plus')} ثبت سفارش جدید</button>`) + `
        <div class="card filters"><div class="fgrid">
          <div class="field" style="grid-column:span 2"><label class="f">جستجو (نام مشتری یا عنوان سفارش)</label><div class="searchbox">${icon('search')}<input type="search" data-f="q" placeholder="جستجو…"></div></div>
          <div class="field"><label class="f">از تاریخ</label><input class="jdate" data-f="from"></div><div class="field"><label class="f">تا تاریخ</label><input class="jdate" data-f="to"></div>
          <div class="field"><label class="f">سایز</label><input type="text" data-f="size" list="fSizes"><datalist id="fSizes">${Store.sizes().map((s) => `<option value="${esc(s)}">`).join('')}</datalist></div>
          <div class="field"><label class="f">وضعیت</label><select data-f="status"><option value="">همه</option><option value="settled">تسویه‌شده</option><option value="due">دارای مانده</option>${state.settings.fin.allowOverpay ? '<option value="credit">اضافه‌پرداخت</option>' : ''} </select></div>
          <div class="field"><label class="f">قیمت کل (از – تا)</label><div class="range"><input class="money" data-f="tMin" placeholder="حداقل"><input class="money" data-f="tMax" placeholder="حداکثر"></div></div>
          <div class="field"><label class="f">پرداختی (از – تا)</label><div class="range"><input class="money" data-f="pMin" placeholder="حداقل"><input class="money" data-f="pMax" placeholder="حداکثر"></div></div>
          <div class="field"><label class="f">مانده (از – تا)</label><div class="range"><input class="money" data-f="rMin" placeholder="حداقل"><input class="money" data-f="rMax" placeholder="حداکثر"></div></div></div>
          <div class="fbar"><button class="btn" data-x="clear">${icon('refresh')} پاک‌کردن همه فیلترها</button><span class="grow"></span>
            <button class="btn" data-x="print">${icon('printer')} چاپ فاکتور نتایج</button><button class="btn" data-x="printall">${icon('printer')} چاپ همه سفارشات</button>
            <button class="btn" data-x="xlsx">${icon('download')} Excel نتایج</button><button class="btn" data-x="pdf">${icon('file')} PDF نتایج</button></div></div>
        <div id="oSum"></div><div id="oTbl"></div>`;
      UI.enhance(el);
      const F = OF.f, inputs = OB.$$('[data-f]', el);
      const sync = () => {
        for (const i of inputs) {
          const k = i.dataset.f;
          if (i.classList.contains('jdate')) { const d = UI.getDate(i); F[k] = d || ''; }
          else if (i.classList.contains('money')) F[k] = mv(i.value); else F[k] = i.value;
        }
      };
      const fill = () => { for (const i of inputs) { const k = i.dataset.f, v = F[k]; if (i.classList.contains('jdate')) UI.setDate(i, v); else if (i.classList.contains('money')) UI.setMoney(i, v === '' ? null : v); else i.value = v; } };
      fill();
      const tbl = OB.OrderTable(OB.$('#oTbl', el), {
        getList: () => Acc.filter(Store.sorted(), F), emptyText: Acc.isFiltered(F) ? 'سفارشی با این فیلترها یافت نشد.' : 'هنوز سفارشی ثبت نشده است. با «ثبت سفارش جدید» شروع کنید.',
        onRow: A.rowAction, onBulk: (a, l) => A.bulkAction(a, l, 'سفارشات-انتخاب‌شده', { title: 'سفارشات انتخاب‌شده' }),
        onRender: (l) => { OB.$('#oSum', el).innerHTML = chips(Acc.totals(l), Acc.isFiltered(F)); },
      });
      tbl.render();
      const apply = OB.debounce(() => { sync(); tbl.resetPage(); tbl.render(); }, 160);
      el.addEventListener('input', (e) => { if (e.target.dataset.f) apply(); });
      el.addEventListener('change', (e) => { if (e.target.dataset.f) apply(); });
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-top]')) return A.orderForm();
        const x = e.target.closest('[data-x]'); if (!x) return;
        const a = x.dataset.x, list = tbl.list();
        if (a === 'clear') { Object.assign(F, Acc.emptyFilters()); fill(); tbl.resetPage(); tbl.render(); UI.toast('فیلترها پاک شد.', 'ok', { ms: 1500 }); }
        else if (a === 'print') A.printOrders(list);
        else if (a === 'printall') A.bulkConfirm({ title: 'چاپ همه سفارشات', verb: 'چاپ فاکتور', list: Store.sorted() }).then((ok) => ok && A.printOrders(Store.sorted()));
        else if (a === 'xlsx') A.exportXlsx(list, Acc.isFiltered(F) ? 'سفارشات-فیلترشده' : 'همه-سفارشات');
        else if (a === 'pdf') A.bulkAction('pdf', list, '', { title: Acc.isFiltered(F) ? 'سفارشات (نتایج فیلتر)' : 'گزارش همه سفارشات' });
      });
      V.orders.refresh = () => tbl.render();
    },
  };

  /* ============ مشتریان ============ */
  const CF = { q: '' };
  V.customers = {
    title: 'مشتریان',
    mount(el) {
      el.innerHTML = head('مدیریت مشتریان', '', `<button class="btn" data-x="xlsx">${icon('download')} Excel مشتریان</button><button class="btn primary" data-x="new">${icon('plus')} مشتری جدید</button>`) +
        `<div class="card" style="margin-bottom:14px"><div class="searchbox">${icon('search')}<input type="search" id="cq" placeholder="جستجوی سریع نام مشتری…"></div></div><div id="cList"></div>`;
      const q = OB.$('#cq', el); q.value = CF.q;
      const rows = () => {
        const cs = Acc.customerStats(state.orders), n = OB.norm(CF.q);
        return state.customers.filter((c) => !n || OB.norm(c.name).includes(n) || OB.norm(c.phone).includes(n))
          .sort((a, b) => a.name.localeCompare(b.name, 'fa')).map((c) => ({ c, s: cs.get(c.id) || { count: 0, total: 0, paid: 0, remaining: 0 } }));
      };
      const draw = () => {
        const r = rows();
        OB.$('#cList', el).innerHTML = `<div class="tbl-wrap"><table class="tbl t-table"><thead><tr><th>ردیف</th><th>نام مشتری</th><th>تلفن</th><th>سفارشات</th><th class="n c-total">مجموع خرید</th><th class="n c-paid">مجموع پرداختی</th><th class="n c-rem">مانده / بدهی</th><th>عملیات</th></tr></thead><tbody>
          ${r.map(({ c, s }, i) => `<tr data-id="${c.id}"><td class="row-no">${OB.num(i + 1)}</td><td><b>${esc(c.name)}</b></td><td class="n" style="text-align:right">${c.phone ? OB.toFa(esc(c.phone)) : '—'}</td><td>${OB.num(s.count)}</td>
          <td class="n c-total">${OB.money(s.total)}</td><td class="n c-paid">${OB.money(s.paid)}</td><td class="n c-rem">${OB.money(s.remaining)}</td>
          <td class="act"><button class="icon-btn" data-c="rec" title="سوابق مالی و سفارشات">${icon('eye')}</button><button class="icon-btn" data-c="edit" title="ویرایش">${icon('edit')}</button><button class="icon-btn del" data-c="del" title="حذف">${icon('trash')}</button></td></tr>`).join('') || '<tr><td colspan="8" class="empty">مشتری یافت نشد.</td></tr>'}</tbody></table></div>`;
      };
      draw();
      q.addEventListener('input', OB.debounce(() => { CF.q = q.value; draw(); }, 150));
      el.addEventListener('click', (e) => {
        const x = e.target.closest('[data-x]'), b = e.target.closest('[data-c]');
        if (x) { if (x.dataset.x === 'new') A.customerForm(); else if (rows().length) OB.Export.customers(rows(), 'مشتریان'); else UI.toast('مشتری‌ای برای خروجی نیست.', 'warn'); }
        if (b) { const id = b.closest('tr').dataset.id, c = Store.customerById(id); ({ rec: () => A.customerRecords(id), edit: () => A.customerForm(c), del: () => A.deleteCustomer(c) })[b.dataset.c](); }
      });
      V.customers.refresh = draw;
    },
  };

  /* ============ گزارش‌ها ============ */
  const RP = { mode: 'week', off: 0, from: '', to: '' };
  function rpRange() {
    const t = J.today();
    if (RP.mode === 'week') { const r = J.weekRange(t, RP.off); return { ...r, label: 'هفتگی (شنبه تا جمعه)' }; }
    if (RP.mode === 'month') { const r = J.monthRange(t, RP.off); return { ...r, label: `ماهانه — ${J.MONTHS[r.m - 1]} ${OB.num(r.y)}` }; }
    if (RP.mode === 'all') return { from: '', to: '', label: 'کلی (همه سفارشات)' };
    return { from: RP.from, to: RP.to, label: 'بازه دلخواه' };
  }
  V.reports = {
    title: 'گزارش‌ها',
    mount(el) {
      el.innerHTML = head('گزارش‌های مالی', 'همه ارقام بر اساس سفارشات بازه انتخابی محاسبه می‌شوند') + `
        <div class="card filters"><div class="fbar" style="margin:0">
          <div class="tabs" id="rpTabs">${[['week', 'هفتگی'], ['month', 'ماهانه'], ['all', 'کلی'], ['custom', 'بازه دلخواه']].map(([k, l]) => `<button data-m="${k}" class="${RP.mode === k ? 'on' : ''}">${l}</button>`).join('')}</div>
          <span id="rpNav"></span><span class="grow"></span><b id="rpLabel"></b></div>
          <div class="fgrid" id="rpCustom" style="margin-top:10px;${RP.mode === 'custom' ? '' : 'display:none'}"><div class="field"><label class="f">از تاریخ</label><input class="jdate" id="rpFrom"></div><div class="field"><label class="f">تا تاریخ</label><input class="jdate" id="rpTo"></div></div></div>
        <div id="rpCards"></div>
        <div class="fbar" style="margin:0 0 12px"><button class="btn" data-x="xlsx">${icon('download')} خروجی Excel</button><button class="btn" data-x="pdf">${icon('file')} خروجی PDF</button><button class="btn" data-x="print">${icon('printer')} چاپ فاکتور تجمیعی</button></div>
        <div id="rpTbl"></div>`;
      UI.enhance(el);
      UI.setDate(OB.$('#rpFrom', el), RP.from); UI.setDate(OB.$('#rpTo', el), RP.to);
      const lines = () => { const r = rpRange(); return [r.label, ...(r.from || r.to ? [`از ${r.from ? J.fmt(r.from) : '…'} تا ${r.to ? J.fmt(r.to) : '…'}`] : [])]; };
      const list = () => { const r = rpRange(); return Acc.filter(Store.sorted(), { ...Acc.emptyFilters(), from: r.from, to: r.to }); };
      const tbl = OB.OrderTable(OB.$('#rpTbl', el), {
        getList: list, emptyText: 'در این بازه سفارشی ثبت نشده است.', onRow: A.rowAction,
        onBulk: (a, l) => A.bulkAction(a, l, 'گزارش-انتخاب‌شده', { title: 'سفارشات انتخاب‌شده', lines: lines() }),
        onRender: (l) => {
          const r = rpRange(), t = Acc.totals(l);
          OB.$('#rpLabel', el).textContent = r.label + (r.from || r.to ? ` | ${r.from ? J.fmt(r.from) : '…'} تا ${r.to ? J.fmt(r.to) : '…'}` : '');
          OB.$('#rpNav', el).innerHTML = (RP.mode === 'week' || RP.mode === 'month') ? `<button class="btn sm" data-nav="-1">${icon('chevR')} ${RP.mode === 'week' ? 'هفته قبل' : 'ماه قبل'}</button><button class="btn sm" data-nav="0">${RP.mode === 'week' ? 'هفته جاری' : 'ماه جاری'}</button><button class="btn sm" data-nav="1">${RP.mode === 'week' ? 'هفته بعد' : 'ماه بعد'} ${icon('chevL')}</button>` : '';
          OB.$('#rpCards', el).innerHTML = `<div class="cards c6">${stat('c-pri', 'box', OB.num(t.count), 'تعداد سفارشات')}${stat('c-blue', 'cash', OB.money(t.total), 'مجموع قیمت کل (تومان)')}${stat('c-green', 'check', OB.money(t.paid), 'مجموع پرداختی')}${stat('c-amber', 'alert', OB.money(t.remaining), 'مجموع مانده')}${stat('c-green', 'check', OB.num(t.settled), 'تسویه‌شده')}${stat('c-red', 'alert', OB.num(t.unsettled), 'تسویه‌نشده')}</div>`;
        },
      });
      tbl.render();
      el.addEventListener('click', (e) => {
        const m = e.target.closest('[data-m]'), n = e.target.closest('[data-nav]'), x = e.target.closest('[data-x]');
        if (m) { RP.mode = m.dataset.m; RP.off = 0; OB.$$('#rpTabs button', el).forEach((b) => b.classList.toggle('on', b === m)); OB.$('#rpCustom', el).style.display = RP.mode === 'custom' ? '' : 'none'; tbl.resetPage(); tbl.render(); }
        if (n) { RP.off = n.dataset.nav === '0' ? 0 : RP.off + +n.dataset.nav; tbl.resetPage(); tbl.render(); }
        if (x) {
          const l = list(), r = rpRange();
          if (x.dataset.x === 'xlsx') A.exportXlsx(l, `گزارش-${r.label.split(' ')[0]}`, [['گزارش', r.label], ...(r.from || r.to ? [['بازه', `${r.from ? J.fmt(r.from) : ''} تا ${r.to ? J.fmt(r.to) : ''}`]] : [])]);
          else if (x.dataset.x === 'pdf') A.exportPdf(l, { title: `گزارش ${r.label}`, lines: lines().slice(1) });
          else A.printOrders(l);
        }
      });
      el.addEventListener('change', (e) => {
        if (e.target.id === 'rpFrom' || e.target.id === 'rpTo') { RP.from = UI.getDate(OB.$('#rpFrom', el)) || ''; RP.to = UI.getDate(OB.$('#rpTo', el)) || ''; tbl.resetPage(); tbl.render(); }
      });
      V.reports.refresh = () => tbl.render();
    },
  };

  /* ============ پشتیبان‌گیری ============ */
  function reviewRestore(text, sourceLabel) {
    const v = OB.Backup.validate(text);
    if (!v.ok) return UI.alert('فایل پشتیبان نامعتبر', `<p>بازیابی انجام نشد و اطلاعات فعلی دست‌نخورده ماند:</p><ul>${v.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`);
    const s = v.summary, cur = Acc.totals(state.orders);
    return UI.confirm({
      title: 'خلاصه پشتیبان و تأیید بازیابی', danger: true, okText: 'جایگزین کن و بازیابی کن',
      message: `<p><b>${esc(sourceLabel || 'فایل پشتیبان')}</b> معتبر است:</p><div class="tbl-wrap" style="box-shadow:none"><table class="tbl t-table" style="min-width:0"><thead><tr><th></th><th>پشتیبان</th><th>اطلاعات فعلی</th></tr></thead><tbody>
        <tr><td>تاریخ تهیه</td><td>${s.createdAtJalali ? OB.toFa(esc(s.createdAtJalali)) : '—'}</td><td>—</td></tr>
        <tr><td>مشتریان</td><td>${OB.num(s.customers)}</td><td>${OB.num(state.customers.length)}</td></tr>
        <tr><td>سفارشات</td><td>${OB.num(s.orders)}</td><td>${OB.num(cur.count)}</td></tr>
        <tr><td>مجموع قیمت کل</td><td class="n">${OB.money(s.totals.total)}</td><td class="n">${OB.money(cur.total)}</td></tr>
        <tr><td>مجموع مانده</td><td class="n">${OB.money(s.totals.remaining)}</td><td class="n">${OB.money(cur.remaining)}</td></tr>
        <tr><td>لوگو و تنظیمات</td><td>${s.hasLogo ? 'دارد' : 'ندارد'} / دارد</td><td>—</td></tr></tbody></table></div>`,
      level: 'تمام اطلاعات فعلی با این پشتیبان جایگزین می‌شود. قبل از آن به‌طور خودکار از اطلاعات فعلی یک نسخه پشتیبان گرفته می‌شود.',
    }).then(async (ok) => {
      if (!ok) return;
      try { await UI.busy('در حال بازیابی اطلاعات…', () => OB.Backup.restore(v.data)); UI.toast('اطلاعات با موفقیت بازیابی شد.'); }
      catch (e) { UI.toast('خطا در بازیابی: ' + e.message, 'err'); }
    });
  }
  V.backup = {
    title: 'پشتیبان‌گیری',
    async mount(el) {
      const b = state.settings.backup, lastB = await OB.DB.kvGet('lastBackup', 0), snaps = await OB.Backup.listSnapshots();
      if (location.hash !== '#/backup') return;
      el.innerHTML = head('پشتیبان‌گیری و بازیابی', 'فرمت پشتیبان: JSON نسخه‌بندی‌شده (شامل مشتریان، سفارشات، لوگو و تنظیمات)') + `
        <div class="card" id="fldCard" style="margin-bottom:14px"></div>
        <div class="two"><div class="card"><h3 class="t-appHeading">${icon('download')} پشتیبان‌گیری دستی</h3><p class="hint">یک فایل JSON از کل اطلاعات روی دستگاه شما ذخیره می‌شود. آن را در جای امن (فلش، ایمیل، فضای ابری) نگه دارید.</p>
          <button class="btn primary" id="bkNow">${icon('download')} دانلود فایل پشتیبان</button><p class="hint" style="margin-top:10px">آخرین پشتیبان دانلودشده: ${lastB ? OB.fmtTime(lastB) : 'هنوز انجام نشده'}</p></div>
        <div class="card"><h3 class="t-appHeading">${icon('upload')} بازیابی از فایل</h3><div class="drop" id="drop">فایل پشتیبان (JSON) را اینجا رها کنید یا برای انتخاب کلیک کنید</div><input type="file" id="bkFile" accept=".json,application/json" hidden>
          <p class="hint">پیش از جایگزینی، فایل اعتبارسنجی و خلاصه آن نمایش داده می‌شود.</p></div></div>
        <div class="card" style="margin-top:14px"><h3 class="t-appHeading">${icon('refresh')} پشتیبان‌گیری خودکار (داخل مرورگر)</h3>
          <div class="grid3"><div class="field"><label class="chk"><input type="checkbox" id="bkAuto" ${b.auto ? 'checked' : ''}> فعال باشد</label></div>
          <div class="field"><label class="f">فاصله زمانی</label><select id="bkInt">${[5, 15, 30, 60, 180, 720].map((m) => `<option value="${m}" ${b.intervalMin === m ? 'selected' : ''}>هر ${OB.num(m)} دقیقه</option>`).join('')}</select></div>
          <div class="field"><label class="f">تعداد نسخه‌های نگهداری‌شده</label><select id="bkKeep">${[3, 5, 10, 20, 50].map((m) => `<option value="${m}" ${b.keep === m ? 'selected' : ''}>${OB.num(m)} نسخه</option>`).join('')}</select></div></div>
          <p class="hint">نسخه‌ها فقط در صورت وجود تغییر ساخته می‌شوند. برای محافظت از خرابی مرورگر/دیسک، حتماً به‌طور دوره‌ای فایل JSON هم دانلود کنید.</p>
          <button class="btn" id="bkSnap">${icon('save')} ساخت نسخه همین حالا</button>
          <div style="margin-top:12px">${snaps.length ? snaps.map((s) => `<div class="snap" data-id="${s.id}"><span class="badge ${s.kind === 'auto' ? 'credit' : s.kind === 'pre-restore' ? 'due' : 'settled'}">${{ auto: 'خودکار', 'pre-restore': 'قبل از بازیابی', manual: 'دستی' }[s.kind] || s.kind}</span><span>${OB.fmtTime(s.createdAt)}</span><span class="hint">${OB.num(s.orders)} سفارش، ${OB.num(s.customers)} مشتری، ${OB.num(Math.round(s.size / 1024))} کیلوبایت</span><span class="grow"></span>
            <button class="btn sm" data-s="dl">${icon('download')} دانلود</button><button class="btn sm" data-s="rs">${icon('undo')} بازیابی</button><button class="btn sm danger" data-s="del">${icon('trash')}</button></div>`).join('') : '<p class="hint">هنوز نسخه‌ای ساخته نشده است.</p>'}</div></div>`;
      const Fo = OB.Folder;
      const drawFolder = () => {
        const c = OB.$('#fldCard', el); if (!c) return;
        if (!Fo.supported) { c.innerHTML = `<h3 class="t-appHeading">${icon('db')} پوشه ذخیره‌سازی روی دیسک</h3><p class="hint">این قابلیت در نسخه دسکتاپ و مرورگرهای سازگار در دسترس است. از انتخاب پوشه برای نگهداری نسخه‌های پشتیبان استفاده کنید.</p>`; return; }
        const st = Fo.status, nm = Fo.handle ? esc(typeof Fo.handle === 'string' ? Fo.handle : Fo.handle.name) : '';
        c.innerHTML = `<h3 class="t-appHeading">${icon('db')} پوشه ذخیره‌سازی روی دیسک</h3>
          <p class="hint">مرورگرها اجازه نوشتن مسیر دستی (مثل <bdi>D:\\Accounting</bdi>) را نمی‌دهند؛ یک‌بار با دکمه زیر همان پوشه را انتخاب کنید (مثلاً Database در درایو D). برنامه خودش دو پوشه <b>Save</b> و <b>Backup</b> و فایل <b>settings.json</b> را داخل آن می‌سازد.</p>
          <div class="folder-tree"><div>📁 <bdi>${nm || 'Database'}</bdi></div><div style="--lv:22px">📁 <bdi>Save</bdi> — ذخیره خودکار (<bdi>data.json</bdi>) و ذخیره‌های دستی</div><div style="--lv:22px">📁 <bdi>Backup</bdi> — پشتیبان‌های اضطراری خودکار</div><div style="--lv:22px">📄 <bdi>settings.json</bdi> — تنظیمات و شخصی‌سازی‌ها (فونت‌ها، لوگو، اطلاعات مجموعه …)</div></div>
          <p style="margin:10px 0 6px">وضعیت: <span class="badge ${st === 'ready' ? 'settled' : st === 'none' ? 'credit' : 'due'}">${Fo.label[st]}</span>${nm ? ` — پوشه انتخاب‌شده: <b dir="ltr">${nm}</b>` : ''}${Fo.lastWrite ? ` — آخرین نوشتن: ${OB.fmtTime(Fo.lastWrite)}` : ''}</p>
          ${Fo.lastError ? `<div class="banner">${esc(Fo.lastError)}</div>` : ''}
          <div class="fbar"><button class="btn primary" data-f="pick">${icon('db')} ${Fo.handle ? 'تغییر پوشه' : 'انتخاب پوشه'}</button>
            ${st === 'needs-permission' ? `<button class="btn danger" data-f="reauth">اتصال مجدد (مجوز)</button>` : ''}
            ${Fo.handle ? `<button class="btn" data-f="now">${icon('save')} نوشتن همین حالا</button><button class="btn" data-f="loadset">${icon('upload')} بارگذاری settings.json</button><button class="btn" data-f="loaddata">${icon('upload')} بازیابی از Save/data.json</button><button class="btn danger" data-f="off">قطع اتصال</button>` : ''}</div>`;
      };
      V.backup.drawFolder = drawFolder; drawFolder();
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-f]'); if (!b) return; const a = b.dataset.f;
        try {
          if (a === 'pick') {
            if (Fo.handle && !(await UI.confirm({ title: 'تغییر پوشه', message: 'از این پس ذخیره‌ها در پوشه جدید نوشته می‌شود. فایل‌های پوشه قبلی دست‌نخورده می‌مانند.', okText: 'ادامه' }))) return;
            await Fo.choose(); await UI.busy('در حال نوشتن اطلاعات در پوشه…', async () => { await Fo.writeSave(true); await OB.Backup.createSnapshot('manual'); });
            UI.toast('پوشه متصل شد و اطلاعات نوشته شد.');
          } else if (a === 'reauth') { await Fo.check(true) && (await Fo.flush()); }
          else if (a === 'now') { await Fo.check(true); const ok = await UI.busy('در حال نوشتن…', () => Fo.writeSave(true)); UI.toast(ok ? 'ذخیره دستی در پوشه Save انجام شد.' : 'نوشتن ناموفق بود.', ok ? 'ok' : 'err'); }
          else if (a === 'off') { if (await UI.confirm({ title: 'قطع اتصال پوشه', message: 'ذخیره در پوشه متوقف می‌شود (اطلاعات داخل مرورگر همچنان ذخیره می‌شود). فایل‌های پوشه حذف نمی‌شوند.', okText: 'قطع اتصال' })) await Fo.disconnect(); }
          else if (a === 'loadset') {
            await Fo.check(true);
            if (await UI.confirm({ title: 'بارگذاری تنظیمات از فایل', danger: true, okText: 'جایگزین کن', message: 'تنظیمات فعلی (فونت‌ها، اطلاعات مجموعه، لوگو و …) با settings.json پوشه جایگزین می‌شود.' })) { await Fo.loadSettingsFile(); UI.toast('تنظیمات بارگذاری شد.'); }
          } else if (a === 'loaddata') {
            await Fo.check(true); const t = await Fo.read('Save', 'data.json');
            if (t == null) return UI.toast('فایل Save/data.json یافت نشد.', 'err');
            reviewRestore(t, 'Save/data.json');
          }
        } catch (err) { if (err && err.name === 'AbortError') return; UI.toast('خطا: ' + err.message, 'err'); }
        drawFolder();
      });
      const file = OB.$('#bkFile', el), drop = OB.$('#drop', el);
      OB.$('#bkNow', el).onclick = async () => { const n = OB.Backup.download(); await OB.DB.tx({ put: { kv: [{ key: 'lastBackup', value: Date.now() }] } }, { silentMeta: true }); UI.toast(`فایل ${n} دانلود شد.`); OB.App.render(); };
      const read = (f) => { if (!f) return; const r = new FileReader(); r.onload = () => reviewRestore(String(r.result), f.name); r.onerror = () => UI.toast('خواندن فایل ناموفق بود.', 'err'); r.readAsText(f); };
      drop.onclick = () => file.click(); file.onchange = () => { read(file.files[0]); file.value = ''; };
      drop.ondragover = (e) => { e.preventDefault(); }; drop.ondrop = (e) => { e.preventDefault(); read(e.dataTransfer.files[0]); };
      const saveB = () => Store.setSettings({ backup: { auto: OB.$('#bkAuto', el).checked, intervalMin: +OB.$('#bkInt', el).value, keep: +OB.$('#bkKeep', el).value } }).then(() => UI.toast('تنظیمات پشتیبان‌گیری ذخیره شد.', 'ok', { ms: 1500 }));
      ['#bkAuto', '#bkInt', '#bkKeep'].forEach((s) => (OB.$(s, el).onchange = saveB));
      OB.$('#bkSnap', el).onclick = async () => { await OB.Backup.createSnapshot('manual'); UI.toast('نسخه پشتیبان ساخته شد.'); OB.App.render(); };
      el.onclick = async (e) => {
        const bt = e.target.closest('[data-s]'); if (!bt) return;
        const id = bt.closest('.snap').dataset.id, s = await OB.DB.get('snapshots', id); if (!s) return;
        if (bt.dataset.s === 'dl') OB.download(new Blob([s.json], { type: 'application/json' }), `snapshot-${s.createdAt}.json`);
        else if (bt.dataset.s === 'rs') reviewRestore(s.json, 'نسخه ذخیره‌شده ' + OB.fmtTime(s.createdAt));
        else if (await UI.confirm({ title: 'حذف نسخه پشتیبان', message: 'این نسخه ذخیره‌شده حذف شود؟', danger: true, okText: 'حذف' })) { await OB.Backup.deleteSnapshot(id); OB.App.render(); }
      };
    },
  };

  /* ============ تنظیمات ============ */
  function resizeLogo(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = () => rej(new Error('خواندن فایل ناموفق بود'));
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => rej(new Error('فایل تصویر معتبر نیست'));
        img.onload = () => {
          const k = Math.min(1, 400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          let out = c.toDataURL('image/png'); if (out.length > 400000) out = c.toDataURL('image/jpeg', 0.88);
          res(out);
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  V.settings = {
    title: 'تنظیمات',
    mount(el) {
      const s = state.settings, bz = s.biz;
      const groups = ['نرم‌افزار', 'فاکتور'];
      el.innerHTML = head('تنظیمات', '') + `
        <div class="card"><h3 class="t-appHeading">اطلاعات مجموعه (درج در فاکتور)</h3>
          <div class="grid2"><div><div class="field"><label class="f">نام مجموعه / کسب‌وکار</label><input type="text" id="bName"></div>
            <div class="field"><label class="f">شماره تماس اصلی</label><input type="tel" class="ltr" id="bPhone"></div>
            <div class="field"><label class="f">شماره‌های تماس دیگر (هر شماره در یک خط)</label><textarea id="bPhones"></textarea></div></div>
          <div><div class="field"><label class="f">آدرس</label><textarea id="bAddr"></textarea></div><div class="field"><label class="f">سایر اطلاعات (وب‌سایت، شبکه اجتماعی، کد اقتصادی…)</label><textarea id="bExtra"></textarea></div></div></div>
          <div class="grid2"><div class="field"><label class="f">یادداشت پیش‌فرض فاکتور (در همه فاکتورها)</label><textarea id="bNote"></textarea></div><div class="field"><label class="f">متن پایین فاکتور</label><textarea id="bFoot"></textarea></div></div>
          <div class="fbar" style="align-items:flex-start;margin-bottom:12px"><div class="logo-prev" id="logoPrev"></div><div><div class="btn-row" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="logoPick">${icon('upload')} <span id="logoLbl"></span></button><button class="btn danger" id="logoDel">${icon('trash')} حذف لوگو</button></div><p class="hint">تصویر PNG یا JPG (به‌صورت خودکار کوچک‌سازی می‌شود).</p></div><input type="file" id="logoFile" accept="image/*" hidden></div>
          <div class="fbar"><button class="btn primary" id="bSave">${icon('save')} ذخیره اطلاعات مجموعه</button><button class="btn danger" id="bClear">حذف همه اطلاعات مجموعه</button><button class="btn danger" id="wipeAllBtn">${icon('trash')} حذف کامل داده‌ها</button><button class="btn warn" id="cleanupBtn">${icon('refresh')} پاک‌سازی فایل‌های اضافی</button><button class="btn" id="invPrev">${icon('eye')} پیش‌نمایش فاکتور</button></div></div>
        <div class="card" style="margin-top:14px"><h3 class="t-appHeading">تنظیمات مالی</h3><label class="chk"><input type="checkbox" id="fOver" ${s.fin.allowOverpay ? 'checked' : ''}> اجازه اضافه‌پرداخت (پرداختی بیشتر از قیمت کل؛ مانده به‌صورت منفی/اعتبار نمایش داده می‌شود)</label>
          <p class="hint">پیش‌فرض: غیرفعال. واحد پول: تومان.</p></div>
        <div class="card" style="margin-top:14px"><div class="fbar" style="margin:0 0 6px"><h3 class="t-appHeading" style="margin:0">تایپوگرافی (هر بخش مستقل)</h3><span class="grow"></span><button class="btn sm" id="tAll">بازنشانی همه</button></div>
          <p class="hint">تغییر هر ردیف فقط همان بخش را عوض می‌کند و بلافاصله ذخیره می‌شود. «Vazirmatn» همراه برنامه است؛ سایر فونت‌ها در صورت نصب بودن روی دستگاه اعمال می‌شوند.</p>
          ${groups.map((g) => `<h4 style="margin:16px 0 0">${g === 'فاکتور' ? 'فاکتور چاپی' : 'ظاهر نرم‌افزار'}</h4>${OB.TYPO.filter((t) => t.g === g).map((t) => { const v = s.typo[t.k]; return `<div class="typo-row" data-k="${t.k}"><b>${t.label}</b>
            <select data-t="ff">${OB.FONTS.map((f) => `<option ${v.ff === f ? 'selected' : ''}>${f}</option>`).join('')}</select><input type="number" data-t="fs" min="7" max="64" value="${v.fs}" title="اندازه (پیکسل)">
            <select data-t="fw">${OB.WEIGHTS.map(([w, l]) => `<option value="${w}" ${+v.fw === w ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn sm" data-t="reset">بازنشانی</button>
            <div class="pv" style="font-family:'${v.ff}',Vazirmatn,sans-serif;font-size:${v.fs}px;font-weight:${v.fw}">نمونه متن فارسی — ۱۲۳٬۴۵۶ تومان</div></div>`; }).join('')}`).join('')}</div>`;
      OB.$('#bName', el).value = bz.name; OB.$('#bPhone', el).value = bz.phone; OB.$('#bPhones', el).value = bz.phones; OB.$('#bAddr', el).value = bz.address;
      OB.$('#bExtra', el).value = bz.extra; OB.$('#bNote', el).value = bz.invoiceNote; OB.$('#bFoot', el).value = bz.footer;
      const logo = () => { const l = state.settings.biz.logo; OB.$('#logoPrev', el).innerHTML = l ? `<img src="${l}" alt="">` : '<span class="hint">بدون لوگو</span>'; OB.$('#logoLbl', el).textContent = l ? 'تغییر لوگو' : 'بارگذاری لوگو'; OB.$('#logoDel', el).style.display = l ? '' : 'none'; };
      logo();
      const file = OB.$('#logoFile', el);
      OB.$('#logoPick', el).onclick = () => file.click();
      file.onchange = async () => { const f = file.files[0]; file.value = ''; if (!f) return; try { const d = await resizeLogo(f); await Store.setSettings({ biz: { logo: d } }); logo(); UI.toast('لوگو ذخیره شد.'); } catch (e) { UI.toast(e.message, 'err'); } };
      OB.$('#logoDel', el).onclick = async () => { if (await UI.confirm({ title: 'حذف لوگو', message: 'لوگو از فاکتورهای بعدی حذف می‌شود. ادامه می‌دهید؟', danger: true, okText: 'حذف لوگو' })) { await Store.setSettings({ biz: { logo: '' } }); logo(); UI.toast('لوگو حذف شد.', 'warn'); } };
      OB.$('#bSave', el).onclick = async () => {
        try { await Store.setSettings({ biz: { name: OB.$('#bName', el).value.trim(), phone: OB.$('#bPhone', el).value.trim(), phones: OB.$('#bPhones', el).value.trim(), address: OB.$('#bAddr', el).value.trim(), extra: OB.$('#bExtra', el).value.trim(), invoiceNote: OB.$('#bNote', el).value.trim(), footer: OB.$('#bFoot', el).value.trim() } }); UI.toast('اطلاعات مجموعه ذخیره شد؛ در فاکتورهای بعدی اعمال می‌شود.'); } catch (e) { UI.toast('خطا: ' + e.message, 'err'); }
      };
      OB.$('#bClear', el).onclick = async () => { if (await UI.confirm({ title: 'حذف اطلاعات مجموعه', message: 'نام، تلفن‌ها، آدرس، توضیحات و لوگوی مجموعه حذف می‌شود و فاکتورهای بعدی بدون این اطلاعات چاپ می‌شوند.', danger: true, okText: 'حذف همه' })) { await Store.resetBusiness(); OB.App.render(); UI.toast('اطلاعات مجموعه حذف شد.', 'warn'); } };
      OB.$('#wipeAllBtn', el).onclick = () => A.wipeAll();
      OB.$('#cleanupBtn', el).onclick = () => A.cleanup();
      OB.$('#invPrev', el).onclick = () => {
        const o = Store.sorted()[0] || { id: 'x', no: 1, date: J.today(), customerName: 'نمونه مشتری', size: 'A4', title: 'نمونه سفارش', total: 10000000, paid: 4000000, note: '' };
        UI.modal({ title: 'پیش‌نمایش فاکتور (A5)', size: 'md', body: `<div class="sheet A5" style="box-shadow:none;border:1px solid var(--line);margin:0 auto">${OB.Print.invoice(o, state.settings)}</div>` });
      };
      OB.$('#fOver', el).onchange = (e) => Store.setSettings({ fin: { allowOverpay: e.target.checked } }).then(() => UI.toast('ذخیره شد.', 'ok', { ms: 1500 }));
      const saveT = OB.debounce((k, v) => Store.setSettings({ typo: { [k]: v } }), 250);
      el.addEventListener('change', (e) => {
        const t = e.target.dataset.t, row = e.target.closest('.typo-row'); if (!row || !t || t === 'reset') return;
        const k = row.dataset.k, v = { ff: OB.$('[data-t=ff]', row).value, fs: Math.min(64, Math.max(7, +OB.$('[data-t=fs]', row).value || 12)), fw: +OB.$('[data-t=fw]', row).value };
        OB.$('.pv', row).style.cssText = `font-family:'${v.ff}',Vazirmatn,sans-serif;font-size:${v.fs}px;font-weight:${v.fw}`; saveT(k, v);
      });
      el.addEventListener('click', async (e) => {
        const r = e.target.closest('[data-t=reset]');
        if (r) { const k = r.closest('.typo-row').dataset.k, d = OB.typoDefaults()[k]; await Store.setSettings({ typo: { [k]: d } }); OB.App.render(); UI.toast('بخش بازنشانی شد.', 'ok', { ms: 1500 }); }
      });
      OB.$('#tAll', el).onclick = async () => { if (await UI.confirm({ title: 'بازنشانی تایپوگرافی', message: 'تنظیمات فونت و اندازه همه بخش‌ها به حالت پیش‌فرض برمی‌گردد.', okText: 'بازنشانی' })) { await Store.setSettings({ typo: OB.typoDefaults() }); OB.App.render(); } };
    },
  };

  OB.Views = V;
})(window.OB);