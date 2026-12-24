/* ═══════════════════════════════════════════════════════════════════
   Nodowa Tienda — app.js
═══════════════════════════════════════════════════════════════════ */
'use strict';

/* ── Estado global ─────────────────────────────────────────────── */
const State = {
  user:    null,
  token:   null,
  section: 'catalog',
  balance: { wallet: 0, bank: 0 },
  cardConfig: null,
  catalog: { items: [], page: 0, hasMore: true, loading: false, loadError: false, category: 'all', search: '' },
  economy: { txFilter: 'all', txPage: 1 },
  adminOrders: { status: 'PENDING', page: 1 },
  inbox:   { unread: 0 },
  adminIssuesBadge:  '',
  adminOrdersBadge:  '',
};

/* ── API ────────────────────────────────────────────────────────── */
const API = '/api';

// ── Logger de API ─────────────────────────────────────────────────
// Muestra todas las peticiones y respuestas en la consola del navegador.
// Formato: [API] METHOD /path → status ms | payload (si aplica)
const _apiLog = {
  _t0: {},
  req(method, path, body) {
    const key = `${method}:${path}:${Date.now()}`;
    this._t0[key] = performance.now();
    const payload = body ? ` ← ${JSON.stringify(body).slice(0, 120)}` : '';
    console.groupCollapsed(`%c[API] ${method} ${path}${payload}`, 'color:#7C3AED;font-weight:600');
    if (body) console.log('body:', body);
    console.trace('origin');
    console.groupEnd();
    return key;
  },
  res(key, method, path, status, data, ms) {
    const ok = status >= 200 && status < 300;
    const style = ok ? 'color:#16a34a;font-weight:600' : 'color:#dc2626;font-weight:600';
    console.log(
      `%c[API] ${method} ${path} → ${status} (${ms}ms)`,
      style,
      ok ? data : { error: data }
    );
    delete this._t0[key];
  },
  err(method, path, err, ms) {
    console.error(`[API] ${method} ${path} → ERROR (${ms}ms)`, err.message);
  }
};

async function req(method, path, body, auth = true) {
  const t0 = performance.now();
  _apiLog.req(method, path, body);

  const headers = { 'Content-Type': 'application/json' };
  if (auth && State.token) headers['Authorization'] = `Bearer ${State.token}`;
  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);

  let res, data;
  try {
    res  = await fetch(API + path, opts);
    data = await res.json().catch(() => ({}));
  } catch (fetchErr) {
    _apiLog.err(method, path, fetchErr, Math.round(performance.now() - t0));
    throw fetchErr;
  }

  const ms = Math.round(performance.now() - t0);
  _apiLog.res(null, method, path, res.status, data, ms);

  if (!res.ok) throw new Error(data.message || data.error || `Error ${res.status}`);
  return data;
}

const GET    = (p, a)    => req('GET',    p, null, a);
const POST   = (p, b, a) => req('POST',   p, b,    a);
const PATCH  = (p, b)    => req('PATCH',  p, b,    true);

/* ── DOM helpers ────────────────────────────────────────────────── */
const $  = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

function setHTML(id, html) { const e = $(id); if (e) e.innerHTML = html; }
function setText(id, txt)  { const e = $(id); if (e) e.textContent = txt; }

function feedback(id, msg, isErr = false) {
  const e = $(id);
  if (!e) return;
  e.textContent = msg;
  e.className = 'form-feedback ' + (isErr ? 'form-feedback--error' : 'form-feedback--ok');
}
function clearFb(id) { const e = $(id); if (e) { e.textContent = ''; e.className = 'form-feedback'; } }

