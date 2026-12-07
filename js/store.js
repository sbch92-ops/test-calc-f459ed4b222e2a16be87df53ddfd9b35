import { todaySGT } from "./format.js";
import { PAYMENT_TERM_TEXT, RETIRED_PRESET_90, RETIRED_PRESET_90_TEXT, RETIRED_PRESET_90_TEXT_ZH } from "./calc.js";
import { migrateQuoteRecords } from "./quote-status.js";
import { PAYMENT_TERM_TEXT_ZH } from "./doc-i18n.js";
import { DEFAULT_TERMS_EN_LIST, OLD_TERMS_EN_V1, OLD_TERMS_ZH_V1 } from "./terms-default.js";

const QUOTES = "momo.calcTest.quotes.v1";
const SETTINGS = "momo.calcTest.settings.v1";
const OVERRIDES = "momo.calcTest.rateOverrides.v1";
const IMPORTED = "momo.calcTest.importedCatalog.v1";
const BACKUP = "momo.calcTest.ratesFileBackup.v1";
const TIP = "momo.calcTest.tipDismissed.v1";
const MATERIAL_JOB = "momo.calcTest.materialJob.v1";
const MATERIAL_OVERRIDES = "momo.calcTest.materialOverrides.v1";
const MATERIAL_BACKUP = "momo.calcTest.materialsFile.v1";
const LANG = "momo.calcTest.lang.v1";
const UNITS = "momo.calcTest.units.v1";

export const FALLBACK_LETTERHEAD = "1014 Geylang East Ave 3 #06-210\nGeylang East Industrial Estate\nSingapore 389729";

export const DEFAULT_BANK = [
  "All cheques should be crossed and made payable to MOMO INTERIOR.",
  "UOB Current Account: (add in Settings)",
  "PayNow: (add in Settings)",
  "Payment is only to be made by bank transfer. Momo Interior will not be responsible if payment is in cash or made to others."
].join("\n");

const memory = new Map();

function jar() {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch {
    /* private mode */
  }
  return {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, value),
    removeItem: (key) => memory.delete(key)
  };
}

function readJson(key, fallback) {
  const raw = jar().getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  jar().setItem(key, JSON.stringify(value));
}

export function buildDefaultSettings(catalog) {
  const lines = catalog?.company?.letterhead_for_quotes;
  const terms = Array.isArray(catalog?.totals?.other_terms) && catalog.totals.other_terms.length
    ? catalog.totals.other_terms
    : [
      "Subjected to onsite conditions and measurements.",
      "Any request for additional and/or alteration works would be charged accordingly.",
      "E.&O.E."
    ];
  return {
    companyName: "Momo Interior",
    payeeName: "MOMO INTERIOR",
    uen: catalog?.company?.uen || "53416306L",
    inCharge: catalog?.company?.in_charge_name || "Simon Bong",
    letterhead: Array.isArray(lines) && lines.length ? lines.join("\n") : FALLBACK_LETTERHEAD,
    quotePrefix: `SB${todaySGT().slice(0, 4)}-`,
    nextSerial: 1,
    bankText: DEFAULT_BANK,
    eoeText: "E.&O.E.",
    termsText: terms.join("\n"),
    introThanks: "Thank you for your interest in a quotation from MOMO Interior. Kindly look through the quotation prepared according to your requirements.",
    validitySentence: "This quotation is valid for 30 days and subjected to onsite conditions and measurements. Any request for additional and/or alteration works would be charged as per accordingly.",
    logoDataUrl: ""
  };
}

export function loadSettings() {
  const settings = readJson(SETTINGS, null);
  if (!settings) return settings;
  // A saved copy of the old default notes is replaced by the new default. Notes Simon edited are left alone.
  let changed = false;
  if (typeof settings.termsText === "string" && settings.termsText.trim() === OLD_TERMS_EN_V1) {
    settings.termsText = DEFAULT_TERMS_EN_LIST.join("\n");
    changed = true;
  }
  if (typeof settings.termsTextZh === "string" && settings.termsTextZh.trim() === OLD_TERMS_ZH_V1) {
    delete settings.termsTextZh; // falls back to the new Chinese default
    changed = true;
  }
  if (changed) writeJson(SETTINGS, settings);
  return settings;
}

export function saveSettings(settings) {
  writeJson(SETTINGS, settings);
}

