import { CATEGORIES, itemAttention } from "./catalog.js";
import {
  PAYMENT_TERM_CHOICES,
  SECTIONS,
  choiceList,
  inclusiveTarget,
  lineNumbers,
  lookupRate,
  quoteTotals,
  sectionTitle,
  wallLimitMm
} from "./calc.js";
import { documentHtml, invoiceHtml } from "./doc.js";
import { UNITS, esc, formatDate, money, tradeLabel, unitLabel } from "./format.js";
import { t } from "./i18n.js";
import { materialsScreen } from "./materials-ui.js";
import { DEFAULT_BANK_ZH, DEFAULT_INTRO_ZH, DEFAULT_TERMS_ZH, DEFAULT_VALIDITY_ZH, effectiveDocLang, formatDateZh } from "./doc-i18n.js";
import { invoiceNumber, invoiceStages, stageRecord } from "./invoices.js";
import { QUOTE_STATUSES, currentStatusDate, statusLabel, statusMeta, migrateQuoteRecords } from "./quote-status.js";


function fmtStatusDate(iso, lang) {
  return lang === "zh" ? formatDateZh(iso) : formatDate(iso);
}

function statusTag(quote, lang) {
  migrateQuoteRecords(quote);
  const meta = statusMeta(quote.status);
  return `<span class="status-tag status-${esc(meta.tone)}">${esc(statusLabel(quote.status, lang))}</span>`;
}

function statusPicker(quote, lang) {
  migrateQuoteRecords(quote);
  const date = currentStatusDate(quote);
  const dateText = fmtStatusDate(date, lang);
  const chips = QUOTE_STATUSES.map((row) => {
    const on = quote.status === row.id;
    const label = lang === "zh" ? row.zh : row.en;
    return `<button type="button" class="chip ${on ? "on" : ""}" data-action="set-status" data-status="${esc(row.id)}" aria-pressed="${on}">${esc(label)}</button>`;
  }).join("");
  const since = dateText
    ? `<span class="fine">${esc(lang === "zh" ? `自 ${dateText}` : `Since ${dateText}`)}</span>`
    : "";
  return `<div class="status-picker">
    <div class="status-now">${statusTag(quote, lang)}${since}</div>
    <div class="chips status-chips">${chips}</div>
  </div>`;
}

function stageInvoiceSection(state, quote) {
  const lang = state.lang || "en";
  const zh = lang === "zh";
  const tl = (en, cn) => (zh ? cn : en);
  const totals = quoteTotals(quote, state.byId);
  const stages = invoiceStages(quote, totals.payableTotal, lang);
  const rows = stages.map((stage) => {
    const rec = stageRecord(quote, stage.index);
    const st = rec.paidAt
      ? tl(`Paid ${fmtStatusDate(rec.paidAt, lang)}`, `已付款 ${fmtStatusDate(rec.paidAt, lang)}`)
      : rec.invoicedAt
        ? tl(`Invoiced ${fmtStatusDate(rec.invoicedAt, lang)}`, `已开票 ${fmtStatusDate(rec.invoicedAt, lang)}`)
        : tl("Not invoiced yet", "尚未开票");
    return `<article class="stage-inv">
      <div>
        <strong>${esc(invoiceNumber(quote.quoteNumber, stage.index))}</strong>
        <div>${esc(stage.text)}</div>
        <div>${esc(String(stage.percent))}% · ${money(stage.amount)}</div>
        <p class="fine">${esc(st)}</p>
      </div>
      <div class="row-actions">
        <button type="button" class="btn small primary" data-action="open-invoice" data-stage="${stage.index}">${esc(tl("Preview invoice", "预览发票"))}</button>
        <button type="button" class="btn small" data-action="mark-stage-invoiced" data-stage="${stage.index}">${esc(tl("Mark invoiced", "标为已开票"))}</button>
        <button type="button" class="btn small" data-action="mark-stage-paid" data-stage="${stage.index}">${esc(tl("Mark paid", "标为已付款"))}</button>
      </div>
    </article>`;
  }).join("");
  return `<section class="card" id="stage-invoices">
    <h2>${esc(tl("Stage invoices", "分期发票"))}</h2>
    <p class="fine">${esc(tl("Contract sum", "合同总额"))} ${money(totals.payableTotal)}. ${esc(tl("Each invoice uses the Geylang East letterhead, no tax, and is due 14 days from the invoice date.", "每张发票使用芽笼东信头，不含税，自发票日期起 14 天内到期。"))}</p>
    ${rows}
  </section>`;
}

function field(label, control) {
  return `<label class="field"><span>${label}</span>${control}</label>`;
}

function options(pairs, current) {
  return pairs.map(([value, label]) => (
    `<option value="${esc(value)}"${value === current ? " selected" : ""}>${esc(label)}</option>`
  )).join("");
}

function badge(attention) {
  if (!attention) return "";
  return `<em class="badge ${attention.level}">${esc(attention.label)}</em>`;
}

function phoneBox(state) {
  if (!state.phoneHits?.length) return `<div id="phone-warning" class="banner bad" hidden></div>`;
  return `<div id="phone-warning" class="banner bad"><strong>Take the phone number out.</strong> Found in ${esc(state.phoneHits.join(", "))}. Quotes from this app do not print a phone number.</div>`;
}

function flashBox(state) {
  if (!state.flash) return "";
  return `<div class="banner ok">${esc(state.flash)}</div>`;
}

function noteBox(state) {
  if (!state.libNote) return "";
  return `<div class="banner ok" id="lib-note">${esc(state.libNote)}</div>`;
}

function emptyQuotes() {
  return `<section class="card empty">
    <h2>No quotes yet</h2>
    <p>Start one on site. It stays on this phone or iPad. Nothing is sent to a server.</p>
    <button type="button" class="btn primary" data-action="new-quote">Start a quote</button>
  </section>`;
}

