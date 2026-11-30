// Story controller: turns scroll position into a "beat" number, then paints
// the photo hero, sky, sun, bill meter and 3D scene from it.
import { estimate, SEGMENTS } from './calc.js';

const WHATSAPP = '916374078085';
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const inr = (n) => '₹' + new Intl.NumberFormat('en-IN').format(Math.round(n));
const round100 = (n) => Math.round(n / 100) * 100;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- Words and numbers that change with the answer to question 1 ----------

const COPY = {
  home: {
    label: 'home',
    problemTitle: 'Power comes in on one wire. Money goes out on it.',
    problemBody: 'Fans, fridge, AC, water motor. Every unit this home uses is bought from the grid, and a new bill arrives every two months.',
    meter: 'Bill a month',
    billLabel: 'What is your electricity bill for two months?',
    subsidyTitle: 'The price is the hard part. You do not pay it alone.',
    subsidyBody: (e) => `A ${e.kw} kW system costs about ${inr(e.cost)}. That is a lot for one family to find. Keep scrolling and watch the central and state governments take their share off it. We file both applications for you.`,
  },
  business: {
    label: 'business',
    problemTitle: 'The meter runs every hour the shutter is up',
    problemBody: 'Machines, lighting, cooling. Power is one of your biggest running costs, and the roof above it all sits empty.',
    meter: 'Bill a month',
    billLabel: 'What does the business pay for power each month?',
    subsidyTitle: 'No subsidy for business. A large tax write-off instead.',
    subsidyBody: (e) => `A ${e.kw} kW system costs about ${inr(e.cost)}. Businesses get no cash subsidy, but 40% of the cost, about ${inr(e.writeOff)}, can be written off against profit in the first year. Ask your accountant what that is worth to you.`,
  },
  farm: {
    label: 'farm',
    problemTitle: 'The pump runs when the power comes',
    problemBody: 'Farm power is free in Tamil Nadu, but supply hours decide when you can irrigate, and diesel fills the gaps. The sun is over the field all day.',
    meter: '',
    billLabel: 'What size is your pump?',
    subsidyTitle: 'No farmer should pay full price for a solar pump',
    subsidyBody: () => 'Under PM-KUSUM the central government pays 30% of the cost and the state at least 30%. You pay the rest, and part of that can be a bank loan. We confirm your exact share on the site visit and apply for you.',
  },
};

// The subsidy story for each kind of site: three 3D cards, two rows that light
// up in turn, the slices that come off the price bar, and the closing figure.
function storyFor(segment, e) {
  if (segment === 'home') return {
    cards: [
      { title: 'System price', amount: inr(e.cost), sub: `${e.kw} kW, ${e.panels} panels, installed` },
      { title: 'Central Government', amount: inr(e.central), sub: 'PM Surya Ghar subsidy' },
      { title: 'Government of Tamil Nadu', amount: inr(e.state), sub: 'State top-up, G.O. 102' },
    ],
    rows: [['Central government, PM Surya Ghar', '− ' + inr(e.central)], ['Government of Tamil Nadu', '− ' + inr(e.state)]],
    slices: [e.central / e.cost, e.state / e.cost],
    payLabel: 'You pay, estimate',
    pay: (p1, p2) => inr(round100(e.cost - e.central * p1 - e.state * p2)),
  };
  if (segment === 'business') return {
    cards: [
      { title: 'System price', amount: inr(e.cost), sub: `${e.kw} kW, installed, estimate` },
      { title: 'Year-one write-off', amount: inr(e.writeOff), sub: '40% accelerated depreciation' },
      { title: 'Power bill saving', amount: inr(e.saving), sub: 'a month, estimate' },
    ],
    rows: [['Written off against profit in year one', inr(e.writeOff)], ['Saved on power bills in a year', inr(e.saving * 12)]],
    slices: [0, 0],
    payLabel: 'Pays for itself in',
    pay: () => `${e.paybackYears.toFixed(1)} years`,
  };
  return {
    cards: [
      { title: 'Solar pump', amount: `${e.hp} HP`, sub: 'price quoted after a site visit' },
      { title: 'Central Government', amount: '30%', sub: 'PM-KUSUM share' },
      { title: 'Government of Tamil Nadu', amount: '30%+', sub: 'state share, at least 30%' },
    ],
    rows: [['Central government, PM-KUSUM', '30% of the cost'], ['Government of Tamil Nadu', 'at least 30%']],
    slices: [0.3, 0.3],
    payLabel: 'You pay, part can be a loan',
    pay: (p1, p2) => `about ${Math.round(100 - 30 * p1 - 30 * p2)}%`,
  };
}

