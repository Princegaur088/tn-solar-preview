// Run: node calc.test.mjs
import assert from 'node:assert/strict';
import { estimate, homeCentral, homeState, SEGMENTS } from './calc.js';

// The site's published home packages.
const h3 = estimate('home', 6000); // ₹6,000 every two months = ₹3,000 a month
assert.equal(h3.kw, 3);
assert.equal(h3.cost, 220000);
assert.equal(h3.central, 78000);
assert.equal(h3.state, 22000);
assert.equal(h3.net, 120000);
assert.equal(h3.panels, 6); // 6 × 540 W, as on the site
assert.equal(h3.units, 360);
assert.equal(h3.saving, 2700); // capped at 90% of the monthly bill
assert.equal(h3.billAfter, 300);
assert.equal(estimate('home', 4000).cost, 160000); // 2 kW package
assert.equal(estimate('home', 10000).cost, 340000); // 5 kW package
assert.equal(estimate('home', 10000).panels, 10);

// Subsidy slabs: central PM Surya Ghar and the Tamil Nadu top-up.
assert.deepEqual([1, 2, 3, 5, 10].map(homeCentral), [30000, 60000, 78000, 78000, 78000]);
assert.deepEqual([1, 2, 3, 5, 10].map(homeState), [5000, 10000, 22000, 22000, 22000]);

// Business: no cash subsidy, 40% year-one write-off, published price bands.
const b = estimate('business', 22000); // 20 kW
assert.equal(b.kw, 20);
assert.equal(b.cost, 950000);
assert.equal(b.central + b.state, 0);
assert.equal(b.net, b.cost);
assert.equal(b.writeOff, 380000);
assert.equal(estimate('business', 150000).capped, true);

// Farm: shares only, no rupee amounts.
const f = estimate('farm', 5);
assert.equal(f.central + f.state + f.farmer, 1);

// Across every slider position: sizes stay in range, saving never beats the bill.
for (const seg of ['home', 'business']) {
  const s = SEGMENTS[seg];
  let lastKw = 0;
  for (let bill = s.min; bill <= s.max; bill += s.step) {
    const r = estimate(seg, bill);
    assert.ok(r.kw >= s.minKw && r.kw <= s.maxKw, `${seg} ${bill} kw`);
    assert.ok(r.kw >= lastKw, `${seg} ${bill} size never shrinks as the bill grows`);
    assert.ok(r.saving > 0 && r.saving <= (bill / s.months) * 0.9 + 1, `${seg} ${bill} saving`);
    assert.ok(r.net > 0 && Number.isFinite(r.paybackYears), `${seg} ${bill} payback`);
    lastKw = r.kw;
  }
}
console.log('calc ok');
