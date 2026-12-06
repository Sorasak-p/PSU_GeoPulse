"""นำเข้าข้อมูลภาคสนามจาก Google Earth (KML) → GeoJSON ตาม schema ของโปรเจกต์ (Python stdlib)

ไฟล์ต้นทาง (วางไว้ใน tools/kml/):
  Campus POI & Facilities.kml        → assets/data/campus_poi_facilities.geojson      (Point 67)
  Campus Walkway & Accessibility.kml → assets/data/campus_walkway_accessibilities.geojson (LineString 57)
  Campus Boundary.kml                → assets/data/campus_buildings.geojson            (Polygon 38: อาคารและพื้นที่)
หมายเหตุ: "Campus Boundary.kml" เป็น polygon อาคาร/พื้นที่ ไม่ใช่เส้นขอบเขตวิทยาเขต → ขอบเขต (campus_boundaries) ยังใช้จาก OSM
- ค่าที่คำนวณจาก geometry (length_m, area_sqm) เก็บเป็น null ให้เบราว์เซอร์คำนวณ (เหมือนชั้นอื่น)
- ประเภท POI: ใน KML เขียนไม่เป็นรูปแบบเดียว → จัดจากชื่อ + คำอธิบาย ด้วยกฎ KEYWORDS ด้านล่าง
- related_id ของผลงาน (research_showcase.json) ที่ชี้ POI/อาคารเดิม → ย้ายไปฟีเจอร์ใหม่ที่ใกล้ที่สุด
รัน:  python tools/import_kml.py
"""
import html
import json
import math
import pathlib
import re
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "tools/kml"
RENAMED = SRC / "renamed"   # ไฟล์ที่ตั้งชื่อ "ชื่อไทย (English)" แล้ว (tools/rename_places.py) — ใช้ก่อนถ้ามี
src = lambda f: RENAMED / f if (RENAMED / f).exists() else SRC / f
OUT = ROOT / "assets/data"

# กฎจัดประเภท POI: (type, คำค้นในชื่อ/คำอธิบาย) — ตรวจตามลำดับ ตัวแรกที่ตรงชนะ
KEYWORDS = [
    ("toilet", ["ห้องน้ำ", "toilet"]),
    ("aed", ["aed", "กระตุกหัวใจ"]),
    ("ev_charging", ["ชาร์จรถไฟฟ้า", "charging"]),
    ("shuttle_stop", ["shuttle", "รถสวัสดิการ"]),
    ("parking", ["ลานจอดรถ", "parking"]),
    ("gate", ["ประตู", "gate"]),
    ("prayer_room", ["ละหมาด", "prayer"]),
    ("monument", ["อนุสาวรีย์", "statue"]),
    ("rest_area", ["ศาลา", "นั่งพัก", "pavilion"]),
    ("convenience_store", ["7-eleven", "สะดวกซื้อ", "ร้านค้า", "ซักรีด"]),
    ("cafe", ["คาเฟ", "cafe", "café", "อเมชอน", "amazon"]),
    ("restaurant", ["โรงอาหาร", "ศูนย์อาหาร", "ร้านอาหาร", "canteen", "food", "ร้านพี่", "เฟรนฟราย", "เฟรนช์ฟรายส์", "french fries"]),
    ("sports_facility", ["สนาม", "กีฬา", "sport", "fitness", "ออกกำลังกาย", "สระว่ายน้ำ"]),
    ("accommodation", ["หอพัก", "lodge", "โรงแรม"]),
    ("learning_center", ["ศูนย์การเรียนรู้", "วิทยบริการ", "learning center", "ห้องสมุด"]),
    ("admin_office", ["สำนักงานอธิการบดี", "president"]),
    ("campus_building", ["คณะ", "วิทยาลัย", "faculty", "college", "ศูนย์", "campus_building"]),
]
BLDG_RULES = [  # ประเภทอาคาร/พื้นที่จากชื่อ polygon
    ("sports", ["สนาม", "กีฬา", "sport"]),
    ("residential", ["หอพัก", "บ้านพัก", "lodge", "โรงแรม"]),
    ("admin", ["ตึก7", "อธิการบดี"]),
    ("academic", ["คณะ", "วิทยาลัย", "อาคารเรียน", "faculty", "college", "ห้องสมุด", "ตึก"]),
]
RENAME = {"น้ำ": "แหล่งน้ำ", "Parkinh Area": "ลานจอดรถ (Parking Area)", "Canteen": "โรงอาหาร (Canteen)"}


