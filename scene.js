// The 3D stage: a small island with a Tamil Nadu terrace house, a business
// or a farm on it. Everything is driven by two numbers from the scroll:
// `beat` (which story section is on screen) and `q` (how far the install is).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (t) => t * t * (3 - 2 * t);
const rad = (d) => (d * Math.PI) / 180;

const mat = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
const M = {
  wall: mat(0xf7efe2), wallShade: mat(0xe6d8c2), trim: mat(0xffffff), accent: mat(0x2466a8),
  wood: mat(0x7a4a2b), dark: mat(0x23282d), tank: mat(0x17191b, { roughness: 0.45 }),
  grass: mat(0x9ccb62), earth: mat(0xa9774b), path: mat(0xddd2bd), leaf: mat(0x3f8f4a), leaf2: mat(0x62ab52),
  trunk: mat(0x8a6a4a), steel: mat(0xb9c2cb, { metalness: 0.5, roughness: 0.4 }), concrete: mat(0xcfc8bb),
  shed: mat(0xeef1f3), shutter: mat(0x8fa3b0), roofTile: mat(0xb5553a), soil: mat(0x8c6239),
  water: mat(0x3fa7e0, { roughness: 0.2 }), brand: mat(0x1c5c9c), white: mat(0xffffff),
  glass: mat(0x25364d, { roughness: 0.25, emissive: 0xffc56e, emissiveIntensity: 0 }),
};

// Solar cell texture, drawn once.
function cellTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 208;
  const x = c.getContext('2d');
  x.fillStyle = '#c9d1da'; x.fillRect(0, 0, 128, 208);
  x.fillStyle = '#14203a'; x.fillRect(5, 5, 118, 198);
  x.strokeStyle = 'rgba(150,180,230,.4)'; x.lineWidth = 1;
  for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(5 + i * 19.67, 5); x.lineTo(5 + i * 19.67, 203); x.stroke(); }
  for (let j = 1; j < 10; j++) { x.beginPath(); x.moveTo(5, 5 + j * 19.8); x.lineTo(123, 5 + j * 19.8); x.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const cells = mat(0xffffff, { map: cellTexture(), roughness: 0.3, metalness: 0.35 });
const PANEL_MATS = [M.steel, M.steel, cells, M.steel, M.steel, M.steel];

function add(p, mesh, x, y, z) {
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  p.add(mesh);
  return mesh;
}
// y is the base of the shape, not its centre.
const box = (p, m, w, h, d, x, y, z) => add(p, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y + h / 2, z);
const cyl = (p, m, r, h, x, y, z, rTop = r) => add(p, new THREE.Mesh(new THREE.CylinderGeometry(rTop, r, h, 40), m), x, y + h / 2, z);
const ball = (p, m, r, x, y, z) => add(p, new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m), x, y, z);

function palm(p, x, z, h = 6) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  p.add(g);
  const lean = (t) => t * t * 0.9;
  for (let i = 0; i < 6; i++) cyl(g, M.trunk, 0.2 - i * 0.015, h / 6 + 0.08, lean(i / 6), (i * h) / 6, 0);
  const top = new THREE.Group();
  top.position.set(lean(1), h, 0);
  g.add(top);
  for (let i = 0; i < 9; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = (i * Math.PI * 2) / 9;
    arm.rotation.z = 0.35 - (i % 3) * 0.2;
    top.add(arm);
    const leaf = i % 2 ? M.leaf : M.leaf2;
    box(arm, leaf, 1.5, 0.05, 0.6, 0.75, 0, 0);
    const tip = new THREE.Group(); // second half of the frond droops
    tip.position.x = 1.5;
    tip.rotation.z = -0.8;
    arm.add(tip);
    box(tip, leaf, 1.5, 0.05, 0.45, 0.75, 0, 0);
  }
  for (const [cx, cz] of [[0.2, 0.1], [-0.15, 0.15], [0, -0.2]]) ball(top, M.wood, 0.17, cx, -0.2, cz);
}
const shrub = (p, x, z, s = 1) => { ball(p, M.leaf, 0.55 * s, x, 0.4 * s, z); ball(p, M.leaf2, 0.4 * s, x + 0.5 * s, 0.3 * s, z + 0.2); };
const tree = (p, x, z) => { cyl(p, M.trunk, 0.16, 1.6, x, 0, z); ball(p, M.leaf, 1.2, x, 2.4, z); ball(p, M.leaf2, 0.85, x + 0.6, 3, z + 0.3); };

