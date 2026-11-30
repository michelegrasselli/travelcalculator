/* ============================================================
   TravelCalculator by MG — interfaccia
   ============================================================ */
(function () {
  'use strict';

  var C = window.TCCalc;
  var STORE = 'travelcalculator.project.v1';
  var MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
  var WD = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
  var WD_LONG = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
  var CAT_COLORS = { HW: '#4f46e5', SW: '#0d9488', PMPE: '#d97706', Varie: '#db2777' };
  var KEY_COLORS = {
    flights: '#4f46e5', airportCar: '#7c3aed', siteCar: '#a855f7', hotel: '#0ea5e9',
    lunch: '#10b981', dinner: '#059669', allowance: '#f59e0b', extras: '#db2777'
  };
  var CHECK = '<svg viewBox="0 0 16 16"><path d="M3.6 8.4l2.9 2.8 5.9-6.3" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_TRASH = '<svg viewBox="0 0 16 16"><path d="M3 4.5h10M6.4 4.5V3h3.2v1.5M4.4 4.5l.6 8.5h6l.6-8.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_X = '<svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var ICON_NEXT = '<svg viewBox="0 0 16 16"><path d="M2.5 8h9M8.5 4.5L12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_LINK = '<svg viewBox="0 0 16 16"><path d="M6.6 9.4l2.8-2.8M7.2 4.6l1-1a2.6 2.6 0 013.7 3.7l-1 1M8.8 11.4l-1 1a2.6 2.6 0 01-3.7-3.7l1-1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  var ICON_PLANE = '<svg viewBox="0 0 16 16"><path d="M2 9.2l12-5.2-3.3 9.8-3-3.4-3.3 1.8.6-3.1z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';

  var $ = function (id) { return document.getElementById(id); };
  var eurFmt = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function eur(v) { return eurFmt.format(Math.round((v || 0) * 100) / 100); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtDay(iso, withYear) {
    var d = C.parseISO(iso);
    if (!d) return '—';
    return d.getUTCDate() + ' ' + MONTHS_SHORT[d.getUTCMonth()] + (withYear ? ' ' + d.getUTCFullYear() : '');
  }
  function fmtRange(a, b) { return fmtDay(a) + ' – ' + fmtDay(b, true); }
  function slug(s) {
    var out = String(s || 'trasferta').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
    return out || 'trasferta';
  }

  /* ----------------------------- stato ----------------------------- */
  var state = { project: null, result: null, drag: null };

  function load() {
    try {
      var raw = localStorage.getItem(STORE);
      if (raw) return C.normalizeProject(JSON.parse(raw));
    } catch (e) { /* stato non leggibile: si riparte */ }
    return C.newProject();
  }
  function save() {
    state.project.updatedAt = new Date().toISOString();
    try { localStorage.setItem(STORE, JSON.stringify(state.project)); } catch (e) { /* storage pieno o bloccato */ }
  }
  function snapshot() { return JSON.stringify(state.project); }
  function restore(snap) {
    state.project = C.normalizeProject(JSON.parse(snap));
    renderAll();
  }

  /* ----------------------------- toast & dialog ----------------------------- */
  var toastTimer = null;
  function toast(msg, undoSnap) {
    var t = $('toast');
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (undoSnap ? '<button type="button">Annulla</button>' : '');
    t.hidden = false;
    if (undoSnap) {
      t.querySelector('button').onclick = function () { restore(undoSnap); t.hidden = true; };
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, undoSnap ? 6000 : 3200);
  }
  function confirmBox(title, text, okLabel) {
    return new Promise(function (resolve) {
      var dlg = $('confirmDlg');
      $('confirmTitle').textContent = title;
      $('confirmText').textContent = text;
      $('confirmOk').textContent = okLabel || 'Conferma';
      dlg.returnValue = '';
      dlg.onclose = function () { resolve(dlg.returnValue === 'ok'); };
      dlg.showModal();
    });
  }

  /* ----------------------------- render ----------------------------- */
  function renderAll() {
    renderSetup();
    renderExtras();
    refresh();
  }
  function refresh() {
    state.result = C.compute(state.project);
    renderSetupState();
    renderWeeks();
    renderSummary();
    renderStats();
    save();
  }
  function refreshLight() {
    state.result = C.compute(state.project);
    renderSummary();
    renderStats();
    save();
  }

  /* ---- setup ---- */
  function renderSetup() {
    var s = state.project.setup;
    $('projectName').value = state.project.name;
    document.querySelectorAll('[data-k]').forEach(function (inp) {
      var v = s[inp.dataset.k];
      inp.value = v === null || v === undefined ? '' : v;
    });
    $('startDate').value = s.startDate;
    $('noFlights').checked = !!s.noFlights;
  }
  function renderSetupState() {
    var s = state.project.setup;
    var italy = s.mode === 'italia';
    var r = state.result.rates;
    document.querySelectorAll('.segmented button').forEach(function (b) {
      var on = b.dataset.mode === s.mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    var nf = $('noFlights');
    nf.disabled = !italy;
    $('noFlightsWrap').classList.toggle('disabled', !italy);
    $('noFlightsWrap').title = italy ? 'Azzera il costo dei voli e delle auto per/da aeroporto' : 'Disponibile solo per trasferta Italia';
    document.querySelectorAll('[data-allow]').forEach(function (f) {
      var active = f.dataset.allow === s.mode;
      f.classList.toggle('is-active', active);
      f.classList.toggle('is-off', !active);
    });
    document.querySelectorAll('[data-fl]').forEach(function (f) { f.classList.toggle('is-off', r.noFlights); });
    var flightField = document.querySelector('[data-k="flight"]').closest('.field');
    flightField.classList.toggle('need', !r.noFlights && !s.flight);
    var warn = $('setupWarn');
    warn.hidden = !state.result.warnings.length;
    warn.textContent = state.result.warnings.join(' ');
    var meta = (italy ? 'Trasferta Italia' + (r.noFlights ? ' senza voli' : '') : 'Trasferta estero') +
      ' · indennità ' + eur(r.allowance) + '/notte · ' + fmtRange(state.result.dateFrom, state.result.dateTo);
    $('projectMeta').textContent = meta;
  }

  /* ---- settimane ---- */
  function weekHas(wi, rid) {
    var w = state.project.weeks[wi];
    return !!w && w.people.some(function (p) { return p.rid === rid; });
  }
  function renderWeeks() {
    var res = state.result;
    var html = state.project.weeks.map(function (w, wi) {
      var wk = res.weeks[wi];
      var people = w.people.slice().sort(function (a, b) { return C.ridCompare(a.rid, b.rid); });
      var steppers = C.CATS.map(function (cat) {
        var n = w.people.filter(function (p) { return C.parseRid(p.rid).cat === cat; }).length;
        return '<div class="stepper" title="Persone ' + cat + ' in questa settimana">' +
          '<button type="button" data-act="dec" data-cat="' + cat + '" aria-label="Togli ' + cat + '">−</button>' +
          '<span style="color:' + CAT_COLORS[cat] + '">' + cat + ' <i>' + n + '</i></span>' +
          '<button type="button" data-act="inc" data-cat="' + cat + '" aria-label="Aggiungi ' + cat + '">+</button></div>';
      }).join('');
      var head = '<div class="week-head">' +
        '<span class="week-badge">Settimana ' + (wi + 1) + '</span>' +
        '<span class="week-cw">CW' + wk.cw + '</span>' +
        '<span class="week-dates">' + fmtRange(wk.start, wk.end) + '</span>' +
        '<div class="steppers">' + steppers + '</div>' +
        '<span class="week-total" title="Costo della settimana (spese varie escluse)">' + eur(wk.total) + '</span>' +
        '<button type="button" class="icon-btn" data-act="continue" title="Continua tutte le risorse nella settimana successiva (restano on site nel weekend)">' + ICON_NEXT + '</button>' +
        '<button type="button" class="icon-btn del" data-act="delweek" title="Elimina la settimana">' + ICON_TRASH + '</button>' +
        '</div>';
      var body;
      if (!people.length) {
        body = '<div class="week-empty">Nessuna persona. Usa <b>+</b> su HW, SW, PMPE o Varie, oppure trascina qui una risorsa da un\'altra settimana.</div>';
      } else {
        var ths = WD.map(function (d, i) {
          return '<th class="day' + (i >= 5 ? ' we' : '') + '" data-act="col" data-d="' + i + '" title="' + WD_LONG[i] + ': clic per spuntare/togliere tutti">' +
            d + '<small>' + C.parseISO(C.addDays(wk.start, i)).getUTCDate() + '</small></th>';
        }).join('');
        var rows = people.map(function (p) {
          var r = res.byRid[p.rid];
          var cat = C.parseRid(p.rid).cat;
          var prev = wi > 0 && weekHas(wi - 1, p.rid);
          var link = prev
            ? '<button type="button" class="link-btn' + (p.linked ? ' on' : '') + '" data-act="link" title="' +
              (p.linked ? 'Collegata alla settimana precedente: resta on site nel weekend, nessun volo in mezzo. Clic per farla rientrare.' :
                'Non collegata: rientra a casa tra le due settimane (voli di ritorno e nuova andata). Clic per collegarla.') + '">' +
              (p.linked ? ICON_LINK + 'on site' : ICON_PLANE + 'rientra') + '</button>'
            : '';
          var days = p.days.map(function (on, i) {
            var abs = wi * 7 + i;
            var auto = !on && r && r.covered[abs];
            return '<td class="' + (i >= 5 ? 'we' : '') + '"><button type="button" class="day-btn' + (on ? ' on' : auto ? ' auto' : '') + '" data-act="day" data-d="' + i + '" title="' +
              WD_LONG[i] + (on ? ': presente' : auto ? ': on site (weekend tra settimane collegate)' : ': assente') + '">' + CHECK + '</button></td>';
          }).join('');
          return '<tr data-rid="' + p.rid + '">' +
            '<td class="l"><div class="rcell"><span class="chip ' + cat + '" draggable="true" data-rid="' + p.rid + '" title="Trascina su un\'altra settimana per continuare la stessa risorsa"><span class="grip">⋮⋮</span>' + p.rid + '</span>' + link + '</div></td>' +
            days +
            '<td>' + (r ? r.weekDays[wi] : 0) + '</td>' +
            '<td>' + (r ? r.weekNights[wi] : 0) + '</td>' +
            '<td class="r cost">' + eur(r ? r.weekCost[wi] : 0) + '</td>' +
            '<td><button type="button" class="icon-btn del" data-act="delperson" title="Togli ' + p.rid + ' da questa settimana">' + ICON_X + '</button></td>' +
            '</tr>';
        }).join('');
        body = '<div class="ptable-wrap"><table class="ptable"><thead><tr><th class="l">Risorsa</th>' + ths +
          '<th>Giorni</th><th>Notti</th><th class="r">Costo</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>';
      }
      return '<section class="card week" data-wi="' + wi + '">' + head + body + '</section>';
    }).join('');
    $('weeks').innerHTML = html;
  }

  /* ---- spese varie ---- */
  function renderExtras() {
    var list = state.project.extras;
    if (!list.length) {
      $('extras').innerHTML = '<div class="extras-empty">Nessuna spesa varia. Usa <b>+ Spesa</b> per aggiungere visti, assicurazioni, parcheggi, bagagli…</div>';
      return;
    }
    $('extras').innerHTML = '<table class="extras-table"><thead><tr><th style="width:52%">Descrizione</th><th class="r" style="width:12%">Q.tà</th>' +
      '<th class="r" style="width:18%">Importo €</th><th class="r">Totale</th><th></th></tr></thead><tbody>' +
      list.map(function (e) {
        return '<tr data-id="' + e.id + '">' +
          '<td><input type="text" data-f="desc" maxlength="120" placeholder="Descrizione" value="' + esc(e.desc) + '"></td>' +
          '<td><input type="number" data-f="qty" min="0" step="1" value="' + e.qty + '"></td>' +
          '<td><input type="number" data-f="unit" min="0" step="0.01" value="' + e.unit + '"></td>' +
          '<td class="r tot">' + eur(e.qty * e.unit) + '</td>' +
          '<td><button type="button" class="icon-btn del" data-act="delextra" title="Elimina la spesa">' + ICON_X + '</button></td></tr>';
      }).join('') + '</tbody></table>';
  }

  /* ---- riepilogo ---- */
  function buildSummarySkeleton() {
    $('summary').innerHTML =
      '<div class="sum-hero"><div class="lbl">Totale stimato</div><div class="big" id="sumTotalBig">—</div><div class="sub" id="sumHeroSub"></div></div>' +
      '<div class="sum-sec"><h4>Ripartizione costi</h4><div id="sumBreak"></div>' +
      '<div class="srow total"><div class="name"><span>Subtotale</span></div><div class="val" id="sumSubtotal"></div></div>' +
      '<div class="mk-row"><label for="markupPct" style="display:flex;align-items:center;gap:8px">Maggiorazione ' +
      '<span class="markup"><input type="number" id="markupPct" step="0.5" min="-100" max="1000"><em>%</em></span></label>' +
      '<span class="val" id="sumMarkup"></span></div>' +
      '<div class="srow grand total"><div class="name"><span>Totale</span></div><div class="val" id="sumTotal"></div></div></div>' +
      '<div class="sum-sec"><h4>Per categoria</h4><div id="sumCats"></div></div>' +
      '<div class="sum-sec"><h4>Per settimana</h4><div id="sumWeeks"></div></div>' +
      '<div class="sum-sec"><h4>Per risorsa</h4><div id="sumPeople"></div></div>';
  }
  function row(color, name, val, hint, pct) {
    return '<div class="srow"><div class="name">' + (color ? '<span class="sw" style="background:' + color + '"></span>' : '') +
      '<span>' + esc(name) + (hint ? ' <span class="hint">' + esc(hint) + '</span>' : '') + '</span></div>' +
      '<div class="val">' + eur(val) + '</div>' +
      (pct !== undefined ? '<div class="bar"><i style="width:' + Math.max(0, Math.min(100, pct)).toFixed(1) + '%;background:' + color + '"></i></div>' : '') + '</div>';
  }
  function renderSummary() {
    var res = state.result, s = state.project.setup, c = res.counts, r = res.rates;
    var base = res.subtotal || 1;
    var hints = {
      flights: r.noFlights ? 'senza voli' : c.flights + ' × ' + eur(r.flight),
      airportCar: r.noFlights ? 'senza voli' : c.airportTransfers + ' tratte',
      siteCar: c.siteCarDays + ' giorni-auto',
      hotel: c.personNights + ' notti',
      lunch: c.personDays + ' pranzi',
      dinner: c.personDays + ' cene',
      allowance: c.personNights + ' × ' + eur(r.allowance) + (r.italy ? ' (Italia)' : ' (estero)')
    };
    var html = C.COST_KEYS.map(function (k) {
      return row(KEY_COLORS[k], C.COST_LABELS[k], res.totals[k], hints[k], res.totals[k] / base * 100);
    }).join('');
    html += row(KEY_COLORS.extras, C.COST_LABELS.extras, res.extras, state.project.extras.length + ' voci', res.extras / base * 100);
    $('sumBreak').innerHTML = html;
    $('sumSubtotal').textContent = eur(res.subtotal);
    $('sumMarkup').textContent = eur(res.markup);
    $('sumTotal').textContent = eur(res.total);
    $('sumTotalBig').textContent = eur(res.total);
    $('sumHeroSub').textContent = c.people + (c.people === 1 ? ' persona' : ' persone') + ' · ' + c.trips + (c.trips === 1 ? ' viaggio' : ' viaggi') +
      ' · ' + state.project.weeks.length + (state.project.weeks.length === 1 ? ' settimana' : ' settimane') +
      (res.markupPct ? ' · maggiorazione ' + String(res.markupPct).replace('.', ',') + '%' : '');
    var mk = $('markupPct');
    if (document.activeElement !== mk) mk.value = state.project.markupPct;

    var travelBase = res.travel || 1;
    $('sumCats').innerHTML = res.cats.map(function (k) {
      return row(CAT_COLORS[k.cat], k.cat, k.total, k.people + (k.people === 1 ? ' persona' : ' persone'), k.total / travelBase * 100);
    }).join('');
    $('sumWeeks').innerHTML = res.weeks.map(function (w) {
      return row(null, 'Sett. ' + (w.index + 1) + ' · CW' + w.cw, w.total, w.people + ' pers. · ' + fmtDay(w.start), undefined);
    }).join('');
    if (!res.resources.length) {
      $('sumPeople').innerHTML = '<div class="sum-empty">Aggiungi persone alle settimane per vedere il dettaglio.</div>';
    } else {
      $('sumPeople').innerHTML = '<table class="rtable"><thead><tr><th>Risorsa</th><th>Viaggi</th><th>Giorni</th><th>Notti</th><th>Totale</th></tr></thead><tbody>' +
        res.resources.map(function (p) {
          return '<tr><td><span class="chip ' + p.cat + '">' + p.rid + '</span></td><td>' + p.stays.length + '</td><td>' + p.days + '</td><td>' + p.nights +
            '</td><td class="b">' + eur(p.total) + '</td></tr>';
        }).join('') + '</tbody></table>';
    }
  }

  function renderStats() {
    var res = state.result, c = res.counts;
    var parts = [
      '<span><b>' + state.project.weeks.length + '</b> settimane</span>',
      '<span><b>' + c.people + '</b> persone</span>',
      '<span><b>' + c.trips + '</b> viaggi</span>',
      '<span><b>' + c.personDays + '</b> giorni-persona</span>',
      '<span><b>' + c.personNights + '</b> notti</span>',
      '<span>auto max <b>' + c.maxCars + '</b></span>',
      '<span>' + fmtRange(res.dateFrom, res.dateTo) + '</span>'
    ];
    $('statsbar').innerHTML = parts.join('<span class="dot"></span>') + '<span class="pill">Totale ' + eur(res.total) + '</span>';
  }

  /* ----------------------------- azioni ----------------------------- */
  function addWeek() {
    state.project.weeks.push({ id: C.uid(), people: [] });
    refresh();
    var cards = document.querySelectorAll('.week');
    if (cards.length) cards[cards.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function addRidToWeek(wi, rid) {
    var w = state.project.weeks[wi];
    if (!w || weekHas(wi, rid)) return false;
    w.people.push(C.newPerson(rid));
    return true;
  }
  function onWeeksClick(e) {
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var card = btn.closest('.week');
    if (!card) return;
    var wi = +card.dataset.wi;
    var week = state.project.weeks[wi];
    var tr = btn.closest('tr[data-rid]');
    var rid = tr && tr.dataset.rid;
    var person = rid ? week.people.filter(function (p) { return p.rid === rid; })[0] : null;
    var act = btn.dataset.act;
    var snap;

    if (act === 'inc') {
      week.people.push(C.newPerson(C.nextRid(state.project, btn.dataset.cat)));
    } else if (act === 'dec') {
      var mine = week.people.filter(function (p) { return C.parseRid(p.rid).cat === btn.dataset.cat; })
        .sort(function (a, b) { return C.ridCompare(b.rid, a.rid); });
      if (!mine.length) return;
      snap = snapshot();
      week.people.splice(week.people.indexOf(mine[0]), 1);
      toast(mine[0].rid + ' tolto dalla settimana ' + (wi + 1), snap);
    } else if (act === 'day' && person) {
      var d = +btn.dataset.d;
      person.days[d] = !person.days[d];
    } else if (act === 'col') {
      var col = +btn.dataset.d;
      var allOn = week.people.every(function (p) { return p.days[col]; });
      week.people.forEach(function (p) { p.days[col] = !allOn; });
    } else if (act === 'link' && person) {
      person.linked = !person.linked;
      toast(person.linked ? rid + ' resta on site tra le settimane ' + wi + ' e ' + (wi + 1) : rid + ' rientra tra le settimane ' + wi + ' e ' + (wi + 1));
    } else if (act === 'delperson' && person) {
      snap = snapshot();
      week.people.splice(week.people.indexOf(person), 1);
      toast(rid + ' tolto dalla settimana ' + (wi + 1), snap);
    } else if (act === 'continue') {
      if (!week.people.length) { toast('La settimana è vuota: niente da continuare.'); return; }
      if (wi === state.project.weeks.length - 1) state.project.weeks.push({ id: C.uid(), people: [] });
      var added = 0;
      week.people.forEach(function (p) { if (addRidToWeek(wi + 1, p.rid)) added++; });
      toast(added ? added + ' risorse continuate nella settimana ' + (wi + 2) + ' (on site nel weekend)' : 'Tutte le risorse sono già nella settimana ' + (wi + 2));
    } else if (act === 'delweek') {
      snap = snapshot();
      if (state.project.weeks.length === 1) {
        week.people = [];
        toast('Settimana svuotata', snap);
      } else {
        state.project.weeks.splice(wi, 1);
        toast('Settimana ' + (wi + 1) + ' eliminata', snap);
      }
    } else {
      return;
    }
    refresh();
  }

  /* ---- drag & drop ---- */
  function clearDrop() {
    document.querySelectorAll('.drop-ok').forEach(function (el) { el.classList.remove('drop-ok'); });
  }
  function setupDnd() {
    var weeksEl = $('weeks');
    weeksEl.addEventListener('dragstart', function (e) {
      var chip = e.target.closest && e.target.closest('.chip[data-rid]');
      if (!chip) return;
      var card = chip.closest('.week');
      state.drag = { rid: chip.dataset.rid, wi: +card.dataset.wi };
      e.dataTransfer.effectAllowed = 'copy';
      try { e.dataTransfer.setData('text/plain', chip.dataset.rid); } catch (err) { /* ignorato */ }
      chip.classList.add('dragging');
    });
    document.addEventListener('dragend', function () {
      state.drag = null;
      clearDrop();
      document.querySelectorAll('.chip.dragging').forEach(function (c) { c.classList.remove('dragging'); });
    });
    weeksEl.addEventListener('dragover', function (e) {
      if (!state.drag) return;
      var card = e.target.closest('.week');
      if (!card) return;
      var wi = +card.dataset.wi;
      if (wi === state.drag.wi || weekHas(wi, state.drag.rid)) { e.dataTransfer.dropEffect = 'none'; return; }
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!card.classList.contains('drop-ok')) { clearDrop(); card.classList.add('drop-ok'); }
    });
    weeksEl.addEventListener('dragleave', function (e) {
      var card = e.target.closest('.week');
      if (card && !card.contains(e.relatedTarget)) card.classList.remove('drop-ok');
    });
    weeksEl.addEventListener('drop', function (e) {
      if (!state.drag) return;
      var card = e.target.closest('.week');
      if (!card) return;
      e.preventDefault();
      var wi = +card.dataset.wi, rid = state.drag.rid;
      if (addRidToWeek(wi, rid)) {
        var near = weekHas(wi - 1, rid) || weekHas(wi + 1, rid);
        toast(near ? rid + ' aggiunto alla settimana ' + (wi + 1) + ': resta on site nel weekend, nessun volo in mezzo'
          : rid + ' aggiunto alla settimana ' + (wi + 1) + ' (settimane non consecutive: nuovo viaggio)');
        refresh();
      }
      clearDrop();
    });
    var dn = $('dropNew');
    dn.addEventListener('dragover', function (e) {
      if (!state.drag) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      dn.classList.add('drop-ok');
    });
    dn.addEventListener('dragleave', function () { dn.classList.remove('drop-ok'); });
    dn.addEventListener('drop', function (e) {
      if (!state.drag) return;
      e.preventDefault();
      var rid = state.drag.rid;
      state.project.weeks.push({ id: C.uid(), people: [C.newPerson(rid)] });
      toast(rid + ' continuato nella nuova settimana ' + state.project.weeks.length);
      clearDrop();
      refresh();
    });
  }

  /* ----------------------------- import/export ----------------------------- */
  function download(bytesOrText, type, filename) {
    var blob = new Blob([bytesOrText], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
  }
  function baseName() { return slug(state.project.name) + '-' + C.todayISO(); }
  function exportJson() {
    var name = baseName() + '.json';
    download(JSON.stringify(C.exportFile(state.project), null, 2), 'application/json', name);
    toast('Esportato ' + name);
  }
  function exportXlsx() {
    var name = baseName() + '.xlsx';
    download(window.TCXlsx.build(state.project, state.result), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name);
    toast('Esportato ' + name);
  }
  function exportPdf() {
    var name = baseName() + '.pdf';
    download(window.TCPdf.build(state.project, state.result), 'application/pdf', name);
    toast('Esportato ' + name);
  }
  function importFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        var snap = snapshot();
        state.project = C.normalizeProject(data);
        renderAll();
        toast('Importato «' + state.project.name + '»', snap);
      } catch (err) {
        toast('Import non riuscito: ' + (err && err.message ? err.message : 'file non valido'));
      }
    };
    reader.readAsText(file);
  }

  /* ----------------------------- eventi ----------------------------- */
  function bind() {
    $('projectName').addEventListener('input', function (e) {
      state.project.name = e.target.value.slice(0, 80) || 'Trasferta';
      save();
    });
    document.querySelectorAll('.segmented button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.project.setup.mode = b.dataset.mode;
        refresh();
      });
    });
    $('noFlights').addEventListener('change', function (e) {
      state.project.setup.noFlights = e.target.checked;
      refresh();
    });
    document.querySelectorAll('[data-k]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var k = inp.dataset.k, v = C.money(inp.value);
        state.project.setup[k] = v === null ? (k === 'flight' ? null : 0) : v;
        refresh();
      });
      inp.addEventListener('change', function () {
        var v = state.project.setup[inp.dataset.k];
        inp.value = v === null ? '' : v;
      });
    });
    $('startDate').addEventListener('change', function (e) {
      var m = C.mondayOf(e.target.value);
      if (!m) { e.target.value = state.project.setup.startDate; return; }
      if (m !== e.target.value) toast('Le settimane partono di lunedì: data spostata al ' + fmtDay(m, true));
      state.project.setup.startDate = m;
      e.target.value = m;
      refresh();
    });
    $('btnDefaults').addEventListener('click', function () {
      var snap = snapshot();
      var s = state.project.setup, d = C.DEFAULT_SETUP;
      ['allowanceItaly', 'allowanceAbroad', 'lunch', 'dinner', 'hotel', 'airportCar', 'siteCar'].forEach(function (k) { s[k] = d[k]; });
      renderSetup();
      refresh();
      toast('Costi predefiniti ripristinati (il volo resta invariato)', snap);
    });
    $('markupPct').addEventListener('input', function (e) {
      var v = parseFloat(String(e.target.value).replace(',', '.'));
      state.project.markupPct = isFinite(v) ? Math.max(-100, Math.min(1000, v)) : 0;
      refreshLight();
    });

    $('weeks').addEventListener('click', onWeeksClick);
    $('btnAddWeek').addEventListener('click', addWeek);
    $('dropNew').addEventListener('click', addWeek);

    $('btnAddExtra').addEventListener('click', function () {
      state.project.extras.push({ id: C.uid(), desc: '', qty: 1, unit: 0 });
      renderExtras();
      refreshLight();
      var inputs = $('extras').querySelectorAll('input[data-f="desc"]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    });
    $('extras').addEventListener('input', function (e) {
      var inp = e.target.closest('input[data-f]');
      if (!inp) return;
      var tr = inp.closest('tr');
      var item = state.project.extras.filter(function (x) { return x.id === tr.dataset.id; })[0];
      if (!item) return;
      var f = inp.dataset.f;
      if (f === 'desc') item.desc = inp.value.slice(0, 120);
      else {
        var v = parseFloat(String(inp.value).replace(',', '.'));
        item[f] = isFinite(v) ? Math.max(0, Math.round(v * 100) / 100) : 0;
      }
      tr.querySelector('.tot').textContent = eur(item.qty * item.unit);
      refreshLight();
    });
    $('extras').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act="delextra"]');
      if (!btn) return;
      var id = btn.closest('tr').dataset.id;
      var snap = snapshot();
      state.project.extras = state.project.extras.filter(function (x) { return x.id !== id; });
      renderExtras();
      refreshLight();
      toast('Spesa eliminata', snap);
    });

    $('btnNew').addEventListener('click', function () {
      confirmBox('Nuova stima', 'La stima corrente verrà sostituita da una vuota. Esportala in JSON prima se vuoi conservarla.', 'Nuova stima').then(function (ok) {
        if (!ok) return;
        var snap = snapshot();
        state.project = C.newProject();
        renderAll();
        toast('Nuova stima creata', snap);
      });
    });
    $('btnImport').addEventListener('click', function () { $('fileInput').click(); });
    $('fileInput').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) importFile(f);
      e.target.value = '';
    });
    $('btnJson').addEventListener('click', exportJson);
    $('btnXlsx').addEventListener('click', exportXlsx);
    $('btnPdf').addEventListener('click', exportPdf);
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); exportJson(); }
    });
    setupDnd();
  }

  /* ----------------------------- avvio ----------------------------- */
  state.project = load();
  buildSummarySkeleton();
  bind();
  renderAll();

  // per verifiche dalla console
  window.TCApp = { state: state, refresh: refresh, renderAll: renderAll };
})();
