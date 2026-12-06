"""
สร้างชั้นข้อมูล GeoJSON ของ PSU GeoPulse → assets/data/
------------------------------------------------------------------
- Geometry จริงจาก OpenStreetMap (© OpenStreetMap contributors, ODbL)
  snapshot: tools/osm_campus_snapshot.json (ดึงผ่าน Overpass API 2026-10-16)
    * campus_boundaries            ← way 316508940 (amenity=university)
    * campus_buildings             ← way[building] ภายในวิทยาเขต
    * campus_walkway_accessibilities ← way[highway] (footway / ถนนภายใน)
- ข้อมูลสมมติ (mock) สำหรับสาธิต — ต้องแทนที่ด้วยข้อมูลสำรวจจริงจาก QGIS/GeoPackage:
    * attribute ที่ OSM ไม่มี (accessibility, ทางมีหลังคา, จำนวนชั้นที่ไม่ระบุ)
    * campus_poi_facilities, green_zones, trees_inventory, species_master
- ชื่อฟิลด์ snake_case ภาษาอังกฤษตามข้อกำหนดโครงการ (I2 Core Rules)
- Primary key ไม่ขึ้นกับลำดับแถว: อาคาร/เส้นทางใช้ osm_id, mock ใช้รหัสคงที่

รัน:  python3 tools/build_mock_data.py   (จาก root ของโปรเจกต์, ใช้แค่ stdlib)
"""
import json, math, random, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'data'
OSM = json.loads((ROOT / 'tools' / 'osm_campus_snapshot.json').read_text(encoding='utf-8'))
random.seed(20261016)  # ให้ผล mock เหมือนเดิมทุกครั้งที่รัน

# ---------------------------------------------------------------- geometry helpers
def ring_of(el):
    pts = [[round(p['lon'], 7), round(p['lat'], 7)] for p in el['geometry']]
    if pts[0] != pts[-1]:
        pts.append(pts[0])
    return pts

def line_of(el):
    return [[round(p['lon'], 7), round(p['lat'], 7)] for p in el['geometry']]

def pip(pt, ring):
    """point-in-polygon (ray casting) — pt=[lng,lat]"""
    x, y = pt
    inside = False
    for i in range(len(ring) - 1):
        x1, y1 = ring[i]; x2, y2 = ring[i + 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside

def centroid(pts):
    pts = pts[:-1] if pts[0] == pts[-1] else pts
    return [sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)]

def seg_intersect(a, b, c, d):
    def ccw(p, q, r):
        return (r[1] - p[1]) * (q[0] - p[0]) > (q[1] - p[1]) * (r[0] - p[0])
    return ccw(a, c, d) != ccw(b, c, d) and ccw(a, b, c) != ccw(a, b, d)

def polys_overlap(r1, r2):
    if any(pip(p, r2) for p in r1[:-1]) or any(pip(p, r1) for p in r2[:-1]):
        return True
    return any(seg_intersect(r1[i], r1[i + 1], r2[j], r2[j + 1])
               for i in range(len(r1) - 1) for j in range(len(r2) - 1))

def feature(props, geom):
    return {'type': 'Feature', 'properties': props, 'geometry': geom}

def write(name, features, meta):
    fc = {'type': 'FeatureCollection', 'name': name,
          'crs': {'type': 'name', 'properties': {'name': 'urn:ogc:def:crs:OGC:1.3:CRS84'}},
          'metadata': meta, 'features': features}
    j = json.dumps
    txt = ('{\n  "type": "FeatureCollection",\n  "name": %s,\n  "crs": %s,\n  "metadata": %s,\n  "features": [\n' %
           (j(name), j(fc['crs']), j(meta, ensure_ascii=False)) +
           ',\n'.join('    {"type": "Feature", "properties": %s,\n     "geometry": %s}' %
                      (j(f['properties'], ensure_ascii=False), j(f['geometry'])) for f in features) +
           '\n  ]\n}\n')
    (OUT / f'{name}.geojson').write_text(txt, encoding='utf-8')
    print(f'{name}: {len(features)} features')

