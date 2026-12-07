import { round2, toNum } from "./format.js";

const TILE_IDS = {
  "600x600": "tile-600x600",
  "600x1200": "tile-600x1200",
  "900x900": "tile-900x900",
  "300x600": "tile-300x600",
  mosaic: "tile-mosaic",
  custom: "tile-custom"
};

export const PRESETS = ["master-bath", "common-bath", "kitchen", "living", "bedroom", "balcony", "yard", "custom"];

export const EXTRA_IDS = ["welded-mesh"];

export function purchaseUnits(amount) {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.ceil(amount - 1e-9);
}

export function num(value, fallback) {
  const n = toNum(value);
  return n == null ? fallback : n;
}

function positive(value) {
  const n = toNum(value);
  return n != null && n > 0 ? n : null;
}

export const M2_TO_SQFT = 10.7639;
export const M_TO_FT = 3.28084;

export function qtyText(n) {
  if (!Number.isFinite(n)) return "0";
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function bothArea(m2) {
  if (m2 == null || !Number.isFinite(m2)) return "";
  return `${qtyText(m2)} m² (${qtyText(m2 * M2_TO_SQFT)} sqft)`;
}

export function bothLength(metres) {
  if (metres == null || !Number.isFinite(metres)) return "";
  return `${qtyText(metres)} m (${qtyText(metres * M_TO_FT)} ft)`;
}

function fromLength(value, units) {
  const n = positive(value);
  if (n == null) return null;
  return units === "imperial" ? n / M_TO_FT : n;
}

function fromArea(value, units) {
  const n = positive(value);
  if (n == null) return null;
  return units === "imperial" ? n / M2_TO_SQFT : n;
}

function convertNumber(value, factor) {
  const n = toNum(value);
  if (n == null || value === "") return value;
  return qtyText(n * factor);
}

export function convertJobUnits(job, from, to) {
  if (from === to) return job;
  const next = structuredClone(job);
  const lengthFactor = from === "imperial" ? 1 / M_TO_FT : M_TO_FT;
  const areaFactor = from === "imperial" ? 1 / M2_TO_SQFT : M2_TO_SQFT;
  const lengthKeys = ["floorL", "floorW", "wallHeight", "wallPerimeter", "tieHeight", "cornerHeight", "doorHeight", "doorWidth", "windowHeight", "windowWidth", "tapeOverride"];
  const areaKeys = ["floorArea", "wallArea", "openings", "protectArea"];
  for (const area of next.areas) {
    for (const key of lengthKeys) area[key] = convertNumber(area[key], lengthFactor);
    for (const key of areaKeys) area[key] = convertNumber(area[key], areaFactor);
    for (const trim of area.trims || []) trim.length = convertNumber(trim.length, lengthFactor);
  }
  next.units = to;
  return next;
}

/** First-fit decreasing. Pieces longer than the bar are spliced and flagged. */
export function packBars(lengths, stock) {
  const fit = [];
  let spliceBars = 0;
  const warnings = [];
  const offcuts = [];
  for (const length of lengths) {
    if (!(length > 0) || !(stock > 0)) continue;
    if (length > stock + 1e-6) {
      const bars = Math.ceil(length / stock);
      spliceBars += bars;
      const leftover = bars * stock - length;
      offcuts.push(round2(leftover));
      warnings.push(round2(length));
    } else fit.push(length);
  }
  fit.sort((a, b) => b - a);
  const bins = [];
  for (const length of fit) {
    const bin = bins.find((item) => item.left + 1e-6 >= length);
    if (bin) bin.left -= length;
    else bins.push({ left: stock - length });
  }
  return {
    bars: bins.length + spliceBars,
    splices: warnings.length,
    warnings,
    offcuts: offcuts.concat(bins.map((bin) => round2(bin.left))).filter((n) => n > 0.01)
  };
}

export function groutKgPerM2(lengthMm, widthMm, jointMm, depthMm, densityKgPerL) {
  if (![lengthMm, widthMm, jointMm, depthMm, densityKgPerL].every((n) => n > 0)) return null;
  const length = lengthMm / 1000;
  const width = widthMm / 1000;
  const joint = jointMm / 1000;
  const depth = depthMm / 1000;
  return ((length + width) / (length * width)) * joint * depth * densityKgPerL * 1000;
}

export function siteMixKg(volumeM3, cementParts, sandParts, cementDensity, sandDensity, dryFactor) {
  if (!(volumeM3 > 0) || !(cementParts > 0) || !(sandParts > 0)) return { cementKg: 0, sandKg: 0 };
  const dry = volumeM3 * (dryFactor > 0 ? dryFactor : 1);
  const parts = cementParts + sandParts;
  return {
    cementKg: dry * (cementParts / parts) * cementDensity,
    sandKg: dry * (sandParts / parts) * sandDensity
  };
}

export function newId() {
  return globalThis.crypto?.randomUUID?.() || `area-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function blankSettings(defaults) {
  const d = defaults;
  return {
    tile_wastage_percent: d.tile_wastage_percent,
    adhesive_wastage_percent: d.adhesive_wastage_percent,
    grout_wastage_percent: d.grout_wastage_percent,
    screed_wastage_percent: d.screed_wastage_percent,
    waterproof_wastage_percent: d.waterproof_wastage_percent,
    finish_wastage_percent: d.finish_wastage_percent,
    block_wastage_percent: d.block_wastage_percent,
    adhesive_kg_per_m2_per_mm: d.adhesive_kg_per_m2_per_mm,
    adhesive_bed_mm: d.adhesive_bed_mm,
    adhesive_bag_kg: d.adhesive_bag_kg,
    grout_joint_width_mm: d.grout_joint_width_mm,
    grout_depth_mm: d.grout_depth_mm,
    grout_density: d.grout_density,
    grout_packet_kg: d.grout_packet_kg,
    screed_thickness_mm: d.screed_thickness_mm,
    screed_method: d.screed_method,
    screed_m2_per_10mm_per_bag: d.screed_m2_per_10mm_per_bag,
    screed_bag_kg: d.screed_bag_kg,
    screed_ratio_cement: d.screed_ratio_cement,
    screed_ratio_sand: d.screed_ratio_sand,
    wp_screed_thickness_mm: d.wp_screed_thickness_mm,
    wp_screed_m2_per_10mm_per_bag: d.wp_screed_m2_per_10mm_per_bag,
    wp_screed_bag_kg: d.wp_screed_bag_kg,
    self_level_kg_per_m2_per_mm: d.self_level_kg_per_m2_per_mm,
    self_level_bag_kg: d.self_level_bag_kg,
    self_level_thickness_mm: d.self_level_thickness_mm,
    render_kg_per_m2_per_mm: d.render_kg_per_m2_per_mm,
    render_bag_kg: d.render_bag_kg,
    render_thickness_mm: d.render_thickness_mm,
    plaster_kg_per_m2_per_mm: d.plaster_kg_per_m2_per_mm,
    plaster_bag_kg: d.plaster_bag_kg,
    plaster_thickness_mm: d.plaster_thickness_mm,
    s11_m2_per_bag: d.s11_m2_per_bag,
    k11_m2_per_set: d.k11_m2_per_set,
    q104_m2_per_set: d.q104_m2_per_set,
    membrane: "wp-k11",
    w1_pack_l: d.w1_pack_l,
    mesh_roll_m: d.mesh_roll_m,
    mesh_spacing_m: d.mesh_spacing_m,
    thinbed_bed_mm: d.thinbed_bed_mm,
    tie_spacing_m: d.tie_spacing_m,
    tie_edges_per_junction: d.tie_edges_per_junction,
    bead_length_m: d.bead_length_m,
    door_height_m: d.door_height_m,
    door_width_m: d.door_width_m,
    protect_roll_m2: d.protect_roll_m2,
    protect_roll_width_m: d.protect_roll_width_m,
    tape_length_m: d.tape_length_m
  };
}

export function blankArea(defaults, preset = "custom", units = "metric") {
  const wet = preset === "master-bath" || preset === "common-bath";
  const kitchen = preset === "kitchen";
  const outdoor = preset === "balcony" || preset === "yard";
  const room = preset === "living" || preset === "bedroom";
  return {
    id: newId(),
    preset,
    name: "",
    floorMode: "lw",
    floorL: "",
    floorW: "",
    floorArea: "",
    wallMode: "perimeter",
    wallHeight: "",
    wallPerimeter: "",
    wallArea: "",
    openings: "0",
    floorTile: wet || kitchen || outdoor || room,
    wallTile: wet || kitchen,
    screed: wet || kitchen || outdoor || room,
    waterproof: wet || kitchen || outdoor,
    wpScreed: wet || kitchen,
    w1: false,
    blockWall: false,
    plaster: false,
    selfLevel: false,
    floorSize: wet || kitchen ? "300x600" : "600x600",
    wallSize: "300x600",
    customFloorL: "600",
    customFloorW: "600",
    customWallL: "300",
    customWallW: "600",
    adhesiveColour: "grey",
    upturn: String(wet ? defaults.shower_upturn_mm : defaults.upturn_mm),
    screedThickness: String(defaults.screed_thickness_mm),
    wpScreedThickness: String(defaults.wp_screed_thickness_mm),
    selfLevelThickness: String(defaults.self_level_thickness_mm),
    block: wet ? "brick-3hole" : "hollow-4",
    meshWidth: "2",
    finish: "plaster",
    finishSides: "1",
    finishThickness: "",
    junctions: "0",
    tieHeight: "",
    corners: "0",
    cornerHeight: "",
    doorways: "0",
    doorHeight: units === "imperial" ? qtyText((defaults.door_height_m || 2.1) * M_TO_FT) : String(defaults.door_height_m || 2.1),
    doorWidth: units === "imperial" ? qtyText((defaults.door_width_m || 0.9) * M_TO_FT) : String(defaults.door_width_m || 0.9),
    doorHead: true,
    windows: "0",
    windowHeight: units === "imperial" ? qtyText(1.2 * M_TO_FT) : "1.2",
    windowWidth: units === "imperial" ? qtyText(1.2 * M_TO_FT) : "1.2",
    drain4: "0",
    drain5: "0",
    drain6: "0",
    grating6: "0",
    lintels: "0",
    steel38: "0",
    steel12: "0",
    protect: false,
    protectArea: "",
    tapeOverride: "",
    trims: []
  };
}

export function blankJob(defaults) {
  return {
    version: 2,
    title: "",
    settings: blankSettings(defaults),
    areas: [],
    extras: Object.fromEntries(EXTRA_IDS.map((id) => [id, ""])),
    units: "metric"
  };
}

export function mergeJob(saved, defaults) {
  const base = blankJob(defaults);
  if (!saved || saved.version !== 2 || !Array.isArray(saved.areas)) return base;
  base.title = saved.title || "";
  base.settings = { ...base.settings, ...(saved.settings || {}) };
  base.units = saved.units === "imperial" ? "imperial" : "metric";
  base.areas = saved.areas.map((area) => ({ ...blankArea(defaults, area.preset || "custom", base.units), ...area }));
  base.extras = { ...base.extras, ...(saved.extras || {}) };
  return base;
}

export function floorM2(area, units = "metric") {
  if (area.floorMode === "area") return fromArea(area.floorArea, units);
  const length = fromLength(area.floorL, units);
  const width = fromLength(area.floorW, units);
  if (length && width) return length * width;
  return fromArea(area.floorArea, units);
}

export function wallM2(area, units = "metric") {
  const openings = Math.max(0, fromArea(area.openings, units) || 0);
  let gross = null;
  if (area.wallMode === "area") gross = fromArea(area.wallArea, units);
  else {
    const perimeter = fromLength(area.wallPerimeter, units);
    const height = fromLength(area.wallHeight, units);
    if (perimeter && height) gross = perimeter * height;
  }
  if (gross == null) return null;
  return Math.max(0, gross - openings);
}

export function runLength(area, units = "metric") {
  const perimeter = fromLength(area.wallPerimeter, units);
  if (perimeter) return perimeter;
  const length = fromLength(area.floorL, units);
  const width = fromLength(area.floorW, units);
  if (length && width) return 2 * (length + width);
  return null;
}

function faceMm(size, customL, customW, defaults) {
  if (size === "custom") {
    const length = positive(customL);
    const width = positive(customW);
    return length && width ? [length, width] : null;
  }
  if (size === "mosaic") return [...defaults.mosaic_sheet_mm];
  const pair = defaults.tile_mm[size];
  return pair ? [...pair] : null;
}

function blockOf(defaults, id) {
  return defaults.blocks.find((block) => block.id === id) || defaults.blocks[0];
}

function pushItem(bucket, item) {
  if (item.mode === "pack") {
    if (!item.pieces?.length) return;
    const key = `${item.productId}|pack|${item.stock}`;
    const row = bucket.get(key) || { ...item, pieces: [], parts: [], raw: 0 };
    row.pieces.push(...item.pieces);
    row.parts.push({ area: item.area, raw: item.pieces.length, rawUnit: "pcs" });
    bucket.set(key, row);
    return;
  }
  if (!(item.raw > 0)) return;
  const key = `${item.productId}|${item.mode}|${item.pack}`;
  const row = bucket.get(key) || { ...item, raw: 0, parts: [] };
  row.raw += item.raw;
  row.parts.push({ area: item.area, raw: item.raw, rawUnit: item.rawUnit });
  bucket.set(key, row);
}

function tileWork(list, areaName, m2, size, customL, customW, colour, settings, defaults) {
  const face = faceMm(size, customL, customW, defaults);
  if (!face) return;
  const faceArea = (face[0] / 1000) * (face[1] / 1000);
  const tileWaste = 1 + num(settings.tile_wastage_percent, 10) / 100;
  const pcs = m2 * tileWaste / faceArea;
  const box = defaults.pcs_per_box[size] || 1;
  list.push({
    productId: TILE_IDS[size] || "tile-custom",
    raw: pcs,
    mode: "boxes",
    pack: box,
    rawUnit: "pcs",
    assumeKey: "assume.tiles",
    assume: { box },
    area: areaName
  });
  const bed = num(settings.adhesive_bed_mm, 5);
  const rate = num(settings.adhesive_kg_per_m2_per_mm, 1.2);
  const kgPer = bed * rate;
  const adhesiveWaste = 1 + num(settings.adhesive_wastage_percent, 10) / 100;
  const bag = num(settings.adhesive_bag_kg, 40);
  list.push({
    productId: colour === "white" ? "tile-adhesive-white" : "tile-adhesive-grey",
    raw: m2 * kgPer * adhesiveWaste,
    mode: "kg",
    pack: bag,
    rawUnit: "kg",
    assumeKey: "assume.adhesive",
    assume: { mm: bed, kg: qtyText(kgPer), cover: bothArea(bag / kgPer) },
    area: areaName
  });
  const joint = num(settings.grout_joint_width_mm, 2);
  const depth = num(settings.grout_depth_mm, 10);
  const density = num(settings.grout_density, 1.6);
  const per = groutKgPerM2(face[0], face[1], joint, depth, density);
  if (per != null) {
    const groutWaste = 1 + num(settings.grout_wastage_percent, 10) / 100;
    list.push({
      productId: "grout",
      raw: m2 * per * groutWaste,
      mode: "kg",
      pack: num(settings.grout_packet_kg, 2.5),
      rawUnit: "kg",
      assumeKey: "assume.grout",
      assume: { joint, depth, kg: qtyText(per), packet: num(settings.grout_packet_kg, 2.5) },
      area: areaName
    });
  }
}

export function areaItems(area, settings, defaults, units = "metric") {
  const list = [];
  const name = area.name || area.preset;
  const floor = floorM2(area, units);
  const wall = wallM2(area, units);
  const waste = (key) => 1 + num(settings[key], 10) / 100;
  if (area.floorTile && floor) tileWork(list, name, floor, area.floorSize, area.customFloorL, area.customFloorW, area.adhesiveColour, settings, defaults);
  if (area.wallTile && wall) tileWork(list, name, wall, area.wallSize, area.customWallL, area.customWallW, area.adhesiveColour, settings, defaults);
  if (area.screed && floor) {
    const thickness = num(area.screedThickness, settings.screed_thickness_mm);
    if (settings.screed_method === "site") {
      const volume = floor * (thickness / 1000) * waste("screed_wastage_percent");
      const mix = siteMixKg(volume, num(settings.screed_ratio_cement, 1), num(settings.screed_ratio_sand, 4), defaults.cement_bulk_density_kg_m3, defaults.sand_bulk_density_kg_m3, defaults.dry_volume_factor);
      const m2PerBag = thickness > 0 ? (1 / ((thickness / 1000) * (defaults.dry_volume_factor * (1 / 5) * defaults.cement_bulk_density_kg_m3 / defaults.cement_bag_kg))) : 0;
      list.push({ productId: "cement-opc", raw: mix.cementKg, mode: "kg", pack: defaults.cement_bag_kg, rawUnit: "kg", assumeKey: "assume.siteScreed", assume: { mm: thickness, m2: qtyText(m2PerBag) }, area: name });
      list.push({ productId: "sand-jumbo", raw: mix.sandKg, mode: "kg", pack: defaults.sand_bag_kg, rawUnit: "kg", assumeKey: "assume.siteScreed", assume: { mm: thickness, m2: qtyText(m2PerBag) }, area: name });
    } else {
      const rate = num(settings.screed_m2_per_10mm_per_bag, 2.3);
      const bags = floor * (thickness / 10) / rate * waste("screed_wastage_percent");
      list.push({ productId: "screed-premix", raw: bags, mode: "float", pack: 1, rawUnit: "bag", assumeKey: "assume.screed", assume: { mm: thickness, cover: bothArea(rate * 10 / thickness) }, area: name });
    }
    if (area.w1) {
      const kg = floor * (thickness / 10) * defaults.w1_kg_per_m2_per_10mm * waste("screed_wastage_percent");
      const pack = num(settings.w1_pack_l, 20);
      list.push({ productId: pack <= 5 ? "strengthener-5" : "strengthener-20", raw: kg, mode: "kg", pack, rawUnit: "kg", assumeKey: "assume.w1", assume: { mm: thickness, pack }, area: name });
    }
  }
  if (area.waterproof && floor) {
    const upturnMm = num(area.upturn, defaults.upturn_mm);
    const perimeter = runLength(area, units);
    const upturn = perimeter ? perimeter * (upturnMm / 1000) : 0;
    const wet = floor + upturn;
    const product = settings.membrane === "wp-q104" ? "wp-q104" : "wp-k11";
    const cover = product === "wp-q104" ? num(settings.q104_m2_per_set, 21.2) : num(settings.k11_m2_per_set, 16);
    list.push({
      productId: product,
      raw: wet * waste("waterproof_wastage_percent") / cover,
      mode: "float",
      pack: 1,
      rawUnit: "set",
      assumeKey: product === "wp-q104" ? "assume.q104" : "assume.k11",
      assume: { cover: bothArea(cover), upturn: upturnMm },
      area: name
    });
    if (area.wpScreed) {
      const thickness = num(area.wpScreedThickness, settings.wp_screed_thickness_mm);
      const rate = num(settings.wp_screed_m2_per_10mm_per_bag, 2.3);
      list.push({
        productId: "waterproof-screed",
        raw: wet * (thickness / 10) / rate * waste("screed_wastage_percent"),
        mode: "float",
        pack: 1,
        rawUnit: "bag",
        assumeKey: "assume.wpScreed",
        assume: { mm: thickness, cover: bothArea(rate * 10 / thickness) },
        area: name
      });
    }
  }
  if (area.blockWall && wall) {
    const block = blockOf(defaults, area.block);
    const pcs = wall * Number(block.pcs_per_m2) * waste("block_wastage_percent");
    list.push({ productId: block.id, raw: pcs, mode: "pcs", pack: 1, rawUnit: "pcs", assumeKey: "assume.blocks", assume: { pcs: block.pcs_per_m2 }, area: name });
    if (block.bed === "thin") {
      const bed = num(settings.thinbed_bed_mm, 3);
      const kg = wall * defaults.thinbed_kg_per_m2_per_mm * bed * waste("adhesive_wastage_percent");
      list.push({ productId: "thin-bed", raw: kg, mode: "kg", pack: defaults.thinbed_bag_kg, rawUnit: "kg", assumeKey: "assume.thinbed", assume: { mm: bed, kg: qtyText(defaults.thinbed_kg_per_m2_per_mm * bed) }, area: name });
    } else if (block.mortar_m3) {
      const mix = siteMixKg(wall * block.mortar_m3, defaults.mortar_ratio_cement, defaults.mortar_ratio_sand, defaults.cement_bulk_density_kg_m3, defaults.sand_bulk_density_kg_m3, defaults.dry_volume_factor);
      list.push({ productId: "cement-opc", raw: mix.cementKg, mode: "kg", pack: defaults.cement_bag_kg, rawUnit: "kg", assumeKey: "assume.mortar", assume: { m3: block.mortar_m3 }, area: name });
      list.push({ productId: "sand-jumbo", raw: mix.sandKg, mode: "kg", pack: defaults.sand_bag_kg, rawUnit: "kg", assumeKey: "assume.mortar", assume: { m3: block.mortar_m3 }, area: name });
    }
    const length = runLength(area, units);
    const height = fromLength(area.wallHeight, units);
    if (length && height) {
      const runs = Math.ceil(height / num(settings.mesh_spacing_m, 0.3));
      list.push({
        productId: area.meshWidth === "4" ? "brickmesh-4" : "brickmesh-2",
        raw: length * runs,
        mode: "kg",
        pack: num(settings.mesh_roll_m, 16),
        rawUnit: "m",
        assumeKey: "assume.mesh",
        assume: { roll: num(settings.mesh_roll_m, 16), spacing: num(settings.mesh_spacing_m, 0.3) },
        area: name
      });
    }
  }
  if (area.plaster && wall) {
    const sides = Math.max(1, num(area.finishSides, 1));
    const finishArea = wall * sides;
    const finishWaste = waste("finish_wastage_percent");
    if (area.finish === "skim") {
      const cover = num(settings.s11_m2_per_bag, 13);
      list.push({ productId: "s11", raw: finishArea * finishWaste / cover, mode: "float", pack: 1, rawUnit: "bag", assumeKey: "assume.s11", assume: { cover: bothArea(cover) }, area: name });
    } else if (area.finish === "render") {
      const thickness = num(area.finishThickness, settings.render_thickness_mm);
      const rate = num(settings.render_kg_per_m2_per_mm, 1.6);
      const bag = num(settings.render_bag_kg, 40);
      list.push({ productId: "render-40", raw: finishArea * thickness * rate * finishWaste, mode: "kg", pack: bag, rawUnit: "kg", assumeKey: "assume.render", assume: { mm: thickness, cover: bothArea(bag / (thickness * rate)) }, area: name });
    } else if (area.finish === "site") {
      const thickness = num(area.finishThickness, 15);
      const mix = siteMixKg(finishArea * (thickness / 1000) * finishWaste, 1, 4, defaults.cement_bulk_density_kg_m3, defaults.sand_bulk_density_kg_m3, defaults.dry_volume_factor);
      list.push({ productId: "cement-opc", raw: mix.cementKg, mode: "kg", pack: defaults.cement_bag_kg, rawUnit: "kg", assumeKey: "assume.siteFinish", assume: { mm: thickness }, area: name });
      list.push({ productId: "sand-jumbo", raw: mix.sandKg, mode: "kg", pack: defaults.sand_bag_kg, rawUnit: "kg", assumeKey: "assume.siteFinish", assume: { mm: thickness }, area: name });
    } else {
      const thickness = num(area.finishThickness, settings.plaster_thickness_mm);
      const rate = num(settings.plaster_kg_per_m2_per_mm, 1.3);
      const bag = num(settings.plaster_bag_kg, 40);
      list.push({ productId: "plaster-premix", raw: finishArea * thickness * rate * finishWaste, mode: "kg", pack: bag, rawUnit: "kg", assumeKey: "assume.plaster", assume: { mm: thickness, cover: bothArea(bag / (thickness * rate)) }, area: name });
    }
  }
  if (area.selfLevel && floor) {
    const thickness = num(area.selfLevelThickness, settings.self_level_thickness_mm);
    const rate = num(settings.self_level_kg_per_m2_per_mm, 1.67);
    const bag = num(settings.self_level_bag_kg, 25);
    list.push({ productId: "self-level", raw: floor * thickness * rate * waste("screed_wastage_percent"), mode: "kg", pack: bag, rawUnit: "kg", assumeKey: "assume.selfLevel", assume: { mm: thickness, cover: bothArea(bag / (thickness * rate)) }, area: name });
  }
  addCounts(list, area, settings, defaults, units, name, floor);
  return { id: area.id, name, floor, wall, items: list };
}

function addCounts(list, area, settings, defaults, units, name, floor) {
  const junctions = Math.max(0, Math.round(toNum(area.junctions) || 0));
  const tieHeight = fromLength(area.tieHeight, units) || fromLength(area.wallHeight, units);
  const spacing = num(settings.tie_spacing_m, defaults.tie_spacing_m || 0.3);
  const edges = num(settings.tie_edges_per_junction, defaults.tie_edges_per_junction || 1);
  if (junctions && tieHeight && spacing > 0) {
    const per = Math.ceil(tieHeight / spacing) * edges;
    list.push({ productId: "frame-tie", raw: junctions * per, mode: "pcs", pack: 1, rawUnit: "pcs", assumeKey: "assume.ties", assume: { per, h: qtyText(tieHeight) }, area: name });
  }
  const pieces = [];
  const cornerCount = Math.max(0, Math.round(toNum(area.corners) || 0));
  const cornerH = fromLength(area.cornerHeight, units) || fromLength(area.wallHeight, units);
  for (let i = 0; i < cornerCount; i += 1) if (cornerH) pieces.push(cornerH);
  const doors = Math.max(0, Math.round(toNum(area.doorways) || 0));
  const doorH = fromLength(area.doorHeight, units) || num(settings.door_height_m, 2.1);
  const doorW = fromLength(area.doorWidth, units) || num(settings.door_width_m, 0.9);
  for (let i = 0; i < doors; i += 1) {
    pieces.push(doorH, doorH);
    if (area.doorHead) pieces.push(doorW);
  }
  const windows = Math.max(0, Math.round(toNum(area.windows) || 0));
  const winH = fromLength(area.windowHeight, units) || 1.2;
  const winW = fromLength(area.windowWidth, units) || 1.2;
  for (let i = 0; i < windows; i += 1) pieces.push(winH, winH, winW, winW);
  if (pieces.length) {
    list.push({ productId: "corner-bead", mode: "pack", pieces, raw: pieces.length, stock: num(settings.bead_length_m, defaults.bead_length_m || 2), rawUnit: "pcs", assumeKey: "assume.pieces", assume: { n: pieces.length }, area: name });
  }
  const copper = [];
  const steel = [];
  for (const trim of area.trims || []) {
    const length = fromLength(trim.length, units);
    const count = Math.max(0, Math.round(toNum(trim.count) || 0));
    if (!length || !count) continue;
    const dest = trim.material === "ss" ? steel : copper;
    for (let i = 0; i < count; i += 1) dest.push(length);
  }
  if (copper.length) list.push({ productId: "copper-bar", mode: "pack", pieces: copper, raw: copper.length, stock: defaults.copper_bar_m || 3, rawUnit: "pcs", assumeKey: "assume.pieces", assume: { n: copper.length }, area: name });
  if (steel.length) list.push({ productId: "ss-bar", mode: "pack", pieces: steel, raw: steel.length, stock: defaults.ss_bar_m || 4, rawUnit: "pcs", assumeKey: "assume.pieces", assume: { n: steel.length }, area: name });
  for (const [field, id] of [["drain4", "drain-4"], ["drain5", "drain-5"], ["drain6", "drain-6"], ["grating6", "grating-6"], ["lintels", "lintel-3m"], ["steel38", "steel-3-8"], ["steel12", "steel-12"]]) {
    const qty = Math.max(0, Math.round(toNum(area[field]) || 0));
    if (qty) list.push({ productId: id, raw: qty, mode: "pcs", pack: 1, rawUnit: "pcs", assumeKey: "assume.extra", assume: {}, area: name });
  }
  if (area.protect) {
    const coverArea = fromArea(area.protectArea, units) || floor;
    const rollM2 = num(settings.protect_roll_m2, defaults.protect_roll_m2 || 57.6);
    if (coverArea && rollM2 > 0) {
      list.push({ productId: "protection-roll", raw: coverArea / rollM2, mode: "float", pack: 1, rawUnit: "bag", assumeKey: "assume.protect", assume: { cover: bothArea(rollM2) }, area: name });
      const perimeter = runLength(area, units) || 0;
      const seams = coverArea / num(settings.protect_roll_width_m, defaults.protect_roll_width_m || 1.2);
      const tapeM = fromLength(area.tapeOverride, units) || (perimeter + seams);
      const tapeRoll = num(settings.tape_length_m, defaults.tape_length_m || 18.3);
      list.push({ productId: "tape-2", raw: tapeM, mode: "kg", pack: tapeRoll, rawUnit: "m", assumeKey: "assume.tape", assume: { roll: tapeRoll, need: qtyText(tapeM) }, area: name });
    }
  }
}

export function priceSummary(subtotal, pricedCount, supplier = {}) {
  const threshold = supplier.transport_below ?? 500;
  const fee = supplier.transport_fee ?? 30;
  const gstRate = supplier.gst_percent ?? 9;
  const hasPriced = pricedCount > 0;
  const transport = hasPriced && subtotal < threshold ? fee : 0;
  const beforeGst = round2(subtotal + transport);
  const gst = hasPriced ? round2(beforeGst * gstRate / 100) : 0;
  return { subtotal, transport, transportApplied: transport > 0, gstRate, gst, beforeGst, grand: hasPriced ? round2(beforeGst + gst) : 0, hasPriced };
}

export function buildOrder(job, defaults, productsById, supplier = {}) {
  const settings = job.settings || blankSettings(defaults);
  const units = job.units || "metric";
  const areas = (job.areas || []).map((area) => areaItems(area, settings, defaults, units));
  const bucket = new Map();
  for (const area of areas) {
    for (const item of area.items) pushItem(bucket, item);
  }
  for (const id of EXTRA_IDS) {
    const qty = positive(job.extras?.[id]);
    if (!qty) continue;
    pushItem(bucket, { productId: id, raw: qty, mode: "pcs", pack: 1, rawUnit: "pcs", assumeKey: "assume.extra", assume: {}, area: "" });
  }
  const lines = [];
  for (const row of bucket.values()) {
    const product = productsById.get(row.productId);
    if (!product) continue;
    let quantity = 0;
    let packInfo = null;
    if (row.mode === "pack") {
      packInfo = packBars(row.pieces, row.stock);
      quantity = packInfo.bars;
      row.assumeKey = "assume.pack";
      row.assume = { stock: row.stock, bars: packInfo.bars, offcuts: packInfo.offcuts.map(qtyText).join(", ") || "0", splices: packInfo.splices };
    } else quantity = row.mode === "float" || row.mode === "pcs" ? purchaseUnits(row.raw) : purchaseUnits(row.raw / row.pack);
    if (!(quantity > 0)) continue;
    const price = product.price == null || product.price === "" || Number.isNaN(Number(product.price)) ? null : Number(product.price);
    const priced = price != null && Number.isFinite(price);
    lines.push({
      id: row.productId,
      unit: product.unit,
      quantity,
      raw: row.raw,
      rawUnit: row.rawUnit,
      parts: row.parts.filter((part) => part.area),
      assumeKey: row.assumeKey,
      assume: row.assume,
      price: priced ? price : null,
      cost: priced ? round2(quantity * price) : null
    });
  }
  const priced = lines.filter((line) => line.cost != null);
  const tbc = lines.filter((line) => line.cost == null);
  const subtotal = round2(priced.reduce((sum, line) => sum + line.cost, 0));
  return { areas, lines, pricedCount: priced.length, tbcCount: tbc.length, ...priceSummary(subtotal, priced.length, supplier) };
}

export function applyProductOverrides(products, overrides) {
  const map = new Map();
  for (const product of products || []) {
    const extra = overrides?.[product.id] || {};
    const price = Object.prototype.hasOwnProperty.call(extra, "price") ? extra.price : product.price;
    const brand = Object.prototype.hasOwnProperty.call(extra, "brand") ? extra.brand : product.brand;
    map.set(product.id, {
      ...product,
      brand: brand == null ? "" : String(brand),
      price: price == null || price === "" ? null : Number(price)
    });
  }
  return map;
}

export function applySupplier(base = {}, extra = {}) {
  const pick = (key, fallback) => (extra[key] != null && extra[key] !== "" ? extra[key] : (base[key] ?? fallback));
  return {
    name: String(pick("name", "Supplier")),
    place: String(pick("place", "")),
    gst_percent: Number(pick("gst_percent", 9)),
    transport_fee: Number(pick("transport_fee", 30)),
    transport_below: Number(pick("transport_below", 500))
  };
}

export function addArea(job, defaults, preset) {
  const next = structuredClone(job);
  next.areas.push(blankArea(defaults, preset, next.units || "metric"));
  return next;
}

export function duplicateArea(job, id) {
  const next = structuredClone(job);
  const area = next.areas.find((item) => item.id === id);
  if (!area) return next;
  const copy = structuredClone(area);
  copy.id = newId();
  next.areas.splice(next.areas.indexOf(area) + 1, 0, copy);
  return next;
}

export function removeArea(job, id) {
  const next = structuredClone(job);
  next.areas = next.areas.filter((item) => item.id !== id);
  return next;
}

export function addTrim(job, areaId, material) {
  const next = structuredClone(job);
  const area = next.areas.find((item) => item.id === areaId);
  if (!area) return next;
  const metres = 1.1;
  area.trims = area.trims || [];
  area.trims.push({
    id: newId(),
    material: material === "ss" ? "ss" : "copper",
    count: "1",
    length: next.units === "imperial" ? qtyText(metres * M_TO_FT) : String(metres)
  });
  return next;
}

export function removeTrim(job, areaId, trimId) {
  const next = structuredClone(job);
  const area = next.areas.find((item) => item.id === areaId);
  if (area) area.trims = (area.trims || []).filter((item) => item.id !== trimId);
  return next;
}

export function applyJobBind(job, bind, value) {
  const next = structuredClone(job);
  const parts = bind.split(".");
  if (parts[0] === "job" && parts[1] === "title") next.title = value;
  else if (parts[0] === "set") next.settings[parts[1]] = value;
  else if (parts[0] === "area") {
    const area = next.areas.find((item) => item.id === parts[1]);
    if (area) area[parts[2]] = value;
  }   else if (parts[0] === "extra") next.extras[parts[1]] = value;
  else if (parts[0] === "trim") {
    const area = next.areas.find((item) => item.id === parts[1]);
    const trim = area?.trims?.find((item) => item.id === parts[2]);
    if (trim) trim[parts[3]] = value;
  }
  return next;
}
