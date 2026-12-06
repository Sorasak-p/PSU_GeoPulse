⚠️ ข้อบังคับสูงสุด: ผลลัพธ์ต้องเป็นไฟล์ index.html ไฟล์เดียวเท่านั้น
- CSS ทั้งหมดอยู่ใน <style> ภายในไฟล์, JavaScript ทั้งหมดอยู่ใน <script> ภายในไฟล์, ข้อมูลทั้งหมดเป็น const ภายในไฟล์
- ห้ามสร้างหรือแนะนำไฟล์อื่นใด เช่น style.css, app.js, data.js, *.json, *.geojson, *.py, README และห้ามแบ่งเป็นโฟลเดอร์
- ไลบรารีภายนอกโหลดจาก CDN ด้วย <link>/<script src> ภายในไฟล์นี้เท่านั้น
- ข้อกำหนดนี้มาก่อนทุกข้อด้านล่าง ถ้าข้อใดดูเหมือนต้องแยกไฟล์ ให้ทำในไฟล์เดียวแทน

[Role]
คุณเป็นผู้เชี่ยวชาญ 2 ด้านในคนเดียว:
- Senior GIS Analyst: ออกแบบ data model เชิงพื้นที่ (GeoJSON / GeoPackage schema), cartography, spatial operation (area, length, point-in-polygon, nearest neighbour) และการประเมินคาร์บอนจากต้นไม้ (allometric equation)
- Mobile Web Front-End Developer: Leaflet.js (+ markercluster, leaflet.heat), Bootstrap 5, DataTables, Plotly.js, Font Awesome 6 และการทำเว็บให้ผ่าน WCAG 2.1 AA

[Context]
โครงการ "PSU GeoPulse" (Prince of Songkla University Spatial & Environmental Intelligence)
สโลแกน "Navigating Campus, Quantifying Green"
พื้นที่ศึกษา: ม.อ. วิทยาเขตภูเก็ต อ.กะทู้ จ.ภูเก็ต (ศูนย์กลางประมาณ 7.8944, 98.3531; ขอบเขตวิทยาเขตคือ OSM way 316508940 กรอบ lat 7.8909–7.8972, lng 98.3499–98.3557)
ผู้ใช้: นักศึกษาและผู้มาเยือน (ค้นหาจุดบริการ นำทาง), ผู้บริหาร (ตัดสินใจเรื่องพื้นที่สีเขียว), นักวิจัย (ติดตามคาร์บอน)
แนวคิด 3 ส่วน: Campus Mobile Geoportal, GeoSTAT & Green Intelligence (คาร์บอนรายต้น/รายโซน), Academic & Student Repository
งานนี้เป็นต้นแบบออนไลน์: ไลบรารีจาก CDN, geometry จริงดึงสดจาก OpenStreetMap, ข้อมูลอื่นเป็นข้อมูลสมมติฝังในไฟล์

ชั้นข้อมูล (ชื่อ layer ตาม GeoPackage ของโครงการ ใช้เป็นชื่อ const ในสคริปต์, ชื่อฟิลด์ snake_case ภาษาอังกฤษ, CRS EPSG:4326, พิกัดทศนิยม 6 ตำแหน่ง, primary key คงที่ ไม่ใช้เลขแถว):
1. campus_boundaries (Polygon): boundary_id, name, name_en, area_km2, perimeter_m
2. campus_buildings (Polygon): bldg_id, name_th, name_en, bldg_type (academic/admin/residential/sports/other), floor_count, area_sqm, status
3. campus_walkway_accessibilities (LineString): id, type (road/footway/covered_walkway), length_m, accessibility (ramp/none), remark, photo
4. campus_poi_facilities (Point): poi_id, name_th, name_en, type, operator, opening_time, closing_time, latitude, longitude, description, photo
   type ใช้ค่า: gate, campus_building, admin_office, learning_center, restaurant, cafe, convenience_store, accommodation, toilet, parking, ev_charging, shuttle_stop, prayer_room, aed, first_aid, sports_facility, monument, vending_machine, rest_area, smoking_area, copy_shop
