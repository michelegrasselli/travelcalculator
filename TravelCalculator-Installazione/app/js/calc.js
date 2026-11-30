/* ============================================================
   TravelCalculator by MG — motore di calcolo (senza dipendenze)
   Espone window.TCCalc: modello dati, normalizzazione e calcolo
   dei costi di trasferta.
   ============================================================ */
window.TCCalc = (function () {
  'use strict';

  var CATS = ['HW', 'SW', 'PMPE', 'Varie'];
  var FORMAT = 'travelcalculator-project';
  var FILE_VERSION = 1;
  var PEOPLE_PER_CAR = 3;
  var DAY = 86400000;

  var DEFAULT_SETUP = {
    mode: 'estero',          // 'estero' | 'italia'
    noFlights: false,        // "Trasferta Italia senza voli"
    allowanceItaly: 15,      // €/notte fuori, per persona
    allowanceAbroad: 26,     // €/notte fuori, per persona
    lunch: 25,
    dinner: 35,
    hotel: 80,               // €/notte
    airportCar: 150,         // € per singola tratta PER/DA aeroporto
    siteCar: 150,            // €/giorno auto in loco
    flight: null,            // € volo solo andata (nessun default)
    startDate: null          // lunedì della prima settimana (YYYY-MM-DD)
  };

  var COST_KEYS = ['flights', 'airportCar', 'siteCar', 'hotel', 'lunch', 'dinner', 'allowance'];
  var COST_LABELS = {
    flights: 'Voli',
    airportCar: 'Auto per/da aeroporto',
    siteCar: 'Auto in loco',
    hotel: 'Hotel',
    lunch: 'Pranzi',
    dinner: 'Cene',
    allowance: 'Indennità di trasferta',
    extras: 'Spese varie'
  };

  /* ----------------------------- utilità ----------------------------- */
  function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function parseISO(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return dt;
  }
  function toISO(dt) { return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate()); }
  function addDays(iso, n) {
    var d = parseISO(iso);
    if (!d) return iso;
    return toISO(new Date(d.getTime() + n * DAY));
  }
  function mondayOf(iso) {
    var d = parseISO(iso);
    if (!d) return null;
    var wd = (d.getUTCDay() + 6) % 7;
    return toISO(new Date(d.getTime() - wd * DAY));
  }
  function todayISO() {
    var n = new Date();
    return n.getFullYear() + '-' + pad2(n.getMonth() + 1) + '-' + pad2(n.getDate());
  }
  function isoWeek(iso) {
    var d = parseISO(iso);
    if (!d) return 0;
    var t = new Date(d.getTime());
    t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7));
    var firstThu = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
    return 1 + Math.round(((t - firstThu) / DAY - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
  }
  function money(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
    if (!isFinite(n)) return null;
    return Math.max(0, Math.round(n * 100) / 100);
  }
  function round2(n) { return Math.round(n * 100) / 100; }
  function parseRid(rid) {
    var m = /^(HW|SW|PMPE|Varie)(\d{1,3})$/.exec(String(rid || ''));
    return m ? { cat: m[1], num: +m[2] } : null;
  }
  function ridCompare(a, b) {
    var pa = parseRid(a), pb = parseRid(b);
    if (!pa || !pb) return String(a).localeCompare(String(b));
    var c = CATS.indexOf(pa.cat) - CATS.indexOf(pb.cat);
    return c || pa.num - pb.num;
  }

  /* ----------------------------- modello ----------------------------- */
  function newSetup() {
    var s = JSON.parse(JSON.stringify(DEFAULT_SETUP));
    s.startDate = mondayOf(todayISO());
    return s;
  }
  function newProject() {
    var now = new Date().toISOString();
    return {
      name: 'Nuova trasferta',
      createdAt: now,
      updatedAt: now,
      setup: newSetup(),
      markupPct: 0,
      weeks: [{ id: uid(), people: [] }],
      extras: []
    };
  }
  function newPerson(rid) {
    return { rid: rid, days: [true, true, true, true, true, true, true], linked: true };
  }
  function nextRid(project, cat) {
    var max = 0;
    project.weeks.forEach(function (w) {
      w.people.forEach(function (p) {
        var r = parseRid(p.rid);
        if (r && r.cat === cat && r.num > max) max = r.num;
      });
    });
    return cat + (max + 1);
  }

  /* --------------------------- normalizzazione --------------------------- */
  function normalizeSetup(raw) {
    var d = newSetup();
    raw = raw && typeof raw === 'object' ? raw : {};
    var s = {};
    s.mode = raw.mode === 'italia' ? 'italia' : 'estero';
    s.noFlights = !!raw.noFlights;
    ['allowanceItaly', 'allowanceAbroad', 'lunch', 'dinner', 'hotel', 'airportCar', 'siteCar'].forEach(function (k) {
      var v = money(raw[k]);
      s[k] = v === null ? d[k] : v;
    });
    s.flight = money(raw.flight);
    s.startDate = mondayOf(raw.startDate) || d.startDate;
    return s;
  }
  function normalizeProject(raw) {
    if (raw && raw.format === FORMAT && raw.project) raw = raw.project;
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.weeks)) throw new Error('File non riconosciuto: non è una trasferta di TravelCalculator.');
    var p = newProject();
    p.name = String(raw.name || p.name).slice(0, 80);
    if (typeof raw.createdAt === 'string') p.createdAt = raw.createdAt;
    p.setup = normalizeSetup(raw.setup);
    var mk = parseFloat(raw.markupPct);
    p.markupPct = isFinite(mk) ? Math.max(-100, Math.min(1000, Math.round(mk * 100) / 100)) : 0;
    p.weeks = raw.weeks.slice(0, 104).map(function (w) {
      var seen = {};
      var people = (Array.isArray(w && w.people) ? w.people : []).filter(function (pp) {
        if (!pp || !parseRid(pp.rid) || seen[pp.rid]) return false;
        seen[pp.rid] = true;
        return true;
      }).map(function (pp) {
        var days = Array.isArray(pp.days) ? pp.days : [];
        return {
          rid: pp.rid,
          days: [0, 1, 2, 3, 4, 5, 6].map(function (i) { return !!days[i]; }),
          linked: pp.linked !== false
        };
      });
      return { id: (w && typeof w.id === 'string' && w.id) || uid(), people: people };
    });
    if (!p.weeks.length) p.weeks = [{ id: uid(), people: [] }];
    p.extras = (Array.isArray(raw.extras) ? raw.extras : []).slice(0, 200).map(function (e) {
      e = e || {};
      var q = parseFloat(e.qty);
      return {
        id: (typeof e.id === 'string' && e.id) || uid(),
        desc: String(e.desc || '').slice(0, 120),
        qty: isFinite(q) ? Math.max(0, Math.round(q * 100) / 100) : 1,
        unit: money(e.unit) || 0
      };
    });
    return p;
  }
  function exportFile(project) {
    return { format: FORMAT, version: FILE_VERSION, exportedAt: new Date().toISOString(), project: project };
  }

  /* ----------------------------- calcolo ----------------------------- */
  function zeroCosts() {
    var c = {};
    COST_KEYS.forEach(function (k) { c[k] = 0; });
    return c;
  }
  function sumCosts(c) {
    var t = 0;
    COST_KEYS.forEach(function (k) { t += c[k]; });
    return t;
  }
  function runsOf(days) {
    var runs = [], a = -1;
    for (var i = 0; i <= 7; i++) {
      if (i < 7 && days[i]) { if (a < 0) a = i; }
      else if (a >= 0) { runs.push([a, i - 1]); a = -1; }
    }
    return runs;
  }

  /**
   * Calcola tutti i costi della trasferta.
   * - Ogni risorsa (HW1, SW2...) ha delle permanenze (stay) continue: dal giorno di
   *   arrivo al giorno di partenza. Una permanenza si interrompe quando i giorni
   *   spuntati non sono contigui o quando la risorsa non è collegata alla settimana
   *   precedente; se la stessa risorsa è collegata tra due settimane consecutive
   *   resta on site anche nei giorni intermedi (weekend).
   * - Per ogni permanenza: 2 voli (andata e ritorno), 2 tratte auto aeroporto,
   *   pranzo e cena ogni giorno, auto in loco ogni giorno,
   *   notti = giorni − 1 con hotel e indennità.
   * - Auto (in loco e aeroporto): 1 auto ogni 3 persone, ripartita tra chi la usa.
   */
  function compute(project) {
    var s = project.setup;
    var italy = s.mode === 'italia';
    var noFl = italy && s.noFlights;
    var allowanceRate = italy ? s.allowanceItaly : s.allowanceAbroad;
    var flightPrice = noFl ? 0 : (s.flight || 0);
    var airportPrice = noFl ? 0 : s.airportCar;
    var weeks = project.weeks;
    var nWeeks = weeks.length;

    // permanenze per risorsa
    var ridSet = {};
    weeks.forEach(function (w) { w.people.forEach(function (p) { ridSet[p.rid] = true; }); });
    var rids = Object.keys(ridSet).sort(ridCompare);
    var resources = {};
    rids.forEach(function (rid) {
      var stays = [], open = null;
      for (var wi = 0; wi < nWeeks; wi++) {
        var entry = null;
        weeks[wi].people.forEach(function (p) { if (p.rid === rid) entry = p; });
        var runs = entry ? runsOf(entry.days) : [];
        if (!runs.length) {
          if (open) { stays.push(open); open = null; }
          continue;
        }
        for (var ri = 0; ri < runs.length; ri++) {
          var A = wi * 7 + runs[ri][0], B = wi * 7 + runs[ri][1];
          if (ri === 0 && open && entry.linked && open.lastWeek === wi - 1) {
            open.end = B;
            open.lastWeek = wi;
            open.linkedWeeks.push(wi);
          } else {
            if (open) stays.push(open);
            open = { start: A, end: B, lastWeek: wi, linkedWeeks: [] };
          }
        }
      }
      if (open) stays.push(open);
      var info = parseRid(rid);
      resources[rid] = {
        rid: rid, cat: info.cat, stays: stays,
        days: 0, nights: 0, costs: zeroCosts(), total: 0,
        weekDays: new Array(nWeeks).fill(0), weekNights: new Array(nWeeks).fill(0), weekCost: new Array(nWeeks).fill(0),
        covered: {}
      };
    });

    // conteggi giornalieri
    var totalDays = nWeeks * 7;
    var presence = new Array(totalDays).fill(0);
    var arrivals = new Array(totalDays).fill(0);
    var departures = new Array(totalDays).fill(0);
    rids.forEach(function (rid) {
      resources[rid].stays.forEach(function (st) {
        for (var d = st.start; d <= st.end; d++) presence[d]++;
        arrivals[st.start]++;
        departures[st.end]++;
      });
    });

    var totals = zeroCosts();
    var weekCosts = [];
    for (var w = 0; w < nWeeks; w++) weekCosts.push(zeroCosts());
    var catCosts = {};
    CATS.forEach(function (c) { catCosts[c] = zeroCosts(); });
    var carsPerDay = new Array(totalDays).fill(0);
    var siteCarDays = 0, airportTransfers = 0;

    for (var d = 0; d < totalDays; d++) {
      var cars = Math.ceil(presence[d] / PEOPLE_PER_CAR);
      carsPerDay[d] = cars;
      siteCarDays += cars;
      totals.siteCar += cars * s.siteCar;
      weekCosts[Math.floor(d / 7)].siteCar += cars * s.siteCar;
      var ac = Math.ceil(arrivals[d] / PEOPLE_PER_CAR) + Math.ceil(departures[d] / PEOPLE_PER_CAR);
      if (!noFl) airportTransfers += ac;
      totals.airportCar += ac * airportPrice;
      weekCosts[Math.floor(d / 7)].airportCar += ac * airportPrice;
    }

    function add(r, key, amount, day) {
      r.costs[key] += amount;
      r.weekCost[Math.floor(day / 7)] += amount;
      catCosts[r.cat][key] += amount;
    }

    var trips = 0, personDays = 0, personNights = 0;
    rids.forEach(function (rid) {
      var r = resources[rid];
      r.stays.forEach(function (st) {
        trips++;
        var days = st.end - st.start + 1;
        r.days += days;
        r.nights += days - 1;
        for (var d = st.start; d <= st.end; d++) {
          var wk = Math.floor(d / 7);
          r.covered[d] = true;
          r.weekDays[wk]++;
          add(r, 'lunch', s.lunch, d);
          add(r, 'dinner', s.dinner, d);
          add(r, 'siteCar', carsPerDay[d] * s.siteCar / presence[d], d);
          if (d < st.end) {
            r.weekNights[wk]++;
            add(r, 'hotel', s.hotel, d);
            add(r, 'allowance', allowanceRate, d);
          }
        }
        add(r, 'flights', flightPrice, st.start);
        add(r, 'flights', flightPrice, st.end);
        add(r, 'airportCar', Math.ceil(arrivals[st.start] / PEOPLE_PER_CAR) * airportPrice / arrivals[st.start], st.start);
        add(r, 'airportCar', Math.ceil(departures[st.end] / PEOPLE_PER_CAR) * airportPrice / departures[st.end], st.end);
        // totali indipendenti dalla ripartizione
        totals.lunch += days * s.lunch;
        totals.dinner += days * s.dinner;
        totals.hotel += (days - 1) * s.hotel;
        totals.allowance += (days - 1) * allowanceRate;
        totals.flights += 2 * flightPrice;
        var ws = Math.floor(st.start / 7), we = Math.floor(st.end / 7);
        weekCosts[ws].flights += flightPrice;
        weekCosts[we].flights += flightPrice;
        for (var dd = st.start; dd <= st.end; dd++) {
          var k = Math.floor(dd / 7);
          weekCosts[k].lunch += s.lunch;
          weekCosts[k].dinner += s.dinner;
          if (dd < st.end) { weekCosts[k].hotel += s.hotel; weekCosts[k].allowance += allowanceRate; }
        }
      });
      r.total = sumCosts(r.costs);
      personDays += r.days;
      personNights += r.nights;
    });

    COST_KEYS.forEach(function (k) { totals[k] = round2(totals[k]); });
    var travel = round2(sumCosts(totals));
    var extras = 0;
    project.extras.forEach(function (e) { extras += (e.qty || 0) * (e.unit || 0); });
    extras = round2(extras);
    var subtotal = round2(travel + extras);
    var markup = round2(subtotal * (project.markupPct || 0) / 100);

    var weeksOut = weekCosts.map(function (c, i) {
      var start = addDays(s.startDate, i * 7);
      var people = 0;
      rids.forEach(function (rid) { if (resources[rid].weekDays[i] > 0) people++; });
      return {
        index: i, start: start, end: addDays(start, 6), cw: isoWeek(start),
        costs: c, total: round2(sumCosts(c)), people: people,
        personDays: rids.reduce(function (a, rid) { return a + resources[rid].weekDays[i]; }, 0)
      };
    });

    var cats = CATS.map(function (c) {
      var n = rids.filter(function (rid) { return resources[rid].cat === c && resources[rid].stays.length; }).length;
      return { cat: c, people: n, costs: catCosts[c], total: round2(sumCosts(catCosts[c])) };
    });

    var warnings = [];
    if (!noFl && !s.flight && trips) warnings.push('Costo del volo non impostato: i voli sono calcolati a 0 €.');

    return {
      rates: { allowance: allowanceRate, flight: flightPrice, airportCar: airportPrice, noFlights: noFl, italy: italy },
      resources: rids.map(function (rid) { return resources[rid]; }).filter(function (r) { return r.stays.length; }),
      byRid: resources,
      weeks: weeksOut,
      cats: cats,
      totals: totals,
      travel: travel,
      extras: extras,
      subtotal: subtotal,
      markupPct: project.markupPct || 0,
      markup: markup,
      total: round2(subtotal + markup),
      counts: {
        people: rids.filter(function (rid) { return resources[rid].stays.length; }).length,
        trips: trips,
        flights: noFl ? 0 : trips * 2,
        airportTransfers: airportTransfers,
        siteCarDays: siteCarDays,
        maxCars: Math.max.apply(null, carsPerDay.concat([0])),
        personDays: personDays,
        personNights: personNights
      },
      warnings: warnings,
      dateFrom: s.startDate,
      dateTo: addDays(s.startDate, nWeeks * 7 - 1)
    };
  }

  return {
    CATS: CATS, FORMAT: FORMAT, FILE_VERSION: FILE_VERSION, COST_KEYS: COST_KEYS, COST_LABELS: COST_LABELS,
    DEFAULT_SETUP: DEFAULT_SETUP, PEOPLE_PER_CAR: PEOPLE_PER_CAR,
    uid: uid, parseISO: parseISO, toISO: toISO, addDays: addDays, mondayOf: mondayOf, isoWeek: isoWeek,
    todayISO: todayISO, money: money, round2: round2, parseRid: parseRid, ridCompare: ridCompare,
    newProject: newProject, newSetup: newSetup, newPerson: newPerson, nextRid: nextRid,
    normalizeProject: normalizeProject, exportFile: exportFile, compute: compute
  };
})();
