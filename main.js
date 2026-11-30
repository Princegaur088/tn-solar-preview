// Story controller: turns scroll position into a "beat" number, then paints
// the sky, sun, bill meter and 3D scene from it.
import { estimate, SEGMENTS } from './calc.js';

const WHATSAPP = '916374078085';
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const inr = (n) => '₹' + new Intl.NumberFormat('en-IN').format(Math.round(n));

// Copy that changes with the answer to question 1.
const COPY = {
  home: {
    label: 'home',
    problemTitle: 'Right now, every unit comes from the grid',
    problemBody: 'Fans, fridge, AC, water motor. This home pays for all of it on every bill, and tariffs keep going up.',
    subsidyTitle: 'The price is the hard part. You do not pay it alone.',
    subsidyBody: (e) => `A ${e.kw} kW system costs about ${inr(e.cost)}. That is a lot for one family to find. Keep scrolling and watch the central and state governments take their share off it. We file both applications for you.`,
    centreLabel: 'Central government, PM Surya Ghar',
    centreScheme: 'PM Surya Ghar subsidy',
    stateScheme: 'State solar subsidy',
    billLabel: 'What do you pay for electricity each month?',
    netLabel: 'You pay, after subsidy',
  },
  business: {
    label: 'business',
    problemTitle: 'Power is one of your biggest running costs',
    problemBody: 'Machines, lighting, cooling. Business power costs more per unit than home power, and the roof above it all sits empty.',
    subsidyTitle: 'A big system is a big cheque. Part of it comes back.',
    subsidyBody: (e) => `A ${e.kw} kW system costs about ${inr(e.cost)}. Grants cover part of the first 10 kW, and accelerated depreciation lets you write off the rest against tax. We check what your building qualifies for.`,
    centreLabel: 'Central grant on the first 10 kW',
    centreScheme: 'Grant on the first 10 kW',
    stateScheme: 'State solar subsidy',
    billLabel: 'What does the business pay for power each month?',
    netLabel: 'Estimated price',
  },
  farm: {
    label: 'farm',
    problemTitle: 'The pump runs when the power comes',
    problemBody: 'Diesel costs and supply hours decide when you can irrigate. The sun is over the field all day.',
    subsidyTitle: 'No farmer should pay full price for a solar pump',
    subsidyBody: (e) => `A ${e.kw} kW pump system costs about ${inr(e.cost)}. Under PM-KUSUM the central and state governments together pay up to 90% of it. We work out your share on the site visit and apply for you.`,
    centreLabel: 'Central government, PM-KUSUM',
    centreScheme: 'PM-KUSUM, 60% share',
    stateScheme: 'PM-KUSUM, 30% share',
    billLabel: 'What do you spend on power or diesel each month?',
    netLabel: 'Estimated price, before subsidy',
  },
};

const DISTRICTS = 'Ariyalur,Chengalpattu,Chennai,Coimbatore,Cuddalore,Dharmapuri,Dindigul,Erode,Kallakurichi,Kancheepuram,Kanniyakumari,Karaikal,Karur,Krishnagiri,Madurai,Mayiladuthurai,Nagapattinam,Namakkal,Nilgiris,Perambalur,Pudukkottai,Ramanathapuram,Ranipet,Salem,Sivaganga,Tenkasi,Thanjavur,Theni,Thoothukudi,Tiruchirappalli,Tirunelveli,Tirupathur,Tiruppur,Tiruvallur,Tiruvannamalai,Tiruvarur,Vellore,Viluppuram,Virudhunagar';
$('#districts').innerHTML = DISTRICTS.split(',').map((d) => `<option value="${d}">`).join('');

const state = { segment: 'home', bill: SEGMENTS.home.start };
const sections = $$('[data-beat]');
const last = sections.length - 1;
const steps = $$('#steps li');
const billInput = $('#bill');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// The 3D scene is optional: if WebGL or the CDN is unavailable the story still reads.
const scene = await import('./scene.js').then((m) => m.createScene($('#stage'))).catch((err) => {
  console.warn('3D scene unavailable', err);
  $('#stage').remove();
  return null;
});

// ---- Answers -----------------------------------------------------------

function renderAnswers() {
  const copy = COPY[state.segment];
  const est = estimate(state.segment, state.bill);
  $$('[data-copy]').forEach((el) => {
    const v = copy[el.dataset.copy];
    el.textContent = typeof v === 'function' ? v(est) : v;
  });
  // Subsidy story: fixed amounts for homes, "up to" figures for business and farm.
  const upTo = est.firm ? '' : 'up to ';
  $('#sPrice').textContent = inr(est.cost);
  $('#sCentre').textContent = `${upTo || '− '}${inr(est.central)}`;
  $('#sState').textContent = `${upTo || '− '}${inr(est.state)}`;
  scene?.setSubsidy([
    { title: 'System price', amount: inr(est.cost), sub: `${est.kw} kW, fully installed` },
    { title: 'Central Government', amount: upTo + inr(est.central), sub: copy.centreScheme },
    { title: 'Government of Tamil Nadu', amount: upTo + inr(est.state), sub: copy.stateScheme },
  ]);
  $('#billOut').textContent = inr(state.bill);
  $('#rKw').textContent = `${est.kw} kW`;
  $('#rNetLabel').textContent = copy.netLabel;
  $('#rNet').textContent = inr(est.net);
  $('#rSave').textContent = inr(est.saving);
  $('#rPayback').textContent = `${est.paybackYears.toFixed(1)} years`;
  $('#summary').textContent = `So far: a ${copy.label} paying about ${inr(state.bill)} a month, which points to a ${est.kw} kW system.`;
  dirty = true;
}

