// Operational assumptions. Review and customize before relying on quotes.
export const CONFIG = {
  fuelFallback: { price: 4.786, asOf: "2026-12-21", source: "Saved EIA weekly fallback; verify before use" },
  cost: {
    dry_van: { mpg: 7.28, operatingPerMile: 0.826, soloDriverPerMile: 1.028 },
    // Planning estimates only; not official industry benchmarks.
    reefer: { mpg: 6.8, operatingPerMile: 0.95, soloDriverPerMile: 1.028, equipmentPerMile: 0.12 },
    flatbed: { mpg: 7.0, operatingPerMile: 0.90, soloDriverPerMile: 1.028, equipmentPerMile: 0.06 },
  },
  weightFactor: { baseWeightLb: 35000, mpgLossPer1000Lb: 0.1, minimumMpg: 4.5 },
  // Negotiation margins are configurable business assumptions, not sourced market facts.
  minOverCost: 0.05, targetOverCost: 0.12, openOverCost: 0.20,
  minUnderMarket: 0.07, openOverMarket: 0.10,
  goodOfferAskPct: 0.03, acceptableOfferAskPct: 0.08, lowOfferAskPct: 0.15,
  truckTimeFactor: 1.2,
};
