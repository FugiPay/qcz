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


## Ratings, price guide and work photos (update 15)

- **Star ratings.** On a matched job, staff press "Ask client to rate (WhatsApp)". That makes a private link (`/#rate?t=...`) and opens WhatsApp with a ready message. The client taps 1 to 5 stars and may add a comment. One rating per job. Comments are seen only by staff; ratings of 1 or 2 stars are flagged "Low rating: follow up". The public directory shows a provider's average only after 3 ratings. Unmatching a job removes its rating.
- **Customer price guide.** In Admin > Lines, each sub-service has "Add price guide" (for example `Typically K150 to K400`). Clients see it on the request form, with a note that the price is agreed directly with the provider. Empty means nothing is shown. No guide text is pre-filled: the client must supply the figures. This is separate from the private provider rates.
- **Work photos.** Providers may add up to 4 optional photos when joining. They stay hidden until a senior staff member opens the provider and presses Approve. Approved photos show on the public directory (web and app). Staff can also add, hide or delete photos.

## When the server is down (update 16)

- The API now starts listening immediately and keeps retrying MongoDB instead of exiting, and answers `503` while the database is unreachable. `/health` shows `{ ok: true, database: true|false }`.
- While the server is down or updating, the web and mobile app show a **Book via WhatsApp** button (wa.me/260976392848) with a pre-filled booking template, instead of a dead end. The same box appears if a form is submitted while the server is unreachable.
- If the site shows this box for more than a few minutes, open the Render service logs. Common causes: MongoDB Atlas cluster paused or the Atlas network access list blocking Render, a wrong `MONGO_URI`, or a free Render service waking from sleep (takes about a minute).

## Can't log in to the dashboard

Staff log in at `https://qczambia.web.app/#admin` with **email and password**. If the first admin was never created or the password is lost: on Render set `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `RESET_ADMIN=true`, redeploy, log in, then delete `RESET_ADMIN`. Wrong-password attempts are rate limited, so wait about 15 minutes after repeated failures.

## Update 18: client "Attention Needed" and Staff Dashboard proposal

- **Dashboard** is now five views with a bottom nav: Home, Attention, Money (Money & Ledger plus Treasury & Escrow), Manage, More. Dispatchers do not see Money, Treasury, rates, Team, Q&A or payment settings.
- **Settings in the dashboard** (Manage > Payment settings): booking fee (K0 = free promotion), USSD merchant numbers per network (blank = hidden), estimated gateway fee. Q&A is edited in Manage > Q&A. Quick-select tasks are edited per service line.
- **Two-person rule**: K5 cash refunds, wallet credits/deductions that are not money received, and treasury sweeps need a second admin or the manager to approve (Attention > Approvals). Legacy env-var logins cannot approve.
- **Ratings**: staff mark a matched job Completed, then send the rating link (`/rate/<token>`). 1-2 star ratings appear in Attention until marked followed up.
- **Flutterwave K5.15**: the extra fee comes from the Flutterwave dashboard setting for who pays transaction fees (Settings > Business/Payments). Confirm with Flutterwave support. The code accepts any amount >= the expected one.
- Photo attach fix: camera photos with an empty file type are now decoded by content; the join form keeps typed answers in the tab if the browser reloads after the camera.