// How many panels the 3D roof shows. Home: the real count, up to what the
// model roof holds. Business and farm: a picture of the size, not a count.
const roofPanels = (segment, e) => segment === 'home' ? Math.min(10, e.panels)
  : segment === 'business' ? Math.round(lerp(6, 24, (e.kw - 5) / 90))
  : Math.min(10, Math.round(e.hp * 1.8));

const DISTRICTS = 'Ariyalur,Chengalpattu,Chennai,Coimbatore,Cuddalore,Dharmapuri,Dindigul,Erode,Kallakurichi,Kancheepuram,Kanniyakumari,Karaikal,Karur,Krishnagiri,Madurai,Mayiladuthurai,Nagapattinam,Namakkal,Nilgiris,Perambalur,Pudukkottai,Ramanathapuram,Ranipet,Salem,Sivaganga,Tenkasi,Thanjavur,Theni,Thoothukudi,Tiruchirappalli,Tirunelveli,Tirupathur,Tiruppur,Tiruvallur,Tiruvannamalai,Tiruvarur,Vellore,Viluppuram,Virudhunagar';
$('#district').insertAdjacentHTML('beforeend', DISTRICTS.split(',').map((d) => `<option>${d}</option>`).join(''));

const state = { segment: 'home', bill: SEGMENTS.home.start, touched: false };
const sections = $$('[data-beat]');
const last = sections.length - 1;
const steps = $$('#steps li');
const billInput = $('#bill');
let est = estimate('home', state.bill);
let story = storyFor('home', est);
let scene = null;
let beat = 0, dirty = true;

// ---- Answers -------------------------------------------------------------

