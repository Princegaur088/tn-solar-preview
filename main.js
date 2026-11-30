// Story controller: turns scroll position into a "beat" number, then paints
// the photo hero, sky, sun, bill meter and 3D scene from it.
import { estimate, SEGMENTS } from './calc.js';
import { STRINGS } from './i18n.js';

const WHATSAPP = '916374078085';
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const inr = (n) => '₹' + new Intl.NumberFormat('en-IN').format(Math.round(n));
const round100 = (n) => Math.round(n / 100) * 100;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// The page's language picks the words; English fills any gap.
const LANG = document.documentElement.lang === 'ta' ? 'ta' : 'en';
const T = STRINGS[LANG] || STRINGS.en;
const F = { inr };
// Assets live next to this script, so pages in /ta/ find them too.
const BASE = new URL('./', import.meta.url).href;

// ---- Words and numbers that change with the answer to question 1 ----------

const COPY = T.segments;
const S = T.story;

// The subsidy story for each kind of site: three 3D cards, two rows that light
// up in turn, the slices that come off the price bar, and the closing figure.
function storyFor(segment, e) {
  if (segment === 'home') return {
    cards: [
      { title: S.systemPrice, amount: inr(e.cost), sub: S.installed(e) },
      { title: S.centralGov, amount: inr(e.central), sub: S.pmsg },
      { title: S.stateGov, amount: inr(e.state), sub: S.go102 },
    ],
    rows: [[S.rowCentralHome, '− ' + inr(e.central)], [S.rowStateHome, '− ' + inr(e.state)]],
    slices: [e.central / e.cost, e.state / e.cost],
    payLabel: S.youPay,
    pay: (p1, p2) => inr(round100(e.cost - e.central * p1 - e.state * p2)),
  };
  if (segment === 'business') return {
    cards: [
      { title: S.systemPrice, amount: inr(e.cost), sub: S.installedEstimate(e) },
      { title: S.writeOffTitle, amount: inr(e.writeOff), sub: S.writeOffSub },
      { title: S.billSavingTitle, amount: inr(e.saving), sub: S.aMonthEstimate },
    ],
    rows: [[S.rowWriteOff, inr(e.writeOff)], [S.rowYearSaving, inr(e.saving * 12)]],
    slices: [0, 0],
    payLabel: S.paysBack,
    pay: () => S.years(e.paybackYears.toFixed(1)),
  };
  return {
    cards: [
      { title: S.solarPump, amount: S.hp(e.hp), sub: S.afterVisit },
      { title: S.centralGov, amount: '30%', sub: S.kusumShare },
      { title: S.stateGov, amount: '30%+', sub: S.stateShare },
    ],
    rows: [[S.rowCentralFarm, S.ofCost], [S.stateGov, S.atLeast]],
    slices: [0.3, 0.3],
    payLabel: S.youPayLoan,
    pay: (p1, p2) => S.aboutPct(Math.round(100 - 30 * p1 - 30 * p2)),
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
    el.textContent = typeof v === 'function' ? v(est, F) : v;
  });

  $('#sPrice').textContent = story.cards[0].amount;
  $('#sPriceLabel').textContent = segment === 'farm' ? S.pumpSize : S.systemPrice;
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
  const C = T.calc;
  const rows = farm
    ? C.farmRows
    : [
        [C.size, C.sizeValue(est)],
        [segment === 'home' ? C.afterBoth : C.estPrice, inr(est.net)],
        [C.saveMonth, inr(est.saving)],
        [C.payback, S.years(est.paybackYears.toFixed(1))],
      ];
  $$('#results > div').forEach((d, i) => { d.firstElementChild.textContent = rows[i][0]; d.lastElementChild.textContent = rows[i][1]; });
  if (!farm) {
    $('#billOut').textContent = inr(state.bill);
    billInput.setAttribute('aria-valuetext', `${inr(state.bill)} ${segment === 'home' ? C.perTwoMonths : C.perMonth}`);
  }
  $('#calcHint').textContent = farm ? C.hintFarm
    : est.capped ? C.hintCap(est.kw)
    : segment === 'home' ? C.hintHome(inr(est.central), inr(est.state))
    : C.hintBusiness(inr(est.writeOff));

  // What the visitor is about to send.
  const M = T.summary;
  $('#summary').textContent = state.touched
    ? farm ? M.farm(state.bill) : M.sized(copy.label, inr(state.bill), segment === 'home' ? M.everyTwo : M.aMonth, est.kw)
    : M.blank(copy.label);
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
  $('#whoGo').textContent = COPY[segment].go;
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
  lines.push(`For: my ${STRINGS.en.segments[state.segment].label}`);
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
  const link = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener', textContent: T.waReady[1] });
  $('#leadStatus').replaceChildren(T.waReady[0], link, T.waReady[2]);
});

// ---- Photo hero: the real-looking install, scrubbed by scroll -------------

const film = $('#film');
const ctx = film.getContext('2d');
const FILMS = {
  wide: { count: 41, src: (i) => `${BASE}assets/seq/desk/${String(i).padStart(2, '0')}.webp` },
  tall: { count: 41, src: (i) => `${BASE}assets/seq/phone/${String(i).padStart(2, '0')}.webp` },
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
  const fit = W / H > 2 ? 0.66 : W / H > 1.2 ? 0.8 : 1;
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
  filmCaption.textContent = T.film[heroP < 0.05 ? 0 : heroP < 0.78 ? 1 : 2];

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
    meterLabel.textContent = ending ? T.withSolar : COPY[segment].meter;
    meterValue.textContent = inr(ending ? est.billAfter : now);
    if (during && segment === 'home') flow = now / monthly;
  }

  const stage = q < 1 ? Math.min(2, Math.floor(q * 3)) : 3;
  steps.forEach((li, i) => {
    li.classList.toggle('done', i < stage || p >= 0.5);
    if (i === stage && q > 0 && p < 0.5) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
  });
  const line = p >= 0.5
    ? segment === 'farm' ? T.switchedOnFarm : T.switchedOn(inr(est.saving))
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
