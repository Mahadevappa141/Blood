window.LifeLine = window.LifeLine || {};

LifeLine.esc = (str) =>
  String(str ?? '').replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])
  );

LifeLine.formatDate = (val) => {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

LifeLine.formatDateTime = (val) => {
  if (!val) return '—';
  const normalized = typeof val === 'string' && !val.includes('T') ? val.replace(' ', 'T') + 'Z' : val;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

LifeLine.bloodOptions = (selected = '', includeAllLabel = '') => {
  const prefix = includeAllLabel ? `<option value="">${LifeLine.esc(includeAllLabel)}</option>` : '';
  return (
    prefix +
    LifeLine.GROUPS.map((g) => `<option value="${g}" ${g === selected ? 'selected' : ''}>${g}</option>`).join('')
  );
};

// Theme management
LifeLine.initTheme = () => {
  const saved = localStorage.getItem('lifeline_theme');
  const preferred = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const theme = saved || preferred;
  document.documentElement.setAttribute('data-theme', theme);
  return theme;
};

LifeLine.toggleTheme = () => {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('lifeline_theme', next);
  LifeLine.toast(`Switched to ${next} mode`, 'success');
  LifeLine.render();
};

// Toasts
LifeLine.toast = (message, type = 'info') => {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const icon = type === 'success' ? '✓' : type === 'error' ? '!' : type === 'warning' ? '⚠' : 'ℹ';
  el.innerHTML = `<strong style="color:var(--${type === 'success' ? 'green' : type === 'warning' ? 'orange' : 'red-deep'})">${icon}</strong><span>${LifeLine.esc(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 3800);
};

// Modal & Confirm Dialog
LifeLine.openModal = (html) => {
  const backdrop = document.getElementById('modal-container');
  backdrop.innerHTML = `<div class="modal-box fade-in">${html}</div>`;
  backdrop.classList.remove('hidden');
  backdrop.onclick = (e) => {
    if (e.target === backdrop) LifeLine.closeModal();
  };
};

LifeLine.closeModal = () => {
  const backdrop = document.getElementById('modal-container');
  backdrop.classList.add('hidden');
  backdrop.innerHTML = '';
};

LifeLine.confirmDialog = ({ title, message, confirmText = 'Confirm', confirmClass = 'btn-primary', onConfirm }) => {
  LifeLine.openModal(`
    <h3 style="margin-bottom:10px">${LifeLine.esc(title)}</h3>
    <p style="color:var(--ink-secondary);margin-bottom:22px">${LifeLine.esc(message)}</p>
    <div style="display:flex;justify-content:flex-end;gap:10px">
      <button class="btn btn-secondary" onclick="LifeLine.closeModal()">Cancel</button>
      <button id="modal-confirm-btn" class="btn ${confirmClass}">${LifeLine.esc(confirmText)}</button>
    </div>
  `);
  document.getElementById('modal-confirm-btn').onclick = async () => {
    LifeLine.closeModal();
    await onConfirm();
  };
};

// Crisp Inline SVG Icons
LifeLine.icons = {
  drop: `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.2C12 2.2 5 10.2 5 15a7 7 0 0 0 14 0c0-4.8-7-12.8-7-12.8zm1.2 15.8v2h-2.4v-2H8.8v-2.4h2v-2h2.4v2h2V18h-2z"/></svg>`,
  pulse: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`,
  dashboard: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/></svg>`,
  search: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
  alert: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  hospital: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/><path d="M9 9h.01"/><path d="M9 13h.01"/><path d="M9 17h.01"/></svg>`,
  heart: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`,
  bell: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`,
  user: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  settings: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/></svg>`,
  logout: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
  inventory: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
  chart: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
  shield: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  sun: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
  moon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
  menu: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>`,
  phone: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
  pin: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`
};

LifeLine.themeIcon = () =>
  (document.documentElement.getAttribute('data-theme') === 'dark' ? LifeLine.icons.sun : LifeLine.icons.moon);

// Custom SVG Bar Chart
LifeLine.renderBarChart = (items, { height = 190, threshold = null } = {}) => {
  if (!items || !items.length) return '<div class="empty-state">No chart data available</div>';
  const maxVal = Math.max(10, ...items.map((i) => Number(i.value) || 0));
  const barWidth = 36;
  const gap = 24;
  const width = items.length * (barWidth + gap) + 32;

  const bars = items
    .map((item, idx) => {
      const val = Number(item.value) || 0;
      const barH = Math.max(4, Math.round((val / maxVal) * (height - 46)));
      const x = 20 + idx * (barWidth + gap);
      const y = height - 26 - barH;
      const isLow = threshold != null && val < threshold;
      const fill = isLow ? '#FF9F43' : item.color || 'url(#barGrad)';
      return `
        <g>
          <rect x="${x}" y="${y}" width="${barWidth}" height="${barH}" rx="8" fill="${fill}">
            <title>${LifeLine.esc(item.label)}: ${val}</title>
          </rect>
          <text x="${x + barWidth / 2}" y="${y - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">${val}</text>
          <text x="${x + barWidth / 2}" y="${height - 8}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink-muted)">${LifeLine.esc(item.label)}</text>
        </g>`;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;display:block;color:var(--ink)">
      <defs>
        <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#D92344"/>
          <stop offset="100%" stop-color="#7047EB"/>
        </linearGradient>
      </defs>
      <line x1="12" y1="${height - 26}" x2="${width - 12}" y2="${height - 26}" stroke="var(--border)" stroke-width="1"/>
      ${bars}
    </svg>`;
};

// Custom SVG Donut Chart
LifeLine.renderDonutChart = (segments) => {
  const total = segments.reduce((s, x) => s + (Number(x.value) || 0), 0);
  if (!total) return '<div class="empty-state">No distribution data</div>';
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const circles = segments
    .filter((s) => s.value > 0)
    .map((seg) => {
      const pct = seg.value / total;
      const dash = pct * circumference;
      const el = `<circle cx="80" cy="80" r="${radius}" fill="transparent" stroke="${seg.color}" stroke-width="20"
        stroke-dasharray="${dash} ${circumference - dash}" stroke-dashoffset="${-offset}" transform="rotate(-90 80 80)">
        <title>${LifeLine.esc(seg.label)}: ${seg.value}</title>
      </circle>`;
      offset += dash;
      return el;
    })
    .join('');

  const legend = segments
    .map(
      (s) => `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:0.85rem">
        <span style="display:inline-flex;align-items:center;gap:8px;color:var(--ink-secondary)">
          <span style="width:10px;height:10px;border-radius:3px;background:${s.color};display:inline-block"></span>
          ${LifeLine.esc(s.label)}
        </span>
        <strong>${s.value}</strong>
      </div>`
    )
    .join('');

  return `
    <div style="display:flex;align-items:center;gap:22px;flex-wrap:wrap">
      <svg width="160" height="160" viewBox="0 0 160 160" style="flex-shrink:0">
        <circle cx="80" cy="80" r="${radius}" fill="transparent" stroke="var(--bg-muted)" stroke-width="20"/>
        ${circles}
        <text x="80" y="76" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink)">${total}</text>
        <text x="80" y="95" text-anchor="middle" font-size="11" font-weight="600" fill="var(--ink-muted)">Total</text>
      </svg>
      <div style="flex:1;min-width:140px;display:flex;flex-direction:column;gap:8px">${legend}</div>
    </div>`;
};

LifeLine.emptyState = (title, desc) => `
  <div class="empty-state card">
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" style="margin:0 auto 12px;display:block;opacity:0.85">
      <circle cx="32" cy="32" r="28" fill="var(--pink-light)"/>
      <path d="M32 16C32 16 20 29 20 38a12 12 0 0 0 24 0c0-9-12-22-12-22z" fill="var(--crimson)" opacity="0.85"/>
      <path d="M28 38h8M32 34v8" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
    </svg>
    <h4 style="color:var(--ink);margin-bottom:6px">${LifeLine.esc(title)}</h4>
    <p style="font-size:0.9rem;color:var(--ink-muted)">${LifeLine.esc(desc)}</p>
  </div>`;

LifeLine.heroIllustration = () => `
  <svg viewBox="0 0 460 360" fill="none" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block">
    <defs>
      <linearGradient id="heroDrop" x1="120" y1="30" x2="320" y2="290" gradientUnits="userSpaceOnUse">
        <stop stop-color="#D92344"/>
        <stop offset="0.6" stop-color="#E63956"/>
        <stop offset="1" stop-color="#7047EB"/>
      </linearGradient>
      <linearGradient id="cardBlue" x1="0" y1="0" x2="1" y2="1">
        <stop stop-color="#172554"/>
        <stop offset="1" stop-color="#7047EB"/>
      </linearGradient>
    </defs>
    <circle cx="230" cy="180" r="145" fill="url(#heroDrop)" opacity="0.09"/>
    <circle cx="230" cy="180" r="108" fill="url(#heroDrop)" opacity="0.12"/>
    <!-- ECG Pulse Wave -->
    <path d="M24 205 H125 L148 165 L172 245 L198 135 L224 230 L246 185 H436" stroke="#E63956" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.35"/>
    <!-- Central Blood Bag / Drop Illustration -->
    <path d="M230 48C230 48 148 140 148 206C148 251.287 184.713 288 230 288C275.287 288 312 251.287 312 206C312 140 230 48 230 48Z" fill="url(#heroDrop)"/>
    <path d="M202 182C195 196 196 222 208 238" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity="0.38"/>
    <rect x="218" y="176" width="24" height="64" rx="8" fill="#FFFFFF"/>
    <rect x="198" y="196" width="64" height="24" rx="8" fill="#FFFFFF"/>
    <!-- Donor & Bank Nodes -->
    <rect x="34" y="64" width="128" height="64" rx="14" fill="var(--bg-elevated)" stroke="var(--border)" stroke-width="2"/>
    <circle cx="62" cy="96" r="14" fill="#FFF0F3"/>
    <text x="62" y="101" text-anchor="middle" fill="#D92344" font-size="11" font-weight="800">O-</text>
    <rect x="86" y="83" width="58" height="8" rx="4" fill="var(--ink)" opacity="0.75"/>
    <rect x="86" y="99" width="42" height="7" rx="3.5" fill="#16A36A"/>
    <rect x="302" y="232" width="136" height="68" rx="14" fill="url(#cardBlue)"/>
    <text x="320" y="260" fill="#FFFFFF" font-size="12" font-weight="700">Matched Nearby</text>
    <text x="320" y="280" fill="#CBD5E1" font-size="11">90-Day Eligible ✓</text>
  </svg>`;