function quotesScreen(state) {
  const cards = state.quotes.map((quote) => {
    const totals = quoteTotals(quote, state.byId);
    const name = quote.clientName?.trim() || "No client name yet";
    const title = quote.jobTitle?.trim() || "Untitled job";
    const warn = totals.unpricedCount ? `<em class="badge bad">${totals.unpricedCount} rate${totals.unpricedCount === 1 ? "" : "s"} missing</em>` : `<em class="badge ok">Ready</em>`;
    const confirming = state.confirmDeleteId === quote.id;
    return `<article class="card quote-card">
      <button type="button" class="quote-open" data-action="open-quote" data-id="${esc(quote.id)}">
        <span class="quote-no">${esc(quote.quoteNumber)} ${statusTag(quote, state.lang)}</span>
        <strong>${esc(name)}</strong>
        <span>${esc(title)} · ${esc(formatDate(quote.jobDate) || "No date")}</span>
        <span class="quote-total">${money(totals.total)} ${warn}</span>
      </button>
      ${statusPicker(quote, state.lang)}
      <div class="row-actions">
        <button type="button" class="btn small" data-action="open-quote" data-id="${esc(quote.id)}">Open</button>
        <button type="button" class="btn small" data-action="duplicate-quote" data-id="${esc(quote.id)}">Copy</button>
        ${confirming
          ? `<button type="button" class="btn small danger" data-action="confirm-delete" data-id="${esc(quote.id)}">Yes, delete</button>
             <button type="button" class="btn small" data-action="cancel-delete">Keep</button>`
          : `<button type="button" class="btn small danger" data-action="delete-quote" data-id="${esc(quote.id)}">Delete</button>`}
      </div>
    </article>`;
  }).join("");
  return `<div class="screen-head">
      <button type="button" class="btn primary" data-action="new-quote">New quote</button>
    </div>
    ${state.quotes.length ? cards : emptyQuotes()}
    <section class="card slim">
      <h2>Backup</h2>
      <p class="fine">Quotes live on this device only. Export a file if you want a copy, then import it on another phone.</p>
      <div class="row-actions">
        <button type="button" class="btn small" data-action="export-quotes">Export quotes</button>
        <button type="button" class="btn small" data-action="import-quotes">Import quotes</button>
      </div>
      <input id="import-quotes-file" type="file" accept="application/json,.json" hidden>
    </section>`;
}

function lineCard(line, item, index, lines, state) {
  const zh = state.lang === "zh";
  const tl = (en, cn) => (zh ? cn : en);
  const totalsRow = { line, item, kind: null };
  const numbers = lineNumbers(lines);
  const target = inclusiveTarget(lines, index, numbers);
  const pricedLabelId = `amt-${line.id}`;
  const choices = choiceList(item);
  const showChoices = choices.length && (line.pricing === "priced");
  const choiceButtons = showChoices ? `<div class="choice-list">
      ${item?.status === "placeholder" ? `<p class="fine">Old job lumps are not a standard rate. Tap one only if you mean to use that lump.</p>` : `<p class="fine">Pick a price from the file, or type your own.</p>`}
      ${choices.map((choice) => `<button type="button" class="btn small choice" data-action="apply-choice" data-line="${esc(line.id)}" data-rate="${esc(String(choice.rate))}" data-unit="${esc(choice.unit)}">${esc(choice.label)}</button>`).join("")}
    </div>` : "";
  const cardRate = item && line.pricing === "priced" && !line.unitMismatch && line.unit !== "m2"
    ? lookupRate(item, line)
    : null;
  const current = line.rate === "" || line.rate == null ? null : Number(line.rate);
  const offerCard = line.pricing === "priced" && cardRate != null && (line.rateTouched || current !== cardRate);
  const unitSelect = `<select data-bind="line.${line.id}.unit">${options(UNITS, line.unit)}</select>`;
  const sectionSelect = `<select data-bind="line.${line.id}.section">${options(SECTIONS, line.section || "F")}</select>`;
  let extra = "";
  if (item?.sizes) {
    const sizePairs = item.sizes.map((size) => [size.id, size.label]);
    extra += field("Tile size", `<select data-bind="line.${line.id}.tileSize">${options([["", "Choose a size"], ...sizePairs], line.tileSize || "")}</select>`);
    if (line.tileSize === "custom") {
      extra += field("Custom size", `<input id="custom-${line.id}" data-bind="line.${line.id}.customSize" value="${esc(line.customSize || "")}" placeholder="e.g. 200×400">`);
    }
    extra += field("Where", `<select data-bind="line.${line.id}.surface">${options([["", "Not set"], ["floor", "Floor"], ["wall", "Wall"], ["other", "Other"]], line.surface || "")}</select>`);
  }
  if (item?.wall_types) {
    const pairs = item.wall_types.map((wall) => [wall.id, `${wall.label} · ${money(wall.rate)} / ft`]);
    extra += field("Wall type", `<select data-bind="line.${line.id}.wallType">${options([["", "Choose"], ...pairs], line.wallType || "")}</select>`);
    extra += field(`Height (mm). Usual rate is up to ${wallLimitMm(item)} mm.`, `<input id="height-${line.id}" data-bind="line.${line.id}.wallHeightMm" inputmode="decimal" value="${esc(line.wallHeightMm || "")}" placeholder="e.g. 2400">`);
  }
  const inclusiveNote = line.pricing === "inclusive"
    ? `<p class="msg hint">${target ? `This } line is included in ${esc(target)} and is not in the total.` : "Put this line above the priced item it belongs to."}</p>`
    : "";
  const modes = [
    ["priced", "Priced"],
    ["inclusive", "} In the next line"],
    ["foc", "F.O.C."],
    ["kiv", "KIV"]
  ].map(([mode, label]) => (
    `<button type="button" data-action="pricing" data-line="${esc(line.id)}" data-mode="${mode}" class="${line.pricing === mode ? "on" : ""}">${label}</button>`
  )).join("");
  return `<article class="card line-card" id="card-${esc(line.id)}">
    <div class="line-kicker"><span>${esc(numbers[index])}</span><span>${esc(sectionTitle(line.section || "F"))}</span></div>
    ${field(tl("Description", "项目描述"), item
      ? `<textarea id="desc-${esc(line.id)}" data-bind="line.${line.id}.description">${esc(line.description || "")}</textarea>`
      : `<input id="desc-${esc(line.id)}" data-bind="line.${line.id}.description" list="saved-items-list" autocomplete="off" value="${esc(line.description || "")}" placeholder="${esc(tl("Type to pick from my saved items", "输入时可选我的项目"))}">`)}
    ${field(tl("Chinese description (optional, for the 中文 PDF)", "中文描述（可选，用于中文 PDF）"), `<input data-bind="line.${line.id}.descriptionZh" value="${esc(line.descriptionZh || "")}" placeholder="${esc(tl("Leave blank to use the English text", "留空则使用英文"))}">`)}
    ${field("Room (optional)", `<input data-bind="line.${line.id}.room" value="${esc(line.room || "")}" placeholder="e.g. Bathroom">`)}
    <div class="grid-3">
      ${field("Quantity", `<input id="qty-${esc(line.id)}" data-bind="line.${line.id}.quantity" inputmode="decimal" value="${esc(line.quantity ?? "")}">`)}
      ${field("Unit", unitSelect)}
      ${field("Rate (S$)", `<input id="rate-${esc(line.id)}" data-bind="line.${line.id}.rate" inputmode="decimal" value="${esc(line.rate ?? "")}" placeholder="Type a rate">`)}
    </div>
    ${extra}
    ${field("Section on the PDF", sectionSelect)}
    <p class="msg" id="msg-${esc(line.id)}" hidden></p>
    ${inclusiveNote}
    <div class="line-amount"><span>Line amount</span><strong id="${pricedLabelId}">—</strong></div>
    ${offerCard ? `<button type="button" class="btn small" data-action="use-card" data-line="${esc(line.id)}">Use rate card (${money(cardRate)})</button>` : ""}
    ${choiceButtons}
    <div class="modes">${modes}</div>
    ${item ? "" : `<div class="row-actions"><button type="button" class="btn small primary" data-action="save-item" data-line="${esc(line.id)}">${esc(tl("Save to my items", "保存到我的项目"))}</button></div>`}
    <div class="row-actions">
      <button type="button" class="btn small" data-action="move-line" data-line="${esc(line.id)}" data-dir="-1">Up</button>
      <button type="button" class="btn small" data-action="move-line" data-line="${esc(line.id)}" data-dir="1">Down</button>
      <button type="button" class="btn small danger" data-action="remove-line" data-line="${esc(line.id)}">Remove</button>
    </div>
    ${item?.notes ? `<details class="notes"><summary>Note from the rate card</summary><p>${esc(item.notes)}</p></details>` : ""}
  </article>`;
}

