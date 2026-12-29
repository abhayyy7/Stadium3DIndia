import { getCurrentUser, getCurrentProfile, logoutUser, onAuthChange } from './auth.js';
import { isSupabaseConfigured } from './supabase-client.js';

/**
 * Create an element safely with textContent & attributes (XSS-safe helper).
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (key === 'className') node.className = val;
    else if (key === 'text') node.textContent = val;
    else if (key.startsWith('on') && typeof val === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), val);
    } else if (val !== null && val !== undefined) {
      node.setAttribute(key, String(val));
    }
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (typeof child === 'string') node.appendChild(document.createTextNode(child));
    else if (child instanceof Node) node.appendChild(child);
  }
  return node;
}

/**
 * Toast notification stack.
 */
let toastRoot = null;
function ensureToastRoot() {
  if (!toastRoot) {
    toastRoot = el('div', { id: 'toast-root', className: 'toast-root', 'aria-live': 'polite' });
    document.body.appendChild(toastRoot);
  }
  return toastRoot;
}

export function showToast(message, type = 'info', durationMs = 4200) {
  const root = ensureToastRoot();
  const toast = el('div', { className: `toast toast-${type}`, role: 'status', text: message });
  root.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 250);
  }, durationMs);
}

/**
 * Toggle button loading state cleanly.
 */
export function setButtonLoading(btn, loading, loadingLabel = 'Please wait…') {
  if (!btn) return;
  if (loading) {
    btn.dataset.originalLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = loadingLabel;
    btn.classList.add('is-loading');
  } else {
    btn.disabled = false;
    btn.textContent = btn.dataset.originalLabel || btn.textContent;
    btn.classList.remove('is-loading');
  }
}

/**
 * Inject the polite Laptop/Desktop-only gate shown below 1100px width.
 */
export function injectDesktopGate() {
  if (document.getElementById('desktop-only-gate')) return;
  const gate = el('div', { id: 'desktop-only-gate', className: 'desktop-only-gate', role: 'alert' }, [
    el('div', { className: 'desktop-gate-card' }, [
      el('img', { src: '/assets/images/logo.svg', alt: 'Stadium3D India Logo', className: 'gate-logo' }),
      el('h2', { text: 'Please open on a laptop or desktop' }),
      el('p', {
        text: 'Stadium3D India delivers full 3D cricket stadiums and interactive seat eye-view booking optimized for screens 1280px wide and above.'
      })
    ])
  ]);
  document.body.appendChild(gate);
}

/**
 * Show a non-blocking banner if Supabase keys are still placeholders.
 */
export function renderSetupNoticeIfNeeded(container) {
  if (isSupabaseConfigured() || !container) return;
  const notice = el('div', { className: 'inline-banner banner-warn' }, [
    el('strong', { text: 'Setup required: ' }),
    document.createTextNode('Add your Supabase URL and publishable key in '),
    el('code', { text: 'js/config.js' }),
    document.createTextNode(' to enable live Auth, database, and checkout.')
  ]);
  container.prepend(notice);
}

/**
 * Render the shared navigation bar that adapts dynamically to login state.
 */
export async function initNavbar(activePage = '') {
  injectDesktopGate();
  const mount = document.getElementById('site-navbar');
  if (!mount) return;

  const paint = async () => {
    const user = await getCurrentUser();
    const profile = user ? await getCurrentProfile() : null;
    const isAdmin = profile?.role === 'admin';

    mount.innerHTML = '';

    const navLink = (href, label, key) =>
      el('a', {
        href,
        className: `nav-link${activePage === key ? ' active' : ''}`,
        text: label
      });

    const left = el('a', { href: '/index.html', className: 'nav-brand' }, [
      el('img', { src: '/assets/images/logo.svg', alt: 'Stadium3D India', className: 'nav-logo' }),
      el('div', {}, [
        el('span', { className: 'nav-brand-title', text: 'Stadium3D India' }),
        el('span', { className: 'nav-brand-sub', text: '3D Cricket Ticket Booking' })
      ])
    ]);

    const center = el('nav', { className: 'nav-links', 'aria-label': 'Primary navigation' }, [
      navLink('/index.html', 'Home', 'home'),
      navLink('/matches.html', 'Matches', 'matches'),
      navLink('/booking.html', '3D Bowl Demo', 'booking'),
      ...(user ? [navLink('/my-bookings.html', 'My Bookings', 'my-bookings')] : []),
      ...(isAdmin ? [navLink('/admin/index.html', 'Admin', 'admin')] : [])
    ]);

    const rightChildren = [];
    if (user) {
      const displayName = (profile?.full_name || user.email || 'Account').split(' ')[0];
      rightChildren.push(
        el('a', {
          href: '/profile.html',
          className: `btn-nav-ghost${activePage === 'profile' ? ' active' : ''}`,
          text: `👤 ${displayName}`
        }),
        el('button', {
          type: 'button',
          className: 'btn-nav-outline',
          text: 'Log out',
          onClick: async () => {
            await logoutUser();
            showToast('You have been logged out.', 'info');
            window.location.href = '/index.html';
          }
        })
      );
    } else {
      rightChildren.push(
        el('a', { href: '/login.html', className: `btn-nav-ghost${activePage === 'login' ? ' active' : ''}`, text: 'Log in' }),
        el('a', { href: '/register.html', className: 'btn-nav-primary', text: 'Register' })
      );
    }

    const header = el('header', { className: 'site-nav' }, [
      el('div', { className: 'site-nav-inner' }, [
        left,
        center,
        el('div', { className: 'nav-actions' }, rightChildren)
      ])
    ]);

    mount.appendChild(header);
  };

  await paint();
  onAuthChange(() => paint());
}

/**
 * Render the shared dark stadium footer.
 */
export function initFooter() {
  const mount = document.getElementById('site-footer');
  if (!mount) return;
  mount.innerHTML = '';

  const footer = el('footer', { className: 'site-footer' }, [
    el('div', { className: 'site-footer-inner' }, [
      el('div', { className: 'footer-brand' }, [
        el('img', { src: '/assets/images/logo.svg', alt: 'Stadium3D India', className: 'nav-logo' }),
        el('div', {}, [
          el('div', { className: 'footer-title', text: 'Stadium3D India' }),
          el('div', { className: 'footer-copy', text: 'Experience real pitch eye-views before booking cricket tickets across India.' })
        ])
      ]),
      el('div', { className: 'footer-links' }, [
        el('a', { href: '/matches.html', text: 'Upcoming Matches' }),
        el('a', { href: '/booking.html', text: '3D Stadium Explorer' }),
        el('a', { href: '/contact.html', text: 'Contact' }),
        el('a', { href: '/terms.html', text: 'Terms' }),
        el('a', { href: '/privacy.html', text: 'Privacy' }),
        el('a', { href: '/refund-policy.html', text: 'Refund Policy' })
      ]),
      el('div', { className: 'footer-meta', text: '© 2026 Stadium3D India · Laptop/Desktop experience (1280px+) · Razorpay TEST mode' })
    ])
  ]);
  mount.appendChild(footer);
}

/**
 * Show/hide password toggle wiring.
 */
export function wirePasswordToggle(inputId, btnId) {
  const input = document.getElementById(inputId);
  const btn = document.getElementById(btnId);
  if (!input || !btn) return;
  btn.addEventListener('click', () => {
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    btn.textContent = showing ? 'Show' : 'Hide';
    btn.setAttribute('aria-pressed', String(!showing));
  });
}

export function formatINR(amount) {
  return '₹' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
}
