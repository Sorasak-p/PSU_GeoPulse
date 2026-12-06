/* =====================================================================
 * raster.js — อ่าน GeoTIFF (geotiff.js) + สถิติ + ข้อมูลเพื่อแสดงผล
 *  RASTER (ต้นฉบับ, freeze): data = TypedArray จากไฟล์ (Float64Array สำหรับ float64) ห้ามแก้ค่า
 *  VISDATA (แสดงผล): idx = ระดับสี 0–255 ต่อพิกเซล, mask = 1 ถ้าเป็นค่าจริง (ไม่ใช่ NoData)
 * ===================================================================== */
export const MAX_FILE_MB = 50;

/** อ่าน ArrayBuffer → RASTER */
export async function readGeoTIFF(buffer, name, size) {
  if (!window.GeoTIFF) throw new Error('โหลดไลบรารี geotiff.js ไม่สำเร็จ');
  let image;
  try { image = await (await GeoTIFF.fromArrayBuffer(buffer)).getImage(); }
  catch (e) { throw new Error('ไม่ใช่ GeoTIFF ที่อ่านได้: ' + (e.message || e)); }
  const width = image.getWidth(), height = image.getHeight(), fd = image.getFileDirectory();
  const first = v => (v && typeof v === 'object' && 'length' in v) ? v[0] : v;
  const dtype = ({ 1: 'uint', 2: 'int', 3: 'float' })[first(fd.SampleFormat) || 1] + first(fd.BitsPerSample);
  let origin, res;
  try { origin = image.getOrigin(); res = image.getResolution(); }
  catch { throw new Error('ไฟล์ไม่มีข้อมูลพิกัด (ModelTiepoint / ModelPixelScale)'); }
  const geoKeys = image.getGeoKeys() || {};
  const [data] = await image.readRasters({ samples: [0] });   // band 1 ตามชนิดในไฟล์ ไม่แปลงค่า
  const r = {
    name, size, width, height, dtype, data,
    bands: image.getSamplesPerPixel(), nodata: image.getGDALNoData(),
    epsg: geoKeys.ProjectedCSTypeGeoKey || geoKeys.GeographicTypeGeoKey || null,
    citation: (geoKeys.GTCitationGeoKey || geoKeys.PCSCitationGeoKey || '').replace(/\|/g, ' ').trim(),
    originX: origin[0], originY: origin[1], resX: res[0], resY: res[1]   // resY < 0 (แถวไล่ลงใต้)
  };
  r.stats = computeStats(r);
  return Object.freeze(r);
}

/** สถิติจากค่าต้นฉบับ ไม่รวม NoData — ผ่านข้อมูลรอบเดียวแล้ว sort สำเนาเพื่อหา median */
export function computeStats(r) {
  const d = r.data, n = d.length, nd = r.nodata, valid = new Float64Array(n);
  let cnt = 0, sum = 0, min = Infinity, max = -Infinity;
  for (let i = 0; i < n; i++) {
    const v = d[i]; if (v === nd || v !== v || v === Infinity || v === -Infinity) continue;
    valid[cnt++] = v; sum += v; if (v < min) min = v; if (v > max) max = v;
  }
  const vals = valid.subarray(0, cnt).sort(), mean = cnt ? sum / cnt : NaN;
  let ss = 0; for (let i = 0; i < cnt; i++) ss += (vals[i] - mean) ** 2;
  const median = cnt ? (cnt % 2 ? vals[(cnt - 1) / 2] : (vals[cnt / 2 - 1] + vals[cnt / 2]) / 2) : NaN;
  return { min, max, mean, median, std: cnt ? Math.sqrt(ss / cnt) : NaN, valid: cnt, nodata: n - cnt, sorted: vals };
}

/** ข้อมูลแสดงผล: ระดับสี 0–255 + mask (สร้างครั้งเดียวต่อไฟล์) */
export function buildVisData(r) {
  const n = r.data.length, idx = new Uint8Array(n), mask = new Uint8Array(n);
  const { min, max } = r.stats, k = 255 / ((max - min) || 1);
  for (let i = 0; i < n; i++) {
    const v = r.data[i];
    if (v === r.nodata || !Number.isFinite(v)) continue;
    mask[i] = 1; idx[i] = Math.round((v - min) * k);
  }
  return { idx, mask };
}

/** proj4: UTM WGS84 (EPSG:326xx/327xx) → [lat, lon] หรือ null ถ้าไม่รองรับ */
export function makeToLatLon(epsg) {
  if (!window.proj4 || !epsg || !((epsg >= 32601 && epsg <= 32660) || (epsg >= 32701 && epsg <= 32760))) return null;
  const p = proj4(`+proj=utm +zone=${epsg % 100}${epsg > 32700 ? ' +south' : ''} +datum=WGS84 +units=m +no_defs`, 'EPSG:4326');
  return (x, y) => { const [lon, lat] = p.forward([x, y]); return [lat, lon]; };
}

/** ค่าพิกเซล ณ แถว/คอลัมน์ + พิกัดกลางพิกเซล */
export function pixelAt(r, row, col, toLatLon) {
  if (!r || row < 0 || col < 0 || row >= r.height || col >= r.width) return null;
  const v = r.data[row * r.width + col];
  const x = r.originX + (col + .5) * r.resX, y = r.originY + (row + .5) * r.resY;
  return { row, col, v, valid: v !== r.nodata && Number.isFinite(v), x, y, ll: toLatLon ? toLatLon(x, y) : null };
}

/** อ่านไฟล์จากเครื่อง (มี progress) */
export function readFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onprogress = e => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    fr.onerror = () => reject(new Error('เบราว์เซอร์อ่านไฟล์ไม่ได้'));
    fr.onload = () => resolve(fr.result);
    fr.readAsArrayBuffer(file);
  });
}

/** ดาวน์โหลดไฟล์ตัวอย่าง — ไฟล์ < 5 MB อ่านทีเดียว (เสถียรกว่า), ใหญ่กว่านั้นอ่านแบบ stream พร้อม progress */
export async function fetchFile(url, onProgress) {
  let res;
  try { res = await fetch(url); } catch { throw new Error('โหลดไฟล์ตัวอย่างไม่ได้ — ต้องเปิดหน้านี้ผ่าน local server'); }
  if (!res.ok) throw new Error(`โหลดไฟล์ตัวอย่างไม่ได้ (HTTP ${res.status})`);
  const total = +res.headers.get('content-length') || 0;
  if (total > MAX_FILE_MB * 1048576) throw new Error(`ไฟล์ใหญ่เกิน ${MAX_FILE_MB} MB`);
  if (!res.body || !total || total < 5 * 1048576) { onProgress(.5); return res.arrayBuffer(); }
  const reader = res.body.getReader(), buf = new Uint8Array(total); let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; buf.set(value, got); got += value.length; onProgress(got / total); }
  return buf.buffer;
}
