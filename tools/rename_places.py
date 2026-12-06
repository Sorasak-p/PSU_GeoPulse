"""ตั้งชื่อสถานที่ใน KML ให้เป็นรูปแบบเดียวกัน: "ชื่อไทย (English)" — Python stdlib

อ่าน:  tools/kml/Campus POI & Facilities.kml, tools/kml/Campus Boundary.kml (ต้นฉบับที่ส่งออกจาก Google Earth)
เขียน: tools/kml/renamed/*.kml (ไฟล์ชื่อใหม่ ใช้นำเข้ากลับ Google Earth และใช้กับ import_kml.py)
        tools/kml/renamed/rename_log.csv (ชื่อเดิม → ชื่อใหม่ ให้ทีมตรวจทาน)
ชื่อเรียงตามลำดับ Placemark ในไฟล์ (ไฟล์มีชื่อซ้ำหลายจุด จึงอ้างด้วยลำดับ ไม่ใช่ชื่อเดิม)
รัน:  python tools/rename_places.py
"""
import csv
import html
import pathlib
import re
from xml.sax.saxutils import escape as xml_escape

ROOT = pathlib.Path(__file__).resolve().parent
SRC, OUT = ROOT / "kml", ROOT / "kml/renamed"

POI = [  # ลำดับที่ 1–67 ตามไฟล์ Campus POI & Facilities.kml
    ("ประตูทางเข้า-ออก ด้านตะวันตกเฉียงเหนือ", "North-West Gate"),            # 1 (พิกัดเดียวกับจุดที่ 63)
    ("ประตูทางเข้า-ออก ด้านตะวันออก", "East Gate"),                           # 2 (พิกัดเดียวกับจุดที่ 62)
    ("ห้องน้ำ อาคาร 1 คณะเทคโนโลยีและสิ่งแวดล้อม", "Restroom – Building 1, Faculty of Technology and Environment"),
    ("ห้องน้ำ อาคาร 7 สำนักงานอธิการบดี", "Restroom – Building 7, President's Office"),
    ("ห้องน้ำ อาคาร 6 วิทยาลัยการคอมพิวเตอร์", "Restroom – Building 6, College of Computing"),
    ("ห้องน้ำ อาคาร 3 คณะวิเทศศึกษา จุดที่ 1", "Restroom 1 – Building 3, Faculty of International Studies"),
    ("ห้องน้ำ อาคาร 2 คณะการบริการและการท่องเที่ยว จุดที่ 1", "Restroom 1 – Building 2, Faculty of Hospitality and Tourism"),
    ("ห้องน้ำ อาคาร 3 คณะวิเทศศึกษา จุดที่ 2", "Restroom 2 – Building 3, Faculty of International Studies"),
    ("ห้องน้ำ อาคาร 5 อาคารวิทยบริการ", "Restroom – Building 5, Academic Resource Building"),
    ("ห้องน้ำ อาคาร 5A ศูนย์การเรียนรู้", "Restroom – Building 5A, Learning Center"),
    ("ห้องน้ำ อาคาร 1A วิทยาลัยการคอมพิวเตอร์", "Restroom – Building 1A, College of Computing"),
    ("ห้องน้ำ อาคารโรงอาหาร", "Restroom – Canteen Building"),
    ("ห้องน้ำ ศูนย์ประสานการส่งเสริมสุขภาพอันดามัน", "Restroom – Andaman Health and Wellness Management Center"),
    ("ห้องน้ำ อาคารกีฬาอเนกประสงค์", "Restroom – Multipurpose Sports Building"),
    ("ห้องน้ำ ศูนย์กีฬา ม.อ.ภูเก็ต", "Restroom – PSU Phuket Sport Complex"),   # 15: ไม่มีคำอธิบาย ตั้งตามตำแหน่ง (ข้างศูนย์กีฬา) — ควรตรวจ
    ("ห้องน้ำ หอพักชาย", "Restroom – Male Dormitory"),
    ("คณะเทคโนโลยีและสิ่งแวดล้อม", "Faculty of Technology and Environment"),
    ("คณะการบริการและการท่องเที่ยว", "Faculty of Hospitality and Tourism"),
    ("สำนักงานอธิการบดี วิทยาเขตภูเก็ต", "President's Office, Phuket Campus"),
    ("คณะวิเทศศึกษา", "Faculty of International Studies"),
    ("วิทยาลัยการคอมพิวเตอร์", "College of Computing"),
    ("วิทยาลัยการคอมพิวเตอร์ อาคาร 1A", "College of Computing, Building 1A"),
    ("อาคารวิทยบริการ ห้องสมุด", "Academic Resource Building – Library"),
    ("หอพักอาจารย์", "Faculty Housing"),
    ("พระราชานุสาวรีย์สมเด็จพระบรมราชชนก", "Statue of Prince Mahidol Adulyadej"),
    ("ศาลาพักผ่อน ตึก 1A จุดที่ 1", "Pavilion 1, Building 1A"),
    ("ศาลาพักผ่อน ตึก 1A จุดที่ 2", "Pavilion 2, Building 1A"),
    ("ห้องละหมาด", "Muslim Prayer Room"),
    ("ร้านซักรีด", "Laundry"),
    ("ห้องออกกำลังกาย", "Fitness Room"),
    ("สนามกีฬาอเนกประสงค์", "Multipurpose Sports Field"),
    ("สนามเปตอง", "Pétanque Court"),
    ("สนามฟุตบอล ม.อ.ภูเก็ต", "PSU Phuket Football Field"),
    ("สระว่ายน้ำ", "Swimming Pool"),
    ("สนามเทนนิส", "Tennis Court"),
    ("ศูนย์กีฬา ม.อ.ภูเก็ต", "PSU Phuket Sport Complex"),
    ("จุดติดตั้งเครื่องกระตุกหัวใจไฟฟ้าอัตโนมัติ", "Automated External Defibrillator (AED)"),
    ("จุดชาร์จรถไฟฟ้า", "EV Charging Station"),
    ("ลานจอดรถ 1", "Parking Area 1"),
    ("ลานจอดรถ 2", "Parking Area 2"),
    ("ลานจอดรถ 3", "Parking Area 3"),
    ("ลานจอดรถ 4", "Parking Area 4"),
    ("ลานจอดรถ 5", "Parking Area 5"),
    ("จุดจอดรถสวัสดิการ", "PSU Shuttle Bus Stop"),
    ("ศูนย์วิจัยทรัพยากรทางทะเลและชายฝั่งอันดามัน", "Andaman Marine and Coastal Resources Research Center"),
    ("โรงอาหาร", "Canteen"),
    ("ร้านพี่มร", "Pee Morn Shop"),
    ("คาเฟ่ คณะการบริการและการท่องเที่ยว", "FHT Café"),
    ("โอะโอ คาเฟ่", "O-OH Café"),
    ("หญ้าฟาง คาเฟ่", "Ya Fang Café"),
    ("ศูนย์อาหาร", "Food Court"),
    ("สปองจ์ คาเฟ่", "Sponge Café"),
    ("ร้านอาหาร หอพักหญิง", "Restaurant – Female Dormitory"),           # 53: ชื่อเดิมแค่ "ร้านอาหาร" อยู่โซนหอพักหญิง — ควรตรวจ
    ("ร้านเฟรนช์ฟรายส์", "French Fries Shop"),
    ("ร้านค้า หอพักหญิง", "Female Dormitory Shop"),
    ("ร้านอาหาร หอพัก 1–2", "Dormitory 1–2 Restaurant"),
    ("ร้านสะดวกซื้อ เซเว่น อีเลฟเว่น", "7-Eleven"),
    ("คาเฟ่สัตว์เลี้ยง", "Pet Café"),
    ("คาเฟ่อเมซอน", "Café Amazon"),
    ("โรงแรมพีเอสยู ลอดจ์", "PSU Lodge"),
    ("ศูนย์การเรียนรู้", "Learning Center"),
    ("ประตูทางเข้า-ออก ด้านตะวันออก", "East Gate"),
    ("ประตูทางเข้า-ออก ด้านตะวันตกเฉียงเหนือ", "North-West Gate"),
    ("ศูนย์ประสานการส่งเสริมสุขภาพอันดามัน", "Andaman Health and Wellness Management Center"),
    ("ศูนย์กีฬามหาวิทยาลัยสงขลานครินทร์ วิทยาเขตภูเก็ต", "PSU Phuket Sport Complex"),
    ("ห้องน้ำ อาคาร 2 คณะการบริการและการท่องเที่ยว จุดที่ 2", "Restroom 2 – Building 2, Faculty of Hospitality and Tourism"),
    ("ห้องน้ำ หอพักหญิง", "Restroom – Female Dormitory"),
]
AREA = [  # ลำดับที่ 1–38 ตามไฟล์ Campus Boundary.kml (polygon อาคาร/พื้นที่)
    ("อาคารเรียนรวม อาคาร 6", "Lecture Building (Building 6)"),
    ("คณะการบริการและการท่องเที่ยว ตึก 5", "Faculty of Hospitality and Tourism (Building 5)"),
    ("คาเฟ่", "Café"),
    ("โรงแรมพีเอสยู ลอดจ์", "PSU Lodge"),
    ("โรงอาหาร", "Canteen"),
    ("คณะเทคโนโลยีและสิ่งแวดล้อม", "Faculty of Technology and Environment"),
    ("ลานจอดรถ", "Parking Area"),
    ("สนามกีฬาอเนกประสงค์", "Multipurpose Sports Field"),
    ("หอพักนักศึกษาในกำกับ 3", "Student Dormitory 3"),
    ("หอพักรวม", "Central Dormitory"),
    ("หอพักนักศึกษาในกำกับ 1–2", "Student Dormitories 1–2"),
    ("วิทยาลัยการคอมพิวเตอร์", "College of Computing"),
    ("คณะวิเทศศึกษา", "Faculty of International Studies"),
    ("คณะวิเทศศึกษา", "Faculty of International Studies"),
    ("อาคารกีฬาอเนกประสงค์", "Multipurpose Sports Building"),
    ("สนามเปตอง", "Pétanque Court"),
    ("คาเฟ่อเมซอน", "Café Amazon"),
    ("ป้อมยาม", "Security Booth"),
    ("สนามเทนนิส", "Tennis Court"),
    ("ลานจอดรถ", "Parking Area"),
    ("ลานจอดรถ", "Parking Area"),
    ("ตึก 10", "Building 10"),
    ("ลานจอดรถ", "Parking Area"),
    ("ศูนย์กีฬา ม.อ.ภูเก็ต", "PSU Phuket Sport Complex"),
    ("ตึก 5", "Building 5"),
    ("ตึก 7 สำนักงานอธิการบดี", "Building 7, President's Office"),
    ("ตึก 5", "Building 5"),
    ("สระน้ำ", "Pond"),
    ("ห้องสมุด", "Library"),
    ("สระน้ำ", "Pond"),
    ("ตึกกิจกรรม", "Student Activity Building"),
    ("หอพักอาจารย์", "Faculty Housing"),
    ("หอพักอาจารย์", "Faculty Housing"),
    ("หอพักอาจารย์", "Faculty Housing"),
    ("ลานพระบิดา", "Prince Father Plaza"),
    ("ลานจอดรถจักรยานยนต์", "Motorcycle Parking"),
    ("สนามฟุตบอล", "Football Field"),
    ("บ้านพักคนงาน", "Workers' Housing"),
]


