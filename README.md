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

## Mobile update 19
- New Wallet tab (`mobile/WalletScreen.js`): provider phone lookup, top-up and bundles via Flutterwave link, USSD steps (shared `UssdSteps` in `ui.js`).
- Home text uses the live booking fee (and says "free" at K0); app no longer treats K0 as an outage.
- `api.js`: `walletLookup`, `walletPay`, error `code`/`status`.
- Join screen's "Top up" button now opens the Wallet tab instead of the website.

## Mobile update 20: redesign
- New design system (`theme.js`, `ui.js`): rounded cards, bottom-sheet pickers, step bars, large touch targets.
- Bottom tab bar (Home, Browse, Request button, Wallet, More). Request, Join and FAQs open as full-screen flows.
- `RequestFlow.js`: 4 steps (Service, Details, You, Review & pay). `JoinFlow.js`: 5 steps. Both jump back to the step with a server error.
- In-app FAQs from `GET /faq`. Booking fee read from `meta.billing.bookingFee` everywhere (0 = free).
- Removed: `ClientScreen.js`, `ProviderScreen.js` (replaced). `@react-native-picker/picker` is no longer used.
- New dependency: `react-native-safe-area-context` (`npx expo install react-native-safe-area-context @expo/vector-icons`).

## Update 19: client brief (payments, admin controls, Money math, homepage)
**Deploy:** push the server to GitHub (Render redeploys), then `cd web && npm run build && firebase deploy --only hosting`. This update also contains the update 18d fix for the K0 "can't reach server" bug.

**Flutterwave / Render checklist (one time)**
1. Render env `WEB_URL` must be `https://qczambia.web.app` (not a preview channel). `CLIENT_ORIGIN` may stay as is; Firebase preview channels of qczambia are now allowed too.
2. Flutterwave dashboard > Settings > Fees: set the customer to pay the transaction fee (this is what makes the checkout add the fee for the client). Then in QCZ > Manage > Payment settings keep "Client pays".
3. Optional but recommended: Flutterwave > Settings > Webhooks: URL `https://qcz-api.onrender.com/api/pay/webhook`, a secret hash, and the same value in Render as `FLW_SECRET_HASH`.
4. Even without the webhook, the server now checks Flutterwave about every pending payment each minute, so a payment is always picked up. Staff can also press "Re-check pending payments" on the Money screen.

**What changed**
- FIX-01: payments are settled by the redirect, the webhook, a one-minute background check (by our own reference) and a staff button. Real Flutterwave fees are recorded per payment.
- FIX-02: gateway fee payer setting (client by default); checkout, wallet and Terms say so. The Money math treats client-paid fees as pass-through.
- FIX-04: uploads accept any photo, HEIC, or PDF up to 2.4 MB (originals sent when the browser cannot shrink them); the camera is no longer forced.
- FIX-05: Money > "Reset Money to zero" (Top-Level Admin, type RESET). Counts from that moment on; nothing is deleted. Optional tick also zeroes provider wallets, bundles and client credits (test data).
- FIX-06 / ADD-02: dedicated MoMo number (+260575570770) is the default for MTN, Airtel and Zamtel, so USSD is always offered next to Online checkout on bookings and on wallet top-ups and every bundle.
- FIX-07: CSV downloads fixed (link attached to the page, file kept alive until saved) and report errors.
- ADD-01: Manage > Payment settings: contact numbers (add, edit, remove, calls/WhatsApp), official email, MoMo number. They show in the site footer and the apps.
- ADD-03: Activity > "Staff shifts": each staff member's sign-in and sign-out times and duration.
- ADD-04 / REV-01 / REV-02: Money cards and the 3-step math follow one period selector; the two amber cards are labelled "Live all-time balance".
- REV-03: Terms and the default Q&A now state the 7-day claim window, 24-hour manual/USSD refunds and up to 7 days for online reversals.
- Homepage: tagline, Select Town, side-by-side Request / Browse buttons, six-card services grid, booking-fee banner. Also fixes `button.btn` specificity that made every accent/ghost button teal.

## Update 20: icons and share assets
- Web: favicon (SVG, ICO, 16/32 PNG), Apple touch icon, PWA icons (192, 512, maskable), `manifest.webmanifest`, theme colour, description and Open Graph / Twitter tags with a 1200x630 share image. Rebuild and `firebase deploy --only hosting`.
- Mobile: padded Android adaptive-icon foreground (`assets/adaptive-icon.png`), web favicon, and the splash moved into the `expo-splash-screen` plugin (run `npx expo install expo-splash-screen`, then `npx expo prebuild --clean` if you build natively).

## Update 21: admin sign-in, Super Admin role, connection check
**Deploy:** push (Render redeploys), then `cd web && npm run build && firebase deploy --only hosting`.

**Restore a locked-out admin (do this first).** In Render > qcz-api > Environment set:
`ADMIN_EMAIL` = the login email, `ADMIN_PASSWORD` = a new password (8+ characters), `RESET_ADMIN` = `true`. Save (it redeploys). That login is switched on, made a **Super Admin** and given the new password. Sign in at `https://qczambia.web.app/#admin`, then **delete `RESET_ADMIN`** (and change the password in Team if you like).
To make an existing login a Super Admin without changing its password, set `SUPER_ADMIN_EMAIL` = that email instead.

**Why sign-in could fail:** the server never told Express it sits behind Render's proxy, so every visitor looked like one address and the "10 attempts per 15 minutes" limit was shared by the whole internet (also the 20/hour sign-up and 15/hour payment limits). Now limits are per visitor, only wrong passwords count, and the message says "too many attempts, wait 15 minutes". A switched-off login now says so (after the password is right) instead of "Wrong email or password".

**Roles:** Super Admin (new) > Admin > Operations Manager > Staff. A Super Admin creates, edits, switches off and deletes every login. An Admin manages Managers and Staff only and cannot touch Admin or Super Admin logins. Nobody can change or delete their own level or login, and the last active Super Admin cannot be removed. Until a Super Admin exists, Admins keep full control (nobody is locked out after upgrading). Sign out and in again after a role change.

**Airtel / Zamtel:** `#check` ("Test my connection") tests Internet, Cloudflare, the website and the server and sends the result on WhatsApp; it is linked from the outage notice. Data requests now retry twice on weak connections. See the notes in the update message for DNS and custom-domain steps.

**Password reset links (added to update 21).** Three ways, all one-time links that expire in 60 minutes:
1. *Right now, no password in Render:* set `RESET_LINK_EMAIL` = the locked-out login's email, save (redeploys), open Render > Logs and copy the line `PASSWORD RESET LINK for ...`. Send it to the person (WhatsApp). Remove `RESET_LINK_EMAIL` afterwards.
2. *Admins:* Team tab > **Reset link** next to a login (Super Admin: anyone; Admin: Managers and Staff, and their own). Copy the link and send it.
3. *Self-service:* on the staff sign-in page type your email and press **Forgot password?**. The link is emailed when SMTP is set up in Render (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, optional `MAIL_FROM`); otherwise ask for a link as in 1 or 2.
The link opens `#reset?t=...` where the person chooses a new password. A used or expired link says so.
