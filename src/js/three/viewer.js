/* ============================================================
   Morblox — 3D-сцена аватара (Three.js)
   Один рендерер на всё приложение: canvas «переезжает» между экранами.
   Здесь: окружение с отражениями, студийный свет, подиум, анимации
   предметов (нимб крутится, плащ качается, крылья машут, питомец парит).
   ============================================================ */

import * as THREE from "../../../vendor/three.module.min.js";
import { buildAvatar, disposeGroup } from "./avatarModel.js";
import { createEnvironment, setMaterialTier } from "./materials.js";
import { floorGlowTexture, shadowBlobTexture } from "./geometry.js";

const EASE = (t) => 1 - Math.pow(1 - t, 3);

class AvatarViewer {
  constructor() {
    this.ready = false;
    this.failed = false;
    this.container = null;
    this.yaw = -0.3;
    this.targetYaw = -0.3;
    this.pitch = 0.03;
    this.targetPitch = 0.03;
    this.dragging = false;
    this.lastInput = 0;
    this.autoRotate = true;
    this.reduceMotion = false;
    this.zoom = 1.22;
    this.zoomTarget = 1;
    this.pointer = { x: 0, y: 0 };
    this.equipped = {};
    this.anim = null;
    /* экономный режим: рендерим кадр только когда что-то изменилось */
    this.onDemand = false;
    this.animBudget = 0;
    this.frozen = false;
  }

  /* ---------------- инициализация ---------------- */
  init() {
    if (this.ready || this.failed) return this;

    // на телефонах режем плотность пикселей, тени и тяжёлые материалы
    this.isMobile =
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
      window.innerWidth < 820;

    this.lite = document.documentElement.classList.contains("perf-low");

    // дешёвые материалы до сборки аватара
    setMaterialTier(this.lite || this.isMobile);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 160);
    this.cameraTarget = new THREE.Vector3(0, 3.02, 0);
    this.cameraDir = new THREE.Vector3(0.28, 0.17, 0.94).normalize();

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isMobile,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch (err) {
      console.warn("[Morblox] WebGL недоступен, 3D отключён:", err);
      this.failed = true;
      return this;
    }