def rename(fname, names, log):
    """แก้เฉพาะข้อความใน <name> ของแต่ละ <Placemark> ตามลำดับ — ส่วนอื่นของไฟล์คงเดิมทุกตัวอักษร (Google Earth อ่านได้เหมือนเดิม)"""
    text = (SRC / fname).read_text(encoding="utf-8")
    blocks = list(re.finditer(r"<Placemark\b.*?</Placemark>", text, re.S))
    assert len(blocks) == len(names), f"{fname}: Placemark {len(blocks)} ≠ ชื่อ {len(names)} — ไฟล์เปลี่ยน ต้องอัปเดตตาราง"
    out, pos = [], 0
    for i, (m, (th, en)) in enumerate(zip(blocks, names), 1):
        blk = m.group(0)
        nm = re.search(r"<name>(.*?)</name>", blk, re.S)
        old = html.unescape(nm.group(1)).strip() if nm else ""
        new = f"<name>{xml_escape(f'{th} ({en})')}</name>"
        blk = blk[:nm.start()] + new + blk[nm.end():] if nm else blk.replace(">", ">" + new, 1)
        out += [text[pos:m.start()], blk]; pos = m.end()
        log.append([fname, i, old, th, en])
    out.append(text[pos:])
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / fname).write_text("".join(out), encoding="utf-8")


def main():
    log = []
    rename("Campus POI & Facilities.kml", POI, log)
    rename("Campus Boundary.kml", AREA, log)
    with open(OUT / "rename_log.csv", "w", newline="", encoding="utf-8-sig") as f:   # utf-8-sig: เปิดใน Excel ภาษาไทยไม่เพี้ยน
        w = csv.writer(f)
        w.writerow(["file", "order", "old_name", "name_th", "name_en"])
        w.writerows(log)
    print(f"renamed {len(log)} places → {OUT}")


if __name__ == "__main__":
    main()