function builderScreen(state) {
  const quote = state.quotes.find((entry) => entry.id === state.quoteId);
  if (!quote) return `<section class="card empty"><p>That quote is not on this device.</p><button type="button" class="btn primary" data-action="nav" data-route="quotes">Back to quotes</button></section>`;
  const totals = quoteTotals(quote, state.byId);
  const lines = quote.lines.map((line, index) => {
    const item = line.catalogId ? state.byId.get(line.catalogId) : null;
    return lineCard(line, item, index, quote.lines, state);
  }).join("");
  const zh = state.lang === "zh";
  const tl = (en, cn) => (zh ? cn : en);
  const preset = quote.payment.preset || "invoice_14";
  const legacy = !PAYMENT_TERM_CHOICES.some((choice) => choice.id === preset);
  const payButtons = PAYMENT_TERM_CHOICES.map((choice) => (
    `<button type="button" class="pay-choice ${preset === choice.id ? "on" : ""}" data-action="set-payment" data-preset="${choice.id}" aria-pressed="${preset === choice.id}">
      <strong>${esc(zh ? choice.zh : choice.en)}</strong>
      <span>${esc(zh ? choice.detailZh : choice.detailEn)}</span>
    </button>`
  )).join("");
  const stageRows = (plan) => (plan.stages?.rows || []).map((row, index) => (
    `<li>${esc(row.text)}${row.amount == null ? "" : ` – <strong id="pay-amt-${index}">${money(row.amount)}</strong>`}</li>`
  )).join("");
  let payBody = "";
  if (legacy) {
    const payRows = totals.payment.rows.map((row, index) => (
      `<li><span>${esc(String(row.percent))}%</span> <strong id="pay-amt-${index}">${money(row.amount)}</strong> <span>${esc(row.trigger)}</span></li>`
    )).join("");
    payBody = `<p class="fine">${esc(tl("This quote uses an older payment schedule. Pick one above to replace it.", "这张报价用的是旧的付款表。选上面任一项可以替换。"))}</p>${payRows ? `<ol class="pay-preview">${payRows}</ol>` : ""}`;
  } else if (preset === "invoice_14") {
    payBody = `<p class="fine">${esc(tl("Payment is due within 14 days of the invoice date.", "发票开出后 14 天内付款。"))}</p>`;
  } else {
    const termsText = quote.payment.termsText ?? "";
    payBody = `${field(tl("Payment terms (you can edit)", "付款条款（可修改）"), `<textarea id="pay-terms" rows="5" data-bind="pay.terms" placeholder="${esc(tl("e.g. 50% on confirmation, 50% on completion", "例如：确认后 50%，完工后 50%"))}">${esc(termsText)}</textarea>`)}
      ${field(tl("Payment terms in Chinese (for the 中文 PDF)", "中文付款条款（用于中文 PDF）"), `<textarea id="pay-terms-zh" rows="5" data-bind="pay.termsZh">${esc(quote.payment.termsTextZh ?? "")}</textarea>`)}
      ${preset === "custom_text"
        ? `<p class="fine">${esc(tl("Custom terms print exactly as typed, with your line breaks.", "自定义条款会按你输入的原样打印，保留换行。"))}</p>`
        : `<p class="fine">${esc(tl("Start each line with a percentage, like 10%. The S$ amount is worked out from the total and printed on the quote.", "每行开头写百分比，例如 10%。金额会按总价算好并打印在报价上。"))}</p>
           <ol class="pay-preview" id="pay-preview">${stageRows(totals.payment)}</ol>
           <p class="fine" id="pay-sum">${totals.payment.sumWarning ? esc(totals.payment.sumWarning) : esc(tl("The stages add up to the total.", "各期加起来等于总价。"))}</p>`}`;
  }
  const savedList = `<datalist id="saved-items-list">${(state.library || []).map((entry) => `<option value="${esc(entry.description)}">${esc(entry.rate ? `S$${entry.rate} / ${unitLabel(entry.unit)}` : unitLabel(entry.unit))}</option>`).join("")}</datalist>`;
  return `${savedList}${noteBox(state)}${state.tipDismissed ? "" : `<div class="banner"><strong>Yellow warnings are unpaid on purpose.</strong> A line with no rate is left out of the total until you type one. <button type="button" class="btn small" data-action="dismiss-tip">Got it</button></div>`}
    ${phoneBox(state)}
    <section class="card">${statusPicker(quote, state.lang)}</section>
    <div class="banner" id="unpriced-banner" ${totals.unpricedCount ? "" : "hidden"}>
      <strong>${totals.unpricedCount} ${totals.unpricedCount === 1 ? "line has" : "lines have"} no rate yet.</strong>
      They are not in the total. Set a rate before you send this quote.
    </div>
    <section class="card">
      <h2>Client and job</h2>
      ${field("Client name", `<input data-bind="quote.clientName" autocomplete="name" value="${esc(quote.clientName)}">`)}
      ${field("Client address", `<textarea data-bind="quote.clientAddress" autocomplete="street-address">${esc(quote.clientAddress)}</textarea>`)}
      ${field("Email (optional)", `<input data-bind="quote.clientEmail" autocomplete="email" inputmode="email" value="${esc(quote.clientEmail)}">`)}
      ${field("Project / site address", `<textarea id="project-address" data-bind="quote.projectAddress">${esc(quote.projectAddress)}</textarea>`)}
      <button type="button" class="btn small" data-action="same-address">Same as client address</button>
      ${field("Job title", `<input data-bind="quote.jobTitle" value="${esc(quote.jobTitle)}" placeholder="e.g. 1-bathroom retile">`)}
      <div class="grid-2">
        ${field("Job date", `<input data-bind="quote.jobDate" type="date" value="${esc(quote.jobDate)}">`)}
        ${field("Quote number", `<input data-bind="quote.quoteNumber" value="${esc(quote.quoteNumber)}">`)}
      </div>
      <p class="fine">In charge: ${esc(state.settings.inCharge || "Simon Bong")}. New numbers use the prefix in Settings.</p>
    </section>
    <div class="screen-head">
      <h2>Work</h2>
      <div class="row-actions">
        <button type="button" class="btn primary" data-action="open-pick">${tl("Add from rate card or my items", "从价目表或我的项目添加")}</button>
        <button type="button" class="btn" data-action="add-custom">${tl("Add your own line", "自己加一行")}</button>
      </div>
    </div>
    ${lines || `<section class="card empty"><p>No work yet. Add hacking, screed, waterproofing and tiles from the rate card.</p></section>`}
    <section class="card">
      <h2>Totals</h2>
      <div class="sum-row"><span>Subtotal</span><strong id="sum-subtotal">${money(totals.subtotal)}</strong></div>
      <div class="grid-2">
        ${field("Discount", `<input data-bind="discount.value" inputmode="decimal" value="${esc(quote.discount.value ?? "")}" placeholder="0">`)}
        ${field("Discount is", `<select data-bind="discount.mode">${options([["percent", "Percent"], ["amount", "Dollars"]], quote.discount.mode || "percent")}</select>`)}
      </div>
      <p class="fine" id="sum-discount">${totals.discount ? `Discount ${money(totals.discount)}` : "No discount"}</p>
      <button type="button" class="btn ${quote.idRebate.enabled ? "primary" : ""}" data-action="toggle-rebate" aria-pressed="${quote.idRebate.enabled}">
        ${quote.idRebate.enabled ? "Designer rebate is on" : "Add 3.4% designer rebate"}
      </button>
      ${quote.idRebate.enabled ? field("Rebate percent", `<input data-bind="rebate.percent" inputmode="decimal" value="${esc(quote.idRebate.percent ?? "3.4")}">`) : ""}
      <p class="fine" id="sum-rebate">${totals.rebate ? `Rebate ${money(totals.rebate)}` : "The designer rebate stays off until you switch it on."}</p>
      <button type="button" class="btn ${quote.gst.enabled ? "primary" : ""}" data-action="toggle-gst" aria-pressed="${quote.gst.enabled}">
        ${quote.gst.enabled ? "GST is on" : "No Tax"}
      </button>
      ${quote.gst.enabled ? field("GST percent", `<input data-bind="gst.percent" inputmode="decimal" value="${esc(quote.gst.percent ?? "")}" placeholder="Type the percent">`) : ""}
      <p class="fine" id="gst-note">${totals.gstNote ? esc(totals.gstNote) : (totals.noTax ? "No Tax. GST is off on every new quote." : `GST ${money(totals.gst)}`)}</p>
      <div class="sum-row final"><span>Final total</span><strong id="sum-final">${money(totals.total)}</strong></div>
    </section>
    <section class="card">
      <h2>${tl("Payment terms", "付款条款")}</h2>
      <div class="pay-list">${payButtons}</div>
      ${payBody}
    </section>
    ${stageInvoiceSection(state, quote)}
    ${docLangToggle(state)}
    <button type="button" class="btn primary block" data-action="open-preview">Preview and save PDF</button>`;
}