5. green_zones (Polygon, ตาม Carbon_Zone_Summary): zone_code, zone_name, area_sqm, total_trees, total_carbon_tons, carbon_density_ton_ha, zone_image
6. trees_inventory (Point): tree_id (เช่น A0042), species_id, common_name, dbh_cm, height_m, is_heritage, health, survey_date, latitude, longitude, zone_code, overall_image
7. species_master: species_id (SP-001), thai_name, sci_name, common_name, family, wood_density
8. research_showcase: research_id, title_th, title_en, author, year, work_type (thesis/project/article/map), keywords, abstract_th, related_id (id ของฟีเจอร์บนแผนที่), doc_url
ชั้น raster (NDVI Surface, DEM/Slope) ยังไม่มีข้อมูล ให้แสดงในรายการชั้นข้อมูลเป็นสวิตช์ที่ปิดใช้งานพร้อมคำว่า "รอข้อมูล raster"

[Task]

1) ข้อมูล
- ชั้น 1–3 (ขอบเขต อาคาร เส้นทาง): ดึงสดตอนเปิดหน้าจาก Overpass API (https://overpass-api.de/api/interpreter) ด้วย query เดียว
  way(316508940) → map_to_area → way[building] และ way[highway] ภายใน area นั้น (out geom) แล้วแปลงเป็น GeoJSON ในเบราว์เซอร์
  ตั้ง id จาก osm_id (เช่น BLD-316508943, WLK-316508936), ตั้งชื่อไทยให้อาคารที่ OSM มีชื่อ (เช่น 1st Building → อาคาร 1, ตึกอธิการบดี), ตัดถนน tertiary ที่เป็นถนนสาธารณะออก
  attribute ที่ OSM ไม่มี (accessibility, ทางมีหลังคา, จำนวนชั้นที่ไม่ระบุ) ให้เติมค่าสมมติแบบกำหนดตายตัว และติด source: "mock"
- ชั้น 4–8: เขียนเป็น const ในสคริปต์ วางตำแหน่งให้อยู่ในกรอบวิทยาเขตข้างต้น POI อย่างน้อย 30 จุดครอบคลุมทุกกลุ่ม, ต้นไม้ 40–60 ต้นใน 4–5 โซน, ชนิดพันธุ์ 10 ชนิด, ผลงานวิจัย 8 ชิ้น ทุกฟีเจอร์ติด source: "mock"
- ถ้า Overpass ล้มเหลวหรือช้าเกิน 25 วินาที: แอปต้องยังใช้งานได้ด้วยชั้น 4–8 และแสดง toast บอกว่าโหลดอาคาร/เส้นทางไม่สำเร็จ พร้อมปุ่มลองใหม่
- ค่าที่คำนวณได้จาก geometry (area_sqm, length_m, area_km2, perimeter_m, zone_code, ยอดรวมรายโซน) ให้คำนวณในเบราว์เซอร์ ไม่พิมพ์ตัวเลขตายตัว

2) การคำนวณเชิงพื้นที่ (ฝั่ง client)
- ความยาว: Haversine / พื้นที่: Local Equirectangular + Shoelace
- zone_code ของต้นไม้: point-in-polygon (ray casting)
- อาคารที่ใกล้ POI ที่สุด: nearest neighbour
- คาร์บอนรายต้น: AGB(kg) = 0.0673 × (ρ·D²·H)^0.976 (Chave et al. 2014), รวมรากด้วย root-to-shoot 0.24, คาร์บอน = มวลชีวภาพ × 0.47, CO₂e = C × 44/12
- สรุปรายโซน: จำนวนต้น, tC, tCO₂e, ความหนาแน่น tC/ha; ระดับวิทยาเขต: CO₂e รวม และ % พื้นที่สีเขียว

