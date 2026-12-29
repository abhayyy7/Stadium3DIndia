# Stadium3D India — Full-Stack 3D Cricket Stadium Ticket Booking Platform

A laptop/desktop-only (1280px+) 3D cricket stadium ticket booking platform featuring interactive Three.js stadium models (floodlights, DJ Fan Zone, Broadcast & Commentary Box, Giant Scoreboard, live pitch & player silhouettes), real-life **Seat Eye-View**, atomic Postgres seat holds, Razorpay **TEST mode** checkout, Brevo transactional emails, PDF invoices, QR e-tickets, and an Admin control panel.

## Folder Structure

```
StadiumBooking/
├── index.html                  # Landing page
├── matches.html                # Search & filter upcoming matches
├── booking.html                # 3D stadium & right-side seat matrix viewer
├── checkout.html               # 10-minute seat hold & Razorpay TEST checkout
├── my-bookings.html            # Upcoming/past bookings, PDF invoice & QR e-ticket
├── profile.html                # Name, phone, change password
├── register.html / login.html / forgot-password.html / reset-password.html
├── terms.html / privacy.html / refund-policy.html / contact.html / 404.html
├── admin/index.html            # Admin dashboard (role = 'admin' only)
├── css/
│   ├── theme.css               # Shared dark stadium theme + desktop-only gate
│   └── style.css               # 3D booking viewer layout & HUD
├── js/
│   ├── config.js               # Public frontend config (NO secrets!)
│   ├── supabase-client.js      # Singleton Supabase JS client
│   ├── auth.js / guards.js / api.js / ui.js / tickets.js
│   ├── app.js                  # 3D seat selector, Eye-View, Realtime sync
│   ├── stadium-builder.js      # Procedural 3D stadium, DJ deck, commentary box
│   ├── stadiums/               # wankhede, eden-gardens, narendra-modi, chinnaswamy
│   └── pages/                  # Page controllers
├── supabase/
│   ├── migrations/
│   │   ├── 001_schema.sql
│   │   ├── 002_rls.sql
│   │   ├── 003_seed.sql
│   │   ├── 004_booking_rpc.sql
│   │   └── 005_cron_expiry.sql
│   └── functions/
│       ├── _shared/            # cors.ts, supabase.ts, crypto.ts
│       ├── create-order/       # JWT + email check, atomic hold, Razorpay order
│       ├── verify-payment/     # HMAC SHA256 verify, idempotent confirmation
│       ├── razorpay-webhook/   # Backup webhook confirmation
│       ├── send-invoice-email/ # Brevo HTTP API HTML invoice
│       └── send-welcome-email/ # Brevo HTTP API welcome email
├── assets/
├── .env.example
└── vercel.json                 # Static hosting security headers
```

## Setup Steps

### 1. Create Supabase Project & Run Migrations
1. Create a new project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run these migrations in order:
   1. `supabase/migrations/001_schema.sql`
   2. `supabase/migrations/002_rls.sql`
   3. `supabase/migrations/003_seed.sql`
   4. `supabase/migrations/004_booking_rpc.sql`
   5. `supabase/migrations/005_cron_expiry.sql` (enable `pg_cron` under Database → Extensions if not enabled).
3. Copy your **Project URL** and **publishable (`anon`) key** into `js/config.js`.

### 2. Configure Brevo (Single Verified Sender)
1. Create a free account at [brevo.com](https://www.brevo.com).
2. Verify your single sender email under **Senders & IP**.
3. Create an **API Key** (`xkeysib-...`) for Edge Functions (HTTP API).
4. Create an **SMTP Key** and configure **Supabase Auth → SMTP Settings** so verification & password reset emails send reliably to all users:
   - Host: `smtp-relay.brevo.com`
   - Port: `587`
   - Username: your Brevo login email
   - Password: your Brevo SMTP key
   - Sender email: your verified sender email
5. Under **Supabase Auth → URL Configuration**, set Site URL (e.g. `http://localhost:8085` or your deployed domain) and add redirect URLs:
   - `http://localhost:8085/login.html?verified=1`
   - `http://localhost:8085/reset-password.html`

### 3. Configure Razorpay (TEST Mode Only)
1. Create a Razorpay account and switch to **TEST Mode**.
2. Generate **Test API Keys** (`rzp_test_...` key id and secret).
3. Put **only** `RAZORPAY_KEY_ID` in `js/config.js`. Keep `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` strictly in Supabase Edge Function secrets.
4. Configure a webhook in Razorpay Test Mode pointing to:
   `https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/razorpay-webhook`
   Events: `payment.captured`, `order.paid`.

### 4. Set Secrets & Deploy Edge Functions
```bash
supabase login
supabase link --project-ref <YOUR_PROJECT_REF>

supabase secrets set \
  SUPABASE_SECRET_KEY=<YOUR_SERVICE_ROLE_SECRET> \
  RAZORPAY_KEY_ID=rzp_test_<...> \
  RAZORPAY_KEY_SECRET=<...> \
  RAZORPAY_WEBHOOK_SECRET=<...> \
  BREVO_API_KEY=xkeysib-<...> \
  BREVO_SENDER_EMAIL=<verified-sender@example.com> \
  BREVO_SENDER_NAME="Stadium3D India"

supabase functions deploy create-order
supabase functions deploy verify-payment
supabase functions deploy razorpay-webhook --no-verify-jwt
supabase functions deploy send-invoice-email --no-verify-jwt
supabase functions deploy send-welcome-email
```

## Run Locally
```bash
python -m http.server 8085
```
Open `http://localhost:8085` on a laptop/desktop (1280px+ wide).

## Deploy (Vercel / Netlify)
- **Vercel**: Import the repo with **Framework Preset: Other** and **no build command** (output directory `.`). Security headers are applied automatically via `vercel.json`.
- **Netlify**: Publish directory `.` with no build command.
- After deploying, update `SITE_URL` in `js/config.js` (or leave as `window.location.origin`), update Supabase Auth redirect URLs, and update your Razorpay webhook secret/URL if needed.

## Manual End-to-End Test Checklist
- [ ] Resize viewport below `1100px` → confirm polite laptop/desktop message appears.
- [ ] Register new user → confirm Brevo SMTP verification email arrives → verify email → log in.
- [ ] Test **Forgot Password** → open reset link → update password → log in with new password.
- [ ] Open `matches.html` → test search, city, stadium, and date filters.
- [ ] Open `booking.html?match=wankhede-m1` → confirm 3D stadium, floodlights, DJ Fan Zone, Commentary Box, and right-side Stand Seat Matrix render → click a seat in matrix & 3D bowl to verify Eye-View.
- [ ] Select 2 seats → **Proceed to Checkout** → **Hold Seats & Pay with Razorpay**.
- [ ] Confirm **10:00 countdown** starts and those seats turn **booked** in a second tab via Supabase Realtime.
- [ ] Try holding the same seat from another account → confirm `409` seat-taken error.
- [ ] Complete Razorpay **TEST** payment → confirm redirect to `my-bookings.html?confirmed=...`.
- [ ] Confirm HTML invoice email arrives via Brevo HTTP API.
- [ ] Download **PDF Invoice** and **QR E-Ticket**; scan QR to confirm booking ID JSON.
- [ ] Promote user to admin (`update public.profiles set role = 'admin' where id = '<UUID>';`), open `/admin/index.html`, check sales per stand, create & cancel a match.
- [ ] Confirm non-admin users are redirected away from `/admin/index.html`.
- [ ] Leave an unpaid pending booking past 10 minutes → confirm `expire-stadium-holds` cron marks it `expired` and frees the seats.
