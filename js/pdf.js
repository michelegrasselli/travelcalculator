/* ============================================================
   TravelCalculator by MG — generatore PDF (senza dipendenze)
   A4 verticale, font standard Helvetica, scritto a mano.
   ============================================================ */
window.TCPdf = (function () {
  'use strict';

  var C = window.TCCalc;
  var PAGE_W = 595.28, PAGE_H = 841.89, M = 36;
  var CW = PAGE_W - 2 * M;
  var INK = [0.06, 0.09, 0.16], MUTED = [0.39, 0.45, 0.55], FAINT = [0.9, 0.92, 0.95];
  var ACCENT = [0.31, 0.27, 0.9], ACCENT_SOFT = [0.93, 0.94, 1], HEAD_FILL = [0.97, 0.98, 1];
  var BLUE = [0.15, 0.39, 0.92], BLUE_SOFT = [0.86, 0.92, 1], WEEKEND = [1, 0.96, 0.93];
  var MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
  var WD = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

  /* --------------------------- testo --------------------------- */
  // larghezze Helvetica (1/1000 em) per i caratteri 32..126
  var HW = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  function sanitize(str) {
    var map = { '€': '\x80', '–': '\x96', '—': '\x97', '‘': '\x91', '’': '\x92', '“': '\x93', '”': '\x94', '…': '\x85', '·': '\xB7' };
    return String(str == null ? '' : str).normalize('NFC')
      .replace(/→/g, '->').replace(/−/g, '-').replace(/ | /g, ' ')
      .replace(/[‘’“”–—€…]/g, function (c) { return map[c]; })
      .replace(/\r?\n/g, ' ').replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[^\x00-\xFF]/g, '?');
  }
  function width(str, size, bold) {
    var s = sanitize(str), w = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      w += (c >= 32 && c <= 126 ? HW[c - 32] : 556) * (bold ? 1.06 : 1);
    }
    return w * size / 1000;
  }
  function fit(str, maxW, size, bold) {
    var s = String(str);
    if (width(s, size, bold) <= maxW) return s;
    while (s.length > 1 && width(s + '...', size, bold) > maxW) s = s.slice(0, -1);
    return s + '...';
  }
  function esc(str) { return sanitize(str).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
  function num(n) { return (Math.round(n * 100) / 100).toString(); }
  function rgb(c) { return num(c[0]) + ' ' + num(c[1]) + ' ' + num(c[2]); }
  function eur(v) {
    var n = Math.round((v || 0) * 100) / 100;
    var neg = n < 0; n = Math.abs(n);
    var int = Math.floor(n), dec = Math.round((n - int) * 100);
    if (dec === 100) { int++; dec = 0; }
    var s = String(int).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + s + ',' + String(dec).padStart(2, '0') + ' €';
  }
  function fmtDay(iso, withYear) {
    var d = C.parseISO(iso);
    if (!d) return '-';
    return d.getUTCDate() + ' ' + MONTHS_SHORT[d.getUTCMonth()] + (withYear ? ' ' + d.getUTCFullYear() : '');
  }
  function absDate(start, abs) { return C.addDays(start, abs); }

  /* --------------------------- pagina --------------------------- */
  function Doc() { this.pages = []; this.newPage(); }
  Doc.prototype.newPage = function () {
    this.ops = [];
    this.pages.push(this.ops);
    this.y = PAGE_H - M - 6;
  };
  Doc.prototype.ensure = function (h) { if (this.y - h < M + 24) { this.newPage(); return true; } return false; };
  Doc.prototype.text = function (x, y, str, size, opts) {
    opts = opts || {};
    var t = sanitize(str);
    var px = x;
    if (opts.align === 'right') px = x - width(t, size, opts.bold);
    else if (opts.align === 'center') px = x - width(t, size, opts.bold) / 2;
    this.ops.push('BT /' + (opts.bold ? 'F2' : 'F1') + ' ' + num(size) + ' Tf ' + rgb(opts.color || INK) + ' rg ' + num(px) + ' ' + num(y) + ' Td (' + esc(t) + ') Tj ET');
  };
  Doc.prototype.rect = function (x, y, w, h, fill) {
    this.ops.push('q ' + rgb(fill) + ' rg ' + num(x) + ' ' + num(y) + ' ' + num(w) + ' ' + num(h) + ' re f Q');
  };
  Doc.prototype.line = function (x1, y1, x2, y2, w, color) {
    this.ops.push('q ' + rgb(color || FAINT) + ' RG ' + num(w || 0.6) + ' w ' + num(x1) + ' ' + num(y1) + ' m ' + num(x2) + ' ' + num(y2) + ' l S Q');
  };
  Doc.prototype.heading = function (title, sub) {
    this.ensure(48);
    this.y -= 14;
    this.rect(M, this.y - 3, 3, 14, ACCENT);
    this.text(M + 10, this.y, title, 12, { bold: true });
    if (sub) this.text(M + 18 + width(title, 12, true), this.y, sub, 8.5, { color: MUTED });
    this.y -= 12;
  };
  /**
   * Tabella con intestazione ripetuta a ogni cambio pagina.
   * cols: [{label, w, align}] (w in frazione di CW); rows: [{cells:[], bold, fill, cellFill:[]}]
   */
  Doc.prototype.table = function (cols, rows, opts) {
    opts = opts || {};
    var self = this, rh = opts.rowH || 15, size = opts.size || 8.5;
    var xs = [], x = M;
    cols.forEach(function (c) { xs.push(x); x += c.w * CW; });
    function head() {
      self.rect(M, self.y - rh + 4, CW, rh, HEAD_FILL);
      cols.forEach(function (c, i) {
        var w = c.w * CW, tx = c.align === 'right' ? xs[i] + w - 5 : c.align === 'center' ? xs[i] + w / 2 : xs[i] + 5;
        self.text(tx, self.y - rh + 8.5, c.label.toUpperCase(), 6.8, { bold: true, color: MUTED, align: c.align });
      });
      self.line(M, self.y - rh + 4, M + CW, self.y - rh + 4, 0.6, [0.84, 0.86, 0.91]);
      self.y -= rh;
    }
    this.ensure(rh * 3);
    head();
    rows.forEach(function (r) {
      if (self.ensure(rh + 2)) head();
      if (r.fill) self.rect(M, self.y - rh + 4, CW, rh, r.fill);
      cols.forEach(function (c, i) {
        var w = c.w * CW;
        if (r.cellFill && r.cellFill[i]) {
          self.rect(xs[i] + 1, self.y - rh + 5, w - 2, rh - 2, r.cellFill[i]);
        }
        var val = r.cells[i];
        if (val === undefined || val === null || val === '') return;
        var bold = r.bold || (c.bold && !r.light);
        var s = fit(String(val), w - 10, size, bold);
        var tx = c.align === 'right' ? xs[i] + w - 5 : c.align === 'center' ? xs[i] + w / 2 : xs[i] + 5;
        self.text(tx, self.y - rh + 8.5, s, size, { bold: bold, align: c.align, color: r.color || (c.color) || INK });
      });
      self.line(M, self.y - rh + 4, M + CW, self.y - rh + 4, 0.4);
      self.y -= rh;
    });
    this.y -= 6;
  };

  /* --------------------------- contenuto --------------------------- */
  function build(project, res) {
    res = res || C.compute(project);
    var s = project.setup, r = res.rates, c = res.counts;
    var doc = new Doc();

    // intestazione
    doc.rect(M, doc.y - 58, CW, 64, ACCENT_SOFT);
    doc.rect(M, doc.y - 58, 4, 64, ACCENT);
    doc.text(M + 14, doc.y - 8, 'TRAVELCALCULATOR BY MG V0', 7.5, { bold: true, color: ACCENT });
    doc.text(M + 14, doc.y - 26, fit(project.name, CW - 200, 17, true), 17, { bold: true });
    doc.text(M + 14, doc.y - 42, (r.italy ? 'Trasferta Italia' + (r.noFlights ? ' senza voli' : '') : 'Trasferta estero') +
      '  ·  ' + fmtDay(res.dateFrom) + ' - ' + fmtDay(res.dateTo, true) + '  ·  ' + project.weeks.length + ' settimane', 9, { color: MUTED });
    doc.text(M + CW - 12, doc.y - 10, 'TravelCalculator', 13, { bold: true, color: ACCENT, align: 'right' });
    doc.text(M + CW - 12, doc.y - 21, 'BY MICHELE GRASSELLI', 6.5, { color: MUTED, align: 'right' });
    doc.text(M + CW - 12, doc.y - 42, 'Generato il ' + fmtDay(C.todayISO(), true), 8, { color: MUTED, align: 'right' });
    doc.y -= 74;

    // box totale
    var bw = (CW - 18) / 4, bx = M;
    [
      ['TOTALE STIMATO', eur(res.total), true],
      ['SUBTOTALE', eur(res.subtotal), false],
      ['MAGGIORAZIONE ' + String(res.markupPct).replace('.', ',') + '%', eur(res.markup), false],
      ['PERSONE / VIAGGI', c.people + ' / ' + c.trips, false]
    ].forEach(function (b) {
      doc.rect(bx, doc.y - 40, bw, 44, b[2] ? ACCENT : HEAD_FILL);
      doc.text(bx + 10, doc.y - 12, b[0], 6.8, { bold: true, color: b[2] ? [1, 1, 1] : MUTED });
      doc.text(bx + 10, doc.y - 31, b[1], b[2] ? 15 : 13, { bold: true, color: b[2] ? [1, 1, 1] : INK });
      bx += bw + 6;
    });
    doc.y -= 52;

    // setup
    doc.heading('Setup', 'costi unitari per persona · auto: 1 ogni 3 persone');
    var setupRows = [
      ['Tipo di trasferta', r.italy ? 'Italia' : 'Estero', 'Hotel', eur(s.hotel) + ' / notte'],
      ['Trasferta Italia senza voli', r.noFlights ? 'Si' : 'No', 'Auto per/da aeroporto', r.noFlights ? '- (senza voli)' : eur(s.airportCar) + ' / tratta'],
      ['Indennità di trasferta', eur(r.allowance) + ' / notte', 'Auto in loco', eur(s.siteCar) + ' / giorno'],
      ['Pranzo', eur(s.lunch), 'Volo solo andata', r.noFlights ? '- (senza voli)' : (s.flight ? eur(s.flight) : 'non impostato')],
      ['Cena', eur(s.dinner), 'Prima settimana', fmtDay(s.startDate, true)]
    ];
    doc.table([
      { label: 'Voce', w: 0.25, color: MUTED }, { label: 'Valore', w: 0.25, bold: true },
      { label: 'Voce', w: 0.25, color: MUTED }, { label: 'Valore', w: 0.25, bold: true }
    ], setupRows.map(function (x) { return { cells: x }; }));

    // ripartizione
    doc.heading('Ripartizione dei costi');
    var hints = {
      flights: r.noFlights ? 'senza voli' : c.flights + ' voli x ' + eur(r.flight),
      airportCar: r.noFlights ? 'senza voli' : c.airportTransfers + ' tratte x ' + eur(r.airportCar),
      siteCar: c.siteCarDays + ' giorni-auto x ' + eur(s.siteCar) + ' (max ' + c.maxCars + ' auto)',
      hotel: c.personNights + ' notti x ' + eur(s.hotel),
      lunch: c.personDays + ' pranzi x ' + eur(s.lunch),
      dinner: c.personDays + ' cene x ' + eur(s.dinner),
      allowance: c.personNights + ' notti x ' + eur(r.allowance)
    };
    var base = res.subtotal || 1;
    var bRows = C.COST_KEYS.map(function (k) {
      return { cells: [C.COST_LABELS[k], hints[k], eur(res.totals[k]), (res.totals[k] / base * 100).toFixed(1).replace('.', ',') + '%'] };
    });
    bRows.push({ cells: ['Spese varie', project.extras.length + ' voci', eur(res.extras), (res.extras / base * 100).toFixed(1).replace('.', ',') + '%'] });
    bRows.push({ cells: ['Subtotale', '', eur(res.subtotal), '100%'], bold: true, fill: HEAD_FILL });
    bRows.push({ cells: ['Maggiorazione', String(res.markupPct).replace('.', ',') + '% sul subtotale', eur(res.markup), ''] });
    bRows.push({ cells: ['TOTALE', '', eur(res.total), ''], bold: true, fill: ACCENT_SOFT, color: ACCENT });
    doc.table([
      { label: 'Voce', w: 0.28 }, { label: 'Dettaglio', w: 0.42, color: MUTED },
      { label: 'Importo', w: 0.18, align: 'right', bold: true }, { label: '%', w: 0.12, align: 'right', color: MUTED }
    ], bRows);

    // per settimana
    doc.heading('Costi per settimana', 'spese varie escluse');
    var wRows = res.weeks.map(function (w) {
      var k = w.costs;
      return { cells: ['Sett. ' + (w.index + 1), 'CW' + w.cw, fmtDay(w.start) + ' - ' + fmtDay(w.end), w.people, w.personDays,
        eur(k.flights), eur(k.airportCar + k.siteCar), eur(k.hotel), eur(k.lunch + k.dinner), eur(k.allowance), eur(w.total)] };
    });
    var sumK = { flights: 0, car: 0, hotel: 0, meals: 0, allowance: 0, total: 0, pd: 0 };
    res.weeks.forEach(function (w) {
      sumK.flights += w.costs.flights; sumK.car += w.costs.airportCar + w.costs.siteCar; sumK.hotel += w.costs.hotel;
      sumK.meals += w.costs.lunch + w.costs.dinner; sumK.allowance += w.costs.allowance; sumK.total += w.total; sumK.pd += w.personDays;
    });
    wRows.push({ cells: ['Totale', '', '', c.people, sumK.pd, eur(sumK.flights), eur(sumK.car), eur(sumK.hotel), eur(sumK.meals), eur(sumK.allowance), eur(sumK.total)], bold: true, fill: HEAD_FILL });
    doc.table([
      { label: 'Sett.', w: 0.07 }, { label: 'CW', w: 0.07, color: MUTED }, { label: 'Periodo', w: 0.12 },
      { label: 'Pers.', w: 0.05, align: 'right' }, { label: 'Gg-pers.', w: 0.07, align: 'right' },
      { label: 'Voli', w: 0.1, align: 'right' }, { label: 'Auto', w: 0.1, align: 'right' }, { label: 'Hotel', w: 0.1, align: 'right' },
      { label: 'Pasti', w: 0.1, align: 'right' }, { label: 'Indennità', w: 0.1, align: 'right' }, { label: 'Totale', w: 0.12, align: 'right', bold: true }
    ], wRows, { size: 7.8 });

    // per risorsa
    doc.heading('Costi per risorsa', 'auto ripartite tra chi le usa');
    if (!res.resources.length) {
      doc.text(M + 5, doc.y - 6, 'Nessuna persona inserita.', 9, { color: MUTED });
      doc.y -= 20;
    } else {
      var rRows = res.resources.map(function (p) {
        var k = p.costs;
        var periods = p.stays.map(function (st) { return fmtDay(absDate(s.startDate, st.start)) + '-' + fmtDay(absDate(s.startDate, st.end)); }).join(', ');
        return { cells: [p.rid, periods, p.days, p.nights, eur(k.flights), eur(k.airportCar + k.siteCar), eur(k.hotel), eur(k.lunch + k.dinner), eur(k.allowance), eur(p.total)] };
      });
      rRows.push({ cells: ['Totale', c.trips + ' viaggi', c.personDays, c.personNights, eur(res.totals.flights), eur(res.totals.airportCar + res.totals.siteCar),
        eur(res.totals.hotel), eur(res.totals.lunch + res.totals.dinner), eur(res.totals.allowance), eur(res.travel)], bold: true, fill: HEAD_FILL });
      doc.table([
        { label: 'Risorsa', w: 0.08, bold: true }, { label: 'Periodi on site', w: 0.19, color: MUTED },
        { label: 'Giorni', w: 0.06, align: 'right' }, { label: 'Notti', w: 0.06, align: 'right' },
        { label: 'Voli', w: 0.1, align: 'right' }, { label: 'Auto', w: 0.1, align: 'right' }, { label: 'Hotel', w: 0.1, align: 'right' },
        { label: 'Pasti', w: 0.1, align: 'right' }, { label: 'Indennità', w: 0.1, align: 'right' }, { label: 'Totale', w: 0.11, align: 'right', bold: true }
      ], rRows, { size: 7.8 });
    }

    // spese varie
    doc.heading('Spese varie');
    if (!project.extras.length) {
      doc.text(M + 5, doc.y - 6, 'Nessuna spesa varia.', 9, { color: MUTED });
      doc.y -= 20;
    } else {
      var eRows = project.extras.map(function (e) { return { cells: [e.desc || '(senza descrizione)', String(e.qty).replace('.', ','), eur(e.unit), eur(e.qty * e.unit)] }; });
      eRows.push({ cells: ['Totale spese varie', '', '', eur(res.extras)], bold: true, fill: HEAD_FILL });
      doc.table([
        { label: 'Descrizione', w: 0.55 }, { label: 'Q.tà', w: 0.1, align: 'right' },
        { label: 'Importo', w: 0.17, align: 'right' }, { label: 'Totale', w: 0.18, align: 'right', bold: true }
      ], eRows);
    }

    // pianificazione
    doc.heading('Pianificazione presenze', 'pieno = giorno spuntato · tenue = on site nel weekend tra settimane collegate');
    project.weeks.forEach(function (w, wi) {
      var wk = res.weeks[wi];
      var people = w.people.slice().sort(function (a, b) { return C.ridCompare(a.rid, b.rid); });
      var cols = [{ label: 'Sett. ' + (wi + 1) + ' · CW' + wk.cw, w: 0.2, bold: true }];
      for (var i = 0; i < 7; i++) {
        cols.push({ label: WD[i] + ' ' + C.parseISO(C.addDays(wk.start, i)).getUTCDate(), w: 0.065, align: 'center' });
      }
      cols.push({ label: 'Giorni', w: 0.1, align: 'right' }, { label: 'Notti', w: 0.1, align: 'right' }, { label: 'Costo', w: 0.145, align: 'right', bold: true });
      var rows = people.length ? people.map(function (p) {
        var rr = res.byRid[p.rid];
        var cells = [p.rid], fills = [null];
        for (var d = 0; d < 7; d++) {
          var on = p.days[d], auto = !on && rr && rr.covered[wi * 7 + d];
          cells.push('');
          fills.push(on ? BLUE : auto ? BLUE_SOFT : d >= 5 ? WEEKEND : null);
        }
        cells.push(rr ? rr.weekDays[wi] : 0, rr ? rr.weekNights[wi] : 0, eur(rr ? rr.weekCost[wi] : 0));
        fills.push(null, null, null);
        return { cells: cells, cellFill: fills };
      }) : [{ cells: ['Nessuna persona'], light: true, color: MUTED }];
      doc.table(cols, rows, { rowH: 14, size: 8 });
    });

    // piè di pagina
    var total = doc.pages.length;
    doc.pages.forEach(function (ops, i) {
      ops.push('q ' + rgb(FAINT) + ' RG 0.6 w ' + num(M) + ' ' + num(M + 6) + ' m ' + num(M + CW) + ' ' + num(M + 6) + ' l S Q');
      var o = doc.ops; doc.ops = ops;
      doc.text(M, M - 6, 'TravelCalculator by MG V0  ·  by Michele Grasselli  ·  ' + sanitize(project.name), 7, { color: MUTED });
      doc.text(M + CW, M - 6, 'Pagina ' + (i + 1) + ' di ' + total, 7, { color: MUTED, align: 'right' });
      doc.ops = o;
    });

    return serialize(doc.pages.map(function (ops) { return ops.join('\n') + '\n'; }), project.name);
  }

  /* --------------------------- scrittura --------------------------- */
  function toLatin1(str) {
    var out = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
    return out;
  }
  function serialize(contents, title) {
    var parts = [], length = 0, offsets = [];
    function raw(s) { var b = toLatin1(s); parts.push(b); length += b.length; }
    function obj(n, body) { offsets[n] = length; raw(n + ' 0 obj\n' + body + '\nendobj\n'); }
    var pageCount = contents.length, total = 5 + pageCount * 2;
    raw('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    var kids = [];
    for (var i = 0; i < pageCount; i++) kids.push((6 + i * 2) + ' 0 R');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pageCount + ' >>');
    obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    obj(5, '<< /Title (' + esc(title || 'Trasferta') + ') /Author (Michele Grasselli) /Creator (TravelCalculator by MG V0) /Producer (TravelCalculator by MG V0) >>');
    for (i = 0; i < pageCount; i++) {
      obj(6 + i * 2, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + num(PAGE_W) + ' ' + num(PAGE_H) +
        '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /ProcSet [/PDF /Text] >> /Contents ' + (7 + i * 2) + ' 0 R >>');
      obj(7 + i * 2, '<< /Length ' + contents[i].length + ' >>\nstream\n' + contents[i] + 'endstream');
    }
    var xrefPos = length;
    var xref = 'xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n';
    for (i = 1; i <= total; i++) xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    raw(xref);
    raw('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n');
    var out = new Uint8Array(length), off = 0;
    parts.forEach(function (p) { out.set(p, off); off += p.length; });
    return out;
  }

  return { build: build };
})();
