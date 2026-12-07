import { money, esc, formatDate, todaySGT } from "./format.js";
import { formatDateZh } from "./doc-i18n.js";
import { EXTRA_IDS, PRESETS, bothArea, buildOrder, floorM2, qtyText, wallM2 } from "./materials.js";
import { productName, t, unitLabel } from "./i18n.js";

function field(label, control) {
  return `<label class="field"><span>${label}</span>${control}</label>`;
}

function textInput(bind, value, extra = "") {
  return `<input data-bind="${bind}" value="${esc(value ?? "")}" ${extra}>`;
}

function check(bind, on, label) {
  return `<label class="check"><input type="checkbox" data-bind="${bind}" ${on ? "checked" : ""}> ${label}</label>`;
}

function options(pairs, current) {
  return pairs.map(([value, label]) => `<option value="${esc(value)}"${String(value) === String(current) ? " selected" : ""}>${esc(label)}</option>`).join("");
}

export function currentOrder(state) {
  if (!state.materialJob || !state.materialDefaults || !state.materialProducts) return null;
  return buildOrder(state.materialJob, state.materialDefaults, state.materialProducts, state.supplier || {});
}

function pieceUnit(lang, productId) {
  if (lang === "zh" && String(productId).startsWith("tile")) return "片";
  if (lang === "zh") return "块";
  return "pcs";
}

function rawText(lang, part, productId) {
  const unit = part.rawUnit === "pcs" ? pieceUnit(lang, productId) : t(lang, `raw.${part.rawUnit}`);
  return `${qtyText(part.raw)} ${unit}`;
}

function lineName(lang, products, id) {
  return productName(lang, products.get(id));
}

export function orderPlainText(state) {
  const lang = state.lang || "en";
  const order = currentOrder(state);
  if (!order) return "";
  const supplier = state.supplier || {};
  const lines = [t(lang, "header.order")];
  if (supplier.name) lines.push(`${t(lang, "from")}: ${supplier.name}${supplier.place ? ` (${supplier.place})` : ""}`);
  if (state.materialJob.title) lines.push(state.materialJob.title);
  lines.push("");
  for (const area of order.areas) {
    if (!area.items.length) continue;
    lines.push(`【${area.name}】`);
    if (area.floor) lines.push(`${t(lang, "floor")}: ${qtyText(area.floor)} m²`);
    if (area.wall) lines.push(`${t(lang, "wallArea")}: ${qtyText(area.wall)} m²`);
    for (const item of area.items) {
      lines.push(`${lineName(lang, state.materialProducts, item.productId)}: ${rawText(lang, item, item.productId)}`);
    }
    lines.push("");
  }
  lines.push(t(lang, "order"));
  if (!order.lines.length) lines.push(t(lang, "emptyOrder"));
  for (const line of order.lines) {
    const cost = line.cost == null ? "TBC" : money(line.cost);
    const parts = line.parts.map((part) => `${part.area} ${rawText(lang, part, line.id)}`).join(lang === "zh" ? "，" : ", ");
    lines.push(`${line.quantity} ${unitLabel(lang, line.unit, line.id)} — ${lineName(lang, state.materialProducts, line.id)} — ${cost}`);
    if (parts) lines.push(`  ${parts}`);
    lines.push(`  ${t(lang, line.assumeKey, line.assume)}`);
  }
  lines.push("");
  if (!order.hasPriced) lines.push(t(lang, "emptyOrder"));
  else {
    lines.push(`${t(lang, "subtotal")}: ${money(order.subtotal)}`);
    lines.push(order.transportApplied
      ? `${t(lang, "transport")}: ${money(order.transport)} (${t(lang, "transportYes", { amount: money(supplier.transport_below) })})`
      : `${t(lang, "transport")}: ${t(lang, "transportNone")}`);
    lines.push(`${t(lang, "gstLine", { rate: order.gstRate })}: ${money(order.gst)}`);
    lines.push(`${t(lang, "grand")}: ${money(order.grand)}`);
    if (order.tbcCount) lines.push(t(lang, "tbcNote", { n: order.tbcCount }));
  }
  return lines.join("\n");
}

