/* Bishkek Arena: 3D-модель на сайте.
   Модель собрана в Blender по фото и видео (claude/bishkek-arena-3d-model.md в проекте ORUN-TAP).
   Координаты те же, что у схемы на сайте: x на восток, z на юг, y вверх, ноль — уровень поля, метры.
   Один WebGL-контекст на страницу: холст переносится между блоками сайта. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const FIELD = 10;                 // поле в модели на 10 м ниже террасы
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
const LOW = COARSE || (navigator.deviceMemory && navigator.deviceMemory < 4);
const RMO = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let R = null, scene, cam, ctrl, root = null, host = null, ro = null, io = null, visible = true;
let loadP = null, M = {}, N = {}, lights = {}, sky, stars, people = { s: null, f: null }, stageN = null;
let cfg = { mode: 'outside', time: 'day', show: 'east' }, dirty = true, running = false, auto = true;
let look = { yaw: 0, pit: 0, yaw0: 0, pit0: 0 }, drag = null, onLook = null;
let comp = null, bloom = null, pmrem = null, envRT = null, envScene = null, PR = 1, perf = { n: 0, t: 0, last: 0 }, idleT = 0;

function supported() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
  catch (e) { return false; }
}

/* ---------------- сцена ---------------- */
function makeSky() {
  const g = new THREE.SphereGeometry(3000, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, bot: { value: new THREE.Color() } },
    /* цвета неба заданы в линейном пространстве; переводим в экранное так же, как остальную сцену,
       и при прямом выводе на экран, и через свечение (иначе небо темнеет, когда свечение выключено) */
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,hor,bot;varying vec3 vP;void main(){float h=vP.y;vec3 c=h>0.?mix(hor,top,pow(clamp(h,0.,1.),.55)):mix(hor,bot,clamp(-h*6.,0.,1.));gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
  });
  const s = new THREE.Mesh(g, m); s.renderOrder = -10; s.frustumCulled = false; return s;
}
function makeStars() {
  const n = 900, p = new Float32Array(n * 3); let s = 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, h = 0.08 + rnd() * 0.92, r = Math.sqrt(1 - h * h) * 2500;
    p[i * 3] = Math.cos(a) * r; p[i * 3 + 1] = h * 2500; p[i * 3 + 2] = Math.sin(a) * r;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .75 }));
  pts.frustumCulled = false; return pts;
}

function init() {
  R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  PR = Math.min(window.devicePixelRatio || 1, 2); R.setPixelRatio(PR);
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;   // тень считается один раз при смене света
  R.domElement.className = 'a3d-cv';
  R.domElement.setAttribute('tabindex', '0');
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(40, 1.6, 0.3, 6000);
  sky = makeSky(); scene.add(sky);
  stars = makeStars(); scene.add(stars);
  scene.fog = new THREE.FogExp2(0xdfe9f2, 0.0009);

  lights.hemi = new THREE.HemisphereLight(0xcfe2ff, 0x8a7f6c, 1.1); scene.add(lights.hemi);
  const sun = lights.sun = new THREE.DirectionalLight(0xfff1dc, 3.2);
  sun.position.set(-170, 230, 190); sun.target.position.set(0, 0, 0); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  Object.assign(sun.shadow.camera, { left: -175, right: 175, top: 175, bottom: -175, near: 50, far: 700 });
  /* ночью: прожекторы на кольце проёма светят вниз на поле и трибуны */
  const fl = lights.flood = new THREE.SpotLight(0xfff4e0, 0, 0, Math.atan(118 / 62), 0.55, 0);
  fl.position.set(0, 62, 0); fl.target.position.set(0, -10, 0); scene.add(fl, fl.target);
  /* ночью снаружи: слабый тёплый свет от камеры, чтобы фасад читался */
  lights.head = new THREE.DirectionalLight(0xffd9a8, 0); scene.add(lights.head, lights.head.target);
  /* свет сцены */
  lights.stage = new THREE.SpotLight(0xb9c6ff, 0, 0, 0.75, 0.6, 0); scene.add(lights.stage, lights.stage.target);
  lights.stage2 = new THREE.SpotLight(0xff8a6a, 0, 0, 0.9, 1, 0); scene.add(lights.stage2, lights.stage2.target);

  ctrl = new OrbitControls(cam, R.domElement);
  ctrl.enableDamping = true; ctrl.dampingFactor = 0.08; ctrl.enablePan = false; ctrl.rotateSpeed = 0.6; ctrl.zoomSpeed = 0.8;
  ctrl.autoRotateSpeed = 0.55;
  ctrl.addEventListener('start', () => { clearTimeout(idleT); auto = false; ctrl.autoRotate = false; moved = true; });
  ctrl.addEventListener('end', () => { if (cfg.embed && !RMO) idleT = setTimeout(() => { ctrl.autoRotate = true; }, 3500); });
  ctrl.addEventListener('change', () => { dirty = true; });

  bindLook(R.domElement);
  /* отражения и рассеянный свет от неба: окружение пересчитывается при смене времени суток */
  pmrem = new THREE.PMREMGenerator(R);
  envScene = new THREE.Scene(); envScene.add(makeSky());
  /* мягкое свечение экранов, подсветки и прожекторов; на телефонах выключено */
  if (!LOW) {
    const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
    comp = new EffectComposer(R, rt);
    comp.addPass(new RenderPass(scene, cam));
    bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.55, 0.35, 0.9);
    comp.addPass(bloom); comp.addPass(new OutputPass());
  }
  io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) loop(); }) : null;
  ro = 'ResizeObserver' in window ? new ResizeObserver(() => { size(); }) : null;
  window.addEventListener('resize', size);
}

