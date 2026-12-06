
## รอบที่ 3: Homepage · Map (services) · Showcase (preview)

สร้างตาม `prompt-psu-geopulse-v3` แยกจากโปรเจกต์หลัก

| หน้า | ไฟล์ | หมายเหตุ |
|---|---|---|
| Homepage | `index.html` + `assets/js/home.js` | hero + วิดีโอพื้นหลัง (ยังไม่มีคลิปจริง ใช้ poster), KPI, ทางลัดบริการ, ผลงานเด่น, ภาพเคลื่อนไหว |
| Map (services) | `map.html` + `assets/js/app.js` | หน้าแผนที่เดิม + `?filter=` `?focus=` |
| Showcase (ใหม่) | `showcase.html` + `assets/js/showcase.js` | การ์ด/ตาราง, ตัวกรอง, แผ่นรายละเอียด + แผนที่ย่อ, วิดีโอ |
| Privacy | `privacy.html` | นโยบายความเป็นส่วนตัว (PDPA) |

โค้ดร่วม: `assets/js/common.js` (Store + คุกกี้ + ลดการเคลื่อนไหว + KPI), `assets/js/sc-card.js`, `assets/css/pages.css`

Deep link: `map.html?filter=health` · `map.html?focus=POI-0028` · `showcase.html?id=RS-004` · `?a11y=rm`

สคริปต์: `python tools/build_showcase_media.py` (เติมฟิลด์ media + ภาพปก) · `python tools/build_icons.py` (favicon/PNG/ICO) ·
`og-image.png` เรนเดอร์จาก `tools/og-image.html` ด้วย headless Edge · `tools/test-consent.html` ทดสอบคุกกี้อัตโนมัติ

ยังเป็นของตัวอย่าง: คลิปวิดีโอ (`assets/media/video/*.webm|mp4` ยังไม่มี), ลิงก์ YouTube ของ RS-012, animated WebP (มีแค่ GIF), ภาพปกเป็น SVG แทน WebP

### เพิ่มจากชุดสเปก (รอบที่ 3.1)
- `about.html` + `assets/js/about.js`: ที่มา ผู้จัดทำ ติดต่อเรา (ฟอร์มตรวจข้อมูลก่อนส่ง) เงื่อนไขการใช้งาน ปุ่มขนาดตัวอักษร
- `assets/js/search.js`: ปุ่มค้นหาทุกหน้า (กด `/` ได้) autocomplete + ค้นหาตามเงื่อนไข + คำแนะนำ → `map.html?focus=` / `?filter=` · ทดสอบด้วย `tools/test-search.html`
- หน้าแรก: ส่วน Quick Links 8 ปุ่ม
- หน้าแผนที่: bottom nav 6 เมนู (เพิ่ม "หน้าแรก"), About ไปที่ `about.html`
- **TH / EN** (`assets/js/i18n.js`): ปุ่มสลับภาษาทุกหน้า · โหมด EN แปลข้อความ UI ทั้งใน HTML และที่ JS สร้าง (popup ตาราง กราฟ) ผ่าน MutationObserver ·
  ชื่อสถานที่/อาคาร/โซน/ผลงาน/ชนิดต้นไม้ใช้ฟิลด์ภาษาอังกฤษในข้อมูล · เปิดตรงได้ด้วย `?lang=en` ·
  ยังเป็นภาษาไทย: ชื่อบุคคล คำอธิบายสถานที่ และบทคัดย่อ (ข้อมูลไม่มีฉบับภาษาอังกฤษ)
- **TH / EN** (`assets/js/i18n.js`): ปุ่มสลับภาษาทุกหน้า · โหมด EN แปลข้อความ UI ทั้งใน HTML และที่ JS สร้าง (popup ตาราง กราฟ) ผ่าน MutationObserver ·
  ชื่อสถานที่/อาคาร/โซน/ผลงาน/ชนิดต้นไม้ใช้ฟิลด์ภาษาอังกฤษในข้อมูล · เปิดตรงได้ด้วย `?lang=en` ·
  ยังเป็นภาษาไทย: ชื่อบุคคล คำอธิบายสถานที่ และบทคัดย่อ (ข้อมูลไม่มีฉบับภาษาอังกฤษ)

