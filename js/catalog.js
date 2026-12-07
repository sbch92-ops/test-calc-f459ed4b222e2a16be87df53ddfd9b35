export const CATEGORIES = [
  ["hacking", "Hacking"],
  ["disposal", "Disposal and haulage"],
  ["tiling", "Tiling"],
  ["screeding", "Screeding"],
  ["waterproofing", "Waterproofing"],
  ["masonry", "Masonry"],
  ["materials", "Materials"],
  ["other", "Other"]
];

const RETIRED_TILE_IDS = new Set([
  "tile-labour-600x600",
  "tile-labour-1200x600",
  "tile-labour-900x900",
  "tile-labour-other-size"
]);

const REQUIRED_SIZES = [
  ["mosaic", "Mosaic"],
  ["300x300", "300×300"],
  ["300x600", "300×600"],
  ["600x600", "600×600"],
  ["600x1200", "600×1200"],
  ["800x800", "800×800 / large format"],
  ["900x900", "900×900"],
  ["custom", "Custom size"]
];

const SEEDED_SIZE_RATES = {
  "600x600": 4,
  "600x1200": 5,
  "900x900": 5.5
};

function defaultWallTypes() {
  return [
    {
      id: "partition",
      label: "Partition wall",
      rate: null,
      unit: "linear_ft",
      max_height_mm: 2700,
      status: "placeholder",
      notes: "Up to 2700 mm high. Type your own rate."
    },
    {
      id: "brick",
      label: "Brick wall",
      rate: null,
      unit: "linear_ft",
      max_height_mm: 2700,
      status: "placeholder",
      notes: "Up to 2700 mm high. Type your own rate."
    }
  ];
}

function blankSize(id, label) {
  const seeded = Object.prototype.hasOwnProperty.call(SEEDED_SIZE_RATES, id);
  return {
    id,
    label,
    rate: seeded ? SEEDED_SIZE_RATES[id] : null,
    status: seeded ? "rated" : "placeholder"
  };
}

function mergeSizes(sizes) {
  const list = Array.isArray(sizes) ? sizes.map((size) => ({ ...size })) : [];
  for (const [id, label] of REQUIRED_SIZES) {
    if (!list.some((size) => size.id === id)) list.push(blankSize(id, label));
  }
  return list;
}

function defaultTileLabour(oldById) {
  const sizes = REQUIRED_SIZES.map(([id, label]) => {
    const size = blankSize(id, label);
    if (id === "600x600" && oldById["tile-labour-600x600"]?.rate != null) {
      size.rate = oldById["tile-labour-600x600"].rate;
      size.status = "rated";
    }
    if (id === "600x1200" && oldById["tile-labour-1200x600"]?.rate != null) {
      size.rate = oldById["tile-labour-1200x600"].rate;
      size.status = "rated";
    }
    if (id === "900x900" && oldById["tile-labour-900x900"]?.rate != null) {
      size.rate = oldById["tile-labour-900x900"].rate;
      size.status = "rated";
    }
    return size;
  });
  return {
    id: "tile-labour",
    category: "tiling",
    name: "Tiling labour only (price depends on tile size)",
    unit: "sqft",
    rate: null,
    status: "rated",
    labour_or_material: "labour",
    sizes,
    notes: "Labour only. Each tile size has its own rate. Blank sizes are not priced until you set one.",
    alternatives: []
  };
}

function ensureTileLabour(items) {
  const oldById = {};
  for (const item of items) {
    if (RETIRED_TILE_IDS.has(item.id)) oldById[item.id] = item;
  }
  let tile = items.find((item) => item.id === "tile-labour");
  const withoutRetired = items.filter((item) => !RETIRED_TILE_IDS.has(item.id));
  if (!tile) {
    const index = items.findIndex((item) => RETIRED_TILE_IDS.has(item.id));
    const insertAt = index < 0 ? withoutRetired.length : Math.min(index, withoutRetired.length);
    withoutRetired.splice(insertAt, 0, defaultTileLabour(oldById));
    return withoutRetired;
  }
  tile.sizes = mergeSizes(tile.sizes);
  return withoutRetired;
}

/** Demolition, hacking and dismantling items never ship with a price. Simon types every rate himself. */
export function isDemolitionItem(item) {
  return item?.category === "hacking" || item?.category === "disposal";
}