// A tilted bed of panels on posts. The front edge sits at z, the back rises.
function solarArray(p, { cols, rows, x, y, z, tilt, post }) {
  const PW = 1, PH = 1.65, GAP = 0.06;
  const width = cols * (PW + GAP), depth = rows * (PH + GAP);
  const legs = new THREE.Group();
  legs.position.set(x, y, z);
  p.add(legs);
  const xs = cols > 4 ? [-width / 2 + 0.2, 0, width / 2 - 0.2] : [-width / 2 + 0.2, width / 2 - 0.2];
  for (const lx of xs) {
    box(legs, M.steel, 0.08, post, 0.08, lx, 0, -0.1);
    box(legs, M.steel, 0.08, post + Math.sin(tilt) * depth, 0.08, lx, 0, -Math.cos(tilt) * depth + 0.1);
  }
  const bed = new THREE.Group();
  bed.position.set(x, y + post, z);
  bed.rotation.x = tilt;
  p.add(bed);
  const panels = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const m = add(bed, new THREE.Mesh(new THREE.BoxGeometry(PW, 0.05, PH), PANEL_MATS),
      (i - (cols - 1) / 2) * (PW + GAP), 0.03, -(j + 0.5) * (PH + GAP));
    m.userData.restY = m.position.y;
    panels.push(m);
  }
  return { panels, legs };
}

function setInstall({ panels, legs }, q) {
  legs.visible = q > 0.001;
  legs.scale.y = Math.max(0.001, ease(clamp(q * 7)));
  panels.forEach((p, k) => {
    const t = ease(clamp((q - 0.12 - (k / panels.length) * 0.6) / 0.25));
    p.visible = t > 0;
    p.position.y = p.userData.restY + (1 - t) * 6;
    p.rotation.x = (1 - t) * -0.5;
  });
}

// --- The three sites ---------------------------------------------------

function home() {
  const g = new THREE.Group();
  box(g, M.wall, 7.5, 3, 5.5, 0, 0, 0);
  box(g, M.trim, 7.9, 0.2, 5.9, 0, 3, 0);
  box(g, M.wall, 7.5, 3, 5.5, 0, 3.2, 0);
  box(g, M.trim, 7.9, 0.2, 5.9, 0, 6.2, 0);
  for (const z of [2.88, -2.88]) box(g, M.wallShade, 7.9, 0.55, 0.14, 0, 6.4, z);
  for (const x of [3.88, -3.88]) box(g, M.wallShade, 0.14, 0.55, 5.9, x, 6.4, 0);
  // stair room with the black water tank every terrace has
  box(g, M.accent, 2, 2.2, 2.2, 2.7, 6.4, -1.6);
  box(g, M.trim, 2.3, 0.15, 2.5, 2.7, 8.6, -1.6);
  cyl(g, M.tank, 0.62, 1.15, 2.7, 8.75, -1.6);
  cyl(g, M.tank, 0.22, 0.12, 2.7, 9.9, -1.6);
  // entrance strip and door
  box(g, M.accent, 2.1, 6.2, 0.14, 2.6, 0, 2.78);
  box(g, M.wood, 1.1, 2.2, 0.1, 2.6, 0.2, 2.86);
  box(g, M.trim, 1.9, 0.2, 0.9, 2.6, 0, 3.25);
  box(g, M.glass, 1, 1.2, 0.1, 2.6, 4.3, 2.86);
  // windows with sunshades
  for (const [x, y] of [[-2.3, 1], [-0.1, 1], [-0.1, 4.2]]) {
    box(g, M.glass, 1.5, 1.3, 0.1, x, y, 2.76);
    box(g, M.trim, 1.8, 0.1, 0.5, x, y + 1.42, 2.98);
  }
  for (const y of [1, 4.2]) {
    box(g, M.glass, 0.1, 1.3, 1.4, 3.76, y, 0.6);
    box(g, M.glass, 0.1, 1.3, 1.4, -3.76, y, -0.4);
  }
  // balcony
  box(g, M.glass, 1.2, 2.1, 0.1, -2.3, 3.2, 2.76);
  box(g, M.trim, 3, 0.16, 1.3, -2.3, 3.04, 3.4);
  box(g, M.wallShade, 3, 0.5, 0.08, -2.3, 3.2, 4);
  box(g, M.dark, 3, 0.06, 0.06, -2.3, 4.05, 4);
  for (const x of [-3.77, -0.83]) box(g, M.dark, 0.06, 0.06, 1.25, x, 4.05, 3.4);
  // compound wall, path, garden
  box(g, M.trim, 5.2, 0.9, 0.2, -3.2, 0, 5.6);
  box(g, M.trim, 2, 0.9, 0.2, 5, 0, 5.6);
  box(g, M.path, 1.8, 0.05, 2.5, 2.6, 0, 4.6);
  palm(g, -5.7, 2.2, 6.5);
  shrub(g, -4.6, 4.5); shrub(g, 5.4, 4.3, 0.9); shrub(g, 5.6, -2.5, 1.2);
  const arr = solarArray(g, { cols: 4, rows: 2, x: -0.9, y: 6.4, z: 2.2, tilt: 0.2, post: 0.3 });
  return { g, arr, zoom: 1, lift: 1 };
}

