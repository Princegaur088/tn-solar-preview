// Estimates for the calculator and the scroll story.
//
// Every price, panel and output figure here is taken from tnsolarsolution.com
// (price table and FAQ, read on 1 Dec 2026). Subsidy rules are from public
// reporting on PM Surya Ghar, Tamil Nadu G.O. 102 (19 Sep 2026) and PM-KUSUM.
// Change a number here and the whole site follows.

// Home packages with subsidy, bifacial 540 W panels: [kW, ₹ installed].
const HOME_PRICES = [[2, 160000], [3, 220000], [5, 340000]];
// Commercial price bands from the site: [kW, ₹ installed], low end of each band.
const BUSINESS_PRICES = [[5, 300000], [10, 500000], [20, 950000], [40, 1700000], [50, 2100000], [95, 3700000]];

export const PANEL_W = 540; // bifacial panels used in the home packages
export const UNITS_PER_KW = 120; // a month: the site says 3 kW makes about 360 units
// The site says a 3 kW home covers bills of about ₹2,500 to ₹3,500 a month.
export const HOME_SAVING_PER_KW = 1000; // ₹ a month
export const BUSINESS_SAVING_PER_KW = 1100; // ₹ a month, business units cost more

// Tamil Nadu home bills arrive every two months; business bills are entered per month.
export const SEGMENTS = {
  home: { min: 1000, max: 30000, step: 200, start: 6000, minKw: 1, maxKw: 10, months: 2 },
  business: { min: 5000, max: 150000, step: 1000, start: 40000, minKw: 5, maxKw: 95, months: 1 },
  // Farm power for irrigation is free in Tamil Nadu, so the farm question is pump size.
  farm: { pumps: [3, 5, 7.5, 10], start: 5 },
};

const round1000 = (n) => Math.round(n / 1000) * 1000;

// Straight lines between the published price points, extended at both ends.
function priceFrom(table, kw) {
  let i = 0;
  while (i < table.length - 2 && kw > table[i + 1][0]) i++;
  const [k0, p0] = table[i], [k1, p1] = table[i + 1];
  return round1000(p0 + ((kw - k0) * (p1 - p0)) / (k1 - k0));
}
export const priceFor = (segment, kw) => priceFrom(segment === 'home' ? HOME_PRICES : BUSINESS_PRICES, kw);

// Central PM Surya Ghar: ₹30,000 a kW for the first 2 kW, ₹18,000 for the third.
export const homeCentral = (kw) => (kw >= 3 ? 78000 : Math.floor(kw) * 30000);
// Tamil Nadu top-up, G.O. 102: ₹5,000, ₹10,000, ₹22,000 for 1, 2, 3 kW and above.
export const homeState = (kw) => (kw >= 3 ? 22000 : kw >= 2 ? 10000 : kw >= 1 ? 5000 : 0);

// Business: no cash subsidy. 40% of the cost can be written off against
// profit in the first year (accelerated depreciation).
export const AD_SHARE = 0.4;
// PM-KUSUM shares of the pump cost. The farmer pays the rest; part can be a bank loan.
export const KUSUM = { central: 0.3, state: 0.3 };

export function estimate(segment, bill) {
  if (segment === 'farm') {
    return { segment, hp: bill, central: KUSUM.central, state: KUSUM.state, farmer: 1 - KUSUM.central - KUSUM.state };
  }
  const s = SEGMENTS[segment];
  const monthly = bill / s.months;
  const perKw = segment === 'home' ? HOME_SAVING_PER_KW : BUSINESS_SAVING_PER_KW;
  const wanted = monthly / perKw;
  const kw = Math.min(s.maxKw, Math.max(s.minKw, Math.round(wanted)));
  const capped = wanted > s.maxKw + 0.5;
  const cost = priceFor(segment, kw);
  const central = segment === 'home' ? homeCentral(kw) : 0;
  const state = segment === 'home' ? homeState(kw) : 0;
  const net = cost - central - state;
  const saving = Math.round(Math.min(monthly * 0.9, kw * perKw) / 10) * 10; // a month
  return {
    segment, kw, capped, cost, central, state, net,
    writeOff: segment === 'business' ? round1000(cost * AD_SHARE) : 0,
    panels: Math.ceil((kw * 1000) / PANEL_W),
    units: kw * UNITS_PER_KW,
    saving,
    billAfter: Math.max(0, Math.round((monthly - saving) / 10) * 10), // a month
    paybackYears: net / (saving * 12),
  };
}
