import { mapUnit, money, round2, toNum, todaySGT, unitLabel } from "./format.js";
import { blankStatusFields } from "./quote-status.js";

export const SECTIONS = [
  ["A", "Demolition Work"],
  ["B", "Material Supplies"],
  ["C", "Masonry Works (Labour, Excluding Tiles and Material)"],
  ["D", "Tiling, Screeding and Waterproofing (Labour)"],
  ["E", "Partition Works"],
  ["F", "Other Works"]
];

export const PAYMENT_PRESETS = [
  {
    id: "invoice_14",
    label: "Due in 14 days",
    detail: "Usual terms. No progress split. Payment is due 14 days after the invoice date."
  },
  {
    id: "schedule_a",
    label: "30 / 30 / 20 / 15 / 5",
    detail: "Full demolition and tiling."
  },
  {
    id: "schedule_b",
    label: "50 / 25 / 20 / 5",
    detail: "Masonry and tiling only."
  },
  {
    id: "custom",
    label: "Custom",
    detail: "Type your own percentages."
  }
];

/** Selector for the quote screen. The older schedule_a / schedule_b / custom presets still print for saved quotes. */
export const PAYMENT_TERM_CHOICES = [
  { id: "invoice_14", en: "Due in 14 days", zh: "14 天内付款", detailEn: "No progress split.", detailZh: "不分期。" },
  { id: "p10_30_30_20_10", en: "10/30/30/20/10", zh: "10/30/30/20/10", detailEn: "10% deposit, 30% start, 30% mid, 20% completion, 10% handover.", detailZh: "订金 10%，开工 30%，中期 30%，完工 20%，交付 10%。" },
  { id: "p10_40_40_10", en: "10/40/40/10", zh: "10/40/40/10", detailEn: "10% deposit, 40%, 40%, 10% on completion.", detailZh: "订金 10%，40%，40%，完工 10%。" },
  { id: "custom_text", en: "Custom", zh: "自定义", detailEn: "Type your own terms.", detailZh: "自己输入条款。" }
];

/** Presets whose text is split into stages with an S$ amount each. */
export const STAGED_PRESETS = ["p10_30_30_20_10", "p10_40_40_10"];

/** The 90% preset that shipped by mistake (10/30/30/20). Saved quotes that used it are moved to the 5-stage one. */
export const RETIRED_PRESET_90 = "p10_30_30_20";
export const RETIRED_PRESET_90_TEXT = "10% Deposit upon confirmation\n30% Progress payment\n30% Progress payment\n20% Balance upon completion";
export const RETIRED_PRESET_90_TEXT_ZH = "10% 订金（确认后）\n30% 进度款\n30% 进度款\n20% 尾款（完工后）";

export const PAYMENT_TERM_TEXT = {
  p10_30_30_20_10: "10% Deposit upon confirmation\n30% Payment upon start of works\n30% Progress payment (mid-works)\n20% Payment upon completion of works\n10% Balance upon handover after defects check",
  p10_40_40_10: "10% Deposit upon confirmation\n40% Progress payment\n40% Progress payment\n10% Balance upon completion"
};

/**
 * Turn the terms text into printable stages. A line that starts with "NN%" gets an amount.
 * When the percentages add up to exactly 100, the last stage takes whatever cents are left,
 * so the stages always add up to the total to the cent.
 */
export function termStages(text, total) {
  const rows = String(text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const m = line.match(/^(\d+(?:\.\d+)?)\s*%/);
    return { text: line, percent: m ? Number(m[1]) : null, amount: null };
  });
  const withPct = rows.filter((row) => row.percent != null);
  const sum = round2(withPct.reduce((s, row) => s + row.percent, 0));
  let used = 0;
  withPct.forEach((row, i) => {
    if (Math.abs(sum - 100) < 0.005 && i === withPct.length - 1) row.amount = round2(total - used);
    else row.amount = round2(total * row.percent / 100);
    used = round2(used + row.amount);
  });
  return {
    rows,
    sum,
    hasPercent: withPct.length > 0,
    sumWarning: withPct.length && Math.abs(sum - 100) > 0.005 ? `These percentages add up to ${sum}%, not 100%.` : null
  };
}