function savedItemsSection(state, tl) {
  const list = state.library || [];
  const rows = list.map((entry) => {
    const price = entry.rate ? `${money(Number(entry.rate))} / ${unitLabel(entry.unit)}` : tl("No rate", "未填价格");
    const confirming = state.confirmDeleteSavedId === entry.id;
    const hay = `${entry.description} ${entry.descriptionZh || ""} ${entry.room || ""}`.toLowerCase();
    return `<div class="saved-row" data-pick-item data-cat="saved" data-name="${esc(hay)}">
      <button type="button" class="pick-row" data-action="add-saved" data-id="${esc(entry.id)}">
        <strong>${esc(entry.description)}</strong>
        <span>${esc(price)}${entry.room ? ` · ${esc(entry.room)}` : ""}${entry.descriptionZh ? ` · ${esc(entry.descriptionZh)}` : ""}</span>
      </button>
      <details class="saved-edit"${confirming ? " open" : ""}>
        <summary>${esc(tl("Edit", "编辑"))}</summary>
        ${field(tl("Description", "项目描述"), `<input data-bind="lib.${esc(entry.id)}.description" value="${esc(entry.description)}">`)}
        ${field(tl("Chinese description", "中文描述"), `<input data-bind="lib.${esc(entry.id)}.descriptionZh" value="${esc(entry.descriptionZh || "")}">`)}
        <div class="grid-3">
          ${field(tl("Unit", "单位"), `<select data-bind="lib.${esc(entry.id)}.unit">${options(UNITS, entry.unit)}</select>`)}
          ${field(tl("Rate (S$)", "单价 (S$)"), `<input data-bind="lib.${esc(entry.id)}.rate" inputmode="decimal" value="${esc(entry.rate || "")}">`)}
          ${field(tl("Room", "房间"), `<input data-bind="lib.${esc(entry.id)}.room" value="${esc(entry.room || "")}">`)}
        </div>
        <div class="row-actions">
          ${confirming
            ? `<button type="button" class="btn small danger" data-action="confirm-delete-saved" data-id="${esc(entry.id)}">${esc(tl("Yes, delete", "确定删除"))}</button>
               <button type="button" class="btn small" data-action="cancel-delete-saved">${esc(tl("Keep", "保留"))}</button>`
            : `<button type="button" class="btn small danger" data-action="delete-saved" data-id="${esc(entry.id)}">${esc(tl("Delete", "删除"))}</button>`}
        </div>
      </details>
    </div>`;
  }).join("");
  return `<section class="card slim" id="saved-items">
    <h2>${esc(tl("My saved items", "我的项目"))} <em class="badge ok">${list.length}</em></h2>
    <p class="fine">${esc(tl("Tap one to add it to this quote with its rate. Save more from a line with “Save to my items”.", "点一下即可连同单价加入这张报价。在报价行里按「保存到我的项目」可以保存更多。"))}</p>
    ${rows || `<p class="fine">${esc(tl("Nothing saved yet.", "还没有保存的项目。"))}</p>`}
    <div class="row-actions">
      <button type="button" class="btn small" data-action="export-library">${esc(tl("Export my items", "导出我的项目"))}</button>
      <button type="button" class="btn small" data-action="import-library">${esc(tl("Import my items", "导入我的项目"))}</button>
    </div>
    <input id="import-library-file" type="file" accept="application/json,.json" hidden>
  </section>`;
}

