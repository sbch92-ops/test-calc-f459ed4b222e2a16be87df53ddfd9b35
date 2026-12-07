import { catalogById, isDemolitionItem, normalizeCatalog, workingCatalog } from "./catalog.js";
import { effectiveDocLang, PAYMENT_TERM_TEXT_ZH } from "./doc-i18n.js";
import { editItem, exportLibrary, findByDescription, importLibrary, removeItem, upsertItem } from "./library.js";
import {
  amountLabel,
  blankQuote,
  createLine,
  PAYMENT_TERM_TEXT,
  naturalUnit,
  quoteTotals,
  refreshAutoFields
} from "./calc.js";
import { documentHtml, invoiceHtml } from "./doc.js";
import { esc as escHtml, money, phoneHits, toNum } from "./format.js";
import {
  buildDefaultSettings,
  clearImported,
  dismissTip,
  loadDocLang,
  loadImported,
  loadLibrary,
  loadOverrides,
  loadQuotes,
  loadRatesBackup,
  loadSettings,
  resetRateEdits,
  purgeOldDemolitionRates,
  saveDocLang,
  saveImported,
  saveLibrary,
  saveOverrides,
  saveQuotes,
  saveRatesBackup,
  saveSettings,
  tipDismissed
} from "./store.js";
import { materialPrintHtml, orderPlainText, paintMaterialResults } from "./materials-ui.js";
import {
  addArea,
  addTrim,
  applyJobBind,
  applyProductOverrides,
  applySupplier,
  blankJob,
  convertJobUnits,
  duplicateArea,
  mergeJob,
  qtyText,
  removeArea,
  removeTrim
} from "./materials.js";
import { t } from "./i18n.js";
import {
  loadLang,
  loadMaterialJob,
  loadMaterialOverrides,
  loadMaterialsBackup,
  loadUnits,
  saveLang,
  saveMaterialJob,
  saveMaterialOverrides,
  saveMaterialsBackup,
  saveUnits
} from "./store.js";
import { applyListFilters, view } from "./ui.js";
import { markStageInvoiced, markStagePaid } from "./invoices.js";
import { blankStatusFields, migrateQuoteRecords, setQuoteStatus } from "./quote-status.js";

const state = {
  route: "materials",
  quoteId: null,
  catalog: null,
  fileCatalog: null,
  byId: new Map(),
  settings: null,
  quotes: [],
  pickQuery: "",
  pickCategory: "all",
  wizard: null,
  ratesQuery: "",
  ratesCategory: "all",
  ratesFilter: "all",
  confirmDeleteId: null,
  confirmReset: false,
  phoneHits: [],
  loadError: "",
  tipDismissed: false,
  flash: "",
  focusLineId: null,
  materialsFile: null,
  materialDefaults: null,
  materialJob: null,
  materialProducts: null,
  supplier: null,
  lang: "en",
  units: "metric",
  docLang: null,
  library: [],
  libNote: "",
  confirmDeleteSavedId: null,
  invoiceStage: 0
};

function currentQuote() {
  return state.quotes.find((quote) => quote.id === state.quoteId) || null;
}

function rebuildWorking() {
  state.catalog = workingCatalog(state.fileCatalog, loadImported(), loadOverrides());
  state.byId = catalogById(state.catalog);
}

function persistQuote() {
  const quote = currentQuote();
  if (!quote) return;
  quote.updatedAt = Date.now();
  saveQuotes(state.quotes);
}

function hashFor() {
  if (state.route === "rates") return "#/rates";
  if (state.route === "settings") return "#/settings";
  if (state.route === "materials") return "#/materials";
  if (state.route === "pick" && state.quoteId) return `#/quote/${state.quoteId}/pick`;
  if (state.route === "preview" && state.quoteId) return `#/quote/${state.quoteId}/preview`;
  if (state.route === "invoice" && state.quoteId) return `#/quote/${state.quoteId}/invoice/${state.invoiceStage}`;
  if (state.route === "builder" && state.quoteId) return `#/quote/${state.quoteId}`;
  return "#/quotes";
}