function setSegment(segment) {
  const s = SEGMENTS[segment];
  state.segment = segment;
  state.bill = s.start;
  Object.assign(billInput, { min: s.min, max: s.max, step: s.step, value: s.start });
  $$('[data-segment]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.segment === segment));
  scene?.setVariant(segment);
  renderAnswers();
}

$$('[data-segment]').forEach((b) => b.addEventListener('click', () => {
  setSegment(b.dataset.segment);
  $('#problem').scrollIntoView();
}));
billInput.addEventListener('input', () => { state.bill = +billInput.value; renderAnswers(); });

// The browser validates the fields (required, pattern); submit only fires when valid.
$('#lead').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const est = estimate(state.segment, state.bill);
  const text = [
    'Hi TN Solar Solution, I would like a free quote.',
    `Name: ${f.get('name')}`,
    `Mobile: ${f.get('phone')}`,
    `District: ${f.get('district')}`,
    `For: my ${COPY[state.segment].label}`,
    `Monthly bill: ${inr(state.bill)}`,
    `Estimated system: ${est.kw} kW`,
  ].join('\n');
  const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener');
  // Pop-ups are blocked in some browsers and embedded previews, so always leave a real link.
  const link = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener', textContent: 'open WhatsApp here' });
  $('#leadStatus').replaceChildren('Your message is ready. If WhatsApp did not open by itself, ', link, ', then press send.');
});

// ---- Scroll to beat ----------------------------------------------------

// Each section has an anchor: the middle of its first screen. beat = 3.5 means
// the view is halfway between the anchors of sections 3 and 4.
let anchors = [];
const measure = () => {
  anchors = sections.map((s) => s.offsetTop + Math.min(s.offsetHeight, innerHeight) / 2);
  scene?.resize();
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
const sunEl = $('#sun'), meter = $('#meter'), meterValue = $('#meterValue');
let beat = 0, dirty = true;

function paint() {
  const tod = beat / last;
  const q = clamp((beat - 3) / 0.75); // install progress, runs through the "how" section
  const [top, bot] = sky(tod);
  root.setProperty('--sky-top', top);
  root.setProperty('--sky-bot', bot);
  const arc = Math.sin(lerp(0.12, 0.88, tod) * Math.PI);
  const drop = innerWidth < 760 ? 14 * (1 - clamp(beat)) : 0; // keep the sun off the hero text on phones
  sunEl.style.transform = `translate(${lerp(12, 88, tod)}vw, ${58 - arc * 46 + drop}vh) translate(-50%, -50%)`;

  // The bill climbs during the problem beat, then drops as panels land.
  const est = estimate(state.segment, state.bill);
  const rise = clamp((beat - 1.35) / 0.65);
  meter.classList.toggle('on', beat > 1.35 && beat < 3.95); // gone before the subsidy story needs the sky
  meterValue.textContent = inr(Math.round((state.bill * rise - est.saving * q) / 10) * 10);

  const current = Math.min(steps.length - 1, Math.floor(q * steps.length));
  steps.forEach((li, i) => {
    li.classList.toggle('done', i < current || q === 1);
    li.toggleAttribute('aria-current', i === current && q > 0 && q < 1);
  });

  // Subsidy story: each government's share comes off the price bar in turn.
  const s = clamp((beat - 4.03) / 0.5);
  const p1 = clamp((s - 0.3) / 0.2), p2 = clamp((s - 0.64) / 0.2);
  $('#barCentre').style.width = `${(est.central / est.cost) * p1 * 100}%`;
  $('#barState').style.width = `${(est.state / est.cost) * p2 * 100}%`;
  $('#rowCentre').classList.toggle('on', p1 > 0);
  $('#rowState').classList.toggle('on', p2 > 0);
  const pay = Math.round((est.cost - est.central * p1 - est.state * p2) / 100) * 100;
  $('#sPay').textContent = (!est.firm && p1 > 0 ? 'from ' : '') + inr(pay);

  scene?.update(beat, q, s);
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
document.fonts.ready.then(renderAnswers); // redraw the 3D cards once the web font is in
addEventListener('resize', measure);
setSegment('home');
measure();
requestAnimationFrame(frame);
