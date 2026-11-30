# Quick Connect Zambia (MERN + Expo)

A phone-directory style platform. People list the services they offer (artisans, domestic help, errands,
transport, houses and apartments); visitors browse and call or WhatsApp them directly.

- `server/` Express + MongoDB API
- `web/` React (Vite) site: browse, list yourself, `#admin` dashboard to approve listings
- `mobile/` React Native (Expo) app using the same API

## Run
```bash
# API (needs MongoDB locally or an Atlas URI)
cd server && cp .env.example .env   # set JWT_SECRET, ADMIN_PASSWORD, MONGO_URI
npm install && npm run dev
npm run seed              # optional demo listings; `npm run seed -- --clear` removes them

# Web (proxies /api to :5000)
cd web && npm install && npm run dev      # dashboard at http://localhost:5173/#admin

# Mobile
cd mobile && npm install
# edit mobile/api.js: set API_URL to your computer's LAN IP or the deployed https URL
npx expo start
```

## How it works
- New listings arrive as `pending`. Approve them in the admin dashboard (status `verified`) and they appear publicly.
- Phone/WhatsApp numbers are public on approved listings, with the owner's consent (checkbox on the form).
- NRC is optional, stored privately, and only visible in the admin dashboard.
- Categories and services live in `server/src/meta.js`; the web and mobile apps read them from `/api/meta`.