function totalsHtml(lang, order, supplier) {
  if (!order.hasPriced) {
    return `<p class="mat-result">${esc(t(lang, "emptyOrder"))}</p><p class="fine">${esc(t(lang, "tbcNote", { n: order.tbcCount }))}</p>`;
  }
  return `<div class="totals">
    <div class="tot"><span>${esc(t(lang, "subtotal"))}</span><span>${money(order.subtotal)}</span></div>
    <div class="tot"><span>${esc(order.transportApplied ? t(lang, "transportYes", { amount: money(supplier.transport_below) }) : t(lang, "transportNone"))}</span><span>${order.transportApplied ? money(order.transport) : "—"}</span></div>
    <div class="tot"><span>${esc(t(lang, "gstLine", { rate: order.gstRate }))}</span><span>${money(order.gst)}</span></div>
    <div class="tot final"><span>${esc(t(lang, "grand"))}</span><span>${money(order.grand)}</span></div>
    ${order.tbcCount ? `<p class="fine">${esc(t(lang, "tbcNote", { n: order.tbcCount }))}</p>` : ""}
  </div>`;
}

function orderTable(lang, order, products) {
  if (!order.lines.length) return `<p>${esc(t(lang, "emptyOrder"))}</p>`;
  const rows = order.lines.map((line) => {
    const parts = line.parts.map((part) => `${esc(part.area)} ${esc(rawText(lang, part, line.id))}`).join("<br>");
    return `<tr>
      <td>${esc(lineName(lang, products, line.id))}<div class="fine">${parts}</div><div class="fine">${esc(t(lang, line.assumeKey, line.assume))}</div>${Number(line.assume?.splices) > 0 ? `<div class="msg bad">${esc(t(lang, "spliceWarn"))}</div>` : ""}</td>
      <td class="amt">${line.quantity} ${esc(unitLabel(lang, line.unit, line.id))}</td>
      <td class="amt">${line.price == null ? "TBC" : money(line.price)}</td>
      <td class="amt">${line.cost == null ? "TBC" : money(line.cost)}</td>
    </tr>`;
  }).join("");
  return `<table class="lines order-table"><thead><tr><th>${esc(t(lang, "order"))}</th><th>${esc(t(lang, "raw.pcs"))}</th><th>S$</th><th>${esc(t(lang, "grand"))}</th></tr></thead><tbody id="mat-order-body">${rows}</tbody></table>`;
}

