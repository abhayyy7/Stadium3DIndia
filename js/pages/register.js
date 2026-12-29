import { registerUser } from '../auth.js';
import { redirectIfAuthed } from '../guards.js';
import {
  initNavbar,
  initFooter,
  wirePasswordToggle,
  setButtonLoading,
  showToast
} from '../ui.js';

initNavbar('register');
initFooter();
redirectIfAuthed('/matches.html');

wirePasswordToggle('reg-password', 'toggle-reg-pw');
wirePasswordToggle('reg-confirm', 'toggle-reg-confirm');

const form = document.getElementById('register-form');
const banner = document.getElementById('reg-banner');
const submitBtn = document.getElementById('btn-register');

function showBanner(text, kind) {
  banner.className = `inline-banner banner-${kind}`;
  banner.textContent = text;
}

function clearErrors() {
  for (const id of ['err-name', 'err-email', 'err-phone', 'err-password', 'err-confirm']) {
    document.getElementById(id).textContent = '';
  }
  banner.className = 'hidden';
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearErrors();

  const fullName = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const phone = document.getElementById('reg-phone').value.trim();
  const password = document.getElementById('reg-password').value;
  const confirm = document.getElementById('reg-confirm').value;

  let valid = true;
  if (fullName.length < 2) {
    document.getElementById('err-name').textContent = 'Please enter your full name (at least 2 characters).';
    valid = false;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    document.getElementById('err-email').textContent = 'Please enter a valid email address.';
    valid = false;
  }
  if (!/^[0-9+\-\s]{10,15}$/.test(phone)) {
    document.getElementById('err-phone').textContent = 'Please enter a valid 10–15 digit phone number.';
    valid = false;
  }
  if (password.length < 8) {
    document.getElementById('err-password').textContent = 'Password must be at least 8 characters long.';
    valid = false;
  }
  if (password !== confirm) {
    document.getElementById('err-confirm').textContent = 'Passwords do not match.';
    valid = false;
  }
  if (!valid) return;

  setButtonLoading(submitBtn, true, 'Creating account…');
  const { error } = await registerUser({ fullName, email, phone, password });
  setButtonLoading(submitBtn, false);

  if (error) {
    showBanner(error.message || 'Could not create account. Please try again.', 'error');
    return;
  }

  form.reset();
  showBanner(
    'Account created! Please check your email inbox and click the verification link before logging in to book tickets.',
    'success'
  );
  showToast('Verification email sent!', 'success');
});
