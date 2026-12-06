"""สร้างชุดไอคอนเว็บจากรูปทรงเดียวกับ favicon.svg (Python stdlib: zlib + struct)

ผลลัพธ์ใน assets/icons/: favicon.svg, favicon.ico (16/32/48), apple-touch-icon.png (180),
icon-192.png, icon-512.png, icon-maskable-512.png
og-image.png (1200x630) สร้างแยกด้วย headless Edge/Chrome จาก tools/og-image.html (ดู README)
รัน:  python tools/build_icons.py
"""
import math
import pathlib
import struct
import zlib

OUT = pathlib.Path(__file__).resolve().parent.parent / "assets/icons"
BG = (0x4F, 0x46, 0xE5)       # --gp-primary
PIN = (0xFF, 0xFF, 0xFF)
LEAF = (0x15, 0x80, 0x3D)     # --gp-green
DOT = (0xF5, 0x9E, 0x0B)      # amber

FAVICON_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<style>.bg{fill:#4f46e5}.pin{fill:#fff}@media (prefers-color-scheme:dark){.bg{fill:#a5b4fc}.pin{fill:#1e1b4b}}</style>
<rect class="bg" width="100" height="100" rx="22"/>
<path class="pin" d="M50 10a26 26 0 0 0-26 26c0 20 26 54 26 54s26-34 26-54A26 26 0 0 0 50 10z"/>
<path d="M37 40c0-11 8-18 24-18 0 14-6 23-19 23l-6 6z" fill="#15803d"/>
<circle cx="62" cy="44" r="6" fill="#f59e0b"/>
</svg>
"""


def shape_color(x, y):
    """x, y ในหน่วย viewBox 0..100 คืนสีของชั้นบนสุด หรือ None"""
    # จุดเหลือง
    if (x - 62) ** 2 + (y - 44) ** 2 <= 36:
        return DOT
    # ใบไม้: วงรีหมุน -40°
    a = math.radians(-40)
    dx, dy = x - 48, y - 34
    u, v = dx * math.cos(a) - dy * math.sin(a), dx * math.sin(a) + dy * math.cos(a)
    if (u / 14) ** 2 + (v / 7.5) ** 2 <= 1:
        return LEAF
    # หมุด: วงกลม r26 ที่ (50,36) + สามเหลี่ยมสัมผัสลงไปที่ (50,90)
    if (x - 50) ** 2 + (y - 36) ** 2 <= 26 ** 2:
        return PIN
    if 36 <= y <= 90:
        half = 26 * (1 - (y - 36) / 54) ** 0.85
        if abs(x - 50) <= half:
            return PIN
    return None


def render(size, content_scale=1.0, rounded=True, transparent=False, ss=4):
    """วาดไอคอน size×size แบบ supersampling ss×ss ต่อพิกเซล"""
    rows = []
    r_corner = 22 if rounded else 0
    for py in range(size):
        row = bytearray([0])  # PNG filter: none
        for px in range(size):
            acc = [0, 0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    X = (px + (sx + .5) / ss) / size * 100
                    Y = (py + (sy + .5) / ss) / size * 100
                    # พื้นหลังสี่เหลี่ยมมุมมน
                    cx, cy = min(max(X, r_corner), 100 - r_corner), min(max(Y, r_corner), 100 - r_corner)
                    in_bg = (X - cx) ** 2 + (Y - cy) ** 2 <= r_corner ** 2 if r_corner else True
                    col, alpha = (BG, 255) if in_bg else ((0, 0, 0), 0 if transparent else 255)
                    if not in_bg and not transparent:
                        col = BG
                    # เนื้อหาย่อ/ขยายรอบจุดกลาง (maskable ใช้ safe zone)
                    c = shape_color(50 + (X - 50) / content_scale, 50 + (Y - 50) / content_scale)
                    if c and (in_bg or not transparent):
                        col, alpha = c, 255
                    acc[0] += col[0] * alpha; acc[1] += col[1] * alpha; acc[2] += col[2] * alpha; acc[3] += alpha
            n = ss * ss
            a = acc[3] / n
            row += bytes([round(acc[0] / acc[3]) if acc[3] else 0, round(acc[1] / acc[3]) if acc[3] else 0,
                          round(acc[2] / acc[3]) if acc[3] else 0, round(a)])
        rows.append(bytes(row))
    return png(size, size, b"".join(rows))


def png(w, h, raw):
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def ico(pngs):
    """ICO ที่ฝัง PNG (รองรับ Windows Vista ขึ้นไปและทุกเบราว์เซอร์)"""
    head = struct.pack("<HHH", 0, 1, len(pngs))
    offset = 6 + 16 * len(pngs)
    entries, blobs = b"", b""
    for size, data in pngs:
        entries += struct.pack("<BBBBHHII", size % 256, size % 256, 0, 0, 1, 32, len(data), offset)
        offset += len(data)
        blobs += data
    return head + entries + blobs


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "favicon.svg").write_text(FAVICON_SVG, encoding="utf-8")
    small = [(s, render(s, transparent=True)) for s in (16, 32, 48)]
    (OUT / "favicon.ico").write_bytes(ico(small))
    (OUT / "apple-touch-icon.png").write_bytes(render(180, content_scale=.86, rounded=False))  # iOS ตัดมุมเอง, พื้นทึบ
    (OUT / "icon-192.png").write_bytes(render(192, transparent=True))
    (OUT / "icon-512.png").write_bytes(render(512, transparent=True, ss=2))
    (OUT / "icon-maskable-512.png").write_bytes(render(512, content_scale=.72, rounded=False, ss=2))  # เนื้อหาใน safe zone 80%
    for p in sorted(OUT.iterdir()):
        print(f"{p.name:26s} {p.stat().st_size / 1024:7.1f} KB")


if __name__ == "__main__":
    main()
