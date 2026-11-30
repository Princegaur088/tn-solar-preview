// The 3D stage: a small island with a Tamil Nadu terrace house, a business
// or a farm on it. Everything is driven by the scroll: `beat` (which story
// section is on screen) plus progress values for each moment of the story.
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
const SKIN = mat(0x9c6b4a), HAIR = mat(0x1b1512), GREY_HAIR = mat(0xf1f1ee), VEST = mat(0x3d5a80);
const CLOTH = { pink: mat(0xc2377a), white: mat(0xf4f4f0), yellow: mat(0xf5c21b), green: mat(0x2f7d5b), blue: mat(0x1c5c9c) };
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

// People for the subsidy story: cast is a list of [x, z, height, cloth].
function folk(p, x, z, cast) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(1.2);
  p.add(g);
  for (const [dx, dz, h, cloth] of cast) {
    cyl(g, cloth, 0.26 * (h / 1.6), h * 0.72, dx, 0, dz, 0.16 * (h / 1.6));
    ball(g, SKIN, 0.19, dx, h * 0.72 + 0.17, dz);
    ball(g, HAIR, 0.2, dx, h * 0.72 + 0.22, dz - 0.05);
  }
  return g;
}

// The two heads of government behind the home subsidy, as plain figures with a
// name tag. name is [title, full name].
function leader(p, name, { hair, beard, vest }) {
  const g = new THREE.Group();
  g.visible = false;
  p.add(g);
  cyl(g, CLOTH.white, 0.27, 1.22, 0, 0, 0, 0.17);
  if (vest) cyl(g, vest, 0.235, 0.58, 0, 0.62, 0, 0.19);
  ball(g, SKIN, 0.19, 0, 1.39, 0);
  ball(g, hair, 0.2, 0, 1.44, -0.05);
  if (beard) ball(g, beard, 0.13, 0, 1.3, 0.1);
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.53), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
  tag.position.y = 2.0;
  g.add(tag);
  return { g, tag, name };
}
function drawTag({ tag, name }) {
  const x = tag.material.map.image.getContext('2d');
  x.clearRect(0, 0, 512, 160);
  x.fillStyle = '#ffffff';
  x.beginPath(); x.roundRect(4, 4, 504, 152, 40); x.fill();
  x.textAlign = 'center';
  x.fillStyle = '#1c5c9c'; x.font = '600 34px "Anek Tamil", system-ui, sans-serif'; x.fillText(name[0], 256, 58, 470);
  x.fillStyle = '#0a111e'; x.font = '700 54px "Anek Tamil", system-ui, sans-serif'; x.fillText(name[1], 256, 122, 470);
  tag.material.map.needsUpdate = true;
}

// Floating cards for the subsidy story: the price, then who pays part of it.
function card(p) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.15), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
  m.visible = false;
  p.add(m);
  return m;
}
function drawCard(m, { title, amount, sub }, dark) {
  const x = m.material.map.image.getContext('2d');
  const font = (w, px) => { x.font = `${w} ${px}px "Anek Tamil", system-ui, sans-serif`; };
  x.clearRect(0, 0, 512, 256);
  x.fillStyle = dark ? '#0a111e' : '#ffffff';
  x.beginPath(); x.roundRect(4, 4, 504, 248, 30); x.fill();
  x.textAlign = 'center';
  x.fillStyle = dark ? '#c9d6e4' : '#1c5c9c'; font(600, 34); x.fillText(title, 256, 62, 470);
  x.fillStyle = dark ? '#ffffff' : '#0a111e'; font(700, amount.length > 9 ? 66 : 90); x.fillText(amount, 256, 158, 470);
  x.fillStyle = dark ? '#c9d6e4' : '#45515c'; font(500, 28); x.fillText(sub, 256, 216, 470);
  m.material.map.needsUpdate = true;
}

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
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const m = add(bed, new THREE.Mesh(new THREE.BoxGeometry(PW, 0.05, PH), PANEL_MATS),
      (i - (cols - 1) / 2) * (PW + GAP), 0.03, -(j + 0.5) * (PH + GAP));
    m.userData.restY = m.position.y;
    panels.push(m);
  }
  return { panels, legs, rows, cols, width, x };
}

