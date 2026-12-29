# Servbpox – Freight Dispatch & Rate Intelligence

Responsive Next.js web app for US truckload lane analysis. Deployable on Vercel. The ZIP includes the app source; external providers require accounts/keys and their own commercial terms.

## Deploy
1. Extract ZIP. Import the repository into Vercel.
2. If the repository root contains `frontend/`, set Vercel Root Directory to `frontend`; otherwise use the directory containing this `package.json`.
3. Deploy. No secrets are required for basic cost-only mode.
4. Configure optional API keys in Vercel Project → Settings → Environment Variables, then redeploy.

## Optional integrations

### Truckstop Rate Insights (market rate)
- Request API access and a bearer token from [Truckstop Developer Portal](https://developer.truckstop.com/reference/rate-insights-v3).
- Set `TRUCKSTOP_BEARER_TOKEN`.
- Dry van uses `V`, the equipment code shown in Truckstop's public Booked Rate Estimate example. Confirm the exact reefer/flatbed codes with Truckstop and set `TRUCKSTOP_EQUIPMENT_REEFER` / `TRUCKSTOP_EQUIPMENT_FLATBED` accordingly. Those codes are not guessed by this project.
- The integration calls `POST https://api.truckstop.com/modeledrate/v3/booked/rateestimate` and passes origin/destination, equipment, weight and mileage. It uses Truckstop's predicted booked rate and range. If the provider is not configured or errors, pricing falls back to manual DAT RPM or cost-only mode.
- API access, plan, rate limits and commercial use are controlled by Truckstop; this is not a free/unlimited key.

### HERE truck routing
- Create a HERE project and obtain a Routing API key at [HERE Platform](https://platform.here.com/).
- Set `HERE_API_KEY`. The app then requests `transportMode=truck` and supplies gross weight and configurable dimensions.
- Set `TRUCK_HEIGHT_CM`, `TRUCK_WIDTH_CM`, `TRUCK_LENGTH_CM`, and `TRUCK_AXLE_COUNT` to the actual vehicle/trailer profile. Defaults are placeholders and must be verified.
- Without HERE key, route mileage falls back to OSRM car routing and is clearly labeled **not truck-legal**. Never rely on that fallback for clearances, restricted roads, permits or final driver directions.

### No-key data services
- Diesel: EIA weekly US diesel series distributed by FRED; cached for 6 hours with a saved fallback.
- Weather: US National Weather Service active alerts and forecast where available.
- Geocoding/autocomplete: Photon / OpenStreetMap, cached; public service availability/rate limits apply.
- Elevation: USGS EPQS sampled along the route (coarse terrain indicator only).

## Pricing rules
- `open`, target and counter are designed not to undercut a broker offer; the minimum acceptable remains the calculated cost/market floor and can be lower than a strong offer.
- Cost assumptions for Reefer/Flatbed and weight-to-MPG adjustment are planning estimates. Replace with your fleet's actual fuel, maintenance, insurance, driver, trailer, deadhead and accessorial costs.
- If market data is absent, the UI labels the basis as cost-only, not a live market quote.

## Performance and reliability
- API requests have timeouts; external enrichment is isolated/falls back where possible. Vercel caching is used for geocoding, weather, elevation, route and diesel data.
- This cannot guarantee zero downtime: third-party APIs, Vercel limits, network conditions and account quotas can affect availability. Add Vercel monitoring/alerts and a persistent cache (e.g. managed Redis/KV) before production/high-volume use.
- This app is responsive for phones, tablets and desktops. It is a web app; PWA/offline installation is not included in this release.

## Run locally
```bash
cd frontend
npm install
npm test
npm run dev
```

## Sources
See `frontend/SOURCES.md` for provider references and known limitations.
