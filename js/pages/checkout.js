import { requireVerifiedEmail } from '../guards.js';
import { getSession } from '../auth.js';
import { fetchMatchDetail, formatMatchDate } from '../api.js';
import { CONFIG } from '../config.js';
import {
  initNavbar,
  initFooter,
  el,
  formatINR,
  setButtonLoading,
  showToast
} from '../ui.js';

initNavbar('matches');
initFooter();

const bannerEl = document.getElementById('checkout-banner');
const matchTitleEl = document.getElementById('co-match-title');
const matchMetaEl = document.getElementById('co-match-meta');
const backBtn = document.getElementById('btn-back-seats');
const tbodyEl = document.getElementById('co-seats-tbody');
const seatCountEl = document.getElementById('co-seat-count');
const subtotalEl = document.getElementById('co-subtotal');
const feeEl = document.getElementById('co-fee');
const totalEl = document.getElementById('co-total');
const timerBox = document.getElementById('hold-timer-box');
const timerVal = document.getElementById('hold-timer-value');
const payBtn = document.getElementById('btn-pay-now');
const retryBtn = document.getElementById('btn-retry-pay');

let currentUser = null;
let matchId = '';
let seatIds = [];
let activeOrder = null;
let timerInterval = null;

function showBanner(msg, kind = 'error') {
  bannerEl.className = `inline-banner banner-${kind}`;
  bannerEl.textContent = msg;
}

function parseSeatId(seatId) {
  const m = seatId.match(/^([a-z0-9-]+)-R(\d+)-S(\d+)$/);
  if (!m) return null;
  return { standId: m[1], row: Number(m[2]), seatNumber: Number(m[3]) };
}

function renderSummary(seats, subtotal, fee, total) {
  tbodyEl.innerHTML = '';
  for (const s of seats) {
    tbodyEl.appendChild(
      el('tr', {}, [
        el('td', { text: s.standName || s.stand_name || s.standId || s.stand_id }),
        el('td', { text: `Row ${s.row ?? s.row_num} · Seat ${s.seatNumber ?? s.seat_num}` }),
        el('td', { text: s.tier || '' }),
        el('td', { style: 'text-align:right;font-weight:600;color:#f59e0b', text: formatINR(s.price) })
      ])
    );
  }
  seatCountEl.textContent = String(seats.length);
  subtotalEl.textContent = formatINR(subtotal);
  feeEl.textContent = formatINR(fee);
  totalEl.textContent = formatINR(total);
}

function startHoldCountdown(expiresIso) {
  if (timerInterval) clearInterval(timerInterval);
  timerBox.classList.remove('hidden');

  const expiresMs = new Date(expiresIso).getTime();
  const tick = () => {
    const diffSec = Math.max(0, Math.floor((expiresMs - Date.now()) / 1000));
    const mm = String(Math.floor(diffSec / 60)).padStart(2, '0');
    const ss = String(diffSec % 60).padStart(2, '0');
    timerVal.textContent = `${mm}:${ss}`;

    if (diffSec <= 0) {
      clearInterval(timerInterval);
      payBtn.disabled = true;
      retryBtn.classList.add('hidden');
      showBanner('Your 10-minute seat hold has expired. Please return to the 3D bowl to select seats again.', 'error');
    }
  };
  tick();
  timerInterval = setInterval(tick, 1000);
}

async function openRazorpayModal(orderData) {
  if (typeof window.Razorpay !== 'function') {
    showBanner('Razorpay Checkout script failed to load. Check your internet connection and retry.', 'error');
    return;
  }

  const options = {
    key: orderData.razorpay_key_id || CONFIG.RAZORPAY_KEY_ID,
    amount: orderData.amount,
    currency: orderData.currency || 'INR',
    name: 'Stadium3D India',
    description: `Booking ${orderData.booking_id.slice(0, 8).toUpperCase()} (${seatIds.length} seats)`,
    order_id: orderData.razorpay_order_id,
    prefill: {
      name: currentUser.user_metadata?.full_name || '',
      email: currentUser.email || '',
      contact: currentUser.user_metadata?.phone || ''
    },
    theme: { color: '#f59e0b' },
    handler: async (response) => {
      await verifyPaymentOnServer(orderData.booking_id, response);
    },
    modal: {
      ondismiss: () => {
        showBanner('Payment window closed. Your seats stay held until the timer runs out—you can re-open Razorpay below.', 'warn');
        retryBtn.classList.remove('hidden');
      }
    }
  };

  const rzp = new window.Razorpay(options);
  rzp.on('payment.failed', (resp) => {
    const desc = resp?.error?.description || 'Payment failed. Please try another test method.';
    showBanner(`Payment failed: ${desc}`, 'error');
    retryBtn.classList.remove('hidden');
  });
  rzp.open();
}

