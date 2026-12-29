import { requireAuth } from '../guards.js';
import { getCurrentProfile } from '../auth.js';
import { getSupabase } from '../supabase-client.js';
import { formatMatchDate } from '../api.js';
import { downloadInvoicePdf, downloadETicketPdf } from '../tickets.js';
import { initNavbar, initFooter, el, formatINR, showToast } from '../ui.js';

initNavbar('my-bookings');
initFooter();

const bannerEl = document.getElementById('bookings-banner');
const listEl = document.getElementById('bookings-list');
const tabUpcoming = document.getElementById('tab-upcoming');
const tabPast = document.getElementById('tab-past');

let currentUser = null;
let currentProfile = null;
let allBookings = [];
let activeTab = 'upcoming';

function statusBadge(status) {
  const s = String(status || '').toLowerCase();
  const cls = s === 'paid' ? 'badge badge-green' : s === 'pending' ? 'badge badge-gold' : 'badge badge-accent';
  return el('span', { className: cls, text: s.toUpperCase() });
}

function renderList() {
  const now = Date.now();
  const filtered = allBookings.filter((b) => {
    const matchTime = b.matches?.match_date ? new Date(b.matches.match_date).getTime() : 0;
    const isUpcoming = b.status === 'pending' || (b.status === 'paid' && matchTime >= now);
    return activeTab === 'upcoming' ? isUpcoming : !isUpcoming;
  });

  listEl.innerHTML = '';
  if (filtered.length === 0) {
    listEl.appendChild(
      el('div', { className: 'card', style: 'text-align:center;padding:38px' }, [
        el('h3', { style: 'margin:0', text: activeTab === 'upcoming' ? 'No upcoming bookings yet' : 'No past bookings' }),
        el('p', { style: 'margin:6px 0 0;color:#94a3b8', text: 'Explore upcoming matches and preview real 3D pitch eye-views before booking.' })
      ])
    );
    return;
  }

  for (const b of filtered) {
    const matchTitle = b.matches?.title || b.match_id;
    const stadiumLine = b.matches?.stadiums
      ? `${b.matches.stadiums.name} · ${b.matches.stadiums.city}`
      : '';
    const seatsText = (b.booked_seats || [])
      .map((s) => `${s.stand_id} (R${s.row_num}-S${s.seat_num})`)
      .join(', ');
    const paymentId = b.payments?.[0]?.razorpay_payment_id || '';

    const actions = [];
    if (b.status === 'paid') {
      actions.push(
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          style: 'padding:9px 14px;font-size:13px',
          text: 'Download QR E-Ticket',
          onClick: async () => {
            try {
              await downloadETicketPdf(b, currentProfile?.full_name || '');
              showToast('E-Ticket PDF downloaded!', 'success');
            } catch (err) {
              showToast(err.message || 'Could not generate E-Ticket PDF.', 'error');
            }
          }
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-secondary',
          style: 'padding:9px 14px;font-size:13px',
          text: 'Download Invoice (PDF)',
          onClick: () => {
            try {
              downloadInvoicePdf(b, currentUser?.email || '', currentProfile?.full_name || '');
              showToast('Invoice PDF downloaded!', 'success');
            } catch (err) {
              showToast(err.message || 'Could not generate Invoice PDF.', 'error');
            }
          }
        })
      );
    } else if (b.status === 'pending') {
      actions.push(
        el('a', {
          href: `/checkout.html?match=${encodeURIComponent(b.match_id)}&seats=${encodeURIComponent((b.booked_seats || []).map((s) => s.seat_id).join(','))}`,
          className: 'btn btn-primary',
          style: 'padding:9px 14px;font-size:13px',
          text: 'Resume Payment'
        })
      );
    }

    const card = el('article', { className: 'booking-row-card' }, [
      el('div', {}, [
        el('div', { style: 'display:flex;align-items:center;gap:10px;margin-bottom:6px' }, [
          statusBadge(b.status),
          el('span', { style: 'font-size:12px;color:#94a3b8', text: b.invoice_number || `ID: ${b.id.slice(0, 8)}` })
        ]),
        el('h2', { style: 'margin:0;font-family:"Saira Condensed",sans-serif;font-size:26px', text: matchTitle }),
        el('div', { style: 'font-size:13px;color:#cbd5e1;margin-top:2px', text: `${stadiumLine} · ${formatMatchDate(b.matches?.match_date)}` }),
        el('div', { style: 'font-size:12.5px;color:#94a3b8;margin-top:8px', text: `Seats: ${seatsText || '-'}` }),
        ...(paymentId ? [el('div', { style: 'font-size:11.5px;color:#64748b;margin-top:4px', text: `Payment ID: ${paymentId}` })] : [])
      ]),
      el('div', {}, [
        el('div', { style: 'font-size:11.5px;color:#94a3b8', text: 'Total Payable' }),
        el('div', { style: 'font-size:24px;font-weight:700;color:#f59e0b', text: formatINR(b.total) }),
        el('div', { style: 'font-size:11.5px;color:#94a3b8', text: `${formatINR(b.subtotal)} + ${formatINR(b.fee)} fee` })
      ]),
      el('div', { className: 'booking-actions' }, actions)
    ]);

    listEl.appendChild(card);
  }
}

async function init() {
  currentUser = await requireAuth();
  if (!currentUser) return;
  currentProfile = await getCurrentProfile();

  const params = new URLSearchParams(window.location.search);
  if (params.get('confirmed')) {
    bannerEl.className = 'inline-banner banner-success';
    bannerEl.textContent = 'Payment confirmed! Your invoice email has been sent via Brevo. Download your PDF Invoice and QR E-Ticket below.';
  }

  const sb = getSupabase();
  if (!sb) {
    bannerEl.className = 'inline-banner banner-warn';
    bannerEl.textContent = 'Configure Supabase keys in js/config.js to load your bookings.';
    return;
  }

  const { data, error } = await sb
    .from('bookings')
    .select(`
      id, match_id, subtotal, fee, total, status, invoice_number, created_at, hold_expires_at,
      matches(title, match_date, format, stadiums(name, city)),
      booked_seats(seat_id, stand_id, row_num, seat_num, price),
      payments(razorpay_payment_id, status, created_at)
    `)
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: false });

  if (error) {
    bannerEl.className = 'inline-banner banner-error';
    bannerEl.textContent = error.message || 'Could not load bookings.';
    return;
  }

  allBookings = data || [];
  renderList();
}

tabUpcoming.addEventListener('click', () => {
  activeTab = 'upcoming';
  tabUpcoming.classList.add('active');
  tabPast.classList.remove('active');
  renderList();
});

tabPast.addEventListener('click', () => {
  activeTab = 'past';
  tabPast.classList.add('active');
  tabUpcoming.classList.remove('active');
  renderList();
});

init();