def kml_placemarks(path):
    root = ET.parse(path).getroot()
    ns = root.tag.split("}")[0] + "}"
    for pm in root.iter(ns + "Placemark"):
        name = (pm.findtext(ns + "name") or "").strip()
        desc_html = pm.findtext(ns + "description") or ""
        coords = pm.find(".//" + ns + "coordinates").text.split()
        pts = [[round(float(c.split(",")[0]), 6), round(float(c.split(",")[1]), 6)] for c in coords]
        geom = "Point" if pm.find(".//" + ns + "Point") is not None else "LineString" if pm.find(".//" + ns + "LineString") is not None else "Polygon"
        yield name, desc_html, geom, pts


def clean(desc_html):
    t = re.sub(r"<br\s*/?>|</div>", "\n", desc_html)
    t = html.unescape(re.sub(r"<[^>]+>", "", t)).replace("\xa0", " ")
    return re.sub(r"\n\s*\n+", "\n", t).strip()


def split_name(name):
    """'ไทย (English)' → ('ไทย', 'English') — ใช้วงเล็บคู่สุดท้าย (ชื่ออังกฤษมีวงเล็บซ้อนได้ เช่น '(Automated External Defibrillator (AED))')"""
    name = re.sub(r"\s+", " ", name).strip()
    if name.endswith(")"):
        depth = 0
        for i in range(len(name) - 1, -1, -1):
            depth += {")": 1, "(": -1}.get(name[i], 0)
            if depth == 0:
                th, en = name[:i].strip(), name[i + 1:-1].strip()
                if th and re.search(r"[\u0e00-\u0e7f]", th) and re.search(r"[A-Za-z]", en):
                    return th, en
                break
    m = re.match(r"^(.*?)\s*\(([^()]*)\)\s*(.*)$", name)
    if m and re.search(r"[A-Za-z]", m.group(2)):
        th = (m.group(1) + (" " + m.group(3) if m.group(3) else "")).strip()
        return th or m.group(2), m.group(2).strip()
    th = re.sub(r"\s*\(\s*\)", "", name).strip()
    return th, (th if not re.search(r"[฀-๿]", th) else None)


def classify(text, rules, default):
    low = text.lower()
    for t, kws in rules:
        if any(k.lower() in low for k in kws):
            return t
    return default


def haversine(a, b):
    r = 6371008.8
    la1, la2 = math.radians(a[1]), math.radians(b[1])
    x = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin(math.radians(b[0] - a[0]) / 2) ** 2
    return 2 * r * math.asin(math.sqrt(x))


def centroid(g):
    pts = g["coordinates"] if g["type"] == "Point" else (g["coordinates"][0] if g["type"] == "Polygon" else g["coordinates"])
    if g["type"] == "Point":
        return pts
    return [sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)]


def fc(features, layer, note):
    return {"type": "FeatureCollection", "name": layer, "crs": {"type": "name", "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"}},
            "metadata": {"source": note}, "features": features}


