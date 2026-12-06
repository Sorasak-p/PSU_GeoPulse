/* =====================================================================
 * charts.js — เมนู Charts ของหน้า Showcase (เขื่อนบางวาด 2563)
 * ข้อมูล: assets/data/bangwat_2563_charts.json (สร้างโดย tools/build_bangwat_charts.py จาก
 *   model_summary.csv + predictions_residuals.csv + spatial_statistics_report.xlsx ชีต CV_Folds)
 * โหลดครั้งแรกตอนเปิดแท็บ Charts · เปลี่ยนภาษา → วาดกราฟใหม่จากข้อมูลเดิม (ไม่ fetch ซ้ำ)
 * สี: ช่อง 1–4 ของ categorical palette ตายตัวตามโมเดล (ผ่าน validate_palette.js โหมด light;
 *   contrast เตือนสำหรับเขียว/เหลือง → มี legend + ตารางสรุปทุกค่า)
 * ===================================================================== */
const DATA_URL = 'assets/data/bangwat_2563_charts.json';
const $ = id => document.getElementById(id);
const t = s => typeof I18N !== 'undefined' ? I18N.t(s) : s;   /* const I18N ไม่อยู่ใน window → ใช้ typeof */
const MODEL_LABEL = { IDW_Power2: 'IDW (Power 2)', Ordinary_Kriging: 'Ordinary Kriging', RBF_Thin_Plate: 'RBF Thin Plate', Cubic_Spline: 'Cubic Spline' };
const MODEL_COLOR = { IDW_Power2: '#2a78d6', Ordinary_Kriging: '#eb6834', RBF_Thin_Plate: '#1baf7a', Cubic_Spline: '#eda100' };
const INK = '#0f172a', MUTED = '#64748b', GRID = '#e2e8f0', REF = '#94a3b8';
const DIV_NEG = [42, 120, 214], DIV_MID = [203, 213, 225], DIV_POS = [235, 104, 52];   // diverging: น้ำเงิน ← เทา → ส้ม
const fmt = (v, d = 3) => Number.isFinite(v) ? v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';

let D = null, charts = [], loading = null;

const axis = (title, grid = true) => ({
  ticks: { color: MUTED, maxTicksLimit: 7 }, border: { display: false },
  grid: grid ? { color: GRID } : { display: false },
  title: title ? { display: true, text: title, color: MUTED } : undefined,
});
const legendOpt = { display: true, position: 'top', align: 'start', labels: { color: INK, boxWidth: 12, boxHeight: 12, usePointStyle: true, pointStyle: 'rectRounded' } };
const base = (extra = {}) => ({ responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: 'nearest', intersect: true }, ...extra });
const make = (id, cfg) => { const c = new Chart($(id), cfg); charts.push(c); return c; };
const labels = () => D.models.map(m => MODEL_LABEL[m]);
const colors = () => D.models.map(m => MODEL_COLOR[m]);
const bar = (data, color, label) => ({ label, data, backgroundColor: color, borderRadius: 4, borderSkipped: 'start', barPercentage: .82, categoryPercentage: .78 });

function mix(a, b, k) { return a.map((v, i) => Math.round(v + (b[i] - v) * k)); }
function divColor(r, lim) {
  const k = Math.max(-1, Math.min(1, r / lim));
  const c = k < 0 ? mix(DIV_MID, DIV_NEG, -k) : mix(DIV_MID, DIV_POS, k);
  return `rgb(${c.join(',')})`;
}

/* ---------- ตัวเลขสรุปด้านบน + ตาราง ---------- */
function renderKPI() {
  const s = D.summary, best = s.RMSE.indexOf(Math.min(...s.RMSE)), vol = s.Volume_m3;
  const mn = Math.min(...vol) / 1e6, mx = Math.max(...vol) / 1e6;
  $('ck-points').textContent = D.points.n.toLocaleString('en-US');
  $('ck-best').textContent = MODEL_LABEL[D.models[best]];
  $('ck-rmse').textContent = `${fmt(s.RMSE[best], 2)} m`;
  $('ck-r2').textContent = fmt(s.R2[best], 3);
  $('ck-vol').textContent = `${fmt(mn, 2)}–${fmt(mx, 2)}`;
  const depth = D.points.depth;
  $('ck-depth').textContent = `${fmt(Math.min(...depth), 1)}–${fmt(Math.max(...depth), 1)} m`;
  const rows = D.models.map((m, i) => `<tr${i === best ? ' class="best"' : ''}><th scope="row"><i class="sw" style="background:${MODEL_COLOR[m]}"></i>${MODEL_LABEL[m]}</th>`
    + `<td>${fmt(s.RMSE[i])}</td><td>${fmt(s.MAE[i])}</td><td>${fmt(s.R2[i], 4)}</td><td>${fmt(s.Bias[i], 4)}</td>`
    + `<td>${fmt(s.Moran_I[i], 4)}</td><td>${s.Moran_p_val[i] < 0.001 ? '&lt; 0.001' : fmt(s.Moran_p_val[i], 4)}</td><td>${Math.round(s.Volume_m3[i]).toLocaleString('en-US')}</td></tr>`);
  $('ctable-body').innerHTML = rows.join('');
}

