/* ============================================================
   Morblox — материалы и окружение
   Финиши (ткань / пластик / глянец / металл / неон / стекло)
   + процедурная env-карта, чтобы металл и глянец давали отражения.
   ============================================================ */

import * as THREE from "../../../vendor/three.module.min.js";

const FINISHES = {
  fabric: { roughness: 0.98, metalness: 0.02, sheen: 0.28, sheenRoughness: 0.85, clearcoat: 0, envMapIntensity: 0.42 },
  plastic: { roughness: 0.34, metalness: 0.08, clearcoat: 0.65, clearcoatRoughness: 0.35 },
  gloss: { roughness: 0.13, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 },
  metal: { roughness: 0.26, metalness: 1, envMapIntensity: 1.25 },
  soft: { roughness: 0.62, metalness: 0.04, clearcoat: 0.2 },
  neon: { roughness: 0.22, metalness: 0.25, emissiveBoost: 0.75, clearcoat: 0.5 },
  glass: { roughness: 0.05, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.42 },
};

/* Пониженный уровень графики: на телефонах физические материалы
   (clearcoat/sheen) слишком дорогие — переключаемся на standard. */
let LOW_TIER = false;

export function setMaterialTier(low) {
  LOW_TIER = !!low;
}

export function isLowTier() {
  return LOW_TIER;
}

function physical(color, preset = {}, extra = {}) {
  const p = FINISHES[preset.finish] || FINISHES.plastic;

  if (LOW_TIER) {
    const std = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: Math.min(1, (p.roughness ?? 0.4) + 0.06),
      metalness: p.metalness ?? 0.05,
      envMapIntensity: (p.envMapIntensity ?? 1) * 0.62,
      transparent: !!(p.transparent || extra.transparent),
      opacity: p.opacity ?? 1,
      ...extra,
    });
    if (p.emissiveBoost || extra.emissive) {
      std.emissive = new THREE.Color(extra.emissive || color);
      std.emissiveIntensity = extra.emissiveIntensity ?? p.emissiveBoost ?? 0.6;
    }
    return std;
  }

  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    roughness: p.roughness ?? 0.4,
    metalness: p.metalness ?? 0.05,
    sheen: p.sheen ?? 0,
    sheenRoughness: p.sheenRoughness ?? 0.5,
    clearcoat: p.clearcoat ?? 0,
    clearcoatRoughness: p.clearcoatRoughness ?? 0.2,
    envMapIntensity: (p.envMapIntensity ?? 1) * 0.62,
    transparent: !!(p.transparent || extra.transparent),
    opacity: p.opacity ?? 1,
    ...extra,
  });
  if (p.emissiveBoost || extra.emissive) {
    mat.emissive = new THREE.Color(extra.emissive || color);
    mat.emissiveIntensity = extra.emissiveIntensity ?? p.emissiveBoost ?? 0.6;
  }
  return mat;
}

const shade = (hex, amount) => {
  const c = new THREE.Color(hex);
  if (amount >= 0) c.lerp(new THREE.Color(0xffffff), amount);
  else c.lerp(new THREE.Color(0x000000), -amount);
  return `#${c.getHexString()}`;
};

/**
 * Набор материалов предмета.
 * item: { color, accent, finish }
 */
export function itemMaterials(item = {}) {
  const finish = item.finish || "plastic";
  const main = item.color || "#8fa4c8";
  const accent = item.accent || "#ffffff";

  return {
    finish,
    main: physical(main, { finish }),
    accent: physical(accent, { finish }, { emissive: accent, emissiveIntensity: 0.12 }),
    glow: physical(accent, { finish: "neon" }, { emissive: accent, emissiveIntensity: 1.35 }),
    dark: physical(shade(main, -0.45), { finish: finish === "fabric" ? "fabric" : "soft" }),
    light: physical(shade(main, 0.55), { finish: finish === "fabric" ? "fabric" : "soft" }),
    metal: physical(0xd6ddea, { finish: "metal" }),
    glass: physical(shade(accent, 0.25), { finish: "glass" }, { emissive: accent, emissiveIntensity: 0.06 }),
  };
}

/** Материалы тела аватара */
export function bodyMaterials(skin = "#e6b088") {
  return {
    skin: physical(skin, { finish: "soft" }, { roughness: 0.82, envMapIntensity: 0.32 }),
    skinDark: physical(shade(skin, -0.16), { finish: "soft" }, { roughness: 0.84, envMapIntensity: 0.3 }),
    shirt: physical("#5b6f96", { finish: "fabric" }),
    shirtDark: physical(shade("#5b6f96", -0.28), { finish: "fabric" }),
    pants: physical("#3c4765", { finish: "fabric" }),
    pantsDark: physical(shade("#3c4765", -0.22), { finish: "fabric" }),
    shoe: physical("#242a38", { finish: "plastic" }),
    sole: physical("#e8eef8", { finish: "soft" }),
    hair: physical("#2d3340", { finish: "soft" }),
    eye: physical("#171b23", { finish: "gloss" }),
    eyeLight: physical("#f6f9ff", { finish: "gloss" }),
    mouth: physical("#a8735a", { finish: "soft" }),
    brow: physical("#333944", { finish: "soft" }),
  };
}

/**
 * Процедурная среда: тёмная студия с несколькими софтбоксами.
 * Даёт глянцу и металлу живые отражения.
 */
export function createEnvironment(renderer) {
  const envScene = new THREE.Scene();

  const room = new THREE.Mesh(
    new THREE.BoxGeometry(24, 18, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe8ebf0), side: THREE.BackSide })
  );
  room.position.y = 6;
  envScene.add(room);

  const panel = (color, intensity, size, pos, rot) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    envScene.add(mesh);
  };

  // студийные софтбоксы — светлые, без цветных акцентов
  panel(0xffffff, 3.2, [10, 10], [0, 11, 5], [Math.PI / 2.2, 0, 0]);
  panel(0xffffff, 1.5, [8, 10], [-11, 6, 1], [0, Math.PI / 2, 0]);
  panel(0xffffff, 1.1, [7, 9], [11, 4, -2], [0, -Math.PI / 2, 0]);
  panel(0xdfe6f2, 0.9, [12, 6], [0, 5, -11], [0, 0, 0]);
  // светлый пол, чтобы отражения не были чёрными
  panel(0xf2f4f8, 1.2, [20, 20], [0, -4, 0], [-Math.PI / 2, 0, 0]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const target = pmrem.fromScene(envScene, 0.03);
  pmrem.dispose();

  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });

  return target.texture;
}
