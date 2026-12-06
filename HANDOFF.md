# HANDOFF — read this fully before any work

Generated: 2026-11-09T22:29+07:00 · Git HEAD: no-git (โฟลเดอร์นี้ไม่ใช่ git repo — สำรองไฟล์ด้วย `_backup/` แทน)
To resume: run /handoff — it re-verifies this file against the current repo before proceeding.
Trust rule: `[V]` = verified against the repo during the handoff run. `[?]` = unverified memory — treat as a lead, re-check before relying on it.

ผู้ใช้สื่อสารภาษาไทย ตอบเป็นภาษาไทยเสมอ · โปรเจกต์ที่ทำงานจริง = `D:\Workspaces\mobileGis\PSUPK_GIS_v3_preview` (WSL: `/mnt/d/Workspaces/mobileGis/PSUPK_GIS_v3_preview`)

## 1. Current goal

เว็บต้นแบบ "PSU GeoPulse" (Mobile GIS ม.อ. ภูเก็ต) สำหรับส่งงานรายวิชา "Project prototype using AI assistance" (ส่ง zip ของเว็บ + doc ของพรอมต์)
งานล่าสุดเสร็จแล้ว: 5 หน้า (home, map services, showcase, about & contact, credits & attributions) ใช้ header/nav/footer ชุดเดียว + RWD desktop/tablet/mobile
ส่งออก zip ล่าสุด: `C:\Users\Sorasak\Downloads\PSU_GeoPulse_v3_preview.zip` [V] (2026-11-09 22:13, 3.59 MB)
ยังไม่มีงานค้างที่ผู้ใช้สั่ง — รอคำสั่งถัดไป (ดู §6 สำหรับสิ่งที่ควรเสนอ/ตรวจ)

## 2. Verified state — where the work ACTUALLY stands

