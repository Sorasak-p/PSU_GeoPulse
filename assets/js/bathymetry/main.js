/* =====================================================================
 * main.js — BANGWAT DAM | 3D BATHYMETRIC EXPLORER (หน้า Showcase ของ PSU GeoPulse)
 * เชื่อม UI: Loader → RASTER (ต้นฉบับ) → VIS (แสดงผล) → 2D / 3D / Inspector / Statistics / Histogram
 * ภาษา: ข้อความใน DOM แปลโดย i18n.js อัตโนมัติ · กราฟ (canvas) วาดใหม่เมื่อได้ event 'gp:lang'
 * เปลี่ยนภาษาไม่โหลดหน้าใหม่ → ข้อมูลที่โหลดไว้ยังอยู่
 * ===================================================================== */
import { buildLUT, legendGradient, lutCSS } from './ramps.js';
import { MAX_FILE_MB, readGeoTIFF, buildVisData, makeToLatLon, pixelAt, readFile, fetchFile } from './raster.js';
import { Map2D } from './map2d.js';

const $ = id => document.getElementById(id);
const t = s => typeof I18N !== 'undefined' ? I18N.t(s) : s;   /* const I18N ไม่อยู่ใน window → ใช้ typeof */   // ข้อความที่วาดลง canvas
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f = (v, d = 4) => Number.isFinite(v) ? v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
const kv = rows => rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');

let RASTER = null, VIS = null, toLatLon = null, lut = buildLUT('bathymetry'), view = '3d', selected = null, hist = null;

/* ---------- สถานะหน้าจอ: empty / loading / error / ready(null) ---------- */
function setState(name, msg) {
  ['empty', 'loading', 'error'].forEach(s => { $(`state-${s}`).hidden = s !== name; });
  if (name === 'error') $('error-text').textContent = msg || '';
  $('bathy-legend').hidden = $('cursor-chip').hidden = name !== null;
}
function progress(p, text) {
  $('loading-bar').style.width = `${Math.round(p * 100)}%`;
  $('loading-pct').textContent = `${Math.round(p * 100)}%`;
  if (text) $('loading-text').textContent = text;
}

/* ---------- 2D / 3D ---------- */
const map2d = new Map2D($('map2d'), { onHover: (r, c) => inspect(r, c, 'insp-hover'), onClick: select });
let surface = null;
try {
  const { Surface3D } = await import('./surface3d.js');
  surface = new Surface3D($('view3d'), { onHover: (r, c) => inspect(r, c, 'insp-hover'), onClick: select });
} catch (e) {
  console.error(e);
  $('view3d').innerHTML = '<p class="note" style="padding:60px 20px;text-align:center">เบราว์เซอร์นี้ใช้ WebGL ไม่ได้ — ใช้มุมมอง 2D แทน</p>';
}

/* ---------- Loader ---------- */
async function load(getBuffer, name) {
  setState('loading'); progress(0, `กำลังอ่านไฟล์ ${name}`);
  try {
    const { buffer, size } = await getBuffer();
    progress(.7, 'กำลังอ่านค่าราสเตอร์');
    RASTER = await readGeoTIFF(buffer, name, size);
    VIS = buildVisData(RASTER);                 // ข้อมูลแสดงผล (แยกจากค่าต้นฉบับ)
    toLatLon = makeToLatLon(RASTER.epsg);
    progress(.9, 'กำลังสร้างแผนที่และพื้นผิว');
    setState(null);
    selected = null; $('insp-click').innerHTML = '<dt>—</dt><dd>คลิกบนแผนที่หรือพื้นผิว</dd>';
    renderInfo();
    map2d.setRaster(RASTER, VIS);
    surface?.resize(); surface?.setRaster(RASTER, VIS);
    applyLUT();
    map2d.setActive(view === '2d');
    window.__bathy = { stats: RASTER.stats, triangles: surface?.m?.triangles };   // ใช้ตรวจผลอัตโนมัติ
    const pick = new URLSearchParams(location.search).get('pick');            // ทดสอบ: ?pick=row,col
    if (pick) { const [pr, pc] = pick.split(',').map(Number); if (Number.isInteger(pr) && Number.isInteger(pc)) select(pr, pc); }
  } catch (err) { console.error(err); setState('error', err.message || String(err)); }
}
function loadFile(file) {
  if (!file) return;
  if (!/\.(tif|tiff)$/i.test(file.name)) return setState('error', `"${file.name}" ไม่ใช่ไฟล์ .tif / .tiff`);
  if (file.size > MAX_FILE_MB * 1048576) return setState('error', `ไฟล์ใหญ่เกินกำหนด ${MAX_FILE_MB} MB`);
  load(async () => ({ buffer: await readFile(file, p => progress(p * .6)), size: file.size }), file.name);
}
function loadSample() {
  const url = $('sample-select').value;
  load(async () => { const buffer = await fetchFile(url, p => progress(p * .6)); return { buffer, size: buffer.byteLength }; }, url.split('/').pop());
}