function areaCard(state, area) {
  const lang = state.lang || "en";
  const units = state.units || "metric";
  const order = currentOrder(state);
  const mine = order?.areas?.find((item) => item.id === area.id);
  const id = area.id;
  const sizes = ["600x600", "600x1200", "900x900", "300x600", "mosaic", "custom"].map((size) => [size, t(lang, `size.${size}`)]);
  const blocks = state.materialDefaults.blocks.map((block) => [block.id, productName(lang, state.materialProducts.get(block.id)) || block.name]);
  const items = (mine?.items || []).map((item) => `<li>${esc(lineName(lang, state.materialProducts, item.productId))}: ${esc(rawText(lang, item, item.productId))}<div class="fine">${esc(t(lang, item.assumeKey, item.assume))}</div></li>`).join("");
  const floor = floorM2(area, units);
  const wall = wallM2(area, units);
  return `<article class="card" id="area-${esc(id)}">
    <div class="rate-head">
      <h2>${esc(area.name || t(lang, `preset.${area.preset}`))}</h2>
      <span class="row-actions">
        <button type="button" class="btn small" data-action="dup-area" data-id="${esc(id)}">${esc(t(lang, "duplicate"))}</button>
        <button type="button" class="btn small danger" data-action="remove-area" data-id="${esc(id)}">${esc(t(lang, "remove"))}</button>
      </span>
    </div>
    ${field(t(lang, "areaName"), textInput(`area.${id}.name`, area.name))}
    <h3>${esc(t(lang, "floor"))}</h3>
    ${field(t(lang, "by"), `<select data-bind="area.${id}.floorMode">${options([["lw", t(lang, "byLw")], ["area", t(lang, "byArea")]], area.floorMode)}</select>`)}
    ${area.floorMode === "area"
      ? field(units === "imperial" ? t(lang, "floorAreaFt") : t(lang, "floorArea"), textInput(`area.${id}.floorArea`, area.floorArea, "inputmode=\"decimal\""))
      : `<div class="grid-2">${field(units === "imperial" ? t(lang, "lengthFt") : t(lang, "length"), textInput(`area.${id}.floorL`, area.floorL, "inputmode=\"decimal\""))}${field(units === "imperial" ? t(lang, "widthFt") : t(lang, "width"), textInput(`area.${id}.floorW`, area.floorW, "inputmode=\"decimal\""))}</div>`}
    <h3>${esc(t(lang, "wallBy"))}</h3>
    <div class="field"><select data-bind="area.${id}.wallMode">${options([["perimeter", t(lang, "byPerimeter")], ["area", t(lang, "byArea")]], area.wallMode)}</select></div>
    ${field(units === "imperial" ? t(lang, "wallHeightFt") : t(lang, "wallHeight"), textInput(`area.${id}.wallHeight`, area.wallHeight, "inputmode=\"decimal\""))}
    ${area.wallMode === "area"
      ? field(units === "imperial" ? t(lang, "wallAreaFt") : t(lang, "wallArea"), textInput(`area.${id}.wallArea`, area.wallArea, "inputmode=\"decimal\""))
      : field(units === "imperial" ? t(lang, "perimeterFt") : t(lang, "perimeter"), textInput(`area.${id}.wallPerimeter`, area.wallPerimeter, "inputmode=\"decimal\""))}
    <button type="button" class="btn small" data-action="use-perimeter" data-id="${esc(id)}">${esc(t(lang, "usePerimeter"))}</button>
    ${field(units === "imperial" ? t(lang, "openingsFt") : t(lang, "openings"), textInput(`area.${id}.openings`, area.openings, "inputmode=\"decimal\""))}
    <p class="fine">${floor ? `${esc(t(lang, "floor"))} ${esc(bothArea(floor))}. ` : ""}${wall != null ? `${esc(t(lang, "wallArea"))} ${esc(bothArea(wall))}.` : ""}</p>
    <h3>${esc(t(lang, "works"))}</h3>
    <div class="choice-list">
      ${check(`area.${id}.floorTile`, area.floorTile, t(lang, "work.floorTile"))}
      ${check(`area.${id}.wallTile`, area.wallTile, t(lang, "work.wallTile"))}
      ${check(`area.${id}.screed`, area.screed, t(lang, "work.screed"))}
      ${check(`area.${id}.waterproof`, area.waterproof, t(lang, "work.waterproof"))}
      ${check(`area.${id}.blockWall`, area.blockWall, t(lang, "work.block"))}
      ${check(`area.${id}.plaster`, area.plaster, t(lang, "work.plaster"))}
      ${check(`area.${id}.selfLevel`, area.selfLevel, t(lang, "work.self"))}
    </div>
    ${area.floorTile ? field(t(lang, "floorTileSize"), `<select data-bind="area.${id}.floorSize">${options(sizes, area.floorSize)}</select>`) : ""}
    ${area.floorTile && area.floorSize === "custom" ? `<div class="grid-2">${field(t(lang, "customL"), textInput(`area.${id}.customFloorL`, area.customFloorL, "inputmode=\"decimal\""))}${field(t(lang, "customW"), textInput(`area.${id}.customFloorW`, area.customFloorW, "inputmode=\"decimal\""))}</div>` : ""}
    ${area.wallTile ? field(t(lang, "wallTileSize"), `<select data-bind="area.${id}.wallSize">${options(sizes, area.wallSize)}</select>`) : ""}
    ${area.wallTile && area.wallSize === "custom" ? `<div class="grid-2">${field(t(lang, "customL"), textInput(`area.${id}.customWallL`, area.customWallL, "inputmode=\"decimal\""))}${field(t(lang, "customW"), textInput(`area.${id}.customWallW`, area.customWallW, "inputmode=\"decimal\""))}</div>` : ""}
    ${(area.floorTile || area.wallTile) ? field(t(lang, "colour"), `<select data-bind="area.${id}.adhesiveColour">${options([["grey", t(lang, "grey")], ["white", t(lang, "white")]], area.adhesiveColour)}</select>`) : ""}
    ${area.screed ? field(t(lang, "screedThk"), textInput(`area.${id}.screedThickness`, area.screedThickness, "inputmode=\"decimal\"")) : ""}
    ${area.screed ? check(`area.${id}.w1`, area.w1, t(lang, "work.w1")) : ""}
    ${area.waterproof ? `${field(t(lang, "upturn"), textInput(`area.${id}.upturn`, area.upturn, "inputmode=\"decimal\""))}<div class="row-actions"><button type="button" class="btn small" data-action="set-upturn" data-id="${esc(id)}" data-mm="300">${esc(t(lang, "up300"))}</button><button type="button" class="btn small" data-action="set-upturn" data-id="${esc(id)}" data-mm="1800">${esc(t(lang, "up1800"))}</button></div>${check(`area.${id}.wpScreed`, area.wpScreed, t(lang, "work.wpScreed"))}${area.wpScreed ? field(t(lang, "wpThk"), textInput(`area.${id}.wpScreedThickness`, area.wpScreedThickness, "inputmode=\"decimal\"")) : ""}` : ""}
    ${area.blockWall ? `${field(t(lang, "block"), `<select data-bind="area.${id}.block">${options(blocks, area.block)}</select>`)}${field(t(lang, "mesh"), `<select data-bind="area.${id}.meshWidth">${options([["2", t(lang, "mesh2")], ["4", t(lang, "mesh4")]], area.meshWidth)}</select>`)}` : ""}
    ${area.plaster ? `${field(t(lang, "finish"), `<select data-bind="area.${id}.finish">${options([["plaster", t(lang, "finish.plaster")], ["render", t(lang, "finish.render")], ["skim", t(lang, "finish.skim")], ["site", t(lang, "finish.site")]], area.finish)}</select>`)}<div class="grid-2">${field(t(lang, "sides"), `<select data-bind="area.${id}.finishSides">${options([["1", t(lang, "side1")], ["2", t(lang, "side2")]], area.finishSides)}</select>`)}${field(t(lang, "finishThk"), textInput(`area.${id}.finishThickness`, area.finishThickness, "inputmode=\"decimal\" placeholder=\"" + esc(t(lang, "finishThk")) + "\""))}</div>` : ""}
    ${area.selfLevel ? field(t(lang, "selfThk"), textInput(`area.${id}.selfLevelThickness`, area.selfLevelThickness, "inputmode=\"decimal\"")) : ""}
    <h3>${esc(t(lang, "drains"))}</h3>
    <div class="grid-2">
      ${field("4\" AA", textInput(`area.${id}.drain4`, area.drain4, "inputmode=\"decimal\""))}
      ${field("5\" AA", textInput(`area.${id}.drain5`, area.drain5, "inputmode=\"decimal\""))}
      ${field("6\" AA", textInput(`area.${id}.drain6`, area.drain6, "inputmode=\"decimal\""))}
      ${field(lang === "zh" ? "6寸不锈钢盖" : "6\" S/S grating", textInput(`area.${id}.grating6`, area.grating6, "inputmode=\"decimal\""))}
      ${field(t(lang, "junctions"), textInput(`area.${id}.junctions`, area.junctions, "inputmode=\"decimal\""))}
      ${field(t(lang, "corners"), textInput(`area.${id}.corners`, area.corners, "inputmode=\"decimal\""))}
      ${field(t(lang, "doorways"), textInput(`area.${id}.doorways`, area.doorways, "inputmode=\"decimal\""))}
      ${field(t(lang, "windows"), textInput(`area.${id}.windows`, area.windows, "inputmode=\"decimal\""))}
      ${field(t(lang, "lintelQty"), textInput(`area.${id}.lintels`, area.lintels, "inputmode=\"decimal\""))}
      ${field("10 ft × 3/8\"", textInput(`area.${id}.steel38`, area.steel38, "inputmode=\"decimal\""))}
      ${field("10 ft × 12 mm", textInput(`area.${id}.steel12`, area.steel12, "inputmode=\"decimal\""))}
    </div>
    <div class="grid-2">
      ${field(lang === "zh" ? "接头高度，留空用墙高" : "Tie height, blank uses wall height", textInput(`area.${id}.tieHeight`, area.tieHeight, "inputmode=\"decimal\""))}
      ${field(lang === "zh" ? "阳角高度，留空用墙高" : "Corner height, blank uses wall height", textInput(`area.${id}.cornerHeight`, area.cornerHeight, "inputmode=\"decimal\""))}
      ${field(lang === "zh" ? "门高" : "Door height", textInput(`area.${id}.doorHeight`, area.doorHeight, "inputmode=\"decimal\""))}
      ${field(lang === "zh" ? "门宽" : "Door width", textInput(`area.${id}.doorWidth`, area.doorWidth, "inputmode=\"decimal\""))}
      ${field(lang === "zh" ? "窗高" : "Window height", textInput(`area.${id}.windowHeight`, area.windowHeight, "inputmode=\"decimal\""))}
      ${field(lang === "zh" ? "窗宽" : "Window width", textInput(`area.${id}.windowWidth`, area.windowWidth, "inputmode=\"decimal\""))}
    </div>
    ${check(`area.${id}.doorHead`, area.doorHead, t(lang, "doorHead"))}
    ${check(`area.${id}.protect`, area.protect, t(lang, "protect"))}
    ${area.protect ? `<div class="grid-2">${field(lang === "zh" ? "保护面积，留空用地板" : "Area to protect, blank uses the floor", textInput(`area.${id}.protectArea`, area.protectArea, "inputmode=\"decimal\""))}${field(lang === "zh" ? "美纹胶长度，留空自动算" : "Tape length, blank calculates it", textInput(`area.${id}.tapeOverride`, area.tapeOverride, "inputmode=\"decimal\""))}</div>` : ""}
    <div class="row-actions">
      <button type="button" class="btn small" data-action="add-trim" data-id="${esc(id)}" data-material="copper">${esc(t(lang, "addTrim"))} · ${lang === "zh" ? "铜条" : "copper"}</button>
      <button type="button" class="btn small" data-action="add-trim" data-id="${esc(id)}" data-material="ss">${esc(t(lang, "addTrim"))} · ${lang === "zh" ? "不锈钢" : "S/S"}</button>
    </div>
    ${(area.trims || []).map((trim) => `<div class="grid-pay">
      <input data-bind="trim.${id}.${trim.id}.count" inputmode="decimal" value="${esc(trim.count)}" aria-label="count">
      <input data-bind="trim.${id}.${trim.id}.length" inputmode="decimal" value="${esc(trim.length)}" aria-label="${esc(t(lang, "trimLen"))}">
      <button type="button" class="btn small" data-action="remove-trim" data-id="${esc(id)}" data-trim="${esc(trim.id)}">${esc(t(lang, "remove"))}</button>
    </div>`).join("")}
    <h3>${esc(t(lang, "perArea"))}</h3>
    <div id="area-lines-${esc(id)}">${items ? `<ul class="area-list">${items}</ul><p class="fine">${esc(t(lang, "combinedNote"))}</p>` : `<p class="fine">${esc(t(lang, "none"))}</p>`}</div>
  </article>`;
}

