import { PAYMENT_TERM_TEXT, paymentPlan, quoteTotals, STAGED_PRESETS, termStages } from "./calc.js";
import { PAYMENT_TERM_TEXT_ZH } from "./doc-i18n.js";
import { addDaysISO, round2, todaySGT } from "./format.js";
import { migrateQuoteRecords } from "./quote-status.js";

export function invoiceNumber(quoteNumber, stageIndex) {
  const base = String(quoteNumber || "").trim() || "INV";
  return `${base}-${stageIndex + 1}`;
}

export function invoiceStages(quote, total, lang = "en") {
  const payable = round2(Number(total) || 0);
  const preset = quote?.payment?.preset || "invoice_14";
  const zh = lang === "zh";
  if (preset === "invoice_14") {
    return [{
      index: 0,
      percent: 100,
      text: zh ? "款项须在发票日期起 14 天内付清。" : "Payment due within 14 days of the invoice date.",
      amount: payable
    }];
  }
  if (STAGED_PRESETS.includes(preset) || preset === "custom_text") {
    const enText = quote.payment?.termsText ?? (PAYMENT_TERM_TEXT[preset] || "");
    const fallbackZh = PAYMENT_TERM_TEXT_ZH[preset] || enText;
    const zhText = String(quote.payment?.termsTextZh ?? "").trim() || fallbackZh;
    const text = zh ? zhText : enText;
    const staged = termStages(text, payable);
    const rows = staged.rows.filter((row) => row.percent != null);
    if (rows.length) {
      return rows.map((row, index) => ({
        index,
        percent: row.percent,
        text: row.text,
        amount: row.amount
      }));
    }
    const label = String(text || "").split(/\n/)[0].trim() || (zh ? "发票" : "Invoice");
    return [{ index: 0, percent: 100, text: label, amount: payable }];
  }
  const plan = paymentPlan(quote, payable);
  if (plan.rows?.length) {
    return plan.rows.map((row, index) => ({
      index,
      percent: row.percent,
      text: `${row.percent}% ${row.trigger || ""}`.trim(),
      amount: row.amount
    }));
  }
  return [{
    index: 0,
    percent: 100,
    text: zh ? "款项须在发票日期起 14 天内付清。" : "Payment due within 14 days of the invoice date.",
    amount: payable
  }];
}

export function invoiceBreakdown(stages, stageIndex) {
  const stage = stages?.[stageIndex];
  if (!stage) return null;
  const contractSum = round2(stages.reduce((sum, row) => sum + (Number(row.amount) || 0), 0));
  const previously = round2(stages.filter((row) => row.index < stageIndex).reduce((sum, row) => sum + (Number(row.amount) || 0), 0));
  const thisAmount = round2(stage.amount);
  return {
    contractSum,
    previously,
    thisAmount,
    remaining: round2(contractSum - previously - thisAmount),
    stage,
    stageCount: stages.length,
    stageNo: stageIndex + 1
  };
}

export function stageRecord(quote, stageIndex) {
  migrateQuoteRecords(quote);
  return (quote.stageInvoices || []).find((row) => row.index === stageIndex) || { index: stageIndex, invoicedAt: null, paidAt: null };
}

function upsertStageRecord(quote, stageIndex) {
  migrateQuoteRecords(quote);
  let rec = quote.stageInvoices.find((row) => row.index === stageIndex);
  if (!rec) {
    rec = { index: stageIndex, invoicedAt: null, paidAt: null };
    quote.stageInvoices.push(rec);
  }
  return rec;
}

export function markStageInvoiced(quote, stageIndex, at = todaySGT()) {
  const rec = upsertStageRecord(quote, stageIndex);
  rec.invoicedAt = /^\d{4}-\d{2}-\d{2}$/.test(at) ? at : todaySGT();
  quote.updatedAt = Date.now();
  return rec;
}

export function markStagePaid(quote, stageIndex, at = todaySGT()) {
  const rec = upsertStageRecord(quote, stageIndex);
  if (!rec.invoicedAt) rec.invoicedAt = /^\d{4}-\d{2}-\d{2}$/.test(at) ? at : todaySGT();
  rec.paidAt = /^\d{4}-\d{2}-\d{2}$/.test(at) ? at : todaySGT();
  quote.updatedAt = Date.now();
  return rec;
}

export function invoiceDateFor(quote, stageIndex, fallback = todaySGT()) {
  const rec = stageRecord(quote, stageIndex);
  return rec.invoicedAt || fallback;
}

export function invoiceDueDate(invoiceDate) {
  return addDaysISO(invoiceDate, 14);
}

export function buildInvoiceModel(quote, byId, lang = "en", stageIndex = 0, invoiceDate) {
  const totals = quoteTotals(quote, byId);
  const stages = invoiceStages(quote, totals.payableTotal, lang);
  const breakdown = invoiceBreakdown(stages, stageIndex);
  if (!breakdown) return null;
  const issued = invoiceDate || invoiceDateFor(quote, stageIndex);
  const rec = stageRecord(quote, stageIndex);
  return {
    totals,
    stages,
    ...breakdown,
    invoiceNumber: invoiceNumber(quote.quoteNumber, stageIndex),
    invoiceDate: issued,
    dueDate: invoiceDueDate(issued),
    invoicedAt: rec.invoicedAt,
    paidAt: rec.paidAt
  };
}
