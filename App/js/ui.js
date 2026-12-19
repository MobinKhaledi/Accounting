/* اجزای رابط کاربری: پیام‌ها، مودال، تأیید، انتخاب‌گر تاریخ شمسی، ورودی مبلغ */
window.OB = window.OB || {};
(function (OB) {
  const { esc, icon, J } = OB;
  const UI = {};

  /* ---------- toast ---------- */
  UI.toast = (msg, type = 'ok', opt = {}) => {
    const root = document.getElementById('toastRoot');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span>${esc(msg)}</span>${opt.action ? `<button class="tlink">${esc(opt.action.label)}</button>` : ''}<button class="tx" aria-label="بستن">${icon('x')}</button>`;
    const rm = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
    el.querySelector('.tx').onclick = rm;
    if (opt.action) el.querySelector('.tlink').onclick = () => { rm(); opt.action.fn(); };
    root.appendChild(el);
    setTimeout(rm, opt.ms || (opt.action ? 12000 : type === 'err' ? 7000 : 3500));
    return rm;
  };

  /* ---------- loading ---------- */
  let loadN = 0;
  UI.loading = (on, text) => {
    loadN = Math.max(0, loadN + (on ? 1 : -1));
    const el = document.getElementById('loading');
    el.classList.toggle('show', loadN > 0);
    if (text) el.querySelector('span').textContent = text;
  };
  UI.busy = async (text, fn) => {
    UI.loading(true, text);
    await new Promise((r) => setTimeout(r, 30));
    try { return await fn(); } finally { UI.loading(false); }
  };

      /* ---------- modal ---------- */
  UI.modal = ({ title, body, footer = '', size = 'md', onMount, dismiss = true }) => {
    const root = document.getElementById('modalRoot');
    const wrap = document.createElement('div');
    wrap.className = 'modal-bg';
    wrap.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true" tabindex="-1">
      <div class="m-head"><h3 class="t-appHeading">${title}</h3><button type="button" class="icon-btn" data-close aria-label="بستن">${icon('x')}</button></div>
      <div class="m-body">${body}</div>${footer ? `<div class="m-foot">${footer}</div>` : ''}</div>`;
    root.appendChild(wrap);
    document.body.classList.add('modal-open');

    const ctl = {
      el: wrap.querySelector('.modal'), wrap,
      close() {
        if (!wrap.isConnected) return;
        wrap.remove();
        document.removeEventListener('keydown', onKey, true);
        if (!root.children.length) document.body.classList.remove('modal-open');
        ctl.onClose && ctl.onClose();
      },
      $: (s) => wrap.querySelector(s),
    };

    const onKey = (e) => {
      if (root.lastElementChild !== wrap) return;
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); return false; }
      if (e.key === 'Escape' && dismiss) { e.preventDefault(); e.stopPropagation(); ctl.close(); }
    };
    document.addEventListener('keydown', onKey, true);

    // کلیک روی پس‌زمینه (نه روی خود کادر) → انصراف
    wrap.addEventListener('mousedown', (e) => {
      if (e.target === wrap && dismiss) ctl.close();
    });

    // هر دکمه‌ای با data-close همیشه می‌بندد (مستقل از dismiss)
    wrap.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) { e.preventDefault(); e.stopPropagation(); ctl.close(); }
    });

    UI.enhance(wrap);
    onMount && onMount(ctl);
    const first = wrap.querySelector('[autofocus],input:not([type=hidden]),select,textarea,button.primary');
    first && setTimeout(() => first.focus(), 30);
    return ctl;
  };

  /** پنجره تأیید؛ مقدار true/false برمی‌گرداند */
  UI.confirm = ({ title = 'تأیید عملیات', message = '', okText = 'تأیید', cancelText = 'انصراف', danger = false, level = '' }) =>
    new Promise((resolve) => {
      let done = false;
      const fin = (v) => { if (done) return; done = true; m.close(); resolve(v); };
      const m = UI.modal({
        title, size: 'sm', dismiss: true,
        body: `<div class="confirm ${danger ? 'danger' : ''}">${danger ? `<div class="c-ic">${icon('alert')}</div>` : ''}<div class="c-msg t-appBody">${message}${level ? `<div class="c-level">${level}</div>` : ''}</div></div>`,
        footer: `<button type="button" class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(okText)}</button><button type="button" class="btn" data-no data-close>${esc(cancelText)}</button>`,
      });
      m.onClose = () => fin(false);
      const okBtn = m.wrap.querySelector('[data-ok]');
      okBtn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); fin(true); };
      // دکمهٔ انصراف از طریق data-close در UI.modal بسته می‌شود → onClose → fin(false)
    });

  UI.alert = (title, message) => UI.confirm({ title, message, okText: 'متوجه شدم', cancelText: 'بستن' });

  /* ---------- ورودی مبلغ (جداکننده هزارگان زنده) ---------- */
  UI.enhanceMoney = (inp) => {
    if (inp._m) return; inp._m = 1;
    inp.setAttribute('inputmode', 'numeric'); inp.setAttribute('autocomplete', 'off');
    const fmt = () => {
      const pos = inp.selectionStart, v = inp.value;
      const digitsRight = OB.toEn(v.slice(pos)).replace(/\D/g, '').length;
      const digits = OB.toEn(v).replace(/\D/g, '').replace(/^0+(?=\d)/, '');
      const out = digits ? OB.toFa(digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')) : '';
      if (out === v) return;
      inp.value = out;
      let cnt = 0, np = out.length;
      for (let i = out.length; i >= 0 && cnt < digitsRight; i--) { np = i - 1; if (/[۰-۹]/.test(out[i - 1] || '')) cnt++; }
      if (digitsRight === 0) np = out.length;
      try { inp.setSelectionRange(np, np); } catch (e) { /* ignore */ }
    };
    inp.addEventListener('input', fmt);
    if (inp.value) fmt();
  };
  UI.setMoney = (inp, n) => { inp.value = n || n === 0 ? OB.money(n) : ''; };

  /* ---------- انتخاب‌گر تاریخ شمسی ---------- */
  const WD = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
  UI.getDate = (inp) => { const v = inp.value.trim(); if (!v) return ''; return J.parse(v) || null; };
  UI.setDate = (inp, iso) => { inp.value = iso ? J.fmt(iso) : ''; inp.classList.remove('bad'); };

  function openPicker(inp) {
    closePickers();
    const wrap = inp.closest('.dwrap');
    const cur = J.parse(inp.value);
    const start = J.fromISO(cur || J.today());
    let vy = start.y, vm = start.m;
    const pop = document.createElement('div');
    pop.className = 'dpop'; pop.addEventListener('mousedown', (e) => e.stopPropagation());
    const draw = () => {
      const first = J.weekday(J.toISO(vy, vm, 1)), len = J.monthLen(vy, vm);
      const sel = cur ? J.fromISO(cur) : null, td = J.fromISO(J.today());
      let cells = '';
      for (let i = 0; i < first; i++) cells += '<span></span>';
      for (let d = 1; d <= len; d++) {
        const isSel = sel && sel.y === vy && sel.m === vm && sel.d === d, isT = td.y === vy && td.m === vm && td.d === d;
        cells += `<button type="button" class="dd ${isSel ? 'sel' : ''} ${isT ? 'today' : ''}" data-d="${d}">${OB.toFa(d)}</button>`;
      }
      pop.innerHTML = `<div class="dh"><button type="button" class="icon-btn" data-nav="-1">${icon('chevR')}</button>
        <select data-m>${J.MONTHS.map((n, i) => `<option value="${i + 1}" ${i + 1 === vm ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <input type="number" data-y value="${vy}" min="1300" max="1600">
        <button type="button" class="icon-btn" data-nav="1">${icon('chevL')}</button></div>
        <div class="dw">${WD.map((w) => `<b>${w}</b>`).join('')}</div><div class="dg">${cells}</div>
        <div class="df"><button type="button" class="btn sm" data-today>امروز</button><button type="button" class="btn sm" data-clear>پاک کردن</button></div>`;
    };
    draw();
    pop.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav]'), dd = e.target.closest('[data-d]');
      if (nav) { vm += +nav.dataset.nav; if (vm > 12) { vm = 1; vy++; } if (vm < 1) { vm = 12; vy--; } draw(); }
      else if (dd) { set(J.toISO(vy, vm, +dd.dataset.d)); }
      else if (e.target.closest('[data-today]')) set(J.today());
      else if (e.target.closest('[data-clear]')) set('');
    });
    pop.addEventListener('change', (e) => {
      if (e.target.matches('[data-m]')) { vm = +e.target.value; draw(); }
      if (e.target.matches('[data-y]')) { const y = +e.target.value; if (y >= 1300 && y <= 1600) { vy = y; draw(); } }
    });
    const set = (iso) => { UI.setDate(inp, iso); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); closePickers(); };
    wrap.appendChild(pop);
    const r = pop.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 8) pop.classList.add('up');
  }
  function closePickers() { document.querySelectorAll('.dpop').forEach((p) => p.remove()); }
  document.addEventListener('mousedown', (e) => { if (!e.target.closest('.dwrap')) closePickers(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePickers(); });

  UI.enhance = (root) => {
    root.querySelectorAll('input.jdate:not([data-enh])').forEach((inp) => {
      inp.dataset.enh = 1;
      const w = document.createElement('div'); w.className = 'dwrap';
      inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'dbtn'; b.tabIndex = -1; b.innerHTML = icon('cal'); b.setAttribute('aria-label', 'انتخاب تاریخ');
      w.appendChild(b);
      inp.placeholder = inp.placeholder || '۱۴۰۵/۰۱/۰۱'; inp.setAttribute('autocomplete', 'off');
      b.onclick = () => openPicker(inp);
      inp.addEventListener('focus', () => { if (!inp.value) { /* باز نمی‌شود تا تایپ سریع ممکن باشد */ } });
      inp.addEventListener('blur', () => {
        const v = inp.value.trim();
        if (!v) { inp.classList.remove('bad'); return; }
        const iso = J.parse(v);
        if (iso) { inp.value = J.fmt(iso); inp.classList.remove('bad'); } else inp.classList.add('bad');
      });
    });
    root.querySelectorAll('input.money:not([data-enh])').forEach((i) => { i.dataset.enh = 1; UI.enhanceMoney(i); });
  };

  /* ---------- لیست کشویی جستجوپذیر مشتریان ---------- */
  UI.combo = (inp, getItems) => {
    const wrap = document.createElement('div'); wrap.className = 'cwrap';
    inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
    const list = document.createElement('div'); list.className = 'clist'; list.hidden = true; wrap.appendChild(list);
    inp.setAttribute('autocomplete', 'off'); inp.setAttribute('role', 'combobox');
    let idx = -1, shown = [];
    const close = () => { list.hidden = true; idx = -1; };
    const draw = () => {
      const q = OB.norm(inp.value);
const qPhone = OB.toEn(inp.value).replace(/\D/g, '');
const all = getItems();

shown = all.filter((c) => {
  const nameMatch = !q || OB.norm(c.name).includes(q);
  const phone = OB.toEn(c.phone || '').replace(/\D/g, '');
  const phoneMatch = !!qPhone && phone.includes(qPhone);
  return nameMatch || phoneMatch;
}).slice(0, 100);

const exact = all.some((c) =>
  OB.norm(c.name) === q ||
  (!!qPhone && OB.toEn(c.phone || '').replace(/\D/g, '') === qPhone)
);
      let h = shown.map((c, i) => `<div class="copt ${i === idx ? 'on' : ''}" data-i="${i}"><b>${esc(c.name)}</b>${c.phone ? `<small>${OB.toFa(esc(c.phone))}</small>` : ''}</div>`).join('');
      if (q && !shown.length && !exact) h += `<div class="cnew">«${esc(inp.value.trim())}» به‌عنوان مشتری جدید ثبت می‌شود</div>`;
      if (!h) h = '<div class="cnew">هنوز مشتری ثبت نشده؛ نام را تایپ کنید</div>';
      list.innerHTML = h; list.hidden = false;
      const on = list.querySelector('.on'); on && on.scrollIntoView({ block: 'nearest' });
    };
    const pick = (i) => { const c = shown[i]; if (!c) return; inp.value = c.name; inp.dispatchEvent(new Event('change', { bubbles: true })); close(); };
    inp.addEventListener('focus', () => { idx = -1; draw(); });
    inp.addEventListener('input', () => { idx = -1; draw(); });
    inp.addEventListener('blur', () => setTimeout(close, 120));
    inp.addEventListener('keydown', (e) => {
      if (list.hidden) { if (e.key === 'ArrowDown') { draw(); e.preventDefault(); } return; }
      if (e.key === 'ArrowDown') { idx = Math.min(shown.length - 1, idx + 1); draw(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); draw(); e.preventDefault(); }
      else if (e.key === 'Enter' && idx >= 0) { e.preventDefault(); pick(idx); }
      else if (e.key === 'Escape') { e.stopPropagation(); close(); }
    });
    list.addEventListener('mousedown', (e) => { const o = e.target.closest('.copt'); e.preventDefault(); if (o) pick(+o.dataset.i); });
    return { close };
  };

  OB.UI = UI;
})(window.OB);
