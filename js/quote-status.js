import { todaySGT } from "./format.js";

export const QUOTE_STATUSES = [
  { id: "draft", en: "Draft", zh: "草稿", tone: "draft" },
  { id: "sent", en: "Sent", zh: "已发出", tone: "sent" },
  { id: "accepted", en: "Accepted", zh: "已接受", tone: "accepted" },
  { id: "declined", en: "Declined", zh: "已拒绝", tone: "declined" },
  { id: "invoiced", en: "Invoiced", zh: "已开票", tone: "invoiced" }
];

const STATUS_IDS = new Set(QUOTE_STATUSES.map((row) => row.id));

export function isQuoteStatus(value) {
  return STATUS_IDS.has(value);
}

export function statusMeta(status) {
  return QUOTE_STATUSES.find((row) => row.id === status) || QUOTE_STATUSES[0];
}

export function statusLabel(status, lang = "en") {
  const row = statusMeta(status);
  return lang === "zh" ? row.zh : row.en;
}

function dateFromCreated(quote) {
  if (quote?.jobDate && /^\d{4}-\d{2}-\d{2}$/.test(quote.jobDate)) return quote.jobDate;
  if (quote?.createdAt) {
    const d = new Date(quote.createdAt);
    if (!Number.isNaN(d.getTime())) {
      // Store dates in Singapore time, same as the rest of the app.
      const sgt = new Date(d.getTime() + 8 * 60 * 60 * 1000);
      return sgt.toISOString().slice(0, 10);
    }
  }
  return todaySGT();
}

/** Fill in Draft (and an empty invoice list) on quotes saved before this feature. Returns true if anything changed. */
export function migrateQuoteRecords(quote) {
  if (!quote || typeof quote !== "object") return false;
  let changed = false;
  if (!isQuoteStatus(quote.status)) {
    quote.status = "draft";
    changed = true;
  }
  if (!Array.isArray(quote.statusHistory) || !quote.statusHistory.length) {
    quote.statusHistory = [{ status: quote.status, at: dateFromCreated(quote) }];
    changed = true;
  } else {
    quote.statusHistory = quote.statusHistory
      .filter((row) => row && isQuoteStatus(row.status) && /^\d{4}-\d{2}-\d{2}$/.test(String(row.at || "")))
      .map((row) => ({ status: row.status, at: String(row.at) }));
    if (!quote.statusHistory.length) {
      quote.statusHistory = [{ status: quote.status, at: dateFromCreated(quote) }];
      changed = true;
    }
  }
  if (!Array.isArray(quote.stageInvoices)) {
    quote.stageInvoices = [];
    changed = true;
  }
  return changed;
}

export function setQuoteStatus(quote, status, at = todaySGT()) {
  const next = isQuoteStatus(status) ? status : "draft";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(at) ? at : todaySGT();
  migrateQuoteRecords(quote);
  if (quote.status === next) return false;
  quote.status = next;
  quote.statusHistory.push({ status: next, at: day });
  quote.updatedAt = Date.now();
  return true;
}

export function currentStatusDate(quote) {
  migrateQuoteRecords(quote);
  const last = [...quote.statusHistory].reverse().find((row) => row.status === quote.status);
  return last?.at || dateFromCreated(quote);
}

export function blankStatusFields(at = todaySGT()) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(at) ? at : todaySGT();
  return {
    status: "draft",
    statusHistory: [{ status: "draft", at: day }],
    stageInvoices: []
  };
}
