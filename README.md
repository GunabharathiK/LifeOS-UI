# LifeOS-UI

The web app of My Life Organizer: React 18 + Vite, installable as a PWA. It needs the API from **LifeOS-API**.

## Run it on your computer

You need Node.js 22.13 or later, and LifeOS-API running on port 4000.

```powershell
npm install
```
```powershell
npm run dev
```

Open http://localhost:5173. Requests to `/api` are passed on to `VITE_API_URL` from `.env`, or to http://localhost:4000
if it is not set (see `vite.config.js`).

## Tests

```powershell
npm test
```

The browser tests run the production build against the real API with a throwaway database. They need LifeOS-API,
with its packages installed, in a folder beside this one. Set `LIFEOS_API_DIR` if it is somewhere else.

```powershell
npm run build
```
```powershell
npm run test:e2e
```

They use the installed Microsoft Edge. Set `PW_CHANNEL=chrome` to use Chrome.

## Deploy

On Vercel, `vercel.json` passes `/api` on to the API on Render; change the address there if the API moves. The API's
`CLIENT_ORIGINS` must include the Vercel address, or logging in is refused with "Request blocked".

Without Vercel, `npm run build` writes the app to `dist/`. The API serves that folder in production, so both share one address, which sign-in
relies on. See `docs/DEPLOYMENT.md` in LifeOS-API. The architecture, module rules and API are described in that `docs` folder too.