export function loadQuotes() {
  const raw = readJson(QUOTES, []);
  const quotes = Array.isArray(raw) ? raw : [];
  // The 10/30/30/20 preset added up to 90%. Move saved quotes to the 5-stage 10/30/30/20/10 preset.
  let changed = false;
  for (const quote of quotes) {
    const pay = quote?.payment;
    if (pay && pay.preset === RETIRED_PRESET_90) {
      pay.preset = "p10_30_30_20_10";
      if (pay.termsText == null || String(pay.termsText).trim() === RETIRED_PRESET_90_TEXT) pay.termsText = PAYMENT_TERM_TEXT.p10_30_30_20_10;
      if (pay.termsTextZh == null || String(pay.termsTextZh).trim() === RETIRED_PRESET_90_TEXT_ZH) pay.termsTextZh = PAYMENT_TERM_TEXT_ZH.p10_30_30_20_10;
      changed = true;
    }
    if (migrateQuoteRecords(quote)) changed = true;
  }
  if (changed) writeJson(QUOTES, quotes);
  return quotes;
}

export function saveQuotes(quotes) {
  writeJson(QUOTES, quotes);
}

export function loadOverrides() {
  const overrides = readJson(OVERRIDES, { items: {} });
  if (!overrides.items) overrides.items = {};
  return overrides;
}

export function saveOverrides(overrides) {
  writeJson(OVERRIDES, overrides);
}

export function loadImported() {
  return readJson(IMPORTED, null);
}

export function saveImported(catalog) {
  writeJson(IMPORTED, catalog);
}

export function clearImported() {
  jar().removeItem(IMPORTED);
}

export function saveRatesBackup(catalog) {
  writeJson(BACKUP, catalog);
}

export function loadRatesBackup() {
  return readJson(BACKUP, null);
}

export function tipDismissed() {
  return jar().getItem(TIP) === "1";
}

export function dismissTip() {
  jar().setItem(TIP, "1");
}

export function resetRateEdits() {
  jar().removeItem(OVERRIDES);
  jar().removeItem(IMPORTED);
}

export function loadMaterialJob() {
  return readJson(MATERIAL_JOB, null);
}

export function saveMaterialJob(job) {
  writeJson(MATERIAL_JOB, job);
}

export function loadMaterialOverrides() {
  const saved = readJson(MATERIAL_OVERRIDES, { products: {} });
  if (!saved.products) saved.products = {};
  return saved;
}

export function saveMaterialOverrides(overrides) {
  writeJson(MATERIAL_OVERRIDES, overrides);
}

export function saveMaterialsBackup(file) {
  writeJson(MATERIAL_BACKUP, file);
}

export function loadMaterialsBackup() {
  return readJson(MATERIAL_BACKUP, null);
}

export function loadLang() {
  return jar().getItem(LANG) === "zh" ? "zh" : "en";
}

export function saveLang(lang) {
  jar().setItem(LANG, lang === "zh" ? "zh" : "en");
}

export function loadUnits() {
  return jar().getItem(UNITS) === "imperial" ? "imperial" : "metric";
}

export function saveUnits(units) {
  jar().setItem(UNITS, units === "imperial" ? "imperial" : "metric");
}

// ---- My saved items (kept apart from quotes, so a new quote never wipes them) ----
const LIBRARY = "momo.calcTest.savedItems.v1";
const DEMOLITION_BLANKED = "momo.calcTest.demolitionBlank.v1";
const DOC_LANG = "momo.calcTest.docLang.v1";

export function loadLibrary() {
  const list = readJson(LIBRARY, []);
  return Array.isArray(list) ? list : [];
}

export function saveLibrary(list) {
  writeJson(LIBRARY, list);
}

/** Document (PDF) language. null means "follow the app language". */
export function loadDocLang() {
  const value = jar().getItem(DOC_LANG);
  return value === "en" || value === "zh" ? value : null;
}

export function saveDocLang(value) {
  if (value === "en" || value === "zh") jar().setItem(DOC_LANG, value);
  else jar().removeItem(DOC_LANG);
}

/**
 * One time only: drop any rate saved on this device for a demolition / hacking item, so an old copy of a
 * rate card cannot slip a price back into a new line. Rates Simon types after this are kept.
 */
export function purgeOldDemolitionRates(isDemolitionId) {
  if (jar().getItem(DEMOLITION_BLANKED) === "1") return 0;
  const overrides = readJson(OVERRIDES, { items: {} });
  let removed = 0;
  for (const id of Object.keys(overrides.items || {})) {
    if (isDemolitionId(id)) {
      delete overrides.items[id];
      removed += 1;
    }
  }
  if (removed) writeJson(OVERRIDES, overrides);
  jar().setItem(DEMOLITION_BLANKED, "1");
  return removed;
}
