'use strict';

/* =====================================================================
 * PSU GeoPulse — Mobile GIS & GeoSTAT (ม.อ. วิทยาเขตภูเก็ต)
 * "Navigating Campus, Quantifying Green"
 *
 * 1) DATA LOADER — โหลดชั้นข้อมูล GeoJSON จาก assets/data/ ด้วย fetch()
 *    ชื่อไฟล์ = ชื่อ layer ใน GeoPackage ตามข้อกำหนดโครงการ (snake_case)
 *    - campus_boundaries / campus_buildings / campus_walkway_accessibilities : geometry จาก OSM
 *    - campus_poi_facilities / green_zones / trees_inventory : ข้อมูลสมมติ (mock)
 *    - species_master.json / research_showcase.json : ตารางประกอบ (mock)
 *    ค่าที่ได้จาก geometry (area, length, carbon, zone_code) ในไฟล์เป็น null
 *    แล้วคำนวณในแอปตอนโหลด (derived attribute) ให้สอดคล้องกับรูปทรงเสมอ
 *
 *    หมายเหตุ: เบราว์เซอร์บล็อก fetch() ไฟล์ local เมื่อเปิดแบบ file://
 *    ต้องเปิดผ่าน web server เช่น `python -m http.server 8000` หรือ VS Code Live Server
 * ===================================================================== */
const DATA_DIR = 'assets/data/';
const DATA_FILES = {
  boundary: 'campus_boundaries.geojson',
  buildings: 'campus_buildings.geojson',
  walkways: 'campus_walkway_accessibilities.geojson',
  trees: 'trees_inventory.geojson',
  pois: 'campus_poi_facilities.geojson',
  species: 'species_master.json',
  showcase: 'research_showcase.json'
};

