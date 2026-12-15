/* Mendoza CRM — a lightweight real-estate CRM that runs entirely in the browser.
 * Data lives in localStorage under STORE_KEY. Use Settings → Backup to export/import JSON. */
(function () {
  'use strict';

  const STORE_KEY = 'mendoza-crm-v1';

  // ---------- utilities ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = () => dateStr(new Date());
  const parseDate = (s) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return dateStr(d); };
  const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);
  const nowLocal = () => { const d = new Date(); return `${dateStr(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const money = (n) => (n || n === 0) ? '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 }) : '—';
  const fmtDate = (s) => { if (!s) return '—'; const d = parseDate(s); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined }); };
  const fmtTime = (s) => { if (!s || s.length < 16) return ''; const [h, m] = s.slice(11, 16).split(':').map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };
  const fmtDateTime = (iso) => { const d = new Date(iso); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' · ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
  const relDay = (s) => {
    const n = daysBetween(todayStr(), s);
    if (n === 0) return 'Today'; if (n === 1) return 'Tomorrow'; if (n === -1) return 'Yesterday';
    return n < 0 ? `${-n} days ago` : `In ${n} days`;
  };
  const ago = (iso) => {
    if (!iso) return 'Never';
    const mins = Math.floor((Date.now() - new Date(iso)) / 60000);
    if (mins < 1) return 'Just now'; if (mins < 60) return mins + 'm ago';
    const h = Math.floor(mins / 60); if (h < 24) return h + 'h ago';
    const d = Math.floor(h / 24); if (d < 30) return d + 'd ago';
    const mo = Math.floor(d / 30); return mo < 12 ? mo + 'mo ago' : Math.floor(mo / 12) + 'y ago';
  };
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const fmtPhone = (s) => { const d = digits(s).replace(/^1(?=\d{10}$)/, ''); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : s; };
  const initials = (p) => ((p.firstName || '')[0] || '') + ((p.lastName || '')[0] || '') || '?';
  const fullName = (p) => p ? [p.firstName, p.lastName].filter(Boolean).join(' ') || '(No name)' : 'Unknown';
  const splitList = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);

  // ---------- state ----------
  const DEFAULT_SETTINGS = {
    agentName: 'John Mendoza',
    agentPhone: '',
    agentEmail: '',
    brokerage: '',
    stages: ['Lead', 'Attempted Contact', 'Hot Prospect', 'Nurture', 'Active Client', 'Under Contract', 'Closed', 'Past Client', 'Sphere', 'Trash'],
    sources: ['Website', 'Zillow', 'Realtor.com', 'Facebook', 'Referral', 'Open House', 'Sign Call', 'Sphere', 'Direct Mail', 'Cold Call', 'Other'],
    dealStages: ['Prospect', 'Showing / Listing Appt', 'Offer Made', 'Under Contract', 'Closed'],
    dealTypes: ['Buyer', 'Seller', 'Land', 'Investment / STR'],
    timeframes: ['ASAP', '0-3 months', '3-6 months', '6-12 months', '12+ months', 'Unknown'],
    taskTypes: ['Call', 'Text', 'Email', 'Follow Up', 'Showing', 'Appointment', 'Other'],
    staleDays: 14,
  };

  let S = load();

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        d.settings = Object.assign({}, DEFAULT_SETTINGS, d.settings || {});
        ['people', 'tasks', 'appts', 'deals', 'events', 'plans', 'templates', 'smartLists'].forEach((k) => { if (!Array.isArray(d[k])) d[k] = []; });
        return d;
      }
    } catch (e) { console.error('Failed to load CRM data', e); }
    return seed();
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
    catch (e) { toast('Could not save — browser storage may be full'); console.error(e); }
    updateBadges();
  }
  const person = (id) => S.people.find((p) => p.id === id);

  function seed() {
    const t = todayStr();
    const ago = (d, h = 10) => { const x = parseDate(addDays(t, -d)); x.setHours(h); return x.toISOString(); };
    const templates = [
      { id: uid(), name: 'New lead — intro text', type: 'text', subject: '', body: 'Hi {first_name}, this is {agent_name}. Thanks for reaching out! Are you looking to buy, sell, or both? I\'m happy to send you listings that fit what you want.' },
      { id: uid(), name: 'New lead — intro email', type: 'email', subject: 'Your home search in Sevier County', body: 'Hi {first_name},\n\nThanks for reaching out! I\'m {agent_name}, and I help buyers and sellers across Sevier and Blount County — homes, land, and cabin/STR investments.\n\nWhat area and price range are you thinking? I can set you up with a custom search so you see new listings the moment they hit the market.\n\nTalk soon,\n{agent_name}\n{agent_phone}' },
      { id: uid(), name: 'Check-in text', type: 'text', subject: '', body: 'Hey {first_name}, {agent_name} here — just checking in. Anything new on your search? A few new listings came up I think you\'d like.' },
      { id: uid(), name: 'Past client — home anniversary', type: 'email', subject: 'Happy home anniversary!', body: 'Hi {first_name},\n\nHard to believe it\'s been a year! I hope you\'re loving the place. If you ever want a quick value update or need a contractor recommendation, just reply.\n\n{agent_name}' },
      { id: uid(), name: 'Seller — CMA follow up', type: 'email', subject: 'Your home value report', body: 'Hi {first_name},\n\nAs promised, I put together a market analysis for your property. Do you have 15 minutes this week to walk through it together?\n\n{agent_name}\n{agent_phone}' },
    ];
    const plans = [
      { id: uid(), name: 'New Lead — 14 Day Speed to Lead', steps: [
        { day: 0, type: 'Call', title: 'Call new lead immediately', templateId: '' },
        { day: 0, type: 'Text', title: 'Send intro text', templateId: templates[0].id },
        { day: 0, type: 'Email', title: 'Send intro email', templateId: templates[1].id },
        { day: 1, type: 'Call', title: 'Second call attempt', templateId: '' },
        { day: 3, type: 'Text', title: 'Check-in text', templateId: templates[2].id },
        { day: 7, type: 'Call', title: 'Week 1 call', templateId: '' },
        { day: 14, type: 'Follow Up', title: 'Decide: move to Nurture or Hot', templateId: '' },
      ] },
      { id: uid(), name: 'Long-Term Nurture (Monthly)', steps: [
        { day: 30, type: 'Text', title: 'Monthly check-in text', templateId: templates[2].id },
        { day: 60, type: 'Call', title: 'Market update call', templateId: '' },
        { day: 90, type: 'Email', title: 'Quarterly market email', templateId: '' },
      ] },
      { id: uid(), name: 'Past Client Touches', steps: [
        { day: 90, type: 'Call', title: '90 day check-in', templateId: '' },
        { day: 365, type: 'Email', title: 'Home anniversary email', templateId: templates[3].id },
      ] },
    ];
    const mk = (o) => Object.assign({ id: uid(), emails: [], phones: [], tags: [], plans: [], created: new Date().toISOString(), lastContacted: null, address: '', timeframe: 'Unknown', priceMin: '', priceMax: '', propertyType: '', areas: '', background: '', birthday: '', closeAnniversary: '' }, o);
    const people = [
      mk({ firstName: 'Maria', lastName: 'Lopez', emails: ['maria.lopez@example.com'], phones: ['8655550142'], stage: 'Lead', source: 'Website', tags: ['Buyer', 'Spanish'], created: ago(0, 8), timeframe: '0-3 months', priceMin: 300000, priceMax: 425000, propertyType: 'Single Family', areas: 'Sevierville, Seymour' }),
      mk({ firstName: 'Derek', lastName: 'Hall', emails: ['dhall@example.com'], phones: ['4235550178'], stage: 'Hot Prospect', source: 'Zillow', tags: ['Buyer', 'STR Investor'], created: ago(9), lastContacted: ago(2), timeframe: 'ASAP', priceMin: 500000, priceMax: 800000, propertyType: 'Cabin / STR', areas: 'Pigeon Forge, Gatlinburg' }),
      mk({ firstName: 'Linda', lastName: 'Carter', emails: ['lcarter@example.com'], phones: ['8655550199'], stage: 'Active Client', source: 'Referral', tags: ['Seller'], created: ago(30), lastContacted: ago(1), address: '412 Ridge View Ln, Maryville, TN', propertyType: 'Single Family' }),
      mk({ firstName: 'Tom', lastName: 'Becker', emails: ['tbecker@example.com'], phones: ['8655550111'], stage: 'Nurture', source: 'Facebook', tags: ['Land'], created: ago(60), lastContacted: ago(25), timeframe: '6-12 months', priceMin: 50000, priceMax: 150000, propertyType: 'Land', areas: 'Wears Valley' }),
      mk({ firstName: 'Ashley', lastName: 'Nguyen', emails: ['ashley.n@example.com'], phones: ['8655550166'], stage: 'Under Contract', source: 'Open House', tags: ['Buyer', 'First-Time Buyer'], created: ago(45), lastContacted: ago(0, 9), priceMax: 350000, areas: 'Maryville, Alcoa' }),
      mk({ firstName: 'Robert', lastName: 'Jenkins', emails: [], phones: ['8655550123'], stage: 'Lead', source: 'Sign Call', tags: [], created: ago(1, 15) }),
      mk({ firstName: 'Carlos', lastName: 'Ramirez', emails: ['cramirez@example.com'], phones: ['8655550155'], stage: 'Past Client', source: 'Sphere', tags: ['Spanish', 'Past Client'], created: ago(400), lastContacted: ago(70), closeAnniversary: addDays(t, 12).slice(5) }),
      mk({ firstName: 'Susan', lastName: 'Whitfield', emails: ['swhitfield@example.com'], phones: ['8655550188'], stage: 'Attempted Contact', source: 'Realtor.com', tags: ['Seller'], created: ago(4), timeframe: '3-6 months', address: '88 Laurel Creek Rd, Townsend, TN' }),
    ];
    const P = (i) => people[i].id;
    const events = [
      { id: uid(), personId: P(0), type: 'system', body: 'Lead came in from website contact form: "Looking for 3BR in Sevierville under $425k."', date: ago(0, 8) },
      { id: uid(), personId: P(1), type: 'call', outcome: 'Talked', body: 'Wants 2-3 cabins as STR portfolio. Pre-approved to $800k. Prefers walkable to Parkway.', date: ago(2) },
      { id: uid(), personId: P(1), type: 'text', body: 'Sent 4 cabin listings in Pigeon Forge.', date: ago(2, 14) },
      { id: uid(), personId: P(2), type: 'note', body: 'Listing appointment went well. Target list price $465k. Needs to paint the deck before photos.', date: ago(1) },
      { id: uid(), personId: P(3), type: 'call', outcome: 'Left Voicemail', body: 'Left VM about new 5 acre listing in Wears Valley.', date: ago(25) },
      { id: uid(), personId: P(4), type: 'note', body: 'Inspection scheduled. Lender: First Horizon.', date: ago(0, 9) },
      { id: uid(), personId: P(6), type: 'call', outcome: 'Talked', body: 'Doing great, may want to buy a rental next year.', date: ago(70) },
      { id: uid(), personId: P(7), type: 'call', outcome: 'No Answer', body: '', date: ago(3) },
    ];
    const tasks = [
      { id: uid(), personId: P(0), title: 'Call new lead immediately', type: 'Call', due: t, done: false },
      { id: uid(), personId: P(5), title: 'Return sign call', type: 'Call', due: addDays(t, -1), done: false },
      { id: uid(), personId: P(1), title: 'Send STR revenue projections', type: 'Email', due: t, done: false },
      { id: uid(), personId: P(2), title: 'Schedule listing photos', type: 'Follow Up', due: addDays(t, 2), done: false },
      { id: uid(), personId: P(3), title: 'Monthly check-in text', type: 'Text', due: addDays(t, 5), done: false },
      { id: uid(), personId: P(7), title: 'Second call attempt', type: 'Call', due: addDays(t, -2), done: false },
    ];
    const at = (d, h, m = 0) => `${addDays(t, d)}T${pad(h)}:${pad(m)}`;
    const appts = [
      { id: uid(), personId: P(1), title: 'Cabin showings — Pigeon Forge', start: at(1, 13), location: 'Meet at 2450 Parkway', notes: '' },
      { id: uid(), personId: P(4), title: 'Home inspection', start: at(2, 10), location: '', notes: '' },
      { id: uid(), personId: P(2), title: 'Listing photos', start: at(4, 9, 30), location: '412 Ridge View Ln', notes: '' },
    ];
    const deals = [
      { id: uid(), personId: P(4), name: 'Nguyen — 1180 Old Glory Rd', type: 'Buyer', stage: 'Under Contract', price: 342000, commission: 3, closeDate: addDays(t, 24) },
      { id: uid(), personId: P(2), name: 'Carter — 412 Ridge View Ln', type: 'Seller', stage: 'Showing / Listing Appt', price: 465000, commission: 3, closeDate: addDays(t, 60) },
      { id: uid(), personId: P(1), name: 'Hall — STR Cabin #1', type: 'Investment / STR', stage: 'Prospect', price: 625000, commission: 3, closeDate: addDays(t, 45) },
      { id: uid(), personId: P(6), name: 'Ramirez — 77 Hickory Hollow', type: 'Buyer', stage: 'Closed', price: 289000, commission: 3, closeDate: addDays(t, -353) },
    ];
    const smartLists = [];
    return { settings: Object.assign({}, DEFAULT_SETTINGS), people, events, tasks, appts, deals, plans, templates, smartLists, seeded: true };
  }

  // ---------- derived ----------
  function lastActivity(p) { return p.lastContacted || p.created; }
  function isNewLead(p) { return !p.lastContacted && p.stage === 'Lead'; }
  function overdueTasks() { const t = todayStr(); return S.tasks.filter((x) => !x.done && x.due < t); }
  function dueTodayTasks() { const t = todayStr(); return S.tasks.filter((x) => !x.done && x.due === t); }

  const BUILTIN_LISTS = [
    { id: 'all', name: 'Everyone', test: (p) => p.stage !== 'Trash' },
    { id: 'new', name: 'New Leads', test: (p) => isNewLead(p) },
    { id: 'hot', name: 'Hot', test: (p) => p.stage === 'Hot Prospect' },
    { id: 'active', name: 'Active Clients', test: (p) => ['Active Client', 'Under Contract'].includes(p.stage) },
    { id: 'stale', name: 'Need Follow Up', test: (p) => !['Trash', 'Closed', 'Past Client'].includes(p.stage) && daysBetween(lastActivity(p).slice(0, 10), todayStr()) >= (S.settings.staleDays || 14) },
    { id: 'nurture', name: 'Nurture', test: (p) => p.stage === 'Nurture' },
    { id: 'past', name: 'Past Clients', test: (p) => p.stage === 'Past Client' || p.stage === 'Closed' },
    { id: 'trash', name: 'Trash', test: (p) => p.stage === 'Trash' },
  ];

  function matchesFilter(p, f) {
    if (!f) return true;
    if (f.stage && p.stage !== f.stage) return false;
    if (f.source && p.source !== f.source) return false;
    if (f.tag && !p.tags.includes(f.tag)) return false;
    if (f.timeframe && p.timeframe !== f.timeframe) return false;
    if (f.noContactDays) { if (daysBetween(lastActivity(p).slice(0, 10), todayStr()) < Number(f.noContactDays)) return false; }
    if (f.q) {
      const q = f.q.toLowerCase(); const qd = digits(q);
      const hay = [fullName(p), p.emails.join(' '), p.tags.join(' '), p.address, p.areas, p.source].join(' ').toLowerCase();
      if (!hay.includes(q) && !(qd.length >= 3 && p.phones.some((ph) => digits(ph).includes(qd)))) return false;
    }
    return true;
  }

  function allTags() { const s = new Set(); S.people.forEach((p) => p.tags.forEach((t) => s.add(t))); return [...s].sort(); }

  function logEvent(personId, type, body, extra) {
    const ev = Object.assign({ id: uid(), personId, type, body: body || '', date: new Date().toISOString() }, extra || {});
    S.events.push(ev);
    const p = person(personId);
    if (p && ['call', 'text', 'email', 'appt'].includes(type)) {
      p.lastContacted = ev.date;
      if (p.stage === 'Lead') p.stage = 'Attempted Contact';
      if (type === 'call' && extra && extra.outcome === 'Talked' && p.stage === 'Attempted Contact') p.stage = 'Hot Prospect';
    }
    return ev;
  }

  function mergeTemplate(text, p) {
    const s = S.settings;
    return String(text || '')
      .replace(/\{first_name\}/g, p.firstName || '')
      .replace(/\{last_name\}/g, p.lastName || '')
      .replace(/\{full_name\}/g, fullName(p))
      .replace(/\{agent_name\}/g, s.agentName || '')
      .replace(/\{agent_phone\}/g, s.agentPhone ? fmtPhone(s.agentPhone) : '')
      .replace(/\{agent_email\}/g, s.agentEmail || '')
      .replace(/\{address\}/g, p.address || '');
  }

  function applyPlan(personId, planId) {
    const plan = S.plans.find((x) => x.id === planId); const p = person(personId);
    if (!plan || !p) return 0;
    const t = todayStr();
    plan.steps.forEach((st) => {
      S.tasks.push({ id: uid(), personId, title: st.title, type: st.type, due: addDays(t, Number(st.day) || 0), done: false, templateId: st.templateId || '', planId });
    });
    p.plans = (p.plans || []).filter((x) => x.planId !== planId).concat([{ planId, applied: new Date().toISOString() }]);
    logEvent(personId, 'system', `Action plan started: ${plan.name} (${plan.steps.length} steps)`);
    return plan.steps.length;
  }
  function stopPlan(personId, planId) {
    const p = person(personId); const plan = S.plans.find((x) => x.id === planId);
    S.tasks = S.tasks.filter((x) => !(x.personId === personId && x.planId === planId && !x.done));
    if (p) p.plans = (p.plans || []).filter((x) => x.planId !== planId);
    logEvent(personId, 'system', `Action plan stopped: ${plan ? plan.name : ''}`);
  }

  // ---------- UI helpers ----------
  let toastTimer;
  function toast(html) {
    let el = $('#toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
    el.innerHTML = html; el.classList.remove('hidden');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  // In-app replacement for confirm()/prompt(): resolves true / the typed text, or null if cancelled.
  function ask(message, o = {}) {
    return new Promise((resolve) => {
      const el = document.createElement('div'); el.className = 'modal-bg'; el.style.zIndex = 150;
      el.innerHTML = `<form class="modal" style="max-width:420px"><div class="modal-b"><div style="font-size:15px;line-height:1.5">${esc(message)}</div>
        ${o.input ? `<div class="f" style="margin-top:12px"><input name="v" value="${esc(o.value || '')}" placeholder="${esc(o.placeholder || '')}"></div>` : ''}</div>
        <div class="modal-f"><button type="button" class="btn" data-no>Cancel</button><button type="submit" class="btn ${o.danger ? 'dark' : 'primary'}">${esc(o.ok || 'OK')}</button></div></form>`;
      document.body.appendChild(el);
      const done = (v) => { el.remove(); document.removeEventListener('keydown', onKey, true); resolve(v); };
      const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } };
      document.addEventListener('keydown', onKey, true);
      $('[data-no]', el).onclick = () => done(null);
      el.addEventListener('mousedown', (e) => { if (e.target === el) done(null); });
      $('form', el).onsubmit = (e) => { e.preventDefault(); if (!o.input) return done(true); const v = $('input', el).value.trim(); done(v || null); };
      setTimeout(() => ($('input', el) || $('[type=submit]', el)).focus(), 30);
    });
  }

  function modal({ title, body, submit = 'Save', wide = false, onSubmit, onOpen, danger }) {
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal-bg"><form class="modal ${wide ? 'wide' : ''}" novalidate>
      <div class="modal-h"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close>✕</button></div>
      <div class="modal-b">${body}</div>
      <div class="modal-f">${danger ? `<button type="button" class="btn danger" data-danger style="margin-right:auto">${esc(danger.label)}</button>` : ''}
        <button type="button" class="btn" data-close>Cancel</button>${submit ? `<button type="submit" class="btn primary">${esc(submit)}</button>` : ''}</div>
    </form></div>`;
    const form = $('form', root);
    const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    $$('[data-close]', root).forEach((b) => b.addEventListener('click', close));
    $('.modal-bg', root).addEventListener('mousedown', (e) => { if (e.target.classList.contains('modal-bg')) close(); });
    if (danger) $('[data-danger]', root).addEventListener('click', () => { if (danger.onClick() !== false) close(); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      if (onSubmit && onSubmit(data, form) === false) return;
      close();
    });
    const first = $('input:not([type=hidden]), select, textarea', form); if (first) setTimeout(() => first.focus(), 30);
    if (onOpen) onOpen(form);
    return { close, form };
  }
  const opts = (list, sel, blank) => (blank !== undefined ? `<option value="">${esc(blank)}</option>` : '') + list.map((o) => {
    const v = typeof o === 'object' ? o.value : o; const l = typeof o === 'object' ? o.label : o;
    return `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`;
  }).join('');
  const peopleOpts = (sel) => opts(S.people.filter((p) => p.stage !== 'Trash').sort((a, b) => fullName(a).localeCompare(fullName(b))).map((p) => ({ value: p.id, label: fullName(p) })), sel, '— None —');

  function stageBadge(stage) {
    const cls = { 'Lead': 'red', 'Attempted Contact': '', 'Hot Prospect': 'gold', 'Active Client': 'blue', 'Under Contract': 'blue', 'Closed': 'green', 'Past Client': 'green', 'Trash': '' }[stage] || '';
    return `<span class="badge ${cls}">${esc(stage || '—')}</span>`;
  }
  const typeIco = { Call: '📞', Text: '💬', Email: '✉️', 'Follow Up': '↻', Showing: '🏠', Appointment: '📅', Other: '•' };
  const evIco = { note: '📝', call: '📞', text: '💬', email: '✉️', appt: '📅', system: '⚡', stage: '⇄' };

  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- forms ----------
  function personForm(p) {
    const s = S.settings; p = p || { emails: [], phones: [], tags: [] };
    return `<div class="form-grid">
      <div class="f"><label>First name</label><input name="firstName" value="${esc(p.firstName)}" required></div>
      <div class="f"><label>Last name</label><input name="lastName" value="${esc(p.lastName)}"></div>
      <div class="f"><label>Phone(s)</label><input name="phones" value="${esc(p.phones.map(fmtPhone).join(', '))}" placeholder="865-555-0100"></div>
      <div class="f"><label>Email(s)</label><input name="emails" value="${esc(p.emails.join(', '))}" placeholder="name@email.com"></div>
      <div class="f"><label>Stage</label><select name="stage">${opts(s.stages, p.stage || 'Lead')}</select></div>
      <div class="f"><label>Source</label><select name="source">${opts(s.sources, p.source || '', '— Select —')}</select></div>
      <div class="f full"><label>Tags</label><input name="tags" value="${esc(p.tags.join(', '))}" placeholder="Buyer, Seller, STR Investor…" list="tagList"><datalist id="tagList">${allTags().map((t) => `<option value="${esc(t)}">`).join('')}</datalist><div class="hint">Separate with commas</div></div>
      <div class="f full"><label>Address</label><input name="address" value="${esc(p.address)}"></div>
      <div class="f"><label>Timeframe</label><select name="timeframe">${opts(s.timeframes, p.timeframe || 'Unknown')}</select></div>
      <div class="f"><label>Property type</label><input name="propertyType" value="${esc(p.propertyType)}" placeholder="Single Family, Land, Cabin…"></div>
      <div class="f"><label>Price min</label><input name="priceMin" type="number" value="${esc(p.priceMin)}"></div>
      <div class="f"><label>Price max</label><input name="priceMax" type="number" value="${esc(p.priceMax)}"></div>
      <div class="f full"><label>Areas of interest</label><input name="areas" value="${esc(p.areas)}" placeholder="Sevierville, Pigeon Forge…"></div>
      <div class="f"><label>Birthday (MM-DD)</label><input name="birthday" value="${esc(p.birthday)}" placeholder="04-21"></div>
      <div class="f"><label>Closing anniversary (MM-DD)</label><input name="closeAnniversary" value="${esc(p.closeAnniversary)}" placeholder="09-15"></div>
      <div class="f full"><label>Background</label><textarea name="background">${esc(p.background)}</textarea></div>
      ${!p.id ? `<div class="f full"><label>Start action plan</label><select name="planId">${opts(S.plans.map((x) => ({ value: x.id, label: x.name })), S.plans[0] ? S.plans[0].id : '', '— None —')}</select></div>` : ''}
    </div>`;
  }
  function readPerson(d, p) {
    Object.assign(p, {
      firstName: d.firstName.trim(), lastName: d.lastName.trim(),
      phones: splitList(d.phones).map(digits).filter(Boolean),
      emails: splitList(d.emails).map((e) => e.toLowerCase()),
      stage: d.stage, source: d.source, tags: [...new Set(splitList(d.tags))],
      address: d.address.trim(), timeframe: d.timeframe, propertyType: d.propertyType.trim(),
      priceMin: d.priceMin ? Number(d.priceMin) : '', priceMax: d.priceMax ? Number(d.priceMax) : '',
      areas: d.areas.trim(), birthday: d.birthday.trim(), closeAnniversary: d.closeAnniversary.trim(), background: d.background,
    });
    return p;
  }
  function findDuplicate(p) {
    return S.people.find((o) => o.id !== p.id && (
      p.emails.some((e) => o.emails.includes(e)) ||
      p.phones.some((ph) => o.phones.some((x) => digits(x).slice(-10) === digits(ph).slice(-10)))));
  }

  function addPerson(prefill) {
    const m = modal({
      title: 'Add Person', wide: true, body: personForm(prefill), submit: 'Add Person',
      onSubmit(d) {
        if (!d.firstName.trim() && !d.lastName.trim()) { toast('Name is required'); return false; }
        const p = readPerson(d, { id: uid(), plans: [], created: new Date().toISOString(), lastContacted: null });
        const dup = findDuplicate(p);
        if (dup) { ask(`${fullName(dup)} already has this phone or email. Add anyway?`, { ok: 'Add anyway' }).then((ok) => { if (ok) { m.close(); finish(p, d); } }); return false; }
        finish(p, d);
      },
    });
    function finish(p, d) {
        S.people.push(p);
        logEvent(p.id, 'system', `Person created${p.source ? ' — source: ' + p.source : ''}`);
        if (d.planId) applyPlan(p.id, d.planId);
        save(); toast(`Added <b>${esc(fullName(p))}</b>`);
        location.hash = '#/people/' + p.id;
    }
  }
  function editPerson(p) {
    modal({
      title: 'Edit ' + fullName(p), wide: true, body: personForm(p),
      danger: { label: 'Delete person', onClick: () => { deletePeople([p.id]); } },
      onSubmit(d) {
        const prev = p.stage; readPerson(d, p);
        if (prev !== p.stage) logEvent(p.id, 'stage', `Stage changed: ${prev} → ${p.stage}`);
        save(); render();
      },
    });
  }
  function deletePeople(ids) {
    return ask(`Permanently delete ${ids.length} ${ids.length === 1 ? 'person' : 'people'} and all their history? Tip: move to Trash instead to keep history.`, { ok: 'Delete', danger: true }).then((ok) => {
    if (!ok) return false;
    const set = new Set(ids);
    S.people = S.people.filter((p) => !set.has(p.id));
    ['events', 'tasks', 'appts', 'deals'].forEach((k) => { S[k] = S[k].filter((x) => !set.has(x.personId)); });
    save(); toast('Deleted');
    if (location.hash.startsWith('#/people/')) location.hash = '#/people'; else render();
    return true;
    });
  }

  function taskForm(t) {
    return `<div class="form-grid">
      <div class="f full"><label>Task</label><input name="title" value="${esc(t.title)}" required placeholder="Call about new listings"></div>
      <div class="f"><label>Type</label><select name="type">${opts(S.settings.taskTypes, t.type || 'Call')}</select></div>
      <div class="f"><label>Due</label><input type="date" name="due" value="${esc(t.due || todayStr())}"></div>
      <div class="f full"><label>Person</label><select name="personId">${peopleOpts(t.personId)}</select></div>
      <div class="f full"><label>Notes</label><textarea name="notes" style="min-height:60px">${esc(t.notes)}</textarea></div>
    </div>`;
  }
  function editTask(t, defaults) {
    const isNew = !t;
    t = t || Object.assign({ id: uid(), done: false }, defaults || {});
    modal({
      title: isNew ? 'New Task' : 'Edit Task', body: taskForm(t),
      danger: isNew ? null : { label: 'Delete', onClick: () => { S.tasks = S.tasks.filter((x) => x.id !== t.id); save(); render(); } },
      onSubmit(d) {
        if (!d.title.trim()) { toast('Task name is required'); return false; }
        Object.assign(t, { title: d.title.trim(), type: d.type, due: d.due || todayStr(), personId: d.personId, notes: d.notes });
        if (isNew) S.tasks.push(t);
        save(); render(); toast(isNew ? 'Task added' : 'Task saved');
      },
    });
  }
  function toggleTask(id) {
    const t = S.tasks.find((x) => x.id === id); if (!t) return;
    t.done = !t.done; t.doneAt = t.done ? new Date().toISOString() : null;
    if (t.done && t.personId) logEvent(t.personId, 'system', `Task completed: ${t.title}`);
    save(); render();
    if (t.done) toast(`Completed <b>${esc(t.title)}</b>`);
  }

  function editAppt(a, defaults) {
    const isNew = !a;
    a = a || Object.assign({ id: uid(), start: `${todayStr()}T10:00` }, defaults || {});
    modal({
      title: isNew ? 'New Appointment' : 'Edit Appointment',
      body: `<div class="form-grid">
        <div class="f full"><label>Title</label><input name="title" value="${esc(a.title)}" required placeholder="Showing, listing appointment…"></div>
        <div class="f"><label>Starts</label><input type="datetime-local" name="start" value="${esc(a.start)}"></div>
        <div class="f"><label>Person</label><select name="personId">${peopleOpts(a.personId)}</select></div>
        <div class="f full"><label>Location</label><input name="location" value="${esc(a.location)}"></div>
        <div class="f full"><label>Notes</label><textarea name="notes" style="min-height:60px">${esc(a.notes)}</textarea></div>
      </div>`,
      danger: isNew ? null : { label: 'Delete', onClick: () => { S.appts = S.appts.filter((x) => x.id !== a.id); save(); render(); } },
      onSubmit(d) {
        if (!d.title.trim()) { toast('Title is required'); return false; }
        Object.assign(a, { title: d.title.trim(), start: d.start || nowLocal(), personId: d.personId, location: d.location, notes: d.notes });
        if (isNew) { S.appts.push(a); if (a.personId) logEvent(a.personId, 'appt', `Appointment set: ${a.title} — ${fmtDate(a.start)} ${fmtTime(a.start)}`); }
        save(); render(); toast(isNew ? 'Appointment added' : 'Appointment saved');
      },
    });
  }

  function editDeal(dl, defaults) {
    const isNew = !dl; const s = S.settings;
    dl = dl || Object.assign({ id: uid(), stage: s.dealStages[0], type: s.dealTypes[0], commission: 3 }, defaults || {});
    modal({
      title: isNew ? 'New Deal' : 'Edit Deal',
      body: `<div class="form-grid">
        <div class="f full"><label>Deal name</label><input name="name" value="${esc(dl.name)}" required placeholder="Smith — 123 Main St"></div>
        <div class="f"><label>Person</label><select name="personId">${peopleOpts(dl.personId)}</select></div>
        <div class="f"><label>Type</label><select name="type">${opts(s.dealTypes, dl.type)}</select></div>
        <div class="f"><label>Stage</label><select name="stage">${opts(s.dealStages, dl.stage)}</select></div>
        <div class="f"><label>Projected close</label><input type="date" name="closeDate" value="${esc(dl.closeDate)}"></div>
        <div class="f"><label>Price</label><input type="number" name="price" value="${esc(dl.price)}"></div>
        <div class="f"><label>Commission %</label><input type="number" step="0.01" name="commission" value="${esc(dl.commission)}"></div>
      </div>`,
      danger: isNew ? null : { label: 'Delete', onClick: () => { S.deals = S.deals.filter((x) => x.id !== dl.id); save(); render(); } },
      onSubmit(d) {
        if (!d.name.trim()) { toast('Deal name is required'); return false; }
        const prevStage = dl.stage;
        Object.assign(dl, { name: d.name.trim(), personId: d.personId, type: d.type, stage: d.stage, closeDate: d.closeDate, price: d.price ? Number(d.price) : '', commission: d.commission ? Number(d.commission) : '' });
        if (isNew) { S.deals.push(dl); if (dl.personId) logEvent(dl.personId, 'system', `Deal created: ${dl.name}`); }
        else if (prevStage !== dl.stage && dl.personId) logEvent(dl.personId, 'system', `Deal "${dl.name}" moved to ${dl.stage}`);
        save(); render();
      },
    });
  }

  // ---------- views ----------
  const view = () => $('#view');
  let route = { name: 'dashboard', id: null };

  function renderDashboard() {
    const t = todayStr();
    const newLeads = S.people.filter(isNewLead);
    const overdue = overdueTasks(); const today = dueTodayTasks();
    const upcomingAppts = S.appts.filter((a) => a.start.slice(0, 10) >= t).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 6);
    const stale = S.people.filter(BUILTIN_LISTS.find((l) => l.id === 'stale').test);
    const openDeals = S.deals.filter((d) => d.stage !== 'Closed');
    const pipeVol = openDeals.reduce((s, d) => s + (Number(d.price) || 0), 0);
    const pipeGci = openDeals.reduce((s, d) => s + (Number(d.price) || 0) * (Number(d.commission) || 0) / 100, 0);
    const yr = String(new Date().getFullYear());
    const closedYr = S.deals.filter((d) => d.stage === 'Closed' && (d.closeDate || '').startsWith(yr));
    const gciYr = closedYr.reduce((s, d) => s + (Number(d.price) || 0) * (Number(d.commission) || 0) / 100, 0);
    const recent = S.events.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
    const md = t.slice(5); const in30 = [];
    S.people.forEach((p) => {
      [['birthday', '🎂 Birthday'], ['closeAnniversary', '🏡 Home anniversary']].forEach(([k, label]) => {
        if (!p[k] || !/^\d{2}-\d{2}$/.test(p[k])) return;
        let d = `${t.slice(0, 4)}-${p[k]}`; if (p[k] < md) d = `${Number(t.slice(0, 4)) + 1}-${p[k]}`;
        const n = daysBetween(t, d); if (n >= 0 && n <= 30) in30.push({ p, label, d, n });
      });
    });
    in30.sort((a, b) => a.n - b.n);
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

    const taskRow = (x) => { const p = person(x.personId); return `<div class="row ${x.done ? 'done' : ''}">
      <span class="check ${x.done ? 'on' : ''}" data-toggle="${x.id}">${x.done ? '✓' : ''}</span>
      <div class="grow"><div class="t">${typeIco[x.type] || ''} ${esc(x.title)}</div><div class="m">${p ? `<a href="#/people/${p.id}">${esc(fullName(p))}</a> · ` : ''}<span class="${x.due < t ? 'badge red' : ''}">${relDay(x.due)}</span></div></div>
      ${p ? contactBtns(p, true) : ''}</div>`; };

    view().innerHTML = `
      <div class="view-head"><div><h1>${greet}, ${esc((S.settings.agentName || '').split(' ')[0] || 'there')}</h1><div class="sub">${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div></div></div>
      <div class="grid g-4" style="margin-bottom:16px">
        <a class="card stat ${newLeads.length ? 'alert' : ''}" href="#/people?list=new"><div class="n">${newLeads.length}</div><div class="l">New leads to call</div></a>
        <a class="card stat ${overdue.length ? 'alert' : ''}" href="#/tasks"><div class="n">${today.length + overdue.length}</div><div class="l">Tasks due${overdue.length ? ` · ${overdue.length} overdue` : ''}</div></a>
        <a class="card stat" href="#/deals"><div class="n">${money(pipeGci)}</div><div class="l">Pipeline GCI · ${openDeals.length} deals</div></a>
        <a class="card stat" href="#/deals"><div class="n">${money(gciYr)}</div><div class="l">${yr} closed GCI · ${closedYr.length}</div></a>
      </div>
      <div class="grid g-2">
        <div class="card"><div class="card-h"><h2>🔥 Speed to lead</h2><span class="sub">Uncontacted new leads</span></div>
          ${newLeads.length ? newLeads.sort((a, b) => b.created.localeCompare(a.created)).map((p) => `<div class="row"><div class="avatar">${esc(initials(p))}</div>
            <div class="grow"><div class="t"><a href="#/people/${p.id}">${esc(fullName(p))}</a></div><div class="m">${esc(p.source || 'Unknown source')} · came in ${ago(p.created)}</div></div>${contactBtns(p, true)}</div>`).join('') : '<div class="empty">All new leads have been contacted. 🎉</div>'}
        </div>
        <div class="card"><div class="card-h"><h2>Today's tasks</h2><div class="spacer"></div><button class="btn sm" data-newtask>+ Task</button></div>
          ${overdue.concat(today).length ? overdue.concat(today).sort((a, b) => a.due.localeCompare(b.due)).map(taskRow).join('') : '<div class="empty">Nothing due today.</div>'}
        </div>
        <div class="card"><div class="card-h"><h2>Upcoming appointments</h2><div class="spacer"></div><button class="btn sm" data-newappt>+ Appointment</button></div>
          ${upcomingAppts.length ? upcomingAppts.map((a) => { const p = person(a.personId); return `<div class="row" data-appt="${a.id}" style="cursor:pointer">
            <div style="width:52px;text-align:center"><div style="font-size:11px;color:var(--muted);text-transform:uppercase">${parseDate(a.start).toLocaleDateString('en-US', { month: 'short' })}</div><div style="font-size:20px;font-weight:600">${parseDate(a.start).getDate()}</div></div>
            <div class="grow"><div class="t">${esc(a.title)}</div><div class="m">${fmtTime(a.start)}${p ? ' · ' + esc(fullName(p)) : ''}${a.location ? ' · ' + esc(a.location) : ''}</div></div></div>`; }).join('') : '<div class="empty">No upcoming appointments.</div>'}
        </div>
        <div class="card"><div class="card-h"><h2>Need follow up</h2><span class="sub">No contact in ${S.settings.staleDays}+ days</span><div class="spacer"></div><a class="btn sm" href="#/people?list=stale">View all</a></div>
          ${stale.length ? stale.sort((a, b) => lastActivity(a).localeCompare(lastActivity(b))).slice(0, 6).map((p) => `<div class="row"><div class="avatar">${esc(initials(p))}</div>
            <div class="grow"><div class="t"><a href="#/people/${p.id}">${esc(fullName(p))}</a> ${stageBadge(p.stage)}</div><div class="m">Last contact ${ago(p.lastContacted)}</div></div>${contactBtns(p, true)}</div>`).join('') : '<div class="empty">Everyone is up to date.</div>'}
        </div>
        <div class="card"><div class="card-h"><h2>Birthdays &amp; anniversaries</h2><span class="sub">Next 30 days</span></div>
          ${in30.length ? in30.map((x) => `<div class="row"><div class="grow"><div class="t"><a href="#/people/${x.p.id}">${esc(fullName(x.p))}</a></div><div class="m">${x.label} · ${relDay(x.d)}</div></div>${contactBtns(x.p, true)}</div>`).join('') : '<div class="empty">None coming up. Add birthdays and closing dates on a person\'s profile.</div>'}
        </div>
        <div class="card"><div class="card-h"><h2>Recent activity</h2></div>
          ${recent.length ? recent.map((e) => { const p = person(e.personId); return `<div class="row"><span>${evIco[e.type] || '•'}</span><div class="grow"><div class="t" style="font-weight:400">${p ? `<a href="#/people/${p.id}"><b>${esc(fullName(p))}</b></a> — ` : ''}${esc((e.outcome ? e.outcome + '. ' : '') + (e.body || e.type)).slice(0, 110)}</div><div class="m">${ago(e.date)}</div></div></div>`; }).join('') : '<div class="empty">No activity yet.</div>'}
        </div>
      </div>`;
  }

  function contactBtns(p, compact) {
    const ph = p.phones[0]; const em = p.emails[0];
    return `<div style="display:flex;gap:2px;flex:none">
      ${ph ? `<button class="icon-btn" title="Call ${esc(fmtPhone(ph))}" data-act="call" data-pid="${p.id}">📞</button><button class="icon-btn" title="Text" data-act="text" data-pid="${p.id}">💬</button>` : ''}
      ${em ? `<button class="icon-btn" title="Email ${esc(em)}" data-act="email" data-pid="${p.id}">✉️</button>` : ''}
      ${compact ? '' : ''}</div>`;
  }

  // ----- People list -----
  const listState = { list: 'all', smart: null, f: {}, sort: 'created', dir: -1, selected: new Set() };

  function renderPeople(params) {
    if (params.get('list')) { listState.list = params.get('list'); listState.smart = null; listState.f = {}; }
    if (params.get('smart')) { listState.smart = params.get('smart'); const sl = S.smartLists.find((x) => x.id === listState.smart); listState.f = sl ? Object.assign({}, sl.filter) : {}; listState.list = 'all'; }
    const s = S.settings; const f = listState.f;
    const base = BUILTIN_LISTS.find((l) => l.id === listState.list) || BUILTIN_LISTS[0];
    let rows = S.people.filter((p) => base.test(p) && matchesFilter(p, f));
    const key = listState.sort; const dir = listState.dir;
    const val = (p) => ({ name: fullName(p).toLowerCase(), stage: s.stages.indexOf(p.stage), source: p.source || '', created: p.created, contacted: p.lastContacted || '' }[key]);
    rows.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * dir);
    const sel = listState.selected;
    [...sel].forEach((id) => { if (!rows.some((r) => r.id === id)) sel.delete(id); });
    const arrow = (k) => listState.sort === k ? (listState.dir > 0 ? ' ▲' : ' ▼') : '';

    view().innerHTML = `
      <div class="view-head"><h1>People</h1><span class="sub">${rows.length} shown</span><div class="spacer"></div>
        <button class="btn" data-import>Import CSV</button><button class="btn" data-export>Export CSV</button><button class="btn primary" data-add>+ Add Person</button></div>
      <div class="chips">
        ${BUILTIN_LISTS.map((l) => `<button class="chip ${!listState.smart && listState.list === l.id ? 'on' : ''}" data-list="${l.id}">${esc(l.name)}<span class="n">${S.people.filter(l.test).length}</span></button>`).join('')}
        ${S.smartLists.map((l) => `<button class="chip ${listState.smart === l.id ? 'on' : ''}" data-smart="${l.id}">★ ${esc(l.name)}<span class="n">${S.people.filter((p) => p.stage !== 'Trash' && matchesFilter(p, l.filter)).length}</span></button>`).join('')}
      </div>
      <div class="filters">
        <input type="search" placeholder="Filter…" data-f="q" value="${esc(f.q || '')}" style="min-width:180px">
        <select data-f="stage">${opts(s.stages, f.stage, 'All stages')}</select>
        <select data-f="source">${opts(s.sources, f.source, 'All sources')}</select>
        <select data-f="tag">${opts(allTags(), f.tag, 'All tags')}</select>
        <select data-f="timeframe">${opts(s.timeframes, f.timeframe, 'Any timeframe')}</select>
        <select data-f="noContactDays">${opts([{ value: 7, label: 'No contact 7+ days' }, { value: 14, label: 'No contact 14+ days' }, { value: 30, label: 'No contact 30+ days' }, { value: 90, label: 'No contact 90+ days' }], f.noContactDays, 'Any last contact')}</select>
        ${Object.values(f).some(Boolean) ? `<button class="btn sm ghost" data-clear>Clear</button><button class="btn sm" data-savesmart>★ Save as Smart List</button>` : ''}
        ${listState.smart ? `<button class="btn sm danger" data-delsmart>Delete Smart List</button>` : ''}
      </div>
      ${sel.size ? `<div class="bulkbar"><b>${sel.size} selected</b>
        <select data-bulk="stage" class="btn sm">${opts(s.stages, '', 'Set stage…')}</select>
        <button class="btn sm" data-bulk-tag>Add tag</button>
        <select data-bulk="plan" class="btn sm">${opts(S.plans.map((x) => ({ value: x.id, label: x.name })), '', 'Start action plan…')}</select>
        <button class="btn sm" data-bulk-trash>Move to Trash</button>
        <button class="btn sm" data-bulk-delete>Delete</button>
        <button class="btn sm" data-bulk-clear>Clear selection</button></div>` : ''}
      <div class="card table-wrap"><table>
        <thead><tr><th class="nosort" style="width:32px"><input type="checkbox" data-selall ${rows.length && rows.every((r) => sel.has(r.id)) ? 'checked' : ''}></th>
          <th data-sort="name">Name${arrow('name')}</th><th data-sort="stage">Stage${arrow('stage')}</th><th class="nosort hide-sm">Phone</th><th class="nosort hide-sm">Email</th>
          <th data-sort="source" class="hide-sm">Source${arrow('source')}</th><th class="nosort hide-sm">Tags</th><th data-sort="contacted">Last contact${arrow('contacted')}</th><th data-sort="created" class="hide-sm">Added${arrow('created')}</th><th class="nosort"></th></tr></thead>
        <tbody>${rows.map((p) => `<tr class="${sel.has(p.id) ? 'sel' : ''}">
          <td><input type="checkbox" data-sel="${p.id}" ${sel.has(p.id) ? 'checked' : ''}></td>
          <td class="name"><a href="#/people/${p.id}">${esc(fullName(p))}</a>${isNewLead(p) ? ' <span class="badge red">NEW</span>' : ''}</td>
          <td>${stageBadge(p.stage)}</td>
          <td class="hide-sm nw">${p.phones[0] ? esc(fmtPhone(p.phones[0])) : '<span class="sub">—</span>'}</td>
          <td class="hide-sm">${p.emails[0] ? esc(p.emails[0]) : '<span class="sub">—</span>'}</td>
          <td class="hide-sm">${esc(p.source || '—')}</td>
          <td class="hide-sm">${p.tags.slice(0, 3).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}${p.tags.length > 3 ? `<span class="sub">+${p.tags.length - 3}</span>` : ''}</td>
          <td>${ago(p.lastContacted)}</td>
          <td class="hide-sm sub">${fmtDate(p.created)}</td>
          <td>${contactBtns(p, true)}</td></tr>`).join('') || `<tr><td colspan="10" class="empty">No people match. <a href="#" data-add>Add someone</a>.</td></tr>`}</tbody>
      </table></div>`;

    const v = view();
    $$('[data-list]', v).forEach((b) => b.onclick = () => { listState.list = b.dataset.list; listState.smart = null; listState.f = {}; history.replaceState(null, '', '#/people'); render(); });
    $$('[data-smart]', v).forEach((b) => b.onclick = () => { location.hash = '#/people?smart=' + b.dataset.smart; });
    $$('[data-f]', v).forEach((el) => {
      const ev = el.tagName === 'INPUT' ? 'input' : 'change';
      el.addEventListener(ev, () => {
        listState.f[el.dataset.f] = el.value;
        if (el.tagName === 'INPUT') { clearTimeout(el._t); el._t = setTimeout(() => { render(); const i = $('[data-f=q]', view()); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 200); }
        else render();
      });
    });
    const clr = $('[data-clear]', v); if (clr) clr.onclick = () => { listState.f = {}; listState.smart = null; history.replaceState(null, '', '#/people'); render(); };
    const ss = $('[data-savesmart]', v); if (ss) ss.onclick = () => {
      ask('Name this Smart List:', { input: true, placeholder: 'e.g. Hot STR buyers', ok: 'Save' }).then((name) => { if (!name) return;
      const sl = { id: uid(), name: name.trim(), filter: Object.assign({}, listState.f) }; S.smartLists.push(sl); save();
      location.hash = '#/people?smart=' + sl.id; });
    };
    const ds = $('[data-delsmart]', v); if (ds) ds.onclick = () => ask('Delete this Smart List? People are not affected.', { ok: 'Delete', danger: true }).then((ok) => { if (!ok) return; S.smartLists = S.smartLists.filter((x) => x.id !== listState.smart); listState.smart = null; listState.f = {}; save(); location.hash = '#/people'; });
    $$('[data-sort]', v).forEach((th) => th.onclick = () => { const k = th.dataset.sort; if (listState.sort === k) listState.dir *= -1; else { listState.sort = k; listState.dir = k === 'name' || k === 'stage' ? 1 : -1; } render(); });
    $$('[data-sel]', v).forEach((c) => c.onchange = () => { c.checked ? sel.add(c.dataset.sel) : sel.delete(c.dataset.sel); render(); });
    const sa = $('[data-selall]', v); if (sa) sa.onchange = () => { rows.forEach((r) => sa.checked ? sel.add(r.id) : sel.delete(r.id)); render(); };
    $$('[data-add]', v).forEach((b) => b.onclick = (e) => { e.preventDefault(); addPerson(); });
    $('[data-export]', v).onclick = () => exportCSV(rows);
    $('[data-import]', v).onclick = importCSV;
    if (sel.size) {
      $('[data-bulk=stage]', v).onchange = (e) => { const st = e.target.value; if (!st) return; sel.forEach((id) => { const p = person(id); if (p && p.stage !== st) { logEvent(id, 'stage', `Stage changed: ${p.stage} → ${st}`); p.stage = st; } }); save(); toast(`Updated ${sel.size} people`); render(); };
      $('[data-bulk=plan]', v).onchange = (e) => { const pid = e.target.value; if (!pid) return; sel.forEach((id) => applyPlan(id, pid)); save(); toast(`Action plan started for ${sel.size} people`); render(); };
      $('[data-bulk-tag]', v).onclick = () => ask(`Add a tag to ${sel.size} people:`, { input: true, ok: 'Add tag' }).then((tg) => { if (!tg) return; sel.forEach((id) => { const p = person(id); if (p && !p.tags.includes(tg)) p.tags.push(tg); }); save(); render(); });
      $('[data-bulk-trash]', v).onclick = () => { sel.forEach((id) => { const p = person(id); if (p) p.stage = 'Trash'; }); sel.clear(); save(); render(); };
      $('[data-bulk-delete]', v).onclick = () => deletePeople([...sel]).then((ok) => { if (ok) { sel.clear(); render(); } });
      $('[data-bulk-clear]', v).onclick = () => { sel.clear(); render(); };
    }
  }

  // ----- CSV -----
  const CSV_COLS = ['First Name', 'Last Name', 'Phone', 'Email', 'Stage', 'Source', 'Tags', 'Address', 'Timeframe', 'Price Min', 'Price Max', 'Property Type', 'Areas', 'Last Contacted', 'Created', 'Background'];
  function csvCell(v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }
  function exportCSV(rows) {
    const lines = [CSV_COLS.join(',')].concat(rows.map((p) => [p.firstName, p.lastName, p.phones.map(fmtPhone).join('; '), p.emails.join('; '), p.stage, p.source, p.tags.join('; '), p.address, p.timeframe, p.priceMin, p.priceMax, p.propertyType, p.areas, p.lastContacted || '', p.created, p.background].map(csvCell).join(',')));
    download(`crm-people-${todayStr()}.csv`, lines.join('\n'), 'text/csv');
  }
  function parseCSV(text) {
    const rows = []; let row = []; let cell = ''; let q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim()));
  }
  function importCSV() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.csv,text/csv';
    inp.onchange = () => {
      const file = inp.files[0]; if (!file) return;
      file.text().then((text) => {
        const rows = parseCSV(text); if (rows.length < 2) { toast('No rows found'); return; }
        const head = rows[0].map((h) => h.trim().toLowerCase());
        const col = (...names) => head.findIndex((h) => names.includes(h));
        const ix = { first: col('first name', 'firstname', 'first'), last: col('last name', 'lastname', 'last'), name: col('name', 'full name'), phone: col('phone', 'phone number', 'mobile', 'cell', 'phones'), email: col('email', 'email address', 'emails'), stage: col('stage', 'status'), source: col('source', 'lead source'), tags: col('tags', 'tag'), address: col('address', 'property address'), timeframe: col('timeframe'), notes: col('background', 'notes', 'note') };
        let added = 0, dupes = 0;
        rows.slice(1).forEach((r) => {
          const g = (k) => (ix[k] >= 0 ? (r[ix[k]] || '').trim() : '');
          let first = g('first'), last = g('last');
          if (!first && !last && g('name')) { const parts = g('name').split(/\s+/); first = parts.shift(); last = parts.join(' '); }
          if (!first && !last && !g('email') && !g('phone')) return;
          const stage = S.settings.stages.find((s) => s.toLowerCase() === g('stage').toLowerCase()) || 'Lead';
          const p = { id: uid(), firstName: first, lastName: last, phones: g('phone').split(/[;,/]/).map(digits).filter(Boolean), emails: g('email').split(/[;,]/).map((e) => e.trim().toLowerCase()).filter(Boolean), stage, source: g('source'), tags: g('tags').split(/[;,]/).map((t) => t.trim()).filter(Boolean), address: g('address'), timeframe: g('timeframe') || 'Unknown', background: g('notes'), plans: [], created: new Date().toISOString(), lastContacted: null, priceMin: '', priceMax: '', propertyType: '', areas: '', birthday: '', closeAnniversary: '' };
          if (findDuplicate(p)) { dupes++; return; }
          S.people.push(p); added++;
        });
        save(); render(); toast(`Imported <b>${added}</b> people${dupes ? ` · skipped ${dupes} duplicates` : ''}`);
      });
    };
    inp.click();
  }

  // ----- Person detail -----
  let composerTab = 'note';
  function renderPerson(id) {
    const p = person(id);
    if (!p) { view().innerHTML = '<div class="empty">Person not found. <a href="#/people">Back to People</a></div>'; return; }
    const s = S.settings; const t = todayStr();
    const evs = S.events.filter((e) => e.personId === id).sort((a, b) => b.date.localeCompare(a.date));
    const tasks = S.tasks.filter((x) => x.personId === id).sort((a, b) => (a.done - b.done) || a.due.localeCompare(b.due));
    const appts = S.appts.filter((a) => a.personId === id).sort((a, b) => b.start.localeCompare(a.start));
    const deals = S.deals.filter((d) => d.personId === id);
    const tpls = S.templates.filter((x) => composerTab === 'email' ? x.type === 'email' : composerTab === 'text' ? x.type === 'text' : false);

    const composer = {
      note: `<textarea id="cBody" placeholder="Add a note about ${esc(p.firstName || 'this person')}…"></textarea>
        <div class="composer-f"><div class="spacer"></div><button class="btn primary" data-csubmit>Add Note</button></div>`,
      call: `<textarea id="cBody" placeholder="What did you talk about?"></textarea>
        <div class="composer-f"><select id="cOutcome">${opts(['Talked', 'Left Voicemail', 'No Answer', 'Bad Number', 'Busy'], 'Talked')}</select>
        ${p.phones[0] ? `<a class="btn" href="tel:${esc(digits(p.phones[0]))}">📞 Dial ${esc(fmtPhone(p.phones[0]))}</a>` : ''}<div class="spacer"></div><button class="btn primary" data-csubmit>Log Call</button></div>`,
      text: `${tpls.length ? `<select id="cTpl" style="width:100%;padding:8px;border:1px solid var(--line);border-radius:8px;margin-bottom:8px">${opts(tpls.map((x) => ({ value: x.id, label: x.name })), '', 'Insert template…')}</select>` : ''}
        <textarea id="cBody" placeholder="Type a text message…"></textarea>
        <div class="composer-f"><span class="sub" id="cCount"></span><div class="spacer"></div>${p.phones[0] ? `<button class="btn primary" data-csubmit data-send>Open in Messages &amp; Log</button>` : '<span class="sub">No phone number on file</span>'}<button class="btn" data-csubmit>Log Only</button></div>`,
      email: `${tpls.length ? `<select id="cTpl" style="width:100%;padding:8px;border:1px solid var(--line);border-radius:8px;margin-bottom:8px">${opts(tpls.map((x) => ({ value: x.id, label: x.name })), '', 'Insert template…')}</select>` : ''}
        <input type="text" id="cSubject" placeholder="Subject">
        <textarea id="cBody" placeholder="Write an email…" style="min-height:140px"></textarea>
        <div class="composer-f"><div class="spacer"></div>${p.emails[0] ? `<button class="btn primary" data-csubmit data-send>Open in Email &amp; Log</button>` : '<span class="sub">No email on file</span>'}<button class="btn" data-csubmit>Log Only</button></div>`,
    }[composerTab];

    view().innerHTML = `
      <div style="margin-bottom:12px"><a href="#/people">← People</a></div>
      <div class="person-layout">
        <div class="left">
          <div class="card">
            <div class="person-head"><div class="avatar lg">${esc(initials(p))}</div><div style="min-width:0"><h1>${esc(fullName(p))}</h1><div class="sub">Added ${fmtDate(p.created)} · Last contact ${ago(p.lastContacted)}</div></div></div>
            <div class="quick">
              ${p.phones[0] ? `<button class="btn" data-act="call" data-pid="${p.id}">📞 Call</button><button class="btn" data-act="text" data-pid="${p.id}">💬 Text</button>` : ''}
              ${p.emails[0] ? `<button class="btn" data-act="email" data-pid="${p.id}">✉️ Email</button>` : ''}
            </div>
            <div class="field"><label>Stage</label><select data-stage>${opts(s.stages, p.stage)}</select></div>
            <div class="field"><label>Phone</label><div class="v">${p.phones.length ? p.phones.map((ph) => `<a href="tel:${esc(digits(ph))}">${esc(fmtPhone(ph))}</a>`).join('<br>') : '—'}</div></div>
            <div class="field"><label>Email</label><div class="v">${p.emails.length ? p.emails.map((e) => `<a href="mailto:${esc(e)}">${esc(e)}</a>`).join('<br>') : '—'}</div></div>
            <div class="field"><label>Source</label><div class="v">${esc(p.source || '—')}</div></div>
            <div class="field"><label>Tags</label><div class="v">${p.tags.map((tg) => `<span class="tag">${esc(tg)}<button data-rmtag="${esc(tg)}" title="Remove">×</button></span>`).join('')}<button class="btn sm ghost" data-addtag>+ Tag</button></div></div>
            ${p.address ? `<div class="field"><label>Address</label><div class="v">${esc(p.address)}</div></div>` : ''}
            <div class="field"><label>Looking for</label><div class="v">${esc(p.propertyType || '—')}${p.priceMin || p.priceMax ? ` · ${money(p.priceMin)} – ${money(p.priceMax)}` : ''}</div></div>
            <div class="field"><label>Areas</label><div class="v">${esc(p.areas || '—')}</div></div>
            <div class="field"><label>Timeframe</label><div class="v">${esc(p.timeframe || '—')}</div></div>
            ${p.birthday ? `<div class="field"><label>Birthday</label><div class="v">${esc(p.birthday)}</div></div>` : ''}
            ${p.closeAnniversary ? `<div class="field"><label>Closing anniversary</label><div class="v">${esc(p.closeAnniversary)}</div></div>` : ''}
            ${p.background ? `<div class="field"><label>Background</label><div class="v" style="white-space:pre-wrap">${esc(p.background)}</div></div>` : ''}
            <div class="field" style="padding:12px 16px"><button class="btn sm" data-edit>Edit details</button></div>
          </div>
        </div>
        <div class="center">
          <div class="card composer">
            <div class="tabs">${['note', 'call', 'text', 'email'].map((k) => `<button class="${composerTab === k ? 'on' : ''}" data-tab="${k}">${evIco[k]} ${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
            <div class="composer-b">${composer}</div>
          </div>
          <div class="card timeline">
            <div class="card-h"><h2>Timeline</h2><span class="sub">${evs.length} events</span></div>
            ${evs.length ? evs.map((e) => `<div class="ev"><div class="ev-ico ${e.type}">${evIco[e.type] || '•'}</div><div style="flex:1;min-width:0">
              <div class="h"><b>${esc({ note: 'Note', call: 'Call', text: 'Text', email: 'Email', appt: 'Appointment', system: 'Update', stage: 'Stage' }[e.type] || e.type)}</b>${e.outcome ? ` · ${esc(e.outcome)}` : ''} · ${fmtDateTime(e.date)}</div>
              ${e.subject ? `<div style="font-weight:600;margin-bottom:2px">${esc(e.subject)}</div>` : ''}<div class="body">${esc(e.body)}</div></div>
              <button class="icon-btn del" data-delev="${e.id}" title="Delete">🗑</button></div>`).join('') : '<div class="empty">No activity yet. Log a call or add a note above.</div>'}
          </div>
        </div>
        <div class="right">
          <div class="card" style="margin-bottom:16px"><div class="card-h"><h2>Tasks</h2><div class="spacer"></div><button class="btn sm" data-newtask>+ Task</button></div>
            ${tasks.length ? tasks.map((x) => `<div class="row ${x.done ? 'done' : ''}"><span class="check ${x.done ? 'on' : ''}" data-toggle="${x.id}">${x.done ? '✓' : ''}</span>
              <div class="grow" data-edittask="${x.id}" style="cursor:pointer"><div class="t">${typeIco[x.type] || ''} ${esc(x.title)}</div><div class="m"><span class="${!x.done && x.due < t ? 'badge red' : ''}">${relDay(x.due)}</span></div></div>
              ${!x.done && x.templateId ? `<button class="icon-btn" title="Use template" data-usetpl="${x.templateId}">⤴</button>` : ''}</div>`).join('') : '<div class="empty">No tasks.</div>'}
          </div>
          <div class="card" style="margin-bottom:16px"><div class="card-h"><h2>Action Plans</h2></div>
            ${(p.plans || []).map((ap) => { const pl = S.plans.find((x) => x.id === ap.planId); return pl ? `<div class="row"><div class="grow"><div class="t">${esc(pl.name)}</div><div class="m">Started ${fmtDate(ap.applied.slice(0, 10))}</div></div><button class="btn sm danger" data-stopplan="${pl.id}">Stop</button></div>` : ''; }).join('')}
            <div class="card-b"><select data-applyplan style="width:100%;padding:7px;border:1px solid var(--line);border-radius:8px">${opts(S.plans.filter((pl) => !(p.plans || []).some((x) => x.planId === pl.id)).map((x) => ({ value: x.id, label: x.name })), '', '+ Start an action plan…')}</select></div>
          </div>
          <div class="card" style="margin-bottom:16px"><div class="card-h"><h2>Appointments</h2><div class="spacer"></div><button class="btn sm" data-newappt>+ Add</button></div>
            ${appts.length ? appts.map((a) => `<div class="row" data-appt="${a.id}" style="cursor:pointer"><div class="grow"><div class="t">${esc(a.title)}</div><div class="m">${fmtDate(a.start)} ${fmtTime(a.start)}${a.start.slice(0, 10) < t ? ' · past' : ''}</div></div></div>`).join('') : '<div class="empty">None scheduled.</div>'}
          </div>
          <div class="card"><div class="card-h"><h2>Deals</h2><div class="spacer"></div><button class="btn sm" data-newdeal>+ Add</button></div>
            ${deals.length ? deals.map((d) => `<div class="row" data-deal="${d.id}" style="cursor:pointer"><div class="grow"><div class="t">${esc(d.name)}</div><div class="m">${esc(d.stage)} · ${money(d.price)}</div></div></div>`).join('') : '<div class="empty">No deals.</div>'}
          </div>
        </div>
      </div>`;

    const v = view();
    $('[data-stage]', v).onchange = (e) => { const prev = p.stage; p.stage = e.target.value; logEvent(p.id, 'stage', `Stage changed: ${prev} → ${p.stage}`); save(); render(); };
    $('[data-edit]', v).onclick = () => editPerson(p);
    $('[data-addtag]', v).onclick = () => ask('Add tag:', { input: true, ok: 'Add' }).then((tg) => { if (tg && !p.tags.includes(tg)) { p.tags.push(tg); save(); render(); } });
    $$('[data-rmtag]', v).forEach((b) => b.onclick = () => { p.tags = p.tags.filter((x) => x !== b.dataset.rmtag); save(); render(); });
    $$('[data-tab]', v).forEach((b) => b.onclick = () => { composerTab = b.dataset.tab; render(); });
    $$('[data-delev]', v).forEach((b) => b.onclick = () => ask('Delete this timeline entry?', { ok: 'Delete', danger: true }).then((ok) => { if (ok) { S.events = S.events.filter((x) => x.id !== b.dataset.delev); save(); render(); } }));
    $$('[data-edittask]', v).forEach((b) => b.onclick = () => editTask(S.tasks.find((x) => x.id === b.dataset.edittask)));
    $$('[data-usetpl]', v).forEach((b) => b.onclick = () => { const tp = S.templates.find((x) => x.id === b.dataset.usetpl); if (!tp) return; composerTab = tp.type; render(); fillTemplate(tp, p); });
    $$('[data-stopplan]', v).forEach((b) => b.onclick = () => ask('Stop this action plan? Its open tasks will be removed.', { ok: 'Stop plan', danger: true }).then((ok) => { if (ok) { stopPlan(p.id, b.dataset.stopplan); save(); render(); } }));
    $('[data-applyplan]', v).onchange = (e) => { if (!e.target.value) return; const n = applyPlan(p.id, e.target.value); save(); render(); toast(`Plan started · ${n} tasks scheduled`); };
    $('[data-newappt]', v).onclick = () => editAppt(null, { personId: p.id });
    $('[data-newdeal]', v).onclick = () => editDeal(null, { personId: p.id, name: fullName(p) + ' — ' });
    $$('[data-deal]', v).forEach((r) => r.onclick = () => editDeal(S.deals.find((x) => x.id === r.dataset.deal)));

    const tplSel = $('#cTpl', v);
    if (tplSel) tplSel.onchange = () => { const tp = S.templates.find((x) => x.id === tplSel.value); if (tp) fillTemplate(tp, p); };
    const body = $('#cBody', v); const cnt = $('#cCount', v);
    if (cnt) { const upd = () => { cnt.textContent = body.value.length ? `${body.value.length} chars` : ''; }; body.addEventListener('input', upd); }
    $$('[data-csubmit]', v).forEach((b) => b.onclick = () => {
      const text = body.value.trim(); const subj = $('#cSubject', v) ? $('#cSubject', v).value.trim() : '';
      const outcome = $('#cOutcome', v) ? $('#cOutcome', v).value : undefined;
      if (!text && composerTab !== 'call') { toast('Write something first'); body.focus(); return; }
      if (b.hasAttribute('data-send')) {
        if (composerTab === 'text') window.open(`sms:${digits(p.phones[0])}?&body=${encodeURIComponent(text)}`, '_self');
        if (composerTab === 'email') window.open(`mailto:${encodeURIComponent(p.emails[0])}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(text)}`, '_self');
      }
      logEvent(p.id, composerTab, text, Object.assign({}, outcome ? { outcome } : {}, subj ? { subject: subj } : {}));
      save(); render(); toast(`${composerTab[0].toUpperCase() + composerTab.slice(1)} logged`);
      if (composerTab === 'call' && outcome !== 'Talked') maybeFollowUp(p);
    });
  }
  function fillTemplate(tp, p) {
    const body = $('#cBody'); if (body) body.value = mergeTemplate(tp.body, p);
    const subj = $('#cSubject'); if (subj && tp.subject) subj.value = mergeTemplate(tp.subject, p);
    if (body) { body.focus(); body.dispatchEvent(new Event('input')); }
  }
  function maybeFollowUp(p) {
    const has = S.tasks.some((x) => x.personId === p.id && !x.done && x.due >= todayStr());
    if (has) return;
    ask(`No answer. Schedule a follow-up call with ${p.firstName || fullName(p)} tomorrow?`, { ok: 'Schedule' }).then((ok) => {
      if (!ok) return;
      S.tasks.push({ id: uid(), personId: p.id, title: 'Follow-up call', type: 'Call', due: addDays(todayStr(), 1), done: false });
      save(); render(); toast('Follow-up scheduled for tomorrow');
    });
  }

  // Quick contact from any list: open tel/sms/mailto and jump to the composer
  function quickContact(act, pid) {
    const p = person(pid); if (!p) return;
    if (act === 'call') { window.open(`tel:${digits(p.phones[0])}`, '_self'); }
    composerTab = act;
    if (route.name === 'person' && route.id === pid) render(); else location.hash = '#/people/' + pid;
    setTimeout(() => { const b = $('#cBody'); if (b) b.focus(); }, 50);
  }

  // ----- Tasks -----
  let taskFilter = 'open';
  function renderTasks() {
    const t = todayStr(); const wk = addDays(t, 7);
    const open = S.tasks.filter((x) => !x.done);
    const groups = taskFilter === 'done'
      ? [['Completed', S.tasks.filter((x) => x.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''))]]
      : [['Overdue', open.filter((x) => x.due < t)], ['Today', open.filter((x) => x.due === t)], ['Next 7 days', open.filter((x) => x.due > t && x.due <= wk)], ['Later', open.filter((x) => x.due > wk)]];
    view().innerHTML = `
      <div class="view-head"><h1>Tasks</h1><div class="spacer"></div><button class="btn primary" data-newtask>+ New Task</button></div>
      <div class="chips"><button class="chip ${taskFilter === 'open' ? 'on' : ''}" data-tf="open">Open<span class="n">${open.length}</span></button><button class="chip ${taskFilter === 'done' ? 'on' : ''}" data-tf="done">Completed<span class="n">${S.tasks.length - open.length}</span></button></div>
      ${groups.map(([name, list]) => `<div class="card" style="margin-bottom:16px"><div class="card-h"><h2 style="${name === 'Overdue' && list.length ? 'color:var(--red)' : ''}">${name}</h2><span class="sub">${list.length}</span></div>
        ${list.length ? list.sort((a, b) => taskFilter === 'done' ? 0 : a.due.localeCompare(b.due)).map((x) => { const p = person(x.personId); return `<div class="row ${x.done ? 'done' : ''}">
          <span class="check ${x.done ? 'on' : ''}" data-toggle="${x.id}">${x.done ? '✓' : ''}</span>
          <div class="grow" data-edittask="${x.id}" style="cursor:pointer"><div class="t">${typeIco[x.type] || ''} ${esc(x.title)}</div>
          <div class="m">${p ? `<a href="#/people/${p.id}">${esc(fullName(p))}</a> · ` : ''}${fmtDate(x.due)} (${relDay(x.due)})${x.notes ? ' · ' + esc(x.notes.slice(0, 60)) : ''}</div></div>
          ${p && !x.done ? contactBtns(p, true) : ''}</div>`; }).join('') : '<div class="empty">Nothing here.</div>'}</div>`).join('')}`;
    $$('[data-tf]', view()).forEach((b) => b.onclick = () => { taskFilter = b.dataset.tf; render(); });
    $$('[data-edittask]', view()).forEach((b) => b.onclick = (e) => { if (e.target.closest('a')) return; editTask(S.tasks.find((x) => x.id === b.dataset.edittask)); });
  }

  // ----- Calendar -----
  let calMonth = null;
  function renderCalendar() {
    const t = todayStr();
    if (!calMonth) calMonth = t.slice(0, 7);
    const [y, m] = calMonth.split('-').map(Number);
    const first = new Date(y, m - 1, 1); const start = new Date(first); start.setDate(1 - first.getDay());
    const days = []; for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push(dateStr(d)); }
    const byDay = {};
    S.appts.forEach((a) => { (byDay[a.start.slice(0, 10)] = byDay[a.start.slice(0, 10)] || []).push({ kind: 'appt', o: a, sort: a.start }); });
    S.tasks.forEach((x) => { (byDay[x.due] = byDay[x.due] || []).push({ kind: 'task', o: x, sort: x.due + 'Z' }); });
    view().innerHTML = `
      <div class="view-head"><h1>${first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h1>
        <button class="btn sm" data-cal="-1">‹</button><button class="btn sm" data-cal="0">Today</button><button class="btn sm" data-cal="1">›</button>
        <div class="spacer"></div><span class="legend"><span><i style="background:var(--gold-l);border:1px solid var(--gold)"></i>Appointment</span><span><i style="background:var(--blue-l);border:1px solid var(--blue)"></i>Task</span></span>
        <button class="btn primary" data-newappt>+ Appointment</button></div>
      <div class="card" style="overflow:hidden"><div class="cal">
        ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="dow">${d}</div>`).join('')}
        ${days.map((d) => { const items = (byDay[d] || []).sort((a, b) => a.sort.localeCompare(b.sort)); return `<div class="day ${d.slice(0, 7) !== calMonth ? 'other' : ''} ${d === t ? 'today' : ''}" data-day="${d}">
          <span class="num">${Number(d.slice(8))}</span>
          ${items.slice(0, 4).map((it) => it.kind === 'appt' ? `<div class="item appt" data-appt="${it.o.id}">${fmtTime(it.o.start)} ${esc(it.o.title)}</div>` : `<div class="item task ${it.o.done ? 'done' : ''}" data-edittask="${it.o.id}">${typeIco[it.o.type] || ''} ${esc(it.o.title)}</div>`).join('')}
          ${items.length > 4 ? `<div class="sub" style="font-size:11px">+${items.length - 4} more</div>` : ''}</div>`; }).join('')}
      </div></div>`;
    const v = view();
    $$('[data-cal]', v).forEach((b) => b.onclick = () => { const n = Number(b.dataset.cal); if (!n) calMonth = t.slice(0, 7); else { const d = new Date(y, m - 1 + n, 1); calMonth = dateStr(d).slice(0, 7); } render(); });
    $$('[data-day]', v).forEach((c) => c.onclick = (e) => { if (e.target.closest('[data-appt],[data-edittask]')) return; editAppt(null, { start: `${c.dataset.day}T10:00` }); });
    $$('[data-edittask]', v).forEach((b) => b.onclick = () => editTask(S.tasks.find((x) => x.id === b.dataset.edittask)));
  }

  // ----- Deals -----
  let dealType = '';
  function renderDeals() {
    const s = S.settings;
    const deals = S.deals.filter((d) => !dealType || d.type === dealType);
    const gci = (d) => (Number(d.price) || 0) * (Number(d.commission) || 0) / 100;
    const colors = ['#D9CBB0', '#C4A060', '#A8853F', '#2F6FB0', '#2F8F5B', '#7A5BA8', '#C2463B'];
    const totalOpen = deals.filter((d) => d.stage !== 'Closed').reduce((a, d) => a + gci(d), 0) || 1;
    view().innerHTML = `
      <div class="view-head"><h1>Deals</h1><span class="sub">Drag cards between stages</span><div class="spacer"></div>
        <select class="btn" data-dtype>${opts(s.dealTypes, dealType, 'All types')}</select><button class="btn primary" data-newdeal>+ New Deal</button></div>
      <div class="card card-b" style="margin-bottom:16px">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px"><b>Open pipeline GCI: ${money(deals.filter((d) => d.stage !== 'Closed').reduce((a, d) => a + gci(d), 0))}</b><span class="sub">Volume ${money(deals.filter((d) => d.stage !== 'Closed').reduce((a, d) => a + (Number(d.price) || 0), 0))}</span></div>
        <div class="pipeline-bar">${s.dealStages.filter((st) => st !== 'Closed').map((st, i) => `<div style="width:${deals.filter((d) => d.stage === st).reduce((a, d) => a + gci(d), 0) / totalOpen * 100}%;background:${colors[i % colors.length]}" title="${esc(st)}"></div>`).join('')}</div>
        <div class="legend">${s.dealStages.filter((st) => st !== 'Closed').map((st, i) => `<span><i style="background:${colors[i % colors.length]}"></i>${esc(st)}</span>`).join('')}</div>
      </div>
      <div class="kanban">${s.dealStages.map((st) => { const list = deals.filter((d) => d.stage === st); return `<div class="col" data-col="${esc(st)}">
        <div class="col-h"><div class="t"><span>${esc(st)}</span><span class="sub">${list.length}</span></div><div class="m">${money(list.reduce((a, d) => a + (Number(d.price) || 0), 0))} · GCI ${money(list.reduce((a, d) => a + gci(d), 0))}</div></div>
        <div class="col-b">${list.sort((a, b) => (a.closeDate || '').localeCompare(b.closeDate || '')).map((d) => { const p = person(d.personId); return `<div class="dcard" draggable="true" data-deal="${d.id}">
          <div class="t">${esc(d.name)}</div><div class="m"><span>${esc(d.type || '')}</span><span>${money(d.price)}</span></div>
          <div class="m"><span>${p ? esc(fullName(p)) : ''}</span><span>${d.closeDate ? '⏱ ' + fmtDate(d.closeDate) : ''}</span></div></div>`; }).join('')}</div></div>`; }).join('')}
      </div>`;
    const v = view();
    $('[data-dtype]', v).onchange = (e) => { dealType = e.target.value; render(); };
    let dragId = null;
    $$('.dcard', v).forEach((c) => {
      c.onclick = () => editDeal(S.deals.find((x) => x.id === c.dataset.deal));
      c.addEventListener('dragstart', (e) => { dragId = c.dataset.deal; c.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
      c.addEventListener('dragend', () => c.classList.remove('dragging'));
    });
    $$('.col', v).forEach((col) => {
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', () => col.classList.remove('over'));
      col.addEventListener('drop', (e) => {
        e.preventDefault(); col.classList.remove('over');
        const d = S.deals.find((x) => x.id === (dragId || e.dataTransfer.getData('text/plain'))); if (!d || d.stage === col.dataset.col) return;
        d.stage = col.dataset.col;
        if (d.personId) {
          logEvent(d.personId, 'system', `Deal "${d.name}" moved to ${d.stage}`);
          const p = person(d.personId);
          if (p && d.stage === 'Under Contract' && p.stage !== 'Under Contract') { p.stage = 'Under Contract'; }
          if (p && d.stage === 'Closed') { p.stage = 'Past Client'; if (!p.closeAnniversary) p.closeAnniversary = todayStr().slice(5); if (!d.closeDate) d.closeDate = todayStr(); }
        }
        save(); render(); toast(`Moved to <b>${esc(d.stage)}</b>`);
      });
    });
  }

  // ----- Action Plans -----
  function renderPlans() {
    view().innerHTML = `
      <div class="view-head"><div><h1>Action Plans</h1><div class="sub">Automated follow-up sequences. Starting a plan on a person schedules each step as a task.</div></div><div class="spacer"></div><button class="btn primary" data-newplan>+ New Plan</button></div>
      <div class="grid g-2">${S.plans.map((pl) => { const active = S.people.filter((p) => (p.plans || []).some((x) => x.planId === pl.id)).length; return `<div class="card">
        <div class="card-h"><h2>${esc(pl.name)}</h2><div class="spacer"></div><span class="badge">${active} active</span><button class="btn sm" data-editplan="${pl.id}">Edit</button></div>
        ${pl.steps.map((st) => `<div class="row"><span class="badge gold" style="min-width:56px;text-align:center">Day ${st.day}</span><div class="grow"><div class="t">${typeIco[st.type] || ''} ${esc(st.title)}</div>${st.templateId ? `<div class="m">Template: ${esc((S.templates.find((x) => x.id === st.templateId) || {}).name || '(deleted)')}</div>` : ''}</div></div>`).join('') || '<div class="empty">No steps</div>'}
      </div>`; }).join('') || '<div class="card empty">No action plans yet.</div>'}</div>`;
    $('[data-newplan]', view()).onclick = () => editPlan();
    $$('[data-editplan]', view()).forEach((b) => b.onclick = () => editPlan(S.plans.find((x) => x.id === b.dataset.editplan)));
  }
  function editPlan(pl) {
    const isNew = !pl; pl = pl || { id: uid(), name: '', steps: [{ day: 0, type: 'Call', title: '', templateId: '' }] };
    const stepRow = (st) => `<div class="step"><input type="number" min="0" name="day" value="${esc(st.day)}" title="Day"><select name="type">${opts(S.settings.taskTypes, st.type)}</select><input name="stitle" value="${esc(st.title)}" placeholder="What to do"><select name="templateId">${opts(S.templates.map((x) => ({ value: x.id, label: x.name })), st.templateId, 'No template')}</select><button type="button" class="icon-btn" data-rmstep>✕</button></div>`;
    modal({
      title: isNew ? 'New Action Plan' : 'Edit Action Plan', wide: true,
      body: `<div class="f" style="margin-bottom:14px"><label>Plan name</label><input name="name" value="${esc(pl.name)}" required></div>
        <div class="step sub" style="font-size:12px"><span>Day</span><span>Type</span><span>Step</span><span>Template</span><span></span></div>
        <div id="steps">${pl.steps.map(stepRow).join('')}</div><button type="button" class="btn sm" id="addStep">+ Add step</button>
        <div class="hint">Day 0 = the day the plan is started. Editing a plan doesn't change tasks already scheduled.</div>`,
      danger: isNew ? null : { label: 'Delete plan', onClick: () => { ask('Delete this plan? Tasks already scheduled remain.', { ok: 'Delete', danger: true }).then((ok) => { if (ok) { S.plans = S.plans.filter((x) => x.id !== pl.id); save(); render(); } }); } },
      onOpen(form) {
        const wire = () => $$('[data-rmstep]', form).forEach((b) => b.onclick = () => b.closest('.step').remove());
        $('#addStep', form).onclick = () => { $('#steps', form).insertAdjacentHTML('beforeend', stepRow({ day: 1, type: 'Call', title: '', templateId: '' })); wire(); };
        wire();
      },
      onSubmit(d, form) {
        if (!d.name.trim()) { toast('Name is required'); return false; }
        pl.name = d.name.trim();
        pl.steps = $$('#steps .step', form).map((r) => ({ day: Number($('[name=day]', r).value) || 0, type: $('[name=type]', r).value, title: $('[name=stitle]', r).value.trim() || $('[name=type]', r).value, templateId: $('[name=templateId]', r).value })).sort((a, b) => a.day - b.day);
        if (isNew) S.plans.push(pl); save(); render();
      },
    });
  }

  // ----- Templates -----
  function renderTemplates() {
    view().innerHTML = `
      <div class="view-head"><div><h1>Templates</h1><div class="sub">Merge fields: {first_name} {last_name} {full_name} {address} {agent_name} {agent_phone} {agent_email}</div></div><div class="spacer"></div><button class="btn primary" data-newtpl>+ New Template</button></div>
      <div class="grid g-2">${S.templates.map((tp) => `<div class="card"><div class="card-h"><span>${tp.type === 'email' ? '✉️' : '💬'}</span><h2>${esc(tp.name)}</h2><div class="spacer"></div><button class="btn sm" data-edittpl="${tp.id}">Edit</button></div>
        <div class="card-b">${tp.subject ? `<div style="font-weight:600;margin-bottom:6px">${esc(tp.subject)}</div>` : ''}<div style="white-space:pre-wrap;color:var(--muted)">${esc(tp.body)}</div></div></div>`).join('') || '<div class="card empty">No templates yet.</div>'}</div>`;
    $('[data-newtpl]', view()).onclick = () => editTemplate();
    $$('[data-edittpl]', view()).forEach((b) => b.onclick = () => editTemplate(S.templates.find((x) => x.id === b.dataset.edittpl)));
  }
  function editTemplate(tp) {
    const isNew = !tp; tp = tp || { id: uid(), type: 'text', name: '', subject: '', body: '' };
    modal({
      title: isNew ? 'New Template' : 'Edit Template', wide: true,
      body: `<div class="form-grid"><div class="f"><label>Name</label><input name="name" value="${esc(tp.name)}" required></div>
        <div class="f"><label>Type</label><select name="type">${opts([{ value: 'text', label: 'Text message' }, { value: 'email', label: 'Email' }], tp.type)}</select></div>
        <div class="f full"><label>Subject (email only)</label><input name="subject" value="${esc(tp.subject)}"></div>
        <div class="f full"><label>Message</label><textarea name="body" style="min-height:180px">${esc(tp.body)}</textarea><div class="hint">Use {first_name}, {agent_name}, {agent_phone}…</div></div></div>`,
      danger: isNew ? null : { label: 'Delete', onClick: () => { S.templates = S.templates.filter((x) => x.id !== tp.id); save(); render(); } },
      onSubmit(d) { if (!d.name.trim()) { toast('Name is required'); return false; } Object.assign(tp, { name: d.name.trim(), type: d.type, subject: d.subject, body: d.body }); if (isNew) S.templates.push(tp); save(); render(); },
    });
  }

  // ----- Settings -----
  function renderSettings() {
    const s = S.settings;
    const used = (() => { try { return Math.round((localStorage.getItem(STORE_KEY) || '').length / 1024); } catch (e) { return 0; } })();
    view().innerHTML = `
      <div class="view-head"><h1>Settings</h1></div>
      <form class="card" id="setForm" style="margin-bottom:16px"><div class="card-h"><h2>Profile</h2><span class="sub">Used in template merge fields</span></div><div class="card-b form-grid">
        <div class="f"><label>Your name</label><input name="agentName" value="${esc(s.agentName)}"></div>
        <div class="f"><label>Brokerage</label><input name="brokerage" value="${esc(s.brokerage)}"></div>
        <div class="f"><label>Phone</label><input name="agentPhone" value="${esc(s.agentPhone)}"></div>
        <div class="f"><label>Email</label><input name="agentEmail" value="${esc(s.agentEmail)}"></div>
        <div class="f"><label>"Need follow up" after (days)</label><input type="number" min="1" name="staleDays" value="${esc(s.staleDays)}"></div>
      </div>
      <div class="card-h" style="border-top:1px solid var(--line)"><h2>Lists</h2><span class="sub">One per line</span></div><div class="card-b form-grid">
        <div class="f"><label>Stages</label><textarea name="stages" style="min-height:200px">${esc(s.stages.join('\n'))}</textarea><div class="hint">"Lead", "Trash", "Past Client", "Under Contract" have built-in behavior.</div></div>
        <div class="f"><label>Lead sources</label><textarea name="sources" style="min-height:200px">${esc(s.sources.join('\n'))}</textarea></div>
        <div class="f"><label>Deal stages</label><textarea name="dealStages" style="min-height:140px">${esc(s.dealStages.join('\n'))}</textarea><div class="hint">Keep a stage named "Closed" for GCI reports.</div></div>
        <div class="f"><label>Deal types</label><textarea name="dealTypes" style="min-height:140px">${esc(s.dealTypes.join('\n'))}</textarea></div>
      </div><div class="modal-f"><button class="btn primary" type="submit">Save settings</button></div></form>
      <div class="card"><div class="card-h"><h2>Backup &amp; data</h2><span class="sub">${S.people.length} people · ${S.events.length} events · ${used} KB</span></div><div class="card-b">
        <p class="sub" style="margin-top:0">Your data is stored only in this browser on this device. Download a backup regularly — clearing browser data will erase it. Restore the backup file to move to another computer.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" data-backup>⬇ Download backup</button><button class="btn" data-restore>⬆ Restore from backup</button>
        <button class="btn danger" data-clearsample>Clear all data</button><button class="btn" data-sample>Load sample data</button></div>
      </div></div>`;
    const v = view();
    $('#setForm', v).onsubmit = (e) => {
      e.preventDefault(); const d = Object.fromEntries(new FormData(e.target).entries());
      const lines = (x) => x.split('\n').map((l) => l.trim()).filter(Boolean);
      Object.assign(s, { agentName: d.agentName.trim(), brokerage: d.brokerage.trim(), agentPhone: d.agentPhone.trim(), agentEmail: d.agentEmail.trim(), staleDays: Number(d.staleDays) || 14 });
      ['stages', 'sources', 'dealStages', 'dealTypes'].forEach((k) => { const l = lines(d[k]); if (l.length) s[k] = l; });
      save(); toast('Settings saved'); render();
    };
    $('[data-backup]', v).onclick = () => download(`mendoza-crm-backup-${todayStr()}.json`, JSON.stringify(S, null, 1), 'application/json');
    $('[data-restore]', v).onclick = () => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = () => inp.files[0] && inp.files[0].text().then((txt) => {
        let d; try { d = JSON.parse(txt); if (!Array.isArray(d.people)) throw new Error('Not a CRM backup'); } catch (err) { toast('Could not restore: ' + esc(err.message)); return; }
        ask(`Replace current data with this backup (${d.people.length} people)?`, { ok: 'Restore', danger: true }).then((ok) => {
          if (!ok) return; try { localStorage.setItem(STORE_KEY, JSON.stringify(d)); S = load(); } catch (e) { S = d; } save(); toast('Backup restored'); render(); });
      });
      inp.click();
    };
    $('[data-clearsample]', v).onclick = () => {
      ask('Erase ALL people, tasks, deals and history? Settings, templates and action plans are kept. Download a backup first if unsure.', { ok: 'Erase everything', danger: true }).then((ok) => { if (!ok) return;
      Object.assign(S, { people: [], events: [], tasks: [], appts: [], deals: [], smartLists: [], seeded: false }); save(); toast('All data cleared'); render(); });
    };
    $('[data-sample]', v).onclick = () => ask('Replace everything with sample data?', { ok: 'Load sample', danger: true }).then((ok) => { if (!ok) return; S = seed(); save(); toast('Sample data loaded'); render(); });
  }

  // ---------- global search ----------
  function setupSearch() {
    const inp = $('#globalSearch'); const box = $('#searchResults'); let selIdx = 0; let results = [];
    const draw = () => {
      const q = inp.value.trim();
      if (!q) { box.classList.add('hidden'); return; }
      results = S.people.filter((p) => matchesFilter(p, { q })).slice(0, 8);
      box.innerHTML = results.length ? results.map((p, i) => `<a href="#/people/${p.id}" class="${i === selIdx ? 'sel' : ''}"><span><b>${esc(fullName(p))}</b> <span class="sub">${esc(p.phones[0] ? fmtPhone(p.phones[0]) : p.emails[0] || '')}</span></span>${stageBadge(p.stage)}</a>`).join('')
        : `<div class="empty">No matches. <a href="#" id="searchAdd">Add "${esc(q)}"</a></div>`;
      box.classList.remove('hidden');
      const add = $('#searchAdd'); if (add) add.onclick = (e) => { e.preventDefault(); const parts = q.split(/\s+/); box.classList.add('hidden'); inp.value = ''; const isPhone = digits(q).length >= 7; const isEmail = q.includes('@'); addPerson({ firstName: isPhone || isEmail ? '' : parts[0], lastName: isPhone || isEmail ? '' : parts.slice(1).join(' '), phones: isPhone ? [digits(q)] : [], emails: isEmail ? [q] : [], tags: [] }); };
    };
    inp.addEventListener('input', () => { selIdx = 0; draw(); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { selIdx = Math.min(selIdx + 1, results.length - 1); draw(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { selIdx = Math.max(selIdx - 1, 0); draw(); e.preventDefault(); }
      else if (e.key === 'Enter' && results[selIdx]) { location.hash = '#/people/' + results[selIdx].id; inp.value = ''; box.classList.add('hidden'); inp.blur(); }
      else if (e.key === 'Escape') { inp.value = ''; box.classList.add('hidden'); inp.blur(); }
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.search-wrap')) box.classList.add('hidden'); else if (e.target.closest('#searchResults a[href]')) { inp.value = ''; box.classList.add('hidden'); } });
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) { e.preventDefault(); inp.focus(); }
    });
  }

  // ---------- router ----------
  function parseRoute() {
    const h = location.hash.replace(/^#\/?/, '') || 'dashboard';
    const [path, qs] = h.split('?'); const parts = path.split('/');
    const params = new URLSearchParams(qs || '');
    if (parts[0] === 'people' && parts[1]) return { name: 'person', id: parts[1], params };
    return { name: parts[0] || 'dashboard', id: null, params };
  }
  function render() {
    route = parseRoute();
    const views = { dashboard: renderDashboard, people: () => renderPeople(route.params), person: () => renderPerson(route.id), tasks: renderTasks, calendar: renderCalendar, deals: renderDeals, plans: renderPlans, templates: renderTemplates, settings: renderSettings };
    (views[route.name] || renderDashboard)();
    const navKey = route.name === 'person' ? 'people' : route.name;
    $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.r === navKey));
    $('#sidebar').classList.remove('open');
  }
  function updateBadges() {
    const nl = S.people.filter(isNewLead).length; const od = overdueTasks().length + dueTodayTasks().length;
    const a = $('#newCount'), b = $('#taskCount');
    a.textContent = nl; a.classList.toggle('hidden', !nl);
    b.textContent = od; b.classList.toggle('hidden', !od);
  }

  // Delegated actions shared across views
  document.addEventListener('click', (e) => {
    const tg = e.target.closest('[data-toggle]'); if (tg) { toggleTask(tg.dataset.toggle); return; }
    const act = e.target.closest('[data-act]'); if (act) { e.preventDefault(); quickContact(act.dataset.act, act.dataset.pid); return; }
    const ap = e.target.closest('[data-appt]'); if (ap && !e.target.closest('a')) { editAppt(S.appts.find((x) => x.id === ap.dataset.appt)); return; }
    if (e.target.closest('[data-newtask]')) { editTask(null, route.name === 'person' ? { personId: route.id } : {}); return; }
    if (e.target.closest('[data-newappt]') && route.name !== 'person') { editAppt(); return; }
    if (e.target.closest('[data-newdeal]') && route.name !== 'person') { editDeal(); return; }
  });

  window.addEventListener('hashchange', render);
  window.addEventListener('storage', (e) => { if (e.key === STORE_KEY) { S = load(); render(); updateBadges(); } });
  $('#addPersonBtn').onclick = () => addPerson();
  $('#quickTaskBtn').onclick = () => editTask(null, route.name === 'person' ? { personId: route.id } : {});
  $('#menuBtn').onclick = () => $('#sidebar').classList.toggle('open');
  setupSearch();
  try { if (!localStorage.getItem(STORE_KEY)) save(); } catch (e) { /* storage unavailable: run in memory */ }
  updateBadges();
  render();
})();