/* ---------- 1) RMSE / MAE ---------- */
function chartError() {
  const s = D.summary;
  make('c-error', { type: 'bar', data: { labels: labels(), datasets: [bar(s.RMSE, '#475569', 'RMSE'), bar(s.MAE, '#a5b4c8', 'MAE')] },
    options: base({ plugins: { legend: legendOpt, tooltip: { callbacks: { label: it => `${it.dataset.label}: ${fmt(it.raw)} m` } } },
      scales: { x: axis('', false), y: { ...axis(t('ความคลาดเคลื่อน (เมตร)')), beginAtZero: true } } }) });
}
/* ---------- 2) R² ---------- */
function chartR2() {
  make('c-r2', { type: 'bar', data: { labels: labels(), datasets: [bar(D.summary.R2, colors(), 'R²')] },
    options: base({ indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: it => `R² ${fmt(it.raw, 4)}` } } },
      scales: { x: { ...axis('R²'), min: 0, max: 1 }, y: axis('', false) } }) });
}
/* ---------- 3) Cross-validation ราย fold ---------- */
function chartCV() {
  const k = $('cv-metric').value, folds = Array.from({ length: D.cv.folds }, (_, i) => `Fold ${i + 1}`);
  const unit = k === 'R2' ? '' : ' m';
  make('c-cv', { type: 'line', data: { labels: folds, datasets: D.models.map((m, i) => ({
      label: MODEL_LABEL[m], data: D.cv[k][i], borderColor: MODEL_COLOR[m], backgroundColor: MODEL_COLOR[m],
      borderWidth: 2, pointRadius: 4, pointHoverRadius: 6, pointBorderColor: '#fff', pointBorderWidth: 2, tension: 0 })) },
    options: base({ interaction: { mode: 'index', intersect: false },
      plugins: { legend: legendOpt, tooltip: { callbacks: { label: it => `${it.dataset.label}: ${fmt(it.raw, 4)}${unit}` } } },
      scales: { x: axis('', false), y: { ...axis(`${k === 'R2' ? 'R²' : k}${unit ? ' (m)' : ''}`), ...(k === 'Bias' ? {} : { beginAtZero: k !== 'R2' }) } } }) });
}
/* ---------- 4) ปริมาตร ---------- */
function chartVolume() {
  make('c-vol', { type: 'bar', data: { labels: labels(), datasets: [bar(D.summary.Volume_m3.map(v => v / 1e6), colors(), t('ปริมาตร'))] },
    options: base({ plugins: { legend: { display: false }, tooltip: { callbacks: { label: it => `${Math.round(it.raw * 1e6).toLocaleString('en-US')} m³` } } },
      scales: { x: axis('', false), y: { ...axis(t('ล้านลูกบาศก์เมตร')), beginAtZero: true } } }) });
}
/* ---------- 5) Moran's I ของ residual ---------- */
function chartMoran() {
  const s = D.summary;
  make('c-moran', { type: 'bar', data: { labels: labels(), datasets: [bar(s.Moran_I, colors(), "Moran's I")] },
    options: base({ plugins: { legend: { display: false }, tooltip: { callbacks: {
        label: it => `Moran's I ${fmt(it.raw, 4)}`, afterLabel: it => `p ${s.Moran_p_val[it.dataIndex] < 0.001 ? '< 0.001' : fmt(s.Moran_p_val[it.dataIndex], 4)}` } } },
      scales: { x: axis('', false), y: { ...axis("Moran's I"), beginAtZero: true } } }) });
}
/* ---------- 6) ค่าวัดจริง vs ค่าทำนาย ---------- */
function chartScatter(mi) {
  const p = D.points, pred = p.pred[mi], m = D.models[mi];
  const pts = p.depth.map((d, i) => ({ x: d, y: pred[i] }));
  const hi = Math.ceil(Math.max(...p.depth, ...pred));
  make('c-scatter', { type: 'scatter', data: { datasets: [
      { label: MODEL_LABEL[m], data: pts, backgroundColor: MODEL_COLOR[m] + '8c', borderWidth: 0, pointRadius: 2.2, pointHoverRadius: 5 },
      { label: t('เส้น 1:1 (ทำนายตรงพอดี)'), type: 'line', data: [{ x: 0, y: 0 }, { x: hi, y: hi }], borderColor: REF, borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0 }] },
    options: base({ plugins: { legend: legendOpt, tooltip: { filter: it => it.datasetIndex === 0, callbacks: { label: it => `${t('วัดจริง')} ${fmt(it.raw.x, 2)} m → ${t('ทำนาย')} ${fmt(it.raw.y, 2)} m` } } },
      scales: { x: { ...axis(t('ความลึกที่วัดจริง (m)')), min: 0, max: hi }, y: { ...axis(t('ความลึกที่ทำนาย (m)')), min: 0, max: hi } } }) });
}
/* ---------- 7) Histogram residual ---------- */
function chartResHist(mi) {
  const p = D.points, pred = p.pred[mi], w = 0.25, lo = -4, hi = 4, n = Math.round((hi - lo) / w);
  const counts = new Array(n).fill(0); let under = 0, over = 0;
  p.depth.forEach((d, i) => { const r = d - pred[i]; if (r < lo) under++; else if (r >= hi) over++; else counts[Math.floor((r - lo) / w)]++; });
  const pts = counts.map((c, i) => ({ x: lo + (i + .5) * w, y: c }));   /* แกน x แบบ linear → tick เป็นเลขเต็ม −4 … 4 */
  make('c-reshist', { type: 'bar', data: { datasets: [{ data: pts, backgroundColor: pts.map(q => divColor(q.x, 3)), borderRadius: 2, borderSkipped: 'start', barPercentage: .92, categoryPercentage: 1 }] },
    options: base({ plugins: { legend: { display: false }, tooltip: { callbacks: { title: it => `${t('residual ช่วงกลาง')} ${fmt(it[0].raw.x, 3)} m`, label: it => `${it.raw.y.toLocaleString('en-US')} ${t('จุด')}` } } },
      scales: { x: { ...axis(t('Residual = วัดจริง − ทำนาย (m)'), false), type: 'linear', min: lo, max: hi, offset: false, ticks: { color: MUTED, stepSize: 1 } }, y: { ...axis(t('จำนวนจุด')), beginAtZero: true } } }) });
  $('reshist-note').textContent = `${t('นอกช่วง ±4 m')}: ${under + over} ${t('จุด')} (${t('ต่ำกว่า')} ${under} · ${t('สูงกว่า')} ${over})`;
}
/* ---------- 8) แผนที่ residual (x, y UTM) ---------- */
function chartResMap(mi) {
  const p = D.points, pred = p.pred[mi], lim = 3;
  const pts = p.x.map((x, i) => ({ x, y: p.y[i], r: p.depth[i] - pred[i] }));
  pts.sort((a, b) => Math.abs(a.r) - Math.abs(b.r));   // จุดคลาดมากวาดทีหลัง (อยู่บน)
  const xs = p.x, ys = p.y, x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // ล็อกสัดส่วน 1:1 (เมตรต่อเมตร) ด้วยความสูงกล่องตามความกว้าง
  const box = $('c-resmap').parentElement; box.style.aspectRatio = `${(x1 - x0) / (y1 - y0) * 1.04}`;
  make('c-resmap', { type: 'scatter', data: { datasets: [{ data: pts, pointBackgroundColor: pts.map(q => divColor(q.r, lim)), pointBorderWidth: 0, pointRadius: 2.4, pointHoverRadius: 6 }] },
    options: base({ plugins: { legend: { display: false }, tooltip: { callbacks: { label: it => [`Residual ${fmt(it.raw.r, 2)} m`, `E ${fmt(it.raw.x, 0)} · N ${fmt(it.raw.y, 0)}`] } } },
      scales: { x: { ...axis('Easting (m)'), min: x0, max: x1, ticks: { color: MUTED, maxTicksLimit: 5, callback: v => Math.round(v) } },
        y: { ...axis('Northing (m)'), min: y0, max: y1, ticks: { color: MUTED, maxTicksLimit: 5, callback: v => Math.round(v) } } } }) });
}