    // программный рендер (SwiftShader/llvmpipe) — значит GPU реально нет
    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      const name = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      this.softwareGPU = /swiftshader|llvmpipe|software|basic render/i.test(name);
    } catch {
      this.softwareGPU = false;
    }

    this.pixelCap = this.isMobile ? 1.5 : 2.4;
    this.frameMinMs = this.isMobile ? 1000 / 30 : 0;
    this.lastFrameAt = 0;
    this.perf = { samples: 0, total: 0, level: 0 };

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelCap));
    this.renderer.shadowMap.enabled = !this.isMobile;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    if ("outputColorSpace" in this.renderer) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    }

    this.canvas = this.renderer.domElement;
    this.canvas.style.touchAction = "none";

    /* ---------- окружение для отражений ---------- */
    this.envMap = null;
    if (!this.lite) {
      try {
        this.envMap = createEnvironment(this.renderer);
        this.scene.environment = this.envMap;
      } catch (err) {
        console.warn("[Morblox] env-карта не создалась:", err);
      }
    }

    /* ---------- свет: студия с белым фоном, как в предпросмотре Roblox ---------- */
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd6dae1, 1.15));

    const key = new THREE.DirectionalLight(0xffffff, 1.55);
    key.position.set(4.5, 9.5, 7.5);
    key.castShadow = true;
    const shadowSize = this.isMobile ? 1024 : 2048;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 9;
    key.shadow.camera.bottom = -5;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 40;
    key.shadow.bias = -0.0009;
    key.shadow.radius = 4;
    this.scene.add(key);

    // мягкая подсветка со спины, чтобы силуэт не сливался с белым
    const rim = new THREE.DirectionalLight(0xdfe8f6, 0.55);
    rim.position.set(-5, 6, -6);
    this.scene.add(rim);

    if (!this.isMobile && !this.lite) {
      const fill = new THREE.DirectionalLight(0xffffff, 0.28);
      fill.position.set(-6, 3, 6);
      this.scene.add(fill);
    }

    /* ---------- пол: только мягкая контактная тень ---------- */
    this.ring = null;
    this.floorGlow = null;

    /* мягкая тень-«блоб» — дешёвая замена карте теней на мобиле */
    this.blobShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({
        map: shadowBlobTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.32,
      })
    );
    this.blobShadow.rotation.x = -Math.PI / 2;
    this.blobShadow.position.y = 0.01;
    this.blobShadow.visible = false;
    this.scene.add(this.blobShadow);

    /* контактная тень от направленного света */
    const shadowPlane = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 56),
      new THREE.ShadowMaterial({ opacity: 0.22 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.008;
    shadowPlane.receiveShadow = true;
    this.scene.add(shadowPlane);

    /* ---------- аватар ---------- */
    this.pivot = new THREE.Group();
    this.pivot.rotation.y = this.yaw;
    this.scene.add(this.pivot);

    this.clock = new THREE.Clock();
    this.ready = true;

    this.rebuild(this.equipped);
    this.bindDrag();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);

    return this;
  }

  /* ---------------- перетаскивание ---------------- */
  bindDrag() {
    const el = this.canvas;

    const down = (e) => {
      this.dragging = true;
      this.lastInput = performance.now();
      this.startX = e.clientX;
      this.startY = e.clientY;
      this.startYaw = this.targetYaw;
      this.startPitch = this.targetPitch;
      this.zoomTarget = 0.97;
      this.animBudget = Math.max(this.animBudget, 30);
      el.setPointerCapture?.(e.pointerId);
    };

    const move = (e) => {
      const rect = el.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      if (!this.dragging) return;
      const dx = e.clientX - this.startX;
      const dy = e.clientY - this.startY;
      this.targetYaw = this.startYaw + dx * 0.0095;
      this.targetPitch = THREE.MathUtils.clamp(this.startPitch + dy * 0.0032, -0.2, 0.32);
      this.lastInput = performance.now();
      this.animBudget = Math.max(this.animBudget, 24);
    };

    const up = (e) => {
      this.dragging = false;
      this.zoomTarget = 1;
      this.lastInput = performance.now();
      this.animBudget = Math.max(this.animBudget, 24);
      try {
        el.releasePointerCapture?.(e.pointerId);
      } catch {
        /* noop */
      }
    };

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", (e) => {
      this.pointer.x = 0;
      this.pointer.y = 0;
      up(e);
    });
  }

  /* ---------------- монтирование в контейнер ---------------- */
  mount(container) {
    // на «Главной» 3D — украшение: его можно заморозить в картинку,
    // а в гардеробе/аватаре нужна живая сцена
    this.interactive = (container?.dataset?.stage || "") !== "home";
    // DOM экрана мог перерисоваться: «фотография» осталась в старом контейнере
    if (this.frozen && !this.frozen.isConnected) {
      this.frozen = null;
      if (this.canvas) this.canvas.style.visibility = "";
    }
    if (this.interactive && this.frozen) this.unfreeze();
    if (!this.interactive && !this.softwareGPU) this.unfreeze();

    this.init();
    if (!container || this.failed || !this.renderer) return;

    if (this.container !== container || this.canvas.parentElement !== container) {
      this.container = container;
      container.appendChild(this.canvas);
      // мягкий «наезд» камеры при входе на экран
      this.zoom = 1.26;
      this.zoomTarget = 1;
      this.animBudget = Math.max(this.animBudget, 30);
    }

    this.resize();

    if (!this.resizeObserver) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
    }
    this.resizeObserver.disconnect();
    this.resizeObserver.observe(container);

    // рендерим только когда сцена реально видна на экране
    if ("IntersectionObserver" in window) {
      if (!this.viewObserver) {
        this.viewObserver = new IntersectionObserver(
          (entries) => {
            this.onScreen = entries.some((e) => e.isIntersecting);
          },
          { rootMargin: "120px" }
        );
      }
      this.viewObserver.disconnect();
      this.onScreen = true;
      this.viewObserver.observe(container);
    }

    if (this.softwareGPU && !this.interactive) {
      clearTimeout(this._freezeTimer);
      this._freezeTimer = setTimeout(() => this.freeze(), 200);
    }
  }

  resize() {
    if (!this.container || !this.renderer) return;
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.frameCamera();
  }

  frameCamera() {
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    // 3.45 — влезает и аватар, и передний край подиума
    const distV = 3.45 / Math.tan(vFov / 2);
    const distH = 2.74 / (Math.tan(vFov / 2) * Math.max(this.camera.aspect, 0.35));
    const dist = Math.max(distV, distH) * this.zoom;
    this.camera.position.copy(this.cameraTarget).addScaledVector(this.cameraDir, dist);
    this.camera.lookAt(this.cameraTarget);
  }

  /* ---------------- анимации предметов ---------------- */
  collectAnimations(root) {
    const parts = { spin: [], float: [], sway: [], flap: [], pulse: [], flame: [], glows: [] };

    root.traverse((obj) => {
      if (obj.name === "glowSprite") {
        parts.glows.push({ obj, base: obj.material.opacity });
        return;
      }
      if (!obj.name || !parts[obj.name]) return;
      const base = {
        pos: obj.position.clone(),
        rot: obj.rotation.clone(),
        scale: obj.scale.clone(),
      };
      obj.userData.phase = obj.userData.phase ?? Math.random() * Math.PI * 2;
      parts[obj.name].push({ obj, base });
    });

    return parts;
  }

  /* ---------------- пересборка ---------------- */
  rebuild(equipped = {}) {
    if (!this.ready) {
      this.equipped = equipped;
      return;
    }

    const prev = this.avatar;
    const next = buildAvatar(equipped);
    this.pivot.add(next);
    this.avatar = next;
    this.anim = this.collectAnimations(next);

    Object.values(next.userData.itemGroups).forEach((group) => {
      group.userData.appear = 0;
    });

    if (prev) {
      this.pivot.remove(prev);
      disposeGroup(prev);
    }
    this.equipped = equipped;
    this.animBudget = Math.max(this.animBudget, 45);
    if (this.frozen) this.unfreeze();
    if (this.softwareGPU && !this.interactive) {
      clearTimeout(this._freezeTimer);
      this._freezeTimer = setTimeout(() => this.freeze(), 320);
    }
  }

  setEquipped(equipped = {}) {
    this.rebuild(equipped);
  }

  applySettings(settings = {}) {
    if (!this.ready || this.failed) return;

    const lite = settings.lite !== undefined
      ? !!settings.lite
      : document.documentElement.classList.contains("perf-low");

    if (lite !== this.lite) {
      this.lite = lite;
      setMaterialTier(lite || this.isMobile);
      if (this.avatar) this.rebuild(this.equipped);
    }

    // в экономном режиме автоповорот выключен: аватар стоит, а «жизнь» даёт CSS-анимация
    this.onDemand = lite;
    this.autoRotate = settings.autorotate !== false && !lite;
    this.reduceMotion = !!settings.reduceMotion;
    this.animBudget = Math.max(this.animBudget, 3);

    // тени: в облегчённом режиме выключены всегда
    this.renderer.shadowMap.enabled = settings.shadows !== false && !lite && !this.isMobile;
    if (this.blobShadow) this.blobShadow.visible = !this.renderer.shadowMap.enabled;

    // отражения (в lite не создаём вовсе, при выходе из него — догружаем)
    if (!lite && !this.envMap) {
      try {
        this.envMap = createEnvironment(this.renderer);
      } catch (err) {
        console.warn("[Morblox] env-карта не создалась:", err);
      }
    }
    if (this.envMap) this.scene.environment = lite ? null : this.envMap;

    // частота кадров
    this.frameMinMs = lite ? 1000 / 24 : this.isMobile ? 1000 / 30 : 0;

    // плотность пикселей
    const q = Number(settings.quality) || 1;
    const cap = lite ? 1 : this.isMobile ? 1.5 : 2.5;
    this.renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1) * q, cap));
    this.resize();
  }

  /* Кадр-«фотография»: рисуем один раз и подменяем canvas картинкой.
     Ноль нагрузки на GPU дальше, вид остаётся прежним. */
  freeze() {
    if (this.frozen || !this.renderer || !this.canvas) return;
    // кадр имеет смысл только когда аватар уже собран
    if (!this.avatar) {
      clearTimeout(this._freezeTimer);
      this._freezeTimer = setTimeout(() => this.freeze(), 260);
      return;
    }
    try {
      this.renderer.render(this.scene, this.camera);
      const url = this.canvas.toDataURL("image/webp", 0.86);
      const img = document.createElement("img");
      img.className = "stage-freeze";
      img.alt = "";
      img.decoding = "async";
      img.src = url;
      this.canvas.style.visibility = "hidden";
      const host = this.container || this.canvas.parentElement;
      host?.appendChild(img);
      host?.classList.add("is-frozen");
      this.frozen = img;
    } catch (err) {
      console.warn("[Morblox] не удалось заморозить 3D:", err);
    }
  }

  unfreeze() {
    this.container?.classList.remove("is-frozen");
    if (!this.frozen) return;
    this.frozen.remove();
    this.frozen = null;
    if (this.canvas) this.canvas.style.visibility = "";
    this.animBudget = 2;
  }

  /* ---------------- цикл ---------------- */
  loop() {
    requestAnimationFrame(this.loop);
    if (!this.renderer || !this.container) return;

    const visible = this.container.isConnected && this.container.offsetParent !== null;
    if (!visible || this.onScreen === false) return;

    // на мобиле — не чаще 30 fps
    let frameGap = 16;
    if (this.frameMinMs) {
      const now = performance.now();
      if (now - this.lastFrameAt < this.frameMinMs) return;
      frameGap = this.lastFrameAt ? now - this.lastFrameAt : this.frameMinMs;
      this.lastFrameAt = now;
    }

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    const motion = this.reduceMotion ? 0.25 : 1;

    /* экономный режим: если ничего не движется — вообще не трогаем GPU */
    if (this.onDemand) {
      const settling =
        Math.abs(this.targetYaw - this.yaw) > 0.0015 ||
        Math.abs(this.targetPitch - this.pitch) > 0.0015 ||
        Math.abs(this.zoomTarget - this.zoom) > 0.0015 ||
        Math.abs(this.pointer.x - (this.prevPointerX || 0)) > 0.001 ||
        Math.abs(this.pointer.y - (this.prevPointerY || 0)) > 0.001 ||
        this.animBudget > 0;
      if (!settling && !this.dragging) return;
      this.animBudget = Math.max(0, this.animBudget - 1);
      this.prevPointerX = this.pointer.x;
      this.prevPointerY = this.pointer.y;
    }

    /* авто-поворот и камера */
    const idle = performance.now() - this.lastInput > 2400;
    if (this.autoRotate && idle && !this.dragging) this.targetYaw += dt * 0.28 * motion;

    this.yaw += (this.targetYaw - this.yaw) * Math.min(1, dt * 8);
    this.pitch += (this.targetPitch - this.pitch) * Math.min(1, dt * 8);
    this.pivot.rotation.y = this.yaw + this.pointer.x * 0.04 * motion;
    this.pivot.rotation.x = this.pitch * 0.32 - this.pointer.y * 0.02 * motion;

    this.zoom += (this.zoomTarget - this.zoom) * Math.min(1, dt * 4.5);
    this.frameCamera();
    this.camera.position.x += this.pointer.x * 0.22 * motion;
    this.camera.position.y -= this.pointer.y * 0.12 * motion;
    this.camera.lookAt(this.cameraTarget);

    /* тело: дыхание, поворот головы, руки */
    const d = this.avatar?.userData;
    if (d) {
      const bob = Math.sin(t * 1.4) * 0.024 * motion;
      if (d.body) d.body.position.y = bob;
      if (d.head) {
        d.head.rotation.y = Math.sin(t * 0.7) * 0.11 * motion;
        d.head.rotation.x = Math.sin(t * 1.05) * 0.028 * motion;
      }
      if (d.arms?.[0]) d.arms[0].rotation.x = Math.sin(t * 1.1) * 0.07 * motion - 0.02;
      if (d.arms?.[1]) d.arms[1].rotation.x = Math.sin(t * 1.1 + Math.PI) * 0.07 * motion - 0.02;
    }

    /* анимации предметов */
    const a = this.anim;
    if (a) {
      a.spin.forEach(({ obj }) => (obj.rotation.y = t * 0.9));
      a.float.forEach(({ obj, base }) => {
        const ph = obj.userData.phase || 0;
        obj.position.y = base.pos.y + Math.sin(t * 1.9 + ph) * 0.06 * motion;
        obj.rotation.y = base.rot.y + Math.sin(t * 1.1 + ph) * 0.25 * motion;
      });
      a.sway.forEach(({ obj, base }) => {
        obj.rotation.x = base.rot.x + Math.sin(t * 1.35) * 0.045 * motion;
        obj.rotation.z = Math.sin(t * 1.05 + 0.6) * 0.03 * motion;
      });
      a.flap.forEach(({ obj, base }) => {
        const side = obj.userData.side || 1;
        obj.rotation.y = base.rot.y + Math.sin(t * 1.6) * 0.16 * motion * side;
        obj.rotation.z = base.rot.z + Math.sin(t * 1.6 + 0.4) * 0.09 * motion * side;
      });
      a.pulse.forEach(({ obj }) => {
        const s = 1 + Math.sin(t * 2.6) * 0.07 * motion;
        obj.scale.setScalar(s);
      });
      a.flame.forEach(({ obj, base }) => {
        const k = 1 + Math.sin(t * 9 + (obj.userData.phase || 0)) * 0.16 * motion;
        obj.scale.set(1, k, 1);
        obj.position.y = base.pos.y;
      });
      a.glows.forEach(({ obj, base }) => {
        obj.material.opacity = base * (0.72 + Math.sin(t * 2.2 + (obj.userData.phase || 0)) * 0.22 * motion);
      });
    }

    if (this.ring) {
      this.ring.material.emissiveIntensity = 0.78 + Math.sin(t * 1.7) * 0.22 * motion;
      this.ring.rotation.z = t * 0.12 * motion;
    }
    if (this.floorGlow) {
      this.floorGlow.material.opacity = 0.14 + Math.sin(t * 1.3) * 0.04 * motion;
    }

    /* появление надетых предметов */
    if (d?.itemGroups) {
      Object.values(d.itemGroups).forEach((group) => {
        if (group.userData.appear < 1) {
          group.userData.appear = Math.min(1, group.userData.appear + dt * 3.6);
          const eased = EASE(group.userData.appear);
          group.scale.setScalar(0.88 + eased * 0.12);
          group.position.y = (1 - eased) * 0.12;
          group.rotation.y = (1 - eased) * -0.18;
        } else if (group.scale.x !== 1 || group.position.y !== 0 || group.rotation.y !== 0) {
          group.scale.setScalar(1);
          group.position.y = 0;
          group.rotation.y = 0;
        }
      });
    }

    this.renderer.render(this.scene, this.camera);
    this.trackPerformance(frameGap);
  }

  /* Если кадры стабильно тяжёлые — понижаем разрешение и убираем env-карту */
  trackPerformance(ms) {
    const perf = this.perf;
    if (!perf || perf.level >= 2) return;

    perf.samples += 1;
    perf.total += ms;

    if (perf.samples < 40) return;

    const avg = perf.total / perf.samples;
    perf.samples = 0;
    perf.total = 0;

    // потолок fps у мобилы 30 — «тяжело» значит заметно медленнее него
    const limit = Math.max(24, (this.frameMinMs || 16.7) * 1.45);
    if (avg < limit) return;

    perf.level += 1;

    if (perf.level === 1 || this.lite) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      if (this.blobShadow) this.blobShadow.visible = true;
      this.resize();
      if (this.lite) return;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 0.85));
      this.scene.environment = null;
      this.resize();
    }
  }
}

export const viewer = new AvatarViewer();
