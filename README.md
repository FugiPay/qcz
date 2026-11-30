# Quick Connect Zambia (MERN + Expo)

Replaces the two Google Forms with an app. Same questions, validated, stored in MongoDB, managed from an admin page.

- `server/` Express + MongoDB API
- `web/` React (Vite) site: client request form, artisan sign-up, `#admin` dashboard
- `mobile/` React Native (Expo) app using the same API

## Run
```bash
# API (needs MongoDB running locally or an Atlas URI)
cd server && cp .env.example .env   # set JWT_SECRET and ADMIN_PASSWORD
npm install && npm run dev

# Optional demo data (8 providers, 10 requests; re-run any time, real data is never touched)
#   npm run seed            # add demo data
#   npm run seed -- --clear # remove demo data

# Web (proxies /api to :5000)
cd web && npm install && npm run dev      # open http://localhost:5173/#admin for the dashboard

# Mobile
cd mobile && npm install
# edit mobile/api.js: set API_URL to your computer's LAN IP (or deployed https URL)
npx expo start                            # scan the QR code with Expo Go
```

## Deploy
Server on Render (set env vars, MongoDB Atlas), web on Firebase Hosting with `VITE_API_URL=https://<render-url>/api` and `CLIENT_ORIGIN` set to the web URL. Build the phone app with EAS (`eas build`).

## Notes
- The second page of each Google Form was only partly readable, so artisan fields beyond the NRC/phone/area section (services, experience, MoMo number, terms) are my best guess. Adjust `server/src/models/Provider.js` and the two provider forms to match.
- NRC is stored with `select: false` and only returned to the admin endpoint.
