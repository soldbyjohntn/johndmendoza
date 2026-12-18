/* Mendoza CRM — contract deadline math. No screen code here, so it can be tested on its own.
   Dates are plain 'YYYY-MM-DD' wall-calendar dates in the deal's own time zone. */
(function (root) {
  'use strict';
  const pad = (n) => String(n).padStart(2, '0');
  const toUTC = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const fromUTC = (dt) => `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
  const add = (s, n) => { const dt = toUTC(s); dt.setUTCDate(dt.getUTCDate() + n); return fromUTC(dt); };
  const dow = (s) => toUTC(s).getUTCDay();
  const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const long = (s) => { if (!/^\d{4}-\d{2}-\d{2}/.test(s || '')) return ''; const dt = toUTC(s.slice(0, 10)); return `${DOW[dt.getUTCDay()].slice(0, 3)}, ${MON[dt.getUTCMonth()]} ${dt.getUTCDate()}, ${dt.getUTCFullYear()}`; };

  // Federal legal public holidays listed in 5 U.S.C. 6103, plus the weekday on which each is observed
  // when it falls on a weekend. Observed days are marked so the screen can ask for a check.
  const cache = {};
  function holidays(year) {
    if (cache[year]) return cache[year];
    const h = {};
    const nth = (month, weekday, n) => { const first = new Date(Date.UTC(year, month, 1)); const off = (weekday - first.getUTCDay() + 7) % 7; return fromUTC(new Date(Date.UTC(year, month, 1 + off + (n - 1) * 7))); };
    const last = (month, weekday) => { const end = new Date(Date.UTC(year, month + 1, 0)); const off = (end.getUTCDay() - weekday + 7) % 7; return fromUTC(new Date(Date.UTC(year, month + 1, -off))); };
    const fixed = (month, day, name) => {
      const s = `${year}-${pad(month)}-${pad(day)}`; h[s] = { name };
      const wd = dow(s);
      if (wd === 6) { const o = add(s, -1); if (!h[o]) h[o] = { name: name + ' (observed)', observed: true }; }
      if (wd === 0) { const o = add(s, 1); if (!h[o]) h[o] = { name: name + ' (observed)', observed: true }; }
    };
    fixed(1, 1, "New Year's Day"); fixed(6, 19, 'Juneteenth'); fixed(7, 4, 'Independence Day'); fixed(11, 11, 'Veterans Day'); fixed(12, 25, 'Christmas Day');
    h[nth(0, 1, 3)] = { name: 'Martin Luther King Jr. Day' };
    h[nth(1, 1, 3)] = { name: "Washington's Birthday" };
    h[last(4, 1)] = { name: 'Memorial Day' };
    h[nth(8, 1, 1)] = { name: 'Labor Day' };
    h[nth(9, 1, 2)] = { name: 'Columbus Day' };
    h[nth(10, 4, 4)] = { name: 'Thanksgiving Day' };
    cache[year] = h; return h;
  }
  function holiday(s) {
    const y = Number(s.slice(0, 4));
    const hit = holidays(y)[s]; if (hit) return hit;
    if (s.slice(5) === '12-31' && dow(s) === 5) return { name: "New Year's Day (observed)", observed: true }; // Jan 1 on a Saturday
    return null;
  }
  // Why a day is not a business day under a rule, or '' if it is one. withHolidays=false means weekends only.
  function offDay(s, withHolidays) {
    const wd = dow(s);
    if (wd === 6 || wd === 0) return { why: 'a ' + DOW[wd] };
    if (withHolidays) { const h = holiday(s); if (h) return { why: h.name + ', a federal holiday', observed: !!h.observed }; }
    return null;
  }

  /* item: { kind:'fixed'|'triggered', fixedDate, trigger:'ev:<id>'|'it:<id>', days, dir:'after'|'before',
             unit:'calendar'|'business', startNext:boolean, roll:'none'|'next'|'next_wk'|'prev', endTime:'HH:MM' }
     Returns { due:'YYYY-MM-DDTHH:MM'|null, state:'ok'|'nostart'|'incomplete', steps:[text], observed:boolean, base } */
  const clock = (t) => { const p = String(t).split(':').map(Number); return isNaN(p[0]) ? String(t) : `${((p[0] + 11) % 12) + 1}:${String(p[1] || 0).padStart(2, '0')} ${p[0] < 12 ? 'AM' : 'PM'}`; };
  function calc(ct, item, depth) {
    depth = depth || 0;
    const steps = []; const out = (state) => ({ due: null, state, steps, observed: false });
    const withHol = item.roll !== 'next_wk';
    let d, observed = false;
    if (item.kind === 'fixed') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(item.fixedDate || '')) { steps.push('No date has been entered yet.'); return out('incomplete'); }
      d = item.fixedDate; steps.push(`Fixed date written in the agreement: ${long(d)}.`);
    } else {
      if (!item.trigger) { steps.push('No starting event has been chosen yet.'); return out('incomplete'); }
      let base = '', label = '';
      if (item.trigger.indexOf('ev:') === 0) {
        const e = (ct.events || []).find((x) => 'ev:' + x.id === item.trigger);
        if (!e) { steps.push('The starting event no longer exists.'); return out('incomplete'); }
        label = e.name;
        if (!e.date) { steps.push(`The clock has not started. It starts when "${e.name}" happens, and that has no date yet.`); return out('nostart'); }
        base = e.date; steps.push(`The clock starts with "${e.name}" on ${long(base)}${e.time ? ' at ' + clock(e.time) : ''}.`);
      } else {
        const o = (ct.items || []).find((x) => 'it:' + x.id === item.trigger);
        if (!o || depth > 6 || o.id === item.id) { steps.push('The deadline this one is counted from no longer exists.'); return out('incomplete'); }
        label = o.name;
        const r = calc(ct, o, depth + 1);
        if (!r.due) { steps.push(`This is counted from "${o.name}", which has no date yet.`); return out('nostart'); }
        base = r.due.slice(0, 10); steps.push(`This is counted from "${o.name}", currently ${long(base)}.`);
      }
      if (item.days === '' || item.days == null || isNaN(Number(item.days)) || Number(item.days) < 0) { steps.push('The number of days has not been entered yet.'); return out('incomplete'); }
      const n = Math.floor(Number(item.days)); const before = item.dir === 'before'; const biz = item.unit === 'business';
      if (n === 0) { d = base; steps.push(`Zero days: the same day as "${label}".`); }
      else if (!biz) {
        if (before) { d = add(base, -n); steps.push(`${n} calendar day${n === 1 ? '' : 's'} before ${long(base)} is ${long(d)}.`); }
        else if (item.startNext !== false) { d = add(base, n); steps.push(`Day 1 is the day after, ${long(add(base, 1))}. Day ${n} is ${long(d)}.`); }
        else { d = add(base, n - 1); steps.push(`Day 1 is the starting date itself, ${long(base)}. Day ${n} is ${long(d)}.`); }
      } else {
        let cur = base, count = 0, skipped = 0;
        if (!before && item.startNext === false && !offDay(base, withHol)) count = 1;
        let guard = 0;
        while (count < n && guard++ < 4000) { cur = add(cur, before ? -1 : 1); if (offDay(cur, withHol)) skipped++; else count++; }
        d = cur;
        steps.push(`${n} business day${n === 1 ? '' : 's'} ${before ? 'before' : 'after'} ${long(base)}${!before && item.startNext === false ? ', counting the starting date as day 1 if it is a business day' : ''}, skipping ${skipped} weekend${withHol ? ' or federal holiday' : ''} day${skipped === 1 ? '' : 's'}: ${long(d)}.`);
      }
    }
    // weekend and holiday treatment for the date the count lands on
    const first = offDay(d, withHol);
    if (first) {
      if (item.roll === 'none' || !item.roll) {
        steps.push(`${long(d)} is ${first.why}. This item is set to stay on that date, with no weekend or holiday adjustment.`);
        if (first.observed) observed = true;
      } else {
        const dirn = item.roll === 'prev' ? -1 : 1; let cur = d, guard = 0, o;
        while ((o = offDay(cur, withHol)) && guard++ < 30) { steps.push(`${long(cur)} is ${o.why}.`); if (o.observed) observed = true; cur = add(cur, dirn); }
        steps.push(`It moves to the ${dirn > 0 ? 'next' : 'previous'} business day: ${long(cur)}.`);
        d = cur;
      }
    } else if (item.roll && item.roll !== 'none') steps.push(`${long(d)} is a business day, so no weekend or holiday adjustment applies.`);
    const time = /^\d{2}:\d{2}$/.test(item.endTime || '') ? item.endTime : '23:59';
    return { due: d + 'T' + time, state: 'ok', steps, observed };
  }

  // Current wall-clock date and time in a time zone, as 'YYYY-MM-DDTHH:MM'.
  function nowIn(tz, at) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at || new Date());
      const g = (t) => (parts.find((p) => p.type === t) || {}).value;
      return `${g('year')}-${g('month')}-${g('day')}T${g('hour') === '24' ? '00' : g('hour')}:${g('minute')}`;
    } catch (e) { const n = at || new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}T${pad(n.getHours())}:${pad(n.getMinutes())}`; }
  }

  const api = { calc, holidays, holiday, offDay, add, long, nowIn };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CRMDates = api;
})(typeof window !== 'undefined' ? window : globalThis);