/* ---------- ข้อมูลชุดข้อมูล / CRS / สถิติ ---------- */
function renderInfo() {
  if (!RASTER) return;
  const r = RASTER, s = r.stats;
  $('ds-info').innerHTML = kv([['ไฟล์', esc(r.name)], ['ขนาดไฟล์', `${(r.size / 1048576).toFixed(2)} MB`], ['Format', 'GeoTIFF'], ['Bands', r.bands], ['Data type', r.dtype], ['NoData', r.nodata ?? 'ไม่ระบุ']]);
  $('crs-info').innerHTML = kv([['EPSG', r.epsg ? `EPSG:${r.epsg}` : 'ไม่ระบุ'], ['Citation', esc(r.citation) || '—'], ['Lat/Lon', toLatLon ? 'แปลงได้ (proj4)' : 'แปลงไม่ได้']]);
  $('stats').innerHTML = kv([['Minimum', f(s.min)], ['Maximum', f(s.max)], ['Mean', f(s.mean)], ['Median', f(s.median)], ['Std. Dev.', f(s.std)], ['Valid pixels', s.valid.toLocaleString()], ['NoData pixels', s.nodata.toLocaleString()]]);
  const xmax = r.originX + r.width * r.resX, ymin = r.originY + r.height * r.resY;
  $('raster-info').innerHTML = kv([['Size', `${r.width} × ${r.height} px`], ['Pixel size', `${f(r.resX, 2)} × ${f(Math.abs(r.resY), 2)} m`], ['Extent X', `${f(r.originX, 2)} – ${f(xmax, 2)}`], ['Extent Y', `${f(ymin, 2)} – ${f(r.originY, 2)}`], ['ข้อมูลที่ใช้', 'ค่าต้นฉบับ (ไม่แปลงค่า)']]);
  $('legend-min').textContent = f(s.min, 2); $('legend-max').textContent = f(s.max, 2);
}

/* ---------- Pixel Inspector ---------- */
function inspect(row, col, target) {
  const p = pixelAt(RASTER, row, col, toLatLon);
  if (!p) { if (target === 'insp-hover') { $(target).innerHTML = '<dt>Pixel Value</dt><dd>นอกขอบเขตราสเตอร์</dd>'; $('cursor-chip').textContent = '—'; } return; }
  $(target).innerHTML = kv([
    ['Pixel Value', p.valid ? `<b>${p.v}</b>` : '<span class="tag2 warn">NoData</span>'],
    ['Row, Column', `${p.row}, ${p.col}`], ['Easting (m)', f(p.x, 2)], ['Northing (m)', f(p.y, 2)],
    ['Latitude', p.ll ? p.ll[0].toFixed(6) : '—'], ['Longitude', p.ll ? p.ll[1].toFixed(6) : '—'],
    ['Pixel Resolution', `${f(RASTER.resX, 2)} m`], ['NoData Status', p.valid ? 'Valid' : `NoData (${RASTER.nodata})`]
  ]);
  if (target === 'insp-hover') $('cursor-chip').textContent = `E ${f(p.x, 1)}  N ${f(p.y, 1)}  ·  ${p.valid ? f(p.v, 3) : 'NoData'}`;
}
function select(row, col) {
  if (!pixelAt(RASTER, row, col)) return;
  selected = [row, col]; inspect(row, col, 'insp-click'); map2d.select(row, col); surface?.select(row, col);
}

