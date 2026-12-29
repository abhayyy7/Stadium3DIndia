import { requireAdmin } from '../guards.js';
import { getSupabase } from '../supabase-client.js';
import { formatMatchDate } from '../api.js';
import { initNavbar, initFooter, el, formatINR, showToast, setButtonLoading } from '../ui.js';

initNavbar('admin');
initFooter();

const bannerEl = document.getElementById('admin-banner');
const kpiRevenue = document.getElementById('kpi-revenue');
const kpiBookings = document.getElementById('kpi-bookings');
const kpiSeats = document.getElementById('kpi-seats');
const kpiMatches = document.getElementById('kpi-matches');

const standSalesTbody = document.getElementById('stand-sales-tbody');
const matchesTbody = document.getElementById('admin-matches-tbody');
const bookingsTbody = document.getElementById('admin-bookings-tbody');

function showBanner(msg, kind = 'error') {
  bannerEl.className = `inline-banner banner-${kind}`;
  bannerEl.textContent = msg;
}

async function loadDashboard() {
  const sb = getSupabase();
  if (!sb) {
    showBanner('Configure Supabase keys in js/config.js to load admin data.', 'warn');
    return;
  }

  const [{ data: matches, error: mErr }, { data: bookings, error: bErr }, { data: bookedSeats }] = await Promise.all([
    sb.from('matches').select('id, stadium_id, title, team_home, team_away, format, match_date, status, stadiums(name)').order('match_date', { ascending: true }),
    sb.from('bookings').select('id, match_id, total, status, invoice_number, created_at, booked_seats(seat_id, stand_id, price), payments(razorpay_payment_id)').order('created_at', { ascending: false }),
    sb.from('booked_seats').select('stand_id, price, booking_id')
  ]);

  if (mErr || bErr) {
    showBanner((mErr || bErr).message || 'Failed to load admin data.', 'error');
    return;
  }

  const paidBookings = (bookings || []).filter((b) => b.status === 'paid');
  const paidIds = new Set(paidBookings.map((b) => b.id));
  const totalRevenue = paidBookings.reduce((sum, b) => sum + Number(b.total || 0), 0);

  const standStats = new Map();
  let totalSeatsSold = 0;
  for (const s of bookedSeats || []) {
    if (!paidIds.has(s.booking_id)) continue;
    totalSeatsSold += 1;
    const key = s.stand_id || 'unknown';
    const cur = standStats.get(key) || { seats: 0, revenue: 0 };
    cur.seats += 1;
    cur.revenue += Number(s.price || 0);
    standStats.set(key, cur);
  }

  kpiRevenue.textContent = formatINR(totalRevenue);
  kpiBookings.textContent = String(paidBookings.length);
  kpiSeats.textContent = String(totalSeatsSold);
  kpiMatches.textContent = String((matches || []).filter((m) => m.status === 'upcoming' || m.status === 'live').length);

  // Sales per stand
  standSalesTbody.innerHTML = '';
  if (standStats.size === 0) {
    standSalesTbody.appendChild(el('tr', {}, [el('td', { colspan: '3', style: 'color:#94a3b8', text: 'No paid stand sales yet.' })]));
  } else {
    for (const [standId, stats] of standStats.entries()) {
      standSalesTbody.appendChild(
        el('tr', {}, [
          el('td', { text: standId }),
          el('td', { text: String(stats.seats) }),
          el('td', { style: 'text-align:right;font-weight:700;color:#f59e0b', text: formatINR(stats.revenue) })
        ])
      );
    }
  }

  // Matches table
  matchesTbody.innerHTML = '';
  for (const m of matches || []) {
    const cancelBtn = el('button', {
      type: 'button',
      className: 'btn btn-ghost',
      style: 'padding:5px 10px;font-size:12px',
      text: m.status === 'cancelled' ? 'Restore' : 'Cancel',
      onClick: async () => {
        const nextStatus = m.status === 'cancelled' ? 'upcoming' : 'cancelled';
        const { error } = await sb.from('matches').update({ status: nextStatus }).eq('id', m.id);
        if (error) showToast(error.message, 'error');
        else {
          showToast(`Match marked ${nextStatus}.`, 'success');
          loadDashboard();
        }
      }
    });

    matchesTbody.appendChild(
      el('tr', {}, [
        el('td', { text: m.id }),
        el('td', { text: m.title }),
        el('td', { text: m.stadiums?.name || m.stadium_id }),
        el('td', { text: formatMatchDate(m.match_date) }),
        el('td', {}, [el('span', { className: m.status === 'cancelled' ? 'badge badge-accent' : 'badge badge-green', text: m.status.toUpperCase() })]),
        el('td', {}, [cancelBtn])
      ])
    );
  }

  // Bookings table
  bookingsTbody.innerHTML = '';
  if ((bookings || []).length === 0) {
    bookingsTbody.appendChild(el('tr', {}, [el('td', { colspan: '7', style: 'color:#94a3b8', text: 'No bookings yet.' })]));
  } else {
    for (const b of bookings || []) {
      const seatCount = (b.booked_seats || []).length;
      const payId = b.payments?.[0]?.razorpay_payment_id || '-';
      bookingsTbody.appendChild(
        el('tr', {}, [
          el('td', { text: b.invoice_number || b.id.slice(0, 8) }),
          el('td', { text: b.match_id }),
          el('td', { text: String(seatCount) }),
          el('td', { style: 'font-weight:700;color:#f59e0b', text: formatINR(b.total) }),
          el('td', {}, [el('span', { className: b.status === 'paid' ? 'badge badge-green' : 'badge badge-gold', text: b.status.toUpperCase() })]),
          el('td', { text: payId }),
          el('td', { text: new Date(b.created_at).toLocaleDateString('en-IN') })
        ])
      );
    }
  }
}

document.getElementById('create-match-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const sb = getSupabase();
  if (!sb) return;
  const btn = document.getElementById('btn-create-match');

  const payload = {
    id: document.getElementById('m-id').value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-'),
    stadium_id: document.getElementById('m-stadium').value,
    title: document.getElementById('m-title').value.trim(),
    team_home: document.getElementById('m-home').value.trim(),
    team_away: document.getElementById('m-away').value.trim(),
    format: document.getElementById('m-format').value,
    match_date: new Date(document.getElementById('m-date').value).toISOString(),
    status: 'upcoming'
  };

  setButtonLoading(btn, true, 'Saving…');
  const { error } = await sb.from('matches').insert(payload);
  setButtonLoading(btn, false);

  if (error) {
    showBanner(error.message || 'Could not create match.', 'error');
    return;
  }

  e.target.reset();
  showToast('Match created successfully!', 'success');
  loadDashboard();
});

document.getElementById('btn-refresh-admin').addEventListener('click', loadDashboard);

async function init() {
  const res = await requireAdmin();
  if (!res) return;
  loadDashboard();
}

init();