function setting(lang, key, labelKey, step = "decimal") {
  return field(t(lang, labelKey), textInput(`set.${key}`, "", `data-setting="${key}" inputmode="${step}"`));
}

export function materialsScreen(state) {
  const lang = state.lang || "en";
  const job = state.materialJob;
  if (!job) return "";
  const order = currentOrder(state);
  const supplier = state.supplier || {};
  const s = job.settings;
  const numField = (key, label) => field(label, textInput(`set.${key}`, s[key], "inputmode=\"decimal\""));
  const extras = EXTRA_IDS.map((id) => {
    const product = state.materialProducts.get(id);
    if (!product) return "";
    const price = product.price == null ? "TBC" : money(product.price);
    return field(`${productName(lang, product)} · ${price}`, textInput(`extra.${id}`, job.extras?.[id] || "", "inputmode=\"decimal\" placeholder=\"0\""));
  }).join("");
  const prices = [...state.materialProducts.values()].map((product) => `<label class="size-row"><span>${esc(productName(lang, product))} ${product.price == null ? `<em class="badge bad">TBC</em>` : `<em class="badge ok">${money(product.price)}</em>`}</span><input data-bind="matprice.${esc(product.id)}" inputmode="decimal" value="${product.price == null ? "" : esc(String(product.price))}" placeholder="S$" aria-label="${esc(productName(lang, product))}"></label>`).join("");
  return `    <div class="lang-toggle">
      <button type="button" class="chip ${lang === "en" ? "on" : ""}" data-action="set-lang" data-lang="en">EN</button>
      <button type="button" class="chip ${lang === "zh" ? "on" : ""}" data-action="set-lang" data-lang="zh">中文</button>
      <button type="button" class="chip ${(state.units || "metric") === "metric" ? "on" : ""}" data-action="set-units" data-units="metric">${esc(t(lang, "unitsMetric"))}</button>
      <button type="button" class="chip ${state.units === "imperial" ? "on" : ""}" data-action="set-units" data-units="imperial">${esc(t(lang, "unitsImperial"))}</button>
    </div>
    <p>${esc(t(lang, "intro"))}</p>
    ${field(t(lang, "jobLabel"), textInput("job.title", job.title))}
    <div class="jump">
      ${PRESETS.map((preset) => `<button type="button" class="chip" data-action="add-area" data-preset="${preset}">${esc(t(lang, "add"))}: ${esc(t(lang, `preset.${preset}`))}</button>`).join("")}
    </div>
    ${job.areas.map((area) => areaCard(state, area)).join("") || `<section class="card empty"><p>${esc(t(lang, "emptyOrder"))}</p></section>`}
    <details class="card">
      <summary><h2 style="display:inline">${esc(t(lang, "coverage"))}</h2></summary>
      <p class="fine">${esc(t(lang, "coverageNote"))}</p>
      ${numField("screed_m2_per_10mm_per_bag", t(lang, "source.screed"))}
      ${numField("screed_thickness_mm", t(lang, "screedThk"))}
      ${numField("adhesive_bed_mm", t(lang, "source.adhesive"))}
      ${numField("grout_joint_width_mm", t(lang, "source.grout"))}
      ${numField("k11_m2_per_set", t(lang, "source.k11"))}
      ${numField("q104_m2_per_set", t(lang, "source.q104"))}
      ${field(t(lang, "work.waterproof"), `<select data-bind="set.membrane">${options([["wp-k11", productName(lang, state.materialProducts.get("wp-k11"))], ["wp-q104", productName(lang, state.materialProducts.get("wp-q104"))]], s.membrane)}</select>`)}
      ${numField("plaster_kg_per_m2_per_mm", t(lang, "source.plaster"))}
      ${numField("render_kg_per_m2_per_mm", t(lang, "source.render"))}
      ${numField("s11_m2_per_bag", t(lang, "source.s11"))}
      ${numField("self_level_kg_per_m2_per_mm", t(lang, "source.self"))}
      ${field(lang === "zh" ? "阳角条长度" : "Corner bead length", `<select data-bind="set.bead_length_m">${options([["2", "2.0 m"], ["2.4", "2.4 m"], ["3", "3.0 m"]], s.bead_length_m)}</select>`)}
      ${numField("tile_wastage_percent", "Tile / 瓷砖 %")}
      ${numField("block_wastage_percent", "Block / 砖 %")}
      <button type="button" class="btn small" data-action="reset-coverage">${esc(t(lang, "resetCoverage"))}</button>
    </details>
    <section class="card" id="mat-extras">
      <h2>${esc(t(lang, "extras"))}</h2>
      <p class="fine">${esc(t(lang, "extrasNote"))}</p>
      ${extras}
    </section>
    <section class="card" id="mat-order">
      <h2>${esc(t(lang, "order"))}</h2>
      <div class="row-actions">
        <button type="button" class="btn primary" data-action="copy-order">${esc(t(lang, "copy"))}</button>
        <button type="button" class="btn" data-action="print-order">${esc(t(lang, "print"))}</button>
        <button type="button" class="btn" data-action="reset-material-job">${esc(t(lang, "clear"))}</button>
      </div>
      <div id="mat-order-wrap">${orderTable(lang, order, state.materialProducts)}</div>
      <div id="mat-total">${totalsHtml(lang, order, supplier)}</div>
    </section>
    <details class="card">
      <summary><h2 style="display:inline">${esc(t(lang, "prices"))}</h2></summary>
      <p class="fine">${esc(supplier.name || "")}${supplier.place ? ` · ${esc(supplier.place)}` : ""}. ${esc(t(lang, "pricesNote"))}</p>
      <div class="grid-2">
        ${field(t(lang, "supplier"), textInput("supplier.name", supplier.name || ""))}
        ${field(t(lang, "gst"), textInput("supplier.gst_percent", supplier.gst_percent, "inputmode=\"decimal\""))}
        ${field(t(lang, "transportFee"), textInput("supplier.transport_fee", supplier.transport_fee, "inputmode=\"decimal\""))}
        ${field(t(lang, "transportBelow"), textInput("supplier.transport_below", supplier.transport_below, "inputmode=\"decimal\""))}
      </div>
      ${prices}
      <div class="row-actions">
        <button type="button" class="btn small" data-action="export-materials">${esc(t(lang, "exportPrices"))}</button>
        <button type="button" class="btn small" data-action="import-materials">${esc(t(lang, "importPrices"))}</button>
        <button type="button" class="btn small" data-action="reset-material-prices">${esc(t(lang, "clearPrices"))}</button>
      </div>
      <input id="import-materials-file" type="file" accept="application/json,.json" hidden>
    </details>`;
}

