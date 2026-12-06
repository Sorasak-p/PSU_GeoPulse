/* =====================================================================
 * map2d.js — 2D Raster Map บน canvas
 * - ภาพความละเอียดจริง (offscreen) เติมสีจาก LUT + idx → เปลี่ยนชุดสีเร็ว
 * - Zoom (ล้อเมาส์ / pinch / + −), Pan (ลาก / ลูกศร), hover / click คืนค่า [row, col]
 * - NoData = alpha 0 (โปร่งใส)
 * ===================================================================== */
export class Map2D {
  constructor(canvas, { onHover, onClick }) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.cam = { scale: 1, tx: 0, ty: 0 }; this.img = null; this.sel = null; this.active = false; this.fitted = false;
    this.onHover = onHover; this.onClick = onClick;
    this.#bind();
  }
  setRaster(r, vis) {
    this.r = r; this.vis = vis; this.sel = null; this.fitted = false;
    this.img = document.createElement('canvas'); this.img.width = r.width; this.img.height = r.height;
    this.imgData = this.img.getContext('2d').createImageData(r.width, r.height);
  }
  /** เติมสีใหม่จาก LUT (ไม่แตะค่าต้นฉบับ) */
  setLUT(lut) {
    if (!this.r) return;
    const { idx, mask } = this.vis, px = this.imgData.data;
    for (let i = 0, n = idx.length; i < n; i++) {
      const o = i * 4;
      if (!mask[i]) { px[o + 3] = 0; continue; }
      const c = idx[i] * 3; px[o] = lut[c]; px[o + 1] = lut[c + 1]; px[o + 2] = lut[c + 2]; px[o + 3] = 255;
    }
    this.img.getContext('2d').putImageData(this.imgData, 0, 0);
    this.draw();
  }
  setActive(on) { this.active = on; if (on && this.r && !this.fitted) this.fit(); this.draw(); }
  fit() {
    const w = this.cv.clientWidth || 1, h = this.cv.clientHeight || 1, r = this.r;
    this.cam.scale = Math.min(w / r.width, h / r.height) * .9;
    this.cam.tx = (w - r.width * this.cam.scale) / 2; this.cam.ty = (h - r.height * this.cam.scale) / 2;
    this.fitted = true; this.draw();
  }
  select(row, col) { this.sel = { row, col }; this.draw(); }
  zoom(f, cx = this.cv.clientWidth / 2, cy = this.cv.clientHeight / 2) {
    if (!this.r) return;
    const s = Math.min(80, Math.max(.2, this.cam.scale * f)), k = s / this.cam.scale;
    this.cam.tx = cx - (cx - this.cam.tx) * k; this.cam.ty = cy - (cy - this.cam.ty) * k; this.cam.scale = s; this.draw();
  }
  draw() {
    if (!this.img || !this.active) return;
    if (this.raf) return;   // รวมการวาดหลายครั้งในเฟรมเดียว
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      const { cv, ctx, cam, r } = this, dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, w, h);
      ctx.save(); ctx.translate(cam.tx, cam.ty); ctx.scale(cam.scale, cam.scale);
      ctx.fillStyle = '#e8edf4'; ctx.fillRect(0, 0, r.width, r.height);   // พื้นใต้ NoData
      ctx.imageSmoothingEnabled = false; ctx.drawImage(this.img, 0, 0);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1 / cam.scale; ctx.strokeRect(0, 0, r.width, r.height);
      if (this.sel) { ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2 / cam.scale; ctx.strokeRect(this.sel.col, this.sel.row, 1, 1); }
      ctx.restore();
    });
  }
  #toPixel(ev) {
    const rc = this.cv.getBoundingClientRect();
    return [Math.floor((ev.clientY - rc.top - this.cam.ty) / this.cam.scale), Math.floor((ev.clientX - rc.left - this.cam.tx) / this.cam.scale)];
  }
  #bind() {
    const cv = this.cv, pointers = new Map(); let drag = null;
    cv.addEventListener('wheel', e => { e.preventDefault(); const rc = cv.getBoundingClientRect(); this.zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - rc.left, e.clientY - rc.top); }, { passive: false });
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pointers.set(e.pointerId, e); drag = { x: e.clientX, y: e.clientY, moved: false, d0: null }; });
    cv.addEventListener('pointermove', e => {
      if (this.r) this.onHover(...this.#toPixel(e));
      if (!drag) return;
      pointers.set(e.pointerId, e);
      if (pointers.size === 2) {   // pinch zoom
        const [a, b] = [...pointers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), rc = cv.getBoundingClientRect();
        if (drag.d0) this.zoom(d / drag.d0, (a.clientX + b.clientX) / 2 - rc.left, (a.clientY + b.clientY) / 2 - rc.top);
        drag.d0 = d; drag.moved = true; return;
      }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      this.cam.tx += dx; this.cam.ty += dy; drag.x = e.clientX; drag.y = e.clientY; this.draw();
    });
    cv.addEventListener('pointerup', e => {
      pointers.delete(e.pointerId);
      if (drag && !drag.moved && this.r) this.onClick(...this.#toPixel(e));
      if (!pointers.size) drag = null;
    });
    cv.addEventListener('keydown', e => {
      const k = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
      if (k) { e.preventDefault(); this.cam.tx += k[0]; this.cam.ty += k[1]; this.draw(); }
      if (e.key === '+' || e.key === '=') this.zoom(1.25);
      if (e.key === '-') this.zoom(1 / 1.25);
    });
  }
}
