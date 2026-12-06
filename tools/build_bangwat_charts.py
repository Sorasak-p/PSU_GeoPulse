"""
build_bangwat_charts.py — สร้างข้อมูลกราฟหน้า Showcase (เมนู Charts) จากผลวิเคราะห์เขื่อนบางวาด 2563

ใช้ข้อมูล 3 ไฟล์เท่านั้น (ตามที่ผู้ใช้กำหนด):
  bangwat_2563_model_summary.csv          → สรุปต่อโมเดล (RMSE, MAE, R2, Bias, Moran's I, p, Volume)
  bangwat_2563_predictions_residuals.csv  → จุดสำรวจ x, y, depth_m + ค่าทำนาย/residual ของ 4 โมเดล
  bangwat_2563_spatial_statistics_report.xlsx (ชีต CV_Folds) → ค่าความคลาดเคลื่อนแยกตาม fold

ผลลัพธ์: assets/data/bangwat_2563_charts.json (ข้อมูลแบบคอลัมน์ ปัดทศนิยมให้ไฟล์เล็ก)
อ่าน .xlsx ด้วย zipfile + regex (stdlib) ไม่ต้องติดตั้ง openpyxl

วิธีใช้:  python tools/build_bangwat_charts.py <โฟลเดอร์ outputs_bangwat_2563>
          (ไม่ใส่ = ใช้สำเนาใน tools/data_src/bangwat_2563/)
"""
import csv, json, re, shutil, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOCAL_SRC = ROOT / 'tools' / 'data_src' / 'bangwat_2563'
OUT = ROOT / 'assets' / 'data' / 'bangwat_2563_charts.json'
FILES = ['bangwat_2563_model_summary.csv', 'bangwat_2563_predictions_residuals.csv', 'bangwat_2563_spatial_statistics_report.xlsx']
MODELS = ['IDW_Power2', 'Ordinary_Kriging', 'RBF_Thin_Plate', 'Cubic_Spline']   # ลำดับตายตัว = ลำดับสีในกราฟ


def read_xlsx_sheet(path, sheet_name):
    z = zipfile.ZipFile(path)
    wb = z.read('xl/workbook.xml').decode('utf-8')
    rels = z.read('xl/_rels/workbook.xml.rels').decode('utf-8')
    rid = re.search(r'<sheet [^>]*name="%s"[^>]*r:id="([^"]+)"' % re.escape(sheet_name), wb).group(1)
    target = re.search(r'<Relationship [^>]*Id="%s"[^>]*Target="([^"]+)"' % rid, rels) \
        or re.search(r'<Relationship [^>]*Target="([^"]+)"[^>]*Id="%s"' % rid, rels)
    target = target.group(1).lstrip('/')
    target = target if target.startswith('xl/') else 'xl/' + target
    shared = []
    if 'xl/sharedStrings.xml' in z.namelist():
        shared = [re.sub(r'<[^>]+>', '', s) for s in re.findall(r'<si>(.*?)</si>', z.read('xl/sharedStrings.xml').decode('utf-8'), re.S)]
    rows = []
    for r in re.findall(r'<row[^>]*>(.*?)</row>', z.read(target).decode('utf-8'), re.S):
        out = []
        for attrs, body in re.findall(r'<c ([^>]*?)(?:/>|>(.*?)</c>)', r, re.S):
            v = re.search(r'<v>(.*?)</v>', body or '')
            v = v.group(1) if v else re.sub(r'<[^>]+>', '', body or '')
            if 't="s"' in attrs:
                v = shared[int(v)]
            out.append(v)
        rows.append(out)
    head, *body = rows
    return [dict(zip(head, r)) for r in body]


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else LOCAL_SRC
    for name in FILES:
        if not (src / name).exists():
            sys.exit(f'ไม่พบไฟล์ {src / name}')
    if src.resolve() != LOCAL_SRC.resolve():   # เก็บสำเนาต้นฉบับไว้ในโปรเจกต์ (สร้างซ้ำได้ภายหลัง)
        LOCAL_SRC.mkdir(parents=True, exist_ok=True)
        for name in FILES:
            shutil.copy2(src / name, LOCAL_SRC / name)

    with open(src / FILES[0], encoding='utf-8-sig') as fh:
        summary = {r['Model']: r for r in csv.DictReader(fh)}
    assert set(summary) == set(MODELS), f'ชื่อโมเดลไม่ตรง: {sorted(summary)}'
    keys = ['RMSE', 'MAE', 'R2', 'Bias', 'Moran_I', 'Moran_p_val', 'Volume_m3']
    summ = {k: [float(summary[m][k]) for m in MODELS] for k in keys}

    folds = read_xlsx_sheet(src / FILES[2], 'CV_Folds')
    nfold = max(int(float(r['Fold'])) for r in folds)
    cv = {k: [[None] * nfold for _ in MODELS] for k in ['RMSE', 'MAE', 'R2', 'Bias']}
    for r in folds:
        i, fi = MODELS.index(r['Model']), int(float(r['Fold'])) - 1
        for k in cv:
            cv[k][i][fi] = round(float(r[k]), 5)
    assert all(v is not None for k in cv for row in cv[k] for v in row), 'CV_Folds ไม่ครบทุก fold × โมเดล'

    with open(src / FILES[1], encoding='utf-8-sig') as fh:
        rows = list(csv.DictReader(fh))
    pts = {'x': [round(float(r['x']), 1) for r in rows], 'y': [round(float(r['y']), 1) for r in rows],
           'depth': [round(float(r['depth_m']), 3) for r in rows],
           'pred': [[round(float(r[f'pred_{m}']), 3) for r in rows] for m in MODELS]}
    # ตรวจนิยาม residual = depth − pred (ตามไฟล์ต้นฉบับ)
    r0 = rows[0]
    for m in MODELS:
        assert abs(float(r0['depth_m']) - float(r0[f'pred_{m}']) - float(r0[f'residual_{m}'])) < 1e-6

    data = {
        'source': {'files': FILES, 'note': 'Bang Wat Dam 2563 (2020) bathymetric survey — interpolation model comparison, 5 m grid'},
        'models': MODELS,
        'summary': {k: [round(v, 6) if k != 'Volume_m3' else round(v, 1) for v in summ[k]] for k in keys},
        'cv': {'folds': nfold, **cv},
        'points': {'n': len(rows), **pts},
    }
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'เขียน {OUT.relative_to(ROOT)} · {OUT.stat().st_size / 1024:.0f} KB · โมเดล {len(MODELS)} · fold {nfold} · จุด {len(rows)}')


if __name__ == '__main__':
    main()
