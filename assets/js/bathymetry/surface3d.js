/* =====================================================================
 * surface3d.js — 3D Bathymetric Surface (Three.js)
 * - Local origin = กึ่งกลางราสเตอร์ (เลี่ยงปัญหา floating-point ของพิกัด UTM)
 * - แกน X = ตะวันออก (m), Z = ใต้ (m), Y = ค่าราสเตอร์ × exaggeration × (−1 เมื่อ "ใต้ระดับศูนย์")
 * - ระยะแนวราบใช้ pixel size จริง → รักษาสัดส่วนตาม spatial resolution
 * - สามเหลี่ยมเฉพาะช่องที่มุมทั้ง 3 จุดเป็นค่าจริง → NoData ไม่กลายเป็นพื้นผิว
 * - วาดเฉพาะตอนมีการเปลี่ยนแปลง (on-demand rendering) และหยุดเมื่อซ่อนมุมมอง
 * ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const MAX_MESH_PIXELS = 1_000_000;   // เกินนี้ลดความละเอียดเฉพาะ mesh (ค่าต้นฉบับ/สถิติยังใช้ครบ)

export class Surface3D {
  constructor(container, { onHover, onClick }) {
    this.el = container; this.opt = { exag: 2, below: true, wire: false, grid: true, colorMode: 'ramp' };
    this.active = true; this.dirty = true;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.renderer.setClearColor(0xf8fafc);
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 1, 200000);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true; this.controls.screenSpacePanning = true;
    this.controls.listenToKeyEvents(window);
    this.controls.addEventListener('change', () => { this.dirty = true; });
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(1, 2, 1.2); this.scene.add(sun);
    this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2();
    this.#bind(onHover, onClick);
    const loop = () => {
      requestAnimationFrame(loop);
      if (!this.active || document.hidden) return;
      const moved = this.controls.update();       // คืน true ระหว่าง damping
      if (moved || this.dirty) { this.renderer.render(this.scene, this.camera); this.dirty = false; }
    };
    loop();
  }
  setRaster(r, vis) {
    this.r = r; this.vis = vis;
    const stride = Math.max(1, Math.ceil(Math.sqrt((r.width * r.height) / MAX_MESH_PIXELS)));
    const cols = Math.ceil(r.width / stride), rows = Math.ceil(r.height / stride), n = cols * rows;
    const cx = r.width * r.resX / 2, cz = r.height * Math.abs(r.resY) / 2;
    const pos = new Float32Array(n * 3), rawY = new Float32Array(n), ok = new Uint8Array(n), src = new Uint32Array(n);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const R = Math.min(r.height - 1, j * stride), C = Math.min(r.width - 1, i * stride), p = R * r.width + C, k = j * cols + i;
      pos[k * 3] = (C + .5) * r.resX - cx; pos[k * 3 + 2] = (R + .5) * Math.abs(r.resY) - cz;
      src[k] = p; if (vis.mask[p]) { ok[k] = 1; rawY[k] = r.data[p]; }
    }
    const idx = [];
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      if (ok[a] && ok[c] && ok[b]) idx.push(a, c, b);
      if (ok[b] && ok[c] && ok[d]) idx.push(b, c, d);
    }
    this.m = { stride, cols, rows, cx, cz, rawY, ok, src, extent: Math.max(cx, cz) * 2, triangles: idx.length / 3 };
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .85, metalness: 0 }));
    this.scene.add(this.mesh);
    this.#vertical(); this.#material(); this.#grid(); this.resetCamera();
  }
  setLUT(lut) {
    if (!this.mesh) return;
    const c = this.mesh.geometry.attributes.color.array, { ok, src } = this.m, idx = this.vis.idx;
    for (let k = 0; k < ok.length; k++) { if (!ok[k]) continue; const l = idx[src[k]] * 3; c[k * 3] = lut[l] / 255; c[k * 3 + 1] = lut[l + 1] / 255; c[k * 3 + 2] = lut[l + 2] / 255; }
    this.mesh.geometry.attributes.color.needsUpdate = true; this.dirty = true;
  }
  set(opt) { Object.assign(this.opt, opt); if ('exag' in opt || 'below' in opt) this.#vertical(); if ('wire' in opt || 'colorMode' in opt) this.#material(); if ('grid' in opt && this.gridObj) this.gridObj.visible = this.opt.grid; this.dirty = true; }
  setActive(on) { this.active = on; this.dirty = true; if (on) this.resize(); }
  resize() { const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1; this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.dirty = true; }
  resetCamera() {
    if (!this.m) return;
    const e = this.m.extent, k = this.camera.aspect < 1 ? 1.25 / this.camera.aspect : 1;
    this.camera.position.set(e * .55 * k, e * .6 * k, e * .8 * k); this.camera.near = e / 1000; this.camera.far = e * 40; this.camera.updateProjectionMatrix();
    this.controls.target.set(0, this.opt.below ? -this.r.stats.mean * this.opt.exag * .5 : 0, 0); this.controls.update(); this.dirty = true;
  }
  zoom(f) { const t = this.controls.target; this.camera.position.sub(t).multiplyScalar(f).add(t); this.dirty = true; }
  select(row, col) {
    const v = this.r?.data[row * this.r.width + col];
    if (!this.mesh || !this.vis.mask[row * this.r.width + col]) { if (this.marker) this.marker.visible = false; this.dirty = true; return; }
    if (!this.marker) { this.marker = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf59e0b })); this.scene.add(this.marker); }
    this.marker.scale.setScalar(this.m.extent / 250);
    this.marker.position.set((col + .5) * this.r.resX - this.m.cx, v * this.opt.exag * (this.opt.below ? -1 : 1), (row + .5) * Math.abs(this.r.resY) - this.m.cz);
    this.marker.visible = true; this.sel = [row, col]; this.dirty = true;
  }
  #vertical() {
    if (!this.mesh) return;
    const p = this.mesh.geometry.attributes.position, s = this.opt.exag * (this.opt.below ? -1 : 1), y = this.m.rawY;
    for (let k = 0; k < y.length; k++) p.array[k * 3 + 1] = y[k] * s;
    p.needsUpdate = true; this.mesh.geometry.computeVertexNormals(); this.mesh.geometry.computeBoundingSphere();
    if (this.sel) this.select(...this.sel);
  }
  #material() {
    if (!this.mesh) return;
    const mt = this.mesh.material; mt.wireframe = this.opt.wire; mt.vertexColors = this.opt.colorMode === 'ramp';
    mt.color.set(this.opt.colorMode === 'ramp' ? 0xffffff : 0x6366f1); mt.needsUpdate = true;
  }
  #grid() {
    if (this.gridObj) { this.scene.remove(this.gridObj); this.gridObj.geometry.dispose(); }
    const size = Math.ceil(this.m.extent / 100) * 100;
    this.gridObj = new THREE.GridHelper(size, Math.max(4, Math.round(size / 100)), 0x4f46e5, 0xcbd5e1);   // ช่องละ 100 m ที่ y = 0
    this.gridObj.material.transparent = true; this.gridObj.material.opacity = .7; this.gridObj.visible = this.opt.grid;
    this.scene.add(this.gridObj);
  }
  #pick(ev) {
    if (!this.mesh) return null;
    const rc = this.renderer.domElement.getBoundingClientRect();
    this.ndc.set(((ev.clientX - rc.left) / rc.width) * 2 - 1, -((ev.clientY - rc.top) / rc.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    const hit = this.ray.intersectObject(this.mesh)[0]; if (!hit) return null;
    return [Math.floor((hit.point.z + this.m.cz) / Math.abs(this.r.resY)), Math.floor((hit.point.x + this.m.cx) / this.r.resX)];
  }
  #bind(onHover, onClick) {
    const el = this.renderer.domElement; let down = null, pending = false;
    el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', e => {
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 4) { const rc = this.#pick(e); if (rc) onClick(...rc); }
      down = null;
    });
    el.addEventListener('pointermove', e => {
      if (pending || !this.mesh || (e.buttons && down)) return;   // ไม่ raycast ระหว่างหมุนกล้อง
      pending = true;
      requestAnimationFrame(() => { pending = false; const rc = this.#pick(e); if (rc) onHover(...rc); });
    });
  }
}