function pickScreen(state) {
  const wizard = state.wizard;
  if (wizard?.step) {
    const item = state.byId.get(wizard.itemId);
    if (!item) return `<p>That item is missing.</p>`;
    if (wizard.step === "size" || wizard.step === "custom-size") {
      const sizes = item.sizes.map((size) => {
        const missing = size.rate == null || size.status === "placeholder";
        return `<button type="button" class="pick-row" data-action="pick-size" data-size="${esc(size.id)}">
          <strong>${esc(size.label)}</strong>
          <span>${missing ? "No rate yet" : money(size.rate) + " psf"}</span>
        </button>`;
      }).join("");
      const customBox = wizard.step === "custom-size" || wizard.tileSize === "custom"
        ? `<label class="field"><span>What size?</span><input id="wizard-custom-size" data-bind="wizard.customSize" value="${esc(wizard.customSize || "")}" placeholder="e.g. 200×400"></label>
           <button type="button" class="btn primary" data-action="wizard-next">Next</button>`
        : "";
      return `<button type="button" class="btn small" data-action="wizard-back">All items</button>
        <h2>${esc(item.name)}</h2>
        <p class="fine">Pick the tile size. Blank sizes can be added, but they stay out of the total until you set a rate.</p>
        <div class="pick-list">${sizes}</div>
        ${customBox}`;
    }
    if (wizard.step === "surface") {
      return `<button type="button" class="btn small" data-action="wizard-back">Tile size</button>
        <h2>Where is this tiling?</h2>
        <div class="pick-list">
          <button type="button" class="pick-row" data-action="pick-surface" data-surface="floor"><strong>Floor</strong></button>
          <button type="button" class="pick-row" data-action="pick-surface" data-surface="wall"><strong>Wall</strong></button>
          <button type="button" class="pick-row" data-action="pick-surface" data-surface="other"><strong>Other</strong></button>
        </div>`;
    }
    if (wizard.step === "wall") {
      const walls = item.wall_types.map((wall) => (
        `<button type="button" class="pick-row" data-action="pick-wall" data-wall="${esc(wall.id)}">
          <strong>${esc(wall.label)}</strong>
          <span>${wall.rate == null ? "No rate yet" : money(wall.rate) + " per ft"}, up to ${wallLimitMm(item)} mm high</span>
        </button>`
      )).join("");
      return `<button type="button" class="btn small" data-action="wizard-back">All items</button>
        <h2>What kind of wall?</h2>
        <p class="fine">You will add the height on the next screen. Over ${wallLimitMm(item)} mm needs your own rate.</p>
        <div class="pick-list">${walls}</div>`;
    }
  }
  const chips = [`<button type="button" class="chip ${state.pickCategory === "all" ? "on" : ""}" data-action="pick-cat" data-cat="all">All</button>`]
    .concat(CATEGORIES.map(([id, label]) => `<button type="button" class="chip ${state.pickCategory === id ? "on" : ""}" data-action="pick-cat" data-cat="${id}">${esc(label)}</button>`))
    .join("");
  const rows = state.catalog.line_items.map((item) => {
    const attention = itemAttention(item);
    let price = "";
    if (item.sizes) price = "Depends on tile size";
    else if (item.wall_types) {
      price = item.wall_types.map((wall) => `${wall.label} ${wall.rate == null ? "no rate" : money(wall.rate)}`).join(" · ");
    }
    else if (attention?.level === "bad") price = "No rate yet";
    else if (attention?.level === "warn") price = "Pick a price";
    else if (item.rate != null) price = `${money(item.rate)} / ${unitLabel(item.unit)}`;
    else price = "Pick a rate";
    return `<button type="button" class="pick-row" data-action="pick-item" data-id="${esc(item.id)}" data-pick-item data-name="${esc(item.name.toLowerCase())}" data-cat="${esc(item.category)}">
      <strong>${esc(item.name)}</strong>
      <span>${esc(price)} · ${esc(tradeLabel(item.labour_or_material))} ${badge(attention)}</span>
    </button>`;
  }).join("");
  const zh = state.lang === "zh";
  const tl = (en, cn) => (zh ? cn : en);
  const savedChip = `<button type="button" class="chip ${state.pickCategory === "saved" ? "on" : ""}" data-action="pick-cat" data-cat="saved">${esc(tl("My items", "我的项目"))}</button>`;
  return `${noteBox(state)}<label class="field"><span>Search</span><input id="pick-search" data-bind="pickQuery" value="${esc(state.pickQuery)}" placeholder="Search work"></label>
    <div class="chips">${chips}${savedChip}</div>
    ${savedItemsSection(state, tl)}
    <div class="pick-list">${rows}</div>`;
}