function business() {
  const g = new THREE.Group();
  box(g, M.shed, 11, 4.2, 6.5, 0, 0, 0);
  box(g, M.trim, 11.3, 0.2, 6.8, 0, 4.2, 0);
  for (const z of [3.33, -3.33]) box(g, M.shed, 11.3, 0.35, 0.14, 0, 4.4, z);
  for (const x of [5.58, -5.58]) box(g, M.shed, 0.14, 0.35, 6.8, x, 4.4, 0);
  box(g, M.dark, 11.02, 0.9, 0.1, 0, 3.1, 3.27);
  box(g, M.brand, 2.4, 0.45, 0.06, -3.6, 3.32, 3.34);
  for (const x of [-3.9, -1.3]) box(g, M.shutter, 2.2, 2.7, 0.1, x, 0, 3.27);
  box(g, M.glass, 4, 2.7, 0.1, 2.9, 0.15, 3.27);
  box(g, M.trim, 4.4, 0.12, 0.8, 2.9, 2.95, 3.6);
  for (const z of [1.2, -1.4]) box(g, M.glass, 0.1, 1.2, 1.6, 5.52, 1.6, z);
  box(g, M.steel, 1.1, 0.7, 1, 4.6, 4.4, -2.3);
  // delivery van
  box(g, M.white, 2.4, 1.4, 1.3, -3.1, 0.35, 5.5);
  box(g, M.brand, 1, 1.05, 1.3, -1.35, 0.35, 5.5);
  box(g, M.glass, 0.06, 0.5, 1.1, -0.84, 0.8, 5.5);
  for (const x of [-3.7, -1.5]) for (const z of [4.9, 6.1]) cyl(g, M.dark, 0.35, 0.2, x, 0.25, z).rotation.x = Math.PI / 2;
  tree(g, 7.2, 2.6); tree(g, -7.4, -1.5); shrub(g, 6.2, 4.6);
  const arr = solarArray(g, { cols: 8, rows: 3, x: -0.7, y: 4.4, z: 2.9, tilt: 0.17, post: 0.3 });
  return { g, arr, zoom: 1.22, lift: 0.72 };
}

function farm() {
  const g = new THREE.Group();
  box(g, M.soil, 6, 0.06, 7, -4.4, 0, -0.4);
  for (let i = 0; i < 7; i++) box(g, i % 2 ? M.leaf : M.leaf2, 0.5, 0.4, 6.6, -6.95 + i * 0.85, 0.06, -0.4);
  // pump house, tank, pipe
  box(g, M.wall, 2.4, 2.3, 2.4, 1.6, 0, -3.2);
  box(g, M.roofTile, 3, 0.15, 3, 1.6, 2.4, -3.2).rotation.z = 0.12;
  box(g, M.wood, 0.9, 1.7, 0.1, 1.6, 0, -1.97);
  cyl(g, M.concrete, 1.5, 0.9, 5, 0, -2.6);
  const water = cyl(g, M.water, 1.3, 0.06, 5, 0.88, -2.6);
  box(g, M.steel, 2.4, 0.12, 0.12, 3.6, 1.5, -2.9);
  const stream = box(g, M.water, 0.1, 0.62, 0.1, 4.75, 0.9, -2.9);
  palm(g, -2.5, -5.8, 6.5); palm(g, 6.4, -5.2, 5.5);
  shrub(g, -0.3, -4.6, 1.1);
  const arr = solarArray(g, { cols: 5, rows: 2, x: 2.2, y: 0, z: 4.6, tilt: 0.32, post: 0.9 });
  const tick = (q) => { water.visible = stream.visible = q > 0.8; };
  return { g, arr, zoom: 1.15, lift: 0.4, tick };
}

