(function (root) {
  'use strict';

  var layout = {
    maxDaysPerPage: 30,
    paper: 'a4',
    excelPaperSize: 9,
    orientation: 'landscape',
    margins: { pageInches: 0.25, headerFooterInches: 0.1 },
    colors: { primary: '073763', secondary: '4A86E8', border: '808080', text: '111111' },
    fonts: { family: 'Arial', titlePx: 21, subtitlePx: 15, headingPx: 12, subheadingPx: 11, bodyPx: 11, compactBodyPx: 9 },
    excelFonts: { title: 16, subtitle: 11, heading: 9, subheading: 8, body: 8, total: 9 },
    columnWidths: [9, 22, 6, 6, 6, 6, 6, 6, 9, 6, 6, 6, 12],
    headerGroups: [
      { label: 'วัน-เดือน-ปี', start: 0, span: 1, rowSpan: 2 },
      { label: 'ชื่อร้าน/จังหวัด', start: 1, span: 1, rowSpan: 2 },
      { label: 'Stock ตั้งต้น', start: 2, span: 3 },
      { label: 'สต๊อกคงเหลือ', start: 5, span: 3 },
      { label: 'วันหมดอายุ', start: 8, span: 1, rowSpan: 2 },
      { label: 'ยอดขาย', start: 9, span: 3 },
      { label: 'หมายเหตุ', start: 12, span: 1, rowSpan: 2 }
    ],
    subHeaderColumns: [2, 3, 4, 5, 6, 7, 9, 10, 11],
    subHeaders: ['ลัง', 'แพ็ค', 'ขวด', 'ลัง', 'แพ็ค', 'ขวด', 'ลัง', 'แพ็ค', 'ขวด']
  };

  function totals(rows, key) {
    return rows.reduce(function (sum, row) {
      var value = Number(row[key]);
      return sum + (isFinite(value) ? value : 0);
    }, 0);
  }

  function columnWidthsForRows(rows) {
    var longestLine = 0;
    rows.forEach(function (row) {
      String(row.notes || '').split(/\r?\n/).forEach(function (line) {
        longestLine = Math.max(longestLine, line.length);
      });
    });
    var widths = layout.columnWidths.slice();
    widths[12] = Math.max(12, Math.min(30, Math.ceil(longestLine * 0.72)));
    return widths;
  }

  function estimateNoteLines(note, excelColumnWidth) {
    var charsPerLine = Math.max(8, Math.floor(excelColumnWidth));
    return String(note || '').split(/\r?\n/).reduce(function (total, line) {
      return total + Math.max(1, Math.ceil(line.length / charsPerLine));
    }, 0);
  }

  function thaiDate(isoDate) {
    if (!isoDate) return '';
    var parts = String(isoDate).split('-');
    if (parts.length !== 3) return String(isoDate);
    return parts[2] + '/' + parts[1] + '/' + (Number(parts[0]) + 543);
  }

  function buildReportModel(rows, team, options, formatters) {
    var quantities = !!options.quantities;
    var value = !!options.value;
    var salesTotals = {
      cases: totals(rows, 'sales_cases'),
      packs: totals(rows, 'sales_packs'),
      bottles: totals(rows, 'sales_loose_bottles')
    };
    var totalUnits = { cases: salesTotals.cases, packs: salesTotals.packs, bottles: salesTotals.bottles };
    var quantityCells = [
      salesTotals.cases > 0 ? formatters.unitTotal({ cases: salesTotals.cases }) : '',
      salesTotals.packs > 0 ? formatters.unitTotal({ packs: salesTotals.packs }) : '',
      salesTotals.bottles > 0 ? formatters.unitTotal({ bottles: salesTotals.bottles }) : ''
    ];
    var summaryParts = [];
    var salesValue = salesTotals.cases * 450 + salesTotals.packs * 90;
    if (quantities) summaryParts.push('รวมยอดขาย');
    if (value) summaryParts.push('ยอดขายรวม ' + formatters.baht(salesValue));
    return {
      layout: layout,
      columnWidths: columnWidthsForRows(rows),
      title: 'แบบฟอร์มสรุปยอดขาย หน่วย' + (team ? team.name : '') + ' เขตกทม.',
      subtitle: 'ทีม: ' + (team && team.members ? team.members.join(', ') : ''),
      options: { quantities: quantities, value: value },
      rows: rows.map(function (row) {
        return {
          source: row,
          cells: [formatters.thaiDate(row.date), formatters.shopName(row.shopId), formatters.cell(row.opening_cases),
            formatters.cell(row.opening_packs), formatters.cell(row.opening_loose_bottles), formatters.cell(row.closing_cases),
            formatters.cell(row.closing_packs), formatters.cell(row.closing_loose_bottles), formatters.thaiDate(row.expiryDate),
            formatters.cell(row.sales_cases), formatters.cell(row.sales_packs), formatters.cell(row.sales_loose_bottles), String(row.notes || '')]
        };
      }),
      totals: totalUnits,
      quantityCells: quantityCells,
      salesValue: salesValue,
      summaryText: summaryParts.join('  |  '),
      summarySpan: quantities ? 9 : 13,
      hasSummary: summaryParts.length > 0
    };
  }

  function paginateRows(rows, maxDays) {
    var pages = [];
    var page = [];
    var days = Object.create(null);
    var limit = maxDays || layout.maxDaysPerPage;
    rows.forEach(function (row) {
      var day = row.source.date || '';
      if (!days[day] && Object.keys(days).length >= limit) {
        pages.push(page);
        page = [];
        days = Object.create(null);
      }
      page.push(row);
      days[day] = true;
    });
    if (page.length || !pages.length) pages.push(page);
    return pages;
  }

  var api = { layout: layout, buildReportModel: buildReportModel, paginateRows: paginateRows, estimateNoteLines: estimateNoteLines, thaiDate: thaiDate };
  root.MaxoneReportExport = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);


