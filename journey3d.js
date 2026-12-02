// Live 3D journey for the homepage: a Tamil Nadu home from first message to
// switched on, rendered in the browser with three.js. story.js passes the scroll
// position as t (0..1) to update(t), which poses the camera and every part of the
// build. Shapes and timings follow tools/journey.py (Blender, z up); here y is up,
// so B(x, y, z) converts Blender coordinates. Textures are CC0 from polyhaven.com.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

// When each part of the story happens. Keep in step with BEATS in story.js.
const BEATS = { survey: 0.10, design: 0.20, deal: 0.30, deliver: 0.38, structure: 0.50, panels: 0.62, wiring: 0.76, meter: 0.84, on: 0.90 };

const B = (x, y, z) => new THREE.Vector3(x, z, -y);
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, x) => a + (b - a) * x;
// Overshoots a little and settles, so parts pop into place.
const pop = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2);
const TINY = 0.0001;

export function createWorld(canvas, base) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.5;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfd9e3, 90, 320);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.3, 3000);

  // ---- Textures -------------------------------------------------------------
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (name, normal) => {
    const t = loader.load(`${base}assets/tex/${name}${normal ? '_n' : ''}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, maxAniso);
    if (!normal) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const T = {};
  for (const n of ['red_sand', 'leafy_grass', 'asphalt_02']) T[n] = [tex(n), tex(n, true)];
  T.concrete_floor_01 = [null, tex('concrete_floor_01', true)];
  T.painted_plaster_wall = [null, tex('painted_plaster_wall', true)];
  // A texture repeated once every `size` metres on a big plane.
  const tiled = (name, reps) => {
    const [map, normalMap] = T[name].map((t) => { const c = t.clone(); c.repeat.set(reps, reps); c.needsUpdate = true; return c; });
    return { map, normalMap };
  };

  // Solar cells drawn once on a canvas: 6 × 12 dark blue cells with silver busbars.
  const cells = (() => {
    const c = document.createElement('canvas');
    c.width = 192; c.height = 384;
    const g = c.getContext('2d');
    g.fillStyle = '#c9d2dc'; g.fillRect(0, 0, 192, 384);
    for (let x = 0; x < 6; x++) for (let y = 0; y < 12; y++) {
      const grad = g.createLinearGradient(0, y * 32, 0, y * 32 + 32);
      grad.addColorStop(0, '#16325e'); grad.addColorStop(1, '#0d2147');
      g.fillStyle = grad;
      g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
      g.fillStyle = 'rgba(180,200,225,0.35)';
      g.fillRect(x * 32 + 1, y * 32 + 10, 30, 1);
      g.fillRect(x * 32 + 1, y * 32 + 21, 30, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, maxAniso);
    return t;
  })();

  // ---- Materials ------------------------------------------------------------
  const std = (o) => new THREE.MeshStandardMaterial(o);
  // Painted walls keep their own colour; the plaster scan adds only surface relief.
  const plaster = (color) => std({ color, normalMap: T.painted_plaster_wall[1], normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.9 });
  const M = {
    wall: plaster(0xf3f1ea),
    trim: plaster(0xdcd8cd),
    blue: plaster(0x1c5c9c),
    glass: std({ color: 0x0d1822, roughness: 0.08, metalness: 0.5, emissive: 0xffc77a, emissiveIntensity: 0 }),
    door: std({ color: 0x7a4322, roughness: 0.6 }),
    terrace: std({ color: 0xd6d3cc, normalMap: T.concrete_floor_01[1], normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.95 }),
    steel: std({ color: 0xc3c8ce, roughness: 0.3, metalness: 1 }),
    panel: new THREE.MeshPhysicalMaterial({ map: cells, roughness: 0.22, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 }),
    frame: std({ color: 0xd5dade, roughness: 0.25, metalness: 1 }),
    tank: std({ color: 0x151515, roughness: 0.45 }),
    trunk: std({ color: 0x7d6a54, roughness: 0.95 }),
    leaf: std({ color: 0x3e6e22, roughness: 0.7, side: THREE.DoubleSide }),
    leaf2: std({ color: 0x55852c, roughness: 0.7, side: THREE.DoubleSide }),
    shrub: std({ color: 0x3f6b24, roughness: 0.9, flatShading: true }),
    orange: std({ color: 0xf26a1b, roughness: 0.5 }),
    tape: std({ color: 0xf5c21b, roughness: 0.4, emissive: 0x3a2a00 }),
    carton: std({ color: 0xb88a58, roughness: 0.85 }),
    white: std({ color: 0xf6f6f3, roughness: 0.4 }),
    tyre: std({ color: 0x141414, roughness: 0.8 }),
    cable: std({ color: 0x222222, roughness: 0.6 }),
    meterBox: std({ color: 0xe9e9e4, roughness: 0.5 }),
    navy: std({ color: 0x0a111e, roughness: 0.4 }),
    led: new THREE.MeshBasicMaterial({ color: 0x1e3a28, toneMapped: false }),
    ghost: new THREE.MeshBasicMaterial({ color: 0x4aa3ff, transparent: true, opacity: 0, depthWrite: false }),
    ghostLine: new THREE.LineBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0 }),
    pole: std({ color: 0x9a948a, roughness: 0.9 }),
  };

  // ---- Helpers --------------------------------------------------------------
  // A box in Blender terms: size [x, y, z] and centre [x, y, z]. Its UVs are
  // scaled to metres so textures keep their real size on every face.
  const UV_M = 2.5;
  function boxGeo(sx, sy, sz) {
    const g = new THREE.BoxGeometry(sx, sz, sy);
    const uv = g.attributes.uv;
    // Face order in BoxGeometry: +x, -x, +y, -y, +z, -z (three axes), 4 vertices each.
    const dims = [[sy, sz], [sy, sz], [sx, sy], [sx, sy], [sx, sz], [sx, sz]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0] / UV_M, uv.getY(i) * dims[f][1] / UV_M);
    }
    return g;
  }
  function box(size, loc, mat, parent = scene, shadow = true) {
    const m = new THREE.Mesh(boxGeo(...size), mat);
    m.position.copy(B(...loc));
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function cyl(r, h, loc, mat, seg = 24, parent = scene) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
    m.position.copy(B(...loc));
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const scaleTo = (o, x, y = x, z = x) => o.scale.set(Math.max(TINY, x), Math.max(TINY, y), Math.max(TINY, z));

  // ---- Ground, road and compound -----------------------------------------------
  const plane = (w, d, y, mat) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  plane(600, 600, 0, std({ color: 0xffe6d2, roughness: 1, ...tiled('red_sand', 150) }));
  const road = plane(600, 7, 0.02, std({ color: 0x9a9a9a, roughness: 0.95, ...tiled('asphalt_02', 1) }));
  road.position.z = 15;
  road.material.map.repeat.set(120, 1.4); road.material.normalMap.repeat.set(120, 1.4);
  const lawn = plane(16.6, 19.4, 0.03, std({ color: 0xe8f5d8, roughness: 1, ...tiled('leafy_grass', 6) }));
  lawn.position.set(-0.5, 0.03, 1.5);
  box([3.2, 6, 0.06], [3.2, -8.5, 0.03], M.trim, scene, false);
  for (const [size, loc] of [
    [[11.5, 0.22, 1.5], [-3.25, -11.5, 0.75]], [[2.3, 0.22, 1.5], [6.85, -11.5, 0.75]],
    [[0.22, 20, 1.5], [-9, -1.5, 0.75]], [[0.22, 20, 1.5], [8, -1.5, 0.75]], [[17, 0.22, 1.5], [-0.5, 8.5, 0.75]],
  ]) {
    box(size, loc, M.wall);
    box([size[0] + 0.08, size[1] + 0.08, 0.08], [loc[0], loc[1], 1.54], M.blue);
  }
  box([3.2, 0.08, 1.4], [4.1, -11.5, 0.8], M.blue);

  // ---- The house: two floors, a flat terrace with a parapet ------------------------------
  const W = 10, D = 8, FL = 3.3, TOP = 2 * FL + 0.11;
  for (let i = 0; i < 2; i++) {
    const z0 = i * FL;
    box([W, D, FL], [0, 0, z0 + FL / 2], M.wall);
    box([W + 0.5, D + 0.5, 0.22], [0, 0, z0 + FL], M.trim);
    box([W + 0.52, D + 0.52, 0.09], [0, 0, z0 + FL - 0.16], M.blue);
    for (const x of [-3.2, 0.2, 3.2]) {
      if (i === 0 && x === 0.2) {
        box([1.2, 0.1, 2.2], [x, -D / 2 - 0.03, 1.1], M.door);
        box([3.4, 1.6, 0.15], [x, -D / 2 - 0.8, 2.7], M.trim);
        continue;
      }
      box([1.6, 0.1, 1.3], [x, -D / 2 - 0.03, z0 + 1.6], M.glass);
      box([1.75, 0.12, 0.1], [x, -D / 2 - 0.05, z0 + 0.92], M.blue);
      box([2.0, 0.6, 0.08], [x, -D / 2 - 0.3, z0 + 2.45], M.trim);
    }
    for (const y of [-1.8, 1.8]) {
      box([0.1, 1.4, 1.2], [W / 2 + 0.03, y, z0 + 1.6], M.glass);
      box([0.1, 1.4, 1.2], [-W / 2 - 0.03, y, z0 + 1.6], M.glass);
    }
    box([1.6, 0.1, 1.2], [-1, D / 2 + 0.03, z0 + 1.6], M.glass);
  }
  box([4.0, 1.4, 0.18], [-2.2, -D / 2 - 0.7, FL + 0.05], M.trim);
  box([4.0, 0.06, 0.9], [-2.2, -D / 2 - 1.38, FL + 0.55], M.blue);
  box([W - 0.02, D - 0.02, 0.02], [0, 0, TOP + 0.005], M.terrace, scene, false);
  for (const [size, loc] of [
    [[W + 0.5, 0.2, 1.0], [0, -D / 2 - 0.15, TOP + 0.5]], [[W + 0.5, 0.2, 1.0], [0, D / 2 + 0.15, TOP + 0.5]],
    [[0.2, D + 0.5, 1.0], [-W / 2 - 0.15, 0, TOP + 0.5]], [[0.2, D + 0.5, 1.0], [W / 2 + 0.15, 0, TOP + 0.5]],
  ]) {
    box(size, loc, M.wall);
    box([size[0] + 0.06, size[1] + 0.06, 0.08], [loc[0], loc[1], TOP + 1.04], M.blue);
  }
  box([3.2, 3.2, 2.7], [-3.2, 2.2, TOP + 1.35], M.wall);
  box([3.6, 3.6, 0.15], [-3.2, 2.2, TOP + 2.75], M.trim);
  box([1.0, 0.08, 2.0], [-2.6, 0.58, TOP + 1.0], M.blue);
  cyl(0.75, 1.3, [-3.4, 2.4, TOP + 3.5], M.tank, 32);
  for (let k = 0; k < 4; k++) cyl(0.77, 0.04, [-3.4, 2.4, TOP + 3.0 + k * 0.32], M.tank, 32);

  // ---- Palms, shrubs and the neighbourhood --------------------------------------------------
  const fronds = [];
  function palm(base0, height, lean, seed) {
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      pts.push(B(base0[0] + lean[0] * t * t, base0[1] + lean[1] * t * t, height * t));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.17, 8), M.trunk);
    trunk.castShadow = true;
    scene.add(trunk);
    const top = pts[pts.length - 1];
    const pos = [];
    const n = 14;
    for (let f = 0; f < n; f++) {
      const ang = (f * 2 * Math.PI) / n + 0.3 * Math.sin(f * 7 + seed);
      const length = 3.4 + 0.5 * Math.sin(f * 3.1 + seed);
      const droop = 0.45 + 0.35 * (((f * 37 + seed * 11) % 10) / 10);
      const d = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang));
      const side = new THREE.Vector3(d.z, 0, -d.x);
      const spine = [];
      for (let s = 0; s <= 12; s++) {
        const u = s / 12;
        spine.push(d.clone().multiplyScalar(length * u).add(new THREE.Vector3(0, 0.9 * u - droop * 2.4 * u * u, 0)));
      }
      for (let s = 1; s < 12; s++) {
        const u = s / 12, p = spine[s], q = spine[s + 1];
        const lw = 0.9 * Math.sin(Math.PI * Math.min(1, u * 1.15)) + 0.05;
        for (const sg of [1, -1]) {
          const tip = p.clone().addScaledVector(side, sg * lw).addScaledVector(q.clone().sub(p), 0.9).add(new THREE.Vector3(0, -0.35 * lw, 0));
          pos.push(...p.toArray(), ...q.toArray(), ...tip.toArray());
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const crown = new THREE.Mesh(g, seed % 2 ? M.leaf : M.leaf2);
    crown.position.copy(top);
    crown.castShadow = true;
    scene.add(crown);
    fronds.push([crown, seed]);
  }
  palm([-8.3, -10.6, 0], 9.5, [-0.9, -0.2], 1);
  palm([6.6, 5.5, 0], 11, [-0.5, 0.4], 2);
  palm([-7.8, 6.5, 0], 10, [0.4, 0.3], 3);
  palm([-19, -19, 0], 9, [-0.3, 0.2], 4);
  palm([16, -19.5, 0], 10.5, [0.5, 0.2], 5);
  palm([-26, 14, 0], 10, [0.3, -0.2], 6);
  palm([24, 16, 0], 11.5, [-0.4, 0.1], 7);
  palm([34, -22, 0], 9.5, [0.2, 0.3], 8);
  for (const [x, y, s] of [[-6.5, -10, 1], [7, -10.2, 0.9], [-8, 0.5, 1.1], [7.2, 1.5, 1], [-3, -10.6, 0.7], [1, 7.5, 0.9]]) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), M.shrub);
    b.position.copy(B(x, y, 0.6 * s));
    b.scale.set(1.3 * s, 0.85 * s, 0.9 * s);
    b.castShadow = b.receiveShadow = true;
    scene.add(b);
  }
  const pastel = [0xd7e8c6, 0xf3e1a8, 0xf4cdc6, 0xd5e3ee, 0xece4cf, 0xf2d9b4, 0xcde5ea, 0xe8efd8, 0xf5e4cb, 0xe6d3ef];
  [
    [-20, 2, 9, 9, 6.6], [19, 1, 9, 8, 3.4], [-21, 22, 10, 9, 6.6], [21, 21, 10, 10, 6.6], [-30, -27, 10, 8, 3.4],
    [30, -28, 9, 8, 6.6], [-22, 9, 8, 8, 3.4], [22, 10, 8, 8, 3.4], [0, 24, 11, 9, 3.4], [-40, 4, 10, 9, 6.6], [40, 6, 10, 9, 3.4], [-36, 26, 9, 9, 3.4], [38, 28, 10, 8, 6.6],
  ].forEach(([x, y, w, d, h], i) => {
    box([w, d, h], [x, y, h / 2], plaster(pastel[i % pastel.length]));
    box([w + 0.4, d + 0.4, 0.2], [x, y, h], M.trim);
    // Windows on the side facing the street, and a water tank on top.
    const face = y > 0 ? -d / 2 - 0.03 : d / 2 + 0.03;
    for (let f = 0; f < h / 3.3 - 0.1; f++) for (const dx of [-w / 4, w / 4]) box([1.3, 0.08, 1.1], [x + dx, y + face, f * 3.3 + 1.6], M.glass, scene, false);
    if (i % 2 === 0) cyl(0.55, 1.0, [x + w / 4, y, h + 0.6], M.tank, 20);
  });
  // Power poles along the house side of the road, kept clear of the house, with sagging wires.
  const POLES = [-52, -32, -13, 13, 32, 52], PY = -12.8;
  for (const x of POLES) {
    cyl(0.12, 8, [x, PY, 4], M.pole, 10);
    box([0.12, 1.4, 0.12], [x, PY, 7.6], M.pole);
  }
  const wire = new THREE.LineBasicMaterial({ color: 0x2a2a2a });
  for (const dy of [-0.6, 0.6]) {
    const pts = [];
    POLES.forEach((x, i) => {
      pts.push(B(x, PY + dy, 7.7));
      if (i < POLES.length - 1) pts.push(B((x + POLES[i + 1]) / 2, PY + dy, 7.0));
    });
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3(pts).getPoints(160)), wire));
  }

  // ---- The story's moving parts -------------------------------------------------------------
  const PX0 = -3.6, PX1 = 3.6, PY0 = -3.4, PY1 = -1.0;
  const cones = [[PX0, PY0], [PX1, PY0], [PX0, PY1], [PX1, PY1]].map(([x, y]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 20), M.orange);
    c.position.copy(B(x, y, TOP + 0.36));
    c.castShadow = true;
    scene.add(c);
    return c;
  });
  const tapeX = box([PX1 - PX0, 0.12, 0.03], [(PX0 + PX1) / 2, PY0, TOP + 0.03], M.tape, scene, false);
  const tapeY = box([0.12, PY1 - PY0, 0.03], [PX1, (PY0 + PY1) / 2, TOP + 0.03], M.tape, scene, false);

  const N = 6, PW = 1.134, PL = 2.278, TILT = (12 * Math.PI) / 180, H0 = 2.1;
  const cx = Array.from({ length: N }, (_, i) => (-N / 2 + 0.5 + i) * (PW + 0.02));
  const ymid = (PY0 + PY1) / 2;
  const zmid = TOP + H0 + (Math.sin(TILT) * PL) / 2;
  const ghosts = cx.map((x) => {
    const g = box([PW, PL, 0.04], [x, ymid, zmid], M.ghost, scene, false);
    g.rotation.x = TILT;
    g.renderOrder = 2;
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(g.geometry), M.ghostLine);
    g.add(edge);
    return g;
  });

  const s0 = BEATS.structure;
  const legs = [], rafters = [], purlins = [];
  const xs = [cx[0] - PW / 2 + 0.15, -1.15, 1.15, cx[N - 1] + PW / 2 - 0.15];
  const yf = ymid - (Math.cos(TILT) * PL) / 2 + 0.2, yb = ymid + (Math.cos(TILT) * PL) / 2 - 0.2;
  xs.forEach((x, j) => {
    for (const [y, h] of [[yf, H0 + 0.05], [yb, H0 + Math.sin(TILT) * (PL - 0.4) + 0.05]]) {
      const leg = box([0.08, 0.08, h], [x, y, TOP], M.steel);
      leg.geometry.translate(0, h / 2, 0); // grows up from the floor
      legs.push([leg, j]);
      box([0.25, 0.25, 0.05], [x, y, TOP + 0.025], M.steel, scene, false);
    }
    const r = box([0.07, PL - 0.2, 0.07], [x, ymid, zmid - 0.08], M.steel);
    r.rotation.x = TILT;
    rafters.push([r, j]);
  });
  [-0.6, 0.6].forEach((off, k) => {
    const p = box([cx[N - 1] - cx[0] + PW, 0.06, 0.06], [0, ymid + Math.cos(TILT) * off, zmid + Math.sin(TILT) * off - 0.03], M.steel);
    purlins.push([p, k]);
  });

  const d0 = BEATS.deliver;
  const truck = new THREE.Group();
  scene.add(truck);
  box([1.6, 1.6, 1.5], [1.4, 0, 1.15], M.white, truck);
  box([0.05, 1.3, 0.6], [2.21, 0, 1.45], M.glass, truck);
  box([2.6, 1.7, 0.12], [-0.8, 0, 0.62], M.blue, truck);
  box([2.6, 1.7, 0.5], [-0.8, 0, 0.92], M.blue, truck);
  box([2.3, 1.2, 0.5], [-0.8, 0, 1.3], M.carton, truck);
  for (const x of [1.4, -1.4]) for (const y of [0.8, -0.8]) {
    const w = cyl(0.33, 0.25, [x, y, 0.33], M.tyre, 20, truck);
    w.rotation.x = Math.PI / 2;
  }
  truck.rotation.y = Math.PI;
  const cartons = Array.from({ length: N }, (_, i) => box([1.2, 2.35, 0.07], [2.0, 1.4, TOP + 0.08 + i * 0.075], M.carton));
  const bundle = box([0.5, 3.0, 0.3], [3.6, 2.0, TOP + 0.15], M.steel);

  const p0 = BEATS.panels;
  const panels = cx.map((x) => {
    const g = new THREE.Group();
    // Cells only on the top face; the rest of the box is the aluminium frame.
    const face = new THREE.Mesh(new THREE.BoxGeometry(PW, 0.035, PL), [M.frame, M.frame, M.panel, M.frame, M.frame, M.frame]);
    face.castShadow = face.receiveShadow = true;
    g.add(face);
    box([PW + 0.03, PL + 0.03, 0.03], [0, 0, -0.025], M.frame, g);
    g.rotation.x = TILT;
    g.position.copy(B(x, ymid, zmid));
    g.userData.home = g.position.clone();
    scene.add(g);
    return g;
  });

  const w0 = BEATS.wiring, m0 = BEATS.meter;
  const inverter = box([0.12, 0.6, 0.8], [W / 2 + 0.07, -2.4, 1.7], M.white);
  const invLed = box([0.02, 0.08, 0.08], [W / 2 + 0.14, -2.4, 1.95], M.led, scene, false);
  const runs = [
    [[cx[N - 1] + 0.4, ymid, TOP + H0], [W / 2 + 0.06, ymid, TOP + H0]],
    [[W / 2 + 0.06, ymid, TOP + H0], [W / 2 + 0.06, -2.4, TOP + 1.0]],
    [[W / 2 + 0.06, -2.4, TOP + 1.0], [W / 2 + 0.06, -2.4, 2.1]],
  ].map(([a, b]) => {
    const A = B(...a), Bv = B(...b);
    const len = A.distanceTo(Bv);
    const g = new THREE.CylinderGeometry(0.035, 0.035, len, 8);
    g.translate(0, len / 2, 0);
    const m = new THREE.Mesh(g, M.cable);
    m.position.copy(A);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize());
    m.castShadow = true;
    scene.add(m);
    return m;
  });
  box([0.7, 0.1, 0.9], [1.6, -D / 2 - 0.06, 1.6], M.meterBox);
  const meter = box([0.32, 0.1, 0.42], [1.6, -D / 2 - 0.13, 1.6], M.navy);
  const meterLed = box([0.06, 0.02, 0.06], [1.6, -D / 2 - 0.19, 1.72], M.led, scene, false);

  // ---- Light and sky ----------------------------------------------------------------------------
  // A designed sky: clear blue by day, warming to orange and violet at sunset,
  // with a soft glow around the sun.
  const skyU = {
    top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() },
    glow: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, glowSize: { value: 8 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 glow; uniform vec3 sunDir; uniform float glowSize; varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = mix(horizon, top, pow(clamp(d.y, 0.0, 1.0), 0.55));
        c += glow * pow(max(dot(d, normalize(sunDir)), 0.0), glowSize);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1;
  scene.add(sky);
  const SKY = {
    day: [new THREE.Color(0x2f7fd6), new THREE.Color(0xbfdcf5), new THREE.Color(0xfff3d6)],
    dusk: [new THREE.Color(0x27305f), new THREE.Color(0xf29a5c), new THREE.Color(0xffb36b)],
  };
  const hemi = new THREE.HemisphereLight(0xd6e8ff, 0x9a6a48, 1.1);
  const sun = new THREE.DirectionalLight(0xffffff, 3.2);
  sun.castShadow = true;
  const small = Math.min(innerWidth, innerHeight) < 700;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 120 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.target.position.set(0, 3, 0);
  const porch = new THREE.PointLight(0xffc27a, 0, 14, 2);
  porch.position.copy(B(0.2, -D / 2 - 1.0, 2.5));
  scene.add(hemi, sun, sun.target, porch);

  // Reflections come from the sky itself, prepared for day, golden hour and dusk.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(1500);
  envScene.add(envSky);
  envSky.material.uniforms.turbidity.value = 2.5;
  envSky.material.uniforms.rayleigh.value = 2.6;
  const envs = {};
  const sunAt = (elev) => {
    const phi = THREE.MathUtils.degToRad(90 - elev), theta = THREE.MathUtils.degToRad(-35);
    return new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
  };
  const envFor = (key, elev) => {
    if (!envs[key]) {
      envSky.material.uniforms.sunPosition.value.copy(sunAt(elev));
      envs[key] = pmrem.fromScene(envScene).texture;
    }
    return envs[key];
  };

  // ---- Camera path: (t, camera, target) in Blender coordinates, as journey.py ----------------------
  const SHOTS = [
    [0.00, [-15, -30, 3.2], [0, 0, 4.5]], [0.07, [-12, -26, 3.6], [0, 0, 4.8]],
    [0.13, [-10, -15, 15], [0, -1.5, TOP]], [0.20, [-7, -12.5, 15.5], [0, -2, TOP + 1]],
    [0.28, [-4, -12, 16], [0.5, -2, TOP + 1.5]], [0.33, [9, -27, 3.5], [2, -8, 2.5]],
    [0.38, [12, -26, 4], [2, -9, 2.2]], [0.45, [12, -25, 4.5], [3, -10, 2.2]],
    [0.50, [11, -13, 15], [0.5, -0.5, TOP + 0.5]], [0.60, [8, -14, 14.5], [0, -1.5, TOP + 1.5]],
    [0.66, [3, -15, 14], [0, -2, TOP + 2]], [0.75, [-4, -15, 13.5], [0, -2, TOP + 2]],
    [0.79, [14, -10, 4.5], [5, -2.4, 3.0]], [0.84, [12, -12, 3.2], [4, -3.5, 2.0]],
    [0.89, [7, -13, 2.4], [2, -4, 1.7]], [0.93, [-10, -25, 5], [0, 0, 5.2]], [1.00, [-15, -31, 4], [0, 0, 5.0]],
  ];
  const camCurve = new THREE.CatmullRomCurve3(SHOTS.map((s) => B(...s[1])), false, 'centripetal');
  const aimCurve = new THREE.CatmullRomCurve3(SHOTS.map((s) => B(...s[2])), false, 'centripetal');
  const along = (t) => {
    let i = 0;
    while (i < SHOTS.length - 2 && t > SHOTS[i + 1][0]) i++;
    const local = smooth(clamp((t - SHOTS[i][0]) / (SHOTS[i + 1][0] - SHOTS[i][0])));
    return (i + local) / (SHOTS.length - 1);
  };
  const aim = new THREE.Vector3();

  // ---- Pose everything for story time t ----------------------------------------------------------------
  let t = 0, dirty = true;
  function pose() {
    // Survey: cones pop up, tape runs out; both go when the frame starts.
    const gone = 1 - ramp(t, s0 - 0.02, s0);
    cones.forEach((c, i) => scaleTo(c, pop(ramp(t, BEATS.survey + 0.01 + i * 0.012, BEATS.survey + 0.03 + i * 0.012)) * gone));
    scaleTo(tapeX, smooth(ramp(t, BEATS.survey + 0.06, BEATS.survey + 0.09)) * gone, gone, gone);
    scaleTo(tapeY, gone, gone, smooth(ramp(t, BEATS.survey + 0.075, BEATS.survey + 0.105)) * gone);
    // Design: glowing outline of the panels, gone as the real ones land.
    const glow = ramp(t, BEATS.design, BEATS.design + 0.04) * (1 - ramp(t, p0, p0 + 0.1));
    M.ghost.opacity = 0.32 * glow;
    M.ghostLine.opacity = 0.95 * glow;
    ghosts.forEach((g) => { g.visible = glow > 0.001; });
    // Delivery: the truck drives in, waits at the gate and leaves.
    const tx = t < d0 + 0.05 ? lerp(40, 4.2, smooth(ramp(t, d0, d0 + 0.05))) : lerp(4.2, -40, smooth(ramp(t, d0 + 0.09, d0 + 0.12)) ** 1.6);
    truck.position.copy(B(tx, -13.6, 0));
    truck.visible = tx > -39 && tx < 39;
    cartons.forEach((c, i) => {
      const inn = pop(ramp(t, d0 + 0.07 + i * 0.006, d0 + 0.08 + i * 0.006));
      const out = t >= p0 + 0.015 + (N - 1 - i) * 0.018 - 0.016 ? 0 : 1;
      scaleTo(c, inn * out);
    });
    scaleTo(bundle, pop(ramp(t, d0 + 0.1, d0 + 0.11)) * (1 - ramp(t, s0 + 0.08, s0 + 0.1)));
    // Frame: legs rise, rafters and purlins slide in.
    legs.forEach(([leg, j]) => scaleTo(leg, 1, pop(ramp(t, s0 + 0.01 + j * 0.012, s0 + 0.04 + j * 0.012)), 1));
    rafters.forEach(([r, j]) => scaleTo(r, 1, 1, smooth(ramp(t, s0 + 0.06 + j * 0.008, s0 + 0.08 + j * 0.008))));
    purlins.forEach(([p, k]) => scaleTo(p, smooth(ramp(t, s0 + 0.09 + k * 0.01, s0 + 0.11 + k * 0.01)), 1, 1));
    // Panels drop on one by one with a small settle.
    panels.forEach((g, i) => {
      const land = p0 + 0.015 + i * 0.018;
      const k = ramp(t, land - 0.015, land);
      g.visible = t >= land - 0.015;
      g.position.copy(g.userData.home);
      g.position.y += 0.9 * (1 - pop(k));
    });
    // Wiring and inverter, then the meter.
    runs.forEach((r, i) => scaleTo(r, 1, smooth(ramp(t, w0 + i * 0.012, w0 + 0.012 + i * 0.012)), 1));
    scaleTo(inverter, pop(ramp(t, w0 + 0.02, w0 + 0.035)));
    scaleTo(invLed, pop(ramp(t, w0 + 0.02, w0 + 0.035)));
    invLed.material = t > w0 + 0.05 ? LED_ON : M.led;
    scaleTo(meter, pop(ramp(t, m0 + 0.01, m0 + 0.025)));
    scaleTo(meterLed, pop(ramp(t, m0 + 0.02, m0 + 0.03)));
    meterLed.material = t > m0 + 0.03 ? LED_ON : M.led;
    // Day into dusk: the sun sets, the lights come on.
    const dusk = smooth(ramp(t, BEATS.on, 0.985));
    const elev = lerp(22, 1.5, dusk);
    const dir = sunAt(elev);
    skyU.top.value.lerpColors(SKY.day[0], SKY.dusk[0], dusk);
    skyU.horizon.value.lerpColors(SKY.day[1], SKY.dusk[1], dusk);
    skyU.glow.value.lerpColors(SKY.day[2], SKY.dusk[2], dusk).multiplyScalar(lerp(0.35, 1.1, dusk));
    skyU.glowSize.value = lerp(12, 5, dusk);
    skyU.sunDir.value.copy(dir);
    sun.position.copy(dir).multiplyScalar(60).add(sun.target.position);
    sun.color.setHSL(lerp(0.1, 0.06, dusk), lerp(0.25, 0.9, dusk), lerp(0.95, 0.6, dusk));
    sun.intensity = lerp(6.5, 0.7, dusk);
    hemi.intensity = lerp(2.4, 0.6, dusk);
    scene.environment = dusk < 0.35 ? envFor('day', 22) : dusk < 0.75 ? envFor('gold', 10) : envFor('dusk', 2);
    scene.environmentIntensity = lerp(1.6, 0.8, dusk);
    renderer.toneMappingExposure = lerp(0.5, 0.42, dusk);
    scene.fog.color.setHSL(lerp(0.58, 0.07, dusk), lerp(0.25, 0.4, dusk), lerp(0.85, 0.45, dusk));
    const lights = smooth(ramp(t, 0.93, 0.98));
    M.glass.emissiveIntensity = 4.5 * lights;
    porch.intensity = 80 * lights;
    // Camera.
    const u = along(t);
    camCurve.getPoint(u, camera.position);
    aimCurve.getPoint(u, aim);
    camera.lookAt(aim);
  }
  const LED_ON = new THREE.MeshBasicMaterial({ color: 0x35ff7a, toneMapped: false });

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 760 ? 1.5 : 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the same width of view as the Blender film; a little wider on phones.
    const hfov = THREE.MathUtils.degToRad(w < h ? 70 : 59);
    camera.fov = Math.min(95, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hfov / 2) / camera.aspect)));
    camera.updateProjectionMatrix();
    dirty = true;
  }

  // Draws only while the journey is on screen: on scroll, and for the palms' sway.
  let active = false, raf = 0;
  const clock = new THREE.Clock();
  function loop() {
    raf = active ? requestAnimationFrame(loop) : 0;
    const time = clock.getElapsedTime();
    if (!reduce) fronds.forEach(([c, seed]) => { c.rotation.z = 0.025 * Math.sin(time * 0.9 + seed); c.rotation.x = 0.02 * Math.sin(time * 0.7 + seed * 2); });
    if (dirty) { pose(); dirty = false; }
    renderer.render(scene, camera);
  }

  resize();
  pose();
  return {
    update(next) { if (next !== t) { t = next; dirty = true; } },
    resize,
    setActive(on) {
      if (on === active) return;
      active = on;
      if (on && !raf) raf = requestAnimationFrame(loop);
    },
  };
}
