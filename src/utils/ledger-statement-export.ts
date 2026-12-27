import { getConfiguredCurrency } from "@/services/api/apiConfig";
import { itemKg, itemPrice } from "@/components/common/item-cells";
import type { LedgerStatementDto } from "@/types/ledger-statement.types";

export type LedgerPartyKind = "customer" | "vendor";

const partyLabel = (kind: LedgerPartyKind): string => (kind === "vendor" ? "Vendor" : "Customer");

const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const escapeXml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

const money = (amount: number): string =>
  new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    amount,
  );

const longDate = (isoDate: string): string => {
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  }).format(date);
};

const shortDate = (isoDate: string): string => {
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  }).format(date);
};

const customerName = (statement: LedgerStatementDto): string =>
  statement.customer.company
    ? `${statement.customer.name} (${statement.customer.company})`
    : statement.customer.name;

export function statementFileName(
  statement: LedgerStatementDto,
  extension: string,
  kind: LedgerPartyKind = "customer",
): string {
  const safeName = customerName(statement)
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "");
  return `${safeName || kind}-ledger-${statement.from}-to-${statement.to}.${extension}`;
}

function headerBlock(
  statement: LedgerStatementDto,
  businessName: string,
  kind: LedgerPartyKind,
): string {
  return `
  <div class="doc-head">
    <div class="brand">
      <p class="brand-name">${escapeHtml(businessName)}</p>
      <p class="muted">${partyLabel(kind)} account statement</p>
    </div>
    <div class="doc-meta">
      <h1>${partyLabel(kind).toUpperCase()} LEDGER</h1>
      <p class="muted">${escapeHtml(shortDate(statement.from))} – ${escapeHtml(shortDate(statement.to))}</p>
      <p class="muted">Generated ${escapeHtml(new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date()))}</p>
    </div>
  </div>
  <div class="party-card">
    <div>
      <p class="label">${partyLabel(kind)}</p>
      <p class="value">${escapeHtml(statement.customer.name)}</p>
      ${statement.customer.company ? `<p class="muted">${escapeHtml(statement.customer.company)}</p>` : ""}
      ${statement.customer.phone ? `<p class="muted">${escapeHtml(statement.customer.phone)}</p>` : ""}
    </div>
    <div class="party-balances">
      <div>
        <p class="label">Opening balance</p>
        <p class="value">${escapeHtml(getConfiguredCurrency())} ${escapeHtml(money(statement.openingBalance))}</p>
      </div>
      <div>
        <p class="label">Closing balance</p>
        <p class="value strong">${escapeHtml(getConfiguredCurrency())} ${escapeHtml(money(statement.closingBalance))}</p>
      </div>
    </div>
  </div>`;
}

function tableBlock(statement: LedgerStatementDto, kind: LedgerPartyKind): string {
  // Vendor statements also list what was bought, one line per product.
  const items = kind === "vendor";
  const labelSpan = items ? 6 : 3;
  const itemCells = (row: LedgerStatementDto["rows"][number]): string =>
    items
      ? `<td>${row.items.map((item) => escapeHtml(item.product)).join("<br>")}</td>
        <td class="num">${row.items.map((item) => escapeHtml(itemKg(item))).join("<br>")}</td>
        <td class="num">${row.items.map((item) => escapeHtml(itemPrice(item))).join("<br>")}</td>`
      : "";
  const rows = statement.rows.length
    ? statement.rows
        .map(
          (row) => `<tr>
        <td>${escapeHtml(shortDate(row.date))}</td>
        <td>${escapeHtml(row.reference || "—")}</td>
        <td>${escapeHtml(row.description)}</td>
        ${itemCells(row)}
        <td class="num">${row.debit === 0 ? "" : escapeHtml(money(row.debit))}</td>
        <td class="num">${row.credit === 0 ? "" : escapeHtml(money(row.credit))}</td>
        <td class="num">${escapeHtml(money(row.balance))}</td>
      </tr>`,
        )
        .join("")
    : `<tr><td colspan="${labelSpan + 3}" class="empty">No transactions in the selected period.</td></tr>`;

  return `<table>
    <thead>
      <tr>
        <th>Date</th><th>Reference No.</th><th>Description</th>
        ${items ? '<th>Product</th><th class="num">Kg</th><th class="num">Price</th>' : ""}
        <th class="num">Debit</th><th class="num">Credit</th><th class="num">Balance</th>
      </tr>
    </thead>
    <tbody>
      <tr class="opening">
        <td colspan="${labelSpan}">Opening balance</td>
        <td class="num"></td><td class="num"></td>
        <td class="num">${escapeHtml(money(statement.openingBalance))}</td>
      </tr>
      ${rows}
    </tbody>
    <tfoot>
      <tr>
        <td colspan="${labelSpan}">Totals</td>
        <td class="num">${escapeHtml(money(statement.totalDebit))}</td>
        <td class="num">${escapeHtml(money(statement.totalCredit))}</td>
        <td class="num">${escapeHtml(money(statement.closingBalance))}</td>
      </tr>
    </tfoot>
  </table>`;
}

