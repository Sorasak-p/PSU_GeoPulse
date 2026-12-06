"""เติมฟิลด์ Media ให้ research_showcase.json + สร้างภาพปก/ภาพนิ่งตัวอย่าง (Python stdlib)

รอบที่ 3: thumb, preview_anim, video_url, video_type, video_duration, consent_publish
ข้อมูลทั้งหมดเป็นข้อมูลสมมติ (source: "mock") — แทนด้วยของจริงเมื่อมีไฟล์
รัน:  python tools/build_showcase_media.py
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "assets/data/research_showcase.json"
IMG = ROOT / "assets/media/img"
SC = IMG / "sc"

# ผลงานเพิ่ม 5 รายการ (1 รายการไม่ยินยอมเผยแพร่ เพื่อทดสอบว่าถูกซ่อน)
EXTRA = [
    {"research_id": "RS-009", "title_th": "วิดีโอโดรนสำรวจเรือนยอดไม้ในโซนป่าของวิทยาเขต", "title_en": "Drone Survey of Tree Canopy in the Campus Forest Zone",
     "author": "ทีมนักศึกษา GIS ปี 3", "year": 2568, "work_type": "project", "keywords": ["Drone", "Canopy", "Orthomosaic"],
     "abstract_th": "บินโดรนถ่ายภาพซ้อนทับ 80% เพื่อสร้างภาพ orthomosaic และแบบจำลองความสูงเรือนยอด ใช้ตรวจนับต้นไม้ในโซนป่าและเทียบกับบัญชีต้นไม้ภาคพื้นดิน",
     "related_id": "Zone-Forest", "doc_url": ""},
    {"research_id": "RS-010", "title_th": "แผนที่จุดชาร์จรถไฟฟ้าและระยะเดินถึงอาคารเรียน", "title_en": "EV Charging Points and Walking Distance to Academic Buildings",
     "author": "นายกิตติ ทางไกล", "year": 2568, "work_type": "map", "keywords": ["EV", "Network Analysis", "Walkability"],
     "abstract_th": "วิเคราะห์ระยะเดินจากสถานีชาร์จไปยังอาคารเรียนบนเครือข่ายทางเดินจริง เพื่อเสนอจุดติดตั้งสถานีชาร์จเพิ่ม",
     "related_id": "POI-0021", "doc_url": ""},
    {"research_id": "RS-011", "title_th": "ต้นยางนาทรงคุณค่า: การวัดการเติบโตและคาร์บอนรายปี", "title_en": "Heritage Dipterocarpus alatus: Annual Growth and Carbon",
     "author": "นางสาวพิมพ์ใจ ใบไม้", "year": 2567, "work_type": "article", "keywords": ["DBH", "Carbon", "Heritage Tree"],
     "abstract_th": "ติดตาม DBH และความสูงของต้นยางนาในวิทยาเขต 3 รอบสำรวจ แล้วคำนวณคาร์บอนด้วยสมการ Chave et al. (2014) เพื่อดูอัตราการกักเก็บรายปี",
     "related_id": "A0001", "doc_url": ""},
    {"research_id": "RS-012", "title_th": "คลิปแนะนำเส้นทางวีลแชร์จากประตูหน้าถึงโรงอาหาร", "title_en": "Wheelchair Route Walkthrough Video",
     "author": "ชมรมนักศึกษาเพื่อการเข้าถึง", "year": 2568, "work_type": "project", "keywords": ["Accessibility", "Video", "Route"],
     "abstract_th": "วิดีโอพาเดินตามเส้นทางที่มีทางลาดครบ พร้อมจุดพักและจุดที่ควรปรับปรุง ใช้ประกอบชั้นข้อมูลทางเดินบนแผนที่บริการ",
     "related_id": "POI-0023", "doc_url": ""},
    {"research_id": "RS-013", "title_th": "(ไม่เผยแพร่) ร่างรายงานสำรวจหอพัก", "title_en": "Draft dorm survey", "author": "—", "year": 2568,
     "work_type": "thesis", "keywords": ["Draft"], "abstract_th": "ผลงานนี้เจ้าของยังไม่ยินยอมให้เผยแพร่ ต้องไม่แสดงบนเว็บ",
     "related_id": "Dorm-Zone", "doc_url": ""},
]

# วิดีโอ: local = ไฟล์ในเครื่อง (ยังไม่มีไฟล์จริง), youtube = ต้องผ่านความยินยอมหมวดสื่อภายนอก
VIDEO = {
    "RS-001": ("local", "assets/media/video/RS-001.webm", "0:24"),
    "RS-009": ("local", "assets/media/video/RS-009.webm", "0:30"),
    "RS-012": ("youtube", "", "0:28"),  # ใส่ YouTube video id จริงภายหลัง
}
ANIM = {"RS-004": "assets/media/anim/green-change.gif", "RS-007": "assets/media/anim/green-change.gif"}

PALETTE = {"thesis": ("#4f46e5", "#312e81"), "project": ("#0d9488", "#134e4a"), "article": ("#ea580c", "#7c2d12"), "map": ("#15803d", "#14532d")}
ICON = {  # path แบบง่ายต่อประเภท (วาดกลางภาพ)
    "thesis": '<path d="M200 98l78 34-78 34-78-34z" fill="#fff"/><path d="M152 150v26c0 12 22 22 48 22s48-10 48-22v-26" fill="none" stroke="#fff" stroke-width="8"/>',
    "project": '<rect x="140" y="100" width="120" height="86" rx="10" fill="none" stroke="#fff" stroke-width="8"/><path d="M160 166l26-30 20 20 16-14 18 24" fill="none" stroke="#fff" stroke-width="7"/>',
    "article": '<rect x="150" y="88" width="100" height="120" rx="8" fill="none" stroke="#fff" stroke-width="8"/><path d="M168 120h64M168 142h64M168 164h40" stroke="#fff" stroke-width="7"/>',
    "map": '<path d="M140 104l40-14 40 14 40-14v104l-40 14-40-14-40 14z" fill="none" stroke="#fff" stroke-width="8"/><path d="M180 90v104M220 104v104" stroke="#fff" stroke-width="6"/>',
}


def cover_svg(item):
    a, b = PALETTE.get(item["work_type"], PALETTE["project"])
    kw = " · ".join(item["keywords"][:2])
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient></defs>
<rect width="400" height="300" fill="url(#g)"/>
<g fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2"><path d="M0 240c60-20 100 10 160-6s110-30 240-4"/><path d="M0 262c60-20 100 10 160-6s110-30 240-4"/><path d="M0 218c60-20 100 10 160-6s110-30 240-4"/></g>
{ICON.get(item["work_type"], ICON["project"])}
<text x="200" y="268" font-family="sans-serif" font-size="15" fill="#fff" fill-opacity=".85" text-anchor="middle">{item["research_id"]} · {kw}</text>
</svg>'''


HERO = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice">
<rect width="1280" height="720" fill="#cfe8d4"/>
<g fill="#15803d" fill-opacity=".75"><ellipse cx="140" cy="200" rx="130" ry="80"/><ellipse cx="520" cy="150" rx="150" ry="70"/><ellipse cx="980" cy="210" rx="170" ry="90"/><ellipse cx="300" cy="560" rx="160" ry="70"/><ellipse cx="1120" cy="580" rx="140" ry="80"/></g>
<rect y="420" width="1280" height="56" fill="#bdb7aa"/><path d="M0 448h1280" stroke="#fff" stroke-width="5" stroke-dasharray="40 40"/>
<g fill="#1e1b4b"><rect x="230" y="270" width="190" height="130"/><rect x="640" y="240" width="240" height="160"/><rect x="980" y="300" width="150" height="100"/></g>
<g fill="#fff" fill-opacity=".35"><rect x="250" y="290" width="30" height="20"/><rect x="300" y="290" width="30" height="20"/><rect x="350" y="290" width="30" height="20"/><rect x="670" y="265" width="34" height="22"/><rect x="730" y="265" width="34" height="22"/><rect x="790" y="265" width="34" height="22"/></g>
</svg>'''


def main():
    d = json.loads(DATA.read_text(encoding="utf-8"))
    items = [i for i in d["items"] if i["research_id"] not in {e["research_id"] for e in EXTRA}] + EXTRA
    SC.mkdir(parents=True, exist_ok=True)
    for it in items:
        it["thumb"] = f"assets/media/img/sc/{it['research_id']}.svg"
        it["preview_anim"] = ANIM.get(it["research_id"])
        vt, vu, dur = VIDEO.get(it["research_id"], (None, None, None))
        it["video_type"], it["video_url"], it["video_duration"] = vt, vu, dur
        it["consent_publish"] = it["research_id"] != "RS-013"
        it["source"] = "mock"
        (SC / f"{it['research_id']}.svg").write_text(cover_svg(it), encoding="utf-8")
    (IMG / "hero-poster.svg").write_text(HERO, encoding="utf-8")
    d["items"] = items
    d["metadata"]["media_note"] = "ภาพปกเป็น SVG ตัวอย่าง (ยังไม่มี WebP จริง), วิดีโอ local ยังไม่มีไฟล์"
    DATA.write_text(json.dumps(d, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(items)} items ({sum(i['consent_publish'] for i in items)} เผยแพร่), covers -> {SC}")


if __name__ == "__main__":
    main()