def main():
    old = {k: json.loads((OUT / f"{k}.geojson").read_text(encoding="utf-8")) for k in ["campus_poi_facilities", "campus_buildings"]}

    # ---------- POI ----------
    pois = []
    for i, (name, desc_html, geom, pts) in enumerate(kml_placemarks(src("Campus POI & Facilities.kml")), 1):
        desc = clean(desc_html)
        # จัดจากชื่อก่อน (คำอธิบายใน KML มักมีคำรวม เช่น "ร้านอาหาร(ร้านค้า, คาเฟ่)") แล้วค่อยใช้คำอธิบาย
        ptype = classify(name, KEYWORDS, None) or classify(desc, KEYWORDS, "campus_building")
        th, en = split_name(name)
        detail = re.sub(r"(?i)^type\s*:\s*[^\n]*\n?", "", desc).strip()
        if ptype == "toilet" and not (en and re.search(r"[\u0e00-\u0e7f]", th) and th != "ห้องน้ำ"):  # ชื่อยังไม่ระบุอาคาร → เติมจากคำอธิบาย (ตัวหนาใน KML)
            b = re.search(r"<b>([^<]+)</b>", desc_html)
            where = html.unescape(b.group(1)).strip() if b else (re.search(r"อาคาร\s*\S+(?:\s\S+)?", detail) or [None])[0]
            th, en = (f"ห้องน้ำ {where}", f"Toilet – {where}") if where else ("ห้องน้ำ", "Toilet")
            detail = detail.replace(where or "\0", "", 1).strip()
        pois.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": pts[0]}, "properties": {
            "poi_id": f"POI-{i:04d}", "name_th": th, "name_en": en, "type": ptype, "operator": None,
            "opening_time": None, "closing_time": None, "latitude": pts[0][1], "longitude": pts[0][0],
            "description": re.sub(r"\s+", " ", detail)[:400] or None, "photo": "", "source": "kml"}})

    # ---------- Walkways ----------
    walks, seen = [], {}
    for name, _, geom, pts in kml_placemarks(SRC / "Campus Walkway & Accessibility.kml"):
        wid = name.strip()
        seen[wid] = seen.get(wid, 0) + 1
        if seen[wid] > 1:
            wid = f"{wid}_{seen[wid]}"  # KML มีชื่อซ้ำ → ทำให้ id ไม่ซ้ำ
        walks.append({"type": "Feature", "geometry": {"type": "LineString", "coordinates": pts}, "properties": {
            "id": wid, "type": "covered_walkway" if wid.startswith("cover_way") else "footway", "length_m": None,
            "accessibility": "unknown", "remark": wid.replace("_", " "), "photo": "", "source": "kml"}})

    # ---------- Buildings / areas ----------
    blds = []
    for i, (name, _, geom, pts) in enumerate(kml_placemarks(src("Campus Boundary.kml")), 1):
        name = RENAME.get(name.strip(), name.strip())
        th, en = split_name(name)
        blds.append({"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [pts]}, "properties": {
            "bldg_id": f"BLD-K{i:03d}", "name_th": th, "name_en": en, "bldg_type": classify(name, BLDG_RULES, "other"),
            "floor_count": None, "floor_src": None, "area_sqm": None, "status": "active", "source": "kml"}})

    # ---------- ย้าย related_id ของผลงานไปฟีเจอร์ใหม่ที่ใกล้ที่สุด ----------
    sc_path = OUT / "research_showcase.json"
    sc = json.loads(sc_path.read_text(encoding="utf-8"))
    old_poi = {f["properties"]["poi_id"]: f for f in old["campus_poi_facilities"]["features"]}
    old_bld = {f["properties"]["bldg_id"]: f for f in old["campus_buildings"]["features"]}
    moved = []
    for it in sc["items"]:
        rid = it.get("related_id")
        if rid in old_poi:
            o = old_poi[rid]
            same = [f for f in pois if f["properties"]["type"] == o["properties"]["type"]] or pois
            new = min(same, key=lambda f: haversine(centroid(f["geometry"]), centroid(o["geometry"])))
            it["related_id"] = new["properties"]["poi_id"]
        elif rid in old_bld:
            o = old_bld[rid]
            new = min(blds, key=lambda f: haversine(centroid(f["geometry"]), centroid(o["geometry"])))
            it["related_id"] = new["properties"]["bldg_id"]
        else:
            continue
        moved.append(f"{it['research_id']}: {rid} → {it['related_id']}")
    sc_path.write_text(json.dumps(sc, ensure_ascii=False, indent=2), encoding="utf-8")

    note = "Google Earth KML (ข้อมูลสำรวจของทีม) นำเข้าด้วย tools/import_kml.py"
    (OUT / "campus_poi_facilities.geojson").write_text(json.dumps(fc(pois, "campus_poi_facilities", note), ensure_ascii=False, indent=1), encoding="utf-8")
    (OUT / "campus_walkway_accessibilities.geojson").write_text(json.dumps(fc(walks, "campus_walkway_accessibilities", note), ensure_ascii=False, indent=1), encoding="utf-8")
    (OUT / "campus_buildings.geojson").write_text(json.dumps(fc(blds, "campus_buildings", note), ensure_ascii=False, indent=1), encoding="utf-8")

    from collections import Counter
    print("POI", len(pois), dict(Counter(f["properties"]["type"] for f in pois)))
    print("Walkways", len(walks), dict(Counter(f["properties"]["type"] for f in walks)))
    print("Buildings", len(blds), dict(Counter(f["properties"]["bldg_type"] for f in blds)))
    print("related_id:", *moved, sep="\n  ")


if __name__ == "__main__":
    main()
