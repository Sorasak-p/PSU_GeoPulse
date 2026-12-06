'use strict';

/* =====================================================================
 * PSU GeoPulse — common.js (ใช้ร่วมกันทุกหน้า: index / map / showcase / privacy)
 * 1) Store      — อ่าน/เขียน storage ผ่านที่เดียว ตรวจความยินยอม (PDPA) ทุกครั้ง
 * 2) Consent    — แบนเนอร์คุกกี้ + หน้าต่างตั้งค่า
 * 3) Motion     — โหมดลดการเคลื่อนไหว (prefers-reduced-motion + สวิตช์ + ?a11y=rm)
 * 4) Data + KPI — โหลดข้อมูลชุดเดียวกับหน้าแผนที่ และคำนวณตัวชี้วัดด้วยสูตรเดียวกัน
 * 5) Helpers    — esc, fmt, countUp, media fallback
 * ===================================================================== */
const GP = (() => {
  const CONSENT_KEY = 'gp_consent';
  const CONSENT_VERSION = 1;
  const CONSENT_MAX_DAYS = 365;

  /* ---------- 1) Store: หมวด necessary | prefs | media ----------
   * ถ้าผู้ใช้ไม่ยินยอมหมวด prefs ค่าจะเก็บในหน่วยความจำ (memory) เท่านั้น ปิดแท็บแล้วหาย */
  const memory = new Map();
  const safe = fn => { try { return fn(); } catch { return null; } };

  function readConsent() {
    const raw = safe(() => localStorage.getItem(CONSENT_KEY));
    const c = raw ? safe(() => JSON.parse(raw)) : null;
    if (!c || c.v !== CONSENT_VERSION) return null;
    const ageDays = (Date.now() - new Date(c.date).getTime()) / 864e5;
    return ageDays > CONSENT_MAX_DAYS ? null : c;
  }
  let consent = readConsent();
  const allowed = cat => cat === 'necessary' || !!(consent && consent[cat]);

  const Store = {
    get(cat, key) {
      if (allowed(cat)) { const v = safe(() => localStorage.getItem(key)); if (v !== null) return v; }
      return memory.has(key) ? memory.get(key) : null;
    },
    set(cat, key, value) {
      memory.set(key, value);
      if (allowed(cat)) safe(() => localStorage.setItem(key, value));
    },
    // ถอนความยินยอม → ลบข้อมูลของหมวดนั้นออกจากเครื่องทันที
    purge(cat) {
      const keys = { prefs: ['gp.a11y', 'gp.rm', 'gp.showcase.view'] }[cat] || [];
      keys.forEach(k => safe(() => localStorage.removeItem(k)));
    }
  };

  function saveConsent(prefs, media) {
    const before = consent;
    consent = { v: CONSENT_VERSION, date: new Date().toISOString().slice(0, 10), prefs: !!prefs, media: !!media };
    safe(() => localStorage.setItem(CONSENT_KEY, JSON.stringify(consent)));
    if (!consent.prefs) Store.purge('prefs');
    // เพิ่งยินยอม prefs → เขียนค่าที่ตั้งไว้ระหว่างนี้ลงเครื่อง
    if (consent.prefs && !(before && before.prefs)) memory.forEach((v, k) => safe(() => localStorage.setItem(k, v)));
    document.dispatchEvent(new CustomEvent('gp:consent', { detail: consent }));
  }

  /* ---------- 2) Consent UI ---------- */
  function consentUI() {
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <section id="gp-cookie" class="gp-cookie" role="dialog" aria-modal="false" aria-labelledby="gp-cookie-title" aria-describedby="gp-cookie-desc" hidden>
        <h2 id="gp-cookie-title" class="gp-cookie-title"><i class="fa-solid fa-cookie-bite" aria-hidden="true"></i> เว็บนี้ใช้การจัดเก็บข้อมูลในเครื่องของคุณ</h2>
        <p id="gp-cookie-desc">เราจำค่าที่คุณตั้งไว้ เช่น ขนาดตัวอักษรและโหมดสี และวิดีโอบางคลิปมาจาก YouTube ซึ่งอาจตั้งคุกกี้ของตัวเอง ถ้าปฏิเสธ คุณยังใช้แผนที่และทุกเมนูได้ตามปกติ <a href="privacy.html">นโยบายความเป็นส่วนตัว</a></p>
        <div class="gp-cookie-actions">
          <button type="button" class="btn btn-primary" data-consent="all">ยอมรับทั้งหมด</button>
          <button type="button" class="btn btn-primary" data-consent="none">ปฏิเสธ</button>
          <button type="button" class="btn btn-primary" data-consent="settings">ตั้งค่า</button>
        </div>
      </section>
      <dialog id="gp-cookie-settings" class="gp-dialog" aria-labelledby="gp-cs-title">
        <form method="dialog">
          <h2 id="gp-cs-title" class="h5">ตั้งค่าคุกกี้และการจัดเก็บข้อมูล</h2>
          <div class="gp-cs-row"><div><b>จำเป็น</b><p>จำว่าคุณเลือกอะไรในหน้านี้ (gp_consent) ไม่มีข้อมูลระบุตัวตน</p></div><span class="badge text-bg-secondary">เปิดตลอด</span></div>
          <div class="gp-cs-row"><div><b>การตั้งค่า</b><p>จำขนาดตัวอักษร โหมดสี ลดการเคลื่อนไหว และมุมมองที่เลือก</p></div>
            <div class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" role="switch" id="gp-cs-prefs" aria-label="อนุญาตหมวดการตั้งค่า"></div></div>
          <div class="gp-cs-row"><div><b>สื่อภายนอก</b><p>โหลดวิดีโอจาก YouTube และ Google Drive อัตโนมัติ ผู้ให้บริการอาจตั้งคุกกี้</p></div>
            <div class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" role="switch" id="gp-cs-media" aria-label="อนุญาตหมวดสื่อภายนอก"></div></div>
          <div class="d-flex gap-2 justify-content-end mt-3">
            <button class="btn btn-outline-primary" value="save">บันทึกการตั้งค่า</button>
            <button class="btn btn-primary" value="all">ยอมรับทั้งหมด</button>
          </div>
        </form>
      </dialog>`;
    document.body.append(...wrap.children);
    const banner = document.getElementById('gp-cookie');
    const dlg = document.getElementById('gp-cookie-settings');
    const openSettings = () => {
      document.getElementById('gp-cs-prefs').checked = !!consent?.prefs;
      document.getElementById('gp-cs-media').checked = !!consent?.media;
      dlg.showModal();
    };
    banner.addEventListener('click', e => {
      const b = e.target.closest('[data-consent]'); if (!b) return;
      if (b.dataset.consent === 'settings') return openSettings();
      saveConsent(b.dataset.consent === 'all', b.dataset.consent === 'all');
      banner.hidden = true;
    });
    // กด Esc / ปิดหน้าต่างโดยไม่กดปุ่ม → ไม่นับเป็นการยอมรับ
    dlg.addEventListener('close', () => {
      if (dlg.returnValue === 'all') saveConsent(true, true);
      else if (dlg.returnValue === 'save') saveConsent(document.getElementById('gp-cs-prefs').checked, document.getElementById('gp-cs-media').checked);
      else return;
      banner.hidden = true;
      dlg.returnValue = '';
    });
    document.addEventListener('click', e => { if (e.target.closest('[data-open-cookie]')) { e.preventDefault(); openSettings(); } });
    if (!consent) banner.hidden = false;
  }

  /* ---------- 3) Reduced motion ---------- */
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const qsA11y = (new URLSearchParams(location.search).get('a11y') || '').split(',');
  let rmUser = Store.get('prefs', 'gp.rm');
  const reducedMotion = () => qsA11y.includes('rm') || (rmUser === null ? mq.matches : rmUser === '1');
  function applyMotion() {
    document.documentElement.classList.toggle('gp-rm', reducedMotion());
    document.querySelectorAll('video[data-autoplay]').forEach(v => { if (reducedMotion()) v.pause(); });
    document.querySelectorAll('img[data-anim]').forEach(img => setAnimPaused(img, reducedMotion()));
    document.querySelectorAll('[data-rm-toggle]').forEach(i => { i.checked = reducedMotion(); });
    document.dispatchEvent(new CustomEvent('gp:motion', { detail: reducedMotion() }));
  }
  function setReducedMotion(on) { rmUser = on ? '1' : '0'; Store.set('prefs', 'gp.rm', rmUser); applyMotion(); }

  // ภาพเคลื่อนไหว: หยุดที่เฟรมแรกด้วยการวาดลง canvas (ใช้ได้ทั้ง GIF/animated WebP)
  function setAnimPaused(img, paused) {
    if (paused) {
      if (!img.dataset.still && img.complete && img.naturalWidth) {
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
        try { c.getContext('2d').drawImage(img, 0, 0); img.dataset.still = c.toDataURL('image/png'); } catch { return; }
      }
      if (img.dataset.still) img.src = img.dataset.still;
    } else if (img.dataset.anim && img.dataset.still && img.src === img.dataset.still) {
      img.src = img.dataset.anim;
    }
  }

  /* ---------- 4) Data + KPI (สูตรเดียวกับ app.js หน้าแผนที่) ---------- */
  const DATA_DIR = 'assets/data/';
  const FILES = {
    boundary: 'campus_boundaries.geojson', buildings: 'campus_buildings.geojson', walkways: 'campus_walkway_accessibilities.geojson',
    trees: 'trees_inventory.geojson', pois: 'campus_poi_facilities.geojson',
    species: 'species_master.json', showcase: 'research_showcase.json'
  };
  async function loadData(keys = Object.keys(FILES)) {
    const out = {};
    await Promise.all(keys.map(async k => {
      const res = await fetch(DATA_DIR + FILES[k], { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status} (${FILES[k]})`);
      out[k] = await res.json();
    }));
    return out;
  }
  const EARTH_R = 6371008.8, toRad = d => d * Math.PI / 180;
  function polygonArea(ring) {
    const lat0 = toRad(ring.reduce((s, c) => s + c[1], 0) / ring.length);
    const pts = ring.map(([lng, lat]) => [EARTH_R * toRad(lng) * Math.cos(lat0), EARTH_R * toRad(lat)]);
    let a = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
    return Math.abs(a / 2);
  }
  // Chave et al. (2014) + root-to-shoot 0.24 + carbon fraction 0.47 → CO₂e = C × 44/12
  function computeKPI(d) {
    const sp = Object.fromEntries(d.species.species.map(s => [s.species_id, s]));
    const co2kg = d.trees.features.reduce((s, f) => {
      const p = f.properties, rho = sp[p.species_id]?.wood_density || 0.6;
      const agb = 0.0673 * Math.pow(rho * p.dbh_cm ** 2 * p.height_m, 0.976);
      return s + agb * 1.24 * 0.47 * 44 / 12;
    }, 0);
    return { co2t: co2kg / 1000, trees: d.trees.features.length, pois: d.pois.features.length };
  }

  /* ---------- 5) Helpers ---------- */
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n, dec = 0) => Number(n).toLocaleString('th-TH', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  function countUp(el, to, dec = 0, suffix = '') {
    if (reducedMotion()) { el.textContent = fmt(to, dec) + suffix; return; }
    const t0 = performance.now();
    (function step(now) {
      const p = Math.min(1, (now - t0) / 800), e = 1 - (1 - p) ** 3;
      el.textContent = fmt(to * e, dec) + suffix;
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  // รูปหาย → ลองไฟล์สำรอง (data-fallback) แล้วค่อยเป็น placeholder SVG (ไม่พึ่ง <picture>)
  function placeholderSVG(label = 'ไม่พบไฟล์ภาพ') {
    return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#e2e8f0"/><path d="M170 175l30-38 25 30 15-18 35 46H125z" fill="#94a3b8"/><circle cx="160" cy="120" r="14" fill="#94a3b8"/><text x="200" y="245" font-size="18" text-anchor="middle" fill="#64748b" font-family="sans-serif">${label}</text></svg>`);
  }
  function mediaFallback(root = document) {
    root.querySelectorAll('img[data-fallback], img[data-placeholder]').forEach(img => {
      if (img.dataset.fbBound) return; img.dataset.fbBound = '1';
      img.addEventListener('error', function onErr() {
        if (img.dataset.fallback && !img.dataset.fbUsed) { img.dataset.fbUsed = '1'; img.src = img.dataset.fallback; if (img.dataset.anim) img.dataset.anim = img.dataset.fallback; return; }
        img.removeEventListener('error', onErr);
        console.warn('[GeoPulse] ไม่พบไฟล์สื่อ:', img.currentSrc || img.src);
        img.src = placeholderSVG(img.dataset.placeholder || 'ไม่พบไฟล์ภาพ');
      });
    });
  }

  // เมนูหลัก: ใส่ aria-current ให้หน้าที่เปิดอยู่
  function markNav() {
    const page = document.body.dataset.page;
    document.querySelectorAll('[data-nav]').forEach(a => {
      if (a.dataset.nav === page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  function init() {
    // หน้าแบบเลื่อน (ไม่ใช่แผนที่) ใช้ขนาดตัวอักษรเดียวกับที่ตั้งในหน้าแผนที่/About
    if (document.body.dataset.page !== 'map') {
      const a = safe(() => JSON.parse(Store.get('prefs', 'gp.a11y') || '{}')) || {};
      if (a.font) document.documentElement.style.fontSize = a.font + '%';
    }
    consentUI();
    markNav();
    mediaFallback();
    document.addEventListener('change', e => { if (e.target.matches('[data-rm-toggle]')) setReducedMotion(e.target.checked); });
    mq.addEventListener?.('change', applyMotion);
    applyMotion();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  return { Store, consent: () => consent, allowed, reducedMotion, setReducedMotion, setAnimPaused, loadData, computeKPI, esc, fmt, countUp, mediaFallback, placeholderSVG };
})();
