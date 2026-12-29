import { getCurrentUser, getCurrentProfile, isEmailVerified } from './auth.js';

/**
 * Redirects unauthenticated visitors to login.html?next=<current>.
 */
export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.replace(`/login.html?next=${next}`);
    return null;
  }
  return user;
}

/**
 * Ensures the user is logged in AND has verified their email address.
 */
export async function requireVerifiedEmail() {
  const user = await requireAuth();
  if (!user) return null;
  if (!isEmailVerified(user)) {
    window.location.replace('/login.html?reason=unverified');
    return null;
  }
  return user;
}

/**
 * Ensures the user is logged in AND has profiles.role === 'admin'.
 */
export async function requireAdmin() {
  const user = await requireAuth();
  if (!user) return null;
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== 'admin') {
    window.location.replace('/index.html');
    return null;
  }
  return { user, profile };
}

/**
 * Redirects already-authenticated users away from login/register pages.
 */
export async function redirectIfAuthed(defaultPath = '/matches.html') {
  const user = await getCurrentUser();
  if (user && isEmailVerified(user)) {
    const params = new URLSearchParams(window.location.search);
    const next = params.get('next');
    // Only allow relative same-origin redirects
    const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : defaultPath;
    window.location.replace(safeNext);
    return true;
  }
  return false;
}