const SCHEDULE_A = [
  ["30", "Upon commencement of demolition work"],
  ["30", "Upon commencement of tiling work"],
  ["20", "Upon 50% of tiling work"],
  ["15", "Upon 90% tiling work done"],
  ["5", "Upon completion of all work, and before the next sub-contracted works come in"]
];

const SCHEDULE_B = [
  ["50", "Upon ordering of material and commencement of wall construction"],
  ["25", "Upon commencement of tiling work"],
  ["20", "Upon 70% of tiling work"],
  ["5", "Upon completion of all work, and before the next sub-contracted works come in"]
];

export function sectionTitle(id) {
  return SECTIONS.find(([key]) => key === id)?.[1] || "Other Works";
}

export function defaultSection(item) {
  if (!item) return "F";
  if (item.id === "partition-rockwool-wall") return "E";
  if (item.category === "materials" || item.labour_or_material === "material") return "B";
  if (item.category === "hacking" || item.category === "disposal") return "A";
  if (item.category === "tiling" || item.category === "screeding" || item.category === "waterproofing") return "D";
  if (item.category === "masonry") return "C";
  return "F";
}

export function wallLimitMm(item) {
  const limit = toNum(item?.wall_max_height_mm ?? item?.wall_types?.[0]?.max_height_mm);
  return limit == null ? 2700 : limit;
}

export function heightOver(line, limit) {
  const height = toNum(line?.wallHeightMm);
  if (height == null) return false;
  return height > limit;
}

export function naturalUnit(item) {
  if (!item) return null;
  if (item.sizes) return "psf";
  if (item.wall_types) return "linear_ft";
  return mapUnit(item.unit);
}

export function lookupRate(item, line) {
  if (!item) return null;
  if (item.sizes) {
    const size = item.sizes.find((entry) => entry.id === line?.tileSize);
    if (!size || size.status === "placeholder" || size.rate == null) return null;
    const rate = toNum(size.rate);
    return rate;
  }
  if (item.wall_types) {
    const wall = item.wall_types.find((entry) => entry.id === line?.wallType);
    if (!wall || wall.status === "placeholder" || wall.rate == null) return null;
    if (heightOver(line, wallLimitMm(item))) return null;
    return toNum(wall.rate);
  }
  if ((item.status === "placeholder" || item.status === "conflict") && !item.resolved) return null;
  if (item.rate == null) return null;
  return toNum(item.rate);
}

export function choiceList(item) {
  if (!item || item.sizes || item.wall_types) return [];
  if (Array.isArray(item.choices) && item.choices.length) {
    return item.choices.filter((choice) => choice.rate != null).map((choice) => ({
      rate: choice.rate,
      unit: mapUnit(choice.unit || item.unit),
      label: choice.label || money(choice.rate),
      note: choice.note || "",
      historical: false
    }));
  }
  return (item.alternatives || [])
    .filter((alt) => alt.rate != null && !/not stated as a unit rate/i.test(alt.detail || ""))
    .map((alt) => {
      const unit = mapUnit(alt.unit || item.unit);
      const historical = item.status === "placeholder";
      const price = alt.rate === 0 ? "Free" : `${money(alt.rate)} per ${unitLabel(unit)}`;
      return {
        rate: alt.rate,
        unit,
        label: historical ? `Old job lump: ${price}` : price,
        note: alt.detail || "",
        historical
      };
    });
}

export function autoDescription(item, line) {
  if (!item) return line?.description || "";
  if (item.sizes) {
    const size = item.sizes.find((entry) => entry.id === line.tileSize);
    let sizeLabel = size?.label || "tile size not chosen";
    if (line.tileSize === "custom" && line.customSize?.trim()) sizeLabel = line.customSize.trim();
    const where = line.surface === "wall" ? "wall" : line.surface === "floor" ? "floor" : line.surface === "other" ? "other" : "";
    return `Tiling labour only — ${sizeLabel}${where ? ` (${where})` : ""}`;
  }
  if (item.wall_types) {
    const wall = item.wall_types.find((entry) => entry.id === line.wallType);
    const kind = wall ? wall.label.toLowerCase() : "wall";
    const height = toNum(line.wallHeightMm);
    const heightText = height == null ? "" : `, ${height} mm high`;
    return `Labour to hack existing full-height wall — ${kind}${heightText}`;
  }
  return item.name || "";
}

