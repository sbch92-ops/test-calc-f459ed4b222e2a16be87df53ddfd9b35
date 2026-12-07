import { STAGED_PRESETS, descriptionZh, inclusiveTarget, lineNumbers, quoteTotals, sectionTitle, termStages } from "./calc.js";
import { addDaysISO, esc, formatDate, mapUnit, money, moneyPlain, unitLabel } from "./format.js";
import {
  DEFAULT_BANK_ZH,
  DEFAULT_INTRO_ZH,
  DEFAULT_TERMS_ZH,
  DEFAULT_VALIDITY_ZH,
  PAYMENT_TERM_TEXT_ZH,
  docText,
  formatDateZh,
  invoiceText,
  roomLabel,
  sectionLabel,
  unitWord
} from "./doc-i18n.js";
import { buildInvoiceModel } from "./invoices.js";

function logoSrc(settings) {
  const raw = settings?.logoDataUrl || "";
  if (raw.startsWith("data:image/") && !raw.includes('"') && !raw.includes("<")) return raw;
  return "assets/logo.svg";
}

/** Closing line: the company name is always written as real uppercase text, MOMO INTERIOR, at the same size as the line. */
function introHtml(text) {
  return esc(text || "").replace(/momo interior/gi, '<span class="co-name">MOMO INTERIOR</span>');
}

function oneLine(text) {
  return String(text || "").split(/\n+/).map((part) => part.trim()).filter(Boolean).join(", ");
}

function blocks(text) {
  return esc(text || "").replace(/\n/g, "<br>");
}

function qtyText(value) {
  const n = Number(String(value ?? "").replace(/,/g, ""));
  if (!Number.isFinite(n)) return esc(String(value ?? ""));
  return n.toLocaleString("en-SG", { maximumFractionDigits: 3 });
}