function sizeEditor(item) {
  return item.sizes.map((size) => {
    const missing = size.rate == null || size.status === "placeholder";
    return `<label class="size-row">
      <span>${esc(size.label)} ${missing ? `<em class="badge bad">No rate yet</em>` : `<em class="badge ok">On file</em>`}</span>
      <input data-bind="sizeRate.${esc(item.id)}.${esc(size.id)}" inputmode="decimal" value="${size.rate == null ? "" : esc(String(size.rate))}" placeholder="psf rate" aria-label="${esc(size.label)} rate">
    </label>`;
  }).join("");
}

function wallEditor(item) {
  const rows = item.wall_types.map((wall) => (
    `<label class="size-row">
      <span>${esc(wall.label)}</span>
      <input data-bind="wallRate.${esc(item.id)}.${esc(wall.id)}" inputmode="decimal" value="${wall.rate == null ? "" : esc(String(wall.rate))}" aria-label="${esc(wall.label)} rate per foot">
    </label>`
  )).join("");
  return `${rows}
    <label class="field"><span>These rates apply up to (mm)</span>
      <input data-bind="wallLimit.${esc(item.id)}" inputmode="decimal" value="${esc(String(item.wall_max_height_mm || wallLimitMm(item)))}">
    </label>
    <p class="fine">Taller than this needs a custom rate on the quote. The line is left out of the total until you type one.</p>`;
}

function rateCard(item) {
  const attention = itemAttention(item);
  const choices = choiceList(item);
  const showStanding = !item.sizes && !item.wall_types;
  const standing = showStanding ? field(
    item.status === "conflict" && !item.resolved ? "Your price for new quotes" : "Rate (S$)",
    `<input data-bind="itemRate.${esc(item.id)}" inputmode="decimal" value="${item.rate == null ? "" : esc(String(item.rate))}" placeholder="${item.rate_min != null ? `${item.rate_min} to ${item.rate_max}` : "Type a rate"}">`
  ) : "";
  const choiceButtons = choices.length ? `<div class="choice-list">${choices.map((choice) => (
    `<button type="button" class="btn small choice" data-action="resolve-item" data-id="${esc(item.id)}" data-rate="${esc(String(choice.rate))}" data-unit="${esc(choice.unit)}">${esc(choice.label)}</button>`
  )).join("")}</div>` : "";
  return `<article class="card" data-rate-row data-name="${esc(item.name.toLowerCase())}" data-cat="${esc(item.category)}" data-attention="${attention && attention.level !== "ok" ? "1" : "0"}" id="rate-${esc(item.id)}">
    <div class="rate-head">
      <h3>${esc(item.name)}</h3>
      <span data-badge="${esc(item.id)}">${badge(attention)}</span>
    </div>
    <p class="fine">${esc(tradeLabel(item.labour_or_material))} · ${esc(unitLabel(item.unit))}</p>
    ${item.sizes ? sizeEditor(item) : ""}
    ${item.wall_types ? wallEditor(item) : ""}
    ${standing}
    ${choiceButtons}
    ${item.touched ? `<button type="button" class="btn small" data-action="clear-item" data-id="${esc(item.id)}">Use the file price again</button>` : ""}
    ${item.notes ? `<details class="notes"><summary>Where this came from</summary><p>${esc(item.notes)}</p></details>` : ""}
  </article>`;
}

