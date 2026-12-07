// Default 'Client to note' lines, English and Simplified Chinese. Same count, same order.
// E.&O.E. is not a note any more: it prints in the footer of every page.
export const DEFAULT_TERMS_EN_LIST = [
  "This is a quotation, not a contract. It becomes binding only when signed by the client and the deposit is paid.",
  "This quotation is valid for 30 days from the date of issue.",
  "Quantities are estimated. The final amount will be based on actual site measurement, and any change will be notified to the client in writing before the work proceeds.",
  "Additional or altered works will be charged as a Variation Order, at a price agreed in writing (WhatsApp or email accepted) before the work starts.",
  "Once work on an item has started, changes to that item will be charged as a Variation Order.",
  "Work commences only after the deposit is received and this quotation is signed on every page (and company-stamped if the client is a company).",
  "Momo Interior may suspend work if any payment is overdue, and the completion date will be extended accordingly.",
  "Touch-up or defect requests must be made in writing within 7 days of handover of the relevant works.",
  "Materials supplied remain the property of Momo Interior until full payment is received. Overdue amounts may be recovered together with reasonable collection costs.",
  "Custom-made or special-order items must be paid in full before ordering and are non-refundable once ordered.",
  "All items quoted will be treated as the main contract sum. Any item not quoted will be treated as a variation order and will be charged accordingly.",
  "Does not include submissions to relevant parties, public liability insurance, or PE/QP endorsement unless stated.",
  "HDB/MCST renovation permits to be obtained by the client unless stated.",
  "Does not guarantee that dismantled items can be reused, resold or reinstalled.",
  "The client shall remove or cover belongings in the work area. Momo Interior will take reasonable care but is not liable for items left unprotected.",
  "Does not include disposal of loose furniture unless stated.",
  "Does not include touch-up or patch-back work unless a patching line is quoted.",
  "12-month workmanship warranty from handover. Excludes client-supplied materials, natural shade variation in tiles and stone, hairline cracks from structural movement, and misuse.",
  "The completion date will be extended for delays outside Momo Interior's control, such as weather, supplier delays, building management rules or lack of site access.",
  "If the client cancels after acceptance, the deposit is forfeited, and work done and materials ordered will be charged.",
  "Governed by the laws of Singapore."
];

export const DEFAULT_TERMS_ZH_LIST = [
  "本文件为报价单，仅在客户签署并支付订金后方具约束力。",
  "本报价自发出日起30天内有效。",
  "数量为估算，最终金额以现场实际丈量为准；如有变动，将在施工前以书面通知客户。",
  "任何新增或更改工程将以变更单（VO）另行收费，价格须在施工前以书面（WhatsApp或电邮）确认。",
  "任何项目一经开工，如需更改，将按变更单另行收费。",
  "工程须在收到订金及客户于每页签署本报价单（公司客户须盖章）后方可开始。",
  "如付款逾期，本公司有权暂停施工，完工日期将相应顺延。",
  "修补或瑕疵须在相关工程交付后7天内以书面提出。",
  "在全额付款前，所供应材料之所有权仍属本公司；逾期款项本公司有权追讨，并收取合理追讨费用。",
  "订制或特别订购项目须在下单前全额付款，下单后不予退款。",
  "所有报价项目视为主合约金额。未报价的项目视为变更工程，另行收费。",
  "除非另有注明，不包括向有关单位提交文件、公共责任保险或 PE/QP 认证。",
  "除另有说明外，HDB／管理处装修准证由客户自行申请。",
  "不保证拆除的项目可重复使用、转售或重新安装。",
  "客户须自行移走或遮盖施工区物品；本公司会合理小心，但对未保护物品不负责任。",
  "除非另有注明，不包括处理散装家具。",
  "除非报价中列有修补项目，否则不包括补漆或修补还原工程。",
  "工艺保修12个月（自交付起），不包括客户自备材料、瓷砖或石材天然色差、结构沉降引起的细裂及不当使用。",
  "天气、供应商延误、管理处规定或无法进场等不可控因素，完工日期将相应顺延。",
  "客户于确认后取消，订金不予退还，已完成工程及已订材料照价收费。",
  "本合约受新加坡法律管辖。"
];

// The 15-line defaults that shipped before. A saved copy that still equals one of these is swapped for the new default.
export const OLD_TERMS_EN_V1 = [
  "Subjected to onsite conditions and measurements.",
  "Any request for additional and/or alteration works would be charged accordingly.",
  "Started works are not reversible nor exchangeable.",
  "Work will only commence upon receipt of payment and return of this contract duly stamped and signed on all papers.",
  "Any delay in payments will result in delay of work.",
  "Written advice on touch-up work of requirement will only be accepted within 7 days after requirements, before fabrication. Completion date will be adjusted accordingly.",
  "Momo Interior reserves the right to dismantle all items if payment is not fully paid.",
  "Any items that are on a fabrication period: the owner needs to pay the full amount on those items.",
  "All items quoted will be treated as the main contract sum. Any item not quoted will be treated as a variation order and will be charged accordingly.",
  "E.&O.E. on every page.",
  "Does not include submissions to relevant parties, public liability insurance, or PE/QP endorsement unless stated.",
  "Does not guarantee that dismantled items can be reused, resold or reinstalled.",
  "Client moves electronics, furniture and items into the non-renovation area and covers them; Momo takes no responsibility if they are damaged during renovation.",
  "Does not include disposal of loose furniture unless stated.",
  "Does not include touch-up or patch-back work unless a patching line is quoted."
].join("\n");

export const OLD_TERMS_ZH_V1 = [
  "以现场实际情况及实测尺寸为准。",
  "任何额外及／或更改工程的要求，将另行收费。",
  "已开始的工程不可撤销，也不可更换。",
  "须收到款项，并收回已盖章及每页签名的本合约后，才会开工。",
  "任何延迟付款将导致工程延误。",
  "有关修补工程要求的书面通知，须在提出要求后 7 天内、且在制作之前提交才会接受。完工日期将相应调整。",
  "若款项未付清，Momo Interior 保留拆除所有项目的权利。",
  "凡需要制作期的项目，业主须支付这些项目的全额款项。",
  "所有报价项目视为主合约金额。未报价的项目视为变更工程，另行收费。",
  "每页均适用 E.&O.E.（错漏当可更正）。",
  "除非另有注明，不包括向有关单位提交文件、公共责任保险或 PE/QP 认证。",
  "不保证拆除的项目可重复使用、转售或重新安装。",
  "客户须自行将电器、家具及物品搬到非装修区域并加以遮盖；若在装修期间受损，Momo 概不负责。",
  "除非另有注明，不包括处理散装家具。",
  "除非报价中列有修补项目，否则不包括补漆或修补还原工程。"
].join("\n");
