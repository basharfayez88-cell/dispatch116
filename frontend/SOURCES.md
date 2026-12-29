# Sources and assumptions

- DAT RateView product: https://www.dat.com/solutions/truck-freight-rates — commercial market benchmarking product.
- DAT API overview: https://www.dat.com/api-integration — developer portal/API access is account-based.
- Truckstop Rate Insights V3: https://developer.truckstop.com/reference/rate-insights-v3 — estimates booked/posted market rates from lane/load attributes.
- Truckstop Booked Rate Estimate: https://developer.truckstop.com/reference/booked-rates-1 — documented POST endpoint, bearer auth, request fields and response fields. The public example shows `EquipmentCode: V` for a van.
- HERE Routing API v8: https://docs.here.com/routing/docs/routing-v8-intro — supports truck transport mode and route attributes; API key and suitable plan required.
- Trimble PC*Miler: https://developer.trimble.com/docs/pc-miler/tools/api — commercial truck-safe/legal routing, dimensions, weight and road restrictions; alternative paid provider.
- EIA diesel via FRED series GASDESW: https://fred.stlouisfed.org/series/GASDESW.
- NWS API: https://www.weather.gov/documentation/services-web-api.
- Photon geocoder: https://photon.komoot.io/.
- USGS Elevation Point Query Service: https://epqs.nationalmap.gov/.

## Important assumptions
- Reefer/Flatbed cost rates, MPG and weight penalties in `lib/config.js` are illustrative operating assumptions, not official rates. Validate using company data.
- HERE vehicle dimensions default to example placeholders. Enter actual tractor/trailer dimensions, weight and axle configuration.
- Truckstop reefer/flatbed equipment codes must be confirmed from the user's Truckstop account/API documentation and entered as environment variables. Only van code `V` is used by default because it appears in the public example.
- Truckstop API access, credentials, commercial permissions, pricing and quotas are subject to Truckstop agreement.
- OSRM is a car-routing fallback, not a legal truck route.
- Weather forecast availability is limited by NWS forecast horizon; current alerts are not a guarantee of future conditions.
- Elevation sampling is coarse and not a certified mountain/grade analysis.
