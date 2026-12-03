'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var reportExport = require('../src/report-export.js');

function formatters() {
  return {
    thaiDate: reportExport.thaiDate,
    shopName: function (value) { return value || ''; },
    cell: function (value) { return value || ''; },
    unitTotal: function (units) { return Object.keys(units).map(function (key) { return units[key] + ' ' + key; }).join(' '); },
    baht: function (value) { return value.toLocaleString('en-US') + ' บาท'; }
  };
}

test('shared export dates preserve the Thai Buddhist calendar as literal text', function () {
  var model = reportExport.buildReportModel([row('2026-12-02', 'ร้าน A', 0, 0, 0)], null, { quantities: true, value: false }, formatters());

  assert.equal(reportExport.thaiDate('2026-12-02'), '02/12/2569');
  assert.equal(model.rows[0].cells[0], '02/12/2569');
  assert.equal(reportExport.thaiDate('2026-12-03'), '03/12/2569');
});

function row(day, shop, cases, packs, bottles) {
  return {
    date: day, expiryDate: '', shopId: shop, notes: '',
    opening_cases: 10, opening_packs: 2, opening_loose_bottles: 0,
    closing_cases: 8, closing_packs: 1, closing_loose_bottles: 5,
    sales_cases: cases, sales_packs: packs, sales_loose_bottles: bottles
  };
}

test('shared export model keeps columns, values, and quantity totals together', function () {
  var rows = [row('2026-01-01', 'ร้าน A', 2, 1, 4), row('2026-01-02', 'ร้าน B', 1, 3, 2)];
  var model = reportExport.buildReportModel(rows, { name: 'ทีมเหนือ', members: ['กานต์'] }, { quantities: true, value: true }, formatters());

  assert.equal(model.rows.length, 2);
  assert.equal(model.rows[0].cells.length, 13);
  assert.equal(model.rows[0].cells[1], 'ร้าน A');
  assert.equal(model.rows[0].cells[12], '');
  assert.equal(model.totals.cases, 3);
  assert.equal(model.totals.packs, 4);
  assert.equal(model.totals.bottles, 6);
  assert.equal(model.salesValue, 1710);
  assert.equal(model.summaryText, 'รวมยอดขาย  |  ยอดขายรวม 1,710 บาท');
  assert.equal(model.summarySpan, 9);
  assert.deepEqual(model.quantityCells, ['3 cases', '4 packs', '6 bottles']);
  assert.equal(model.title, 'แบบฟอร์มสรุปยอดขาย หน่วยทีมเหนือ เขตกทม.');
  assert.deepEqual(reportExport.layout.subHeaderColumns, [2, 3, 4, 5, 6, 7, 9, 10, 11]);
});

test('quantity and monetary display options independently control the shared summary', function () {
  var rows = [row('2026-01-01', 'ร้าน A', 1, 0, 0)];
  var quantitiesOnly = reportExport.buildReportModel(rows, null, { quantities: true, value: false }, formatters());
  var valueOnly = reportExport.buildReportModel(rows, null, { quantities: false, value: true }, formatters());
  var neither = reportExport.buildReportModel(rows, null, { quantities: false, value: false }, formatters());

  assert.equal(quantitiesOnly.summaryText, 'รวมยอดขาย');
  assert.equal(quantitiesOnly.summarySpan, 9);
  assert.deepEqual(quantitiesOnly.quantityCells, ['1 cases', '', '']);
  assert.equal(valueOnly.summaryText, 'ยอดขายรวม 450 บาท');
  assert.equal(valueOnly.summarySpan, 13);
  assert.deepEqual(valueOnly.quantityCells, ['1 cases', '', '']);
  assert.equal(neither.hasSummary, false);
});

test('notes stay in the shared far-right column and widen responsively while remaining bounded', function () {
  var source = [row('2026-01-01', 'ร้าน A', 0, 0, 0), row('2026-01-02', 'ร้าน B', 0, 0, 0)];
  source[0].notes = 'ส่งของช่วงเช้า';
  source[1].notes = 'หมายเหตุยาว '.repeat(30);
  var model = reportExport.buildReportModel(source, null, { quantities: true, value: false }, formatters());

  assert.equal(model.rows[0].cells[12], 'ส่งของช่วงเช้า');
  assert.equal(model.rows[1].cells[12], source[1].notes);
  assert.ok(model.columnWidths[12] > reportExport.layout.columnWidths[12]);
  assert.equal(model.columnWidths[12], 30);
  assert.equal(reportExport.estimateNoteLines('line one\nline two', 18), 2);
  assert.ok(reportExport.estimateNoteLines('หมายเหตุ'.repeat(12), 8) > 1);
});

test('pagination caps each export sheet at 30 distinct dates and keeps same-day rows together', function () {
  var source = [];
  for (var day = 1; day <= 31; day += 1) {
    var date = '2026-01-' + String(day).padStart(2, '0');
    source.push(row(date, 'ร้าน ' + day, 0, 0, 0));
    if (day === 15) source.push(row(date, 'ร้าน 15 เพิ่ม', 0, 0, 0));
  }
  var model = reportExport.buildReportModel(source, null, { quantities: true, value: true }, formatters());
  var pages = reportExport.paginateRows(model.rows, reportExport.layout.maxDaysPerPage);

  assert.equal(pages.length, 2);
  assert.equal(new Set(pages[0].map(function (item) { return item.source.date; })).size, 30);
  assert.equal(new Set(pages[1].map(function (item) { return item.source.date; })).size, 1);
  assert.equal(pages[0].filter(function (item) { return item.source.date === '2026-01-15'; }).length, 2);
  assert.equal(pages[0].length + pages[1].length, source.length);
});

test('long notes remain attached to their rows across multi-page exports', function () {
  var source = [];
  for (var day = 1; day <= 31; day += 1) {
    var item = row('2026-02-' + String(day).padStart(2, '0'), 'ร้าน ' + day, 0, 0, 0);
    item.notes = day === 31 ? 'ติดตามการจัดส่ง '.repeat(20) : '';
    source.push(item);
  }
  var model = reportExport.buildReportModel(source, null, { quantities: true, value: true }, formatters());
  var pages = reportExport.paginateRows(model.rows, reportExport.layout.maxDaysPerPage);

  assert.equal(pages.length, 2);
  assert.equal(pages[0].length, 30);
  assert.equal(pages[1][0].cells[12], source[30].notes);
});