const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function documentHtml(quote, byId, settings, lang = "en") {
  const zh = lang === "zh";
  const T = docText(lang);
  const fmtDate = (iso) => (zh ? formatDateZh(iso) : formatDate(iso));
  const totals = quoteTotals(quote, byId);
  const numbers = lineNumbers(quote.lines || []);
  const title = quote.jobTitle?.trim();
  const re = T.re(title);
  const clientAddress = quote.clientAddress?.trim() || "";
  const project = quote.projectAddress?.trim() || "";
  const showProject = project && project.toLowerCase() !== clientAddress.toLowerCase();
  const address = clientAddress || project;

  const amountCell = (row, target) => {
    if (row.kind === "unpriced") return T.tbc;
    if (row.kind === "inclusive") return target ? esc(T.inclIn(target)) : T.inclusive;
    if (row.kind === "foc" || row.kind === "free") return T.foc;
    if (row.kind === "kiv") return T.kiv;
    return moneyPlain(row.amount);
  };
  const rateCell = (row) => (row.kind === "priced" ? moneyPlain(row.rate) : "—");
  const noteText = (row) => {
    if (row.kind === "unpriced") return T.noteUnpriced;
    if (row.kind === "inclusive") return T.noteInclusive;
    if (row.kind === "foc" || row.kind === "free") return T.noteFoc;
    if (row.kind === "kiv") return T.noteKiv;
    return "";
  };
  const lineName = (row) => {
    const english = row.line.description?.trim() || "";
    if (!zh) return english || T.untitled;
    return descriptionZh(row.line, row.item) || english || T.untitled;
  };

  // Room headings group the rows when every line has a room. If any line has no room,
  // the table is grouped by work section (A to F) instead and keeps a Room column.
  const allRooms = totals.lines.length > 0 && totals.lines.every((row) => row.line.room?.trim());
  const showRoom = !allRooms;
  const cols = showRoom ? 7 : 6;
  const groupKey = (row) => {
    if (allRooms) return roomLabel(row.line.room.trim(), lang);
    const id = row.line.section || "F";
    return `${id}. ${sectionLabel(id, lang, sectionTitle(id))}`;
  };

  const groups = [];
  totals.lines.forEach((row, index) => {
    const key = groupKey(row);
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      group = { key, rows: [], subtotal: 0 };
      groups.push(group);
    }
    group.rows.push({ row, index });
    if (row.countsInTotal) group.subtotal = r2(group.subtotal + row.amount);
  });

  let rows = "";
  for (const group of groups) {
    rows += `<tr class="sec"><td colspan="${cols}">${esc(group.key)}</td></tr>`;
    for (const { row, index } of group.rows) {
      const target = inclusiveTarget(quote.lines, index, numbers);
      const brace = row.kind === "inclusive" ? "} " : "";
      const note = noteText(row);
      rows += `<tr class="work">
        <td class="num">${esc(numbers[index])}</td>
        <td class="desc">${esc(brace + lineName(row))}${note ? `<div class="work-detail">${esc(note)}</div>` : ""}</td>
        ${showRoom ? `<td class="room-cell">${esc(roomLabel(row.line.room?.trim() || "", lang))}</td>` : ""}
        <td class="n">${qtyText(row.line.quantity)}</td>
        <td class="unit">${esc(unitWord(mapUnit(row.line.unit), lang, unitLabel(row.line.unit)))}</td>
        <td class="n">${rateCell(row)}</td>
        <td class="n">${amountCell(row, target)}</td>
      </tr>`;
    }
    if (groups.length > 1) {
      rows += `<tr class="subrow"><td colspan="${cols - 1}" class="n">${esc(T.subtotalOf(group.key))}</td><td class="n">${moneyPlain(group.subtotal)}</td></tr>`;
    }
  }
  if (!totals.lines.length) {
    rows = `<tr class="work"><td colspan="${cols}">${esc(T.noWork)}</td></tr>`;
  }

  // Momo charges no tax, so the printed document never shows GST and its total ignores the GST switch.
  const docTotal = totals.payableTotal;
  const payment = totals.payment;
  const rebateRow = totals.rebate
    ? `<div class="tot"><span>${esc(T.rebate(String(totals.rebatePercent)))}</span><span>-${moneyPlain(totals.rebate)}</span></div>`
    : "";
  const discountRow = totals.discount
    ? `<div class="tot"><span>${esc(T.discount)}</span><span>-${moneyPlain(totals.discount)}</span></div>`
    : "";
  const tbcNote = totals.unpricedCount ? `<p class="tbc">${esc(T.tbcNote)}</p>` : "";
  const issue = quote.jobDate || "";
  const validUntil = fmtDate(addDaysISO(issue, 30));
  const dueDate = fmtDate(addDaysISO(issue, 14));
  const dueText = payment.preset === "invoice_14"
    ? `${dueDate ? `${dueDate} ` : ""}${T.dueWithin}`
    : T.dueEach;

  // Payment stages: each stage on its own line with its S$ amount. Chinese has its own editable text.
  let stageRowsList = payment.stages?.rows || null;
  let customText = payment.text;
  if (zh) {
    const zhText = String(quote.payment?.termsTextZh ?? "").trim();
    if (STAGED_PRESETS.includes(payment.preset)) {
      stageRowsList = termStages(zhText || PAYMENT_TERM_TEXT_ZH[payment.preset], docTotal).rows;
    } else if (payment.preset === "custom_text" && zhText) {
      customText = zhText;
    }
  }
  let stageBlock = "";
  if (payment.preset === "custom_text") {
    stageBlock = String(customText || "").trim() ? `<p class="pay-text">${blocks(String(customText).trim())}</p>` : "";
  } else if (stageRowsList) {
    stageBlock = `<div class="pay-stages">${stageRowsList.map((row) => `<div class="pay-stage"><span>${esc(row.text)}</span>${row.amount == null ? "" : `<span class="n">– S$${moneyPlain(row.amount)}</span>`}</div>`).join("")}</div>`;
  }
  const payRows = payment.rows.map((row) => (
    `<li><strong>${esc(String(row.percent))}%</strong> (${money(row.amount)}) — ${esc(row.trigger || "—")}</li>`
  )).join("");
  // Shown on screen only so a stage list that does not add to 100% is noticed, never printed on the client copy.
  const payWarning = payment.sumWarning ? `<p class="tbc screen-only">${esc(payment.sumWarning)}</p>` : "";
  const payList = payRows ? `<ol class="pay">${payRows}</ol>` : "";
  const payIntro = payment.intro ? (zh && payment.preset === "invoice_14" ? T.noSplit : payment.intro) : "";

  const termsSource = zh ? (settings.termsTextZh ?? DEFAULT_TERMS_ZH) : (settings.termsText || "");
  const terms = String(termsSource).split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const termItems = terms.map((line) => `<li>${esc(line)}</li>`).join("");
  const bankText = zh ? (settings.bankTextZh ?? DEFAULT_BANK_ZH) : settings.bankText;
  const introText = zh ? (settings.introThanksZh ?? DEFAULT_INTRO_ZH) : settings.introThanks;
  const validityText = zh ? (settings.validitySentenceZh ?? DEFAULT_VALIDITY_ZH) : settings.validitySentence;

  const addressBlock = [
    `<div><b>${esc(T.customer)}</b><br>${esc(quote.clientName?.trim() || "—")}</div>`,
    quote.clientEmail?.trim() ? `<div><b>${esc(T.email)}</b><br>${esc(quote.clientEmail.trim())}</div>` : "",
    `<div><b>${esc(T.address)}</b><br>${blocks(address || "—")}</div>`,
    showProject ? `<div><b>${esc(T.project)}</b><br>${blocks(project)}</div>` : ""
  ].filter(Boolean).join("");

  return `<article class="doc xero${zh ? " doc-zh" : ""}" lang="${zh ? "zh-Hans" : "en"}">
    <table class="sheet">
      <thead>
        <tr><td>
          <div class="run-head">
            <img src="${esc(logoSrc(settings))}" alt="Momo Interior">
            <div>
              <strong>MOMO INTERIOR</strong>
              <div>${esc(oneLine(settings.letterhead))}</div>
              <div>UEN ${esc(settings.uen || "53416306L")}</div>
            </div>
          </div>
        </td></tr>
      </thead>
      <tfoot>
        <tr><td>
          <div class="run-foot">
            <div>MOMO INTERIOR · ${esc(oneLine(settings.letterhead))}</div>
            <div>${esc(settings.eoeText || "E.&O.E.")} · ${esc(T.uenNo)}: ${esc(settings.uen || "53416306L")} <span class="screen-only">· ${esc(T.pageNote)}</span></div>
          </div>
        </td></tr>
      </tfoot>
      <tbody>
        <tr><td>
          <h1 class="doc-title">${esc(T.title)}</h1>
          <div class="meta">
            <div class="meta-left">${addressBlock}</div>
            <div class="meta-right">
              <div><b>${esc(T.quoteNo)}</b><br>${esc(quote.quoteNumber || "—")}</div>
              <div><b>${esc(T.date)}</b><br>${esc(fmtDate(quote.jobDate) || "—")}</div>
              <div><b>${esc(T.validUntil)}</b><br>${esc(validUntil || "—")}</div>
              <div><b>${esc(T.paymentDue)}</b><br>${esc(dueText)}</div>
              <div><b>${esc(T.inCharge)}</b><br>${esc(settings.inCharge || "Simon Bong")}</div>
            </div>
          </div>
          <h2>${esc(re)}</h2>
          <p class="lead">${introHtml(introText)}</p>
          <p class="lead">${esc(validityText || "")}</p>
          <div class="xwrap">
          <table class="xtable">
            <colgroup>
              <col class="c-no"><col class="c-desc">${showRoom ? `<col class="c-room">` : ""}<col class="c-qty"><col class="c-unit"><col class="c-rate"><col class="c-amt">
            </colgroup>
            <thead>
              <tr><th>${esc(T.no)}</th><th>${esc(T.description)}</th>${showRoom ? `<th>${esc(T.room)}</th>` : ""}<th class="n">${esc(T.qty)}</th><th>${esc(T.unit)}</th><th class="n">${esc(T.rate)}</th><th class="n">${esc(T.amount)}</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          </div>
          <div class="totals">
            <div class="tot"><span>${esc(T.subtotal)}</span><span>${moneyPlain(totals.subtotal)}</span></div>
            ${discountRow}
            ${rebateRow}
            <div class="tot final"><span>${esc(T.total)}</span><span>${moneyPlain(docTotal)}</span></div>
          </div>
          ${tbcNote}
          <section class="terms-block">
            <h3>${esc(T.paymentTerms)}</h3>
            ${payIntro ? `<p>${esc(payIntro)}</p>` : ""}
            ${stageBlock}
            ${payList}
            ${payment.preset !== "invoice_14" && !payment.intro ? `<p class="pay-due">${esc(T.eachInvoice)}</p>` : ""}
            ${payWarning}
            ${totals.unpricedCount ? `<p>${esc(T.onlyRated)}</p>` : ""}
            <div class="keep"><h3>${esc(T.howToPay)}</h3>
            <p>${blocks(bankText)}</p></div>
            <h3>${esc(T.toNote)}</h3>
            <ol class="notes">${termItems}</ol>
          </section>
          <section class="sign-block">
            <div class="sign-col">
              <div class="sign-space"></div>
              <div class="sign-line"></div>
              <div class="sign-label">${esc(T.sigCustomer)}</div>
              <div class="sign-field">${esc(T.name)}</div>
              <div class="sign-field">${esc(T.sigDate)}</div>
            </div>
            <div class="sign-col">
              <div class="sign-space"></div>
              <div class="sign-line"></div>
              <div class="sign-label">${esc(T.sigCompany)}</div>
              <div class="sign-field">${esc(T.name)} ${esc(settings.inCharge || "Simon Bong")}</div>
              <div class="sign-field">${esc(T.sigDate)}</div>
            </div>
          </section>
        </td></tr>
      </tbody>
    </table>
  </article>`;
}

