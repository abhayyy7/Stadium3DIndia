# Step-by-Step Credentials & Integration Guide
**Connecting Supabase, Brevo, and Razorpay (TEST Mode) to Stadium3D India**

Follow every step below in order. **Never paste secret keys into `js/config.js` or commit them to Git.**

---

## Quick Overview: Which Key Goes Where?

| Credential | Public or Secret? | Where It Goes |
|---|---|---|
| `SUPABASE_URL` | Public | `js/config.js` (and auto-provided to Edge Functions) |
| `SUPABASE_PUBLISHABLE_KEY` (`anon`) | Public | `js/config.js` |
| `RAZORPAY_KEY_ID` (`rzp_test_...`) | Public | `js/config.js` **AND** Supabase Edge Function Secrets |
| `SUPABASE_SECRET_KEY` (`service_role`) | **SECRET** | Supabase Edge Function Secrets ONLY |
| `RAZORPAY_KEY_SECRET` | **SECRET** | Supabase Edge Function Secrets ONLY |
| `RAZORPAY_WEBHOOK_SECRET` | **SECRET** | Supabase Edge Function Secrets ONLY |
| `BREVO_API_KEY` (`xkeysib-...`) | **SECRET** | Supabase Edge Function Secrets ONLY |
| `BREVO_SENDER_EMAIL` | Config | Supabase Edge Function Secrets + Supabase Auth SMTP |
| `BREVO_SMTP_KEY` | **SECRET** | Supabase Dashboard → Auth → SMTP Settings ONLY |

---

## Part 1: Connect Supabase (Database, Auth & Realtime)

