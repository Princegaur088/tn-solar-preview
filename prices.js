// Prices page: pick who the solar is for, then a size, and the bars show the
// price, each subsidy coming off, and what is left to pay. Numbers come from calc.js;
// the words stay in the page so English and Tamil share this file.
const { priceFor, homeCentral, homeState, HOME_SAVING_PER_KW, BUSINESS_SAVING_PER_KW, AD_SHARE } = await import(`./calc.js${new URL(import.meta.url).search}`);

const rs = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

// Each row: [where the bar starts, how long it is] as shares of the price, and its amount.
const STORY = {
  home(kw) {
    const price = priceFor('home', kw), central = homeCentral(kw), state = homeState(kw);
    const net = price - central - state, save = kw * HOME_SAVING_PER_KW;
    return {
      rows: {
        price: [0, 1, rs(price)],
        central: [(price - central) / price, central / price, `− ${rs(central)}`],
        state: [net / price, state / price, `− ${rs(state)}`],
        net: [0, net / price, rs(net)],
      },
      save: rs(save),
      payback: (net / (save * 12)).toFixed(1),
    };
  },
  business(kw) {
    const price = priceFor('business', kw), save = kw * BUSINESS_SAVING_PER_KW;
    return {
      rows: {
        price: [0, 1, rs(price)],
        tax: [0, AD_SHARE, rs(Math.round((price * AD_SHARE) / 1000) * 1000)],
      },
      save: rs(save),
      payback: (price / (save * 12)).toFixed(1),
    };
  },
};

const press = (group, on) => group.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));

function show(panel, button) {
  press(panel.querySelectorAll('[data-kw]'), button);
  const s = STORY[panel.dataset.panel](Number(button.dataset.kw));
  for (const [key, [a, w, text]] of Object.entries(s.rows)) {
    const row = panel.querySelector(`[data-row="${key}"]`);
    row.style.setProperty('--a', a);
    row.style.setProperty('--w', w);
    row.querySelector('b').textContent = text;
  }
  panel.querySelector('[data-out="save"]').textContent = s.save;
  panel.querySelector('[data-out="payback"]').textContent = s.payback;
  const bill = panel.querySelector('[data-out="bill"]');
  if (bill) bill.textContent = button.dataset.bill;
}

document.querySelectorAll('[data-panel]').forEach((panel) => {
  if (!STORY[panel.dataset.panel]) return;
  panel.querySelectorAll('[data-kw]').forEach((b) => b.addEventListener('click', () => show(panel, b)));
  show(panel, panel.querySelector('[data-kw][aria-pressed="true"]'));
});

const segs = document.querySelectorAll('[data-seg]');
segs.forEach((b) => b.addEventListener('click', () => {
  press(segs, b);
  document.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== b.dataset.seg; });
}));
