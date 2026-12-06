'use strict';

/* =====================================================================
 * PSU GeoPulse — about.js (นำมาจากชุดสเปก)
 * 1) ตรวจแบบฟอร์มติดต่อก่อนส่ง (form validation) — ต้นแบบยังไม่มี backend จึงไม่ได้ส่งจริง
 * 2) ปุ่มขนาดตัวอักษร 100/125/150% บันทึกลง gp.a11y ชุดเดียวกับหน้าแผนที่ (ผ่าน GP.Store)
 * ===================================================================== */
(() => {
  /* ---------- 1) Form ---------- */
  const form = document.getElementById('contact-form');
  const msg = document.getElementById('cf-msg'), count = document.getElementById('cf-count'), out = document.getElementById('cf-result');
  msg.addEventListener('input', () => { count.textContent = msg.value.length; });
  form.querySelectorAll('input, select, textarea').forEach(el => el.addEventListener('blur', () => { if (el.value || el.type === 'checkbox') el.classList.toggle('is-invalid', !el.checkValidity()); }));
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    let first = null;
    form.querySelectorAll('input, select, textarea').forEach(el => {
      if (el.type !== 'checkbox') el.value = el.value.trim();
      const ok = el.checkValidity(); el.classList.toggle('is-invalid', !ok); el.setAttribute('aria-invalid', !ok);
      if (!ok && !first) first = el;
    });
    out.hidden = false;
    if (first) { out.className = 'alert alert-danger mt-3 mb-0'; out.textContent = 'กรุณาตรวจสอบช่องที่มีเครื่องหมายสีแดง'; first.focus(); return; }
    out.className = 'alert alert-success mt-3 mb-0';
    out.innerHTML = '<i class="fa-solid fa-circle-check me-1" aria-hidden="true"></i>ข้อมูลครบถ้วน <b>(ต้นแบบ: ยังไม่ได้ส่งจริง เพราะยังไม่มีระบบรับข้อความ)</b>';
    form.reset(); count.textContent = '0';
  });

  /* ---------- 2) Font size ---------- */
  const read = () => { try { return JSON.parse(GP.Store.get('prefs', 'gp.a11y') || '{}'); } catch { return {}; } };
  const mark = v => document.querySelectorAll('[data-font]').forEach(b => b.setAttribute('aria-pressed', b.dataset.font === String(v)));
  mark(read().font || 100);
  document.querySelectorAll('[data-font]').forEach(b => b.addEventListener('click', () => {
    const a = { font: 100, hc: false, cb: false, ...read(), font: +b.dataset.font };
    GP.Store.set('prefs', 'gp.a11y', JSON.stringify(a));
    document.documentElement.style.fontSize = a.font + '%';
    mark(a.font);
  }));
})();
