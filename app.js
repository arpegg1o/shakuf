(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- config ---------- */
  // Collection period: reports are gathered in this window, then submitted to the Authority as one case file.
  const PERIOD = { start: '2026-12-01', end: '2026-12-31' };
  const CHAINS = ['שופרסל', 'רמי לוי', 'יוחננוף', 'ויקטורי', 'אושר עד', 'טיב טעם', 'יינות ביתן', 'מגה', 'קרפור', 'חצי חינם', 'AM:PM', 'אחר'];
  const CITIES = ['רחובות', 'נס ציונה', 'תל אביב', 'ירושלים', 'חיפה', 'ראשון לציון', 'באר שבע', 'פתח תקווה', 'אשדוד', 'נתניה', 'מודיעין', 'יבנה', 'חולון', 'רמת גן', 'כפר סבא'];
  const VIOLATION = 'מוצר ללא סימון מחיר כלל';

  /* ---------- storage (Supabase: shared Postgres DB + photo bucket) ---------- */
  const CFG = window.SHAKUF_CONFIG || {};
  const sb = window.supabase && CFG.url ? window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: false } }) : null;
  const photoUrl = path => path ? sb.storage.from('photos').getPublicUrl(path).data.publicUrl : null;
  const fromRow = r => ({
    id: r.id, chain: r.chain, city: r.city, address: r.address, product: r.product, date: r.seen_date,
    submitted: Date.parse(r.created_at), photo: photoUrl(r.photo_path), receipt: photoUrl(r.receipt_path),
    photoPath: r.photo_path, receiptPath: r.receipt_path
  });
  const DB = {
    async all() {
      const out = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from('reports').select('*').order('created_at', { ascending: true }).range(from, from + 999);
        if (error) throw error;
        out.push(...data.map(fromRow));
        if (data.length < 1000) return out;
      }
    },
    async add(r, productBlob, receiptBlob) {
      const id = crypto.randomUUID(), base = `reports/${id}/`;
      const up = async (name, blob) => {
        const { error } = await sb.storage.from('photos').upload(base + name, blob, { contentType: 'image/jpeg', upsert: false });
        if (error) throw error;
        return base + name;
      };
      const photo_path = await up('product.jpg', productBlob);
      const receipt_path = receiptBlob ? await up('receipt.jpg', receiptBlob) : null;
      const row = { id, chain: r.chain, city: r.city, address: r.address, product: r.product, seen_date: r.date, photo_path, receipt_path };
      const { error } = await sb.from('reports').insert(row);
      if (error) throw error;
      return fromRow({ ...row, created_at: new Date().toISOString() });
    }
  };
  let reports = [];

  /* ---------- helpers ---------- */
  const norm = s => (s || '').toString().trim().replace(/\s+/g, ' ').replace(/["'״׳.,-]/g, '').toLowerCase();
  const keyOf = r => [r.chain, norm(r.city), norm(r.address), norm(r.product)].join('|');
  const storeKey = r => [r.chain, norm(r.city), norm(r.address)].join('|');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const day = iso => new Date(iso + 'T00:00:00');
  const fmtDate = d => (typeof d === 'string' ? day(d) : new Date(d)).toLocaleDateString('he-IL');
  const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const sev = n => (n >= 4 ? ['h', 'גבוהה'] : n >= 2 ? ['m', 'בינונית'] : ['l', 'נמוכה']);
  const toast = msg => {
    const t = $('#toast'); t.innerHTML = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 4500);
  };
  function countTo(el, to, dur = 1000) {
    const from = +el.dataset.cur || 0, start = performance.now(), sep = el.dataset.sep;
    const pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    const step = now => {
      const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
      const v = Math.round(from + (to - from) * e);
      el.textContent = pre + (sep ? v.toLocaleString('he-IL') : v) + suf;
      if (p < 1) requestAnimationFrame(step); else el.dataset.cur = to;
    };
    requestAnimationFrame(step);
  }

  function cases() {
    const m = new Map();
    for (const r of reports) {
      const k = keyOf(r);
      if (!m.has(k)) m.set(k, { key: k, chain: r.chain, city: r.city, address: r.address, product: r.product, reports: [], dates: new Set(), photos: [], receipts: [] });
      const c = m.get(k);
      c.reports.push(r); c.dates.add(r.date);
      if (r.photo) c.photos.push(r.photo);
      if (r.receipt) c.receipts.push(r.receipt);
    }
    return [...m.values()].sort((a, b) => b.reports.length - a.reports.length);
  }

  /* ---------- period ---------- */
  const periodState = () => {
    const s = day(PERIOD.start), e = day(PERIOD.end), now = new Date();
    const endOfLast = new Date(e); endOfLast.setDate(endOfLast.getDate() + 1);
    const total = endOfLast - s, done = Math.min(Math.max(now - s, 0), total);
    return { open: now >= s && now < endOfLast, before: now < s, pct: (done / total) * 100, daysLeft: Math.ceil((endOfLast - now) / 864e5) };
  };
  function renderPeriod() {
    const p = periodState(), box = $('#periodBox');
    box.classList.toggle('closed', !p.open);
    box.innerHTML = `<div class="period-top"><span>📅 תקופת איסוף: <b>${fmtDate(PERIOD.start)} – ${fmtDate(PERIOD.end)}</b></span>
      <span>${p.open ? `נותרו <b>${p.daysLeft}</b> ימים להגשה לרשות` : p.before ? 'האיסוף טרם החל' : 'תקופת האיסוף הסתיימה. התיק הועבר לרשות'}</span></div>
      <div class="track"><div class="fill" style="width:${p.pct}%"></div></div>`;
    $('#submitBtn').disabled = !p.open;
    $('#date').min = PERIOD.start;
    $('#date').max = todayISO() < PERIOD.end ? todayISO() : PERIOD.end;
  }

  /* ---------- nav + reveal ---------- */
  addEventListener('scroll', () => $('#nav').classList.toggle('scrolled', scrollY > 10), { passive: true });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    $$('[data-count]', e.target).forEach(n => { if (!n.dataset.done) { n.dataset.done = 1; countTo(n, +n.dataset.count, 1800); } });
    $$('.fill[data-w]', e.target).forEach(f => (f.style.width = f.dataset.w));
    io.unobserve(e.target);
  }), { threshold: 0.12 });
  $$('.stat, .survey, .step, .kpi, .pc-card, .pr, .section-head, .casefile').forEach(el => { el.classList.add('reveal'); io.observe(el); });

  /* ---------- static content ---------- */
  const SURVEY = [
    ['נתקלו במוצרים שמחירם לא מסומן (כולל "חלקית")', 85.6],
    ['מתקשים להשוות מחירים כשאין סימון', 80.6],
    ['היו מדווחים אילו התהליך היה פחות בירוקרטי', 72.6],
    ['נתקלו במחיר שסומן במקום לא נראה לעין', 58.1],
    ['נתקלו בפער בין מחיר המדף למחיר בקופה', 54.9],
    ['לא נעים להם להחזיר מוצר שהתגלה כיקר בקופה', 50]
  ];
  $('#surveyBars').innerHTML = SURVEY.map(([l, v]) =>
    `<div class="bar"><label>${l}</label><div class="track"><div class="fill" data-w="${v}%"></div></div><b>${v}%</b></div>`).join('');
  const TICK = ['<b>8</b> מפקחים לכל הארץ', '<b>680,000</b> עוסקים', '<b>37%</b> מהסניפים: אי-סימון מחירים', '<b>4.5 מיליון ₪</b> קוצצו מתקציב הרשות', '<b>−25%</b> תיקי אכיפה 2022–2024', '<b>×2</b> תלונות', '<b>סעיף 17ב׳</b> לחוק הגנת הצרכן', '<b>80.6%</b> מתקשים להשוות מחירים'];
  $('#ticker').innerHTML = [...TICK, ...TICK].map(t => `<span class="ticker-item">${t}</span>`).join('<span class="ticker-item">•</span>');
  $('#chain').insertAdjacentHTML('beforeend', CHAINS.map(c => `<option>${c}</option>`).join(''));
  $('#cities').innerHTML = CITIES.map(c => `<option value="${c}">`).join('');
  $('#date').value = todayISO();

  /* ---------- photo slots ---------- */
  const photos = { product: null, receipt: null };
  const compress = f => new Promise((res, rej) => {
    if (!f || !f.type.startsWith('image/')) return rej(new Error('not an image'));
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      const max = 1100, s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(blob => blob ? res({ url: URL.createObjectURL(blob), blob }) : rej(new Error('encode failed')), 'image/jpeg', 0.8);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
    img.src = url;
  });
  $$('.dropzone[data-slot]').forEach(dz => {
    const slot = dz.dataset.slot, input = $('input', dz), img = $('img', dz), empty = $('.dz-empty', dz), clr = $('.dz-clear', dz);
    const set = d => { if (photos[slot]) URL.revokeObjectURL(photos[slot].url); photos[slot] = d; img.src = d ? d.url : ''; img.hidden = !d; clr.hidden = !d; empty.hidden = !!d; if (d) dz.classList.remove('err'); };
    const load = f => compress(f).then(set).catch(() => toast('⚠️ הקובץ אינו תמונה תקינה'));
    dz._set = set;
    dz.addEventListener('click', e => { if (!e.target.closest('.dz-clear')) input.click(); });
    dz.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', () => input.files[0] && load(input.files[0]));
    clr.addEventListener('click', e => { e.stopPropagation(); set(null); input.value = ''; });
    ['dragenter', 'dragover'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.remove('over'); }));
    dz.addEventListener('drop', e => e.dataTransfer.files[0] && load(e.dataTransfer.files[0]));
  });

  /* ---------- form ---------- */
  const fields = { chain: 'רשת', city: 'עיר', address: 'כתובת הסניף', date: 'תאריך', product: 'שם המוצר' };
  $$('#reportForm input, #reportForm select').forEach(el => el.addEventListener('input', () => el.classList.remove('err')));

  $('#reportForm').addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('#formErr'), missing = [];
    let firstBad = null;
    const mark = (el, label) => { el.classList.add('err'); missing.push(label); firstBad = firstBad || el; };

    if (!photos.product) mark($('.dropzone[data-slot=product]'), 'תמונת המוצר');
    for (const [id, label] of Object.entries(fields)) {
      const el = $('#' + id), v = el.value.trim();
      el.classList.remove('err');
      if (!v || (id !== 'date' && id !== 'chain' && v.length < 2)) mark(el, label);
    }
    const d = $('#date').value;
    if (d && (d < $('#date').min || d > $('#date').max)) {
      mark($('#date'), `תאריך בתוך תקופת האיסוף ועד היום (${fmtDate($('#date').min)}–${fmtDate($('#date').max)})`);
    }
    if (missing.length) {
      err.innerHTML = `<b>הדיווח לא נשלח.</b> כדי שהדיווח יהיה שמיש לרשות חסרים: ${missing.join(', ')}.`;
      err.hidden = false; firstBad.focus?.(); firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    err.hidden = true;

    const btn = $('#submitBtn'), label = btn.textContent;
    btn.disabled = true; btn.textContent = '⏳ שולח…';
    const input = { chain: $('#chain').value, city: $('#city').value.trim(), address: $('#address').value.trim(), product: $('#product').value.trim(), date: d };
    const dupes = reports.filter(x => keyOf(x) === keyOf(input)).length;
    let r;
    try { r = await DB.add(input, photos.product.blob, photos.receipt?.blob); }
    catch (ex) {
      console.error(ex);
      err.innerHTML = '<b>הדיווח לא נשלח.</b> ' + (navigator.onLine ? 'אירעה שגיאה בשרת, נסו שוב בעוד רגע.' : 'אין חיבור לאינטרנט.');
      err.hidden = false; btn.disabled = false; btn.textContent = label; return;
    }
    btn.disabled = false; btn.textContent = label;
    reports.push(r);
    lastNew = keyOf(r);
    render(); confetti();
    toast(dupes
      ? `🔁 <b>דיווח כפול זוהה.</b> אוחד לתיק קיים, עכשיו ${dupes + 1} אישורים.`
      : '✅ <b>תודה!</b> הדיווח נוסף לתיק המרוכז.');
    e.target.reset(); $('#date').value = todayISO();
    $$('.dropzone[data-slot]').forEach(dz => dz._set(null));
    setTimeout(() => $('#case').scrollIntoView({ behavior: 'smooth' }), 900);
  });

  /* ---------- render ---------- */
  let lastNew = null;
  function render() {
    const cs = cases(), stores = new Set(reports.map(storeKey));
    const k = { kTotal: reports.length, kUnique: cs.length, kDupes: reports.length - cs.length, kStores: stores.size };
    Object.entries(k).forEach(([id, v]) => countTo($('#' + id), v, 800));

    $('#reportsList').innerHTML = cs.length ? cs.map(c => {
      const ph = c.photos[0], rc = c.receipts[0];
      const dates = [...c.dates].sort();
      return `<div class="rcard ${c.key === lastNew ? 'new' : ''}">
        <div class="imgs ${rc ? 'two' : ''}">${ph ? `<img src="${ph}" alt="תמונת המוצר">` : ''}${rc ? `<img src="${rc}" alt="קבלה">` : ''}</div>
        <div class="body">
          <b>${esc(c.product)}</b>
          <small>${esc(c.chain)} · ${esc(c.address)}, ${esc(c.city)}</small>
          <small>📅 ${dates.length > 1 ? `${fmtDate(dates[0])} – ${fmtDate(dates.at(-1))}` : fmtDate(dates[0])}</small>
          <div class="tags"><span class="badge warn">ללא מחיר</span>${c.reports.length > 1 ? `<span class="badge">🔁 ${c.reports.length} אישורים</span>` : ''}${c.receipts.length ? `<span class="badge">🧾 קבלה</span>` : ''}</div>
        </div>
      </div>`;
    }).join('') : `<div class="empty"><div class="dz-ic">📭</div><b>עדיין לא התקבלו דיווחים</b><p>הדיווח הראשון שיישלח יופיע כאן ויתווסף לתיק המרוכז.</p><a href="#report" class="btn btn-primary">לדיווח הראשון</a></div>`;

    renderCase(cs, stores);
  }

  $('#reportsList').addEventListener('click', async e => {
    const img = e.target.closest('.imgs img');
    if (img) { const lb = document.createElement('div'); lb.className = 'lightbox'; lb.innerHTML = `<img src="${img.src}" alt="">`; lb.onclick = () => lb.remove(); document.body.append(lb); return; }
  });

  function renderCase(cs, stores) {
    const groups = new Map();
    cs.forEach(c => { const k = storeKey(c); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c); });
    const sorted = [...groups.values()].sort((a, b) => b.reduce((s, c) => s + c.reports.length, 0) - a.reduce((s, c) => s + c.reports.length, 0));
    const year = day(PERIOD.start).getFullYear(), month = String(day(PERIOD.start).getMonth() + 1).padStart(2, '0');
    $('#casefile').innerHTML = `
      <div class="cf-head">
        <div>
          <small>לכבוד: הרשות להגנת הצרכן ולסחר הוגן</small>
          <h3>תיק מרוכז: מוצרים ללא סימון מחיר (סעיף 17ב׳)</h3>
          <small>תיק מס׳ ${year}-${month} · תקופת איסוף: ${fmtDate(PERIOD.start)}–${fmtDate(PERIOD.end)} · הופק ב-${new Date().toLocaleDateString('he-IL')}</small>
        </div>
        <div class="stamp">${periodState().open ? 'בתהליך איסוף' : 'מוכן להגשה'}</div>
      </div>
      <div class="cf-meta">
        <div><small>סניפים</small><b>${stores.size}</b></div>
        <div><small>הפרות ייחודיות</small><b>${cs.length}</b></div>
        <div><small>דיווחי ציבור</small><b>${reports.length}</b></div>
        <div><small>כפילויות שאוחדו</small><b>${reports.length - cs.length}</b></div>
      </div>
      ${sorted.length ? sorted.map(list => {
        const c0 = list[0], n = list.reduce((s, c) => s + c.reports.length, 0);
        return `<div class="cf-store"><h4>${esc(c0.chain)}, ${esc(c0.address)}, ${esc(c0.city)} <span>${list.length} מוצרים · ${n} דיווחים</span></h4>
          <table><thead><tr><th>מוצר</th><th>תאריכים</th><th>אישורים</th><th>חומרה</th><th>תיעוד</th></tr></thead><tbody>
          ${list.map(c => { const [cl, lb] = sev(c.reports.length); const ds = [...c.dates].sort().map(fmtDate).join(', ');
            return `<tr><td>${esc(c.product)}</td><td>${ds}</td><td>${c.reports.length}</td><td class="sev ${cl}">${lb}</td>
              <td>${c.photos[0] ? `<img src="${c.photos[0]}" alt="">` : ''}${c.receipts[0] ? `<img src="${c.receipts[0]}" alt="">` : ''}</td></tr>`; }).join('')}
          </tbody></table></div>`;
      }).join('') : '<p style="color:#64748b">טרם התקבלו דיווחים בתקופת האיסוף.</p>'}
      <div class="cf-legal">
        <b>בסיס משפטי:</b> סעיף 17ב׳ לחוק הגנת הצרכן, התשמ״א-1981, מחייב עוסק להציג את המחיר הכולל על גבי הטובין או על אריזתם, במקום הנראה לעין.
        לפי סעיף 20א׳, הממונה ומפקחי הרשות מוסמכים לאכוף הוראה זו.
        כל הדיווחים בתיק הם על מוצרים שהוצגו למכירה ללא סימון מחיר כלל, ונאספו מהציבור באופן אנונימי. כל דיווח כולל רשת, כתובת סניף, תאריך ותמונת המוצר.
        דיווחים על אותו מוצר באותו סניף אוחדו לרשומה אחת.
      </div>`;
  }

  /* ---------- exports ---------- */
  $('#printBtn').addEventListener('click', () => print());
  $('#csvBtn').addEventListener('click', () => {
    const rows = [['רשת', 'עיר', 'כתובת', 'מוצר', 'סוג הפרה', 'אישורים', 'תאריכים', 'צילום קבלה']];
    cases().forEach(c => rows.push([c.chain, c.city, c.address, c.product, VIOLATION, c.reports.length, [...c.dates].sort().join(' '), c.receipts.length ? 'כן' : 'לא']));
    const csv = '﻿' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'shakuf-case-file.csv'; a.click();
    toast('⬇️ הקובץ ירד');
  });
  $('#mailBtn').addEventListener('click', () => {
    const cs = cases();
    const body = `שלום רב,\n\nמצורף תיק מרוכז של ${cs.length} מוצרים שהוצגו למכירה ללא סימון מחיר כלל, בניגוד לסעיף 17ב׳ לחוק הגנת הצרכן. הדיווחים נאספו מ-${reports.length} דיווחי ציבור בתקופה ${fmtDate(PERIOD.start)}–${fmtDate(PERIOD.end)}.\n\n` +
      cs.slice(0, 20).map(c => `• ${c.chain}, ${c.address}, ${c.city}: ${c.product} (${c.reports.length} אישורים)`).join('\n') +
      `\n\nהתיק המלא, כולל תמונות, מצורף כקובץ PDF.\n\nבברכה,\nצוות "שקוף", בית ספר קציר, רחובות`;
    location.href = `mailto:?subject=${encodeURIComponent('תיק מרוכז: מוצרים ללא סימון מחיר')}&body=${encodeURIComponent(body)}`;
  });
  $('#zipBtn').addEventListener('click', async () => {
    if (!reports.length) return toast('אין עדיין דיווחים לייצוא');
    if (!window.JSZip) return toast('⚠️ רכיב ה-ZIP לא נטען');
    const btn = $('#zipBtn'), label = btn.textContent;
    btn.disabled = true;
    try {
      await refresh();
      const zip = new JSZip(), safe = s => s.replace(/[\\/:*?"<>|]/g, '_').slice(0, 60);
      const rows = [['מס׳ דיווח', 'נשלח', 'תאריך', 'רשת', 'עיר', 'כתובת', 'מוצר', 'סוג הפרה', 'תמונת מוצר', 'צילום קבלה']];
      let done = 0;
      for (const r of reports) {
        const dir = `${safe(r.chain + ' - ' + r.address + ', ' + r.city)}/${r.date}_${safe(r.product)}_${r.id.slice(0, 8)}`;
        for (const [k, u] of [['product', r.photo], ['receipt', r.receipt]]) {
          if (!u) continue;
          const res = await fetch(u); if (res.ok) zip.file(`${dir}/${k}.jpg`, await res.blob());
        }
        rows.push([r.id, new Date(r.submitted).toISOString(), r.date, r.chain, r.city, r.address, r.product, VIOLATION, `${dir}/product.jpg`, r.receipt ? `${dir}/receipt.jpg` : '']);
        btn.textContent = `⏳ ${++done}/${reports.length}`;
      }
      zip.file('all-reports.csv', '\ufeff' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n'));
      const blob = await zip.generateAsync({ type: 'blob' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `shakuf-${PERIOD.start}_${PERIOD.end}.zip`; a.click();
      toast('📦 הקובץ ירד: כל הדיווחים והתמונות');
    } catch (ex) { console.error(ex); toast('⚠️ הייצוא נכשל, נסו שוב'); }
    btn.disabled = false; btn.textContent = label;
  });

  /* ---------- confetti ---------- */
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = $('#confetti'), ctx = cv.getContext('2d');
    cv.width = innerWidth; cv.height = innerHeight;
    const cols = ['#10b981', '#22d3ee', '#fbbf24', '#f472b6', '#fff'];
    const ps = Array.from({ length: 140 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.6, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 16 - 6, s: Math.random() * 6 + 4, c: cols[Math.random() * 5 | 0], r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4 }));
    let f = 0;
    (function loop() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ps.forEach(p => { p.vy += 0.45; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6); ctx.restore(); });
      if (++f < 120) requestAnimationFrame(loop); else ctx.clearRect(0, 0, cv.width, cv.height);
    })();
  }

  /* ---------- boot ---------- */
  async function refresh() {
    const all = await DB.all();
    const changed = all.length !== reports.length || all.some((r, i) => r.id !== reports[i]?.id);
    if (changed) { reports = all; render(); }
  }
  renderPeriod();
  if (!sb) { render(); toast('⚠️ השרת אינו מוגדר'); }
  else {
    refresh().catch(ex => { console.error(ex); render(); toast('⚠️ לא ניתן לטעון את הדיווחים מהשרת'); });
    setInterval(() => document.visibilityState === 'visible' && refresh().catch(() => {}), 30000);
  }
})();