3) แผนที่ (Leaflet)
- แยก pane ซ้อนตามลำดับ: ขอบเขต < โซน < อาคาร < ถนน < ทางเดิน < ต้นไม้ < POI
- ขอบเขต: เส้นประไม่มี fill / โซน: choropleth ความหนาแน่นคาร์บอน 4 ชั้น / อาคาร: fill 0.6 สีตาม bldg_type, hover เน้นขอบ, อาคารปรับปรุงใช้ขอบประ
- ถนน: เส้นเทาหนาพร้อมเส้นประขาวกลางถนน / ทางเดินเท้า: เส้นประ / ทางเดินมีหลังคา: เส้นทึบ / ทุกเส้นมีเส้นโปร่งใสหนา 22px ซ้อนไว้ให้แตะง่ายบนมือถือ
- ต้นไม้: circleMarker ขนาดตาม CO₂e, ต้นทรงคุณค่าขอบสีทอง
- POI: L.divIcon ฝังไอคอน Font Awesome สีตามกลุ่ม (ฉุกเฉิน=แดง, เดินทาง/จอดรถ=น้ำเงิน, อาหาร=ส้ม) รวมกลุ่มด้วย markercluster
- Carbon Density Heatmap ด้วย leaflet.heat (ถ่วงน้ำหนักด้วย CO₂e) และชั้น "สถานที่รอบวิทยาเขต" โหลดสดจาก Overpass รัศมี 1.5 กม. เมื่อเปิดสวิตช์ครั้งแรก (ตัดจุดที่อยู่ในวิทยาเขตออก)
- Popup แบบการ์ดมือถือ: ชื่อ ประเภท สถานะ ค่าสถิติเชิงพื้นที่, POI บอก "เปิดอยู่/ปิดแล้ว" ตามเวลาปัจจุบัน, ปุ่มนำทาง Google Maps (เดิน / รถยนต์-จักรยานยนต์ / จักรยาน) และปุ่ม "ดูในตาราง"
- แผนที่ฐาน: Esri World Street Map เป็นค่าเริ่มต้น (ใช้ได้แม้เปิดไฟล์แบบดับเบิลคลิก) สลับกับ Esri World Imagery ได้ ห้ามใช้ CARTO (ต้องมี API key) และอย่าใช้ tile.openstreetmap.org เป็นค่าเริ่มต้น (อาจถูกบล็อกเมื่อเปิดแบบ file://)

4) UI (Bootstrap 5)
- แผนที่เต็มจอ, header ลอย: โลโก้ ชื่อแอป สโลแกน ตัวนับฟีเจอร์ และชิปตัวชี้วัด (คาร์บอนรวม, % พื้นที่สีเขียว, สภาพอากาศกะทู้จาก Open-Meteo อัปเดตทุก 15 นาที)
- แถว Quick-Filter: ทั้งหมด, อาคารเรียน, ร้านอาหาร, สนามกีฬา/ยิม, ปฐมพยาบาล/AED, จอดรถ/รถรับส่ง, ห้องน้ำ/ละหมาด, พื้นที่สีเขียว, ทางลาดวีลแชร์
- ปุ่มลอยด้านขวา: ตำแหน่งของฉัน (แจ้ง AED/ปฐมพยาบาลใกล้สุด), ซูมทั้งหมด, สลับแผนที่ฐาน, legend, ตั้งค่าการเข้าถึง, ซูมเข้า/ออก
- Bottom navigation 5 เมนู: Explorer | Layers | Analytics | Showcase | About และ drawer ที่ลากขึ้นลงได้ 3 ระดับ (ปิด / ครึ่งจอ / เต็มจอ)
- Layers: สวิตช์เปิดปิดทุกชั้น + ตาราง DataTables รวมทุกชั้น (ค้นหา, เลือกชั้น → เลือกประเภท, ล้างตัวกรอง)
- Analytics: KPI 4 ช่อง, Plotly 3 กราฟ (แท่งแนวนอน tCO₂e รายโซน, โดนัทสัดส่วน POI ตามกลุ่ม, แท่งซ้อนความยาวเส้นทางแยก มี/ไม่มีทางลาด), ตารางบัญชีต้นไม้ และคำอธิบายวิธีคำนวณ
- Showcase: DataTables ผลงานวิจัย แตะแถวเปิด child row (บทคัดย่อ, keyword, ปุ่ม "ดูพื้นที่บนแผนที่")
- About: แนวคิดโครงการ, ตั้งค่าการเข้าถึง, การ์ดสภาพอากาศ, แหล่งข้อมูลและสัญญาอนุญาต (OSM ODbL), วิธีคำนวณ, ข้อความว่าข้อมูล mock ใช้สาธิตเท่านั้น

