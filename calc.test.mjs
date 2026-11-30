// Run: node calc.test.mjs
import assert from 'node:assert/strict';
import { estimate, SEGMENTS } from './calc.js';

// The site's published 3 kW example.
const e = estimate('home', 3000);
assert.equal(e.kw, 3);
assert.equal(e.cost, 220000);
assert.equal(e.subsidy, 78000);
assert.equal(e.net, 142000);
assert.equal(e.saving, 2700); // capped at 90% of the bill
assert.equal(e.units, 390);

// Subsidy slabs and size clamps.
assert.equal(estimate('home', 500).kw, 1);
assert.equal(estimate('home', 500).subsidy, 30000);
assert.equal(estimate('home', 2200).subsidy, 60000);
assert.equal(estimate('home', 15000).kw, SEGMENTS.home.maxKw);
assert.equal(estimate('home', 15000).subsidy, 78000);
assert.equal(estimate('business', 40000).subsidy, 0);

// Saving never exceeds the bill, payback is finite, across every slider position.
for (const [seg, s] of Object.entries(SEGMENTS)) {
  for (let bill = s.min; bill <= s.max; bill += s.step) {
    const r = estimate(seg, bill);
    assert.ok(r.saving > 0 && r.saving <= bill * 0.9 + 1, `${seg} ${bill}`);
    assert.ok(Number.isFinite(r.paybackYears) && r.paybackYears > 0, `${seg} ${bill}`);
  }
}
console.log('calc ok');