/* ---------- Color ramp + Histogram ---------- */
function applyLUT() {
  lut = buildLUT($('ramp').value, $('ramp-invert').checked);
  $('legend-bar').style.background = legendGradient(lut);
  if (!RASTER) return;
  map2d.setLUT(lut); surface?.setLUT(lut); renderHistogram();
}
function renderHistogram() {
  if (!RASTER) return;
  if (!window.Chart) { $('hist').parentElement.innerHTML = '<p class="note">โหลด Chart.js ไม่สำเร็จ</p>'; return; }
  const s = RASTER.stats, bins = 30, w = (s.max - s.min) / bins || 1, counts = new Array(bins).fill(0);
  for (let i = 0; i < s.sorted.length; i++) counts[Math.min(bins - 1, Math.floor((s.sorted[i] - s.min) / w))]++;
  const labels = counts.map((_, i) => (s.min + (i + .5) * w).toFixed(2));
  const colors = counts.map((_, i) => lutCSS(lut, Math.round((i + .5) / bins * 255)));
  const axis = c => ({ ticks: { color: '#64748b', maxTicksLimit: 6 }, grid: c ? { color: '#e2e8f0' } : { display: false } });
  hist?.destroy();
  hist = new Chart($('hist'), {
    type: 'bar', data: { labels, datasets: [{ data: counts, backgroundColor: colors, borderWidth: 0, barPercentage: 1, categoryPercentage: 1 }] },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { title: it => `${t('ช่วงกลาง')} ${it[0].label}`, label: it => `${it.raw.toLocaleString()} ${t('พิกเซล')}` } } },
      scales: { x: { ...axis(false), title: { display: true, text: t('ค่าพิกเซล (ไม่ระบุหน่วย)'), color: '#64748b' } }, y: { ...axis(true), title: { display: true, text: t('จำนวนพิกเซล'), color: '#64748b' } } }
    }
  });
}
document.addEventListener('gp:lang', renderHistogram);   // เปลี่ยนภาษา → วาดกราฟใหม่ (ข้อมูลไม่หาย)

/* ---------- UI events ---------- */
function setView(v) {
  view = v;
  $('view3d').hidden = v !== '3d'; $('view2d').hidden = v !== '2d'; $('viewcharts').hidden = v !== 'charts';
  document.querySelector('main.app').classList.toggle('charts-mode', v === 'charts');   /* ซ่อนแถบตั้งค่า/Pixel Inspector ให้กราฟเต็มกรอบ */
  ['3d', '2d', 'charts'].forEach(k => { const b = $(`tab-${k}`); b.setAttribute('aria-selected', k === v); b.setAttribute('aria-pressed', k === v); });
  surface?.setActive(v === '3d'); map2d.setActive(v === '2d');
  if (v === 'charts') import('./charts.js').then(m => m.initCharts());   /* โหลดข้อมูลกราฟเมื่อเปิดแท็บครั้งแรก */
}
$('tab-3d').onclick = () => setView('3d');
$('tab-2d').onclick = () => setView('2d');
$('tab-charts').onclick = () => setView('charts');
$('btn-reset').onclick = () => { if (!RASTER) return; view === '3d' ? surface?.resetCamera() : map2d.fit(); };
$('btn-zoom-in').onclick = () => view === '2d' ? map2d.zoom(1.25) : surface?.zoom(.8);
$('btn-zoom-out').onclick = () => view === '2d' ? map2d.zoom(1 / 1.25) : surface?.zoom(1.25);
$('ramp').onchange = applyLUT;
$('ramp-invert').onchange = applyLUT;
$('exag').oninput = e => { $('exag-val').textContent = `${(+e.target.value).toFixed(1)}×`; surface?.set({ exag: +e.target.value }); };
$('below').onchange = e => surface?.set({ below: e.target.checked });
$('wire').onchange = e => surface?.set({ wire: e.target.checked });
$('grid').onchange = e => surface?.set({ grid: e.target.checked });
$('colormode').onchange = e => surface?.set({ colorMode: e.target.value });
$('file-input').onchange = e => loadFile(e.target.files[0]);
$('btn-sample').onclick = loadSample;
$('btn-sample-2').onclick = loadSample;
$('btn-error-back').onclick = () => setState(RASTER ? null : 'empty');
const viewer = $('viewer'), drop = $('drop');
['dragenter', 'dragover'].forEach(ev => viewer.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); if (RASTER) setState('empty'); }));
viewer.addEventListener('dragleave', e => { if (e.target === viewer || e.target === drop) { drop.classList.remove('over'); if (RASTER) setState(null); } });
viewer.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); const file = e.dataTransfer?.files?.[0]; file ? loadFile(file) : setState(RASTER ? null : 'empty'); });
new ResizeObserver(() => { surface?.resize(); map2d.draw(); }).observe(viewer);

applyLUT();   // legend เริ่มต้น
if (!window.GeoTIFF) setState('error', 'โหลดไลบรารี geotiff.js ไม่สำเร็จ');
// เปิดพร้อมไฟล์ตัวอย่าง: ?sample=1..4 · ?view=2d
const q = new URLSearchParams(location.search);
if (q.get('view') === '2d') setView('2d');
if (q.get('view') === 'charts' || location.hash === '#charts') setView('charts');
if (q.get('sample')) { $('sample-select').selectedIndex = Math.min(4, Math.max(1, +q.get('sample') || 1)) - 1; loadSample(); }
