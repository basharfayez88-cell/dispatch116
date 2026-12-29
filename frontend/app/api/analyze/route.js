import { CONFIG } from "../../../lib/config.js";
import { price } from "../../../lib/pricing.js";

export const maxDuration = 30;
export const runtime = "nodejs";
const timeout = (ms=7000) => AbortSignal.timeout(ms);
async function json(url, options={}) {
  const r = await fetch(url, { ...options, signal: timeout(options.timeout || 7000), next: { revalidate: options.revalidate ?? 300 } });
  if (!r.ok) throw new Error(`upstream ${r.status}`);
  return r.json();
}
const fail = (msg, status) => Response.json({ error: msg }, { status });

// Photon is used for geocoding; preserve city/state/ZIP for rate-provider requests.
async function geocode(q) {
  const data = await json(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8&lang=en`, { revalidate: 3600 });
  const f = (data.features || []).find(x => x.properties?.countrycode === "US");
  if (f) {
    const p = f.properties;
    return { coords: f.geometry.coordinates, city: p.city || p.name || p.county || q, state: p.state || "", zip: p.postcode || "" };
  }
  // Nominatim fallback
  const n = await json(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=us&addressdetails=1&limit=1&q=${encodeURIComponent(q)}`, { headers: { "User-Agent": "Servbpox/1.0 (freight planning app)" }, revalidate: 3600 });
  if (!n[0]) return null;
  const a = n[0].address || {};
  return { coords: [Number(n[0].lon), Number(n[0].lat)], city: a.city || a.town || a.village || a.county || q, state: a.state || "", zip: a.postcode || "" };
}
async function fuel() {
  try {
    const r = await fetch("https://fred.stlouisfed.org/graph/fredgraph.csv?id=GASDESW", { signal: timeout(), next: { revalidate: 21600 } });
    const rows = (await r.text()).trim().split("\n");
    const [asOf, v] = rows.at(-1).split(",");
    if (r.ok && Number(v) > 0) return { price: Number(v), asOf, source: "EIA weekly diesel via FRED" };
  } catch {}
  return CONFIG.fuelFallback;
}
async function forecast(point, date) {
  try {
    const [lon, lat] = point;
    const p = await json(`https://api.weather.gov/points/${lat.toFixed(4)},${lon.toFixed(4)}`, { revalidate: 1800 });
    const f = await json(p.properties.forecast, { revalidate: 1800 });
    const x = f.properties.periods.find(q => q.startTime.startsWith(date));
    return x ? `${x.shortForecast}, ${x.temperature}°${x.temperatureUnit}, wind ${x.windSpeed}` : "Forecast not published for this date";
  } catch { return "Forecast unavailable"; }
}
async function weather(coords) {
  const points = [0, .5, 1].map(t => coords[Math.round(t * (coords.length - 1))]);
  const res = await Promise.allSettled(points.map(([lon,lat]) => json(`https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lon.toFixed(4)}`, { revalidate: 600 })));
  const ok = res.filter(x => x.status === "fulfilled");
  const alerts = ok.flatMap(x => (x.value.features || []).map(f => f.properties.headline || f.properties.event));
  return { checked: ok.length, alerts: [...new Set(alerts)].slice(0, 12) };
}
async function terrain(coords) {
  const sample = Array.from({length: 9}, (_,i) => coords[Math.round(i*(coords.length-1)/8)]);
  const res = await Promise.allSettled(sample.map(([x,y]) => json(`https://epqs.nationalmap.gov/v1/json?x=${x}&y=${y}&units=Feet&wkid=4326`, {revalidate: 86400})));
  const h = res.map(r => Number(r.value?.value)).filter(n => Number.isFinite(n) && n > -1000);
  if (h.length < 5 || coords.length < 5) return null;
  const gain = h.slice(1).reduce((t,n,i) => t + Math.max(0,n-h[i]),0);
  const max = Math.max(...h);
  return { max: Math.round(max), gain: Math.round(gain), mountain: max > 5000 || gain > 6000, samples: h.length };
}
async function routeFor(origin, destination, vehicle) {
  const key = process.env.HERE_API_KEY;
  if (key) {
    const params = new URLSearchParams({
      transportMode: "truck", origin: `${origin.coords[1]},${origin.coords[0]}`,
      destination: `${destination.coords[1]},${destination.coords[0]}`,
      return: "summary,polyline", apikey: key,
      "truck[grossWeight]": String(Math.round(vehicle.weightLb * 0.453592)),
      "truck[height]": process.env.TRUCK_HEIGHT_CM || "400",
      "truck[width]": process.env.TRUCK_WIDTH_CM || "260",
      "truck[length]": process.env.TRUCK_LENGTH_CM || "2200",
      "truck[axleCount]": process.env.TRUCK_AXLE_COUNT || "5",
    });
    const data = await json(`https://router.hereapi.com/v8/routes?${params}`, { revalidate: 600 });
    const section = data.routes?.[0]?.sections?.[0];
    if (!section) throw new Error("HERE returned no truck route");
    const summary = section.summary;
    // Decode HERE flexible polyline via package-free fallback: geometry isn't needed for rate calculation.
    return { miles: summary.length / 1609.344, seconds: summary.duration, coords: [origin.coords, destination.coords], provider: "HERE truck routing", truckLegal: true, shape: section.polyline || null };
  }
  // Fallback is explicitly car routing; never label it truck-safe.
  const [a,z] = [origin.coords, destination.coords];
  const data = await json(`https://router.project-osrm.org/route/v1/driving/${a};${z}?overview=full&geometries=geojson`, { revalidate: 600 });
  const r = data.routes?.[0];
  if (!r) throw new Error("No route");
  return { miles: r.distance/1609.344, seconds: r.duration, coords: r.geometry.coordinates, provider: "OSRM car route (not truck-legal)", truckLegal: false, shape: null };
}
function equipmentCode(type) {
  const names = { dry_van: "TRUCKSTOP_EQUIPMENT_DRY_VAN", reefer: "TRUCKSTOP_EQUIPMENT_REEFER", flatbed: "TRUCKSTOP_EQUIPMENT_FLATBED" };
  return process.env[names[type]] || (type === "dry_van" ? "V" : ""); // V is the documented van example; other codes are account/config specific.
}
async function truckstopRate({origin,destination,miles,weightLb,type,date}) {
  const token = process.env.TRUCKSTOP_BEARER_TOKEN;
  const code = equipmentCode(type);
  if (!token || !code) return null;
  const ship = new Date(`${date}T12:00:00Z`);
  const iso = ship.toISOString();
  const body = {
    LoadId: crypto.randomUUID(), RateDateTime: new Date().toISOString(), BookedDateTime: iso,
    ShipDateTime: iso, DeliveryDateTime: new Date(ship.getTime()+Math.max(1,miles/450)*86400000).toISOString(),
    Origin: { City: origin.city, StateCode: origin.state, ZipCode: origin.zip || undefined, Latitude: origin.coords[1], Longitude: origin.coords[0] },
    Destination: { City: destination.city, StateCode: destination.state, ZipCode: destination.zip || undefined, Latitude: destination.coords[1], Longitude: destination.coords[0] },
    Mileage: Math.round(miles), TransportationMode: "TL", EquipmentCode: code,
    Weight: Math.round(weightLb), MultiPickDrop: "NO", FuelIncluded: true,
  };
  try {
    const data = await json("https://api.truckstop.com/modeledrate/v3/booked/rateestimate", {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body), revalidate: 0,
    });
    if (data.result !== "Success" || !(Number(data.predictedRate) > 0)) return null;
    return { provider: "Truckstop Rate Insights", total: Number(data.predictedRate), lower: Number(data.lowerRate), upper: Number(data.upperRate), rpm: Number(data.ratePerMile) || Number(data.predictedRate)/miles, confidence: data.dataRecordsScore ?? null, message: data.message || "" };
  } catch { return null; }
}
export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  const originText = String(b.origin || "").trim().slice(0,100), destText = String(b.destination || "").trim().slice(0,100);
  const num = (v,max) => Number(v)>0 && Number(v)<=max ? Number(v) : null;
  if (originText.length<3 || destText.length<3 || !["dry_van","reefer","flatbed"].includes(b.truck_type) || ![1,2].includes(Number(b.drivers)) || !num(b.load_weight_lb,48000) || !/^\d{4}-\d{2}-\d{2}$/.test(String(b.trip_date||"")) || (b.dat_rpm && !num(b.dat_rpm,20)) || (b.offer && !num(b.offer,100000))) return fail("تأكد من المدخلات.",400);
  try {
    const [o,d] = await Promise.all([geocode(originText),geocode(destText)]);
    if (!o || !d) return fail("لم أتمكن من تحديد المدينة. استخدم City, ST أو ZIP.",422);
    const vehicle = { weightLb: num(b.load_weight_lb,48000) };
    const [route,f] = await Promise.all([routeFor(o,d,{...vehicle}),fuel()]);
    const miles = route.miles;
    if (!(miles>1)) return fail("نقطتا التحميل والتسليم متطابقتان أو المسافة غير صالحة.",422);
    const [market, w, from, to, land] = await Promise.all([
      truckstopRate({origin:o,destination:d,miles,weightLb:vehicle.weightLb,type:b.truck_type,date:b.trip_date}),
      weather(route.coords), forecast(o.coords,b.trip_date), forecast(d.coords,b.trip_date), terrain(route.coords),
    ]);
    const manualRpm = num(b.dat_rpm,20);
    const selectedRpm = market?.rpm || manualRpm;
    const pricing = price({ miles, truck:b.truck_type, drivers:Number(b.drivers), datRpm:selectedRpm, offer:num(b.offer,100000), fuelPrice:f.price, weightLb:vehicle.weightLb, marketSource: market?.provider || "DAT اليدوي" });
    return Response.json({ miles:Math.round(miles), hours:Math.round(route.seconds/3600*10)/10, routeProvider:route.provider, truckLegal:route.truckLegal, routeShape:route.shape, fuel:f, weather:w, forecast:{from,to}, terrain:land, marketRate:market, marketSource:market?.provider || (manualRpm ? "Manual DAT input" : "Unavailable"), ...pricing }, { headers:{"Cache-Control":"no-store"} });
  } catch { return fail("تعذر حساب المسار حاليًا. حاول مجددًا أو تحقق من مزود الخرائط ومفتاح HERE.",502); }
}