export function paintMaterialResults(state) {
  if (state.route !== "materials" || !state.materialJob) return;
  const lang = state.lang || "en";
  const order = currentOrder(state);
  if (!order) return;
  const wrap = document.getElementById("mat-order-wrap");
  if (wrap) wrap.innerHTML = orderTable(lang, order, state.materialProducts);
  const total = document.getElementById("mat-total");
  if (total) total.innerHTML = totalsHtml(lang, order, state.supplier || {});
  const live = document.getElementById("mat-live-total");
  if (live) live.textContent = order.hasPriced ? money(order.grand) : "TBC";
  for (const area of order.areas) {
    const node = document.getElementById(`area-lines-${area.id}`);
    if (!node) continue;
    const items = area.items.map((item) => `<li>${esc(lineName(lang, state.materialProducts, item.productId))}: ${esc(rawText(lang, item, item.productId))}<div class="fine">${esc(t(lang, item.assumeKey, item.assume))}</div></li>`).join("");
    node.innerHTML = items
      ? `<ul class="area-list">${items}</ul><p class="fine">${esc(t(lang, "combinedNote"))}</p>`
      : `<p class="fine">${esc(t(lang, "none"))}</p>`;
  }
}

export function materialPrintHtml(state) {
  const lang = state.lang || "en";
  const zh = lang === "zh";
  const order = currentOrder(state);
  if (!order) return "";
  const supplier = state.supplier || {};
  const products = state.materialProducts;
  const today = todaySGT();
  const H = zh
    ? { no: "编号", item: "材料", area: "区域", qty: "数量", unit: "单位", rate: "单价 (S$)", amt: "金额 (S$)", date: "日期", job: "工程", byArea: "各区域用量", tbc: "待定" }
    : { no: "No.", item: "Description", area: "Area", qty: "Qty", unit: "Unit", rate: "Unit Rate (S$)", amt: "Amount (S$)", date: "Date", job: "Job", byArea: "Quantities by area", tbc: "TBC" };
  const plain = (n) => money(n).replace("S$", "");
  const rows = order.lines.map((line, i) => {
    const parts = line.parts.map((part) => `${esc(part.area)} · ${esc(rawText(lang, part, line.id))}`).join("<br>");
    const warn = Number(line.assume?.splices) > 0 ? `<div class="work-detail bad">${esc(t(lang, "spliceWarn"))}</div>` : "";
    return `<tr class="work">
      <td class="num">${i + 1}</td>
      <td class="desc">${esc(lineName(lang, products, line.id))}<div class="work-detail">${esc(t(lang, line.assumeKey, line.assume))}</div>${warn}</td>
      <td class="room-cell">${parts}</td>
      <td class="n">${esc(String(line.quantity))}</td>
      <td class="unit">${esc(unitLabel(lang, line.unit, line.id))}</td>
      <td class="n">${line.price == null ? H.tbc : plain(line.price)}</td>
      <td class="n">${line.cost == null ? H.tbc : plain(line.cost)}</td>
    </tr>`;
  }).join("") || `<tr class="work"><td colspan="7">${esc(t(lang, "emptyOrder"))}</td></tr>`;

  const totals = order.hasPriced
    ? `<div class="totals">
        <div class="tot"><span>${esc(t(lang, "subtotal"))}</span><span>${plain(order.subtotal)}</span></div>
        <div class="tot"><span>${esc(order.transportApplied ? t(lang, "transportYes", { amount: money(supplier.transport_below) }) : t(lang, "transportNone"))}</span><span>${order.transportApplied ? plain(order.transport) : "—"}</span></div>
        <div class="tot"><span>${esc(t(lang, "gstLine", { rate: order.gstRate }))}</span><span>${plain(order.gst)}</span></div>
        <div class="tot final"><span>${esc(t(lang, "grand"))} (S$)</span><span>${plain(order.grand)}</span></div>
      </div>${order.tbcCount ? `<p class="fine">${esc(t(lang, "tbcNote", { n: order.tbcCount }))}</p>` : ""}`
    : `<p>${esc(t(lang, "emptyOrder"))}</p>`;

  const areaRows = order.areas.filter((area) => area.items.length).map((area) => {
    const size = [area.floor ? `${esc(t(lang, "floor"))} ${esc(qtyText(area.floor))} m²` : "", area.wall ? `${esc(t(lang, "wallArea"))} ${esc(qtyText(area.wall))} m²` : ""].filter(Boolean).join(" · ");
    const head = `<tr class="sec"><td colspan="4">${esc(area.name)}${size ? ` <span class="sec-note">— ${size}</span>` : ""}</td></tr>`;
    const items = area.items.map((item, i) => {
      const unit = item.rawUnit === "pcs" ? pieceUnit(lang, item.productId) : t(lang, `raw.${item.rawUnit}`);
      return `<tr class="work"><td class="num">${i + 1}</td><td class="desc">${esc(lineName(lang, products, item.productId))}</td><td class="n">${esc(qtyText(item.raw))}</td><td class="unit">${esc(unit)}</td></tr>`;
    }).join("");
    return head + items;
  }).join("");

  return `<article class="doc xero${zh ? " doc-zh" : ""}" lang="${zh ? "zh-Hans" : "en"}">
    <div class="run-head">
      <div><strong>MOMO INTERIOR</strong></div>
    </div>
    <h1 class="doc-title">${esc(t(lang, "header.order"))}</h1>
    <div class="meta">
      <div class="meta-left">
        ${supplier.name ? `<div><b>${esc(t(lang, "from"))}</b><br>${esc(supplier.name)}${supplier.place ? ` (${esc(supplier.place)})` : ""}</div>` : ""}
        ${state.materialJob.title ? `<div><b>${esc(H.job)}</b><br>${esc(state.materialJob.title)}</div>` : ""}
      </div>
      <div class="meta-right"><div><b>${esc(H.date)}</b><br>${esc(zh ? formatDateZh(today) : formatDate(today))}</div></div>
    </div>
    <div class="xwrap"><table class="xtable">
      <colgroup><col class="c-no"><col class="c-desc"><col class="c-area"><col class="c-qty"><col class="c-unit"><col class="c-rate"><col class="c-amt"></colgroup>
      <thead><tr><th>${H.no}</th><th>${H.item}</th><th>${H.area}</th><th class="n">${H.qty}</th><th>${H.unit}</th><th class="n">${H.rate}</th><th class="n">${H.amt}</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    ${totals}
    ${areaRows ? `<h2 class="by-area">${esc(H.byArea)}</h2>
    <div class="xwrap"><table class="xtable">
      <colgroup><col class="c-no"><col class="c-desc"><col class="c-qty"><col class="c-unit"></colgroup>
      <thead><tr><th>${H.no}</th><th>${H.item}</th><th class="n">${H.qty}</th><th>${H.unit}</th></tr></thead>
      <tbody>${areaRows}</tbody>
    </table></div>` : ""}
  </article>`;
}

export function liveTotalText(state) {
  const order = currentOrder(state);
  if (!order || !order.hasPriced) return "TBC";
  return money(order.grand);
}