function fmt(n)    { return Number(n || 0).toLocaleString('es'); }
function fmtDate(s) {
  if (!s) return '—';
  return new Date(s).toLocaleDateString('es', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
}
function esc(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Avatares SVG estilo Minecraft ────────────────────────────────
// 6 íconos de Minecraft en SVG pixel-art asignados por username.
// Se usan como fallback cuando no hay foto o cuando no carga.
const AVATAR_PALETTES = [
  { bg: '#7C3AED', fg: '#fff', accent: '#a78bfa' }, // violeta
  { bg: '#0D9488', fg: '#fff', accent: '#5eead4' }, // teal
  { bg: '#DC2626', fg: '#fff', accent: '#fca5a5' }, // rojo
  { bg: '#D97706', fg: '#fff', accent: '#fcd34d' }, // ámbar
  { bg: '#2563EB', fg: '#fff', accent: '#93c5fd' }, // azul
  { bg: '#059669', fg: '#fff', accent: '#6ee7b7' }, // verde
];

// Íconos Minecraft pixel-art en SVG (viewBox 16x16, escalado al size deseado)
const _MC_ICONS = [
  // 0 — Espada de diamante
  `<rect x="7" y="1" width="2" height="2" fill="#5af"/><rect x="6" y="3" width="4" height="2" fill="#5af"/><rect x="7" y="5" width="2" height="6" fill="#aef"/><rect x="6" y="11" width="4" height="1" fill="#8c6"/><rect x="7" y="12" width="2" height="3" fill="#a96"/>`,
  // 1 — Cara de Creeper
  `<rect x="3" y="2" width="10" height="10" fill="#5a5"/><rect x="5" y="5" width="2" height="2" fill="#111"/><rect x="9" y="5" width="2" height="2" fill="#111"/><rect x="6" y="8" width="4" height="1" fill="#111"/><rect x="5" y="9" width="2" height="2" fill="#111"/><rect x="9" y="9" width="2" height="2" fill="#111"/>`,
  // 2 — Gema de diamante
  `<rect x="5" y="2" width="6" height="1" fill="#5af"/><rect x="3" y="3" width="10" height="1" fill="#7cf"/><rect x="2" y="4" width="12" height="5" fill="#5af"/><rect x="3" y="9" width="10" height="2" fill="#3ad"/><rect x="5" y="11" width="6" height="2" fill="#2bc"/><rect x="7" y="13" width="2" height="1" fill="#1ab"/>`,
  // 3 — Lingote de oro
  `<rect x="3" y="4" width="10" height="8" fill="#fb3"/><rect x="4" y="5" width="8" height="6" fill="#fc5"/><rect x="5" y="6" width="2" height="2" fill="#fd8"/><rect x="3" y="12" width="10" height="1" fill="#c90"/>`,
  // 4 — Corazón (vida)
  `<rect x="2" y="4" width="4" height="4" fill="#f44"/><rect x="10" y="4" width="4" height="4" fill="#f44"/><rect x="1" y="6" width="14" height="4" fill="#f44"/><rect x="3" y="10" width="10" height="3" fill="#f44"/><rect x="5" y="13" width="6" height="1" fill="#f44"/><rect x="7" y="14" width="2" height="1" fill="#f44"/><rect x="3" y="5" width="2" height="2" fill="#f88"/><rect x="11" y="5" width="2" height="2" fill="#f88"/>`,
  // 5 — Cofre del tesoro
  `<rect x="2" y="7" width="12" height="7" fill="#c73"/><rect x="2" y="4" width="12" height="4" fill="#e85"/><rect x="3" y="5" width="10" height="2" fill="#f96"/><rect x="6" y="9" width="4" height="3" fill="#8b4"/><rect x="7" y="9" width="2" height="3" fill="#6a3"/><rect x="6" y="9" width="4" height="1" fill="#ab5"/>`,
];

function _avatarSvgPattern(idx, _initial, size) {
  const p   = AVATAR_PALETTES[idx];
  const ico = _MC_ICONS[idx];
  const scale = size / 16;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 16 16"
    style="display:block;border-radius:${Math.round(size*0.22)}px;flex-shrink:0;image-rendering:pixelated;">
    <rect width="16" height="16" fill="${p.bg}" rx="2"/>
    ${ico}
  </svg>`;
}

// Devuelve índice (0-5) determinístico para un username
function avatarIndex(name) {
  let h = 0;
  const s = String(name || '?');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) & 0xffffffff;
  return Math.abs(h) % 6;
}

// Data URI del SVG para usar en onerror de <img>
function avatarFallbackDataUri(name, size) {
  const idx = avatarIndex(name);
  const svg = _avatarSvgPattern(idx, '', size);
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// Componente avatar principal
function avatar(name, url, size = 40) {
  const fallback = avatarFallbackDataUri(name, size);
  const idx      = avatarIndex(name);

  if (url) {
    return `<img src="${esc(url)}" alt="${esc(name)}"
               width="${size}" height="${size}"
               style="border-radius:${Math.round(size*0.22)}px;object-fit:cover;display:block;flex-shrink:0;image-rendering:auto;"
               onerror="this.onerror=null;this.src='${fallback.replace(/'/g, "\\'")}'"
            >`;
  }
  return _avatarSvgPattern(idx, '', size);
}

function statusBadge(s) {
  const m = { PENDING: ['badge--pending','Pendiente'], APPROVED: ['badge--approved','Aprobado'], REJECTED: ['badge--rejected','Rechazado'] };
  const [cls, label] = m[s] || ['','—'];
  return `<span class="badge ${cls}">${label}</span>`;
}

/* ── Toast ──────────────────────────────────────────────────────── */
let _tt;
function toast(msg, type = 'info') {
  const e = $('toast');
  e.textContent = msg;
  e.className = `toast toast--${type} show`;
  clearTimeout(_tt);
  _tt = setTimeout(() => e.classList.remove('show'), 3500);
}

/* ── Modales ────────────────────────────────────────────────────── */
function openModal(id)  { const e = $(id); if (e) e.hidden = false; }
function closeModal(id) { const e = $(id); if (e) e.hidden = true;  }
function openLoginModal() { loadKnownPlayers(); openModal('modal-login'); }

function initModals() {
  document.querySelectorAll('.modal-backdrop').forEach(bd => {
    bd.addEventListener('click', e => {
      if (e.target === bd) { bd.hidden = true; if (bd.id === 'modal-login') resetLogin(); }
    });
  });
  [['modal-login-close','modal-login'],['modal-buy-nc-close','modal-buy-nc'],
   ['modal-buy-usdt-close','modal-buy-usdt'],['modal-buy-card-close','modal-buy-card'],
   ['modal-buy-unified-close','modal-buy-unified'],
   ['modal-wallet-action-close','modal-wallet-action'],
   ['modal-admin-user-close','modal-admin-user'],['modal-player-profile-close','modal-player-profile'],
  ].forEach(([btn, modal]) => {
    const b = $(btn);
    if (b) b.addEventListener('click', () => { closeModal(modal); if (modal === 'modal-login') resetLogin(); });
  });
  $('modal-buy-nc-cancel')?.addEventListener('click', () => closeModal('modal-buy-nc'));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.querySelectorAll('.modal-backdrop:not([hidden])').forEach(m => { m.hidden = true; });
  });
}
/* ── Sesión ─────────────────────────────────────────────────────── */
function saveSession(token, user) {
  State.token = token; State.user = user;
  localStorage.setItem('nodowa_token', token);
  localStorage.removeItem('nodowa_pending_code');
}
function clearSession() {
  State.token = null; State.user = null;
  localStorage.removeItem('nodowa_token');
}
function savePending(code, username, expiresAt) {
  localStorage.setItem('nodowa_pending_code', JSON.stringify({ code, username, expiresAt }));
}
function getPending() {
  try {
    const d = JSON.parse(localStorage.getItem('nodowa_pending_code') || 'null');
    if (!d) return null;
    if (new Date(d.expiresAt) < new Date()) { localStorage.removeItem('nodowa_pending_code'); return null; }
    return d;
  } catch { return null; }
}
function parseJwt(t) { try { return JSON.parse(atob(t.split('.')[1])); } catch { return null; } }

function sessionVerified() {
  if (!State.token) return false;
  const p = parseJwt(State.token);
  return !!(p && p.verified);
}

async function startVerification() {
  if (!State.user) { openLoginModal(); return; }
  if (sessionVerified()) { toast('Tu sesión ya está verificada'); return; }
  try {
    const d = await POST('/auth/generate-link-code', {});
    openModal('modal-login');
    showLoginStep3(d);
  } catch (e) { toast(e.message || 'No se pudo iniciar la verificación', 'error'); }
}

function requireVerification(action) {
  toast(`Verifica tu cuenta con /link para ${action}`, 'error');
  startVerification();
}

async function restoreSession() {
  const token = localStorage.getItem('nodowa_token');
  if (token) {
    const p = parseJwt(token);
    if (p && p.exp * 1000 > Date.now()) {
      State.token = token;
      try { const d = await GET('/auth/me'); State.user = d.user; return; } catch { clearSession(); }
    } else { clearSession(); }
  }
  const pending = getPending();
  if (pending) {
    setTimeout(() => {
      openLoginModal();
      showLoginStep3({ code: pending.code, expiresAt: pending.expiresAt, username: pending.username });
    }, 300);
  }
}

/* ── Sidebar ────────────────────────────────────────────────────── */
// Iconos SVG inline (sin emojis)
const ICONS = {
  catalog:       `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1" y="1" width="6" height="6" rx="1"/><rect x="9" y="1" width="6" height="6" rx="1"/><rect x="1" y="9" width="6" height="6" rx="1"/><rect x="9" y="9" width="6" height="6" rx="1"/></svg>`,
  economy:       `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="6.5"/><path d="M8 4.5v7M5.5 6.5c0-1.1.9-2 2.5-2s2.5.9 2.5 2-2.5 2-2.5 2-2.5.9-2.5 2 .9 2 2.5 2 2.5-.9 2.5-2"/></svg>`,
  orders:        `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="1.5" width="12" height="13" rx="1.5"/><path d="M5 5.5h6M5 8h6M5 10.5h4"/></svg>`,
  profile:       `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="5.5" r="3"/><path d="M1.5 14c0-3 2.9-5 6.5-5s6.5 2 6.5 5"/></svg>`,
  players:       `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="6" cy="5" r="3"/><path d="M1 14c0-2.8 2.2-5 5-5h.5"/><circle cx="12.5" cy="10.5" r="3"/><path d="M12.5 9v1.5l1 1"/></svg>`,
  leaderboard:   `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1" y="8" width="3" height="6.5" rx=".5"/><rect x="6.5" y="4" width="3" height="10.5" rx=".5"/><rect x="12" y="1.5" width="3" height="13" rx=".5"/></svg>`,
  inbox:         `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1" y="3" width="14" height="10" rx="1.5"/><path d="M1 6l7 4.5L15 6"/></svg>`,
  stats:         `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M1 12.5l4-4 3 2.5 4-6 3 2"/></svg>`,
  adminOrders:   `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 4h12M2 8h8M2 12h6"/><circle cx="13" cy="11" r="2.5"/><path d="M13 9.5v1.5l1 1"/></svg>`,
  adminUsers:    `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="6" cy="5" r="3"/><path d="M1 14c0-2.8 2.2-5 5-5s5 2.2 5 5"/><path d="M11 7l1.5 1.5L15 6"/></svg>`,
  adminIssues:   `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="6.5"/><path d="M8 5v3.5"/><circle cx="8" cy="11.5" r=".75" fill="currentColor" stroke="none"/></svg>`,
  adminPayments: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1" y="3.5" width="14" height="9" rx="1.5"/><path d="M1 6.5h14"/><path d="M4 10h3"/></svg>`,
  adminOverview: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M1 12.5l4-4 3 2.5 4-6 3 2"/></svg>`,
  adminProducts: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1" y="1" width="6" height="6" rx="1"/><rect x="9" y="1" width="6" height="6" rx="1"/><rect x="1" y="9" width="6" height="6" rx="1"/><path d="M12 9v6M9 12h6"/></svg>`,
  adminPlayers:  `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="5" cy="4.5" r="2.5"/><path d="M1 13c0-2.5 1.8-4 4-4s4 1.5 4 4"/><circle cx="12" cy="4.5" r="2.5"/><path d="M10 13c0-2.5 1.8-4 4-4"/></svg>`,
  adminSales:    `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M1 11l3-3 3 2.5 3.5-5 3 2.5"/><path d="M13 3.5l2 2-2 2"/></svg>`,
  login:         `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 2H3a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/><path d="M11 11l3-3-3-3M14 8H6"/></svg>`,
  logout:        `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M10 14h3a1 1 0 0 0 1-1V3a1 1 0 0 0-1-1h-3"/><path d="M7 11l-3-3 3-3M4 8h8"/></svg>`,
  admin:         `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 1.5L2 4v4c0 3.3 2.7 5.7 6 6.5 3.3-.8 6-3.2 6-6.5V4z"/></svg>`,
};

function navItem(section, label, active, badge = '') {
  const icon = ICONS[section] || '';
  return `<button class="nav-item${active ? ' active' : ''}" data-section="${section}">
    <span class="nav-icon">${icon}</span>
    <span class="nav-label">${label}</span>
    ${badge ? `<span class="nav-badge">${badge}</span>` : ''}
  </button>`;
}

function renderNav() {
  const nav   = $('sidebar-nav');
  const auth  = !!State.user;
  const admin = auth && State.user.is_admin && sessionVerified();
  const s     = State.section;
  const unread = State.inbox.unread > 0 ? State.inbox.unread : '';

  let html = `<span class="nav-section-label">Tienda</span>
    ${navItem('catalog','Catalogo', s==='catalog')}`;

  if (!auth) {
    html += `<div class="nav-divider"></div>
    <span class="nav-section-label">Acceder</span>
    <button class="nav-item" id="nav-login-btn">
      <span class="nav-icon">${ICONS.login}</span>
      <span class="nav-label">Entrar</span>
    </button>`;
  } else {
    html += `<div class="nav-divider"></div>
    <span class="nav-section-label">Mi cuenta</span>
    ${navItem('profile','Mi Perfil', s==='profile')}
    ${navItem('economy','Economia', s==='economy')}
    ${navItem('orders','Mis Pedidos', s==='orders')}
    ${navItem('inbox','Buzon', s==='inbox', unread)}
    <div class="nav-divider"></div>
    <span class="nav-section-label">Comunidad</span>
    ${navItem('players','Jugadores', s==='players')}
    ${navItem('leaderboard','Ranking', s==='leaderboard')}`;

    if (admin) {
      html += `<div class="nav-divider"></div>
      <span class="nav-section-label">Admin</span>
      ${navItem('admin-overview','Panel',      s==='admin-overview')}
      ${navItem('admin-orders', 'Pedidos',     s==='admin-orders',   State.adminOrdersBadge  || '')}
      ${navItem('admin-products','Productos',  s==='admin-products')}
      ${navItem('admin-players', 'Jugadores',  s==='admin-players')}
      ${navItem('admin-sales',   'Ventas',     s==='admin-sales')}
      ${navItem('admin-issues',  'Reclamos',   s==='admin-issues',   State.adminIssuesBadge  || '')}
      ${navItem('admin-payments','Config Pago',s==='admin-payments')}`;
    }

    html += `<div class="nav-divider"></div>
    <button class="nav-item nav-item--danger" id="nav-logout-btn">
      <span class="nav-icon">${ICONS.logout}</span>
      <span class="nav-label">Cerrar sesion</span>
    </button>`;
  }

  nav.innerHTML = html;
  nav.querySelectorAll('[data-section]').forEach(b => b.addEventListener('click', () => go(b.dataset.section)));
  $('nav-login-btn')?.addEventListener('click', () => openLoginModal());
  $('nav-logout-btn')?.addEventListener('click', doLogout);
}

function renderTopbar() {
  const actions = $('topbar-actions');
  const auth = !!State.user;

  if (!auth) {
    actions.innerHTML = `<button class="btn btn-primary btn-sm" id="tb-login">Entrar</button>`;
    $('tb-login')?.addEventListener('click', () => openLoginModal());
    return;
  }

  const name    = State.user.display_name || State.user.username || '?';
  const uname   = State.user.username || '?';
  const av      = State.user.avatar || '';
  const isAdmin = State.user.is_admin && sessionVerified();
  const fallbackUri = avatarFallbackDataUri(uname, 32);

  // El topbar avatar siempre muestra imagen (propia o SVG fallback)
  const avatarSrc = av || fallbackUri;

  actions.innerHTML = `
    <div class="topbar-balance" title="Billetera en mano">
      <span class="balance-icon-svg">${ICONS.economy}</span>
      <span id="tb-balance">${fmt(State.balance.wallet)} NC</span>
    </div>
    ${sessionVerified() ? '' : `<button class="btn btn-secondary btn-sm topbar-verify" id="tb-verify" title="Verifica con /link para gastar NodoCoins" aria-label="Verificar cuenta"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg><span class="topbar-verify__text">Verificar</span></button>`}
    ${isAdmin ? `<button class="btn btn-secondary btn-sm topbar-admin" id="tb-admin">${ICONS.admin}<span class="topbar-admin__text">Admin</span></button>` : ''}
    <button class="topbar-avatar" id="tb-avatar" title="${esc(name)}" aria-label="Mi perfil">
      <img src="${esc(avatarSrc)}" alt="${esc(name)}"
           style="width:100%;height:100%;border-radius:50%;object-fit:cover;image-rendering:${av ? 'auto' : 'pixelated'};"
           onerror="this.onerror=null;this.src='${fallbackUri.replace(/'/g, "\\'")}'"
      >
    </button>`;

  $('tb-avatar')?.addEventListener('click', () => go('profile'));
  $('tb-verify')?.addEventListener('click', () => startVerification());
  $('tb-admin')?.addEventListener('click',  () => go('admin-overview'));
}

/* ── Navegación ─────────────────────────────────────────────────── */
const PRIVATE = new Set(['economy','orders','profile','inbox','admin-overview','admin-orders','admin-products','admin-players','admin-sales','admin-issues','admin-payments']);
const ADMIN   = new Set(['admin-overview','admin-orders','admin-products','admin-players','admin-sales','admin-issues','admin-payments']);

function go(sectionId) {
  if (PRIVATE.has(sectionId) && !State.user) { openLoginModal(); return; }
  if (ADMIN.has(sectionId) && (!State.user?.is_admin || !sessionVerified())) { toast('Acceso restringido', 'error'); return; }

  State.section = sectionId;

  const sec = document.getElementById(`section-${sectionId}`);
  if (!sec) { console.error('Seccion no encontrada:', sectionId); return; }

  setText('topbar-title', sec.dataset.title || sectionId);

  document.querySelectorAll('.content-section').forEach(s => { s.classList.remove('active'); s.style.display = 'none'; });
  sec.classList.add('active');
  sec.style.display = 'block';

  document.querySelectorAll('.nav-item[data-section]').forEach(b => b.classList.toggle('active', b.dataset.section === sectionId));

  const loaders = {
    'catalog':         loadCatalog,
    'economy':         loadEconomy,
    'orders':          loadOrders,
    'profile':         loadProfile,
    'players':         loadPlayers,
    'leaderboard':     loadLeaderboard,
    'inbox':           loadInbox,
    'admin-overview':  loadAdminOverview,
    'admin-orders':    loadAdminOrders,
    'admin-products':  loadAdminProducts,
    'admin-players':   loadAdminPlayers,
    'admin-sales':     loadAdminSales,
    'admin-issues':    loadAdminIssues,
    'admin-payments':  loadAdminPayments,
  };
  loaders[sectionId]?.();
}

/* ── Auth ───────────────────────────────────────────────────────── */
let _poll = null;
let _pendingMinecraftName = '';
let _knownPlayers = [];
let _suggestionActive = -1;

function hidePlayerSuggestions() {
  const box = $('link-player-suggestions');
  if (box) box.hidden = true;
  $('link-username')?.setAttribute('aria-expanded', 'false');
  _suggestionActive = -1;
}

function renderPlayerSuggestions(query) {
  const box = $('link-player-suggestions');
  const input = $('link-username');
  if (!box || !input) return;
  const q = String(query || '').trim();
  const lq = q.toLowerCase();
  let list = _knownPlayers.filter(p => !q || p.username.toLowerCase().includes(lq));
  list = list.slice().sort((a, b) => {
    const al = a.username.toLowerCase(), bl = b.username.toLowerCase();
    const ap = lq ? (al === lq ? 0 : al.startsWith(lq) ? 1 : 2) : 0;
    const bp = lq ? (bl === lq ? 0 : bl.startsWith(lq) ? 1 : 2) : 0;
    if (ap !== bp) return ap - bp;
    return a.username.localeCompare(b.username, 'es', { sensitivity: 'base' });
  }).slice(0, 50);

  box.innerHTML = '';
  if (!list.length) {
    const empty = document.createElement('div');
    empty.className = 'player-suggestions__empty';
    empty.textContent = q
      ? 'No aparece ese nombre. Entra al servidor de Minecraft primero.'
      : 'Aún no hay jugadores registrados.';
    box.appendChild(empty);
    box.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    return;
  }
  list.forEach((p, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'player-suggestion' + (idx === _suggestionActive ? ' is-active' : '');
    const nm = document.createElement('span');
    nm.className = 'player-suggestion__name';
    nm.textContent = p.username;
    b.appendChild(nm);
    if (p.online) {
      const flag = document.createElement('span');
      flag.className = 'player-suggestion__flag';
      flag.textContent = 'en línea';
      b.appendChild(flag);
    }
    b.addEventListener('click', () => {
      input.value = p.username;
      hidePlayerSuggestions();
      input.focus();
    });
    box.appendChild(b);
  });
  box.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

async function loadKnownPlayers() {
  if (!$('link-username')) return;
  let total = 0;
  try {
    const d = await GET('/users/players?limit=2000', false);
    _knownPlayers = Array.isArray(d?.players) ? d.players : [];
    total = Number.isFinite(d?.total) ? d.total : _knownPlayers.length;
  } catch { _knownPlayers = []; total = 0; }
  const hint = $('link-players-hint');
  if (hint) {
    hint.textContent = total
      ? `${total} jugadores registrados. Escribe y elige tu nombre.`
      : 'Aún no hay jugadores registrados. Entra al servidor de Minecraft y vuelve a intentar.';
  }
}

function initAuthModal() {
  loadKnownPlayers();

  const input = $('link-username');
  const box = $('link-player-suggestions');

  input?.addEventListener('input', () => { _suggestionActive = -1; renderPlayerSuggestions(input.value); });
  input?.addEventListener('focus', () => renderPlayerSuggestions(input.value));
  input?.addEventListener('keydown', (e) => {
    const items = box ? [...box.querySelectorAll('.player-suggestion')] : [];
    if (e.key === 'ArrowDown' && items.length) {
      e.preventDefault();
      _suggestionActive = Math.min(_suggestionActive + 1, items.length - 1);
      items.forEach((el, i) => el.classList.toggle('is-active', i === _suggestionActive));
      items[_suggestionActive].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp' && items.length) {
      e.preventDefault();
      _suggestionActive = Math.max(_suggestionActive - 1, 0);
      items.forEach((el, i) => el.classList.toggle('is-active', i === _suggestionActive));
      items[_suggestionActive].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && _suggestionActive >= 0 && items[_suggestionActive]) {
      e.preventDefault();
      items[_suggestionActive].click();
    } else if (e.key === 'Escape') {
      hidePlayerSuggestions();
    }
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.player-search')) hidePlayerSuggestions();
  });

  $('link-request-form').addEventListener('submit', async e => {
    e.preventDefault();
    const typed = ($('link-username')?.value || '').trim();
    if (!typed) {
      feedback('link-request-feedback', 'Escribe tu nombre de Minecraft.', true);
      return;
    }
    let username = typed;
    if (_knownPlayers.length) {
      const match = _knownPlayers.find(p => p.username.toLowerCase() === typed.toLowerCase());
      if (!match) {
        renderPlayerSuggestions(typed);
        feedback('link-request-feedback', 'Ese nombre no aparece en la lista. Entra al servidor de Minecraft y vuelve a intentar.', true);
        return;
      }
      username = match.username;
      if ($('link-username')) $('link-username').value = username;
    }
    hidePlayerSuggestions();
    clearFb('link-request-feedback');
    const btn = e.submitter;
    if (btn) { btn.disabled = true; btn.textContent = 'Entrando...'; }
    try {
      const d = await POST('/auth/quick-login', { username }, false);
      saveSession(d.token, d.user);
      closeModal('modal-login'); resetLogin();
      await afterLogin();
      if (sessionVerified()) {
        toast(`Bienvenido, ${d.user.display_name || d.user.username}`);
      } else {
        toast('Entraste sin verificar. Compra NC/USDT cuando quieras; para gastar NC usa /link.', 'success');
      }
    } catch (err) {
      feedback('link-request-feedback', err.message, true);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Entrar'; }
    }
  });

  $('btn-confirm-name').addEventListener('click', async e => {
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = 'Preparando...';
    clearFb('link-confirm-feedback');
    try {
      const d = await POST('/auth/request-link', { username: _pendingMinecraftName }, false);
      showLoginStep3(d);
    } catch (err) { feedback('link-confirm-feedback', err.message, true); }
    finally { btn.disabled = false; btn.textContent = 'Sí, ese es mi nombre'; }
  });

  $('btn-edit-name').addEventListener('click', () => {
    $('login-step-2').hidden = true;
    $('login-step-1').hidden = false;
    $('link-username')?.focus();
  });

  $('btn-copy-link-command').addEventListener('click', async e => {
    const btn = e.currentTarget;
    const command = `/link ${$('modal-link-code').textContent.trim()}`;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(command);
      else {
        const field = document.createElement('textarea');
        field.value = command; field.style.position = 'fixed'; field.style.opacity = '0';
        document.body.appendChild(field); field.select();
        const copied = document.execCommand('copy'); field.remove();
        if (!copied) throw new Error('No se pudo copiar. Selecciona el comando y cópialo.');
      }
      feedback('link-copy-feedback', 'Comando copiado. Pégalo en el chat de Minecraft.');
    } catch (err) { feedback('link-copy-feedback', err.message || 'No se pudo copiar. Selecciona el comando y cópialo.', true); }
  });

  $('btn-back-step1').addEventListener('click', () => {
    stopPoll();
    $('login-step-3').hidden = true;
    $('login-step-2').hidden = true;
    $('login-step-1').hidden = false;
    $('link-username').focus();
  });

  $('show-admin-login').addEventListener('click', () => {
    $('login-step-1').hidden    = true;
    $('login-step-2').hidden = true;
    $('login-step-3').hidden = true;
    $('login-admin-panel').hidden = false;
  });
  $('show-link-login').addEventListener('click', () => {
    $('login-admin-panel').hidden = true;
    $('login-step-1').hidden    = false;
    $('login-step-2').hidden = true;
    $('login-step-3').hidden = true;
  });

  $('admin-login-form').addEventListener('submit', async e => {
    e.preventDefault();
    clearFb('admin-login-feedback');
    const username = $('admin-login-username').value.trim();
    const password = $('admin-login-password').value;
    const btn = e.submitter; btn.disabled = true;
    try {
      const d = await POST('/auth/admin-login', { username, password }, false);
      saveSession(d.token, d.user);
      closeModal('modal-login'); resetLogin();
      await afterLogin();
      toast(`Bienvenido, ${d.user.display_name || d.user.username}`);
    } catch (err) { feedback('admin-login-feedback', err.message, true); }
    finally { btn.disabled = false; }
  });
}

function showLoginStep3(data) {
  $('login-step-1').hidden = true;
  $('login-step-2').hidden = true;
  $('login-step-3').hidden = false;
  setText('modal-link-code', data.code);
  const exp = new Date(data.expiresAt).toLocaleTimeString('es', { hour:'2-digit', minute:'2-digit' });
  setText('link-expires-note', `Expira a las ${exp}`);
  setText('link-wait-text', 'Esperando tu confirmación en Minecraft…');
  clearFb('link-copy-feedback');
  savePending(data.code, data.username, data.expiresAt);
  startPoll(data.code);
}

function startPoll(code) {
  stopPoll();
  _poll = setInterval(async () => {
    try {
      const d = await GET(`/auth/check-link/${code}`, false);
      if (d.status === 'expired') { stopPoll(); setText('link-wait-text', 'Codigo expirado.'); return; }
      if (d.ok && d.status === 'linked') {
        stopPoll();
        localStorage.removeItem('nodowa_pending_code');
        saveSession(d.token, d.user);
        closeModal('modal-login'); resetLogin();
        await afterLogin();
        toast(`Bienvenido, ${d.user.display_name || d.user.username}`);
      }
    } catch { /* silent */ }
  }, 2500);
}

function stopPoll()  { clearInterval(_poll); _poll = null; }

function resetLogin() {
  stopPoll();
  $('login-step-1').hidden    = false;
  $('login-step-2').hidden    = true;
  $('login-step-3').hidden    = true;
  $('login-admin-panel').hidden = true;
  if ($('link-username')) $('link-username').value = '';
  hidePlayerSuggestions();
  _pendingMinecraftName = '';
  clearFb('link-request-feedback');
  clearFb('link-confirm-feedback');
  clearFb('link-copy-feedback');
  clearFb('admin-login-feedback');
}

async function afterLogin() {
  await refreshBalance();
  await fetchUnread();
  renderNav();
  renderTopbar();
  go('catalog');
}

async function doLogout() {
  clearSession();
  State.balance = { wallet: 0, bank: 0 };
  State.inbox.unread = 0;
  renderNav(); renderTopbar();
  go('catalog');
  toast('Sesion cerrada');
}

/* ── Balance ────────────────────────────────────────────────────── */
async function refreshBalance() {
  if (!State.user) return;
  try {
    const d = await GET('/wallet/balance');
    State.balance.wallet = d.wallet ?? 0;
    State.balance.bank   = d.bank   ?? 0;
  } catch { /* silent */ }
}

async function fetchUnread() {
  if (!State.user) return;
  try {
    const d = await GET('/users/inbox/unread');
    State.inbox.unread = d.unread ?? 0;
  } catch { /* silent */ }
}

/* ── CATÁLOGO ───────────────────────────────────────────────────── */
const CATALOG_PAGE_SIZE = 24;
let _catalogGeneration = 0;
let _catalogObserver = null;

async function loadCatalog(reset = true) {
  if (!reset && (State.catalog.loading || !State.catalog.hasMore)) return;

  const generation = reset ? ++_catalogGeneration : _catalogGeneration;
  const page = reset ? 1 : State.catalog.page + 1;
  if (reset) {
    State.catalog.page = 0;
    State.catalog.items = [];
    State.catalog.hasMore = true;
    State.catalog.loadError = false;
    _catalogObserver?.disconnect();
    setHTML('items-grid', '<p class="empty-state">Cargando...</p>');
  } else {
    State.catalog.loadError = false;
  }
  State.catalog.loading = true;
  renderCatalogSentinel();

  try {
    const { category, search } = State.catalog;
    const p = new URLSearchParams({ page: String(page), limit: String(CATALOG_PAGE_SIZE) });
    if (category && category !== 'all') p.set('category', category);
    if (search) p.set('search', search);
    const d = await GET(`/store/items?${p}`, false);
    if (generation !== _catalogGeneration) return;

    const fetched = d.items || [];
    State.catalog.items = reset ? fetched : State.catalog.items.concat(fetched);
    State.catalog.page = page;
    State.catalog.hasMore = typeof d.hasMore === 'boolean' ? d.hasMore : fetched.length === CATALOG_PAGE_SIZE;
    if (reset) {
      const cats = (d.categories || []).map(c => typeof c === 'string' ? c : c.category);
      renderCatalogCats(cats);
    }
    renderCatalogItems(fetched, !reset);
  } catch (err) {
    if (generation !== _catalogGeneration) return;
    State.catalog.loadError = true;
    if (reset) setHTML('items-grid', `<p class="empty-state">Error: ${esc(err.message)}</p>`);
  } finally {
    if (generation === _catalogGeneration) {
      State.catalog.loading = false;
      renderCatalogSentinel();
    }
  }
}

function renderCatalogSentinel() {
  const host = $('catalog-pagination');
  if (!host) return;
  _catalogObserver?.disconnect();
  if (State.catalog.loading) {
    setHTML('catalog-pagination', '<span class="catalog-loading" role="status">Cargando más productos…</span>');
    return;
  }
  if (State.catalog.loadError) {
    setHTML('catalog-pagination', '<button class="btn btn-secondary" id="catalog-load-more">No cargó. Toca para reintentar</button>');
  } else if (State.catalog.hasMore && State.catalog.items.length) {
    setHTML('catalog-pagination', '<button class="btn btn-secondary" id="catalog-load-more">Cargar más productos</button>');
  } else if (State.catalog.items.length) {
    setHTML('catalog-pagination', '<span class="catalog-end">Ya viste todos los productos.</span>');
  } else {
    setHTML('catalog-pagination', '');
  }

  const button = $('catalog-load-more');
  if (button && 'IntersectionObserver' in window) {
    _catalogObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) loadCatalog(false);
    }, { rootMargin: '240px 0px', threshold: 0 });
    _catalogObserver.observe(button);
  }
}

