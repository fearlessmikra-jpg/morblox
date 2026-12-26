/* ============================================================
   Morblox — иконки и логотип (инлайн-SVG, без внешних шрифтов)
   ============================================================ */

/** Логотип: пиксельная «M» на скруглённой плитке */
export const LOGO_SVG = /* html */ `
<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <g fill="#0a0d12">
    ${[
      [0, 0], [4, 0],
      [0, 1], [1, 1], [3, 1], [4, 1],
      [0, 2], [2, 2], [4, 2],
      [0, 3], [4, 3],
      [0, 4], [4, 4],
    ]
      .map(([c, r]) => `<rect x="${12 + c * 8}" y="${12 + r * 8}" width="8" height="8" rx="1.8"/>`)
      .join("")}
  </g>
</svg>`;

/** Интерфейсные иконки (24×24, обводка) */
export const UI = {
  home: `<path d="M3.5 10.5 12 3.8l8.5 6.7V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z"/>`,
  compass: `<circle cx="12" cy="12" r="8.6"/><path d="M15.4 8.6l-1.9 4.9-4.9 1.9 1.9-4.9z"/>`,
  user: `<circle cx="12" cy="8.4" r="3.6"/><path d="M4.8 20.2c.6-3.6 3.6-5.6 7.2-5.6s6.6 2 7.2 5.6" stroke-linecap="round"/>`,
  hanger: `<path d="M12 3.6a2.6 2.6 0 1 1 2.6 2.6c-.9 0-1.6.5-1.6 1.4 0 .8.7 1.2 1.4 1.6"/><path d="M12 9.2 3.4 15.1a1.4 1.4 0 0 0 .8 2.5h15.6a1.4 1.4 0 0 0 .8-2.5z" stroke-linejoin="round"/>`,
  id: `<rect x="3.2" y="5" width="17.6" height="14" rx="2.6"/><circle cx="9" cy="11.4" r="2.1"/><path d="M5.8 16.4c.5-1.6 1.8-2.4 3.2-2.4s2.7.8 3.2 2.4M14.4 10.4h4M14.4 13.8h4" stroke-linecap="round"/>`,
  friends: `<circle cx="9" cy="9" r="3.2"/><path d="M2.8 19.4c.5-3 2.8-4.6 6.2-4.6s5.7 1.6 6.2 4.6" stroke-linecap="round"/><path d="M16.4 6.4a3.2 3.2 0 0 1 0 6M18 14.9c2.1.5 3.3 2.1 3.6 4.3" stroke-linecap="round"/>`,
  gear: `<circle cx="12" cy="12" r="3.1"/><path d="M12 2.8v2.4M12 18.8v2.4M4.5 4.5l1.7 1.7M17.8 17.8l1.7 1.7M2.8 12h2.4M18.8 12h2.4M4.5 19.5l1.7-1.7M17.8 6.2l1.7-1.7" stroke-linecap="round"/>`,
  close: `<path d="M6 6l12 12M18 6L6 18" stroke-linecap="round"/>`,
  check: `<path d="M4.5 12.5l5 5 10-11" stroke-linecap="round" stroke-linejoin="round"/>`,
  search: `<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21" stroke-linecap="round"/>`,
  play: `<path d="M8 5.2 19 12 8 18.8z" stroke-linejoin="round"/>`,
  plus: `<path d="M12 5v14M5 12h14" stroke-linecap="round"/>`,
  heart: `<path d="M12 20s-7.5-4.6-7.5-9.4A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 3C19.5 15.4 12 20 12 20z" stroke-linejoin="round"/>`,
  gamepad: `<rect x="2.5" y="7" width="19" height="10.5" rx="4.5"/><path d="M7.6 10.4v3.4M5.9 12.1h3.4" stroke-linecap="round"/><circle cx="16.2" cy="11.4" r="1"/><circle cx="18.3" cy="13.6" r="1"/>`,
  lock: `<rect x="4.5" y="10.5" width="15" height="9.5" rx="2.6"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" stroke-linecap="round"/>`,
  download: `<path d="M12 4v10.5" stroke-linecap="round"/><path d="M7.8 10.6 12 14.8l4.2-4.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 18.5h14" stroke-linecap="round"/>`,
  upload: `<path d="M12 20V9.5" stroke-linecap="round"/><path d="M7.8 13.4 12 9.2l4.2 4.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 4.5h14" stroke-linecap="round"/>`,
  keyboard: `<rect x="2.5" y="6.5" width="19" height="11" rx="2.6"/><path d="M6 10h.01M9.4 10h.01M12.8 10h.01M16.2 10h.01M6 13.6h.01M9.4 13.6h.01M12.8 13.6h.01M16.2 13.6h.01" stroke-linecap="round" stroke-width="2.1"/><path d="M8.6 16.6h6.8" stroke-linecap="round"/>`,
  chevron: `<path d="M9 5l7 7-7 7" stroke-linecap="round" stroke-linejoin="round"/>`,
  rotate: `<path d="M20 12a8 8 0 1 1-2.6-5.9" stroke-linecap="round"/><path d="M20.4 4.2v4.6h-4.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  sparkle: `<path d="M12 3.2l1.9 5.1 5.1 1.9-5.1 1.9L12 17.2l-1.9-5.1L5 10.2l5.1-1.9z" stroke-linejoin="round"/><path d="M18.4 16.4l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" stroke-linejoin="round"/>`,
  coin: `<circle cx="12" cy="12" r="8.6"/><path d="M8.8 15.8V8.6l3.2 3.9 3.2-3.9v7.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  cube: `<path d="M12 3.2l7.6 4.4v8.8L12 20.8l-7.6-4.4V7.6z" stroke-linejoin="round"/><path d="M12 12l7.6-4.4M12 12v8.8M12 12L4.4 7.6" stroke-linejoin="round"/>`,
  trash: `<path d="M4.5 7h15M9.5 7V4.6h5V7M6.5 7l.9 12.4h9.2L17.5 7" stroke-linecap="round" stroke-linejoin="round"/>`,
  info: `<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.4M12 8.2v.2" stroke-linecap="round"/>`,
  sliders: `<path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0" stroke-linecap="round"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="17" r="2"/>`,
  bolt: `<path d="M13.2 2.6 5.6 13.4h5l-.8 8 7.6-10.8h-5z" stroke-linejoin="round"/>`,
  globe: `<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c2.4 2.4 3.6 5.4 3.6 8.6s-1.2 6.2-3.6 8.6c-2.4-2.4-3.6-5.4-3.6-8.6S9.6 5.8 12 3.4z"/>`,
  wave: `<path d="M4 9v6M8 6.4v11.2M12 4v16M16 6.4v11.2M20 9v6" stroke-linecap="round"/>`,
};