OSM_META = {'source': 'OpenStreetMap contributors (ODbL)', 'snapshot': '2026-10-16', 'mock_attributes': True}
MOCK_META = {'source': 'mock data for demo — replace with QGIS GeoPackage export', 'snapshot': '2026-10-16'}
els = OSM['elements']
by_id = {e['id']: e for e in els}

# ---------------------------------------------------------------- 1) campus_boundaries
boundary = ring_of(by_id[316508940])
write('campus_boundaries', [feature({
    'boundary_id': 'CB-01', 'osm_id': 316508940,
    'name': 'มหาวิทยาลัยสงขลานครินทร์ วิทยาเขตภูเก็ต',
    'name_en': 'Prince of Songkla University, Phuket Campus',
    'area_km2': None, 'perimeter_m': None,  # คำนวณจาก geometry ในแอป
    'source': 'osm'}, {'type': 'Polygon', 'coordinates': [boundary]})], OSM_META)

# ---------------------------------------------------------------- 2) campus_buildings
BLDG_NAMES = {  # osm_id: (name_th, name_en, bldg_type)
    627751851: ('ตึกอธิการบดี', 'President Office Building', 'admin'),
    316508943: ('อาคาร 1', '1st Building', 'academic'),
    316508944: ('อาคาร 1A', '1st Building (1A)', 'academic'),
    316508946: ('อาคาร 2', '2nd Building', 'academic'),
    316508949: ('อาคาร 3', '3rd Building', 'academic'),
    316508948: ('อาคาร 5 (A)', '5th Building (A)', 'academic'),
    316508934: ('อาคาร 6', '6th Building', 'academic'),
    316508941: ('หอประชุม', 'Auditorium', 'academic'),
    316508947: ('ม.อ.ลอดจ์', 'PSU Lodge', 'residential'),
    316508950: ('หอพักบุคลากร', 'Lecturers Dormitory', 'residential'),
    1327934270: ('หอพักบุคลากร', 'Lecturers Dormitory', 'residential'),
    1327934271: ('หอพักบุคลากร', 'Lecturers Dormitory', 'residential'),
    316508953: ('หอพักนักศึกษา 1 (ชาย)', 'Dormitory I (Male)', 'residential'),
    316508954: ('หอพักนักศึกษา 2 (หญิง)', 'Dormitory II (Female)', 'residential'),
    316508955: ('หอพักนักศึกษา 3 (หญิง)', 'Dormitory III (Female)', 'residential'),
    627743985: ('ศูนย์กีฬา ม.อ.ภูเก็ต', 'Sports Complex PSU Phuket', 'sports'),
    316508932: ('โรงยิมเนเซียม', 'Gymnasium', 'sports'),
}
DEFAULT_FLOORS = {'admin': 4, 'academic': 4, 'residential': 4, 'sports': 2, 'other': 2}
buildings = []
for e in sorted((e for e in els if e['type'] == 'way' and 'building' in e.get('tags', {})), key=lambda e: e['id']):
    t = e['tags']
    name_th, name_en, btype = BLDG_NAMES.get(e['id'], ('อาคาร (ไม่ระบุชื่อใน OSM)', 'Unnamed building', 'other'))
    lv = t.get('building:levels')
    buildings.append(feature({
        'bldg_id': f"BLD-{e['id']}", 'osm_id': e['id'], 'name_th': name_th, 'name_en': name_en,
        'bldg_type': btype, 'floor_count': int(lv) if lv else DEFAULT_FLOORS[btype],
        'floor_src': 'osm' if lv else 'estimated', 'area_sqm': None,
        'status': 'maintenance' if e['id'] == 316508949 else 'active', 'source': 'osm'},
        {'type': 'Polygon', 'coordinates': [ring_of(e)]}))