function renderCatalogCats(cats) {
  const catsOnly = cats.filter(c => c !== 'all');
  const ordered  = catsOnly.includes('monedas')
    ? ['monedas', ...catsOnly.filter(c => c !== 'monedas')]
    : catsOnly;
  const all = ['all', ...ordered];
  const labels = { all:'Todos', items:'Items', rangos:'Rangos', monedas:'Monedas', protecciones:'Protecciones', bloques:'Bloques', materiales:'Materiales', herramientas:'Herramientas', comida:'Comida', libros:'Libros', redstone:'Redstone', naturaleza:'Naturaleza', utilidad:'Utilidad' };
  setHTML('category-filters', all.map(c => `<button class="cat-btn${State.catalog.category === c ? ' active' : ''}" data-cat="${c}">${labels[c] || c}</button>`).join(''));
  $('category-filters').querySelectorAll('.cat-btn').forEach(b => b.addEventListener('click', () => { State.catalog.category = b.dataset.cat; loadCatalog(true); }));
}

function renderCatalogItems(items = State.catalog.items, append = false) {
  if (!items.length && !append) {
    setHTML('items-grid', '<p class="empty-state">No hay productos en esta categoria.</p>');
    return;
  }
  const card = cardAvailability();
  const cards = items.map(item => {
    const hasNC   = item.price_coins > 0;
    const hasUSDT = item.price_usdt  > 0;
    const cardUsd = cardPriceUsd(item);
    const direct  = card.enabled && !!item.hotmart_url;
    const hasCard = card.enabled && cardUsd > 0 && (direct || card.hasPackages);
    return `<article class="item-card" data-id="${esc(item.id)}">
      ${item.badge ? `<span class="item-badge">${esc(item.badge)}</span>` : ''}
      <div class="item-card__name">${esc(item.name)}</div>
      ${item.description ? `<p class="item-card__desc">${esc(item.description)}</p>` : ''}
      <div class="item-card__prices">
        ${hasNC   ? `<span class="price-tag price-tag--nc">${fmt(item.price_coins)} NC</span>` : ''}
        ${hasUSDT ? `<span class="price-tag price-tag--usdt">$${item.price_usdt} USDT</span>`  : ''}
        ${hasCard && direct ? `<span class="price-tag price-tag--bob">US$ ${cardUsd.toFixed(2)}</span>` : ''}
      </div>
      <div class="item-card__actions">
        ${hasNC   ? `<button class="btn btn-primary btn-sm btn-buy-nc" data-id="${esc(item.id)}">Comprar con NC</button>`   : ''}
        ${hasUSDT || item.hotmart_url ? `<button class="btn btn-buy-usdt btn-buy-sm" data-id="${esc(item.id)}">Comprar</button>` : ''}
      </div>
    </article>`;
  }).join('');
  if (append) $('items-grid').insertAdjacentHTML('beforeend', cards);
  else setHTML('items-grid', cards);
}

function initCatalogSearch() {
  let db;
  $('search-input').addEventListener('input', e => {
    clearTimeout(db);
    db = setTimeout(() => { State.catalog.search = e.target.value.trim(); loadCatalog(true); }, 350);
  });

  $('items-grid')?.addEventListener('click', e => {
    const buyNC = e.target.closest('.btn-buy-nc');
    if (buyNC) return openBuyNC(buyNC.dataset.id);
    const buy = e.target.closest('.btn-buy-usdt');
    if (buy) return openBuyUnified(buy.dataset.id);
    const buyCard = e.target.closest('.btn-buy-card');
    if (buyCard) return openBuyCard(buyCard.dataset.id);
  });
  $('catalog-pagination')?.addEventListener('click', e => {
    if (e.target.closest('#catalog-load-more')) loadCatalog(false);
  });
}

/* ── Compra NC ──────────────────────────────────────────────────── */
let _buyNC = null;
function openBuyNC(id) {
  if (!State.user) { openLoginModal(); return; }
  if (!sessionVerified()) { requireVerification('gastar NodoCoins'); return; }
  const item = State.catalog.items.find(i => i.id === id);
  if (!item) return;
  _buyNC = id;
  clearFb('buy-nc-feedback');
  setHTML('modal-buy-nc-body', `
    <div class="confirm-row"><span class="confirm-name">${esc(item.name)}</span></div>
    ${item.description ? `<p class="confirm-desc">${esc(item.description)}</p>` : ''}
    <div class="confirm-price">
      <span>Costo</span><span class="price-tag price-tag--nc">${fmt(item.price_coins)} NC</span>
    </div>
    <div class="confirm-balance">
      <span>Tu saldo</span><span>${fmt(State.balance.wallet)} NC</span>
    </div>`);
  openModal('modal-buy-nc');
}
async function confirmBuyNC() {
  if (!_buyNC) return;
  
  // PREVENIR DOBLE CLICK - verificar si ya está procesando
  const btn = $('modal-buy-nc-confirm');
  if (btn.disabled || btn.textContent.includes('Procesando')) return;
  
  // Marcar como procesando INMEDIATAMENTE
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Procesando...';
  
  try {
    await POST('/store/buy-nc', { itemId: _buyNC });
    await refreshBalance(); 
    renderTopbar();
    closeModal('modal-buy-nc'); 
    toast('Compra exitosa'); 
    _buyNC = null;
  } catch (err) { 
    feedback('buy-nc-feedback', err.message, true); 
  } finally { 
    btn.disabled = false; 
    btn.textContent = originalText;
  }
}

/* ── Compra USDT ────────────────────────────────────────────────── */
let _buyUSDT = null;
let _receiptUrl = null; // URL del comprobante ya subido

function openBuyUSDT(id) {
  if (!State.user) { openLoginModal(); return; }
  const item = State.catalog.items.find(i => i.id === id);
  if (!item) return;
  _buyUSDT = id;
  _receiptUrl = null;
  clearFb('buy-usdt-feedback');
  $('usdt-txid').value = '';
  // Reset preview
  $('usdt-receipt-preview').style.display = 'none';
  $('usdt-receipt-placeholder').style.display = 'flex';
  $('usdt-receipt').value = '';

  setHTML('modal-buy-usdt-body', `
    <div class="confirm-row"><span class="confirm-name">${esc(item.name)}</span></div>
    ${item.description ? `<p class="confirm-desc">${esc(item.description)}</p>` : ''}
    <div class="confirm-price">
      <span>Total</span><span class="price-tag price-tag--usdt">$${item.price_usdt} USDT</span>
    </div>`);

  // Cargar info de pago (Binance ID + QR) dinámicamente
  loadUSDTPaymentInfo();
  openModal('modal-buy-usdt');
}

async function loadUSDTPaymentInfo() {
  try {
    // Endpoint público — no requiere auth, cualquier comprador puede verlo
    const cfg = await GET('/admin/config/payment', false);
    const binanceId  = cfg.binance_pay_id || '—';
    const walletType = cfg.binance_wallet  || 'USDT';
    const qrUrl      = cfg.binance_qr_url  || '';

    setHTML('modal-usdt-payment-info', `
      <div class="usdt-payment-info">
        <div class="usdt-payment-info__qr">
          ${qrUrl
            ? `<img src="${esc(qrUrl)}" alt="QR Binance Pay">
               <a class="usdt-payment-info__download" href="${esc(qrUrl)}" download="binance-pay-qr" rel="noopener">
                 <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                 Guardar QR
               </a>`
            : `<div class="usdt-payment-info__qr-placeholder">Sin QR</div>`}
        </div>
        <div class="usdt-payment-info__details">
          <div class="usdt-payment-info__label">Envía el pago a</div>
          <div class="usdt-payment-info__value">${esc(walletType)}</div>
          <div class="usdt-payment-info__label" style="margin-top:8px">Binance Pay ID</div>
          <div class="usdt-payment-info__id" style="font-size:1rem;font-weight:700;color:var(--text-primary)">${esc(binanceId)}</div>
          <div class="usdt-payment-info__label" style="margin-top:8px;font-size:0.75rem;color:#b45309">
            Luego sube tu comprobante y el TxID abajo.
          </div>
        </div>
      </div>`);

    const dl = document.querySelector('#modal-usdt-payment-info .usdt-payment-info__download');
    dl?.addEventListener('click', async (e) => {
      e.preventDefault();
      const url = dl.getAttribute('href');
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error('fetch failed');
        const blob = await res.blob();
        const ext  = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
        const obj  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href = obj;
        a.download = `binance-pay-qr.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(obj), 2000);
      } catch {
        window.location.href = url;
      }
    });
  } catch {
    setHTML('modal-usdt-payment-info', `
      <div class="usdt-payment-info" style="background:rgba(180,83,9,0.06);">
        <div class="usdt-payment-info__details">
          <div class="usdt-payment-info__label">Método de pago</div>
          <div style="font-size:0.82rem;color:var(--text-muted)">Contacta al admin para obtener los datos de pago.</div>
        </div>
      </div>`);
  }
}

function initUSDTReceiptUpload() {
  const area        = $('usdt-receipt-area');
  const input       = $('usdt-receipt');
  const preview     = $('usdt-receipt-preview');
  const placeholder = $('usdt-receipt-placeholder');

  if (!area) return;

  // Click en el área abre el file picker
  area.addEventListener('click', () => input.click());

  // Drag & drop
  area.addEventListener('dragover', e => { e.preventDefault(); area.classList.add('drag-over'); });
  area.addEventListener('dragleave', () => area.classList.remove('drag-over'));
  area.addEventListener('drop', e => {
    e.preventDefault();
    area.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) handleReceiptFile(file);
  });

  input.addEventListener('change', () => {
    if (input.files[0]) handleReceiptFile(input.files[0]);
  });

  function handleReceiptFile(file) {
    const reader = new FileReader();
    reader.onload = e => {
      preview.src = e.target.result;
      preview.style.display = 'block';
      placeholder.style.display = 'none';
    };
    reader.readAsDataURL(file);
  }
}

async function submitUSDT(e) {
  e.preventDefault();
  if (!_buyUSDT) return;
  const txid = $('usdt-txid').value.trim();
  clearFb('buy-usdt-feedback');
  const btn = e.submitter; btn.disabled = true; btn.textContent = 'Enviando...';

  try {
    // 1. Subir comprobante si se seleccionó uno
    const fileInput = $('usdt-receipt');
    if (fileInput.files[0]) {
      feedback('buy-usdt-feedback', 'Subiendo comprobante...');
      const formData = new FormData();
      formData.append('receipt', fileInput.files[0]);
      const uploadRes = await fetch('/api/store/upload-receipt', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${State.token}` },
        body: formData
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.error || 'Error al subir imagen');
      _receiptUrl = uploadData.url;
    }

    // 2. Enviar pedido con txid + receiptImage
    await POST('/store/submit-order', { itemId: _buyUSDT, txid, receiptImage: _receiptUrl || '' });
    closeModal('modal-buy-usdt');
    toast('Pedido enviado. El admin lo revisara pronto.', 'info');
    _buyUSDT = null; _receiptUrl = null;
  } catch (err) {
    feedback('buy-usdt-feedback', err.message, true);
  } finally {
    btn.disabled = false; btn.textContent = 'Enviar pedido';
  }
}

/* ── Compra con tarjeta (Bolivia) ───────────────────────────────── */
let _buyCard = null;

function cardAvailability() {
  const cc = State.cardConfig;
  const enabled = !!(cc && cc.enabled);
  const packages = enabled && Array.isArray(cc.packages) ? cc.packages : [];
  return { enabled, packages, hasPackages: packages.length > 0 };
}

function cardFeeUsd() {
  const cc = State.cardConfig;
  const fee = cc ? Number(cc.fee_usd) : NaN;
  return Number.isFinite(fee) && fee >= 0 ? fee : 0.99;
}

function isCardMethod(m) {
  return m === 'CARD' || m === 'CARD_BOB';
}

function cardPriceUsd(item) {
  const cc = State.cardConfig;
  if (!cc || !cc.enabled) return 0;
  if (Number(item.price_usdt) > 0) {
    return Math.round((Number(item.price_usdt) + cardFeeUsd()) * 100) / 100;
  }
  return 0;
}

function openBuyCard(id) {
  if (!State.user) { openLoginModal(); return; }
  const item = State.catalog.items.find(i => i.id === id);
  if (!item) return;
  const card = cardAvailability();
  if (!card.enabled) { toast('Pago con tarjeta no disponible', 'error'); return; }
  const usd = cardPriceUsd(item);
  if (!(usd > 0)) { toast('Pago con tarjeta no disponible', 'error'); return; }

  const direct = !!item.hotmart_url;
  if (!direct && !card.hasPackages) {
    toast('Aún no hay paquetes de recarga con tarjeta configurados', 'error');
    return;
  }

  _buyCard = direct ? id : null;
  clearFb('buy-card-feedback');
  $('card-email').value = '';

  if (direct) {
    setText('modal-buy-card-title', 'Comprar con tarjeta 💳');
    setHTML('modal-buy-card-body', `
      <div class="confirm-row"><span class="confirm-name">${esc(item.name)}</span></div>
      ${item.description ? `<p class="confirm-desc">${esc(item.description)}</p>` : ''}
      <div class="confirm-price">
        <span>Total a pagar</span><span class="price-tag price-tag--bob">US$ ${usd.toFixed(2)}</span>
      </div>`);
  } else {
    setText('modal-buy-card-title', 'Recargar NC con tarjeta 💳');
    const needed = Number(item.price_coins) || 0;
    const packages = card.packages;
    let defaultId = packages[0]?.id;
    if (needed > 0) {
      const match = packages.find(p => Number(p.give_coins) >= needed);
      defaultId = match ? match.id : packages[packages.length - 1]?.id;
    }
    const maxGive = Math.max(0, ...packages.map(p => Number(p.give_coins) || 0));
    const shortfall = needed > 0 && maxGive < needed;
    const opts = packages.map(p => {
      const price = Number(p.price_usd) > 0 ? `US$ ${Number(p.price_usd).toFixed(2)}` : '—';
      return `<option value="${esc(p.id)}"${p.id === defaultId ? ' selected' : ''}>${esc(p.name)} — ${price}</option>`;
    }).join('');
    setHTML('modal-buy-card-body', `
      <div class="confirm-row"><span class="confirm-name">${esc(item.name)}</span></div>
      ${needed > 0 ? `<p class="confirm-desc">Este artículo cuesta ${fmt(needed)} NC. Recarga Nodocoins con tarjeta y luego cómpralo con NC; lo que sobre queda en tu billetera.</p>` : ''}
      <label for="card-package-select">Paquete de Nodocoins a recargar</label>
      <select id="card-package-select">${opts}</select>
      ${shortfall ? `<p class="form-help" style="font-size:0.78rem;color:#b45309;margin-top:-2px;">El paquete más grande no alcanza para este artículo; puedes recargar varias veces o pagar con USDT.</p>` : ''}
      <p class="form-help" style="font-size:0.78rem;color:var(--text-muted);margin-top:-2px;">
        Los NC se acreditan automáticamente en tu billetera cuando se confirma el pago.
      </p>`);
  }
  openModal('modal-buy-card');
}

