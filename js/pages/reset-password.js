import { updatePassword, logoutUser } from '../auth.js';
import {
  initNavbar,
  initFooter,
  wirePasswordToggle,
  setButtonLoading
} from '../ui.js';

initNavbar('login');
initFooter();
wirePasswordToggle('reset-password', 'toggle-reset-pw');
wirePasswordToggle('reset-confirm', 'toggle-reset-confirm');

const form = document.getElementById('reset-form');
const banner = document.getElementById('reset-banner');
const submitBtn = document.getElementById('btn-reset');

function showBanner(text, kind) {
  banner.className = `inline-banner banner-${kind}`;
  banner.textContent = text;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  document.getElementById('err-password').textContent = '';
  document.getElementById('err-confirm').textContent = '';
  banner.className = 'hidden';

  const password = document.getElementById('reset-password').value;
  const confirm = document.getElementById('reset-confirm').value;

  if (password.length < 8) {
    document.getElementById('err-password').textContent = 'Password must be at least 8 characters long.';
    return;
  }
  if (password !== confirm) {
    document.getElementById('err-confirm').textContent = 'Passwords do not match.';
    return;
  }

  setButtonLoading(submitBtn, true, 'Updating…');
  const { error } = await updatePassword(password);
  setButtonLoading(submitBtn, false);

  if (error) {
    showBanner(error.message || 'Reset link is invalid or expired. Request a new link.', 'error');
    return;
  }

  await logoutUser();
  window.location.href = '/login.html?reset=1';
});
