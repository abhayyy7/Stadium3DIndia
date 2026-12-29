import { requireAuth } from '../guards.js';
import { getCurrentProfile, updatePassword } from '../auth.js';
import { getSupabase } from '../supabase-client.js';
import {
  initNavbar,
  initFooter,
  wirePasswordToggle,
  setButtonLoading,
  showToast
} from '../ui.js';

initNavbar('profile');
initFooter();
wirePasswordToggle('new-pw', 'toggle-new-pw');
wirePasswordToggle('confirm-new-pw', 'toggle-confirm-new-pw');

const profBanner = document.getElementById('profile-banner');
const pwBanner = document.getElementById('pw-banner');
const emailInput = document.getElementById('prof-email');
const nameInput = document.getElementById('prof-name');
const phoneInput = document.getElementById('prof-phone');
const saveBtn = document.getElementById('btn-save-profile');
const pwBtn = document.getElementById('btn-update-pw');

let currentUser = null;

function showBanner(el, msg, kind) {
  el.className = `inline-banner banner-${kind}`;
  el.textContent = msg;
}

async function init() {
  currentUser = await requireAuth();
  if (!currentUser) return;
  const profile = await getCurrentProfile();
  emailInput.value = currentUser.email || '';
  nameInput.value = profile?.full_name || '';
  phoneInput.value = profile?.phone || '';
}

document.getElementById('profile-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  profBanner.className = 'hidden';
  const fullName = nameInput.value.trim();
  const phone = phoneInput.value.trim();

  if (fullName.length < 2) {
    showBanner(profBanner, 'Full name must be at least 2 characters.', 'error');
    return;
  }
  if (phone && !/^[0-9+\-\s]{10,15}$/.test(phone)) {
    showBanner(profBanner, 'Please enter a valid 10–15 digit phone number.', 'error');
    return;
  }

  const sb = getSupabase();
  if (!sb) {
    showBanner(profBanner, 'Supabase is not configured yet.', 'warn');
    return;
  }

  setButtonLoading(saveBtn, true, 'Saving…');
  const { error } = await sb
    .from('profiles')
    .update({ full_name: fullName, phone })
    .eq('id', currentUser.id);
  setButtonLoading(saveBtn, false);

  if (error) {
    showBanner(profBanner, error.message || 'Could not save profile.', 'error');
    return;
  }
  showBanner(profBanner, 'Profile updated successfully.', 'success');
  showToast('Profile saved!', 'success');
});

document.getElementById('password-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  pwBanner.className = 'hidden';
  const newPw = document.getElementById('new-pw').value;
  const confirmPw = document.getElementById('confirm-new-pw').value;

  if (newPw.length < 8) {
    showBanner(pwBanner, 'Password must be at least 8 characters.', 'error');
    return;
  }
  if (newPw !== confirmPw) {
    showBanner(pwBanner, 'Passwords do not match.', 'error');
    return;
  }

  setButtonLoading(pwBtn, true, 'Updating…');
  const { error } = await updatePassword(newPw);
  setButtonLoading(pwBtn, false);

  if (error) {
    showBanner(pwBanner, error.message || 'Could not update password.', 'error');
    return;
  }
  document.getElementById('password-form').reset();
  showBanner(pwBanner, 'Password updated successfully.', 'success');
  showToast('Password updated!', 'success');
});

init();
