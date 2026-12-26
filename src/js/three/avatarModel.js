/* ============================================================
   Morblox — 3D-модель аватара и предметов (blocky-стиль R6)
   Формы скруглённые, материалы с финишами, есть анимированные
   детали: нимб крутится, плащ качается, крылья машут, питомец
   парит, джетпак светится.
   Единицы: 1 = половина торса. Стопы на y = 0.
   ============================================================ */

import * as THREE from "../../../vendor/three.module.min.js";
import { roundedBox, cylinder, sphereGeo, torusGeo, tubeGeo, glowSpriteTexture } from "./geometry.js";
import { itemMaterials, bodyMaterials } from "./materials.js";

/* ---------- размеры скелета ---------- */
export const DIMS = {
  headTop: 5.2,
  headCenter: 4.62,
  torsoCenter: 3,
  legY: 1,
  armX: 1.54,
};

/* ---------- конструкторы мешей ---------- */
const flag = (m) => {
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

const put = (m, pos = {}, rot = {}) => {
  m.position.set(pos.x || 0, pos.y || 0, pos.z || 0);
  m.rotation.set(rot.x || 0, rot.y || 0, rot.z || 0);
  return m;
};

/** скруглённый бокс */
const b = (w, h, d, mat, pos, rot, r = 0.08) =>
  put(flag(new THREE.Mesh(roundedBox(w, h, d, r), mat)), pos, rot);

/** цилиндр */
const c = (rTop, rBot, h, mat, pos, rot, seg = 22) =>
  put(flag(new THREE.Mesh(cylinder(rTop, rBot, h, seg), mat)), pos, rot);

/** сфера */
const s = (rad, mat, pos, scale, seg = 20) => {
  const m = flag(new THREE.Mesh(sphereGeo(rad, seg), mat));
  put(m, pos);
  if (scale) m.scale.set(scale.x ?? 1, scale.y ?? 1, scale.z ?? 1);
  return m;
};

/** тор */
const t = (rad, tube, mat, pos, rot, arc = Math.PI * 2) =>
  put(flag(new THREE.Mesh(torusGeo(rad, tube, arc), mat)), pos, rot);

/** труба по точкам */
const pipe = (points, radius, mat) => flag(new THREE.Mesh(tubeGeo(points, radius), mat));

/** мягкое свечение (спрайт) */
const glow = (color, scale, pos = {}) => {
  const mat = new THREE.SpriteMaterial({
    map: glowSpriteTexture(),
    color: new THREE.Color(color),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.42,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale, scale, 1);
  sp.position.set(pos.x || 0, pos.y || 0, pos.z || 0);
  sp.name = "glowSprite";
  return sp;
};

/** помечаем деталь как анимируемую */
const anim = (obj, kind) => {
  obj.name = kind;
  return obj;
};

/* ============================================================
   Базовое тело
   ============================================================ */
function buildBody(skin) {
  const g = new THREE.Group();
  g.name = "body";
  const m = bodyMaterials(skin);

  /* ---------- ноги ---------- */
  const legs = new THREE.Group();
  legs.name = "legs";
  [-0.53, 0.53].forEach((x) => {
    legs.add(b(0.94, 1.98, 0.94, m.pants, { x, y: 1 }, {}, 0.07));
    legs.add(b(0.97, 0.12, 0.97, m.pantsDark, { x, y: 0.36 }, {}, 0.05)); // манжета
    legs.add(b(0.96, 0.4, 0.99, m.shoe, { x, y: 0.21, z: 0.05 }, {}, 0.12)); // ботинок
    legs.add(b(0.98, 0.1, 1.02, m.sole, { x, y: 0.05, z: 0.06 }, {}, 0.05)); // подошва
  });
  g.add(legs);

  /* ---------- торс ---------- */
  const torso = new THREE.Group();
  torso.name = "torso";
  torso.add(b(2, 2, 1, m.shirt, { y: 3 }, {}, 0.16));
  torso.add(b(1.72, 0.16, 0.94, m.shirtDark, { y: 2.05 }, {}, 0.06)); // низ
  torso.add(b(0.9, 0.1, 0.5, m.shirtDark, { y: 4, z: 0.02 }, {}, 0.04)); // ворот
  torso.add(b(0.28, 0.28, 0.52, m.skinDark, { y: 4.03 }, {}, 0.08)); // шея
  g.add(torso);

  /* ---------- руки ---------- */
  [-1, 1].forEach((side) => {
    const arm = new THREE.Group();
    arm.name = side < 0 ? "armL" : "armR";
    arm.position.set(side * DIMS.armX, 4, 0);
    arm.add(b(0.96, 1.16, 0.96, m.shirt, { y: -0.6 }, {}, 0.12)); // рукав
    arm.add(b(0.94, 0.08, 0.94, m.shirtDark, { y: -1.2 }, {}, 0.03)); // манжета
    arm.add(b(0.9, 0.7, 0.9, m.skin, { y: -1.6 }, {}, 0.14)); // предплечье
    arm.add(s(0.47, m.skin, { y: -1.96 }, { y: 0.82 }, 18)); // ладонь
    g.add(arm);
  });

  /* ---------- голова ---------- */
  const head = new THREE.Group();
  head.name = "head";
  head.position.set(0, DIMS.headCenter, 0);

  head.add(b(1.2, 1.2, 1.2, m.skin, {}, {}, 0.16));

  /* волосы */
  const hair = new THREE.Group();
  hair.add(b(1.24, 0.24, 1.24, m.hair, { y: 0.5 }, {}, 0.12));
  hair.add(b(1.24, 0.5, 0.22, m.hair, { y: 0.24, z: -0.52 }, {}, 0.09));
  hair.add(b(1.24, 0.42, 0.12, m.hair, { y: 0.3, z: 0.56, }, { x: 0.06 }, 0.06));
  [-1, 1].forEach((side) =>
    hair.add(b(0.14, 0.42, 1.1, m.hair, { x: side * 0.56, y: 0.22 }, {}, 0.07))
  );
  hair.add(b(0.5, 0.16, 0.1, m.hair, { x: -0.2, y: 0.55, z: 0.58, }, { x: -0.12 }, 0.05));
  head.add(hair);

  /* глаза */
  [-1, 1].forEach((side) => {
    head.add(b(0.17, 0.24, 0.06, m.eye, { x: side * 0.25, y: 0.09, z: 0.585 }, {}, 0.05));
    head.add(b(0.06, 0.08, 0.03, m.eyeLight, { x: side * 0.25 + 0.04, y: 0.15, z: 0.615 }, {}, 0.02));
    head.add(b(0.24, 0.05, 0.04, m.brow, { x: side * 0.25, y: 0.26, z: 0.585 }, { z: -side * 0.06 }, 0.02));
  });

  /* нос, рот, уши */
  head.add(b(0.14, 0.12, 0.08, m.skinDark, { y: -0.02, z: 0.6 }, {}, 0.04));
  head.add(b(0.26, 0.06, 0.05, m.mouth, { y: -0.24, z: 0.59 }, {}, 0.03));
  [-1, 1].forEach((side) => head.add(b(0.1, 0.24, 0.2, m.skinDark, { x: side * 0.61, y: 0.02 }, {}, 0.05)));

  g.add(head);

  g.userData = {
    head,
    torso,
    legs,
    arms: [g.getObjectByName("armL"), g.getObjectByName("armR")],
  };
  return g;
}

/* ============================================================
   Предметы
   ============================================================ */
const ITEM_BUILDERS = {
  /* ================= ГОЛОВА ================= */
  cap: (m) => {
    const g = new THREE.Group();
    g.add(b(1.32, 0.46, 1.32, m.main, { y: 5.34 }, {}, 0.2)); // купол
    g.add(b(1.34, 0.1, 1.34, m.accent, { y: 5.13 }, {}, 0.05)); // ободок
    g.add(b(1.36, 0.11, 0.78, m.main, { y: 5.19, z: 0.82 }, {}, 0.05)); // козырёк
    g.add(b(1.3, 0.07, 0.16, m.accent, { y: 5.22, z: 0.5 }, {}, 0.03)); // кант
    g.add(s(0.07, m.accent, { y: 5.6 }, null, 12)); // пуговица
    [-1, 1].forEach((side) =>
      g.add(b(0.05, 0.34, 0.9, m.dark, { x: side * 0.56, y: 5.34, z: -0.1 }, {}, 0.02))
    );
    return g;
  },
  beanie: (m) => {
    const g = new THREE.Group();
    g.add(b(1.36, 0.56, 1.36, m.main, { y: 5.38 }, {}, 0.24));
    g.add(b(1.44, 0.22, 1.44, m.accent, { y: 5.12 }, {}, 0.09)); // отворот
    g.add(b(1.42, 0.05, 1.42, m.light, { y: 5.23 }, {}, 0.02));
    const pom = anim(new THREE.Group(), "float");
    pom.position.y = 5.78;
    pom.add(s(0.15, m.main, {}, null, 16));
    pom.add(s(0.1, m.accent, { x: 0.13, y: -0.1 }, null, 12));
    pom.add(s(0.09, m.light, { x: -0.12, y: -0.08 }, null, 12));
    g.add(pom);
    return g;
  },
  tophat: (m) => {
    const g = new THREE.Group();
    g.add(c(0.92, 0.92, 0.08, m.main, { y: 5.26 }, {}, 30)); // поля
    g.add(t(0.9, 0.03, m.light, { y: 5.3 }, { x: Math.PI / 2 }, Math.PI * 2));
    g.add(c(0.54, 0.58, 1.0, m.main, { y: 5.8 }, {}, 30)); // тулья
    g.add(c(0.55, 0.55, 0.18, m.accent, { y: 5.42 }, {}, 30)); // лента
    g.add(b(0.22, 0.16, 0.06, m.metal, { y: 5.42, z: 0.56 }, {}, 0.03)); // пряжка
    g.add(c(0.54, 0.54, 0.06, m.dark, { y: 6.29 }, {}, 30));
    return g;
  },
  crown: (m) => {
    const g = new THREE.Group();
    g.add(c(0.68, 0.66, 0.24, m.main, { y: 5.3 }, {}, 26)); // обод
    g.add(c(0.62, 0.62, 0.2, m.dark, { y: 5.34 }, {}, 26)); // бархат внутри
    g.add(c(0.7, 0.7, 0.05, m.accent, { y: 5.2 }, {}, 26)); // нижняя окантовка
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const x = Math.cos(a) * 0.6;
      const z = Math.sin(a) * 0.6;
      g.add(c(0.07, 0.15, 0.4, m.main, { x, y: 5.58, z }, {}, 8)); // зубец
      const gem = anim(s(0.075, m.glow, { x, y: 5.82, z }, null, 12), "pulse");
      gem.userData.phase = i * 0.9;
      g.add(gem);
      g.add(glow(m.accent, 0.16, { x, y: 5.92, z }));
    }
    return g;
  },
  helmet: (m) => {
    const g = new THREE.Group();
    const dome = flag(
      new THREE.Mesh(new THREE.SphereGeometry(0.86, 28, 18, 0, Math.PI * 2, 0, Math.PI / 1.75), m.main)
    );
    dome.position.set(0, 4.7, 0);
    dome.scale.set(1, 1.06, 1.04);
    g.add(dome);
    g.add(t(0.86, 0.05, m.accent, { y: 4.72 }, { x: Math.PI / 2 }, Math.PI * 2)); // кант
    g.add(b(1.06, 0.3, 0.16, m.dark, { y: 4.84, z: 0.58 }, {}, 0.08)); // рамка визора
    g.add(b(0.94, 0.16, 0.06, m.glow, { y: 4.84, z: 0.67 }, {}, 0.05)); // визор
    [-1, 1].forEach((side) => {
      g.add(b(0.12, 0.46, 0.5, m.main, { x: side * 0.72, y: 4.6 }, {}, 0.08)); // наушники
      g.add(c(0.1, 0.1, 0.08, m.accent, { x: side * 0.79, y: 4.6 }, { z: Math.PI / 2 }, 12));
    });
    g.add(b(0.2, 0.36, 0.1, m.accent, { y: 5.36, z: 0.36 }, {}, 0.05)); // гребень
    g.add(pipe([[-0.5, 4.35, 0.4], [-0.2, 4.15, 0.55], [0.2, 4.15, 0.55], [0.5, 4.35, 0.4]], 0.035, m.dark)); // ремешок
    return g;
  },
  horns: (m) => {
    const g = new THREE.Group();
    g.add(b(1.3, 0.18, 1.3, m.dark, { y: 5.22 }, {}, 0.08));
    [-1, 1].forEach((side) => {
      const horn = new THREE.Group();
      horn.position.set(side * 0.42, 5.3, 0);
      horn.add(c(0.03, 0.15, 0.42, m.main, { y: 0.2 }, { z: -side * 0.3 }, 12));
      horn.add(c(0.01, 0.05, 0.36, m.main, { x: side * 0.16, y: 0.54 }, { z: -side * 0.7 }, 10));
      horn.add(c(0.05, 0.05, 0.06, m.metal, { y: 0.02 }, {}, 10));
      horn.add(glow(m.accent, 0.2, { x: side * 0.22, y: 0.7 }));
      g.add(horn);
    });
    return g;
  },
  headphones: (m) => {
    const g = new THREE.Group();
    g.add(t(0.76, 0.075, m.main, { y: 4.62 }, {}, Math.PI)); // дуга
    g.add(t(0.76, 0.035, m.accent, { y: 4.62 }, {}, Math.PI));
    [-1, 1].forEach((side) => {
      g.add(c(0.24, 0.24, 0.18, m.main, { x: side * 0.78, y: 4.56 }, { z: Math.PI / 2 }, 20)); // чашка
      g.add(t(0.2, 0.04, m.accent, { x: side * 0.86, y: 4.56 }, { y: Math.PI / 2 }, Math.PI * 2)); // подсветка
      g.add(c(0.2, 0.2, 0.06, m.dark, { x: side * 0.7, y: 4.56 }, { z: Math.PI / 2 }, 18)); // амбушюра
      g.add(glow(m.accent, 0.17, { x: side * 0.92, y: 4.56 }));
    });
    g.add(pipe([[0.78, 4.4, 0.18], [0.9, 4.2, 0.34], [0.82, 4.04, 0.46]], 0.028, m.dark)); // микрофон
    g.add(s(0.06, m.accent, { x: 0.82, y: 4.04, z: 0.46 }, null, 10));
    return g;
  },
  wizard: (m) => {
    const g = new THREE.Group();
    g.add(c(0.88, 0.88, 0.1, m.main, { y: 5.27 }, {}, 28));
    g.add(c(0.62, 0.72, 0.42, m.main, { y: 5.5 }, {}, 24));
    g.add(c(0.34, 0.62, 0.5, m.main, { y: 5.92 }, { z: 0.04 }, 22));
    g.add(c(0.05, 0.34, 0.44, m.main, { x: 0.1, y: 6.3 }, { z: 0.22 }, 18));
    g.add(t(0.62, 0.045, m.accent, { y: 5.33 }, { x: Math.PI / 2 }, Math.PI * 2)); // лента
    const star = anim(new THREE.Group(), "spin");
    star.position.set(0.16, 6.5, 0.02);
    star.add(s(0.1, m.glow, {}, null, 10));
    for (let i = 0; i < 4; i++) {
      star.add(b(0.34, 0.02, 0.02, m.accent, {}, { z: (i * Math.PI) / 4 }, 0.01));
    }
    star.add(glow(m.accent, 0.3));
    g.add(star);
    return g;
  },
  ears: (m) => {
    const g = new THREE.Group();
    g.add(b(1.3, 0.16, 1.3, m.dark, { y: 5.24 }, {}, 0.07));
    [-1, 1].forEach((side) => {
      const ear = new THREE.Group();
      ear.position.set(side * 0.33, 5.5, 0);
      ear.rotation.z = -side * 0.16;
      ear.add(b(0.34, 0.56, 0.22, m.main, { y: 0.16 }, {}, 0.16));
      ear.add(s(0.17, m.main, { y: 0.44 }, { y: 0.9 }, 14));
      ear.add(b(0.16, 0.3, 0.05, m.accent, { y: 0.16, z: 0.11 }, {}, 0.07));
      g.add(ear);
    });
    return g;
  },
  halo: (m) => {
    const g = new THREE.Group();
    const ring = anim(new THREE.Group(), "spin");
    ring.position.y = 5.74;
    ring.add(t(0.46, 0.06, m.main, {}, { x: Math.PI / 2 }, Math.PI * 2));
    ring.add(t(0.46, 0.025, m.glow, { y: 0.02 }, { x: Math.PI / 2 }, Math.PI * 2));
    g.add(ring);
    g.add(glow(m.accent, 0.7, { y: 5.76 }));
    const spark = anim(new THREE.Group(), "spin");
    spark.position.y = 5.74;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      spark.add(s(0.05, m.glow, { x: Math.cos(a) * 0.46, z: Math.sin(a) * 0.46 }, null, 8));
    }
    g.add(spark);
    g.add(b(1.28, 0.1, 1.28, m.dark, { y: 5.24 }, {}, 0.05));
    return g;
  },

  /* ================= ЛИЦО ================= */
  glasses: (m) => {
    const g = new THREE.Group();
    [-1, 1].forEach((side) => {
      g.add(b(0.46, 0.38, 0.1, m.main, { x: side * 0.29, y: 4.68, z: 0.62 }, {}, 0.12)); // оправа
      g.add(b(0.36, 0.28, 0.04, m.glass, { x: side * 0.29, y: 4.68, z: 0.672 }, {}, 0.1)); // стекло
      g.add(b(0.3, 0.03, 0.03, m.light, { x: side * 0.29, y: 4.78, z: 0.678 }, { z: 0.3 }, 0.01)); // блик
      g.add(b(0.1, 0.07, 0.36, m.main, { x: side * 0.6, y: 4.68, z: 0.45 }, {}, 0.03)); // дужка
      g.add(s(0.04, m.metal, { x: side * 0.53, y: 4.68, z: 0.6 }, null, 8)); // шарнир
    });
    g.add(b(0.2, 0.06, 0.06, m.main, { y: 4.68, z: 0.63 }, {}, 0.03)); // мост
    return g;
  },
  shades: (m) => {
    const g = new THREE.Group();
    [-1, 1].forEach((side) => {
      g.add(b(0.6, 0.36, 0.12, m.main, { x: side * 0.31, y: 4.72, z: 0.62 }, {}, 0.14));
      g.add(b(0.52, 0.28, 0.05, m.glass, { x: side * 0.31, y: 4.72, z: 0.676 }, {}, 0.12));
      g.add(b(0.1, 0.08, 0.34, m.main, { x: side * 0.62, y: 4.72, z: 0.46 }, {}, 0.03));
    });
    g.add(b(0.18, 0.08, 0.08, m.main, { y: 4.72, z: 0.64 }, {}, 0.03));
    g.add(b(0.54, 0.03, 0.02, m.accent, { x: -0.31, y: 4.84, z: 0.7 }, { z: 0.16 }, 0.01));
    g.add(b(0.54, 0.03, 0.02, m.accent, { x: 0.31, y: 4.84, z: 0.7 }, { z: -0.16 }, 0.01));
    return g;
  },
  monocle: (m) => {
    const g = new THREE.Group();
    g.add(t(0.19, 0.032, m.metal, { x: 0.3, y: 4.7, z: 0.63 }, {}, Math.PI * 2));
    g.add(c(0.17, 0.17, 0.02, m.glass, { x: 0.3, y: 4.7, z: 0.635 }, { x: Math.PI / 2 }, 20));
    g.add(t(0.19, 0.015, m.glow, { x: 0.3, y: 4.7, z: 0.63 }, {}, Math.PI * 2));
    g.add(b(0.03, 0.03, 0.03, m.metal, { x: 0.47, y: 4.7, z: 0.63 }, {}, 0.01));
    g.add(
      pipe(
        [
          [0.47, 4.66, 0.6],
          [0.5, 4.4, 0.5],
          [0.42, 4.16, 0.42],
          [0.28, 4.02, 0.4],
        ],
        0.012,
        m.accent
      )
    );
    return g;
  },
  mask: (m) => {
    const g = new THREE.Group();
    g.add(b(1.16, 0.5, 0.34, m.main, { y: 4.32, z: 0.5 }, {}, 0.14)); // ткань
    [-0.15, 0, 0.15].forEach((dy) =>
      g.add(b(1.12, 0.03, 0.36, m.light, { y: 4.32 + dy, z: 0.5 }, {}, 0.01))
    );
    g.add(b(1.14, 0.06, 0.02, m.accent, { y: 4.52, z: 0.672 }, {}, 0.02));
    [-1, 1].forEach((side) => {
      g.add(b(0.5, 0.07, 0.06, m.dark, { x: side * 0.42, y: 4.42, z: 0.28 }, { y: side * 0.5 }, 0.02));
      g.add(s(0.045, m.metal, { x: side * 0.58, y: 4.36, z: 0.34 }, null, 8));
    });
    return g;
  },
  visor: (m) => {
    const g = new THREE.Group();
    const bar = anim(new THREE.Group(), "pulse");
    bar.add(b(1.34, 0.3, 0.18, m.dark, { y: 4.78, z: 0.6 }, {}, 0.1)); // тёмная рамка
    bar.add(b(1.24, 0.2, 0.1, m.main, { y: 4.8, z: 0.67 }, {}, 0.06)); // стекло
    bar.add(b(1.1, 0.055, 0.03, m.glow, { y: 4.86, z: 0.72 }, {}, 0.02)); // световая полоса
    g.add(bar);
    [-1, 1].forEach((side) => {
      g.add(b(0.1, 0.34, 0.44, m.metal, { x: side * 0.64, y: 4.78, z: 0.4 }, {}, 0.05)); // дужка
      g.add(s(0.04, m.glow, { x: side * 0.7, y: 4.78, z: 0.5 }, null, 8));
    });
    return g;
  },
  mustache: (m) => {
    const g = new THREE.Group();
    [-1, 1].forEach((side) => {
      g.add(b(0.36, 0.13, 0.09, m.main, { x: side * 0.18, y: 4.33, z: 0.62 }, { z: side * 0.3 }, 0.06));
      g.add(b(0.16, 0.09, 0.07, m.dark, { x: side * 0.38, y: 4.4, z: 0.61 }, { z: side * 0.75 }, 0.04));
    });
    g.add(b(0.1, 0.08, 0.08, m.light, { y: 4.36, z: 0.63 }, {}, 0.03));
    return g;
  },
  eye: (m) => {
    const g = new THREE.Group();
    const band = anim(new THREE.Group(), "pulse");
    band.add(b(1.28, 0.22, 0.1, m.main, { y: 4.78, z: 0.6 }, {}, 0.08));
    band.add(t(0.1, 0.03, m.metal, { y: 4.78, z: 0.66 }, {}, Math.PI * 2));
    band.add(c(0.085, 0.085, 0.05, m.glow, { y: 4.78, z: 0.67 }, { x: Math.PI / 2 }, 18));
    g.add(band);
    g.add(glow(m.accent, 0.4, { y: 4.78, z: 0.72 }));
    [-1, 1].forEach((side) =>
      g.add(s(0.035, m.metal, { x: side * 0.56, y: 4.78, z: 0.62 }, null, 8))
    );
    return g;
  },

  /* ================= ТОРС ================= */
  tee: (m) => {
    const g = new THREE.Group();
    g.add(b(2.08, 1.78, 1.08, m.main, { y: 3.16 }, {}, 0.14)); // корпус
    g.add(b(2.1, 0.14, 1.1, m.dark, { y: 2.3 }, {}, 0.05)); // подол
    g.add(b(0.86, 0.14, 0.62, m.dark, { y: 4.02, z: 0.02 }, {}, 0.06)); // ворот
    [-1, 1].forEach((side) => {
      g.add(b(1.06, 0.7, 1.08, m.main, { x: side * 1.5, y: 3.6 }, {}, 0.14)); // рукав
      g.add(b(1.04, 0.1, 1.06, m.dark, { x: side * 1.5, y: 3.28 }, {}, 0.04)); // манжет
    });
    g.add(b(0.66, 0.6, 0.06, m.accent, { y: 3.34, z: 0.56 }, {}, 0.1)); // принт
    g.add(b(0.34, 0.16, 0.03, m.glow, { y: 3.34, z: 0.6 }, {}, 0.05));
    return g;
  },
  hoodie: (m) => {
    const g = new THREE.Group();
    g.add(b(2.16, 2.04, 1.16, m.main, { y: 3 }, {}, 0.18)); // корпус
    [-1, 1].forEach((side) => {
      g.add(b(1.1, 1.9, 1.1, m.main, { x: side * 1.52, y: 3.02 }, {}, 0.18)); // рукава
      g.add(b(1.08, 0.14, 1.08, m.dark, { x: side * 1.52, y: 2.1 }, {}, 0.05)); // манжет
    });
    const hood = anim(new THREE.Group(), "float");
    hood.add(b(1.5, 0.74, 0.66, m.main, { y: 4.36, z: -0.44 }, {}, 0.3)); // капюшон
    hood.add(b(1.34, 0.5, 0.28, m.light, { y: 4.36, z: -0.16 }, {}, 0.12)); // подкладка
    g.add(hood);
    g.add(b(1.66, 0.24, 1.2, m.dark, { y: 3.98, z: -0.02 }, {}, 0.1)); // ворот
    g.add(b(2.18, 0.2, 1.18, m.dark, { y: 2.02 }, {}, 0.06)); // резинка
    g.add(b(0.92, 0.42, 0.1, m.light, { y: 2.72, z: 0.57 }, {}, 0.1)); // карман
    g.add(b(0.86, 0.3, 0.04, m.main, { y: 2.72, z: 0.62 }, {}, 0.08));
    [-1, 1].forEach((side) => {
      g.add(pipe([[side * 0.2, 3.9, 0.58], [side * 0.22, 3.6, 0.62], [side * 0.24, 3.24, 0.6]], 0.028, m.accent)); // шнурок
      g.add(c(0.045, 0.045, 0.09, m.metal, { x: side * 0.24, y: 3.2, z: 0.6 }, {}, 10)); // наконечник
    });
    return g;
  },
  jersey: (m) => {
    const g = new THREE.Group();
    g.add(b(2.1, 1.9, 1.1, m.main, { y: 3.08 }, {}, 0.14));
    [-1, 1].forEach((side) => {
      g.add(b(1.07, 0.68, 1.06, m.main, { x: side * 1.5, y: 3.62 }, {}, 0.14));
      g.add(b(1.05, 0.1, 1.04, m.accent, { x: side * 1.5, y: 3.3 }, {}, 0.04));
      g.add(b(0.14, 0.5, 0.04, m.accent, { x: side * 0.42, y: 3.5, z: 0.56 }, {}, 0.03));
    });
    g.add(b(0.72, 0.62, 0.08, m.accent, { y: 2.96, z: 0.56 }, {}, 0.08)); // номер
    g.add(b(0.3, 0.3, 0.03, m.main, { y: 2.98, z: 0.6 }, {}, 0.04));
    g.add(b(0.9, 0.12, 0.6, m.dark, { y: 4.04, z: 0.02 }, {}, 0.06)); // ворот
    g.add(b(2.12, 0.12, 1.12, m.dark, { y: 2.16 }, {}, 0.04));
    return g;
  },
  jacket: (m) => {
    const g = new THREE.Group();
    g.add(b(2.16, 2.04, 1.16, m.main, { y: 3 }, {}, 0.16));
    [-1, 1].forEach((side) => {
      g.add(b(1.1, 1.9, 1.1, m.main, { x: side * 1.52, y: 3 }, {}, 0.16));
      g.add(b(1.08, 0.12, 1.08, m.dark, { x: side * 1.52, y: 2.08 }, {}, 0.04));
      g.add(b(0.4, 0.1, 0.06, m.accent, { x: side * 0.56, y: 2.5, z: 0.6 }, {}, 0.03)); // карман
    });
    g.add(b(1.5, 0.2, 1.24, m.accent, { y: 3.96 }, {}, 0.09)); // воротник
    g.add(b(0.08, 1.86, 0.08, m.metal, { y: 3, z: 0.59 }, {}, 0.03)); // молния
    g.add(b(0.14, 0.18, 0.1, m.metal, { y: 3.78, z: 0.62 }, {}, 0.03)); // бегунок
    g.add(b(2.2, 0.16, 1.2, m.dark, { y: 2 }, {}, 0.05)); // пояс
    [-1, 1].forEach((side) =>
      g.add(s(0.05, m.metal, { x: side * 0.9, y: 3.66, z: 0.58 }, null, 8)) // кнопки
    );
    return g;
  },
  armor: (m) => {
    const g = new THREE.Group();

    // нагрудник из трёх слоёв — силуэт сужается книзу
    g.add(b(2.16, 0.9, 1.16, m.main, { y: 3.6 }, {}, 0.14)); // верхняя плита
    g.add(b(2.02, 0.72, 1.12, m.main, { y: 3.0 }, {}, 0.12)); // середина
    g.add(b(1.72, 0.34, 1.06, m.dark, { y: 2.62 }, {}, 0.1)); // нижняя окантовка
    g.add(b(0.13, 1.6, 0.09, m.dark, { y: 3.42, z: 0.62 }, {}, 0.045)); // центральное ребро
    g.add(b(0.05, 1.4, 0.04, m.accent, { y: 3.42, z: 0.66 }, {}, 0.02)); // световая жилка
    g.add(b(2.12, 0.14, 1.18, m.accent, { y: 3.98 }, {}, 0.05)); // горловина
    g.add(b(1.5, 0.1, 0.1, m.metal, { y: 2.86, z: 0.6 }, {}, 0.04)); // поясок

    // наплечники — плоские сегментные пластины, а не шары
    [-1, 1].forEach((side) => {
      const pad = new THREE.Group();
      pad.add(s(0.44, m.main, { x: side * 1.48, y: 3.92 }, { x: 0.95, y: 0.85, z: 1.05 }, 18));
      pad.add(s(0.36, m.dark, { x: side * 1.5, y: 3.74 }, { x: 0.95, y: 0.85, z: 1.05 }, 18));
      pad.add(t(0.34, 0.035, m.accent, { x: side * 1.48, y: 3.68 }, { x: Math.PI / 2 }, Math.PI * 2));
      pad.add(b(0.14, 0.1, 0.14, m.metal, { x: side * 1.56, y: 4.16 }, {}, 0.04));
      g.add(pad);
      // заклёпки на груди
      g.add(s(0.045, m.metal, { x: side * 0.78, y: 3.72, z: 0.58 }, null, 8));
      g.add(s(0.045, m.metal, { x: side * 0.78, y: 3.28, z: 0.58 }, null, 8));
      // боковые пластины
      g.add(b(0.14, 1.1, 0.7, m.dark, { x: side * 1.06, y: 3.3, z: 0.1 }, {}, 0.06));
    });

    // эмблема-ядро
    const core = anim(new THREE.Group(), "pulse");
    core.add(t(0.2, 0.035, m.metal, { y: 3.4, z: 0.6 }, {}, Math.PI * 2));
    core.add(c(0.13, 0.13, 0.09, m.glow, { y: 3.4, z: 0.6 }, { x: Math.PI / 2 }, 18));
    g.add(core);
    g.add(glow(m.accent, 0.34, { y: 3.4, z: 0.68 }));
    return g;
  },
  suit: (m) => {
    const g = new THREE.Group();
    g.add(b(2.12, 2.04, 1.12, m.main, { y: 3 }, {}, 0.14));
    [-1, 1].forEach((side) => {
      g.add(b(1.08, 1.9, 1.08, m.main, { x: side * 1.5, y: 3 }, {}, 0.14));
      g.add(b(0.36, 0.05, 0.05, m.accent, { x: side * 0.6, y: 2.44, z: 0.57 }, {}, 0.02));
    });
    g.add(b(0.5, 1.5, 0.06, m.light, { y: 3.3, z: 0.56 }, {}, 0.04)); // рубашка
    [-1, 1].forEach((side) =>
      g.add(b(0.44, 1.16, 0.09, m.main, { x: side * 0.36, y: 3.5, z: 0.57 }, { z: side * 0.28 }, 0.06)) // лацканы
    );
    g.add(b(0.2, 0.16, 0.07, m.accent, { y: 3.9, z: 0.6 }, {}, 0.04)); // узел
    g.add(b(0.24, 0.72, 0.06, m.accent, { y: 3.44, z: 0.6 }, {}, 0.05)); // галстук
    g.add(b(0.1, 0.18, 0.05, m.accent, { y: 3.05, z: 0.6 }, {}, 0.03));
    [-1, 1].forEach((side) =>
      [3.34, 2.98].forEach((y) => g.add(s(0.035, m.metal, { x: side * 0.12, y, z: 0.61 }, null, 8)))
    );
    g.add(b(0.44, 0.44, 0.1, m.light, { x: 0.72, y: 2.92, z: 0.56 }, {}, 0.06)); // платок
    return g;
  },
  robe: (m) => {
    const g = new THREE.Group();
    g.add(b(2.14, 2.06, 1.14, m.main, { y: 3 }, {}, 0.16));
    [-1, 1].forEach((side) =>
      g.add(b(1.14, 2.0, 1.14, m.main, { x: side * 1.52, y: 2.96 }, {}, 0.2)) // широкие рукава
    );
    g.add(b(2.3, 1.5, 1.26, m.main, { y: 1.44 }, {}, 0.18)); // подол
    g.add(b(2.34, 0.16, 1.3, m.accent, { y: 0.74 }, {}, 0.06)); // кайма
    g.add(b(2.16, 0.18, 1.18, m.accent, { y: 3.9 }, {}, 0.06)); // ворот
    g.add(b(1.1, 0.2, 0.24, m.accent, { y: 2.7, z: 0.58 }, {}, 0.08)); // пояс
    g.add(b(0.26, 0.24, 0.12, m.glow, { y: 3.44, z: 0.6 }, {}, 0.05)); // застёжка
    g.add(glow(m.accent, 0.28, { y: 3.44, z: 0.7 }));
    return g;
  },

  /* ================= НОГИ ================= */
  pants: (m) => {
    const g = new THREE.Group();
    [-0.53, 0.53].forEach((x) => {
      g.add(b(0.99, 2.02, 0.99, m.main, { x, y: 1 }, {}, 0.08));
      g.add(b(1.01, 0.14, 1.01, m.dark, { x, y: 0.3 }, {}, 0.04)); // манжета
      g.add(b(0.06, 1.2, 0.06, m.dark, { x: x + (x < 0 ? 0.5 : -0.5), y: 1.4, z: 0.3 }, {}, 0.02)); // боковой шов
    });
    g.add(b(2.04, 0.2, 1.02, m.accent, { y: 1.98 }, {}, 0.06)); // пояс
    g.add(b(0.16, 0.12, 0.06, m.metal, { y: 1.98, z: 0.52 }, {}, 0.03)); // пряжка
    return g;
  },
  shorts: (m) => {
    const g = new THREE.Group();
    [-0.53, 0.53].forEach((x) => {
      g.add(b(1.0, 1.06, 1.0, m.main, { x, y: 1.47 }, {}, 0.12));
      g.add(b(1.02, 0.12, 1.02, m.dark, { x, y: 0.97 }, {}, 0.04));
      g.add(b(0.05, 0.4, 0.05, m.accent, { x: x + (x < 0 ? 0.48 : -0.48), y: 1.6, z: 0.34 }, {}, 0.02));
    });
    g.add(b(2.04, 0.18, 1.02, m.accent, { y: 1.98 }, {}, 0.05));
    return g;
  },
  cargo: (m) => {
    const g = new THREE.Group();
    [-0.53, 0.53].forEach((x) => {
      g.add(b(1.0, 2.02, 1.0, m.main, { x, y: 1 }, {}, 0.08));
      g.add(b(0.36, 0.4, 0.1, m.light, { x: x + (x < 0 ? -0.24 : 0.24), y: 1.28, z: 0.5 }, {}, 0.05)); // карман
      g.add(b(0.34, 0.06, 0.06, m.metal, { x: x + (x < 0 ? -0.24 : 0.24), y: 1.42, z: 0.52 }, {}, 0.02)); // клапан
      g.add(b(1.01, 0.14, 1.01, m.dark, { x, y: 0.3 }, {}, 0.04));
    });
    g.add(b(2.06, 0.22, 1.04, m.accent, { y: 1.96 }, {}, 0.06));
    g.add(t(0.1, 0.03, m.metal, { x: -0.5, y: 0.9, z: 0.5 }, { x: Math.PI / 2 }, Math.PI * 2));
    return g;
  },
  kneepads: (m) => {
    const g = new THREE.Group();
    [-0.53, 0.53].forEach((x) => {
      g.add(b(1.02, 1.12, 1.02, m.main, { x, y: 1.48 }, {}, 0.14)); // бедро
      g.add(b(0.64, 0.44, 0.12, m.metal, { x, y: 1.06, z: 0.52 }, {}, 0.1)); // наколенник
      g.add(b(0.5, 0.1, 0.06, m.accent, { x, y: 1.06, z: 0.58 }, {}, 0.03));
      g.add(b(1.02, 0.1, 1.02, m.dark, { x, y: 1.94 }, {}, 0.03));
      [-1, 1].forEach((side) =>
        g.add(s(0.04, m.metal, { x: x + side * 0.3, y: 1.22, z: 0.52 }, null, 8))
      );
    });
    g.add(b(2.06, 0.2, 1.04, m.accent, { y: 2 }, {}, 0.06));
    return g;
  },

  /* ================= ОБУВЬ ================= */
  sneakers: (m) => {
    const g = new THREE.Group();
    [-0.53, 0.53].forEach((x) => {
      g.add(b(1.02, 0.34, 1.34, m.main, { x, y: 0.22, z: 0.14 }, {}, 0.12)); // верх
      g.add(b(1.04, 0.12, 1.4, m.light, { x, y: 0.06, z: 0.14 }, {}, 0.05)); // подошва
      g.add(b(0.9, 0.2, 0.34, m.accent, { x, y: 0.2, z: 0.5 }, {}, 0.08)); // носок
      g.add(b(0.94, 0.14, 0.3, m.dark, { x, y: 0.35, z: -0.16 }, {}, 0.05)); // пятка
      [-0.12, 0, 0.12].forEach((dz) =>
        g.add(b(0.5, 0.04, 0.05, m.light, { x, y: 0.4, z: 0.24 + dz }, {}, 0.02)) // шнуровка
      );
      g.add(b(0.06, 0.14, 0.2, m.accent, { x: x + (x < 0 ? 0.3 : -0.3), y: 0.26, z: 0.12 }, {}, 0.03)); // вставка
    });
    return g;
  },
  boots: (m) => {
    const g = new THREE.Group();
    [-0.53, 0.53].forEach((x) => {
      g.add(b(1.06, 0.9, 1.1, m.main, { x, y: 0.48 }, {}, 0.14)); // голенище
      g.add(b(1.08, 0.34, 1.28, m.main, { x, y: 0.2, z: 0.12 }, {}, 0.12)); // носок
      g.add(b(1.1, 0.12, 1.32, m.dark, { x, y: 0.05, z: 0.1 }, {}, 0.05)); // подошва
      g.add(b(1.12, 0.16, 1.14, m.accent, { x, y: 0.92 }, {}, 0.05)); // отворот
      [0.62, 0.78].forEach((y) => {
        g.add(b(1.08, 0.07, 1.12, m.dark, { x, y }, {}, 0.03)); // ремешки
        g.add(b(0.14, 0.14, 0.06, m.metal, { x: x + 0.42, y, z: 0.36 }, {}, 0.03)); // пряжки
      });
    });
    return g;
  },
  hightop: (m) => {
    const g = new THREE.Group();
    [-0.53, 0.53].forEach((x) => {
      g.add(b(1.06, 0.62, 1.18, m.main, { x, y: 0.32, z: 0.06 }, {}, 0.14)); // верх
      g.add(b(1.02, 0.36, 0.5, m.main, { x, y: 0.68, z: -0.2 }, {}, 0.12)); // голень
      g.add(b(0.7, 0.4, 0.12, m.dark, { x, y: 0.5, z: 0.44 }, {}, 0.06)); // язык
      g.add(b(1.08, 0.12, 1.24, m.light, { x, y: 0.05, z: 0.06 }, {}, 0.05)); // подошва
      [-0.06, 0.1, 0.26].forEach((dz) =>
        g.add(b(0.56, 0.04, 0.05, m.accent, { x, y: 0.4, z: 0.34 - dz }, {}, 0.02)) // шнуровка
      );
      g.add(b(1.08, 0.1, 1.2, m.accent, { x, y: 0.66, z: 0.02 }, {}, 0.04));
    });
    return g;
  },
  slip: (m) => {
    const g = new THREE.Group();
    [-0.53, 0.53].forEach((x) => {
      g.add(b(1.02, 0.26, 1.28, m.main, { x, y: 0.14, z: 0.12 }, {}, 0.13));
      g.add(b(1.04, 0.08, 1.32, m.dark, { x, y: 0.03, z: 0.12 }, {}, 0.04));
      g.add(b(0.6, 0.09, 0.34, m.accent, { x, y: 0.24, z: 0.3 }, {}, 0.04));
      g.add(b(0.16, 0.05, 0.05, m.metal, { x: x + 0.3, y: 0.24, z: -0.2 }, {}, 0.02));
    });
    return g;
  },

  /* ================= СПИНА ================= */
  backpack: (m) => {
    const g = new THREE.Group();
    g.add(b(1.24, 1.36, 0.56, m.main, { y: 3.1, z: -0.8 }, {}, 0.18)); // корпус
    g.add(b(1.04, 0.5, 0.2, m.light, { y: 3.38, z: -1.04 }, {}, 0.12)); // верхний карман
    g.add(b(0.9, 0.44, 0.14, m.dark, { y: 2.76, z: -1.02 }, {}, 0.1)); // нижний карман
    g.add(b(1.1, 0.08, 0.14, m.accent, { y: 3.66, z: -0.9 }, {}, 0.04)); // молния
    g.add(b(0.2, 0.3, 0.12, m.accent, { y: 3.9, z: -0.78 }, {}, 0.06)); // ручка
    [-1, 1].forEach((side) => {
      g.add(b(0.14, 1.4, 0.1, m.dark, { x: side * 0.5, y: 3.1, z: -0.5 }, {}, 0.05)); // лямка
      g.add(s(0.055, m.metal, { x: side * 0.5, y: 3.6, z: -0.46 }, null, 8));
    });
    g.add(b(0.5, 0.2, 0.06, m.glow, { x: 0.3, y: 2.6, z: -1.06 }, {}, 0.04));
    return g;
  },
  wings: (m) => {
    const g = new THREE.Group();
    [-1, 1].forEach((side) => {
      const wing = anim(new THREE.Group(), "flap");
      wing.position.set(side * 0.58, 3.78, -0.44);
      wing.userData.side = side;

      const plates = [
        { len: 1.42, w: 0.46, x: 0.16, y: 0.24, rz: 0.82, ry: 0.16 },
        { len: 1.58, w: 0.42, x: 0.2, y: 0.02, rz: 0.52, ry: 0.18 },
        { len: 1.42, w: 0.38, x: 0.2, y: -0.24, rz: 0.26, ry: 0.2 },
        { len: 1.06, w: 0.34, x: 0.16, y: -0.5, rz: 0.02, ry: 0.24 },
      ];

      plates.forEach((p) => {
        const plate = new THREE.Group();
        plate.position.set(side * p.x, p.y, 0);
        plate.rotation.z = side * p.rz;
        plate.rotation.y = -side * p.ry;
        plate.add(b(p.len, 0.11, p.w, m.main, { x: side * p.len * 0.5 }, {}, 0.055));
        plate.add(b(p.len * 0.9, 0.05, 0.1, m.accent, { x: side * p.len * 0.5, z: p.w * 0.42 }, {}, 0.025));
        plate.add(b(p.len * 0.62, 0.035, 0.06, m.glow, { x: side * p.len * 0.56, z: p.w * 0.5 }, {}, 0.02));
        wing.add(plate);
      });

      // сустав у плеча
      wing.add(s(0.19, m.accent, { x: side * 0.02, y: 0.08, z: 0.06 }, null, 12));
      g.add(wing);
    });
    return g;
  },
  cape: (m) => {
    const g = new THREE.Group();
    g.add(b(1.24, 0.2, 0.24, m.accent, { y: 3.94, z: -0.5 }, {}, 0.08)); // застёжка
    [-1, 1].forEach((side) =>
      g.add(s(0.08, m.metal, { x: side * 0.4, y: 3.94, z: -0.44 }, null, 10))
    );
    const cloth = anim(new THREE.Group(), "sway");
    const segs = [
      { y: 3.5, h: 1.0, w: 2.06, tilt: 0.02 },
      { y: 2.5, h: 1.05, w: 2.16, tilt: 0.05 },
      { y: 1.42, h: 1.1, w: 2.26, tilt: 0.08 },
    ];
    segs.forEach((sg) => {
      cloth.add(b(sg.w, sg.h, 0.1, m.main, { y: sg.y, z: -0.66 }, { x: sg.tilt }, 0.05));
      cloth.add(b(sg.w * 0.96, sg.h, 0.05, m.dark, { y: sg.y, z: -0.72 }, { x: sg.tilt }, 0.03));
    });
    cloth.add(b(2.3, 0.14, 0.12, m.accent, { y: 0.92, z: -0.78 }, {}, 0.04));
    g.add(cloth);
    return g;
  },
  jetpack: (m) => {
    const g = new THREE.Group();
    [-1, 1].forEach((side) => {
      g.add(c(0.28, 0.3, 1.34, m.main, { x: side * 0.38, y: 3.16, z: -0.8 }, {}, 20)); // баллон
      g.add(c(0.3, 0.22, 0.16, m.metal, { x: side * 0.38, y: 2.46, z: -0.8 }, {}, 18)); // сопло
      g.add(c(0.1, 0.1, 0.06, m.accent, { x: side * 0.38, y: 3.84, z: -0.8 }, {}, 14)); // клапан
      g.add(b(0.36, 0.1, 0.1, m.dark, { x: side * 0.38, y: 3.5, z: -0.56 }, {}, 0.03)); // крепление
      const flame = anim(new THREE.Group(), "flame");
      flame.position.set(side * 0.38, 2.3, -0.8);
      flame.userData.side = side;
      flame.add(c(0.02, 0.16, 0.5, m.glow, { y: -0.22 }, {}, 12));
      flame.add(s(0.12, m.glow, { y: -0.06 }, { y: 0.7 }, 10));
      flame.add(glow(m.accent, 0.55, { y: -0.24 }));
      g.add(flame);
    });
    g.add(b(1.1, 0.24, 0.3, m.dark, { y: 3.52, z: -0.7 }, {}, 0.06)); // рама
    g.add(c(0.09, 0.09, 0.08, m.glow, { y: 3.3, z: -0.62 }, { x: Math.PI / 2 }, 14)); // индикатор
    return g;
  },
  pet: (m) => {
    const g = new THREE.Group();
    const pet = anim(new THREE.Group(), "float");
    pet.position.set(1.92, 4.28, 0.36);
    pet.add(s(0.34, m.main, {}, { y: 0.92 }, 20)); // тело
    pet.add(s(0.26, m.light, { y: -0.18 }, { y: 0.7 }, 16)); // животик
    [-1, 1].forEach((side) => {
      pet.add(s(0.13, m.accent, { x: side * 0.12, y: 0.08, z: 0.26 }, null, 12)); // глаза
      pet.add(s(0.05, m.glow, { x: side * 0.12, y: 0.08, z: 0.36 }, null, 10)); // зрачок
      pet.add(c(0.02, 0.1, 0.24, m.accent, { x: side * 0.16, y: 0.34 }, { z: -side * 0.2 }, 10)); // уши
      pet.add(s(0.09, m.accent, { x: side * 0.26, y: -0.24, z: 0.1 }, null, 10)); // лапки
    });
    pet.add(b(0.14, 0.05, 0.04, m.dark, { y: -0.06, z: 0.31 }, {}, 0.02)); // рот
    pet.add(c(0.03, 0.09, 0.3, m.accent, { y: -0.3, z: -0.16 }, { x: 0.6 }, 10)); // хвост
    pet.add(glow(m.accent, 0.55, { y: -0.1 }));
    g.add(pet);
    return g;
  },
  board: (m) => {
    const g = new THREE.Group();
    const deck = new THREE.Group();
    deck.position.set(0, 3.22, -0.82);
    deck.rotation.set(0, 0, 0.62);
    deck.add(b(1.62, 0.12, 0.46, m.main, {}, {}, 0.06)); // дека
    deck.add(b(1.5, 0.03, 0.4, m.dark, { y: 0.08 }, {}, 0.03)); // гриптэйп
    deck.add(b(1.2, 0.03, 0.1, m.glow, { y: -0.07 }, {}, 0.02)); // подсветка
    [-0.5, 0.5].forEach((x) => {
      deck.add(b(0.16, 0.12, 0.42, m.metal, { x, y: -0.12 }, {}, 0.03)); // трак
      deck.add(c(0.07, 0.07, 0.16, m.accent, { x, y: -0.18, z: 0.22 }, { x: Math.PI / 2 }, 12)); // колёса
      deck.add(c(0.07, 0.07, 0.16, m.accent, { x, y: -0.18, z: -0.22 }, { x: Math.PI / 2 }, 12));
    });
    g.add(deck);
    return g;
  },
};