/** Chinese text for a line on the 中文 PDF. Uses what Simon typed in the Chinese box, then the catalog's Chinese name. */
export function descriptionZh(line, item) {
  const typed = String(line?.descriptionZh || "").trim();
  if (typed) return typed;
  if (!item) return "";
  if (line?.descriptionTouched && String(line.description || "").trim() !== autoDescription(item, line).trim()) return "";
  if (item.sizes) {
    const size = item.sizes.find((entry) => entry.id === line.tileSize);
    let sizeLabel = size?.label || "未选尺寸";
    if (line.tileSize === "custom" && line.customSize?.trim()) sizeLabel = line.customSize.trim();
    const where = line.surface === "wall" ? "墙面" : line.surface === "floor" ? "地面" : line.surface === "other" ? "其他" : "";
    return `仅铺砖人工 — ${sizeLabel}${where ? `（${where}）` : ""}`;
  }
  if (item.wall_types) {
    const wall = item.wall_types.find((entry) => entry.id === line.wallType);
    const kind = wall ? (wall.id === "brick" ? "砖墙" : wall.id === "partition" ? "隔墙" : "墙") : "墙";
    const height = toNum(line.wallHeightMm);
    return `凿除现有整高墙人工 — ${kind}${height == null ? "" : `，高 ${height} mm`}`;
  }
  return item.name_zh || "";
}

export function refreshAutoFields(line, item) {
  if (!line.descriptionTouched) line.description = autoDescription(item, line);
  if (!line.rateTouched && !line.unitMismatch) {
    const rate = lookupRate(item, line);
    line.rate = rate == null ? "" : String(rate);
  }
}

export function createLine(item, extras = {}) {
  const line = {
    id: crypto.randomUUID(),
    catalogId: item?.id || null,
    section: extras.section || defaultSection(item),
    room: extras.room || "",
    description: "",
    descriptionTouched: false,
    quantity: extras.quantity != null ? String(extras.quantity) : "1",
    unit: extras.unit || naturalUnit(item) || "lot",
    rate: "",
    rateTouched: !!extras.rateTouched,
    pricing: "priced",
    tileSize: extras.tileSize || "",
    customSize: extras.customSize || "",
    surface: extras.surface || "",
    wallType: extras.wallType || "",
    wallHeightMm: extras.wallHeightMm != null ? String(extras.wallHeightMm) : "",
    unitMismatch: false
  };
  if (!item) {
    line.descriptionTouched = true;
    line.rateTouched = true;
    line.description = extras.description || "";
    line.rate = extras.rate != null ? String(extras.rate) : "";
    line.section = extras.section || "F";
    line.unit = extras.unit || "lot";
    return line;
  }
  if (!extras.unit) line.unit = naturalUnit(item) || line.unit;
  refreshAutoFields(line, item);
  return line;
}

export function rateFieldValue(line, item) {
  const limit = wallLimitMm(item);
  if (item?.wall_types && heightOver(line, limit) && !line.rateTouched) return "";
  return line.rate == null ? "" : String(line.rate);
}

function missingRateMessage(line, item) {
  if (line.unit === "m2" || line.unitMismatch) {
    return "Type a rate for this unit. Prices on the rate card are not converted for you.";
  }
  if (item?.sizes && !line.tileSize) return "Choose a tile size. Until you do, this line is not in the total.";
  if (item?.sizes && line.tileSize) {
    const size = item.sizes.find((entry) => entry.id === line.tileSize);
    const label = line.tileSize === "custom" && line.customSize?.trim() ? line.customSize.trim() : (size?.label || "this size");
    return `No rate yet for ${label}. Type one here, or set it in Rates. This line is not in the total.`;
  }
  if (item?.wall_types && !line.wallType) return "Choose a partition wall or a brick wall.";
  if (item?.status === "conflict" && !item.resolved) {
    return "Two prices on file. Pick one below, or type your own. This line is not in the total yet.";
  }
  if (item && item.rate_min != null && item.rate_max != null && item.rate == null) {
    return `Type a rate. On file this is ${money(item.rate_min)} to ${money(item.rate_max)}.`;
  }
  if (!item) return "Type a rate. This line is not in the total yet.";
  return "No rate yet. This line is not in the total until you set one.";
}

