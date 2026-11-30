// Savings estimate. Numbers come from the current site's 3 kW example:
// ₹2,20,000 installed, 360–420 units and ₹3,000–3,600 saved per month.
// ponytail: one linear price per kW for every size and segment. Large commercial
// systems cost less per kW; add real price slabs when the owner supplies them.
export const COST_PER_KW = 220000 / 3;
export const SAVING_PER_KW = 1100; // ₹ per kW per month
export const UNITS_PER_KW = 130; // units per kW per month

export const SEGMENTS = {
  home: { min: 500, max: 15000, step: 100, start: 3000, maxKw: 10 },
  business: { min: 5000, max: 300000, step: 1000, start: 40000, maxKw: 250 },
  farm: { min: 1000, max: 30000, step: 500, start: 6000, maxKw: 25 },
};

// PM Surya Ghar residential slabs: ₹30,000 per kW up to 2 kW, ₹78,000 from 3 kW.
const homeSubsidy = (kw) => (kw >= 3 ? 78000 : kw * 30000);

export function estimate(segment, bill) {
  const { maxKw } = SEGMENTS[segment];
  const kw = Math.min(maxKw, Math.max(1, Math.round(bill / SAVING_PER_KW)));
  const cost = Math.round(kw * COST_PER_KW);
  const subsidy = segment === 'home' ? homeSubsidy(kw) : 0;
  const net = cost - subsidy;
  const saving = Math.round(Math.min(bill * 0.9, kw * SAVING_PER_KW));
  return { kw, cost, subsidy, net, saving, units: kw * UNITS_PER_KW, paybackYears: net / (saving * 12) };
}
