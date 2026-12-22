/* Mendoza CRM — data layer.
 * Holds the in-memory state, saves it, and keeps it in sync.
 *  - On a plain website (GitHub Pages, a local file) data lives in this browser's localStorage.
 *  - Inside Claude (window.claude present) data lives in the artifact's cloud database, one
 *    document per record, with a local cache so the app opens instantly and works offline. */
window.CRM = (function () {
  'use strict';

  const LOCAL_KEY = 'mendoza-crm-v1';        // website / local-file mode
  const CLOUD_KEY = 'mendoza-crm-cloud-v1';  // cache of cloud data
  const PEND_KEY = 'mendoza-crm-pending-v1'; // paths changed here but not yet confirmed by the cloud
  const SYNC_KEY = 'mendoza-crm-last-sync-v1'; // when this device last matched the cloud
  const COLS = ['people', 'tasks', 'appts', 'deals', 'properties', 'plans', 'templates', 'smartLists', 'intake', 'campaigns'];
  const KEYS = COLS.concat(['events']);
  const ID_OK = /^[A-Za-z0-9_\-.~:@+]{1,120}$/;

  // ---------- utilities ----------
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const pad = (n) => String(n).padStart(2, '0');
  const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = () => dateStr(new Date());
  const parseDate = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return dateStr(d); };
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const sortKeys = (v) => {
    if (Array.isArray(v)) return v.map(sortKeys);
    if (v && typeof v === 'object') { const o = {}; Object.keys(v).sort().forEach((k) => { if (v[k] !== undefined) o[k] = sortKeys(v[k]); }); return o; }
    return v;
  };
  const canon = (v) => JSON.stringify(sortKeys(v));
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };

  const DEFAULT_SETTINGS = {
    agentName: 'John Mendoza', agentPhone: '', agentEmail: '', brokerage: '',
    stages: ['Lead', 'Attempted Contact', 'Hot Prospect', 'Nurture', 'Active Client', 'Under Contract', 'Closed', 'Past Client', 'Sphere', 'Trash'],
    sources: ['Website', 'Email', 'Zillow', 'Realtor.com', 'Facebook', 'Referral', 'Open House', 'Sign Call', 'Sphere', 'Direct Mail', 'Cold Call', 'Other'],
    dealStages: ['Prospect', 'Showing / Listing Appt', 'Offer Made', 'Under Contract', 'Closed'],
    dealTypes: ['Buyer', 'Seller', 'Land', 'Investment / STR'],
    timeframes: ['ASAP', '0-3 months', '3-6 months', '6-12 months', '12+ months', 'Unknown'],
    taskTypes: ['Call', 'Text', 'Email', 'Follow Up', 'Showing', 'Appointment', 'Other'],
    staleDays: 14,
    newLeadPlanId: '',
    leadQuery: 'in:inbox newer_than:14d -from:me',
    handledThreads: [],
    onboarded: false,
  };

  function blank() { const o = { settings: clone(DEFAULT_SETTINGS) }; KEYS.forEach((k) => { o[k] = []; }); return o; }
  function fixPerson(p) {
    ['emails', 'phones', 'tags', 'plans'].forEach((k) => { if (!Array.isArray(p[k])) p[k] = []; });
    if (!p.id) p.id = uid();
    if (!p.created) p.created = new Date().toISOString();
    if (p.lastContacted === undefined) p.lastContacted = null;
    return p;
  }
  function normalize(d) {
    const o = blank();
    if (d && typeof d === 'object') {
      Object.assign(o.settings, d.settings && typeof d.settings === 'object' ? d.settings : {});
      KEYS.forEach((k) => { if (Array.isArray(d[k])) o[k] = d[k].filter((x) => x && typeof x === 'object'); });
    }
    Object.keys(DEFAULT_SETTINGS).forEach((k) => { if (Array.isArray(DEFAULT_SETTINGS[k]) && !Array.isArray(o.settings[k])) o.settings[k] = clone(DEFAULT_SETTINGS[k]); });
    o.people.forEach(fixPerson);
    COLS.forEach((k) => o[k].forEach((x) => { if (!x.id) x.id = uid(); }));
    return o;
  }

  // The state object is never replaced, only refilled, so other files can hold a reference to it.
  const S = blank();
  function fill(d) { const n = normalize(d); Object.keys(n).forEach((k) => { S[k] = n[k]; }); }
  function readStored(key) { const raw = ls.get(key); if (!raw) return null; try { return JSON.parse(raw); } catch (e) { return null; } }

  // ---------- events to the UI ----------
  const subs = new Set();
  const emit = (type) => subs.forEach((fn) => { try { fn(type); } catch (e) { console.error(e); } });

  // ---------- status ----------
  // mode: 'local' (plain website), 'connecting', 'cloud', 'device' (inside Claude but cloud unreachable)
  const st = { mode: 'local', ready: false, timedOut: false, pending: 0, pendingSince: 0, saving: false, error: '', lastSync: '', trimmed: 0, unsyncable: 0, cacheFail: false };
  const has = { gmail: false, calendar: false, downloads: false, ai: false };
  let db = null, mcp = null, dl = null, ask = null;
  let inClaude = false;

  // ---------- cloud sync ----------
  const shadow = new Map(); // path -> canonical JSON the cloud is believed to hold
  const bad = new Set();    // paths the cloud refused this session
  const writes = new Map(); // path -> recent write times
  const seen = {};          // subscription -> true once an authoritative snapshot arrived
  let canFlush = false, flushTimer = null, flushing = false, again = false, backoff = 0;

  function desired() {
    const m = new Map(); let trimmed = 0, unsyncable = 0;
    COLS.forEach((k) => S[k].forEach((it) => { if (ID_OK.test(it.id)) m.set(k + '/' + it.id, it); else unsyncable++; }));
    m.set('meta/settings', S.settings);
    const by = {};
    S.events.forEach((e) => { if (e.personId && ID_OK.test(e.personId)) (by[e.personId] = by[e.personId] || []).push(e); else unsyncable++; });
    Object.keys(by).forEach((pid) => {
      let evs = by[pid]; const all = evs.length;
      while (evs.length > 20 && JSON.stringify(evs).length > 230000) evs = evs.slice(Math.ceil(evs.length / 10)); // stay under the per-document size cap
      trimmed += all - evs.length; m.set('timelines/' + pid, { events: evs });
    });
    st.trimmed = trimmed; st.unsyncable = unsyncable;
    return m;
  }
  function plan() {
    const want = desired(); const ops = [];
    want.forEach((obj, path) => { const c = canon(obj); if (shadow.get(path) !== c && !bad.has(path)) ops.push({ path, c }); });
    shadow.forEach((_, path) => { if (!want.has(path) && !bad.has(path)) ops.push({ path, del: true }); });
    return ops;
  }
  function initShadowFromCache() {
    shadow.clear();
    let pend = []; try { pend = JSON.parse(ls.get(PEND_KEY) || '[]'); } catch (e) { pend = []; }
    const want = desired();
    want.forEach((obj, path) => shadow.set(path, canon(obj)));
    pend.forEach((path) => { if (want.has(path)) shadow.delete(path); else shadow.set(path, '?'); });
  }
  function notePending(ops) {
    st.pending = ops.length; st.pendingSince = ops.length ? st.pendingSince || Date.now() : 0;
    if (inClaude) ls.set(PEND_KEY, JSON.stringify(ops.map((o) => o.path)));
  }
  function noteSynced() { if (db && st.mode === 'cloud' && st.ready && !st.pending && !bad.size) { st.lastSync = new Date().toISOString(); ls.set(SYNC_KEY, st.lastSync); } }
  function scheduleFlush(ms) { clearTimeout(flushTimer); flushTimer = setTimeout(flush, ms == null ? 400 : ms); }

  async function flush() {
    if (!db || !canFlush) { notePending(plan()); emit('status'); return; }
    if (flushing) { again = true; return; }
    flushing = true;
    let retry = false, later = false;
    try {
      const ops = plan(); notePending(ops);
      if (!ops.length) { st.saving = false; noteSynced(); emit('status'); return; }
      st.saving = true; emit('status');
      let i = 0, stop = false;
      const worker = async () => {
        while (i < ops.length && !stop) {
          const op = ops[i++];
          try {
            if (op.del) { await db.doc(op.path).delete(); shadow.delete(op.path); }
            else {
              const now = Date.now(); const w = (writes.get(op.path) || []).filter((x) => now - x < 60000);
              if (w.length >= 8) { later = true; continue; } // never hammer one record: it is saved a little later instead
              w.push(now); writes.set(op.path, w);
              await db.doc(op.path).set(JSON.parse(op.c)); shadow.set(op.path, op.c);
            }
            st.pending = Math.max(0, st.pending - 1);
          } catch (e) {
            const code = e && e.code;
            if (code === 'invalid_argument' || code === 'transform_error') { bad.add(op.path); st.error = 'Some changes could not be saved to the cloud. They are kept on this device.'; }
            else if (code === 'quota_exceeded') { st.error = 'Cloud storage is full. Delete old records, then make any change to retry.'; stop = true; }
            else if (['revoked', 'not_granted', 'capability_disabled', 'capability_removed'].includes(code)) { st.mode = 'device'; stop = true; }
            else { retry = true; stop = true; }
          }
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      if (!retry && !stop) { backoff = 0; if (!bad.size) st.error = ''; }
    } finally {
      flushing = false; st.saving = false;
      notePending(plan()); noteSynced();
      emit('status');
      if (retry) { backoff = Math.min(30000, backoff ? backoff * 2 : 2000); scheduleFlush(backoff + Math.random() * 500); }
      else if (again) { again = false; scheduleFlush(50); }
      else if (later) scheduleFlush(12000);
    }
  }

  function markSeen(name, auth) {
    if (auth) seen[name] = true;
    if (!st.ready && COLS.concat(['timelines', 'meta']).every((k) => seen[k])) {
      st.ready = true; st.timedOut = false; canFlush = true; emit('status'); scheduleFlush(50);
    }
  }
  function onCol(k, snap) {
    const auth = !(snap.metadata && snap.metadata.fromCache);
    const remote = new Map();
    snap.docs.forEach((d) => { if (d.exists !== false) { const data = d.data(); if (data) remote.set(d.id, data); } });
    const out = []; const local = new Set(); let changed = false;
    S[k].forEach((it) => {
      const path = k + '/' + it.id; const loc = canon(it); const dirty = shadow.get(path) !== loc; local.add(it.id);
      if (remote.has(it.id)) {
        const rc = canon(remote.get(it.id));
        if (dirty || rc === loc) out.push(it); else { out.push(JSON.parse(rc)); changed = true; }
      } else if (dirty || !auth) out.push(it);
      else changed = true; // deleted on another device
    });
    remote.forEach((data, id) => {
      if (local.has(id)) return;
      if (shadow.has(k + '/' + id)) return; // deleted here, delete not yet confirmed
      out.push(clone(data)); changed = true;
    });
    if (auth) Array.from(shadow.keys()).forEach((p) => { if (p.startsWith(k + '/') && !remote.has(p.slice(k.length + 1))) shadow.delete(p); });
    remote.forEach((data, id) => shadow.set(k + '/' + id, canon(data)));
    if (k === 'people') out.forEach(fixPerson);
    S[k] = out;
    afterRemote(changed, k, auth);
  }
  function onTimelines(snap) {
    const auth = !(snap.metadata && snap.metadata.fromCache);
    const remote = new Map();
    snap.docs.forEach((d) => { if (d.exists !== false) { const data = d.data(); if (data && Array.isArray(data.events)) remote.set(d.id, data); } });
    const by = {}; S.events.forEach((e) => { (by[e.personId] = by[e.personId] || []).push(e); });
    const out = []; let changed = false;
    Object.keys(by).forEach((pid) => {
      const path = 'timelines/' + pid; const loc = canon({ events: by[pid] }); const dirty = shadow.get(path) !== loc;
      if (remote.has(pid)) {
        const rc = canon(remote.get(pid));
        if (dirty || rc === loc) out.push(...by[pid]); else { out.push(...JSON.parse(rc).events); changed = true; }
      } else if (dirty || !auth) out.push(...by[pid]);
      else { changed = true; shadow.delete(path); }
    });
    remote.forEach((data, pid) => {
      if (by[pid]) return;
      if (shadow.has('timelines/' + pid)) return;
      out.push(...clone(data.events)); changed = true;
    });
    if (auth) Array.from(shadow.keys()).forEach((p) => { if (p.startsWith('timelines/') && !remote.has(p.slice(10))) shadow.delete(p); });
    remote.forEach((data, pid) => shadow.set('timelines/' + pid, canon(data)));
    S.events = out.filter((e) => e && typeof e === 'object');
    afterRemote(changed, 'timelines', auth);
  }
  function onMeta(snap) {
    const auth = !(snap.metadata && snap.metadata.fromCache);
    let changed = false;
    if (snap.exists) {
      const data = snap.data() || {}; const rc = canon(data); const loc = canon(S.settings);
      const dirty = shadow.get('meta/settings') !== loc;
      if (!dirty && rc !== loc) { S.settings = Object.assign(clone(DEFAULT_SETTINGS), JSON.parse(rc)); changed = true; }
      shadow.set('meta/settings', rc);
    }
    afterRemote(changed, 'meta', auth);
  }
  function afterRemote(changed, name, auth) {
    markSeen(name, auth);
    if (changed) { st.cacheFail = !ls.set(CLOUD_KEY, JSON.stringify(S)); emit('remote'); }
    if (canFlush && plan().length) scheduleFlush(); else if (auth && canFlush) noteSynced();
  }
  function onSubError(e) {
    const code = e && e.code;
    if (code === 'revoked' || code === 'not_granted') st.mode = 'device';
    st.error = st.error || 'Lost the live connection to your cloud data. Reload the page to reconnect.';
    emit('status');
  }
  function subscribe() {
    COLS.forEach((k) => db.collection(k).onSnapshot((snap) => onCol(k, snap), onSubError));
    db.collection('timelines').onSnapshot(onTimelines, onSubError);
    db.doc('meta/settings').onSnapshot(onMeta, onSubError);
    setTimeout(() => { if (!st.ready) { st.timedOut = true; canFlush = true; emit('status'); scheduleFlush(50); } }, 10000);
  }

  function enterClaude() {
    if (inClaude) return; inClaude = true;
    fill(readStored(CLOUD_KEY)); st.lastSync = ls.get(SYNC_KEY) || '';
    initShadowFromCache();
    st.mode = 'connecting'; emit('remote'); emit('status');
    const use = (name) => { try { return Promise.resolve(window.claude.use(name)).catch(() => null); } catch (e) { return Promise.resolve(null); } };
    use('db').then((d) => {
      if (!d) { st.mode = 'device'; st.timedOut = true; emit('status'); return; }
      db = d; st.mode = 'cloud'; emit('status');
      try { subscribe(); } catch (e) { console.error(e); st.mode = 'device'; st.timedOut = true; emit('status'); }
    });
    use('sample').then((f) => { ask = f; has.ai = typeof f === 'function'; emit('status'); });
    use('downloads').then((d) => { dl = d; has.downloads = !!d; emit('status'); });
    use('mcp').then((m) => {
      if (!m) return; mcp = m;
      m.listTools().then((r) => {
        const names = ((r && r.servers) || []).filter((s) => s.kind !== 'artifact').map((s) => s.server);
        has.gmail = names.includes('Gmail'); has.calendar = names.includes('Google Calendar');
      }).catch(() => { has.gmail = true; has.calendar = true; }).then(() => emit('status'));
    });
  }

  // ---------- public: saving ----------
  function save() {
    if (inClaude) { st.cacheFail = !ls.set(CLOUD_KEY, JSON.stringify(S)); bad.clear(); notePending(plan()); scheduleFlush(); }
    else if (!ls.set(LOCAL_KEY, JSON.stringify(S))) st.error = 'Could not save. Browser storage may be full or blocked.';
    emit('change');
  }
  function replaceAll(d) { fill(d); S.settings.onboarded = true; save(); }

  // ---------- starter content and sample data ----------
  function starter() {
    if (S.templates.length || S.plans.length) return;
    const T = (name, type, subject, body) => { const t = { id: uid(), name, type, subject, body }; S.templates.push(t); return t; };
    const t1 = T('New lead: intro text', 'text', '', 'Hi {first_name}, this is {agent_name}. Thanks for reaching out! Are you looking to buy, sell, or both? Happy to send you listings that fit what you want.');
    const t2 = T('New lead: intro email', 'email', 'Your home search in East Tennessee', 'Hi {first_name},\n\nThanks for reaching out! I\'m {agent_name}, and I help buyers and sellers across Sevier and Blount County with homes, land, and cabin/STR investments.\n\nWhat area and price range are you thinking? I can set you up with a custom search so you see new listings the moment they hit the market.\n\nTalk soon,\n{agent_name}\n{agent_phone}');
    const t3 = T('Check-in text', 'text', '', 'Hey {first_name}, {agent_name} here, just checking in. Anything new on your search? A few new listings came up I think you\'d like.');
    const t4 = T('Past client: home anniversary', 'email', 'Happy home anniversary!', 'Hi {first_name},\n\nHard to believe it\'s been a year! I hope you\'re loving the place. If you ever want a quick value update or need a contractor recommendation, just reply.\n\n{agent_name}');
    T('Seller: value report follow-up', 'email', 'Your home value report', 'Hi {first_name},\n\nAs promised, I put together a market analysis for your property. Do you have 15 minutes this week to walk through it together?\n\n{agent_name}\n{agent_phone}');
    const P = (name, steps) => { const p = { id: uid(), name, steps: steps.map(([day, type, title, tpl]) => ({ day, type, title, templateId: tpl ? tpl.id : '' })) }; S.plans.push(p); return p; };
    const first = P('New Lead: 14-Day Speed to Lead', [[0, 'Call', 'Call new lead right away'], [0, 'Text', 'Send intro text', t1], [0, 'Email', 'Send intro email', t2], [1, 'Call', 'Second call attempt'], [3, 'Text', 'Check-in text', t3], [7, 'Call', 'Week 1 call'], [14, 'Follow Up', 'Decide: move to Nurture or Hot']]);
    P('Long-Term Nurture (Monthly)', [[30, 'Text', 'Monthly check-in text', t3], [60, 'Call', 'Market update call'], [90, 'Email', 'Quarterly market email']]);
    P('Past Client Touches', [[90, 'Call', '90-day check-in'], [365, 'Email', 'Home anniversary email', t4]]);
    if (!S.settings.newLeadPlanId) S.settings.newLeadPlanId = first.id;
  }
  function sample() {
    const t = todayStr();
    const ago = (d, h) => { const x = parseDate(addDays(t, -d)); x.setHours(h == null ? 10 : h); return x.toISOString(); };
    const mk = (o) => fixPerson(Object.assign({ id: uid(), sample: true, address: '', timeframe: 'Unknown', priceMin: '', priceMax: '', propertyType: '', areas: '', background: '', birthday: '', closeAnniversary: '', lastContacted: null }, o));
    const ppl = [
      mk({ firstName: 'Maria', lastName: 'Lopez', emails: ['maria.lopez@example.com'], phones: ['8655550142'], stage: 'Lead', source: 'Website', tags: ['Buyer', 'Spanish'], created: ago(0, 8), timeframe: '0-3 months', priceMin: 300000, priceMax: 425000, propertyType: 'Single Family', areas: 'Sevierville, Seymour' }),
      mk({ firstName: 'Derek', lastName: 'Hall', emails: ['dhall@example.com'], phones: ['4235550178'], stage: 'Hot Prospect', source: 'Zillow', tags: ['Buyer', 'STR Investor'], created: ago(9), lastContacted: ago(2), timeframe: 'ASAP', priceMin: 500000, priceMax: 800000, propertyType: 'Cabin / STR', areas: 'Pigeon Forge, Gatlinburg' }),
      mk({ firstName: 'Linda', lastName: 'Carter', emails: ['lcarter@example.com'], phones: ['8655550199'], stage: 'Active Client', source: 'Referral', tags: ['Seller'], created: ago(30), lastContacted: ago(1), address: '412 Ridge View Ln, Maryville, TN', propertyType: 'Single Family' }),
      mk({ firstName: 'Tom', lastName: 'Becker', emails: ['tbecker@example.com'], phones: ['8655550111'], stage: 'Nurture', source: 'Facebook', tags: ['Land'], created: ago(60), lastContacted: ago(25), timeframe: '6-12 months', priceMin: 50000, priceMax: 150000, propertyType: 'Land', areas: 'Wears Valley' }),
      mk({ firstName: 'Ashley', lastName: 'Nguyen', emails: ['ashley.n@example.com'], phones: ['8655550166'], stage: 'Under Contract', source: 'Open House', tags: ['Buyer', 'First-Time Buyer'], created: ago(45), lastContacted: ago(0, 9), priceMax: 350000, areas: 'Maryville, Alcoa' }),
      mk({ firstName: 'Robert', lastName: 'Jenkins', phones: ['8655550123'], stage: 'Lead', source: 'Sign Call', created: ago(1, 15) }),
      mk({ firstName: 'Carlos', lastName: 'Ramirez', emails: ['cramirez@example.com'], phones: ['8655550155'], stage: 'Past Client', source: 'Sphere', tags: ['Spanish', 'Past Client'], created: ago(400), lastContacted: ago(70), closeAnniversary: addDays(t, 12).slice(5) }),
      mk({ firstName: 'Susan', lastName: 'Whitfield', emails: ['swhitfield@example.com'], phones: ['8655550188'], stage: 'Attempted Contact', source: 'Realtor.com', tags: ['Seller'], created: ago(4), lastContacted: ago(3), timeframe: '3-6 months', address: '88 Laurel Creek Rd, Townsend, TN' }),
    ];
    const P = (i) => ppl[i].id;
    S.people.push(...ppl);
    const ev = (i, type, body, date, outcome) => S.events.push(Object.assign({ id: uid(), personId: P(i), type, body, date }, outcome ? { outcome } : {}));
    ev(0, 'system', 'Lead came in from the website: "Looking for a 3BR in Sevierville under $425k."', ago(0, 8));
    ev(1, 'call', 'Wants 2-3 cabins as an STR portfolio. Pre-approved to $800k. Prefers walkable to the Parkway.', ago(2), 'Talked');
    ev(1, 'text', 'Sent 4 cabin listings in Pigeon Forge.', ago(2, 14));
    ev(2, 'note', 'Listing appointment went well. Target list price $465k. Needs to paint the deck before photos.', ago(1));
    ev(3, 'call', 'Left a voicemail about the new 5 acre listing in Wears Valley.', ago(25), 'Left Voicemail');
    ev(4, 'note', 'Inspection scheduled. Lender: First Horizon.', ago(0, 9));
    ev(6, 'call', 'Doing great, may want to buy a rental next year.', ago(70), 'Talked');
    ev(7, 'call', '', ago(3), 'No Answer');
    const task = (i, title, type, due) => S.tasks.push({ id: uid(), sample: true, personId: P(i), title, type, due: addDays(t, due), done: false });
    task(0, 'Call new lead right away', 'Call', 0); task(5, 'Return sign call', 'Call', -1); task(1, 'Send STR revenue projections', 'Email', 0);
    task(2, 'Schedule listing photos', 'Follow Up', 2); task(3, 'Monthly check-in text', 'Text', 5); task(7, 'Second call attempt', 'Call', -2);
    const appt = (i, title, d, h, m, location) => S.appts.push({ id: uid(), sample: true, personId: P(i), title, start: `${addDays(t, d)}T${pad(h)}:${pad(m)}`, location: location || '', notes: '' });
    appt(1, 'Cabin showings in Pigeon Forge', 1, 13, 0, 'Meet at 2450 Parkway'); appt(4, 'Home inspection', 2, 10, 0); appt(2, 'Listing photos', 4, 9, 30, '412 Ridge View Ln');
    const deal = (i, name, type, stage, price, close) => S.deals.push({ id: uid(), sample: true, personId: P(i), name, type, stage, price, commission: 3, closeDate: addDays(t, close) });
    deal(4, 'Nguyen: 1180 Old Glory Rd', 'Buyer', 'Under Contract', 342000, 24); deal(2, 'Carter: 412 Ridge View Ln', 'Seller', 'Showing / Listing Appt', 465000, 60);
    deal(1, 'Hall: STR Cabin #1', 'Investment / STR', 'Prospect', 625000, 45); deal(6, 'Ramirez: 77 Hickory Hollow', 'Buyer', 'Closed', 289000, -20);
    const prp = (address, city, kind, o) => { const x = Object.assign({ id: uid(), sample: true, address, city, county: 'Blount', parcel: '', kind, status: '', mls: '', beds: '', baths: '', acres: '', septic: '', permits: '', utilities: '', access: '', link: '', people: [], notes: [], created: ago(5) }, o); S.properties.push(x); return x; };
    const pr1 = prp('412 Ridge View Ln', 'Maryville', 'Single family', { status: 'Listing appointment done', market: 'Coming soon', price: 465000, beds: '3', baths: '2', people: [{ personId: P(2), role: 'Owner' }] });
    prp('88 Laurel Creek Rd', 'Townsend', 'Cabin / STR', { status: 'Owner may sell in 3-6 months', market: 'Owner may sell', price: 640000, beds: '3', baths: '3', f: { view: 'Mountain view', amenities: 'Sample: hot tub', strAllowed: 'Unknown', sleeps: '8' }, septic: 'Sample: 3 bedroom permit on file', permits: 'Sample: short-term rental status not verified', people: [{ personId: P(7), role: 'Owner' }], notes: [{ id: uid(), date: ago(3), body: 'Sample note: owner asked what similar cabins rent for.' }] });
    S.deals.forEach((d) => { if (d.sample && d.name.indexOf('412 Ridge View') >= 0) d.propertyId = pr1.id; });
  }
  function start(withSample) { starter(); if (withSample) sample(); S.settings.onboarded = true; save(); }
  function sampleCount() { return S.people.filter((p) => p.sample).length; }
  function removeSample() {
    const ids = new Set(S.people.filter((p) => p.sample).map((p) => p.id));
    S.people = S.people.filter((p) => !p.sample);
    ['tasks', 'appts', 'deals'].forEach((k) => { S[k] = S[k].filter((x) => !x.sample && !ids.has(x.personId)); });
    S.events = S.events.filter((e) => !ids.has(e.personId));
    S.properties = S.properties.filter((x) => !x.sample);
    S.properties.forEach((x) => { if (Array.isArray(x.people)) x.people = x.people.filter((l) => !ids.has(l.personId)); });
    save();
  }
  // Data left in this browser by the earlier, device-only version of the CRM.
  function legacy() { if (!inClaude) return null; const d = readStored(LOCAL_KEY); return d && Array.isArray(d.people) && d.people.length ? d : null; }
  function importLegacy() { const d = legacy(); if (!d) return false; replaceAll(d); return true; }

  // Reads every collection back from the cloud and compares the counts with this device.
  function cloudCheck() {
    if (!db || st.mode !== 'cloud') return Promise.resolve({ ok: false, reason: st.mode === 'local' ? 'This copy saves only in this browser. There is no cloud storage to check. Use your Claude link for real client data.' : 'Cloud storage is not connected in this view. Your changes are kept on this device.' });
    return Promise.all(COLS.map((k) => db.collection(k).get())).then((snaps) => {
      const counts = {}; let cached = false;
      snaps.forEach((s, i) => { if (s.metadata && s.metadata.fromCache) cached = true; counts[COLS[i]] = { cloud: s.docs.filter((d) => d.exists !== false).length, local: S[COLS[i]].filter((it) => ID_OK.test(it.id)).length }; });
      if (cached) return { ok: false, reason: 'The cloud could not be reached just now, so nothing could be compared. Your changes are kept on this device. Try again when you are online.' };
      return Promise.all([db.collection('timelines').get(), db.doc('meta/settings').get()]).then(([tl, meta]) => {
        // A short fingerprint of everything the cloud holds, so two devices can be compared by eye.
        let h = 2166136261; const mix = (str) => { for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } };
        snaps.concat([tl]).forEach((s, i) => s.docs.filter((d) => d.exists !== false).map((d) => d.id + canon(d.data())).sort().forEach((x) => mix((COLS[i] || 'timelines') + x)));
        if (meta && meta.exists) { const m = Object.assign({}, meta.data()); delete m.syncChecked; delete m.gmailChecked; mix(canon(m)); }
        const code = (h.toString(36).toUpperCase() + '000000').slice(0, 6);
        return { ok: true, counts, pending: plan().length, code: code.slice(0, 3) + '-' + code.slice(3) };
      });
    });
  }

  // ---------- files ----------
  function download(name, text, type) {
    if (dl) {
      return dl.save({ filename: name, data: text }).then(() => true, (e) => {
        const code = e && e.code;
        if (code === 'declined') return false;
        throw new Error(code === 'host_unavailable' ? 'This app can\'t save files. Open the CRM in a browser or on a computer to download.' : code === 'rate_limited' ? 'A save is already in progress. Try again in a moment.' : 'The file could not be saved here.');
      });
    }
    return new Promise((resolve, reject) => {
      try {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
        a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500); resolve(true);
      } catch (e) { reject(new Error('The file could not be saved here.')); }
    });
  }

  // ---------- connectors (Gmail, Google Calendar) ----------
  function tool(server, name, input) {
    if (!mcp) return Promise.reject({ code: 'not_granted', server });
    return mcp.callTool(server, name, input, { cache: false }).then((r) => {
      let p = r && r.payload !== undefined ? r.payload : r;
      if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { /* keep text */ } }
      return p;
    });
  }
  function toolError(e, server) {
    switch (e && e.code) {
      case 'needs_reauth': return `${server} needs to be reconnected. Open Claude settings, then Connectors, and reconnect it.`;
      case 'server_not_connected': case 'selection_required': case 'server_not_found': return `${server} isn't connected. Add it in Claude settings under Connectors.`;
      case 'not_in_manifest': case 'blocked_by_policy': case 'held_export': return `${server} isn't available for this page right now.`;
      case 'approval_required': case 'consent_required': return `${server} needs your OK. Try again and choose Allow when asked.`;
      case 'server_unavailable': case 'rate_limited': return `${server} is busy right now. Try again in a moment.`;
      case 'tool_error': return `${server} reported a problem: ${String((e && e.message) || '').slice(0, 160)}`;
      case 'not_granted': case 'capability_disabled': case 'capability_removed': return `${server} can't be used in this view.`;
      default: return `Couldn't reach ${server}. Check your connection and try again.`;
    }
  }
  const uncertain = (e) => ['server_unavailable', 'upstream_error', 'cancelled', 'response_too_large'].includes(e && e.code) || !(e && e.code);

  // ---------- boot ----------
  if (window.claude && typeof window.claude.use === 'function') enterClaude();
  else {
    fill(readStored(LOCAL_KEY));
    if (S.people.length) S.settings.onboarded = true;
    let tries = 0; // the Claude runtime can attach a moment after the page starts
    const t = setInterval(() => { if (window.claude && typeof window.claude.use === 'function') { clearInterval(t); enterClaude(); } else if (++tries > 16) clearInterval(t); }, 250);
    window.addEventListener('storage', (e) => { if (e.key === LOCAL_KEY && !inClaude) { fill(readStored(LOCAL_KEY)); emit('remote'); } });
  }
  const lastChance = () => { if (inClaude) { notePending(plan()); if (db && canFlush && st.pending) flush(); } };
  window.addEventListener('pagehide', lastChance);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') lastChance(); });

  return {
    S, DEFAULT_SETTINGS, status: st, has,
    util: { uid, pad, dateStr, todayStr, parseDate, addDays, digits, clone },
    on(fn) { subs.add(fn); }, save, replaceAll, start, sampleCount, removeSample, legacy, importLegacy,
    canOnboard() { return st.mode === 'local' || st.mode === 'device' || st.ready || st.timedOut; },
    download, tool, toolError, uncertain, cloudCheck, ai() { return ask; },
  };
})();
