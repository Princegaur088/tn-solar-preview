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

const round1000 = (n) => Math.round(n / 1000) * 1000; // quote in whole thousands

// Central: PM Surya Ghar residential slabs, ₹30,000 per kW up to 2 kW, ₹78,000 from 3 kW.
const homeCentral = (kw) => (kw >= 3 ? 78000 : kw * 30000);
// State: Tamil Nadu slabs as listed on the current site's subsidy page.
const tnState = (kw) => (kw >= 3 ? 22000 : kw * 5000);

// Who pays what: [central ₹, state ₹]. Home amounts are fixed slabs. Business and
// farm are "up to" figures taken from the current site, so they are shown but
// never subtracted from the quoted price.
export function subsidyParts(segment, kw, cost) {
  if (segment === 'home') return [homeCentral(kw), tnState(kw)];
  if (segment === 'farm') return [round1000(cost * 0.6), round1000(cost * 0.3)]; // PM-KUSUM shares
  // Business: 40% on the first 3 kW, 20% on the next 7 kW.
  return [round1000((0.4 * Math.min(kw, 3) + 0.2 * Math.max(0, Math.min(kw, 10) - 3)) * COST_PER_KW), tnState(kw)];
}

export function estimate(segment, bill) {
  const { maxKw } = SEGMENTS[segment];
  const kw = Math.min(maxKw, Math.max(1, Math.round(bill / SAVING_PER_KW)));
  const cost = round1000(kw * COST_PER_KW);
  const [central, state] = subsidyParts(segment, kw, cost);
  const firm = segment === 'home'; // only home subsidies are fixed amounts
  const subsidy = firm ? central + state : 0;
  const net = cost - subsidy;
  const saving = Math.round(Math.min(bill * 0.9, kw * SAVING_PER_KW));
  return { kw, cost, central, state, firm, subsidy, net, saving, units: kw * UNITS_PER_KW, paybackYears: net / (saving * 12) };
}