export function priceLine(line, item) {
  if (line.pricing === "inclusive") {
    return { kind: "inclusive", amount: 0, countsInTotal: false, rate: null, message: null, hint: null };
  }
  if (line.pricing === "foc") {
    return { kind: "foc", amount: 0, countsInTotal: false, rate: null, message: null, hint: null };
  }
  if (line.pricing === "kiv") {
    return { kind: "kiv", amount: 0, countsInTotal: false, rate: null, message: null, hint: null };
  }
  const limit = wallLimitMm(item);
  if (item?.wall_types && heightOver(line, limit) && !line.rateTouched) {
    return {
      kind: "unpriced",
      amount: 0,
      countsInTotal: false,
      rate: null,
      message: `This wall is over ${limit} mm high, so it needs a custom rate. The usual per-foot price is only for walls up to ${limit} mm.`,
      hint: null
    };
  }
  const rawRate = line.rate;
  if (String(rawRate ?? "").trim() !== "" && toNum(rawRate) == null) {
    return {
      kind: "unpriced",
      amount: 0,
      countsInTotal: false,
      rate: null,
      message: "Enter a number only, like 4 or 2.80.",
      hint: null
    };
  }
  const rate = toNum(rawRate);
  if (rate == null) {
    return {
      kind: "unpriced",
      amount: 0,
      countsInTotal: false,
      rate: null,
      message: missingRateMessage(line, item),
      hint: null
    };
  }
  if (rate < 0) {
    return {
      kind: "unpriced",
      amount: 0,
      countsInTotal: false,
      rate: null,
      message: "Use the discount box for money off. A line rate can't be negative.",
      hint: null
    };
  }
  const qty = toNum(line.quantity);
  if (qty == null) {
    return { kind: "unpriced", amount: 0, countsInTotal: false, rate, message: "Enter a quantity.", hint: null };
  }
  if (qty < 0) {
    return { kind: "unpriced", amount: 0, countsInTotal: false, rate, message: "Quantity can't be negative.", hint: null };
  }
  let hint = null;
  if (item?.wall_types && line.wallType && toNum(line.wallHeightMm) == null) {
    hint = `Add the height in mm. This rate covers walls up to ${limit} mm.`;
  }
  if (rate === 0) return { kind: "free", amount: 0, countsInTotal: true, rate: 0, message: null, hint };
  return { kind: "priced", amount: round2(qty * rate), countsInTotal: true, rate, message: null, hint };
}

export function lineNumbers(lines) {
  const counts = {};
  return lines.map((line) => {
    const section = line.section || "F";
    counts[section] = (counts[section] || 0) + 1;
    return `${section}${counts[section]}`;
  });
}

export function inclusiveTarget(lines, index, numbers = lineNumbers(lines)) {
  if (lines[index]?.pricing !== "inclusive") return null;
  for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
    if (lines[cursor].pricing === "priced") return numbers[cursor];
  }
  return null;
}

export function blankQuote(settings = {}) {
  const serial = settings.nextSerial || 1;
  const prefix = settings.quotePrefix || `SB${todaySGT().slice(0, 4)}-`;
  return {
    id: crypto.randomUUID(),
    quoteNumber: `${prefix}${String(serial).padStart(3, "0")}`,
    clientName: "",
    clientAddress: "",
    clientEmail: "",
    projectAddress: "",
    jobTitle: "",
    jobDate: todaySGT(),
    lines: [],
    discount: { mode: "percent", value: "" },
    idRebate: { enabled: false, percent: "3.4" },
    gst: { enabled: false, percent: "" },
    payment: {
      preset: "invoice_14",
      customLines: [
        { percent: "", trigger: "" },
        { percent: "", trigger: "" }
      ]
    },
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...blankStatusFields()
  };
}