write('campus_buildings', buildings, OSM_META)
bldg_rings = [b['geometry']['coordinates'][0] for b in buildings]
bldg_by_osm = {b['properties']['osm_id']: b for b in buildings}

# ---------------------------------------------------------------- 3) campus_walkway_accessibilities
COVERED = {316508937, 316508938, 627755626, 627749762}   # mock: ทางเดินมีหลังคาเชื่อมอาคาร
RAMP = {316508936, 316508939, 627751858, 627755625, 627749763, 316508937, 316508938, 627755626}
walks = []
for e in sorted((e for e in els if e['type'] == 'way' and 'highway' in e.get('tags', {})), key=lambda e: e['id']):
    hw = e['tags']['highway']
    if hw == 'tertiary':
        continue  # ถนนสาธารณะนอกวิทยาเขต
    coords = line_of(e)
    if not pip(centroid(coords), boundary):
        continue
    wtype = 'covered_walkway' if e['id'] in COVERED else ('footway' if hw == 'footway' else 'road')
    walks.append(feature({
        'id': f"WLK-{e['id']}", 'osm_id': e['id'], 'type': wtype,
        'name': e['tags'].get('name', ''), 'length_m': None,
        'accessibility': 'ramp' if e['id'] in RAMP else ('none' if wtype != 'road' else 'road'),
        'remark': 'ข้อมูล accessibility เป็นค่าสมมติ' if wtype != 'road' else '',
        'photo': '', 'source': 'osm'}, {'type': 'LineString', 'coordinates': coords}))
write('campus_walkway_accessibilities', walks, OSM_META)

# ---------------------------------------------------------------- 4) green_zones (mock — วาดจากภาพดาวเทียม)
ZONES = [
    ('Zone-Forest', 'ป่าเชิงเขาฝั่งตะวันตกเฉียงใต้', 'South-west Hillside Forest', 'forest',
     [[98.35010, 7.89172], [98.35036, 7.89170], [98.35050, 7.89205], [98.35070, 7.89290], [98.35058, 7.89315],
      [98.35046, 7.89282]]),
    ('Zone-Green', 'สวนสระอโนดาษ', 'Anodat Pond Garden', 'park',
     [[98.35080, 7.89205], [98.35140, 7.89205], [98.35165, 7.89255], [98.35125, 7.89295],
      [98.35080, 7.89290]]),
    ('Zone-Admin', 'ลานหญ้าวงเวียนหน้าตึกอธิการบดี', 'Roundabout Lawn', 'lawn',
     [[98.35265, 7.89475], [98.35330, 7.89470], [98.35360, 7.89505], [98.35335, 7.89545],
      [98.35270, 7.89545], [98.35245, 7.89510]]),
    ('Zone-Central', 'สวนกลางลานกิจกรรม', 'Central Activity Garden', 'park',
     [[98.35300, 7.89235], [98.35340, 7.89222], [98.35352, 7.89265], [98.35310, 7.89285],
      [98.35298, 7.89268]]),
    ('Dorm-Zone', 'สวนหอพักนักศึกษา', 'Student Dorm Garden', 'park',
     [[98.35400, 7.89225], [98.35445, 7.89215], [98.35460, 7.89255], [98.35420, 7.89270]]),
]
zone_feats, zone_rings = [], {}
for code, th, en, ztype, ring in ZONES:
    ring = ring + [ring[0]]
    zone_rings[code] = ring
    out = [p for p in ring if not pip(p, boundary)]
    hits = [b['properties']['name_en'] for b, r in zip(buildings, bldg_rings) if polys_overlap(ring, r)]
    if out or hits:
        print(f'  ! {code}: {len(out)} vertex outside boundary; overlaps buildings: {hits}')
    zone_feats.append(feature({
        'zone_code': code, 'zone_name': th, 'zone_name_en': en, 'zone_type': ztype,
        'area_sqm': None, 'total_trees': None, 'total_carbon_tons': None, 'carbon_density_ton_ha': None,
        'zone_image': '', 'source': 'mock'}, {'type': 'Polygon', 'coordinates': [ring]}))
