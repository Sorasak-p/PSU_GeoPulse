'use strict';

/* =====================================================================
 * PSU GeoPulse — i18n.js : สลับภาษา TH / EN
 * - ภาษาไทยคือข้อความต้นฉบับใน HTML/JS → โหมด TH ไม่ต้องทำอะไร
 * - โหมด EN: แปลข้อความ (text node) และ attribute (aria-label, placeholder, title, alt) ตามพจนานุกรม
 *   รวมข้อความที่ JS สร้างทีหลัง (popup, ตาราง, กราฟ) ด้วย MutationObserver
 * - ข้อความที่มีตัวเลข → ใช้ PATTERNS · ข้อความยาวที่มี " · " หรือ ": " → แปลทีละส่วน
 * - ชื่อสถานที่/อาคาร/โซน/ผลงาน/ชนิดต้นไม้ → ใช้ฟิลด์ภาษาอังกฤษในข้อมูล (name_en, zone_name_en, title_en, common_name)
 * - เปลี่ยนภาษา = บันทึกค่า (ผ่าน GP.Store ตามความยินยอม) แล้วโหลดหน้าใหม่
 * ===================================================================== */
const I18N = (() => {
  // ?lang=en|th ใน URL มาก่อนค่าที่เก็บไว้ (ใช้ตอนผู้ใช้ไม่ยินยอมให้เก็บค่าการตั้งค่า)
  const q = new URLSearchParams(location.search).get('lang');
  let lang = q === 'en' || q === 'th' ? q : (GP.Store.get('prefs', 'gp.lang') === 'en' ? 'en' : 'th');
  if (q === 'en' || q === 'th') GP.Store.set('prefs', 'gp.lang', q);
  document.documentElement.lang = lang;

  /* ---------- พจนานุกรม (ไทย → อังกฤษ) ---------- */
  const EN = {
    // เมนู / ทั่วไป
    'หน้าแรก': 'Home', 'แผนที่บริการ': 'Service Map', 'เกี่ยวกับ': 'About', 'เกี่ยวกับโครงการ': 'About the Project', 'แผนที่': 'Map', 'ชั้นข้อมูล': 'Layers',
    'เมนูหลัก': 'Main menu', 'ค้นหา': 'Search', 'ค้นหา (กด / )': 'Search (press / )', 'ข้ามไปยังเนื้อหาหลัก': 'Skip to main content', 'ข้ามไปยังเนื้อหาแผงข้อมูล': 'Skip to panel content',
    'ข้อมูลสาธิต': 'Demo data', 'ตัวอย่าง': 'example', 'ทั้งหมด': 'All', 'ดูทั้งหมด': 'View all', 'อื่น ๆ': 'Other', 'วิดีโอ': 'Video', 'มีวิดีโอ': 'Has video',
    'กลับหน้าแรก PSU GeoPulse': 'Back to PSU GeoPulse home', 'โลโก้ PSU GeoPulse': 'PSU GeoPulse logo', 'ต้นแบบเพื่อการศึกษา ม.อ. วิทยาเขตภูเก็ต': 'Educational prototype, PSU Phuket Campus',
    'นโยบายความเป็นส่วนตัว': 'Privacy Policy', 'นโยบายความเป็นส่วนตัว (PDPA)': 'Privacy Policy (PDPA)', 'ตั้งค่าคุกกี้': 'Cookie settings', 'เปิดตั้งค่าคุกกี้': 'Open cookie settings',
    'ติดต่อผู้ดูแลข้อมูล': 'Contact the data administrator', 'ติดต่อเรา': 'Contact us', 'เปลี่ยนภาษา': 'Change language',
    'เกี่ยวกับโครงการ · PSU GeoPulse': 'About · PSU GeoPulse', 'แผนที่บริการ · PSU GeoPulse': 'Service Map · PSU GeoPulse', 'นโยบายความเป็นส่วนตัว · PSU GeoPulse': 'Privacy Policy · PSU GeoPulse',
    'Showcase · PSU GeoPulse': 'Showcase · PSU GeoPulse',
    // คุกกี้
    'เว็บนี้ใช้การจัดเก็บข้อมูลในเครื่องของคุณ': 'This site stores data on your device',
    'เราจำค่าที่คุณตั้งไว้ เช่น ขนาดตัวอักษรและโหมดสี และวิดีโอบางคลิปมาจาก YouTube ซึ่งอาจตั้งคุกกี้ของตัวเอง ถ้าปฏิเสธ คุณยังใช้แผนที่และทุกเมนูได้ตามปกติ': 'We remember your settings, such as text size and colour mode, and some videos come from YouTube, which may set its own cookies. If you decline, the map and every menu still work normally.',
    'ยอมรับทั้งหมด': 'Accept all', 'ปฏิเสธ': 'Decline', 'ตั้งค่า': 'Settings', 'ตั้งค่าคุกกี้และการจัดเก็บข้อมูล': 'Cookie & storage settings', 'จำเป็น': 'Necessary',
    'จำว่าคุณเลือกอะไรในหน้านี้ (gp_consent) ไม่มีข้อมูลระบุตัวตน': 'Remembers your choice on this page (gp_consent). No personal data.', 'เปิดตลอด': 'Always on', 'การตั้งค่า': 'Preferences',
    'จำขนาดตัวอักษร โหมดสี ลดการเคลื่อนไหว และมุมมองที่เลือก': 'Remembers text size, colour mode, reduced motion and chosen view', 'สื่อภายนอก': 'External media',
    'โหลดวิดีโอจาก YouTube และ Google Drive อัตโนมัติ ผู้ให้บริการอาจตั้งคุกกี้': 'Load YouTube and Google Drive videos automatically. Providers may set cookies.',
    'บันทึกการตั้งค่า': 'Save settings', 'อนุญาตหมวดการตั้งค่า': 'Allow preferences', 'อนุญาตหมวดสื่อภายนอก': 'Allow external media',
    // ค้นหา
    'สถานที่ (POI)': 'Places (POI)', 'อาคาร': 'Buildings', 'ทางเดิน': 'Walkways', 'ต้นไม้/พื้นที่สีเขียว': 'Trees / green space', 'เนื้อหาเว็บ': 'Web content',
    'ค้นหาอาคาร สถานที่ ต้นไม้ หรือเนื้อหา…': 'Search buildings, places, trees or content…', 'คำค้นหา': 'Search term', 'ล้างคำค้น': 'Clear search', 'ปิดการค้นหา': 'Close search',
    'ค้นหาตามเงื่อนไข': 'Search by criteria', 'ผลการค้นหา': 'Search results', 'คำค้นหาแนะนำ': 'Suggested searches', 'โรงอาหาร': 'Canteen', 'ห้องน้ำ': 'Restroom', 'ลานจอดรถ': 'Parking',
    'ทางเดินมีหลังคา': 'Covered walkway', 'ยางนา': 'Yang tree', 'คาร์บอน': 'Carbon', 'หน้าเว็บ': 'Web page', 'เปิดแผนที่พร้อมกรองหมวดนี้': 'Open the map filtered to this category',
    'ชั้นเส้นทางสัญจร': 'Walkway layer', 'ต้นไม้ทรงคุณค่า (Heritage Tree)': 'Heritage tree', 'โหลดข้อมูลค้นหาไม่ได้ (ต้องเปิดผ่าน web server)': 'Search data could not load (open via a web server)',
    'แผนที่บริการ (Map)': 'Service Map', 'ชั้นข้อมูล (Layers)': 'Layers', 'สถิติและคาร์บอน (Analytics)': 'Analytics', 'Showcase คลังผลงาน': 'Showcase', 'เกี่ยวกับโครงการ / ติดต่อเรา': 'About / Contact us',
    'ทางเดินมีหลังคาคลุม (Covered Walkway)': 'Covered walkway', 'ทางเดินเท้า (Walkway)': 'Walkway',
    // หน้าแรก
    'Navigating Campus, Quantifying Green · แผนที่บริการและสถิติพื้นที่สีเขียว ม.อ. วิทยาเขตภูเก็ต': 'Navigating Campus, Quantifying Green · Service map and green-space statistics for PSU Phuket Campus',
    'เปิดแผนที่บริการ': 'Open service map', 'ดูผลงาน Showcase': 'View Showcase', 'วิดีโอแนะนำวิทยาเขต (ตัวอย่าง: ยังไม่มีคลิปจริง แสดงภาพปกแทน)': 'Campus intro video (sample: no real clip yet, showing poster)',
    'เล่นวิดีโอพื้นหลัง': 'Play background video', 'หยุดวิดีโอพื้นหลัง': 'Pause background video',
    'tCO₂e กักเก็บรวม': 'tCO₂e stored', 'สัดส่วนพื้นที่สีเขียว': 'Green-space share', 'ต้นไม้ที่ติดตาม': 'Monitored trees', 'จุดบริการ': 'Service points',
    'คำนวณด้วยสูตรเดียวกับหน้าแผนที่ (Chave et al. 2014)': 'Calculated with the same formula as the map (Chave et al. 2014)',
    'ทางลัด (Quick Links)': 'Quick Links', 'ไปยังข้อมูลสำคัญได้ในแตะเดียว': 'Key information in one tap', 'ทางลัดไปยังข้อมูลสำคัญ': 'Shortcuts to key information',
    'ชั้นข้อมูล GIS': 'GIS layers', 'สถิติคาร์บอน': 'Carbon statistics', 'คลังผลงาน': 'Showcase', 'วิดีโอโครงงาน': 'Project videos', 'ค้นหาสถานที่': 'Find a place', 'PDPA / คุกกี้': 'PDPA / Cookies',
    'ค้นหาจุดบริการ': 'Find services', 'แตะเพื่อเปิดแผนที่พร้อมกรองประเภทให้ทันที': 'Tap to open the map filtered by type',
    'อาคารเรียน': 'Academic buildings', 'ร้านอาหาร/คาเฟ่': 'Food & cafés', 'ปฐมพยาบาล/AED': 'First aid / AED', 'จอดรถ/รถรับส่ง': 'Parking / Shuttle', 'ห้องน้ำ/ละหมาด': 'Restrooms / Prayer',
    'สนามกีฬา/ยิม': 'Sports / Gym', 'พื้นที่สีเขียว': 'Green space', 'ทางลาดวีลแชร์': 'Wheelchair ramps', 'ร้านอาหาร': 'Food',
    'PSU GeoPulse ทำอะไรได้บ้าง': 'What PSU GeoPulse does', 'แพลตฟอร์มเดียว 3 บทบาท': 'One platform, three roles',
    'ค้นหาอาคาร จุดบริการ และนำทางในวิทยาเขตจากมือถือ': 'Find buildings and services and navigate the campus from your phone',
    'ประเมินคาร์บอนรายต้นและรายโซน ช่วยวางแผนพื้นที่สีเขียว': 'Estimate carbon per tree and per zone to plan green space',
    'รวมโครงงาน งานวิจัย และแผนที่ของนักศึกษาและบุคลากร': 'Projects, research and maps by students and staff',
    'อากาศตอนนี้ที่ อ.กะทู้ · Open-Meteo': 'Current weather in Kathu · Open-Meteo', 'ผลงานเด่น': 'Featured work', 'จากคลังผลงานภูมิสารสนเทศและสิ่งแวดล้อม': 'From the geoinformatics & environment repository',
    'พื้นที่สีเขียวเปลี่ยนไปอย่างไร': 'How green space has changed', 'ภาพเคลื่อนไหวรายปี 2019–2025': 'Yearly animation 2019–2025', 'ตั้งค่าการเคลื่อนไหว': 'Motion settings',
    'ถ้าเวียนหัวง่ายหรือต้องการประหยัดแบตเตอรี่ ปิด animation หยุดวิดีโอ และหยุดภาพเคลื่อนไหวที่เฟรมแรกได้': 'If motion makes you dizzy or you want to save battery, turn off animation, pause video and freeze animations on the first frame.',
    'ลดการเคลื่อนไหว': 'Reduce motion', 'ไม่พบไฟล์ภาพเคลื่อนไหว': 'Animation file not found', 'ภาพเคลื่อนไหว: พื้นที่สีเขียวในวิทยาเขตค่อย ๆ หนาแน่นขึ้นจากปี 2019 ถึง 2025': 'Animation: campus green space gradually gets denser from 2019 to 2025',
    // ประเภทผลงาน
    'วิทยานิพนธ์': 'Thesis', 'โครงงาน': 'Project', 'บทความ': 'Article',
    // หน้าแผนที่
    'Navigating Campus, Quantifying Green · ม.อ.ภูเก็ต': 'Navigating Campus, Quantifying Green · PSU Phuket', 'สภาพอากาศ…': 'Weather…', 'ตัวชี้วัดสำคัญ': 'Key indicators', 'ตัวกรองด่วน': 'Quick filters',
    'แผนที่วิทยาเขต ม.อ.ภูเก็ต แบบโต้ตอบ': 'Interactive map of PSU Phuket Campus', 'กำลังโหลดชั้นข้อมูลภูมิสารสนเทศ…': 'Loading geospatial layers…',
    'ระบุตำแหน่งของฉัน': 'Locate me', 'ซูมไปยังข้อมูลที่แสดงทั้งหมด': 'Zoom to all visible data', 'สลับแผนที่ฐานเป็นภาพดาวเทียม': 'Switch basemap to satellite', 'สลับแผนที่ฐานเป็นแผนที่ถนน': 'Switch basemap to street map',
    'แสดงคำอธิบายสัญลักษณ์': 'Show legend', 'ตั้งค่าการเข้าถึง (ขนาดตัวอักษร คอนทราสต์ ตาบอดสี)': 'Accessibility settings (text size, contrast, colour blindness)', 'ซูมเข้า': 'Zoom in', 'ซูมออก': 'Zoom out',
    'คำอธิบายสัญลักษณ์แผนที่': 'Map legend', 'สัญลักษณ์แผนที่': 'Map legend', 'ปิดคำอธิบายสัญลักษณ์': 'Close legend', 'ย่อแผงข้อมูล กลับไปที่แผนที่': 'Collapse panel, back to map',
    'ขอบเขตและพื้นที่สีเขียว': 'Boundary & green space', 'ขอบเขตวิทยาเขต': 'Campus boundary', 'สำนักงาน/บริหาร': 'Office / Admin', 'หอพัก/ที่พัก': 'Dormitory / Housing', 'อาคารกีฬา': 'Sports building',
    'อาคารอื่น ๆ': 'Other building', 'อาคารกำลังปรับปรุง': 'Building under renovation', 'เส้นทาง': 'Routes', 'ถนนภายใน': 'Internal road', 'ทางเดินเท้า': 'Footway', 'ทางเดินมีหลังคาคลุม': 'Covered walkway',
    'ต้นไม้': 'Trees', 'ขนาดตาม CO₂e · ขอบทอง = ทรงคุณค่า': 'Size by CO₂e · gold ring = heritage', 'อาคารเรียน/สำนักงาน': 'Academic / Office', 'เดินทาง/จอดรถ': 'Transport / Parking',
    'สิ่งอำนวยความสะดวก': 'Amenities', 'จัดการชั้นข้อมูล': 'Manage layers', 'พื้นที่สีเขียวและโซนคาร์บอน': 'Green space & carbon zones', 'ทางเดินและการเข้าถึง': 'Walkways & accessibility',
    'ต้นไม้ติดตาม/ทรงคุณค่า': 'Monitored / heritage trees', 'จุดบริการและสิ่งอำนวยความสะดวก': 'Services & amenities', 'จากต้นไม้ (Leaflet-heat)': 'From trees (Leaflet-heat)',
    'สถานที่รอบวิทยาเขต (Phuket POIs)': 'Places around campus (Phuket POIs)', 'OSM Overpass · โหลดสด': 'OSM Overpass · live', 'NDVI Surface (Sentinel-2/โดรน)': 'NDVI Surface (Sentinel-2/drone)', 'รอข้อมูล raster': 'Awaiting raster data',
    'ตารางข้อมูลเชิงคุณลักษณะ': 'Attribute table', 'ตารางข้อมูลเชิงคุณลักษณะของทุกชั้นข้อมูล': 'Attribute table of all layers', 'ค้นหาในตาราง': 'Search table', 'ค้นหาชื่อ รหัส ประเภท ชนิดพันธุ์…': 'Search name, ID, type, species…',
    'เลือกชั้นข้อมูล': 'Choose layer', 'ทุกชั้นข้อมูล': 'All layers', 'เลือกประเภท': 'Choose type', 'ทุกประเภท': 'All types', 'ขอบเขต': 'Boundary', 'ล้างตัวกรองทั้งหมด': 'Clear all filters',
    'รหัส': 'ID', 'ชื่อ': 'Name', 'ประเภท': 'Type', 'ค่าเชิงพื้นที่': 'Spatial value', 'รายละเอียด': 'Details', 'ค้นหา:': 'Search:', 'ไม่มีรายการ': 'No records', 'ไม่พบข้อมูลที่ตรงกับตัวกรอง': 'No records match the filter', 'ไม่มีข้อมูล': 'No data',
    'คาร์บอนกักเก็บรวม': 'Total carbon stored', 'ต้นไม้ทรงคุณค่า': 'Heritage trees', 'ทางเดินมีทางลาด': 'Walkways with ramps', 'ปริมาณคาร์บอนกักเก็บรายโซน (tCO₂e)': 'Carbon stored by zone (tCO₂e)', 'แตะเพื่อกรอง': 'Tap to filter',
    'สัดส่วนจุดบริการ (POIs)': 'Service points by group (POIs)', 'ความยาวเส้นทางและการเข้าถึง (ม.)': 'Route length & accessibility (m)', 'บัญชีต้นไม้ (Trees Inventory)': 'Trees inventory', 'ชนิดพันธุ์': 'Species',
    'DBH (ซม.)': 'DBH (cm)', 'สูง (ม.)': 'Height (m)', 'โซน': 'Zone', 'ปี': 'Year', 'ชื่อผลงาน': 'Title', 'ผู้จัดทำ': 'Author', 'แผนที่หลายชั้นข้อมูล ค้นหาอาคาร จุดบริการ และเส้นทางบนสมาร์ตโฟน': 'Multi-layer map to find buildings, services and routes on a smartphone',
    'วิธีคำนวณ: มวลชีวภาพเหนือดินตามสมการ Chave et al. (2014) AGB = 0.0673 × (ρ·D²·H)^0.976 รวมรากด้วยสัดส่วน 0.24 คาร์บอน = มวลชีวภาพ × 0.47 (IPCC) และ CO₂e = C × 44/12 · ค่า wood density (ρ) เป็นค่าโดยประมาณ · ต้นไม้และโซนทั้งหมดเป็นข้อมูลสมมติเพื่อสาธิตระบบ':
      'Method: above-ground biomass by Chave et al. (2014) AGB = 0.0673 × (ρ·D²·H)^0.976, roots added at 0.24, carbon = biomass × 0.47 (IPCC), CO₂e = C × 44/12 · wood density (ρ) is approximate · all trees and zones are demo data',
    'แตะรายการเพื่อดูบทคัดย่อ และกด "ดูพื้นที่บนแผนที่" เพื่อซูมไปยังพื้นที่ศึกษา': 'Tap a row to see the abstract, then "View area on map" to zoom to the study area',
    'ประเมินมวลชีวภาพและการกักเก็บคาร์บอนรายต้นและรายโซน': 'Biomass and carbon storage per tree and per zone', 'คลังแผนที่ โครงงาน และงานวิจัยด้านภูมิสารสนเทศ/สิ่งแวดล้อม': 'Repository of maps, projects and geoinformatics/environment research',
    'การเข้าถึง (WCAG 2.1 AA)': 'Accessibility (WCAG 2.1 AA)', 'โหมดคอนทราสต์สูง (High Contrast)': 'High contrast mode', 'โหมดรองรับตาบอดสี (Okabe–Ito palette)': 'Colour-blind mode (Okabe–Ito palette)',
    'สภาพอากาศ อ.กะทู้ (Open-Meteo)': 'Weather in Kathu (Open-Meteo)', 'แหล่งข้อมูลและวิธีการ': 'Data sources & methods', 'ขอบเขตวิทยาเขต อาคาร และเส้นทาง: ©': 'Campus boundary, buildings and routes: ©',
    'จุดบริการ ต้นไม้ โซนพื้นที่สีเขียว ชนิดพันธุ์ และผลงานวิจัย:': 'Services, trees, green zones, species and research:', 'ข้อมูลสมมติเพื่อสาธิตระบบ': 'demo data', 'รอแทนที่ด้วย GeoPackage จาก QGIS': 'to be replaced by a GeoPackage from QGIS',
    'สถานที่รอบวิทยาเขต: OpenStreetMap ผ่าน Overpass API (โหลดสดเมื่อเปิดชั้นข้อมูล)': 'Places around campus: OpenStreetMap via Overpass API (loaded live when the layer is on)',
    'แผนที่ฐาน: OpenStreetMap / ภาพดาวเทียม Esri World Imagery': 'Basemap: OpenStreetMap / Esri World Imagery', 'PSU GeoPulse · ต้นแบบ v0.2 (2026-10)': 'PSU GeoPulse · prototype v0.2 (2026-10)',
    'สถิติและคาร์บอน': 'Statistics & Carbon', 'ตารางบัญชีต้นไม้และปริมาณคาร์บอน': 'Tree inventory and carbon table', 'คลังผลงานวิจัยและโครงงาน': 'Research & project repository', 'ตารางผลงานวิจัยและโครงงานนักศึกษา': 'Student research and project table',
    'คลังผลงาน (Showcase)': 'Showcase', 'เปิด/ปิดชั้นข้อมูล และแตะแถวในตารางเพื่อซูมไปยังฟีเจอร์': 'Toggle layers and tap a row to zoom to the feature', 'แตะกราฟเพื่อกรองแผนที่และตารางพร้อมกัน': 'Tap a chart to filter the map and table together',
    'งานวิจัย โครงงาน และแผนที่ของนักศึกษาและบุคลากร': 'Research, projects and maps by students and staff', 'PSU GeoPulse · การเข้าถึง · แหล่งข้อมูล': 'PSU GeoPulse · Accessibility · Data sources',
    // popup / ค่าต่าง ๆ
    'พื้นที่ฐานอาคาร': 'Footprint area', 'พื้นที่ใช้สอยรวม (GFA)': 'Gross floor area (GFA)', 'จำนวนชั้น': 'Floors', 'หน่วยงาน': 'Operator', 'อาคารที่ใกล้ที่สุด': 'Nearest building', 'เวลาทำการ': 'Opening hours',
    'ความยาว': 'Length', 'เวลาเดินโดยประมาณ': 'Approx. walking time', 'การเข้าถึงสำหรับผู้พิการ': 'Disability access', 'ความสูง': 'Height', 'มวลชีวภาพเหนือดิน': 'Above-ground biomass', 'คาร์บอนกักเก็บ': 'Carbon stored',
    'เทียบเท่า CO₂': 'CO₂ equivalent', 'วันที่สำรวจ': 'Survey date', 'พื้นที่': 'Area', 'จำนวนต้นไม้': 'Trees', 'ความหนาแน่นคาร์บอน': 'Carbon density', 'เส้นรอบรูป': 'Perimeter',
    'สัดส่วนพื้นที่สีเขียว (โซนที่สำรวจ)': 'Green-space share (surveyed zones)', 'มีทางลาด': 'Ramp', 'ไม่มีทางลาด': 'No ramp', 'ไม่มีทางลาด / ถนน': 'No ramp / road', 'ถนน (ไม่ประเมิน)': 'Road (not assessed)',
    'ต้นไม้ติดตาม': 'Monitored tree', '⭐ ต้นไม้ทรงคุณค่า': '⭐ Heritage tree', '🟢 เปิดอยู่ตอนนี้': '🟢 Open now', '🔴 ปิดแล้ว': '🔴 Closed', 'เปิดใช้งาน': 'Active', 'กำลังปรับปรุง': 'Under renovation', 'ปิดชั่วคราว': 'Temporarily closed',
    'ป่า/ไม้ยืนต้น': 'Forest / trees', 'สนามหญ้า': 'Lawn', 'สวน': 'Garden', 'ดี': 'Good', 'พอใช้': 'Fair', 'อ่อนแอ': 'Weak', 'ดูในตาราง': 'View in table', 'ดูพื้นที่บนแผนที่': 'View area on map',
    'เดิน': 'Walk', 'รถยนต์/จยย.': 'Car / motorbike', 'จักรยาน': 'Bicycle', 'นำทาง': 'Directions', 'เอกสารฉบับเต็ม': 'Full document', 'เอกสารฉบับเต็ม: ยังไม่ได้เชื่อม Google Drive': 'Full document: Google Drive not linked yet',
    'กำลังระบุตำแหน่ง…': 'Locating…', 'เบราว์เซอร์นี้ไม่รองรับ Geolocation': 'This browser does not support geolocation', 'แผนที่ฐาน: ภาพดาวเทียม': 'Basemap: satellite', 'แผนที่ฐาน: OpenStreetMap': 'Basemap: OpenStreetMap',
    'สภาพอากาศไม่พร้อมใช้งาน': 'Weather unavailable', 'ท้องฟ้าแจ่มใส': 'Clear sky', 'มีเมฆบางส่วน': 'Partly cloudy', 'หมอก': 'Fog', 'ฝนปรอย': 'Drizzle', 'ฝนตก': 'Rain', 'ฝนตกหนัก': 'Heavy rain', 'ฝนฟ้าคะนอง': 'Thunderstorm', 'พายุฝนฟ้าคะนอง': 'Thunderstorm',
    'ประตูทางเข้า': 'Gate', 'คาเฟ่': 'Café', 'เครื่อง AED': 'AED', 'จุดจอดรถสวัสดิการ': 'Shuttle stop', 'จุดชาร์จรถไฟฟ้า': 'EV charging', 'จุดถ่ายเอกสาร': 'Copy shop', 'จุดนั่งพักผ่อน': 'Seating area',
    'ปฐมพยาบาล': 'First aid', 'ร้านสะดวกซื้อ': 'Convenience store', 'ร้านอาหาร/โรงอาหาร': 'Restaurant / canteen', 'สนามกีฬา/ห้องออกกำลังกาย': 'Sports field / gym', 'สำนักงาน': 'Office', 'ห้องละหมาด': 'Prayer room',
    'ศูนย์การเรียนรู้': 'Learning center', 'อาคาร/อาคารเรียน': 'Campus building', 'ที่พัก': 'Accommodation', 'อนุสาวรีย์/รูปปั้น': 'Monument', 'ตู้จำหน่ายสินค้า': 'Vending machine', 'จุดสูบบุหรี่': 'Smoking area',
    'สุขภาพ': 'Health', 'ร้านค้า': 'Shops', 'ที่พัก/โรงแรม': 'Lodging / hotel', 'ธนาคาร/ATM': 'Bank / ATM', 'ปั๊มน้ำมัน': 'Fuel station', 'ร้านซักรีด': 'Laundry', 'คาร์แคร์/ล้างรถ': 'Car wash', 'สถานที่ท่องเที่ยว': 'Attraction',
    'ไม่มีชื่อใน OSM': 'unnamed in OSM', 'โหลดสถานที่รอบวิทยาเขต': 'Load places around campus', 'กำลังโหลดจาก Overpass…': 'Loading from Overpass…', 'โหลด Overpass ไม่สำเร็จ': 'Overpass failed to load',
    'โหลดไม่สำเร็จ แตะสวิตช์อีกครั้งเพื่อลองใหม่': 'Failed to load. Tap the switch again to retry', 'ระบุตำแหน่งไม่ได้': 'Could not get location', 'ไม่ได้รับอนุญาต': 'permission denied', 'โหลดข้อมูลแผนที่ไม่สำเร็จ': 'Map data failed to load',
    // Showcase
    'คลังผลงานภูมิสารสนเทศและสิ่งแวดล้อม': 'Geoinformatics & Environment Repository', 'โครงงาน งานวิจัย แผนที่ และวิดีโอของนักศึกษาและบุคลากร ม.อ. ภูเก็ต': 'Projects, research, maps and videos by PSU Phuket students and staff',
    'กรองตามประเภทผลงาน': 'Filter by work type', 'ค้นหาชื่อผลงาน ผู้แต่ง หรือ keyword': 'Search title, author or keyword', 'ค้นหาผลงาน': 'Search works', 'เรียงลำดับ': 'Sort', 'ใหม่ → เก่า': 'Newest first', 'เก่า → ใหม่': 'Oldest first',
    'มุมมอง': 'View', 'มุมมองการ์ด': 'Card view', 'มุมมองตาราง': 'Table view', 'รายการผลงาน': 'Works', 'ไม่พบผลงานที่ตรงกับตัวกรอง': 'No works match the filter', 'ล้างตัวกรอง': 'Clear filter',
    'วิดีโอโครงงาน ': 'Project videos', 'แตะเพื่อเปิดรายละเอียดและเล่นวิดีโอ วิดีโอจาก YouTube จะโหลดเมื่อคุณอนุญาตเท่านั้น': 'Tap to open details and play. YouTube videos load only with your permission.',
    'แสดงเฉพาะผลงานที่เจ้าของยินยอมให้เผยแพร่ ไม่แสดงรหัสนักศึกษา อีเมล หรือเบอร์โทร': 'Only works the owners agreed to publish are shown. No student IDs, emails or phone numbers.',
    'ต้องการให้ลบผลงานหรือชื่อออก ติดต่อผู้ดูแลข้อมูล': 'To remove a work or a name, contact the data administrator', 'ปิดรายละเอียด': 'Close details', 'กำลังโหลด…': 'Loading…',
    'พื้นที่ที่เกี่ยวข้อง': 'Related area', 'ดูบนแผนที่บริการ': 'View on service map', 'ยังไม่มีเอกสารฉบับเต็ม': 'No full document yet', 'กดเพื่อโหลดวิดีโอ': 'Tap to load video', 'วิดีโอนี้มาจาก YouTube ซึ่งอาจตั้งคุกกี้': 'This video is from YouTube, which may set cookies',
    'ยังไม่มีไฟล์วิดีโอจริงของผลงานนี้ (ตัวอย่าง)': 'No real video file for this work yet (sample)', 'ยังไม่ได้ใส่ลิงก์ YouTube จริงของผลงานนี้ (ตัวอย่าง)': 'No real YouTube link for this work yet (sample)', 'แผนที่ย่อแสดงพื้นที่ของผลงาน': 'Mini map of the work\'s area',
    'ยังไม่มีวิดีโอ': 'No videos yet', 'หรืออนุญาต "สื่อภายนอก" ใน': 'or allow "External media" in',
    // About
    'เกี่ยวกับโครงการ PSU GeoPulse': 'About PSU GeoPulse', 'ที่มาและวัตถุประสงค์': 'Background & objectives',
    'PSU GeoPulse เป็นแพลตฟอร์มภูมิสารสนเทศบนมือถือของ ม.อ. วิทยาเขตภูเก็ต รวมชั้นข้อมูลอาคาร เส้นทาง สิ่งอำนวยความสะดวก และพื้นที่สีเขียวไว้ในที่เดียว': 'PSU GeoPulse is a mobile geoinformatics platform for PSU Phuket Campus that brings building, route, amenity and green-space layers together in one place.',
    'ค้นหาโครงสร้างพื้นฐานของวิทยาเขตได้เร็วผ่านเบราว์เซอร์บนมือถือ': 'Find campus infrastructure quickly in a mobile browser', 'นำเสนอการกักเก็บคาร์บอนของพืชพรรณผ่านแผนที่ที่เชื่อมกับสถิติ': 'Show vegetation carbon storage on a map linked to statistics',
    'เป็นเครื่องมือสนับสนุนการตัดสินใจ (Spatial Decision Support) สู่ Carbon Neutrality': 'Serve as a spatial decision-support tool towards carbon neutrality',
    'นักศึกษารายวิชา Mobile GIS & GeoSTAT ม.อ. วิทยาเขตภูเก็ต': 'Students of the Mobile GIS & GeoSTAT course, PSU Phuket Campus', 'รายชื่อผู้จัดทำและอาจารย์ที่ปรึกษา:': 'Team members and advisor:', 'รอการยืนยันก่อนเผยแพร่': 'pending confirmation before publishing',
    '(ไม่เผยแพร่อีเมลส่วนตัวตาม PDPA)': '(personal emails not published, per PDPA)', 'ตั้งค่าการแสดงผล': 'Display settings', 'ตั้งค่าเพิ่มเติม (High Contrast / ตาบอดสี) อยู่ใน': 'More settings (high contrast / colour blindness) are in',
    'แผนที่บริการ › About': 'Service Map › About', 'ขนาดตัวอักษร': 'Text size', 'ก 100%': 'A 100%', 'ก 125%': 'A 125%', 'ก 150%': 'A 150%',
    'เราพร้อมรับฟังข้อเสนอแนะ คำถาม และข้อมูลเกี่ยวกับระบบ PSU Phuket Mobile GIS & GeoSTAT ทั้งการใช้งานแผนที่ดิจิทัล การวิเคราะห์ข้อมูลสิ่งแวดล้อม และการเผยแพร่ผลงานวิจัยด้านภูมิสารสนเทศ': 'We welcome feedback, questions and information about PSU Phuket Mobile GIS & GeoSTAT, from using the digital map to environmental analysis and publishing geoinformatics research.',
    'ช่องทางการติดต่อ': 'Contact channels', 'สถานที่': 'Location', 'อีเมล': 'Email', 'โทรศัพท์': 'Phone', 'เวลาทำการ ': 'Office hours', 'วันจันทร์–วันศุกร์ 08:30–16:30 น.': 'Monday–Friday 08:30–16:30',
    'เว็บไซต์ ม.อ. ภูเก็ต': 'PSU Phuket website', '· Facebook / Instagram / YouTube ของโครงการ: ยังไม่มีบัญชีที่ยืนยันได้': '· Project Facebook / Instagram / YouTube: no verified accounts yet', 'ส่งข้อความถึงเรา': 'Send us a message',
    'กรุณากรอกข้อมูลด้านล่างเพื่อสอบถาม แจ้งปัญหา หรือส่งข้อเสนอแนะเกี่ยวกับระบบ PSU GeoPulse ช่องที่มี': 'Fill in the form to ask a question, report a problem or send feedback about PSU GeoPulse. Fields marked', 'ต้องกรอก': 'are required',
    'ชื่อ - นามสกุล': 'Full name', 'กรุณากรอกชื่อ-นามสกุล': 'Please enter your full name', 'กรุณากรอกอีเมลให้ถูกรูปแบบ เช่น name@example.com': 'Please enter a valid email, e.g. name@example.com', 'ประเภทคำขอ': 'Request type',
    'เลือกประเภทคำขอ': 'Choose a request type', 'สอบถามการใช้งานระบบ': 'Question about using the system', 'แจ้งปัญหาแผนที่': 'Report a map problem', 'เสนอข้อมูลพื้นที่': 'Suggest area data', 'ขอข้อมูลคาร์บอนและสิ่งแวดล้อม': 'Request carbon & environment data',
    'เผยแพร่ผลงานวิจัย': 'Publish research', 'กรุณาเลือกประเภทคำขอ': 'Please choose a request type', 'หัวข้อ': 'Subject', 'กรุณากรอกหัวข้อ (อย่างน้อย 3 ตัวอักษร)': 'Please enter a subject (at least 3 characters)', 'รายละเอียดข้อความ': 'Message',
    'กรุณากรอกรายละเอียดอย่างน้อย 10 ตัวอักษร': 'Please enter at least 10 characters', 'ยินยอมให้ใช้ชื่อและอีเมลเพื่อตอบกลับคำขอนี้เท่านั้น ตาม': 'I agree that my name and email are used only to reply to this request, under the', 'ต้องยินยอมก่อนส่งข้อความ': 'Consent is required before sending',
    'กรุณาตรวจสอบช่องที่มีเครื่องหมายสีแดง': 'Please check the fields marked in red', 'ข้อมูลครบถ้วน': 'All fields are valid', '(ต้นแบบ: ยังไม่ได้ส่งจริง เพราะยังไม่มีระบบรับข้อความ)': '(prototype: not actually sent, no message backend yet)',
    'เงื่อนไขการใช้งานและข้อจำกัดความรับผิดชอบด้านข้อมูล': 'Terms of use & data disclaimer', 'ข้อมูลแผนที่จาก OpenStreetMap ใช้ตามสัญญาอนุญาต ODbL ต้องแสดงเครดิต © OpenStreetMap contributors เมื่อนำไปใช้ต่อ': 'OpenStreetMap data is used under the ODbL; credit © OpenStreetMap contributors when reusing it.',
    'จุดบริการ ต้นไม้ โซน และผลงานในต้นแบบนี้เป็นข้อมูลสาธิต ห้ามนำไปอ้างอิงเป็นข้อมูลจริง': 'Services, trees, zones and works in this prototype are demo data and must not be cited as real data.',
    'ค่าคาร์บอนเป็นค่าประมาณจากสมการ allometric ไม่ใช่ผลการตรวจวัดหรือคาร์บอนเครดิตที่รับรอง': 'Carbon values are allometric estimates, not measurements or certified carbon credits.', 'ห้ามนำข้อมูลภาคสนามที่มีข้อจำกัดการเข้าถึงไปเผยแพร่ต่อโดยไม่ได้รับอนุญาต': 'Restricted field data must not be republished without permission.',
    // หน่วยงาน (จากข้อมูล ไม่มีฟิลด์ภาษาอังกฤษ) + footer
    'คณะสิ่งแวดล้อม': 'Faculty of Environmental Management', 'งานกิจการนักศึกษา': 'Student Affairs', 'งานกีฬา': 'Sports Unit', 'งานทะเบียนฯ': 'Registrar', 'งานยานพาหนะ': 'Transport Unit',
    'งานรักษาความปลอดภัย': 'Security Unit', 'งานหอพัก': 'Dormitory Office', 'ผู้ประกอบการภายนอก': 'External vendor', 'สหกรณ์ฯ': 'Cooperative store', 'สำนักงานวิทยาเขต': 'Campus Office',
    'ส่วนอาคารสถานที่': 'Facilities Division', 'หน่วยพยาบาล': 'Health Unit', 'มหาวิทยาลัยสงขลานครินทร์ วิทยาเขตภูเก็ต': 'Prince of Songkla University, Phuket Campus',
    'ข้อมูลแผนที่ © OpenStreetMap contributors (ODbL)': 'Map data © OpenStreetMap contributors (ODbL)', 'ข้อมูลจุดบริการ ต้นไม้ และผลงานเป็นข้อมูลสาธิต': 'service, tree and showcase data are demo data',
    'วิธีคำนวณ': 'Method', 'มวลชีวภาพเหนือดินตามสมการ Chave et al. (2014) AGB = 0.0673 × (ρ·D²·H)^0.976 รวมรากด้วยสัดส่วน 0.24 คาร์บอน = มวลชีวภาพ × 0.47 (IPCC) และ CO₂e = C × 44/12':
      'above-ground biomass by Chave et al. (2014) AGB = 0.0673 × (ρ·D²·H)^0.976, roots added at 0.24, carbon = biomass × 0.47 (IPCC), CO₂e = C × 44/12',
    'ค่า wood density (ρ) เป็นค่าโดยประมาณ': 'wood density (ρ) is approximate', 'ต้นไม้และโซนทั้งหมดเป็นข้อมูลสมมติเพื่อสาธิตระบบ': 'all trees and zones are demo data',
    'จุดบริการ อาคาร และทางเดินจากการสำรวจของทีม (KML)': 'services, buildings and walkways surveyed by the team (KML)', 'ต้นไม้ โซน และผลงานเป็นข้อมูลสาธิต': 'trees, zones and works are demo data',
    'ขอบเขตวิทยาเขต:': 'Campus boundary:', 'ต้นไม้ โซนพื้นที่สีเขียว ชนิดพันธุ์ และผลงานวิจัย:': 'Trees, green zones, species and research:', 'สำรวจภาคสนาม (KML)': 'Field survey (KML)',
    'ข้อมูลสำรวจของทีมจาก Google Earth (KML)': 'team survey data from Google Earth (KML)', 'นำเข้าด้วย tools/import_kml.py': 'imported with tools/import_kml.py', 'ยังไม่มีข้อมูลทางลาด': 'No ramp data yet', 'ไม่ระบุ': 'Not specified',
    'สำรวจภาคสนาม': 'Field survey',
    '3D เขื่อนบางวาด': '3D Bang Wat Dam', 'Showcase: 3D Bathymetric Explorer (เขื่อนบางวาด)': 'Showcase: 3D Bathymetric Explorer (Bang Wat Dam)',
    // ===== Showcase: 3D Bathymetric Explorer =====
    'ข้ามไปยังพื้นที่แสดงผล': 'Skip to viewer', 'ข้อมูลและการตั้งค่า': 'Data & settings', 'นำเข้า GeoTIFF': 'Import GeoTIFF', 'เลือกไฟล์': 'Choose file', 'เลือกไฟล์ GeoTIFF': 'Choose a GeoTIFF file',
    'ไฟล์ตัวอย่าง': 'Sample file', 'โหลดไฟล์ตัวอย่าง': 'Load sample', 'โหลดไฟล์ตัวอย่าง (RBF Thin Plate)': 'Load sample (RBF Thin Plate)',
    'ขนาดไฟล์สูงสุด 50 MB · ราสเตอร์ใหญ่กว่า 1 ล้านพิกเซล จะลดความละเอียดเฉพาะพื้นผิว 3D (ค่าต้นฉบับและสถิติใช้ทุกพิกเซล)': 'Max file size 50 MB · rasters over 1 million pixels are downsampled for the 3D surface only (original values and statistics use every pixel)',
    'ไฟล์': 'File', 'ขนาดไฟล์': 'File size', 'แปลงได้ (proj4)': 'Available (proj4)', 'แปลงไม่ได้': 'Not available', 'ข้อมูลที่ใช้': 'Data used', 'ค่าต้นฉบับ (ไม่แปลงค่า)': 'Original values (unchanged)',
    'คำนวณจากค่าต้นฉบับ (Float64) ไม่รวม NoData · ไม่ระบุหน่วยเพราะไฟล์ไม่ได้บอกหน่วย/ความหมายของค่า': 'Computed from original Float64 values, excluding NoData · no unit shown because the file does not state the unit or meaning of the values',
    'ชุดสี': 'Ramp', 'กลับลำดับสี': 'Reverse ramp', 'แสดงใต้ระดับศูนย์ (กลับทิศแกน Z)': 'Show below zero (flip Z axis)', 'ตามค่า (Color Ramp)': 'By value (color ramp)', 'สีเดียว (Solid)': 'Single color (solid)',
    'การกลับทิศแกน Z และ exaggeration เป็นการแสดงผลเท่านั้น ค่าต้นฉบับไม่เปลี่ยน · ยังไม่ยืนยันว่าค่าคือความลึกหรือระดับความสูง': 'Flipping the Z axis and exaggeration only affect the display; original values do not change · it is not confirmed whether values are depth or elevation',
    'พื้นที่แสดงผลราสเตอร์': 'Raster viewer', 'สลับมุมมอง': 'Switch view', 'รีเซ็ตมุมกล้อง / มุมมอง': 'Reset camera / view',
    'พื้นผิว 3 มิติจากค่าราสเตอร์ หมุนด้วยการลาก ซูมด้วยล้อเมาส์ เลื่อนด้วยคลิกขวาหรือลูกศรคีย์บอร์ด': '3D surface from raster values. Drag to rotate, scroll to zoom, right-click or arrow keys to pan',
    'แผนที่ราสเตอร์ 2 มิติ ใช้ลูกศรเลื่อน และปุ่ม + − ซูม': '2D raster map. Arrow keys to pan, + − to zoom', 'ค่าพิกเซล': 'Pixel value', 'ไม่ระบุหน่วย': 'unit not specified', 'NoData (โปร่งใส)': 'NoData (transparent)',
    'ลากไฟล์ GeoTIFF มาวางที่นี่': 'Drop a GeoTIFF file here', 'หรือกด "เลือกไฟล์" / "โหลดไฟล์ตัวอย่าง" ทางซ้าย · ไฟล์ถูกอ่านในเบราว์เซอร์ของคุณ ไม่มีการอัปโหลด': 'or use "Choose file" / "Load sample" on the left · the file is read in your browser and never uploaded',
    'กำลังอ่านไฟล์…': 'Reading file…', 'กำลังอ่านค่าราสเตอร์': 'Reading raster values', 'กำลังสร้างแผนที่และพื้นผิว': 'Building map and surface', 'อ่านไฟล์ไม่สำเร็จ': 'Could not read the file', 'ลองใหม่': 'Try again',
    'ตรวจค่าพิกเซลและข้อมูลราสเตอร์': 'Pixel inspector and raster information', 'คลิกบนแผนที่หรือพื้นผิว': 'Click on the map or surface', 'นอกขอบเขตราสเตอร์': 'Outside the raster',
    'ฮิสโตแกรมค่าพิกเซลที่ไม่ใช่ NoData': 'Histogram of non-NoData pixel values', 'ค่าพิกเซล (ไม่ระบุหน่วย)': 'Pixel value (unit not specified)', 'จำนวนพิกเซล': 'Pixel count', 'ช่วงกลาง': 'Bin centre', 'พิกเซล': 'pixels',
    'เบราว์เซอร์นี้ใช้ WebGL ไม่ได้ — ใช้มุมมอง 2D แทน': 'This browser cannot use WebGL — use the 2D view instead', 'โหลด Chart.js ไม่สำเร็จ': 'Chart.js failed to load', 'โหลดไลบรารี geotiff.js ไม่สำเร็จ': 'geotiff.js failed to load',
    'เบราว์เซอร์อ่านไฟล์ไม่ได้': 'The browser could not read the file', 'โหลดไฟล์ตัวอย่างไม่ได้ — ต้องเปิดหน้านี้ผ่าน local server': 'Could not load the sample — open this page through a local server',
    'ไฟล์ไม่มีข้อมูลพิกัด (ModelTiepoint / ModelPixelScale)': 'The file has no georeferencing (ModelTiepoint / ModelPixelScale)',
    'ต้นแบบ 3D Bathymetric Explorer (Three.js r160, geotiff.js 2.1.3, proj4 2.11.0, Chart.js 4.4.1': 'prototype 3D Bathymetric Explorer (Three.js r160, geotiff.js 2.1.3, proj4 2.11.0, Chart.js 4.4.1', 'ไลบรารีในเครื่อง)': 'local libraries)',
    'อ่านค่าจากไฟล์ต้นฉบับโดยตรง': 'values read directly from the original file', 'อ่านค่าจากไฟล์ต้นฉบับโดยตรง ·': 'values read directly from the original file ·',
    'ออฟไลน์: ใช้แผนที่ฐานจากข้อมูล OSM ในเครื่อง': 'Offline: using the local OSM basemap', 'ออฟไลน์: ไม่มีข้อมูลสภาพอากาศ': 'Offline: no weather data',
    'สภาพอากาศเป็นข้อมูลสด ต้องเชื่อมต่ออินเทอร์เน็ต (ส่วนอื่นของแผนที่ใช้งาน offline ได้)': 'Weather is live data and needs the internet (the rest of the map works offline)',
    'ภาพดาวเทียมต้องเชื่อมต่ออินเทอร์เน็ต · แสดงแผนที่ฐานในเครื่องแทน': 'Satellite imagery needs the internet · showing the local basemap instead', 'กำลังโหลดสถานที่รอบวิทยาเขต…': 'Loading places around campus…',
    'OSM Overpass (สด)': 'OSM Overpass (live)',
    'เกี่ยวกับและติดต่อ': 'About & Contact', 'เครดิตและการอ้างอิง': 'Credits & Attributions', 'เปิดเมนู': 'Open menu', 'ปิดเมนู': 'Close menu', 'เมนูหลัก (มือถือ/แท็บเล็ต)': 'Main menu (mobile/tablet)',
    'เมนู': 'Menu', 'ติดต่อ': 'Contact', 'ข้อมูลและเครดิต': 'Data & credits', 'แผนที่ฐาน ขอบเขต: © OpenStreetMap contributors (ODbL)': 'Basemap, boundary: © OpenStreetMap contributors (ODbL)',
    'จุดบริการ อาคาร ทางเดิน: สำรวจภาคสนามโดยทีม (KML)': 'Services, buildings, walkways: team field survey (KML)', 'ต้นไม้และผลงาน: ข้อมูลสาธิต': 'Trees and works: demo data', 'ดูเครดิตและการอ้างอิงทั้งหมด': 'All credits & attributions',
    '© 2569 PSU GeoPulse · ต้นแบบเพื่อการศึกษา': '© 2026 PSU GeoPulse · educational prototype', 'แผนที่บริการ สถิติคาร์บอน และคลังผลงานภูมิสารสนเทศของ ม.อ. วิทยาเขตภูเก็ต · ต้นแบบเพื่อการศึกษา': 'Service map, carbon statistics and geoinformatics showcase for PSU Phuket Campus · educational prototype',
    'แบบฟอร์มติดต่อเรา': 'Contact form', 'เว็บไซต์ ม.อ. ภูเก็ต': 'PSU Phuket website', '(เปิดแท็บใหม่)': '(opens in new tab)', 'มหาวิทยาลัยสงขลานครินทร์ วิทยาเขตภูเก็ต': 'Prince of Songkla University, Phuket Campus',
    '80 หมู่ 1 ถ.วิชิตสงคราม อ.กะทู้ จ.ภูเก็ต 83120': '80 Moo 1, Vichitsongkram Rd., Kathu, Phuket 83120', 'เกี่ยวกับโครงการและติดต่อเรา': 'About the project & contact',
    'เครดิตและการอ้างอิง (Credits & Attributions)': 'Credits & Attributions', 'ผู้จัดทำ': 'Team', 'แหล่งข้อมูล': 'Data sources', 'วิธีการและเอกสารอ้างอิง': 'Methods & references', 'ซอฟต์แวร์และไลบรารี': 'Software & libraries', 'ฟอนต์และไอคอน': 'Fonts & icons',
    'ทีมพัฒนา': 'Development team', 'การใช้ AI ช่วยพัฒนา': 'AI assistance', 'ข้อมูล': 'Data', 'แหล่งที่มา': 'Source', 'สัญญาอนุญาต / เงื่อนไข': 'License / terms', 'ใช้ที่': 'Used in', 'ไลบรารี': 'Library', 'เวอร์ชัน': 'Version', 'สัญญาอนุญาต': 'License', 'ใช้ทำ': 'Used for',
    'ไปยังหัวข้อ': 'Jump to section',
    // ===== Showcase: เมนู Charts (charts.js) =====
    'กราฟผลการวิเคราะห์': 'Analysis charts', 'เปรียบเทียบโมเดลประมาณค่าความลึก': 'Depth interpolation model comparison', 'เขื่อนบางวาด 2563': 'Bang Wat Dam 2020 (B.E. 2563)',
    'จุดสำรวจความลึกจริงเทียบกับค่าที่ 4 โมเดลทำนาย (5-fold cross-validation)': 'Measured survey depths compared with predictions from 4 models (5-fold cross-validation)',
    'หน่วยความลึกเป็นเมตรตามไฟล์ต้นฉบับ (depth_m)': 'Depth unit is metres, as stated in the source file (depth_m)',
    'กำลังโหลดข้อมูลกราฟ…': 'Loading chart data…', 'โหลดข้อมูลกราฟไม่สำเร็จ': 'Could not load chart data', 'โหลด Chart.js ไม่สำเร็จ': 'Could not load Chart.js',
    'จุดสำรวจ': 'Survey points', 'ช่วงความลึกที่วัดได้': 'Measured depth range', 'โมเดลแม่นที่สุด (RMSE ต่ำสุด)': 'Most accurate model (lowest RMSE)', 'RMSE ของโมเดลนี้': 'RMSE of this model',
    'R² ของโมเดลนี้': 'R² of this model', 'ปริมาตรน้ำ (ล้าน m³)': 'Water volume (million m³)',
    'ความคลาดเคลื่อนของแต่ละโมเดล': 'Error by model', 'RMSE และ MAE ยิ่งต่ำยิ่งแม่น': 'Lower RMSE and MAE means more accurate',
    'กราฟแท่ง RMSE และ MAE ของ 4 โมเดล (ตัวเลขอยู่ในตารางสรุปด้านล่าง)': 'Bar chart of RMSE and MAE for 4 models (values in the summary table below)',
    'ค่า R² (สัดส่วนที่โมเดลอธิบายได้)': 'R² (share of variation explained)', 'เข้าใกล้ 1 = ทำนายได้ตรงกับค่าจริงมาก': 'Closer to 1 = predictions match measurements closely',
    'กราฟแท่งแนวนอนค่า R² ของ 4 โมเดล': 'Horizontal bar chart of R² for 4 models',
    'ผล Cross-validation ราย fold': 'Cross-validation by fold', 'ค่าที่แสดง': 'Metric',
    'เส้นที่ราบและต่ำคงที่ทุก fold = โมเดลเสถียร ไม่ขึ้นกับว่าแบ่งข้อมูลทดสอบอย่างไร': 'A flat, low line across folds = a stable model that does not depend on how the test data was split',
    'กราฟเส้นค่าความคลาดเคลื่อน 5 fold ของ 4 โมเดล': 'Line chart of error across 5 folds for 4 models',
    'ปริมาตรน้ำที่คำนวณได้': 'Computed water volume', 'ปริมาตรจากพื้นผิวของแต่ละโมเดล (ล้านลูกบาศก์เมตร)': 'Volume from each model surface (million cubic metres)',
    'กราฟแท่งปริมาตรน้ำจาก 4 โมเดล': 'Bar chart of water volume from 4 models', 'ปริมาตร': 'Volume', 'ล้านลูกบาศก์เมตร': 'Million m³',
    "Moran's I ของ residual": "Moran's I of residuals", 'ใกล้ 0 = ความคลาดเคลื่อนกระจายแบบสุ่ม ไม่จับกลุ่มเป็นบริเวณ': 'Near 0 = errors are spatially random, not clustered',
    'ค่า p อยู่ในตารางและ tooltip': 'p-values are in the table and tooltip', "กราฟแท่ง Moran's I ของ residual 4 โมเดล": "Bar chart of residual Moran's I for 4 models",
    'โมเดลที่แสดงในกราฟรายจุด': 'Model for point charts',
    'ความลึกจริงเทียบค่าทำนาย': 'Measured vs predicted depth', 'จุดยิ่งชิดเส้นประ 1:1 ยิ่งทำนายแม่น': 'Points closer to the dashed 1:1 line = more accurate',
    'กราฟกระจายความลึกที่วัดจริงเทียบค่าที่ทำนาย ของโมเดลที่เลือก': 'Scatter plot of measured vs predicted depth for the selected model',
    'เส้น 1:1 (ทำนายตรงพอดี)': '1:1 line (perfect prediction)', 'วัดจริง': 'Measured', 'ทำนาย': 'Predicted',
    'ความลึกที่วัดจริง (m)': 'Measured depth (m)', 'ความลึกที่ทำนาย (m)': 'Predicted depth (m)', 'ความคลาดเคลื่อน (เมตร)': 'Error (m)',
    'การกระจายของ residual': 'Residual distribution', 'ฮิสโตแกรม residual ของโมเดลที่เลือก': 'Histogram of residuals for the selected model',
    'residual ช่วงกลาง': 'Residual bin centre', 'จุด': 'points', 'จำนวนจุด': 'Number of points', 'Residual = วัดจริง − ทำนาย (m)': 'Residual = measured − predicted (m)',
    'นอกช่วง ±4 m': 'Outside ±4 m', 'ต่ำกว่า': 'below', 'สูงกว่า': 'above',
    'แผนที่ residual รายจุด': 'Residual map by point', 'ตำแหน่งจุดสำรวจ (UTM) ·': 'Survey point locations (UTM) ·', 'ตำแหน่งจุดสำรวจ (UTM)': 'Survey point locations (UTM)',
    'น้ำเงิน = ทำนายลึกเกินจริง ·': 'Blue = predicted deeper than measured ·', 'น้ำเงิน = ทำนายลึกเกินจริง': 'Blue = predicted deeper than measured',
    'เทา = ใกล้เคียง ·': 'Grey = close ·', 'เทา = ใกล้เคียง': 'Grey = close',
    'ส้ม = ทำนายตื้นกว่าจริง (สีเข้มสุดที่ ±3 m)': 'Orange = predicted shallower than measured (darkest at ±3 m)',
    'แผนที่จุดสำรวจ ระบายสีตาม residual ของโมเดลที่เลือก': 'Map of survey points coloured by residual for the selected model',
    'ตารางสรุปผลทุกโมเดล': 'Summary table for all models', 'จาก bangwat_2563_model_summary.csv': 'From bangwat_2563_model_summary.csv',
    'แถวที่ไฮไลต์ = RMSE ต่ำสุด': 'Highlighted row = lowest RMSE', 'หน่วย RMSE/MAE/Bias = เมตร, ปริมาตร = m³': 'Units: RMSE/MAE/Bias = metres, volume = m³',
    'โมเดล': 'Model', 'ปริมาตร (m³)': 'Volume (m³)',
    // Privacy
    'ฉบับที่ 1 · ปรับปรุงล่าสุด 6 พฤศจิกายน 2569 · ต้นแบบเพื่อการศึกษา ก่อนใช้งานจริงต้องให้เจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล (DPO) ของมหาวิทยาลัยตรวจสอบ': 'Version 1 · last updated 6 November 2026 · educational prototype; the university Data Protection Officer (DPO) must review it before real use',
    'เราเก็บข้อมูลอะไร': 'What we collect', 'ตำแหน่งของคุณ': 'Your location', 'ใช้เฉพาะตอนกดปุ่ม "ตำแหน่งของฉัน" เพื่อหาจุดบริการใกล้สุด คำนวณในเครื่องของคุณ ไม่ส่งออกและไม่บันทึก': 'Used only when you tap "Locate me" to find the nearest service. Calculated on your device, never sent or stored.',
    'ค่าการตั้งค่า': 'Your settings', 'เช่น ขนาดตัวอักษร โหมดสี และลดการเคลื่อนไหว เก็บในเครื่องของคุณ (localStorage) เมื่อคุณอนุญาตหมวด "การตั้งค่า" เท่านั้น': 'such as text size, colour mode and reduced motion, stored on your device (localStorage) only when you allow "Preferences"',
    'การเลือกเรื่องคุกกี้': 'Your cookie choice', ') เก็บเสมอเพื่อไม่ต้องถามซ้ำ ไม่มีข้อมูลระบุตัวตน': ') is always stored so we don\'t ask again. No personal data.', 'เราไม่ใช้ระบบติดตามผู้ใช้ เช่น Google Analytics หรือ Facebook Pixel และไม่ต้องสมัครสมาชิก': 'We use no tracking such as Google Analytics or Facebook Pixel, and no sign-up is needed.',
    'ข้อมูลบุคคลในเนื้อหาเว็บ': 'Personal data in site content', 'หน้า Showcase แสดงเฉพาะผลงานที่เจ้าของยินยอมให้เผยแพร่ แสดงชื่อผู้แต่งและปี ไม่แสดงรหัสนักศึกษา อีเมล หรือเบอร์โทร': 'Showcase shows only works the owners agreed to publish, with author name and year. No student IDs, emails or phone numbers.',
    'รูปภาพสถานที่ต้องไม่เห็นใบหน้าคนหรือป้ายทะเบียนรถชัดเจน และลบข้อมูลพิกัดในไฟล์ภาพ (EXIF GPS) ก่อนเผยแพร่': 'Place photos must not clearly show faces or licence plates, and EXIF GPS data is removed before publishing.',
    'ชื่อผู้บันทึกข้อมูลภาคสนามใช้ภายในทีมเท่านั้น ไม่แสดงบนเว็บ': 'Field recorders\' names are internal only and never shown on the site.', 'บริการภายนอกที่เห็นที่อยู่ IP ของคุณ': 'External services that see your IP address',
    'เมื่อหน้าเว็บโหลดข้อมูลจากบริการเหล่านี้ ผู้ให้บริการจะเห็นที่อยู่ IP ของคุณตามปกติของอินเทอร์เน็ต: OpenStreetMap (แผนที่ฐาน), Esri (ภาพดาวเทียม), Open-Meteo (สภาพอากาศ), Overpass API (สถานที่รอบวิทยาเขต) และ YouTube / Google Drive (เฉพาะเมื่อคุณกดโหลดวิดีโอ หรืออนุญาตหมวด "สื่อภายนอก") วิดีโอ YouTube ใช้โดเมน youtube-nocookie.com':
      'When the site loads data from these services, the providers see your IP address as normal on the internet: OpenStreetMap (basemap), Esri (satellite imagery), Open-Meteo (weather), Overpass API (places around campus) and YouTube / Google Drive (only when you load a video or allow "External media"). YouTube videos use youtube-nocookie.com.',
    'เก็บนานแค่ไหน': 'How long we keep it', 'ค่าที่เก็บในเครื่องอยู่จนกว่าคุณจะลบหรือถอนความยินยอม ระบบจะถามความยินยอมใหม่เมื่อครบ 12 เดือนหรือเมื่อนโยบายเปลี่ยนเวอร์ชัน': 'Stored values stay until you delete them or withdraw consent. We ask again after 12 months or when the policy version changes.',
    'สิทธิ์ของคุณ': 'Your rights', 'ตาม พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 คุณขอดู ขอแก้ไข ขอลบ และถอนความยินยอมได้ ถ้าชื่อหรือรูปของคุณปรากฏบนเว็บและต้องการให้ลบ ติดต่อผู้ดูแลข้อมูลได้ที่': 'Under Thailand\'s PDPA (2019) you may access, correct, delete and withdraw consent. If your name or photo appears on the site and you want it removed, contact the data administrator at'
  };
  // ข้อความที่มีตัวเลข/ค่าแปรผัน
  const PATTERNS = [
    [/^ยังไม่มีข้อมูลทางลาด · ทางเดินรวม ([\d,.]+) ม\.$/, 'No ramp data yet · walkways total $1 m'],
    [/^กำลังอ่านไฟล์ (.+)$/, 'Reading file $1'], [/^"(.+)" ไม่ใช่ไฟล์ \.tif \/ \.tiff$/, '"$1" is not a .tif / .tiff file'], [/^ไฟล์ใหญ่เกิน(?:กำหนด)? (\d+) MB$/, 'File is larger than $1 MB'],
    [/^โหลดไฟล์ตัวอย่างไม่ได้ \(HTTP (\d+)\)$/, 'Could not load the sample (HTTP $1)'], [/^ไม่ใช่ GeoTIFF ที่อ่านได้: (.*)$/, 'Not a readable GeoTIFF: $1'], [/^ช่วงกลาง (.+)$/, 'Bin centre $1'],

    [/^แสดง ([\d,]+)–([\d,]+) จาก ([\d,]+) รายการ$/, 'Showing $1–$2 of $3'], [/^แสดง ([\d,]+) จาก ([\d,]+) ผลงาน$/, 'Showing $1 of $2 works'], [/^\(กรองจาก ([\d,]+)\)$/, '(filtered from $1)'],
    [/^([\d,]+)\/([\d,]+) ฟีเจอร์$/, '$1/$2 features'], [/^([\d,]+) ฟีเจอร์$/, '$1 features'], [/^([\d,]+) ต้น$/, '$1 trees'], [/^ติดตามทั้งหมด ([\d,]+) ต้น$/, '$1 trees monitored'],
    [/^คาร์บอนกักเก็บ ([\d.,]+) tCO₂e$/, 'Carbon stored $1 tCO₂e'], [/^พื้นที่สีเขียว ([\d.,]+)%$/, 'Green space $1%'], [/^ความชื้น ([\d.,]+)%$/, 'Humidity $1%'], [/^ความชื้นสัมพัทธ์ ([\d.,]+)%$/, 'Relative humidity $1%'],
    [/^ลม (\w+ )?([\d.,]+) กม\.\/ชม\.$/, 'Wind $1$2 km/h'], [/^ลมจากทิศ(.+?) ([\d.,]+) กม\.\/ชม\.$/, m => `Wind from ${(m[1].match(/\((\w+)\)/) || [, m[1]])[1]} ${m[2]} km/h`], [/^อุณหภูมิ ([\d.,]+)°C$/, 'Temperature $1°C'],
    [/^อัปเดต (\d\d:\d\d) น\.$/, 'Updated $1'], [/^ข้อมูลจาก Open-Meteo\.com$/, 'Data from Open-Meteo.com'], [/^([\d.,]+) ตร\.กม\.$/, '$1 km²'], [/^([\d.,]+) ตร\.ม\.$/, '$1 m²'], [/^([\d.,]+) ม\.$/, '$1 m'],
    [/^เส้นรอบรูป ([\d.,]+) ม\.$/, 'Perimeter $1 m'], [/^([\d.,]+) tC จาก ([\d,]+) ต้น$/, '$1 tC from $2 trees'], [/^([\d.,]+) จาก ([\d.,]+) ตร\.ม\.$/, '$1 of $2 m²'], [/^([\d.,]+) จาก ([\d.,]+) ม\.$/, '$1 of $2 m'],
    [/^ความหนาแน่นคาร์บอน ([\d.,–]+) tC\/ha$/, 'Carbon density $1 tC/ha'], [/^([\d.,]+) ชั้น$/, '$1 floors'], [/^([\d.,]+) กก\.$/, '$1 kg'], [/^([\d.,]+) นาที$/, '$1 min'], [/^([\d.,]+) จุด$/, '$1 points'],
    [/^([\d.,]+) ซม\.$/, '$1 cm'], [/^(.+): Activate to (.+)$/, null], [/^ทุกจุด: (.+)$/, null], [/^ไม่พบ “(.+)” ลองคำอื่น หรือเลือกเงื่อนไข "ทั้งหมด"$/, 'No results for “$1”. Try another word or choose "All".'],
    [/^ผลงาน · (.+)$/, null], [/^อาคาร · (.*)$/, null], [/^โซนพื้นที่สีเขียว · (.+)$/, null], [/^ปี (\d{4})$/, 'Year $1'],
    [/^(.+) \(([\d.,]+) ม\.\)$/, m => `${tr(m[1]) ?? m[1]} (${m[2]} m)`] // ชื่อ + ระยะ เช่น อาคารที่ใกล้ที่สุด
  ];
  const DATA = {}; // ชื่อจากข้อมูล ไทย → อังกฤษ

  function tr(s) {
    // รวมช่องว่าง/ขึ้นบรรทัดให้เป็นช่องว่างเดียวก่อนเทียบ (ข้อความยาวใน HTML มักขึ้นบรรทัดกลางประโยค)
    const t = s.replace(/\s+/g, ' ').trim(); if (!t || !/[\u0e00-\u0e7f]/.test(t)) return null;
    let out = EN[t] ?? DATA[t];
    if (out == null) {
      for (const [re, rep] of PATTERNS) {
        const m = t.match(re); if (!m) continue;
        if (typeof rep === 'function') { out = rep(m); break; }
        if (rep) { out = t.replace(re, rep); break; }
        // แปลส่วนที่จับได้ทีละส่วน
        if (/Activate/.test(re.source)) out = `${tr(m[1]) || m[1]}: Activate to ${m[2]}`;
        else if (/^\^ทุกจุด/.test(re.source)) out = `All: ${tr(m[1]) || m[1]}`;
        else if (/^\^ผลงาน/.test(re.source)) out = `Work · ${m[1]}`;
        else if (/^\^อาคาร/.test(re.source)) out = `Building · ${m[1]}`;
        else out = `Green zone · ${m[1]}`;
        break;
      }
    }
    // ข้อความผสม: แยกด้วย " · " หรือ ": " แล้วแปลทีละส่วน
    if (out == null && /( · |: )/.test(t)) {
      const parts = t.split(/( · |: )/);
      const done = parts.map(p => (p === ' · ' || p === ': ') ? p : (tr(p) ?? p));
      if (done.some((p, i) => p !== parts[i])) out = done.join('');
    }
    if (out == null) return null;
    return s.match(/^\s*/)[0] + out + s.match(/\s*$/)[0]; // คงช่องว่างหน้า/หลังเดิม
  }

  const ATTRS = ['aria-label', 'placeholder', 'title', 'alt', 'data-tip'];
  /* ---------- แปลในหน้าเดิม (ไม่โหลดหน้าใหม่) ----------
   * เก็บข้อความไทยต้นฉบับของแต่ละ node/attribute ไว้ เพื่อสลับกลับเป็นไทยได้ทันที
   * → ข้อมูลที่ผู้ใช้โหลดไว้ (เช่น GeoTIFF ในหน้า Showcase) ไม่หายตอนเปลี่ยนภาษา */
  const ORIG_TEXT = new Map();   // Text node → ข้อความไทยเดิม
  const ORIG_ATTR = new Map();   // Element → { attr: ค่าไทยเดิม }
  function setText(n) {
    const v = tr(n.nodeValue);
    if (v == null || v === n.nodeValue) return;
    ORIG_TEXT.set(n, n.nodeValue); n.nodeValue = v;
  }
  function setAttr(el, a) {
    const cur = el.getAttribute(a), v = tr(cur || '');
    if (v == null || v === cur) return;
    const o = ORIG_ATTR.get(el) || {}; o[a] = cur; ORIG_ATTR.set(el, o); el.setAttribute(a, v);
  }
  const skip = n => n.parentNode && /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.tagName);
  function translateNode(root) {
    if (root.nodeType === 3) { if (!skip(root)) setText(root); return; }
    if (root.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA)$/.test(root.tagName)) return;
    ATTRS.forEach(a => { if (root.hasAttribute(a)) setAttr(root, a); });
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; while ((n = w.nextNode())) {
      if (n.nodeType === 3) { if (!skip(n)) setText(n); }
      else ATTRS.forEach(a => { if (n.hasAttribute(a)) setAttr(n, a); });
    }
  }
  function restoreThai() {
    ORIG_TEXT.forEach((orig, n) => { if (n.isConnected) n.nodeValue = orig; });
    ORIG_ATTR.forEach((o, el) => { if (el.isConnected) Object.entries(o).forEach(([a, v]) => el.setAttribute(a, v)); });
    ORIG_TEXT.clear(); ORIG_ATTR.clear();
  }
  // แปลข้อความที่ JS สร้าง/แก้ทีหลัง (ทำงานเฉพาะตอนเป็นภาษาอังกฤษ)
  let applying = false;
  const observer = new MutationObserver(ms => {
    if (lang !== 'en' || applying) return;
    applying = true;
    ms.forEach(m => {
      if (m.type === 'characterData') { if (!skip(m.target)) setText(m.target); }
      else if (m.type === 'attributes') setAttr(m.target, m.attributeName);
      else m.addedNodes.forEach(translateNode);
    });
    applying = false;
  });
  let dataLoaded = false;
  function loadDataNames() {
    if (dataLoaded) return; dataLoaded = true;
    // ชื่อจากข้อมูล (มีฟิลด์ภาษาอังกฤษอยู่แล้ว) — หน้าที่ไม่มีข้อมูลเหล่านี้จะข้ามไปเงียบ ๆ
    GP.loadData(['pois', 'buildings', 'species', 'showcase']).then(d => {
      d.pois.features.forEach(({ properties: p }) => { if (p.name_en) DATA[p.name_th] = p.name_en; });
      d.buildings.features.forEach(({ properties: p }) => { if (p.name_th && p.name_en) DATA[p.name_th] = p.name_en; });
      d.species.species.forEach(s => { if (s.common_name) DATA[s.thai_name] = s.common_name; });
      d.showcase.items.forEach(i => { if (i.title_en) DATA[i.title_th] = i.title_en; });
      if (lang === 'en') { applying = true; translateNode(document.body); applying = false; }
    }).catch(() => {});
  }
  let thaiTitle = document.title;
  function apply(next, initial = false) {
    lang = next;
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
    applying = true;
    if (lang === 'en') { thaiTitle = document.title; document.title = tr(document.title) || document.title; translateNode(document.body); loadDataNames(); }
    else if (!initial) { restoreThai(); document.title = thaiTitle; }
    applying = false;
    if (!initial) document.dispatchEvent(new CustomEvent('gp:lang', { detail: lang }));   // ให้ส่วนที่วาดเป็นภาพ (เช่นกราฟ) วาดใหม่
  }

  /* ---------- ปุ่ม TH / EN ---------- */
  function toggleHTML() {
    return `<div class="gp-lang" role="group" aria-label="เปลี่ยนภาษา / Language"><button type="button" data-lang="th" aria-pressed="${lang === 'th'}">TH</button><button type="button" data-lang="en" aria-pressed="${lang === 'en'}">EN</button></div>`;
  }
  function mountToggle() {
    const top = document.querySelector('.gp-topbar .gp-wrap');
    const sb = top?.querySelector('.gp-search-btn');
    if (top) (sb ? sb.insertAdjacentHTML('beforebegin', toggleHTML()) : top.insertAdjacentHTML('beforeend', toggleHTML()));
    const card = document.getElementById('feature-count');
    if (card) card.insertAdjacentHTML('beforebegin', toggleHTML());
    document.addEventListener('click', ev => {
      const b = ev.target.closest('[data-lang]'); if (!b || b.dataset.lang === lang) return;
      GP.Store.set('prefs', 'gp.lang', b.dataset.lang);
      // จำภาษาใน URL ด้วย (กรณีไม่ได้ยินยอมให้เก็บค่า) โดยไม่โหลดหน้าใหม่
      const u = new URL(location); u.searchParams.set('lang', b.dataset.lang); history.replaceState(history.state, '', u);
      apply(b.dataset.lang);
    });
  }

  function init() {
    mountToggle();
    // ไม่ได้ยินยอมให้เก็บค่า → ส่งภาษาไปกับลิงก์ภายในแทน
    document.addEventListener('click', ev => {
      const a = ev.target.closest('a[href]'); if (!a || lang !== 'en' || GP.allowed('prefs')) return;
      const u = new URL(a.href, location.href);
      if (u.origin === location.origin && /\.html$|\/$/.test(u.pathname) && !u.searchParams.has('lang')) { u.searchParams.set('lang', 'en'); a.href = u.href; }
    }, true);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    apply(lang, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return { get lang() { return lang; }, t: s => (lang === 'en' ? tr(s) : null) ?? s };
})();
