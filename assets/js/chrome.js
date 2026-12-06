'use strict';

/* =====================================================================
 * PSU GeoPulse — chrome.js : ส่วนหัว (header) · เมนู (nav) · ส่วนท้าย (footer) ชุดเดียวของทุกหน้า
 * แก้เมนู/ส่วนท้ายที่ไฟล์นี้ที่เดียว → ทุกหน้าเปลี่ยนตาม
 * RWD: desktop ≥ 992px เมนูเป็นแถบในส่วนหัว · tablet/มือถือ < 992px เมนูในปุ่ม ☰ (แผงเลื่อนลงใต้ส่วนหัว)
 * ต้องโหลดก่อน search.js และ i18n.js (สองไฟล์นี้ใส่ปุ่มค้นหา/TH-EN ลงในส่วนหัวที่สร้างจากไฟล์นี้)
 * ===================================================================== */
(() => {
  const PAGES = [
    { key: 'home', href: 'index.html', icon: 'fa-house', label: 'หน้าแรก' },
    { key: 'map', href: 'map.html', icon: 'fa-map-location-dot', label: 'แผนที่บริการ' },
    { key: 'showcase', href: 'showcase.html', icon: 'fa-water', label: 'Showcase' },
    { key: 'about', href: 'about.html', icon: 'fa-circle-info', label: 'เกี่ยวกับและติดต่อ' },
    { key: 'credits', href: 'credits.html', icon: 'fa-award', label: 'เครดิตและการอ้างอิง' }
  ];
  const page = document.body.dataset.page;
  const link = (p, cls = '') => `<a class="${cls}" href="${p.href}" data-nav="${p.key}"${p.key === page ? ' aria-current="page"' : ''}><i class="fa-solid ${p.icon}" aria-hidden="true"></i><span>${p.label}</span></a>`;

  const header = `
<a class="visually-hidden-focusable gp-skip" href="#main">ข้ามไปยังเนื้อหาหลัก</a>
<header class="gp-topbar" id="site-header">
  <div class="gp-wrap">
    <a class="gp-brand" href="index.html" aria-label="PSU GeoPulse หน้าแรก"><span class="gp-logo" aria-hidden="true"><i class="fa-solid fa-leaf"></i></span><span class="gp-brand-txt">PSU GeoPulse<small>Navigating Campus, Quantifying Green</small></span></a>
    <nav class="gp-topnav" aria-label="เมนูหลัก">${PAGES.map(p => link(p)).join('')}</nav>
    <button type="button" class="gp-burger" id="gp-burger" aria-label="เปิดเมนู" aria-expanded="false" aria-controls="gp-menu"><i class="fa-solid fa-bars" aria-hidden="true"></i></button>
  </div>
  <nav class="gp-menu" id="gp-menu" aria-label="เมนูหลัก (มือถือ/แท็บเล็ต)" hidden>${PAGES.map(p => link(p, 'gp-menu-link')).join('')}</nav>
</header>`;

  const footer = `
<footer class="gp-site-footer" id="site-footer">
  <div class="gp-wrap gp-foot-grid">
    <section aria-labelledby="ft-brand">
      <h2 id="ft-brand" class="gp-foot-h"><span class="gp-logo gp-logo-sm" aria-hidden="true"><i class="fa-solid fa-leaf"></i></span>PSU GeoPulse</h2>
      <p class="mb-1">Prince of Songkla University Spatial &amp; Environmental Intelligence</p>
      <p class="gp-foot-slogan">“Navigating Campus, Quantifying Green”</p>
      <p class="small mb-0">แผนที่บริการ สถิติคาร์บอน และคลังผลงานภูมิสารสนเทศของ ม.อ. วิทยาเขตภูเก็ต · ต้นแบบเพื่อการศึกษา</p>
    </section>
    <nav aria-labelledby="ft-nav"><h2 id="ft-nav" class="gp-foot-h">เมนู</h2>
      <ul class="gp-foot-list">${PAGES.map(p => `<li><a href="${p.href}">${p.label}</a></li>`).join('')}<li><a href="privacy.html">นโยบายความเป็นส่วนตัว</a></li></ul></nav>
    <section aria-labelledby="ft-contact"><h2 id="ft-contact" class="gp-foot-h">ติดต่อ</h2>
      <p class="small mb-2">มหาวิทยาลัยสงขลานครินทร์ วิทยาเขตภูเก็ต<br>80 หมู่ 1 ถ.วิชิตสงคราม อ.กะทู้ จ.ภูเก็ต 83120</p>
      <ul class="gp-foot-list small"><li><a href="about.html#contact"><i class="fa-solid fa-envelope me-1" aria-hidden="true"></i>แบบฟอร์มติดต่อเรา</a></li>
        <li><a href="https://www.phuket.psu.ac.th/" target="_blank" rel="noopener">เว็บไซต์ ม.อ. ภูเก็ต <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i><span class="visually-hidden">(เปิดแท็บใหม่)</span></a></li></ul></section>
    <section aria-labelledby="ft-data"><h2 id="ft-data" class="gp-foot-h">ข้อมูลและเครดิต</h2>
      <ul class="gp-foot-list small">
        <li>แผนที่ฐาน ขอบเขต: © OpenStreetMap contributors (ODbL)</li>
        <li>จุดบริการ อาคาร ทางเดิน: สำรวจภาคสนามโดยทีม (KML)</li>
        <li>ต้นไม้และผลงาน: ข้อมูลสาธิต</li>
        <li><a href="credits.html">ดูเครดิตและการอ้างอิงทั้งหมด</a></li></ul></section>
  </div>
  <div class="gp-wrap gp-foot-legal small">
    <span>© 2569 PSU GeoPulse · ต้นแบบเพื่อการศึกษา</span>
    <a href="privacy.html">นโยบายความเป็นส่วนตัว</a><a href="#" data-open-cookie>ตั้งค่าคุกกี้</a><a href="credits.html">Credits &amp; Attributions</a>
  </div>
</footer>`;

  document.body.insertAdjacentHTML('afterbegin', header);
  // ส่วนท้ายต่อจากเนื้อหาหลัก (ก่อน <script>) — หน้าแผนที่ต่อจากกรอบแผนที่
  const anchor = document.querySelector('[data-footer-after]') || document.getElementById('main');
  (anchor || document.body).insertAdjacentHTML(anchor ? 'afterend' : 'beforeend', footer);

  // ปุ่ม ☰ : เปิด/ปิดแผงเมนู (Esc / คลิกนอกแผง / เลือกเมนู = ปิด)
  const burger = document.getElementById('gp-burger'), menu = document.getElementById('gp-menu');
  const setMenu = open => { menu.hidden = !open; burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'ปิดเมนู' : 'เปิดเมนู'); burger.innerHTML = `<i class="fa-solid ${open ? 'fa-xmark' : 'fa-bars'}" aria-hidden="true"></i>`; };
  burger.addEventListener('click', () => { setMenu(menu.hidden); if (!menu.hidden) menu.querySelector('a')?.focus(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); burger.focus(); } });
  document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('#site-header')) setMenu(false); });
  matchMedia('(min-width: 992px)').addEventListener('change', e => { if (e.matches) setMenu(false); });
  // ความสูงส่วนหัวจริง → ใช้จัดกรอบแผนที่/แอปให้พอดีจอ
  const setH = () => document.documentElement.style.setProperty('--hdr-h', document.getElementById('site-header').offsetHeight + 'px');
  setH(); addEventListener('resize', setH);
})();
