# Quick Connect Zambia (MERN + Expo)

A connector platform with six service lines: Artisans & Technicians, Domestic Workers, Errands & Delivery, Transport & Ride Sharing,
Property & Real Estate, and Event & Equipment Hire. Clients pay a K5 booking fee and submit a request; QCZ phones them and connects them
to a verified provider. QCZ is a connector, not an employer.

- `server/` Express + MongoDB API
- `web/` React (Vite) site: home, browse, request, join as a provider, provider wallet, `#admin` staff dashboard
- `mobile/` React Native (Expo) app using the same API

## Money model (Phase 1 spec)
- **Clients** pay a K5 booking fee (`BILLING.bookingFee` in `server/src/meta.js`) by Mobile Money (Flutterwave) **before** the request is submitted, and must tick the Terms & Conditions box. If QCZ cannot match the request, staff press "No provider found" and the K5 becomes **credit** on that phone number, used automatically on the next request.
- **Providers** have a prepaid **wallet** (kwacha) and optional **bundle leads**. Each confirmed lead costs the line's lead price (per seat or per worker for some lines); bundle leads are used first, then wallet money. Nothing expires. At K0 the provider is paused automatically and cannot be matched.
- Providers top up on the **Provider wallet** page (`#wallet`) or staff add money and leads in the dashboard.
- Staff can match, unmatch (lead refunded) and mark a request unmatched (K5 credit issued).
- Clients never see provider phone numbers on the public site.

## Service lines, towns and rates are data
Stored in MongoDB and edited in the staff dashboard (**Service lines & rates** and **Towns** tabs): lead prices, wallet minimums, bundles, sub-services (add / rename / hide), new service lines, town status (Active or Coming Soon) and boarding-house Min–Max rates. Defaults are in `server/src/data/serviceLines.js` and are loaded on first start. `npm run seed-lines` resets lines and towns to those defaults.
**The prices, bundles and boarding ranges in the defaults are placeholders. Check them with the client.**

## Provider verification (KYC)
Applicants upload NRC front and back, a selfie holding the NRC, proof of skill or assets (up to 3), a Mobile Money number and network, a local guarantor, and accept the 3-Strike policy. Photos are shrunk in the app and stored in MongoDB (collection `kycfiles`), visible only to staff in **Providers > Review / wallet**. New providers start as `pending`; staff set them `verified`.
3-Strike policy (staff buttons): 1 warning, 2 = 7-day suspension, 3 = delisted and wallet forfeited.

## Staff logins and access levels
Five separate logins (email + password), created in **Team** by a Top-Level Admin. On the first start the server creates the first admin from `ADMIN_EMAIL` and `ADMIN_PASSWORD`; sign in, then add the others.
- **Top-Level Admin** (2): everything, including prices, towns, money totals, money downloads and staff logins.
- **Operations Manager** (1): approve ID checks, strikes, wallet top-ups, K5 credits, remove providers, homepage banner, activity history. Cannot change prices, towns or staff.
- **Staff / Dispatcher** (2): view requests, update status, match and unmatch jobs. Cannot see ID photos, wallets' controls or company money totals.
Every important action is recorded in **Activity** with the person's name, date and time. The staff dashboard has no public link: open `https://qczambia.web.app/#admin` directly.

## Hours and queue
Weekly rest: Fri 14:00 to Sat 18:00 (Africa/Lusaka). Requests in that window are queued and the site shows a banner. Standard hours Sun–Thu 08:00–17:00, Fri 08:00–14:00. The 20-minute clock counts working time only (paused outside standard hours and during the weekly rest; Transport also runs on the After-Hours Desk). Only 'Emergency (today)' requests, or requests with no urgency question and no date more than a day ahead, turn red and send the alert.

## Alerts (optional)
New requests and 20-minute overdue requests alert staff at `ALERT_PHONE` (default 260976392848) and `ALERT_EMAIL`:
- Email: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `ALERT_EMAIL`, `MAIL_FROM`.
- WhatsApp (Meta Cloud API): `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, and an approved template via `WHATSAPP_TEMPLATE` / `WHATSAPP_LANG` (WhatsApp only allows free-text messages inside a 24-hour window).
Without these the dashboard shows a notice and the overdue box still works.

## Run
```bash
cd server && cp .env.example .env   # set MONGO_URI, JWT_SECRET, ADMIN_PASSWORD
npm install && npm run dev
npm run seed                          # optional demo data; `npm run seed -- --clear` removes it

cd web && npm install && npm run dev  # staff dashboard at http://localhost:5173/#admin
cd mobile && npm install              # set API_URL in mobile/api.js, then: npx expo start
```
Put the company logo at `web/public/logo.png` (a "Q" badge shows until you do).

## Online payments (Flutterwave)
1. Flutterwave dashboard > Settings > API: put the **Secret key** in `FLW_SECRET_KEY` (test keys first).
2. Render env: `WEB_URL=https://qczambia.web.app` (no trailing slash) and `PAYMENT_EMAIL` (a QCZ inbox). All three are needed for payments to turn on.
3. Optional webhook: URL `https://<service>.onrender.com/api/pay/webhook`, same secret hash in `FLW_SECRET_HASH`. Payments also confirm through the `/pay-result` redirect, so the webhook is only a back-up.
4. Mobile money for Zambia must be enabled on the Flutterwave account.
Until payments are on, requests are refused unless you set `ALLOW_UNPAID_REQUESTS=true` (testing only). Unpaid requests older than 24 hours are purged automatically.

## Backups
The database is MongoDB Atlas. The free M0 tier does **not** include automatic backups. For daily backups upgrade the cluster (M10 or higher, Cloud Backup > turn on) and set the snapshot schedule to daily. Until then, download the spreadsheets from the dashboard (Banner & downloads) regularly. They are a safety copy of requests, providers and money, not a full restore.

## Provider rates are private
The public FAQ shows no kwacha lead prices. A provider sees their line's rate and bundles on the registration form once they choose their category, and staff can send a WhatsApp welcome message with the live rates after approving them (Providers > Review / wallet).
