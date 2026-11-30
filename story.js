// Photoreal scroll story. Every chapter is a full-screen photo that reacts to
// scroll, taps and the bill slider. Words come from strings.js, numbers from calc.js.
import { estimate, SEGMENTS } from './calc.js';
import STRINGS from './strings.js';

const WHATSAPP = '916374078085';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - Math.pow(1 - t, 3);
const inr = (n) => '₹' + new Intl.NumberFormat('en-IN').format(Math.round(n));
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const T = STRINGS[document.documentElement.lang === 'ta' ? 'ta' : 'en'];
const BASE = new URL('./', import.meta.url).href;
const tall = () => innerWidth / innerHeight < 0.9;

// ---- The photos ---------------------------------------------------------
// [desktop file, phone file or null, focus x%, focus y%] in assets/.
const SHOTS = {
  homeAfter: ['home-after.webp', 'home-after-phone.webp', 50, 100],
  homeDusk: ['scenes/home-dusk.webp', 'scenes/home-dusk-phone.webp', 50, 100],
  bizBefore: ['scenes/business-before.webp', null, 50, 70],
  bizAfter: ['scenes/business-after.webp', null, 50, 70],
  bizDusk: ['scenes/business-dusk.webp', null, 50, 70],
  farmBefore: ['scenes/farm-before.webp', null, 45, 80],
  farmAfter: ['scenes/farm-after.webp', null, 40, 80],
  farmDusk: ['scenes/farm-dusk.webp', null, 40, 80],
  meter: ['scenes/meter.webp', null, 50, 45],
  diesel: ['scenes/diesel.webp', null, 70, 60],
  roof: ['scenes/roof.webp', null, 62, 60],
  inverter: ['scenes/inverter.webp', null, 50, 45],
  family: ['scenes/family.webp', null, 58, 55],
  owner: ['scenes/owner.webp', null, 50, 50],
  farmer: ['scenes/farmer.webp', null, 50, 55],
};

// Which photos each chapter shows for each kind of site. "film" is the home
// install sequence; [a, b] means b is revealed over a as progress grows.
const SCENES = {
  hero: { home: 'film', business: ['bizBefore', 'bizAfter'], farm: ['farmBefore', 'farmAfter'] },
  choose: { home: 'homeAfter', business: 'bizAfter', farm: 'farmAfter' },
  bill: { home: 'meter', business: 'meter', farm: 'diesel' },
  install: { home: 'roof', business: 'bizAfter', farm: 'farmAfter' },
  switch: { home: 'inverter', business: 'inverter', farm: 'farmer' },
  subsidy: { home: 'family', business: 'owner', farm: 'farmer' },
  calc: { home: 'film', business: ['bizBefore', 'bizAfter'], farm: ['farmBefore', 'farmAfter'] },
  dusk: { home: ['homeAfter', 'homeDusk'], business: ['bizAfter', 'bizDusk'], farm: ['farmAfter', 'farmDusk'] },
  proof: { home: 'homeDusk', business: 'bizDusk', farm: 'farmDusk' },
  quote: { home: 'homeDusk', business: 'bizDusk', farm: 'farmDusk' },
};

// Tap points on the install photo, as % of the photo: [key, x, y].
const SPOTS = {
  home: [['panels', 52, 40], ['frame', 44, 68], ['team', 70, 64], ['wiring', 22, 58]],
  business: [['panels', 50, 44], ['frame', 30, 50], ['team', 72, 74], ['wiring', 56, 74]],
  farm: [['panels', 30, 78], ['frame', 12, 92], ['team', 70, 74], ['wiring', 58, 84]],
};

const stage = $('#stage');
const layers = {};
for (const [key, [desk, phone, fx, fy]] of Object.entries(SHOTS)) {
  const img = document.createElement('img');
  img.alt = '';
  img.decoding = 'async';
  img.className = 'shot';
  img.dataset.desk = BASE + 'assets/' + desk;
  if (phone) img.dataset.phone = BASE + 'assets/' + phone;
  img.style.objectPosition = `${fx}% ${fy}%`;
  stage.append(img);
  layers[key] = img;
}
const want = (key) => {
  const img = layers[key];
  const src = tall() && img.dataset.phone ? img.dataset.phone : img.dataset.desk;
  if (img.dataset.src !== src) { img.dataset.src = src; img.src = src; }
  return img;
};

