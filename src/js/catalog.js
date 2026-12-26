/* ============================================================
   Morblox — каталог гардероба: 450 предметов
   Генерируется детерминированно, поэтому ids и цвета стабильны.
   ============================================================ */

import { ARCHETYPES, VARIANTS, SLOTS, TOTAL_ITEMS } from "./config.js";

const RARITY_RULES = [
  { key: "legend", test: (i) => i % 29 === 0, bonus: 900 },
  { key: "epic", test: (i) => i % 8 === 0, bonus: 380 },
  { key: "rare", test: (i) => i % 3 === 0, bonus: 140 },
];

function rarityOf(index) {
  const rule = RARITY_RULES.find((r) => r.test(index));
  return rule ? rule.key : "common";
}

function rarityBonus(rarity) {
  return RARITY_RULES.find((r) => r.key === rarity)?.bonus ?? 0;
}

function buildSlot(slot) {
  const archetypes = ARCHETYPES[slot.id] || [];
  const list = [];

  archetypes.forEach((arch, ai) => {
    for (let k = 0; k < arch.count; k++) {
      // шаг 7 взаимно прост с 30 — расцветки внутри архетипа не повторяются
      const v = VARIANTS[(k * 7 + ai * 11) % VARIANTS.length];
      list.push({
        slot: slot.id,
        shape: arch.shape,
        name: `${arch.label} «${v.w}»`,
        color: v.c,
        accent: v.a,
        finish: arch.finish || "plastic",
        price: Math.round((arch.base + k * 85 + ai * 25) / 10) * 10,
        rarity: "common",
      });
    }
  });

  return list;
}

/* ---- сборка ---- */
let counter = 0;
const collected = [];

SLOTS.forEach((slot) => {
  const list = buildSlot(slot).map((item) => {
    const rarity = rarityOf(counter++);
    return {
      ...item,
      rarity,
      price: Math.round((item.price + rarityBonus(rarity)) / 10) * 10,
    };
  });

  // внутри слота — от дешёвых к дорогим, витрина выглядит аккуратно
  list.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name, "ru"));
  collected.push(...list);
});

// ровно 450 (страховка на случай правок конфига)
collected.length = Math.min(collected.length, TOTAL_ITEMS);

/** @type {Array<{id:string,slot:string,shape:string,name:string,color:string,accent:string,price:number,rarity:string,index:number}>} */
export const ITEMS = collected.map((item, i) => ({
  ...item,
  index: i,
  id: `${item.slot}-${i}`,
}));

export const ITEMS_BY_SLOT = SLOTS.reduce((acc, slot) => {
  acc[slot.id] = ITEMS.filter((i) => i.slot === slot.id);
  return acc;
}, {});

export const ITEM_BY_ID = new Map(ITEMS.map((i) => [i.id, i]));

export const SLOT_COUNT = SLOTS.reduce((acc, slot) => {
  acc[slot.id] = ITEMS_BY_SLOT[slot.id].length;
  return acc;
}, {});

/** Поиск по названию */
export function searchItems(query) {
  const q = query.trim().toLowerCase();
  if (!q) return ITEMS;
  return ITEMS.filter(
    (i) => i.name.toLowerCase().includes(q) || i.shape.includes(q)
  );
}

export const RARITY_LABEL = {
  common: "обычный",
  rare: "редкий",
  epic: "эпический",
  legend: "легендарный",
};

/** Форматирование цены: 1 250 */
export function formatPrice(value) {
  return value.toLocaleString("ru-RU");
}