function blankDemolition(copy) {
  for (const key of ["rate", "rate_min", "rate_max", "minimum_charge"]) {
    if (key in copy) copy[key] = null;
  }
  copy.alternatives = [];
  copy.history_alternatives = [];
  delete copy.choices;
  delete copy.rate_on_file;
  if (copy.status === "rated" || copy.status === "conflict") copy.status = "placeholder";
  for (const wall of copy.wall_types || []) {
    wall.rate = null;
    wall.status = "placeholder";
  }
}

export function normalizeItem(item) {
  const copy = structuredClone(item);
  if (copy.id === "hack-full-height-wall") {
    if (!Array.isArray(copy.wall_types) || copy.wall_types.length === 0) {
      copy.wall_types = defaultWallTypes();
      copy.wall_max_height_mm = 2700;
    }
    if (copy.status === "conflict") copy.status = "rated";
    copy.rate = null;
  }
  if (isDemolitionItem(copy)) blankDemolition(copy);
  if (copy.status === "conflict") {
    copy.rate_on_file = copy.rate;
    copy.rate = null;
  }
  if (copy.id === "tile-labour") copy.sizes = mergeSizes(copy.sizes);
  return copy;
}

export function normalizeCatalog(data) {
  const copy = structuredClone(data || { line_items: [] });
  copy.line_items = ensureTileLabour(copy.line_items || []).map(normalizeItem);
  return copy;
}

export function applyOverride(item, override) {
  if (!override) return item;
  const copy = structuredClone(item);
  let touched = false;
  if (override.unit) {
    copy.unit = override.unit === "psf" ? "sqft" : override.unit;
    touched = true;
  }
  if (override.resolved && override.rate != null && override.rate !== "") {
    const rate = Number(override.rate);
    if (Number.isFinite(rate)) {
      copy.rate = rate;
      copy.status = "rated";
      copy.resolved = true;
      touched = true;
    }
  }
  if (override.sizes && copy.sizes) {
    copy.sizes = copy.sizes.map((size) => {
      const next = override.sizes[size.id];
      if (!next || next.rate == null || next.rate === "") return size;
      const rate = Number(next.rate);
      if (!Number.isFinite(rate)) return size;
      touched = true;
      return { ...size, rate, status: "rated", resolved: true };
    });
  }
  if (override.wall_types && copy.wall_types) {
    copy.wall_types = copy.wall_types.map((wall) => {
      const next = override.wall_types[wall.id];
      if (!next || next.rate == null || next.rate === "") return wall;
      const rate = Number(next.rate);
      if (!Number.isFinite(rate)) return wall;
      touched = true;
      return { ...wall, rate, status: "rated", resolved: true };
    });
  }
  if (override.wall_max_height_mm != null && override.wall_max_height_mm !== "") {
    const limit = Number(override.wall_max_height_mm);
    if (Number.isFinite(limit)) {
      copy.wall_max_height_mm = limit;
      touched = true;
    }
  }
  if (touched) copy.touched = true;
  return copy;
}

export function workingCatalog(fileCatalog, imported, overrides) {
  const base = normalizeCatalog(imported || fileCatalog);
  base.line_items = base.line_items.map((item) => applyOverride(item, overrides?.items?.[item.id]));
  return base;
}

export function categoryLabel(id) {
  return CATEGORIES.find(([key]) => key === id)?.[1] || "Other";
}

export function itemAttention(item) {
  if (!item) return null;
  if (item.sizes) {
    const missing = item.sizes.filter((size) => size.status === "placeholder" || size.rate == null);
    if (missing.length) {
      return {
        level: "bad",
        label: missing.length === 1 ? "1 size needs a rate" : `${missing.length} sizes need a rate`
      };
    }
    return item.touched ? { level: "ok", label: "Saved on this phone" } : null;
  }
  if (item.wall_types) {
    const missing = item.wall_types.filter((wall) => wall.rate == null || wall.status === "placeholder");
    if (missing.length) return { level: "bad", label: "Needs a rate" };
    return item.touched ? { level: "ok", label: "Saved on this phone" } : null;
  }
  if (item.status === "conflict" && !item.resolved) return { level: "warn", label: "Two prices — pick one" };
  if (item.rate == null || (item.status === "placeholder" && !item.resolved)) {
    return { level: "bad", label: "No rate yet" };
  }
  if (item.touched || item.resolved) return { level: "ok", label: "Saved on this phone" };
  return null;
}

export function catalogById(catalog) {
  return new Map((catalog?.line_items || []).map((item) => [item.id, item]));
}
