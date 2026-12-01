(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const STORE_KEY = 'shakuf.reports.v2';

  const CHAINS = ['שופרסל', 'רמי לוי', 'יוחננוף', 'ויקטורי', 'אושר עד', 'טיב טעם', 'יינות ביתן', 'מגה', 'קרפור', 'חצי חינם', 'AM:PM', 'אחר'];
  const CITIES = {
    'רחובות': [31.8928, 34.8113], 'תל אביב': [32.0853, 34.7818], 'ירושלים': [31.7683, 35.2137],
    'חיפה': [32.794, 34.9896], 'ראשון לציון': [31.973, 34.7925], 'נס ציונה': [31.9293, 34.7987],
    'באר שבע': [31.2518, 34.7913], 'פתח תקווה': [32.0871, 34.8875], 'אשדוד': [31.8044, 34.6553],
    'נתניה': [32.3215, 34.8532], 'מודיעין': [31.8969, 35.0095], 'יבנה': [31.8781, 34.7397],
    'חולון': [32.0158, 34.7874], 'רמת גן': [32.0684, 34.8248], 'כפר סבא': [32.1782, 34.9076]
  };
  const VIOL = {
    none: { label: 'אין מחיר בכלל', color: '#f43f5e' },
    hidden: { label: 'מחיר לא נראה לעין', color: '#f59e0b' },
    mismatch: { label: 'פער מדף / קופה', color: '#22d3ee' },
    partial: { label: 'מחיר חלקי', color: '#a78bfa' }
  };

  /* ---------- data ---------- */
  const norm = s => (s || '').toString().trim().replace(/\s+/g, ' ').replace(/["'״׳.,-]/g, '').toLowerCase();
  const keyOf = r => [r.chain, norm(r.city), norm(r.address), norm(r.product)].join('|');
  const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
  const jitter = (seed, amt = 0.018) => ((hash(seed) % 1000) / 1000 - 0.5) * amt;
  const coordsFor = (city, addr) => {
    const base = CITIES[city] || CITIES['רחובות'];
    const s = city + addr;
    return [base[0] + jitter(s), base[1] + jitter(s + 'x')];
  };

  function seed() {
    const S = [
      ['רמי לוי', 'רחובות', 'הרצל 120', 'חלב 3% 1 ליטר', 'none', 5],
      ['שופרסל', 'רחובות', 'בילו 15', 'גבינה לבנה 5%', 'hidden', 3],
      ['יוחננוף', 'רחובות', 'הנשיא הראשון 40', 'קפה נמס 200 גרם', 'none', 4],
      ['ויקטורי', 'נס ציונה', 'וייצמן 8', 'שמן קנולה 1 ליטר', 'mismatch', 2],
      ['שופרסל', 'תל אביב', 'אבן גבירול 60', 'במבה 80 גרם', 'none', 6],
      ['טיב טעם', 'תל אביב', 'דיזנגוף 140', 'חזה עוף טרי', 'partial', 2],
      ['אושר עד', 'ירושלים', 'תלפיות 22', 'אורז בסמטי 1 ק"ג', 'none', 3],
      ['רמי לוי', 'ירושלים', 'פייר קניג 26', 'שוקולד חלב 100 גרם', 'hidden', 2],
      ['יינות ביתן', 'חיפה', 'חורב 5', 'יוגורט 4 יחידות', 'mismatch', 3],
      ['שופרסל', 'חיפה', 'מוריה 90', 'לחם אחיד פרוס', 'none', 2],
      ['מגה', 'ראשון לציון', 'רוטשילד 50', 'טונה בשמן 4 יחידות', 'none', 4],
      ['קרפור', 'ראשון לציון', 'סחרוב 20', 'נייר טואלט 32 גלילים', 'partial', 2],
      ['חצי חינם', 'באר שבע', 'חברון 12', 'ביצים L תבנית 12', 'none', 3],
      ['רמי לוי', 'באר שבע', 'יצחק רגר 60', 'פסטה 500 גרם', 'hidden', 1],
      ['ויקטורי', 'פתח תקווה', 'ז\'בוטינסקי 72', 'חומוס 400 גרם', 'none', 2],
      ['שופרסל', 'אשדוד', 'הבנים 3', 'מים מינרליים 6 יחידות', 'mismatch', 2],
      ['יוחננוף', 'נתניה', 'הרצל 30', 'קוטג׳ 5%', 'none', 3],
      ['AM:PM', 'תל אביב', 'אלנבי 77', 'משקה אנרגיה', 'none', 5],
      ['אושר עד', 'מודיעין', 'עמק דותן 2', 'סוכר 1 ק"ג', 'hidden', 1],
      ['שופרסל', 'יבנה', 'שדרות דואני 30', 'תירס שימורים', 'partial', 1],
      ['רמי לוי', 'חולון', 'המרכבה 26', 'חיתולים מידה 4', 'none', 4],
      ['טיב טעם', 'רמת גן', 'ביאליק 76', 'גבינה צהובה 28%', 'mismatch', 2],
      ['יוחננוף', 'כפר סבא', 'ויצמן 140', 'שמפו 700 מ"ל', 'hidden', 1],
      ['שופרסל', 'רחובות', 'בילו 15', 'מעדן שוקו', 'none', 2],
      ['רמי לוי', 'רחובות', 'הרצל 120', 'לחם מחיטה מלאה', 'hidden', 3],
    ];
    const now = Date.now();
    const reports = [];
    S.forEach((s, i) => {
      for (let k = 0; k < s[5]; k++) {
        reports.push({
          id: 'seed-' + i + '-' + k, chain: s[0], city: s[1], address: s[2], product: s[3], violation: s[4],
          ts: now - (((Math.imul(hash(i + '-' + k), 2654435761) >>> 0) % (14 * 24)) + 1) * 3600e3, photo: null, demo: true,
          shelfPrice: s[4] === 'mismatch' ? 9.9 + (i % 5) : null, checkoutPrice: s[4] === 'mismatch' ? 12.9 + (i % 5) : null
        });
      }
    });
    return reports;
  }

  let reports;
  try { reports = JSON.parse(localStorage.getItem(STORE_KEY)) || seed(); } catch { reports = seed(); }
  const save = () => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(reports)); }
    catch { // quota exceeded: drop oldest photos
      reports.filter(r => r.photo).slice(0, -3).forEach(r => (r.photo = null));
      try { localStorage.setItem(STORE_KEY, JSON.stringify(reports)); } catch {}
    }
  };

  function cases() {
    const m = new Map();
    for (const r of reports) {
      const k = keyOf(r);
      if (!m.has(k)) m.set(k, { key: k, chain: r.chain, city: r.city, address: r.address, product: r.product, violation: r.violation, reports: [], first: r.ts, last: r.ts, photo: null, lat: r.lat, lng: r.lng });
      const c = m.get(k);
      c.reports.push(r);
      c.first = Math.min(c.first, r.ts); c.last = Math.max(c.last, r.ts);
      if (r.photo && !c.photo) c.photo = r.photo;
      if (r.lat && !c.lat) { c.lat = r.lat; c.lng = r.lng; }
      if (r.shelfPrice) { c.shelfPrice = r.shelfPrice; c.checkoutPrice = r.checkoutPrice; }
    }
    return [...m.values()].sort((a, b) => b.reports.length - a.reports.length || b.last - a.last);
  }
  const storeKey = c => c.chain + '|' + norm(c.city) + '|' + norm(c.address);
  const sev = n => (n >= 4 ? ['h', 'גבוהה'] : n >= 2 ? ['m', 'בינונית'] : ['l', 'נמוכה']);

  /* ---------- helpers ---------- */
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => n.toLocaleString('he-IL');
  const ago = ts => {
    const m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return 'עכשיו';
    if (m < 60) return `לפני ${m} דק׳`;
    const h = Math.round(m / 60);
    if (h < 24) return `לפני ${h} שע׳`;
    return `לפני ${Math.round(h / 24)} ימים`;
  };
  const toast = msg => {
    const t = $('#toast'); t.innerHTML = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 4200);
  };
  function countTo(el, to, dur = 1400) {
    const from = +el.dataset.cur || 0, start = performance.now(), sep = el.dataset.sep;
    const pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    const step = now => {
      const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
      const v = Math.round(from + (to - from) * e);
      el.textContent = pre + (sep ? fmt(v) : v) + suf;
      if (p < 1) requestAnimationFrame(step); else el.dataset.cur = to;
    };
    requestAnimationFrame(step);
  }

  /* ---------- nav + reveal ---------- */
  addEventListener('scroll', () => $('#nav').classList.toggle('scrolled', scrollY > 10), { passive: true });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    $$('[data-count]', e.target).forEach(n => { if (!n.dataset.done) { n.dataset.done = 1; countTo(n, +n.dataset.count, 1800); } });
    $$('.fill[data-w]', e.target).forEach(f => (f.style.width = f.dataset.w));
    io.unobserve(e.target);
  }), { threshold: 0.15 });
  const observe = () => $$('.stat, .survey, .step, .kpi, .card, .pr, .section-head, .casefile').forEach(el => { if (!el.classList.contains('reveal')) { el.classList.add('reveal'); io.observe(el); } });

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
  $('#cities').innerHTML = Object.keys(CITIES).map(c => `<option value="${c}">`).join('');

  /* ---------- photo ---------- */
  let photoData = null;
  const dz = $('#dropzone'), file = $('#photo');
  const setPhoto = d => {
    photoData = d;
    $('#dzPreview').src = d || ''; $('#dzPreview').hidden = !d; $('#dzClear').hidden = !d; $('#dzEmpty').hidden = !!d;
  };
  const readImg = f => {
    if (!f || !f.type.startsWith('image/')) return;
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      const max = 640, s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      setPhoto(c.toDataURL('image/jpeg', 0.72)); URL.revokeObjectURL(url);
    };
    img.src = url;
  };
  dz.addEventListener('click', e => { if (e.target.id !== 'dzClear') file.click(); });
  dz.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
  file.addEventListener('change', () => readImg(file.files[0]));
  $('#dzClear').addEventListener('click', e => { e.stopPropagation(); setPhoto(null); file.value = ''; });
  ['dragenter', 'dragover'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.remove('over'); }));
  dz.addEventListener('drop', e => readImg(e.dataTransfer.files[0]));

  /* ---------- form ---------- */
  let geo = null;
  $$('input[name=v]').forEach(r => r.addEventListener('change', () => ($('#mismatchRow').hidden = r.value !== 'mismatch' || !r.checked)));
  $('#geoBtn').addEventListener('click', () => {
    if (!navigator.geolocation) return toast('הדפדפן לא תומך במיקום');
    $('#geoBtn').textContent = '⏳ מאתר…';
    navigator.geolocation.getCurrentPosition(p => {
      geo = [p.coords.latitude, p.coords.longitude];
      $('#geoBtn').textContent = '✓ מיקום נקלט';
      // pick nearest known city
      let best = null, bd = 1e9;
      for (const [c, [la, ln]] of Object.entries(CITIES)) { const d = (la - geo[0]) ** 2 + (ln - geo[1]) ** 2; if (d < bd) { bd = d; best = c; } }
      if (!$('#city').value && bd < 0.05) $('#city').value = best;
      if (!$('#address').value) $('#address').value = 'סניף במיקום הנוכחי';
    }, () => { $('#geoBtn').textContent = '📍 המיקום שלי'; toast('לא ניתן לאתר מיקום'); }, { timeout: 8000 });
  });

  $('#reportForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = { chain: $('#chain'), city: $('#city'), address: $('#address'), product: $('#product') };
    let bad = [];
    Object.entries(f).forEach(([k, el]) => { const ok = el.value.trim(); el.classList.toggle('err', !ok); if (!ok) bad.push(k); });
    const v = $('input[name=v]:checked').value;
    const err = $('#formErr');
    if (bad.length) { err.textContent = 'נא למלא רשת, עיר, כתובת ושם מוצר.'; err.hidden = false; f[bad[0]].focus(); return; }
    err.hidden = true;
    const city = f.city.value.trim(), address = f.address.value.trim();
    const [lat, lng] = geo || coordsFor(city, address);
    const r = {
      id: 'r-' + Date.now().toString(36), chain: f.chain.value, city, address, product: f.product.value.trim(), violation: v,
      ts: Date.now(), photo: photoData, lat, lng,
      shelfPrice: v === 'mismatch' ? +$('#shelfPrice').value || null : null,
      checkoutPrice: v === 'mismatch' ? +$('#checkoutPrice').value || null : null
    };
    const existing = reports.filter(x => keyOf(x) === keyOf(r)).length;
    reports.push(r); save();
    lastNew = keyOf(r);
    render();
    confetti();
    toast(existing
      ? `🔁 <b>דיווח כפול זוהה!</b> אוחד לתיק קיים, עכשיו ${existing + 1} אישורים. חסכנו לרשות טיפול כפול.`
      : '✅ <b>תודה!</b> הדיווח נוסף לתיק המרוכז.');
    e.target.reset(); setPhoto(null); geo = null; $('#geoBtn').textContent = '📍 המיקום שלי'; $('#mismatchRow').hidden = true;
    setTimeout(() => $('#dashboard').scrollIntoView({ behavior: 'smooth' }), 900);
  });

  /* ---------- map ---------- */
  let map, layer, lastNew = null;
  function initMap() {
    if (!window.L) { $('#map').innerHTML = '<p style="padding:20px;color:#8b9bb3">המפה לא נטענה (אין חיבור לאינטרנט)</p>'; return; }
    map = L.map('map', { zoomControl: true, scrollWheelZoom: false, attributionControl: true }).setView([31.95, 34.85], 8);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap', maxZoom: 19, className: 'map-tiles'
    }).addTo(map);
    layer = L.layerGroup().addTo(map);
  }
  function renderMap(cs) {
    if (!map) return;
    layer.clearLayers();
    const byStore = new Map();
    cs.forEach(c => { const k = storeKey(c); if (!byStore.has(k)) byStore.set(k, []); byStore.get(k).push(c); });
    let focus = null;
    byStore.forEach(list => {
      const c0 = list[0];
      const ll = c0.lat ? [c0.lat, c0.lng] : coordsFor(c0.city, c0.address);
      const n = list.reduce((a, c) => a + c.reports.length, 0);
      const cls = n >= 5 ? '' : n >= 3 ? 'mid' : 'low';
      const size = 14 + Math.min(18, n * 2);
      const m = L.marker(ll, { icon: L.divIcon({ className: '', html: `<div class="pin ${cls}" style="width:${size}px;height:${size}px"></div>`, iconSize: [size, size] }) });
      const photo = list.find(c => c.photo)?.photo;
      m.bindPopup(`<b>${esc(c0.chain)} · ${esc(c0.city)}</b><br><small>${esc(c0.address)}</small><br>
        ${list.map(c => `• ${esc(c.product)} <small>(${c.reports.length})</small>`).join('<br>')}
        ${photo ? `<img src="${photo}" alt="">` : ''}`);
      m.addTo(layer);
      if (lastNew && list.some(c => c.key === lastNew)) focus = [m, ll];
    });
    if (focus) { setTimeout(() => { map.flyTo(focus[1], 13, { duration: 1.6 }); setTimeout(() => focus[0].openPopup(), 1700); }, 1200); }
  }

  /* ---------- render ---------- */
  function render() {
    const cs = cases();
    const stores = new Set(cs.map(storeKey));
    const k = { kTotal: reports.length, kUnique: cs.length, kDupes: reports.length - cs.length, kStores: stores.size };
    Object.entries(k).forEach(([id, v]) => countTo($('#' + id), v, 900));

    // chain bars
    const byChain = {};
    reports.forEach(r => (byChain[r.chain] = (byChain[r.chain] || 0) + 1));
    const top = Object.entries(byChain).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const max = top[0]?.[1] || 1;
    $('#chainBars').innerHTML = top.map(([c, n]) =>
      `<div class="hbar"><span>${esc(c)}</span><div class="track"><div class="fill" style="width:${(n / max) * 100}%"></div></div><b>${n}</b></div>`).join('');

    // donut
    const byV = {}; reports.forEach(r => (byV[r.violation] = (byV[r.violation] || 0) + 1));
    const C = 2 * Math.PI * 15.915; let off = 0;
    $('#donut').innerHTML = '<circle cx="21" cy="21" r="15.915" stroke="#1e293b"/>' + Object.entries(VIOL).map(([key, { color }]) => {
      const p = (byV[key] || 0) / reports.length * 100; const s = `<circle cx="21" cy="21" r="15.915" stroke="${color}" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="${-off}"/>`; off += p; return s;
    }).join('');
    $('#legend').innerHTML = Object.entries(VIOL).map(([key, { label, color }]) =>
      `<li><i style="background:${color}"></i>${label} · <b>${Math.round((byV[key] || 0) / reports.length * 100)}%</b></li>`).join('');

    // feed
    const recent = [...reports].sort((a, b) => b.ts - a.ts).slice(0, 14);
    const counts = new Map(cs.map(c => [c.key, c.reports.length]));
    $('#feed').innerHTML = recent.map((r, i) => `<li class="${i === 0 && !r.demo ? 'new' : ''}">
      ${r.photo ? `<img class="thumb" src="${r.photo}" alt="">` : `<span class="thumb">🏷️</span>`}
      <div class="meta"><b>${esc(r.product)}</b><small>${esc(r.chain)} · ${esc(r.city)} · ${ago(r.ts)}</small></div>
      ${counts.get(keyOf(r)) > 1 ? `<span class="badge">🔁 ×${counts.get(keyOf(r))}</span>` : ''}</li>`).join('');

    renderMap(cs);
    renderCase(cs, stores);
  }

  function renderCase(cs, stores) {
    const groups = new Map();
    cs.forEach(c => { const k = storeKey(c); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c); });
    const sorted = [...groups.values()].sort((a, b) => b.reduce((s, c) => s + c.reports.length, 0) - a.reduce((s, c) => s + c.reports.length, 0));
    const d = new Date();
    const caseNo = `${d.getFullYear()}-${String(cs.length).padStart(3, '0')}`;
    const first = Math.min(...reports.map(r => r.ts));
    $('#casefile').innerHTML = `
      <div class="cf-head">
        <div>
          <small>לכבוד: הרשות להגנת הצרכן ולסחר הוגן</small>
          <h3>תיק מרוכז: הפרות סעיף 17ב׳ לחוק הגנת הצרכן</h3>
          <small>תיק מס׳ ${caseNo} · הופק ב-${d.toLocaleDateString('he-IL')} · תקופה: ${new Date(first).toLocaleDateString('he-IL')}–${d.toLocaleDateString('he-IL')}</small>
        </div>
        <div class="stamp">מוכן להגשה</div>
      </div>
      <div class="cf-meta">
        <div><small>סניפים</small><b>${stores.size}</b></div>
        <div><small>הפרות ייחודיות</small><b>${cs.length}</b></div>
        <div><small>דיווחי ציבור</small><b>${reports.length}</b></div>
        <div><small>כפילויות שאוחדו</small><b>${reports.length - cs.length}</b></div>
      </div>
      ${sorted.map(list => {
        const c0 = list[0], n = list.reduce((s, c) => s + c.reports.length, 0);
        return `<div class="cf-store"><h4>${esc(c0.chain)}, ${esc(c0.address)}, ${esc(c0.city)} <span>${list.length} הפרות · ${n} דיווחים</span></h4>
          <table><thead><tr><th>מוצר</th><th>סוג הפרה</th><th>אישורים</th><th>חומרה</th><th>דיווח אחרון</th></tr></thead><tbody>
          ${list.map(c => { const [cl, lb] = sev(c.reports.length); return `<tr><td>${esc(c.product)}${c.photo ? ' 📷' : ''}</td><td>${VIOL[c.violation].label}${c.shelfPrice ? ` (₪${c.shelfPrice} ← ₪${c.checkoutPrice})` : ''}</td><td>${c.reports.length}</td><td class="sev ${cl}">${lb}</td><td>${new Date(c.last).toLocaleDateString('he-IL')}</td></tr>`; }).join('')}
          </tbody></table></div>`;
      }).join('')}
      <div class="cf-legal">
        <b>בסיס משפטי:</b> סעיף 17ב׳ לחוק הגנת הצרכן, התשמ״א-1981, מחייב עוסק להציג את המחיר הכולל על גבי הטובין או על אריזתם, במקום הנראה לעין.
        לפי סעיף 20א׳, הממונה ומפקחי הרשות מוסמכים לאכוף הוראה זו.
        הדיווחים נאספו מהציבור באופן אנונימי, ודיווחים על אותו סניף ואותו מוצר אוחדו לרשומה אחת.
        ${reports.some(r => r.demo) ? '<br><i>* התיק כולל נתוני הדגמה.</i>' : ''}
      </div>`;
  }

  /* ---------- exports ---------- */
  $('#printBtn').addEventListener('click', () => print());
  $('#csvBtn').addEventListener('click', () => {
    const rows = [['רשת', 'עיר', 'כתובת', 'מוצר', 'סוג הפרה', 'אישורים', 'דיווח ראשון', 'דיווח אחרון']];
    cases().forEach(c => rows.push([c.chain, c.city, c.address, c.product, VIOL[c.violation].label, c.reports.length, new Date(c.first).toISOString(), new Date(c.last).toISOString()]));
    const csv = '﻿' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'shakuf-case-file.csv'; a.click();
    toast('⬇️ הקובץ ירד');
  });
  $('#mailBtn').addEventListener('click', () => {
    const cs = cases();
    const body = `שלום רב,\n\nמצורף תיק מרוכז של ${cs.length} הפרות ייחודיות של סעיף 17ב׳ לחוק הגנת הצרכן, שנאספו מ-${reports.length} דיווחי ציבור.\n\n` +
      cs.slice(0, 15).map(c => `• ${c.chain}, ${c.address}, ${c.city}: ${c.product} (${VIOL[c.violation].label}, ${c.reports.length} אישורים)`).join('\n') +
      `\n\nהתיק המלא מצורף כקובץ PDF/CSV.\n\nבברכה,\nצוות "שקוף", בית ספר קציר, רחובות`;
    location.href = `mailto:?subject=${encodeURIComponent('תיק מרוכז: הפרות חובת סימון מחירים')}&body=${encodeURIComponent(body)}`;
  });
  $('#resetBtn').addEventListener('click', () => {
    if (!confirm('לאפס את כל הדיווחים ולחזור לנתוני ההדגמה?')) return;
    reports = seed(); save(); lastNew = null; render(); toast('↺ הנתונים אופסו');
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
  initMap();
  render();
  observe();
})();