// q: install progress. n: how many panels this system has. Panels beyond n
// lift away; changing n eases over time (dt ms). Returns true while easing.
function setInstall(arr, q, n, dt) {
  const { panels, legs, rows, cols, width, x } = arr;
  const used = Math.min(panels.length, Math.max(1, Math.round(n)));
  const span = Math.min(1, Math.ceil(used / rows) / cols);
  legs.visible = q > 0.001;
  legs.scale.set(span, Math.max(0.001, ease(clamp(q * 7))), 1);
  legs.position.x = x - ((1 - span) * width) / 2;
  let moving = false;
  panels.forEach((p, k) => {
    const want = k < used ? 1 : 0;
    const d = p.userData;
    if (d.own === undefined) d.own = want;
    if (Math.abs(want - d.own) > 0.01) { d.own += (want - d.own) * (1 - Math.exp(-dt / 120)); moving = true; } else d.own = want;
    const t = ease(clamp((q - 0.12 - (Math.min(k, used - 1) / used) * 0.6) / 0.25));
    p.visible = t > 0 && d.own > 0.01;
    p.position.y = d.restY + (1 - t) * 6 + (1 - d.own) * 1.2;
    p.rotation.x = (1 - t) * -0.5;
    p.scale.setScalar(lerp(0.5, 1, d.own));
  });
  return moving;
}

// A rupee coin, drawn once, for the money leaving on the grid wire.
function coinTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#f5c21b'; x.beginPath(); x.arc(32, 32, 30, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#c99a06'; x.lineWidth = 3; x.stroke();
  x.fillStyle = '#0a111e'; x.font = '700 38px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('₹', 32, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const COIN = new THREE.MeshBasicMaterial({ map: coinTexture(), transparent: true, toneMapped: false });
const COIN_GEO = new THREE.CircleGeometry(0.3, 20);
const GLOW = new THREE.MeshBasicMaterial({ color: 0xf5c21b, toneMapped: false });

// Pole, wire and meter: the house is tied to the grid. Coins run along the
// wire from the house to the pole while the bill is being paid.
function gridLine(p, { pole: [px, pz], from, meter }) {
  const H = 5.8;
  cyl(p, M.concrete, 0.14, H, px, 0, pz, 0.1);
  box(p, M.steel, 1.3, 0.08, 0.08, px, H - 0.4, pz);
  box(p, M.steel, 0.45, 0.6, 0.14, ...meter);
  const top = new THREE.Vector3(px, H - 0.32, pz);
  const a = new THREE.Vector3(...from);
  const out = top.clone().add(top.clone().sub(a).setY(0).normalize().multiplyScalar(6)).setY(H - 0.9);
  const sag = (u, v) => u.clone().lerp(v, 0.5).add(new THREE.Vector3(0, -0.45, 0));
  const curve = new THREE.CatmullRomCurve3([a, sag(a, top), top, sag(top, out), out]);
  const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.03, 5), M.dark);
  p.add(wire);
  const coins = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(COIN_GEO, COIN); m.visible = false; p.add(m); return m; });
  return { curve, coins };
}

// Cable from the panels to the inverter box, drawn on at switch-on, with a lamp
// and three beads of light running down it.
function powerLine(p, pts) {
  const curve = new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v)), false, 'catmullrom', 0);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.05, 5), M.brand);
  tube.visible = false;
  p.add(tube);
  const [ex, ey, ez] = pts[pts.length - 1];
  box(p, M.white, 0.5, 0.7, 0.16, ex, ey - 0.7, ez);
  const lamp = box(p, new THREE.MeshBasicMaterial({ color: 0x23282d }), 0.1, 0.1, 0.04, ex, ey - 0.25, ez + 0.09);
  const beads = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), GLOW); m.visible = false; p.add(m); return m; });
  return { curve, tube, lamp, beads, n: tube.geometry.index.count };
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
  const arr = solarArray(g, { cols: 5, rows: 2, x: -1.0, y: 6.4, z: 2.2, tilt: 0.2, post: 0.3 });
  const crowd = folk(g, 1.1, 4.5, [[-0.4, 0, 1.5, CLOTH.pink], [0.4, 0, 1.65, CLOTH.white], [0, 0.45, 1, CLOTH.yellow]]);
  const grid = gridLine(g, { pole: [-6.6, 6.2], from: [-3.6, 5.9, 2.9], meter: [-3.3, 1.1, 2.84] });
  const wire = powerLine(g, [[1.17, 6.5, 2.2], [1.17, 7.0, 2.9], [1.17, 6.9, 3.02], [1.17, 2.2, 3.02]]);
  return { g, arr, crowd, grid, wire, zoom: 1, lift: 1 };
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
  const crowd = folk(g, 1.2, 5.2, [[-0.35, 0, 1.65, CLOTH.blue], [0.4, 0, 1.55, CLOTH.pink]]);
  const grid = gridLine(g, { pole: [-7.4, 5.2], from: [-5.5, 4.0, 3.3], meter: [-5.0, 1.1, 3.34] });
  const wire = powerLine(g, [[0.35, 4.5, 2.9], [0.35, 4.8, 3.33], [0.35, 4.7, 3.45], [0.35, 1.9, 3.45]]);
  return { g, arr, crowd, grid, wire, zoom: 1.22, lift: 0.72 };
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
  // Water starts to flow once the system is switched on.
  const tick = (p) => {
    const e = ease(clamp((p - 0.5) / 0.4));
    water.visible = stream.visible = e > 0;
    stream.scale.y = Math.max(0.001, e);
    water.scale.set(Math.max(0.001, e), 1, Math.max(0.001, e));
  };
  const crowd = folk(g, -0.9, 4.6, [[-0.35, 0, 1.65, CLOTH.white], [0.4, 0, 1.5, CLOTH.green]]);
  const wire = powerLine(g, [[2.4, 1.95, 1.4], [2.4, 0.08, 1.3], [2.4, 0.08, -1.85], [2.4, 1.7, -1.85]]);
  return { g, arr, crowd, wire, zoom: 1.15, lift: 0.4, tick };
}

