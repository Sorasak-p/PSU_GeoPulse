'use strict';

/* =====================================================================
 * PSU GeoPulse — search.js (นำมาจากชุดสเปก ปรับลิงก์ให้เข้ากับ v3)
 * ปุ่มค้นหา (แว่นขยาย) ทุกหน้า → กล่องค้นหาแบบ dialog
 * - ค้นหาเนื้อหาเว็บ + ค้นหาตามเงื่อนไข GIS (POI / อาคาร / ทางเดิน / ต้นไม้-พื้นที่สีเขียว / หน้าเว็บ)
 * - autocomplete ระหว่างพิมพ์ + คำค้นหาแนะนำ + ใช้คีย์บอร์ด ↑ ↓ Enter ได้ + กด / เพื่อเปิด
 * - เลือกผล → map.html?focus=<id> (บินไปที่ฟีเจอร์) หรือ map.html?filter=<กลุ่ม>
 * ===================================================================== */
(() => {
  const e = GP.esc;
  // ประเภท POI → ชื่อ, ไอคอน, กลุ่ม Quick-Filter ของหน้าแผนที่
  const POI = {
    gate: ['ประตูทางเข้า-ออก', 'Gate', 'fa-torii-gate', 'transport'], campus_building: ['อาคาร/อาคารเรียน', 'Campus Building', 'fa-building', 'academic'],
    admin_office: ['สำนักงาน', 'Admin Office', 'fa-briefcase', 'academic'], learning_center: ['ศูนย์การเรียนรู้', 'Learning Center', 'fa-book-open', 'academic'],
    restaurant: ['ร้านอาหาร/โรงอาหาร', 'Restaurant', 'fa-utensils', 'food'], cafe: ['คาเฟ่', 'Cafe', 'fa-mug-hot', 'food'],
    convenience_store: ['ร้านสะดวกซื้อ', 'Convenience Store', 'fa-store', 'food'], accommodation: ['ที่พัก', 'Accommodation', 'fa-bed', 'amenity'],
    toilet: ['ห้องน้ำ', 'Restroom', 'fa-restroom', 'amenity'], parking: ['ลานจอดรถ', 'Parking', 'fa-square-parking', 'transport'],
    ev_charging: ['จุดชาร์จรถไฟฟ้า', 'EV Charging', 'fa-charging-station', 'transport'], shuttle_stop: ['จุดจอดรถสวัสดิการ', 'Shuttle Stop', 'fa-bus', 'transport'],
    prayer_room: ['ห้องละหมาด', 'Prayer Room', 'fa-person-praying', 'amenity'], aed: ['เครื่อง AED', 'AED', 'fa-heart-pulse', 'health'],
    first_aid: ['ปฐมพยาบาล', 'First Aid', 'fa-kit-medical', 'health'], sports_facility: ['สถานที่ออกกำลังกายและกีฬา', 'Sports Facility', 'fa-dumbbell', 'sports'],
    monument: ['อนุสาวรีย์/รูปปั้น', 'Monument', 'fa-monument', 'amenity'], vending_machine: ['ตู้จำหน่ายสินค้าอัตโนมัติ', 'Vending Machine', 'fa-cash-register', 'food'],
    rest_area: ['จุดพักผ่อน', 'Seating Zone', 'fa-couch', 'amenity'], smoking_area: ['จุดสูบบุหรี่', 'Smoking Area', 'fa-smoking', 'amenity'],
    copy_shop: ['จุดถ่ายเอกสาร', 'Copy Shop', 'fa-print', 'amenity']
  };
  const GROUPS = { academic: 'อาคารเรียน', food: 'ร้านอาหาร', sports: 'สนามกีฬา/ยิม', health: 'ปฐมพยาบาล/AED', transport: 'จอดรถ/รถรับส่ง', amenity: 'ห้องน้ำ/ละหมาด', green: 'ต้นไม้', access: 'ทางลาดวีลแชร์' };
  const SUGGEST = ['โรงอาหาร', 'AED', 'ห้องน้ำ', 'ลานจอดรถ', 'ทางเดินมีหลังคา', 'ยางนา', 'คาร์บอน'];
  const CRITERIA = [['all', 'ทั้งหมด'], ['pois', 'สถานที่ (POI)'], ['buildings', 'อาคาร'], ['walkways', 'ทางเดิน'], ['green', 'ต้นไม้/พื้นที่สีเขียว'], ['web', 'เนื้อหาเว็บ']];
  const WEB = [
    ['หน้าแรก', 'index.html', 'home หน้าแรก kpi บริการ'], ['แผนที่บริการ (Map)', 'map.html', 'แผนที่ map explorer อาคาร สถานที่'],
    ['ชั้นข้อมูล (Layers)', 'map.html#layers', 'ชั้นข้อมูล layer เปิด ปิด ndvi dem'], ['สถิติและคาร์บอน (Analytics)', 'map.html#analytics', 'สถิติ คาร์บอน carbon กราฟ green'],
    ['Showcase: 3D Bathymetric Explorer (เขื่อนบางวาด)', 'showcase.html?sample=1', 'showcase 3d bathymetry ความลึก เขื่อน บางวาด geotiff raster dem'], ['เกี่ยวกับโครงการ / ติดต่อเรา', 'about.html', 'เกี่ยวกับ ติดต่อ contact about ผู้จัดทำ'], ['เครดิตและการอ้างอิง (Credits & Attributions)', 'credits.html', 'credits เครดิต อ้างอิง attribution license สัญญาอนุญาต แหล่งข้อมูล ไลบรารี'],
    ['นโยบายความเป็นส่วนตัว (PDPA)', 'privacy.html', 'pdpa privacy ความเป็นส่วนตัว คุกกี้ cookie']
  ];

  let index = null;
  async function buildIndex() {
    if (index) return index;
    const d = await GP.loadData(['pois', 'buildings', 'trees', 'species', 'showcase']);
    index = [];
    const add = (cat, label, sub, kw, href, icon) => index.push({ cat, label, sub, href, icon, kwl: `${label} ${sub} ${kw}`.toLowerCase() });
    d.pois.features.forEach(({ properties: p }) => { const t = POI[p.type] || [p.type, '', 'fa-location-dot']; add('pois', p.name_th, [t[0], p.name_en].filter(Boolean).join(' · '), `${t[1]} ${p.type}`, `map.html?focus=${encodeURIComponent(p.poi_id)}`, t[2]); });
    Object.entries(GROUPS).forEach(([k, l]) => add(k === 'green' ? 'green' : k === 'access' ? 'walkways' : 'pois', `ทุกจุด: ${l}`, 'เปิดแผนที่พร้อมกรองหมวดนี้',
      Object.values(POI).filter(t => t[3] === k).map(t => `${t[0]} ${t[1]}`).join(' '), `map.html?filter=${k}`, 'fa-filter'));
    d.buildings.features.forEach(({ properties: p }) => { if (p.name_th) add('buildings', p.name_th, `อาคาร · ${p.name_en || ''}`, 'อาคาร building', `map.html?focus=${encodeURIComponent(p.bldg_id)}`, 'fa-building'); });
    add('walkways', 'ทางเดินมีหลังคาคลุม (Covered Walkway)', 'ชั้นเส้นทางสัญจร', 'walkway covered ทางเดิน หลังคา', 'map.html#layers', 'fa-person-walking');
    add('walkways', 'ทางเดินเท้า (Walkway)', 'ชั้นเส้นทางสัญจร', 'walkway footway ทางเดิน', 'map.html#layers', 'fa-person-walking');
    const sp = Object.fromEntries(d.species.species.map(s => [s.species_id, s]));
    d.trees.features.forEach(({ properties: p }) => { if (p.is_heritage) add('green', `${p.common_name} ${p.tree_id}`, 'ต้นไม้ทรงคุณค่า (Heritage Tree)', `${sp[p.species_id]?.sci_name || ''} ต้นไม้ tree heritage`, `map.html?focus=${encodeURIComponent(p.tree_id)}`, 'fa-seedling'); });
    WEB.forEach(([l, h, kw]) => add('web', l, 'หน้าเว็บ', kw, h, 'fa-file-lines'));
    return index;
  }

  function ui() {
    const dlg = document.createElement('dialog');
    dlg.id = 'gp-search'; dlg.className = 'gp-search'; dlg.setAttribute('aria-label', 'ค้นหา');
    dlg.innerHTML = `<div class="gp-search-box">
        <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
        <input type="search" id="gp-search-input" placeholder="ค้นหาอาคาร สถานที่ ต้นไม้ หรือเนื้อหา…" aria-label="คำค้นหา" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="gp-search-list" autocomplete="off">
        <button class="gp-sbtn" id="gp-search-clear" aria-label="ล้างคำค้น" hidden><i class="fa-solid fa-circle-xmark" aria-hidden="true"></i></button>
        <button class="gp-sbtn" id="gp-search-x" aria-label="ปิดการค้นหา"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>
      <div class="gp-chips gp-search-crit" role="group" aria-label="ค้นหาตามเงื่อนไข">${CRITERIA.map(([k, l], i) => `<button class="gp-chip" data-crit="${k}" aria-pressed="${i === 0}">${l}</button>`).join('')}</div>
      <ul class="gp-search-list" id="gp-search-list" role="listbox" aria-label="ผลการค้นหา"></ul>`;
    document.body.append(dlg);
    const input = dlg.querySelector('#gp-search-input'), list = dlg.querySelector('#gp-search-list'), clear = dlg.querySelector('#gp-search-clear');
    let crit = 'all', active = -1;
    async function render() {
      const q = input.value.trim().toLowerCase(); clear.hidden = !q;
      if (!q) { list.innerHTML = '<li class="gp-sugg-h">คำค้นหาแนะนำ</li>' + SUGGEST.map(s => `<li><button class="gp-sugg" data-q="${e(s)}"><i class="fa-solid fa-arrow-trend-up" aria-hidden="true"></i> ${e(s)}</button></li>`).join(''); return; }
      let idx; try { idx = await buildIndex(); } catch { list.innerHTML = '<li class="gp-sempty">โหลดข้อมูลค้นหาไม่ได้ (ต้องเปิดผ่าน web server)</li>'; return; }
      const res = idx.filter(x => (crit === 'all' || x.cat === crit) && q.split(/\s+/).every(w => x.kwl.includes(w))).slice(0, 12);
      active = -1;
      list.innerHTML = res.length ? res.map((r, i) => `<li role="option" id="gp-opt-${i}" aria-selected="false"><a href="${e(r.href)}"><i class="fa-solid ${e(r.icon)}" aria-hidden="true"></i><span><b>${e(r.label)}</b><small>${e(r.sub)}</small></span></a></li>`).join('')
        : `<li class="gp-sempty">ไม่พบ “${e(input.value)}” ลองคำอื่น หรือเลือกเงื่อนไข "ทั้งหมด"</li>`;
    }
    let tm; input.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(render, 120); });
    input.addEventListener('keydown', ev => {
      const opts = list.querySelectorAll('[role=option]'); if (!opts.length) return;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault(); active = (active + (ev.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length;
        opts.forEach((o, i) => o.setAttribute('aria-selected', i === active)); input.setAttribute('aria-activedescendant', opts[active].id); opts[active].scrollIntoView({ block: 'nearest' });
      } else if (ev.key === 'Enter' && active >= 0) { ev.preventDefault(); opts[active].querySelector('a').click(); }
    });
    clear.addEventListener('click', () => { input.value = ''; render(); input.focus(); });
    dlg.querySelector('#gp-search-x').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', ev => {
      if (ev.target === dlg) return dlg.close();
      const c = ev.target.closest('[data-crit]'); if (c) { crit = c.dataset.crit; dlg.querySelectorAll('[data-crit]').forEach(b => b.setAttribute('aria-pressed', b === c)); render(); }
      const s = ev.target.closest('[data-q]'); if (s) { input.value = s.dataset.q; render(); input.focus(); }
      // ไปหน้าเดียวกันที่ต่างแค่ hash → เบราว์เซอร์ไม่ reload เอง จึงสั่ง reload
      const a = ev.target.closest('a[href]');
      if (a) { dlg.close(); const u = new URL(a.href); if (u.pathname === location.pathname && u.search === location.search) { location.href = a.href; location.reload(); } }
    });
    const open = () => { dlg.showModal(); render(); input.focus(); buildIndex().catch(() => {}); };
    document.addEventListener('click', ev => { if (ev.target.closest('[data-open-search]')) { ev.preventDefault(); open(); } });
    document.addEventListener('keydown', ev => { if (ev.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName) && !dlg.open) { ev.preventDefault(); open(); } });
  }

  // ใส่ปุ่มแว่นขยาย: หน้าที่มี topbar ใส่ท้าย topbar / หน้าแผนที่ใส่ใน header card
  function button() {
    const html = '<button type="button" class="gp-search-btn" data-open-search aria-label="ค้นหา (กด / )" aria-haspopup="dialog"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i></button>';
    const wrap = document.querySelector('.gp-topbar .gp-wrap'), burger = wrap?.querySelector('.gp-burger');
    if (burger) burger.insertAdjacentHTML('beforebegin', html); else wrap?.insertAdjacentHTML('beforeend', html);   // ก่อนปุ่ม ☰
    document.getElementById('feature-count')?.insertAdjacentHTML('beforebegin', html);
  }
  const init = () => { button(); ui(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