### Step 1.1 — Create a Supabase Project
1. Go to [https://supabase.com](https://supabase.com) and sign in.
2. Click **New Project**.
3. Choose your organization, enter a name (e.g. `stadium3d-india`), set a strong **Database Password** (save it somewhere safe), pick a nearby region (e.g. **Mumbai / ap-south-1**), and click **Create new project**.
4. Wait ~1–2 minutes until the project status is **Active**.

### Step 1.2 — Copy Your Project URL & Keys
1. In the Supabase Dashboard, click **Project Settings** (gear icon) → **API** (or **API Keys**).
2. Copy these 3 values:
   - **Project URL** → looks like `https://abcdefghijkl.supabase.co`
   - **Publishable / `anon` key** → safe for frontend
   - **Secret / `service_role` key** → **KEEP SECRET** (only for Edge Functions in Part 4)

### Step 1.3 — Paste Public Keys into `js/config.js`
Open [`js/config.js`](js/config.js) and replace the placeholders:

```js
export const CONFIG = {
  SUPABASE_URL: 'https://YOUR_ACTUAL_PROJECT_REF.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'YOUR_ACTUAL_PUBLISHABLE_OR_ANON_KEY',
  RAZORPAY_KEY_ID: 'rzp_test_YOUR_ACTUAL_KEY_ID', // updated in Part 3
  SITE_URL: window.location.origin,
  CONVENIENCE_FEE_RATE: 0.05,
  MAX_SEATS_PER_BOOKING: 10,
  SEAT_HOLD_MINUTES: 10
};
```

### Step 1.4 — Run All 5 SQL Migrations
1. In the Supabase Dashboard left sidebar, open **SQL Editor** → **New query**.
2. Copy and run each file **one by one, in this exact order**:
   1. `supabase/migrations/001_schema.sql`
   2. `supabase/migrations/002_rls.sql`
   3. `supabase/migrations/003_seed.sql`
   4. `supabase/migrations/004_booking_rpc.sql`
   5. `supabase/migrations/005_cron_expiry.sql`
3. Verify in **Table Editor** that you see:
   - `stadiums`: **4 rows** (Wankhede, Eden Gardens, Narendra Modi, Chinnaswamy)
   - `stands`: **16 rows** (4 per stadium)
   - `matches`: **8 rows** (2 per stadium)
4. *(Optional)* To verify the 10-minute expiry cron job:
   - Go to **Database → Extensions**, confirm `pg_cron` is **Enabled**.
   - Run `select * from cron.job where jobname = 'expire-stadium-holds';` in SQL Editor.

### Step 1.5 — Set Auth Redirect URLs
1. Go to **Authentication → URL Configuration**.
2. Set **Site URL**: `http://localhost:8085` (later update to your Vercel/Netlify URL).
3. Under **Redirect URLs**, click **Add URL** and add:
   - `http://localhost:8085/login.html?verified=1`
   - `http://localhost:8085/reset-password.html`
   - *(When deployed, also add your live domain equivalents.)*
4. Go to **Authentication → Providers → Email** and confirm **Confirm email** is **ON**.

---

## Part 2: Connect Brevo (Free Plan, Single Verified Sender)

We use Brevo in **two** places:
1. **Brevo SMTP** → plugged into Supabase Auth so verification & password-reset emails send to *any* user.
2. **Brevo HTTP API** → plugged into Supabase Edge Functions (`send-invoice-email` and `send-welcome-email`).

### Step 2.1 — Create & Verify Your Single Sender Email
1. Create a free account at [https://www.brevo.com](https://www.brevo.com).
2. Click your profile name (top-right) → **Senders, Domains & Dedicated IPs** → **Senders**.
3. Click **Add a sender**:
   - **From Name**: `Stadium3D India`
   - **From Email**: your real Gmail/email address (e.g. `you@gmail.com`)
4. Open your email inbox and click the **verification link** Brevo sends you.
5. Make sure the sender shows as **Verified** in Brevo.

### Step 2.2 — Create a Brevo HTTP API Key (for Invoice & Welcome Emails)
1. Click your profile name (top-right) → **SMTP & API** → **API Keys** tab.
2. Click **Generate a new API key**, name it `stadium3d-edge-functions`.
3. Copy the key (`xkeysib-...`) and save it for **Part 4**.

### Step 2.3 — Create a Brevo SMTP Key (for Supabase Auth Emails)
1. Stay on **SMTP & API** → switch to the **SMTP** tab.
2. Note your SMTP login email (shown on screen) and click **Generate a new SMTP key** (name it `supabase-auth-smtp`).
3. Copy the SMTP key.

### Step 2.4 — Configure Brevo SMTP Inside Supabase Auth
1. In **Supabase Dashboard** → **Authentication → Emails → SMTP Settings** (or **Project Settings → Authentication → SMTP Settings**).
2. Toggle **Enable Custom SMTP** **ON**.
3. Fill in:
   - **Sender email**: your verified Brevo sender email (e.g. `you@gmail.com`)
   - **Sender name**: `Stadium3D India`
   - **Host**: `smtp-relay.brevo.com`
   - **Port number**: `587`
   - **Username**: your Brevo SMTP login email (from Step 2.3)
   - **Password**: your Brevo SMTP key (from Step 2.3)
4. Click **Save**.

---

## Part 3: Connect Razorpay (TEST Mode Only)

### Step 3.1 — Switch to Test Mode & Generate Keys
1. Sign up or log in at [https://dashboard.razorpay.com](https://dashboard.razorpay.com).
2. Make sure the toggle at the top says **Test Mode** (NOT Live Mode).
3. Go to **Account & Settings → API Keys** (under Website and app settings).
4. Click **Generate Test Key**.
5. Copy both values:
   - **Key Id** (starts with `rzp_test_...`)
   - **Key Secret** (**KEEP SECRET**)

### Step 3.2 — Paste ONLY the Public Key Id into `js/config.js`
Open [`js/config.js`](js/config.js) and set:
```js
RAZORPAY_KEY_ID: 'rzp_test_YOUR_ACTUAL_KEY_ID',
```
> Do NOT put `RAZORPAY_KEY_SECRET` in `js/config.js`.

### Step 3.3 — Create a Razorpay Test Webhook Secret
1. Still in **Test Mode**, go to **Account & Settings → Webhooks**.
2. Click **Add New Webhook**:
   - **Webhook URL**: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/razorpay-webhook`
   - **Secret**: invent a strong random password (e.g. `s3d_wh_9xK2pQ7mL4nR8`) — save this exact value for **Part 4**!
   - **Active Events**: check **`payment.captured`** and **`order.paid`**.
3. Click **Create Webhook**.

---

## Part 4: Add Secrets & Deploy Supabase Edge Functions

### Step 4.1 — Install / Login with Supabase CLI
In PowerShell inside your `StadiumBooking` folder:

```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
```
*(Find `YOUR_PROJECT_REF` in your Supabase URL: `https://YOUR_PROJECT_REF.supabase.co`.)*

### Step 4.2 — Set All Edge Function Secrets
Replace every placeholder below with your real values and run:

```powershell
npx supabase secrets set `
  SUPABASE_SECRET_KEY="YOUR_SUPABASE_SERVICE_ROLE_SECRET_KEY" `
  RAZORPAY_KEY_ID="rzp_test_YOUR_KEY_ID" `
  RAZORPAY_KEY_SECRET="YOUR_RAZORPAY_TEST_SECRET" `
  RAZORPAY_WEBHOOK_SECRET="YOUR_WEBHOOK_SECRET_FROM_STEP_3_3" `
  BREVO_API_KEY="xkeysib-YOUR_BREVO_API_KEY" `
  BREVO_SENDER_EMAIL="your-verified-sender@example.com" `
  BREVO_SENDER_NAME="Stadium3D India"
```

Verify secrets are saved:
```powershell
npx supabase secrets list
```

### Step 4.3 — Deploy All 5 Edge Functions
```powershell
npx supabase functions deploy create-order
npx supabase functions deploy verify-payment
npx supabase functions deploy razorpay-webhook --no-verify-jwt
npx supabase functions deploy send-invoice-email --no-verify-jwt
npx supabase functions deploy send-welcome-email
```

> Why `--no-verify-jwt` on `razorpay-webhook` and `send-invoice-email`?
> - `razorpay-webhook` is called by Razorpay's servers and verified via **HMAC `x-razorpay-signature`**.
> - `send-invoice-email` is called internally by `verify-payment` / `razorpay-webhook` and verified via `Authorization: Bearer <SUPABASE_SECRET_KEY>`.

---

## Part 5: Create Your First Admin Account

1. Run the site locally:
   ```powershell
   python -m http.server 8085
   ```
2. Open `http://localhost:8085/register.html` and register your own email.
3. Click the verification link in your email inbox (sent via Brevo SMTP).
4. In **Supabase Dashboard → Authentication → Users**, copy your user's **UID** (UUID).
5. In **SQL Editor**, run:
   ```sql
   update public.profiles
   set role = 'admin'
   where id = 'PASTE-YOUR-USER-UUID-HERE';
   ```
6. Log in at `http://localhost:8085/login.html` → the **Admin** link will now appear in the top navbar!

---

## Part 6: Quick Test Flow (Verify Everything Works)

1. Open `http://localhost:8085/matches.html` → confirm all **8 matches** load from Supabase (no amber "Setup required" banner).
2. Click **Select 3D Seats →** → pick 1–2 seats in the 3D bowl or right-side Seat Matrix → check Eye-View → click **Proceed to Checkout**.
3. Click **Hold Seats & Pay with Razorpay**:
   - Confirm the **10:00 countdown** starts.
   - Use Razorpay Test Mode card: e.g. Success UPI `success@razorpay` (or any test card shown inside the Razorpay popup).
4. After payment succeeds:
   - Confirm redirect to `my-bookings.html?confirmed=...`.
   - Check your email inbox for the **HTML Invoice email** from Brevo.
   - Click **Download QR E-Ticket** and **Download Invoice (PDF)**.
5. Open `/admin/index.html` and verify the new booking, revenue KPI, and stand sales appear.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Amber `"Setup required"` banner stays visible | Check `js/config.js` still doesn't contain `YOUR_PROJECT_REF` or `YOUR_SUPABASE_PUBLISHABLE`. Hard-refresh (`Ctrl+Shift+R`). |
| Verification email not arriving | Check spam folder, verify your sender email is **Verified** in Brevo, and double-check **SMTP Settings** in Supabase Auth (`smtp-relay.brevo.com`, port `587`, Brevo **SMTP key** not API key). |
| `create-order` returns `401 Unauthorized` | Make sure you are logged in with a verified email. |
| `create-order` returns `409 Conflict` | One of your selected seats is already held/booked in `booked_seats`. Pick a different seat. |
| `create-order` returns `502` from Razorpay | Double-check `RAZORPAY_KEY_ID` starts with `rzp_test_` and matches `RAZORPAY_KEY_SECRET` in `npx supabase secrets set`. |
| Webhook doesn't fire | Confirm webhook URL has `/functions/v1/razorpay-webhook`, `--no-verify-jwt` flag was used on deploy, and `RAZORPAY_WEBHOOK_SECRET` matches Razorpay Dashboard. |
| Invoice email doesn't arrive | Check `npx supabase functions logs send-invoice-email` and confirm `BREVO_API_KEY` starts with `xkeysib-` and `BREVO_SENDER_EMAIL` is verified in Brevo. |
