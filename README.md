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
