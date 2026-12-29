import { loginUser, resendVerificationEmail, isEmailVerified, logoutUser } from '../auth.js';
import { redirectIfAuthed } from '../guards.js';
import {
  initNavbar,
  initFooter,
  wirePasswordToggle,
  setButtonLoading,
  showToast
} from '../ui.js';

initNavbar('login');
initFooter();
redirectIfAuthed('/matches.html');

wirePasswordToggle('login-password', 'toggle-login-pw');

const form = document.getElementById('login-form');
const banner = document.getElementById('login-banner');
const submitBtn = document.getElementById('btn-login');
const resendWrap = document.getElementById('resend-wrap');
const resendBtn = document.getElementById('btn-resend-verify');
let lastEmailAttempt = '';

function showBanner(text, kind) {
  banner.className = `inline-banner banner-${kind}`;
  banner.textContent = text;
}

const params = new URLSearchParams(window.location.search);
if (params.get('verified') === '1') {
  showBanner('Email verified! You can now log in and book seats.', 'success');
} else if (params.get('reason') === 'unverified') {
  showBanner('Please verify your email address before booking tickets.', 'warn');
} else if (params.get('reset') === '1') {
  showBanner('Password updated successfully. Please log in with your new password.', 'success');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  document.getElementById('err-email').textContent = '';
  document.getElementById('err-password').textContent = '';
  banner.className = 'hidden';
  resendWrap.classList.add('hidden');

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  lastEmailAttempt = email;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    document.getElementById('err-email').textContent = 'Please enter a valid email address.';
    return;
  }
  if (!password) {
    document.getElementById('err-password').textContent = 'Please enter your password.';
    return;
  }

  setButtonLoading(submitBtn, true, 'Logging in…');
  const { data, error } = await loginUser({ email, password });
  setButtonLoading(submitBtn, false);

  if (error) {
    const msg = error.message || 'Invalid email or password.';
    showBanner(msg, 'error');
    if (msg.toLowerCase().includes('confirm') || msg.toLowerCase().includes('verif')) {
      resendWrap.classList.remove('hidden');
    }
    return;
  }

  if (!isEmailVerified(data?.user)) {
    await logoutUser();
    showBanner('Your email is not verified yet. Please verify your email before logging in.', 'warn');
    resendWrap.classList.remove('hidden');
    return;
  }

  showToast('Logged in successfully!', 'success');
  const next = params.get('next');
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/matches.html';
  window.location.href = safeNext;
});

resendBtn.addEventListener('click', async () => {
  const email = lastEmailAttempt || document.getElementById('login-email').value.trim();
  if (!email) return;
  setButtonLoading(resendBtn, true, 'Sending…');
  const { error } = await resendVerificationEmail(email);
  setButtonLoading(resendBtn, false);
  if (error) {
    showBanner(error.message || 'Could not resend verification email.', 'error');
  } else {
    showBanner('Verification email resent! Please check your inbox and spam folder.', 'success');
  }
});