/* ============================================================
   Сборка аватара
   ============================================================ */
export function buildAvatar(equipped = {}, { skin = "#e6b088" } = {}) {
  const root = new THREE.Group();
  const body = buildBody(skin);
  root.add(body);

  const itemGroups = {};

  Object.entries(equipped).forEach(([slot, item]) => {
    if (!item) return;
    const builder = ITEM_BUILDERS[item.shape];
    if (!builder) return;

    const mats = itemMaterials(item);
    const group = builder(mats);
    group.name = `slot-${slot}`;
    group.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    group.userData.appear = 0;
    itemGroups[slot] = group;
    root.add(group);
  });

  root.userData = {
    body,
    itemGroups,
    head: body.userData.head,
    torso: body.userData.torso,
    legs: body.userData.legs,
    arms: body.userData.arms,
  };

  return root;
}

/** Освобождаем память GPU (геометрия кэшируется, материалы — нет) */
export function disposeGroup(root) {
  if (!root) return;
  root.traverse((child) => {
    if (child.isMesh) {
      const mat = child.material;
      if (Array.isArray(mat)) mat.forEach((mt) => mt.dispose?.());
      else mat?.dispose?.();
    }
    if (child.isSprite) child.material?.dispose?.();
  });
}

export const ITEM_SHAPES = Object.keys(ITEM_BUILDERS);