### ข้อมูลสำรวจจริงจาก KML (Google Earth)
`python tools/import_kml.py` แปลงไฟล์ใน `tools/kml/` เป็น GeoJSON ตาม schema:
- `Campus POI & Facilities.kml` → `campus_poi_facilities.geojson` (67 จุด, จัดประเภทจากชื่อก่อนแล้วจึงคำอธิบาย)
- `Campus Walkway & Accessibility.kml` → `campus_walkway_accessibilities.geojson` (57 เส้น: `cover_way*` = ทางเดินมีหลังคา, ที่เหลือ = ทางเดินเท้า, accessibility = unknown)
- `Campus Boundary.kml` → `campus_buildings.geojson` (38 polygon อาคาร/พื้นที่ — ไฟล์นี้ไม่มีเส้นขอบเขตวิทยาเขต จึงยังใช้ขอบเขตจาก OSM)
- `related_id` ของผลงานที่ชี้ POI/อาคารเดิม ถูกย้ายไปฟีเจอร์ใหม่ประเภทเดียวกันที่ใกล้ที่สุด
- ข้อมูลก่อนนำเข้าเก็บไว้ที่ `_backup/data_before_kml/`
- ⚠️ อย่ารัน `tools/build_mock_data.py` ซ้ำ — จะเขียนทับ 3 ชั้นนี้ด้วยข้อมูลสมมติ (ถ้ารันแล้ว ให้รัน `import_kml.py` ตามอีกครั้ง)

### Showcase = 3D Bathymetric Explorer (เขื่อนบางวาด)
ตามพรอมต์ BANGWAT DAM | 3D BATHYMETRIC EXPLORER · ธีม/เมนู/คุกกี้/ค้นหา/TH-EN ใช้ส่วนกลางของ PSU GeoPulse
- `showcase.html` (markup) · `assets/css/bathymetry.css` · `assets/js/bathymetry/` = `main.js` (UI) · `raster.js` (GeoTIFF/สถิติ/proj4) · `ramps.js` (LUT) · `map2d.js` · `surface3d.js`
- ไลบรารีในเครื่อง (ไม่พึ่ง CDN): `vendor/three/` 0.160.0 + OrbitControls · `vendor/geotiff/` 2.1.3 · `vendor/proj4/` 2.11.0 · `vendor/chartjs/` 4.4.1
- Color ramp: Bathymetry (ค่าเริ่มต้น) · Terrain · Viridis · Grayscale — เปลี่ยนสีผ่าน LUT 256 ระดับ ไม่คำนวณค่าใหม่
- 3D วาดเฉพาะตอนมีการเปลี่ยนแปลง และหยุดเมื่อซ่อนมุมมอง/แท็บ
- เปลี่ยนภาษา TH/EN ในหน้าเดิม (ไม่โหลดหน้าใหม่) → ข้อมูลที่โหลดไว้ไม่หาย · กราฟวาดใหม่ผ่าน event `gp:lang`
- ไฟล์ตัวอย่าง 4 วิธีใน `assets/data/raster/` · `showcase.html?sample=1` (1–4) · `&view=2d` · `&pick=148,144`
- ทดสอบอัตโนมัติ: `tools/test-showcase.html` (โหลด + สถิติ + ค่าพิกเซล + สลับภาษา) · `tools/test-lang.html` (สลับภาษาทุกหน้า)
- เวอร์ชันก่อนหน้า: `_backup/showcase_before_bathy/` (คลังผลงานเดิม, ธีมมืดไฟล์เดียว)

