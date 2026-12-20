/* Shared frontend code: server settings, login session, API calls, page shell and small UI helpers.
   This file replaces the old localStorage "data.js": all data now comes from the backend/MongoDB. */

// If the frontend is hosted separately from the backend, set this to the backend address,
// e.g. 'http://localhost:5000'. Leave empty when the backend serves the frontend (default).
const API_ORIGIN = '';
const API_BASE = API_ORIGIN + '/api';
const ROOT = '../'; // every page lives one folder deep

/* ---------- session (only the login token and name are kept in localStorage) ---------- */
const Auth = {
  get token() { return localStorage.getItem('lrf_token'); },
  get user() { try { return JSON.parse(localStorage.getItem('lrf_user')); } catch { return null; } },
  save(token, user) { localStorage.setItem('lrf_token', token); localStorage.setItem('lrf_user', JSON.stringify(user)); },
  clear() { localStorage.removeItem('lrf_token'); localStorage.removeItem('lrf_user'); },
  logout() { Auth.clear(); location.href = ROOT + 'login/login.html'; },
};

// Role guard: send anyone without the right role back to the login page
function guard(role) {
  const u = Auth.user;
  if (!Auth.token || !u || u.role !== role) { location.replace(ROOT + 'login/login.html'); return false; }
  return true;
}

async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  if (Auth.token) headers.Authorization = 'Bearer ' + Auth.token;
  let payload;
  if (form) payload = form;
  else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try { res = await fetch(API_BASE + path, { method, headers, body: payload }); }
  catch { throw new Error('Cannot reach the server. Check that the backend is running.'); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && Auth.token) { Auth.clear(); location.href = ROOT + 'login/login.html'; throw new Error(data.message); }
  if (!res.ok) throw new Error(data.message || 'Something went wrong.');
  return data;
}

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '-';
const ymd = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const todayStr = () => new Date().toLocaleDateString('en-CA');
const addDays = (str, n) => { const d = new Date(str); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const assetUrl = (p) => (p ? API_ORIGIN + p : '');
const badge = (s) => `<span class="badge b-${String(s).toLowerCase().replace(/\s+/g, '-')}">${esc(s)}</span>`;
const reqStatus = (r) => (r.overdue ? 'Overdue' : r.status);
const empty = (title, text = '') => `<div class="empty"><b>${esc(title)}</b>${esc(text)}</div>`;
const photo = (e, cls = 'photo') => e.image ? `<img class="${cls}" src="${esc(assetUrl(e.image))}" alt="${esc(e.name)}">` : `<div class="ph ${cls === 'thumb' ? 'thumb' : ''}" aria-hidden="true">${esc(e.name.trim().slice(0, 1))}</div>`;

function toast(message, type = 'ok') {
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.setAttribute('role', 'status'); t.textContent = message;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

/* Popup for confirmations and small forms.
   ask({ title, message, confirmText, danger, fields:[{name,label,type,options,required,value}] })
   resolves to an object of values, or null if cancelled. */
function ask({ title, message = '', confirmText = 'Confirm', danger = false, fields = [] }) {
  return new Promise((resolve) => {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    const inputs = fields.map((f) => {
      const id = 'f_' + f.name;
      const ctl = f.type === 'textarea' ? `<textarea id="${id}">${esc(f.value || '')}</textarea>`
        : f.type === 'select' ? `<select id="${id}">${f.options.map((o) => `<option ${o === f.value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
        : `<input id="${id}" type="${f.type || 'text'}" value="${esc(f.value || '')}">`;
      return `<div class="field"><label for="${id}">${esc(f.label)}</label>${ctl}</div>`;
    }).join('');
    ov.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2><p>${esc(message)}</p>${inputs}<div class="error-text"></div><div class="form-actions"><button class="btn btn-secondary" data-no>Cancel</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-yes>${esc(confirmText)}</button></div></div>`;
    document.body.appendChild(ov);
    const close = (v) => { ov.remove(); resolve(v); };
    $('[data-no]', ov).onclick = () => close(null);
    ov.addEventListener('click', (e) => { if (e.target === ov) close(null); });
    ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(null); });
    $('[data-yes]', ov).onclick = () => {
      const out = {};
      for (const f of fields) {
        out[f.name] = $('#f_' + f.name, ov).value.trim();
        if (f.required && !out[f.name]) { $('.error-text', ov).textContent = `${f.label} is required.`; return; }
      }
      close(out);
    };
    ($('input,textarea,select', ov) || $('[data-yes]', ov)).focus();
  });
}

/* ---------- page shell: navbar + sidebar shared by every page ---------- */
const LINKS = {
  student: [
    ['dashboard.html', 'Dashboard'], ['equipment.html', 'Find equipment'], ['my-requests.html', 'My requests'],
    ['history.html', 'Borrowing history'], ['feedback.html', 'Report an issue'],
  ],
  admin: [
    ['dashboard.html', 'Dashboard'], ['equipment.html', 'Manage equipment'], ['requests.html', 'Review requests'],
    ['issue-return.html', 'Issue and return'], ['categories.html', 'Categories'], ['maintenance.html', 'Maintenance'], ['reports.html', 'Reports'], ['users.html', 'Register users'],
  ],
};

function buildShell(role) {
  const u = Auth.user;
  const here = location.pathname.split('/').pop();
  const bell = role === 'student' ? '<a class="bell" href="dashboard.html#notifications" id="bell">Notifications</a>' : '';
  $('#navbar').innerHTML = `<button class="menu-btn" aria-label="Toggle menu" id="menuBtn">Menu</button>
    <a class="brand" href="dashboard.html"><img src="${ROOT}images/logo.svg" alt="">Lab Resource Finder</a>
    <span class="nav-spacer"></span>${bell}<span class="nav-user">${esc(u.name)}</span>
    <button class="btn btn-secondary btn-sm" id="logoutBtn">Log out</button>`;
  $('#sidebar').innerHTML = LINKS[role].map(([href, label]) => {
    const active = href === here || (here === 'equipment-details.html' && href === 'equipment.html') || (here === 'add-equipment.html' && href === 'equipment.html');
    return `<a href="${href}" ${active ? 'class="active" aria-current="page"' : ''}>${label}</a>`;
  }).join('');
  $('#logoutBtn').onclick = Auth.logout;
  $('#menuBtn').onclick = () => document.body.classList.toggle('menu-open');
}

// Starts a page: checks the role, builds the shell, then runs the page function
async function startPage(role, pages) {
  if (!guard(role)) return;
  buildShell(role);
  const run = pages[document.body.dataset.page];
  if (!run) return;
  try { await run(); } catch (e) { toast(e.message, 'error'); }
}