function ratesScreen(state) {
  const items = state.catalog.line_items;
  const featuredIds = new Set(["hack-full-height-wall", "tile-labour"]);
  const featured = ["hack-full-height-wall", "tile-labour"].map((id) => items.find((item) => item.id === id)).filter(Boolean);
  const rest = items.filter((item) => !featuredIds.has(item.id));
  const tile = items.find((item) => item.id === "tile-labour");
  const sizeGaps = tile?.sizes?.filter((size) => size.rate == null || size.status === "placeholder").length || 0;
  const conflicts = items.filter((item) => item.status === "conflict" && !item.resolved).length;
  const blanks = items.filter((item) => {
    if (item.sizes || item.wall_types) return false;
    if (item.status === "conflict" && !item.resolved) return false;
    return item.rate == null || (item.status === "placeholder" && !item.resolved);
  }).length;
  const chips = [`<button type="button" class="chip ${state.ratesCategory === "all" ? "on" : ""}" data-action="rates-cat" data-cat="all">All trades</button>`]
    .concat(CATEGORIES.map(([id, label]) => `<button type="button" class="chip ${state.ratesCategory === id ? "on" : ""}" data-action="rates-cat" data-cat="${id}">${esc(label)}</button>`))
    .join("");
  return `${phoneBox(state)}
    ${flashBox(state)}
    <section class="card slim">
      <p><strong>${sizeGaps} tile sizes</strong> have no rate. <strong>${blanks} other items</strong> have no rate yet. <strong>${conflicts} items</strong> still have two old prices.</p>
      <p class="fine">A blank rate is never used on a quote. Type the price here and it is saved on this phone. New lines pick it up. Old quotes keep the price they already have until you tap “Use rate card”.</p>
      <div class="row-actions">
        <button type="button" class="btn small" data-action="export-rates">Export rates</button>
        <button type="button" class="btn small" data-action="import-rates">Import rates</button>
        ${state.confirmReset
          ? `<button type="button" class="btn small danger" data-action="confirm-reset">Yes, reset</button><button type="button" class="btn small" data-action="cancel-reset">Cancel</button>`
          : `<button type="button" class="btn small" data-action="reset-rates">Reset to the file</button>`}
      </div>
      <input id="import-rates-file" type="file" accept="application/json,.json" hidden>
    </section>
    <h2 class="group-title">Wall hacking and tile sizes</h2>
    ${featured.map((item) => rateCard(item)).join("")}
    <label class="field"><span>Search the rest</span><input id="rates-search" data-bind="ratesQuery" value="${esc(state.ratesQuery)}" placeholder="Search rates"></label>
    <div class="chips">
      <button type="button" class="chip ${state.ratesFilter === "all" ? "on" : ""}" data-action="rates-filter" data-filter="all">All</button>
      <button type="button" class="chip ${state.ratesFilter === "attention" ? "on" : ""}" data-action="rates-filter" data-filter="attention">Needs a rate</button>
      ${chips}
    </div>
    ${rest.map((item) => rateCard(item)).join("")}`;
}

function settingsScreen(state) {
  const settings = state.settings;
  const logo = settings.logoDataUrl
    ? `<img class="logo-preview" src="${esc(settings.logoDataUrl)}" alt="Your logo">`
    : `<img class="logo-preview" src="assets/logo.svg" alt="Momo Interior wordmark">`;
  return `${phoneBox(state)}
    <section class="card">
      <h2>Letterhead</h2>
      <p class="fine">This is the address on the PDF. It is the Geylang East letterhead.</p>
      ${field("Address", `<textarea data-bind="settings.letterhead">${esc(settings.letterhead)}</textarea>`)}
      <div class="logo-row">${logo}<div>
        <p class="fine">The wordmark is a stand-in. Upload your own logo if you have one. It is saved on this phone.</p>
        <div class="row-actions">
          <button type="button" class="btn small" data-action="upload-logo">Upload logo</button>
          ${settings.logoDataUrl ? `<button type="button" class="btn small" data-action="clear-logo">Use the wordmark</button>` : ""}
        </div>
        <input id="logo-file" type="file" accept="image/*" hidden>
      </div></div>
    </section>
    <section class="card">
      <h2>Quote numbers</h2>
      ${field("Prefix", `<input data-bind="settings.quotePrefix" value="${esc(settings.quotePrefix)}">`)}
      <p class="fine">The next quote will be ${esc(settings.quotePrefix)}${String(settings.nextSerial || 1).padStart(3, "0")}. Change the prefix if you use another series.</p>
      ${field("In charge", `<input data-bind="settings.inCharge" value="${esc(settings.inCharge)}">`)}
      ${field("UEN", `<input data-bind="settings.uen" value="${esc(settings.uen)}">`)}
    </section>
    <section class="card">
      <h2>Bank and PayNow</h2>
      ${field("Payment text", `<textarea data-bind="settings.bankText">${esc(settings.bankText)}</textarea>`)}
    </section>
    <section class="card">
      <h2>Words on the PDF</h2>
      ${field("Thank-you line", `<textarea data-bind="settings.introThanks">${esc(settings.introThanks)}</textarea>`)}
      ${field("Validity", `<textarea data-bind="settings.validitySentence">${esc(settings.validitySentence)}</textarea>`)}
      ${field("Client to note (one point per line)", `<textarea data-bind="settings.termsText">${esc(settings.termsText)}</textarea>`)}
      ${field("E.&O.E. text", `<input data-bind="settings.eoeText" value="${esc(settings.eoeText)}">`)}
    </section>
    <section class="card">
      <h2>中文 PDF</h2>
      <p class="fine">Words used when the PDF language is 中文. English and Chinese are edited separately.</p>
      ${field("感谢语 / Thank-you line", `<textarea data-bind="settings.introThanksZh">${esc(settings.introThanksZh ?? DEFAULT_INTRO_ZH)}</textarea>`)}
      ${field("有效期 / Validity", `<textarea data-bind="settings.validitySentenceZh">${esc(settings.validitySentenceZh ?? DEFAULT_VALIDITY_ZH)}</textarea>`)}
      ${field("客户须知（每行一条）/ Client to note", `<textarea rows="10" data-bind="settings.termsTextZh">${esc(settings.termsTextZh ?? DEFAULT_TERMS_ZH)}</textarea>`)}
      ${field("付款方式 / Bank and PayNow", `<textarea data-bind="settings.bankTextZh">${esc(settings.bankTextZh ?? DEFAULT_BANK_ZH)}</textarea>`)}
      <p class="fine">Do not type a phone number. The PDF will not save if one is found.</p>
    </section>`;
}

function docLangToggle(state) {
  const zh = state.lang === "zh";
  const current = effectiveDocLang(state);
  const follow = !state.docLang;
  const chip = (value, label, on) => `<button type="button" class="chip ${on ? "on" : ""}" data-action="set-doc-lang" data-lang="${value}" aria-pressed="${on}">${label}</button>`;
  return `<div class="lang-toggle doc-lang">
    <span class="fine">${esc(zh ? "PDF 语言" : "PDF language")}:</span>
    ${chip("en", "EN", current === "en")}
    ${chip("zh", "中文", current === "zh")}
    ${chip("auto", esc(zh ? "跟随界面" : "Follow app"), follow)}
  </div>`;
}

