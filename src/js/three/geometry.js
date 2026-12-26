/* ============================================================
   Morblox — геометрия: скруглённые боксы, трубы, спрайты свечения
   Скругление делается проецированием вершин бокса на внутренний
   параллелепипед + радиус, поэтому предметы не выглядят «фанерой».
   ============================================================ */

import * as THREE from "../../../vendor/three.module.min.js";

const geoCache = new Map();

function keyOf(parts) {
  return parts.map((p) => (typeof p === "number" ? p.toFixed(3) : p)).join("|");
}

/** Скруглённый параллелепипед (кэшируется) */
export function roundedBox(w, h, d, radius = 0.08, seg = 3) {
  const key = "rb|" + keyOf([w, h, d, radius, seg]);
  if (geoCache.has(key)) return geoCache.get(key);

  const geo = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2);
  const pos = geo.attributes.position;
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const r = Math.max(0.001, Math.min(radius, hw * 0.98, hh * 0.98, hd * 0.98));
  const ix = hw - r;
  const iy = hh - r;
  const iz = hd - r;

  const v = new THREE.Vector3();
  const q = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    q.set(
      THREE.MathUtils.clamp(v.x, -ix, ix),
      THREE.MathUtils.clamp(v.y, -iy, iy),
      THREE.MathUtils.clamp(v.z, -iz, iz)
    );
    n.copy(v).sub(q);
    if (n.lengthSq() > 1e-9) {
      n.normalize().multiplyScalar(r).add(q);
      pos.setXYZ(i, n.x, n.y, n.z);
    }
  }

  geo.computeVertexNormals();
  geoCache.set(key, geo);
  return geo;
}

/** Цилиндр / конус (кэш) */
export function cylinder(rTop, rBottom, h, seg = 24, open = false) {
  const key = "cy|" + keyOf([rTop, rBottom, h, seg, open]);
  if (geoCache.has(key)) return geoCache.get(key);
  const geo = new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1, open);
  geoCache.set(key, geo);
  return geo;
}

/** Сфера */
export function sphereGeo(r, seg = 22) {
  const key = "sp|" + keyOf([r, seg]);
  if (geoCache.has(key)) return geoCache.get(key);
  const geo = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7));
  geoCache.set(key, geo);
  return geo;
}

/** Тор */
export function torusGeo(r, tube, arc = Math.PI * 2, seg = 28) {
  const key = "to|" + keyOf([r, tube, arc, seg]);
  if (geoCache.has(key)) return geoCache.get(key);
  const geo = new THREE.TorusGeometry(r, tube, 12, seg, arc);
  geoCache.set(key, geo);
  return geo;
}

/** Труба по точкам — шнурки, провода, завязки */
export function tubeGeo(points, radius = 0.03, tubular = 32) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  return new THREE.TubeGeometry(curve, tubular, radius, 8, false);
}

/* ---------- текстура мягкого свечения для спрайтов ---------- */
let glowTexture = null;
export function glowSpriteTexture() {
  if (glowTexture) return glowTexture;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.55)");
  g.addColorStop(0.55, "rgba(255,255,255,0.16)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  glowTexture = new THREE.CanvasTexture(canvas);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

/** Радиальный градиент для «пятна» под аватаром */
let floorTexture = null;
export function floorGlowTexture() {
  if (floorTexture) return floorTexture;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(140,175,255,0.55)");
  g.addColorStop(0.45, "rgba(120,150,255,0.18)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  floorTexture = new THREE.CanvasTexture(canvas);
  floorTexture.colorSpace = THREE.SRGBColorSpace;
  return floorTexture;
}

/** Мягкая «фейковая» тень под аватаром (когда карта теней отключена) */
let blobTexture = null;
export function shadowBlobTexture() {
  if (blobTexture) return blobTexture;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(4,7,12,0.88)");
  g.addColorStop(0.42, "rgba(4,7,12,0.52)");
  g.addColorStop(1, "rgba(4,7,12,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  blobTexture = new THREE.CanvasTexture(canvas);
  blobTexture.colorSpace = THREE.SRGBColorSpace;
  return blobTexture;
}

export function disposeGeometryCache() {
  geoCache.forEach((geo) => geo.dispose());
  geoCache.clear();
}
