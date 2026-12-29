"use client";
import { useEffect, useRef, useState } from "react";

const box = "w-full rounded-lg bg-slate-900 border border-slate-700 p-3 text-slate-100 placeholder:text-slate-500";
const money = (n) => "$" + Number(n || 0).toLocaleString("en-US");
const color = { good: "border-green-400", negotiate: "border-amber-400", low: "border-red-400", check: "border-sky-400" };

function PlaceInput({ name, placeholder, required }) {
  const [value, setValue] = useState("");
  const [items, setItems] = useState([]);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const timer = useRef(null);
  useEffect(() => {
    clearTimeout(timer.current);
    if (value.trim().length < 3) { setItems([]); return; }
    timer.current = setTimeout(async () => {
      setBusy(true);
      try {
        const r = await fetch(`/api/places?q=${encodeURIComponent(value.trim())}`);
        const j = await r.json(); setItems(j.results || []); setShow(true);
      } catch { setItems([]); }
      finally { setBusy(false); }
    }, 450);
    return () => clearTimeout(timer.current);
  }, [value]);
  return <div className="relative">
    <input className={box} name={name} value={value} onChange={e => setValue(e.target.value)} onFocus={() => items.length && setShow(true)} onBlur={() => setTimeout(() => setShow(false), 140)} placeholder={placeholder} required={required} autoComplete="off" />
    {show && items.length > 0 && <ul className="absolute z-20 mt-1 max-h-52 w-full overflow-auto rounded-lg border border-slate-700 bg-slate-900 shadow-xl">
      {items.map((x, i) => <li key={`${x.label}-${i}`}><button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-slate-800" onMouseDown={e => e.preventDefault()} onClick={() => { setValue(x.label); setShow(false); }}>{x.label}</button></li>)}
    </ul>}
    {busy && <span className="absolute right-3 top-3 text-xs text-slate-500">Searching…</span>}
  </div>;
}

export default function Page() {
  const [d, setD] = useState(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); const body = Object.fromEntries(new FormData(e.target));
    setBusy(true); setError(""); setD(null);
    try {
      const r = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || "تعذر تحليل الرحلة."); setD(j);
    } catch (err) { setError(err.message || "صار خطأ. جرب مرة ثانية."); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-2xl space-y-5 p-4 sm:p-6">
    <header className="space-y-1"><p className="text-xs font-semibold tracking-[.22em] text-amber-400">FREIGHT NEGOTIATION TOOL</p><h1 className="text-3xl font-bold">Servbpox</h1><p className="text-sm text-slate-400">Truck rate, cost and route risk analyzer</p></header>
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
      <label className="block space-y-1 text-sm"><span>Pickup location</span><PlaceInput name="origin" placeholder="Memphis, TN or ZIP code" required /></label>
      <label className="block space-y-1 text-sm"><span>Delivery location</span><PlaceInput name="destination" placeholder="Dallas, TX or ZIP code" required /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1 text-sm"><span>Equipment</span><select className={box} name="truck_type"><option value="dry_van">Dry Van</option><option value="reefer">Reefer</option><option value="flatbed">Flatbed</option></select></label>
        <label className="space-y-1 text-sm"><span>Drivers</span><select className={box} name="drivers"><option value="1">1 Driver</option><option value="2">2 Drivers</option></select></label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1 text-sm"><span>Load weight (lb)</span><input className={box} name="load_weight_lb" type="number" max="48000" min="1" placeholder="40000" required /></label>
        <label className="space-y-1 text-sm"><span>Trip date</span><input className={box} name="trip_date" type="date" required /></label>
      </div>
      <div className="space-y-3 rounded-xl border border-sky-900 bg-sky-950/20 p-3">
        <p dir="rtl" className="text-sm font-semibold text-sky-300">بيانات التسعير (اختيارية، لكن DAT مهم لتقدير السوق)</p>
        <label className="block space-y-1 text-sm"><span>DAT lane rate ($/mile, incl. fuel)</span><input className={box} name="dat_rpm" type="number" step="0.01" min="0.01" max="20" placeholder="مثال: 2.85" /></label>
        <label className="block space-y-1 text-sm"><span>Broker offer ($ total)</span><input className={box} name="offer" type="number" min="1" max="100000" placeholder="1500" /></label>
      </div>
      <button disabled={busy} className="w-full rounded-lg bg-amber-400 p-3 font-bold text-slate-950 disabled:opacity-60">{busy ? "Analyzing route…" : "Analyze load"}</button>
    </form>
    {error && <p dir="rtl" role="alert" className="rounded-lg border border-red-900 bg-red-950/30 p-3 text-red-300">{error}</p>}
    {d && <section className="space-y-3">
      <div className="rounded-xl border border-slate-800 p-4"><p className="text-xl font-semibold">{d.miles.toLocaleString()} miles</p><p className="text-sm text-slate-400">حوالي {d.hours} ساعة قيادة تقديرية · {d.routeProvider}</p><p className={`mt-1 text-sm ${d.truckLegal ? "text-green-300" : "text-amber-300"}`} dir="rtl">{d.truckLegal ? "تم استخدام مسار مخصص للشاحنات عبر HERE؛ راجع اللوائح واللوحات الميدانية دائمًا." : "المسار الحالي للسيارات فقط، وليس مسارًا قانونيًا للشاحنات. أضف HERE_API_KEY لتفعيل توجيه الشاحنات."}</p></div>
      {!d.available && <p dir="rtl" className="text-amber-300">{d.reason}</p>}
      {d.verdict && <div dir="rtl" className={`rounded-xl border-2 bg-slate-900 p-4 ${color[d.verdict.level]}`}><p className="font-semibold">{d.verdict.text}</p>{d.verdict.counter && <p className="mt-2 text-lg">سعر الرد المقترح: <b>{money(d.verdict.counter)}</b></p>}</div>}
      {d.available && <>
        {[ ["Opening ask", d.open], ["Target rate", d.target], ["Minimum acceptable", d.min] ].map(([label, x]) => <div key={label} className="rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="text-sm text-slate-400">{label}</p><p className="text-2xl font-bold">{money(x.total)} <span className="text-sm font-normal text-slate-400">({money(x.perMile)}/mi)</span></p></div>)}
        <p dir="rtl" className="text-sm text-slate-400">أساس الحساب: {d.basis}. مصدر السوق: {d.marketSource || "غير متاح"}. {d.belowCost ? "تنبيه: سعر السوق أقل من التكلفة التقديرية." : ""}</p>{d.marketRate && <div dir="rtl" className="rounded-lg border border-emerald-900 bg-emerald-950/20 p-3 text-sm"><b>تقدير Truckstop Rate Insights:</b> {money(d.marketRate.total)} ({money(d.marketRate.rpm)}/mile) · النطاق {money(d.marketRate.lower)}–{money(d.marketRate.upper)}{d.marketRate.confidence != null ? ` · جودة البيانات ${d.marketRate.confidence}` : ""}</div>}
        {d.miles < 250 && <p dir="rtl" className="text-sm text-amber-300">رحلة قصيرة: راجع وقت الانتظار والتحميل والتفريغ والـ deadhead قبل قبول السعر.</p>}
        {d.expenses && <details className="rounded-xl border border-slate-800 p-4"><summary className="cursor-pointer font-semibold">تفاصيل التكلفة والربح التقديري</summary>{Object.entries(d.expenses).map(([k,v]) => <p key={k} className="mt-1 text-sm">{k}: {money(v)}</p>)}<p className="mt-2">الربح التقديري عند الهدف: {money(Math.round(d.target.total-d.expenses.total))}</p><p className="text-xs text-slate-500">لا تشمل الرسوم، deadhead، التأمين الفعلي، التمويل، الصيانة الاستثنائية أو detention.</p><p className="text-xs text-slate-500">Effective MPG estimate: {d.effectiveMpg}</p></details>}
      </>}
      <details className="rounded-xl border border-slate-800 p-4"><summary className="cursor-pointer font-semibold">مخاطر الطريق والطقس</summary><p className="mt-2 text-sm">تنبيهات الطقس الحالية على {d.weather.checked}/5 نقاط: {d.weather.alerts.length ? d.weather.alerts.join("؛ ") : "لا توجد تنبيهات مسترجعة."}</p><p className="mt-2 text-sm">توقع الانطلاق: {d.forecast.from}</p><p className="text-sm">توقع الوصول: {d.forecast.to}</p>{d.terrain ? <p className="mt-2 text-sm">{d.terrain.mountain ? "مسار مرتفع/جبلي محتمل. " : ""}أعلى ارتفاع {d.terrain.max} قدم، وصعود تراكمي تقريبي {d.terrain.gain} قدم.</p> : <p className="text-sm">بيانات التضاريس غير متاحة.</p>}<p className="mt-2 text-xs text-slate-500">الطقس الحالي ليس ضمانًا لتوقع يوم الرحلة. المسار لا يتحقق من قيود الشاحنات أو الجسور أو التصاريح.</p></details>
      <p className="text-xs text-slate-500">Diesel: ${d.fuel.price}/gal · {d.fuel.asOf} · {d.fuel.source}</p>
    </section>}
    <footer dir="rtl" className="border-t border-slate-800 pt-4 text-xs leading-6 text-slate-500">أداة تقدير ومساندة تفاوض وليست عرض سعر مضمونًا. عند تفعيل TRUCKSTOP_BEARER_TOKEN تستخدم تقدير Truckstop الرسمي؛ وإلا يمكن إدخال DAT يدويًا. أرقام reefer وflatbed وعوامل التكلفة افتراضات قابلة للتعديل وليست بيانات رسمية. تحقق من السوق والتكاليف الفعلية قبل اتخاذ قرار.</footer>
  </main>;
}