async function submitCard(e) {
  e.preventDefault();
  const select = $('card-package-select');
  const itemId = select ? select.value : _buyCard;
  if (!itemId) return;
  clearFb('buy-card-feedback');
  const email = $('card-email').value.trim();
  const btn = $('card-pay-btn');
  if (btn.disabled) return;
  btn.disabled = true;
  btn.textContent = 'Conectando con el pago seguro...';
  try {
    const d = await POST('/payments/card/create', { itemId, email });
    if (!d.checkoutUrl) throw new Error('El pago no devolvió una URL de pago');
    const url = new URL(d.checkoutUrl, window.location.origin);
    if (!/^https?:$/.test(url.protocol)) throw new Error('URL de pago inválida');
    closeModal('modal-buy-card');
    toast('Redirigiendo al pago seguro...', 'info');
    window.location.href = url.href;
  } catch (err) {
    feedback('buy-card-feedback', err.message, true);
    btn.disabled = false;
    btn.textContent = 'Comprar con tarjeta 💳';
  }
}

async function handleCardReturn() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('pago') !== 'card') return;
  const orderId = params.get('order');
  if (!orderId) return;
  window.history.replaceState(null, '', window.location.pathname);
  if (!State.user) { toast('Inicia sesión para ver el estado de tu pago', 'info'); return; }

  toast('Verificando tu pago con tarjeta...', 'info');
  for (let i = 0; i < 10; i++) {
    try {
      const d = await GET(`/payments/card/status/${encodeURIComponent(orderId)}`);
      if (d.status === 'PAID') {
        toast(`Pago aprobado: ${d.itemTitle || 'compra'} (US$ ${Number(d.amountUsd || 0).toFixed(2)})`, 'success');
        await refreshBalance();
        renderTopbar();
        return;
      }
      if (d.status === 'FAILED' || d.status === 'CANCELLED') {
        toast('El pago no se completó.', 'error');
        return;
      }
    } catch {}
    await new Promise(r => setTimeout(r, 2500));
  }
  toast('Pago pendiente de confirmación. Se acreditará automáticamente al confirmarse.', 'info');
}

/* ── COMPRA UNIFICADA ──────────────────────────────────────────────── */
let _buyUnified = null;

function openBuyUnified(id) {
  if (!State.user) { openLoginModal(); return; }
  const item = State.catalog.items.find(i => i.id === id);
  if (!item) return;

  _buyUnified = id;
  _receiptUrl = null;
  clearFb('buy-unified-feedback');

  const card = cardAvailability();
  const hotmartUrl = String(item.hotmart_url || '').trim();
  let hasHotmart = false;
  try { hasHotmart = /^https?:$/.test(new URL(hotmartUrl).protocol); } catch { hasHotmart = false; }
  const hasUSDT = Number(item.price_usdt) > 0;
  const cardTotal = hasUSDT ? Math.round((Number(item.price_usdt) + cardFeeUsd()) * 100) / 100 : 0;
  const hasPackagesCard = card.enabled && hasUSDT && card.hasPackages;
  // El link de Hotmart se muestra siempre que el producto lo tenga, aunque la config de tarjeta esté deshabilitada.
  const cardAvailable = hasHotmart || hasPackagesCard;
  const cardTracked = card.enabled && hasUSDT && (hasHotmart || card.hasPackages);

  if (!hasUSDT && !cardAvailable) {
    _buyUnified = null;
    toast('Este artículo no tiene un método de pago disponible', 'error');
    return;
  }

  setHTML('modal-buy-unified-body', `
    <form id="unified-form" class="modal-form" novalidate>
      <div class="unified-payment-options">

        <!-- Opción 1: Binance Pay / USDT -->
        ${hasUSDT ? `
        <div class="up-option up-binance">
          <div class="up-option-header">
            <span class="up-option-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="1" y="4" width="22" height="20" rx="2" ry="2"/>
                <circle cx="8.5" cy="8.5" r="1.5"/>
                <line x1="21" y1="12" x2="15" y2="12"/>
                <line x1="21" y1="18" x2="15" y2="18"/>
              </svg>
            </span>
            <span class="up-option-title">Binance Pay / USDT</span>
            <span class="up-option-total">$${esc(item.price_usdt)} USDT</span>
          </div>
          <div class="up-option-body">
            <div class="up-qr-wrapper" id="up-binance-qr-wrap">
              <div class="up-qr-placeholder">Cargando QR...</div>
            </div>
            <div class="up-binance-info">
              <div class="up-info-row">
                <span class="up-info-label">Red / Billetera</span>
                <span class="up-info-value" id="up-binance-wallet">—</span>
              </div>
              <div class="up-info-row">
                <span class="up-info-label">Binance Pay ID</span>
                <span class="up-info-value" id="up-binance-pay-id">—</span>
              </div>
              <a href="#" id="up-download-qr" class="up-download-qr" download="binance-pay-qr" hidden>Descargar QR</a>
            </div>
          </div>
        </div>` : ''}

        <!-- Opción 2: Tarjeta / Hotmart -->
        ${cardAvailable ? `
        <div class="up-option up-card">
          <div class="up-option-header">
            <span class="up-option-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="1" y="4" width="22" height="16" rx="2" ry="2"/>
                <line x1="1" y1="10" x2="23" y2="10"/>
              </svg>
            </span>
            <span class="up-option-title">${hasHotmart ? 'Tarjeta / Hotmart' : 'Recargar con tarjeta'}</span>
            ${cardTotal > 0 ? `<span class="up-option-total">US$ ${cardTotal.toFixed(2)}</span>` : ''}
          </div>
          <div class="up-option-body">
            <p class="up-option-text">Paga de forma segura con tarjeta a través de Hotmart. Tu compra se acredita automáticamente al confirmarse el pago.</p>
            ${cardTracked
              ? `<button type="button" class="btn btn-card btn-full" id="up-card-pay-btn">${hasHotmart ? 'Pagar con tarjeta / Hotmart' : 'Recargar con tarjeta 💳'}</button>`
              : `<a href="${esc(hotmartUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-card btn-full" id="up-hotmart-link">Pagar en Hotmart</a>`}
          </div>
        </div>` : ''}

        <!-- Opción 3: Subir comprobante -->
        ${hasUSDT ? `
        <div class="up-option up-receipt">
          <div class="up-option-header">
            <span class="up-option-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="17 8 12 3 7 8"/>
                <line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
            </span>
            <span class="up-option-title">Ya pagué: subir comprobante</span>
          </div>
          <div class="up-option-body">
            <div class="file-upload-area" id="unified-receipt-area">
              <input type="file" id="unified-receipt-img" accept="image/jpeg,image/png,image/gif,image/webp" style="display:none;" />
              <div class="file-upload-placeholder" id="unified-receipt-placeholder">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                <span>Toca para subir comprobante</span>
                <span class="file-upload-hint">JPG, PNG, GIF, WEBP · máx 10 MB</span>
              </div>
              <img id="unified-receipt-preview" class="file-upload-preview" style="display:none;" alt="Vista previa del comprobante" />
            </div>
            <div class="up-field">
              <label for="unified-receipt-txid">Referencia / TxID</label>
              <input type="text" id="unified-receipt-txid" placeholder="Ej: TX123456ABCDEF" autocomplete="off" />
            </div>
            <div id="buy-unified-feedback" class="form-feedback" aria-live="polite"></div>
          </div>
        </div>` : ''}

      </div>

      ${hasUSDT ? `<button type="submit" class="btn btn-primary btn-full" id="unified-submit-btn">Enviar pedido</button>` : ''}
    </form>`);

  $('unified-form')?.addEventListener('submit', submitUnified);
  $('up-card-pay-btn')?.addEventListener('click', () => {
    closeModal('modal-buy-unified');
    openBuyCard(id);
  });

  openModal('modal-buy-unified');
  initUnifiedReceiptUpload();
  if (hasUSDT) loadUnifiedPaymentInfo(); // Cargar QR Binance
}

/* ── Cargar datos de pago Binance para el modal unificado ────────── */
async function loadUnifiedPaymentInfo() {
  const qrWrap   = $('up-binance-qr-wrap');
  const walletEl = $('up-binance-wallet');
  const idEl     = $('up-binance-pay-id');
  const dl       = $('up-download-qr');
  try {
    const cfg = await GET('/admin/config/payment', false);
    const qrUrl = cfg.binance_qr_url || '';
    if (walletEl) walletEl.textContent = cfg.binance_wallet || 'USDT';
    if (idEl) idEl.textContent = cfg.binance_pay_id || 'Contacta al admin';
    if (qrWrap) {
      qrWrap.innerHTML = qrUrl
        ? `<img src="${esc(qrUrl)}" alt="QR Binance Pay" class="up-qr">`
        : `<div class="up-qr-placeholder">QR no disponible</div>`;
    }
    if (dl && qrUrl) { dl.href = qrUrl; dl.hidden = false; }
  } catch {
    if (qrWrap) qrWrap.innerHTML = `<div class="up-qr-placeholder">No disponible</div>`;
    if (idEl) idEl.textContent = 'Contacta al admin';
  }
}

/* ── Subir recibo unificado ──────────────────────────────────────── */
function initUnifiedReceiptUpload() {
  const area        = $('unified-receipt-area') || $('unified-receipt-placeholder');
  const input       = $('unified-receipt-img');
  const preview     = $('unified-receipt-preview');
  const placeholder = $('unified-receipt-placeholder');

  if (!area || !input) return;

  area.addEventListener('click', e => {
    if (e.target === input) return; // evitar bucle al abrir el selector
    input.click();
  });

  area.addEventListener('dragover', e => { e.preventDefault(); area.classList.add('drag-over'); });
  area.addEventListener('dragleave', () => area.classList.remove('drag-over'));
  area.addEventListener('drop', e => {
    e.preventDefault();
    area.classList.remove('drag-over');
    const file = e.dataTransfer?.files[0];
    if (file) handleUnifiedReceiptFile(file);
  });

  input.addEventListener('change', () => {
    if (input.files[0]) handleUnifiedReceiptFile(input.files[0]);
  });

  function handleUnifiedReceiptFile(file) {
    if (!/^image\//.test(file.type)) {
      feedback('buy-unified-feedback', 'Solo se permiten imágenes (JPG, PNG, GIF, WEBP).', true);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      feedback('buy-unified-feedback', 'La imagen supera el máximo de 10 MB.', true);
      return;
    }
    const reader = new FileReader();
    reader.onload = e => {
      if (preview) { preview.src = e.target.result; preview.style.display = 'block'; }
      if (placeholder) placeholder.style.display = 'none';
    };
    reader.readAsDataURL(file);
  }
}

