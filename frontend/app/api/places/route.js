// Photon geocoding proxy; debounce requests in the client and cache at the edge.
export const runtime = "nodejs";
export async function GET(request) {
  const q = new URL(request.url).searchParams.get("q")?.trim().slice(0,100) || "";
  if (q.length < 3) return Response.json({ results: [] });
  try {
    const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=en`, { headers:{"User-Agent":"Servbpox/1.1 freight planning"}, next:{revalidate:3600}, signal:AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error("geocoder unavailable");
    const data = await r.json();
    const results = (data.features||[]).filter(x=>x.properties?.countrycode==="US").map(x=>{const p=x.properties;return {label:[p.name,p.state,p.postcode].filter(Boolean).join(", ")};}).filter(x=>x.label).slice(0,5);
    return Response.json({results,provider:"Photon / OpenStreetMap"},{headers:{"Cache-Control":"public, s-maxage=3600, stale-while-revalidate=86400"}});
  } catch { return Response.json({results:[],unavailable:true},{status:200,headers:{"Cache-Control":"no-store"}}); }
}