// ---- Home install film (canvas, drawn frame by frame) --------------------
const film = $('#film');
const ctx = film.getContext('2d');
const FILMS = {
  wide: { count: 41, src: (i) => `${BASE}assets/seq/desk/${String(i).padStart(2, '0')}.webp` },
  tall: { count: 41, src: (i) => `${BASE}assets/seq/phone/${String(i).padStart(2, '0')}.webp` },
};
let reel = null, frames = [], shown = -1;
function loadReel() {
  const kind = tall() ? 'tall' : 'wide';
  if (reel === FILMS[kind]) return;
  reel = FILMS[kind];
  frames = Array.from({ length: reel.count }, () => null);
  shown = -1;
  const order = [0, reel.count - 1, ...Array.from({ length: reel.count - 2 }, (_, i) => i + 1)];
  let at = 0;
  const next = () => {
    if (at >= order.length || reel !== FILMS[kind]) return;
    const i = order[at++];
    const img = new Image();
    img.onload = () => { frames[i] = img; dirty = true; next(); };
    img.onerror = next;
    img.src = reel.src(i);
  };
  for (let k = 0; k < 4; k++) next();
}
function sizeFilm() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  film.width = Math.round(innerWidth * dpr);
  film.height = Math.round(innerHeight * dpr);
  shown = -1;
}
// Cover the screen anchored to the bottom; on wide screens leave room above the
// roof for the headline by stretching the photo's own top row of sky.
function drawFilm(t, hero) {
  if (!reel) return;
  let i = Math.round(t * (reel.count - 1));
  while (i > 0 && !frames[i]) i--;
  const img = frames[i];
  const key = i + (hero ? 'h' : 'c');
  if (!img || key === shown) return;
  shown = key;
  const W = film.width, H = film.height, r = W / H;
  const fit = hero ? (r > 2 ? 0.66 : r > 1.2 ? 0.8 : 1) : 1;
  const s = Math.max(W / img.width, (H * fit) / img.height);
  const w = img.width * s, h = img.height * s, x = (W - w) / 2, y = H - h;
  if (y > 0) ctx.drawImage(img, 0, 0, img.width, 2, x, 0, w, y + 2);
  ctx.drawImage(img, x, y, w, h);
}

// ---- State and answers ---------------------------------------------------
const state = { segment: 'home', bill: SEGMENTS.home.start, touched: false };
let est = estimate('home', state.bill);
let dirty = true;
const billInput = $('#bill');

function setSegment(segment) {
  state.segment = segment;
  if (segment === 'farm') state.bill = SEGMENTS.farm.start;
  else {
    const s = SEGMENTS[segment];
    state.bill = s.start;
    Object.assign(billInput, { min: s.min, max: s.max, step: s.step, value: s.start });
  }
  document.body.dataset.segment = segment;
  $$('button[data-segment]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.segment === segment)));
  $('#chooseGo').textContent = T.choose.go[segment];
  closeSpots();
  render();
}

function render() {
  const { segment } = state;
  const farm = segment === 'farm';
  est = estimate(segment, state.bill);
  // Bill chapter
  $('#billH').textContent = T.bill[segment].h;
  $('#billLine').textContent = T.bill[segment].line;
  // Install chapter
  $$('.spot').forEach((b, i) => {
    const [key] = SPOTS[segment][i];
    const spot = T.install.spots[key];
    b.dataset.key = key;
    b.querySelector('.spot-t').textContent = spot.t;
    b.querySelector('.spot-d').textContent = key === 'panels' ? fill(spot[segment], est) : spot.d;
  });
  // Switch-on chapter
  $('#switchLine').textContent = T.switch[segment];
  $('#units').dataset.to = farm ? '' : est.units;
  // Subsidy chapter
  $('#subH').textContent = T.subsidy[segment].h;
  const S = T.subsidy;
  const cards = segment === 'home' ? [
    [S.price, inr(est.cost), `${est.kw} kW · ${est.panels}`],
    [S.central, '− ' + inr(est.central), `${S.pmsg} · ${S.pm}`],
    [S.state, '− ' + inr(est.state), `${S.go102} · ${S.cm}`],
    [S.youPay, inr(est.net), ''],
  ] : segment === 'business' ? [
    [S.price, inr(est.cost), `${est.kw} kW`],
    [S.writeOff, inr(est.writeOff), S.writeOffNote],
    [S.yearSaving, inr(est.saving * 12), ''],
    [S.payback, fill(S.years, { n: est.paybackYears.toFixed(1) }), ''],
  ] : [
    [S.pump, `${state.bill} HP`, S.afterVisit],
    [S.central, S.ofCost, S.kusum],
    [S.state, S.atLeast, S.kusum],
    [S.farmPay, '', S.farmPayNote],
  ];
  $$('.cheque').forEach((c, i) => {
    c.querySelector('.cheque-t').textContent = cards[i][0];
    c.querySelector('.cheque-v').textContent = cards[i][1];
    c.querySelector('.cheque-s').textContent = cards[i][2];
  });
  // Calculator chapter
  const C = T.calc;
  $('#calcH').textContent = C[segment];
  $('#calcHint').textContent = farm ? C.dragFarm : C.drag;
  $('#billBox').hidden = farm;
  $('#pumpBox').hidden = !farm;
  $$('[data-hp]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.hp === state.bill)));
  const rows = farm ? C.farmRows : [
    [C.size, fill(C.sizeValue, est)],
    [segment === 'home' ? C.after : C.price, inr(est.net)],
    [C.save, inr(est.saving)],
    [C.payback, fill(S.years, { n: est.paybackYears.toFixed(1) })],
  ];
  $$('#results > div').forEach((d, i) => { d.firstElementChild.textContent = rows[i][0]; d.lastElementChild.textContent = rows[i][1]; });
  if (!farm) {
    $('#billOut').textContent = inr(state.bill);
    billInput.setAttribute('aria-valuetext', inr(state.bill));
  }
  $('#calcNote').textContent = !farm && est.capped ? fill(C.cap, est) : C.note;
  // Dusk chapter
  $('#duskLabel').textContent = T.dusk[segment];
  $('#duskValue').textContent = farm ? T.dusk.farmValue : inr(est.billAfter);
  $('#duskPer').textContent = farm ? '' : T.dusk.perMonth;
  updatePreview();
  dirty = true;
}

$$('button[data-segment]').forEach((b) => b.addEventListener('click', () => setSegment(b.dataset.segment)));
billInput.addEventListener('input', () => { state.bill = +billInput.value; state.touched = true; render(); });
$$('[data-hp]').forEach((b) => b.addEventListener('click', () => { state.bill = +b.dataset.hp; state.touched = true; render(); }));

// ---- Tap points -------------------------------------------------------------
function closeSpots(except) {
  $$('.spot').forEach((b) => { if (b !== except) b.setAttribute('aria-expanded', 'false'); });
}
$$('.spot').forEach((b) => b.addEventListener('click', () => {
  const open = b.getAttribute('aria-expanded') !== 'true';
  closeSpots(b);
  b.setAttribute('aria-expanded', String(open));
}));
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSpots(); });