### ใช้งาน offline (ไม่มีอินเทอร์เน็ต — ยังต้องรัน `python -m http.server` ในเครื่อง)
- ไลบรารี ฟอนต์ ไอคอน ข้อมูล GeoJSON และ GeoTIFF อยู่ในเครื่องทั้งหมด
- แผนที่ฐาน: `assets/data/basemap_osm.geojson` (ถนน แหล่งน้ำ พื้นที่สีเขียว อาคาร รัศมี 1.5 กม. จาก OSM/ODbL) วาดใต้ tile → ไม่มีเน็ตก็เห็นแผนที่นี้
- สถานที่รอบวิทยาเขต: `assets/data/phuket_pois_snapshot.json` (ใช้ก่อน ถ้าไม่มีไฟล์จึงเรียก Overpass สด)
- อัปเดตข้อมูลสองไฟล์นี้: `python tools/fetch_offline_data.py` (ต้องมีเน็ตตอนรัน)
- ต้องใช้เน็ตจริง: สภาพอากาศ (Open-Meteo, ข้อมูลสด) และภาพดาวเทียม Esri (เงื่อนไข Esri/OSM ไม่อนุญาตให้ดาวน์โหลด tile ไปใช้ offline) — ขึ้นข้อความแจ้งแทน
- ลิงก์ภายนอก (ปุ่มนำทาง Google Maps, เว็บ ม.อ.) เปิดได้เมื่อมีเน็ต

### เอาชั้น "พื้นที่สีเขียวและโซนคาร์บอน" ออก
- ไม่โหลด `green_zones.geojson` แล้ว (สำเนาอยู่ที่ `_backup/before_remove_zones/`) · เอาออกจากแผนที่ รายการชั้นข้อมูล ตาราง legend ช่องค้นหา
- เอาออกพร้อมกัน: กราฟคาร์บอนรายโซน, ตัวชี้วัด % พื้นที่สีเขียว (หน้าแรก/หน้าแผนที่/ป้ายบน header), คอลัมน์และค่า "โซน" ของต้นไม้
- ตัวกรองด่วน "พื้นที่สีเขียว" → "ต้นไม้" · ต้นไม้และคาร์บอนรายต้นยังอยู่ครบ
- หมายเหตุ: `tools/build_mock_data.py` ยังสร้าง green_zones.geojson ได้ แต่แอปไม่อ่านไฟล์นี้แล้ว

### ตั้งชื่อสถานที่ "ชื่อไทย (English)"
- `python tools/rename_places.py` → `tools/kml/renamed/` (KML ชื่อใหม่ แก้เฉพาะ `<name>` ส่วนอื่นเหมือนต้นฉบับ) + `rename_log.csv` (ชื่อเดิม → ใหม่)
- `python tools/import_kml.py` ใช้ไฟล์ใน `renamed/` ก่อนถ้ามี → ทุกจุดมี name_th + name_en
- ตารางชื่ออ้างตามลำดับ Placemark — ถ้าส่งออก KML ใหม่จาก Google Earth แล้วจำนวนจุดเปลี่ยน สคริปต์จะหยุดและแจ้งให้อัปเดตตาราง

### หน้าเว็บและโครงหน้าเดียวกันทุกหน้า (RWD)
| หน้า | ไฟล์ |
|---|---|
| หน้าแรก (Home) | `index.html` |
| แผนที่บริการ (Map services) | `map.html` |
| Showcase (3D Bathymetric Explorer) | `showcase.html` |
| เกี่ยวกับและติดต่อ (About & Contact) | `about.html` |
| เครดิตและการอ้างอิง (Credits & Attributions) | `credits.html` |
| นโยบายความเป็นส่วนตัว (ลิงก์จากส่วนท้าย) | `privacy.html` |

- ส่วนหัว เมนู และส่วนท้ายสร้างจาก `assets/js/chrome.js` ไฟล์เดียว → ทุกหน้าเหมือนกัน (แก้เมนูที่ไฟล์นี้ที่เดียว)
- desktop ≥ 992px: เมนูเป็นแถบในส่วนหัว · tablet/iPad และมือถือ < 992px: ปุ่ม ☰ เปิดแผงเมนู (tablet 2 คอลัมน์) · ส่วนท้าย 4 → 2 → 1 คอลัมน์
- หน้าแผนที่/Showcase: กรอบแอปสูงเท่าจอลบส่วนหัว ส่วนท้ายอยู่ต่อด้านล่าง (เลื่อนลง) · แถบ แผนที่/Layers/Analytics เป็นเครื่องมือของแผนที่
- ทดสอบ: `tools/test-rwd.html` (6 หน้า × 375/820/1366 px: มีส่วนหัว/ส่วนท้าย/เมนูครบ, ปุ่ม ☰ ทำงาน, ไม่ล้นแนวนอน) · `tools/view-rwd.html?p=map.html&s=375x812` ดูภาพเทียบขนาดจอ
