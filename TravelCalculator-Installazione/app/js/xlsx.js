/* ============================================================
   TravelCalculator by MG — export Excel (.xlsx) senza librerie
   Scrive un file Office Open XML in un archivio ZIP non compresso.
   ============================================================ */
window.TCXlsx = (function () {
  'use strict';

  var C = window.TCCalc;
  var enc = new TextEncoder();
  var WD = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

  /* --------------------------- zip --------------------------- */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {
    var now = new Date();
    var dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    var dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    var chunks = [], central = [], offset = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dosTime, true); h.setUint16(12, dosDate, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      chunks.push(new Uint8Array(h.buffer), name, data);
      var cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true);
      cd.setUint16(10, 0, true); cd.setUint16(12, dosTime, true); cd.setUint16(14, dosDate, true); cd.setUint32(16, crc, true);
      cd.setUint32(20, data.length, true); cd.setUint32(24, data.length, true); cd.setUint16(28, name.length, true);
      cd.setUint16(30, 0, true); cd.setUint16(32, 0, true); cd.setUint16(34, 0, true); cd.setUint16(36, 0, true);
      cd.setUint32(38, 0, true); cd.setUint32(42, offset, true);
      central.push(new Uint8Array(cd.buffer), name);
      offset += 30 + name.length + data.length;
    });
    var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    var all = chunks.concat(central, [new Uint8Array(end.buffer)]);
    var total = all.reduce(function (a, b) { return a + b.length; }, 0);
    var out = new Uint8Array(total), off = 0;
    all.forEach(function (b) { out.set(b, off); off += b.length; });
    return out;
  }

  /* --------------------------- fogli --------------------------- */
  // stili: 0 normale, 1 grassetto, 2 euro, 3 euro grassetto, 4 titolo, 5 intestazione, 6 percentuale, 7 sottotitolo grigio
  var ST = { n: 0, b: 1, eur: 2, eurb: 3, title: 4, head: 5, pct: 6, muted: 7 };
  function xmlEsc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; })
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  }
  function colName(i) {
    var s = '';
    i++;
    while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }
  /** rows: array di array; cella = valore oppure {v, s} */
  function sheetXml(rows, widths) {
    var out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    if (widths && widths.length) {
      out += '<cols>' + widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>';
    }
    out += '<sheetData>';
    rows.forEach(function (row, ri) {
      out += '<row r="' + (ri + 1) + '">';
      (row || []).forEach(function (cell, ci) {
        if (cell === null || cell === undefined || cell === '') return;
        var v = cell, s = 0;
        if (typeof cell === 'object') { v = cell.v; s = cell.s || 0; }
        if (v === null || v === undefined) return;
        var ref = colName(ci) + (ri + 1);
        if (typeof v === 'number' && isFinite(v)) {
          out += '<c r="' + ref + '"' + (s ? ' s="' + s + '"' : '') + '><v>' + (Math.round(v * 10000) / 10000) + '</v></c>';
        } else {
          out += '<c r="' + ref + '" t="inlineStr"' + (s ? ' s="' + s + '"' : '') + '><is><t xml:space="preserve">' + xmlEsc(v) + '</t></is></c>';
        }
      });
      out += '</row>';
    });
    return out + '</sheetData></worksheet>';
  }
  var STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/></numFmts>' +
    '<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="15"/><color rgb="FF4F46E5"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF64748B"/><name val="Calibri"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFEEF2FF"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="8">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
    '<xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  function head(labels) { return labels.map(function (l) { return { v: l, s: ST.head }; }); }
  function e(v, bold) { return { v: Math.round((v || 0) * 100) / 100, s: bold ? ST.eurb : ST.eur }; }

  function build(project, res) {
    res = res || C.compute(project);
    var s = project.setup, r = res.rates, c = res.counts;

    // Riepilogo
    var sum = [
      [{ v: 'TravelCalculator by MG V0', s: ST.title }],
      [{ v: 'by Michele Grasselli', s: ST.muted }],
      [],
      [{ v: 'Trasferta', s: ST.b }, project.name],
      [{ v: 'Tipo', s: ST.b }, r.italy ? 'Italia' + (r.noFlights ? ' senza voli' : '') : 'Estero'],
      [{ v: 'Periodo', s: ST.b }, res.dateFrom + ' / ' + res.dateTo],
      [{ v: 'Settimane', s: ST.b }, project.weeks.length],
      [{ v: 'Persone', s: ST.b }, c.people],
      [{ v: 'Viaggi', s: ST.b }, c.trips],
      [{ v: 'Giorni-persona', s: ST.b }, c.personDays],
      [{ v: 'Notti', s: ST.b }, c.personNights],
      [],
      head(['Setup', 'Valore', 'Unità']),
      ['Indennità di trasferta applicata', e(r.allowance), '€/notte per persona'],
      ['Indennità Italia', e(s.allowanceItaly), '€/notte'],
      ['Indennità estero', e(s.allowanceAbroad), '€/notte'],
      ['Pranzo', e(s.lunch), '€'],
      ['Cena', e(s.dinner), '€'],
      ['Hotel', e(s.hotel), '€/notte'],
      ['Auto per/da aeroporto', e(r.airportCar), '€/tratta (1 auto ogni 3 persone)'],
      ['Auto in loco', e(s.siteCar), '€/giorno (1 auto ogni 3 persone)'],
      ['Volo solo andata', r.noFlights ? 'senza voli' : (s.flight ? e(s.flight) : 'non impostato'), '€'],
      [],
      head(['Ripartizione costi', 'Importo', '% subtotale', 'Dettaglio'])
    ];
    var base = res.subtotal || 1;
    var details = {
      flights: r.noFlights ? 'senza voli' : c.flights + ' voli',
      airportCar: r.noFlights ? 'senza voli' : c.airportTransfers + ' tratte',
      siteCar: c.siteCarDays + ' giorni-auto (max ' + c.maxCars + ' auto)',
      hotel: c.personNights + ' notti', lunch: c.personDays + ' pranzi', dinner: c.personDays + ' cene',
      allowance: c.personNights + ' notti'
    };
    C.COST_KEYS.forEach(function (k) {
      sum.push([C.COST_LABELS[k], e(res.totals[k]), { v: res.totals[k] / base, s: ST.pct }, details[k]]);
    });
    sum.push(['Spese varie', e(res.extras), { v: res.extras / base, s: ST.pct }, project.extras.length + ' voci']);
    sum.push([{ v: 'Subtotale', s: ST.b }, e(res.subtotal, true)]);
    sum.push(['Maggiorazione ' + String(res.markupPct).replace('.', ',') + '%', e(res.markup)]);
    sum.push([{ v: 'TOTALE', s: ST.head }, e(res.total, true)]);
    sum.push([]);
    sum.push(head(['Categoria', 'Persone', 'Totale']));
    res.cats.forEach(function (k) { sum.push([k.cat, k.people, e(k.total)]); });

    // Settimane
    var wk = [head(['Settimana', 'CW', 'Dal', 'Al', 'Persone', 'Giorni-persona', 'Voli', 'Auto aeroporto', 'Auto in loco', 'Hotel', 'Pranzi', 'Cene', 'Indennità', 'Totale'])];
    res.weeks.forEach(function (w) {
      var k = w.costs;
      wk.push([w.index + 1, w.cw, w.start, w.end, w.people, w.personDays, e(k.flights), e(k.airportCar), e(k.siteCar), e(k.hotel), e(k.lunch), e(k.dinner), e(k.allowance), e(w.total, true)]);
    });
    wk.push([{ v: 'Totale', s: ST.b }, '', '', '', c.people, c.personDays, e(res.totals.flights, true), e(res.totals.airportCar, true), e(res.totals.siteCar, true),
      e(res.totals.hotel, true), e(res.totals.lunch, true), e(res.totals.dinner, true), e(res.totals.allowance, true), e(res.travel, true)]);

    // Risorse
    var rs = [head(['Risorsa', 'Categoria', 'Viaggi', 'Periodi on site', 'Giorni', 'Notti', 'Voli', 'Auto aeroporto', 'Auto in loco', 'Hotel', 'Pranzi', 'Cene', 'Indennità', 'Totale'])];
    res.resources.forEach(function (p) {
      var k = p.costs;
      var periods = p.stays.map(function (st) { return C.addDays(s.startDate, st.start) + ' / ' + C.addDays(s.startDate, st.end); }).join('; ');
      rs.push([{ v: p.rid, s: ST.b }, p.cat, p.stays.length, periods, p.days, p.nights, e(k.flights), e(k.airportCar), e(k.siteCar), e(k.hotel), e(k.lunch), e(k.dinner), e(k.allowance), e(p.total, true)]);
    });
    rs.push([{ v: 'Totale', s: ST.b }, '', c.trips, '', c.personDays, c.personNights, e(res.totals.flights, true), e(res.totals.airportCar, true), e(res.totals.siteCar, true),
      e(res.totals.hotel, true), e(res.totals.lunch, true), e(res.totals.dinner, true), e(res.totals.allowance, true), e(res.travel, true)]);

    // Pianificazione
    var pl = [head(['Settimana', 'CW', 'Risorsa'].concat(WD).concat(['Giorni', 'Notti', 'Costo settimana']))];
    project.weeks.forEach(function (w, wi) {
      var people = w.people.slice().sort(function (a, b) { return C.ridCompare(a.rid, b.rid); });
      people.forEach(function (p) {
        var rr = res.byRid[p.rid];
        var row = [wi + 1, res.weeks[wi].cw, { v: p.rid, s: ST.b }];
        for (var d = 0; d < 7; d++) row.push(p.days[d] ? 'X' : (rr && rr.covered[wi * 7 + d] ? 'on site' : ''));
        row.push(rr ? rr.weekDays[wi] : 0, rr ? rr.weekNights[wi] : 0, e(rr ? rr.weekCost[wi] : 0));
        pl.push(row);
      });
    });

    // Spese varie
    var ex = [head(['Descrizione', 'Quantità', 'Importo unitario', 'Totale'])];
    project.extras.forEach(function (x) { ex.push([x.desc, x.qty, e(x.unit), e(x.qty * x.unit, true)]); });
    ex.push([{ v: 'Totale spese varie', s: ST.b }, '', '', e(res.extras, true)]);

    var sheets = [
      { name: 'Riepilogo', xml: sheetXml(sum, [34, 16, 14, 34]) },
      { name: 'Settimane', xml: sheetXml(wk, [11, 7, 12, 12, 9, 14, 12, 15, 13, 12, 12, 12, 12, 14]) },
      { name: 'Risorse', xml: sheetXml(rs, [10, 11, 8, 46, 8, 8, 12, 15, 13, 12, 12, 12, 12, 14]) },
      { name: 'Pianificazione', xml: sheetXml(pl, [11, 7, 10, 7, 7, 7, 7, 7, 7, 7, 8, 8, 16]) },
      { name: 'Spese varie', xml: sheetXml(ex, [46, 10, 16, 14]) }
    ];

    var files = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        sheets.map(function (sh, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') +
        '</Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
        sheets.map(function (sh, i) { return '<sheet name="' + sh.name + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        sheets.map(function (sh, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
        '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', data: STYLES }
    ];
    sheets.forEach(function (sh, i) { files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: sh.xml }); });
    return zip(files);
  }

  return { build: build };
})();