export function exportStatementPdf(
  statement: LedgerStatementDto,
  businessName: string,
  kind: LedgerPartyKind = "customer",
): void {
  const win = window.open("", "_blank", "width=980,height=760");
  if (!win) {
    throw new Error(
      "The browser blocked the statement window. Allow pop-ups for this site and try again.",
    );
  }

  win.document.write(`<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(statementFileName(statement, "pdf", kind))}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Georgia, "Times New Roman", serif; color: #1c1917; margin: 0; padding: 36px 40px; }
  .doc-head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1c1917; padding-bottom: 14px; }
  .brand-name { font-size: 20px; font-weight: 700; margin: 0; }
  .muted { color: #6b6560; font-size: 11px; margin: 2px 0 0; }
  .doc-meta { text-align: right; }
  .doc-meta h1 { font-size: 15px; letter-spacing: 0.14em; margin: 0 0 4px; }
  .party-card { display: flex; justify-content: space-between; gap: 24px; margin: 18px 0; padding: 12px 16px; border: 1px solid #d6d0c8; border-radius: 6px; }
  .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #6b6560; margin: 0; }
  .value { font-size: 13px; font-weight: 600; margin: 2px 0 0; }
  .value.strong { font-size: 15px; }
  .party-balances { display: flex; gap: 32px; text-align: right; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { background: #f3efe8; border-bottom: 1px solid #1c1917; padding: 7px 8px; text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; }
  td { border-bottom: 1px solid #e7e2da; padding: 6px 8px; vertical-align: top; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  tfoot td { border-top: 1.5px solid #1c1917; border-bottom: none; font-weight: 700; }
  tr.opening td { font-weight: 600; }
  .empty { text-align: center; color: #6b6560; padding: 24px 0; }
  @page { margin: 14mm 12mm; }
  @media print { body { padding: 0; } .print-hint { display: none; } }
  .print-hint { position: fixed; top: 8px; right: 8px; font-family: Arial, sans-serif; font-size: 11px; color: #6b6560; }
</style>
</head>
<body>
  <p class="print-hint">Use “Save as PDF” in the print dialog to download this statement.</p>
  ${headerBlock(statement, businessName, kind)}
  ${tableBlock(statement, kind)}
  <script>window.onload = function () { window.focus(); window.print(); };</script>
</body>
</html>`);
  win.document.close();
}

interface ExcelCell {
  value: string | number;
  bold?: boolean;
  numericFormat?: string;
  fill?: string;
  alignRight?: boolean;
}

function excelRow(cells: ExcelCell[]): string {
  return `<Row>${cells
    .map((cell) => {
      const style = `ss:StyleID="${cell.bold ? "head" : cell.fill ? "fill" : "text"}"`;
      if (typeof cell.value === "number") {
        return `<Cell ss:StyleID="${cell.fill ? "num-fill" : cell.bold ? "num-bold" : "num"}"><Data ss:Type="Number">${cell.value}</Data></Cell>`;
      }
      return `<Cell ${style}><Data ss:Type="String">${escapeXml(cell.value)}</Data></Cell>`;
    })
    .join("")}</Row>`;
}