/* ---------------- загрузка модели ---------------- */
function load(url, onprog, size) {
  if (loadP) return loadP;
  if (!R) init();
  loadP = new Promise((ok, fail) => {
    const ld = new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder);
    const done = g => {
      root = g.scene; root.position.y = FIELD;
      root.traverse(o => {
        if (o.isMesh) {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(m => { M[m.name] = m; });
          const nm = (o.parent && o.parent.name) || o.name;
          o.castShadow = !/Site|LED|Sign|Floor crowd|Concert floor|Pitch/.test(nm) && !ms.some(m => m.name === 'Beams');
          o.receiveShadow = true;
        }
        if (o.name) N[o.name] = N[o.name] || o;   // GLTFLoader меняет пробелы в именах узлов на «_»
      });
      if (M['Beams']) { M['Beams'].depthWrite = false; M['Beams'].blending = THREE.AdditiveBlending; }
      if (M['Roof glazing']) M['Roof glazing'].depthWrite = false;
      Object.values(M).forEach(m => { m.userData.e0 = m.emissiveIntensity; });
      if (M['Ground']) M['Ground'].color.setRGB(0.16, 0.17, 0.12);   // вокруг Арены: поля и пустыри, приглушённо
      /* газон рисуется заново в высоком разрешении: полосы покоса, разметка 12 см, лёгкая неоднородность травы */
      if (M['Pitch']) { M['Pitch'].map = pitchTex(); M['Pitch'].color.set(0xffffff); M['Pitch'].roughness = 0.92; M['Pitch'].needsUpdate = true; }
      /* под косым углом текстуры (газон, кресла) без анизотропии расплываются */
      const an = Math.min(8, R.capabilities.getMaxAnisotropy());
      Object.values(M).forEach(m => ['map', 'emissiveMap'].forEach(k => { if (m[k]) { m[k].anisotropy = an; m[k].needsUpdate = true; } }));
      ['LED lines', 'Red steel', 'Facade panel'].forEach(k => { if (M[k]) M[k].userData.em0 = M[k].emissive.clone(); });
      scene.add(root);
      apply(); ok();
    };
    const bad = e => { loadP = null; fail(e); };
    /* хостинг сайта не отдаёт .glb, поэтому модель лежит в .js как base64-строка: window.ARENA_GLB="…" */
    getText(url, onprog, size).then(t => {
      const a = t.indexOf('"'), b = t.lastIndexOf('"'), bin = atob(t.slice(a + 1, b)), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      ld.parse(u.buffer, '', done, bad);
    }, bad);
  });
  return loadP;
}

