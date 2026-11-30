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
    subsidyTitle: 'The government pays up to ₹78,000 of it',
    subsidyBody: 'PM Surya Ghar gives ₹30,000 for 1 kW, ₹60,000 for 2 kW and ₹78,000 for 3 kW or more. We are an empanelled vendor, so we file the application for you.',
    billLabel: 'What do you pay for electricity each month?',
    netLabel: 'You pay, after subsidy',
  },
  business: {
    label: 'business',
    problemTitle: 'Power is one of your biggest running costs',
    problemBody: 'Machines, lighting, cooling. Business power costs more per unit than home power, and the roof above it all sits empty.',
    subsidyTitle: 'Grants and tax benefits cover part of it',
    subsidyBody: 'Up to 40% on the first 3 kW and 20% on capacity up to 10 kW, plus accelerated depreciation. We check what your building qualifies for and handle the paperwork.',
    billLabel: 'What does the business pay for power each month?',
    netLabel: 'Estimated price',
  },
  farm: {
    label: 'farm',
    problemTitle: 'The pump runs when the power comes',
    problemBody: 'Diesel costs and supply hours decide when you can irrigate. The sun is over the field all day.',
    subsidyTitle: 'Solar pumps get 30% to 90% subsidy',
    subsidyBody: 'Under PM-KUSUM the subsidy depends on your pump size. We work out your slab on the site visit and apply for you.',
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
  $$('[data-copy]').forEach((el) => { el.textContent = copy[el.dataset.copy]; });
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
  meter.classList.toggle('on', beat > 1.35 && beat < 5.5);
  meterValue.textContent = inr(Math.round((state.bill * rise - est.saving * q) / 10) * 10);

  const current = Math.min(steps.length - 1, Math.floor(q * steps.length));
  steps.forEach((li, i) => {
    li.classList.toggle('done', i < current || q === 1);
    li.toggleAttribute('aria-current', i === current && q > 0 && q < 1);
  });

  scene?.update(beat, q);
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
