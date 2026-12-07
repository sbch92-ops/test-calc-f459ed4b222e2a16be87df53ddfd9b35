import { DEFAULT_TERMS_ZH_LIST } from "./terms-default.js";
// Words for the printed quotation, in English and Simplified Chinese.
// The document language is separate from the app language switch.

export function effectiveDocLang(state) {
  return state?.docLang || state?.lang || "en";
}

export const DEFAULT_TERMS_ZH = DEFAULT_TERMS_ZH_LIST.join("\n");

export const DEFAULT_BANK_ZH = [
  "支票请划线，抬头请写 MOMO INTERIOR。",
  "大华银行（UOB）活期账户：（请在设置中填写）",
  "PayNow：（请在设置中填写）",
  "付款只接受银行转账。若以现金付款或付款给他人，Momo Interior 概不负责。"
].join("\n");

export const DEFAULT_INTRO_ZH = "感谢您向 MOMO INTERIOR 索取报价。请查阅根据您的要求准备的报价单。";
export const DEFAULT_VALIDITY_ZH = "本报价单有效期为 30 天，并以现场情况及实测尺寸为准。任何额外及／或更改工程的要求，将另行收费。";

export const PAYMENT_TERM_TEXT_ZH = {
  p10_30_30_20_10: "10% 订金（确认后）\n30% 进度款（开工时）\n30% 进度款（施工中期）\n20% 完工款（完工时）\n10% 尾款（缺陷检查后交付）",
  p10_40_40_10: "10% 订金（确认后）\n40% 进度款\n40% 进度款\n10% 尾款（完工后）"
};

const SECTION_ZH = {
  A: "拆除工程",
  B: "材料供应",
  C: "砌砖工程（人工，不含瓷砖及材料）",
  D: "铺砖、批沙及防水工程（人工）",
  E: "隔墙工程",
  F: "其他工程"
};

const ROOM_ZH = {
  "kitchen": "厨房",
  "bathroom": "浴室",
  "bathrooms": "浴室",
  "master bathroom": "主浴室",
  "master bath": "主浴室",
  "common bathroom": "公共浴室",
  "common bath": "公共浴室",
  "toilet": "厕所",
  "bedroom": "睡房",
  "master bedroom": "主卧室",
  "living room": "客厅",
  "living": "客厅",
  "dining": "饭厅",
  "dining room": "饭厅",
  "living / dining": "客厅 / 饭厅",
  "living and dining": "客厅及饭厅",
  "balcony": "阳台",
  "yard": "院子",
  "service yard": "后院（工作阳台）",
  "garden": "花园",
  "corridor": "走廊",
  "entrance": "玄关",
  "study": "书房",
  "whole house": "全屋",
  "whole unit": "全屋"
};

const UNIT_ZH = {
  psf: "平方尺",
  m2: "平方米",
  lot: "批",
  linear_ft: "英尺（长）",
  unit: "件",
  set: "套",
  package: "组",
  bathroom: "间浴室"
};

export const DOC_TEXT = {
  en: {
    title: "Quotation",
    customer: "Customer",
    email: "Email",
    address: "Address",
    project: "Project / site",
    quoteNo: "Quotation number",
    date: "Date",
    validUntil: "Valid until",
    paymentDue: "Payment due",
    inCharge: "In charge",
    re: (job) => (job ? `RE: Quotation for ${job}` : "RE: Quotation"),
    no: "No.",
    description: "Description",
    room: "Room",
    qty: "Qty",
    unit: "Unit",
    rate: "Unit Rate (S$)",
    amount: "Amount (S$)",
    subtotal: "Subtotal",
    subtotalOf: (name) => `Subtotal — ${name}`,
    discount: "Discount",
    rebate: (pct) => `Rebate (${pct}%)`,
    total: "TOTAL (S$)",
    noWork: "No work has been added yet.",
    untitled: "Untitled line",
    tbc: "TBC",
    foc: "F.O.C.",
    kiv: "KIV",
    inclusive: "Inclusive",
    inclIn: (n) => `Incl. in ${n}`,
    noteUnpriced: "Rate to be confirmed. Not in the total.",
    noteInclusive: "Included in the next priced item. Not added to the total.",
    noteFoc: "F.O.C. Not added to the total.",
    noteKiv: "KIV. Not added to the total.",
    tbcNote: "Lines marked TBC are not included in the total. The rate is still to be confirmed.",
    dueWithin: "(within 14 days)",
    dueEach: "Each invoice within 14 days",
    paymentTerms: "Payment terms",
    howToPay: "How to pay",
    toNote: "Client to note",
    onlyRated: "The amounts above use only the lines that already have a rate.",
    eachInvoice: "Each invoice is due within 14 days of the invoice date.",
    noSplit: "There is no progress-payment split. Payment is due within 14 days of the invoice date.",
    sigCustomer: "Customer Signature",
    sigCompany: "For Momo Interior — Authorised Signature",
    name: "Name:",
    sigDate: "Date:",
    uenNo: "UEN. NO",
    pageNote: "Page numbers are added on the saved PDF"
  },
  zh: {
    title: "报价单",
    customer: "致",
    email: "电邮",
    address: "地址",
    project: "工程地点",
    quoteNo: "报价编号",
    date: "日期",
    validUntil: "有效期至",
    paymentDue: "到期日",
    inCharge: "负责人",
    re: (job) => (job ? `事由：${job} 报价` : "事由：报价"),
    no: "序号",
    description: "项目描述",
    room: "区域/房间",
    qty: "数量",
    unit: "单位",
    rate: "单价 (S$)",
    amount: "金额 (S$)",
    subtotal: "小计",
    subtotalOf: (name) => `小计 — ${name}`,
    discount: "折扣",
    rebate: (pct) => `回扣 (${pct}%)`,
    total: "总计 (S$)",
    noWork: "尚未加入任何工程项目。",
    untitled: "未命名项目",
    tbc: "待定",
    foc: "免费",
    kiv: "KIV",
    inclusive: "已包含",
    inclIn: (n) => `已含于 ${n}`,
    noteUnpriced: "单价待确认，未计入总计。",
    noteInclusive: "已包含在下一个有价格的项目内，不另计入总计。",
    noteFoc: "免费，不计入总计。",
    noteKiv: "KIV，不计入总计。",
    tbcNote: "标注「待定」的项目未计入总计，单价仍待确认。",
    dueWithin: "（14 天内）",
    dueEach: "每张发票 14 天内",
    paymentTerms: "付款条件",
    howToPay: "付款方式",
    toNote: "客户须知",
    onlyRated: "以上金额只计算已有单价的项目。",
    eachInvoice: "每张发票须在发票日期起 14 天内付清。",
    noSplit: "不设分期付款。款项须在发票日期起 14 天内付清。",
    sigCustomer: "客户签名",
    sigCompany: "代表 MOMO INTERIOR — 授权签名",
    name: "姓名：",
    sigDate: "日期：",
    uenNo: "UEN 编号",
    pageNote: "存成 PDF 时会自动加上页码"
  }
};