function renderAll() {
  if (!D) return;
  charts.forEach(c => c.destroy()); charts = [];
  const mi = D.models.indexOf($('cmodel').value);
  renderKPI(); chartError(); chartR2(); chartCV(); chartVolume(); chartMoran();
  chartScatter(mi); chartResHist(mi); chartResMap(mi);
}

export async function initCharts() {
  if (D) return;
  if (loading) return loading;
  if (!window.Chart) { $('charts-status').textContent = t('โหลด Chart.js ไม่สำเร็จ'); return; }
  loading = (async () => {
    $('charts-status').textContent = t('กำลังโหลดข้อมูลกราฟ…');
    try {
      const res = await fetch(DATA_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      D = await res.json();
    } catch (e) {
      console.error(e); $('charts-status').textContent = `${t('โหลดข้อมูลกราฟไม่สำเร็จ')} (${e.message})`; loading = null; return;
    }
    $('cmodel').innerHTML = D.models.map(m => `<option value="${m}">${MODEL_LABEL[m]}</option>`).join('');
    $('cmodel').value = D.models[D.summary.RMSE.indexOf(Math.min(...D.summary.RMSE))];   // เริ่มที่โมเดล RMSE ต่ำสุด
    $('charts-status').hidden = true; $('charts-body').hidden = false;
    $('cmodel').onchange = renderAll;
    $('cv-metric').onchange = () => { const i = charts.findIndex(c => c.canvas.id === 'c-cv'); charts[i].destroy(); charts.splice(i, 1); chartCV(); };
    document.addEventListener('gp:lang', renderAll);
    renderAll();
  })();
  return loading;
}
