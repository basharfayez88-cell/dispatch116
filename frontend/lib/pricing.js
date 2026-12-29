import { CONFIG as C } from "./config.js";
const r2 = (n) => Math.round(n * 100) / 100;
const validPositive = (n) => Number.isFinite(Number(n)) && Number(n) > 0;

export function price({ miles, truck, drivers, datRpm, offer, fuelPrice, weightLb, marketSource = "DAT اليدوي" }) {
  if (!validPositive(miles)) return { available: false, reason: "المسافة غير صالحة." };
  const c = Number(drivers) === 1 ? C.cost[truck] : undefined;
  const weight = Number(weightLb) || 0;
  const penalty = c && weight > C.weightFactor.baseWeightLb
    ? ((weight - C.weightFactor.baseWeightLb) / 1000) * C.weightFactor.mpgLossPer1000Lb : 0;
  const effectiveMpg = c ? Math.max(c.mpg - penalty, C.weightFactor.minimumMpg) : null;
  const expenses = c && {
    fuel: r2((miles / effectiveMpg) * (validPositive(fuelPrice) ? Number(fuelPrice) : C.fuelFallback.price)),
    operating: r2(miles * c.operatingPerMile),
    driver: r2(miles * c.soloDriverPerMile),
    equipment: r2(miles * (c.equipmentPerMile || 0)),
  };
  if (expenses) expenses.total = r2(expenses.fuel + expenses.operating + expenses.driver + expenses.equipment);
  const cost = expenses?.total;
  const market = validPositive(datRpm) ? Number(datRpm) * miles : null;
  if (!market && !cost) return { available: false, reason: "أدخل سعر DAT للميل؛ لا تتوفر تكلفة تشغيل معتمدة لهذا الإعداد." };

  let min, target, open;
  if (market) {
    min = Math.max(market * (1 - C.minUnderMarket), cost ? cost * (1 + C.minOverCost) : 0);
    target = Math.max(market, min, cost ? cost * (1 + C.targetOverCost) : 0);
    open = Math.max(market * (1 + C.openOverMarket), target * 1.05);
  } else {
    min = cost * (1 + C.minOverCost);
    target = Math.max(min, cost * (1 + C.targetOverCost));
    open = Math.max(target, cost * (1 + C.openOverCost));
  }
  const hasOffer = validPositive(offer);
  const bid = hasOffer ? Number(offer) : null;
  let verdict = null;
  if (hasOffer) {
    if (bid >= target) {
      verdict = {
        level: market ? "good" : "check",
        text: market ? "العرض يحقق الهدف. يمكنك قبوله، أو طلب زيادة بسيطة دون المخاطرة بالصفقة."
          : "العرض يغطي هدف التكلفة، لكن لا توجد مقارنة سوقية. تحقق من DAT قبل القبول.",
        counter: market && open > bid ? Math.max(Math.round(bid + 1), Math.round(Math.max(open, bid * (1 + C.goodOfferAskPct)))) : null,
      };
    } else if (bid >= min) {
      const ask = Math.max(target, bid * (1 + C.acceptableOfferAskPct));
      target = Math.max(target, bid);
      open = Math.max(open, ask, bid * (1 + C.acceptableOfferAskPct));
      verdict = { level: "negotiate", text: "العرض فوق الحد الأدنى لكنه دون الهدف. فاوض ولا تقبل أقل من الحد الأدنى.", counter: Math.round(Math.max(ask, bid + 1)) };
    } else {
      open = Math.max(open, bid * (1 + C.lowOfferAskPct));
      verdict = { level: "low", text: "العرض دون الحد الأدنى المحسوب. ابدأ من سعر الطلب، وارفض إذا لم يصل التفاوض إلى الحد الأدنى.", counter: Math.round(Math.max(open, bid + 1)) };
    }
  }
  if (hasOffer) open = Math.max(open, bid * (1 + C.goodOfferAskPct));
  const rate = (v) => ({ total: Math.round(v), perMile: r2(v / miles) });
  return {
    available: true,
    basis: market ? (cost ? `${marketSource} + تكلفة تقديرية` : `${marketSource} فقط`) : "التكلفة التقديرية فقط، وليست سعر سوق",
    open: rate(open), target: rate(target), min: rate(min),
    belowCost: Boolean(market && cost && market < cost), expenses: expenses || null,
    effectiveMpg, verdict,
  };
}
