/* فرم‌ها و عملیات مشترک (ثبت/ویرایش/حذف/چاپ/خروجی) */
window.OB = window.OB || {};
(function (OB) {
  const { esc, icon, Acc, J, UI, Store, state } = OB;
  const A = {};

  /* ---------------- بازنشانی کارخانه‌ای ---------------- */
  A.wipeAll = async () => {
    const ok = await UI.confirm({
      title: 'بازنشانی به تنظیمات کارخانه',
      danger: true,
      okText: 'بله، همه‌چیز حذف شود',
      cancelText: 'انصراف',
      message: `<p>این عملیات برنامه را به وضعیت اجرای اول برمی‌گرداند و موارد زیر را حذف می‌کند:</p>
        <ul>
          <li>تمام سفارش‌ها، مشتریان و نسخه‌های پشتیبان داخل مرورگر</li>
          <li>تمام تنظیمات برنامه، از جمله اطلاعات مجموعه، لوگو، تنظیمات فاکتور، مالی و فونت‌ها</li>
          <li>فایل‌های متعلق به برنامه در پوشهٔ انتخاب‌شده: پوشه‌های <b>Save</b> و <b>Backup</b> و فایل <b>settings.json</b></li>
        </ul>
        <p><b>سایر فایل‌ها و پوشه‌های موجود در پوشهٔ انتخاب‌شده حذف نمی‌شوند.</b></p>`,
      level: 'این عملیات قابل بازگردانی نیست و برنامه پس از آن مانند بار اول اجرا می‌شود.',
    });
    if (!ok) return;
    try {
      await UI.busy('در حال بازنشانی کارخانه‌ای…', () => Store.wipeAllData());
      UI.toast('بازنشانی کارخانه‌ای انجام شد؛ برنامه به تنظیمات اولیه برگشت.', 'warn');
    } catch (e) {
      UI.toast('بازنشانی کامل نشد: ' + e.message, 'err');
    }
  };

  /* ---------------- پاک‌سازی فایل‌های اضافی (فقط IndexedDB، بدون لمس پوشه) ---------------- */
  A.cleanup = async () => {
    const snaps = (await OB.Backup.listSnapshots()).length;
    const ok = await UI.confirm({
      title: 'پاک‌سازی فایل‌های اضافی',
      okText: 'پاک‌سازی',
      cancelText: 'انصراف',
      message: `<p>فقط زباله‌های داخلی مرورگر حذف می‌شوند:</p>
        <ul>
          <li>${OB.num(snaps)} نسخه پشتیبان داخلی (IndexedDB)</li>
          <li>زمان‌های ذخیره‌شده قبلی (lastSaved / lastBackup)</li>
        </ul>
        <p><b>سفارشات، مشتریان، تنظیمات و پوشهٔ انتخاب‌شدهٔ کاربر دست‌نخورده می‌مانند.</b></p>`,
      level: 'این دکمه برای رفع اشکال و حذف فایل‌های اضافی احتمالی است. دادهٔ اصلی آسیب نمی‌بیند.',
    });
    if (!ok) return;
    try {
      await UI.busy('در حال پاک‌سازی…', () => Store.cleanupLeftovers());
      UI.toast('فایل‌های اضافی حذف شد.', 'warn');
    } catch (e) {
      UI.toast('خطا در پاک‌سازی: ' + e.message, 'err');
    }
  };

  const sumLine = (t) => `<div class="sumbar"><div class="chip"><b>${OB.num(t.count)}</b><span>سفارش</span></div>
    <div class="chip b"><b>${OB.money(t.total)}</b><span>مجموع قیمت کل</span></div><div class="chip g"><b>${OB.money(t.paid)}</b><span>پرداختی</span></div>
    <div class="chip a"><b>${OB.money(t.remaining)}</b><span>مانده (تومان)</span></div></div>`;
  A.sumLine = sumLine;

  function setErrors(root, errs) {
    root.querySelectorAll('.field').forEach((f) => { f.classList.remove('has-err'); const e = f.querySelector('.err'); if (e) e.textContent = ''; });
    for (const [k, msg] of Object.entries(errs)) {
      const inp = root.querySelector(`[name="${k}"]`); if (!inp) continue;
      const f = inp.closest('.field'); f.classList.add('has-err');
      let e = f.querySelector('.err'); if (!e) { e = document.createElement('div'); e.className = 'err'; f.appendChild(e); } e.textContent = msg;
    }
    const first = root.querySelector('.has-err input,.has-err select'); first && first.focus();
  }
  const kvHTML = (rows) => `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;

  /* ---------------- سفارش: ثبت و ویرایش ---------------- */
  A.orderForm = (order, preset = {}) => {
    const edit = !!order;
    const m = UI.modal({
      title: edit ? `ویرایش سفارش ${OB.num(order.no || '')}` : 'ثبت سفارش جدید', size: 'md', dismiss: false,
      body: `<form id="ordForm" novalidate autocomplete="off">
        <div class="grid2"><div class="field"><label class="f">تاریخ (شمسی)</label><input class="jdate" name="date"></div>
          <div class="field"><label class="f">نام مشتری</label><input type="text" name="customerName" placeholder="چند حرف بنویسید یا از فهرست انتخاب کنید"></div></div>
        <div class="grid2"><div class="field"><label class="f">نام سفارش</label><input type="text" name="title"></div>
          <div class="field"><label class="f">سایز</label><input type="text" name="size" list="dlSize"><datalist id="dlSize">${Store.sizes().map((s) => `<option value="${esc(s)}">`).join('')}</datalist></div></div>
        <div class="grid3"><div class="field"><label class="f">قیمت کل (تومان)</label><input type="text" class="money" name="total" placeholder="۰"></div>
          <div class="field"><label class="f">مبلغ پرداختی (تومان)</label><input type="text" class="money" name="paid" placeholder="۰"></div>
          <div class="field"><label class="f" id="remLbl">مانده حساب (خودکار)</label><div class="ro" id="remVal">۰ تومان</div></div></div>
        <div class="field"><label class="f">توضیحات / یادداشت</label><textarea name="note"></textarea></div></form>`,
      footer: `<button class="btn primary" type="submit" form="ordForm">${icon('check')} بررسی و ثبت</button><button class="btn" data-close>انصراف</button>`,
    });
    const f = m.$('#ordForm'), g = (n) => f.elements[n];
    UI.combo(g('customerName'), () => state.customers.slice().sort((a, b) => a.name.localeCompare(b.name, 'fa')));
    UI.setDate(g('date'), order ? order.date : preset.date || J.today());
    g('customerName').value = order ? order.customerName : preset.customerName || '';
    g('title').value = order ? order.title : ''; g('size').value = order ? order.size : '';
    UI.setMoney(g('total'), order ? order.total : null); UI.setMoney(g('paid'), order ? order.paid : null);
    g('note').value = order ? order.note || '' : '';
    const live = () => {
      const t = OB.parseMoney(g('total').value), p = OB.parseMoney(g('paid').value);
      if (Number.isNaN(t) || Number.isNaN(p)) { m.$('#remVal').textContent = '—'; return; }
      const r = t - p; m.$('#remLbl').textContent = r < 0 ? 'اضافه‌پرداخت (اعتبار)' : 'مانده حساب (خودکار)';
      m.$('#remVal').textContent = OB.moneyT(Math.abs(r));
    };
    f.addEventListener('input', live); live();
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = {
        date: UI.getDate(g('date')) || '', customerName: g('customerName').value.replace(/\s+/g, ' ').trim(), title: g('title').value.trim(), size: g('size').value.trim(),
        total: OB.parseMoney(g('total').value), paid: OB.parseMoney(g('paid').value), note: g('note').value.trim(),
      };
      const errs = Acc.validate(d, { allowOverpay: state.settings.fin.allowOverpay });
      if (UI.getDate(g('date')) === null) errs.date = 'تاریخ شمسی نامعتبر است (نمونه: ۱۴۰۵/۰۹/۲۷).';
      if (Object.keys(errs).length) return setErrors(f, errs);
      setErrors(f, {});
      const newCust = !Store.findCustomerByName(d.customerName);
      let html, changed = true;
      if (!edit) {
        const dup = state.orders.find((o) => o.date === d.date && OB.norm(o.customerName) === OB.norm(d.customerName) && OB.norm(o.title) === OB.norm(d.title) && OB.norm(o.size) === OB.norm(d.size) && o.total === d.total);
        html = `<p>اطلاعات سفارش را بررسی و تأیید کنید:</p>${kvHTML([['تاریخ', J.fmt(d.date)], ['مشتری', esc(d.customerName) + (newCust ? ' <span class="badge credit">مشتری جدید</span>' : '')], ['نام سفارش', esc(d.title)], ['سایز', esc(d.size) || '—'], ['قیمت کل', OB.moneyT(d.total)], ['پرداختی', OB.moneyT(d.paid)], ['مانده', `<span class="r-due">${OB.moneyT(d.total - d.paid)}</span>`]])}
          ${dup ? `<div class="c-level">هشدار: سفارش مشابهی با همین تاریخ، مشتری، عنوان و مبلغ قبلاً ثبت شده است (ممکن است تکراری باشد).</div>` : ''}`;
      } else {
        const fields = [['تاریخ', J.fmt(order.date), J.fmt(d.date)], ['مشتری', order.customerName, d.customerName], ['نام سفارش', order.title, d.title], ['سایز', order.size || '—', d.size || '—'],
          ['قیمت کل', OB.moneyT(order.total), OB.moneyT(d.total)], ['پرداختی', OB.moneyT(order.paid), OB.moneyT(d.paid)], ['توضیحات', order.note || '—', d.note || '—']];
        const diff = fields.filter((x) => x[1] !== x[2]);
        changed = diff.length > 0;
        const fin = d.total !== order.total || d.paid !== order.paid;
        html = `<p>تغییرات زیر اعمال می‌شود:</p><table class="diff">${diff.map(([k, a, b]) => `<tr><td>${k}</td><td class="old">${esc(a)}</td><td>←</td><td class="new">${esc(b)}</td></tr>`).join('')}</table>
          ${fin ? `<div class="c-level">اطلاعات مالی تغییر می‌کند؛ مانده جدید: ${OB.moneyT(d.total - d.paid)}</div>` : ''}${newCust ? '<p class="hint">این نام در فهرست مشتریان نیست و به‌عنوان مشتری جدید ثبت می‌شود.</p>' : ''}`;
      }
      if (!changed) { UI.toast('تغییری برای ثبت وجود ندارد.', 'warn'); return m.close(); }
      if (!(await UI.confirm({ title: edit ? 'تأیید ویرایش سفارش' : 'تأیید نهایی ثبت سفارش', message: html, okText: edit ? 'تأیید و ذخیره' : 'تأیید و ثبت', cancelText: 'بازگشت به فرم' }))) return;
      try { await Store.saveOrder(d, order && order.id); m.close(); UI.toast(edit ? 'سفارش ویرایش شد.' : 'سفارش ثبت شد.'); }
      catch (err) { if (err.fields) setErrors(f, err.fields); else UI.toast('خطا در ذخیره‌سازی: ' + err.message, 'err'); }
    });
    return m;
  };

  /* ---------------- دریافتی جدید ---------------- */
  A.payForm = (o) => {
    const m = UI.modal({
      title: 'ثبت دریافتی سفارش', size: 'sm', dismiss: false,
      body: `<p class="hint">برای دریافت وجه جدید، «مبلغ پرداختی» همین سفارش به‌روز می‌شود و هیچ رکورد جدیدی ساخته نمی‌شود.</p>
        ${kvHTML([['سفارش', esc(o.title)], ['مشتری', esc(o.customerName)], ['قیمت کل', OB.moneyT(o.total)], ['پرداختی فعلی', OB.moneyT(o.paid)], ['مانده فعلی', OB.moneyT(o.total - o.paid)]])}<hr style="border:0;border-top:1px solid var(--line);margin:14px 0">
        <form id="payForm" novalidate><div class="field"><label class="f">مبلغ دریافتی جدید (تومان)</label><input type="text" class="money" name="add" placeholder="۰"><div class="err"></div></div>
        <button type="button" class="btn sm" id="fullPay">تسویه کامل (${OB.money(Math.max(0, o.total - o.paid))})</button>
        <div class="field" style="margin-top:12px"><label class="f">مبلغ پرداختی جدید (کل)</label><input type="text" class="money" name="paid"><div class="err"></div></div>
        <div class="ro" id="payRem"></div></form>`,
      footer: `<button class="btn primary" type="submit" form="payForm">${icon('check')} ذخیره</button><button class="btn" data-close>انصراف</button>`,
    });
    const f = m.$('#payForm'), g = (n) => f.elements[n];
    UI.setMoney(g('paid'), o.paid);
    const upd = () => { const p = OB.parseMoney(g('paid').value); m.$('#payRem').textContent = Number.isNaN(p) ? '—' : `مانده جدید: ${OB.moneyT(o.total - p)}`; };
    g('add').addEventListener('input', () => { const a = OB.parseMoney(g('add').value); if (!Number.isNaN(a)) UI.setMoney(g('paid'), o.paid + a); upd(); });
    g('paid').addEventListener('input', () => { const p = OB.parseMoney(g('paid').value); if (!Number.isNaN(p)) UI.setMoney(g('add'), p - o.paid > 0 ? p - o.paid : null); upd(); });
    m.$('#fullPay').onclick = () => { UI.setMoney(g('paid'), o.total); UI.setMoney(g('add'), Math.max(0, o.total - o.paid)); upd(); };
    upd();
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const p = OB.parseMoney(g('paid').value);
      if (Number.isNaN(p)) return setErrors(f, { paid: 'مبلغ نامعتبر است.' });
      if (p === o.paid) { UI.toast('مبلغ پرداختی تغییری نکرده است.', 'warn'); return; }
      if (p > o.total && !state.settings.fin.allowOverpay) return setErrors(f, { paid: 'مبلغ پرداختی نمی‌تواند از قیمت کل بیشتر باشد.' });
      if (p < o.paid && !(await UI.confirm({ title: 'کاهش مبلغ پرداختی', message: `مبلغ پرداختی از ${OB.moneyT(o.paid)} به ${OB.moneyT(p)} کاهش می‌یابد. ادامه می‌دهید؟`, danger: true, okText: 'بله، کاهش بده' }))) return;
      try { await Store.setPaid(o.id, p); m.close(); UI.toast(`پرداختی به‌روز شد؛ مانده: ${OB.moneyT(o.total - p)}`); }
      catch (err) { err.fields ? setErrors(f, err.fields) : UI.toast('خطا: ' + err.message, 'err'); }
    });
  };

  /* ---------------- جزئیات سفارش ---------------- */
  A.orderDetail = (o) => {
    const c = Store.customerById(o.customerId), s = Acc.status(o);
    const m = UI.modal({
      title: `جزئیات سفارش ${OB.num(o.no || '')}`, size: 'md',
      body: kvHTML([['شماره فاکتور', OB.num(o.no || '—')], ['تاریخ', J.fmtLong(o.date)], ['مشتری', esc(o.customerName) + (c ? '' : ' <span class="hint">(حذف‌شده از فهرست)</span>')], ['تلفن مشتری', c && c.phone ? OB.toFa(esc(c.phone)) : '—'],
        ['نام سفارش', esc(o.title)], ['سایز', esc(o.size) || '—'], ['قیمت کل', OB.moneyT(o.total)], ['پرداختی', OB.moneyT(o.paid)], ['مانده حساب', `<b>${OB.moneyT(o.total - o.paid)}</b>`],
        ['وضعیت', `<span class="badge ${s}">${Acc.statusLabel[s]}</span>`], ['توضیحات', esc(o.note) || '—'], ['ثبت', OB.fmtTime(o.createdAt)], ['آخرین ویرایش', OB.fmtTime(o.updatedAt)]]),
      footer: `<button class="btn primary" data-a="edit">${icon('edit')} ویرایش</button><button class="btn" data-a="pay">${icon('cash')} ثبت دریافتی</button><button class="btn" data-a="print">${icon('printer')} چاپ فاکتور</button><button class="btn" data-close>بستن</button>`,
    });
    m.wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return; m.close();
      const cur = state.orders.find((x) => x.id === o.id) || o;
      ({ edit: A.orderForm, pay: A.payForm, print: (x) => A.printOrders([x]) })[b.dataset.a](cur);
    });
  };

  /* ---------------- تأیید گروهی ---------------- */
  A.bulkConfirm = ({ title, verb, list, danger, okText, extra = '' }) => UI.confirm({
    title, danger, okText: okText || 'ادامه',
    message: `<p>${verb} برای <b>${OB.num(list.length)}</b> سفارش انجام می‌شود:</p>${sumLine(Acc.totals(list))}${extra}`,
  });

  /* ---------------- حذف سفارش ---------------- */
  A.deleteOrders = async (list) => {
    if (!list.length) return;
    const one = list.length === 1;
    const ok = await UI.confirm({
      title: one ? 'حذف سفارش' : 'حذف گروهی سفارشات', danger: true, okText: one ? 'حذف سفارش' : `حذف ${OB.num(list.length)} سفارش`,
      message: one ? `سفارش «${esc(list[0].title)}» مربوط به ${esc(list[0].customerName)} (${J.fmt(list[0].date)}) حذف می‌شود.${list[0].total - list[0].paid > 0 ? `<br>توجه: این سفارش ${OB.moneyT(list[0].total - list[0].paid)} مانده دارد.` : ''}`
        : `<b>${OB.num(list.length)}</b> سفارش حذف می‌شود:${sumLine(Acc.totals(list))}`,
      level: 'این عملیات از آمار و گزارش‌ها حذف می‌کند و شماره ردیف‌ها دوباره مرتب می‌شوند. بلافاصله پس از حذف، فرصت «بازگردانی» دارید.',
    });
    if (!ok) return;
    try {
      const removed = await Store.removeOrders(list.map((o) => o.id));
      UI.toast(`${OB.num(removed.length)} سفارش حذف شد.`, 'warn', { action: { label: 'بازگردانی', fn: async () => { await Store.restoreOrders(removed); UI.toast('سفارشات بازگردانی شد.'); } } });
    } catch (e) { UI.toast('خطا در حذف: ' + e.message, 'err'); }
  };

  /* ---------------- چاپ فاکتور ---------------- */
  A.printOrders = (list) => {
    if (!list.length) return UI.toast('سفارشی برای چاپ وجود ندارد.', 'warn');
    if (list.length === 1) return OB.Print.run(OB.Print.separate(list, state.settings), 'A5');
    const m = UI.modal({
      title: 'چاپ فاکتور', size: 'md',
      body: `<p>خلاصه عملیات:</p>${sumLine(Acc.totals(list))}
        <label class="chk" style="margin:6px 0"><input type="radio" name="pm" value="stmt" checked> فاکتور تجمیعی (جدول همه سفارشات + جمع کل، سایز A5)</label><br>
        <label class="chk" style="margin:6px 0"><input type="radio" name="pm" value="sep"> فاکتور جداگانه برای هر سفارش (هر سفارش یک صفحه A5) + صفحه جمع کل</label>
        ${list.length > 300 ? '<div class="c-level">تعداد زیاد است؛ حالت جداگانه ممکن است چند صد صفحه تولید کند.</div>' : ''}`,
      footer: `<button class="btn primary" data-go>${icon('printer')} ادامه و پیش‌نمایش</button><button class="btn" data-close>انصراف</button>`,
    });
    m.$('[data-go]').onclick = () => {
      const mode = m.$('input[name=pm]:checked').value; m.close();
      UI.busy('در حال آماده‌سازی فاکتورها…', async () => {
        OB.Print.run(mode === 'sep' ? OB.Print.separate(list, state.settings) : OB.Print.statement(list, state.settings), 'A5');
      });
    };
  };

  /* ---------------- خروجی‌ها ---------------- */
  A.exportXlsx = async (list, name, head = []) => {
    if (!list.length) return UI.toast('داده‌ای برای خروجی وجود ندارد.', 'warn');
    if (list.length > 1 && !head.length && !(await A.bulkConfirm({ title: 'خروجی Excel', verb: 'خروجی Excel', list, okText: 'دریافت فایل' }))) return;
    try { await UI.busy('در حال ساخت فایل Excel…', async () => OB.Export.orders(list, name, head)); UI.toast('فایل Excel آماده شد.'); }
    catch (e) { UI.toast('خطا در ساخت Excel: ' + e.message, 'err'); }
  };
  A.exportPdf = async (list, { title, lines = [] }) => {
    if (!list.length) return UI.toast('داده‌ای برای خروجی وجود ندارد.', 'warn');
    OB.Print.run(OB.Print.report(list, state.settings, { title, lines }), 'A4 landscape');
  };

  /* ---------------- مشتری ---------------- */
  A.customerForm = (c) => {
    const edit = !!c;
    const m = UI.modal({
      title: edit ? 'ویرایش مشتری' : 'ثبت مشتری جدید', size: 'sm', dismiss: false,
      body: `<form id="cForm" novalidate autocomplete="off"><div class="field"><label class="f">نام مشتری</label><input type="text" name="name"></div>
        <div class="field"><label class="f">شماره تماس</label><input type="tel" class="ltr" name="phone"></div>
        <div class="field"><label class="f">آدرس</label><input type="text" name="address"></div>
        <div class="field"><label class="f">یادداشت</label><textarea name="note"></textarea></div></form>`,
      footer: `<button class="btn primary" type="submit" form="cForm">${icon('check')} ${edit ? 'ذخیره تغییرات' : 'ثبت مشتری'}</button><button class="btn" data-close>انصراف</button>`,
    });
    const f = m.$('#cForm');
    if (c) { f.name.value = c.name; f.phone.value = c.phone || ''; f.address.value = c.address || ''; f.note.value = c.note || ''; }
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = { name: f.name.value, phone: f.phone.value, address: f.address.value, note: f.note.value };
      if (edit && OB.norm(d.name) !== OB.norm(c.name)) {
        const n = state.orders.filter((o) => o.customerId === c.id).length;
        if (n && !(await UI.confirm({ title: 'تغییر نام مشتری', message: `نام مشتری در ${OB.num(n)} سفارش ثبت‌شده نیز به‌روز می‌شود. ادامه می‌دهید؟`, okText: 'بله، تغییر بده' }))) return;
      }
      try { await Store.saveCustomer(d, c && c.id); m.close(); UI.toast(edit ? 'مشتری ویرایش شد.' : 'مشتری ثبت شد.'); }
      catch (err) { err.fields ? setErrors(f, err.fields) : UI.toast('خطا: ' + err.message, 'err'); }
    });
  };

  A.deleteCustomer = async (c) => {
    const linked = state.orders.filter((o) => o.customerId === c.id), t = Acc.totals(linked);
    const ok = await UI.confirm({
      title: 'حذف مشتری', danger: true, okText: 'حذف مشتری',
      message: linked.length
        ? `«${esc(c.name)}» دارای <b>${OB.num(linked.length)}</b> سفارش است (مجموع ${OB.moneyT(t.total)}، مانده ${OB.moneyT(t.remaining)}).<br><br>سفارشات و سوابق مالی <b>حذف نمی‌شوند</b> و با همان نام در جدول سفارشات باقی می‌مانند؛ فقط پرونده مشتری حذف می‌شود.`
        : `مشتری «${esc(c.name)}» حذف می‌شود. این مشتری سفارشی ندارد.`,
    });
    if (!ok) return;
    try {
      const ids = linked.map((o) => o.id);
      await Store.removeCustomer(c.id);
      UI.toast('مشتری حذف شد.', 'warn', { action: { label: 'بازگردانی', fn: async () => { await Store.restoreCustomer(c, ids); UI.toast('مشتری بازگردانی شد.'); } } });
    } catch (e) { UI.toast('خطا در حذف: ' + e.message, 'err'); }
  };

  /* ---------------- رفتارهای مشترک ردیف/گروه ---------------- */
  A.rowAction = (act, o) => ({ view: A.orderDetail, pay: A.payForm, edit: A.orderForm, print: (x) => A.printOrders([x]), del: (x) => A.deleteOrders([x]) })[act](o);
  A.bulkAction = async (act, list, name, ctx = {}) => {
    if (!list.length) return;
    if (act === 'print') return A.printOrders(list);
    if (act === 'del') return A.deleteOrders(list);
    if (act === 'xlsx') return A.exportXlsx(list, name, ctx.head || []);
    if (act === 'pdf') {
      if (list.length > 1 && !ctx.head && !(await A.bulkConfirm({ title: 'خروجی PDF', verb: 'خروجی PDF', list, okText: 'ادامه' }))) return;
      return A.exportPdf(list, { title: ctx.title || 'گزارش سفارشات', lines: ctx.lines || [] });
    }
  };

  /* ---------------- سوابق مشتری ---------------- */
  A.customerRecords = (cid) => {
    const c = Store.customerById(cid); if (!c) return;
    const m = UI.modal({
      title: `سوابق مالی و سفارشات — ${esc(c.name)}`, size: 'xl',
      body: `<div id="crInfo"></div><div id="crTable"></div>`,
      footer: `<button class="btn primary" data-a="new">${icon('plus')} سفارش جدید برای این مشتری</button><button class="btn" data-a="xlsx">${icon('download')} Excel</button><button class="btn" data-a="pdf">${icon('file')} PDF</button><button class="btn" data-a="print">${icon('printer')} چاپ فاکتور تجمیعی</button><button class="btn" data-close>بستن</button>`,
    });
    const mine = () => Acc.filter(Store.sorted(), { ...Acc.emptyFilters(), customerId: cid });
    const head = () => { const x = Store.customerById(cid) || c; return [['مشتری', x.name], ['تلفن', x.phone || ''], ['آدرس', x.address || '']]; };
    const tbl = OB.OrderTable(m.$('#crTable'), {
      getList: mine, emptyText: 'برای این مشتری سفارشی ثبت نشده است.',
      onRow: A.rowAction, onBulk: (a, l) => A.bulkAction(a, l, `سوابق-${c.name}`, { head: head(), title: `سوابق مشتری: ${c.name}`, lines: [`مشتری: ${c.name}`] }),
      onRender: (l) => { const t = Acc.totals(l); m.$('#crInfo').innerHTML = `<p class="sub">${c.phone ? 'تلفن: ' + OB.toFa(esc(c.phone)) + ' — ' : ''}${esc(c.address || '')}</p>
        <div class="cards"><div class="card stat c-pri"><div class="si">${icon('box')}</div><div><div class="sv">${OB.num(t.count)}</div><div class="sl">تعداد سفارشات</div></div></div>
        <div class="card stat c-blue"><div class="si">${icon('cash')}</div><div><div class="sv">${OB.money(t.total)}</div><div class="sl">مجموع خرید (تومان)</div></div></div>
        <div class="card stat c-green"><div class="si">${icon('check')}</div><div><div class="sv">${OB.money(t.paid)}</div><div class="sl">مجموع پرداختی</div></div></div>
        <div class="card stat c-amber"><div class="si">${icon('alert')}</div><div><div class="sv">${OB.money(t.remaining)}</div><div class="sl">مجموع بدهی و مانده</div></div></div></div>`; },
    });
    tbl.render();
    Store.on(() => { if (m.wrap.isConnected) tbl.render(); });
    m.wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const l = mine(), x = Store.customerById(cid) || c;
      if (b.dataset.a === 'new') A.orderForm(null, { customerName: x.name });
      else A.bulkAction(b.dataset.a, l, `سوابق-${x.name}`, { head: head(), title: `سوابق مشتری: ${x.name}`, lines: [`مشتری: ${x.name}`] });
    });
  };

  OB.Actions = A;
})(window.OB);