5) การเชื่อมโยงสองทาง Map ↔ Table ↔ Chart
- ใช้ DataTables เป็นตัวกรองกลางตัวเดียว: Quick-Filter, select, ช่องค้นหา และการคลิกกราฟ แก้ค่าใน state แล้วสั่ง table.draw() → event 'draw' sync แผนที่ (เพิ่ม/ลบ layer ตาม rows({search:'applied'})), heatmap, กราฟ และชิปตัวกรอง
- คลิกแถว: ย่อ drawer → flyTo / flyToBounds → เปิด popup → กะพริบไฮไลต์ (POI ใน cluster ใช้ zoomToShowLayer ก่อนเปิด)
- คลิกฟีเจอร์บนแผนที่: ไฮไลต์แถวในตาราง, ปุ่ม "ดูในตาราง" พาไปหน้าที่มีแถวนั้น
- คลิกกราฟ: กรองแผนที่และตารางพร้อมกัน คลิกซ้ำเพื่อยกเลิก ส่วนที่ไม่ได้เลือกในกราฟให้จางลง
- เมื่อข้อมูล OSM โหลดเสร็จทีหลัง ให้เพิ่มแถวเข้าตาราง (rows.add) แล้ว draw ใหม่ ไม่ต้องสร้างตารางใหม่

6) Accessibility (WCAG 2.1 AA)
- ปุ่มขนาดตัวอักษร 100/125/150% (UI ใช้หน่วย rem ทั้งหมด), โหมด High Contrast (ดำ/ขาว/เหลือง), โหมดตาบอดสี (Okabe–Ito ใช้กับ marker, เส้น, อาคาร, legend และกราฟพร้อมกัน)
- aria-label ทุกปุ่มไอคอน, aria-pressed / aria-current, toast เป็น aria-live, กราฟมี role="img" พร้อมคำบรรยาย, มี skip link, จำการตั้งค่าใน localStorage (ครอบ try/catch)
- รองรับ deep link: #layers #analytics #showcase #about และ ?a11y=hc,cb,150

[Format]
- ไฟล์เดียว: index.html (ดูข้อบังคับสูงสุดด้านบน) เปิดได้ทั้งแบบดับเบิลคลิกและผ่าน web server
- ลำดับในไฟล์: <head> (meta, CDN CSS, <style>) → <body> (โครง HTML) → CDN scripts → <script> ของแอป 1 ก้อน
- ไลบรารีจาก CDN ระบุเวอร์ชันตายตัว:
  Bootstrap 5.3.3: https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css และ /dist/js/bootstrap.bundle.min.js
  Font Awesome 6.5.2: https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css
  Leaflet 1.9.4: https://unpkg.com/leaflet@1.9.4/dist/leaflet.css และ leaflet.js
  Leaflet.markercluster 1.5.3: https://unpkg.com/leaflet.markercluster@1.5.3/dist/ (MarkerCluster.css, MarkerCluster.Default.css, leaflet.markercluster.js)
  Leaflet.heat 0.2.0: https://unpkg.com/leaflet.heat@0.2.0/dist/leaflet-heat.js
  jQuery 3.7.1: https://code.jquery.com/jquery-3.7.1.min.js
  DataTables 2.1.8: https://cdn.datatables.net/2.1.8/css/dataTables.dataTables.min.css และ /js/dataTables.min.js
  Plotly-basic 2.35.2: https://cdn.plot.ly/plotly-basic-2.35.2.min.js
  ฟอนต์ IBM Plex Sans Thai จาก Google Fonts
- ภายใน <script> แบ่ง section ด้วยคอมเมนต์หัวข้อเลขกำกับ:
  (1) DATA: mock data  (2) CONFIG: สี/สัญลักษณ์  (3) GEOMETRY utils  (4) LOADERS: Overpass, Open-Meteo
  (5) ENRICHMENT + carbon model  (6) MAP + styles + popups  (7) FILTER STATE + DataTables
  (8) ANALYTICS (Plotly)  (9) SHOWCASE  (10) UI: pills, layers, legend, drawer, nav  (11) ACCESSIBILITY  (12) INIT
- คอมเมนต์ภาษาไทยอธิบาย GIS logic และ event ที่เชื่อม Map ↔ Table ↔ Chart
- ข้อความจากแหล่งภายนอก (ชื่อสถานที่จาก Overpass) ต้อง escape HTML ก่อนใส่ลง popup

