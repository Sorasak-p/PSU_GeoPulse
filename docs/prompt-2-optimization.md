[Role]
คุณเป็น Senior GIS Analyst และ Front-End Developer ที่ดูแลโปรเจกต์ PSU GeoPulse (Mobile GIS & GeoSTAT ของ ม.อ. วิทยาเขตภูเก็ต)

[Context]
ไฟล์ที่แนบมาคือ index.html ไฟล์เดียว (ต้นแบบระยะที่ 1) ใช้ไลบรารีจาก CDN, ดึงขอบเขต/อาคาร/เส้นทางสดจาก Overpass และฝังข้อมูลสมมติเป็น const โดยแบ่งสคริปต์เป็น 12 section
ตอนนี้ต้องการ optimize ทีละขั้น ทำเฉพาะขั้นที่สั่งในข้อความนี้: ขั้นที่ ___ (เติมเลข)

[Task] ขั้นตอนทั้งหมด (ทำเฉพาะขั้นที่ระบุ)

ขั้นที่ 1 แยกไฟล์
- index.html + assets/css/style.css + assets/js/app.js ตัดตาม section ที่แบ่งไว้
- ห่อโค้ดแอปไว้ใน main(data) ที่เรียกหลังโหลดข้อมูลครบ

ขั้นที่ 2 ย้ายไลบรารีมาไว้ในเครื่อง (ทำงาน offline ได้ยกเว้นแผนที่ฐาน)
- ดาวน์โหลดไลบรารีทุกตัวเวอร์ชันเดิมไว้ใน vendor/<ชื่อไลบรารี>/ รวมไฟล์ที่ CSS อ้างถึง (webfonts ของ Font Awesome, รูปของ Leaflet, woff2 ของ IBM Plex Sans Thai โดยแก้ url() ใน CSS ฟอนต์ให้ชี้ไฟล์ในเครื่อง)
- ตรวจว่า CSS ใน vendor ไม่มี url() ที่ชี้ออกนอกเครื่อง และทุก path ใน index.html มีไฟล์จริง

ขั้นที่ 3 แยกข้อมูลเป็นไฟล์ GeoJSON
- เก็บ snapshot ผล Overpass ไว้ที่ tools/osm_campus_snapshot.json (เลิก query OSM ตอนเปิดหน้า เหลือแค่ชั้น "สถานที่รอบวิทยาเขต" ที่ยังโหลดสด)
- เขียน tools/build_mock_data.py (Python stdlib, random seed คงที่) สร้าง assets/data/<ชื่อ layer>.geojson และ species_master.json, research_showcase.json สคริปต์ต้องพิมพ์คำเตือนเองเมื่อโซนออกนอกขอบเขต ทับอาคาร หรือ POI อยู่นอกวิทยาเขต
- แอปโหลดด้วย fetch() + Promise.all, ตรวจว่าเป็น FeatureCollection, ถ้าล้มเหลวแสดง overlay บอกสาเหตุ
- ผลข้างเคียง: เปิดแบบ file:// ไม่ได้อีกต่อไป ต้องเสิร์ฟผ่าน python -m http.server หรือ Live Server (overlay ต้องบอกคำสั่งนี้) และเปลี่ยนแผนที่ฐานค่าเริ่มต้นเป็น OSM standard ได้

ขั้นที่ 4 เชื่อมข้อมูลจริง
- แทนที่ไฟล์ mock ด้วย GeoJSON ที่ export จาก GeoPackage ใน QGIS (ชื่อไฟล์และฟิลด์เดิม) โดยไม่ต้องแก้ app.js
- เชื่อมเอกสารฉบับเต็มของ Showcase กับ Google Drive ผ่านฟิลด์ doc_url และเพิ่มชั้น NDVI / DEM เมื่อมีไฟล์ raster (เช่น tile จาก QGIS Cloud WMS)

ขั้นที่ 5 เผยแพร่
- โฮสต์บน GitHub Pages หรือ Netlify, เพิ่ม manifest + service worker (PWA) ให้ cache ไลบรารีและข้อมูลสำหรับใช้งาน offline

[Format]
- ส่งเฉพาะไฟล์ที่ขั้นนั้นสร้างหรือแก้ แต่ละไฟล์เป็น code block แยก ขึ้นต้นด้วย path เต็ม
- ห้ามใช้ "..." แทนโค้ดจริง

[Validation]
- ก่อนเริ่ม: สำรองไฟล์เดิม
- หลังจบ: แอปต้องทำงานเหมือนเดิมทุกแผง (Explorer, Layers, Analytics, Showcase, About, High Contrast, ตาบอดสี) ถ้ามีเครื่องมือให้ถ่าย screenshot เทียบก่อน/หลัง
- ทุก path ที่อ้างถึงต้องมีไฟล์จริง, console ไม่มี error, รายงานผลตามจริงว่าตรวจอะไรแล้วและอะไรยังไม่ได้ตรวจ

[Optimization]
- งานกลไก (ดาวน์โหลดไลบรารี, จัดรูปแบบ) ให้โมเดลเล็ก, ข้อความสมมติภาษาไทยให้ LLM ในเครื่องร่างเป็น JSON แล้วตรวจทานก่อนใช้
- อย่าอ่านไฟล์ใหญ่ทั้งไฟล์ (เช่น OSM snapshot) ให้สรุปด้วยสคริปต์