function readHash() {
  const parts = (location.hash || "#/materials").replace(/^#/, "").split("/").filter(Boolean);
  const [head, id, tail] = parts;
  state.wizard = null;
  if (head === "rates") state.route = "rates";
  else if (head === "settings") state.route = "settings";
  else if (head === "materials") state.route = "materials";
  else if (head === "quote" && id && state.quotes.some((quote) => quote.id === id)) {
    state.quoteId = id;
    if (tail === "preview") state.route = "preview";
    else if (tail === "pick") state.route = "pick";
    else if (tail === "invoice") {
      state.route = "invoice";
      const stage = Number(parts[3]);
      state.invoiceStage = Number.isInteger(stage) && stage >= 0 ? stage : 0;
    } else state.route = "builder";
  } else {
    state.route = "materials";
  }
}

function render({ keepScroll = false } = {}) {
  const screen = document.getElementById("screen");
  const top = keepScroll && screen ? screen.scrollTop : 0;
  state.phoneHits = phoneHits(currentQuote(), state.settings);
  document.getElementById("app").innerHTML = view(state);
  applyListFilters(state);
  refreshComputed();
  paintMaterialResults(state);
  const next = document.getElementById("screen");
  if (next && keepScroll) next.scrollTop = top;
  if (state.focusLineId) {
    document.getElementById(`card-${state.focusLineId}`)?.scrollIntoView({ block: "center" });
    state.focusLineId = null;
  }
}

function go(route, quoteId) {
  if (route !== state.route) state.libNote = "";
  if (quoteId !== undefined) state.quoteId = quoteId;
  if (route === "builder" && !state.quoteId) route = "quotes";
  state.route = route;
  if (route !== "pick") state.wizard = null;
  const next = hashFor();
  if (location.hash !== next) location.hash = next;
  else render();
}

function itemOf(line) {
  return line?.catalogId ? state.byId.get(line.catalogId) || null : null;
}

function mutateOverride(itemId, recipe) {
  const overrides = loadOverrides();
  const current = { ...(overrides.items[itemId] || {}) };
  const next = recipe(current);
  if (!next) delete overrides.items[itemId];
  else overrides.items[itemId] = next;
  saveOverrides(overrides);
  rebuildWorking();
}

function baseItem(itemId) {
  const base = normalizeCatalog(loadImported() || state.fileCatalog);
  return base.line_items.find((item) => item.id === itemId) || null;
}

function download(filename, text) {
  const blob = new Blob([text], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function writeBind(bind, value) {
  if (bind === "pickQuery") {
    state.pickQuery = value;
    return;
  }
  if (bind === "ratesQuery") {
    state.ratesQuery = value;
    return;
  }
  if (bind === "wizard.customSize") {
    if (state.wizard) state.wizard.customSize = value;
    return;
  }
  const parts = bind.split(".");
  const quote = currentQuote();
  if (parts[0] === "quote" && quote) {
    quote[parts[1]] = value;
    persistQuote();
    return;
  }
  if (parts[0] === "discount" && quote) {
    quote.discount[parts[1]] = value;
    persistQuote();
    return;
  }
  if (parts[0] === "rebate" && quote) {
    quote.idRebate.percent = value;
    persistQuote();
    return;
  }
  if (parts[0] === "gst" && quote) {
    quote.gst.percent = value;
    persistQuote();
    return;
  }
  if (parts[0] === "pay" && parts[1] === "terms" && quote) {
    quote.payment.termsText = value;
    persistQuote();
    return;
  }
  if (parts[0] === "pay" && parts[1] === "termsZh" && quote) {
    quote.payment.termsTextZh = value;
    persistQuote();
    return;
  }
  if (parts[0] === "lib") {
    state.library = editItem(state.library, parts[1], parts[2], value);
    saveLibrary(state.library);
    return;
  }
  if (parts[0] === "pay" && quote) {
    const row = quote.payment.customLines[Number(parts[1])];
    if (row) row[parts[2]] = value;
    persistQuote();
    return;
  }
  if (parts[0] === "settings") {
    state.settings[parts[1]] = value;
    saveSettings(state.settings);
    return;
  }
  if (parts[0] === "line" && quote) {
    const line = quote.lines.find((entry) => entry.id === parts[1]);
    if (!line) return;
    const field = parts[2];
    const item = itemOf(line);
    if (field === "description") {
      line.description = value;
      line.descriptionTouched = true;
      if (!item) fillFromLibrary(line);
    } else if (field === "descriptionZh") {
      line.descriptionZh = value;
    } else if (field === "rate") {
      line.rate = value;
      line.rateTouched = true;
    } else if (field === "quantity" || field === "room" || field === "wallHeightMm" || field === "customSize") {
      line[field] = value;
      if (field === "wallHeightMm" || field === "customSize") refreshAutoFields(line, item);
    } else if (field === "unit") {
      const natural = naturalUnit(item);
      line.unit = value;
      if (natural && value !== natural) {
        line.unitMismatch = true;
        line.rateTouched = true;
        line.rate = "";
      } else {
        line.unitMismatch = false;
        line.rateTouched = false;
        refreshAutoFields(line, item);
      }
    } else if (field === "tileSize" || field === "surface" || field === "wallType" || field === "section") {
      line[field] = value;
      if (field !== "section") refreshAutoFields(line, item);
    }
    persistQuote();
    return;
  }
  if (parts[0] === "itemRate") stageItemRate(parts[1], value);
  if (parts[0] === "sizeRate") stageSizeRate(parts[1], parts[2], value);
  if (parts[0] === "wallRate") stageWallRate(parts[1], parts[2], value);
  if (parts[0] === "wallLimit") stageWallLimit(parts[1], value);
  if (!state.materialJob) return;
  if (parts[0] === "job" || parts[0] === "set" || parts[0] === "area" || parts[0] === "extra" || parts[0] === "trim") {
    state.materialJob = applyJobBind(state.materialJob, bind, value);
    saveMaterialJob(state.materialJob);
    return;
  }
  if (parts[0] === "supplier") {
    const overrides = loadMaterialOverrides();
    overrides.supplier = { ...(overrides.supplier || {}), [parts[1]]: value };
    saveMaterialOverrides(overrides);
    refreshMaterialProducts();
    return;
  }
  if (parts[0] === "matprice") {
    const overrides = loadMaterialOverrides();
    const price = value === "" || value == null ? null : Number(value);
    if (price != null && !Number.isFinite(price)) return;
    overrides.products[parts[1]] = { ...(overrides.products[parts[1]] || {}), price };
    saveMaterialOverrides(overrides);
    refreshMaterialProducts();
  }
}

function stageItemRate(itemId, raw) {
  const rate = toNum(raw);
  if (rate == null || rate < 0) return;
  const base = baseItem(itemId);
  const unit = base ? naturalUnit(base) : null;
  mutateOverride(itemId, (current) => ({
    ...current,
    rate: String(rate),
    resolved: true,
    unit: unit || current.unit
  }));
  patchBadge(itemId);
}

function stageSizeRate(itemId, sizeId, raw) {
  const rate = toNum(raw);
  if (rate == null || rate < 0) return;
  mutateOverride(itemId, (current) => {
    const sizes = { ...(current.sizes || {}) };
    sizes[sizeId] = { rate: String(rate) };
    return { ...current, sizes };
  });
  patchBadge(itemId);
}

function stageWallRate(itemId, wallId, raw) {
  const rate = toNum(raw);
  if (rate == null || rate < 0) return;
  mutateOverride(itemId, (current) => {
    const wall_types = { ...(current.wall_types || {}) };
    wall_types[wallId] = { rate: String(rate) };
    return { ...current, wall_types };
  });
  patchBadge(itemId);
}

function stageWallLimit(itemId, raw) {
  const limit = toNum(raw);
  if (limit == null || limit <= 0) return;
  mutateOverride(itemId, (current) => ({ ...current, wall_max_height_mm: String(limit) }));
}

function restoreRateInput(bind) {
  const parts = bind.split(".");
  const input = document.querySelector(`[data-bind="${CSS.escape(bind)}"]`);
  if (!input) return;
  if (parts[0] === "itemRate") {
    const item = state.byId.get(parts[1]);
    input.value = item?.rate == null ? "" : String(item.rate);
  } else if (parts[0] === "sizeRate") {
    const item = state.byId.get(parts[1]);
    const size = item?.sizes?.find((entry) => entry.id === parts[2]);
    input.value = size?.rate == null ? "" : String(size.rate);
  } else if (parts[0] === "wallRate") {
    const item = state.byId.get(parts[1]);
    const wall = item?.wall_types?.find((entry) => entry.id === parts[2]);
    input.value = wall?.rate == null ? "" : String(wall.rate);
  } else if (parts[0] === "wallLimit") {
    const item = state.byId.get(parts[1]);
    input.value = item?.wall_max_height_mm == null ? "" : String(item.wall_max_height_mm);
  }
}

function finalizeRateBind(bind, value) {
  const parts = bind.split(".");
  const empty = value.trim() === "" || toNum(value) == null || toNum(value) < 0;
  if (!empty) return;
  if (parts[0] === "itemRate") {
    mutateOverride(parts[1], (current) => {
      const next = { ...current };
      delete next.rate;
      delete next.resolved;
      delete next.unit;
      return Object.keys(next).length ? next : null;
    });
  } else if (parts[0] === "sizeRate") {
    mutateOverride(parts[1], (current) => {
      const sizes = { ...(current.sizes || {}) };
      delete sizes[parts[2]];
      const next = { ...current, sizes };
      if (!Object.keys(sizes).length) delete next.sizes;
      return next.sizes || next.wall_types || next.rate != null || next.wall_max_height_mm ? next : null;
    });
  } else if (parts[0] === "wallRate") {
    mutateOverride(parts[1], (current) => {
      const wall_types = { ...(current.wall_types || {}) };
      delete wall_types[parts[2]];
      const next = { ...current, wall_types };
      if (!Object.keys(wall_types).length) delete next.wall_types;
      return next.wall_types || next.sizes || next.rate != null || next.wall_max_height_mm ? next : null;
    });
  }
  restoreRateInput(bind);
  patchBadge(parts[1]);
}

function patchBadge(itemId) {
  const item = state.byId.get(itemId);
  const slot = document.querySelector(`[data-badge="${CSS.escape(itemId)}"]`);
  if (!slot || !item) return;
  const attention = item.rate == null && !item.sizes && !item.wall_types
    ? "No rate yet"
    : "";
  slot.textContent = attention;
}

function refreshComputed() {
  state.phoneHits = phoneHits(currentQuote(), state.settings);
  const warning = document.getElementById("phone-warning");
  if (warning) {
    if (!state.phoneHits.length) warning.hidden = true;
    else {
      warning.hidden = false;
      warning.innerHTML = `<strong>Take the phone number out.</strong> Found in ${state.phoneHits.join(", ")}. Quotes from this app do not print a phone number.`;
    }
  }
  const quote = currentQuote();
  if (!quote || !state.byId) return;
  const totals = quoteTotals(quote, state.byId);
  const set = (id, text) => {
    const node = document.getElementById(id);
    if (node) node.textContent = text;
  };
  set("live-total", money(totals.total));
  set("live-warn", totals.unpricedCount ? `${totals.unpricedCount} not in the total` : "No Tax");
  set("sum-subtotal", money(totals.subtotal));
  set("sum-discount", totals.discount ? `Discount ${money(totals.discount)}` : "No discount");
  set("sum-rebate", totals.rebate ? `Rebate ${money(totals.rebate)}` : "The designer rebate stays off until you switch it on.");
  set("sum-final", money(totals.total));
  set("gst-note", totals.gstNote || (totals.noTax ? "No Tax. GST is off on every new quote." : `GST ${money(totals.gst)}`));
  const banner = document.getElementById("unpriced-banner");
  if (banner) {
    banner.hidden = totals.unpricedCount === 0;
    if (totals.unpricedCount) {
      const noun = totals.unpricedCount === 1 ? "line has" : "lines have";
      banner.innerHTML = `<strong>${totals.unpricedCount} ${noun} no rate yet.</strong> They are not in the total. Set a rate before you send this quote.`;
    }
  }
  totals.lines.forEach((row) => {
    set(`amt-${row.line.id}`, amountLabel(row));
    const msg = document.getElementById(`msg-${row.line.id}`);
    if (msg && row.line.pricing !== "inclusive") {
      const text = row.message || row.hint || "";
      msg.hidden = !text;
      msg.textContent = text;
      msg.className = row.message ? "msg bad" : "msg hint";
    }
    const card = document.getElementById(`card-${row.line.id}`);
    if (card) card.classList.toggle("warn", row.kind === "unpriced");
    const desc = document.getElementById(`desc-${row.line.id}`);
    if (desc && document.activeElement !== desc) desc.value = row.line.description || "";
    const rate = document.getElementById(`rate-${row.line.id}`);
    if (rate && document.activeElement !== rate) {
      const show = row.kind === "unpriced" && row.line.wallType && row.message?.includes("custom rate") ? "" : (row.line.rate ?? "");
      rate.value = show;
    }
  });
  totals.payment.rows.forEach((row, index) => set(`pay-amt-${index}`, money(row.amount)));
  const preview = document.getElementById("pay-preview");
  if (preview && totals.payment.stages) {
    preview.innerHTML = totals.payment.stages.rows.map((row) => `<li>${escHtml(row.text)}${row.amount == null ? "" : ` – <strong>${money(row.amount)}</strong>`}</li>`).join("");
  }
  const sum = document.getElementById("pay-sum");
  if (sum) sum.textContent = totals.payment.sumWarning || (totals.payment.stages ? "The stages add up to the total." : "These should add up to 100%.");
}

/** Type-ahead: when the description matches a saved item exactly and the rate is still blank, bring in its details. */
function fillFromLibrary(line) {
  if (String(line.rate ?? "").trim() !== "") return;
  const saved = findByDescription(state.library, line.description);
  if (!saved) return;
  line.unit = saved.unit;
  line.rate = saved.rate;
  line.rateTouched = true;
  line.unitMismatch = false;
  if (saved.room && !String(line.room || "").trim()) line.room = saved.room;
  if (saved.descriptionZh && !String(line.descriptionZh || "").trim()) line.descriptionZh = saved.descriptionZh;
  if (saved.section) line.section = saved.section;
  state.libFillLineId = line.id;
}

function lineFromSaved(saved) {
  return createLine(null, {
    description: saved.description,
    unit: saved.unit,
    rate: saved.rate === "" ? "" : saved.rate,
    room: saved.room,
    section: saved.section || "F"
  });
}

function addLine(line) {
  const quote = currentQuote();
  if (!quote) return;
  quote.lines.push(line);
  persistQuote();
  state.focusLineId = line.id;
  state.wizard = null;
  go("builder");
}

function refreshMaterialProducts() {
  if (!state.materialsFile) return;
  const overrides = loadMaterialOverrides();
  state.materialProducts = applyProductOverrides(state.materialsFile.products, overrides.products);
  state.supplier = applySupplier(state.materialsFile.supplier, overrides.supplier);
}

function persistMaterial() {
  saveMaterialJob(state.materialJob);
}

function fillPrint() {
  const root = document.getElementById("print-root");
  if (!root) return;
  if (state.route === "materials" && state.materialJob) {
    document.title = "Material order - Momo Interior";
    root.innerHTML = materialPrintHtml(state);
    return;
  }
  const quote = currentQuote();
  if (!quote) return;
  const hits = phoneHits(quote, state.settings);
  if (hits.length) {
    root.innerHTML = `<article class="doc"><p>This quote was not printed because a phone number was found in ${hits.join(", ")}. Take it out and try again.</p></article>`;
    return;
  }
  const lang = effectiveDocLang(state);
  if (state.route === "invoice") {
    document.title = `Invoice ${quote.quoteNumber}-${Number(state.invoiceStage) + 1} - Momo Interior`;
    root.innerHTML = invoiceHtml(quote, state.byId, state.settings, lang, Number(state.invoiceStage));
    return;
  }
  document.title = `Quotation ${quote.quoteNumber} - Momo Interior`;
  root.innerHTML = documentHtml(quote, state.byId, state.settings, lang);
}

async function readJsonFile(file) {
  const text = await file.text();
  return JSON.parse(text);
}

async function handleFile(input) {
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  try {
    if (input.id === "logo-file") {
      state.settings.logoDataUrl = await resizeLogo(file);
      saveSettings(state.settings);
      state.flash = "Logo saved on this phone.";
      render({ keepScroll: true });
      return;
    }
    const data = await readJsonFile(file);
    if (input.id === "import-library-file") {
      const result = importLibrary(state.library, data);
      state.library = result.list;
      saveLibrary(state.library);
      state.libNote = state.lang === "zh"
        ? `已导入：新增 ${result.added} 项，更新 ${result.updated} 项。`
        : `Imported: ${result.added} added, ${result.updated} updated.`;
      render({ keepScroll: true });
      return;
    }
    if (input.id === "import-rates-file") {
      if (!data || !Array.isArray(data.line_items)) throw new Error("That file does not look like a rate card.");
      saveImported(data);
      saveOverrides({ items: {} });
      rebuildWorking();
      state.flash = "Rates imported on this phone.";
      render();
      return;
    }
    if (input.id === "import-materials-file") {
      const overrides = loadMaterialOverrides();
      if (data.products && typeof data.products === "object") overrides.products = { ...overrides.products, ...data.products };
      if (data.supplier && typeof data.supplier === "object") overrides.supplier = { ...(overrides.supplier || {}), ...data.supplier };
      saveMaterialOverrides(overrides);
      refreshMaterialProducts();
      state.flash = "Prices imported on this phone.";
      render({ keepScroll: true });
      return;
    }
    if (input.id === "import-quotes-file") {
      const incoming = Array.isArray(data) ? data : data.quotes;
      if (!Array.isArray(incoming)) throw new Error("That file does not look like a quotes backup.");
      let added = 0;
      for (const quote of incoming) {
        if (!quote || !quote.id || state.quotes.some((row) => row.id === quote.id)) continue;
        migrateQuoteRecords(quote);
        state.quotes.unshift(quote);
        added += 1;
      }
      saveQuotes(state.quotes);
      state.flash = added ? `Added ${added} quote${added === 1 ? "" : "s"}.` : "Those quotes are already on this phone.";
      render();
    }
  } catch (error) {
    state.flash = error?.message || "Could not read that file.";
    render();
  }
}

function resizeLogo(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Choose a PNG or JPG logo."));
      return;
    }
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, 800 / image.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Couldn't read that image. Try a PNG or JPG."));
    };
    image.src = url;
  });
}

