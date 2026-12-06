"""ดึงข้อมูล OpenStreetMap รอบวิทยาเขตมาเก็บในเครื่อง (ครั้งเดียว) เพื่อให้เว็บใช้งาน offline ได้ — Python stdlib

ผลลัพธ์:
  assets/data/basemap_osm.geojson       แผนที่ฐานแบบ vector: ถนน แหล่งน้ำ พื้นที่สีเขียว/การใช้ที่ดิน อาคาร (รัศมี ~1.5 กม.)
  assets/data/phuket_pois_snapshot.json สถานที่รอบวิทยาเขต (คำค้นเดียวกับที่หน้าแผนที่เคยเรียกสด)

ทำไมไม่ดาวน์โหลด tile ภาพ: นโยบาย tile ของ OSM และเงื่อนไข Esri ไม่อนุญาตให้ดาวน์โหลดจำนวนมากไปใช้ offline
→ ใช้ "ข้อมูล" OSM (สัญญาอนุญาต ODbL) มาวาดเป็นแผนที่ฐานเองแทน ต้องแสดงเครดิต © OpenStreetMap contributors
รัน:  python tools/fetch_offline_data.py
"""
import datetime
import json
import pathlib
import time
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/data"
API = "https://overpass-api.de/api/interpreter"
UA = "PSU-GeoPulse-prototype/1.0 (educational project; offline basemap snapshot)"
LAT, LNG = 7.8944, 98.3531          # CAMPUS_CENTER ใน app.js
R_BASE, R_BLDG = 1500, 900          # รัศมี (เมตร) แผนที่ฐาน / อาคาร


def overpass(q):
    req = urllib.request.Request(API, data=urllib.parse.urlencode({"data": q}).encode(), headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)


def kind_of(t):
    """จัดกลุ่มสำหรับการวาด: water / green / landuse / road / building"""
    if t.get("natural") == "water" or t.get("landuse") in ("reservoir", "basin") or t.get("waterway") in ("riverbank",) or t.get("water"):
        return "water"
    if t.get("waterway"):
        return "waterway"
    if t.get("building"):
        return "building"
    if t.get("highway"):
        return "road"
    if t.get("natural") in ("wood", "scrub", "grassland", "heath") or t.get("landuse") in ("forest", "grass", "meadow", "orchard", "farmland", "plantation") or t.get("leisure") in ("park", "garden", "nature_reserve"):
        return "green"
    if t.get("leisure") in ("pitch", "sports_centre", "stadium", "golf_course", "track"):
        return "sport"
    if t.get("landuse"):
        return "landuse"
    return None


def to_features(elements):
    feats = []
    for e in elements:
        t = e.get("tags", {})
        k = kind_of(t)
        if not k:
            continue
        props = {"kind": k, "name": t.get("name") or t.get("name:th") or t.get("name:en")}
        if k == "road":
            props["highway"] = t.get("highway")
        geoms = []
        if e["type"] == "way" and "geometry" in e:
            geoms.append(e["geometry"])
        elif e["type"] == "relation":  # multipolygon: ใช้วงนอก (outer) แต่ละวงเป็น polygon
            geoms += [m["geometry"] for m in e.get("members", []) if m.get("role") == "outer" and "geometry" in m]
        for g in geoms:
            coords = [[round(p["lon"], 6), round(p["lat"], 6)] for p in g]
            if len(coords) < 2:
                continue
            closed = len(coords) > 3 and coords[0] == coords[-1]
            area_kind = k in ("water", "green", "landuse", "building", "sport")
            if closed and area_kind:
                geom = {"type": "Polygon", "coordinates": [coords]}
            elif k in ("road", "waterway") or not closed:
                geom = {"type": "LineString", "coordinates": coords}
            else:
                continue
            feats.append({"type": "Feature", "geometry": geom, "properties": {kk: v for kk, v in props.items() if v}})
    order = {"landuse": 0, "green": 1, "sport": 2, "water": 3, "waterway": 4, "building": 5, "road": 6}
    feats.sort(key=lambda f: order[f["properties"]["kind"]])   # วาดจากล่างขึ้นบน
    return feats


def main():
    now = datetime.date.today().isoformat()
    a = f"(around:{R_BASE},{LAT},{LNG})"
    b = f"(around:{R_BLDG},{LAT},{LNG})"
    q_base = f"""[out:json][timeout:90];
(
  way{a}[highway];
  way{a}[natural~"^(water|wood|scrub|grassland|heath)$"];
  way{a}[landuse];
  way{a}[leisure~"^(park|garden|nature_reserve|pitch|sports_centre|stadium|golf_course|track)$"];
  way{a}[waterway];
  relation{a}[natural=water];
  relation{a}[landuse~"^(reservoir|basin|forest)$"];
  way{b}[building];
);
out geom;"""
    print("กำลังดึงแผนที่ฐาน…")
    base = overpass(q_base)
    feats = to_features(base["elements"])
    (OUT / "basemap_osm.geojson").write_text(json.dumps({
        "type": "FeatureCollection", "name": "basemap_osm",
        "metadata": {"source": "OpenStreetMap contributors (ODbL) via Overpass API", "snapshot": now, "center": [LAT, LNG], "radius_m": R_BASE},
        "features": feats}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    time.sleep(3)  # เว้นระยะระหว่างคำขอ ตามมารยาทการใช้ Overpass

    around = f"(around:1500,{LAT},{LNG})"   # คำค้นเดียวกับ loadPhuketPOIs() ใน app.js
    q_poi = f'[out:json][timeout:25];(node{around}[amenity~"^(restaurant|fast_food|cafe|pharmacy|hospital|clinic|bank|atm|fuel|car_wash)$"];node{around}[shop~"^(convenience|supermarket|laundry)$"];node{around}[tourism~"^(hotel|guest_house|hostel|attraction)$"];);out body 400;'
    print("กำลังดึงสถานที่รอบวิทยาเขต…")
    poi = overpass(q_poi)
    (OUT / "phuket_pois_snapshot.json").write_text(json.dumps({
        "metadata": {"source": "OpenStreetMap contributors (ODbL) via Overpass API", "snapshot": now},
        "elements": poi["elements"]}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    from collections import Counter
    print("basemap features:", len(feats), dict(Counter(f["properties"]["kind"] for f in feats)))
    print("phuket POIs:", len(poi["elements"]))
    for p in ["basemap_osm.geojson", "phuket_pois_snapshot.json"]:
        print(f"  {p}: {(OUT / p).stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
