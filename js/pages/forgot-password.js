import { sendPasswordReset } from '../auth.js';
import { initNavbar, initFooter, setButtonLoading } from '../ui.js';

initNavbar('login');
initFooter();

const form = document.getElementById('forgot-form');
const banner = document.getElementById('forgot-banner');
const submitBtn = document.getElementById('btn-forgot');

function showBanner(text, kind) {
  banner.className = `inline-banner banner-${kind}`;
  banner.textContent = text;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  document.getElementById('err-email').textContent = '';
  banner.className = 'hidden';

  const email = document.getElementById('forgot-email').value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    document.getElementById('err-email').textContent = 'Please enter a valid email address.';
    return;
  }

  setButtonLoading(submitBtn, true, 'Sending link…');
  const { error } = await sendPasswordReset(email);
  setButtonLoading(submitBtn, false);

  if (error) {
    showBanner(error.message || 'Could not send reset link. Please try again.', 'error');
    return;
  }

  showBanner(
    'If an account exists for that email, a password reset link has been sent. Please check your inbox.',
    'success'
  );
});
