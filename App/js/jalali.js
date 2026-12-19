/* تقویم شمسی (جلالی) — تبدیل دقیق بر پایه الگوریتم jalaali */
window.OB = window.OB || {};
(function (OB) {
  const div = (a, b) => ~~(a / b);
  const mod = (a, b) => a - ~~(a / b) * b;
  const BR = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

  function jalCal(jy, withoutLeap) {
    const bl = BR.length, gy = jy + 621;
    let leapJ = -14, jp = BR[0], jm, jump = 0, leap, n;
    if (jy < jp || jy >= BR[bl - 1]) throw new Error('سال شمسی نامعتبر');
    for (let i = 1; i < bl; i++) {
      jm = BR[i]; jump = jm - jp;
      if (jy < jm) break;
      leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }
    n = jy - jp;
    leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    const march = 20 + leapJ - leapG;
    if (withoutLeap) return { gy, march };
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
    return { leap, gy, march };
  }
  function g2d(gy, gm, gd) {
    let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
    return d;
  }
  function d2g(jdn) {
    let j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    const i = div(mod(j, 1461), 4) * 5 + 308;
    const gd = div(mod(i, 153), 5) + 1, gm = mod(div(i, 153), 12) + 1;
    const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { gy, gm, gd };
  }
  function j2d(jy, jm, jd) {
    const r = jalCal(jy, true);
    return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
  }
  function d2j(jdn) {
    const gy = d2g(jdn).gy;
    let jy = gy - 621;
    const r = jalCal(jy, false);
    const jdn1f = g2d(gy, 3, r.march);
    let k = jdn - jdn1f;
    if (k >= 0) {
      if (k <= 185) return { y: jy, m: 1 + div(k, 31), d: mod(k, 31) + 1 };
      k -= 186;
    } else {
      jy -= 1; k += 179;
      if (r.leap === 1) k += 1;
    }
    return { y: jy, m: 7 + div(k, 30), d: mod(k, 30) + 1 };
  }

  const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  const p2 = (n) => String(n).padStart(2, '0');
  const isoParts = (iso) => { const [y, m, d] = iso.split('-').map(Number); return { y, m, d }; };
  const toISO = (gy, gm, gd) => `${gy}-${p2(gm)}-${p2(gd)}`;

  const J = {
    MONTHS,
    isLeap: (jy) => jalCal(jy, false).leap === 0,
    monthLen: (jy, jm) => (jm <= 6 ? 31 : jm <= 11 ? 30 : (J.isLeap(jy) ? 30 : 29)),
    /** تاریخ میلادی ISO ← شمسی {y,m,d} */
    fromISO(iso) { const g = isoParts(iso); return d2j(g2d(g.y, g.m, g.d)); },
    fromDate(dt) { return d2j(g2d(dt.getFullYear(), dt.getMonth() + 1, dt.getDate())); },
    /** شمسی ← ISO میلادی */
    toISO(jy, jm, jd) { const g = d2g(j2d(jy, jm, jd)); return toISO(g.gy, g.gm, g.gd); },
    valid(jy, jm, jd) { return Number.isInteger(jy) && jy >= 1200 && jy <= 1700 && jm >= 1 && jm <= 12 && jd >= 1 && jd <= J.monthLen(jy, jm); },
    today() { const n = new Date(); return toISO(n.getFullYear(), n.getMonth() + 1, n.getDate()); },
    /** نمایش: ۱۴۰۵/۰۹/۲۷ */
    fmt(iso) { if (!iso) return ''; const j = J.fromISO(iso); return OB.toFa(`${j.y}/${p2(j.m)}/${p2(j.d)}`); },
    fmtLong(iso) { const j = J.fromISO(iso); return OB.toFa(`${j.d} ${MONTHS[j.m - 1]} ${j.y}`); },
    /** تجزیه متن تاریخ شمسی (ارقام فارسی/لاتین، جداکننده / - .) → ISO میلادی یا null */
    parse(str) {
      const m = OB.toEn(str || '').trim().match(/^(\d{4})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})$/);
      if (!m) return null;
      const y = +m[1], mo = +m[2], d = +m[3];
      return J.valid(y, mo, d) ? J.toISO(y, mo, d) : null;
    },
    /** شماره روز هفته: شنبه=۰ ... جمعه=۶ */
    weekday(iso) { const g = isoParts(iso); return mod(g2d(g.y, g.m, g.d) + 2, 7); },
    weekdayName(iso) {
      const names = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
      return names[J.weekday(iso)];
    },
    addDays(iso, n) { const g = isoParts(iso); const r = d2g(g2d(g.y, g.m, g.d) + n); return toISO(r.gy, r.gm, r.gd); },
    /** بازه هفته (شنبه تا جمعه) شامل تاریخ داده‌شده */
    weekRange(iso, offsetWeeks = 0) {
      const s = J.addDays(iso, -J.weekday(iso) + offsetWeeks * 7);
      return { from: s, to: J.addDays(s, 6) };
    },
    /** بازه ماه شمسی شامل تاریخ داده‌شده */
    monthRange(iso, offsetMonths = 0) {
      const j = J.fromISO(iso);
      let idx = j.y * 12 + (j.m - 1) + offsetMonths;
      const y = Math.floor(idx / 12), m = (idx % 12) + 1;
      return { from: J.toISO(y, m, 1), to: J.toISO(y, m, J.monthLen(y, m)), y, m };
    },
    monthKey(iso) { const j = J.fromISO(iso); return j.y * 12 + j.m - 1; },
  };
  OB.J = J;
})(window.OB);