export function exportStatementExcel(
  statement: LedgerStatementDto,
  businessName: string,
  kind: LedgerPartyKind = "customer",
): void {
  const currency = getConfiguredCurrency();
  // Vendor statements also list what was bought.
  const itemColumns = (cells: ExcelCell[]): ExcelCell[] => (kind === "vendor" ? cells : []);
  const blankItems = itemColumns([{ value: "" }, { value: "" }, { value: "" }]);
  const headerCells: ExcelCell[] = [
    { value: "Date", bold: true, fill: "1" },
    { value: "Reference No.", bold: true, fill: "1" },
    { value: "Description", bold: true, fill: "1" },
    ...itemColumns(["Product", "Kg", "Price"].map((value) => ({ value, bold: true, fill: "1" }))),
    { value: `Debit (${currency})`, bold: true, fill: "1" },
    { value: `Credit (${currency})`, bold: true, fill: "1" },
    { value: `Balance (${currency})`, bold: true, fill: "1" },
  ];

  const rows: string[] = [
    excelRow([{ value: businessName, bold: true }]),
    excelRow([{ value: `${partyLabel(kind)} ledger statement`, bold: true }]),
    excelRow([
      {
        value: `Period: ${shortDate(statement.from)} – ${shortDate(statement.to)} · Generated ${new Intl.DateTimeFormat(
          "en-US",
          { dateStyle: "medium", timeStyle: "short" },
        ).format(new Date())}`,
      },
    ]),
    excelRow([]),
    excelRow([{ value: partyLabel(kind), bold: true }, { value: statement.customer.name }]),
    ...(statement.customer.company
      ? [excelRow([{ value: "Company" }, { value: statement.customer.company }])]
      : []),
    ...(statement.customer.phone
      ? [excelRow([{ value: "Phone" }, { value: statement.customer.phone }])]
      : []),
    excelRow([]),
    excelRow([
      { value: "Opening balance", bold: true },
      { value: statement.openingBalance, numericFormat: "num" },
      { value: "Closing balance", bold: true, fill: "1" },
      { value: statement.closingBalance, fill: "1" },
    ]),
    excelRow([]),
    excelRow(headerCells),
    excelRow([
      { value: "Opening", bold: true },
      { value: "OPENING", bold: true },
      { value: "Opening balance" },
      ...blankItems,
      { value: 0 },
      { value: 0 },
      { value: statement.openingBalance },
    ]),
    ...statement.rows.map((row) =>
      excelRow([
        { value: row.date },
        { value: row.reference || "—" },
        { value: row.description },
        ...itemColumns([
          { value: row.items.map((item) => item.product).join(", ") },
          { value: row.items.map(itemKg).join(", ") },
          { value: row.items.map(itemPrice).join(", ") },
        ]),
        { value: row.debit },
        { value: row.credit },
        { value: row.balance },
      ]),
    ),
    ...(statement.rows.length === 0
      ? [excelRow([{ value: "No transactions in the selected period." }])]
      : []),
    excelRow([
      { value: "Totals", bold: true },
      { value: "" },
      { value: "" },
      ...blankItems,
      { value: statement.totalDebit, bold: true },
      { value: statement.totalCredit, bold: true },
      { value: statement.closingBalance, bold: true, fill: "1" },
    ]),
    excelRow([]),
    excelRow([{ value: "Summary", bold: true }]),
    excelRow([{ value: "Opening balance" }, { value: statement.openingBalance }]),
    excelRow([{ value: "Total debit (invoices)" }, { value: statement.totalDebit }]),
    excelRow([{ value: "Total credit (payments)" }, { value: statement.totalCredit }]),
    excelRow([
      { value: "Closing balance", bold: true, fill: "1" },
      { value: statement.closingBalance, fill: "1" },
    ]),
  ];

  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="text"><Font ss:FontName="Calibri" ss:Size="11"/></Style>
  <Style ss:ID="head"><Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1"/><Interior ss:Color="#F3EFE8" ss:Pattern="Solid"/></Style>
  <Style ss:ID="fill"><Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1"/><Interior ss:Color="#E7E2DA" ss:Pattern="Solid"/></Style>
  <Style ss:ID="num"><NumberFormat ss:Format="0.00"/></Style>
  <Style ss:ID="num-bold"><Font ss:Bold="1"/><NumberFormat ss:Format="0.00"/></Style>
  <Style ss:ID="num-fill"><Font ss:Bold="1"/><NumberFormat ss:Format="0.00"/><Interior ss:Color="#E7E2DA" ss:Pattern="Solid"/></Style>
 </Styles>
 <Worksheet ss:Name="Ledger">
  <Table>
   <Column ss:Width="82"/><Column ss:Width="110"/><Column ss:Width="220"/>
   ${kind === "vendor" ? '<Column ss:Width="160"/><Column ss:Width="70"/><Column ss:Width="110"/>' : ""}
   <Column ss:Width="92"/><Column ss:Width="92"/><Column ss:Width="102"/>
   ${rows.join("\n   ")}
  </Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob([xml], { type: "application/vnd.ms-excel" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = statementFileName(statement, "xls", kind);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
