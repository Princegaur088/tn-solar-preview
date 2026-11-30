// Run: node calc.test.mjs
import assert from 'node:assert/strict';
import { estimate, SEGMENTS } from './calc.js';

// The site's published 3 kW example, with central and state subsidy.
const e = estimate('home', 3000);
assert.equal(e.kw, 3);
assert.equal(e.cost, 220000);
assert.equal(e.central, 78000);
assert.equal(e.state, 22000);
assert.equal(e.net, 120000);
assert.equal(e.saving, 2700); // capped at 90% of the bill
assert.equal(e.units, 390);

// Subsidy slabs and size clamps.
assert.equal(estimate('home', 500).kw, 1);
assert.equal(estimate('home', 500).subsidy, 35000);
assert.equal(estimate('home', 2200).subsidy, 70000);
assert.equal(estimate('home', 15000).kw, SEGMENTS.home.maxKw);
assert.equal(estimate('home', 15000).subsidy, 100000);

// Business and farm figures are "up to": shown, never subtracted from the price.
const b = estimate('business', 40000);
assert.equal(b.net, b.cost);
assert.equal(b.central, 191000); // 40% of 3 kW + 20% of 7 kW, in whole thousands
const f = estimate('farm', 6000);
assert.equal(f.net, f.cost);
assert.equal(f.cost, 367000);
assert.equal(f.central, 220000);
assert.equal(f.state, 110000);

// Saving never exceeds the bill, payback is finite, across every slider position.
for (const [seg, s] of Object.entries(SEGMENTS)) {
  for (let bill = s.min; bill <= s.max; bill += s.step) {
    const r = estimate(seg, bill);
    assert.ok(r.saving > 0 && r.saving <= bill * 0.9 + 1, `${seg} ${bill}`);
    assert.ok(Number.isFinite(r.paybackYears) && r.paybackYears > 0, `${seg} ${bill}`);
    assert.ok(r.central + r.state < r.cost, `${seg} ${bill} subsidy below price`);
  }
}
console.log('calc ok');