const BUILD = { home, business, farm };

// Camera path: [beat, azimuth°, elevation°, distance, look-at height, shift right
// (desktop), shift down (desktop), shift down (phone)]. Whole beats are story
// sections; fractions are stops inside a long section. Shifts are fractions of
// the screen and make room for the text.
const TRACK = [
  [0, 24, 7, 45, 3.4, 0, 0.37, 0.26], // hero (under the photo)
  [1, 38, 13, 31, 3.2, 0.21, 0.02, -0.2], // who is it for
  [2, -32, 11, 29, 3.2, -0.21, 0.02, -0.2], // the bill: pole, wire and meter in view
  [2.6, -42, 12, 28, 3.2, -0.21, 0.02, -0.2], // slow drift while the bill climbs
  [3, 18, 36, 27, 5.6, 0.2, 0, -0.2], // install starts, looking down at the roof
  [3.6, 46, 31, 28, 5.1, 0.2, 0, -0.2], // last panel lands
  [3.84, 52, 28, 26, 4.6, 0.2, 0, -0.2], // switch-on, cable to the inverter
  [4, 16, 9, 21, 2.6, 0.2, 0.04, -0.24], // subsidy story, down at the gate with the family
  [4.58, 27, 10, 21, 2.6, 0.2, 0.04, -0.24],
  [5, 26, 30, 31, 4.6, -0.17, 0.02, -0.27], // calculator: up to the roof so it can answer the slider
  [6, 8, 9, 40, 3.2, 0, 0.26, -0.24], // proof
  [7, 30, 8, 30, 3.2, 0.21, 0.02, -0.2], // quote, at dusk
];
const LAST_BEAT = TRACK[TRACK.length - 1][0];