function onField(event) {
  const el = event.target;
  if (!(el instanceof HTMLElement)) return;
  if (el.id === "import-rates-file" || el.id === "import-quotes-file" || el.id === "import-materials-file" || el.id === "import-library-file" || el.id === "logo-file") {
    if (event.type === "change") handleFile(el);
    return;
  }
  if (!el.dataset.bind) return;
  const value = el.type === "checkbox" ? el.checked : el.value;
  writeBind(el.dataset.bind, value);
  if (state.libFillLineId) {
    const quote = currentQuote();
    const line = quote?.lines.find((entry) => entry.id === state.libFillLineId);
    state.libFillLineId = null;
    if (line) {
      const set = (selector, v) => {
        const node = document.querySelector(selector);
        if (node) node.value = v;
      };
      set(`#rate-${CSS.escape(line.id)}`, line.rate ?? "");
      set(`[data-bind="line.${CSS.escape(line.id)}.unit"]`, line.unit);
      set(`[data-bind="line.${CSS.escape(line.id)}.room"]`, line.room || "");
      set(`[data-bind="line.${CSS.escape(line.id)}.descriptionZh"]`, line.descriptionZh || "");
      set(`[data-bind="line.${CSS.escape(line.id)}.section"]`, line.section || "F");
      persistQuote();
    }
  }
  if (/^lib\./.test(el.dataset.bind)) {
    if (el.tagName === "SELECT") render({ keepScroll: true });
    return;
  }
  if (/^(job|set|area|extra|trim|supplier|matprice)\./.test(el.dataset.bind)) {
    if (event.type === "change" || el.type === "checkbox" || el.tagName === "SELECT") render({ keepScroll: true });
    else paintMaterialResults(state);
    return;
  }
  if (el.dataset.bind === "pickQuery" || el.dataset.bind === "ratesQuery") {
    applyListFilters(state);
    return;
  }
  if (el.tagName === "SELECT") render({ keepScroll: true });
  else if (event.type === "change" && /^(itemRate|sizeRate|wallRate|wallLimit)\./.test(el.dataset.bind)) {
    finalizeRateBind(el.dataset.bind, el.value);
  } else refreshComputed();
}