async function fetchJSON(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText} (${url})`);
  return res.json();
}

async function loadAllData() {
  const entries = await Promise.all(Object.entries(DATA_FILES).map(async ([k, f]) => [k, await fetchJSON(DATA_DIR + f)]));
  const data = Object.fromEntries(entries);
  data.zones = { type: 'FeatureCollection', features: [] };   // ชั้นพื้นที่สีเขียว/โซนคาร์บอนถูกเอาออกจากระบบ
  // ตรวจโครงสร้างขั้นต่ำของ GeoJSON ก่อนนำไปใช้
  ['boundary', 'buildings', 'walkways', 'trees', 'pois'].forEach(k => {
    if (data[k]?.type !== 'FeatureCollection' || !Array.isArray(data[k].features)) {
      throw new Error(`${DATA_FILES[k]} ไม่ใช่ GeoJSON FeatureCollection`);
    }
  });
  return data;
}

// แสดงข้อความผิดพลาดบน overlay (กรณีเปิดแบบ file:// จะบอกวิธีแก้)
function showLoadError(err) {
  const el = document.getElementById('app-loading');
  const isFile = location.protocol === 'file:';
  el.innerHTML = `
    <div class="gp-card text-start shadow" style="max-width:24rem">
      <div class="fw-bold text-danger"><i class="fa-solid fa-triangle-exclamation me-1" aria-hidden="true"></i>โหลดข้อมูลแผนที่ไม่สำเร็จ</div>
      <p class="small text-secondary mt-2 mb-2">${isFile
        ? 'หน้านี้ถูกเปิดแบบ <code>file://</code> ซึ่งเบราว์เซอร์ไม่อนุญาตให้ fetch ไฟล์ GeoJSON ในเครื่อง กรุณาเปิดผ่าน web server:'
        : 'ไม่สามารถโหลดหรือประมวลผลไฟล์ข้อมูลได้'}</p>
      ${isFile ? '<pre class="bg-dark text-light rounded p-2 small mb-2">cd project\npython -m http.server 8000\n# แล้วเปิด http://localhost:8000</pre>' : ''}
      <p class="font-monospace text-secondary mb-0" style="font-size:.7rem;word-break:break-word">${String(err.message || err)}</p>
    </div>`;
}

loadAllData()
  .then(data => {
    main(data);
    document.getElementById('app-loading').remove();
  })
  .catch(err => {
    console.error(err);
    showLoadError(err);
  });

/* =====================================================================
 * MAIN — เริ่มต้นแอปหลังได้ข้อมูลครบทุกชั้นแล้ว
 * ===================================================================== */
function main(data) {

  /* =====================================================================
   * 2) CARTOGRAPHIC CONFIG — สัญลักษณ์ตามความหมายสากล + palette ตาบอดสี (Okabe–Ito)
   * ===================================================================== */
  // กลุ่มจุดบริการ: ใช้กับสี marker, Quick-Filter และ donut chart
  const POI_GROUPS = {
    academic:  { label: 'อาคารเรียน/สำนักงาน', icon: 'fa-building-columns', color: '#4f46e5', cb: '#0072B2' },
    food:      { label: 'ร้านอาหาร/คาเฟ่',     icon: 'fa-utensils',         color: '#ea580c', cb: '#E69F00' },
    sports:    { label: 'สนามกีฬา/ยิม',        icon: 'fa-dumbbell',         color: '#9333ea', cb: '#CC79A7' },
    health:    { label: 'ปฐมพยาบาล/AED',       icon: 'fa-kit-medical',      color: '#dc2626', cb: '#D55E00' },
    transport: { label: 'เดินทาง/จอดรถ',       icon: 'fa-bus',              color: '#2563eb', cb: '#56B4E9' },
    amenity:   { label: 'สิ่งอำนวยความสะดวก',  icon: 'fa-restroom',         color: '#0d9488', cb: '#F0E442', cbFg: '#000' }
  };
  // ประเภท POI ตามข้อกำหนด campus_poi_facilities.type
  const POI_TYPES = {
    gate:              { label: 'ประตูทางเข้า',        icon: 'fa-door-open',         group: 'transport' },
    campus_building:   { label: 'อาคาร/อาคารเรียน',    icon: 'fa-building',          group: 'academic' },
    admin_office:      { label: 'สำนักงาน',            icon: 'fa-briefcase',         group: 'academic' },
    learning_center:   { label: 'ศูนย์การเรียนรู้',     icon: 'fa-book-open',         group: 'academic' },
    restaurant:        { label: 'ร้านอาหาร/โรงอาหาร',  icon: 'fa-utensils',          group: 'food' },
    cafe:              { label: 'คาเฟ่',               icon: 'fa-mug-hot',           group: 'food' },
    convenience_store: { label: 'ร้านสะดวกซื้อ',       icon: 'fa-store',             group: 'food' },
    vending_machine:   { label: 'ตู้จำหน่ายสินค้า',     icon: 'fa-cash-register',     group: 'food' },
    accommodation:     { label: 'ที่พัก',              icon: 'fa-bed',               group: 'amenity' },
    toilet:            { label: 'ห้องน้ำ',             icon: 'fa-restroom',          group: 'amenity' },
    parking:           { label: 'ลานจอดรถ',            icon: 'fa-square-parking',    group: 'transport' },
    ev_charging:       { label: 'จุดชาร์จรถไฟฟ้า',     icon: 'fa-charging-station',  group: 'transport' },
    shuttle_stop:      { label: 'จุดจอดรถสวัสดิการ',   icon: 'fa-van-shuttle',       group: 'transport' },
    prayer_room:       { label: 'ห้องละหมาด',          icon: 'fa-person-praying',    group: 'amenity' },
    aed:               { label: 'เครื่อง AED',          icon: 'fa-heart-pulse',       group: 'health' },
    first_aid:         { label: 'ปฐมพยาบาล',           icon: 'fa-kit-medical',       group: 'health' },
    sports_facility:   { label: 'สนามกีฬา/ห้องออกกำลังกาย', icon: 'fa-dumbbell',     group: 'sports' },
    monument:          { label: 'อนุสาวรีย์/รูปปั้น',  icon: 'fa-monument',          group: 'amenity' },
    rest_area:         { label: 'จุดนั่งพักผ่อน',      icon: 'fa-chair',             group: 'amenity' },
    smoking_area:      { label: 'จุดสูบบุหรี่',        icon: 'fa-smoking',           group: 'amenity' },
    copy_shop:         { label: 'จุดถ่ายเอกสาร',       icon: 'fa-print',             group: 'amenity' }
  };
  const BLDG_TYPES = {
    academic:    { label: 'อาคารเรียน',       fill: '#818cf8', stroke: '#4338ca', cbFill: '#56B4E9', cbStroke: '#0072B2' },
    admin:       { label: 'สำนักงาน/บริหาร',  fill: '#38bdf8', stroke: '#0369a1', cbFill: '#E69F00', cbStroke: '#8a5a00' },
    residential: { label: 'หอพัก/ที่พัก',     fill: '#fcd34d', stroke: '#b45309', cbFill: '#F0E442', cbStroke: '#7a7300' },
    sports:      { label: 'อาคารกีฬา',        fill: '#c084fc', stroke: '#7e22ce', cbFill: '#CC79A7', cbStroke: '#7d3a62' },
    other:       { label: 'อาคารอื่น ๆ',      fill: '#cbd5e1', stroke: '#64748b', cbFill: '#d4d4d4', cbStroke: '#525252' }
  };
  const WALK_TYPES = {
    road:            { label: 'ถนนภายใน',           color: '#94a3b8', cb: '#999999', weight: 8,   dash: null },
    footway:         { label: 'ทางเดินเท้า',         color: '#b45309', cb: '#D55E00', weight: 3.5, dash: '2 7' },
    covered_walkway: { label: 'ทางเดินมีหลังคาคลุม', color: '#0f766e', cb: '#0072B2', weight: 6,   dash: null }
  };
  const ACCESS = { ramp: 'มีทางลาด', none: 'ไม่มีทางลาด', road: 'ถนน (ไม่ประเมิน)', unknown: 'ยังไม่มีข้อมูลทางลาด' };
  // ป้ายแหล่งข้อมูล: kml = ข้อมูลสำรวจของทีม (Google Earth), osm = OpenStreetMap, mock = ข้อมูลสาธิต
  const SRC_TAG = s => ({ kml: 'สำรวจภาคสนาม (KML)', osm: 'OSM', mock: 'mock' })[s] || 'mock';
  const ZONE_TYPES = { forest: 'ป่า/ไม้ยืนต้น', park: 'สวน', lawn: 'สนามหญ้า' };
  // choropleth ความหนาแน่นคาร์บอน 4 ชั้น (sequential): เขียว / viridis เมื่อเปิดโหมดตาบอดสี
  const DENSITY_RAMP = { default: ['#d9f0d3', '#a6dba0', '#5aae61', '#1b7837'], cb: ['#fde725', '#5ec962', '#21918c', '#3b528b'] };
  const STATUS = {
    active:      { label: 'เปิดใช้งาน',    cls: 'bg-success-subtle text-success-emphasis' },
    maintenance: { label: 'กำลังปรับปรุง', cls: 'bg-warning-subtle text-warning-emphasis' },
    closed:      { label: 'ปิดชั่วคราว',   cls: 'bg-danger-subtle text-danger-emphasis' }
  };
  const LAYER_META = {
    boundary:  { label: 'ขอบเขตวิทยาเขต',               icon: 'fa-draw-polygon', color: '#334155' },
    buildings: { label: 'อาคาร',                         icon: 'fa-building',     color: '#4f46e5' },
    walkways:  { label: 'ทางเดินและการเข้าถึง',          icon: 'fa-person-walking', color: '#b45309' },
    trees:     { label: 'ต้นไม้ติดตาม/ทรงคุณค่า',        icon: 'fa-seedling',     color: '#16a34a' },
    pois:      { label: 'จุดบริการและสิ่งอำนวยความสะดวก', icon: 'fa-location-dot', color: '#ea580c' }
  };
  // ตัวกรองด่วน (Quick-Filter) บน header ตามข้อกำหนด: อาคารเรียน ร้านอาหาร สนามกีฬา/ยิม ฯลฯ
  const QUICK = {
    academic:  { label: 'อาคารเรียน',      icon: 'fa-building-columns', color: '#4f46e5', match: r => (r.layer === 'buildings' && (r.type === 'academic' || r.type === 'admin')) || r.group === 'academic' },
    food:      { label: 'ร้านอาหาร',       icon: 'fa-utensils',         color: '#ea580c', match: r => r.group === 'food' },
    sports:    { label: 'สนามกีฬา/ยิม',    icon: 'fa-dumbbell',         color: '#9333ea', match: r => r.group === 'sports' || (r.layer === 'buildings' && r.type === 'sports') },
    health:    { label: 'ปฐมพยาบาล/AED',   icon: 'fa-kit-medical',      color: '#dc2626', match: r => r.group === 'health' },
    transport: { label: 'จอดรถ/รถรับส่ง',  icon: 'fa-bus',              color: '#2563eb', match: r => r.group === 'transport' },
    amenity:   { label: 'ห้องน้ำ/ละหมาด',  icon: 'fa-restroom',         color: '#0d9488', match: r => r.group === 'amenity' },
    green:     { label: 'ต้นไม้',          icon: 'fa-seedling',         color: '#15803d', match: r => r.layer === 'trees' },
    access:    { label: 'ทางลาดวีลแชร์',   icon: 'fa-wheelchair',       color: '#0f766e', match: r => r.access === 'ramp' }
  };
  const CAMPUS_CENTER = [7.8944, 98.3531];

  /* =====================================================================
   * 3) GIS GEOMETRY UTILITIES — คำนวณเชิงพื้นที่ฝั่ง client
   * ===================================================================== */
  const EARTH_R = 6371008.8; // รัศมีโลกเฉลี่ย (เมตร, IUGG)
  const toRad = d => d * Math.PI / 180;

  // ระยะทางบนผิวโลกระหว่าง 2 จุด [lng, lat] ด้วยสูตร Haversine (เมตร)
  function haversine([lng1, lat1], [lng2, lat2]) {
    const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_R * Math.asin(Math.sqrt(a));
  }
  const lineLength = coords => coords.slice(1).reduce((s, c, i) => s + haversine(coords[i], c), 0);

  // พื้นที่ Polygon: ฉาย Local Equirectangular รอบละติจูดเฉลี่ย แล้วใช้สูตร Shoelace (ระดับวิทยาเขตคลาดเคลื่อนน้อยมาก)
  function polygonArea(ring) {
    const lat0 = toRad(ring.reduce((s, c) => s + c[1], 0) / ring.length);
    const pts = ring.map(([lng, lat]) => [EARTH_R * toRad(lng) * Math.cos(lat0), EARTH_R * toRad(lat)]);
    let a = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
    return Math.abs(a / 2);
  }
  // Point-in-Polygon (ray casting) — ใช้ระบุโซนของต้นไม้ (spatial join)
  function pointInRing([x, y], ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function centroid(geom) {
    if (geom.type === 'Point') return geom.coordinates;
    const pts = geom.type === 'Polygon' ? geom.coordinates[0].slice(0, -1) : geom.coordinates;
    return [pts.reduce((s, c) => s + c[0], 0) / pts.length, pts.reduce((s, c) => s + c[1], 0) / pts.length];
  }

  const fmt = (n, d = 0) => n == null || Number.isNaN(n) ? '—' : Number(n).toLocaleString('th-TH', { maximumFractionDigits: d });
  const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isCB = () => document.body.classList.contains('cb');

  /* =====================================================================
   * 4) ENRICHMENT — derived attributes + Carbon model (GeoSTAT)
   *    Biomass: Chave et al. (2014) AGB(kg) = 0.0673 × (ρ·D²·H)^0.976
   *      ρ = wood density (g/cm³), D = DBH (cm), H = ความสูง (m)
   *    รวมราก (BGB) ด้วย root-to-shoot ratio 0.24, สัดส่วนคาร์บอน 0.47 (IPCC)
   *    CO₂e = C × 44/12
   * ===================================================================== */
  const ROOT_SHOOT = 0.24, CARBON_FRACTION = 0.47, CO2_PER_C = 44 / 12;
  const speciesById = Object.fromEntries(data.species.species.map(s => [s.species_id, s]));

  const boundaryF = data.boundary.features[0];
  const bp = boundaryF.properties;
  bp.area_km2 = polygonArea(boundaryF.geometry.coordinates[0]) / 1e6;
  bp.perimeter_m = lineLength(boundaryF.geometry.coordinates[0]);

  data.buildings.features.forEach(f => {
    const p = f.properties;
    p.area_sqm = Math.round(polygonArea(f.geometry.coordinates[0]));
    p.gfa_sqm = p.area_sqm * (p.floor_count || 1);
  });
  data.walkways.features.forEach(f => {
    const p = f.properties;
    p.length_m = Math.round(lineLength(f.geometry.coordinates) * 10) / 10;
    p.walk_min = Math.max(0.1, Math.round(p.length_m / 1.3 / 60 * 10) / 10);
  });
  data.zones.features.forEach(f => { f.properties.area_sqm = Math.round(polygonArea(f.geometry.coordinates[0])); });

  data.trees.features.forEach(f => {
    const p = f.properties, sp = speciesById[p.species_id] || {};
    p.sci_name = sp.sci_name || '';
    p.wood_density = sp.wood_density || 0.6;
    p.agb_kg = 0.0673 * Math.pow(p.wood_density * p.dbh_cm ** 2 * p.height_m, 0.976);
    p.carbon_kg = p.agb_kg * (1 + ROOT_SHOOT) * CARBON_FRACTION;
    p.co2_kg = p.carbon_kg * CO2_PER_C;
    // spatial join: ต้นไม้อยู่ในโซนใด
    const z = data.zones.features.find(zf => pointInRing(f.geometry.coordinates, zf.geometry.coordinates[0]));
    p.zone_code = z ? z.properties.zone_code : null;
  });
  // สรุปรายโซน (Carbon_Zone_Summary)
  data.zones.features.forEach(f => {
    const p = f.properties;
    const trees = data.trees.features.filter(t => t.properties.zone_code === p.zone_code);
    p.total_trees = trees.length;
    p.total_carbon_tons = trees.reduce((s, t) => s + t.properties.carbon_kg, 0) / 1000;
    p.total_co2_tons = p.total_carbon_tons * CO2_PER_C;
    p.carbon_density_ton_ha = p.total_carbon_tons / (p.area_sqm / 10000);
  });
  const densities = data.zones.features.map(f => f.properties.carbon_density_ton_ha);
  const dMin = Math.min(...densities), dMax = Math.max(...densities);
  const densityClass = d => dMax === dMin ? 3 : Math.min(3, Math.floor((d - dMin) / (dMax - dMin) * 4));
  const zoneColor = p => DENSITY_RAMP[isCB() ? 'cb' : 'default'][densityClass(p.carbon_density_ton_ha)];
  const zoneName = code => data.zones.features.find(f => f.properties.zone_code === code)?.properties.zone_name || '—';

  // POI: อาคารที่ใกล้ที่สุด (Nearest-neighbour)
  const namedBuildings = data.buildings.features.filter(f => f.properties.bldg_type !== 'other');
  data.pois.features.forEach(f => {
    let best = null;
    namedBuildings.forEach(b => {
      const d = haversine(f.geometry.coordinates, centroid(b.geometry));
      if (!best || d < best.d) best = { d, name: b.properties.name_th };
    });
    f.properties.nearest_building = best?.name;
    f.properties.nearest_dist_m = best ? Math.round(best.d) : null;
  });

  // ตัวชี้วัดรวมระดับวิทยาเขต
  const totalCO2t = data.trees.features.reduce((s, f) => s + f.properties.co2_kg, 0) / 1000;
  const greenAreaSqm = data.zones.features.reduce((s, f) => s + f.properties.area_sqm, 0);
  const greenPct = greenAreaSqm / (bp.area_km2 * 1e6) * 100;

  /* =====================================================================
   * 5) LEAFLET MAP + PANES (ลำดับการซ้อน: ขอบเขต < โซน < อาคาร < ถนน < ทางเดิน < ต้นไม้ < POI)
   * ===================================================================== */
  const map = L.map('map', { zoomControl: false, maxZoom: 20, minZoom: 13 }).setView(CAMPUS_CENTER, 17);
  [['pane-boundary', 405], ['pane-zones', 407], ['pane-buildings', 410], ['pane-roads', 420], ['pane-walks', 430], ['pane-trees', 440]]
    .forEach(([n, z]) => { map.createPane(n).style.zIndex = z; });

  const BASEMAPS = {
    street: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 20, maxNativeZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }),
    imagery: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 20, maxNativeZoom: 19, attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics'
    })
  };
  let currentBase = 'street';
  BASEMAPS.street.addTo(map);

  // แผนที่ฐานในเครื่อง (ใช้ได้ offline): วาดจากข้อมูล OSM รอบวิทยาเขต (tools/fetch_offline_data.py)
  // อยู่ใต้ tile (pane z 150 < tilePane 200) → มีเน็ต tile แสดงทับ, ไม่มีเน็ต tile ไม่ขึ้นก็เห็นแผนที่นี้แทน
  map.createPane('pane-basemap').style.zIndex = 150;
  const BASE_STYLE = {
    landuse: { color: '#d6d3cc', weight: .5, fillColor: '#ece9e2', fillOpacity: 1 },
    green: { color: '#b6d7a8', weight: .5, fillColor: '#cfe6c2', fillOpacity: 1 },
    sport: { color: '#9fd3b0', weight: .5, fillColor: '#bfe3c8', fillOpacity: 1 },
    water: { color: '#8ec5e8', weight: .8, fillColor: '#aad3f0', fillOpacity: 1 },
    waterway: { color: '#8ec5e8', weight: 2 },
    building: { color: '#c9c2b8', weight: .6, fillColor: '#dcd6cd', fillOpacity: 1 }
  };
  const ROAD_W = { motorway: 7, trunk: 7, primary: 6, secondary: 5, tertiary: 4.5, residential: 3.5, unclassified: 3.5, service: 2.5 };
  fetch(DATA_DIR + 'basemap_osm.geojson').then(r => r.ok ? r.json() : Promise.reject(r.status)).then(gj => {
    const opt = { pane: 'pane-basemap', interactive: false };
    const isRoad = f => f.properties.kind === 'road';
    L.geoJSON(gj, { ...opt, filter: f => !isRoad(f), style: f => BASE_STYLE[f.properties.kind] }).addTo(map);
    // ถนน: เส้นขอบเทา + เส้นในขาว (ความกว้างตามประเภทถนน)
    const w = f => ROAD_W[f.properties.highway] || 1.6;
    L.geoJSON(gj, { ...opt, filter: isRoad, style: f => ({ color: '#b8b2a7', weight: w(f) + 1.6, lineCap: 'round' }) }).addTo(map);
    L.geoJSON(gj, { ...opt, filter: isRoad, style: f => ({ color: f.properties.highway === 'footway' || f.properties.highway === 'path' ? '#f3efe8' : '#ffffff', weight: w(f), lineCap: 'round' }) }).addTo(map);
    map.attributionControl.addAttribution(`แผนที่ฐานในเครื่อง: © OpenStreetMap contributors (ODbL) · snapshot ${esc(gj.metadata?.snapshot || '')}`);
  }).catch(err => console.warn('basemap_osm.geojson:', err));
  // แจ้งครั้งเดียวเมื่อโหลด tile ไม่ได้ (ไม่มีอินเทอร์เน็ต)
  let tileErrors = 0, offlineNotified = false;
  const notifyOffline = () => { if (offlineNotified) return; offlineNotified = true; setTimeout(() => toast('ออฟไลน์: ใช้แผนที่ฐานจากข้อมูล OSM ในเครื่อง', 4500), 600); };
  Object.values(BASEMAPS).forEach(b => b.on('tileerror', () => { if (++tileErrors >= 3) notifyOffline(); }));
  window.addEventListener('offline', notifyOffline);
  window.addEventListener('online', () => { offlineNotified = false; tileErrors = 0; BASEMAPS[currentBase].redraw(); loadWeather(); });
  if (!navigator.onLine) notifyOffline();
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

  /* ---------------------------------------------------------------------
   * Style functions — Cartographic Hierarchy (อ่าน palette ปัจจุบันทุกครั้ง)
   * --------------------------------------------------------------------- */
  function baseStyle(rec) {
    const p = rec.feature.properties;
    switch (rec.layerKey) {
      case 'boundary':
        return { color: document.body.classList.contains('hc') ? '#ffd400' : '#1e293b', weight: 3, dashArray: '10 6', fill: false, opacity: 0.9 };
      case 'zones':
        return { color: isCB() ? '#3b528b' : '#166534', weight: 1.5, fillColor: zoneColor(p), fillOpacity: 0.55, dashArray: null, opacity: 0.9 };
      case 'buildings': {
        const s = BLDG_TYPES[p.bldg_type] || BLDG_TYPES.other;
        return { color: isCB() ? s.cbStroke : s.stroke, weight: 1.5, opacity: 1, fillColor: isCB() ? s.cbFill : s.fill, fillOpacity: 0.6, dashArray: p.status === 'maintenance' ? '5 4' : null };
      }
      case 'walkways': {
        const w = WALK_TYPES[p.type] || WALK_TYPES.footway;
        return { color: isCB() ? w.cb : w.color, weight: w.weight, opacity: 0.95, lineCap: 'round', lineJoin: 'round', dashArray: w.dash };
      }
      case 'trees':
        return {
          radius: Math.max(4, Math.min(13, Math.sqrt(p.co2_kg) / 4)),
          color: p.is_heritage ? '#f59e0b' : '#ffffff', weight: p.is_heritage ? 3 : 1.5,
          fillColor: isCB() ? '#009E73' : '#16a34a', fillOpacity: 0.85, opacity: 1
        };
    }
  }
  function hoverStyle(rec) {
    const b = baseStyle(rec);
    if (rec.layerKey === 'buildings' || rec.layerKey === 'zones') return { ...b, weight: 3.5, fillOpacity: 0.8, color: '#1e1b4b' };
    if (rec.layerKey === 'trees') return { ...b, weight: b.weight + 2, color: '#1e1b4b' };
    return { ...b, weight: b.weight + 3, opacity: 1 };
  }
  function flashStyle(rec) {
    const b = baseStyle(rec);
    return { ...b, color: '#facc15', fillColor: '#fde047', fillOpacity: 0.9, weight: (b.weight || 2) + 5, opacity: 1, dashArray: null };
  }
  function poiColor(p) {
    const g = POI_GROUPS[POI_TYPES[p.type]?.group || 'amenity'];
    return { bg: isCB() ? g.cb : g.color, fg: isCB() && g.cbFg ? g.cbFg : '#fff' };
  }
  function poiIcon(p) {
    const c = poiColor(p);
    return L.divIcon({
      className: 'poi-icon',
      html: `<div class="poi-pin" style="--c:${c.bg};--fg:${c.fg}" role="img" aria-label="${esc(POI_TYPES[p.type]?.label)}: ${esc(p.name_th)}"><i class="fa-solid ${POI_TYPES[p.type]?.icon || 'fa-location-dot'}" aria-hidden="true"></i></div>`,
      iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -18]
    });
  }
  // สีหัวการ์ด popup / badge ตามชั้นข้อมูล
  function headColor(rec) {
    const p = rec.feature.properties;
    switch (rec.layerKey) {
      case 'pois': return poiColor(p);
      case 'buildings': { const s = BLDG_TYPES[p.bldg_type] || BLDG_TYPES.other; return { bg: isCB() ? s.cbStroke : s.stroke, fg: '#fff' }; }
      case 'walkways': { const w = WALK_TYPES[p.type]; return { bg: isCB() ? w.cb : (p.type === 'road' ? '#475569' : w.color), fg: '#fff' }; }
      case 'trees': return { bg: '#15803d', fg: '#fff' };
      case 'zones': return { bg: '#166534', fg: '#fff' };
      default: return { bg: '#1e293b', fg: '#fff' };
    }
  }

  /* ---------------------------------------------------------------------
   * Mobile Card Popup — ชื่อ ประเภท สถิติเชิงพื้นที่ + ปุ่มนำทาง
   * --------------------------------------------------------------------- */
  function isOpenNow(o, c) {
    if (!o || !c) return null;
    const now = new Date(), m = now.getHours() * 60 + now.getMinutes();
    const [oh, om] = o.split(':').map(Number), [ch, cm] = c.split(':').map(Number);
    return m >= oh * 60 + om && m <= ch * 60 + cm;
  }
  function navButtons(lat, lng) {
    const u = mode => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=${mode}`;
    return `<div class="pc-nav">
      <a class="pc-btn" href="${u('walking')}" target="_blank" rel="noopener" aria-label="นำทางด้วยการเดินเท้า"><i class="fa-solid fa-person-walking" aria-hidden="true"></i> เดิน</a>
      <a class="pc-btn" href="${u('driving')}" target="_blank" rel="noopener" aria-label="นำทางด้วยรถยนต์หรือจักรยานยนต์"><i class="fa-solid fa-car" aria-hidden="true"></i> รถยนต์/จยย.</a>
      <a class="pc-btn" href="${u('bicycling')}" target="_blank" rel="noopener" aria-label="นำทางด้วยจักรยาน"><i class="fa-solid fa-bicycle" aria-hidden="true"></i> จักรยาน</a>
    </div>`;
  }
  function popupHTML(rec) {
    const p = rec.feature.properties, c = headColor(rec);
    const [lng, lat] = centroid(rec.feature.geometry);
    let icon, title, sub, tags = [], stats = [], desc = '', nav = '';
    switch (rec.layerKey) {
      case 'boundary':
        icon = 'fa-draw-polygon'; title = p.name; sub = p.name_en; tags = ['ขอบเขตวิทยาเขต', 'OSM'];
        stats = [{ k: 'พื้นที่', v: `${fmt(p.area_km2, 3)} ตร.กม.` }, { k: 'เส้นรอบรูป', v: `${fmt(p.perimeter_m)} ม.` }];
        break;
      case 'buildings': {
        const t = BLDG_TYPES[p.bldg_type] || BLDG_TYPES.other;
        icon = 'fa-building'; title = p.name_th; sub = p.name_en;
        tags = [t.label, STATUS[p.status]?.label, SRC_TAG(p.source)];
        stats = [{ k: 'พื้นที่ฐานอาคาร', v: `${fmt(p.area_sqm)} ตร.ม.` },
                 { k: 'จำนวนชั้น', v: p.floor_count ? `${p.floor_count} ชั้น${p.floor_src === 'estimated' ? ' (ประมาณ)' : ''}` : '—' },
                 { k: 'พื้นที่ใช้สอยรวม (GFA)', v: `${fmt(p.gfa_sqm)} ตร.ม.`, wide: true }];
        nav = navButtons(lat.toFixed(6), lng.toFixed(6));
        break;
      }
      case 'walkways': {
        icon = p.type === 'road' ? 'fa-road' : (p.type === 'covered_walkway' ? 'fa-person-shelter' : 'fa-person-walking');
        title = p.name || WALK_TYPES[p.type].label; sub = `campus_walkway_accessibilities · ${p.id}`;
        tags = [WALK_TYPES[p.type].label, ACCESS[p.accessibility]];
        stats = [{ k: 'ความยาว', v: `${fmt(p.length_m, 1)} ม.` }, { k: 'เวลาเดินโดยประมาณ', v: `~${fmt(p.walk_min, 1)} นาที` },
                 { k: 'การเข้าถึงสำหรับผู้พิการ', v: ACCESS[p.accessibility], wide: true }];
        desc = p.remark ? esc(p.remark) : '';
        break;
      }
      case 'zones':
        icon = 'fa-tree'; title = p.zone_name; sub = `${p.zone_name_en} · ${p.zone_code}`; tags = [ZONE_TYPES[p.zone_type], 'mock'];
        stats = [{ k: 'พื้นที่', v: `${fmt(p.area_sqm)} ตร.ม.` }, { k: 'จำนวนต้นไม้', v: `${p.total_trees} ต้น` },
                 { k: 'คาร์บอนกักเก็บ', v: `${fmt(p.total_carbon_tons, 2)} tC` }, { k: 'เทียบเท่า CO₂', v: `${fmt(p.total_co2_tons, 2)} tCO₂e` },
                 { k: 'ความหนาแน่นคาร์บอน', v: `${fmt(p.carbon_density_ton_ha, 1)} tC/ha`, wide: true }];
        break;
      case 'trees':
        icon = 'fa-seedling'; title = `${p.common_name} (${p.tree_id})`; sub = p.sci_name;
        tags = [p.is_heritage ? '⭐ ต้นไม้ทรงคุณค่า' : 'ต้นไม้ติดตาม', `สุขภาพ: ${({ good: 'ดี', fair: 'พอใช้', poor: 'อ่อนแอ' })[p.health] || '—'}`, 'mock'];
        stats = [{ k: 'DBH', v: `${fmt(p.dbh_cm, 1)} ซม.` }, { k: 'ความสูง', v: `${fmt(p.height_m, 1)} ม.` },
                 { k: 'มวลชีวภาพเหนือดิน', v: `${fmt(p.agb_kg)} กก.` }, { k: 'คาร์บอนกักเก็บ', v: `${fmt(p.carbon_kg)} kgC` },
                 { k: 'เทียบเท่า CO₂', v: `${fmt(p.co2_kg)} kgCO₂e` },
                 { k: 'วันที่สำรวจ', v: p.survey_date, wide: true }];
        break;
      case 'pois': {
        const t = POI_TYPES[p.type] || {}, open = isOpenNow(p.opening_time, p.closing_time);
        icon = t.icon; title = p.name_th; sub = p.name_en;
        tags = [t.label, open == null ? '' : (open ? '🟢 เปิดอยู่ตอนนี้' : '🔴 ปิดแล้ว'), SRC_TAG(p.source)];
        stats = [{ k: 'เวลาทำการ', v: p.opening_time ? `${p.opening_time}–${p.closing_time}` : 'ไม่ระบุ' }, { k: 'หน่วยงาน', v: p.operator || '—' },
                 { k: 'อาคารที่ใกล้ที่สุด', v: `${p.nearest_building} (${fmt(p.nearest_dist_m)} ม.)`, wide: true }];
        desc = esc(p.description);
        nav = navButtons(p.latitude, p.longitude);
        break;
      }
    }
    return `
      <div>
        <div class="pc-head" style="--c:${c.bg};--fg:${c.fg}">
          <div class="pc-ico"><i class="fa-solid ${icon}" aria-hidden="true"></i></div>
          <div><div class="pc-title">${esc(title)}</div><div class="pc-sub">${esc(sub)}</div></div>
        </div>
        <div class="pc-body">
          ${desc ? `<div class="pc-desc">${desc}</div>` : ''}
          <div class="pc-tags">${tags.filter(Boolean).map(t => `<span class="pc-tag">${esc(t)}</span>`).join('')}</div>
          <div class="pc-grid">${stats.map(s => `<div class="pc-stat ${s.wide ? 'wide' : ''}"><div class="k">${esc(s.k)}</div><div class="v">${esc(s.v)}</div></div>`).join('')}</div>
          ${nav}
          <div class="pc-foot">
            <span>${esc(rec.id)} · ${lat.toFixed(6)}, ${lng.toFixed(6)}</span>
            <button class="pc-btn" data-action="show-in-table" data-id="${esc(rec.id)}"><i class="fa-solid fa-table-list" aria-hidden="true"></i> ดูในตาราง</button>
          </div>
        </div>
      </div>`;
  }

  /* ---------------------------------------------------------------------
   * 6) สร้าง Layer ต่อฟีเจอร์ + registry (id → record) + layer groups
   * --------------------------------------------------------------------- */
  const records = new Map();
  const layerGroups = {
    boundary: L.featureGroup(), zones: L.featureGroup(), buildings: L.featureGroup(),
    walkways: L.featureGroup(), trees: L.featureGroup(),
    // POI ใช้ markercluster รวมกลุ่มหมุด (spec E2) — แยกกลุ่มที่ซูม 19 ขึ้นไป
    pois: L.markerClusterGroup({ maxClusterRadius: 42, disableClusteringAtZoom: 19, showCoverageOnHover: false, spiderfyOnMaxZoom: true })
  };
  const layerOn = { boundary: true, zones: true, buildings: true, walkways: true, trees: true, pois: true, heat: false, phuket: false };
  Object.entries(layerGroups).forEach(([k, g]) => { if (layerOn[k]) g.addTo(map); });

  const ID_FIELD = { boundary: 'boundary_id', buildings: 'bldg_id', walkways: 'id', zones: 'zone_code', trees: 'tree_id', pois: 'poi_id' };

  function buildRecord(layerKey, f) {
    const p = f.properties, g = f.geometry, id = p[ID_FIELD[layerKey]];
    const rec = { id, layerKey, feature: f, layer: null, extras: [], visible: false, blinkTimer: null };
    if (layerKey === 'pois') {
      rec.layer = L.marker([g.coordinates[1], g.coordinates[0]], { icon: poiIcon(p), riseOnHover: true, title: p.name_th, keyboard: true });
    } else if (layerKey === 'trees') {
      rec.layer = L.circleMarker([g.coordinates[1], g.coordinates[0]], { ...baseStyle(rec), pane: 'pane-trees' });
    } else if (g.type === 'Polygon') {
      const pane = { boundary: 'pane-boundary', zones: 'pane-zones', buildings: 'pane-buildings' }[layerKey];
      rec.layer = L.polygon(L.GeoJSON.coordsToLatLngs(g.coordinates, 1), { ...baseStyle(rec), pane });
    } else {
      const pane = p.type === 'road' ? 'pane-roads' : 'pane-walks';
      const latlngs = L.GeoJSON.coordsToLatLngs(g.coordinates);
      rec.layer = L.polyline(latlngs, { ...baseStyle(rec), pane });
      if (p.type === 'road') rec.extras.push(L.polyline(latlngs, { pane, color: '#fff', weight: 1.2, dashArray: '8 10', interactive: false }));
      // เส้นโปร่งใสหนา 22px เพิ่มพื้นที่แตะบนมือถือ
      rec.extras.push(L.polyline(latlngs, { pane, color: '#000', opacity: 0, weight: 22 }));
    }
    rec.layer.feature = f;
    rec.bounds = rec.layer.getBounds ? rec.layer.getBounds() : L.latLngBounds([rec.layer.getLatLng(), rec.layer.getLatLng()]);
    rec.layer.bindPopup(() => popupHTML(rec), {
      className: 'gis-popup', minWidth: 260, maxWidth: 300,
      autoPanPaddingTopLeft: L.point(16, 170), autoPanPaddingBottomRight: L.point(16, 24)
    });

    // ---- Event: hover / click บนแผนที่ (ฝั่ง Map → Table) ----
    [rec.layer, ...rec.extras.filter(e => e.options.interactive !== false)].forEach(t => {
      if (layerKey !== 'pois') {
        t.on('mouseover', () => { if (!rec.blinkTimer) { rec.layer.setStyle(hoverStyle(rec)); if (layerKey === 'buildings') rec.layer.bringToFront(); } });
        t.on('mouseout', () => { if (!rec.blinkTimer) rec.layer.setStyle(baseStyle(rec)); });
      }
      t.on('click', e => {
        if (t !== rec.layer) rec.layer.openPopup(e.latlng);
        markSelected(id);
      });
    });
    records.set(id, rec);
  }
  ['boundary', 'buildings', 'walkways', 'trees', 'pois'].forEach(k => data[k].features.forEach(f => buildRecord(k, f)));

  // Carbon Density Heatmap (spec E2: Leaflet-heat) — น้ำหนักตาม CO₂e ของต้นไม้ที่แสดงอยู่
  const maxTreeCO2 = Math.max(...data.trees.features.map(f => f.properties.co2_kg));
  const heatLayer = L.heatLayer([], { radius: 30, blur: 24, maxZoom: 18, minOpacity: 0.25,
    gradient: { 0.2: '#ffffcc', 0.45: '#a1dab4', 0.7: '#41b6c4', 0.9: '#225ea8' } });

  // ผูกปุ่ม "ดูในตาราง" ในการ์ด popup
  map.on('popupopen', e => {
    const btn = e.popup.getElement().querySelector('[data-action="show-in-table"]');
    if (btn) btn.addEventListener('click', () => { map.closePopup(); revealRow(btn.dataset.id); });
  });

  /* =====================================================================
   * 7) GLOBAL FILTER STATE — แหล่งความจริงเดียวของ Map ↔ Table ↔ Chart
   *    DataTables ประมวลผลตัวกรอง แล้ว event 'draw' sync ไปยังแผนที่และกราฟ
   * ===================================================================== */
  const state = { quick: null, layer: '', type: '', zone: null, selectedId: null };

  /* =====================================================================
   * 8) MASTER ATTRIBUTE TABLE (DataTables) — ทุกชั้นข้อมูลในตารางเดียว
   * ===================================================================== */
  function rowOf(rec) {
    const p = rec.feature.properties;
    const base = { id: rec.id, layer: rec.layerKey, layerLabel: LAYER_META[rec.layerKey].label, group: null, access: null, zone_code: null, status: p.status || 'active' };
    switch (rec.layerKey) {
      case 'boundary':
        return { ...base, name_th: p.name, name_en: p.name_en, type: 'boundary', typeLabel: 'ขอบเขต', metric: p.area_km2 * 1e6, metricText: `${fmt(p.area_km2, 3)} ตร.กม.`, detail: `เส้นรอบรูป ${fmt(p.perimeter_m)} ม.` };
      case 'buildings':
        return { ...base, name_th: p.name_th, name_en: p.name_en, type: p.bldg_type, typeLabel: BLDG_TYPES[p.bldg_type].label, metric: p.area_sqm, metricText: `${fmt(p.area_sqm)} ตร.ม.`, detail: p.floor_count ? `${p.floor_count} ชั้น · GFA ${fmt(p.gfa_sqm)} ตร.ม.` : (p.source === 'kml' ? 'สำรวจภาคสนาม (KML)' : '—') };
      case 'walkways':
        return { ...base, name_th: p.name || WALK_TYPES[p.type].label, name_en: p.id, type: p.type, typeLabel: WALK_TYPES[p.type].label, access: p.accessibility, metric: p.length_m, metricText: `${fmt(p.length_m, 1)} ม.`, detail: ACCESS[p.accessibility] };
      case 'zones':
        return { ...base, name_th: p.zone_name, name_en: p.zone_code, type: p.zone_type, typeLabel: ZONE_TYPES[p.zone_type], zone_code: p.zone_code, metric: p.total_co2_tons * 1000, metricText: `${fmt(p.total_co2_tons, 2)} tCO₂e`, detail: `${p.total_trees} ต้น · ${fmt(p.carbon_density_ton_ha, 1)} tC/ha` };
      case 'trees':
        return { ...base, name_th: p.common_name, name_en: p.sci_name, type: p.species_id, typeLabel: p.is_heritage ? 'ต้นไม้ทรงคุณค่า' : 'ต้นไม้ติดตาม', zone_code: p.zone_code, metric: p.co2_kg, metricText: `${fmt(p.co2_kg)} kgCO₂e`, detail: `DBH ${fmt(p.dbh_cm, 1)} ซม. · สูง ${fmt(p.height_m, 1)} ม.` };
      case 'pois':
        return { ...base, name_th: p.name_th, name_en: p.name_en, type: p.type, typeLabel: POI_TYPES[p.type]?.label || p.type, group: POI_TYPES[p.type]?.group, metric: null, metricText: '', detail: [p.opening_time ? `${p.opening_time}–${p.closing_time}` : '', p.operator, p.description].filter(Boolean).join(' · ').slice(0, 80) || '—' };
    }
  }
  records.forEach(rec => { rec.row = rowOf(rec); });

  // ตัวกรองแบบกำหนดเอง (AND กันทุกเงื่อนไข) ใช้ร่วมกับช่องค้นหาของ DataTables
  DataTable.ext.search.push((settings, searchData, index, row) => {
    const tid = settings.nTable.id;
    if (tid === 'tree-table') return !state.zone || row.zone_code === state.zone;
    if (tid !== 'attr-table') return true;
    if (state.layer && row.layer !== state.layer) return false;
    if (state.type && row.type !== state.type) return false;
    if (state.quick && !QUICK[state.quick].match(row)) return false;
    if (state.zone && row.zone_code !== state.zone) return false;
    return true;
  });

  const DT_LANG = {
    info: 'แสดง _START_–_END_ จาก _TOTAL_ รายการ', infoEmpty: 'ไม่มีรายการ', infoFiltered: '(กรองจาก _MAX_)',
    zeroRecords: 'ไม่พบข้อมูลที่ตรงกับตัวกรอง', emptyTable: 'ไม่มีข้อมูล', search: 'ค้นหา:',
    paginate: { first: '«', previous: '‹', next: '›', last: '»' }
  };
  function layerBadge(rec) {
    const m = LAYER_META[rec.layerKey];
    return `<span class="gp-badge" style="background:${hexA(m.color, .12)};color:${m.color}"><i class="fa-solid ${m.icon}" aria-hidden="true"></i>${esc(m.label)}</span>`;
  }
  function typeBadge(r) {
    let color = '#475569', icon = 'fa-tag';
    if (r.layer === 'pois') { const g = POI_GROUPS[r.group]; color = isCB() ? g.cb : g.color; icon = POI_TYPES[r.type]?.icon || icon; if (isCB() && g.cbFg) color = '#7a7300'; }
    else if (r.layer === 'buildings') { const s = BLDG_TYPES[r.type]; color = isCB() ? s.cbStroke : s.stroke; icon = 'fa-building'; }
    else if (r.layer === 'walkways') { color = isCB() ? WALK_TYPES[r.type].cb : WALK_TYPES[r.type].color; icon = r.access === 'ramp' ? 'fa-wheelchair' : 'fa-person-walking'; }
    else if (r.layer === 'trees' || r.layer === 'zones') { color = '#15803d'; icon = r.layer === 'trees' ? 'fa-seedling' : 'fa-tree'; }
    return `<span class="gp-badge" style="background:${hexA(color.length === 7 ? color : '#475569', .12)};color:${color}"><i class="fa-solid ${icon}" aria-hidden="true"></i>${esc(r.typeLabel)}</span>`;
  }

  const table = new DataTable('#attr-table', {
    data: [...records.values()].map(r => r.row),
    rowId: 'id', pageLength: 8, lengthChange: false, autoWidth: false,
    order: [[2, 'asc'], [1, 'asc']],
    layout: { topStart: null, topEnd: null, bottomStart: 'info', bottomEnd: 'paging' },
    language: DT_LANG,
    columns: [
      { data: 'id', title: 'รหัส', className: 'font-monospace text-secondary small' },
      { data: 'name_th', title: 'ชื่อ',
        render: (d, t, r) => t === 'display' ? `<div class="fw-semibold lh-sm">${esc(d)}</div><div class="text-secondary" style="font-size:.7rem">${esc(r.name_en)}</div>` : `${d} ${r.name_en} ${r.id}` },
      { data: 'layerLabel', title: 'ชั้นข้อมูล', render: (d, t, r) => t === 'display' ? layerBadge(records.get(r.id)) : d },
      { data: 'typeLabel', title: 'ประเภท', render: (d, t, r) => t === 'display' ? typeBadge(r) : d },
      { data: 'metric', title: 'ค่าเชิงพื้นที่', className: 'dt-right text-nowrap',
        render: (d, t, r) => (t === 'sort' || t === 'type') ? (d ?? -1) : (r.metricText || '<span class="text-secondary">—</span>') },
      { data: 'detail', title: 'รายละเอียด', className: 'small', render: (d, t) => t === 'display' ? esc(d) : d }
    ],
    rowCallback: (row, d) => row.classList.toggle('is-selected', d.id === state.selectedId)
  });
  table.on('draw', syncFromTable);

  // ---- Event: คลิกแถวตาราง (ฝั่ง Table → Map) ----
  function bindRowZoom(dt, tableId) {
    document.querySelector(`#${tableId} tbody`).addEventListener('click', e => {
      const tr = e.target.closest('tr');
      if (!tr) return;
      const row = dt.row(tr);
      if (!row.any() || !row.data()) return;
      const id = row.data().id || row.data().tree_id;
      if (!records.has(id)) return;
      markSelected(id);
      setView('explorer');
      setTimeout(() => zoomToFeature(id), 320); // รอ drawer ปิดเสร็จ
    });
  }
  bindRowZoom(table, 'attr-table');

  /* ---------------------------------------------------------------------
   * syncFromTable: ชุดแถวที่ผ่านตัวกรอง → เพิ่ม/ลบ layer ในแต่ละกลุ่มให้ตรงกัน
   * --------------------------------------------------------------------- */
  function syncFromTable() {
    const ids = new Set(table.rows({ search: 'applied' }).ids().toArray());
    const poiAdd = [], poiRemove = [];
    records.forEach(rec => {
      const show = ids.has(rec.id);
      if (show === rec.visible) return;
      rec.visible = show;
      if (rec.layerKey === 'pois') (show ? poiAdd : poiRemove).push(rec.layer);
      else [rec.layer, ...rec.extras].forEach(l => show ? layerGroups[rec.layerKey].addLayer(l) : layerGroups[rec.layerKey].removeLayer(l));
    });
    if (poiRemove.length) layerGroups.pois.removeLayers(poiRemove);
    if (poiAdd.length) layerGroups.pois.addLayers(poiAdd);
    // heatmap ใช้เฉพาะต้นไม้ที่ผ่านตัวกรอง
    heatLayer.setLatLngs(data.trees.features.filter(f => records.get(f.properties.tree_id).visible)
      .map(f => [f.geometry.coordinates[1], f.geometry.coordinates[0], f.properties.co2_kg / maxTreeCO2]));
    document.getElementById('feature-count').textContent = `${ids.size}/${records.size} ฟีเจอร์`;
    if (treeTable) treeTable.draw(false);
    updatePills();
    updatePlotHighlight();
    updateFilterChip();
  }

  function applyFilters({ fit = false } = {}) {
    syncSelects();
    table.draw();
    if (fit) fitToVisible();
  }
  function resetFilters() {
    Object.assign(state, { quick: null, layer: '', type: '', zone: null });
    document.getElementById('tbl-search').value = '';
    table.search('');
    applyFilters({ fit: true });
  }
  function markSelected(id) {
    state.selectedId = id;
    table.rows({ page: 'current' }).every(function () { this.node()?.classList.toggle('is-selected', this.data().id === id); });
  }
  // เปิดตารางแล้วเลื่อนไปยังหน้าที่มีแถวนั้น (ฝั่ง Map → Table)
  function revealRow(id) {
    let ids = table.rows({ search: 'applied', order: 'applied' }).ids().toArray();
    if (!ids.includes(id)) {
      Object.assign(state, { quick: null, layer: '', type: '', zone: null });
      document.getElementById('tbl-search').value = '';
      table.search('');
      applyFilters();
      ids = table.rows({ search: 'applied', order: 'applied' }).ids().toArray();
    }
    state.selectedId = id;
    table.page(Math.floor(ids.indexOf(id) / table.page.len())).draw('page');
    setView('layers');
    setTimeout(() => table.row('#' + id).node()?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 340);
  }

  /* =====================================================================
   * 9) MAP NAVIGATION — flyTo / flyToBounds + Flash highlight
   * ===================================================================== */
  // ขอบล่างของการ์ดหัวแผนที่ วัดในกรอบแผนที่ (.gp-mapapp) — ใช้วางปุ่มลอย/legend และเว้นระยะตอน flyTo
  const headerHeight = () => { const h = document.getElementById('app-header'); return h.offsetTop + h.offsetHeight; };

  function fitToVisible() {
    const b = L.latLngBounds([]);
    records.forEach(r => { if (r.visible && layerOn[r.layerKey]) b.extend(r.bounds); });
    if (!b.isValid()) return;
    map.flyToBounds(b, { paddingTopLeft: [24, headerHeight() + 12], paddingBottomRight: [64, drawerVisibleHeight() + 24], maxZoom: 19, duration: 0.8 });
  }

  function zoomToFeature(id) {
    const rec = records.get(id);
    if (!rec) return;
    if (!layerOn[rec.layerKey]) setLayerOn(rec.layerKey, true);
    map.closePopup();
    let done = false;
    const finish = () => {
      if (done) return; done = true;
      const open = () => { rec.layer.openPopup(); flash(rec); };
      // POI อาจยังอยู่ในกลุ่ม cluster → ให้ markercluster แตกกลุ่มก่อนเปิด popup
      if (rec.layerKey === 'pois') {
        // timer สำรอง: บางครั้ง callback ของ zoomToShowLayer ไม่ถูกเรียก (เช่น animation ถูกข้าม)
        let opened = false;
        const once = () => { if (opened) return; opened = true; open(); };
        layerGroups.pois.zoomToShowLayer(rec.layer, once);
        setTimeout(() => { if (!opened && !map.hasLayer(rec.layer)) map.setView(rec.layer.getLatLng(), 20, { animate: false }); setTimeout(once, 300); }, 1500);
      } else open();
    };
    map.once('moveend', finish);
    setTimeout(finish, 1700); // fallback: กรณีปลายทางเท่าเดิมและ moveend ไม่เกิด
    if (rec.layer.getLatLng) map.flyTo(rec.layer.getLatLng(), 19, { duration: 1.1 });
    else map.flyToBounds(rec.bounds, { paddingTopLeft: [40, headerHeight() + 40], paddingBottomRight: [70, 40], maxZoom: 19, duration: 1.1 });
  }

  // กะพริบไฮไลต์: POI ใช้ CSS animation, vector อื่นสลับ setStyle
  function flash(rec) {
    if (rec.layerKey === 'pois') {
      const el = rec.layer.getElement();
      if (!el) return;
      el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
      setTimeout(() => el.classList.remove('flash'), 2800);
      return;
    }
    clearInterval(rec.blinkTimer);
    let n = 0;
    if (rec.layer.bringToFront) rec.layer.bringToFront();
    rec.blinkTimer = setInterval(() => {
      n++;
      rec.layer.setStyle(n % 2 ? flashStyle(rec) : baseStyle(rec));
      if (n >= 8) { clearInterval(rec.blinkTimer); rec.blinkTimer = null; rec.layer.setStyle(baseStyle(rec)); }
    }, 260);
  }

  /* =====================================================================
   * 10) ANALYTICS — KPI + Plotly charts (Cross-filtering) + Trees Inventory
   * ===================================================================== */
  const pois = data.pois.features.map(f => f.properties);
  const walks = data.walkways.features.map(f => f.properties);
  const zones = data.zones.features.map(f => f.properties).sort((a, b) => b.total_co2_tons - a.total_co2_tons);
  const sumBy = (arr, key) => arr.reduce((s, p) => s + (p[key] || 0), 0);
  const pedestrian = walks.filter(p => p.type !== 'road');
  const rampLen = sumBy(pedestrian.filter(p => p.accessibility === 'ramp'), 'length_m');
  const pedLen = sumBy(pedestrian, 'length_m');

  // ----- Header highlights -----
  document.getElementById('hl-carbon').innerHTML = `<i class="fa-solid fa-seedling" aria-hidden="true"></i>คาร์บอนกักเก็บ ${fmt(totalCO2t, 1)} tCO₂e`;

  // ----- KPI tiles -----
  const heritage = data.trees.features.filter(f => f.properties.is_heritage).length;
  document.getElementById('kpi-grid').innerHTML = [
    { icon: 'fa-seedling', color: '#15803d', k: 'คาร์บอนกักเก็บรวม', v: `${fmt(totalCO2t, 1)} tCO₂e`, s: `${fmt(totalCO2t / CO2_PER_C, 1)} tC จาก ${data.trees.features.length} ต้น` },
    { icon: 'fa-star', color: '#f59e0b', k: 'ต้นไม้ทรงคุณค่า', v: `${heritage} ต้น`, s: `ติดตามทั้งหมด ${data.trees.features.length} ต้น` },
    // ข้อมูล KML ยังไม่ได้บันทึกทางลาด (accessibility = unknown) → แสดงว่าไม่มีข้อมูล แทนที่จะเป็น 0%
    pedestrian.some(p => p.accessibility === 'ramp' || p.accessibility === 'none')
      ? { icon: 'fa-wheelchair', color: '#0f766e', k: 'ทางเดินมีทางลาด', v: `${fmt(rampLen / pedLen * 100, 1)}%`, s: `${fmt(rampLen)} จาก ${fmt(pedLen)} ม.` }
      : { icon: 'fa-wheelchair', color: '#0f766e', k: 'ทางเดินมีทางลาด', v: '—', s: `ยังไม่มีข้อมูลทางลาด · ทางเดินรวม ${fmt(pedLen)} ม.` }
  ].map(k => `<div class="col-6 col-sm-4"><div class="gp-kpi">
      <div class="k"><i class="fa-solid ${k.icon} me-1" style="color:${k.color}" aria-hidden="true"></i>${k.k}</div>
      <div class="v">${k.v}</div><div class="s">${k.s}</div></div></div>`).join('');

  const methodText = `วิธีคำนวณ: มวลชีวภาพเหนือดินตามสมการ Chave et al. (2014) AGB = 0.0673 × (ρ·D²·H)^0.976 รวมรากด้วยสัดส่วน ${ROOT_SHOOT}
    คาร์บอน = มวลชีวภาพ × ${CARBON_FRACTION} (IPCC) และ CO₂e = C × 44/12 · ค่า wood density (ρ) เป็นค่าโดยประมาณ ·
    ต้นไม้ทั้งหมดเป็นข้อมูลสมมติเพื่อสาธิตระบบ`;
  document.getElementById('method-note').textContent = methodText;
  document.getElementById('method-about').textContent = methodText;

  // ----- Plotly charts: สร้างเมื่อเปิดแผง Analytics ครั้งแรก (div ที่ซ่อนอยู่จะได้ขนาด 0) -----
  const PLOT_CFG = { displayModeBar: false, responsive: true };
  const plotLayout = extra => ({
    margin: { l: 44, r: 10, t: 10, b: 40 }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'IBM Plex Sans Thai, system-ui, sans-serif', size: 11, color: document.body.classList.contains('hc') ? '#fff' : '#475569' },
    ...extra
  });
  const groupKeys = Object.keys(POI_GROUPS).filter(g => pois.some(p => POI_TYPES[p.type]?.group === g));
  const walkKeys = ['road', 'footway', 'covered_walkway'];
  let plotsReady = false;

  function plotColors() {
    return {
      poi: groupKeys.map(g => isCB() ? POI_GROUPS[g].cb : POI_GROUPS[g].color),
      ramp: isCB() ? '#0072B2' : '#0f766e', none: isCB() ? '#E69F00' : '#cbd5e1'
    };
  }
  function renderPlots() {
    const c = plotColors();
    const elPoi = document.getElementById('plot-poi'), elWalk = document.getElementById('plot-walk');
    Plotly.newPlot(elPoi, [{
      type: 'pie', hole: 0.55, labels: groupKeys.map(g => POI_GROUPS[g].label), customdata: groupKeys,
      values: groupKeys.map(g => pois.filter(p => POI_TYPES[p.type]?.group === g).length),
      marker: { colors: c.poi, line: { color: '#fff', width: 2 } }, sort: false, textinfo: 'value',
      hovertemplate: '%{label}: %{value} จุด<extra></extra>'
    }], plotLayout({ margin: { l: 10, r: 10, t: 10, b: 10 }, legend: { font: { size: 10 } }, showlegend: true }), PLOT_CFG);
    const lenBy = (t, cond) => Math.round(sumBy(walks.filter(p => p.type === t && cond(p)), 'length_m'));
    Plotly.newPlot(elWalk, [
      { type: 'bar', name: 'มีทางลาด', x: walkKeys.map(t => WALK_TYPES[t].label), customdata: walkKeys, y: walkKeys.map(t => lenBy(t, p => p.accessibility === 'ramp')), marker: { color: c.ramp }, hovertemplate: '%{x}<br>มีทางลาด %{y:,} ม.<extra></extra>' },
      { type: 'bar', name: 'ไม่มีทางลาด / ถนน', x: walkKeys.map(t => WALK_TYPES[t].label), customdata: walkKeys, y: walkKeys.map(t => lenBy(t, p => p.accessibility !== 'ramp')), marker: { color: c.none }, hovertemplate: '%{x}<br>%{y:,} ม.<extra></extra>' }
    ], plotLayout({ barmode: 'stack', legend: { orientation: 'h', y: 1.12, font: { size: 10 } }, yaxis: { title: { text: 'เมตร' }, gridcolor: '#f1f5f9' } }), PLOT_CFG);

    // Cross-filter: คลิกกราฟ → กรอง Map + Table พร้อมกัน (คลิกซ้ำ = ยกเลิก)
    elPoi.on('plotly_click', ev => chartFilter(() => { const g = ev.points[0].customdata; state.quick = state.quick === g ? null : g; }));
    elWalk.on('plotly_click', ev => chartFilter(() => {
      const t = ev.points[0].customdata, same = state.layer === 'walkways' && state.type === t;
      state.layer = same ? '' : 'walkways'; state.type = same ? '' : t;
    }));
    plotsReady = true;
    updatePlotHighlight();
  }
  function chartFilter(mutate) {
    mutate();
    if (drawerState === 'full') setDrawer('half');
    setTimeout(() => applyFilters({ fit: true }), 50);
  }
  // ทำให้ส่วนของกราฟที่ไม่ถูกเลือกจางลง + อัปเดตคำอธิบายสำหรับ screen reader
  function updatePlotHighlight() {
    if (!plotsReady) return;
    const c = plotColors();
    Plotly.restyle('plot-poi', { 'marker.colors': [groupKeys.map((g, i) => !state.quick || state.quick === g ? c.poi[i] : hexA(c.poi[i], 0.18))] });
    const wOp = walkKeys.map(t => !(state.layer === 'walkways' && state.type) || state.type === t ? 1 : 0.25);
    Plotly.restyle('plot-walk', { 'marker.opacity': [wOp, wOp], 'marker.color': [c.ramp, c.none] });
    document.getElementById('plot-poi').setAttribute('aria-label', 'กราฟวงแหวนสัดส่วนจุดบริการ: ' + groupKeys.map(g => `${POI_GROUPS[g].label} ${pois.filter(p => POI_TYPES[p.type]?.group === g).length} จุด`).join(', '));
    document.getElementById('plot-walk').setAttribute('aria-label', `กราฟแท่งความยาวเส้นทาง ทางเดินที่มีทางลาด ${fmt(rampLen)} เมตร จากทางเดินเท้าทั้งหมด ${fmt(pedLen)} เมตร`);
  }
  function resizePlots() { if (plotsReady) ['plot-poi', 'plot-walk'].forEach(id => Plotly.Plots.resize(id)); }

  // ----- Trees Inventory table (spec E3) -----
  const treeTable = new DataTable('#tree-table', {
    data: data.trees.features.map(f => f.properties),
    rowId: 'tree_id', pageLength: 6, lengthChange: false, autoWidth: false, order: [[4, 'desc']],
    layout: { topStart: null, topEnd: 'search', bottomStart: 'info', bottomEnd: 'paging' },
    language: DT_LANG,
    columns: [
      { data: 'tree_id', title: 'รหัส', className: 'font-monospace small', render: (d, t, r) => t === 'display' ? `${esc(d)}${r.is_heritage ? ' <span title="ต้นไม้ทรงคุณค่า" aria-label="ต้นไม้ทรงคุณค่า">⭐</span>' : ''}` : d },
      { data: 'common_name', title: 'ชนิดพันธุ์', render: (d, t, r) => t === 'display' ? `<div class="fw-semibold">${esc(d)}</div><div class="fst-italic text-secondary" style="font-size:.7rem">${esc(r.sci_name)}</div>` : `${d} ${r.sci_name}` },
      { data: 'dbh_cm', title: 'DBH (ซม.)', className: 'dt-right' },
      { data: 'height_m', title: 'สูง (ม.)', className: 'dt-right' },
      { data: 'co2_kg', title: 'kgCO₂e', className: 'dt-right fw-semibold', render: (d, t) => t === 'display' ? fmt(d) : d }
    ]
  });
  bindRowZoom(treeTable, 'tree-table');

  /* =====================================================================
   * 11) SHOWCASE — Research & Student Showcase (DataTables + child rows)
   * ===================================================================== */
  const WORK_TYPES = { thesis: 'วิทยานิพนธ์', project: 'โครงงาน', article: 'บทความ', map: 'แผนที่' };
  const showcaseTable = new DataTable('#showcase-table', {
    data: data.showcase.items.filter(r => r.consent_publish !== false), // PDPA: แสดงเฉพาะผลงานที่ยินยอมเผยแพร่
    rowId: 'research_id', pageLength: 8, lengthChange: false, autoWidth: false, order: [[0, 'desc']],
    layout: { topStart: null, topEnd: 'search', bottomStart: 'info', bottomEnd: 'paging' },
    language: DT_LANG,
    columns: [
      { data: 'year', title: 'ปี' },
      { data: 'title_th', title: 'ชื่อผลงาน', render: (d, t, r) => t === 'display' ? `<div class="fw-semibold lh-sm">${esc(d)}</div><div class="text-secondary" style="font-size:.7rem">${esc(r.title_en)}</div>` : `${d} ${r.title_en} ${(r.keywords || []).join(' ')}` },
      { data: 'work_type', title: 'ประเภท', render: (d, t) => t === 'display' ? `<span class="gp-badge bg-primary-subtle text-primary-emphasis">${esc(WORK_TYPES[d] || d)}</span>` : (WORK_TYPES[d] || d) },
      { data: 'author', title: 'ผู้จัดทำ', className: 'small' }
    ]
  });
  document.querySelector('#showcase-table tbody').addEventListener('click', e => {
    const go = e.target.closest('[data-goto]');
    if (go) { setView('explorer'); setTimeout(() => zoomToFeature(go.dataset.goto), 320); return; }
    const tr = e.target.closest('tr');
    const row = tr && showcaseTable.row(tr);
    if (!row || !row.any() || !row.data()) return;
    if (row.child.isShown()) { row.child.hide(); return; }
    const r = row.data();
    row.child(`<div class="p-2 small">
        <p class="mb-2">${esc(r.abstract_th)}</p>
        <div class="d-flex flex-wrap gap-1 mb-2">${(r.keywords || []).map(k => `<span class="gp-badge bg-light text-secondary">#${esc(k)}</span>`).join('')}</div>
        ${records.has(r.related_id) ? `<button class="btn btn-sm btn-primary" data-goto="${esc(r.related_id)}"><i class="fa-solid fa-map-location-dot me-1" aria-hidden="true"></i>ดูพื้นที่บนแผนที่</button>` : ''}
        ${r.doc_url ? `<a class="btn btn-sm btn-outline-secondary ms-1" href="${esc(r.doc_url)}" target="_blank" rel="noopener">เอกสารฉบับเต็ม</a>` : '<span class="text-secondary ms-1">เอกสารฉบับเต็ม: ยังไม่ได้เชื่อม Google Drive</span>'}
      </div>`).show();
  });

  /* =====================================================================
   * 12) UI: Quick-filter pills, Layer list, Selects, Legend, Filter chip
   * ===================================================================== */
  const pillWrap = document.getElementById('filter-pills');
  pillWrap.innerHTML = [
    `<button class="gp-pill" data-quick="" aria-pressed="false"><i class="fa-solid fa-layer-group" aria-hidden="true"></i>ทั้งหมด</button>`,
    ...Object.entries(QUICK).map(([k, q]) => `<button class="gp-pill" data-quick="${k}" aria-pressed="false"><i class="fa-solid ${q.icon}" aria-hidden="true"></i>${q.label}</button>`)
  ].join('');
  pillWrap.addEventListener('click', e => {
    const b = e.target.closest('.gp-pill');
    if (!b) return;
    const q = b.dataset.quick || null;
    state.quick = state.quick === q ? null : q;
    applyFilters({ fit: true });
  });
  function quickColor(k) {
    if (!k) return '#4f46e5';
    if (isCB() && POI_GROUPS[k]) return POI_GROUPS[k].cb;
    return QUICK[k].color;
  }
  function updatePills() {
    pillWrap.querySelectorAll('.gp-pill').forEach(b => {
      const k = b.dataset.quick || null, active = k === state.quick;
      const color = quickColor(k);
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active);
      b.style.background = active ? color : '';
      b.style.color = active && isCB() && POI_GROUPS[k]?.cbFg ? '#000' : '';
      b.querySelector('i').style.color = active ? (isCB() && POI_GROUPS[k]?.cbFg ? '#000' : '#fff') : color;
    });
  }

  // ----- Layer list (Layers panel) -----
  const EXTRA_LAYERS = {
    heat:   { label: 'Carbon Density Heatmap', icon: 'fa-fire', color: '#225ea8', note: 'จากต้นไม้ (Leaflet-heat)' },
    phuket: { label: 'สถานที่รอบวิทยาเขต (Phuket POIs)', icon: 'fa-map-pin', color: '#64748b', note: 'OSM Overpass · โหลดสด' },
    ndvi:   { label: 'NDVI Surface (Sentinel-2/โดรน)', icon: 'fa-satellite', color: '#94a3b8', note: 'รอข้อมูล raster', disabled: true },
    dem:    { label: 'DEM / Slope Surface', icon: 'fa-mountain', color: '#94a3b8', note: 'รอข้อมูล raster', disabled: true }
  };
  const countOf = k => data[k]?.features.length;
  document.getElementById('layer-list').innerHTML = [
    ...Object.entries(LAYER_META).map(([k, m]) => [k, { ...m, note: `${countOf(k)} ฟีเจอร์` }]),
    ...Object.entries(EXTRA_LAYERS)
  ].map(([k, m]) => `
    <div class="gp-layer-row form-switch ${m.disabled ? 'disabled' : ''}">
      <span class="d-grid place-items-center rounded-3 flex-shrink-0" style="width:2rem;height:2rem;display:grid;place-items:center;background:${hexA(m.color, .14)};color:${m.color}" aria-hidden="true"><i class="fa-solid ${m.icon}"></i></span>
      <label class="flex-grow-1 small lh-sm" for="sw-layer-${k}" style="min-width:0">
        <span class="fw-semibold d-block">${esc(m.label)}</span><span class="text-secondary" style="font-size:.7rem" id="note-${k}">${esc(m.note)}</span>
      </label>
      <input class="form-check-input" type="checkbox" role="switch" id="sw-layer-${k}" data-layer="${k}" ${layerOn[k] ? 'checked' : ''} ${m.disabled ? 'disabled' : ''}>
    </div>`).join('');
  document.getElementById('layer-list').addEventListener('change', e => {
    const k = e.target.dataset.layer;
    if (k) setLayerOn(k, e.target.checked);
  });
  function setLayerOn(k, on) {
    layerOn[k] = on;
    const sw = document.getElementById(`sw-layer-${k}`);
    if (sw) sw.checked = on;
    const lyr = k === 'heat' ? heatLayer : k === 'phuket' ? phuketLayer : layerGroups[k];
    if (on) map.addLayer(lyr); else map.removeLayer(lyr);
    if (k === 'phuket' && on && !phuketLoaded) loadPhuketPOIs();
  }

  // ----- Selects ใต้ตาราง (layer → type แบบขึ้นต่อกัน) -----
  const selLayer = document.getElementById('sel-layer'), selType = document.getElementById('sel-type');
  selLayer.innerHTML += Object.entries(LAYER_META).map(([k, m]) => `<option value="${k}">${esc(m.label)}</option>`).join('');
  function typeOptions(layer) {
    const seen = new Map();
    records.forEach(r => { if (!layer || r.layerKey === layer) seen.set(r.row.type, r.row.typeLabel); });
    if (layer === 'trees') { seen.clear(); data.species.species.forEach(s => seen.set(s.species_id, s.thai_name)); }
    return [...seen].sort((a, b) => a[1].localeCompare(b[1], 'th'));
  }
  function syncSelects() {
    selLayer.value = state.layer;
    selType.innerHTML = '<option value="">ทุกประเภท</option>' + typeOptions(state.layer).map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
    selType.value = state.type;
  }
  selLayer.addEventListener('change', e => { state.layer = e.target.value; state.type = ''; applyFilters({ fit: true }); });
  selType.addEventListener('change', e => { state.type = e.target.value; applyFilters({ fit: true }); });
  document.getElementById('btn-reset').addEventListener('click', resetFilters);
  let searchTimer;
  document.getElementById('tbl-search').addEventListener('input', e => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => table.search(e.target.value).draw(), 180);
  });

  function updateFilterChip() {
    const chip = document.getElementById('filter-chip');
    const parts = [];
    if (state.quick) parts.push(QUICK[state.quick]?.label || POI_GROUPS[state.quick]?.label);
    if (state.layer) parts.push(LAYER_META[state.layer].label);
    if (state.type) parts.push(typeOptions(state.layer).find(([v]) => v === state.type)?.[1] || state.type);
    if (state.zone) parts.push(zoneName(state.zone));
    if (table.search()) parts.push(`"${table.search()}"`);
    chip.classList.toggle('d-none', !parts.length);
    chip.querySelector('span').textContent = parts.join(' · ');
  }
  document.getElementById('filter-chip').addEventListener('click', resetFilters);

  // ----- Legend: สร้างจาก config เดียวกับ style function (สัญลักษณ์ตรงกับแผนที่เสมอ) -----
  function renderLegend() {
    const row = (sw, label) => `<div class="d-flex align-items-center gap-2">${sw}<span>${esc(label)}</span></div>`;
    const svgLine = (color, w, dash, extra = '') => `<svg class="legend-swatch" viewBox="0 0 26 14" aria-hidden="true"><line x1="2" y1="7" x2="24" y2="7" stroke="${color}" stroke-width="${Math.min(w, 8)}" stroke-linecap="round" ${dash ? `stroke-dasharray="${dash}"` : ''}/>${extra}</svg>`;
    const box = (fill, stroke, dash) => `<span class="legend-swatch rounded-1" style="background:${hexA(fill, .6)};border:2px ${dash ? 'dashed' : 'solid'} ${stroke}"></span>`;
    const head = t => `<div class="fw-bold text-secondary mt-2" style="font-size:.68rem">${t}</div>`;
    const rows = [
      head('ขอบเขต'),
      row(svgLine('#1e293b', 3, '6 3'), 'ขอบเขตวิทยาเขต'),
      head('อาคาร'),
      ...Object.values(BLDG_TYPES).map(s => row(box(isCB() ? s.cbFill : s.fill, isCB() ? s.cbStroke : s.stroke), s.label)),
      row(box('#cbd5e1', '#475569', true), 'อาคารกำลังปรับปรุง'),
      head('เส้นทาง'),
      ...Object.values(WALK_TYPES).map(w => row(svgLine(isCB() ? w.cb : w.color, w.weight, w.dash), w.label)),
      head('ต้นไม้'),
      row(`<svg class="legend-swatch" viewBox="0 0 26 14" aria-hidden="true"><circle cx="8" cy="7" r="4" fill="${isCB() ? '#009E73' : '#16a34a'}" stroke="#fff"/><circle cx="19" cy="7" r="5.5" fill="${isCB() ? '#009E73' : '#16a34a'}" stroke="#f59e0b" stroke-width="2"/></svg>`, 'ขนาดตาม CO₂e · ขอบทอง = ทรงคุณค่า'),
      head('จุดบริการ'),
      ...Object.values(POI_GROUPS).map(g => row(`<span class="d-grid rounded-circle text-center" style="width:1.2rem;height:1.2rem;display:grid;place-items:center;font-size:.55rem;background:${isCB() ? g.cb : g.color};color:${isCB() && g.cbFg ? '#000' : '#fff'}"><i class="fa-solid ${g.icon}" aria-hidden="true"></i></span>`, g.label))
    ];
    document.getElementById('legend-body').innerHTML = rows.join('');
  }
  renderLegend();
  const legendEl = document.getElementById('legend');
  const toggleLegend = (show = legendEl.classList.contains('d-none')) => {
    legendEl.classList.toggle('d-none', !show);
    document.getElementById('btn-legend').setAttribute('aria-pressed', show);
  };
  document.getElementById('btn-legend').addEventListener('click', () => toggleLegend());
  document.getElementById('legend-close').addEventListener('click', () => toggleLegend(false));

  /* =====================================================================
   * 13) SLIDING BOTTOM DRAWER + BOTTOM NAVIGATION (5 เมนูตามข้อกำหนด)
   * ===================================================================== */
  const drawer = document.getElementById('drawer');
  let drawerState = 'closed', drawerOffset = null;
  const PANELS = {
    layers:    { title: 'ชั้นข้อมูล (Layers)', sub: 'เปิด/ปิดชั้นข้อมูล และแตะแถวในตารางเพื่อซูมไปยังฟีเจอร์' },
    analytics: { title: 'สถิติและคาร์บอน', sub: 'แตะกราฟเพื่อกรองแผนที่และตารางพร้อมกัน' },
    showcase:  { title: 'คลังผลงาน (Showcase)', sub: 'งานวิจัย โครงงาน และแผนที่ของนักศึกษาและบุคลากร' },
    about:     { title: 'เกี่ยวกับโครงการ', sub: 'PSU GeoPulse · การเข้าถึง · แหล่งข้อมูล' }
  };
  function drawerPositions() {
    const H = drawer.offsetHeight;
    const frameH = document.querySelector('.gp-mapapp')?.clientHeight || window.innerHeight;   // ความสูงกรอบแผนที่ (ไม่รวมส่วนหัวเว็บ)
    return { full: 0, half: Math.max(0, H - Math.round(frameH * 0.5)), closed: H };
  }
  function drawerVisibleHeight() { const H = drawer.offsetHeight; return Math.max(0, H - (drawerOffset ?? H)); }
  function moveDrawer(px, animate = true) {
    drawerOffset = px;
    drawer.style.transition = animate ? 'transform .32s cubic-bezier(.2,.8,.2,1)' : 'none';
    drawer.style.transform = `translateY(${px}px)`;
  }
  function setDrawer(s) {
    drawerState = s;
    moveDrawer(drawerPositions()[s]);
    drawer.setAttribute('aria-hidden', s === 'closed');
    if (s === 'closed') highlightNav('explorer');
  }
  function showPanel(name) {
    Object.keys(PANELS).forEach(k => document.getElementById(`panel-${k}`).classList.toggle('d-none', k !== name));
    document.getElementById('drawer-title').textContent = PANELS[name].title;
    document.getElementById('drawer-sub').textContent = PANELS[name].sub;
    if (name === 'analytics') {
      if (!plotsReady) requestAnimationFrame(renderPlots); else requestAnimationFrame(resizePlots);
      treeTable.columns.adjust();
    }
  }
  function highlightNav(view) {
    document.querySelectorAll('.gp-nav-btn').forEach(b => {
      if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }
  // สลับมุมมองหลัก: explorer | layers | analytics | showcase | about
  function setView(view) {
    highlightNav(view);
    if (view === 'explorer') { setDrawer('closed'); return; }
    showPanel(view);
    if (drawerState === 'closed') setDrawer('half');
  }
  document.querySelectorAll('.gp-nav-btn[data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
  document.getElementById('drawer-close').addEventListener('click', () => setView('explorer'));

  // ---- Drag gesture บน handle (Pointer Events: touch + mouse) ----
  (function enableDrawerDrag() {
    const handle = document.getElementById('drawer-handle');
    let startY = 0, startOffset = 0, dragging = false, moved = false;
    handle.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      dragging = true; moved = false;
      startY = e.clientY; startOffset = drawerOffset ?? drawerPositions().closed;
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dy = e.clientY - startY;
      if (Math.abs(dy) > 5) moved = true;
      moveDrawer(Math.min(drawerPositions().closed, Math.max(0, startOffset + dy)), false);
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      if (!moved) { setDrawer(drawerState === 'full' ? 'half' : 'full'); return; }
      const pos = drawerPositions();
      setDrawer(Object.entries(pos).sort((a, b) => Math.abs(a[1] - drawerOffset) - Math.abs(b[1] - drawerOffset))[0][0]);
      if (drawerState !== 'closed') requestAnimationFrame(resizePlots);
    };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  })();

  /* =====================================================================
   * 14) ACCESSIBILITY — ขนาดตัวอักษร 3 ระดับ, High Contrast, Colorblind (บันทึกใน localStorage)
   * ===================================================================== */
  const A11Y_KEY = 'gp.a11y';
  const a11y = (() => { try { return { font: 100, hc: false, cb: false, ...JSON.parse(GP.Store.get('prefs', A11Y_KEY) || '{}') }; } catch { return { font: 100, hc: false, cb: false }; } })();
  // ลิงก์ตั้งค่าการเข้าถึงได้ทาง URL เช่น ?a11y=hc,cb,150 (ใช้สาธิต/แชร์ให้ผู้ใช้ที่ต้องการ)
  const a11yParam = new URLSearchParams(location.search).get('a11y');
  if (a11yParam != null) {
    const opts = a11yParam.split(',');
    Object.assign(a11y, { hc: opts.includes('hc'), cb: opts.includes('cb'), font: [125, 150].find(f => opts.includes(String(f))) || 100 });
  }
  // บันทึกผ่าน GP.Store: เคารพความยินยอมหมวดการตั้งค่า (PDPA)
  function saveA11y() { GP.Store.set('prefs', A11Y_KEY, JSON.stringify(a11y)); }
  function applyA11y() {
    document.documentElement.style.fontSize = `${a11y.font}%`;
    document.body.classList.toggle('hc', a11y.hc);
    document.body.classList.toggle('cb', a11y.cb);
    document.querySelectorAll('[data-font]').forEach(b => {
      const on = +b.dataset.font === a11y.font;
      b.setAttribute('aria-pressed', on);
      b.classList.toggle('active', on);
    });
    document.getElementById('sw-contrast').checked = a11y.hc;
    document.getElementById('sw-colorblind').checked = a11y.cb;
    // วาดสัญลักษณ์ใหม่ตาม palette ปัจจุบัน
    records.forEach(rec => {
      if (rec.layerKey === 'pois') rec.layer.setIcon(poiIcon(rec.feature.properties));
      else if (!rec.blinkTimer) rec.layer.setStyle(baseStyle(rec));
    });
    renderLegend();
    updatePills();
    table.rows().invalidate('data').draw(false);
    if (plotsReady) {
      ['plot-poi', 'plot-walk'].forEach(id => Plotly.relayout(id, { 'font.color': a11y.hc ? '#fff' : '#475569' }));
      updatePlotHighlight();
    }
    requestAnimationFrame(syncLayout);
  }
  document.querySelectorAll('[data-font]').forEach(b => b.addEventListener('click', () => { a11y.font = +b.dataset.font; saveA11y(); applyA11y(); }));
  document.getElementById('sw-contrast').addEventListener('change', e => { a11y.hc = e.target.checked; saveA11y(); applyA11y(); });
  document.getElementById('sw-colorblind').addEventListener('change', e => { a11y.cb = e.target.checked; saveA11y(); applyA11y(); });
  document.getElementById('btn-a11y').addEventListener('click', () => {
    setView('about');
    setDrawer('full');
    setTimeout(() => document.getElementById('a11y-settings').scrollIntoView({ behavior: 'smooth' }), 340);
  });

  /* =====================================================================
   * 15) EXTERNAL APIs — Open-Meteo (สภาพอากาศกะทู้) + Overpass (สถานที่รอบวิทยาเขต)
   * ===================================================================== */
  const WMO = c => c === 0 ? ['ท้องฟ้าแจ่มใส', 'fa-sun'] : c <= 3 ? ['มีเมฆบางส่วน', 'fa-cloud-sun'] : c <= 48 ? ['หมอก', 'fa-smog']
    : c <= 67 ? ['ฝนตก', 'fa-cloud-rain'] : c <= 82 ? ['ฝนตกเป็นช่วง', 'fa-cloud-showers-heavy'] : ['พายุฝนฟ้าคะนอง', 'fa-cloud-bolt'];
  const compass = deg => ['เหนือ (N)', 'ตะวันออกเฉียงเหนือ (NE)', 'ตะวันออก (E)', 'ตะวันออกเฉียงใต้ (SE)', 'ใต้ (S)', 'ตะวันตกเฉียงใต้ (SW)', 'ตะวันตก (W)', 'ตะวันตกเฉียงเหนือ (NW)'][Math.round(deg / 45) % 8];
  async function loadWeather() {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=7.894&longitude=98.353&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code&timezone=Asia%2FBangkok';
    try {
      const w = (await fetchJSON(url)).current;
      const [desc, icon] = WMO(w.weather_code);
      const dirShort = compass(w.wind_direction_10m).match(/\((\w+)\)/)[1];
      document.getElementById('hl-weather').innerHTML = `<i class="fa-solid ${icon}" aria-hidden="true"></i>${fmt(w.temperature_2m, 1)}°C · ${w.relative_humidity_2m}% · ลม ${dirShort} ${fmt(w.wind_speed_10m)} กม./ชม.`;
      document.getElementById('weather-card').innerHTML = `
        <div class="d-flex align-items-center gap-2 mb-1"><i class="fa-solid ${icon} fs-4 text-primary" aria-hidden="true"></i><b>${desc}</b></div>
        อุณหภูมิ ${fmt(w.temperature_2m, 1)}°C · ความชื้นสัมพัทธ์ ${w.relative_humidity_2m}%<br>
        ลมจากทิศ${compass(w.wind_direction_10m)} ${fmt(w.wind_speed_10m)} กม./ชม.
        <div class="text-secondary mt-1" style="font-size:.7rem">อัปเดต ${esc(w.time.slice(11))} น. · ข้อมูลจาก Open-Meteo.com</div>`;
    } catch (err) {
      console.warn('Open-Meteo:', err);
      const off = !navigator.onLine;
      document.getElementById('hl-weather').innerHTML = `<i class="fa-solid fa-cloud" aria-hidden="true"></i>${off ? 'ออฟไลน์: ไม่มีข้อมูลสภาพอากาศ' : 'สภาพอากาศไม่พร้อมใช้งาน'}`;
      document.getElementById('weather-card').textContent = 'สภาพอากาศเป็นข้อมูลสด ต้องเชื่อมต่ออินเทอร์เน็ต (ส่วนอื่นของแผนที่ใช้งาน offline ได้)';
    }
  }
  loadWeather();
  setInterval(loadWeather, 15 * 60 * 1000);

  // Phuket POIs (H5) จาก OpenStreetMap ผ่าน Overpass API — โหลดเมื่อเปิดชั้นข้อมูลครั้งแรก
  const phuketLayer = L.markerClusterGroup({ maxClusterRadius: 50, showCoverageOnHover: false });
  let phuketLoaded = false;
  const EXT_CATS = [
    [t => t.shop === 'laundry', 'laundry', 'ร้านซักรีด'], [t => t.amenity === 'car_wash', 'car_wash', 'คาร์แคร์/ล้างรถ'],
    [t => t.tourism === 'attraction', 'tourist_attractions', 'สถานที่ท่องเที่ยว'], [t => ['hotel', 'guest_house', 'hostel'].includes(t.tourism), 'hotels', 'ที่พัก/โรงแรม'],
    [t => ['restaurant', 'fast_food', 'cafe'].includes(t.amenity), 'food', 'ร้านอาหาร/คาเฟ่'], [t => ['convenience', 'supermarket'].includes(t.shop), 'shops', 'ร้านค้า'],
    [t => ['pharmacy', 'hospital', 'clinic'].includes(t.amenity), 'health', 'สุขภาพ'], [t => ['bank', 'atm'].includes(t.amenity), 'bank', 'ธนาคาร/ATM'],
    [t => t.amenity === 'fuel', 'fuel', 'ปั๊มน้ำมัน']
  ];
  async function loadPhuketPOIs() {
    phuketLoaded = true;
    const note = document.getElementById('note-phuket');
    note.textContent = 'กำลังโหลดสถานที่รอบวิทยาเขต…';
    const [lat, lng] = CAMPUS_CENTER, around = `(around:1500,${lat},${lng})`;
    const q = `[out:json][timeout:25];(node${around}[amenity~"^(restaurant|fast_food|cafe|pharmacy|hospital|clinic|bank|atm|fuel|car_wash)$"];node${around}[shop~"^(convenience|supermarket|laundry)$"];node${around}[tourism~"^(hotel|guest_house|hostel|attraction)$"];);out body 400;`;
    try {
      // ใช้ snapshot ในเครื่องก่อน (ใช้ได้ offline) → ไม่มีไฟล์จึงเรียก Overpass สด
      let elements, source;
      try {
        const snap = await fetchJSON(DATA_DIR + 'phuket_pois_snapshot.json');
        elements = snap.elements; source = `OSM snapshot ${snap.metadata?.snapshot || ''}`;
      } catch {
        const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        elements = (await res.json()).elements; source = 'OSM Overpass (สด)';
      }
      const ring = boundaryF.geometry.coordinates[0];
      const markers = elements
        .filter(e => !pointInRing([e.lon, e.lat], ring)) // ตัดจุดที่อยู่ในวิทยาเขต (มีชั้นข้อมูลของเราแล้ว)
        .map(e => {
          const t = e.tags || {}, cat = EXT_CATS.find(([m]) => m(t)) || [null, 'other', 'อื่น ๆ'];
          return L.circleMarker([e.lat, e.lon], { radius: 6, color: '#fff', weight: 2, fillColor: '#64748b', fillOpacity: 0.9 })
            .bindPopup(`<div class="p-2 small"><div class="fw-bold">${esc(t.name || t['name:en'] || '(ไม่มีชื่อใน OSM)')}</div>
              <div class="text-secondary">${esc(cat[2])} · <span class="font-monospace">${esc(cat[1])}</span></div>
              <a href="https://www.openstreetmap.org/node/${e.id}" target="_blank" rel="noopener">ดูใน OpenStreetMap</a></div>`);
        });
      phuketLayer.addLayers(markers);
      note.textContent = `${markers.length} จุด ในรัศมี 1.5 กม. · ${source}`;
      toast(`โหลดสถานที่รอบวิทยาเขต ${markers.length} จุด`);
    } catch (err) {
      phuketLoaded = false;
      note.textContent = 'โหลดไม่สำเร็จ แตะสวิตช์อีกครั้งเพื่อลองใหม่';
      toast('โหลด Overpass ไม่สำเร็จ: ' + err.message, 4500);
      setLayerOn('phuket', false);
    }
  }

  /* =====================================================================
   * 16) FLOATING CONTROLS — Geolocation, Extent, Basemap, Zoom
   * ===================================================================== */
  const toastEl = document.getElementById('toast');
  let toastTimer;
  function toast(msg, ms = 3500) {
    toastEl.textContent = msg;
    toastEl.style.opacity = 1;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.opacity = 0; }, ms);
  }

  let userMarker, userCircle;
  document.getElementById('btn-locate').addEventListener('click', () => {
    if (!navigator.geolocation) return toast('เบราว์เซอร์นี้ไม่รองรับ Geolocation');
    toast('กำลังระบุตำแหน่ง…');
    map.locate({ setView: false, enableHighAccuracy: true, timeout: 12000 });
  });
  map.on('locationfound', e => {
    const ll = e.latlng;
    if (userMarker) { userMarker.setLatLng(ll); userCircle.setLatLng(ll).setRadius(e.accuracy); }
    else {
      userCircle = L.circle(ll, { radius: e.accuracy, color: '#2563eb', weight: 1, fillOpacity: 0.12 }).addTo(map);
      userMarker = L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="user-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), zIndexOffset: 1000, title: 'ตำแหน่งของคุณ' }).addTo(map);
    }
    // Spatial query: หา AED/จุดปฐมพยาบาลที่ใกล้ที่สุด (Nearest-neighbour ด้วย Haversine)
    const here = [ll.lng, ll.lat];
    const distCampus = haversine(here, [CAMPUS_CENTER[1], CAMPUS_CENTER[0]]);
    let nearest = null;
    data.pois.features.forEach(f => {
      if (POI_TYPES[f.properties.type]?.group !== 'health') return;
      const d = haversine(here, f.geometry.coordinates);
      if (!nearest || d < nearest.d) nearest = { d, p: f.properties };
    });
    if (distCampus > 2000) {
      map.flyTo(ll, 16);
      toast(`คุณอยู่นอกวิทยาเขต (ห่าง ${fmt(distCampus / 1000, 1)} กม.) · ความแม่นยำ ±${fmt(e.accuracy)} ม.`, 5000);
    } else {
      map.flyTo(ll, 18);
      toast(`AED/ปฐมพยาบาลใกล้สุด: ${nearest.p.name_th} (${fmt(nearest.d)} ม.)`, 5000);
    }
  });
  map.on('locationerror', e => toast('ระบุตำแหน่งไม่ได้: ' + (e.message || 'ไม่ได้รับอนุญาต'), 4500));

  document.getElementById('btn-extent').addEventListener('click', fitToVisible);
  document.getElementById('btn-zoom-in').addEventListener('click', () => map.zoomIn());
  document.getElementById('btn-zoom-out').addEventListener('click', () => map.zoomOut());
  document.getElementById('btn-basemap').addEventListener('click', e => {
    map.removeLayer(BASEMAPS[currentBase]);
    currentBase = currentBase === 'street' ? 'imagery' : 'street';
    BASEMAPS[currentBase].addTo(map);
    const btn = e.currentTarget, img = currentBase === 'imagery';
    btn.setAttribute('aria-pressed', img);
    btn.setAttribute('aria-label', img ? 'สลับแผนที่ฐานเป็นแผนที่ถนน' : 'สลับแผนที่ฐานเป็นภาพดาวเทียม');
    btn.innerHTML = `<i class="fa-solid ${img ? 'fa-map' : 'fa-satellite'}" aria-hidden="true"></i>`;
    // ภาพดาวเทียมต้องใช้อินเทอร์เน็ต (เงื่อนไข Esri ไม่อนุญาตให้เก็บ tile ไว้ใช้ offline) → แจ้งว่ากำลังแสดงแผนที่ฐานในเครื่องแทน
    toast(img ? (navigator.onLine && tileErrors < 3 ? 'แผนที่ฐาน: ภาพดาวเทียม' : 'ภาพดาวเทียมต้องเชื่อมต่ออินเทอร์เน็ต · แสดงแผนที่ฐานในเครื่องแทน') : 'แผนที่ฐาน: OpenStreetMap', 2500);
  });

  /* =====================================================================
   * 17) LAYOUT SYNC + INIT
   * ===================================================================== */
  function syncLayout() {
    document.documentElement.style.setProperty('--nav-h', document.getElementById('bottom-nav').offsetHeight + 'px');
    const top = headerHeight() + 8 + 'px';
    ['fab-stack', 'legend', 'toast'].forEach(id => { document.getElementById(id).style.top = top; });
    map.invalidateSize();
    moveDrawer(drawerPositions()[drawerState], false);
  }
  window.addEventListener('resize', syncLayout);

  applyA11y();      // ใช้การตั้งค่าการเข้าถึงที่บันทึกไว้ (เรียก syncLayout ภายใน)
  syncLayout();
  syncSelects();
  syncFromTable();  // วาดฟีเจอร์ชุดแรกตามผลของตาราง
  map.fitBounds(records.get('CB-01').bounds, { paddingTopLeft: [16, headerHeight() + 8], paddingBottomRight: [60, 16], maxZoom: 18 });

  // Deep link: index.html#layers | #analytics | #showcase | #about เปิดแผงนั้นทันที (แชร์ลิงก์ได้)
  const openFromHash = () => {
    const v = location.hash.slice(1);
    if (PANELS[v]) { setView(v); setDrawer('full'); } else if (v === 'explorer') setView('explorer');
  };
  window.addEventListener('hashchange', openFromHash);
  openFromHash();

  // Deep link ข้ามหน้า (รอบที่ 3): map.html?filter=<quick_key> | map.html?focus=<feature_id>
  const qs = new URLSearchParams(location.search);
  const qFilter = qs.get('filter'), qFocus = qs.get('focus');
  if (qFilter && QUICK[qFilter]) document.querySelector(`.gp-pill[data-quick="${qFilter}"]`)?.click();
  if (qFocus) {
    if (records.has(qFocus)) setTimeout(() => zoomToFeature(qFocus), 400);
    else toast('ไม่พบฟีเจอร์ ' + qFocus + ' บนแผนที่', 3500);
  }
}
