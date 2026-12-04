// Photoreal scroll story. Every chapter is a full-screen photo that reacts to
// scroll, taps and the bill slider. Words come from strings.js, numbers from calc.js.
// Load calc.js and strings.js with this file's own ?v= so a new release never
// mixes fresh code with cached words or prices.
const V = new URL(import.meta.url).search;
const { estimate, SEGMENTS } = await import(`./calc.js${V}`);
const { default: STRINGS } = await import(`./strings.js${V}`);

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
// [desktop file, phone file or null, focus x%, focus y%, looping clip or null] in assets/.
// A clip plays while its chapter is on screen; the photo is its poster until it loads.
const SHOTS = {
  homeAfter: ['home-after.webp', 'home-after-phone.webp', 50, 100],
  homeBefore: ['home-before.webp', 'home-before-phone.webp', 50, 100],
  homeDusk: ['scenes/home-dusk.webp', 'scenes/home-dusk-phone.webp', 50, 100],
  bizBefore: ['scenes/business-before.webp', null, 50, 70],
  bizAfter: ['scenes/business-after.webp', null, 50, 70],
  bizDusk: ['scenes/business-dusk.webp', null, 50, 70],
  farmBefore: ['scenes/farm-before.webp', null, 45, 80],
  farmAfter: ['scenes/farm-after.webp', null, 40, 80],
  farmDusk: ['scenes/farm-dusk.webp', null, 40, 80],
  // The journey: the same house from the same spot, one moment added at a time.
  storySurvey: ['scenes/story-survey.webp', 'scenes/story-survey-phone.webp', 50, 100],
  storyDesign: ['scenes/story-design.webp', 'scenes/story-design-phone.webp', 50, 100],
  storyDeal: ['scenes/story-deal.webp', 'scenes/story-deal-phone.webp', 50, 100],
  storyTruck: ['scenes/story-truck.webp', 'scenes/story-truck-phone.webp', 50, 100, 'clips/truck.mp4', 'clips/truck-phone.mp4'],
  storyInverter: ['scenes/story-inverter.webp', 'scenes/story-inverter-phone.webp', 50, 100],
  storyMeter: ['scenes/story-meter.webp', 'scenes/story-meter-phone.webp', 50, 100],
  meter: ['scenes/meter-clip.webp', null, 40, 45, 'clips/meter.mp4'],
  diesel: ['scenes/diesel-clip.webp', null, 70, 60, 'clips/diesel.mp4'],
  family: ['scenes/family-clip.webp', null, 58, 55, 'clips/family.mp4'],
  owner: ['scenes/owner-clip.webp', null, 50, 50, 'clips/owner.mp4'],
  farmer: ['scenes/farmer-clip.webp', null, 50, 55, 'clips/farmer.mp4'],
};

// Which photos each chapter shows for each kind of site. "film" is the home
// install sequence, scrubbed by scroll; [a, b] means b is wiped in over a.
const SCENES = {
  hero: { home: 'film', business: ['bizBefore', 'bizAfter'], farm: ['farmBefore', 'farmAfter'] },
  choose: { home: 'homeAfter', business: 'bizAfter', farm: 'farmAfter' },
  bill: { home: 'homeBefore', business: 'meter', farm: 'diesel' }, // homes: the same house the journey follows
  subsidy: { home: 'family', business: 'owner', farm: 'farmer' },
  calc: { home: 'film', business: ['bizBefore', 'bizAfter'], farm: ['farmBefore', 'farmAfter'] },
  proof: { home: 'homeDusk', business: 'bizDusk', farm: 'farmDusk' },
  quote: { home: 'homeDusk', business: 'bizDusk', farm: 'farmDusk' },
};

// The journey: one pinned chapter, ten steps from first message to switched on,
// all on the same house seen from the same spot, so each step dissolves into
// the next like one film. Step i runs from BEATS[i] to BEATS[i + 1]. reel()
// scrubs a film between two points of it.
const LAST = 10; // eleven steps, 0 to 10
const BEATS = Array.from({ length: LAST + 2 }, (_, i) => i / (LAST + 1));
const reel = (name, a, b) => ({ reel: name, a, b });
const each = (x) => ({ home: x, business: x, farm: x });
const JSCENES = [
  each('homeBefore'), // You message us (with the chat)
  each('storySurvey'), // Free site survey
  each('storyDesign'), // Design and quote
  each('storyDeal'), // You say yes
  each('storyTruck'), // Materials arrive
  each(reel('install', 0, 0.42)), // The frame goes up
  each(reel('install', 0.42, 1)), // Panels go on
  each('storyInverter'), // Inverter and wiring
  each('storyMeter'), // Net meter and inspection
  each('homeAfter'), // Subsidy in your bank
  each(reel('dusk', 0, 1)), // Switched on
];
SCENES.journey = JSCENES[0];