function onClick(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  const quote = currentQuote();
  if (action === "nav") {
    go(button.dataset.route);
    return;
  }
  if (action === "new-quote") {
    const created = blankQuote(state.settings);
    state.settings.nextSerial = (state.settings.nextSerial || 1) + 1;
    saveSettings(state.settings);
    state.quotes.unshift(created);
    saveQuotes(state.quotes);
    state.quoteId = created.id;
    go("builder", created.id);
    return;
  }
  if (action === "open-quote") {
    go("builder", button.dataset.id);
    return;
  }
  if (action === "duplicate-quote") {
    const source = state.quotes.find((entry) => entry.id === button.dataset.id);
    if (!source) return;
    const copy = structuredClone(source);
    copy.id = crypto.randomUUID();
    copy.quoteNumber = `${state.settings.quotePrefix}${String(state.settings.nextSerial || 1).padStart(3, "0")}`;
    state.settings.nextSerial = (state.settings.nextSerial || 1) + 1;
    saveSettings(state.settings);
    copy.createdAt = Date.now();
    copy.updatedAt = Date.now();
    Object.assign(copy, blankStatusFields());
    copy.lines.forEach((line) => {
      line.id = crypto.randomUUID();
    });
    state.quotes.unshift(copy);
    saveQuotes(state.quotes);
    go("builder", copy.id);
    return;
  }
  if (action === "delete-quote") {
    state.confirmDeleteId = button.dataset.id;
    render({ keepScroll: true });
    return;
  }
  if (action === "cancel-delete") {
    state.confirmDeleteId = null;
    render({ keepScroll: true });
    return;
  }
  if (action === "confirm-delete") {
    state.quotes = state.quotes.filter((entry) => entry.id !== button.dataset.id);
    saveQuotes(state.quotes);
    if (state.quoteId === button.dataset.id) state.quoteId = null;
    state.confirmDeleteId = null;
    go("quotes");
    return;
  }
  if (action === "open-pick") {
    state.wizard = null;
    go("pick");
    return;
  }
  if (action === "open-preview") {
    go("preview");
    return;
  }
  if (action === "set-status" && quote) {
    setQuoteStatus(quote, button.dataset.status);
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "open-invoice" && quote) {
    const stage = Number(button.dataset.stage);
    state.invoiceStage = Number.isInteger(stage) && stage >= 0 ? stage : 0;
    go("invoice");
    return;
  }
  if (action === "mark-stage-invoiced" && quote) {
    markStageInvoiced(quote, Number(button.dataset.stage));
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "mark-stage-paid" && quote) {
    markStagePaid(quote, Number(button.dataset.stage));
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "save-item" && quote) {
    const line = quote.lines.find((entry) => entry.id === button.dataset.line);
    if (!line) return;
    const result = upsertItem(state.library, {
      description: line.description,
      descriptionZh: line.descriptionZh,
      unit: line.unit,
      rate: line.rate,
      room: line.room,
      section: line.section
    });
    if (!result.item) {
      state.libNote = state.lang === "zh" ? "请先填写项目描述再保存。" : "Type a description first, then save.";
    } else {
      state.library = result.list;
      saveLibrary(state.library);
      state.libNote = state.lang === "zh"
        ? (result.updated ? `已更新我的项目：${result.item.description}` : `已保存到我的项目：${result.item.description}`)
        : (result.updated ? `Updated in my items: ${result.item.description}` : `Saved to my items: ${result.item.description}`);
    }
    render({ keepScroll: true });
    return;
  }
  if (action === "add-saved" && quote) {
    const saved = state.library.find((entry) => entry.id === button.dataset.id);
    if (!saved) return;
    const line = lineFromSaved(saved);
    line.descriptionZh = saved.descriptionZh || "";
    addLine(line);
    return;
  }
  if (action === "delete-saved") {
    state.confirmDeleteSavedId = button.dataset.id;
    render({ keepScroll: true });
    return;
  }
  if (action === "cancel-delete-saved") {
    state.confirmDeleteSavedId = null;
    render({ keepScroll: true });
    return;
  }
  if (action === "confirm-delete-saved") {
    state.library = removeItem(state.library, button.dataset.id);
    saveLibrary(state.library);
    state.confirmDeleteSavedId = null;
    render({ keepScroll: true });
    return;
  }
  if (action === "export-library") {
    download("momo-my-items.json", exportLibrary(state.library));
    return;
  }
  if (action === "import-library") {
    document.getElementById("import-library-file")?.click();
    return;
  }
  if (action === "set-doc-lang") {
    const value = button.dataset.lang;
    state.docLang = value === "en" || value === "zh" ? value : null;
    saveDocLang(state.docLang);
    render({ keepScroll: true });
    return;
  }
  if (action === "add-custom") {
    addLine(createLine(null, { description: "", section: "F", unit: "lot" }));
    return;
  }
  if (action === "pick-cat") {
    state.pickCategory = button.dataset.cat;
    render({ keepScroll: true });
    return;
  }
  if (action === "pick-item") {
    const item = state.byId.get(button.dataset.id);
    if (!item) return;
    if (item.sizes) {
      state.wizard = { itemId: item.id, step: "size", tileSize: "", customSize: "" };
      render();
      return;
    }
    if (item.wall_types) {
      state.wizard = { itemId: item.id, step: "wall" };
      render();
      return;
    }
    addLine(createLine(item));
    return;
  }
  if (action === "pick-size") {
    if (button.dataset.size === "custom") {
      state.wizard.tileSize = "custom";
      state.wizard.step = "custom-size";
      render();
      return;
    }
    state.wizard.tileSize = button.dataset.size;
    state.wizard.step = "surface";
    render();
    return;
  }
  if (action === "wizard-next") {
    state.wizard.step = "surface";
    render();
    return;
  }
  if (action === "wizard-back") {
    if (state.wizard?.step === "surface" && state.byId.get(state.wizard.itemId)?.sizes) {
      state.wizard.step = "size";
    } else state.wizard = null;
    render();
    return;
  }
  if (action === "pick-surface") {
    const item = state.byId.get(state.wizard.itemId);
    addLine(createLine(item, {
      tileSize: state.wizard.tileSize,
      customSize: state.wizard.customSize || "",
      surface: button.dataset.surface
    }));
    return;
  }
  if (action === "pick-wall") {
    const item = state.byId.get(state.wizard.itemId);
    addLine(createLine(item, { wallType: button.dataset.wall }));
    return;
  }
  if (action === "pricing" && quote) {
    const line = quote.lines.find((entry) => entry.id === button.dataset.line);
    if (!line) return;
    line.pricing = button.dataset.mode;
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "apply-choice" && quote) {
    const line = quote.lines.find((entry) => entry.id === button.dataset.line);
    if (!line) return;
    line.rate = button.dataset.rate;
    line.rateTouched = true;
    if (button.dataset.unit) {
      const natural = naturalUnit(itemOf(line));
      line.unit = button.dataset.unit;
      line.unitMismatch = natural && natural !== line.unit;
    }
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "use-card" && quote) {
    const line = quote.lines.find((entry) => entry.id === button.dataset.line);
    if (!line) return;
    const item = itemOf(line);
    line.rateTouched = false;
    line.unitMismatch = false;
    if (item) line.unit = naturalUnit(item) || line.unit;
    refreshAutoFields(line, item);
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "move-line" && quote) {
    const index = quote.lines.findIndex((entry) => entry.id === button.dataset.line);
    const next = index + Number(button.dataset.dir);
    if (index < 0 || next < 0 || next >= quote.lines.length) return;
    const [row] = quote.lines.splice(index, 1);
    quote.lines.splice(next, 0, row);
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "remove-line" && quote) {
    quote.lines = quote.lines.filter((entry) => entry.id !== button.dataset.line);
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "same-address" && quote) {
    quote.projectAddress = quote.clientAddress;
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "toggle-rebate" && quote) {
    quote.idRebate.enabled = !quote.idRebate.enabled;
    if (quote.idRebate.enabled && !quote.idRebate.percent) quote.idRebate.percent = "3.4";
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "toggle-gst" && quote) {
    quote.gst.enabled = !quote.gst.enabled;
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "set-payment" && quote) {
    quote.payment.preset = button.dataset.preset;
    const filled = PAYMENT_TERM_TEXT[quote.payment.preset];
    if (filled) {
      quote.payment.termsText = filled; // a preset fills the editable text; Custom keeps what is there
      quote.payment.termsTextZh = PAYMENT_TERM_TEXT_ZH[quote.payment.preset] || "";
    } else {
      if (quote.payment.termsText == null) quote.payment.termsText = "";
      if (quote.payment.termsTextZh == null) quote.payment.termsTextZh = "";
    }
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "add-pay-row" && quote) {
    quote.payment.customLines.push({ percent: "", trigger: "" });
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "remove-pay-row" && quote) {
    quote.payment.customLines.splice(Number(button.dataset.index), 1);
    persistQuote();
    render({ keepScroll: true });
    return;
  }
  if (action === "dismiss-tip") {
    state.tipDismissed = true;
    dismissTip();
    render({ keepScroll: true });
    return;
  }
  if (action === "save-pdf") {
    const hits = phoneHits(currentQuote(), state.settings);
    state.phoneHits = hits;
    if (hits.length) {
      render({ keepScroll: true });
      document.getElementById("phone-warning")?.scrollIntoView({ block: "center" });
      return;
    }
    fillPrint();
    window.print();
    return;
  }
  if (action === "resolve-item") {
    const unit = button.dataset.unit;
    mutateOverride(button.dataset.id, (current) => ({
      ...current,
      rate: button.dataset.rate,
      resolved: true,
      unit
    }));
    render({ keepScroll: true });
    return;
  }
  if (action === "clear-item") {
    mutateOverride(button.dataset.id, () => null);
    render({ keepScroll: true });
    return;
  }
  if (action === "rates-cat") {
    state.ratesCategory = button.dataset.cat;
    render({ keepScroll: true });
    return;
  }
  if (action === "rates-filter") {
    state.ratesFilter = button.dataset.filter;
    render({ keepScroll: true });
    return;
  }
  if (action === "export-rates") {
    download("momo-interior-rates.json", JSON.stringify(state.catalog, null, 2));
    return;
  }
  if (action === "import-rates") {
    document.getElementById("import-rates-file")?.click();
    return;
  }
  if (action === "reset-rates") {
    state.confirmReset = true;
    render({ keepScroll: true });
    return;
  }
  if (action === "cancel-reset") {
    state.confirmReset = false;
    render({ keepScroll: true });
    return;
  }
  if (action === "confirm-reset") {
    resetRateEdits();
    clearImported();
    rebuildWorking();
    state.confirmReset = false;
    state.flash = "Rates on this phone match the file again.";
    render();
    return;
  }
  if (action === "export-quotes") {
    download("momo-quotes-backup.json", JSON.stringify(state.quotes, null, 2));
    return;
  }
  if (action === "import-quotes") {
    document.getElementById("import-quotes-file")?.click();
    return;
  }
  if (action === "mat-jump") {
    document.getElementById(button.dataset.target)?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (action === "add-area" && state.materialJob) {
    state.materialJob = addArea(state.materialJob, state.materialDefaults, button.dataset.preset || "custom");
    const added = state.materialJob.areas.at(-1);
    const label = t(state.lang, `preset.${added.preset}`);
    if (!added.name) added.name = label;
    persistMaterial();
    render({ keepScroll: true });
    return;
  }
  if (action === "dup-area" && state.materialJob) {
    state.materialJob = duplicateArea(state.materialJob, button.dataset.id);
    persistMaterial();
    render({ keepScroll: true });
    return;
  }
  if (action === "remove-area" && state.materialJob) {
    state.materialJob = removeArea(state.materialJob, button.dataset.id);
    persistMaterial();
    render({ keepScroll: true });
    return;
  }
  if (action === "add-trim" && state.materialJob) {
    state.materialJob = addTrim(state.materialJob, button.dataset.id, button.dataset.material);
    persistMaterial();
    render({ keepScroll: true });
    return;
  }
  if (action === "remove-trim" && state.materialJob) {
    state.materialJob = removeTrim(state.materialJob, button.dataset.id, button.dataset.trim);
    persistMaterial();
    render({ keepScroll: true });
    return;
  }
  if (action === "use-perimeter" && state.materialJob) {
    const area = state.materialJob.areas.find((item) => item.id === button.dataset.id);
    if (area) {
      const length = toNum(area.floorL);
      const width = toNum(area.floorW);
      if (length && width) area.wallPerimeter = qtyText(2 * (length + width));
      persistMaterial();
      render({ keepScroll: true });
    }
    return;
  }
  if (action === "set-upturn" && state.materialJob) {
    const area = state.materialJob.areas.find((item) => item.id === button.dataset.id);
    if (area) {
      area.upturn = button.dataset.mm;
      persistMaterial();
      render({ keepScroll: true });
    }
    return;
  }
  if (action === "set-lang") {
    state.lang = button.dataset.lang === "zh" ? "zh" : "en";
    saveLang(state.lang);
    if (state.materialJob) {
      for (const area of state.materialJob.areas) {
        const en = t("en", `preset.${area.preset}`);
        const zh = t("zh", `preset.${area.preset}`);
        if (!area.name || area.name === en || area.name === zh) area.name = t(state.lang, `preset.${area.preset}`);
      }
      persistMaterial();
    }
    render({ keepScroll: true });
    return;
  }
  if (action === "set-units" && state.materialJob) {
    const next = button.dataset.units === "imperial" ? "imperial" : "metric";
    if (next !== state.units) {
      state.materialJob = convertJobUnits(state.materialJob, state.units, next);
      state.units = next;
      saveUnits(next);
      persistMaterial();
    }
    render({ keepScroll: true });
    return;
  }
  if (action === "copy-order") {
    const text = orderPlainText(state);
    navigator.clipboard?.writeText(text).then(() => {
      state.flash = state.lang === "zh" ? "已复制" : "Copied";
      render({ keepScroll: true });
    }).catch(() => {});
    return;
  }
  if (action === "print-order") {
    fillPrint();
    window.print();
    return;
  }
  if (action === "reset-material-job" && state.materialDefaults) {
    state.materialJob = blankJob(state.materialDefaults);
    state.materialJob.units = state.units;
    persistMaterial();
    render();
    return;
  }
  if (action === "reset-coverage" && state.materialDefaults) {
    state.materialJob.settings = blankJob(state.materialDefaults).settings;
    persistMaterial();
    render({ keepScroll: true });
    return;
  }
  if (action === "export-materials") {
    download("materials-prices.json", JSON.stringify({ products: loadMaterialOverrides().products, supplier: state.supplier }, null, 2));
    return;
  }
  if (action === "import-materials") {
    document.getElementById("import-materials-file")?.click();
    return;
  }
  if (action === "reset-material-prices") {
    saveMaterialOverrides({ products: {} });
    refreshMaterialProducts();
    render({ keepScroll: true });
    return;
  }
  if (action === "upload-logo") {
    document.getElementById("logo-file")?.click();
    return;
  }
  if (action === "clear-logo") {
    state.settings.logoDataUrl = "";
    saveSettings(state.settings);
    render({ keepScroll: true });
  }
}

async function boot() {
  state.tipDismissed = tipDismissed();
  try {
    const response = await fetch("./rates.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(String(response.status));
    state.fileCatalog = await response.json();
    saveRatesBackup(state.fileCatalog);
  } catch {
    state.fileCatalog = loadRatesBackup();
    if (!state.fileCatalog) {
      state.loadError = "The rate card did not load. Keep rates.json in the same folder as this page, then refresh.";
      render();
      return;
    }
  }
  const demolitionIds = new Set((state.fileCatalog.line_items || []).filter((item) => isDemolitionItem(item)).map((item) => item.id));
  purgeOldDemolitionRates((id) => demolitionIds.has(id));
  state.library = loadLibrary();
  state.docLang = loadDocLang();
  rebuildWorking();
  state.lang = loadLang();
  state.units = loadUnits();
  try {
    const materials = await fetch("./materials.json", { cache: "no-cache" });
    if (!materials.ok) throw new Error(String(materials.status));
    state.materialsFile = await materials.json();
    saveMaterialsBackup(state.materialsFile);
  } catch {
    state.materialsFile = loadMaterialsBackup();
  }
  if (state.materialsFile) {
    state.materialDefaults = state.materialsFile.defaults;
    state.materialJob = mergeJob(loadMaterialJob(), state.materialDefaults);
    if ((state.materialJob.units || "metric") !== state.units) {
      state.materialJob = convertJobUnits(state.materialJob, state.materialJob.units || "metric", state.units);
    }
    persistMaterial();
    refreshMaterialProducts();
  }
  state.settings = loadSettings() || buildDefaultSettings(state.fileCatalog);
  saveSettings(state.settings);
  state.quotes = loadQuotes();
  if (!location.hash) history.replaceState(null, "", "#/materials");
  readHash();
  render();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

document.addEventListener("input", onField);
document.addEventListener("change", onField);
document.addEventListener("click", onClick);
window.addEventListener("hashchange", () => {
  readHash();
  render();
});
window.addEventListener("beforeprint", fillPrint);

boot();