write('green_zones', zone_feats, MOCK_META)

# ---------------------------------------------------------------- 5) species_master (mock, ค่า wood density โดยประมาณ)
SPECIES = [
    ('SP-001', 'ยางนา', 'Dipterocarpus alatus', 'Yang tree', 'Dipterocarpaceae', 0.65),
    ('SP-002', 'ประดู่บ้าน', 'Pterocarpus indicus', 'Burmese rosewood', 'Fabaceae', 0.60),
    ('SP-003', 'หูกวาง', 'Terminalia catappa', 'Indian almond', 'Combretaceae', 0.59),
    ('SP-004', 'จามจุรี', 'Samanea saman', 'Rain tree', 'Fabaceae', 0.49),
    ('SP-005', 'ราชพฤกษ์', 'Cassia fistula', 'Golden shower', 'Fabaceae', 0.71),
    ('SP-006', 'มะฮอกกานี', 'Swietenia macrophylla', 'Big-leaf mahogany', 'Meliaceae', 0.52),
    ('SP-007', 'ตีนเป็ด', 'Alstonia scholaris', 'Devil tree', 'Apocynaceae', 0.38),
    ('SP-008', 'ตะแบกนา', 'Lagerstroemia floribunda', 'Thai crape myrtle', 'Lythraceae', 0.65),
    ('SP-009', 'สนทะเล', 'Casuarina equisetifolia', 'Coast she-oak', 'Casuarinaceae', 0.81),
    ('SP-010', 'มะขาม', 'Tamarindus indica', 'Tamarind', 'Fabaceae', 0.77),
]
species = [{'species_id': s[0], 'thai_name': s[1], 'sci_name': s[2], 'common_name': s[3],
            'family': s[4], 'wood_density': s[5]} for s in SPECIES]
(OUT / 'species_master.json').write_text(json.dumps({
    'metadata': {**MOCK_META, 'note': 'wood_density (g/cm3) เป็นค่าโดยประมาณ ควรตรวจกับ Global Wood Density Database'},
    'species': species}, ensure_ascii=False, indent=1), encoding='utf-8')
print('species_master:', len(species))

# ---------------------------------------------------------------- 6) trees_inventory (mock — สุ่มจุดภายในโซน)
ZONE_TREES = {  # จำนวนต้น, ชนิดพันธุ์ที่พบบ่อยในโซน
    'Zone-Forest': (18, ['SP-001', 'SP-002', 'SP-006', 'SP-007', 'SP-008']),
    'Zone-Green': (10, ['SP-003', 'SP-004', 'SP-005', 'SP-009']),
    'Zone-Admin': (8, ['SP-004', 'SP-005', 'SP-002', 'SP-010']),
    'Zone-Central': (10, ['SP-001', 'SP-006', 'SP-007', 'SP-008']),
    'Dorm-Zone': (6, ['SP-003', 'SP-010', 'SP-009']),
}
water_rings = [ring_of(e) for e in els if e['type'] == 'way' and e.get('tags', {}).get('natural') == 'water']
trees, n = [], 0
for code, (count, sp_pool) in ZONE_TREES.items():
    ring = zone_rings[code]
    xs = [p[0] for p in ring]; ys = [p[1] for p in ring]
    placed = []
    while len(placed) < count:
        pt = [random.uniform(min(xs), max(xs)), random.uniform(min(ys), max(ys))]
        if not pip(pt, ring) or any(pip(pt, r) for r in water_rings + bldg_rings):
            continue
        if any(math.dist(pt, q) < 0.00004 for q in placed):  # เว้นระยะ ~4 ม.
            continue
        placed.append(pt)
    for pt in placed:
        n += 1
        dbh = round(random.uniform(18, 95) if code == 'Zone-Forest' else random.uniform(12, 75), 1)
        height = round(max(5, min(32, 3.5 + 0.28 * dbh + random.uniform(-2.5, 2.5))), 1)
        sp = random.choice(sp_pool)
        trees.append(feature({
            'tree_id': f'A{n:04d}', 'species_id': sp,
            'common_name': next(s['thai_name'] for s in species if s['species_id'] == sp),
            'dbh_cm': dbh, 'height_m': height, 'is_heritage': False,
            'health': random.choice(['good'] * 6 + ['fair'] * 2 + ['poor']),
            'survey_date': f'2026-{random.randint(6, 9):02d}-{random.randint(1, 28):02d}',
            'latitude': round(pt[1], 6), 'longitude': round(pt[0], 6),
            'zone_code': None,  # คำนวณด้วย point-in-polygon ในแอป
            'overall_image': '', 'source': 'mock'},
            {'type': 'Point', 'coordinates': [round(pt[0], 6), round(pt[1], 6)]}))