const BUILD = { home, business, farm };

// One camera pose per story section: [azimuth°, elevation°, distance, look-at height,
// shift right (desktop), shift down (desktop), shift down (phone)]. Shifts are
// fractions of the screen and make room for the text.
const KEYS = [
  [24, 7, 45, 3.4, 0, 0.37, 0.26], // hero
  [38, 13, 31, 3.2, 0.21, 0.02, -0.2], // who is it for
  [-32, 11, 29, 3.2, -0.21, 0.02, -0.2], // the bill
  [18, 36, 27, 5.6, 0.2, 0, -0.2], // install
  [52, 30, 28, 5, 0.2, 0, -0.2], // subsidy
  [-24, 16, 30, 3.4, -0.21, 0.02, -0.2], // calculator
  [8, 9, 40, 3.2, 0, 0.26, -0.24], // proof
  [30, 8, 30, 3.2, 0.21, 0.02, -0.2], // quote
];

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 300);
  const hemi = new THREE.HemisphereLight(0xd6ebff, 0xb9a27e, 1.2);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -14; sc.right = sc.top = 14; sc.near = 1; sc.far = 110;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);

  cyl(scene, M.earth, 9, 1.1, 0, -1.2, 0, 9.6).castShadow = false;
  cyl(scene, M.grass, 9.6, 0.12, 0, -0.12, 0).castShadow = false;

  let site = null, born = 0, W = 1, H = 1;

  function setVariant(name) {
    if (site) {
      scene.remove(site.g);
      site.g.traverse((o) => o.geometry?.dispose());
    }
    site = BUILD[name]();
    scene.add(site.g);
    born = performance.now();
  }

  function resize() {
    W = canvas.clientWidth || 1;
    H = canvas.clientHeight || 1;
    const phone = W < 760;
    renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.5 : 2));
    sun.shadow.mapSize.setScalar(phone ? 1024 : 2048);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
  }

  const busy = () => performance.now() - born < 500;

  function update(beat, q) {
    const tod = clamp(beat / (KEYS.length - 1));
    // Sun crosses the sky once over the whole story.
    const a = lerp(0.14, 0.86, tod) * Math.PI;
    sun.position.set(-Math.cos(a) * 45, Math.sin(a) * 45, 24);
    const dusk = clamp((tod - 0.7) / 0.3);
    sun.color.setRGB(1, lerp(1, 0.7, dusk), lerp(1, 0.46, dusk));
    sun.intensity = lerp(3, 1.9, dusk);
    hemi.intensity = lerp(1.2, 0.7, dusk);
    M.glass.emissiveIntensity = dusk * 1.8;

    const i = Math.min(KEYS.length - 2, Math.floor(beat));
    const f = smooth(clamp(beat - i));
    const k = (n) => lerp(KEYS[i][n], KEYS[i + 1][n], f);
    const aspect = W / H;
    const phone = aspect < 0.9;
    const d = k(2) * Math.max(1, 0.72 / aspect) * site.zoom;
    const az = rad(k(0)), el = rad(k(1)), ty = k(3) * site.lift;
    camera.position.set(Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
    camera.lookAt(0, ty, 0);
    camera.setViewOffset(W, H, -(phone ? 0 : k(4)) * W, -(phone ? k(6) : k(5)) * H, W, H);

    const s = ease(clamp((performance.now() - born) / 450));
    site.g.scale.setScalar(lerp(0.9, 1, s));
    site.g.position.y = (1 - s) * -0.5;
    setInstall(site.arr, q);
    site.tick?.(q);
    renderer.render(scene, camera);
  }

  setVariant('home');
  resize();
  return { setVariant, update, resize, busy };
}