async function verifyPaymentOnServer(bookingId, rzpResp) {
  showBanner('Verifying your payment signature securely…', 'warn');
  setButtonLoading(payBtn, true, 'Verifying…');
  retryBtn.classList.add('hidden');

  try {
    const session = await getSession();
    const res = await fetch(`${CONFIG.SUPABASE_URL}/functions/v1/verify-payment`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session.access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        booking_id: bookingId,
        razorpay_order_id: rzpResp.razorpay_order_id,
        razorpay_payment_id: rzpResp.razorpay_payment_id,
        razorpay_signature: rzpResp.razorpay_signature
      })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Payment verification failed.');
    }

    if (timerInterval) clearInterval(timerInterval);
    sessionStorage.removeItem('stadium3d_checkout_draft');
    showToast('Payment confirmed! Generating your e-ticket…', 'success');
    window.location.href = `/my-bookings.html?confirmed=${encodeURIComponent(bookingId)}`;
  } catch (err) {
    setButtonLoading(payBtn, false);
    showBanner(err.message || 'Verification failed. If money was deducted, our webhook will confirm it shortly.', 'error');
  }
}

async function createOrderAndPay() {
  if (activeOrder) {
    openRazorpayModal(activeOrder);
    return;
  }

  setButtonLoading(payBtn, true, 'Locking seats…');
  bannerEl.className = 'hidden';

  try {
    const session = await getSession();
    if (!session) throw new Error('Your session expired. Please log in again.');

    const res = await fetch(`${CONFIG.SUPABASE_URL}/functions/v1/create-order`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session.access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ match_id: matchId, seat_ids: seatIds })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not hold seats.');
    }

    activeOrder = data;
    renderSummary(data.seats, data.subtotal, data.fee, data.total);
    startHoldCountdown(data.hold_expires_at);
    setButtonLoading(payBtn, false);
    payBtn.textContent = `Pay ${formatINR(data.total)} with Razorpay`;

    await openRazorpayModal(data);
  } catch (err) {
    setButtonLoading(payBtn, false);
    showBanner(err.message || 'Could not start checkout. Please try again.', 'error');
  }
}

async function init() {
  currentUser = await requireVerifiedEmail();
  if (!currentUser) return;

  const params = new URLSearchParams(window.location.search);
  matchId = params.get('match') || '';
  const seatsParam = params.get('seats') || '';
  seatIds = seatsParam ? seatsParam.split(',').map((s) => s.trim()).filter(Boolean) : [];

  if (!matchId || seatIds.length === 0) {
    const draftRaw = sessionStorage.getItem('stadium3d_checkout_draft');
    if (draftRaw) {
      try {
        const draft = JSON.parse(draftRaw);
        matchId = matchId || draft.matchId;
        if (seatIds.length === 0) seatIds = draft.seatIds || [];
      } catch {
        // Ignore invalid draft
      }
    }
  }

  if (!matchId || seatIds.length === 0) {
    matchTitleEl.textContent = 'No seats selected';
    showBanner('Please pick up to 10 seats in the 3D stadium viewer first.', 'warn');
    return;
  }

  backBtn.href = `/booking.html?match=${encodeURIComponent(matchId)}`;

  try {
    const detail = await fetchMatchDetail(matchId);
    matchTitleEl.textContent = detail.match.title;
    matchMetaEl.textContent = `${detail.match.stadium.name} · ${detail.match.stadium.city} · ${formatMatchDate(detail.match.match_date)}`;

    const standMap = new Map(detail.stands.map((s) => [s.id, s]));
    const previewSeats = [];
    let subtotal = 0;

    for (const sid of seatIds) {
      const parsed = parseSeatId(sid);
      const stand = parsed ? standMap.get(parsed.standId) : null;
      if (!parsed || !stand) continue;
      subtotal += stand.price;
      previewSeats.push({
        standId: stand.id,
        standName: stand.name,
        tier: stand.tier,
        row: parsed.row,
        seatNumber: parsed.seatNumber,
        price: stand.price
      });
    }

    if (previewSeats.length === 0) {
      showBanner('Selected seat IDs are invalid. Please pick seats again.', 'error');
      return;
    }

    const fee = Math.round(subtotal * 0.05);
    renderSummary(previewSeats, subtotal, fee, subtotal + fee);
    payBtn.disabled = false;
  } catch (err) {
    showBanner(err.message || 'Could not load match details for checkout.', 'error');
  }
}

payBtn.addEventListener('click', createOrderAndPay);
retryBtn.addEventListener('click', () => {
  if (activeOrder) openRazorpayModal(activeOrder);
});

init();
