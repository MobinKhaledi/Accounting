/* قالب فاکتور A5، فاکتور تجمیعی و گزارش‌های چاپی/PDF */
window.OB = window.OB || {};
(function (OB) {
  const { Acc, J, esc } = OB;
  const T = (o) => `${OB.moneyT(o)}`;
  const lines = (s) => esc(s || '').split(/\r?\n/).filter(Boolean).join('<br>');

  function orgHTML(b) {
    const phones = [b.phone, ...(b.phones || '').split(/[\n،,]+/)].map((x) => x.trim()).filter(Boolean).map(OB.toFa);
    return `<div class="inv-org">
      ${b.logo ? `<img class="inv-logo" src="${b.logo}" alt="لوگو">` : ''}
      <div>
        <div class="t-invOrgT">${esc(b.name) || 'نام مجموعه'}</div>
        <div class="t-invOrgX">
          ${phones.length ? `تلفن: ${phones.map(esc).join(' ، ')}<br>` : ''}
          ${b.address ? `آدرس: ${esc(b.address)}<br>` : ''}${b.extra ? lines(b.extra) : ''}
        </div>
      </div></div>`;
  }
  const badge = (o) => { const s = Acc.status(o); return `<span class="badge ${s}">${Acc.statusLabel[s]}</span>`; };

  const Print = {
    /** فاکتور تکی (یک صفحه A5) */
    invoice(o, settings) {
      const b = settings.biz, r = o.total - o.paid, cust = OB.Store.customerById(o.customerId);
      const note = [o.note, b.invoiceNote].filter(Boolean).join('\n');
      return `<div class="inv">
        <div class="inv-head">${orgHTML(b)}
          <div class="inv-meta t-invOrgX"><div class="inv-title">فاکتور</div>
            <div>شماره: <b>${OB.toFa(o.no || '—')}</b></div><div>تاریخ: <b>${J.fmt(o.date)}</b></div></div></div>
        <div class="inv-box"><div class="inv-st t-invCustT">مشخصات مشتری</div>
          <div class="t-invCustX">نام: ${esc(o.customerName)}${cust && cust.phone ? `<br>تلفن: ${OB.toFa(esc(cust.phone))}` : ''}${cust && cust.address ? `<br>آدرس: ${esc(cust.address)}` : ''}</div></div>
        <div class="inv-box"><div class="inv-st t-invOrdT">مشخصات سفارش</div>
          <table class="inv-t t-invOrdX"><tr><th>عنوان سفارش</th><th>سایز</th></tr>
          <tr><td>${esc(o.title)}</td><td>${esc(o.size) || '—'}</td></tr></table></div>
        <div class="inv-box fin"><div class="inv-st t-invFinT">اطلاعات مالی</div>
          <table class="inv-t t-invFinX">
            <tr><td>قیمت کل</td><td>${T(o.total)}</td></tr>
            <tr><td>مبلغ پرداختی</td><td>${T(o.paid)}</td></tr>
            <tr class="rem"><td>${r < 0 ? 'اضافه‌پرداخت (اعتبار)' : 'مانده حساب'}</td><td>${T(Math.abs(r))}</td></tr>
            <tr><td>وضعیت تسویه</td><td>${badge(o)}</td></tr></table></div>
        ${note ? `<div class="inv-box"><div class="inv-st t-invNoteT">توضیحات</div><div class="t-invNoteX">${lines(note)}</div></div>` : ''}
        <div class="inv-foot t-invNoteX">${esc(b.footer)}</div></div>`;
    },

    totalsBox(t) {
      return `<table class="inv-t sum t-invFinX">
        <tr><td>تعداد کل سفارشات</td><td>${OB.num(t.count)}</td></tr>
        <tr><td>مجموع قیمت کل سفارشات</td><td>${T(t.total)}</td></tr>
        <tr><td>مجموع مبالغ پرداختی</td><td>${T(t.paid)}</td></tr>
        <tr class="rem"><td>مجموع مانده حساب</td><td>${T(t.remaining)}</td></tr></table>`;
    },

    tableRows(list, startNo = 1) {
      return list.map((o, i) => `<tr><td>${OB.num(startNo + i)}</td><td>${J.fmt(o.date)}</td><td>${esc(o.customerName)}</td><td>${esc(o.size) || '—'}</td><td>${esc(o.title)}</td>
        <td class="n">${OB.money(o.total)}</td><td class="n">${OB.money(o.paid)}</td><td class="n r-${Acc.status(o)}">${OB.money(o.total - o.paid)}</td></tr>`).join('');
    },

    /** فاکتور تجمیعی (چند سفارش) */
    statement(list, settings, title = 'فاکتور تجمیعی') {
      const t = Acc.totals(list);
      return `<div class="sheet A5 flow"><div class="inv-head">${orgHTML(settings.biz)}
        <div class="inv-meta t-invOrgX"><div class="inv-title">${esc(title)}</div><div>تاریخ چاپ: <b>${J.fmt(J.today())}</b></div></div></div>
        <table class="grid t-invCustX"><thead><tr><th>ردیف</th><th>تاریخ</th><th>مشتری</th><th>سایز</th><th>سفارش</th><th>قیمت کل</th><th>پرداختی</th><th>مانده</th></tr></thead>
        <tbody>${Print.tableRows(list)}</tbody></table>
        <div class="inv-box fin avoid"><div class="inv-st t-invFinT">جمع کل</div>${Print.totalsBox(t)}</div>
        <div class="inv-foot t-invNoteX">${esc(settings.biz.footer)}</div></div>`;
    },

    /** صفحات جداگانه برای هر سفارش + صفحه جمع کل */
    separate(list, settings) {
      const sheets = list.map((o) => `<div class="sheet A5">${Print.invoice(o, settings)}</div>`);
      if (list.length > 1) sheets.push(`<div class="sheet A5"><div class="inv"><div class="inv-head">${orgHTML(settings.biz)}<div class="inv-meta t-invOrgX"><div class="inv-title">جمع کل فاکتورها</div><div>تاریخ چاپ: <b>${J.fmt(J.today())}</b></div></div></div>
        <div class="inv-box fin"><div class="inv-st t-invFinT">اطلاعات تجمیعی</div>${Print.totalsBox(Acc.totals(list))}</div></div></div>`);
      return sheets.join('');
    },

    /** گزارش جدولی برای PDF/چاپ (A4) */
    report(list, settings, { title, lines: extra = [], landscape = true }) {
      const t = Acc.totals(list);
      return `<div class="sheet ${landscape ? 'A4L' : 'A4'} flow report"><div class="inv-head">${orgHTML(settings.biz)}
        <div class="inv-meta t-invOrgX"><div class="inv-title">${esc(title)}</div>${extra.map((l) => `<div>${esc(l)}</div>`).join('')}<div>تاریخ تهیه: <b>${J.fmt(J.today())}</b></div></div></div>
        <table class="grid t-invCustX"><thead><tr><th>ردیف</th><th>تاریخ</th><th>مشتری</th><th>سایز</th><th>سفارش</th><th>قیمت کل (تومان)</th><th>پرداختی (تومان)</th><th>مانده (تومان)</th></tr></thead>
        <tbody>${Print.tableRows(list)}</tbody></table>
        <div class="inv-box fin avoid">${Print.totalsBox(t)}
          <div class="t-invNoteX" style="margin-top:6px">تسویه‌شده: ${OB.num(t.settled)} سفارش — تسویه‌نشده: ${OB.num(t.unsettled)} سفارش</div></div></div>`;
    },

    /** نمایش پیش‌نمایش تمام‌صفحه + فراخوانی پنجره چاپ */
    run(html, page = 'A5', { auto = true } = {}) {
      const root = document.getElementById('printRoot');
      let st = document.getElementById('pageStyle');
      if (!st) { st = document.createElement('style'); st.id = 'pageStyle'; document.head.appendChild(st); }
      st.textContent = `@page{size:${page};margin:8mm}`;
      root.innerHTML = `<div class="pv-bar">
          <b class="t-appHeading">پیش‌نمایش چاپ</b>
          <span class="hint">برای ذخیره PDF در پنجره چاپ، مقصد را «Save as PDF / ذخیره به‌صورت PDF» انتخاب کنید.</span>
          <button class="btn primary" data-pv="print">${OB.icon('printer')} چاپ / PDF</button>
          <button class="btn" data-pv="close">${OB.icon('x')} بستن</button></div>
        <div class="pv-pages">${html}</div>`;
      root.classList.add('open'); document.body.classList.add('printing');
      root.scrollTop = 0;
      const close = () => { root.classList.remove('open'); document.body.classList.remove('printing'); root.innerHTML = ''; };
      root.onclick = (e) => {
        const b = e.target.closest('[data-pv]'); if (!b) return;
        if (b.dataset.pv === 'close') close(); else window.print();
      };
      if (auto) (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(() => window.print(), 250));
    },
  };
  OB.Print = Print;
})(window.OB);