/* ── Submit orden unificada ──────────────────────────────────────── */
async function submitUnified(e) {
  e.preventDefault();
  if (!_buyUnified) return;
  const txid = $('unified-receipt-txid')?.value.trim() || '';
  const fileInput = $('unified-receipt-img');
  const file = fileInput?.files?.[0];
  clearFb('buy-unified-feedback');
  if (!txid && !file) {
    feedback('buy-unified-feedback', 'Ingresa el TxID o sube un comprobante de pago.', true);
    return;
  }
  const btn = e.submitter || $('unified-submit-btn');
  if (btn) {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Enviando...';
  }

  try {
    // 1. Subir comprobante si se seleccionó uno
    if (file) {
      feedback('buy-unified-feedback', 'Subiendo comprobante...');
      const formData = new FormData();
      formData.append('receipt', file);
      const uploadRes = await fetch('/api/store/upload-receipt', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${State.token}` },
        body: formData
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.error || uploadData.message || 'Error al subir imagen');
      _receiptUrl = uploadData.url;
    }

    // 2. Enviar pedido con txid + receiptImage
    await POST('/store/submit-order', { itemId: _buyUnified, txid, receiptImage: _receiptUrl || '' });
    closeModal('modal-buy-unified');
    toast('Pedido enviado. El admin lo revisará pronto.', 'info');
    _buyUnified = null; _receiptUrl = null;
  } catch (err) {
    feedback('buy-unified-feedback', err.message, true);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Enviar pedido'; }
  }
}

/* ── ECONOMÍA ───────────────────────────────────────────────────── */
async function loadEconomy() {
  await refreshBalance(); renderTopbar();
  setText('econ-wallet', `${fmt(State.balance.wallet)} NC`);
  setText('econ-bank',   `${fmt(State.balance.bank)} NC`);
  setText('econ-total-label', `Total: ${fmt(State.balance.wallet + State.balance.bank)} NC`);
  loadTx();
}

let _txType = 'all';
async function loadTx(page = 1) {
  State.economy.txPage = page;
  setHTML('tx-list', '<p class="empty-state">Cargando...</p>');
  try {
    const d   = await GET(`/wallet/transactions?page=${page}&limit=20`);
    let txs   = d.transactions || [];
    if (_txType !== 'all') txs = txs.filter(t => t.type && t.type.startsWith(_txType));
    if (!txs.length) { setHTML('tx-list', '<p class="empty-state">Sin transacciones.</p>'); return; }
    setHTML('tx-list', txs.map(tx => {
      const currentUser = State.user?.username?.toLowerCase();
      const credit = tx.to_user?.toLowerCase() === currentUser || ['BONUS','BANK_WITHDRAW'].includes(tx.type);
      const counterparty = tx.type === 'TRANSFER'
        ? (tx.from_user?.toLowerCase() === currentUser ? `A ${tx.to_user}` : `De ${tx.from_user}`)
        : `${tx.from_user} → ${tx.to_user}`;
      return `<div class="tx-row">
        <div class="tx-row__meta">
          <span class="tx-row__label">${esc(tx.note || tx.type)}</span>
          <span class="tx-row__party">${esc(counterparty)}</span>
          <span class="tx-row__date">${fmtDate(tx.created_at)}</span>
        </div>
        <span class="tx-row__amount ${credit ? 'tx-row__amount--credit' : 'tx-row__amount--debit'}">
          ${credit ? '+' : '-'}${fmt(tx.amount)} NC
        </span>
      </div>`;
    }).join(''));
    if (d.total > 20) renderPagination('tx-pagination', page, Math.ceil(d.total / 20), n => loadTx(n));
  } catch (err) { setHTML('tx-list', `<p class="empty-state">Error: ${esc(err.message)}</p>`); }
}

function initEconomy() {
  $('btn-to-bank')?.addEventListener('click',   () => openWalletAction('deposit'));
  $('btn-from-bank')?.addEventListener('click', () => openWalletAction('withdraw'));

  $('transfer-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    clearFb('transfer-feedback');
    const to = $('transfer-to').value.trim();
    const am = parseInt($('transfer-amount').value, 10);
    if (!to || !am) return;
    if (!sessionVerified()) { requireVerification('transferir NodoCoins'); return; }
    try {
      await POST('/wallet/transfer-web', { toUser: to, amount: am });
      await refreshBalance(); renderTopbar();
      $('transfer-to').value = ''; $('transfer-amount').value = '';
      setText('econ-wallet', `${fmt(State.balance.wallet)} NC`);
      setText('econ-total-label', `Total: ${fmt(State.balance.wallet + State.balance.bank)} NC`);
      feedback('transfer-feedback', `Enviados ${fmt(am)} NC a ${to}`);
      loadTx();
    } catch (err) { feedback('transfer-feedback', err.message, true); }
  });

  // filtros de tipo
  $('tx-type-filter')?.querySelectorAll('.tab-btn').forEach(b => {
    b.addEventListener('click', () => {
      $('tx-type-filter').querySelectorAll('.tab-btn').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      _txType = b.dataset.type;
      loadTx(1);
    });
  });
}

/* ── Modal mover banco ──────────────────────────────────────────── */
let _walletAction = null;
function openWalletAction(action) {
  _walletAction = action;
  clearFb('wallet-action-feedback');
  $('wallet-action-amount').value = '';
  setText('modal-wallet-action-title', action === 'deposit' ? 'Mover al banco' : 'Retirar del banco');
  setText('wallet-action-label', action === 'deposit'
    ? `Cuanto depositar al banco (tienes ${fmt(State.balance.wallet)} NC en mano)`
    : `Cuanto retirar del banco (tienes ${fmt(State.balance.bank)} NC en banco)`);
  openModal('modal-wallet-action');
}
async function submitWalletAction(e) {
  e.preventDefault();
  const amount = parseInt($('wallet-action-amount').value, 10);
  if (!amount || amount < 1) return;
  clearFb('wallet-action-feedback');
  if (!sessionVerified()) { closeModal('modal-wallet-action'); requireVerification('mover NodoCoins'); return; }
  const btn = e.submitter; btn.disabled = true;
  try {
    const ep = _walletAction === 'deposit' ? '/wallet/deposit-bank' : '/wallet/withdraw-bank';
    await POST(ep, { amount });
    await refreshBalance(); renderTopbar();
    closeModal('modal-wallet-action');
    setText('econ-wallet', `${fmt(State.balance.wallet)} NC`);
    setText('econ-bank',   `${fmt(State.balance.bank)} NC`);
    setText('econ-total-label', `Total: ${fmt(State.balance.wallet + State.balance.bank)} NC`);
    toast(`Operacion exitosa`);
    loadTx();
  } catch (err) { feedback('wallet-action-feedback', err.message, true); }
  finally { btn.disabled = false; }
}

/* ── MIS PEDIDOS ────────────────────────────────────────────────── */
async function loadOrders(page = 1) {
  setHTML('orders-list', '<p class="empty-state">Cargando...</p>');
  try {
    const d = await GET(`/orders?page=${page}`);
    const orders = d.orders || [];
    if (!orders.length) { setHTML('orders-list', '<p class="empty-state">Aun no tienes pedidos.</p>'); return; }
    setHTML('orders-list', orders.map(o => `
      <div class="order-card">
        <div class="order-card__info">
          <span class="order-card__name">${esc(o.item_title || o.item_id)}</span>
          <span class="order-card__meta">${isCardMethod(o.payment_method) ? `US$ ${Number(o.amount_bob || 0).toFixed(2)} tarjeta` : (o.price_usdt ? `$${o.price_usdt} USDT` : `${fmt(o.price_coins)} NC`)} · ${fmtDate(o.created_at)}</span>
          ${o.admin_note ? `<span class="order-card__note">${esc(o.admin_note)}</span>` : ''}
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          ${statusBadge(o.status)}
          ${o.status === 'APPROVED' ? `<button class="btn btn-ghost btn-sm" style="font-size:0.78rem;color:var(--danger)" data-report-order="${esc(o.id)}" data-report-title="${esc(o.item_title || o.item_id)}">Reportar problema</button>` : ''}
        </div>
      </div>`).join(''));
    document.querySelectorAll('[data-report-order]').forEach(b => b.addEventListener('click', () =>
      openReportIssueModal(b.dataset.reportTitle, null)
    ));
    if (d.total > 10) renderPagination('orders-pagination', page, Math.ceil(d.total / 10), n => loadOrders(n));
  } catch (err) { setHTML('orders-list', `<p class="empty-state">Error: ${esc(err.message)}</p>`); }
}

/* ── MI PERFIL ──────────────────────────────────────────────────── */
async function loadProfile() {
  const u = State.user;
  if (!u) return;

  const name = u.display_name || u.username;
  setHTML('profile-avatar-card', `
    <div class="profile-avatar-wrap" style="cursor:pointer;position:relative;" id="profile-avatar-clickable" title="Haz clic para cambiar tu foto">
      ${avatar(name, u.avatar, 80)}
      <div style="position:absolute;bottom:0;right:0;background:#7C3AED;border-radius:50%;width:28px;height:28px;display:flex;align-items:center;justify-content:center;border:3px solid white;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
      </div>
    </div>
    <div class="profile-name-big">${esc(name)}</div>
    <div class="profile-username">@${esc(u.username)}</div>
    <div class="profile-stats">
      <div class="profile-stat"><span class="profile-stat__val">${fmt(State.balance.wallet)}</span><span class="profile-stat__label">En mano</span></div>
      <div class="profile-stat"><span class="profile-stat__val">${fmt(State.balance.bank)}</span><span class="profile-stat__label">En banco</span></div>
    </div>
    ${sessionVerified()
      ? '<div class="profile-linked-badge">Sesión verificada — puedes gastar NC</div>'
      : '<div class="profile-linked-badge" style="background:#b45309">Sin verificar — usa /link para gastar NodoCoins</div>'}
  `);
  
  // Hacer el avatar clickeable para subir foto
  $('profile-avatar-clickable')?.addEventListener('click', () => {
    $('edit-avatar-file').click();
  });

  setHTML('profile-info-card', `
    <div class="profile-info-row"><span>Usuario</span><strong>${esc(u.username)}</strong></div>
    <div class="profile-info-row"><span>Nombre</span><strong>${esc(name)}</strong></div>
    <div class="profile-info-row"><span>Miembro desde</span><strong>${fmtDate(u.created_at).split(',')[0]}</strong></div>
    <div class="profile-info-row"><span>Ultima actividad</span><strong>${fmtDate(u.last_active)}</strong></div>
    ${u.is_admin ? '<div class="profile-info-row"><span>Rol</span><strong>Administrador</strong></div>' : ''}
  `);

  // prefill edit form
  const dn = $('edit-display-name');
  if (dn) dn.value = u.display_name || '';

  // link status
  if (sessionVerified()) {
    setHTML('link-status', `<p class="link-ok">Vinculado como <strong>${esc(name)}</strong></p>`);
  } else {
    setHTML('link-status', `
      <p class="link-hint">Verifica tu cuenta con <strong>/link</strong> para gastar NodoCoins. Comprar NC o USDT no requiere verificación.</p>
      <button class="btn btn-primary btn-sm" id="btn-gen-link">Verificar mi cuenta</button>`);
    $('btn-gen-link')?.addEventListener('click', startVerification);
  }
}

async function genLinkCode() {
  const btn = $('btn-gen-link'); btn.disabled = true;
  try {
    const d = await POST('/auth/generate-link-code', {});
    const exp = new Date(d.expiresAt).toLocaleTimeString('es', { hour:'2-digit', minute:'2-digit' });
    setHTML('link-code-result', `
      <div class="link-code-display" style="margin-top:14px">
        <code class="link-command">/link ${esc(d.code)}</code>
      </div>
      <p class="link-expires-note">Expira a las ${exp}</p>`);
    btn.textContent = 'Regenerar codigo';
  } catch (err) { toast(err.message, 'error'); }
  finally { btn.disabled = false; }
}

function initProfileEdit() {
  // Cuando se selecciona archivo, subirlo automáticamente
  $('edit-avatar-file')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!sessionVerified()) { e.target.value = ''; requireVerification('cambiar tu foto de perfil'); return; }
    
    clearFb('profile-edit-feedback');
    feedback('profile-edit-feedback', 'Subiendo foto...');
    
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      
      const uploadRes = await fetch('/api/users/profile/upload-avatar', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${State.token}` },
        body: formData
      });
      
      if (!uploadRes.ok) {
        const err = await uploadRes.json();
        throw new Error(err.error || 'Error al subir la imagen');
      }
      
      const uploadData = await uploadRes.json();
      State.user = uploadData.user;
      saveSession(State.token, uploadData.user);
      
      renderNav(); renderTopbar();
      loadProfile();
      feedback('profile-edit-feedback', '¡Foto actualizada!');
      toast('Foto de perfil actualizada', 'success');
    } catch (err) {
      feedback('profile-edit-feedback', err.message, true);
      toast(err.message, 'error');
    }
  });

  $('profile-edit-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    clearFb('profile-edit-feedback');
    const display_name = $('edit-display-name').value.trim();
    const btn = e.submitter; btn.disabled = true;
    if (!sessionVerified()) { btn.disabled = false; requireVerification('editar tu perfil'); return; }
    
    try {
      if (!display_name) {
        feedback('profile-edit-feedback', 'No hay cambios para guardar');
        return;
      }
      
      const body = { display_name };
      const d = await PATCH('/users/profile', body);
      State.user = d.user;
      saveSession(State.token, d.user);
      
      renderNav(); renderTopbar();
      loadProfile();
      feedback('profile-edit-feedback', 'Perfil actualizado');
      toast('Nombre actualizado', 'success');
    } catch (err) { 
      feedback('profile-edit-feedback', err.message, true); 
    } finally { 
      btn.disabled = false; 
    }
  });
}

/* ── JUGADORES ──────────────────────────────────────────────────── */
async function loadPlayers() {
  setHTML('players-results', '<p class="empty-state">Cargando jugadores...</p>');
  const input = $('players-search');
  if (input) input.value = '';
  
  // Cargar todos los jugadores por defecto (usando leaderboard)
  try {
    const d = await GET('/users/leaderboard?limit=50', false);
    const users = d.leaderboard || [];
    if (!users.length) { 
      setHTML('players-results', '<p class="empty-state">No hay jugadores registrados.</p>'); 
      return; 
    }
    renderPlayersList(users);
  } catch (err) { 
    setHTML('players-results', `<p class="empty-state">Error al cargar jugadores: ${esc(err.message)}</p>`); 
  }
}

function renderPlayersList(users) {
  setHTML('players-results', `<div class="players-grid">${users.map(u => `
    <div class="player-card" data-username="${esc(u.username)}">
      <div class="player-card__avatar">${avatar(u.display_name || u.username, u.avatar, 42)}</div>
      <div class="player-card__info">
        <span class="player-card__name">${esc(u.display_name || u.username)}</span>
        <span class="player-card__user">@${esc(u.username)}</span>
      </div>
      <div class="player-card__stats">
        <span>${fmt(u.wallet)} NC</span>
      </div>
    </div>`).join('')}</div>`);
  document.querySelectorAll('.player-card').forEach(c => c.addEventListener('click', () => openPlayerProfile(c.dataset.username)));
}

function initPlayersSearch() {
  let db;
  $('players-search')?.addEventListener('input', e => {
    clearTimeout(db);
    const q = e.target.value.trim();
    if (!q) { 
      loadPlayers(); // Recargar lista completa si se borra la búsqueda
      return; 
    }
    db = setTimeout(() => doSearchPlayers(q), 350);
  });
}

async function doSearchPlayers(q) {
  setHTML('players-results', '<p class="empty-state">Buscando...</p>');
  try {
    const d = await GET(`/users/search?q=${encodeURIComponent(q)}`, false);
    const users = d.users || [];
    if (!users.length) { setHTML('players-results', '<p class="empty-state">Sin resultados.</p>'); return; }
    renderPlayersList(users);
  } catch (err) { setHTML('players-results', `<p class="empty-state">Error: ${esc(err.message)}</p>`); }
}

async function openPlayerProfile(username) {
  setText('modal-player-profile-title', username);
  setHTML('modal-player-profile-body', '<p class="empty-state">Cargando...</p>');
  openModal('modal-player-profile');
  try {
    const d = await GET(`/users/profile/${encodeURIComponent(username)}`, false);
    const u = d.user;
    const name = u.display_name || u.username;
    setHTML('modal-player-profile-body', `
      <div class="modal-player-header">
        ${avatar(name, u.avatar, 60)}
        <div>
          <div class="modal-player-name">${esc(name)}</div>
          <div class="modal-player-user">@${esc(u.username)}</div>
        </div>
      </div>
      <div class="modal-player-stats">
        <div class="modal-player-stat"><span>NC en mano</span><strong>${fmt(u.wallet)}</strong></div>
        <div class="modal-player-stat"><span>NC en banco</span><strong>${fmt(u.bank)}</strong></div>
        <div class="modal-player-stat"><span>Total NC</span><strong>${fmt(u.wallet + u.bank)}</strong></div>
        <div class="modal-player-stat"><span>MC vinculado</span><strong>${u.linked ? 'Si' : 'No'}</strong></div>
      </div>`);
  } catch { setHTML('modal-player-profile-body', '<p class="empty-state">No se pudo cargar el perfil.</p>'); }
}

/* ── LEADERBOARD ────────────────────────────────────────────────── */
async function loadLeaderboard() {
  setHTML('leaderboard-list', '<p class="empty-state">Cargando...</p>');
  try {
    const d = await GET('/users/leaderboard?limit=30', false);
    const lb = d.leaderboard || [];
    if (!lb.length) { setHTML('leaderboard-list', '<p class="empty-state">Sin datos.</p>'); return; }
    setHTML('leaderboard-list', lb.map((u, i) => {
      const name  = u.display_name || u.username;
      const total = (u.wallet || 0) + (u.bank || 0);
      const medal = i === 0 ? 'rank-gold' : i === 1 ? 'rank-silver' : i === 2 ? 'rank-bronze' : '';
      return `<div class="lb-row${medal ? ' ' + medal : ''}" data-username="${esc(u.username)}">
        <span class="lb-rank">${i + 1}</span>
        <div class="lb-avatar">${avatar(name, u.avatar, 36)}</div>
        <div class="lb-info">
          <span class="lb-name">${esc(name)}</span>
          <span class="lb-user">@${esc(u.username)}</span>
        </div>
        <span class="lb-amount">${fmt(total)} NC</span>
      </div>`;
    }).join(''));
    document.querySelectorAll('.lb-row').forEach(r => r.addEventListener('click', () => openPlayerProfile(r.dataset.username)));
  } catch (err) { setHTML('leaderboard-list', `<p class="empty-state">Error: ${esc(err.message)}</p>`); }
}

/* ── BUZÓN ──────────────────────────────────────────────────────── */
async function loadInbox(page = 1) {
  setHTML('inbox-list', '<p class="empty-state">Cargando...</p>');
  try {
    const d = await GET(`/users/inbox?page=${page}&limit=20`);
    State.inbox.unread = d.unread ?? 0;
    renderNav(); // actualizar badge
    const msgs = d.messages || [];
    if (!msgs.length) { setHTML('inbox-list', '<p class="empty-state">Buzon vacio.</p>'); return; }
    setHTML('inbox-list', msgs.map(m => `
      <div class="inbox-msg${m.read_at ? '' : ' inbox-msg--unread'}" data-id="${esc(m.id)}">
        <div class="inbox-msg__header">
          <span class="inbox-msg__from">${esc(m.from_user)}</span>
          <span class="inbox-msg__date">${fmtDate(m.created_at)}</span>
        </div>
        ${m.subject ? `<div class="inbox-msg__subject">${esc(m.subject)}</div>` : ''}
        <div class="inbox-msg__body">${esc(m.body || '')}</div>
        ${(m.ref_type === 'DELIVERY' || m.ref_type === 'ORDER') ? `
          <div style="margin-top:6px;">
            <button class="btn btn-ghost btn-sm" style="font-size:0.75rem;color:var(--danger)"
              data-report-inbox="${esc(m.subject || 'Artículo')}" data-report-ref="${esc(m.ref_id || '')}">
              Reportar problema
            </button>
          </div>` : ''}
      </div>`).join(''));
    document.querySelectorAll('.inbox-msg').forEach(m => m.addEventListener('click', async () => {
      if (m.classList.contains('inbox-msg--unread')) {
        m.classList.remove('inbox-msg--unread');
        try { await POST(`/users/inbox/${m.dataset.id}/read`, {}); State.inbox.unread = Math.max(0, State.inbox.unread - 1); renderNav(); } catch { /* silent */ }
      }
    }));
    // Botones reportar en buzón (no propagar al click del mensaje)
    document.querySelectorAll('[data-report-inbox]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      openReportIssueModal(b.dataset.reportInbox, b.dataset.reportRef);
    }));
    if (d.total > 20) renderPagination('inbox-pagination', page, Math.ceil(d.total / 20), n => loadInbox(n));
  } catch (err) { setHTML('inbox-list', `<p class="empty-state">Error: ${esc(err.message)}</p>`); }
}

function initInbox() {
  $('btn-mark-all-read')?.addEventListener('click', async () => {
    try {
      await POST('/users/inbox/read-all', {});
      State.inbox.unread = 0; renderNav();
      document.querySelectorAll('.inbox-msg--unread').forEach(m => m.classList.remove('inbox-msg--unread'));
      toast('Todo marcado como leido');
    } catch (err) { toast(err.message, 'error'); }
  });
}

/* ── Modal reportar problema (usuario) ──────────────────────────── */
function openReportIssueModal(itemTitle, deliveryId) {
  $('report-issue-item-title').value   = itemTitle || '';
  $('report-issue-delivery-id').value  = deliveryId || '';
  $('report-issue-note').value         = '';
  clearFb('report-issue-feedback');
  openModal('modal-report-issue');
}

function initReportIssueModal() {
  $('modal-report-issue-close')?.addEventListener('click', () => closeModal('modal-report-issue'));
  $('report-issue-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    clearFb('report-issue-feedback');
    const itemTitle  = $('report-issue-item-title').value;
    const deliveryId = $('report-issue-delivery-id').value;
    const note       = $('report-issue-note').value.trim();
    const btn = e.submitter; btn.disabled = true;
    try {
      await POST('/users/report-issue', { itemTitle, deliveryId, note });
      closeModal('modal-report-issue');
      toast('Reclamo enviado. El admin te notificará pronto.', 'info');
    } catch (err) { feedback('report-issue-feedback', err.message, true); }
    finally { btn.disabled = false; }
  });
}