const stage = $('#stage');
const layers = {};
for (const [key, [desk, phone, fx, fy, clip, phoneClip]] of Object.entries(SHOTS)) {
  const moving = clip && !reduce;
  const el = document.createElement(moving ? 'video' : 'img');
  if (moving) {
    Object.assign(el, { muted: true, loop: true, playsInline: true, preload: 'none' });
    el.setAttribute('muted', '');
    el.setAttribute('playsinline', '');
    el.dataset.clip = BASE + 'assets/' + clip;
    if (phoneClip) el.dataset.phoneClip = BASE + 'assets/' + phoneClip;
  } else {
    el.alt = '';
    el.decoding = 'async';
  }
  el.className = 'shot';
  el.dataset.desk = BASE + 'assets/' + desk;
  if (phone) el.dataset.phone = BASE + 'assets/' + phone;
  el.style.objectPosition = `${fx}% ${fy}%`;
  stage.append(el);
  layers[key] = el;
}
// Point an image (or a clip's poster and source) at the right file once it is needed.
const want = (key) => {
  const el = layers[key];
  const still = tall() && el.dataset.phone ? el.dataset.phone : el.dataset.desk;
  if (el.dataset.src === still) return el;
  el.dataset.src = still;
  // Phones play the phone clip if there is one; a clip with only a phone still is wide-screen only.
  if (el.tagName === 'VIDEO') {
    el.poster = still;
    const clip = tall() && el.dataset.phone ? el.dataset.phoneClip : el.dataset.clip;
    if (clip) el.src = clip; else el.removeAttribute('src');
  } else el.src = still;
  return el;
};

