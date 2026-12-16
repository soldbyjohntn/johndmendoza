/* Mendoza CRM — interface. Data and syncing live in store.js (window.CRM). */
(function () {
  'use strict';
  const { S, status: ST, has } = CRM;
  const { uid, pad, dateStr, todayStr, parseDate, addDays, digits } = CRM.util;
  const save = CRM.save;

  // ---------- small helpers ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);
  const nowLocal = () => { const d = new Date(); return `${dateStr(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const money = (n) => (n || n === 0) ? '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 }) : '—';
  const fmtDate = (s) => { if (!s) return '—'; const d = parseDate(s); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined }); };
  const fmtTime = (s) => { if (!s || s.length < 16) return ''; const [h, m] = s.slice(11, 16).split(':').map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };
  const fmtDateTime = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
  const relDay = (s) => { const n = daysBetween(todayStr(), s); if (n === 0) return 'Today'; if (n === 1) return 'Tomorrow'; if (n === -1) return 'Yesterday'; return n < 0 ? `${-n} days ago` : `In ${n} days`; };
  const ago = (iso) => {
    if (!iso) return 'Never';
    const mins = Math.floor((Date.now() - new Date(iso)) / 60000);
    if (mins < 1) return 'Just now'; if (mins < 60) return mins + 'm ago';
    const h = Math.floor(mins / 60); if (h < 24) return h + 'h ago';
    const d = Math.floor(h / 24); if (d < 30) return d + 'd ago';
    const mo = Math.floor(d / 30); return mo < 12 ? mo + 'mo ago' : Math.floor(mo / 12) + 'y ago';
  };
  const localDay = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : dateStr(d); };
  const fmtPhone = (s) => { const d = digits(s).replace(/^1(?=\d{10}$)/, ''); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : String(s || ''); };
  const initials = (p) => (((p.firstName || '')[0] || '') + ((p.lastName || '')[0] || '')).toUpperCase() || '?';
  const fullName = (p) => p ? [p.firstName, p.lastName].filter(Boolean).join(' ') || '(No name)' : 'Unknown';
  const splitList = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
  const person = (id) => S.people.find((p) => p.id === id);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  const ICONS = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.8a3.5 3.5 0 010 6.4M18 14.5c2.2.8 3.5 2.8 3.5 5.5"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    tasks: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    dollar: '<path d="M12 2v20M17 6.5c-1-1.3-2.7-2-5-2-2.8 0-4.5 1.4-4.5 3.5 0 5 10 2.5 10 8 0 2.2-2 3.5-5 3.5-2.5 0-4.3-.8-5.5-2.5"/>',
    chart: '<path d="M5 20V10M11 20V4M17 20v-7M22 20H2"/>',
    zap: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    msg: '<path d="M4 5h16v11H9l-5 4z"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 005 5L15 12l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2z"/>',
    sliders: '<path d="M4 6h8M16 6h4M4 12h2M10 12h10M4 18h10M18 18h2"/><circle cx="14" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
    note: '<path d="M5 3h10l4 4v14H5z"/><path d="M9 10h6M9 14h6M9 18h3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    star: '<path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.200-6.200L3 9.500l6.300-.800z"/>',
    down: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',
    up: '<path d="M12 16V5M7 9l5-5 5 5M4 20h16"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 01-.5-9 6 6 0 0111.5 1.5A3.8 3.8 0 0117.500 18z"/>',
    refresh: '<path d="M20 11a8 8 0 00-14.5-4M4 4v4h4M4 13a8 8 0 0014.5 4M20 20v-4h-4"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>',
    key: '<circle cx="8" cy="14" r="4"/><path d="M11 11l9-9M16 6l3 3"/>',
  };
  const ic = (n, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
  const typeIcon = { Call: 'phone', Text: 'msg', Email: 'mail', 'Follow Up': 'refresh', Showing: 'home', Appointment: 'calendar', Other: 'tasks' };
  const evIcon = { note: 'note', call: 'phone', text: 'msg', email: 'mail', appt: 'calendar', system: 'zap', stage: 'swap' };
  const evLabel = { note: 'Note', call: 'Call', text: 'Text', email: 'Email', appt: 'Appointment', system: 'Update', stage: 'Stage change' };

  // ---------- derived data ----------
  const lastActivity = (p) => p.lastContacted || p.created;
  const isNewLead = (p) => !p.lastContacted && p.stage === 'Lead';
  const overdueTasks = () => { const t = todayStr(); return S.tasks.filter((x) => !x.done && x.due < t); };
  const dueTodayTasks = () => { const t = todayStr(); return S.tasks.filter((x) => !x.done && x.due === t); };
  const gci = (d) => (Number(d.price) || 0) * (Number(d.commission) || 0) / 100;

  const LISTS = [
    { id: 'all', name: 'Everyone', test: (p) => p.stage !== 'Trash' },
    { id: 'new', name: 'New Leads', test: (p) => isNewLead(p) },
    { id: 'hot', name: 'Hot', test: (p) => p.stage === 'Hot Prospect' },
    { id: 'active', name: 'Active Clients', test: (p) => ['Active Client', 'Under Contract'].includes(p.stage) },
    { id: 'stale', name: 'Need Follow-Up', test: (p) => !['Trash', 'Closed', 'Past Client'].includes(p.stage) && !isNewLead(p) && daysBetween(localDay(lastActivity(p)), todayStr()) >= (Number(S.settings.staleDays) || 14) },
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
    if (f.noContactDays && daysBetween(localDay(lastActivity(p)), todayStr()) < Number(f.noContactDays)) return false;
    if (f.q) {
      const q = f.q.toLowerCase(); const qd = digits(q);
      const hay = [fullName(p), p.emails.join(' '), p.tags.join(' '), p.address, p.areas, p.source].join(' ').toLowerCase();
      if (!hay.includes(q) && !(qd.length >= 3 && p.phones.some((ph) => digits(ph).includes(qd)))) return false;
    }
    return true;
  }
  const allTags = () => { const s = new Set(); S.people.forEach((p) => p.tags.forEach((t) => s.add(t))); return [...s].sort(); };

  function logEvent(personId, type, body, extra) {
    const ev = Object.assign({ id: uid(), personId, type, body: String(body || '').slice(0, 6000), date: new Date().toISOString() }, extra || {});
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
    const map = { first_name: p.firstName || '', last_name: p.lastName || '', full_name: fullName(p), agent_name: s.agentName || '', agent_phone: s.agentPhone ? fmtPhone(s.agentPhone) : '', agent_email: s.agentEmail || '', address: p.address || '' };
    return String(text || '').replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));
  }
  function applyPlan(personId, planId) {
    const plan = S.plans.find((x) => x.id === planId); const p = person(personId);
    if (!plan || !p) return 0;
    const t = todayStr();
    plan.steps.forEach((st) => S.tasks.push({ id: uid(), personId, title: st.title, type: st.type, due: addDays(t, Number(st.day) || 0), done: false, templateId: st.templateId || '', planId }));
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

  // ---------- toast, dialogs, modal ----------
  let toastTimer;
  function toast(html, action) {
    let el = $('#toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.innerHTML = `<span>${html}</span>${action ? `<button class="toast-btn">${esc(action.label)}</button>` : ''}`;
    if (action) $('button', el).onclick = () => { el.classList.add('hidden'); action.run(); };
    el.classList.remove('hidden');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add('hidden'), action ? 6000 : 2800);
  }
  // In-app replacement for confirm()/prompt(): resolves true, the typed text, the chosen value, or null if cancelled.
  function ask(message, o = {}) {
    return new Promise((resolve) => {
      const el = document.createElement('div'); el.className = 'modal-bg top';
      el.innerHTML = `<form class="modal small"><div class="modal-b"><div class="ask-msg">${esc(message)}</div>
        ${o.input ? `<div class="f" style="margin-top:12px"><input name="v" value="${esc(o.value || '')}" placeholder="${esc(o.placeholder || '')}" autocomplete="off"></div>` : ''}
        ${o.choices ? `<div class="choices">${o.choices.map((c, i) => `<button type="button" class="btn" data-choice="${i}">${esc(c.label)}</button>`).join('')}</div>` : ''}</div>
        <div class="modal-f">${o.info ? '' : '<button type="button" class="btn" data-no>Cancel</button>'}${o.choices ? '' : `<button type="submit" class="btn ${o.danger ? 'dark' : 'primary'}">${esc(o.ok || 'OK')}</button>`}</div></form>`;
      document.body.appendChild(el);
      const done = (v) => { el.remove(); document.removeEventListener('keydown', onKey, true); resolve(v); afterDialog(); };
      const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } };
      document.addEventListener('keydown', onKey, true);
      const no = $('[data-no]', el); if (no) no.onclick = () => done(null);
      $$('[data-choice]', el).forEach((b) => b.onclick = () => done(o.choices[Number(b.dataset.choice)].value));
      el.addEventListener('mousedown', (e) => { if (e.target === el) done(null); });
      $('form', el).onsubmit = (e) => { e.preventDefault(); if (!o.input) return done(true); const v = $('input', el).value.trim(); done(v || null); };
      setTimeout(() => { const f = $('input', el) || $('[type=submit]', el) || $('[data-choice]', el); if (f) f.focus(); }, 30);
    });
  }
  const notice = (message) => ask(message, { info: true, ok: 'OK' });

  function modal({ title, body, submit = 'Save', wide = false, onSubmit, onOpen, danger }) {
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal-bg"><form class="modal ${wide ? 'wide' : ''}" novalidate>
      <div class="modal-h"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Close">${ic('x')}</button></div>
      <div class="modal-b">${body}</div>
      <div class="modal-f">${danger ? `<button type="button" class="btn danger" data-danger style="margin-right:auto">${esc(danger.label)}</button>` : ''}
        <button type="button" class="btn" data-close>Cancel</button>${submit ? `<button type="submit" class="btn primary">${esc(submit)}</button>` : ''}</div>
    </form></div>`;
    const form = $('form', root);
    const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); afterDialog(); };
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
    const first = $('.form-grid input:not([type=hidden]):not([type=checkbox]), .form-grid select, input[name], textarea[name]', form); if (first) setTimeout(() => first.focus(), 30);
    if (onOpen) onOpen(form);
    return { close, form };
  }
  const opts = (list, sel, blank) => (blank !== undefined ? `<option value="">${esc(blank)}</option>` : '') + list.map((o) => {
    const v = typeof o === 'object' ? o.value : o; const l = typeof o === 'object' ? o.label : o;
    return `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`;
  }).join('');
  const peopleOpts = (sel) => opts(S.people.filter((p) => p.stage !== 'Trash' || p.id === sel).sort((a, b) => fullName(a).localeCompare(fullName(b))).map((p) => ({ value: p.id, label: fullName(p) })), sel, 'No one');
  function stageBadge(stage) {
    const cls = { 'Lead': 'red', 'Hot Prospect': 'gold', 'Active Client': 'blue', 'Under Contract': 'blue', 'Closed': 'green', 'Past Client': 'green' }[stage] || '';
    return `<span class="badge ${cls}">${esc(stage || 'No stage')}</span>`;
  }
  function contactBtns(p) {
    const ph = p.phones[0]; const em = p.emails[0];
    return `<span class="cbtns">${ph ? `<a class="icon-btn" href="tel:${esc(digits(ph))}" title="Call ${esc(fmtPhone(ph))}" aria-label="Call" data-act="call" data-pid="${p.id}">${ic('phone')}</a><button class="icon-btn" title="Text" aria-label="Text" data-act="text" data-pid="${p.id}">${ic('msg')}</button>` : ''}${em ? `<button class="icon-btn" title="Email" aria-label="Email" data-act="email" data-pid="${p.id}">${ic('mail')}</button>` : ''}</span>`;
  }
  function saveFile(name, text, type) { CRM.download(name, text, type).then((ok) => { if (ok) toast(`Saved <b>${esc(name)}</b>`); }, (e) => notice(e.message)); }
  function copyText(text) { try { return navigator.clipboard.writeText(text).then(() => true, () => false); } catch (e) { return Promise.resolve(false); } }
  function openLink(href) { try { const a = document.createElement('a'); a.href = href; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { /* the device has no handler */ } }

  // ---------- lead text parsing (pasted leads and Gmail) ----------
  const PORTALS = [[/zillow|trulia/i, 'Zillow'], [/realtor\.com|move\.com|opcity/i, 'Realtor.com'], [/facebook|fb\.com/i, 'Facebook']];
  function parseLead(text, hint) {
    hint = hint || {};
    const t = String(text || '');
    const ownEmail = (S.settings.agentEmail || '').toLowerCase(); const ownPhone = digits(S.settings.agentPhone).slice(-10);
    const emails = [...new Set((t.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).map((e) => e.toLowerCase()))].filter((e) => e !== ownEmail && !/no-?reply|donotreply|notification|mailer-daemon|@zillow|@realtor|facebookmail/.test(e));
    const phones = [...new Set((t.match(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/g) || []).map((x) => digits(x).slice(-10)))].filter((x) => x !== ownPhone);
    const m = t.match(/(?:^|\n)\s*(?:full\s+name|name|contact\s+name|buyer|lead)\s*[:\-]\s*([^\n<@\d]{2,60})/i);
    let name = m ? m[1].trim() : '';
    const out = { emails: [], phones: phones.slice(0, 2), firstName: '', lastName: '', source: '' };
    if (hint.portal) { out.emails = emails.slice(0, 1); out.source = hint.portal; }
    else if (hint.senderEmail) { out.emails = [hint.senderEmail.toLowerCase()]; if (!name) name = hint.senderName || ''; }
    else out.emails = emails.slice(0, 1);
    if (!name && !hint.senderEmail && !hint.portal) { const first = t.split('\n').map((l) => l.trim()).find(Boolean) || ''; if (/^[A-Za-z][A-Za-z'.-]+(?:\s+[A-Za-z][A-Za-z'.-]+){1,2}$/.test(first)) name = first; }
    if (name.includes('@')) name = '';
    const parts = name.replace(/["<>]/g, '').trim().split(/\s+/).filter(Boolean);
    out.firstName = parts.shift() || ''; out.lastName = parts.join(' ');
    return out;
  }

  // ---------- forms ----------
  function personForm(p, isNew) {
    const s = S.settings; p = Object.assign({ emails: [], phones: [], tags: [] }, p || {});
    return `${isNew ? `<details class="paste"><summary>${ic('copy')} Paste a lead to fill this in</summary>
        <textarea id="pasteLead" placeholder="Paste an email, text or lead notification. The name, phone and email are picked out for you."></textarea>
        <button type="button" class="btn sm" id="pasteFill">Fill from pasted text</button></details>` : ''}
      <div class="form-grid">
      <div class="f"><label>First name</label><input name="firstName" value="${esc(p.firstName)}" autocomplete="off"></div>
      <div class="f"><label>Last name</label><input name="lastName" value="${esc(p.lastName)}" autocomplete="off"></div>
      <div class="f"><label>Phone</label><input name="phones" value="${esc(p.phones.map(fmtPhone).join(', '))}" placeholder="865-555-0100" inputmode="tel" autocomplete="off"></div>
      <div class="f"><label>Email</label><input name="emails" value="${esc(p.emails.join(', '))}" placeholder="name@email.com" inputmode="email" autocomplete="off"></div>
      <div class="f"><label>Stage</label><select name="stage">${opts(s.stages.includes(p.stage) || !p.stage ? s.stages : s.stages.concat([p.stage]), p.stage || s.stages[0])}</select></div>
      <div class="f"><label>Source</label><select name="source">${opts(s.sources.includes(p.source) || !p.source ? s.sources : s.sources.concat([p.source]), p.source || '', 'Choose a source')}</select></div>
      <div class="f full"><label>Tags</label><input name="tags" value="${esc(p.tags.join(', '))}" placeholder="Buyer, Seller, STR Investor" list="tagList" autocomplete="off"><datalist id="tagList">${allTags().map((t) => `<option value="${esc(t)}">`).join('')}</datalist><div class="hint">Separate tags with commas</div></div>
      ${isNew && S.plans.length ? `<div class="f full"><label>Start an action plan</label><select name="planId">${opts(S.plans.map((x) => ({ value: x.id, label: x.name })), s.newLeadPlanId || '', 'None')}</select></div>` : ''}
      </div>
      <details class="more-fields" ${p.address || p.propertyType || p.areas || p.priceMax || p.background || p.birthday || p.closeAnniversary ? 'open' : ''}><summary>More details</summary><div class="form-grid">
      <div class="f full"><label>Address</label><input name="address" value="${esc(p.address)}" autocomplete="off"></div>
      <div class="f"><label>Timeframe</label><select name="timeframe">${opts(s.timeframes, p.timeframe || 'Unknown')}</select></div>
      <div class="f"><label>Property type</label><input name="propertyType" value="${esc(p.propertyType)}" placeholder="Single Family, Land, Cabin"></div>
      <div class="f"><label>Price min</label><input name="priceMin" type="number" inputmode="numeric" value="${esc(p.priceMin)}"></div>
      <div class="f"><label>Price max</label><input name="priceMax" type="number" inputmode="numeric" value="${esc(p.priceMax)}"></div>
      <div class="f full"><label>Areas of interest</label><input name="areas" value="${esc(p.areas)}" placeholder="Sevierville, Pigeon Forge"></div>
      <div class="f"><label>Birthday (MM-DD)</label><input name="birthday" value="${esc(p.birthday)}" placeholder="04-21"></div>
      <div class="f"><label>Closing anniversary (MM-DD)</label><input name="closeAnniversary" value="${esc(p.closeAnniversary)}" placeholder="09-15"></div>
      <div class="f full"><label>Background</label><textarea name="background">${esc(p.background)}</textarea></div>
      </div></details>`;
  }
  const mmdd = (v) => { const m = String(v || '').trim().match(/^(\d{1,2})[-/](\d{1,2})$/); return m ? `${pad(m[1])}-${pad(m[2])}` : ''; };
  function readPerson(d, p) {
    return Object.assign(p, {
      firstName: d.firstName.trim(), lastName: d.lastName.trim(),
      phones: splitList(d.phones).map(digits).filter(Boolean), emails: splitList(d.emails).map((e) => e.toLowerCase()),
      stage: d.stage, source: d.source, tags: [...new Set(splitList(d.tags))],
      address: d.address.trim(), timeframe: d.timeframe, propertyType: d.propertyType.trim(),
      priceMin: d.priceMin ? Number(d.priceMin) : '', priceMax: d.priceMax ? Number(d.priceMax) : '',
      areas: d.areas.trim(), birthday: mmdd(d.birthday), closeAnniversary: mmdd(d.closeAnniversary), background: d.background,
    });
  }
  const findDuplicate = (p) => S.people.find((o) => o.id !== p.id && (p.emails.some((e) => o.emails.includes(e)) || p.phones.some((ph) => o.phones.some((x) => digits(x).slice(-10) === digits(ph).slice(-10)))));

  // prefill: person fields. after(p): runs once the person is created (used by the Lead Inbox).
  function addPerson(prefill, after) {
    const m = modal({
      title: 'Add Person', wide: true, body: personForm(prefill, true), submit: 'Add Person',
      onOpen(form) {
        $('#pasteFill', form).onclick = () => {
          const raw = $('#pasteLead', form).value; const r = parseLead(raw);
          const set = (n, v) => { if (v) form.elements[n].value = v; };
          set('firstName', r.firstName); set('lastName', r.lastName); set('phones', r.phones.map(fmtPhone).join(', ')); set('emails', r.emails.join(', '));
          if (raw.trim() && !form.elements.background.value) { form.elements.background.value = raw.trim().slice(0, 1500); $('.more-fields', form).open = true; }
          toast(r.firstName || r.phones.length || r.emails.length ? 'Filled in what I could find. Check it over.' : 'No name, phone or email found in that text.');
        };
      },
      onSubmit(d) {
        if (!d.firstName.trim() && !d.lastName.trim() && !d.phones.trim() && !d.emails.trim()) { toast('Enter a name, phone or email'); return false; }
        const p = readPerson(d, { id: uid(), plans: [], created: new Date().toISOString(), lastContacted: null });
        const dup = findDuplicate(p);
        if (dup) { ask(`${fullName(dup)} already has this phone or email. Add anyway?`, { ok: 'Add anyway' }).then((ok) => { if (ok) { m.close(); finish(p, d); } }); return false; }
        finish(p, d);
      },
    });
    function finish(p, d) {
      S.people.push(p);
      logEvent(p.id, 'system', `Person added${p.source ? '. Source: ' + p.source : ''}`);
      if (after) after(p);
      if (d.planId) applyPlan(p.id, d.planId);
      S.settings.onboarded = true;
      save(); toast(`Added <b>${esc(fullName(p))}</b>`);
      go('person-' + p.id);
    }
  }
  function editPerson(p) {
    modal({
      title: 'Edit ' + fullName(p), wide: true, body: personForm(p, false),
      danger: { label: 'Delete person', onClick: () => { deletePeople([p.id]); } },
      onSubmit(d) {
        const prev = p.stage; readPerson(d, p);
        if (prev !== p.stage) logEvent(p.id, 'stage', `${prev} → ${p.stage}`);
        save(); render();
      },
    });
  }
  function deletePeople(ids) {
    return ask(`Permanently delete ${ids.length === 1 ? 'this person' : ids.length + ' people'} and all their history? To keep the history, move them to Trash instead.`, { ok: 'Delete', danger: true }).then((ok) => {
      if (!ok) return false;
      const set = new Set(ids);
      S.people = S.people.filter((p) => !set.has(p.id));
      ['events', 'tasks', 'appts', 'deals'].forEach((k) => { S[k] = S[k].filter((x) => !set.has(x.personId)); });
      save(); toast('Deleted');
      if (route.startsWith('person-')) go('people'); else render();
      return true;
    });
  }
  function setStage(p, stage) { if (p.stage === stage) return; logEvent(p.id, 'stage', `${p.stage} → ${stage}`); p.stage = stage; }

  function editTask(t, defaults) {
    const isNew = !t;
    t = t || Object.assign({ id: uid(), done: false }, defaults || {});
    modal({
      title: isNew ? 'New Task' : 'Edit Task',
      body: `<div class="form-grid">
        <div class="f full"><label>Task</label><input name="title" value="${esc(t.title)}" placeholder="Call about new listings" autocomplete="off"></div>
        <div class="f"><label>Type</label><select name="type">${opts(S.settings.taskTypes, t.type || 'Call')}</select></div>
        <div class="f"><label>Due</label><input type="date" name="due" value="${esc(t.due || todayStr())}"></div>
        <div class="f full"><label>Person</label><select name="personId">${peopleOpts(t.personId)}</select></div>
        <div class="f full"><label>Notes</label><textarea name="notes" class="short">${esc(t.notes)}</textarea></div></div>`,
      danger: isNew ? null : { label: 'Delete', onClick: () => { S.tasks = S.tasks.filter((x) => x.id !== t.id); save(); render(); } },
      onSubmit(d) {
        if (!d.title.trim()) { toast('Give the task a name'); return false; }
        Object.assign(t, { title: d.title.trim(), type: d.type, due: d.due || todayStr(), personId: d.personId, notes: d.notes });
        if (isNew) S.tasks.push(t);
        save(); render(); toast(isNew ? 'Task added' : 'Task saved');
      },
    });
  }
  function toggleTask(id) {
    const t = S.tasks.find((x) => x.id === id); if (!t) return;
    if (t.done) { t.done = false; t.doneAt = null; save(); render(); return; }
    t.done = true; t.doneAt = new Date().toISOString();
    const ev = t.personId && person(t.personId) ? logEvent(t.personId, 'system', `Task completed: ${t.title}`) : null;
    save(); render();
    toast(`Completed <b>${esc(t.title)}</b>`, { label: 'Undo', run: () => { if (ev) S.events = S.events.filter((e) => e.id !== ev.id); t.done = false; t.doneAt = null; save(); render(); } });
  }
  function snoozeTask(id) {
    const t = S.tasks.find((x) => x.id === id); if (!t) return;
    ask(`Move "${t.title}" to:`, { choices: [{ label: 'Tomorrow', value: 1 }, { label: 'In 3 days', value: 3 }, { label: 'Next week', value: 7 }, { label: 'In 30 days', value: 30 }] }).then((n) => {
      if (!n) return; t.due = addDays(todayStr(), n); save(); render(); toast(`Moved to <b>${fmtDate(t.due)}</b>`);
    });
  }

  function editAppt(a, defaults) {
    const isNew = !a;
    a = a || Object.assign({ id: uid(), start: `${todayStr()}T10:00` }, defaults || {});
    modal({
      title: isNew ? 'New Appointment' : 'Edit Appointment',
      body: `<div class="form-grid">
        <div class="f full"><label>Title</label><input name="title" value="${esc(a.title)}" placeholder="Showing, listing appointment" autocomplete="off"></div>
        <div class="f"><label>Starts</label><input type="datetime-local" name="start" value="${esc(a.start)}"></div>
        <div class="f"><label>Person</label><select name="personId">${peopleOpts(a.personId)}</select></div>
        <div class="f full"><label>Location</label><input name="location" value="${esc(a.location)}" autocomplete="off"></div>
        <div class="f full"><label>Notes</label><textarea name="notes" class="short">${esc(a.notes)}</textarea></div>
        ${isNew && has.calendar ? `<label class="checkline full"><input type="checkbox" name="gcal" checked> Also add to Google Calendar (1 hour)</label>` : ''}
        ${a.gcal ? `<div class="hint full">This was added to Google Calendar when it was created. Changes made here don't update Google Calendar.</div>` : ''}</div>`,
      danger: isNew ? null : { label: 'Delete', onClick: () => { S.appts = S.appts.filter((x) => x.id !== a.id); save(); render(); } },
      onSubmit(d) {
        if (!d.title.trim()) { toast('Give the appointment a title'); return false; }
        Object.assign(a, { title: d.title.trim(), start: d.start || nowLocal(), personId: d.personId, location: d.location, notes: d.notes });
        if (isNew) {
          S.appts.push(a);
          if (a.personId) logEvent(a.personId, 'appt', `Appointment set: ${a.title}, ${fmtDate(a.start)} ${fmtTime(a.start)}`);
          if (d.gcal) addToGoogleCalendar(a);
        }
        save(); render(); toast(isNew ? 'Appointment added' : 'Appointment saved');
      },
    });
  }
  function addToGoogleCalendar(a) {
    const end = new Date(a.start); end.setMinutes(end.getMinutes() + 60);
    const p = person(a.personId);
    const input = { summary: a.title + (p ? ` (${fullName(p)})` : ''), startTime: a.start.slice(0, 16) + ':00', endTime: `${dateStr(end)}T${pad(end.getHours())}:${pad(end.getMinutes())}:00` };
    if (a.location) input.location = a.location;
    const desc = [p ? `${fullName(p)}${p.phones[0] ? ', ' + fmtPhone(p.phones[0]) : ''}` : '', a.notes || ''].filter(Boolean).join('\n'); if (desc) input.description = desc;
    CRM.tool('Google Calendar', 'create_event', input).then(() => { a.gcal = true; save(); toast('Added to Google Calendar'); },
      (e) => notice(CRM.uncertain(e) ? 'Google Calendar didn\'t confirm. The appointment is saved here. Check your calendar before adding it again.' : 'The appointment is saved here, but not on Google Calendar. ' + CRM.toolError(e, 'Google Calendar')));
  }

  function editDeal(dl, defaults) {
    const isNew = !dl; const s = S.settings;
    dl = dl || Object.assign({ id: uid(), stage: s.dealStages[0], type: s.dealTypes[0], commission: 3 }, defaults || {});
    modal({
      title: isNew ? 'New Deal' : 'Edit Deal',
      body: `<div class="form-grid">
        <div class="f full"><label>Deal name</label><input name="name" value="${esc(dl.name)}" placeholder="Smith: 123 Main St" autocomplete="off"></div>
        <div class="f"><label>Person</label><select name="personId">${peopleOpts(dl.personId)}</select></div>
        <div class="f"><label>Type</label><select name="type">${opts(s.dealTypes, dl.type)}</select></div>
        <div class="f"><label>Stage</label><select name="stage">${opts(s.dealStages, dl.stage)}</select></div>
        <div class="f"><label>Closing date</label><input type="date" name="closeDate" value="${esc(dl.closeDate)}"></div>
        <div class="f"><label>Price</label><input type="number" inputmode="numeric" name="price" value="${esc(dl.price)}"></div>
        <div class="f"><label>Commission %</label><input type="number" step="0.01" inputmode="decimal" name="commission" value="${esc(dl.commission)}"></div></div>`,
      danger: isNew ? null : { label: 'Delete', onClick: () => { S.deals = S.deals.filter((x) => x.id !== dl.id); save(); render(); } },
      onSubmit(d) {
        if (!d.name.trim()) { toast('Give the deal a name'); return false; }
        const prev = dl.stage;
        Object.assign(dl, { name: d.name.trim(), personId: d.personId, type: d.type, closeDate: d.closeDate, price: d.price ? Number(d.price) : '', commission: d.commission ? Number(d.commission) : '' });
        if (isNew) { dl.stage = d.stage; if (dl.stage === 'Closed' && !dl.closeDate) dl.closeDate = todayStr(); S.deals.push(dl); if (dl.personId) logEvent(dl.personId, 'system', `Deal created: ${dl.name}`); dealSideEffects(dl); }
        else if (prev !== d.stage) moveDeal(dl, d.stage, true);
        save(); render();
      },
    });
  }
  function dealSideEffects(d) {
    const p = person(d.personId); if (!p) return;
    if (d.stage === 'Under Contract') setStage(p, 'Under Contract');
    if (d.stage === 'Closed') { setStage(p, 'Past Client'); if (!p.closeAnniversary) p.closeAnniversary = (d.closeDate || todayStr()).slice(5); }
  }
  function moveDeal(d, stage, quiet) {
    if (!d || d.stage === stage) return;
    d.stage = stage;
    if (stage === 'Closed' && !d.closeDate) d.closeDate = todayStr();
    if (d.personId && person(d.personId)) logEvent(d.personId, 'system', `Deal "${d.name}" moved to ${stage}`);
    dealSideEffects(d);
    if (!quiet) { save(); render(); toast(`Moved to <b>${esc(stage)}</b>`); }
  }

  // ---------- router ----------
  const view = () => $('#view');
  let route = 'home';
  const PAGES = [['home', 'Home', 'home'], ['people', 'People', 'users'], ['tasks', 'Tasks', 'tasks'], ['calendar', 'Calendar', 'calendar'], ['deals', 'Deals', 'dollar'], ['inbox', 'Lead Inbox', 'inbox'], ['reports', 'Reports', 'chart'], ['plans', 'Action Plans', 'zap'], ['templates', 'Templates', 'mail'], ['setup', 'Settings', 'sliders']];
  function cleanRoute(h) {
    let r = String(h || '').replace(/^#\/?/, '').split('?')[0];
    if (r.startsWith('people/')) r = 'person-' + r.slice(7);
    if (r === 'dashboard' || !r) r = 'home';
    if (r === 'settings') r = 'setup';
    return r;
  }
  function go(r) {
    r = cleanRoute(r);
    const same = r === route; route = r;
    try { if (cleanRoute(location.hash) !== r) location.hash = r; } catch (e) { /* routing still works in memory */ }
    render(); if (!same) view().scrollTop = 0;
  }
  window.addEventListener('hashchange', () => { const r = cleanRoute(location.hash); if (r !== route) { route = r; render(); view().scrollTop = 0; } });

  let stale = false;
  const dialogOpen = () => !!$('.modal-bg');
  function typing() { const a = document.activeElement; return !!a && a !== document.body && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.id !== 'globalSearch' && a.type !== 'checkbox'; }
  function softRender() { if (dialogOpen() || typing()) { stale = true; updateChrome(); return; } const top = view().scrollTop; render(); view().scrollTop = top; }
  function afterDialog() { if (stale) setTimeout(() => { if (stale && !dialogOpen() && !typing()) softRender(); }, 0); }
  document.addEventListener('focusout', () => { if (stale) setTimeout(() => { if (stale && !dialogOpen() && !typing()) softRender(); }, 150); });

  function render() {
    stale = false;
    const views = { home: renderHome, people: renderPeople, tasks: renderTasks, calendar: renderCalendar, deals: renderDeals, inbox: renderInbox, reports: renderReports, plans: renderPlans, templates: renderTemplates, setup: renderSetup };
    if (route.startsWith('person-')) renderPerson(route.slice(7));
    else { if (!views[route]) route = 'home'; views[route](); }
    updateChrome();
    $('#sidebar').classList.remove('open'); $('#scrim').classList.add('hidden');
  }
  function statusInfo() {
    if (ST.mode === 'local') return { icon: 'check', text: 'Saved on this device', cls: '' };
    if (ST.mode === 'device') return { icon: 'cloud', text: 'Cloud unavailable. Saved on this device', cls: 'warn' };
    if (!ST.ready && !ST.timedOut) return { icon: 'refresh', text: 'Connecting to your data', cls: 'busy' };
    if (!ST.ready) return { icon: 'cloud', text: 'Offline. Changes are kept on this device', cls: 'warn' };
    if (ST.saving || ST.pending) return { icon: 'refresh', text: 'Saving', cls: 'busy' };
    return { icon: 'cloud', text: 'Saved to the cloud', cls: 'ok' };
  }
  function updateChrome() {
    const navKey = route.startsWith('person-') ? 'people' : route;
    $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === navKey));
    const nl = S.people.filter(isNewLead).length; const od = overdueTasks().length + dueTodayTasks().length;
    $$('[data-count=new]').forEach((el) => { el.textContent = nl; el.classList.toggle('hidden', !nl); });
    $$('[data-count=tasks]').forEach((el) => { el.textContent = od; el.classList.toggle('hidden', !od); });
    $$('[data-nav=inbox]').forEach((el) => el.classList.toggle('hidden', !has.gmail));
    const si = statusInfo();
    $('#syncStatus').className = 'sync ' + si.cls; $('#syncStatus').innerHTML = ic(si.icon) + `<span>${esc(si.text)}</span>`;
    const b = $('#banner'); b.classList.toggle('hidden', !ST.error); b.textContent = ST.error || '';
  }

  // ---------- Home ----------
  function welcome() {
    if (!CRM.canOnboard()) return `<div class="card welcome"><div class="spinner"></div><h2>Loading your CRM</h2><p class="sub">Connecting to your saved data.</p></div>`;
    const old = CRM.legacy();
    return `<div class="card welcome"><h1>Welcome to your CRM</h1>
      <p>Keep every lead, call, task and deal in one place. How would you like to start?</p>
      <div class="welcome-opts">
        <button class="opt" data-start="sample">${ic('users')}<b>Explore with sample data</b><span>Eight made-up leads with tasks and deals to click around. Remove them in one click later.</span></button>
        <button class="opt" data-start="clean">${ic('plus')}<b>Start with a clean slate</b><span>An empty CRM with starter templates and follow-up plans, ready for your first lead.</span></button>
        ${old ? `<button class="opt" data-start="legacy">${ic('up')}<b>Bring over my earlier data</b><span>${old.people.length} people saved in this browser by the earlier version.</span></button>` : ''}
      </div><p class="sub">You can also <a href="#setup">restore a backup or import a spreadsheet</a>.</p></div>`;
  }
  function taskRow(x, o) {
    o = o || {}; const p = person(x.personId); const t = todayStr();
    return `<div class="row ${x.done ? 'done' : ''}">
      <button class="check ${x.done ? 'on' : ''}" data-toggle="${x.id}" aria-label="${x.done ? 'Mark not done' : 'Mark done'}">${x.done ? ic('check') : ''}</button>
      <div class="grow" data-edittask="${x.id}"><div class="t">${ic(typeIcon[x.type] || 'tasks', 'tiny')} ${esc(x.title)}</div>
      <div class="m">${p && !o.noPerson ? `<a href="#person-${p.id}">${esc(fullName(p))}</a> · ` : ''}<span class="${!x.done && x.due < t ? 'late' : ''}">${o.fullDate ? fmtDate(x.due) + ' · ' : ''}${relDay(x.due)}</span>${x.notes ? ' · ' + esc(x.notes.slice(0, 60)) : ''}</div></div>
      ${!x.done ? `<button class="icon-btn" title="Do it later" aria-label="Do it later" data-snooze="${x.id}">${ic('clock')}</button>` : ''}${p && !x.done && !o.noPerson ? contactBtns(p) : ''}</div>`;
  }
  function renderHome() {
    if (!S.people.length && !S.settings.onboarded) {
      view().innerHTML = welcome();
      $$('[data-start]', view()).forEach((b) => b.onclick = () => {
        if (b.dataset.start === 'legacy') { CRM.importLegacy(); toast('Your earlier data is now in the CRM'); }
        else { CRM.start(b.dataset.start === 'sample'); toast(b.dataset.start === 'sample' ? 'Sample data loaded' : 'You\'re set. Add your first person.'); }
        render();
      });
      return;
    }
    const t = todayStr();
    const newLeads = S.people.filter(isNewLead).sort((a, b) => b.created.localeCompare(a.created));
    const overdue = overdueTasks(); const today = dueTodayTasks();
    const due = overdue.concat(today).sort((a, b) => a.due.localeCompare(b.due));
    const upcoming = S.appts.filter((a) => a.start.slice(0, 10) >= t).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 5);
    const staleP = S.people.filter(LISTS.find((l) => l.id === 'stale').test).sort((a, b) => lastActivity(a).localeCompare(lastActivity(b)));
    const open = S.deals.filter((d) => d.stage !== 'Closed');
    const yr = String(new Date().getFullYear());
    const closedYr = S.deals.filter((d) => d.stage === 'Closed' && (d.closeDate || '').startsWith(yr));
    const recent = S.events.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
    const md = t.slice(5); const dates = [];
    S.people.forEach((p) => [['birthday', 'Birthday'], ['closeAnniversary', 'Home anniversary']].forEach(([k, label]) => {
      if (!/^\d{2}-\d{2}$/.test(p[k] || '') || p.stage === 'Trash') return;
      const d = `${p[k] < md ? Number(t.slice(0, 4)) + 1 : t.slice(0, 4)}-${p[k]}`; const n = daysBetween(t, d);
      if (n >= 0 && n <= 30) dates.push({ p, label, d, n });
    }));
    dates.sort((a, b) => a.n - b.n);
    const hour = new Date().getHours();
    const sampleN = CRM.sampleCount();
    const personRow = (p, meta) => `<div class="row" data-open="${p.id}"><div class="avatar">${esc(initials(p))}</div><div class="grow"><div class="t">${esc(fullName(p))}</div><div class="m">${meta}</div></div>${contactBtns(p)}</div>`;
    const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

    view().innerHTML = `
      <div class="view-head"><div><h1>${hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}, ${esc((S.settings.agentName || '').split(' ')[0] || 'there')}</h1>
        <div class="sub">${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div></div></div>
      ${sampleN ? `<div class="notice">You're looking at sample data (${sampleN} made-up people). <button class="link" id="rmSample">Remove sample data</button></div>` : ''}
      <div class="grid g-4 tiles">
        <a class="card stat ${newLeads.length ? 'alert' : ''}" href="#people" data-list="new"><div class="n">${newLeads.length}</div><div class="l">New ${newLeads.length === 1 ? 'lead' : 'leads'} to contact</div></a>
        <a class="card stat ${overdue.length ? 'alert' : ''}" href="#tasks"><div class="n">${due.length}</div><div class="l">${due.length === 1 ? 'Task' : 'Tasks'} due${overdue.length ? `, ${overdue.length} overdue` : ' today'}</div></a>
        <a class="card stat" href="#deals"><div class="n">${money(open.reduce((s, d) => s + gci(d), 0))}</div><div class="l">Pipeline commission, ${plural(open.length, 'deal')}</div></a>
        <a class="card stat" href="#reports"><div class="n">${money(closedYr.reduce((s, d) => s + gci(d), 0))}</div><div class="l">Closed in ${yr}, ${plural(closedYr.length, 'deal')}</div></a>
      </div>
      <div class="grid g-2">
        <div class="card"><div class="card-h"><h2>New leads</h2><span class="sub">Not contacted yet</span><div class="spacer"></div>${has.gmail ? `<a class="btn sm" href="#inbox">${ic('inbox')} Check Gmail</a>` : ''}</div>
          ${newLeads.length ? newLeads.slice(0, 6).map((p) => personRow(p, `${esc(p.source || 'No source')} · came in ${ago(p.created).toLowerCase()}`)).join('') + (newLeads.length > 6 ? `<a class="row more" href="#people" data-list="new">See all ${newLeads.length}</a>` : '') : '<div class="empty">Every new lead has been contacted.</div>'}
        </div>
        <div class="card"><div class="card-h"><h2>Due today</h2><div class="spacer"></div><button class="btn sm" data-newtask>${ic('plus')} Task</button></div>
          ${due.length ? due.slice(0, 7).map((x) => taskRow(x)).join('') + (due.length > 7 ? `<a class="row more" href="#tasks">See all ${due.length}</a>` : '') : '<div class="empty">Nothing due today.</div>'}
        </div>
        <div class="card"><div class="card-h"><h2>Upcoming appointments</h2><div class="spacer"></div><button class="btn sm" data-newappt>${ic('plus')} Appointment</button></div>
          ${upcoming.length ? upcoming.map((a) => { const p = person(a.personId); const d = parseDate(a.start); return `<div class="row" data-appt="${a.id}">
            <div class="datebox"><span>${d.toLocaleDateString('en-US', { month: 'short' })}</span><b>${d.getDate()}</b></div>
            <div class="grow"><div class="t">${esc(a.title)}</div><div class="m">${fmtTime(a.start)}${p ? ' · ' + esc(fullName(p)) : ''}${a.location ? ' · ' + esc(a.location) : ''}</div></div></div>`; }).join('') : '<div class="empty">No upcoming appointments.</div>'}
        </div>
        <div class="card"><div class="card-h"><h2>Need follow-up</h2><span class="sub">Quiet for ${esc(S.settings.staleDays)}+ days</span><div class="spacer"></div>${staleP.length ? `<a class="btn sm" href="#people" data-list="stale">See all</a>` : ''}</div>
          ${staleP.length ? staleP.slice(0, 5).map((p) => personRow(p, `${esc(p.stage)} · last contact ${ago(p.lastContacted).toLowerCase()}`)).join('') : '<div class="empty">Everyone has heard from you recently.</div>'}
        </div>
        <div class="card"><div class="card-h"><h2>Birthdays and anniversaries</h2><span class="sub">Next 30 days</span></div>
          ${dates.length ? dates.slice(0, 6).map((x) => personRow(x.p, `${x.label} · ${relDay(x.d).toLowerCase()}`)).join('') : '<div class="empty">None coming up. Add birthdays and closing dates on a person\'s profile.</div>'}
        </div>
        <div class="card"><div class="card-h"><h2>Recent activity</h2></div>
          ${recent.length ? recent.map((e) => { const p = person(e.personId); return `<div class="row" ${p ? `data-open="${p.id}"` : ''}><span class="ev-ico ${esc(e.type)} sm">${ic(evIcon[e.type] || 'note')}</span><div class="grow"><div class="t reg">${p ? `<b>${esc(fullName(p))}</b>: ` : ''}${esc(((e.outcome ? e.outcome + '. ' : '') + (e.subject ? e.subject + '. ' : '') + (e.body || evLabel[e.type] || '')).slice(0, 110))}</div><div class="m">${ago(e.date)}</div></div></div>`; }).join('') : '<div class="empty">No activity yet.</div>'}
        </div>
      </div>`;
    const rm = $('#rmSample'); if (rm) rm.onclick = removeSampleFlow;
  }
  function removeSampleFlow() {
    ask('Remove all sample people, tasks, appointments and deals? Anything you added yourself stays.', { ok: 'Remove sample data', danger: true }).then((ok) => { if (ok) { CRM.removeSample(); toast('Sample data removed'); render(); } });
  }

  // ---------- People ----------
  const LS = { list: 'all', smart: null, f: {}, sort: 'created', dir: -1, selected: new Set(), order: [], label: 'Everyone' };
  function setList(id) { LS.list = id; LS.smart = null; LS.f = {}; LS.selected.clear(); }
  function renderPeople() {
    const s = S.settings; const f = LS.f;
    const smart = LS.smart && S.smartLists.find((x) => x.id === LS.smart);
    if (LS.smart && !smart) LS.smart = null;
    const base = LISTS.find((l) => l.id === LS.list) || LISTS[0];
    const rows = S.people.filter((p) => base.test(p) && matchesFilter(p, f));
    const val = (p) => ({ name: fullName(p).toLowerCase(), stage: s.stages.indexOf(p.stage), source: p.source || '', created: p.created, contacted: p.lastContacted || '' }[LS.sort]);
    rows.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * LS.dir);
    LS.order = rows.map((p) => p.id); LS.label = smart ? smart.name : base.name;
    const sel = LS.selected; [...sel].forEach((id) => { if (!LS.order.includes(id)) sel.delete(id); });
    const arrow = (k) => LS.sort === k ? `<span class="arrow">${LS.dir > 0 ? '▲' : '▼'}</span>` : '';
    const filtered = Object.values(f).some(Boolean);
    view().innerHTML = `
      <div class="view-head"><h1>People</h1><span class="sub">${rows.length} ${rows.length === 1 ? 'person' : 'people'}</span><div class="spacer"></div>
        <button class="btn hide-sm" data-import>${ic('up')} Import</button><button class="btn hide-sm" data-export>${ic('down')} Export</button><button class="btn primary" data-add>${ic('plus')} Add Person</button></div>
      <div class="chips scroll">
        ${LISTS.map((l) => `<button class="chip ${!LS.smart && LS.list === l.id ? 'on' : ''}" data-setlist="${l.id}">${esc(l.name)}<span class="n">${S.people.filter(l.test).length}</span></button>`).join('')}
        ${S.smartLists.map((l) => `<button class="chip ${LS.smart === l.id ? 'on' : ''}" data-smart="${esc(l.id)}">${ic('star', 'tiny')} ${esc(l.name)}<span class="n">${S.people.filter((p) => p.stage !== 'Trash' && matchesFilter(p, l.filter)).length}</span></button>`).join('')}
      </div>
      <div class="filters">
        <input type="search" placeholder="Filter this list" data-f="q" value="${esc(f.q || '')}" aria-label="Filter this list">
        <select data-f="stage" aria-label="Stage">${opts(s.stages, f.stage, 'All stages')}</select>
        <select data-f="source" aria-label="Source">${opts(s.sources, f.source, 'All sources')}</select>
        <select data-f="tag" aria-label="Tag">${opts(allTags(), f.tag, 'All tags')}</select>
        <select data-f="timeframe" aria-label="Timeframe" class="hide-sm">${opts(s.timeframes, f.timeframe, 'Any timeframe')}</select>
        <select data-f="noContactDays" aria-label="Last contact">${opts([7, 14, 30, 90].map((n) => ({ value: n, label: `No contact in ${n}+ days` })), f.noContactDays, 'Any last contact')}</select>
        ${filtered ? `<button class="btn sm ghost" data-clear>Clear</button>${smart ? '' : `<button class="btn sm" data-savesmart>${ic('star')} Save as Smart List</button>`}` : ''}
        ${smart ? `<button class="btn sm danger" data-delsmart>Delete this Smart List</button>` : ''}
      </div>
      ${sel.size ? `<div class="bulkbar"><b>${sel.size} selected</b>
        <select data-bulk="stage" aria-label="Set stage">${opts(s.stages, '', 'Set stage')}</select>
        <select data-bulk="plan" aria-label="Start action plan">${opts(S.plans.map((x) => ({ value: x.id, label: x.name })), '', 'Start action plan')}</select>
        <button class="btn sm" data-bulk-tag>Add tag</button><button class="btn sm" data-bulk-trash>Move to Trash</button><button class="btn sm" data-bulk-delete>Delete</button>
        <div class="spacer"></div><button class="btn sm" data-bulk-clear>Clear</button></div>` : ''}
      <div class="card table-wrap"><table class="people">
        <thead><tr><th class="nosort cb"><input type="checkbox" data-selall aria-label="Select all" ${rows.length && rows.every((r) => sel.has(r.id)) ? 'checked' : ''}></th>
          <th data-sort="name">Name${arrow('name')}</th><th data-sort="stage">Stage${arrow('stage')}</th><th class="nosort hide-sm">Phone</th><th class="nosort hide-md">Email</th>
          <th data-sort="source" class="hide-md">Source${arrow('source')}</th><th class="nosort hide-md">Tags</th><th data-sort="contacted">Last contact${arrow('contacted')}</th><th data-sort="created" class="hide-sm">Added${arrow('created')}</th><th class="nosort hide-sm"></th></tr></thead>
        <tbody>${rows.map((p) => `<tr class="${sel.has(p.id) ? 'sel' : ''}" data-open="${p.id}">
          <td class="cb"><input type="checkbox" data-sel="${p.id}" aria-label="Select ${esc(fullName(p))}" ${sel.has(p.id) ? 'checked' : ''}></td>
          <td class="name"><a href="#person-${p.id}">${esc(fullName(p))}</a>${isNewLead(p) ? ' <span class="badge red">New</span>' : ''}</td>
          <td>${stageBadge(p.stage)}</td>
          <td class="hide-sm nw">${p.phones[0] ? esc(fmtPhone(p.phones[0])) : '<span class="sub">—</span>'}</td>
          <td class="hide-md">${p.emails[0] ? esc(p.emails[0]) : '<span class="sub">—</span>'}</td>
          <td class="hide-md">${esc(p.source || '—')}</td>
          <td class="hide-md">${p.tags.slice(0, 2).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}${p.tags.length > 2 ? `<span class="sub">+${p.tags.length - 2}</span>` : ''}</td>
          <td class="nw">${ago(p.lastContacted)}</td><td class="hide-sm sub nw">${fmtDate(localDay(p.created))}</td>
          <td class="nw hide-sm">${contactBtns(p)}</td></tr>`).join('') || `<tr><td colspan="10" class="empty">${S.people.length ? 'No one matches this list.' : 'No people yet.'} <a href="#" data-add>Add a person</a></td></tr>`}</tbody>
      </table></div>`;
    const v = view();
    $$('[data-setlist]', v).forEach((b) => b.onclick = () => { setList(b.dataset.setlist); render(); });
    $$('[data-smart]', v).forEach((b) => b.onclick = () => { const sl = S.smartLists.find((x) => x.id === b.dataset.smart); if (!sl) return; setList('all'); LS.smart = sl.id; LS.f = Object.assign({}, sl.filter); render(); });
    $$('[data-f]', v).forEach((el) => {
      if (el.tagName === 'INPUT') el.addEventListener('input', () => { LS.f.q = el.value; clearTimeout(el._t); el._t = setTimeout(() => { if (route !== 'people') return; render(); const i = $('[data-f=q]', view()); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); });
      else el.addEventListener('change', () => { LS.f[el.dataset.f] = el.value; el.blur(); render(); });
    });
    const on = (q, fn) => { const el = $(q, v); if (el) el.onclick = fn; };
    on('[data-clear]', () => { LS.f = {}; LS.smart = null; render(); });
    on('[data-savesmart]', () => ask('Name this Smart List:', { input: true, placeholder: 'For example: Hot STR buyers', ok: 'Save' }).then((name) => {
      if (!name) return; const sl = { id: uid(), name, filter: Object.assign({}, LS.f) }; S.smartLists.push(sl); LS.smart = sl.id; save(); render();
    }));
    on('[data-delsmart]', () => ask('Delete this Smart List? The people in it are not affected.', { ok: 'Delete', danger: true }).then((ok) => { if (!ok) return; S.smartLists = S.smartLists.filter((x) => x.id !== LS.smart); setList('all'); save(); render(); }));
    $$('[data-sort]', v).forEach((th) => th.onclick = () => { const k = th.dataset.sort; if (LS.sort === k) LS.dir *= -1; else { LS.sort = k; LS.dir = k === 'name' || k === 'stage' ? 1 : -1; } render(); });
    $$('[data-sel]', v).forEach((c) => c.onchange = () => { if (c.checked) sel.add(c.dataset.sel); else sel.delete(c.dataset.sel); render(); });
    const sa = $('[data-selall]', v); if (sa) sa.onchange = () => { rows.forEach((r) => { if (sa.checked) sel.add(r.id); else sel.delete(r.id); }); render(); };
    $$('[data-add]', v).forEach((b) => b.onclick = (e) => { e.preventDefault(); addPerson(); });
    on('[data-export]', () => exportCSV(rows)); on('[data-import]', importCSV);
    if (sel.size) {
      $('[data-bulk=stage]', v).onchange = (e) => { const stg = e.target.value; if (!stg) return; e.target.blur(); sel.forEach((id) => { const p = person(id); if (p) setStage(p, stg); }); save(); toast(`Updated ${sel.size} ${sel.size === 1 ? 'person' : 'people'}`); render(); };
      $('[data-bulk=plan]', v).onchange = (e) => { const pid = e.target.value; if (!pid) return; e.target.blur(); sel.forEach((id) => applyPlan(id, pid)); save(); toast(`Action plan started for ${sel.size} ${sel.size === 1 ? 'person' : 'people'}`); render(); };
      on('[data-bulk-tag]', () => ask(`Add a tag to ${sel.size} ${sel.size === 1 ? 'person' : 'people'}:`, { input: true, ok: 'Add tag' }).then((tg) => { if (!tg) return; sel.forEach((id) => { const p = person(id); if (p && !p.tags.includes(tg)) p.tags.push(tg); }); save(); render(); }));
      on('[data-bulk-trash]', () => { sel.forEach((id) => { const p = person(id); if (p) setStage(p, 'Trash'); }); const n = sel.size; sel.clear(); save(); render(); toast(`Moved ${n} to Trash`); });
      on('[data-bulk-delete]', () => deletePeople([...sel]).then((ok) => { if (ok) { sel.clear(); render(); } }));
      on('[data-bulk-clear]', () => { sel.clear(); render(); });
    }
  }

  // ----- CSV -----
  const CSV_COLS = ['First Name', 'Last Name', 'Phone', 'Email', 'Stage', 'Source', 'Tags', 'Address', 'Timeframe', 'Price Min', 'Price Max', 'Property Type', 'Areas', 'Last Contacted', 'Created', 'Background'];
  function csvCell(v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }
  function exportCSV(rows) {
    const lines = [CSV_COLS.join(',')].concat(rows.map((p) => [p.firstName, p.lastName, p.phones.map(fmtPhone).join('; '), p.emails.join('; '), p.stage, p.source, p.tags.join('; '), p.address, p.timeframe, p.priceMin, p.priceMax, p.propertyType, p.areas, p.lastContacted || '', p.created, p.background].map(csvCell).join(',')));
    saveFile(`crm-people-${todayStr()}.csv`, lines.join('\n'), 'text/csv');
  }
  function parseCSV(text) {
    const rows = []; let row = []; let cell = ''; let q = false;
    text = text.replace(/^﻿/, '');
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
  function pickFile(accept, cb) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept; inp.style.display = 'none'; inp.id = 'filePick';
    inp.onchange = () => { const f = inp.files[0]; inp.remove(); if (f) f.text().then(cb, () => notice('That file could not be read.')); };
    const old = $('#filePick'); if (old) old.remove();
    document.body.appendChild(inp); inp.click();
  }
  function importCSV() {
    pickFile('.csv,text/csv', (text) => {
      const rows = parseCSV(text); if (rows.length < 2) { notice('No rows found in that file. It needs a header row and at least one person.'); return; }
      const head = rows[0].map((h) => h.trim().toLowerCase());
      const col = (...names) => head.findIndex((h) => names.includes(h));
      const ix = { first: col('first name', 'firstname', 'first'), last: col('last name', 'lastname', 'last'), name: col('name', 'full name'), phone: col('phone', 'phone number', 'mobile', 'cell', 'phones', 'phone 1'), email: col('email', 'email address', 'emails', 'email 1'), stage: col('stage', 'status'), source: col('source', 'lead source'), tags: col('tags', 'tag'), address: col('address', 'property address'), timeframe: col('timeframe'), notes: col('background', 'notes', 'note') };
      if (ix.first < 0 && ix.last < 0 && ix.name < 0 && ix.email < 0 && ix.phone < 0) { notice('This file needs a header row with columns like First Name, Last Name, Phone and Email.'); return; }
      let added = 0, dupes = 0;
      rows.slice(1).forEach((r) => {
        const g = (k) => (ix[k] >= 0 ? (r[ix[k]] || '').trim().replace(/^'(?=[=+\-@])/, '') : '');
        let first = g('first'), last = g('last');
        if (!first && !last && g('name')) { const parts = g('name').split(/\s+/); first = parts.shift(); last = parts.join(' '); }
        if (!first && !last && !g('email') && !g('phone')) return;
        const p = { id: uid(), firstName: first, lastName: last, phones: g('phone').split(/[;,/]/).map(digits).filter(Boolean), emails: g('email').split(/[;,]/).map((e) => e.trim().toLowerCase()).filter(Boolean), stage: S.settings.stages.find((x) => x.toLowerCase() === g('stage').toLowerCase()) || 'Lead', source: g('source'), tags: g('tags').split(/[;,]/).map((x) => x.trim()).filter(Boolean), address: g('address'), timeframe: g('timeframe') || 'Unknown', background: g('notes'), plans: [], created: new Date().toISOString(), lastContacted: null, priceMin: '', priceMax: '', propertyType: '', areas: '', birthday: '', closeAnniversary: '' };
        if (findDuplicate(p)) { dupes++; return; }
        S.people.push(p); added++;
      });
      if (added) S.settings.onboarded = true;
      save(); render(); notice(`Imported ${added} ${added === 1 ? 'person' : 'people'}.${dupes ? ` Skipped ${dupes} already in your CRM.` : ''}`);
    });
  }

  // ---------- Person ----------
  let tab = 'note';
  const draft = { pid: null, note: '', call: '', text: '', email: '', subject: '' };
  function renderPerson(id) {
    const p = person(id);
    if (!p) { view().innerHTML = `<div class="card empty">This person isn't in your CRM. <a href="#people">Back to People</a></div>`; return; }
    if (draft.pid !== id) Object.assign(draft, { pid: id, note: '', call: '', text: '', email: '', subject: '' });
    const s = S.settings; const t = todayStr();
    const evs = S.events.filter((e) => e.personId === id).sort((a, b) => b.date.localeCompare(a.date));
    const tasks = S.tasks.filter((x) => x.personId === id).sort((a, b) => a.due.localeCompare(b.due));
    const openTasks = tasks.filter((x) => !x.done); const doneTasks = tasks.filter((x) => x.done).reverse();
    const appts = S.appts.filter((a) => a.personId === id).sort((a, b) => b.start.localeCompare(a.start));
    const deals = S.deals.filter((d) => d.personId === id);
    const tpls = S.templates.filter((x) => x.type === tab);
    const idx = LS.order.indexOf(id);
    const ph = p.phones[0], em = p.emails[0];
    const tplSel = tpls.length ? `<select id="cTpl" class="wide-sel" aria-label="Insert a template">${opts(tpls.map((x) => ({ value: x.id, label: x.name })), '', 'Insert a template')}</select>` : '';
    const composer = {
      note: `<textarea id="cBody" placeholder="Add a note about ${esc(p.firstName || 'this person')}">${esc(draft.note)}</textarea>
        <div class="composer-f"><div class="spacer"></div><button class="btn primary" data-csubmit>Add Note</button></div>`,
      call: `<textarea id="cBody" placeholder="What did you talk about?">${esc(draft.call)}</textarea>
        <div class="composer-f"><select id="cOutcome" aria-label="Call outcome">${opts(['Talked', 'Left Voicemail', 'No Answer', 'Bad Number', 'Busy'], 'Talked')}</select>
        ${ph ? `<a class="btn" href="tel:${esc(digits(ph))}">${ic('phone')} ${esc(fmtPhone(ph))}</a>` : '<span class="sub">No phone number on file</span>'}<div class="spacer"></div><button class="btn primary" data-csubmit>Log Call</button></div>`,
      text: `${tplSel}<textarea id="cBody" placeholder="Write a text message">${esc(draft.text)}</textarea>
        <div class="composer-f">${ph ? `<span class="sub">To ${esc(fmtPhone(ph))}</span>` : '<span class="sub">No phone number on file</span>'}<div class="spacer"></div>
        ${ph ? `<button class="btn primary" data-csubmit data-send title="Copies the message, opens your texting app and logs it">${ic('copy')} Copy, Open Messages &amp; Log</button>` : ''}<button class="btn" data-csubmit>Log Only</button></div>`,
      email: `${tplSel}<input type="text" id="cSubject" placeholder="Subject" value="${esc(draft.subject)}" aria-label="Subject" autocomplete="off">
        <textarea id="cBody" class="tall" placeholder="Write an email">${esc(draft.email)}</textarea>
        <div class="composer-f">${em ? `<span class="sub">To ${esc(em)}</span>` : '<span class="sub">No email on file</span>'}<div class="spacer"></div>
        ${em ? (has.gmail ? `<button class="btn primary" data-gmail>${ic('mail')} Send with Gmail</button>` : `<button class="btn primary" data-csubmit data-send>Open in Email App &amp; Log</button>`) : ''}<button class="btn" data-csubmit>Log Only</button></div>`,
    }[tab];
    const field = (label, html) => `<div class="field"><label>${label}</label><div class="v">${html}</div></div>`;

    view().innerHTML = `
      <div class="crumbs"><a href="#people">${ic('left')} ${esc(idx >= 0 ? LS.label : 'People')}</a><div class="spacer"></div>
        ${idx >= 0 && LS.order.length > 1 ? `<span class="sub">${idx + 1} of ${LS.order.length}</span>
        <button class="btn sm" data-step="-1" ${idx === 0 ? 'disabled' : ''} aria-label="Previous person" title="Previous (K)">${ic('left')}</button>
        <button class="btn sm" data-step="1" ${idx === LS.order.length - 1 ? 'disabled' : ''} aria-label="Next person" title="Next (J)">Next ${ic('right')}</button>` : ''}</div>
      <div class="person-layout">
        <div class="left"><div class="card">
          <div class="person-head"><div class="avatar lg">${esc(initials(p))}</div><div class="grow"><h1>${esc(fullName(p))}</h1><div class="sub">Last contact ${ago(p.lastContacted).toLowerCase()} · added ${fmtDate(localDay(p.created))}</div></div></div>
          <div class="quick">
            ${ph ? `<a class="btn" href="tel:${esc(digits(ph))}" data-act="call" data-pid="${p.id}">${ic('phone')} Call</a><button class="btn" data-act="text" data-pid="${p.id}">${ic('msg')} Text</button>` : ''}
            ${em ? `<button class="btn" data-act="email" data-pid="${p.id}">${ic('mail')} Email</button>` : ''}
          </div>
          <div class="field"><label for="stageSel">Stage</label><select id="stageSel" data-stage>${opts(s.stages.includes(p.stage) ? s.stages : s.stages.concat([p.stage]), p.stage)}</select></div>
          ${field('Phone', p.phones.length ? p.phones.map((x) => `<a href="tel:${esc(digits(x))}">${esc(fmtPhone(x))}</a>`).join('<br>') : '—')}
          ${field('Email', p.emails.length ? p.emails.map((e) => esc(e)).join('<br>') : '—')}
          ${field('Source', esc(p.source || '—'))}
          ${field('Tags', p.tags.map((tg) => `<span class="tag">${esc(tg)}<button data-rmtag="${esc(tg)}" aria-label="Remove tag ${esc(tg)}">×</button></span>`).join('') + `<button class="btn sm ghost" data-addtag>${ic('plus')} Tag</button>`)}
          ${p.address ? field('Address', esc(p.address)) : ''}
          ${p.propertyType || p.priceMin || p.priceMax ? field('Looking for', `${esc(p.propertyType || '')}${p.priceMin || p.priceMax ? `${p.propertyType ? ' · ' : ''}${p.priceMin && p.priceMax ? money(p.priceMin) + ' to ' + money(p.priceMax) : p.priceMax ? 'Up to ' + money(p.priceMax) : money(p.priceMin) + ' and up'}` : ''}`) : ''}
          ${p.areas ? field('Areas', esc(p.areas)) : ''}
          ${p.timeframe && p.timeframe !== 'Unknown' ? field('Timeframe', esc(p.timeframe)) : ''}
          ${p.birthday ? field('Birthday', esc(p.birthday)) : ''}${p.closeAnniversary ? field('Closing anniversary', esc(p.closeAnniversary)) : ''}
          ${p.background ? field('Background', `<span class="pre">${esc(p.background)}</span>`) : ''}
          <div class="field actions"><button class="btn sm" data-edit>${ic('edit')} Edit details</button>${p.stage !== 'Trash' ? `<button class="btn sm ghost" data-trash>${ic('trash')} Move to Trash</button>` : ''}</div>
        </div></div>
        <div class="center">
          <div class="card composer">
            <div class="tabs" role="tablist">${['note', 'call', 'text', 'email'].map((k) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-tab="${k}">${ic(evIcon[k])} ${cap(k)}</button>`).join('')}</div>
            <div class="composer-b">${composer}</div>
          </div>
          <div class="card timeline"><div class="card-h"><h2>Timeline</h2><span class="sub">${evs.length} ${evs.length === 1 ? 'entry' : 'entries'}</span></div>
            ${evs.length ? evs.map((e) => `<div class="ev"><div class="ev-ico ${esc(e.type)}">${ic(evIcon[e.type] || 'note')}</div><div class="grow">
              <div class="h"><b>${esc(evLabel[e.type] || e.type)}</b>${e.outcome ? ` · ${esc(e.outcome)}` : ''}${e.via === 'gmail' ? ' · sent with Gmail' : ''} · ${fmtDateTime(e.date)}</div>
              ${e.subject ? `<div class="subj">${esc(e.subject)}</div>` : ''}<div class="body">${esc(e.body)}</div></div>
              <button class="icon-btn del" data-delev="${esc(e.id)}" aria-label="Delete entry" title="Delete">${ic('trash')}</button></div>`).join('') : '<div class="empty">Nothing here yet. Log a call or add a note above.</div>'}
          </div>
        </div>
        <div class="right">
          <div class="card"><div class="card-h"><h2>Tasks</h2><div class="spacer"></div><button class="btn sm" data-newtask data-pid="${p.id}">${ic('plus')} Task</button></div>
            ${openTasks.length ? openTasks.map((x) => `<div class="row"><button class="check" data-toggle="${x.id}" aria-label="Mark done"></button>
              <div class="grow" data-edittask="${x.id}"><div class="t">${ic(typeIcon[x.type] || 'tasks', 'tiny')} ${esc(x.title)}</div><div class="m"><span class="${x.due < t ? 'late' : ''}">${relDay(x.due)}</span></div></div>
              ${x.templateId && S.templates.some((tp) => tp.id === x.templateId) ? `<button class="btn sm" data-usetpl="${esc(x.templateId)}" title="Open this step's template in the composer">Write</button>` : ''}</div>`).join('') : '<div class="empty">No open tasks.</div>'}
            ${doneTasks.length ? `<details class="done-list"><summary>${doneTasks.length} completed</summary>${doneTasks.slice(0, 20).map((x) => taskRow(x, { noPerson: true })).join('')}</details>` : ''}
          </div>
          <div class="card"><div class="card-h"><h2>Action plans</h2></div>
            ${(p.plans || []).map((ap) => { const pl = S.plans.find((x) => x.id === ap.planId); return pl ? `<div class="row"><div class="grow"><div class="t">${esc(pl.name)}</div><div class="m">Started ${fmtDate(localDay(ap.applied))}</div></div><button class="btn sm danger" data-stopplan="${esc(pl.id)}">Stop</button></div>` : ''; }).join('')}
            <div class="card-b"><select data-applyplan class="wide-sel" aria-label="Start an action plan">${opts(S.plans.filter((pl) => !(p.plans || []).some((x) => x.planId === pl.id)).map((x) => ({ value: x.id, label: x.name })), '', 'Start an action plan')}</select></div>
          </div>
          <div class="card"><div class="card-h"><h2>Appointments</h2><div class="spacer"></div><button class="btn sm" data-newappt data-pid="${p.id}">${ic('plus')} Add</button></div>
            ${appts.length ? appts.map((a) => `<div class="row" data-appt="${a.id}"><div class="grow"><div class="t">${esc(a.title)}</div><div class="m">${fmtDate(a.start)} ${fmtTime(a.start)}${a.start.slice(0, 10) < t ? ' · past' : ''}</div></div></div>`).join('') : '<div class="empty">None scheduled.</div>'}
          </div>
          <div class="card"><div class="card-h"><h2>Deals</h2><div class="spacer"></div><button class="btn sm" data-newdeal data-pid="${p.id}">${ic('plus')} Add</button></div>
            ${deals.length ? deals.map((d) => `<div class="row" data-deal="${d.id}"><div class="grow"><div class="t">${esc(d.name)}</div><div class="m">${esc(d.stage)} · ${money(d.price)}</div></div></div>`).join('') : '<div class="empty">No deals.</div>'}
          </div>
        </div>
      </div>`;

    const v = view();
    $('[data-stage]', v).onchange = (e) => { setStage(p, e.target.value); e.target.blur(); save(); render(); };
    $('[data-edit]', v).onclick = () => editPerson(p);
    const tr = $('[data-trash]', v); if (tr) tr.onclick = () => { const prev = p.stage; setStage(p, 'Trash'); save(); go('people'); toast(`Moved <b>${esc(fullName(p))}</b> to Trash`, { label: 'Undo', run: () => { setStage(p, prev); save(); render(); } }); };
    $('[data-addtag]', v).onclick = () => ask('Add a tag:', { input: true, ok: 'Add' }).then((tg) => { if (tg && !p.tags.includes(tg)) { p.tags.push(tg); save(); render(); } });
    $$('[data-rmtag]', v).forEach((b) => b.onclick = () => { p.tags = p.tags.filter((x) => x !== b.dataset.rmtag); save(); render(); });
    $$('[data-tab]', v).forEach((b) => b.onclick = () => { tab = b.dataset.tab; render(); });
    $$('[data-step]', v).forEach((b) => b.onclick = () => stepPerson(Number(b.dataset.step)));
    $$('[data-delev]', v).forEach((b) => b.onclick = () => ask('Delete this timeline entry?', { ok: 'Delete', danger: true }).then((ok) => { if (ok) { S.events = S.events.filter((x) => x.id !== b.dataset.delev); save(); render(); } }));
    $$('[data-usetpl]', v).forEach((b) => b.onclick = () => { const tp = S.templates.find((x) => x.id === b.dataset.usetpl); if (!tp) return; tab = tp.type; draft[tp.type] = mergeTemplate(tp.body, p); if (tp.type === 'email') draft.subject = mergeTemplate(tp.subject, p); render(); const b2 = $('#cBody'); if (b2) b2.focus(); });
    $$('[data-stopplan]', v).forEach((b) => b.onclick = () => ask('Stop this action plan? Its open tasks will be removed.', { ok: 'Stop plan', danger: true }).then((ok) => { if (ok) { stopPlan(p.id, b.dataset.stopplan); save(); render(); } }));
    $('[data-applyplan]', v).onchange = (e) => { if (!e.target.value) return; e.target.blur(); const n = applyPlan(p.id, e.target.value); save(); render(); toast(`Plan started, ${n} tasks scheduled`); };

    const body = $('#cBody', v); const subj = $('#cSubject', v);
    body.addEventListener('input', () => { draft[tab] = body.value; });
    if (subj) subj.addEventListener('input', () => { draft.subject = subj.value; });
    const ts = $('#cTpl', v);
    if (ts) ts.onchange = () => { const tp = S.templates.find((x) => x.id === ts.value); if (!tp) return; body.value = draft[tab] = mergeTemplate(tp.body, p); if (subj && tp.subject) subj.value = draft.subject = mergeTemplate(tp.subject, p); ts.value = ''; body.focus(); };
    $$('[data-csubmit]', v).forEach((b) => b.onclick = () => {
      const kind = tab; const text = body.value.trim(); const sj = subj ? subj.value.trim() : '';
      const outcome = $('#cOutcome', v) ? $('#cOutcome', v).value : '';
      if (!text && kind !== 'call') { toast('Write something first'); body.focus(); return; }
      const send = b.hasAttribute('data-send');
      if (send && kind === 'email') openLink(`mailto:${encodeURIComponent(em)}?subject=${encodeURIComponent(sj)}&body=${encodeURIComponent(text)}`);
      if (send && kind === 'text') openLink(`sms:${digits(ph)}?&body=${encodeURIComponent(text)}`);
      logEvent(p.id, kind, text, Object.assign({}, outcome ? { outcome } : {}, sj ? { subject: sj } : {}));
      draft[kind] = ''; if (kind === 'email') draft.subject = '';
      body.blur(); save(); render(); toast(`${cap(kind)} logged`);
      if (send && kind === 'text') copyText(text).then((ok) => { if (ok) toast(`Message copied. Paste it into a text to <b>${esc(fmtPhone(ph))}</b>`); });
      if (kind === 'call' && outcome !== 'Talked') maybeFollowUp(p);
    });
    const gm = $('[data-gmail]', v);
    if (gm) gm.onclick = () => {
      const text = body.value.trim(); const sj = subj.value.trim();
      if (!sj) { toast('Add a subject'); subj.focus(); return; }
      if (!text) { toast('Write your email first'); body.focus(); return; }
      gm.disabled = true; gm.textContent = 'Sending';
      CRM.tool('Gmail', 'send_message', { to: [em], subject: sj, body: text, includeSignature: true }).then(() => {
        logEvent(p.id, 'email', text, { subject: sj, via: 'gmail' });
        if (draft.pid === p.id) { draft.email = ''; draft.subject = ''; }
        save(); if (document.activeElement) document.activeElement.blur(); if (route === 'person-' + p.id) render(); toast(`Email sent to <b>${esc(em)}</b>`);
      }, (e) => {
        gm.disabled = false; gm.innerHTML = `${ic('mail')} Send with Gmail`;
        notice(CRM.uncertain(e) ? 'Gmail didn\'t confirm whether the email went out. Check your Sent folder before sending again.' : 'The email was not sent. ' + CRM.toolError(e, 'Gmail'));
      });
    };
  }
  function stepPerson(n) { if (!route.startsWith('person-')) return; const i = LS.order.indexOf(route.slice(7)); const next = LS.order[i + n]; if (i >= 0 && next) go('person-' + next); }
  function maybeFollowUp(p) {
    if (S.tasks.some((x) => x.personId === p.id && !x.done && x.due >= todayStr())) return;
    ask(`Didn't reach ${p.firstName || fullName(p)}. Schedule a follow-up call for tomorrow?`, { ok: 'Schedule' }).then((ok) => {
      if (!ok) return;
      S.tasks.push({ id: uid(), personId: p.id, title: 'Follow-up call', type: 'Call', due: addDays(todayStr(), 1), done: false });
      save(); render(); toast('Follow-up call scheduled for tomorrow');
    });
  }

  // ---------- Tasks ----------
  let taskFilter = 'open';
  function renderTasks() {
    const t = todayStr(); const wk = addDays(t, 7);
    const open = S.tasks.filter((x) => !x.done).sort((a, b) => a.due.localeCompare(b.due));
    const groups = taskFilter === 'done'
      ? [['Completed', S.tasks.filter((x) => x.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')).slice(0, 200)]]
      : [['Overdue', open.filter((x) => x.due < t)], ['Today', open.filter((x) => x.due === t)], ['Next 7 days', open.filter((x) => x.due > t && x.due <= wk)], ['Later', open.filter((x) => x.due > wk)]];
    view().innerHTML = `
      <div class="view-head"><h1>Tasks</h1><div class="spacer"></div><button class="btn primary" data-newtask>${ic('plus')} New Task</button></div>
      <div class="chips"><button class="chip ${taskFilter === 'open' ? 'on' : ''}" data-tf="open">Open<span class="n">${open.length}</span></button><button class="chip ${taskFilter === 'done' ? 'on' : ''}" data-tf="done">Completed<span class="n">${S.tasks.length - open.length}</span></button></div>
      ${groups.map(([name, list]) => (list.length || name === 'Today' || name === 'Completed') ? `<div class="card"><div class="card-h"><h2 class="${name === 'Overdue' ? 'late' : ''}">${name}</h2><span class="sub">${list.length}</span></div>
        ${list.length ? list.map((x) => taskRow(x, { fullDate: true })).join('') : `<div class="empty">${name === 'Today' ? 'Nothing due today.' : 'Nothing here.'}</div>`}</div>` : '').join('')}`;
    $$('[data-tf]', view()).forEach((b) => b.onclick = () => { taskFilter = b.dataset.tf; render(); });
  }

  // ---------- Calendar ----------
  let calMonth = null;
  function renderCalendar() {
    const t = todayStr(); if (!calMonth) calMonth = t.slice(0, 7);
    const [y, m] = calMonth.split('-').map(Number);
    const first = new Date(y, m - 1, 1); const start = new Date(first); start.setDate(1 - first.getDay());
    const days = []; for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push(dateStr(d)); }
    if (days[35].slice(0, 7) !== calMonth) days.length = 35;
    const byDay = {};
    S.appts.forEach((a) => { const d = a.start.slice(0, 10); (byDay[d] = byDay[d] || []).push({ kind: 'appt', o: a, sort: a.start }); });
    S.tasks.forEach((x) => { if (!x.done) (byDay[x.due] = byDay[x.due] || []).push({ kind: 'task', o: x, sort: x.due + 'Z' }); });
    Object.values(byDay).forEach((l) => l.sort((a, b) => a.sort.localeCompare(b.sort)));
    const agendaDays = Object.keys(byDay).filter((d) => d.slice(0, 7) === calMonth && (calMonth !== t.slice(0, 7) || d >= t)).sort();
    view().innerHTML = `
      <div class="view-head"><h1>${first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h1>
        <div class="btn-group"><button class="btn sm" data-cal="-1" aria-label="Previous month">${ic('left')}</button><button class="btn sm" data-cal="0">Today</button><button class="btn sm" data-cal="1" aria-label="Next month">${ic('right')}</button></div>
        <div class="spacer"></div><button class="btn primary" data-newappt>${ic('plus')} Appointment</button></div>
      <div class="card cal-card"><div class="cal">
        ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="dow">${d}</div>`).join('')}
        ${days.map((d) => { const items = byDay[d] || []; return `<div class="day ${d.slice(0, 7) !== calMonth ? 'other' : ''} ${d === t ? 'today' : ''}" data-day="${d}">
          <span class="num">${Number(d.slice(8))}</span>
          ${items.slice(0, 3).map((it) => it.kind === 'appt' ? `<div class="item appt" data-appt="${it.o.id}"><span>${fmtTime(it.o.start)} ${esc(it.o.title)}</span></div>` : `<div class="item task" data-edittask="${it.o.id}"><span>${esc(it.o.title)}</span></div>`).join('')}
          ${items.length > 3 ? `<div class="morec">+${items.length - 3} more</div>` : ''}</div>`; }).join('')}
      </div></div>
      <div class="legend"><span><i class="k-appt"></i>Appointment</span><span><i class="k-task"></i>Task due</span><span class="sub">Pick a day to add an appointment.</span></div>
      <div class="card"><div class="card-h"><h2>${calMonth === t.slice(0, 7) ? 'Rest of this month' : 'This month'}</h2></div>
        ${agendaDays.length ? agendaDays.map((d) => `<div class="agenda-day">${parseDate(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}${d === t ? ' · Today' : ''}</div>` + byDay[d].map((it) => { const p = person(it.o.personId); return it.kind === 'appt'
          ? `<div class="row" data-appt="${it.o.id}"><span class="dot k-appt"></span><div class="grow"><div class="t">${esc(it.o.title)}</div><div class="m">${fmtTime(it.o.start)}${p ? ' · ' + esc(fullName(p)) : ''}${it.o.location ? ' · ' + esc(it.o.location) : ''}</div></div></div>`
          : `<div class="row" data-edittask="${it.o.id}"><span class="dot k-task"></span><div class="grow"><div class="t">${esc(it.o.title)}</div><div class="m">${esc(it.o.type || 'Task')}${p ? ' · ' + esc(fullName(p)) : ''}</div></div></div>`; }).join('')).join('') : '<div class="empty">Nothing scheduled.</div>'}
      </div>`;
    const v = view();
    $$('[data-cal]', v).forEach((b) => b.onclick = () => { const n = Number(b.dataset.cal); calMonth = n ? dateStr(new Date(y, m - 1 + n, 1)).slice(0, 7) : t.slice(0, 7); render(); });
    $$('[data-day]', v).forEach((c) => c.onclick = (e) => { if (e.target.closest('[data-appt],[data-edittask]')) return; editAppt(null, { start: `${c.dataset.day}T10:00` }); });
  }

  // ---------- Deals ----------
  let dealType = '';
  const STAGE_COLORS = ['#D9CBB0', '#C4A060', '#8E6D2C', '#2F6FB0', '#2F8F5B', '#7A5BA8', '#C2463B'];
  function renderDeals() {
    const s = S.settings;
    const deals = S.deals.filter((d) => !dealType || d.type === dealType);
    const openStages = s.dealStages.filter((x) => x !== 'Closed');
    const open = deals.filter((d) => d.stage !== 'Closed');
    const total = open.reduce((a, d) => a + gci(d), 0);
    view().innerHTML = `
      <div class="view-head"><h1>Deals</h1><div class="spacer"></div>
        <select class="sel" data-dtype aria-label="Deal type">${opts(s.dealTypes, dealType, 'All types')}</select><button class="btn primary" data-newdeal>${ic('plus')} New Deal</button></div>
      <div class="card card-b pipe">
        <div class="pipe-top"><b>${money(total)} commission in the pipeline</b><span class="sub">${open.length} open ${open.length === 1 ? 'deal' : 'deals'} · ${money(open.reduce((a, d) => a + (Number(d.price) || 0), 0))} volume</span></div>
        <div class="pipeline-bar">${openStages.map((stg, i) => `<div style="width:${total ? deals.filter((d) => d.stage === stg).reduce((a, d) => a + gci(d), 0) / total * 100 : 0}%;background:${STAGE_COLORS[i % 7]}"></div>`).join('')}</div>
        <div class="legend">${openStages.map((stg, i) => `<span><i style="background:${STAGE_COLORS[i % 7]}"></i>${esc(stg)}</span>`).join('')}</div>
      </div>
      <div class="kanban scroll">${s.dealStages.map((stg) => { const list = deals.filter((d) => d.stage === stg).sort((a, b) => (a.closeDate || '9').localeCompare(b.closeDate || '9')); return `<div class="col" data-col="${esc(stg)}">
        <div class="col-h"><div class="t"><span>${esc(stg)}</span><span class="sub">${list.length}</span></div><div class="m">${money(list.reduce((a, d) => a + (Number(d.price) || 0), 0))} · ${money(list.reduce((a, d) => a + gci(d), 0))} commission</div></div>
        <div class="col-b">${list.map((d) => { const p = person(d.personId); return `<div class="dcard" draggable="true" data-deal="${d.id}" tabindex="0">
          <div class="t">${esc(d.name)}</div><div class="m"><span>${esc(d.type || '')}</span><span>${money(d.price)}</span></div>
          <div class="m"><span>${p ? esc(fullName(p)) : ''}</span><span>${d.closeDate ? (stg === 'Closed' ? 'Closed ' : 'Closes ') + fmtDate(d.closeDate) : ''}</span></div></div>`; }).join('') || '<div class="col-empty">Drop a deal here</div>'}</div></div>`; }).join('')}
      </div><p class="sub hint-line">Drag a card to another column to move it, or open it to change the stage.</p>`;
    const v = view();
    $('[data-dtype]', v).onchange = (e) => { dealType = e.target.value; e.target.blur(); render(); };
    let dragId = null;
    $$('.dcard', v).forEach((c) => {
      c.addEventListener('dragstart', (e) => { dragId = c.dataset.deal; c.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
      c.addEventListener('dragend', () => c.classList.remove('dragging'));
      c.addEventListener('keydown', (e) => { if (e.key === 'Enter') editDeal(S.deals.find((x) => x.id === c.dataset.deal)); });
    });
    $$('.col', v).forEach((col) => {
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); });
      col.addEventListener('drop', (e) => { e.preventDefault(); col.classList.remove('over'); moveDeal(S.deals.find((x) => x.id === (dragId || e.dataTransfer.getData('text/plain'))), col.dataset.col); });
    });
  }

  // ---------- Lead Inbox (Gmail) ----------
  const IB = { threads: null, loading: false, error: '', at: null };
  const normEmail = (e) => { const [l, d] = String(e || '').toLowerCase().split('@'); return d ? l.replace(/\./g, '') + '@' + d : ''; };
  function checkGmail() {
    IB.loading = true; IB.error = ''; render();
    CRM.tool('Gmail', 'search_threads', { query: S.settings.leadQuery || CRM.DEFAULT_SETTINGS.leadQuery, pageSize: 30, view: 'THREAD_VIEW_MINIMAL' }).then((r) => {
      IB.threads = (r && Array.isArray(r.threads) ? r.threads : []).filter((t) => t && t.id && Array.isArray(t.messages) && t.messages.length);
      IB.loading = false; IB.at = new Date(); if (route === 'inbox') softRender();
    }, (e) => { IB.loading = false; IB.error = CRM.toolError(e, 'Gmail'); if (route === 'inbox') softRender(); });
  }
  function markHandled(id) { const h = (S.settings.handledThreads || []).filter((x) => x !== id); h.push(id); S.settings.handledThreads = h.slice(-400); }
  function addFromThread(th, btn) {
    if (!th) return;
    btn.disabled = true; btn.textContent = 'Opening';
    CRM.tool('Gmail', 'get_thread', { threadId: th.id, messageFormat: 'PLAIN_TEXT' }).then((r) => {
      btn.disabled = false; btn.textContent = 'Add as lead';
      const msgs = (r && Array.isArray(r.messages) ? r.messages : []); const own = (S.settings.agentEmail || '').toLowerCase();
      const m = msgs.find((x) => x.sender && String(x.sender).toLowerCase() !== own) || msgs[0];
      if (!m) { notice('That email could not be opened.'); return; }
      const sender = String(m.sender || '').toLowerCase();
      const dn = ((m.addressDisplayNames || []).find((a) => String(a.emailAddress).toLowerCase() === sender) || {}).displayName || '';
      const portal = (PORTALS.find(([re]) => re.test(sender)) || [])[1] || (/no-?reply|donotreply|notification|leads?@/.test(sender) ? 'Other' : '');
      const bodyText = String(m.plaintextBody || m.snippet || '');
      const lead = parseLead(bodyText, portal ? { portal } : { senderEmail: sender, senderName: dn });
      const site = /marketing package|land value|cabin worth|off-market|run my numbers|upcoming inventory/i.test(m.subject || '');
      addPerson({ firstName: lead.firstName, lastName: lead.lastName, emails: lead.emails, phones: lead.phones, tags: [], stage: 'Lead', source: portal || (site ? 'Website' : 'Email') }, (p) => {
        logEvent(p.id, 'system', `Lead email received ${fmtDateTime(m.date)}\n${bodyText.trim().slice(0, 1500)}`, { subject: String(m.subject || '') });
        if (m.date && !isNaN(new Date(m.date))) p.created = new Date(m.date).toISOString();
        markHandled(th.id);
      });
    }, (e) => { btn.disabled = false; btn.textContent = 'Add as lead'; notice(CRM.toolError(e, 'Gmail')); });
  }
  function renderInbox() {
    if (!has.gmail) { view().innerHTML = `<div class="view-head"><h1>Lead Inbox</h1></div><div class="card empty big">${ic('inbox')}<p>The Lead Inbox reads new inquiries from your Gmail.<br>It works when you open this CRM inside Claude with Gmail connected.</p></div>`; return; }
    const handled = new Set(S.settings.handledThreads || []);
    const known = new Set(); S.people.forEach((p) => p.emails.forEach((e) => known.add(normEmail(e))));
    const list = (IB.threads || []).filter((t) => !handled.has(t.id));
    view().innerHTML = `
      <div class="view-head"><div><h1>Lead Inbox</h1><div class="sub">New inquiries from your Gmail. Add the real leads and dismiss the rest.</div></div><div class="spacer"></div>
        <button class="btn primary" id="ibCheck" ${IB.loading ? 'disabled' : ''}>${ic('refresh')} ${IB.loading ? 'Checking' : IB.threads ? 'Check again' : 'Check Gmail'}</button></div>
      ${IB.error ? `<div class="notice warn">${esc(IB.error)}</div>` : ''}
      <div class="card">
        ${IB.loading ? '<div class="empty"><div class="spinner"></div>Reading your inbox</div>'
        : !IB.threads ? `<div class="empty big">${ic('inbox')}<p>Check Gmail to see recent emails that may be leads.<br>Nothing is added to your CRM until you choose it.</p></div>`
        : list.length ? list.map((th) => { const m = th.messages[0]; const dn = ((m.addressDisplayNames || []).find((a) => a.emailAddress === m.sender) || {}).displayName || m.sender || 'Unknown sender'; const isKnown = known.has(normEmail(m.sender));
          return `<div class="row mailrow"><div class="avatar">${esc((String(dn)[0] || '?').toUpperCase())}</div><div class="grow"><div class="t">${esc(dn)} ${isKnown ? '<span class="badge green">In your CRM</span>' : ''}<span class="m when">${m.date ? ago(m.date) : ''}</span></div>
            <div class="subj">${esc(m.subject || '(No subject)')}</div><div class="m clip">${esc(m.snippet || '')}</div></div>
            <div class="mail-acts">${isKnown ? '' : `<button class="btn sm primary" data-ibadd="${esc(th.id)}">Add as lead</button>`}<button class="btn sm" data-ibskip="${esc(th.id)}">Dismiss</button></div></div>`; }).join('')
        : '<div class="empty">Nothing new. Every recent email has been added or dismissed.</div>'}
      </div>
      ${IB.at ? `<p class="sub hint-line">Checked at ${IB.at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}. Showing Gmail search <code>${esc(S.settings.leadQuery)}</code>. Change it in <a href="#setup">Settings</a>.</p>` : ''}`;
    const v = view();
    $('#ibCheck', v).onclick = checkGmail;
    $$('[data-ibadd]', v).forEach((b) => b.onclick = () => addFromThread(IB.threads.find((t) => t.id === b.dataset.ibadd), b));
    $$('[data-ibskip]', v).forEach((b) => b.onclick = () => { markHandled(b.dataset.ibskip); save(); render(); });
  }

  // ---------- Reports ----------
  let repDays = 30;
  function renderReports() {
    const t = todayStr(); const from = addDays(t, -repDays); const s = S.settings;
    const evs = S.events.filter((e) => localDay(e.date) > from);
    const count = (fn) => evs.filter(fn).length;
    const newP = S.people.filter((p) => localDay(p.created) > from && p.stage !== 'Trash');
    const firstTouch = {}; S.events.forEach((e) => { if (['call', 'text', 'email'].includes(e.type) && (!firstTouch[e.personId] || e.date < firstTouch[e.personId])) firstTouch[e.personId] = e.date; });
    const waits = newP.map((p) => firstTouch[p.id] ? (new Date(firstTouch[p.id]) - new Date(p.created)) / 3600000 : null).filter((x) => x != null && x >= 0).sort((a, b) => a - b);
    const med = waits.length ? waits[Math.floor(waits.length / 2)] : null;
    const medTxt = med == null ? '—' : med < 1 ? Math.max(1, Math.round(med * 60)) + ' min' : med < 48 ? Math.round(med) + ' hr' : Math.round(med / 24) + ' days';
    const tiles = [['New leads', newP.length], ['Calls made', count((e) => e.type === 'call')], ['Conversations', count((e) => e.type === 'call' && e.outcome === 'Talked')], ['Texts', count((e) => e.type === 'text')], ['Emails', count((e) => e.type === 'email')], ['Notes', count((e) => e.type === 'note')], ['Appointments set', count((e) => e.type === 'appt')], ['Typical first response', medTxt]];
    const srcOf = (p) => p.source || 'No source';
    const src = [...new Set(S.people.map(srcOf))].map((name) => {
      const ppl = newP.filter((p) => srcOf(p) === name); const ids = new Set(S.people.filter((p) => srcOf(p) === name).map((p) => p.id));
      return { name, leads: ppl.length, contacted: ppl.filter((p) => p.lastContacted).length, clients: ppl.filter((p) => ['Active Client', 'Under Contract', 'Closed', 'Past Client'].includes(p.stage)).length, closed: S.deals.filter((d) => d.stage === 'Closed' && ids.has(d.personId) && (d.closeDate || '') > from).reduce((a, d) => a + gci(d), 0) };
    }).filter((x) => x.leads || x.closed).sort((a, b) => b.leads - a.leads);
    const maxLeads = Math.max(1, ...src.map((x) => x.leads));
    const stages = s.stages.filter((x) => x !== 'Trash').map((name) => ({ name, n: S.people.filter((p) => p.stage === name).length }));
    const maxStage = Math.max(1, ...stages.map((x) => x.n));
    const months = []; const now = new Date();
    for (let i = 11; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); const key = dateStr(d).slice(0, 7); const ds = S.deals.filter((x) => x.stage === 'Closed' && (x.closeDate || '').startsWith(key)); months.push({ label: d.toLocaleDateString('en-US', { month: 'short' }), n: ds.length, gci: ds.reduce((a, x) => a + gci(x), 0) }); }
    const maxM = Math.max(1, ...months.map((x) => x.gci));
    const short = (n) => n >= 1000 ? '$' + (Math.round(n / 100) / 10) + 'k' : money(n);
    const range = repDays === 365 ? '12 months' : repDays + ' days';
    view().innerHTML = `
      <div class="view-head"><h1>Reports</h1><div class="spacer"></div>
        <div class="chips tight">${[7, 30, 90, 365].map((n) => `<button class="chip ${repDays === n ? 'on' : ''}" data-rep="${n}">${n === 365 ? '12 months' : n + ' days'}</button>`).join('')}</div></div>
      <div class="grid g-4 tiles">${tiles.map(([l, n]) => `<div class="card stat"><div class="n">${esc(n)}</div><div class="l">${l}</div></div>`).join('')}</div>
      <div class="grid g-2">
        <div class="card"><div class="card-h"><h2>Where leads came from</h2><span class="sub">Last ${range}</span></div>
          ${src.length ? `<div class="table-wrap"><table class="rep"><thead><tr><th class="nosort">Source</th><th class="nosort num">Leads</th><th class="nosort num">Contacted</th><th class="nosort num">Clients</th><th class="nosort num">Closed</th></tr></thead><tbody>
          ${src.map((x) => `<tr><td><div class="barcell"><span>${esc(x.name)}</span><i style="width:${x.leads / maxLeads * 100}%"></i></div></td><td class="num">${x.leads}</td><td class="num">${x.leads ? Math.round(x.contacted / x.leads * 100) + '%' : '—'}</td><td class="num">${x.clients}</td><td class="num">${x.closed ? money(x.closed) : '—'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No new leads in this period.</div>'}
        </div>
        <div class="card"><div class="card-h"><h2>People by stage</h2><span class="sub">Right now</span></div><div class="card-b bars">
          ${stages.map((x) => `<div class="bar"><span class="bl">${esc(x.name)}</span><span class="bt"><i style="width:${x.n / maxStage * 100}%"></i></span><span class="bn">${x.n}</span></div>`).join('')}</div>
        </div>
        <div class="card span-2"><div class="card-h"><h2>Closed commission by month</h2><span class="sub">${money(months.reduce((a, x) => a + x.gci, 0))} over the last 12 months</span></div><div class="card-b">
          <div class="months">${months.map((x) => `<div class="mo" title="${x.label}: ${money(x.gci)}, ${x.n} closed"><span class="mv">${x.gci ? short(x.gci) : ''}</span><span class="mb"><i style="height:${x.gci / maxM * 100}%"></i></span><span class="ml">${x.label}</span></div>`).join('')}</div></div>
        </div>
      </div>`;
    $$('[data-rep]', view()).forEach((b) => b.onclick = () => { repDays = Number(b.dataset.rep); render(); });
  }

  // ---------- Action Plans ----------
  function renderPlans() {
    view().innerHTML = `
      <div class="view-head"><div><h1>Action Plans</h1><div class="sub">Follow-up sequences. Starting a plan on a person schedules every step as a task.</div></div><div class="spacer"></div><button class="btn primary" data-newplan>${ic('plus')} New Plan</button></div>
      <div class="grid g-2">${S.plans.map((pl) => { const active = S.people.filter((p) => (p.plans || []).some((x) => x.planId === pl.id)).length; return `<div class="card">
        <div class="card-h"><h2>${esc(pl.name)}</h2>${S.settings.newLeadPlanId === pl.id ? '<span class="badge gold">Suggested for new people</span>' : ''}<div class="spacer"></div><span class="sub">${active} active</span><button class="btn sm" data-editplan="${esc(pl.id)}">Edit</button></div>
        ${(pl.steps || []).map((st) => `<div class="row"><span class="daytag">Day ${esc(st.day)}</span><div class="grow"><div class="t">${ic(typeIcon[st.type] || 'tasks', 'tiny')} ${esc(st.title)}</div>${st.templateId ? `<div class="m">Template: ${esc((S.templates.find((x) => x.id === st.templateId) || {}).name || 'deleted')}</div>` : ''}</div></div>`).join('') || '<div class="empty">No steps yet.</div>'}
      </div>`; }).join('') || '<div class="card empty span-2">No action plans yet. Create one to put your follow-up on rails.</div>'}</div>`;
    $('[data-newplan]', view()).onclick = () => editPlan();
    $$('[data-editplan]', view()).forEach((b) => b.onclick = () => editPlan(S.plans.find((x) => x.id === b.dataset.editplan)));
  }
  function editPlan(pl) {
    const isNew = !pl; pl = pl || { id: uid(), name: '', steps: [{ day: 0, type: 'Call', title: '', templateId: '' }] };
    const stepRow = (st) => `<div class="step"><input type="number" min="0" name="day" value="${esc(st.day)}" aria-label="Day"><select name="type" aria-label="Type">${opts(S.settings.taskTypes, st.type)}</select><input name="stitle" value="${esc(st.title)}" placeholder="What to do" aria-label="Step" autocomplete="off"><select name="templateId" aria-label="Template">${opts(S.templates.map((x) => ({ value: x.id, label: x.name })), st.templateId, 'No template')}</select><button type="button" class="icon-btn" data-rmstep aria-label="Remove step">${ic('x')}</button></div>`;
    modal({
      title: isNew ? 'New Action Plan' : 'Edit Action Plan', wide: true,
      body: `<div class="f"><label>Plan name</label><input name="name" value="${esc(pl.name)}" autocomplete="off"></div>
        <label class="checkline"><input type="checkbox" name="isDefault" ${S.settings.newLeadPlanId === pl.id ? 'checked' : ''}> Suggest this plan when I add a new person</label>
        <div class="step head"><span>Day</span><span>Type</span><span>Step</span><span>Template</span><span></span></div>
        <div id="steps">${(pl.steps || []).map(stepRow).join('')}</div><button type="button" class="btn sm" id="addStep">${ic('plus')} Add step</button>
        <div class="hint">Day 0 is the day the plan starts. Editing a plan doesn't change tasks already scheduled.</div>`,
      danger: isNew ? null : { label: 'Delete plan', onClick: () => { ask('Delete this plan? Tasks already scheduled stay.', { ok: 'Delete', danger: true }).then((ok) => { if (ok) { S.plans = S.plans.filter((x) => x.id !== pl.id); if (S.settings.newLeadPlanId === pl.id) S.settings.newLeadPlanId = ''; save(); render(); } }); } },
      onOpen(form) {
        const wire = () => $$('[data-rmstep]', form).forEach((b) => b.onclick = () => b.closest('.step').remove());
        $('#addStep', form).onclick = () => { const last = $$('#steps .step [name=day]', form).pop(); $('#steps', form).insertAdjacentHTML('beforeend', stepRow({ day: last ? Number(last.value) + 1 : 0, type: 'Call', title: '', templateId: '' })); wire(); };
        wire();
      },
      onSubmit(d, form) {
        if (!d.name.trim()) { toast('Give the plan a name'); return false; }
        pl.name = d.name.trim();
        pl.steps = $$('#steps .step', form).map((r) => ({ day: Math.max(0, Number($('[name=day]', r).value) || 0), type: $('[name=type]', r).value, title: $('[name=stitle]', r).value.trim() || $('[name=type]', r).value, templateId: $('[name=templateId]', r).value })).sort((a, b) => a.day - b.day);
        if (isNew) S.plans.push(pl);
        if (d.isDefault) S.settings.newLeadPlanId = pl.id; else if (S.settings.newLeadPlanId === pl.id) S.settings.newLeadPlanId = '';
        save(); render();
      },
    });
  }

  // ---------- Templates ----------
  function renderTemplates() {
    view().innerHTML = `
      <div class="view-head"><div><h1>Templates</h1><div class="sub">Saved texts and emails. Pick one in a person's Text or Email tab and it fills in their name.</div></div><div class="spacer"></div><button class="btn primary" data-newtpl>${ic('plus')} New Template</button></div>
      <div class="grid g-2">${S.templates.map((tp) => `<div class="card"><div class="card-h">${ic(tp.type === 'email' ? 'mail' : 'msg')}<h2>${esc(tp.name)}</h2><div class="spacer"></div><button class="btn sm" data-edittpl="${esc(tp.id)}">Edit</button></div>
        <div class="card-b">${tp.subject ? `<div class="subj">${esc(tp.subject)}</div>` : ''}<div class="pre muted">${esc(tp.body)}</div></div></div>`).join('') || '<div class="card empty span-2">No templates yet.</div>'}</div>`;
    $('[data-newtpl]', view()).onclick = () => editTemplate();
    $$('[data-edittpl]', view()).forEach((b) => b.onclick = () => editTemplate(S.templates.find((x) => x.id === b.dataset.edittpl)));
  }
  function editTemplate(tp) {
    const isNew = !tp; tp = tp || { id: uid(), type: 'text', name: '', subject: '', body: '' };
    modal({
      title: isNew ? 'New Template' : 'Edit Template', wide: true,
      body: `<div class="form-grid"><div class="f"><label>Name</label><input name="name" value="${esc(tp.name)}" autocomplete="off"></div>
        <div class="f"><label>Type</label><select name="type">${opts([{ value: 'text', label: 'Text message' }, { value: 'email', label: 'Email' }], tp.type)}</select></div>
        <div class="f full"><label>Subject (emails only)</label><input name="subject" value="${esc(tp.subject)}" autocomplete="off"></div>
        <div class="f full"><label>Message</label><textarea name="body" class="tall">${esc(tp.body)}</textarea>
        <div class="hint">These fill in automatically: {first_name} {last_name} {full_name} {address} {agent_name} {agent_phone} {agent_email}</div></div></div>`,
      danger: isNew ? null : { label: 'Delete', onClick: () => { S.templates = S.templates.filter((x) => x.id !== tp.id); save(); render(); } },
      onSubmit(d) { if (!d.name.trim()) { toast('Give the template a name'); return false; } Object.assign(tp, { name: d.name.trim(), type: d.type, subject: d.subject, body: d.body }); if (isNew) S.templates.push(tp); save(); render(); },
    });
  }

  // ---------- Settings ----------
  const SHORTCUTS = [['/', 'Search or jump anywhere'], ['N', 'Add a person'], ['T', 'New task'], ['G then H', 'Home'], ['G then P', 'People'], ['G then T', 'Tasks'], ['G then C', 'Calendar'], ['G then D', 'Deals'], ['G then R', 'Reports'], ['J / K', 'Next / previous person in a list'], ['Esc', 'Close a window']];
  function renderSetup() {
    const s = S.settings; const sampleN = CRM.sampleCount();
    const where = ST.mode === 'local' ? 'Your data is stored in this browser on this device only. It does not sync to your other devices, and clearing your browser data erases it. Download a backup regularly.'
      : ST.mode === 'device' ? 'Cloud saving is not available in this view, so changes are being kept on this device. They upload the next time the cloud connects.'
      : 'Your data is saved to your private Claude storage and syncs to any device where you open this CRM. A copy is also kept on this device so it opens fast.';
    view().innerHTML = `
      <div class="view-head"><h1>Settings</h1></div>
      <form class="card" id="setForm"><div class="card-h"><h2>Your profile</h2><span class="sub">Fills in your templates</span></div><div class="card-b form-grid">
        <div class="f"><label>Your name</label><input name="agentName" value="${esc(s.agentName)}"></div>
        <div class="f"><label>Brokerage</label><input name="brokerage" value="${esc(s.brokerage)}"></div>
        <div class="f"><label>Phone</label><input name="agentPhone" value="${esc(s.agentPhone)}" inputmode="tel"></div>
        <div class="f"><label>Email</label><input name="agentEmail" value="${esc(s.agentEmail)}" inputmode="email"></div>
        <div class="f"><label>Flag people for follow-up after this many quiet days</label><input type="number" min="1" name="staleDays" value="${esc(s.staleDays)}"></div>
        ${has.gmail ? `<div class="f"><label>Lead Inbox: which Gmail messages to show</label><input name="leadQuery" value="${esc(s.leadQuery)}" autocomplete="off"><div class="hint">Uses Gmail search words. The default is <code>in:inbox newer_than:14d -from:me</code></div></div>` : ''}
      </div>
      <div class="card-h sep"><h2>Your lists</h2><span class="sub">One per line</span></div><div class="card-b form-grid">
        <div class="f"><label>Stages</label><textarea name="stages" class="list">${esc(s.stages.join('\n'))}</textarea><div class="hint">Lead, Attempted Contact, Hot Prospect, Under Contract, Past Client and Trash drive automatic steps, so keep those names.</div></div>
        <div class="f"><label>Lead sources</label><textarea name="sources" class="list">${esc(s.sources.join('\n'))}</textarea></div>
        <div class="f"><label>Deal stages</label><textarea name="dealStages" class="list sm">${esc(s.dealStages.join('\n'))}</textarea><div class="hint">Keep a stage named Closed so commission reports work.</div></div>
        <div class="f"><label>Deal types</label><textarea name="dealTypes" class="list sm">${esc(s.dealTypes.join('\n'))}</textarea></div>
      </div><div class="modal-f"><button class="btn primary" type="submit">Save settings</button></div></form>
      <div class="card"><div class="card-h"><h2>Your data</h2><span class="sub">${S.people.length} people · ${S.tasks.length} tasks · ${S.deals.length} deals · ${S.events.length} timeline entries</span></div><div class="card-b">
        <p class="where">${ic(ST.mode === 'cloud' ? 'cloud' : 'key')}<span>${esc(where)}</span></p>
        <div class="btn-row"><button class="btn primary" data-backup>${ic('down')} Download backup</button><button class="btn" data-restore>${ic('up')} Restore a backup</button>
          <button class="btn" data-import>${ic('up')} Import people (CSV)</button><button class="btn" data-export>${ic('down')} Export people (CSV)</button></div>
        <div class="btn-row">${sampleN ? `<button class="btn" data-rmsample>Remove sample data (${sampleN} people)</button>` : `<button class="btn" data-sample>Add sample data</button>`}<button class="btn danger" data-clearall>Erase everything</button></div>
      </div></div>
      <div class="card hide-sm"><div class="card-h"><h2>Keyboard shortcuts</h2></div><div class="card-b keys">${SHORTCUTS.map(([k, d]) => `<div><kbd>${k}</kbd><span>${d}</span></div>`).join('')}</div></div>`;
    const v = view();
    $('#setForm', v).onsubmit = (e) => {
      e.preventDefault(); const d = Object.fromEntries(new FormData(e.target).entries());
      const lines = (x) => [...new Set(x.split('\n').map((l) => l.trim()).filter(Boolean))];
      Object.assign(s, { agentName: d.agentName.trim(), brokerage: d.brokerage.trim(), agentPhone: d.agentPhone.trim(), agentEmail: d.agentEmail.trim(), staleDays: Math.max(1, Number(d.staleDays) || 14) });
      if (d.leadQuery !== undefined) s.leadQuery = d.leadQuery.trim() || CRM.DEFAULT_SETTINGS.leadQuery;
      ['stages', 'sources', 'dealStages', 'dealTypes'].forEach((k) => { const l = lines(d[k]); if (l.length) s[k] = l; });
      if (document.activeElement) document.activeElement.blur();
      save(); toast('Settings saved'); render();
    };
    const on = (q, fn) => { const el = $(q, v); if (el) el.onclick = fn; };
    on('[data-backup]', () => saveFile(`mendoza-crm-backup-${todayStr()}.json`, JSON.stringify(S, null, 1), 'application/json'));
    on('[data-restore]', () => pickFile('.json,application/json', (txt) => {
      let d; try { d = JSON.parse(txt); if (!d || !Array.isArray(d.people)) throw new Error('x'); } catch (err) { notice('That file is not a CRM backup.'); return; }
      ask(`Replace everything in your CRM with this backup (${d.people.length} people)?`, { ok: 'Restore', danger: true }).then((ok) => { if (!ok) return; CRM.replaceAll(d); toast('Backup restored'); render(); });
    }));
    on('[data-import]', importCSV); on('[data-export]', () => exportCSV(S.people));
    on('[data-rmsample]', removeSampleFlow);
    on('[data-sample]', () => { CRM.start(true); toast('Sample data added'); render(); });
    on('[data-clearall]', () => ask('Erase ALL people, tasks, appointments, deals and history? Your settings, templates and action plans are kept. This cannot be undone, so download a backup first if you are unsure.', { ok: 'Erase everything', danger: true }).then((ok) => {
      if (!ok) return; ['people', 'events', 'tasks', 'appts', 'deals', 'smartLists'].forEach((k) => { S[k] = []; }); save(); toast('Everything erased'); render();
    }));
  }

  // ---------- search / jump box ----------
  function setupSearch() {
    const inp = $('#globalSearch'); const box = $('#searchResults'); let idx = 0; let items = [];
    const close = () => { inp.value = ''; box.classList.add('hidden'); };
    const run = (it) => { close(); inp.blur(); it.run(); };
    const draw = () => {
      const q = inp.value.trim();
      if (!q) { box.classList.add('hidden'); return; }
      const ql = q.toLowerCase();
      items = S.people.filter((p) => matchesFilter(p, { q })).slice(0, 7).map((p) => ({ html: `<span class="avatar xs">${esc(initials(p))}</span><span class="grow"><b>${esc(fullName(p))}</b> <span class="sub">${esc(p.phones[0] ? fmtPhone(p.phones[0]) : p.emails[0] || '')}</span></span>${stageBadge(p.stage)}`, run: () => go('person-' + p.id) }));
      PAGES.filter(([id, name]) => name.toLowerCase().includes(ql) && (id !== 'inbox' || has.gmail)).forEach(([id, name, icon]) => items.push({ html: `${ic(icon)}<span class="grow">Go to ${esc(name)}</span>`, run: () => go(id) }));
      const isPhone = digits(q).length >= 7 && !/[a-z]/i.test(q); const isEmail = /^\S+@\S+\.\S+$/.test(q); const parts = q.split(/\s+/);
      items.push({ html: `${ic('plus')}<span class="grow">Add <b>${esc(q)}</b> as a new person</span>`, run: () => addPerson({ firstName: isPhone || isEmail ? '' : parts[0], lastName: isPhone || isEmail ? '' : parts.slice(1).join(' '), phones: isPhone ? [digits(q)] : [], emails: isEmail ? [q.toLowerCase()] : [], tags: [] }) });
      idx = Math.min(idx, items.length - 1);
      box.innerHTML = items.map((it, i) => `<button type="button" class="sr ${i === idx ? 'sel' : ''}" data-i="${i}">${it.html}</button>`).join('');
      box.classList.remove('hidden');
    };
    inp.addEventListener('input', () => { idx = 0; draw(); });
    inp.addEventListener('focus', draw);
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { idx = Math.min(idx + 1, items.length - 1); draw(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { idx = Math.max(idx - 1, 0); draw(); e.preventDefault(); }
      else if (e.key === 'Enter' && items[idx] && inp.value.trim()) { e.preventDefault(); run(items[idx]); }
      else if (e.key === 'Escape') { close(); inp.blur(); }
    });
    box.addEventListener('mousedown', (e) => { const b = e.target.closest('[data-i]'); if (b) { e.preventDefault(); run(items[Number(b.dataset.i)]); } });
    document.addEventListener('mousedown', (e) => { if (!e.target.closest('.search-wrap')) box.classList.add('hidden'); });
  }

  // ---------- keyboard ----------
  let gPending = 0;
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#globalSearch').focus(); } return; }
    const a = document.activeElement;
    if (dialogOpen() || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || (a && a.isContentEditable)) return;
    const k = e.key.toLowerCase();
    if (gPending && Date.now() - gPending < 1500) { gPending = 0; const dest = { h: 'home', p: 'people', t: 'tasks', c: 'calendar', d: 'deals', r: 'reports', s: 'setup', i: has.gmail ? 'inbox' : null }[k]; if (dest) { e.preventDefault(); go(dest); } return; }
    if (k === '/') { e.preventDefault(); $('#globalSearch').focus(); }
    else if (k === 'g') gPending = Date.now();
    else if (k === 'n') { e.preventDefault(); addPerson(); }
    else if (k === 't') { e.preventDefault(); editTask(null, route.startsWith('person-') ? { personId: route.slice(7) } : {}); }
    else if (k === 'j') stepPerson(1);
    else if (k === 'k') stepPerson(-1);
  });

  // ---------- one click handler for the whole app ----------
  document.addEventListener('click', (e) => {
    const el = e.target;
    if (!el || !el.closest) return;
    const act = el.closest('[data-act]');
    if (act) { // call: let the tel: link open the dialer, then bring up the composer
      const kind = act.dataset.act; const dest = 'person-' + act.dataset.pid;
      if (kind !== 'call') e.preventDefault();
      setTimeout(() => { tab = kind; if (route === dest) render(); else go(dest); const b = $('#cBody'); if (b && kind !== 'call') b.focus(); }, 0);
      return;
    }
    const link = el.closest('a[href^="#"]');
    if (link) { e.preventDefault(); if (link.dataset.list) setList(link.dataset.list); const h = link.getAttribute('href'); if (h.length > 1) go(h); return; }
    const tg = el.closest('[data-toggle]'); if (tg) { toggleTask(tg.dataset.toggle); return; }
    const sn = el.closest('[data-snooze]'); if (sn) { snoozeTask(sn.dataset.snooze); return; }
    const nt = el.closest('[data-newtask]'); if (nt) { editTask(null, nt.dataset.pid ? { personId: nt.dataset.pid } : {}); return; }
    const na = el.closest('[data-newappt]'); if (na) { editAppt(null, na.dataset.pid ? { personId: na.dataset.pid } : {}); return; }
    const nd = el.closest('[data-newdeal]'); if (nd) { const p = person(nd.dataset.pid); editDeal(null, p ? { personId: p.id, name: fullName(p) + ': ' } : {}); return; }
    if (el.closest('button, input, select, textarea, label, summary, a')) return;
    const et = el.closest('[data-edittask]'); if (et) { const x = S.tasks.find((y) => y.id === et.dataset.edittask); if (x) editTask(x); return; }
    const ap = el.closest('[data-appt]'); if (ap) { const x = S.appts.find((y) => y.id === ap.dataset.appt); if (x) editAppt(x); return; }
    const dl = el.closest('[data-deal]'); if (dl) { const x = S.deals.find((y) => y.id === dl.dataset.deal); if (x) editDeal(x); return; }
    const op = el.closest('[data-open]'); if (op) go('person-' + op.dataset.open);
  });

  // ---------- boot ----------
  const badge = (id) => id === 'people' ? '<span class="count hidden" data-count="new"></span>' : id === 'tasks' ? '<span class="count hidden" data-count="tasks"></span>' : '';
  $('#nav').innerHTML = PAGES.slice(0, 7).map(([id, name, icon]) => `<a href="#${id}" data-nav="${id}">${ic(icon)}<span>${name}</span>${badge(id)}</a>`).join('')
    + '<div class="nav-label">Set up</div>' + PAGES.slice(7).map(([id, name, icon]) => `<a href="#${id}" data-nav="${id}">${ic(icon)}<span>${name}</span></a>`).join('');
  $('#tabbar').innerHTML = PAGES.filter(([id]) => ['home', 'people', 'tasks', 'deals'].includes(id)).map(([id, name, icon]) => `<a href="#${id}" data-nav="${id}">${ic(icon)}<span>${name}</span>${badge(id)}</a>`).join('') + `<button id="moreBtn" type="button">${ic('more')}<span>More</span></button>`;
  $('#addPersonBtn').innerHTML = `${ic('plus')}<span class="hide-sm">Add Person</span>`;
  $('#quickTaskBtn').innerHTML = `${ic('plus')}<span>Task</span>`;
  $('#addPersonBtn').onclick = () => addPerson();
  $('#quickTaskBtn').onclick = () => editTask(null, route.startsWith('person-') ? { personId: route.slice(7) } : {});
  const drawer = (open) => { $('#sidebar').classList.toggle('open', open); $('#scrim').classList.toggle('hidden', !open); };
  $('#moreBtn').onclick = () => drawer(!$('#sidebar').classList.contains('open'));
  $('#scrim').onclick = () => drawer(false);
  setupSearch();
  const statusSig = () => [ST.mode, ST.ready, ST.timedOut, has.gmail, has.calendar, has.downloads].join('|');
  let lastSig = statusSig();
  CRM.on((type) => {
    if (type === 'remote') { softRender(); return; }
    const sig = statusSig();
    if (type === 'status' && sig !== lastSig) { lastSig = sig; softRender(); } else updateChrome();
  });
  route = cleanRoute(location.hash);
  render();
  setInterval(() => { if (document.visibilityState === 'visible') softRender(); }, 5 * 60000); // keeps "3m ago" and due dates current
})();