- [V] ไม่มี build step: เว็บเป็น HTML/CSS/JS ล้วน ต้องเปิดผ่าน `python -m http.server 8765` (fetch ใช้กับ file:// ไม่ได้)
- [V] JS ทุกไฟล์ผ่าน `node --check` (assets/js/*.js 7 ไฟล์ + assets/js/bathymetry/*.js 5 ไฟล์)
- [V] JSON/GeoJSON parse ได้ทุกไฟล์: poi 67, buildings 38, walkways 57, trees 52, boundary 1, basemap_osm 1428, phuket_pois_snapshot 59, research_showcase 13, species 10
- [V] ทุก path ใน HTML มีไฟล์จริง ยกเว้น `assets/media/video/intro.webm|mp4` ใน index.html (ตั้งใจ: ยังไม่มีคลิปจริง หน้าเว็บใช้ poster แทน)
- [V] หน้า: `index.html` (home) · `map.html` · `showcase.html` (3D Bathymetric Explorer) · `about.html` (about+contact form) · `credits.html` · `privacy.html` (ลิงก์จาก footer ไม่อยู่ในเมนูหลัก)
- [V] ส่วนหัว/เมนู/ส่วนท้ายทุกหน้าสร้างจาก `assets/js/chrome.js` (PAGES array บรรทัด 10–16) — ทุกหน้าโหลด common.js → chrome.js → search.js → i18n.js
- [V] ข้อมูลจริงจาก KML ของทีม: POI/อาคาร/ทางเดิน (`tools/kml/` + `tools/kml/renamed/`) ชื่อเป็น "ชื่อไทย (English)" แล้ว · ต้นไม้/ชนิดพันธุ์/ผลงาน = mock · ชั้นโซนพื้นที่สีเขียวถูกเอาออก (`app.js:38` ใส่ FeatureCollection ว่าง)
- [V] ใช้ offline ได้ (ยังต้องรัน local server): ไลบรารีทั้งหมดใน `vendor/` · แผนที่ฐาน vector จาก `basemap_osm.geojson` วาดใต้ tile · ต้องใช้เน็ตจริงเฉพาะ: สภาพอากาศ Open-Meteo, ภาพดาวเทียม Esri, tile OSM (มี fallback)

### Test/build output (tail, from this handoff run)

```
=== test-rwd  (6 หน้า × 375/820/1366 px) — ผ่านทั้ง 18 กรณี
mobile  map.html  header:true footer:true nav:burger menu:ok links:home,map,showcase,about,credits current:map overflowX:0px mapFrame:751px
desktop credits.html header:true footer:true nav:inline menu:- ... overflowX:0px
=== test-showcase
stats: valid 29313 nodata 55935 min 0 max 39.6998 mean 14.1813 · triangles 57138
pick 148,144: OK 13.029753073494225 · default ramp: bathymetry
EN → same page: true · data kept: true · Thai left in UI (EN): 0 · TH → texts restored
=== test-lang
index.html: same page true · Thai words left in EN 0 · back to TH identical false   ← ดู §5
map.html: same page true · Thai words left in EN 1 · back to TH identical true      ← ดู §6
about.html / privacy.html: Thai left 0 · identical true
=== test-search: "AED" 2 ผล · "โรงอาหาร" 9 ผล · "xyzไม่มี" 0 ผล · criteria อาคาร 12 ผล
=== test-consent: reject/accept ผ่าน · WITHDRAW step ไม่ผ่านในรอบนี้ (consent ยัง prefs:true)  ← ดู §5
```

## 3. Decisions made & WHY

- Bootstrap 5 + ไลบรารีใน `vendor/` ไม่ใช้ CDN — ผู้ใช้สั่ง "ทุกอย่าง offline" [V vendor/ มี three, geotiff, proj4, chartjs, leaflet ฯลฯ]
- แผนที่ฐาน offline = วาดจาก "ข้อมูล" OSM (ODbL) ไม่ใช่ดาวน์โหลด tile — นโยบาย OSM tile/Esri ไม่อนุญาต bulk download (`tools/fetch_offline_data.py`) [V]
- ภาษา TH/EN แปลในหน้าเดิม ไม่ reload (`i18n.js` เก็บข้อความไทยต้นฉบับใน Map แล้ว restore) — ผู้ใช้ต้องการเปลี่ยนภาษาโดยไม่ต้องโหลด GeoTIFF ใหม่ [V test-showcase]
- ทุกการอ่าน/เขียน storage ผ่าน `GP.Store` ใน common.js (เช็คความยินยอมคุกกี้ PDPA) — ห้ามเรียก localStorage ตรง [?]
- Showcase = 3D Bathymetric Explorer แทนคลังผลงานเดิม (ผู้ใช้สั่ง) · "แสดงใต้ระดับศูนย์" เป็นตัวเลือกการแสดงผลเท่านั้น ไม่สมมติว่าค่าคือความลึก (ค่าในไฟล์ 0–39.7 ไม่ระบุหน่วย) [V]
- ชื่อสถานที่ใช้ตารางตามลำดับ Placemark ใน `tools/rename_places.py` (ไม่ใช่ตามชื่อเดิม เพราะ KML มีชื่อซ้ำ) [V]
- เมนูอยู่ใน header ทุกหน้า (☰ < 992px) · แถบล่าง แผนที่/Layers/Analytics ในหน้าแผนที่ = เครื่องมือแผนที่ ไม่ใช่เมนูเว็บ (ผู้ใช้สั่งให้เหลือ 3 ปุ่มนี้) [V]

## 4. Failed approaches / dead ends — DO NOT RETRY THESE

- ใส่ `// comment` ท้าย statement บรรทัดเดียวที่ตามด้วย `}` / `}));` ผ่าน string replace → comment กลืนวงเล็บ ไฟล์พัง (เกิด 2 ครั้ง: app.js saveA11y, home.js) — ใช้ `/* */` หรือขึ้นบรรทัดใหม่ แล้วรัน `node --check` ทุกครั้งหลังแก้ JS [V เคยพังจริง]
- `pgrep -f "http.server 8765"` แล้ว kill → kill shell ตัวเองด้วย (บรรทัดคำสั่งมีคำเดียวกัน) คำสั่งที่ต่อท้ายไม่รัน (zip ไม่ถูกสร้าง) — ใช้ `pkill -f "[h]ttp.server 8765"` [V]
- headless Edge `--screenshot` + `--virtual-time-budget` กับ fetch/stream → ภาพค้างหน้า loading แต่ `--dump-dom` โหลดครบ — ตรวจผลด้วย dump-dom/หน้าทดสอบใน `tools/`; ภาพใช้ `tools/view-rwd.html` (iframe) [V]
- headless Edge `--window-size` < ~500px → layout กว้างกว่าภาพ (ภาพโดนตัด) — ทดสอบมือถือผ่าน iframe 375px ใน `tools/test-rwd.html` / `view-rwd.html` [V]
- Edge profile เดิม (`--user-data-dir`) cache HTML/CSS เก่า → ภาพไม่ตรงไฟล์ล่าสุด — ใช้ profile ใหม่ทุกครั้งที่แก้ไฟล์ [V]
- ElementTree เขียน KML ใหม่ → เปลี่ยน prefix namespace ของ Google Earth (`ns1:`) — แก้เฉพาะ `<name>` ด้วย regex บน text (ทำแล้วใน rename_places.py) [V]
- `<picture>` ไม่สลับไปไฟล์สำรองเมื่อไฟล์หาย (เลือกตามชนิดที่รองรับเท่านั้น) — ใช้ onerror (`GP.mediaFallback`) [?]

## 5. Known traps in this codebase

- [V] `tools/build_mock_data.py` เขียนทับ `campus_boundaries`, `campus_buildings`, `campus_walkway_accessibilities`, `campus_poi_facilities` (บรรทัด 82,121,143,296) + `research_showcase.json`, `species_master.json`, `trees_inventory`, `green_zones` → **ห้ามรัน** เพราะจะลบข้อมูล KML จริง ถ้าเผลอรัน: รัน `python tools/import_kml.py` ตาม (ใช้ `tools/kml/renamed/` ก่อน) แล้วลบ `assets/data/green_zones.geojson` (แอปไม่ใช้แล้ว)
- [V] `import_kml.py` จัดประเภท POI จากชื่อก่อน แล้วจึงคำอธิบาย (คำอธิบาย KML มี "ร้านอาหาร(ร้านค้า, คาเฟ่)" ทำให้จัดผิดเป็น convenience_store) — เพิ่มคำค้นใน KEYWORDS ถ้าชื่อสะกดใหม่
- [V] `rename_places.py` อ้างตามลำดับ Placemark: ถ้า KML ใหม่จำนวนจุดเปลี่ยน สคริปต์ assert หยุด → ต้องอัปเดตตาราง POI/AREA ก่อน
- [V] `style.css` (ของหน้าแผนที่) มี `#legend { position: fixed }` — id `legend` ชนได้ หน้า showcase จึงใช้ `bathy-legend`; class `.btn .card .row .badge .progress` ชน Bootstrap (showcase ใช้ `.bx .pnl .frow .tag2 .prog`)
- [V] หน้าแผนที่: องค์ประกอบแอปอยู่ใน `<main class="gp-mapapp">` (position absolute ภายในกรอบ) · `app.js:689 headerHeight` วัดด้วย offsetTop ภายในกรอบ · `app.js:1023` ครึ่งจอ drawer ใช้ความสูงกรอบ — ถ้าย้ายกลับเป็น fixed ต้องแก้สองจุดนี้
- [?] `test-consent.html` ขั้น WITHDRAW ไม่ผ่านรอบนี้ — เคยผ่านเมื่อรอ dialog `close` event (async) นานพอ; น่าจะเป็นจังหวะของ test (tick 50ms) ไม่ใช่บั๊ก แต่ยังไม่ยืนยันใหม่
- [?] `test-lang.html` หน้า index "back to TH identical false" — รอบก่อน diff แล้วพบว่าเกิดจาก KPI count-up/การ์ดอากาศ async เปลี่ยนข้อความระหว่าง snapshot ไม่ใช่การคืนค่าผิด
- [V] งานสำเนาอื่นในเครื่อง: `PSUPK_GIS` (ตัวหลักเดิม ห้ามแตะตามคำสั่งผู้ใช้), `PSUPK_GIS_spec_preview` (เว็บจากสเปกกลุ่ม 15 หัวข้อ zip 2026-11-06) — ไม่ใช่ตัวที่ทำงานต่อ

## 6. Next steps (ordered)

1. ไม่มีงานค้างจากผู้ใช้ — ถามผู้ใช้ว่าจะทำอะไรต่อ อย่าเริ่มเอง
2. ถ้าผู้ใช้ส่งข้อมูลทีม: แทนข้อความ "รอการยืนยัน" ใน `credits.html` (ผู้จัดทำ/อาจารย์/ผู้ผลิต GeoTIFF) และ `about.html`
3. ตรวจ Thai 1 คำที่เหลือใน map.html โหมด EN (`tools/test-lang.html`) → เพิ่มคำแปลใน `assets/js/i18n.js` (dictionary `EN`, entry ใหม่วางก่อนบรรทัด `// Privacy`)
4. เพิ่มคำแปล EN ให้เนื้อหาหน้า credits.html ที่ยังไม่มีใน dictionary (หัวข้อแปลแล้ว เนื้อหาตาราง/ย่อหน้ายังเป็นไทย) [?]
5. พรอมต์ doc สำหรับส่งงาน: `Downloads\prompt-psu-geopulse-v3.docx` (2026-11-06) ยังไม่รวมงานหลังจากนั้น (About/Search/Quick Links/TH-EN/Bathymetry/offline/KML/5 หน้า RWD) — เสนอผู้ใช้ว่าจะอัปเดตไหม (สคริปต์แปลง md→docx stdlib เคยอยู่ใน scratchpad ไม่ได้เก็บในโปรเจกต์)
6. หลังแก้ทุกครั้ง: `node --check` → รัน tools/test-*.html ผ่าน server → สร้าง zip ใหม่ไป Downloads (ไม่รวม `_backup`, `__pycache__`, `.venv`)

## 7. Open questions for the user

- รายชื่อผู้จัดทำ อาจารย์ที่ปรึกษา และผู้ผลิตข้อมูล GeoTIFF เขื่อนบางวาด (ตอนนี้ "รอการยืนยัน")
- จุด POI ซ้ำพิกัด 2 คู่ใน KML (จุด 1=63 ประตูตะวันตกเฉียงเหนือ, 2=62 ประตูตะวันออก) — ลบใน Google Earth หรือไม่
- ชื่ออังกฤษที่ตั้งเอง (เช่น "Andaman Marine and Coastal Resources Research Center", "Prince Father Plaza") และห้องน้ำจุดที่ 15 / ร้านอาหารจุดที่ 53 ที่ตั้งชื่อตามตำแหน่ง — ทีมยืนยันหรือแก้ (`tools/kml/renamed/rename_log.csv`)
- ลิงก์ Google Earth `earth.google.com/earth/d/1eRb-...` เปิดผ่าน Drive ไม่ได้ (อยู่คนละ account) — ถ้ามีแก้ในโปรเจกต์ ให้ผู้ใช้ส่งออก KML มาแทน