function previewScreen(state) {
  const quote = state.quotes.find((entry) => entry.id === state.quoteId);
  if (!quote) return `<p>Open a quote first.</p>`;
  const totals = quoteTotals(quote, state.byId);
  return `${phoneBox(state)}
    ${totals.unpricedCount ? `<div class="banner"><strong>This PDF still has TBC lines.</strong> They are not in the total. You can save it, but set the rates before you send it to a client.</div>` : ""}
    <div class="row-actions">
      <button type="button" class="btn" data-action="nav" data-route="builder">Back to quote</button>
      <button type="button" class="btn primary" data-action="save-pdf">Save PDF</button>
    </div>
    ${docLangToggle(state)}
    <p class="fine">On iPhone or iPad, tap Save PDF, then the share icon, then Save to Files or Print.</p>
    <div class="preview-wrap" id="quote-preview">${documentHtml(quote, state.byId, state.settings, effectiveDocLang(state))}</div>`;
}

function invoicePreviewScreen(state) {
  const quote = state.quotes.find((entry) => entry.id === state.quoteId);
  if (!quote) return `<p>Open a quote first.</p>`;
  const lang = effectiveDocLang(state);
  const zh = lang === "zh";
  const stage = Number(state.invoiceStage);
  return `${phoneBox(state)}
    <div class="row-actions">
      <button type="button" class="btn" data-action="nav" data-route="builder">Back to quote</button>
      <button type="button" class="btn primary" data-action="save-pdf">Save PDF</button>
    </div>
    ${docLangToggle(state)}
    <p class="fine">${zh ? "在 iPhone 或 iPad 上，点「Save PDF」，再点分享，然后储存到文件或打印。" : "On iPhone or iPad, tap Save PDF, then the share icon, then Save to Files or Print."}</p>
    <div class="preview-wrap" id="invoice-preview">${invoiceHtml(quote, state.byId, state.settings, lang, stage)}</div>`;
}

function totalBar(state) {
  if (state.route !== "builder") return "";
  const quote = state.quotes.find((entry) => entry.id === state.quoteId);
  if (!quote) return "";
  const totals = quoteTotals(quote, state.byId);
  const warn = totals.unpricedCount ? `${totals.unpricedCount} not in the total` : "No Tax";
  return `<div class="totalbar">
    <div><span id="live-warn">${esc(warn)}</span><strong id="live-total">${money(totals.total)}</strong></div>
    <button type="button" class="btn small light" data-action="open-preview">PDF</button>
  </div>`;
}

export function view(state) {
  const titles = {
    quotes: "Quotes",
    builder: "This quote",
    pick: "Add work",
    rates: "Rates",
    settings: "Settings",
    preview: "PDF preview",
    invoice: state.lang === "zh" ? "发票" : "Invoice",
    materials: state.lang === "zh" ? "材料" : "Materials"
  };
  let body = "";
  if (state.loadError) body = `<section class="card empty"><h2>Rate card did not load</h2><p>${esc(state.loadError)}</p></section>`;
  else if (!state.catalog) body = `<section class="card empty"><p>Loading the rate card…</p></section>`;
  else if (state.route === "quotes") body = quotesScreen(state);
  else if (state.route === "builder") body = builderScreen(state);
  else if (state.route === "pick") body = pickScreen(state);
  else if (state.route === "rates") body = ratesScreen(state);
  else if (state.route === "settings") body = settingsScreen(state);
  else if (state.route === "preview") body = previewScreen(state);
  else if (state.route === "invoice") body = invoicePreviewScreen(state);
  else if (state.route === "materials") body = state.materialJob ? materialsScreen(state) : `<section class="card empty"><h2>Material list did not load</h2><p>Keep materials.json in the same folder as this page, then refresh. Quotes still work.</p></section>`;
  const tab = (route, label) => {
    const on = state.route === route || (route === "builder" && (state.route === "pick" || state.route === "preview" || state.route === "invoice"));
    return `<button type="button" data-action="nav" data-route="${route}" class="${on ? "on" : ""}">${label}</button>`;
  };
  return `<div class="app ${state.route === "builder" ? "has-total" : ""}">
    <div class="test-banner" role="status">TEST BUILD</div>
    <header class="topbar">
      <p class="eyebrow">Momo Interior</p>
      <h1>${titles[state.route] || "Quotes"}</h1>
    </header>
    <main class="screen" id="screen">${body}</main>
    ${totalBar(state)}
    ${state.route === "materials" ? `<div class="totalbar"><div><span>${esc(t(state.lang, "order"))}</span><strong id="mat-live-total">…</strong></div><button type="button" class="btn small light" data-action="mat-jump" data-target="mat-order">${esc(t(state.lang, "jumpList"))}</button></div>` : ""}
    <nav class="tabbar">
      ${tab("materials", state.lang === "zh" ? "材料" : "Materials")}
      ${tab("quotes", "Quotes")}
      ${tab("builder", "Quote")}
      ${tab("rates", "Rates")}
      ${tab("settings", "Settings")}
    </nav>
  </div>`;
}

export function applyListFilters(state) {
  const query = state.pickQuery.trim().toLowerCase();
  document.querySelectorAll("[data-pick-item]").forEach((row) => {
    const name = row.getAttribute("data-name") || "";
    const cat = row.getAttribute("data-cat") || "";
    const textOk = !query || name.includes(query);
    const catOk = state.pickCategory === "all" || state.pickCategory === cat;
    row.hidden = !(textOk && catOk);
  });
  const ratesQuery = state.ratesQuery.trim().toLowerCase();
  document.querySelectorAll("[data-rate-row]").forEach((row) => {
    const name = row.getAttribute("data-name") || "";
    const cat = row.getAttribute("data-cat") || "";
    const attention = row.getAttribute("data-attention") === "1";
    const textOk = !ratesQuery || name.includes(ratesQuery);
    const catOk = state.ratesCategory === "all" || state.ratesCategory === cat;
    const filterOk = state.ratesFilter !== "attention" || attention;
    const featured = row.id === "rate-tile-labour" || row.id === "rate-hack-full-height-wall";
    row.hidden = featured ? false : !(textOk && catOk && filterOk);
  });
}
