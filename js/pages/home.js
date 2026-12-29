import { STADIUMS } from '../stadiums/index.js';
import { initNavbar, initFooter, el, formatINR, renderSetupNoticeIfNeeded } from '../ui.js';

initNavbar('home');
initFooter();
renderSetupNoticeIfNeeded(document.getElementById('setup-notice-mount'));

// Render upcoming matches preview from the 4 stadium configs (Phase 2 upgrades this to live Supabase DB)
const matchesGrid = document.getElementById('home-matches-grid');
if (matchesGrid) {
  for (const stadium of STADIUMS) {
    const minPrice = Math.min(...stadium.stands.map((s) => s.price));
    const card = el('article', { className: 'card' }, [
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center' }, [
        el('span', { className: 'badge badge-accent', text: stadium.matchInfo.format }),
        el('span', { style: 'font-size:12.5px;color:#94a3b8', text: stadium.matchInfo.date })
      ]),
      el('h3', { style: 'margin:4px 0 0;font-size:20px', text: stadium.matchInfo.title }),
      el('div', { style: 'font-size:13.5px;color:#cbd5e1', text: `${stadium.name} · ${stadium.city}` }),
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:10px;border-top:1px solid rgba(148,163,184,0.16)' }, [
        el('span', { style: 'font-weight:700;color:#f59e0b', text: `From ${formatINR(minPrice)}` }),
        el('a', { href: `/booking.html?stadium=${encodeURIComponent(stadium.id)}`, className: 'btn btn-secondary', style: 'padding:8px 14px;font-size:13px', text: 'Preview 3D View' })
      ])
    ]);
    matchesGrid.appendChild(card);
  }
}

// Render 4 stadiums showcase
const stadiumsGrid = document.getElementById('home-stadiums-grid');
if (stadiumsGrid) {
  for (const stadium of STADIUMS) {
    const card = el('article', { className: 'card' }, [
      el('span', { className: 'badge badge-green', text: `Est. ${stadium.established}` }),
      el('h3', { style: 'margin:2px 0 0;font-size:20px', text: stadium.name }),
      el('div', { style: 'font-size:13px;color:#38bdf8;font-weight:600', text: stadium.city }),
      el('p', { style: 'margin:0;color:#94a3b8;font-size:13px', text: stadium.description }),
      el('div', { style: 'margin-top:auto;padding-top:10px;display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(148,163,184,0.16)' }, [
        el('span', { style: 'font-size:12px;color:#cbd5e1', text: `Cap. ${stadium.capacity.toLocaleString('en-IN')}` }),
        el('a', { href: `/booking.html?stadium=${encodeURIComponent(stadium.id)}`, style: 'font-weight:600;font-size:13px', text: 'Explore 3D →' })
      ])
    ]);
    stadiumsGrid.appendChild(card);
  }
}
