/* جدول سفارشات: صفحه‌بندی، انتخاب، شماره‌گذاری بر پایه جایگاه واقعی در نتایج مرتب‌شده */
window.OB = window.OB || {};
(function (OB) {
  const { esc, icon, Acc, J } = OB;
  const SIZES = [10, 25, 50, 100, 250, 500];

  OB.OrderTable = function (el, opts) {
    const st = { page: 1, size: OB.state.settings.ui.pageSize || 25, sel: new Set() };
    let list = [];
    const byId = () => new Map(OB.state.orders.map((o) => [o.id, o]));

    function pagerHTML(total, pages) {
      const from = total ? (st.page - 1) * st.size + 1 : 0, to = Math.min(total, st.page * st.size);
      const nums = [];
      const add = (p) => { if (p >= 1 && p <= pages && !nums.includes(p)) nums.push(p); };
      add(1); for (let p = st.page - 2; p <= st.page + 2; p++) add(p); add(pages);
      nums.sort((a, b) => a - b);
      let btns = '', prev = 0;
      for (const p of nums) {
        if (p - prev > 1) btns += '<span class="hint">…</span>';
        btns += `<button class="pg ${p === st.page ? 'on' : ''}" data-pg="${p}">${OB.num(p)}</button>`; prev = p;
      }
      return `<div class="pager"><span class="hint">نمایش ${OB.num(from)} تا ${OB.num(to)} از ${OB.num(total)} سفارش</span><span class="grow"></span>
        <button class="pg" data-pg="${st.page - 1}" ${st.page <= 1 ? 'disabled' : ''}>${icon('chevR')}</button>${btns}
        <button class="pg" data-pg="${st.page + 1}" ${st.page >= pages ? 'disabled' : ''}>${icon('chevL')}</button>
        <select data-size title="تعداد در هر صفحه">${SIZES.map((s) => `<option value="${s}" ${s === st.size ? 'selected' : ''}>${OB.num(s)} در صفحه</option>`).join('')}</select></div>`;
    }

    function render() {
      list = opts.getList();
      const total = list.length, pages = Math.max(1, Math.ceil(total / st.size));
      if (st.page > pages) st.page = pages;
      const start = (st.page - 1) * st.size, slice = list.slice(start, start + st.size);
      // حذف انتخاب‌های سفارشاتی که دیگر وجود ندارند
      if (st.sel.size) { const ids = new Set(OB.state.orders.map((o) => o.id)); for (const id of [...st.sel]) if (!ids.has(id)) st.sel.delete(id); }
      const allPage = slice.length > 0 && slice.every((o) => st.sel.has(o.id));
      const rows = slice.map((o, i) => {
        const s = Acc.status(o), r = o.total - o.paid;
        return `<tr data-id="${o.id}" class="${st.sel.has(o.id) ? 'sel' : ''}">
          <td><input type="checkbox" data-sel ${st.sel.has(o.id) ? 'checked' : ''} aria-label="انتخاب"></td>
          <td class="row-no">${OB.num(start + i + 1)}</td><td>${J.fmt(o.date)}</td><td>${esc(o.customerName)}</td><td>${esc(o.size) || '—'}</td>
          <td class="title" title="${esc(o.title)}">${esc(o.title)}</td>
          <td class="n c-total">${OB.money(o.total)}</td><td class="n c-paid">${OB.money(o.paid)}</td><td class="n c-rem">${OB.money(r)}</td>
          <td><span class="badge ${s}">${Acc.statusLabel[s]}</span></td>
          <td class="act"><button class="icon-btn" data-row="view" title="مشاهده جزئیات">${icon('eye')}</button>
            <button class="icon-btn pay" data-row="pay" title="ثبت دریافتی (ویرایش مبلغ پرداختی)">${icon('cash')}</button>
            <button class="icon-btn" data-row="edit" title="ویرایش">${icon('edit')}</button>
            <button class="icon-btn" data-row="print" title="چاپ فاکتور">${icon('printer')}</button>
            <button class="icon-btn del" data-row="del" title="حذف">${icon('trash')}</button></td></tr>`;
      }).join('');
      const nSel = st.sel.size;
      el.innerHTML = `${nSel ? `<div class="selbar"><b>${OB.num(nSel)} سفارش انتخاب شده</b>
          ${nSel < total ? `<button class="btn sm" data-bulk="selall">انتخاب همه ${OB.num(total)} نتیجه</button>` : ''}<span class="grow"></span>
          <button class="btn sm" data-bulk="print">${icon('printer')} چاپ فاکتور</button>
          <button class="btn sm" data-bulk="xlsx">${icon('download')} Excel</button>
          <button class="btn sm" data-bulk="pdf">${icon('file')} PDF</button>
          <button class="btn sm danger" data-bulk="del">${icon('trash')} حذف</button>
          <button class="btn sm ghost" data-bulk="clear">لغو انتخاب</button></div>` : ''}
        <div class="tbl-wrap"><table class="tbl t-table"><thead><tr>
          <th><input type="checkbox" data-selpage ${allPage ? 'checked' : ''} aria-label="انتخاب صفحه"></th><th>ردیف</th><th>تاریخ</th><th>نام مشتری</th><th>سایز</th><th>نام سفارش</th>
          <th class="n c-total">قیمت کل</th><th class="n c-paid">پرداختی</th><th class="n c-rem">مانده</th><th>وضعیت</th><th>عملیات</th></tr></thead>
          <tbody>${rows || `<tr><td colspan="11" class="empty">${opts.emptyText || 'سفارشی یافت نشد.'}</td></tr>`}</tbody></table></div>${pagerHTML(total, pages)}`;
      opts.onRender && opts.onRender(list);
    }

    el.addEventListener('click', (e) => {
      const pg = e.target.closest('[data-pg]');
      if (pg && !pg.disabled) { st.page = +pg.dataset.pg; render(); el.scrollIntoView({ block: 'start' }); return; }
      const row = e.target.closest('[data-row]');
      if (row) { const o = byId().get(row.closest('tr').dataset.id); o && opts.onRow(row.dataset.row, o); return; }
      const bulk = e.target.closest('[data-bulk]');
      if (bulk) {
        const a = bulk.dataset.bulk;
        if (a === 'clear') { st.sel.clear(); render(); }
        else if (a === 'selall') { list.forEach((o) => st.sel.add(o.id)); render(); }
        else { const m = byId(), pos = new Map(list.map((o, i) => [o.id, i])); opts.onBulk(a, [...st.sel].map((id) => m.get(id)).filter((o) => o && pos.has(o.id)).sort((x, y) => pos.get(x.id) - pos.get(y.id))); }
      }
    });
    el.addEventListener('change', (e) => {
      if (e.target.matches('[data-size]')) { st.size = +e.target.value; st.page = 1; OB.Store.setSettings({ ui: { pageSize: st.size } }); render(); }
      else if (e.target.matches('[data-sel]')) { const id = e.target.closest('tr').dataset.id; e.target.checked ? st.sel.add(id) : st.sel.delete(id); render(); }
      else if (e.target.matches('[data-selpage]')) {
        const s = (st.page - 1) * st.size; list.slice(s, s + st.size).forEach((o) => (e.target.checked ? st.sel.add(o.id) : st.sel.delete(o.id))); render();
      }
    });
    return { st, render, resetPage() { st.page = 1; }, selected: () => list.filter((o) => st.sel.has(o.id)), list: () => list };
  };
})(window.OB);