/* ── ADMIN: estadísticas ────────────────────────────────────────── */
async function loadStats() {
  setHTML('stats-grid', '<p class="empty-state">Cargando...</p>');
  try {
    const [statsRes, cfgRes] = await Promise.all([
      GET('/admin/stats'),
      GET('/admin/config'),
    ]);
    const s   = statsRes.stats || {};
    const cfg = cfgRes.config  || {};

    setHTML('stats-grid', [
      ['Jugadores', s.totalUsers],
      ['MC vinculados', s.linkedUsers],
      ['Productos', s.storeItems],
      ['Pedidos pendientes', s.pendingOrders],
      ['Entregas pendientes', s.pendingDeliveries],
      ['NC en circulacion', fmt(s.ncCirculating)],
    ].map(([label, val]) => `
      <div class="stat-card">
        <span class="stat-card__value">${val ?? '—'}</span>
        <span class="stat-card__label">${label}</span>
      </div>`).join(''));

    // Preview config Binance
    const qrUrl     = cfg.binance_qr_url  || '';
    const payId     = cfg.binance_pay_id  || '—';
    const walletTyp = cfg.binance_wallet  || 'USDT';
    setHTML('binance-config-preview', `
      ${qrUrl ? `<img src="${esc(qrUrl)}" alt="QR Binance">` : '<span style="color:var(--text-muted);font-size:0.82rem">Sin QR configurado</span>'}
      <div class="binance-config-preview__info">
        <div>Binance Pay ID: <strong>${esc(payId)}</strong></div>
        <div>Billetera: <strong>${esc(walletTyp)}</strong></div>
      </div>`);

    // Prefill modal config
    $('binance-pay-id-input').value  = cfg.binance_pay_id  || '';
    $('binance-wallet-input').value  = cfg.binance_wallet  || '';
    if (qrUrl) {
      $('binance-qr-preview').src = qrUrl;
      $('binance-qr-preview').style.display = 'block';
      $('binance-qr-placeholder').style.display = 'none';
    }
  } catch (err) { setHTML('stats-grid', `<p class="empty-state">Error: ${esc(err.message)}</p>`); }
}

function initBinanceConfig() {
  // Abrir modal
  $('btn-open-binance-config')?.addEventListener('click', () => openModal('modal-binance-config'));
  $('modal-binance-config-close')?.addEventListener('click', () => closeModal('modal-binance-config'));

  // Click en área del QR
  const qrArea    = $('binance-qr-area');
  const qrInput   = $('binance-qr-file');
  const qrPreview = $('binance-qr-preview');
  const qrHolder  = $('binance-qr-placeholder');

  qrArea?.addEventListener('click', () => qrInput.click());
  qrInput?.addEventListener('change', () => {
    const file = qrInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      qrPreview.src = e.target.result;
      qrPreview.style.display = 'block';
      qrHolder.style.display  = 'none';
    };
    reader.readAsDataURL(file);
  });

  // Submit config
  $('binance-config-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    clearFb('binance-config-feedback');
    const btn = e.submitter; btn.disabled = true; btn.textContent = 'Guardando...';

    try {
      const payId     = $('binance-pay-id-input').value.trim();
      const walletTyp = $('binance-wallet-input').value.trim();

      // Guardar ID y wallet en config
      if (payId)     await POST('/admin/config', { key: 'binance_pay_id', value: payId });
      if (walletTyp) await POST('/admin/config', { key: 'binance_wallet',  value: walletTyp });

      // Subir QR si se seleccionó uno
      if (qrInput.files[0]) {
        feedback('binance-config-feedback', 'Subiendo QR...');
        const fd = new FormData();
        fd.append('qr', qrInput.files[0]);
        const res = await fetch('/api/admin/config/upload-qr', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${State.token}` },
          body: fd
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error al subir QR');
      }

      feedback('binance-config-feedback', 'Configuracion guardada');
      toast('Configuracion de Binance actualizada', 'success');
      closeModal('modal-binance-config');
      loadStats(); // refrescar preview
    } catch (err) {
      feedback('binance-config-feedback', err.message, true);
    } finally {
      btn.disabled = false; btn.textContent = 'Guardar configuración';
    }
  });
}

// Cerrar modal comprobante
function initReceiptModal() {
  $('modal-receipt-view-close')?.addEventListener('click', () => closeModal('modal-receipt-view'));
}

/* ── COMPRA POR RECIBO (para Hotmart / tarjeta con captcha) ──────────── */
function openBuyReceipt(id) {
  if (!State.user) { openLoginModal(); return; }
  const item = State.catalog.items.find(i => i.id === id);
  if (!item) return;
  _buyReceipt = id;
  clearFb('buy-receipt-feedback');
  $('buy-receipt-txid').value = '';
  $('buy-receipt-img').value = '';
  $('buy-receipt-preview').style.display = 'none';
  $('buy-receipt-placeholder').style.display = 'flex';

  setHTML('modal-buy-receipt-body', `
    <div class="confirm-row"><span class="confirm-name">${esc(item.name)}</span></div>
    ${item.description ? `<p class="confirm-desc">${esc(item.description)}</p>` : ''}
    <div class="confirm-price">
      <span>Total</span><span class="price-tag price-tag--usdt">$${item.price_usdt} USDT</span>
    </div>
    <div class="receipt-upload-area">
      <label for="buy-receipt-img" class="receipt-upload-label">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/>
          <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
        Subir comprobante de pago (imagen)
      </label>
      <input type="file" id="buy-receipt-img" accept="image/*" hidden />
      <div id="buy-receipt-placeholder" class="receipt-placeholder">
        <p>Arrastra o haz clic para subir una imagen (PNG, JPG, JPEG)</p>
      </div>
      <img id="buy-receipt-preview" class="receipt-preview" src="" alt="Vista previa" />
      <div class="receipt-info">
        <div>
          <span>Referencia / TxID:</span>
          <input type="text" id="buy-receipt-txid" placeholder="Ej: TX123456ABCDEF" />
        </div>
        <div id="buy-receipt-feedback" class="feedback"></div>
      </div>
    </div>`);

  openModal('modal-buy-receipt');
}

function initBuyReceiptUpload() {
  const area       = $('buy-receipt-area')   || $('buy-receipt-placeholder');
  const input      = $('buy-receipt-img');
  const preview    = $('buy-receipt-preview');
  const placeholder = $('buy-receipt-placeholder');

  if (!area || !input) return;

  // Click en el área abre el file picker
  area.addEventListener('click', () => input?.click());

  // Drag & drop
  area.addEventListener('dragover', e => { e.preventDefault(); area.classList.add('drag-over'); });
  area.addEventListener('dragleave', () => area.classList.remove('drag-over'));
  area.addEventListener('drop', e => {
    e.preventDefault();
    area.classList.remove('drag-over');
    const file = e.dataTransfer?.files[0];
    if (file) handleReceiptFile(file);
  });

  input.addEventListener('change', () => {
    if (input.files[0]) handleReceiptFile(input.files[0]);
  });

  function handleReceiptFile(file) {
    const reader = new FileReader();
    reader.onload = e => {
      preview.src = e.target.result;
      preview.style.display = 'block';
      placeholder.style.display = 'none';
    };
    reader.readAsDataURL(file);
  }
}

/* ── Submit orden por recibo ──────────────────────────────────────── */
async function submitReceipt(e) {
  e.preventDefault();
  if (!_buyReceipt) return;
  const txid = $('buy-receipt-txid').value.trim();
  const fileInput = $('buy-receipt-img');
  clearFb('buy-receipt-feedback');
  const btn = e.submitter; btn.disabled = true; btn.textContent = 'Enviando...';

  try {
    // 1. Subir comprobante si se seleccionó uno
    if (fileInput.files[0]) {
      feedback('buy-receipt-feedback', 'Subiendo comprobante...');
      const formData = new FormData();
      formData.append('receipt', fileInput.files[0]);
      const uploadRes = await fetch('/api/store/upload-receipt', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${State.token}` },
        body: formData
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.error || 'Error al subir imagen');
      _receiptUrl = uploadData.url;
    }

    // 2. Enviar pedido con txid + receiptImage
    await POST('/store/submit-order', { itemId: _buyReceipt, txid, receiptImage: _receiptUrl || '' });
    closeModal('modal-buy-receipt');
    toast('Pedido enviado. El admin lo revisará pronto.', 'info');
    _buyReceipt = null; _receiptUrl = null;
  } catch (err) {
    feedback('buy-receipt-feedback', err.message, true);
  } finally {
    btn.disabled = false; btn.textContent = 'Enviar pedido';
  }
}

/* ── ADMIN: Config de pagos (sección dedicada) ──────────────────── */
async function loadAdminPayments() {
  try {
    const [d, pay] = await Promise.all([
      GET('/admin/config'),
      GET('/admin/config/payment', false).catch(() => null),
    ]);
    const cfg = d.config || {};
    const qrUrl     = cfg.binance_qr_url || '';
    const payId     = cfg.binance_pay_id || '';
    const walletTyp = cfg.binance_wallet  || '';

    if (pay) {
      State.cardConfig = {
        ok: true,
        enabled: !!pay.card_available,
        configured: !!pay.card_configured,
        fee_usd: Number.isFinite(Number(pay.card_fee_usd)) ? Number(pay.card_fee_usd) : 0.99,
        provider: pay.card_provider || 'hotmart',
        packages: State.cardConfig?.packages || [],
      };
      const webhookUrl = pay.hotmart_webhook_url || '';
      let cardStatus;
      if (!pay.card_configured) {
        cardStatus = '❌ Falta configurar HOTMART_HOTTOK en el servidor (.env). Sin el hottok no se pueden verificar los pagos de Hotmart.';
      } else if (!pay.card_enabled) {
        cardStatus = '⚠️ Hotmart está configurado, pero los pagos con tarjeta están desactivados.';
      } else if (!pay.card_available) {
        cardStatus = '⚠️ Pagos con tarjeta desactivados globalmente en el servidor (CARD_PAYMENTS_ENABLED=false).';
      } else {
        cardStatus = '✅ Hotmart conectado. Los jugadores pagan en US$ con el checkout de Hotmart y el pedido se aprueba automáticamente por webhook.';
      }
      setHTML('payments-card-status', `
        <div style="padding:10px 12px;border-radius:8px;background:var(--bg-elevated);border:1px solid var(--border);line-height:1.5;">
          ${esc(cardStatus)}
          ${webhookUrl ? `<div style="margin-top:8px;"><strong>Webhook (Hotmart v2.0.0):</strong><br><code style="font-size:0.75rem;word-break:break-all;">${esc(webhookUrl)}</code></div>` : ''}
        </div>`);
      if ($('payments-card-fee')) $('payments-card-fee').value = pay.card_fee_usd ?? '';
      if ($('payments-card-enabled')) $('payments-card-enabled').checked = !!pay.card_enabled;
    }

    // Preview actual
    setHTML('payments-config-preview', `
      ${qrUrl
        ? `<img src="${esc(qrUrl)}" alt="QR Binance" style="width:100px;height:100px;object-fit:contain;border-radius:8px;border:1px solid var(--border);">`
        : `<div style="width:100px;height:100px;display:flex;align-items:center;justify-content:center;background:var(--bg-hover);border-radius:8px;border:1px dashed var(--border);color:var(--text-muted);font-size:0.78rem;text-align:center;">Sin QR</div>`}
      <div style="font-size:0.88rem;color:var(--text-secondary);">
        <div><strong>Pay ID:</strong> ${esc(payId || '—')}</div>
        <div><strong>Billetera:</strong> ${esc(walletTyp || '—')}</div>
        ${qrUrl ? `<div style="margin-top:4px;font-size:0.75rem;color:var(--text-muted)">Los compradores verán este QR al pagar con USDT.</div>` : ''}
      </div>`);

    // Prefill el form
    $('payments-pay-id').value      = payId;
    $('payments-wallet-type').value = walletTyp;
    if (qrUrl) {
      $('payments-qr-preview').src                  = qrUrl;
      $('payments-qr-preview').style.display        = 'block';
      $('payments-qr-placeholder').style.display    = 'none';
    } else {
      $('payments-qr-preview').style.display        = 'none';
      $('payments-qr-placeholder').style.display    = 'flex';
    }
  } catch (err) {
    setHTML('payments-config-preview', `<span style="color:var(--danger);font-size:0.85rem">Error: ${esc(err.message)}</span>`);
  }
}