export function invoiceHtml(quote, byId, settings, lang = "en", stageIndex = 0, invoiceDate) {
  const zh = lang === "zh";
  const T = invoiceText(lang);
  const fmtDate = (iso) => (zh ? formatDateZh(iso) : formatDate(iso));
  const model = buildInvoiceModel(quote, byId, lang, stageIndex, invoiceDate);
  if (!model) return `<article class="doc"><p>${zh ? "没有这一期发票。" : "That invoice stage was not found."}</p></article>`;

  const clientAddress = quote.clientAddress?.trim() || "";
  const project = quote.projectAddress?.trim() || "";
  const showProject = project && project.toLowerCase() !== clientAddress.toLowerCase();
  const address = clientAddress || project;
  const bankText = zh ? (settings.bankTextZh ?? DEFAULT_BANK_ZH) : settings.bankText;
  const addressBlock = [
    `<div><b>${esc(T.customer)}</b><br>${esc(quote.clientName?.trim() || "—")}</div>`,
    quote.clientEmail?.trim() ? `<div><b>${esc(T.email)}</b><br>${esc(quote.clientEmail.trim())}</div>` : "",
    `<div><b>${esc(T.address)}</b><br>${blocks(address || "—")}</div>`,
    showProject ? `<div><b>${esc(T.project)}</b><br>${blocks(project)}</div>` : ""
  ].filter(Boolean).join("");

  return `<article class="doc xero invoice-doc${zh ? " doc-zh" : ""}" lang="${zh ? "zh-Hans" : "en"}">
    <table class="sheet">
      <thead>
        <tr><td>
          <div class="run-head">
            <img src="${esc(logoSrc(settings))}" alt="Momo Interior">
            <div>
              <strong>MOMO INTERIOR</strong>
              <div>${esc(oneLine(settings.letterhead))}</div>
              <div>UEN ${esc(settings.uen || "53416306L")}</div>
            </div>
          </div>
        </td></tr>
      </thead>
      <tfoot>
        <tr><td>
          <div class="run-foot">
            <div>MOMO INTERIOR · ${esc(oneLine(settings.letterhead))}</div>
            <div>${esc(settings.eoeText || "E.&O.E.")} · ${esc(T.uenNo)}: ${esc(settings.uen || "53416306L")} <span class="screen-only">· ${esc(T.pageNote)}</span></div>
          </div>
        </td></tr>
      </tfoot>
      <tbody>
        <tr><td>
          <h1 class="doc-title">${esc(T.title)}</h1>
          <div class="meta">
            <div class="meta-left">${addressBlock}</div>
            <div class="meta-right">
              <div><b>${esc(T.invoiceNo)}</b><br>${esc(model.invoiceNumber)}</div>
              <div><b>${esc(T.invoiceDate)}</b><br>${esc(fmtDate(model.invoiceDate) || "—")}</div>
              <div><b>${esc(T.dueDate)}</b><br>${esc(fmtDate(model.dueDate) || "—")}</div>
              <div><b>${esc(T.quoteRef)}</b><br>${esc(quote.quoteNumber || "—")}</div>
              <div><b>${esc(T.inCharge)}</b><br>${esc(settings.inCharge || "Simon Bong")}</div>
            </div>
          </div>
          <p class="lead">${esc(T.against(quote.quoteNumber || "—"))}</p>
          <p class="lead">${esc(T.stageOf(model.stageNo, model.stageCount))}. ${esc(T.dueIn14)}</p>
          <div class="xwrap">
          <table class="xtable">
            <colgroup>
              <col class="c-desc"><col class="c-qty"><col class="c-amt">
            </colgroup>
            <thead>
              <tr><th>${esc(T.description)}</th><th class="n">${esc(T.percent)}</th><th class="n">${esc(T.amount)}</th></tr>
            </thead>
            <tbody>
              <tr class="work">
                <td class="desc">${esc(model.stage.text)}</td>
                <td class="n">${esc(String(model.stage.percent))}</td>
                <td class="n">${moneyPlain(model.thisAmount)}</td>
              </tr>
            </tbody>
          </table>
          </div>
          <div class="totals">
            <div class="tot"><span>${esc(T.contractSum)}</span><span>${moneyPlain(model.contractSum)}</span></div>
            <div class="tot"><span>${esc(T.previously)}</span><span>${moneyPlain(model.previously)}</span></div>
            <div class="tot"><span>${esc(T.thisInvoice)}</span><span>${moneyPlain(model.thisAmount)}</span></div>
            <div class="tot"><span>${esc(T.noTax)}</span><span>—</span></div>
            <div class="tot final"><span>${esc(T.balance)}</span><span>${moneyPlain(model.remaining)}</span></div>
          </div>
          <section class="terms-block">
            <div class="keep"><h3>${esc(T.howToPay)}</h3>
            <p>${blocks(bankText)}</p></div>
          </section>
          <section class="sign-block">
            <div class="sign-col">
              <div class="sign-space"></div>
              <div class="sign-line"></div>
              <div class="sign-label">${esc(T.sigCompany)}</div>
              <div class="sign-field">${esc(T.name)} ${esc(settings.inCharge || "Simon Bong")}</div>
              <div class="sign-field">${esc(T.sigDate)}</div>
            </div>
          </section>
        </td></tr>
      </tbody>
    </table>
  </article>`;
}