// Where a point on a photo lands on screen, for object-fit: cover.
function project(img, x, y) {
  const W = innerWidth, H = innerHeight;
  const iw = img.naturalWidth || 16, ih = img.naturalHeight || 9;
  const s = Math.max(W / iw, H / ih);
  const [, , fx, fy] = SHOTS[Object.keys(layers).find((k) => layers[k] === img)];
  const ox = (W - iw * s) * (fx / 100), oy = (H - ih * s) * (fy / 100);
  return [ox + (x / 100) * iw * s, oy + (y / 100) * ih * s];
}

// ---- Quote --------------------------------------------------------------------
const DISTRICTS = 'Ariyalur,Chengalpattu,Chennai,Coimbatore,Cuddalore,Dharmapuri,Dindigul,Erode,Kallakurichi,Kancheepuram,Kanniyakumari,Karaikal,Karur,Krishnagiri,Madurai,Mayiladuthurai,Nagapattinam,Namakkal,Nilgiris,Perambalur,Pudukkottai,Ramanathapuram,Ranipet,Salem,Sivaganga,Tenkasi,Thanjavur,Theni,Thoothukudi,Tiruchirappalli,Tirunelveli,Tirupathur,Tiruppur,Tiruvallur,Tiruvannamalai,Tiruvarur,Vellore,Viluppuram,Virudhunagar';
$('#district').insertAdjacentHTML('beforeend', DISTRICTS.split(',').map((d) => `<option>${d}</option>`).join(''));
// The message to the company stays in English so the team reads every enquiry the same way.
function message() {
  const f = new FormData($('#lead'));
  const lines = ['Hi TN Solar Solution, I would like a free site visit.'];
  if (f.get('name')) lines.push(`Name: ${f.get('name')}`);
  if (f.get('district')) lines.push(`District: ${f.get('district')}`);
  lines.push(`For: my ${STRINGS.en.choose[state.segment].toLowerCase()}`);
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
  const link = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener', textContent: T.quoteForm.ready[1] });
  $('#leadStatus').replaceChildren(T.quoteForm.ready[0], link, T.quoteForm.ready[2]);
});

// ---- Scroll -----------------------------------------------------------------
const chapters = $$('section[data-ch]');
let bounds = [];
function measure() {
  bounds = chapters.map((c) => [c.offsetTop, c.offsetHeight]);
  sizeFilm();
  loadReel();
  dirty = true;
}