for t in sorted(trees, key=lambda f: -f['properties']['dbh_cm'])[:5]:
    t['properties']['is_heritage'] = True   # 5 ต้นใหญ่สุด = ต้นไม้ทรงคุณค่า
write('trees_inventory', trees, MOCK_META)

# ---------------------------------------------------------------- 7) campus_poi_facilities (mock ตำแหน่งอิงอาคาร/โหนด OSM จริง)
def at_bldg(osm_id, dx=0.0, dy=0.0):
    c = centroid(bldg_by_osm[osm_id]['geometry']['coordinates'][0])
    return [c[0] + dx, c[1] + dy]

def at_node(node_id):
    e = by_id[node_id]
    return [e['lon'], e['lat']]

POIS = [  # poi_id, type, name_th, name_en, operator, open, close, [lng,lat]
    ('POI-0001', 'gate', 'ประตูทางเข้าหลัก ถนนวิชิตสงคราม', 'Main Gate (Wichit Songkhram Rd.)', 'งานรักษาความปลอดภัย', '00:00', '23:59', [98.35125, 7.89640]),
    ('POI-0002', 'gate', 'ประตูด้านหลัง ถนนเหมืองเจ้าฟ้า', 'Back Gate (Muang Chao Fah Rd.)', 'งานรักษาความปลอดภัย', '06:00', '22:00', [98.35530, 7.89190]),
    ('POI-0003', 'admin_office', 'สำนักงานวิทยาเขต (ตึกอธิการบดี)', 'Campus Office', 'สำนักงานวิทยาเขต', '08:30', '16:30', at_bldg(627751851)),
    ('POI-0004', 'admin_office', 'งานทะเบียนและประมวลผล', 'Registrar Office', 'งานทะเบียนฯ', '08:30', '16:30', at_bldg(316508946, 0.00004, 0.00002)),
    ('POI-0005', 'learning_center', 'ศูนย์การเรียนรู้และห้องสมุด', 'Learning Center & Library', 'ศูนย์การเรียนรู้', '08:00', '20:00', at_bldg(316508934)),
    ('POI-0006', 'learning_center', 'ห้องปฏิบัติการภูมิสารสนเทศ (GIS Lab)', 'GIS Laboratory', 'คณะสิ่งแวดล้อม', '08:30', '16:30', at_bldg(316508948)),
    ('POI-0007', 'restaurant', 'โรงอาหารกลาง', 'Central Canteen', 'งานกิจการนักศึกษา', '06:30', '19:00', at_node(3226322545)),
    ('POI-0008', 'restaurant', 'โรงอาหารหอพักนักศึกษา', 'Dormitory Canteen', 'งานหอพัก', '06:30', '21:00', [98.35470, 7.89330]),
    ('POI-0009', 'restaurant', 'ร้านอาหารตามสั่งหน้าอาคาร 1', 'Food Stall (Building 1)', 'ผู้ประกอบการภายนอก', '07:00', '16:00', [98.35200, 7.89462]),
    ('POI-0010', 'cafe', 'คาเฟ่อาคารหอประชุม', 'Auditorium Café', 'ผู้ประกอบการภายนอก', '07:30', '17:00', at_node(3226324733)),
    ('POI-0011', 'cafe', 'ร้านกาแฟริมสระ', 'Pond-side Café', 'ผู้ประกอบการภายนอก', '08:00', '18:00', at_node(3226324734)),
    ('POI-0012', 'cafe', 'คาเฟ่ศูนย์กีฬา', 'Sports Center Café', 'ผู้ประกอบการภายนอก', '07:00', '20:00', at_node(10293443717)),
    ('POI-0013', 'convenience_store', 'ร้านสะดวกซื้อหอพัก', 'Dormitory Mini-mart', 'สหกรณ์ฯ', '06:00', '23:00', [98.35470, 7.89300]),
    ('POI-0014', 'convenience_store', 'ร้านค้าสหกรณ์ฯ', 'Co-op Store', 'สหกรณ์ฯ', '08:00', '18:00', [98.35295, 7.89365]),
    ('POI-0015', 'toilet', 'ห้องน้ำอาคาร 1', 'Restroom – Building 1', 'ส่วนอาคารสถานที่', '06:00', '21:00', [98.35230, 7.89475]),
    ('POI-0016', 'toilet', 'ห้องน้ำอาคาร 5', 'Restroom – Building 5', 'ส่วนอาคารสถานที่', '06:00', '21:00', [98.35350, 7.89400]),
    ('POI-0017', 'toilet', 'ห้องน้ำศูนย์กีฬา', 'Restroom – Sports Complex', 'ส่วนอาคารสถานที่', '06:00', '22:00', [98.35270, 7.89650]),
    ('POI-0018', 'parking', 'ลานจอดรถหน้าตึกอธิการบดี', 'Parking – President Office', 'งานยานพาหนะ', '00:00', '23:59', [98.35335, 7.89465]),
    ('POI-0019', 'parking', 'ลานจอดรถจักรยานยนต์อาคาร 3', 'Motorcycle Parking – Building 3', 'งานยานพาหนะ', '00:00', '23:59', at_node(6773566087)),
    ('POI-0020', 'parking', 'ลานจอดรถศูนย์กีฬา', 'Parking – Sports Complex', 'งานยานพาหนะ', '05:00', '23:00', [98.35330, 7.89620]),
    ('POI-0021', 'ev_charging', 'สถานีชาร์จรถไฟฟ้า ลานจอดตึกอธิการบดี', 'EV Charger – President Office', 'งานยานพาหนะ', '00:00', '23:59', [98.35348, 7.89458]),
    ('POI-0022', 'ev_charging', 'สถานีชาร์จรถไฟฟ้า ศูนย์กีฬา', 'EV Charger – Sports Complex', 'งานยานพาหนะ', '05:00', '23:00', [98.35345, 7.89612]),
    ('POI-0023', 'shuttle_stop', 'ป้ายรถรับส่ง หน้าอาคาร 1', 'Shuttle Stop – Building 1', 'งานยานพาหนะ', '07:00', '19:00', [98.35192, 7.89492]),
    ('POI-0024', 'shuttle_stop', 'ป้ายรถรับส่ง หอพักนักศึกษา', 'Shuttle Stop – Dormitory', 'งานยานพาหนะ', '07:00', '19:00', [98.35460, 7.89270]),
    ('POI-0025', 'shuttle_stop', 'ป้ายรถรับส่ง ศูนย์กีฬา', 'Shuttle Stop – Sports Complex', 'งานยานพาหนะ', '07:00', '19:00', [98.35300, 7.89640]),
    ('POI-0026', 'prayer_room', 'ห้องละหมาด อาคาร 2', 'Prayer Room – Building 2', 'งานกิจการนักศึกษา', '06:00', '20:00', [98.35198, 7.89416]),
    ('POI-0027', 'prayer_room', 'ห้องละหมาด หอพักนักศึกษา', 'Prayer Room – Dormitory', 'งานหอพัก', '05:00', '22:00', [98.35528, 7.89228]),
    ('POI-0028', 'aed', 'เครื่อง AED โถงตึกอธิการบดี', 'AED – President Office Lobby', 'หน่วยพยาบาล', '00:00', '23:59', [98.35302, 7.89440]),
    ('POI-0029', 'aed', 'เครื่อง AED ศูนย์กีฬา', 'AED – Sports Complex', 'หน่วยพยาบาล', '05:00', '23:00', [98.35248, 7.89660]),
    ('POI-0030', 'aed', 'เครื่อง AED หอพักนักศึกษา', 'AED – Dormitory', 'หน่วยพยาบาล', '00:00', '23:59', [98.35492, 7.89292]),
    ('POI-0031', 'first_aid', 'ห้องพยาบาลวิทยาเขต', 'Campus Health Room', 'หน่วยพยาบาล', '08:00', '20:00', [98.35330, 7.89385]),
    ('POI-0032', 'first_aid', 'จุดปฐมพยาบาลศูนย์กีฬา', 'First Aid – Sports Complex', 'หน่วยพยาบาล', '05:00', '23:00', [98.35262, 7.89672]),
    ('POI-0033', 'sports_facility', 'ศูนย์กีฬา ม.อ.ภูเก็ต', 'Sports Complex PSU Phuket', 'งานกีฬา', '05:00', '22:00', at_bldg(627743985)),
    ('POI-0034', 'sports_facility', 'โรงยิมเนเซียม', 'Gymnasium', 'งานกีฬา', '06:00', '21:00', at_bldg(316508932)),
    ('POI-0035', 'sports_facility', 'สนามฟุตบอล', 'Football Field', 'งานกีฬา', '06:00', '20:00', centroid(ring_of(by_id[89400689]))),
    ('POI-0036', 'rest_area', 'ศาลาพักผ่อนริมสระ', 'Pond-side Pavilion', 'ส่วนอาคารสถานที่', '06:00', '20:00', [98.35125, 7.89262]),
    ('POI-0037', 'copy_shop', 'ร้านถ่ายเอกสาร อาคาร 2', 'Copy Shop – Building 2', 'ผู้ประกอบการภายนอก', '08:00', '17:00', [98.35218, 7.89404]),
]
desc_file = ROOT / 'tools' / 'mock_text.json'   # ข้อความสมมติ (ร่างโดย LLM local แล้วตรวจทาน)
DESC = json.loads(desc_file.read_text(encoding='utf-8')).get('poi_descriptions', {}) if desc_file.exists() else {}
pois = []
for pid, ptype, th, en, op, o, c, (lng, lat) in POIS:
    pois.append(feature({
        'poi_id': pid, 'name_th': th, 'name_en': en, 'type': ptype, 'operator': op,
        'opening_time': o, 'closing_time': c, 'latitude': round(lat, 6), 'longitude': round(lng, 6),
        'description': DESC.get(pid, ''), 'photo': '', 'source': 'mock'},
        {'type': 'Point', 'coordinates': [round(lng, 6), round(lat, 6)]}))
outside = [p['properties']['poi_id'] for p in pois if not pip(p['geometry']['coordinates'], boundary)]
if outside:
    print('  ! POI outside boundary:', outside)
write('campus_poi_facilities', pois, MOCK_META)

# ---------------------------------------------------------------- 8) research_showcase (mock)
showcase = json.loads(desc_file.read_text(encoding='utf-8')).get('showcase', []) if desc_file.exists() else []
(OUT / 'research_showcase.json').write_text(json.dumps({'metadata': MOCK_META, 'items': showcase},
                                                       ensure_ascii=False, indent=1), encoding='utf-8')
print('research_showcase:', len(showcase))
