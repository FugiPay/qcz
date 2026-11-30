# Quick Connect Zambia (MERN + Expo)

A connector platform across five categories: artisans, domestic help, errands, transport (e.g. Mazabuka to Lusaka)
and houses and apartments. Clients browse or request a provider; QCZ calls to confirm and connects them.

- `server/` Express + MongoDB API
- `web/` React (Vite) site: browse, request a provider, join as a provider, `#admin` dashboard
- `mobile/` React Native (Expo) app using the same API

## Revenue model
- **Clients** pay a once-off connection fee (`BILLING.connectionFee` in `server/src/meta.js`, currently K100), only when QCZ connects them to an active provider. No match, no charge.
- **Providers** pay a subscription. In the admin dashboard, Providers > Subscription records a payment (plan, months, amount received) and extends the "paid until" date. Matching a provider whose subscription has lapsed asks for confirmation.
- Admin Requests > Match connects a client to a provider and marks the connection fee as due; "Mark paid" records the payment. All payments appear in the provider's ledger and the dashboard totals.
- Clients never see provider phone numbers on the public site. Contact details are shared by QCZ after matching.

## Run
```bash
cd server && cp .env.example .env   # set MONGO_URI, JWT_SECRET, ADMIN_PASSWORD
npm install && npm run dev
npm run seed                          # optional demo data; `npm run seed -- --clear` removes it

cd web && npm install && npm run dev  # admin at http://localhost:5173/#admin

cd mobile && npm install              # set API_URL in mobile/api.js, then:
npx expo start
```

Categories and services live in `server/src/meta.js`; the apps read them from `/api/meta`.

## Provider tiers

Tiers live in `server/src/meta.js` (`TIERS`): Basic, Standard, Premium. **The prices (K100 / K250 / K500 a month) and perks are placeholders. Edit them there and redeploy.** Tiers affect:
- Browse ordering (Premium first, then Standard, then Basic, then by experience) and a badge on the card. Only providers with an active subscription get a badge or boost.
- Admin: the Match list shows providers by tier, so Premium providers get first pick of new leads.

## Online payments (Flutterwave)

Clients pay the K100 connection fee and providers pay subscriptions through Flutterwave hosted checkout (mobile money and cards, ZMW). Manual recording in the admin dashboard still works.

Setup:
1. Flutterwave dashboard → Settings → API: copy the **Secret key** into Render as `FLW_SECRET_KEY`. Use test keys first.
2. Settings → Webhooks: set the URL to `https://<your-service>.onrender.com/api/pay/webhook` and a **Secret hash** (any long random string). Put the same string in Render as `FLW_SECRET_HASH`.
3. Render env: `WEB_URL=https://qczambia.web.app` (no trailing slash) and `PAYMENT_EMAIL` (a QCZ inbox used when a payer gives no email).
4. Make sure mobile money for Zambia is enabled on your Flutterwave account (it may need approval).

How it works: the server creates a payment link; the customer pays; Flutterwave redirects to `/pay-result` on the web app, which asks the server to verify with Flutterwave. The webhook does the same if the customer closes the page. A payment is applied once only (checked by amount, currency and reference). Providers pay from the **Plans** page; admin can create links for a provider or a matched client and send them over WhatsApp.

## Cities

Providers and client requests each have a **city** (plus a free-text area or neighbourhood). The list is `CITIES` in `server/src/meta.js`; add or remove names there and redeploy.
- Browse has a city filter (remembered on the visitor's device). The request form pre-selects the city of the provider the client clicked.
- Admin has a city filter, and the Match list only offers providers in the client's city. Transport requests are exempt (Mazabuka to Lusaka trips cross cities). The server warns on a city mismatch and lets you override.
- Existing data: run `npm run migrate-city` once in `server`. It reads the city from the area text (for example "Kaonga, Mazabuka") and lists anything it cannot work out. Those rows show a "Set city…" dropdown in admin.