function initAdminPayments() {
  // Click en área de QR
  const qrArea    = $('payments-qr-area');
  const qrInput   = $('payments-qr-file');
  const qrPreview = $('payments-qr-preview');
  const qrHolder  = $('payments-qr-placeholder');

  qrArea?.addEventListener('click', () => qrInput?.click());
  qrArea?.addEventListener('dragover', e => { e.preventDefault(); qrArea.classList.add('drag-over'); });
  qrArea?.addEventListener('dragleave', () => qrArea.classList.remove('drag-over'));
  qrArea?.addEventListener('drop', e => {
    e.preventDefault(); qrArea.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) _previewQrFile(file, qrPreview, qrHolder);
  });
  qrInput?.addEventListener('change', () => {
    if (qrInput.files[0]) _previewQrFile(qrInput.files[0], qrPreview, qrHolder);
  });

  $('payments-card-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    clearFb('payments-card-feedback');
    const btn = e.submitter;
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando...'; }
    try {
      const fee = parseFloat($('payments-card-fee').value);
      if (!Number.isFinite(fee) || fee < 0) throw new Error('Recargo inválido');
      await POST('/admin/config', { key: 'card_fee_usd', value: String(fee) });
      await POST('/admin/config', { key: 'card_enabled', value: $('payments-card-enabled').checked ? '1' : '0' });
      feedback('payments-card-feedback', 'Configuración guardada');
      toast('Configuración de tarjeta actualizada', 'success');
      await loadAdminPayments();
    } catch (err) {
      feedback('payments-card-feedback', err.message, true);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Guardar tarjeta'; }
    }
  });

  $('payments-config-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    clearFb('payments-config-feedback');
    const btn = e.submitter; btn.disabled = true; btn.textContent = 'Guardando...';
    try {
      const payId     = $('payments-pay-id').value.trim();
      const walletTyp = $('payments-wallet-type').value.trim();

      if (payId)     await POST('/admin/config', { key: 'binance_pay_id', value: payId });
      if (walletTyp) await POST('/admin/config', { key: 'binance_wallet',  value: walletTyp });

      if (qrInput?.files[0]) {
        feedback('payments-config-feedback', 'Subiendo QR...');
        const fd = new FormData();
        fd.append('qr', qrInput.files[0]);
        const res = await fetch('/api/admin/config/upload-qr', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${State.token}` },
          body: fd
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error al subir QR');
      }

      feedback('payments-config-feedback', '¡Configuración guardada!');
      toast('Configuración de pagos actualizada', 'success');
      loadAdminPayments(); // refresca preview
    } catch (err) {
      feedback('payments-config-feedback', err.message, true);
    } finally {
      btn.disabled = false; btn.textContent = 'Guardar configuración de pagos';
    }
  });
}

function _previewQrFile(file, preview, placeholder) {
  const reader = new FileReader();
  reader.onload = e => {
    preview.src = e.target.result;
    preview.style.display = 'block';
    if (placeholder) placeholder.style.display = 'none';
  };
  reader.readAsDataURL(file);
}

/* ── ADMIN: pedidos USDT ────────────────────────────────────────── */
async function loadAdminOrders(page = 1) {
  State.adminOrders.page = page;
  setHTML('admin-orders-list', '<p class="empty-state">Cargando...</p>');
  try {
    const { status } = State.adminOrders;
    const d = await GET(`/admin/orders?status=${status}&page=${page}&limit=15`);
    const orders = d.orders || [];

    // Badge de pendientes en nav
    if (status === 'PENDING') {
      State.adminOrdersBadge = d.total > 0 ? '●' : '';
      renderNav();
    }

    if (!orders.length) { setHTML('admin-orders-list', '<p class="empty-state">Sin pedidos.</p>'); return; }
    setHTML('admin-orders-list', orders.map(o => {
      const receiptHtml = o.receipt_image
        ? `<div class="admin-order-card__receipt">
             <img src="${esc(o.receipt_image)}" alt="Comprobante" data-receipt="${esc(o.receipt_image)}" data-txid="${esc(o.txid || '')}" title="Ver comprobante">
             <button class="btn-view-receipt" data-receipt="${esc(o.receipt_image)}" data-txid="${esc(o.txid || '')}">Ver comprobante</button>
           </div>`
        : (o.txid ? `<div class="admin-order-card__receipt"><span style="font-size:0.8rem;color:var(--text-muted)">TxID: ${esc(o.txid.slice(0,28))}...</span></div>` : '');

      return `<div class="admin-order-card">
        <div class="admin-order-card__info">
          <span class="admin-order-card__user">${esc(o.username)}</span>
          <span class="admin-order-card__item">${esc(o.item_title || o.item_id)}${isCardMethod(o.payment_method) ? ` · <strong>US$ ${Number(o.amount_bob || 0).toFixed(2)} · Tarjeta</strong>` : (o.price_usdt ? ` · <strong>$${o.price_usdt} USDT</strong>` : '')}</span>
          <span class="admin-order-card__meta">${fmtDate(o.created_at)}</span>
          ${receiptHtml}
          ${o.admin_note ? `<span class="admin-order-card__note">Nota: ${esc(o.admin_note)}</span>` : ''}
        </div>
        <div class="admin-order-card__actions">
          ${statusBadge(o.status)}
          ${o.status === 'PENDING' ? `
            <button class="btn btn-success btn-sm" data-approve="${esc(o.id)}">Aprobar</button>
            <button class="btn btn-danger btn-sm"  data-reject="${esc(o.id)}">Rechazar</button>` : ''}
        </div>
      </div>`;
    }).join(''));

    document.querySelectorAll('[data-approve]').forEach(b => b.addEventListener('click', () => approveOrder(b.dataset.approve)));
    document.querySelectorAll('[data-reject]').forEach(b  => b.addEventListener('click', () => rejectOrder(b.dataset.reject)));
    document.querySelectorAll('[data-receipt]').forEach(el => el.addEventListener('click', () => openReceiptModal(el.dataset.receipt, el.dataset.txid)));

    if (d.total > 15) renderPagination('admin-orders-pagination', page, Math.ceil(d.total / 15), n => loadAdminOrders(n));
  } catch (err) { setHTML('admin-orders-list', `<p class="empty-state">Error: ${esc(err.message)}</p>`); }
}

function openReceiptModal(receiptUrl, txid) {
  setHTML('modal-receipt-view-body', `
    <img src="${esc(receiptUrl)}" alt="Comprobante de pago">
    ${txid ? `<p class="receipt-txid">TxID: ${esc(txid)}</p>` : ''}
  `);
  openModal('modal-receipt-view');
}

async function approveOrder(id) {
  try { await POST(`/admin/orders/${id}/approve`, {}); toast('Pedido aprobado'); loadAdminOrders(State.adminOrders.page); }
  catch (err) { toast(err.message, 'error'); }
}
async function rejectOrder(id) {
  const note = prompt('Motivo de rechazo (opcional):') ?? '';
  try { await POST(`/admin/orders/${id}/reject`, { note }); toast('Pedido rechazado'); loadAdminOrders(State.adminOrders.page); }
  catch (err) { toast(err.message, 'error'); }
}

/* ── ADMIN: reclamos ────────────────────────────────────────────── */
const _adminIssuesState = { status: 'pending', page: 1 };

async function loadAdminIssues(page = 1) {
  _adminIssuesState.page = page;
  setHTML('admin-issues-list', '<p class="empty-state">Cargando...</p>');
  try {
    const d = await GET(`/admin/issues?status=${_adminIssuesState.status}&page=${page}&limit=20`);
    const issues = d.issues || [];

    // Actualizar badge en nav
    if (_adminIssuesState.status === 'pending') {
      State.adminIssuesBadge = d.total > 0 ? d.total : '';
      renderNav();
    }

    if (!issues.length) { setHTML('admin-issues-list', '<p class="empty-state">Sin reclamos.</p>'); return; }

    setHTML('admin-issues-list', issues.map(iss => {
      const isPending = iss.status === 'pending';
      const statusColor = { pending: '#d97706', resolved: '#16a34a', ignored: '#6b7280' }[iss.status] || '';
      return `<div class="admin-order-card" style="border-left:3px solid ${statusColor}">
        <div class="admin-order-card__info">
          <span class="admin-order-card__user">${esc(iss.player)}</span>
          <span class="admin-order-card__item">${esc(iss.item_title)}</span>
          <span class="admin-order-card__meta">${fmtDate(iss.created_at)} · <strong style="color:${statusColor}">${esc(iss.status)}</strong></span>
          ${iss.note ? `<span class="admin-order-card__meta" style="font-style:italic">"${esc(iss.note)}"</span>` : ''}
          ${iss.delivery_id ? `<span class="admin-order-card__meta" style="font-size:0.75rem">Delivery: ${esc(iss.delivery_id)}</span>` : ''}
        </div>
        <div class="admin-order-card__actions">
          ${isPending ? `
            <button class="btn btn-primary btn-sm"  data-requeue="${esc(iss.id)}" title="Crear nueva entrega para este jugador">Reencolar</button>
            <button class="btn btn-teal btn-sm"     data-refund-issue="${esc(iss.id)}" data-refund-player="${esc(iss.player)}" data-refund-item="${esc(iss.item_title)}">Reembolsar</button>
            <button class="btn btn-ghost btn-sm"    data-ignore="${esc(iss.id)}">Ignorar</button>
          ` : ''}
        </div>
      </div>`;
    }).join(''));

    document.querySelectorAll('[data-requeue]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm(`¿Reencolar entrega para ${b.closest('.admin-order-card').querySelector('.admin-order-card__user').textContent}?`)) return;
      try { await POST(`/admin/issues/${b.dataset.requeue}/requeue`, {}); toast('Reencolado — jugador recibirá el item'); loadAdminIssues(_adminIssuesState.page); }
      catch (e) { toast(e.message, 'error'); }
    }));

    document.querySelectorAll('[data-refund-issue]').forEach(b => b.addEventListener('click', () => {
      $('refund-issue-id').value = b.dataset.refundIssue;
      $('refund-amount').value   = '';
      setText('modal-refund-player', `Jugador: ${b.dataset.refundPlayer} · Item: ${b.dataset.refundItem}`);
      clearFb('refund-feedback');
      openModal('modal-refund');
    }));

    document.querySelectorAll('[data-ignore]').forEach(b => b.addEventListener('click', async () => {
      const note = prompt('Motivo (opcional):') ?? '';
      try { await POST(`/admin/issues/${b.dataset.ignore}/ignore`, { note }); toast('Reclamo ignorado'); loadAdminIssues(_adminIssuesState.page); }
      catch (e) { toast(e.message, 'error'); }
    }));

    if (d.total > 20) renderPagination('admin-issues-pagination', page, Math.ceil(d.total / 20), n => loadAdminIssues(n));
  } catch (err) { setHTML('admin-issues-list', `<p class="empty-state">Error: ${esc(err.message)}</p>`); }
}

function initAdminIssuesTabs() {
  $('admin-issues-tabs')?.querySelectorAll('.tab-btn').forEach(b => {
    b.addEventListener('click', () => {
      $('admin-issues-tabs').querySelectorAll('.tab-btn').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      _adminIssuesState.status = b.dataset.status;
      loadAdminIssues(1);
    });
  });
}

function initRefundModal() {
  $('modal-refund-close')?.addEventListener('click', () => closeModal('modal-refund'));
  $('refund-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    clearFb('refund-feedback');
    const id     = $('refund-issue-id').value;
    const amount = $('refund-amount').value;
    const btn    = e.submitter; btn.disabled = true;
    try {
      await POST(`/admin/issues/${id}/refund`, { amount });
      closeModal('modal-refund');
      toast('Reembolso aplicado');
      loadAdminIssues(_adminIssuesState.page);
    } catch (err) { feedback('refund-feedback', err.message, true); }
    finally { btn.disabled = false; }
  });
}

function initAdminOrdersTabs() {
  $('admin-orders-tabs')?.querySelectorAll('.tab-btn').forEach(b => {
    b.addEventListener('click', () => {
      $('admin-orders-tabs').querySelectorAll('.tab-btn').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      State.adminOrders.status = b.dataset.status;
      loadAdminOrders(1);
    });
  });
}

/* ── ADMIN: overview (dashboard) ───────────────────────────────── */
async function loadAdminOverview() {
  setHTML('admin-overview-stats', '<p class="empty-state">Cargando...</p>');
  try {
    const [statsRes, cfgRes] = await Promise.all([GET('/admin/stats'), GET('/admin/config/payment', false)]);
    const s   = statsRes.stats || {};
    const cfg = cfgRes || {};

    // Stats cards
    const cards = [
      { label:'Jugadores',          val: s.totalUsers,         icon:'👥', color:'var(--violet)' },
      { label:'MC vinculados',       val: s.linkedUsers,        icon:'🔗', color:'var(--teal)' },
      { label:'Productos activos',   val: s.storeItems,         icon:'📦', color:'var(--warning)' },
      { label:'Pedidos pendientes',  val: s.pendingOrders,      icon:'⏳', color:'#e11d48', link:'admin-orders' },
      { label:'Entregas pendientes', val: s.pendingDeliveries,  icon:'📬', color:'var(--violet)', link:'admin-issues' },
      { label:'NC en circulación',   val: fmt(s.ncCirculating), icon:'⛁', color:'var(--teal)' },
    ];
    setHTML('admin-overview-stats', cards.map(c => `
      <div class="stat-card${c.link ? ' stat-card--link" data-go="'+c.link+'"' : '"'} style="border-left:3px solid ${c.color}">
        <div style="font-size:1.5rem;line-height:1">${c.icon}</div>
        <span class="stat-card__value" style="color:${c.color}">${c.val ?? '—'}</span>
        <span class="stat-card__label">${c.label}</span>
      </div>`).join(''));
    document.querySelectorAll('.stat-card--link').forEach(c =>
      c.addEventListener('click', () => go(c.dataset.go)));

    // Config de pago preview
    const qr = cfg.binance_qr_url || '';
    setHTML('admin-overview-payment', `
      <div class="overview-payment-card">
        ${qr ? `<img src="${esc(qr)}" alt="QR" style="width:72px;height:72px;object-fit:contain;border-radius:8px;border:1px solid var(--border);">` : ''}
        <div style="font-size:0.85rem;">
          <div><strong>Pay ID:</strong> ${esc(cfg.binance_pay_id || '—')}</div>
          <div><strong>Billetera:</strong> ${esc(cfg.binance_wallet || '—')}</div>
          <button class="btn btn-secondary btn-sm" style="margin-top:8px;" onclick="go('admin-payments')">Configurar</button>
        </div>
      </div>`);
  } catch (err) { setHTML('admin-overview-stats', `<p class="empty-state">Error: ${esc(err.message)}</p>`); }
}

/* ── ADMIN: gestión de productos ───────────────────────────────── */
const _prodState = { page: 1 };
let _editingItemId = null;
let _allItems = [];

async function loadAdminProducts(page = 1) {
  _prodState.page = page;
  setHTML('admin-products-list', '<p class="empty-state">Cargando...</p>');
  try {
    const d = await GET(`/admin/items?page=${page}&limit=30`);
    _allItems = d.items || [];
    if (!_allItems.length) { setHTML('admin-products-list', '<p class="empty-state">Sin productos.</p>'); return; }

    setHTML('admin-products-list', `<div class="prod-table">
      <div class="prod-table__head">
        <span>Producto</span><span>Categoría</span><span>NC</span><span>USDT</span><span>Da NC</span><span>Estado</span><span></span>
      </div>
      ${_allItems.map(item => `
        <div class="prod-table__row">
          <div class="prod-table__name">
            <strong>${esc(item.name)}</strong>
            ${item.badge ? `<span class="prod-badge">${esc(item.badge)}</span>` : ''}
            ${item.hotmart_url ? `<span class="prod-badge">Hotmart</span>` : ''}
            <code style="font-size:0.68rem;color:var(--text-muted)">${esc(item.id)}</code>
          </div>
          <span class="prod-table__cat">${esc(item.category)}</span>
          <span>${item.price_coins > 0 ? fmt(item.price_coins)+' NC' : '—'}</span>
          <span>${item.price_usdt > 0 ? '$'+item.price_usdt : '—'}</span>
          <span>${item.give_coins > 0 ? '+'+fmt(item.give_coins) : '—'}</span>
          <span><span class="prod-status ${item.enabled ? 'prod-status--on' : 'prod-status--off'}">${item.enabled ? 'Activo' : 'Inactivo'}</span></span>
          <div class="prod-table__actions">
            <button class="btn btn-secondary btn-sm" data-edit-item="${esc(item.id)}">Editar</button>
            <button class="btn ${item.enabled ? 'btn-danger' : 'btn-success'} btn-sm"
              data-toggle-item="${esc(item.id)}" data-toggle-val="${item.enabled ? 0 : 1}">
              ${item.enabled ? 'Desact.' : 'Activar'}
            </button>
          </div>
        </div>`).join('')}
    </div>`);

    document.querySelectorAll('[data-edit-item]').forEach(b => {
      b.addEventListener('click', () => {
        const itemId = b.dataset.editItem;
        // Buscar SIEMPRE en _allItems actual (acabamos de cargarlos)
        const item = _allItems.find(i => String(i.id) === String(itemId)) || null;
        openItemModal(itemId, item);
      });
    });
    document.querySelectorAll('[data-toggle-item]').forEach(b => b.addEventListener('click', async () => {
      try {
        await PATCH(`/admin/items/${b.dataset.toggleItem}`, { enabled: parseInt(b.dataset.toggleVal) });
        toast(b.dataset.toggleVal === '1' ? 'Producto activado' : 'Producto desactivado');
        loadAdminProducts(_prodState.page);
      } catch(e) { toast(e.message, 'error'); }
    }));

    if (d.total > 30) renderPagination('admin-products-pagination', page, Math.ceil(d.total / 30), n => loadAdminProducts(n));
  } catch (err) { setHTML('admin-products-list', `<p class="empty-state">Error: ${esc(err.message)}</p>`); }
}

function openItemModal(itemId, itemDirect) {
  _editingItemId = itemId || null;

  // Usar el item pasado directamente, o buscarlo en _allItems como fallback
  const item = itemDirect || (itemId ? (_allItems.find(i => String(i.id) === String(itemId)) || null) : null);

  setText('item-modal-title', item ? `Editar: ${item.name}` : 'Nuevo producto');
  $('item-form-id').value          = item?.id          ?? '';
  $('item-form-name').value        = item?.name        ?? '';
  $('item-form-category').value    = item?.category    ?? '';
  $('item-form-price-nc').value    = item?.price_coins ?? 0;
  $('item-form-price-usdt').value  = item?.price_usdt  ?? 0;
  $('item-form-hotmart-url').value = item?.hotmart_url ?? '';
  $('item-form-give-coins').value  = item?.give_coins  ?? 0;
  $('item-form-command').value     = item?.command     ?? '';
  $('item-form-desc').value        = item?.description ?? '';
  $('item-form-badge').value       = item?.badge       ?? '';
  $('item-form-order').value       = item?.sort_order  ?? 0;
  $('item-form-id').readOnly       = !!item;

  // Si tenemos ID pero no item (caso raro: paginación diferente), cargar desde API
  if (itemId && !item) {
    GET(`/admin/items?page=1&limit=500`).then(d => {
      const found = (d.items || []).find(i => String(i.id) === String(itemId));
      if (found) {
        _allItems = d.items;
        setText('item-modal-title', `Editar: ${found.name}`);
        $('item-form-id').value          = found.id          ?? '';
        $('item-form-name').value        = found.name        ?? '';
        $('item-form-category').value    = found.category    ?? '';
        $('item-form-price-nc').value    = found.price_coins ?? 0;
        $('item-form-price-usdt').value  = found.price_usdt  ?? 0;
        $('item-form-hotmart-url').value = found.hotmart_url ?? '';
        $('item-form-give-coins').value  = found.give_coins  ?? 0;
        $('item-form-command').value     = found.command     ?? '';
        $('item-form-desc').value        = found.description ?? '';
        $('item-form-badge').value       = found.badge       ?? '';
        $('item-form-order').value       = found.sort_order  ?? 0;
        $('item-form-id').readOnly       = true;
      }
    }).catch(() => {});
  }

  clearFb('item-modal-feedback');
  openModal('modal-item-edit');
}

function initAdminProducts() {
  $('btn-new-product')?.addEventListener('click', () => openItemModal(null));
  $('modal-item-edit-close')?.addEventListener('click', () => closeModal('modal-item-edit'));
  $('item-edit-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    clearFb('item-modal-feedback');
    const btn = e.submitter; btn.disabled = true;
    const data = {
      id:          $('item-form-id').value.trim(),
      name:        $('item-form-name').value.trim(),
      category:    $('item-form-category').value.trim(),
      price_coins: parseInt($('item-form-price-nc').value)    || 0,
      price_usdt:  parseFloat($('item-form-price-usdt').value) || 0,
      hotmart_url: $('item-form-hotmart-url').value.trim(),
      give_coins:  parseInt($('item-form-give-coins').value)  || 0,
      command:     $('item-form-command').value.trim(),
      description: $('item-form-desc').value.trim(),
      badge:       $('item-form-badge').value.trim(),
      sort_order:  parseInt($('item-form-order').value)       || 0,
    };
    try {
      if (_editingItemId) { await PATCH(`/admin/items/${_editingItemId}`, data); toast('Producto actualizado'); }
      else                { await POST('/admin/items', data);                    toast('Producto creado'); }
      closeModal('modal-item-edit');
      loadAdminProducts(_prodState.page);
    } catch (err) { feedback('item-modal-feedback', err.message, true); }
    finally { btn.disabled = false; }
  });
}

/* ── ADMIN: gestión de jugadores ───────────────────────────────── */
async function loadAdminPlayers(search) {
  const q = search ?? $('admin-players-search')?.value?.trim() ?? '';
  setHTML('admin-players-list', '<p class="empty-state">Cargando...</p>');
  try {
    const p = new URLSearchParams({ limit: 40, page: 1 });
    if (q) p.set('search', q);
    const d = await GET(`/admin/users?${p}`);
    const users = d.users || [];
    if (!users.length) { setHTML('admin-players-list', '<p class="empty-state">Sin jugadores.</p>'); return; }
    setHTML('admin-players-list', users.map(u => `
      <div class="aplayer-row">
        <div class="aplayer-row__left">
          ${avatar(u.display_name || u.username, u.avatar, 38)}
          <div class="aplayer-row__info">
            <div class="aplayer-row__name">
              ${esc(u.display_name || u.username)}
              ${u.is_admin ? '<span class="badge badge--admin">Admin</span>' : ''}
              ${u.linked    ? '<span class="badge badge--linked">MC</span>'    : ''}
            </div>
            <div class="aplayer-row__meta">
              <span title="Billetera">${ICONS.economy} ${fmt(u.wallet)} NC</span>
              <span style="color:var(--text-muted)">banco: ${fmt(u.bank)} NC</span>
              <span style="color:var(--text-muted)">${fmtDate(u.last_active).split(',')[0]}</span>
            </div>
          </div>
        </div>
        <div class="aplayer-row__actions">
          <button class="btn btn-secondary btn-sm"
            data-peu="${esc(u.id)}" data-pew="${u.wallet}" data-peb="${u.bank}" data-pen="${esc(u.username)}">
            Editar saldo
          </button>
          <button class="btn btn-ghost btn-sm" data-view-player="${esc(u.username)}" data-view-id="${esc(u.id)}">Entrar como</button>
        </div>
      </div>`).join(''));

    document.querySelectorAll('[data-peu]').forEach(b => b.addEventListener('click', () => {
      $('admin-user-id').value = b.dataset.peu;
      $('admin-user-wallet').value = b.dataset.pew;
      $('admin-user-bank').value   = b.dataset.peb;
      setText('modal-admin-user-title', `Saldo: ${b.dataset.pen}`);
      clearFb('admin-user-feedback');
      openModal('modal-admin-user');
    }));
    document.querySelectorAll('[data-view-player]').forEach(b => b.addEventListener('click', () => impersonatePlayer(b.dataset.viewId, b.dataset.viewPlayer)));
  } catch (err) { setHTML('admin-players-list', `<p class="empty-state">Error: ${esc(err.message)}</p>`); }
}

/* ── Impersonar jugador ─────────────────────────────────────────
   El admin entra como ese jugador: ve su saldo, pedidos, buzón.
   Un banner naranja persiste arriba hasta que el admin "salga".
   El token original del admin se guarda en sessionStorage.
   ──────────────────────────────────────────────────────────────── */
async function impersonatePlayer(userId, username) {
  if (!confirm(`¿Entrar como ${username}?\n\nVerás la web desde su perspectiva. Un banner te recordará que estás en modo admin.`)) return;
  try {
    const d = await POST(`/admin/users/${userId}/impersonate`, {});
    if (!d.ok) { toast(d.error || 'Error al impersonar', 'error'); return; }

    // Guardar sesión real del admin
    sessionStorage.setItem('nodowa_admin_session', JSON.stringify({
      token: State.token,
      user:  State.user,
    }));

    // Activar sesión del jugador
    saveSession(d.token, d.user);
    await afterLogin();
    showImpersonateBanner(d.user.display_name || d.user.username, d.impersonatedBy);
    toast(`Entrando como ${username}`, 'info');
  } catch (err) { toast(err.message, 'error'); }
}

function showImpersonateBanner(playerName, adminName) {
  let banner = $('impersonate-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'impersonate-banner';
    document.body.prepend(banner);
  }
  banner.innerHTML = `
    <button id="btn-exit-impersonate" title="Estás viendo la cuenta de ${esc(playerName)}. Clic para volver a tu cuenta admin">↩ Salir modo admin</button>`;
  banner.style.display = 'flex';
  $('btn-exit-impersonate')?.addEventListener('click', exitImpersonate);
}

async function exitImpersonate() {
  const saved = sessionStorage.getItem('nodowa_admin_session');
  if (!saved) { doLogout(); return; }
  try {
    const { token, user } = JSON.parse(saved);
    sessionStorage.removeItem('nodowa_admin_session');
    saveSession(token, user);
    await afterLogin();
    const banner = $('impersonate-banner');
    if (banner) banner.style.display = 'none';
    go('admin-players');
    toast('Sesión admin restaurada');
  } catch { doLogout(); }
}

// Restaurar banner si hay sesión admin guardada (recarga de página)
function checkImpersonateRestore() {
  const saved = sessionStorage.getItem('nodowa_admin_session');
  if (saved && State.user) {
    try {
      const { user: adminUser } = JSON.parse(saved);
      showImpersonateBanner(State.user.display_name || State.user.username, adminUser.username);
    } catch {}
  }
}

// viewPlayerAccount sigue disponible para abrir perfil en modal sin impersonar
async function viewPlayerAccount(username) {
  setText('modal-player-profile-title', `Cuenta: ${username}`);
  setHTML('modal-player-profile-body', '<p class="empty-state">Cargando...</p>');
  openModal('modal-player-profile');
  try {
    const [profileRes, ordersRes] = await Promise.all([
      GET(`/users/profile/${encodeURIComponent(username)}`, false),
      GET(`/admin/orders?status=ALL&limit=5`),
    ]);
    const u    = profileRes.user;
    const name = u.display_name || u.username;
    const orders = (ordersRes.orders || []).filter(o => o.username.toLowerCase() === username.toLowerCase()).slice(0, 5);

    setHTML('modal-player-profile-body', `
      <div class="modal-player-header" style="margin-bottom:14px">
        ${avatar(name, u.avatar, 52)}
        <div>
          <div class="modal-player-name">${esc(name)}</div>
          <div class="modal-player-user">@${esc(u.username)}</div>
          <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px">
            ${u.linked ? '✓ MC vinculado' : '✗ Sin vincular'} · Miembro desde ${fmtDate(u.created_at).split(',')[0]}
          </div>
        </div>
      </div>
      <div class="modal-player-stats" style="margin-bottom:14px">
        <div class="modal-player-stat"><span>Billetera</span><strong style="color:var(--violet)">${fmt(u.wallet)} NC</strong></div>
        <div class="modal-player-stat"><span>Banco</span><strong style="color:var(--teal)">${fmt(u.bank)} NC</strong></div>
        <div class="modal-player-stat"><span>Total</span><strong>${fmt((u.wallet||0)+(u.bank||0))} NC</strong></div>
      </div>
      ${orders.length ? `
        <div style="font-size:0.78rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.05em;margin-bottom:6px">Últimos pedidos</div>
        ${orders.map(o => `
          <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border-subtle);font-size:0.82rem">
            <span>${esc(o.item_title)}</span>
            <span>${statusBadge(o.status)}</span>
          </div>`).join('')}` : ''}
      <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-secondary btn-sm"
          onclick="closeModal('modal-player-profile');go('admin-players');setTimeout(()=>{ $('admin-players-search').value='${esc(username)}';loadAdminPlayers('${esc(username)}'); },100)">
          Editar saldo
        </button>
      </div>`);
  } catch { setHTML('modal-player-profile-body', '<p class="empty-state">Error al cargar.</p>'); }
}

function initAdminPlayers() {
  let _dbt;
  $('admin-players-search')?.addEventListener('input', e => {
    clearTimeout(_dbt);
    _dbt = setTimeout(() => loadAdminPlayers(e.target.value.trim()), 350);
  });
}

/* ── ADMIN: ventas realizadas ──────────────────────────────────── */
const _salesState = { type: 'ALL' };

async function loadAdminSales() {
  setHTML('admin-sales-list', '<p class="empty-state">Cargando...</p>');
  setHTML('admin-sales-summary', '');
  try {
    const [ordersRes, deliveriesRes] = await Promise.all([
      GET('/admin/orders?status=APPROVED&limit=100'),
      GET('/admin/deliveries?status=DELIVERED&limit=100'),
    ]);

    const approvedOrders = ordersRes.orders || [];
    const usdtSales = approvedOrders
      .filter(o => !isCardMethod(o.payment_method))
      .map(o => ({
        _type:  'USDT',
        user:   o.username,
        item:   o.item_title || o.item_id,
        amount: `$${o.price_usdt}`,
        nc:     o.give_coins > 0 ? `+${fmt(o.give_coins)} NC` : '',
        date:   o.reviewed_at || o.created_at,
      }));

    const cardSales = approvedOrders
      .filter(o => isCardMethod(o.payment_method))
      .map(o => ({
        _type:  'CARD',
        user:   o.username,
        item:   o.item_title || o.item_id,
        amount: `US$ ${Number(o.amount_bob || 0).toFixed(2)}`,
        nc:     o.give_coins > 0 ? `+${fmt(o.give_coins)} NC` : '',
        date:   o.reviewed_at || o.created_at,
      }));

    const ncSales = (deliveriesRes.deliveries || [])
      .filter(d => (d.source === 'STORE_NC' || d.source === 'STORE_USDT_AUTO') && d.price_coins > 0)
      .map(d => ({
        _type:  'NC',
        user:   d.username,
        item:   d.item_title,
        amount: `${fmt(d.price_coins)} NC`,
        nc:     '',
        date:   d.delivered_at || d.created_at,
      }));

    const all = [...usdtSales, ...cardSales, ...ncSales].sort((a, b) => new Date(b.date) - new Date(a.date));
    let shown = _salesState.type === 'ALL' ? all
      : all.filter(s => s._type === _salesState.type);

    // Resumen
    const totalUsdt = usdtSales.reduce((s, o) => s + parseFloat(o.amount.replace('$','') || 0), 0);
    const totalCard = cardSales.reduce((s, o) => s + parseFloat(o.amount.replace('US$','') || 0), 0);
    setHTML('admin-sales-summary', [
      ['Ventas USDT',    usdtSales.length,          'var(--teal)'],
      ['Ingresos USDT', `$${totalUsdt.toFixed(2)}`, 'var(--teal)'],
      ['Ventas tarjeta', cardSales.length,          '#b45309'],
      ['Ingresos tarjeta', `US$ ${totalCard.toFixed(2)}`, '#b45309'],
      ['Ventas con NC',  ncSales.length,            'var(--violet)'],
      ['Total ventas',   all.length,                'var(--text-primary)'],
    ].map(([label, val, color]) => `
      <div class="stat-card" style="border-left:3px solid ${color}">
        <span class="stat-card__value" style="color:${color}">${val}</span>
        <span class="stat-card__label">${label}</span>
      </div>`).join(''));

    if (!shown.length) { setHTML('admin-sales-list', '<p class="empty-state">Sin ventas.</p>'); return; }

    setHTML('admin-sales-list', shown.map(s => `
      <div class="sale-row">
        <div class="sale-row__info">
          <span class="sale-row__user">${esc(s.user)}</span>
          <span class="sale-row__item">${esc(s.item)}</span>
          <span class="sale-row__date">${fmtDate(s.date)}</span>
        </div>
        <div class="sale-row__right">
          <span class="sale-row__amount ${s._type === 'USDT' ? 'sale-usdt' : s._type === 'CARD' ? 'sale-bob' : 'sale-nc'}">${esc(s.amount)}</span>
          ${s.nc ? `<span class="sale-row__nc">${esc(s.nc)}</span>` : ''}
          <span class="sale-type-badge sale-type--${s._type.toLowerCase()}">${s._type}</span>
        </div>
      </div>`).join(''));
  } catch (err) { setHTML('admin-sales-list', `<p class="empty-state">Error: ${esc(err.message)}</p>`); }
}

function initAdminSalesTabs() {
  $('admin-sales-tabs')?.querySelectorAll('.tab-btn').forEach(b => {
    b.addEventListener('click', () => {
      $('admin-sales-tabs').querySelectorAll('.tab-btn').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      _salesState.type = b.dataset.type;
      loadAdminSales();
    });
  });
}

/* ── ADMIN: jugadores (legacy redirect) ────────────────────────── */
async function loadAdminUsers(search = '') { return loadAdminPlayers(search); }
function initAdminUsersSearch() { initAdminPlayers(); }

function openAdminUserModal(btn) {
  $('admin-user-id').value     = btn.dataset.eu || btn.dataset.peu || '';
  $('admin-user-wallet').value = btn.dataset.ew || btn.dataset.pew || '';
  $('admin-user-bank').value   = btn.dataset.eb || btn.dataset.peb || '';
  setText('modal-admin-user-title', `Editar saldo: ${btn.dataset.en || btn.dataset.pen || ''}`);
  clearFb('admin-user-feedback');
  openModal('modal-admin-user');
}

async function submitAdminUser(e) {
  e.preventDefault();
  const id = $('admin-user-id').value;
  clearFb('admin-user-feedback');
  const btn = e.submitter; btn.disabled = true;
  try {
    await POST(`/admin/users/${id}/wallet`, {
      wallet: parseInt($('admin-user-wallet').value),
      bank:   parseInt($('admin-user-bank').value)
    });
    closeModal('modal-admin-user');
    toast('Saldo actualizado');
    loadAdminPlayers($('admin-players-search')?.value?.trim() || '');
  } catch (err) { feedback('admin-user-feedback', err.message, true); }
  finally { btn.disabled = false; }
}

/* ── Paginación ─────────────────────────────────────────────────── */
function renderPagination(containerId, cur, total, onPage) {
  const c = $(containerId);
  if (!c || total <= 1) { if (c) c.innerHTML = ''; return; }
  const pages = [];
  const start = Math.max(1, cur - 2), end = Math.min(total, cur + 2);
  if (start > 1) pages.push(1);
  if (start > 2) pages.push('...');
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push('...');
  if (end < total) pages.push(total);
  c.innerHTML = pages.map(p => p === '...'
    ? `<span class="page-btn page-btn--dot">...</span>`
    : `<button class="page-btn${p === cur ? ' active' : ''}" data-p="${p}">${p}</button>`
  ).join('');
  c.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => onPage(parseInt(b.dataset.p))));
}

/* ── Init ───────────────────────────────────────────────────────── */
async function init() {
  const cardReady = GET('/payments/card/config', false)
    .then(c => { State.cardConfig = c; })
    .catch(() => { State.cardConfig = null; });

  await restoreSession();
  await cardReady;
  // Cargar catálogo en paralelo con el saldo
  const catalogReady = loadCatalog();
  if (State.user) { await Promise.all([refreshBalance(), fetchUnread()]); }

  // Esperar que el catálogo termine antes de renderizar el nav (para badges, etc.)
  await catalogReady.catch(() => {});

  renderNav();
  renderTopbar();
  initModals();
  initAuthModal();
  initCatalogSearch();
  initEconomy();
  initProfileEdit();
  initPlayersSearch();
  initInbox();
  initAdminOrdersTabs();
  initAdminUsersSearch();
  initAdminIssuesTabs();
  initRefundModal();
  initReportIssueModal();
  initReceiptModal();
  initBinanceConfig();
  initUSDTReceiptUpload();
  initAdminPayments();
  initAdminProducts();
  initAdminPlayers();
  initAdminSalesTabs();

  $('modal-buy-nc-confirm')?.addEventListener('click', confirmBuyNC);
  $('usdt-form')?.addEventListener('submit', submitUSDT);
  $('card-form')?.addEventListener('submit', submitCard);
  $('wallet-action-form')?.addEventListener('submit', submitWalletAction);
  $('admin-user-form')?.addEventListener('submit', submitAdminUser);

  // ── Sidebar hamburger ─────────────────────────────────────────
  const sidebar  = $('sidebar');
  const overlay  = $('sidebar-overlay');

  function openSidebar() {
    if (!sidebar) return;
    sidebar.classList.add('open');
    overlay && overlay.classList.add('show');
    document.body.classList.add('sidebar-open');
  }
  function closeSidebar() {
    if (!sidebar) return;
    sidebar.classList.remove('open');
    overlay && overlay.classList.remove('show');
    document.body.classList.remove('sidebar-open');
  }

  $('sidebar-toggle')?.addEventListener('click', () => {
    sidebar && sidebar.classList.contains('open') ? closeSidebar() : openSidebar();
  });
  overlay?.addEventListener('click', closeSidebar);
  $('sidebar-nav')?.addEventListener('click', e => {
    if (e.target.closest('[data-section]')) closeSidebar();
  });

  // Activar sección catálogo sin recargar (ya cargó en paralelo al inicio)
  State.section = 'catalog';
  document.querySelectorAll('.content-section').forEach(s => { s.classList.remove('active'); s.style.display = 'none'; });
  const catalogSec = document.getElementById('section-catalog');
  if (catalogSec) { catalogSec.classList.add('active'); catalogSec.style.display = 'block'; }
  document.querySelectorAll('.nav-item[data-section]').forEach(b => b.classList.toggle('active', b.dataset.section === 'catalog'));
  setText('topbar-title', 'Catálogo');

  checkImpersonateRestore();
  await handleCardReturn();
}

document.addEventListener('DOMContentLoaded', init);