/** Глифы предметов гардероба (заливка, 24×24) */
export const ITEM_GLYPH = {
  cap: `<path d="M3 13.6a9 9 0 0 1 18 0z"/><path d="M1.4 13.6h21.2v3.2a1 1 0 0 1-1 1H2.4a1 1 0 0 1-1-1z"/>`,
  beanie: `<path d="M4.4 13.2a7.6 7.6 0 0 1 15.2 0z"/><rect x="2.6" y="13" width="18.8" height="4.6" rx="2.3"/><circle cx="12" cy="4" r="2"/>`,
  tophat: `<rect x="7.4" y="2.6" width="9.2" height="11.4"/><rect x="3" y="14" width="18" height="3.4" rx="1.7"/><rect x="7.4" y="11" width="9.2" height="2" opacity=".45"/>`,
  crown: `<path d="M3 18.4 2.2 7l4.9 4.2L12 4.4l4.9 6.8L21.8 7l-.8 11.4z"/><rect x="3" y="18.4" width="18" height="2.6" rx="1.3" opacity=".6"/>`,
  helmet: `<path d="M4 15.2a8 8 0 0 1 16 0z"/><rect x="2.6" y="15.2" width="18.8" height="3.2" rx="1.6"/><rect x="9.6" y="8.4" width="4.8" height="6.8" rx="1.6" opacity=".45"/>`,
  horns: `<path d="M6.6 19.6C3.4 16.4 3.6 9.6 7 7.2c.6 3.2 1.8 5.4 2.8 6.4zM17.4 19.6c3.2-3.2 3-10-.4-12.4-.6 3.2-1.8 5.4-2.8 6.4z"/><rect x="8" y="14.4" width="8" height="5.6" rx="2.8" opacity=".55"/>`,
  headphones: `<path d="M4 14.4a8 8 0 0 1 16 0" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><rect x="1.4" y="12.8" width="5" height="8.2" rx="2.5"/><rect x="17.6" y="12.8" width="5" height="8.2" rx="2.5"/>`,
  wizard: `<path d="M12 2.4 18.4 17H5.6z"/><rect x="2.8" y="17" width="18.4" height="3.6" rx="1.8"/><path d="M9.6 12.4h4.8" opacity=".45"/>`,
  ears: `<path d="M8.4 3.2C5 3.2 3.8 9.6 5.6 14c1 2.2 3.2 2.2 4.2 0zM15.6 3.2c3.4 0 4.6 6.4 2.8 10.8-1 2.2-3.2 2.2-4.2 0z"/><rect x="6.6" y="13.6" width="10.8" height="7.2" rx="3.6" opacity=".55"/>`,
  halo: `<ellipse cx="12" cy="8.2" rx="8.6" ry="3.6" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="5.6" y="13.4" width="12.8" height="7.4" rx="3.7" opacity=".55"/>`,

  glasses: `<rect x="1.8" y="8.8" width="8.4" height="7" rx="3.5" fill="none" stroke="currentColor" stroke-width="2.1"/><rect x="13.8" y="8.8" width="8.4" height="7" rx="3.5" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M10.2 12h3.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  shades: `<path d="M1.6 9h20.8l-1.4 5.4a3.4 3.4 0 0 1-3.3 2.6H6.3a3.4 3.4 0 0 1-3.3-2.6z"/><rect x="1.6" y="8.4" width="20.8" height="1.8" rx=".9" opacity=".5"/>`,
  monocle: `<circle cx="11.4" cy="11.6" r="5" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M16.2 15l4.4 5.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="11.4" cy="11.6" r="2" opacity=".45"/>`,
  mask: `<path d="M2.6 9.6h18.8a4 4 0 0 1-4 6.8H6.6a4 4 0 0 1-4-6.8z"/><path d="M8 12.6h2.4M13.6 12.6H16" stroke="#0a0d12" stroke-width="1.6" stroke-linecap="round"/>`,
  visor: `<path d="M1.6 9.4h20.8v4.2a4.4 4.4 0 0 1-4.4 4.4H6a4.4 4.4 0 0 1-4.4-4.4z"/><path d="M4.6 12h14.8" stroke="#0a0d12" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>`,
  mustache: `<path d="M12 12.8C10 9.6 3.2 8.8 3.2 13.6c0 3 4 4 6 2 1-1 1.8-2 2.8-2s1.8 1 2.8 2c2 2 6 1 6-2 0-4.8-6.8-4-8.8-.8z"/>`,
  eye: `<rect x="2" y="7.6" width="20" height="8.8" rx="4.4"/><circle cx="12" cy="12" r="2.7" fill="#0a0d12"/>`,

  tee: `<path d="M8.4 2.6h7.2l5.4 5-3.2 3.2-1-1v11.6H7.2V9.8l-1 1L3 7.6z"/>`,
  hoodie: `<path d="M8.6 2.6h6.8l1.2 3.2 4.8 3v9.6h-4.6v4.8H7.2v-4.8H2.6V8.8l4.8-3z"/><path d="M9.6 6.8c0 2 1 3.4 2.4 3.4s2.4-1.4 2.4-3.4" fill="none" stroke="#0a0d12" stroke-width="1.5" opacity=".55"/>`,
  jersey: `<path d="M8.4 2.6h7.2l5.4 5-3.2 3.2-1-1v11.6H7.2V9.8l-1 1L3 7.6z"/><path d="M12 10.4v8.4" stroke="#0a0d12" stroke-width="1.8" opacity=".5"/>`,
  jacket: `<path d="M8.6 2.6 12 7l3.4-4.4 4.6 4.4v14h-4.2L12 15.4 8.2 21H4V7z"/><path d="M12 7v8.4" stroke="#0a0d12" stroke-width="1.6" opacity=".5"/>`,
  armor: `<path d="M3.8 5.6 12 2.4l8.2 3.2v6.8c0 5.2-4 8.4-8.2 9.2-4.2-.8-8.2-4-8.2-9.2z"/><path d="M12 6.4v12.4M7.2 9.6h9.6" stroke="#0a0d12" stroke-width="1.6" opacity=".55"/>`,
  suit: `<path d="M8.6 2.6h6.8l4.6 4.4v14h-4.2V9.6L12 15.4 8.2 9.6V21H4V7z"/><path d="M12 4.6v3.4" stroke="#0a0d12" stroke-width="1.6"/>`,
  robe: `<path d="M10.4 2.6h3.2l5 18.8H5.4z"/><path d="M12 5.4v13.4" stroke="#0a0d12" stroke-width="1.6" opacity=".5"/>`,

  pants: `<path d="M5 2.6h14l-1.4 18.8h-4.2L12 11l-1.4 10.4H6.4z"/>`,
  shorts: `<path d="M5 3.4h14l-1.2 9.6h-4.4L12 8.6 10.6 13H6.2z"/>`,
  cargo: `<path d="M5 2.6h14l-1.4 18.8h-4.2L12 11l-1.4 10.4H6.4z"/><rect x="15.2" y="6.6" width="3.6" height="4.4" rx="1" opacity=".45"/>`,
  kneepads: `<path d="M6.2 2.6h4.6v18.8H6.2zM13.2 2.6h4.6v18.8h-4.6z"/><rect x="6.2" y="11" width="4.6" height="3.2" opacity=".45"/><rect x="13.2" y="11" width="4.6" height="3.2" opacity=".45"/>`,

  sneakers: `<path d="M2.2 17.4h8.6c2.4 0 3.6-2.6 5.6-2.6h5.4v3.8a1 1 0 0 1-1 1H3.2a1 1 0 0 1-1-1z"/><path d="M2.2 14h3.6v3.4H2.2z" opacity=".6"/>`,
  boots: `<path d="M7 2.8h4.8v10.6c0 2.4 4.4 2.2 4.4 4.8v2.6H5V16c0-2.4 2-3.6 2-6z"/>`,
  hightop: `<path d="M6.2 2.8h5.2l3.2 7.4v3.6h6.2v4.2H6.2z"/><path d="M6.2 12.4h8.4" stroke="#0a0d12" stroke-width="1.5" opacity=".5"/>`,
  slip: `<path d="M2.4 16.2c3.4 0 6.4-4.4 9.6-4.4h9.6v4.8a1 1 0 0 1-1 1H3.4a1 1 0 0 1-1-1z"/>`,

  backpack: `<rect x="5.6" y="5.6" width="12.8" height="15.6" rx="3.4"/><rect x="8.6" y="2.6" width="6.8" height="4" rx="2"/><rect x="8.8" y="11.6" width="6.8" height="4.4" rx="1.4" fill="#0a0d12" opacity=".45"/>`,
  wings: `<path d="M12 6.6C8.2 3.6 3 4.6 2 7.6c3 0 6 1 8 3-3 0-5 1.2-6 3.2 4-1.2 6.2 0 8 2.2zM12 6.6c3.8-3 9-2 10 1-3 0-6 1-8 3 3 0 5 1.2 6 3.2-4-1.2-6.2 0-8 2.2z"/>`,
  cape: `<path d="M7 2.8h10l4.4 18.4H2.6z"/><path d="M12 3v18" stroke="#0a0d12" stroke-width="1.5" opacity=".4"/>`,
  jetpack: `<rect x="5" y="3.6" width="5.4" height="12.4" rx="2.7"/><rect x="13.6" y="3.6" width="5.4" height="12.4" rx="2.7"/><path d="M6.8 17.6h2l-1 3.8zM15.4 17.6h2l-1 3.8z" opacity=".65"/><rect x="9.6" y="6.4" width="4.8" height="2.4" rx="1.2" opacity=".5"/>`,
  pet: `<circle cx="12" cy="12.6" r="6.4"/><circle cx="9.8" cy="11.2" r="1.4" fill="#0a0d12"/><circle cx="14.2" cy="11.2" r="1.4" fill="#0a0d12"/><path d="M9.4 15c1.6 1.6 3.6 1.6 5.2 0" fill="none" stroke="#0a0d12" stroke-width="1.5" stroke-linecap="round"/><path d="M5.6 7.4 7.4 4l1.8 3.2zM18.4 7.4 16.6 4l-1.8 3.2z" opacity=".8"/>`,
  board: `<rect x="8.4" y="1.6" width="7.4" height="20.8" rx="3.7" transform="rotate(22 12 12)"/><rect x="8.4" y="9.4" width="7.4" height="5.2" rx="1.6" fill="#0a0d12" opacity=".4" transform="rotate(22 12 12)"/>`,
};

/** Короткий хелпер: собрать svg по имени */
export function icon(name, opts = {}) {
  const body = UI[name] ?? "";
  const cls = opts.cls ? ` class="${opts.cls}"` : "";
  const stroke = opts.fill ? "none" : "currentColor";
  const width = opts.width || 20;
  return `<svg viewBox="0 0 24 24" width="${width}" height="${width}" fill="none" stroke="${stroke}" stroke-width="1.7"${cls} aria-hidden="true">${body}</svg>`;
}

/* ---------- объёмные глифы предметов ---------- */

const clamp255 = (v) => Math.max(0, Math.min(255, Math.round(v)));

function parseHex(hex) {
  const raw = String(hex || "#7d9cff").replace("#", "");
  const full = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw;
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

function mixHex(hex, target, amount) {
  const a = parseHex(hex);
  const b = parseHex(target);
  const out = a.map((v, i) => clamp255(v + (b[i] - v) * amount));
  return `#${out.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

const gradIds = new Map();

function gradId(color) {
  if (!gradIds.has(color)) gradIds.set(color, `mg-${gradIds.size}`);
  return gradIds.get(color);
}

/** Градиентная «объёмная» заливка: блик → цвет → тень */
function gradientDefs(color) {
  const id = gradId(color);
  if (document.getElementById(id)) return id;

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  svg.innerHTML = `<defs>
    <linearGradient id="${id}" x1="0.18" y1="0" x2="0.78" y2="1">
      <stop offset="0" stop-color="${mixHex(color, "#ffffff", 0.88)}"/>
      <stop offset="0.22" stop-color="${mixHex(color, "#ffffff", 0.44)}"/>
      <stop offset="0.52" stop-color="${color}"/>
      <stop offset="0.78" stop-color="${mixHex(color, "#0a0d12", 0.34)}"/>
      <stop offset="1" stop-color="${mixHex(color, "#0a0d12", 0.66)}"/>
    </linearGradient>
    <linearGradient id="${id}-sheen" x1="0" y1="0" x2="0.9" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.75"/>
      <stop offset="0.55" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>`;
  document.body.appendChild(svg);
  return id;
}

/**
 * Глиф предмета.
 * opts.depth + opts.color — объёмная градиентная заливка вместо плоской.
 */
export function itemGlyph(shape, opts = {}) {
  const body = ITEM_GLYPH[shape] ?? ITEM_GLYPH.cube ?? UI.cube;
  if (!opts.depth || !opts.color) {
    return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${body}</svg>`;
  }
  if (typeof document !== "undefined") gradientDefs(opts.color);
  const id = gradId(opts.color);
  const edge = mixHex(opts.color, "#07090d", 0.74);

  // «экструзия»: тёмная копия под низом — предметы перестают быть плоскими
  return `<svg viewBox="0 0 24 24" fill="url(#${id})" aria-hidden="true">
    <g fill="${edge}" opacity="0.92" transform="translate(0.62,1.15)">${body}</g>
    <g>${body}</g>
  </svg>`;
}
