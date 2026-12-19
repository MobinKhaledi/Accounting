/* خروجی Excel (xlsx با SheetJS) — راست‌چین، فارسی، ستون‌های مالی با فرمت هزارگان */
window.OB = window.OB || {};
(function (OB) {
  const { Acc, J } = OB;
  const MONEY = '#,##0';

  function orderRows(list) {
    return list.map((o, i) => [i + 1, J.fmt(o.date), o.customerName, o.size || '', o.title, o.total, o.paid, o.total - o.paid, Acc.statusLabel[Acc.status(o)], o.note || '']);
  }
  const HEAD = ['ردیف', 'تاریخ', 'نام مشتری', 'سایز', 'نام سفارش', 'قیمت کل (تومان)', 'پرداختی (تومان)', 'مانده (تومان)', 'وضعیت', 'توضیحات'];

  function sheetFromAOA(aoa, headerRow, moneyCols) {
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const range = XLSX.utils.decode_range(ws['!ref']);
    for (let r = headerRow + 1; r <= range.e.r; r++) {
      for (const c of moneyCols) {
        const cell = ws[XLSX.utils.encode_cell({ r, c })];
        if (cell && cell.t === 'n') cell.z = MONEY;
      }
    }
    ws['!cols'] = [{ wch: 7 }, { wch: 13 }, { wch: 22 }, { wch: 12 }, { wch: 28 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 14 }, { wch: 28 }];
    ws['!views'] = [{ rightToLeft: true }];
    return ws;
  }
  function save(wb, name) {
    wb.Workbook = { Views: [{ RTL: true }] };
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    OB.download(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), OB.fileSafe(name) + '.xlsx');
  }
  const totalsRow = (list) => { const t = Acc.totals(list); return ['', '', '', '', `جمع کل (${t.count} سفارش)`, t.total, t.paid, t.remaining, '', '']; };

  OB.Export = {
    /** list: سفارشات به ترتیب نمایش؛ headLines: سطرهای توضیحی بالای جدول (مثل مشخصات مشتری) */
    orders(list, name, headLines = []) {
      if (typeof XLSX === 'undefined') throw new Error('کتابخانه Excel بارگذاری نشده است.');
      const top = headLines.map((l) => (Array.isArray(l) ? l : [l]));
      if (top.length) top.push([]);
      const aoa = [...top, HEAD, ...orderRows(list), totalsRow(list)];
      const ws = sheetFromAOA(aoa, top.length, [5, 6, 7]);
      const t = Acc.totals(list);
      const sum = [['شرح', 'مقدار'], ['تعداد سفارشات', t.count], ['مجموع قیمت کل (تومان)', t.total], ['مجموع پرداختی (تومان)', t.paid], ['مجموع مانده (تومان)', t.remaining], ['سفارشات تسویه‌شده', t.settled], ['سفارشات تسویه‌نشده', t.unsettled], ['تاریخ تهیه', J.fmt(J.today())]];
      const ws2 = XLSX.utils.aoa_to_sheet(sum);
      ws2['!cols'] = [{ wch: 28 }, { wch: 20 }]; ws2['!views'] = [{ rightToLeft: true }];
      for (let r = 2; r <= 4; r++) { const c = ws2['B' + r]; if (c) c.z = MONEY; }
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'سفارشات');
      XLSX.utils.book_append_sheet(wb, ws2, 'خلاصه');
      save(wb, name);
    },
    customers(rows, name) {
      const aoa = [['نام مشتری', 'تلفن', 'آدرس', 'تعداد سفارش', 'مجموع خرید (تومان)', 'مجموع پرداختی (تومان)', 'مانده (تومان)'],
        ...rows.map((r) => [r.c.name, r.c.phone || '', r.c.address || '', r.s.count, r.s.total, r.s.paid, r.s.remaining])];
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = [{ wch: 24 }, { wch: 16 }, { wch: 30 }, { wch: 12 }, { wch: 20 }, { wch: 20 }, { wch: 18 }];
      ws['!views'] = [{ rightToLeft: true }];
      for (let r = 2; r <= aoa.length; r++) for (const col of ['E', 'F', 'G']) { const c = ws[col + r]; if (c) c.z = MONEY; }
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'مشتریان'); save(wb, name);
    },
  };
})(window.OB);
