export function round2(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return 0;
  return Math.round((x + Number.EPSILON) * 100) / 100;
}

export function toNum(value) {
  if (value == null) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const n = Number(typeof value === "string" ? value.trim() : value);
  return Number.isFinite(n) ? n : null;
}

export function money(n) {
  const value = round2(n);
  const neg = value < 0;
  const [dollars, cents] = Math.abs(value).toFixed(2).split(".");
  const grouped = dollars.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "-" : ""}S$${grouped}.${cents}`;
}

export function moneyPlain(n) {
  const value = round2(n);
  const neg = value < 0;
  const [dollars, cents] = Math.abs(value).toFixed(2).split(".");
  const grouped = dollars.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "-" : ""}${grouped}.${cents}`;
}

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

export function todaySGT(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Singapore",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Fixed British long date, e.g. "7 December 2026". Date only, never a time, never a locale-dependent format. */
export function formatDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [year, month, day] = iso.split("-").map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return "";
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** Add whole days to a YYYY-MM-DD string and return YYYY-MM-DD (calendar maths in UTC, no time zones involved). */
export function addDaysISO(iso, days) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [year, month, day] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export const UNITS = [
  ["psf", "psf (sq ft)"],
  ["m2", "m²"],
  ["lot", "lot"],
  ["linear_ft", "linear ft"],
  ["unit", "unit"],
  ["set", "set"],
  ["package", "package"],
  ["bathroom", "bathroom"]
];

export function mapUnit(unit) {
  if (!unit) return "unit";
  if (unit === "sqft" || unit === "psf" || unit === "sq_ft") return "psf";
  if (unit === "linear_ft" || unit === "pfr" || unit === "ft") return "linear_ft";
  if (unit === "m2" || unit === "sqm" || unit === "m²") return "m2";
  if (UNITS.some(([id]) => id === unit)) return unit;
  return "unit";
}

export function unitLabel(unit) {
  switch (mapUnit(unit)) {
    case "psf": return "sq ft";
    case "m2": return "m²";
    case "lot": return "lot";
    case "linear_ft": return "ft run";
    case "set": return "set";
    case "package": return "package";
    case "bathroom": return "bathroom";
    default: return "unit";
  }
}

export function tradeLabel(value) {
  if (value === "material") return "Material";
  if (value === "labour_and_material") return "Labour and material";
  return "Labour";
}

/** True when text contains a phone number or a phone-word. Account numbers and the UEN are not phones. */
export function textHasPhone(value) {
  if (!value) return false;
  const text = String(value);
  if (/\b(phone|telephone|whatsapp|handphone)\b/i.test(text)) return true;
  if (/(?:\+65[\s-]?)?[689]\d{3}[\s-]?\d{4}/.test(text)) return true;
  return false;
}

/**
 * The approved "Client to note" wording says variation prices may be agreed by "WhatsApp or email". That names the app,
 * it is not a phone number, so those two exact phrases are ignored when the terms are checked. Anything else with the
 * word WhatsApp, or any number, is still caught.
 */
export function withoutApprovedChannelWording(value) {
  return String(value ?? "")
    .replace(/\(WhatsApp or email accepted\)/gi, "")
    .replace(/（WhatsApp或电邮）/g, "");
}

export function phoneHits(quote, settings) {
  const fields = [
    ["the client name", quote?.clientName],
    ["the client address", quote?.clientAddress],
    ["the email", quote?.clientEmail],
    ["the project address", quote?.projectAddress],
    ["the job title", quote?.jobTitle],
    ["the letterhead", settings?.letterhead],
    ["the bank / PayNow text", settings?.bankText],
    ["the terms", withoutApprovedChannelWording(settings?.termsText)],
    ["the E.&O.E. text", settings?.eoeText],
    ["the thank-you line", settings?.introThanks],
    ["the validity line", settings?.validitySentence],
    ["the Chinese terms", withoutApprovedChannelWording(settings?.termsTextZh)],
    ["the Chinese thank-you line", settings?.introThanksZh],
    ["the Chinese validity line", settings?.validitySentenceZh],
    ["the Chinese bank text", settings?.bankTextZh],
    ["the payment terms", quote?.payment?.termsText],
    ["the Chinese payment terms", quote?.payment?.termsTextZh],
    ["the company name", settings?.companyName],
    ["the in-charge name", settings?.inCharge]
  ];
  for (const line of quote?.lines || []) {
    fields.push(["a line description", line.description]);
    fields.push(["a Chinese line description", line.descriptionZh]);
    fields.push(["a room name", line.room]);
    fields.push(["a custom size", line.customSize]);
  }
  const hits = [];
  for (const [label, value] of fields) {
    if (textHasPhone(value) && !hits.includes(label)) hits.push(label);
  }
  return hits;
}