// ---- Home films (canvas, drawn frame by frame as you scroll) --------------
// install: the panels going on. dusk: the same house from day into evening.
const film = $('#film');
const ctx = film.getContext('2d');
const seq = (dir, count, pad = 2) => ({ count, src: (i) => `${BASE}assets/seq/${dir}/${String(i).padStart(pad, '0')}.webp` });
const REELS = {
  install: { wide: seq('desk', 41), tall: seq('phone', 41) },
  dusk: { wide: seq('dusk-desk', 41), tall: seq('dusk-phone', 41) },
};
const loaded = {}; // "install:wide" -> array of frames
let shown = -1;
function loadReel(name) {
  const kind = tall() ? 'tall' : 'wide';
  const id = `${name}:${kind}`;
  if (loaded[id]) return;
  const reel = REELS[name][kind];
  const frames = (loaded[id] = Array.from({ length: reel.count }, () => null));
  // Coarse to fine: every 16th frame, then every 8th, and so on, so a rough
  // version of the whole reel is ready early and fills in while you read.
  const order = [reel.count - 1];
  for (let step = 16; step >= 1; step /= 2) {
    for (let i = 0; i < reel.count; i += step) if (!order.includes(i)) order.push(i);
  }
  let at = 0;
  const next = () => {
    if (at >= order.length) return;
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
function drawFilm(name, t, hero) {
  const frames = loaded[`${name}:${tall() ? 'tall' : 'wide'}`];
  if (!frames) return loadReel(name);
  const exact = clamp(t) * (frames.length - 1);
  // Nearest loaded frame either side of the one we want, then blend into the next.
  const at = Math.floor(exact);
  let i = at;
  for (let d = 1; !frames[i] && d < frames.length; d++) i = frames[at - d] ? at - d : frames[at + d] ? at + d : at;
  const img = frames[i];
  const next = i === at ? frames[at + 1] : null;
  const mix = next ? Math.round((exact - at) * 20) / 20 : 0;
  const key = `${name}${i}:${mix}${hero ? 'h' : 'c'}${film.width}`;
  if (!img || key === shown) return;
  shown = key;
  const W = film.width, H = film.height, r = W / H;
  const fit = hero ? (r > 2 ? 0.66 : r > 1.2 ? 0.8 : 1) : 1;
  const s = Math.max(W / img.width, (H * fit) / img.height);
  const w = img.width * s, h = img.height * s, x = (W - w) / 2, y = H - h;
  const draw = (im) => {
    if (y > 0) ctx.drawImage(im, 0, 0, im.width, 2, x, 0, w, y + 2);
    ctx.drawImage(im, x, y, w, h);
  };
  ctx.globalAlpha = 1;
  draw(img);
  if (mix > 0) { ctx.globalAlpha = mix; draw(next); ctx.globalAlpha = 1; }
}

// Scroll eases the films toward where you are instead of jumping there, so a
// mouse wheel feels like a glide. Big jumps (a link, a reload) land at once.
const eased = {};
function glide(name, goal) {
  const now = eased[name];
  if (reduce || now === undefined || Math.abs(goal - now) > 0.25) return (eased[name] = goal);
  const v = now + (goal - now) * 0.14;
  if (Math.abs(goal - v) > 0.0004) { dirty = true; return (eased[name] = v); }
  return (eased[name] = goal);
}

// ---- State and answers ---------------------------------------------------
const state = { segment: 'home', bill: SEGMENTS.home.start, touched: false };
let est = estimate('home', state.bill);
let dirty = true;
const billInput = $('#billRange');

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
  render();
}

function render() {
  const { segment } = state;
  const farm = segment === 'farm';
  est = estimate(segment, state.bill);
  // Bill chapter
  $('#billH').textContent = T.bill[segment].h;
  $('#billLine').textContent = T.bill[segment].line;
  // Journey: panels line, quote card, units and the bill after.
  const J = T.journey;
  $('#jline6').textContent = farm ? J.panelsFarm : fill(J.steps[6].d, est);
  const Q = J.quote;
  const quote = farm ? [[Q.size, `${state.bill} HP`], [Q.price, Q.afterSurvey], [Q.pay, Q.farmPay]]
    : [[Q.size, `${est.kw} kW · ${est.panels} ${Q.panels}`], [Q.price, inr(est.cost)], [Q.pay, inr(est.net)]];
  $$('#quoteCard > div').forEach((d, i) => { d.firstElementChild.textContent = quote[i][0]; d.lastElementChild.textContent = quote[i][1]; });
  // Subsidy step: who pays what, as bank notifications.
  const P = J.paid, S0 = T.subsidy;
  const paidText = segment === 'home' ? J.steps[9] : P[segment];
  $('#h-j9').textContent = paidText.t;
  $('#jline9').textContent = paidText.d;
  const notes = segment === 'home' ? [
    [inr(est.central), `${S0.pmsg} · ${S0.central}`, S0.pm],
    [inr(est.state), `${S0.go102} · ${S0.state}`, S0.cm],
  ] : segment === 'business' ? [
    [inr(est.writeOff), `${S0.writeOff} · ${S0.writeOffNote}`, ''],
  ] : [
    [S0.ofCost, `${S0.kusum} · ${S0.central}`, S0.pm],
    [S0.atLeast, `${S0.kusum} · ${S0.state}`, S0.cm],
  ];
  $$('.note-card').forEach((c, i) => {
    c.hidden = !notes[i];
    if (!notes[i]) return;
    c.querySelector('.note-top').textContent = `${segment === 'home' ? P.title : P[segment].title} · ${P.now}`;
    [c.querySelector('.note-amt').textContent, c.querySelector('.note-line').textContent, c.querySelector('.note-chip').textContent] = notes[i];
  });
  $('#units').dataset.to = farm ? '' : est.units;
  $('#units').parentElement.hidden = farm; // a pump has no monthly units to show
  $('#afterLabel').textContent = farm ? J.farmValue : J.billAfter;
  $('#afterValue').textContent = farm ? '' : inr(est.billAfter);
  $('#afterPer').textContent = farm ? '' : J.perMonth;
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
  updatePreview();
  dirty = true;
}

$$('button[data-segment]').forEach((b) => b.addEventListener('click', () => setSegment(b.dataset.segment)));
billInput.addEventListener('input', () => { state.bill = +billInput.value; state.touched = true; render(); });
$$('[data-hp]').forEach((b) => b.addEventListener('click', () => { state.bill = +b.dataset.hp; state.touched = true; render(); }));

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
  loadReel('install');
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
    const end = t + h - vh, fade = Math.max(1, Math.min(0.18 * (h - vh), 0.15 * vh));
    c.firstElementChild.style.opacity = String(1 - clamp((y - (end - fade)) / fade));
  });

  // Journey: where we are in the ten steps.
  let step = -1, local = 0;
  if (name === 'journey') {
    const t = glide('journey', clamp(p / 0.96));
    step = Math.min(LAST, BEATS.findLastIndex((b) => b <= t));
    local = clamp((t - BEATS[step]) / (BEATS[step + 1] - BEATS[step]));
    $$('.caption--step').forEach((c, i) => {
      const li = (t - BEATS[i]) / (BEATS[i + 1] - BEATS[i]);
      // Fade in over the first 18% of a step and out over the last 18%; the
      // first step starts shown and the last stays shown.
      const o = reduce ? +(i === step) : clamp(i === 0 ? 1 : li / 0.18) * clamp(i === LAST ? 1 : (1 - li) / 0.18);
      c.style.opacity = String(o);
      c.style.transform = o < 1 ? `translateY(${(1 - o) * 1.2}rem)` : '';
      c.style.visibility = o > 0 ? '' : 'hidden';
    });
    $$('.msg').forEach((m, i) => m.classList.toggle('in', reduce || (step === 0 && local > 0.08 + i * 0.2) || step > 0));
    $$('.note-card').forEach((c, i) => c.classList.toggle('in', reduce || (step === 9 && local > 0.1 + i * 0.25) || step > 9));
    if (step === LAST) {
      const to = +$('#units').dataset.to || 0;
      $('#units').textContent = to ? Math.round(to * ease(clamp(local / 0.6))) : '';
    }
  }
  $$('.rail li').forEach((li, i) => { li.classList.toggle('on', i === step); li.classList.toggle('done', i < step); });

  // Photos: show this chapter's (or step's), ease the rest away, push in slowly.
  const q = step >= 0 ? local : p;
  const v = view(step >= 0 ? JSCENES[step][seg] : SCENES[name][seg], q, name);
  for (const [key, img] of Object.entries(layers)) {
    const on = key === v.base || key === v.over;
    img.classList.toggle('on', on);
    if (on) want(key);
    // Only the revealed photo keeps a wipe or fade; every other photo starts clean.
    if (key !== v.over) { img.style.clipPath = ''; img.style.opacity = ''; }
    // Clips play only while on screen.
    if (img.tagName === 'VIDEO') {
      if (on && img.paused) img.play().catch(() => {});
      else if (!on && !img.paused) img.pause();
    }
  }
  // Start loading what comes next so it is ready on arrival.
  const upcoming = step >= 0 ? JSCENES.slice(step + 1, step + 3).map((j) => j[seg])
    : chapters.slice(active + 1, active + 3).map((c) => (c.dataset.ch === 'journey' ? JSCENES[0][seg] : SCENES[c.dataset.ch][seg]));
  for (const sc of upcoming) {
    if (sc === 'film') loadReel('install');
    else if (sc.reel) loadReel(sc.reel);
    else for (const k of typeof sc === 'string' ? [sc] : Array.isArray(sc) ? sc : [sc.base, sc.over]) want(k);
  }
  film.classList.toggle('on', !!v.reel);
  const zoom = reduce ? 1 : step >= 0 ? 1 + 0.06 * eased.journey : 1 + 0.08 * ease(q);
  film.style.transform = step >= 0 ? `scale(${zoom})` : '';
  if (v.base) layers[v.base].style.transform = name === 'hero' || name === 'calc' ? '' : `scale(${zoom})`;
  if (v.over) {
    if (v.mode === 'fade') { layers[v.over].style.clipPath = ''; layers[v.over].style.opacity = String(v.reveal); layers[v.over].style.transform = `scale(${zoom})`; }
    else { layers[v.over].style.opacity = ''; layers[v.over].style.clipPath = `inset(0 ${100 - v.reveal * 100}% 0 0)`; layers[v.over].style.transform = ''; }
  }
  if (v.reel) drawFilm(v.reel, v.rt, name === 'hero');

  // Hero caption
  if (name === 'hero') $('#filmCaption').textContent = T.hero.film[p < 0.05 ? 0 : p < 0.78 ? 1 : 2];

  // Bill: the counter climbs with scroll.
  if (name === 'bill' && seg !== 'farm') {
    $('#billCount').textContent = inr(Math.round((state.bill * ease(clamp(p / 0.7))) / 10) * 10);
  }
  // Subsidy: one card at a time.
  if (name === 'subsidy') $$('.cheque').forEach((c, i) => c.classList.toggle('in', reduce || p > i * 0.2));
  // Proof: counters.
  if (name === 'proof') $$('[data-count]').forEach((el) => {
    const to = +el.dataset.count;
    el.textContent = Math.round(to * ease(clamp(p / 0.5 + 0.35)));
  });
}

// What a chapter or step shows at progress q: a photo to push into, a film to
// scrub, or a second photo revealed over the first.
function view(sc, q, name) {
  if (sc === 'film') {
    const rt = name === 'calc' ? lerp(0.4, 0.92, calcFill()) : clamp(q / 0.8);
    return { reel: 'install', rt: glide(name + 'install', rt) };
  }
  if (typeof sc === 'string') return { base: sc };
  if (Array.isArray(sc)) return { base: sc[0], over: sc[1], mode: 'wipe', reveal: name === 'calc' ? calcFill() : clamp(q / 0.8) };
  if (sc.reel) return { reel: sc.reel, rt: lerp(sc.a, sc.b, q) };
  return { base: sc.base, over: sc.over, mode: sc.mode, reveal: lerp(sc.a, sc.b, sc.mode === 'fade' ? smoothstep(q) : q) };
}
const smoothstep = (x) => x * x * (3 - 2 * x);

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
setInterval(() => { if (Object.values(loaded).some((f) => f.some((x) => !x))) dirty = true; }, 400);