export function createScene(canvas, reduce = false) {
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

  let site = null, born = 0, W = 1, H = 1, cardText = null, fill = 6, settling = false, lastT = performance.now();

  const paintCards = () => {
    site.leaders?.forEach(drawTag);
    if (cardText) site.cards.forEach((m, i) => drawCard(m, cardText[i], i === 0));
  };

  function setVariant(name) {
    if (site) {
      scene.remove(site.g);
      [...site.cards, ...(site.leaders ?? []).map((l) => l.tag)].forEach((m) => { m.material.map.dispose(); m.material.dispose(); });
      site.g.traverse((o) => o.geometry?.dispose());
    }
    site = BUILD[name]();
    // Price card above the people, the two subsidy cards side by side below it.
    site.cards = [card(site.g), card(site.g), card(site.g)];
    // Named leaders appear only where the amounts are confirmed: the home subsidy.
    site.leaders = name === 'home' ? [
      leader(site.g, ['Prime Minister', 'Narendra Modi'], { hair: GREY_HAIR, beard: GREY_HAIR, vest: VEST }),
      leader(site.g, ['Chief Minister', 'C. Joseph Vijay'], { hair: HAIR }),
    ] : null;
    paintCards();
    scene.add(site.g);
    born = performance.now();
  }

  // text: [price, central, state], each { title, amount, sub }
  function setSubsidy(text) {
    cardText = text;
    paintCards();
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

  const busy = () => performance.now() - born < 500 || settling;
  const setFill = (n) => { fill = n; };

  function update(beat, { q, s, p, flow }) {
    const now = performance.now();
    const dt = reduce ? 1e6 : Math.min(64, now - lastT);
    lastT = now;
    const tod = clamp(beat / LAST_BEAT);
    // Sun crosses the sky once over the whole story.
    const a = lerp(0.14, 0.86, tod) * Math.PI;
    sun.position.set(-Math.cos(a) * 45, Math.sin(a) * 45, 24);
    const dusk = clamp((tod - 0.7) / 0.3);
    sun.color.setRGB(1, lerp(1, 0.7, dusk), lerp(1, 0.46, dusk));
    sun.intensity = lerp(3, 1.9, dusk);
    hemi.intensity = lerp(1.2, 0.7, dusk);
    // Windows glow briefly at switch-on, then for real at dusk.
    M.glass.emissiveIntensity = Math.max(dusk * 1.8, 0.6 * smooth(clamp((p - 0.5) / 0.3)) * (1 - clamp((beat - 3.95) / 0.1)));

    let i = 0;
    while (i < TRACK.length - 2 && TRACK[i + 1][0] <= beat) i++;
    const f = smooth(clamp((beat - TRACK[i][0]) / (TRACK[i + 1][0] - TRACK[i][0])));
    const k = (n) => lerp(TRACK[i][n + 1], TRACK[i + 1][n + 1], f);
    const aspect = W / H;
    const phone = aspect < 0.9;
    const d = k(2) * Math.max(1, 0.72 / aspect) * site.zoom;
    const az = rad(k(0)), el = rad(k(1)), ty = k(3) * site.lift;
    camera.position.set(Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
    camera.lookAt(0, ty, 0);
    camera.setViewOffset(W, H, -(phone ? 0 : k(4)) * W, -(phone ? k(6) : k(5)) * H, W, H);

    // A new site rises and turns into place, like a turntable.
    const grow = reduce ? 1 : ease(clamp((now - born) / 600));
    site.g.scale.setScalar(lerp(0.6, 1, grow));
    site.g.position.y = (grow - 1) * 1.6;
    site.g.rotation.y = (grow - 1) * 1.2;
    settling = setInstall(site.arr, q, fill, dt);
    site.tick?.(p);

    // Money out: coins slide from the house to the pole, fewer as panels land.
    if (site.grid) {
      const { curve, coins } = site.grid;
      coins.forEach((c, k) => {
        const t = (beat * 3 + k / coins.length) % 1;
        c.visible = flow > 0.02 && k < Math.ceil(flow * coins.length);
        if (!c.visible) return;
        c.position.copy(curve.getPoint(t));
        c.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * t)));
        c.quaternion.copy(camera.quaternion);
      });
    }
    // Power in: the cable draws itself down the wall, the lamp lights, beads flow.
    if (site.wire) {
      const w = site.wire;
      w.tube.visible = p > 0 && beat < 4.6;
      w.tube.geometry.setDrawRange(0, Math.floor((w.n * ease(clamp(p / 0.4))) / 3) * 3);
      w.lamp.material.color.set(p > 0.4 ? 0xf5c21b : 0x23282d);
      w.beads.forEach((b, i) => {
        b.visible = p > 0.4 && beat < 4;
        if (b.visible) b.position.copy(w.curve.getPointAt(((beat - 3.62) * 8 + i / 3) % 1));
      });
    }

    // Subsidy story: the price appears over the people, then each cheque flies in
    // and they jump. Everything leaves before the calculator.
    const out = 1 - clamp((beat - 4.62) / 0.12);
    const fly = (m, rest, from, t) => {
      const e = ease(clamp(Math.min(t, out)));
      m.visible = e > 0;
      m.position.set(lerp(from[0], rest[0], e), lerp(from[1], rest[1], e), lerp(from[2], rest[2], e));
      m.scale.setScalar(lerp(0.4, 1, e));
      m.quaternion.copy(camera.quaternion);
    };
    // Cards sit above the people, spread along the camera's right so they never overlap.
    const { x, z } = site.crowd.position;
    const rx = Math.cos(az) * 1.22, rz = -Math.sin(az) * 1.22;
    const r0 = [x, 4.85, z + 0.2], r1 = [x - rx, 3.65, z + 0.4 - rz], r2 = [x + rx, 3.65, z + 0.4 + rz];
    fly(site.cards[0], r0, [r0[0], r0[1] + 1.5, r0[2]], s / 0.12);
    // Each leader walks up beside the family, then the cheque rises from their hands.
    const lead = site.leaders;
    fly(site.cards[1], r1, lead ? [x - 1.4, 2.7, z + 0.3] : [-11, 12, 6], (s - 0.3) / 0.14);
    fly(site.cards[2], r2, lead ? [x + 1.55, 2.7, z + 0.3] : [11, 12, 6], (s - 0.64) / 0.14);
    lead?.forEach((l, i) => {
      const side = i ? 1.55 : -1.4;
      const e = ease(clamp(Math.min((s - (i ? 0.48 : 0.14)) / 0.16, out)));
      l.g.visible = e > 0;
      l.g.position.set(x + side + Math.sign(side) * (1 - e) * 1.5, 0, z + 0.15);
      l.g.scale.setScalar(1.2 * lerp(0.5, 1, e));
      l.tag.quaternion.copy(camera.quaternion);
    });
    const hop = (at) => Math.sin(Math.PI * clamp((s - at) / 0.12));
    site.crowd.position.y = 0.3 * (hop(0.44) + hop(0.78) + Math.sin(Math.PI * clamp((p - 0.55) / 0.3)));
    renderer.render(scene, camera);
  }

  setVariant('home');
  resize();
  return { setVariant, setSubsidy, setFill, update, resize, busy };
}