function renderAnswers() {
  const { segment } = state;
  const copy = COPY[segment];
  est = estimate(segment, state.bill);
  story = storyFor(segment, est);
  $$('[data-copy]').forEach((el) => {
    const v = copy[el.dataset.copy];
    el.textContent = typeof v === 'function' ? v(est) : v;
  });

  $('#sPrice').textContent = story.cards[0].amount;
  $('#sPriceLabel').textContent = segment === 'farm' ? 'Pump size' : 'System price';
  $('#rowCentre dt').textContent = story.rows[0][0];
  $('#rowCentre dd').textContent = story.rows[0][1];
  $('#rowState dt').textContent = story.rows[1][0];
  $('#rowState dd').textContent = story.rows[1][1];
  $('#sPayLabel').textContent = story.payLabel;
  scene?.setSubsidy(story.cards);
  scene?.setFill(roofPanels(segment, est));

  // Calculator: a slider for bills, pump sizes for farms.
  const farm = segment === 'farm';
  $('#billBox').hidden = farm;
  $('#pumpBox').hidden = !farm;
  $$('[data-hp]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.hp === state.bill)));
  const rows = farm
    ? [['Central government', '30%'], ['Government of Tamil Nadu', 'at least 30%'], ['You pay', 'about 40%'], ['Price', 'after site visit']]
    : [
        ['System size', `${est.kw} kW, ${est.panels} panels`],
        [segment === 'home' ? 'Price after both subsidies' : 'Estimated price', inr(est.net)],
        ['You save each month', inr(est.saving)],
        ['Pays for itself in', `${est.paybackYears.toFixed(1)} years`],
      ];
  $$('#results > div').forEach((d, i) => { d.firstElementChild.textContent = rows[i][0]; d.lastElementChild.textContent = rows[i][1]; });
  if (!farm) {
    $('#billOut').textContent = inr(state.bill);
    billInput.setAttribute('aria-valuetext', `${inr(state.bill)} ${segment === 'home' ? 'for two months' : 'a month'}`);
  }
  $('#calcHint').textContent = farm
    ? 'Shares follow PM-KUSUM. We confirm the Tamil Nadu share and the price on a free site visit.'
    : est.capped
      ? `${est.kw} kW is the top of this calculator. For a bigger bill we size the system on the free site visit.`
      : segment === 'home'
        ? `Prices from our published packages. Includes ₹${new Intl.NumberFormat('en-IN').format(est.central)} central and ₹${new Intl.NumberFormat('en-IN').format(est.state)} Tamil Nadu subsidy. An estimate; the site visit gives the exact figure.`
        : `About ${inr(est.writeOff)} can be written off against profit in year one. An estimate; the site visit gives the exact figure.`;

  // What the visitor is about to send.
  $('#summary').textContent = state.touched
    ? farm ? `So far: a farm with a ${state.bill} HP pump.` : `So far: a ${copy.label} paying about ${inr(state.bill)} ${segment === 'home' ? 'every two months' : 'a month'}, which points to a ${est.kw} kW system.`
    : `So far: a ${copy.label}. Add your bill in the calculator above for a sized estimate, or just send your details.`;
  updatePreview();
  dirty = true;
}

function setSegment(segment) {
  state.segment = segment;
  state.bill = SEGMENTS[segment].start;
  if (segment !== 'farm') {
    const s = SEGMENTS[segment];
    Object.assign(billInput, { min: s.min, max: s.max, step: s.step, value: s.start });
  }
  $$('[data-segment]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.segment === segment)));
  $('#whoGo').textContent = `Continue with my ${COPY[segment].label}`;
  scene?.setVariant(segment);
  renderAnswers();
}

// Choosing turns the island in front of the visitor; they move on when ready.
$$('[data-segment]').forEach((b) => b.addEventListener('click', () => setSegment(b.dataset.segment)));
billInput.addEventListener('input', () => { state.bill = +billInput.value; state.touched = true; renderAnswers(); });
$$('[data-hp]').forEach((b) => b.addEventListener('click', () => { state.bill = +b.dataset.hp; state.touched = true; renderAnswers(); }));

// ---- Quote: WhatsApp message, shown before it is sent ---------------------

function message() {
  const f = new FormData($('#lead'));
  const lines = ['Hi TN Solar Solution, I would like a free site visit.'];
  if (f.get('name')) lines.push(`Name: ${f.get('name')}`);
  if (f.get('district')) lines.push(`District: ${f.get('district')}`);
  lines.push(`For: my ${COPY[state.segment].label}`);
  if (state.touched) {
    if (state.segment === 'farm') lines.push(`Pump size: ${state.bill} HP`);
    else lines.push(`Bill: ${inr(state.bill)} ${state.segment === 'home' ? 'for two months' : 'a month'}`, `Estimated system: ${est.kw} kW`);
  }
  return lines.join('\n');
}
function updatePreview() { $('#preview').textContent = message(); }
$('#lead').addEventListener('input', updatePreview);
$('#lead').addEventListener('submit', (e) => {
  e.preventDefault();
  const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message())}`;
  window.open(url, '_blank', 'noopener');
  // Pop-ups are blocked in some browsers and in-app browsers, so always leave a real link.
  const link = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener', textContent: 'open WhatsApp here' });
  $('#leadStatus').replaceChildren('Your message is ready. If WhatsApp did not open by itself, ', link, ', then press send.');
});

// ---- Photo hero: the real-looking install, scrubbed by scroll -------------

const film = $('#film');
const ctx = film.getContext('2d');
const FILMS = {
  wide: { count: 41, src: (i) => `assets/seq/desk/${String(i).padStart(2, '0')}.webp` },
  tall: { count: 41, src: (i) => `assets/seq/phone/${String(i).padStart(2, '0')}.webp` },
};
let reel = null, frames = [], shown = -1;

function loadReel() {
  const kind = innerWidth / innerHeight < 0.9 ? 'tall' : 'wide';
  if (reel === FILMS[kind]) return;
  reel = FILMS[kind];
  frames = Array.from({ length: reel.count }, () => null);
  shown = -1;
  // First and last frames first, so the start and the payoff are ready at once.
  const order = [0, reel.count - 1, ...Array.from({ length: reel.count - 2 }, (_, i) => i + 1)];
  let at = 0;
  const next = () => {
    if (at >= order.length || reel !== FILMS[kind]) return;
    const i = order[at++];
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { frames[i] = img; dirty = true; next(); };
    img.onerror = next;
    img.src = reel.src(i);
  };
  for (let k = 0; k < 4; k++) next(); // four downloads at a time
}

function sizeFilm() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  film.width = Math.round(innerWidth * dpr);
  film.height = Math.round(innerHeight * dpr);
  shown = -1;
}

function drawFilm(t) {
  if (!reel) return;
  const want = Math.round(t * (reel.count - 1));
  let i = want;
  while (i > 0 && !frames[i]) i--; // nearest loaded frame at or before
  const img = frames[i];
  if (!img || i === shown) return;
  shown = i;
  // Cover the screen, anchored to the bottom so the house never leaves the frame.
  // On wide screens the photo may stop short of the top (fit < 1) so the roof sits
  // below the headline; the gap above is filled by stretching the photo's own top
  // row of sky, which is plain blue.
  const W = film.width, H = film.height;
  const fit = W / H > 1.2 ? 0.8 : 1;
  const s = Math.max(W / img.width, (H * fit) / img.height);
  const w = img.width * s, h = img.height * s, x = (W - w) / 2, y = H - h;
  if (y > 0) ctx.drawImage(img, 0, 0, img.width, 2, x, 0, w, y + 2);
  ctx.drawImage(img, x, y, w, h);
}

// ---- Scroll to beat -------------------------------------------------------

// Each section has an anchor: the middle of its first screen. beat = 3.5 means
// the view is halfway between the anchors of sections 3 and 4.
let anchors = [];
const hero = $('#top-hero');
const measure = () => {
  anchors = sections.map((s) => s.offsetTop + Math.min(s.offsetHeight, innerHeight) / 2);
  scene?.resize();
  sizeFilm();
  loadReel();
  dirty = true;
};

function readBeat() {
  const mid = scrollY + innerHeight / 2;
  let i = 0;
  while (i < last && anchors[i + 1] <= mid) i++;
  if (i === last) return last;
  return i + clamp((mid - anchors[i]) / (anchors[i + 1] - anchors[i]));
}

// Sky colours through the day: [time, top rgb, bottom rgb]
const SKY = [
  [0, [125, 191, 234], [228, 241, 248]],
  [0.5, [88, 174, 235], [211, 236, 251]],
  [0.8, [127, 180, 230], [251, 227, 192]],
  [1, [75, 95, 168], [246, 180, 138]],
];
function sky(t) {
  let i = 0;
  while (i < SKY.length - 2 && SKY[i + 1][0] < t) i++;
  const [t0, top0, bot0] = SKY[i], [t1, top1, bot1] = SKY[i + 1];
  const f = clamp((t - t0) / (t1 - t0));
  const mix = (a, b) => `rgb(${a.map((v, n) => Math.round(lerp(v, b[n], f))).join(' ')})`;
  return [mix(top0, top1), mix(bot0, bot1)];
}

const root = document.documentElement.style;
const sunEl = $('#sun'), meter = $('#meter'), meterLabel = $('#meterLabel'), meterValue = $('#meterValue');
const filmWrap = $('#filmWrap'), filmCaption = $('#filmCaption'), howLine = $('#howLine');
const HOW_DEFAULT = howLine.textContent;

function paint() {
  const tod = beat / last;
  const { segment } = state;

  // Photo hero: progress through the tall hero section, then fade to the 3D island.
  const heroP = clamp(scrollY / Math.max(1, hero.offsetHeight - innerHeight));
  drawFilm(clamp(heroP / 0.8));
  filmWrap.style.opacity = String(1 - clamp((heroP - 0.82) / 0.18));
  filmWrap.style.visibility = heroP >= 1 ? 'hidden' : 'visible';
  filmCaption.textContent = heroP < 0.05 ? 'Scroll to put solar on this roof'
    : heroP < 0.78 ? 'Frame first, then the panels' : 'Done. This roof now makes its own power.';

  const [top, bot] = sky(tod);
  root.setProperty('--sky-top', top);
  root.setProperty('--sky-bot', bot);
  const arc = Math.sin(lerp(0.12, 0.88, tod) * Math.PI);
  sunEl.style.transform = `translate(${lerp(12, 88, tod)}vw, ${58 - arc * 46}vh) translate(-50%, -50%)`;

  const q = clamp((beat - 3) / 0.6); // panels landing
  const p = clamp((beat - 3.62) / 0.2); // switch-on
  const s = clamp((beat - 4.03) / 0.5); // subsidy story

  // The bill climbs while the problem panel is pinned, then drops as panels land.
  // It comes back at the end with the bill after solar.
  let flow = 0;
  if (segment === 'farm') {
    meter.classList.remove('on');
  } else {
    const monthly = state.bill / SEGMENTS[segment].months;
    const rise = clamp((beat - 1.9) / 0.5);
    const now = Math.max(est.billAfter, Math.round((monthly * rise - est.saving * q) / 10) * 10);
    const during = beat > 1.85 && beat < 3.95;
    const ending = beat > 6.55;
    meter.classList.toggle('on', during || ending);
    meterLabel.textContent = ending ? 'With solar' : COPY[segment].meter;
    meterValue.textContent = inr(ending ? est.billAfter : now);
    if (during && segment === 'home') flow = now / monthly;
  }

  const stage = q < 1 ? Math.min(2, Math.floor(q * 3)) : 3;
  steps.forEach((li, i) => {
    li.classList.toggle('done', i < stage || p >= 0.5);
    if (i === stage && q > 0 && p < 0.5) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
  });
  const line = p >= 0.5
    ? segment === 'farm' ? 'Switched on. The pump now runs on sunlight.' : `Switched on. That is about ${inr(est.saving)} less to pay every month.`
    : HOW_DEFAULT;
  if (howLine.textContent !== line) howLine.textContent = line;

  // Subsidy story: each share comes off the price bar in turn.
  const p1 = clamp((s - 0.3) / 0.2), p2 = clamp((s - 0.64) / 0.2);
  $('#barCentre').style.width = `${story.slices[0] * p1 * 100}%`;
  $('#barState').style.width = `${story.slices[1] * p2 * 100}%`;
  $('#rowCentre').classList.toggle('on', p1 > 0);
  $('#rowState').classList.toggle('on', p2 > 0);
  $('#sPay').textContent = story.pay(p1, p2);

  scene?.update(beat, { q, s, p, flow, heroP });
}

let prev = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = now - prev;
  prev = now;
  const target = readBeat();
  const moving = Math.abs(target - beat) > 0.0005;
  if (!moving && !dirty && !scene?.busy()) return;
  // Time-based easing, so it feels the same at 60 Hz, 120 Hz or on a slow phone.
  beat = reduce || !moving ? target : beat + (target - beat) * (1 - Math.exp(-dt / 110));
  dirty = false;
  paint();
}

new ResizeObserver(measure).observe(document.body);
addEventListener('resize', measure);
setSegment('home');
measure();
requestAnimationFrame(frame);

// The 3D scene loads in the background. The page works without it, so a slow
// or blocked download never holds up the words, the calculator or the form.
import('./scene.js').then((m) => {
  scene = m.createScene($('#stage'), reduce);
  scene.setVariant(state.segment);
  renderAnswers();
  measure();
  document.fonts.ready.then(renderAnswers); // redraw the 3D cards once the web font is in
  $('#stage').classList.add('ready');
}).catch((err) => {
  console.warn('3D scene unavailable', err);
  $('#stage').remove();
});