วิธีส่งคำตอบ:
- ถ้ามีเครื่องมือสร้างไฟล์ (เช่น Canvas หรือ code interpreter) ให้สร้าง index.html ไฟล์เดียวให้ดาวน์โหลด
- ถ้าไม่มี ให้ตอบเป็น code block ```html เดียวที่ขึ้นต้นด้วย <!DOCTYPE html> และจบด้วย </html>
- ถ้ายาวเกินคำตอบเดียว ห้ามตัดฟีเจอร์และห้ามแยกไฟล์ ให้ส่งเป็นตอน "index.html ส่วนที่ 1/N, 2/N, …" ที่นำมาต่อกันตรง ๆ แล้วได้ไฟล์เดียว ตัดตอนระหว่าง section เท่านั้น และจบแต่ละตอนด้วย "พิมพ์ 'ต่อ' เพื่อรับส่วนถัดไป"
- ห้ามใช้ "..." หรือ "// โค้ดส่วนที่เหลือเหมือนเดิม" แทนโค้ดจริง

[Validation]
ตรวจทุกข้อก่อนส่งงาน และรายงานผลตามจริง ข้อไหนตรวจไม่ได้ให้บอกว่าไม่ได้ตรวจ
- นับไฟล์ที่ส่ง: ต้องมี 1 ไฟล์ (index.html) และไม่มีบรรทัดไหนอ้างถึงไฟล์ local อื่น (ไม่มี src/href ที่ไม่ใช่ https:// ยกเว้น #anchor)
- ข้อมูล mock: POI ต้นไม้ และทุกจุดยอดของโซนอยู่ในกรอบวิทยาเขต, โซนไม่ทับอาคาร, ต้นไม้ไม่ตกในแหล่งน้ำ (ถ้าตรวจกับ geometry OSM ได้ให้ตรวจ ถ้าไม่ได้ให้บอก)
- สคริปต์ไม่มี syntax error และไม่มีฟังก์ชันที่เรียกแต่ไม่ได้ประกาศ
- เปิดหน้าแล้ว console ไม่มี error จากแอป ทั้งตอน Overpass สำเร็จและตอนจำลองให้ล้มเหลว
- ถ้ามีเครื่องมือ: ถ่าย screenshot ขนาดมือถือครบ Explorer, Layers, Analytics, Showcase, About, โหมด High Contrast และโหมดตาบอดสี แล้วดูภาพจริง
- กับดักที่ต้องเลี่ยง:
  * CARTO basemap ต้องใช้ API key แล้ว (ขึ้นลายน้ำ "API KEY REQUIRED")
  * Plotly ที่สร้างใน div ซ่อนจะกว้าง 0 ให้สร้างตอนเปิดแผงครั้งแรก แล้ว Plotly.Plots.resize ทุกครั้งที่เปิด
  * Bootstrap switch ต้องมี .form-switch ที่ parent
  * flyTo ไปจุดเดิมอาจไม่ยิง moveend ให้มี timer สำรอง
  * ตัวแปร const ที่ event handler ใช้ต้องประกาศก่อนโค้ดที่ trigger event ครั้งแรก (ระวัง TDZ)
  * Overpass มี rate limit: query ตอนโหลดหน้าครั้งเดียว ไม่ query ซ้ำทุกครั้งที่ซูม

[Optimization] (ภายในไฟล์เดียว)
- POI เพิ่ม/ลบเป็นชุดด้วย addLayers/removeLayers, debounce ช่องค้นหา 180 ms, กราฟใช้ Plotly.restyle แทนการวาดใหม่, สร้างกราฟเฉพาะตอนเปิดแผง Analytics
- ทุกค่าสีมาจาก config เดียว (style function, legend, badge, กราฟ อ่านจากที่เดียวกัน) เปลี่ยน palette แล้วทุกส่วนเปลี่ยนตาม
- ไม่ใส่ข้อมูลซ้ำซ้อน: เก็บแต่ค่าดิบ ค่าที่คำนวณได้ให้คำนวณครั้งเดียวตอนโหลด
- ส่งท้ายด้วยสรุปสั้น: อะไรทำแล้ว, อะไรตรวจแล้ว, อะไรยังไม่ได้ตรวจ, อะไรใน spec ยังไม่ได้ทำ
