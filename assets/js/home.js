'use strict';

/* =====================================================================
 * PSU GeoPulse — home.js (Homepage)
 * 1) วิดีโอ hero: เล่นเฉพาะตอนอยู่ในจอ + ปุ่ม play/pause, ถ้าไม่มีไฟล์ใช้ poster
 * 2) KPI count-up (สูตรเดียวกับหน้าแผนที่ ผ่าน GP.computeKPI)
 * 4) สภาพอากาศกะทู้ (Open-Meteo) — โหลดไม่ได้ก็ซ่อนการ์ด
 * ===================================================================== */
(() => {
  /* ---------- 1) Hero video ---------- */
  const video = document.getElementById('hero-video');
  const btn = document.getElementById('hero-video-btn');
  let inView = false, hasSource = true;
  const syncBtn = () => {
    const playing = !video.paused;
    btn.innerHTML = `<i class="fa-solid ${playing ? 'fa-pause' : 'fa-play'}" aria-hidden="true"></i>`;
    btn.setAttribute('aria-label', playing ? 'หยุดวิดีโอพื้นหลัง' : 'เล่นวิดีโอพื้นหลัง');
  };
  // source สุดท้ายโหลดไม่ได้ = ไม่มีคลิปจริง → ซ่อนปุ่ม คงไว้แค่ poster
  const sources = video.querySelectorAll('source');
  sources[sources.length - 1].addEventListener('error', () => {
    hasSource = false; btn.hidden = true;
    console.warn('[GeoPulse] ไม่พบไฟล์วิดีโอ hero — แสดง poster แทน');
  });
  video.addEventListener('play', syncBtn);
  video.addEventListener('pause', syncBtn);
  btn.addEventListener('click', () => (video.paused ? video.play() : video.pause()).catch?.(() => {}));
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (!hasSource) return;
    if (inView && !GP.reducedMotion()) video.play().catch(() => {}); else video.pause();
  }, { threshold: 0.4 }).observe(video);
  document.addEventListener('gp:motion', e => { if (e.detail) video.pause(); else if (inView && hasSource) video.play().catch(() => {}); });

  /* ---------- 2) Data: KPI ---------- */
  GP.loadData().then(d => {
    const k = GP.computeKPI(d);
    const kpiEls = document.querySelectorAll('[data-kpi]');
    new IntersectionObserver(([e], o) => {
      if (!e.isIntersecting) return;
      kpiEls.forEach(el => GP.countUp(el, k[el.dataset.kpi], +(el.dataset.dec || 0), el.dataset.suf || ''));
      o.disconnect();
    }).observe(document.getElementById('kpis'));

  }).catch(err => {
    console.error(err);
    const msg = location.protocol === 'file:' ? 'เปิดผ่าน web server ก่อน: python -m http.server 8000' : 'โหลดข้อมูลไม่สำเร็จ';
    console.warn(msg);
    document.querySelectorAll('[data-kpi]').forEach(el => { el.textContent = '—'; });
  });

  /* ---------- 4) Weather ---------- */
  const W_URL = 'https://api.open-meteo.com/v1/forecast?latitude=7.894&longitude=98.353&current=temperature_2m,relative_humidity_2m,wind_speed_10m&timezone=Asia%2FBangkok';
  fetch(W_URL).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(w => {
    const c = w.current;
    document.getElementById('w-temp').textContent = `${Math.round(c.temperature_2m)}°C`;
    document.getElementById('w-more').innerHTML = `ความชื้น ${Math.round(c.relative_humidity_2m)}%<br>ลม ${Math.round(c.wind_speed_10m)} กม./ชม.`;
    document.getElementById('weather').hidden = false;
  }).catch(() => { /* ออฟไลน์ / API ล่ม → ไม่แสดงการ์ด */ });
})();