let last = { y: -1, w: 0 };
function paint() {
  const y = scrollY, vh = innerHeight;
  const seg = state.segment;
  // Active chapter: the one under the middle of the screen. p: progress through it.
  let active = 0;
  // Switch as the next chapter's words come into view, so words and photo arrive together.
  bounds.forEach(([top], i) => { if (y + vh * 0.8 >= top) active = i; });
  const [top, height] = bounds[active];
  const p = clamp((y - top) / Math.max(1, height - vh));
  const name = chapters[active].dataset.ch;
  document.body.dataset.scene = name;
  // Each chapter's words fade out over its last stretch, so they never sit on the next photo.
  chapters.forEach((c, i) => {
    if (i === 0 || i === chapters.length - 1) return;
    const [t, h] = bounds[i];
    const pi = (y - t) / Math.max(1, h - vh);
    c.firstElementChild.style.opacity = String(1 - clamp((pi - 0.82) / 0.18));
  });

  // Photos: show this chapter's, ease the rest away, give the active one a slow push-in.
  const scene = SCENES[name][seg];
  const showFilm = scene === 'film';
  const [base, over] = Array.isArray(scene) ? scene : [showFilm ? null : scene, null];
  for (const [key, img] of Object.entries(layers)) {
    const on = key === base || key === over;
    img.classList.toggle('on', on);
    if (on) want(key);
    // Only the revealed photo keeps a wipe or fade; every other photo starts clean.
    if (key !== over) { img.style.clipPath = ''; img.style.opacity = ''; }
  }
  // Start loading the next two chapters' photos so they are ready on arrival.
  for (const next of chapters.slice(active + 1, active + 3)) {
    const sc = SCENES[next.dataset.ch][seg];
    for (const k of [].concat(sc)) if (k !== 'film') want(k);
  }
  film.classList.toggle('on', showFilm);
  const zoom = reduce ? 1 : 1 + 0.08 * ease(p);
  if (base) layers[base].style.transform = name === 'hero' || name === 'calc' ? '' : `scale(${zoom})`;
  if (over) {
    // Reveal: hero and calculator wipe the panels in from the left; dusk fades the evening in.
    let t = name === 'calc' ? calcFill() : name === 'dusk' ? clamp((p - 0.1) / 0.6) : clamp(p / 0.8);
    if (name === 'dusk') { layers[over].style.clipPath = ''; layers[over].style.opacity = String(t); }
    else { layers[over].style.opacity = ''; layers[over].style.clipPath = `inset(0 ${100 - t * 100}% 0 0)`; }
    layers[over].style.transform = name === 'dusk' ? `scale(${zoom})` : '';
  }
  // Calculator: the film's panels land between about 40% and 90% of the clip.
  if (showFilm) drawFilm(name === 'calc' ? lerp(0.4, 0.92, calcFill()) : clamp(p / 0.8), name === 'hero');

  // Hero caption
  if (name === 'hero') $('#filmCaption').textContent = T.hero.film[p < 0.05 ? 0 : p < 0.78 ? 1 : 2];

  // Bill: the counter climbs with scroll.
  if (name === 'bill' && seg !== 'farm') {
    $('#billCount').textContent = inr(Math.round((state.bill * ease(clamp(p / 0.7))) / 10) * 10);
  }
  // Tap points sit on the photo and appear one by one.
  if (name === 'install') {
    const img = layers[SCENES.install[seg]];
    $$('.spot').forEach((b, i) => {
      const [, sx, sy] = SPOTS[seg][i];
      const [px, py] = project(img, sx, sy);
      b.style.left = `${clamp(px, 24, innerWidth - 24)}px`;
      b.style.top = `${clamp(py, 90, innerHeight - 24)}px`;
      b.classList.toggle('in', reduce || p > 0.08 + i * 0.12);
      b.classList.toggle('flip', px > innerWidth * 0.6);
    });
  }
  // Switch-on: units count up.
  if (name === 'switch') {
    const to = +$('#units').dataset.to || 0;
    $('#units').textContent = to ? Math.round(to * ease(clamp(p / 0.6))) : '';
  }
  // Subsidy: one card at a time.
  if (name === 'subsidy') $$('.cheque').forEach((c, i) => c.classList.toggle('in', reduce || p > i * 0.2));
  // Proof: counters.
  if (name === 'proof') $$('[data-count]').forEach((el) => {
    const to = +el.dataset.count;
    el.textContent = Math.round(to * ease(clamp(p / 0.5 + 0.35)));
  });
}

// In the calculator the photo follows the bill: more bill, more panels.
function calcFill() {
  if (state.segment === 'farm') return [3, 5, 7.5, 10].indexOf(state.bill) / 3 * 0.75 + 0.25;
  const s = SEGMENTS[state.segment];
  return clamp(0.15 + 0.85 * ((est.kw - s.minKw) / (s.maxKw - s.minKw)) ** 0.5);
}

function frame() {
  requestAnimationFrame(frame);
  if (!dirty && scrollY === last.y && innerWidth === last.w) return;
  last = { y: scrollY, w: innerWidth };
  dirty = false;
  paint();
}

new ResizeObserver(measure).observe(document.body);
addEventListener('resize', measure);
setSegment('home');
measure();
requestAnimationFrame(frame);
// Keep frames coming in as they load.
setInterval(() => { if (frames.some((f) => !f)) dirty = true; }, 400);
