/* =====================================================================
 * ramps.js — Color ramps + Lookup table (LUT) 256 สี
 * ใช้ชุดเดียวกันทั้ง 2D, 3D, legend และ histogram
 * LUT: คำนวณสีล่วงหน้า 256 ระดับ → เปลี่ยนชุดสีแล้วเติมสีใหม่จาก index ได้ทันที (ไม่ต้องคำนวณ ramp ทุกพิกเซล)
 * ===================================================================== */
export const RAMPS = {
  // Bathymetry: ค่าน้อย = ฟ้าอ่อน → ค่ามาก = น้ำเงินเข้ม (ใช้แสดงผลเท่านั้น ไม่ได้ยืนยันว่าค่าคือความลึก)
  bathymetry: [[0, [224, 243, 248]], [.15, [171, 217, 233]], [.35, [116, 173, 209]], [.55, [69, 117, 180]], [.75, [49, 54, 149]], [1, [8, 29, 88]]],
  terrain: [[0, [36, 74, 140]], [.2, [45, 140, 190]], [.4, [90, 180, 120]], [.6, [210, 200, 120]], [.8, [160, 110, 70]], [1, [245, 245, 245]]],
  viridis: [[0, [68, 1, 84]], [.25, [59, 82, 139]], [.5, [33, 145, 140]], [.75, [94, 201, 98]], [1, [253, 231, 37]]],
  gray: [[0, [20, 20, 20]], [1, [240, 240, 240]]]
};

function rgbAt(stops, t) {
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1], [t1, c1] = stops[i], k = (t - t0) / (t1 - t0 || 1);
      return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k];
    }
  }
  return stops[stops.length - 1][1];
}

/** LUT 256 × RGB (Uint8) */
export function buildLUT(name, invert = false) {
  const stops = RAMPS[name] || RAMPS.viridis, lut = new Uint8Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const c = rgbAt(stops, invert ? 1 - i / 255 : i / 255);
    lut[i * 3] = Math.round(c[0]); lut[i * 3 + 1] = Math.round(c[1]); lut[i * 3 + 2] = Math.round(c[2]);
  }
  return lut;
}

export const lutCSS = (lut, i) => `rgb(${lut[i * 3]},${lut[i * 3 + 1]},${lut[i * 3 + 2]})`;
export function legendGradient(lut) {
  const stops = [];
  for (let k = 0; k <= 10; k++) stops.push(`${lutCSS(lut, Math.round(k * 25.5))} ${k * 10}%`);
  return `linear-gradient(90deg, ${stops.join(',')})`;
}