export function docText(lang) {
  return DOC_TEXT[lang] || DOC_TEXT.en;
}

/** "7 December 2026" in English, "2026年12月7日" in Chinese. Date only, never a time. */
export function formatDateZh(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [year, month, day] = iso.split("-").map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return "";
  return `${year}年${month}月${day}日`;
}

export function roomLabel(room, lang) {
  const text = String(room || "").trim();
  if (lang !== "zh") return text;
  return ROOM_ZH[text.toLowerCase().replace(/\s+/g, " ")] || text;
}

export function sectionLabel(id, lang, englishTitle) {
  return lang === "zh" ? (SECTION_ZH[id] || englishTitle) : englishTitle;
}

export function unitWord(unitId, lang, englishLabel) {
  return lang === "zh" ? (UNIT_ZH[unitId] || englishLabel) : englishLabel;
}

export const INVOICE_TEXT = {
  en: {
    title: "Invoice",
    invoiceNo: "Invoice number",
    invoiceDate: "Invoice date",
    dueDate: "Due date",
    quoteRef: "Quotation",
    inCharge: "In charge",
    customer: "Customer",
    email: "Email",
    address: "Address",
    project: "Project / site",
    description: "Description",
    percent: "%",
    amount: "Amount (S$)",
    contractSum: "Contract sum",
    previously: "Previously invoiced",
    thisInvoice: "This invoice",
    balance: "Balance remaining",
    noTax: "No Tax",
    howToPay: "How to pay",
    against: (n) => `This invoice is issued against quotation ${n}.`,
    dueIn14: "This invoice is due within 14 days of the invoice date.",
    stageOf: (n, total) => `Stage ${n} of ${total}`,
    sigCompany: "For Momo Interior — Authorised Signature",
    name: "Name:",
    sigDate: "Date:",
    uenNo: "UEN. NO",
    pageNote: "Page numbers are added on the saved PDF"
  },
  zh: {
    title: "发票",
    invoiceNo: "发票编号",
    invoiceDate: "发票日期",
    dueDate: "到期日",
    quoteRef: "报价单",
    inCharge: "负责人",
    customer: "致",
    email: "电邮",
    address: "地址",
    project: "工程地点",
    description: "项目描述",
    percent: "%",
    amount: "金额 (S$)",
    contractSum: "合同总额",
    previously: "此前已开票",
    thisInvoice: "本期发票",
    balance: "尚余余额",
    noTax: "不含税",
    howToPay: "付款方式",
    against: (n) => `本发票根据报价单 ${n} 开具。`,
    dueIn14: "本发票须在发票日期起 14 天内付清。",
    stageOf: (n, total) => `第 ${n} 期，共 ${total} 期`,
    sigCompany: "代表 MOMO INTERIOR — 授权签名",
    name: "姓名：",
    sigDate: "日期：",
    uenNo: "UEN 编号",
    pageNote: "存成 PDF 时会自动加上页码"
  }
};

export function invoiceText(lang) {
  return INVOICE_TEXT[lang] || INVOICE_TEXT.en;
}
