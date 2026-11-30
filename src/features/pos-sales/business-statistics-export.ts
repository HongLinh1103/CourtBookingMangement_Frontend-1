type Cell = string | number | null;
export type ReportRows = Cell[][];

const csvCell = (value: Cell) => {
  const text = typeof value === 'string' && /^[\s]*[=+\-@\t\r]/.test(value) ? `'${value}` : String(value ?? '');
  return `"${text.replaceAll('"', '""')}"`;
};

const download = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

type ExcelReport = { rows: ReportRows; columnWidths: number[] };

export const downloadStatisticsExcel = async (
  reports: Record<string, ExcelReport>,
  filename: string,
  heading: { title: string; branch: string; from: string; to: string },
) => {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const border = { style: 'thin', color: { argb: 'FFB0B9B5' } } as const;

  for (const [name, { rows, columnWidths }] of Object.entries(reports)) {
    const sheet = workbook.addWorksheet(name);
    sheet.columns = columnWidths.map((width) => ({ width }));

    const title = sheet.addRow([heading.title]);
    sheet.mergeCells(title.number, 1, title.number, columnWidths.length);
    title.getCell(1).font = { bold: true, size: 14 };
    title.getCell(1).alignment = { vertical: 'middle' };
    title.height = 24;

    const branch = sheet.addRow(['Tên chi nhánh', heading.branch]);
    sheet.mergeCells(branch.number, 2, branch.number, columnWidths.length);
    branch.getCell(1).font = branch.getCell(2).font = { bold: true };
    branch.getCell(2).alignment = { shrinkToFit: true };
    sheet.addRow(['Từ ngày', heading.from, 'Đến ngày', heading.to]);
    sheet.addRow([]);

    for (const [index, values] of rows.entries()) {
      const row = sheet.addRow(values);
      columnWidths.forEach((_, column) => {
        const cell = row.getCell(column + 1);
        cell.alignment = { vertical: 'middle', wrapText: true };
        cell.border = { top: border, right: border, bottom: border, left: border };
        if (index === 0) cell.font = { bold: true };
      });
    }
  }
  const content = await workbook.xlsx.writeBuffer();
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  download(new Blob([content], { type }), `${filename}.xlsx`);
};

export const downloadStatisticsCsv = (reports: Record<string, ReportRows>, filename: string) => {
  const content = '\uFEFF' + Object.entries(reports).map(([name, rows]) =>
    [[name], ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n'),
  ).join('\r\n\r\n');
  download(new Blob([content], { type: 'text/csv;charset=utf-8' }), `${filename}.csv`);
};