export function paymentPlan(quote, total) {
  const preset = quote?.payment?.preset || "invoice_14";
  if (preset === "invoice_14") {
    return {
      preset,
      intro: "There is no progress-payment split. Payment is due within 14 days of the invoice date.",
      rows: [],
      sum: 100,
      sumWarning: null
    };
  }
  if (STAGED_PRESETS.includes(preset) || preset === "custom_text") {
    const text = quote.payment?.termsText ?? (PAYMENT_TERM_TEXT[preset] || "");
    if (preset === "custom_text") {
      return { preset, intro: "", rows: [], text, stages: null, sum: 100, sumWarning: null };
    }
    const stages = termStages(text, total);
    return { preset, intro: "", rows: [], text, stages, sum: stages.sum, sumWarning: stages.sumWarning };
  }
  const source = preset === "schedule_a"
    ? SCHEDULE_A
    : preset === "schedule_b"
      ? SCHEDULE_B
      : (quote.payment?.customLines || []).map((row) => [row.percent, row.trigger]);
  const rows = source.map(([percent, trigger]) => {
    const pct = toNum(percent) || 0;
    return {
      percent: pct,
      trigger: trigger || "",
      amount: round2(total * pct / 100)
    };
  });
  const sum = round2(rows.reduce((totalPercent, row) => totalPercent + row.percent, 0));
  return {
    preset,
    intro: preset === "custom" ? "Custom progress payments." : "",
    rows,
    sum,
    sumWarning: Math.abs(sum - 100) > 0.05 ? `These percentages add up to ${sum}%, not 100%.` : null
  };
}

export function quoteTotals(quote, byId) {
  const lines = (quote?.lines || []).map((line) => {
    const item = line.catalogId ? byId.get(line.catalogId) || null : null;
    return { line, item, ...priceLine(line, item) };
  });
  const subtotal = round2(lines.reduce((sum, row) => sum + (row.countsInTotal ? row.amount : 0), 0));
  const discountValue = toNum(quote?.discount?.value) || 0;
  let discount = 0;
  if (discountValue > 0) {
    discount = quote.discount.mode === "amount"
      ? round2(Math.min(discountValue, subtotal))
      : round2(subtotal * discountValue / 100);
  }
  const afterDiscount = round2(subtotal - discount);
  let rebate = 0;
  let rebatePercent = 0;
  if (quote?.idRebate?.enabled) {
    rebatePercent = toNum(quote.idRebate.percent);
    if (rebatePercent == null) rebatePercent = 3.4;
    rebate = round2(afterDiscount * rebatePercent / 100);
  }
  const afterRebate = round2(afterDiscount - rebate);
  let gst = 0;
  let gstNote = null;
  if (quote?.gst?.enabled) {
    const percent = toNum(quote.gst.percent);
    if (percent == null) gstNote = "GST is switched on, but there is no percent, so no tax was added.";
    else gst = round2(afterRebate * percent / 100);
  }
  const total = round2(afterRebate + gst);
  const payableTotal = afterRebate; // Momo charges no tax, so payment stages ignore the GST switch.
  const unpriced = lines.filter((row) => row.kind === "unpriced");
  return {
    lines,
    subtotal,
    discount,
    rebate,
    rebatePercent,
    gst,
    gstNote,
    total,
    unpriced,
    unpricedCount: unpriced.length,
    payableTotal,
    payment: paymentPlan(quote, payableTotal),
    noTax: !quote?.gst?.enabled
  };
}

export function amountLabel(priced) {
  if (priced.kind === "inclusive") return "Included";
  if (priced.kind === "foc" || priced.kind === "free") return "F.O.C.";
  if (priced.kind === "kiv") return "KIV";
  if (priced.kind === "unpriced") return "Not in total";
  return money(priced.amount);
}