async function getText(url, onprog, size) {
  const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
  const total = size || +r.headers.get('content-length') || 0;   // при сжатии content-length не равен длине текста
  if (!r.body || !r.body.getReader || !total) return r.text();
  const rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (onprog) onprog(Math.min(1, got / total)); }
  const all = new Uint8Array(got); let o = 0; parts.forEach(p => { all.set(p, o); o += p.length; });
  return new TextDecoder().decode(all);
}

function pitchTex() {
  /* текстура покрывает 111×74 м: поле 105×68 и по 3 м за линиями */
  const W = 2048, H = Math.round(2048 * 74 / 111), k = W / 111, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#2f7a3b'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 18; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.05)'; g.fillRect((3 + i * 105 / 18) * k, 0, 105 / 18 * k + 1, H); }
  let sd = 3; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let i = 0; i < 26000; i++) { g.fillStyle = rnd() > .5 ? 'rgba(20,60,25,.10)' : 'rgba(170,220,140,.07)'; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
  g.strokeStyle = 'rgba(245,248,240,.93)'; g.lineWidth = 0.12 * k;
  const X = x => (3 + x) * k, Y = y => (3 + y) * k;
  g.strokeRect(X(0), Y(0), 105 * k, 68 * k);
  g.beginPath(); g.moveTo(X(52.5), Y(0)); g.lineTo(X(52.5), Y(68)); g.stroke();
  g.beginPath(); g.arc(X(52.5), Y(34), 9.15 * k, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(245,248,240,.93)'; g.beginPath(); g.arc(X(52.5), Y(34), .2 * k, 0, Math.PI * 2); g.fill();
  for (const sg of [0, 1]) {
    const x0 = sg ? 105 : 0, d = sg ? -1 : 1;
    g.strokeRect(Math.min(X(x0), X(x0 + d * 16.5)), Y(34 - 20.16), 16.5 * k, 40.32 * k);
    g.strokeRect(Math.min(X(x0), X(x0 + d * 5.5)), Y(34 - 9.16), 5.5 * k, 18.32 * k);
    g.beginPath(); g.arc(X(x0 + d * 11), Y(34), .2 * k, 0, Math.PI * 2); g.fill();
    const a = Math.acos(5.5 / 9.15);
    g.beginPath(); if (sg) g.arc(X(94), Y(34), 9.15 * k, Math.PI - a, Math.PI + a); else g.arc(X(11), Y(34), 9.15 * k, -a, a); g.stroke();
    for (const cy of [0, 68]) { g.beginPath(); g.arc(X(x0), Y(cy), 1 * k, 0, Math.PI * 2); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false;
  t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/* ---------------- зрители ---------------- */
function personGeo(tH) {
  /* туловище — усечённая призма, голова — октаэдр; около 20 треугольников */
  const P = [], C = [], I = [];
  const v = (x, y, z, c) => { P.push(x, y, z); C.push(c, c, c); return P.length / 3 - 1; };
  const b = [[-.23, -.15], [.23, -.15], [.23, .15], [-.23, .15]], t = [[-.2, -.12], [.2, -.12], [.2, .12], [-.2, .12]];
  const bi = b.map(p => v(p[0], 0, p[1], 1)), ti = t.map(p => v(p[0], tH, p[1], 1));
  for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; I.push(bi[k], bi[k2], ti[k2], bi[k], ti[k2], ti[k]); }
  I.push(ti[0], ti[1], ti[2], ti[0], ti[2], ti[3]);
  const hy = tH + .15, hr = .12, hc = .42;
  const top = v(0, hy + .14, 0, hc), bot = v(0, hy - .12, 0, hc);
  const ring = [[hr, 0], [0, hr], [-hr, 0], [0, -hr]].map(p => v(p[0], hy, p[1], hc * 1.15));
  for (let k = 0; k < 4; k++) { const a = ring[k], c = ring[(k + 1) % 4]; I.push(top, c, a, bot, a, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I); g.computeVertexNormals(); return g;
}
const CL = [[42, 44, 66], [60, 58, 82], [88, 70, 78], [205, 200, 214], [30, 32, 52], [120, 98, 110], [164, 72, 62], [70, 96, 140], [180, 150, 90], [52, 74, 60]]
  .map(c => new THREE.Color(c[0] / 255, c[1] / 255, c[2] / 255).convertSRGBToLinear());
function crowdMesh(arr, tH, base, fx, fz, skip) {
  const n = arr.length / 4; if (!n) return null;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.InstancedMesh(personGeo(tH), mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let k = 0;
  for (let i = 0; i < arr.length; i += 4) {
    const x = arr[i], y = arr[i + 1], z = arr[i + 2], h = arr[i + 3];
    if (skip && skip(x, y, z)) continue;
    q.setFromAxisAngle(up, Math.atan2(fx - x, fz - z) + (h - .5) * .5);
    const sc = .92 + h * .16; s.set(sc, sc, sc);
    p.set(x, y + base, z); m.compose(p, q, s); mesh.setMatrixAt(k, m);
    mesh.setColorAt(k, CL[Math.floor(h * 997) % CL.length]); k++;
  }
  mesh.count = k; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true; mesh.castShadow = false; mesh.frustumCulled = false;
  return mesh;
}
function setCrowd(c, focus, eye) {
  ['s', 'f'].forEach(k => { if (people[k]) { scene.remove(people[k]); people[k].geometry.dispose(); people[k].material.dispose(); people[k] = null; } });
  if (!c) return;
  const fx = focus ? focus.x : 0, fz = focus ? focus.z : 0;
  /* соседей ближе 1,6 м не ставим: на экране они закрыли бы полкадра */
  const skip = eye ? (x, y, z) => { const dx = x - eye.x, dz = z - eye.z; return dx * dx + dz * dz < 2.6 && Math.abs(y - eye.y) < 3; } : null;
  people.s = crowdMesh(c.s || [], .6, .2, fx, fz, skip);
  people.f = crowdMesh(c.f || [], 1.3, .05, fx, fz, null);
  if (people.s) scene.add(people.s); if (people.f) scene.add(people.f);
  dirty = true;
}

/* ---------------- сцена на поле ---------------- */
function box(x0, x1, y0, y1, z0, z1, mat) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  const o = new THREE.Mesh(g, mat); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.castShadow = o.receiveShadow = true; return o;
}
function plane(cx, cy, cz, w, h, ry, mat, uv) {
  const g = new THREE.PlaneGeometry(w, h);
  if (uv) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setX(i, uv[0] + a.getX(i) * (uv[1] - uv[0])); }
  const o = new THREE.Mesh(g, mat); o.position.set(cx, cy, cz); o.rotation.y = ry; return o;
}
/* сцена по прямоугольнику со схемы; у восточной трибуны есть готовая сцена в модели */
function buildStage(st) {
  const g = new THREE.Group(), blk = M['Stage black'], scr = M['Stage screen'], edge = M['Stage edge light'], bar = M['Barriers'];
  if (!blk || !scr) return g;
  const DK = 2.4, TOP = 22.5;
  const deep = (st.x1 - st.x0) < (st.z1 - st.z0);
  /* локальные оси: u вдоль фронта, w от фронта вглубь сцены */
  const cx = (st.x0 + st.x1) / 2, cz = (st.z0 + st.z1) / 2;
  const L = deep ? st.z1 - st.z0 : st.x1 - st.x0, Dp = deep ? st.x1 - st.x0 : st.z1 - st.z0;
  const dirW = deep ? (cx > 0 ? 1 : -1) : (cz > 0 ? 1 : -1);   // вглубь — от центра поля
  const P = (u, w) => deep ? [cx + dirW * w, cz + u] : [cx + u, cz + dirW * w];
  const B = (u0, u1, w0, w1, y0, y1, m) => { const a = P(u0, w0), b = P(u1, w1); return box(Math.min(a[0], b[0]), Math.max(a[0], b[0]), y0, y1, Math.min(a[1], b[1]), Math.max(a[1], b[1]), m); };
  const hw = L / 2, hd = Dp / 2;
  g.add(B(-hw, hw, -hd, hd, 0, DK, blk));
  g.add(B(-hw, hw, -hd - .1, -hd + .05, DK - .35, DK, edge));
  const ry = deep ? -dirW * Math.PI / 2 : (dirW > 0 ? Math.PI : 0);
  const back = P(0, hd - 1.2), sw = Math.min(46, L * .55);
  g.add(plane(back[0], DK + 1.8 + (TOP - DK - 4.6) / 2, back[1], sw, TOP - DK - 4.6, ry, scr, [.3, .7]));
  for (const sg of [-1, 1]) {
    const p = P(sg * (sw / 2 + 9), -hd + 2.5);
    g.add(plane(p[0], (DK + 4 + TOP - 3) / 2, p[1], 9, TOP - 3 - DK - 4, ry, scr, sg < 0 ? [.1, .45] : [.55, .9]));
    g.add(B(sg * (hw - 1.5) - 1, sg * (hw - 1.5) + 1, -hd + 1, -hd + 3, 10, TOP - 2.2, blk));
  }
  for (const u of [-hw + 1, -hw / 3, hw / 3, hw - 1]) for (const w of [-hd + 1, hd - 1]) g.add(B(u - .6, u + .6, w - .6, w + .6, DK, TOP - 2, blk));
  g.add(B(-hw - 1, hw + 1, -hd - 1.5, hd, TOP - 2, TOP, blk));
  g.add(B(-hw, -3, -hd - 4.1, -hd - 3.8, 0, 1.25, bar)); g.add(B(3, hw, -hd - 4.1, -hd - 3.8, 0, 1.25, bar));
  g.userData = { front: P(0, -hd), top: TOP, deep, dirW, cx, cz };
  return g;
}

/* ---------------- состояния ---------------- */
const C = (h) => new THREE.Color(h);
function node(n) { return N[n.replace(/\s/g, '_')] || N[n] || null; }
function vis(n, v) { const o = node(n); if (o) o.visible = v; }
function setEnv() {
  /* окружение из того же неба: материалы отражают закат или вечер, а не серый фон */
  if (!pmrem) return;
  const su = envScene.children[0].material.uniforms, u = sky.material.uniforms;
  su.top.value.copy(u.top.value); su.hor.value.copy(u.hor.value); su.bot.value.copy(u.bot.value);
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(envScene, 0, 1, 5000);
  scene.environment = envRT.texture; scene.environmentIntensity = cfg.time === 'day' ? 0.5 : cfg.time === 'sunset' ? 0.55 : 0.35;
}
function setEm(name, v) { const m = M[name]; if (m) m.emissiveIntensity = v; }
function apply() {
  if (!root) return;
  const show = cfg.show;
  /* что стоит на поле */
  const stage = show !== 'football';
  vis('Pitch', !stage); vis('Concert floor', stage); vis('Concert stage east', show === 'east'); vis('Floor crowd', false);
  if (stageN) { scene.remove(stageN); stageN = null; }
  if (show === 'north' && cfg.stage) { stageN = buildStage(cfg.stage); scene.add(stageN); }

  /* небо и общий свет: day — день, sunset — закат, night — вечер, blue — вечер с синей подсветкой фасада */
  const t = cfg.time, dark = t === 'night' || t === 'blue', sunset = t === 'sunset';
  const SK = { day: [0x5f97d8, 0xdbe7f1, 0x8c8675, 0.0009], sunset: [0x2c4688, 0xf6a07c, 0x3a2c2a, 0.00055],
    night: [0x03050f, 0x141b3a, 0x07080f, 0.0011], blue: [0x02040e, 0x10183a, 0x06070f, 0.0011] }[t] || [0x5f97d8, 0xdbe7f1, 0x8c8675, 0.0009];
  const u = sky.material.uniforms; u.top.value.set(SK[0]); u.hor.value.set(SK[1]); u.bot.value.set(SK[2]);
  scene.fog.color.set(SK[1]).multiplyScalar(dark ? .6 : 1); scene.fog.density = SK[3];
  stars.visible = dark;
  lights.hemi.color.set(dark ? 0x5a6aa8 : sunset ? 0xffc9a8 : 0xcfe2ff); lights.hemi.groundColor.set(dark ? 0x14121a : sunset ? 0x4a3a34 : 0x8a7f6c);
  lights.hemi.intensity = dark ? 0.4 : sunset ? 0.55 : 0.8;
  const sun = lights.sun;
  if (sunset) { sun.color.set(0xffb27a); sun.intensity = 2.7; sun.position.set(-430, 95, 150); }   // низкое солнце с запада
  else { sun.color.set(0xfff1dc); sun.intensity = dark ? 0 : 3.0; sun.position.set(-170, 230, 190); }
  lights.head.intensity = dark && cfg.mode === 'outside' ? 0.55 : 0;
  /* прожекторы: на футболе ярко, на концерте приглушены */
  lights.flood.intensity = dark ? (stage ? 1.0 : 2.6) : 0;
  R.toneMappingExposure = dark ? 1.05 : sunset ? 1.0 : 0.95;
  setEnv();

  /* светящиеся материалы */
  setEm('LED lines', dark ? (t === 'blue' ? 3 : 4.5) : sunset ? 1.2 : 0);
  setEm('Sign', dark ? (comp ? 2.4 : 5) : sunset ? 2.2 : 1.4);
  setEm('Floodlights', dark ? 9 : 1.5);
  setEm('Screens', dark ? 1.4 : 0.8);
  setEm('Stage screen', dark ? 2.6 : 1.4);
  setEm('Stage edge light', 3);
  setEm('Membrane underside', dark ? (stage ? 0.08 : 0.35) : sunset ? 0.3 : 0.45);
  if (M['Beams']) M['Beams'].visible = dark && stage;
  /* вечером фасад подсвечен: рёбра и решётка светятся сами (красным или синим), панели за решёткой — мягко */
  const rs = M['Red steel'], fp = M['Facade panel'], led = M['LED lines'], blue = t === 'blue';
  if (rs) { if (blue) rs.emissive.set(0x2f62ff); else rs.emissive.copy(rs.color); rs.emissiveIntensity = dark ? (blue ? 0.55 : 0.55) : 0; }
  if (fp) { if (blue) fp.emissive.setRGB(0.45, 0.6, 1); else fp.emissive.setRGB(1, 0.62, 0.25); fp.emissiveIntensity = dark ? 0.12 : 0; }
  if (led && led.userData.em0) { if (blue) led.emissive.set(0x4a7dff); else led.emissive.copy(led.userData.em0); }
  if (bloom) { bloom.strength = dark ? 0.55 : sunset ? 0.3 : 0.18; bloom.threshold = dark ? 0.86 : 0.95; bloom.radius = 0.3; }

  /* свет сцены */
  const sp = lights.stage, sp2 = lights.stage2;
  sp.intensity = sp2.intensity = 0;
  if (stage && dark) {
    let fx, fz, top, dx = 0, dz = 0;
    if (show === 'east') { fx = 33; fz = 0; top = 22; dx = -1; }
    else if (stageN) { const d = stageN.userData; fx = d.front[0]; fz = d.front[1]; top = d.top; if (d.deep) dx = -d.dirW; else dz = -d.dirW; }
    if (fx !== undefined) {
      sp.position.set(fx + dx * 2, top, fz + dz * 2); sp.target.position.set(fx + dx * 45, 0, fz + dz * 45); sp.intensity = 2.2;
      sp2.position.set(fx + dx * 2, top - 2, fz + dz * 2); sp2.target.position.set(fx + dx * 30, 0, fz + dz * 30); sp2.intensity = 1.2;
    }
  }
  R.shadowMap.needsUpdate = true;
  dirty = true;
}

/* ---------------- камера ---------------- */
function setMode() {
  const m = cfg.mode;
  ctrl.enabled = m !== 'seat';
  R.domElement.style.touchAction = m === 'seat' || cfg.embed ? 'pan-y' : 'none';
  ctrl.enableZoom = !cfg.embed;
  ctrl.autoRotate = m === 'outside' && (auto || cfg.embed) && !RMO;
  const asp = host ? (host.clientWidth || 1) / (host.clientHeight || 1) : 1.6;
  if (m === 'outside') {
    /* на узком экране шире угол и дальше камера, чтобы здание целиком влезало по ширине */
    cam.fov = asp < 1 ? 48 : 34; cam.near = 1; ctrl.minDistance = 170; ctrl.maxDistance = 950;
    ctrl.minPolarAngle = cfg.embed ? 1.27 : .15; ctrl.maxPolarAngle = cfg.embed ? 1.27 : 1.44;
    ctrl.target.set(0, 26, 12); cam.position.set(-150, 120, 330);
    fitOut(asp); moved = false;
  } else if (m === 'inside') {
    cam.fov = asp < 1 ? 72 : 58; cam.near = .5; ctrl.minDistance = 18; ctrl.maxDistance = 70; ctrl.minPolarAngle = .25; ctrl.maxPolarAngle = 1.38;
    ctrl.target.set(0, 12, 0); cam.position.set(-46, 34, 44);
  } else {
    cam.fov = 50; cam.near = .1;
    const e = cfg.eye, f = cfg.look || { x: 0, y: 0, z: 0 };
    cam.position.set(e.x, e.y, e.z);
    const dx = f.x - e.x, dy = f.y - e.y, dz = f.z - e.z, fl = Math.hypot(dx, dz);
    look.yaw0 = look.yaw = Math.atan2(dx, dz); look.pit0 = look.pit = Math.atan2(dy, fl) - .04;
    aimSeat();
  }
  cam.updateProjectionMatrix(); if (m !== 'seat') ctrl.update();
  apply();
}
/* дистанция, при которой здание целиком влезает по ширине; пока человек сам не двигал камеру,
   пересчитывается при каждом изменении размера (блок мог быть скрыт и иметь нулевую ширину) */
let moved = false;
function fitOut(asp) {
  if (!(asp > 0.05 && asp < 20)) return;
  cam.fov = asp < 1 ? 48 : 34;
  const hf = Math.atan(Math.tan(cam.fov * Math.PI / 360) * asp), d = Math.min(900, Math.max(cfg.embed ? 380 : 330, 165 / Math.tan(hf)));
  cam.position.sub(ctrl.target).setLength(d).add(ctrl.target);
}
function aimSeat() {
  const cp = Math.cos(look.pit);
  cam.lookAt(cam.position.x + Math.sin(look.yaw) * cp, cam.position.y + Math.sin(look.pit), cam.position.z + Math.cos(look.yaw) * cp);
  dirty = true;
}
function bindLook(c) {
  const lim = () => { look.yaw = Math.max(look.yaw0 - 1.9, Math.min(look.yaw0 + 1.9, look.yaw)); look.pit = Math.max(-.8, Math.min(.65, look.pit)); };
  c.addEventListener('pointerdown', e => { if (cfg.mode !== 'seat') return; drag = { x: e.clientX, y: e.clientY, yaw: look.yaw, pit: look.pit }; try { c.setPointerCapture(e.pointerId); } catch (x) { } });
  c.addEventListener('pointermove', e => {
    if (!drag || cfg.mode !== 'seat') return;
    const k = 1.2 / Math.max(300, c.clientWidth);
    look.yaw = drag.yaw + (e.clientX - drag.x) * k * 2.2; look.pit = drag.pit + (e.clientY - drag.y) * k * 2.2; lim(); aimSeat(); if (onLook) onLook();
  });
  const up = () => { drag = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('keydown', e => {
    if (cfg.mode === 'seat') {
      const d = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key];
      if (!d) return; e.preventDefault(); look.yaw += d[0]; look.pit += d[1]; lim(); aimSeat();
    } else {
      const d = { ArrowLeft: -.08, ArrowRight: .08 }[e.key]; if (d === undefined) return; e.preventDefault();
      auto = false; ctrl.autoRotate = false;
      const off = cam.position.clone().sub(ctrl.target); off.applyAxisAngle(new THREE.Vector3(0, 1, 0), d); cam.position.copy(ctrl.target).add(off); ctrl.update();
    }
  });
}

/* ---------------- кадр ---------------- */
function size() {
  if (!host || !R) return;
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  R.setSize(w, h, false); cam.aspect = w / h;
  if (comp) { comp.setPixelRatio(R.getPixelRatio()); comp.setSize(w, h); }
  if (cfg.mode === 'seat') cam.fov = w / h < 1.1 ? 62 : 50;
  else if (cfg.mode === 'outside') { if (!moved) fitOut(w / h); else cam.fov = w / h < 1 ? 48 : 34; }
  else cam.fov = w / h < 1 ? 72 : 58;
  cam.updateProjectionMatrix(); dirty = true; if (!running) frame();
}
function frame() {
  if (!host || !R) { running = false; return; }
  if (cfg.mode !== 'seat') ctrl.update();
  if (lights.head.intensity > 0) { lights.head.position.copy(cam.position); lights.head.target.position.copy(ctrl.target); }
  if (dirty || ctrl.autoRotate) {
    if (comp && cfg.time !== 'day') comp.render(); else R.render(scene, cam);
    dirty = false; adapt();
  }
}
/* если кадры идут медленно (слабая видеокарта), сначала выключаем свечение, потом понижаем чёткость до 1× */
function adapt() {
  const now = performance.now(), dt = now - (perf.prev || now); perf.prev = now;
  if (dt > 400 || dt === 0) { perf.n = 0; perf.t = 0; return; }   // после паузы считаем заново
  perf.n++; perf.t += dt;
  if (perf.n < 45) return;
  const avg = perf.t / perf.n; perf.n = 0; perf.t = 0;
  if (avg > 34) {
    if (comp) { comp = null; dirty = true; return; }
    const pr = R.getPixelRatio();
    if (pr > 1) { R.setPixelRatio(Math.max(1, pr - 0.5)); size(); }
  }
}
function loop() {
  if (running || !host) return; running = true;
  const tick = () => {
    if (!host || !visible || document.hidden) { running = false; return; }
    frame();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ---------------- снаружи ---------------- */
const A = {
  supported,
  load,
  lowPower: LOW,
  /* показать модель в блоке el: mode outside|inside|seat, time day|night, show east|north|football */
  view(el, c) {
    if (!R) init();
    if (host !== el) {
      if (host && io) io.unobserve(host); if (host && ro) ro.unobserve(host);
      host = el; el.appendChild(R.domElement);
      if (io) io.observe(el); if (ro) ro.observe(el);
    } else if (R.domElement.parentNode !== el) el.appendChild(R.domElement);
    const prev = cfg; cfg = Object.assign({}, prev, c);
    if (c.mode && c.mode !== 'seat') auto = c.mode === 'outside' ? auto : false;
    if ('crowd' in c) setCrowd(c.crowd, c.focus, c.mode === 'seat' ? c.eye : null);
    onLook = c.onLook || null;
    if (c.mode || c.eye) setMode(); else apply();
    size(); loop();
  },
  set(c) { cfg = Object.assign({}, cfg, c); if (c.mode) setMode(); else apply(); if (!running) loop(); },
  reset() { if (cfg.mode === 'seat') { look.yaw = look.yaw0; look.pit = look.pit0; aimSeat(); } else { setMode(); } },
  release() { if (host) { if (io) io.unobserve(host); if (ro) ro.unobserve(host); } host = null; running = false; if (R && R.domElement.parentNode) R.domElement.parentNode.removeChild(R.domElement); },
  debug() { return { nodes: Object.keys(N), cfg }; },
  _nobloom() { comp = null; dirty = true; },
  info() { return { frame: R ? R.info.render.frame : 0, tris: R ? R.info.render.triangles : 0, calls: R ? R.info.render.calls : 0, low: LOW, pr: R ? R.getPixelRatio() : 0, bloom: !!comp, people: (people.s ? people.s.count : 0) + (people.f ? people.f.count : 0) }; },
  canvas() { return R ? R.domElement : null; }
};
window.Arena3D = A;
