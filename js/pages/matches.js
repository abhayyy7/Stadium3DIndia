import { fetchMatches, formatMatchDate } from '../api.js';
import { initNavbar, initFooter, el, formatINR, renderSetupNoticeIfNeeded } from '../ui.js';

initNavbar('matches');
initFooter();
renderSetupNoticeIfNeeded(document.getElementById('setup-notice-mount'));

const gridEl = document.getElementById('matches-grid');
const statusEl = document.getElementById('matches-status');
const countEl = document.getElementById('matches-count');

const searchInput = document.getElementById('filter-search');
const citySelect = document.getElementById('filter-city');
const stadiumSelect = document.getElementById('filter-stadium');
const dateInput = document.getElementById('filter-date');
const clearBtn = document.getElementById('btn-clear-filters');

let allMatches = [];

function populateFilterOptions(matches) {
  const cities = Array.from(new Set(matches.map((m) => m.stadium.city).filter(Boolean))).sort();
  for (const city of cities) {
    citySelect.appendChild(el('option', { value: city, text: city }));
  }

  const stadiums = new Map();
  for (const m of matches) {
    stadiums.set(m.stadium.id, m.stadium.name);
  }
  for (const [id, name] of stadiums.entries()) {
    stadiumSelect.appendChild(el('option', { value: id, text: name }));
  }
}

function renderMatches() {
  const q = searchInput.value.trim().toLowerCase();
  const city = citySelect.value;
  const stadiumId = stadiumSelect.value;
  const dateVal = dateInput.value; // YYYY-MM-DD

  const filtered = allMatches.filter((m) => {
    if (city && m.stadium.city !== city) return false;
    if (stadiumId && m.stadium.id !== stadiumId) return false;
    if (dateVal && !m.match_date.startsWith(dateVal)) return false;
    if (q) {
      const hay = `${m.title} ${m.team_home} ${m.team_away} ${m.stadium.name} ${m.stadium.city}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  countEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'match' : 'matches'} found`;
  gridEl.innerHTML = '';

  if (filtered.length === 0) {
    gridEl.appendChild(
      el('div', { className: 'card', style: 'grid-column:1 / -1;text-align:center;padding:38px' }, [
        el('h3', { style: 'margin:0', text: 'No matches match your filters' }),
        el('p', { style: 'margin:6px 0 0;color:#94a3b8', text: 'Try clearing the search query or selecting a different stadium/date.' })
      ])
    );
    return;
  }

  for (const m of filtered) {
    const badgeClass = m.status === 'live' ? 'badge badge-gold' : 'badge badge-accent';
    const card = el('article', { className: 'card' }, [
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center' }, [
        el('div', { style: 'display:flex;gap:8px;align-items:center' }, [
          el('span', { className: badgeClass, text: m.status === 'live' ? 'LIVE' : m.format }),
          el('span', { style: 'font-size:12px;color:#94a3b8', text: formatMatchDate(m.match_date) })
        ]),
        el('span', { style: 'font-size:12px;color:#4ade80;font-weight:600', text: `${m.booked_count} booked` })
      ]),
      el('h2', { style: 'margin:4px 0 0;font-family:"Saira Condensed",sans-serif;font-size:28px;line-height:1.1', text: m.title }),
      el('div', { className: 'match-card-meta' }, [
        el('span', { text: `${m.stadium.name}` }),
        el('span', { style: 'color:#94a3b8', text: m.stadium.city })
      ]),
      el('div', { className: 'match-card-footer' }, [
        el('div', {}, [
          el('div', { style: 'font-size:11px;color:#94a3b8', text: 'Tickets from' }),
          el('div', { style: 'font-size:18px;font-weight:700;color:#f59e0b', text: formatINR(m.min_price) })
        ]),
        el('a', {
          href: `/booking.html?match=${encodeURIComponent(m.id)}`,
          className: 'btn btn-primary',
          style: 'padding:10px 18px;font-size:13.5px',
          text: 'Select 3D Seats →'
        })
      ])
    ]);
    gridEl.appendChild(card);
  }
}

async function init() {
  statusEl.className = 'inline-banner banner-warn';
  statusEl.textContent = 'Loading upcoming matches…';

  try {
    const { matches, fromDatabase } = await fetchMatches();
    allMatches = matches;
    populateFilterOptions(matches);
    statusEl.className = 'hidden';
    if (!fromDatabase) {
      statusEl.className = 'inline-banner banner-warn';
      statusEl.textContent = 'Showing sample matches from local stadium configs until Supabase is configured in js/config.js.';
    }
    renderMatches();
  } catch (err) {
    statusEl.className = 'inline-banner banner-error';
    statusEl.textContent = err.message || 'Could not load matches. Please try again.';
  }
}

searchInput.addEventListener('input', renderMatches);
citySelect.addEventListener('change', renderMatches);
stadiumSelect.addEventListener('change', renderMatches);
dateInput.addEventListener('change', renderMatches);
clearBtn.addEventListener('click', () => {
  searchInput.value = '';
  citySelect.value = '';
  stadiumSelect.value = '';
  dateInput.value = '';
  renderMatches();
});

init();
