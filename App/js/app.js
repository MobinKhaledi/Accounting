/* راه‌انداز برنامه: مسیریابی، وضعیت ذخیره، همگام‌سازی بین تب‌ها */
window.OB = window.OB || {};
(function (OB) {
  const { UI, Store, DB, state, icon, $ } = OB;
  const NAV = [['dashboard', 'داشبورد', 'home'], ['orders', 'سفارشات', 'list'], ['customers', 'مشتریان', 'users'], ['reports', 'گزارش‌ها', 'chart'], ['backup', 'پشتیبان‌گیری', 'db'], ['settings', 'تنظیمات', 'sliders']];
  const App = { current: 'dashboard' };
  OB.App = App;

  const routeName = () => { const h = (location.hash || '').replace(/^#\/?/, ''); return OB.Views[h] ? h : 'dashboard'; };

  App.render = () => {
    const name = routeName(); App.current = name;
    const v = OB.Views[name];
    const root = $('#view'); root.innerHTML = '';
    const box = document.createElement('div'); root.appendChild(box);   // ظرف تازه → شنوندهٔ رویداد قبلی رها می‌شود
    document.title = `${v.title} — دفتر سفارشات`;
    OB.$$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.r === name));
    v.refresh = null;
    try { v.mount(box); } catch (e) { console.error(e); box.innerHTML = `<div class="banner">خطا در نمایش صفحه: ${OB.esc(e.message)}</div>`; }
    $('#sidebar').classList.remove('open');
    window.scrollTo(0, 0);
  };
  App.rerender = () => {
    const v = OB.Views[App.current];
    if (v && typeof v.refresh === 'function') { try { v.refresh(); return; } catch (e) { console.error(e); } }
    App.render();
  };

  function brand() {
    const n = state.settings.biz.name;
    $('#brandName').innerHTML = `${OB.esc(n || 'دفتر سفارشات')}<small>مدیریت سفارش و حسابداری</small>`;
  }

  function saveStatus() {
    const el = $('#saveSt'), t = $('#saveTxt'), s = DB.status;
    el.className = `savest ${s}`;
    const last = DB.lastSaved ? `آخرین ذخیره: ${OB.fmtTime(DB.lastSaved)}` : 'هنوز ذخیره‌ای انجام نشده';
    t.textContent = s === 'saving' ? 'در حال ذخیره…' : s === 'saved' ? `ذخیره شد · ${OB.fmtTime(DB.lastSaved).split(' - ')[1]}` : s === 'error' ? 'خطا در ذخیره‌سازی' : last;
    el.title = s === 'error' ? DB.lastError : last;
  }

  async function boot() {
    $('#nav').innerHTML = NAV.map(([k, l, i]) => `<a href="#/${k}" data-r="${k}">${icon(i)} ${l}</a>`).join('');
    $('#menuBtn').innerHTML = icon('menu');
    $('#topNew').innerHTML = `${icon('plus')} <span class="lbl">سفارش جدید</span>`;
    $('#saveBtn').innerHTML = `${icon('save')} <span class="lbl">ذخیره</span>`;
    DB.onStatus(saveStatus); saveStatus();
    try { await Store.init(); }
    catch (e) {
      $('#view').innerHTML = `<div class="banner">امکان دسترسی به ذخیره‌سازی مرورگر وجود ندارد: ${OB.esc(e.message)}<br>اگر در حالت ناشناس (Private) هستید، برنامه را در پنجره عادی باز کنید و مطمئن شوید مرورگر اجازه ذخیره داده را می‌دهد.</div>`;
      return;
    }
    DB.requestPersistence();
    brand(); saveStatus();
    const fb = $('#folderBtn');
    fb.innerHTML = `${icon('alert')} اتصال مجدد پوشه ذخیره‌سازی`;
    fb.onclick = async () => { if (await OB.Folder.check(true)) { await OB.Folder.flush(); UI.toast('پوشه ذخیره‌سازی دوباره متصل شد.'); } };
    OB.Folder.onChange(() => { fb.hidden = OB.Folder.status !== 'needs-permission'; saveStatus(); OB.Views.backup.drawFolder && OB.Views.backup.drawFolder(); });
    await OB.Folder.init();
    if (OB.Folder.status === 'ready') OB.Folder.schedule('all');
    if (window.desktop && window.desktop.isDesktop) {
      const firstSetup = await DB.kvGet('desktopBackupSetupDone', false);
      if (!firstSetup) {
        location.hash = '#/backup';
        const choose = await UI.confirm({
          title: 'انتخاب محل امن ذخیره‌سازی',
          message: 'برای محافظت از اطلاعات، بهتر است پوشه‌ای امن و ترجیحاً روی درایوی جداگانه انتخاب کنید. اگر «انصراف» را بزنید، برنامه از مسیر پیش‌فرض ProgramData استفاده می‌کند؛ حذف یا خرابی اطلاعات ویندوز/پروفایل می‌تواند نسخه‌های آن مسیر را در معرض خطر قرار دهد.',
          okText: 'انتخاب پوشه', cancelText: 'استفاده از مسیر پیش‌فرض'
        });
        if (choose) {
          try {
            const selected = await OB.Folder.choose();
            if (!selected) UI.toast('انتخاب پوشه لغو شد؛ مسیر پیش‌فرض ProgramData استفاده می‌شود.', 'warn', { ms: 9000 });
          } catch (e) { if (e.name !== 'AbortError') UI.toast('انتخاب پوشه انجام نشد؛ مسیر پیش‌فرض استفاده می‌شود: ' + e.message, 'warn'); }
        } else UI.toast('هشدار: اطلاعات در مسیر پیش‌فرض ProgramData ذخیره می‌شود. از فایل پشتیبان خارج از دستگاه نیز نگهداری کنید.', 'warn', { ms: 9000 });
        await DB.tx({ put: { kv: [{ key: 'desktopBackupSetupDone', value: true }] } }, { silentMeta: true });
      }
    }

    let bc = null;
    try { bc = new BroadcastChannel('order-accounting'); } catch (e) { /* ignore */ }
    Store.on((kind) => {
      if (bc && kind !== 'external') bc.postMessage('changed');
      if (kind === 'settings') { brand(); return; }
      if (kind === 'restore') { brand(); App.render(); return; }
      App.rerender();
    });
    if (bc) bc.onmessage = async () => { await Store.reload(); brand(); Store.emit('external'); };

    $('#menuBtn').onclick = () => $('#sidebar').classList.toggle('open');
    $('#topNew').onclick = () => OB.Actions.orderForm();
    $('#saveBtn').onclick = async () => {
      try { await UI.busy('در حال ذخیره‌سازی…', () => Store.fullSave()); UI.toast('همه اطلاعات ذخیره شد.'); } catch (e) { UI.toast('خطا در ذخیره‌سازی: ' + e.message, 'err'); }
    };
    document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); $('#saveBtn').click(); } });
    window.addEventListener('beforeunload', (e) => { if (DB.hasPending()) { e.preventDefault(); e.returnValue = ''; } });
    window.addEventListener('hashchange', App.render);
    document.addEventListener('click', (e) => { if (!e.target.closest('#sidebar,#menuBtn')) $('#sidebar').classList.remove('open'); });
    OB.Backup.startAuto();
    App.render();
  }
  document.addEventListener('DOMContentLoaded', boot);
})(window.OB);
