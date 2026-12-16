// Recorte: motor 3D (Three.js)
// Cada clipe de cena 3D tem sua própria cena. Um único renderizador WebGL desenha
// a cena do clipe na hora exata pedida e devolve o canvas, que o editor compõe
// por cima ou por baixo dos outros clipes. Nada aqui depende do relógio: o mesmo
// tempo sempre gera o mesmo quadro, então a exportação sai idêntica ao preview.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const D2R = Math.PI / 180;

const SHAPES = {
  cubo: () => new RoundedBoxGeometry(1.6, 1.6, 1.6, 6, 0.18),
  esfera: () => new THREE.SphereGeometry(1, 64, 32),
  toro: () => new THREE.TorusGeometry(0.9, 0.36, 48, 128),
  no: () => new THREE.TorusKnotGeometry(0.75, 0.26, 220, 32),
  cone: () => new THREE.ConeGeometry(1, 2, 64),
  cilindro: () => new THREE.CylinderGeometry(0.9, 0.9, 1.8, 64),
  gema: () => new THREE.IcosahedronGeometry(1.15, 0),
  capsula: () => new THREE.CapsuleGeometry(0.6, 1.1, 8, 32)
};

// ---------- utilidades da etapa 2 ----------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const wrap = (v, a, b) => a + ((((v - a) % (b - a)) + (b - a)) % (b - a));
let SPRITE = null;
function sprite() {
  if (SPRITE) return SPRITE;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  SPRITE = new THREE.CanvasTexture(c); SPRITE.colorSpace = THREE.SRGBColorSpace;
  return SPRITE;
}
const CONFETTI = [0xff3b6b, 0xffd23f, 0x3ddc97, 0x4c8dff, 0xb36bff, 0xff8a3d, 0xffffff];

// Partículas: posição calculada direto do tempo (sem simulação), então o mesmo tempo dá o mesmo quadro
function makeParticles(type, n) {
  const R = rng(1234 + n), base = new Float32Array(n * 3), rnd = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    if (type === 'estrelas') {
      const u = R() * 2 - 1, th = R() * Math.PI * 2, r = 10 + R() * 12, q = Math.sqrt(1 - u * u);
      base[i * 3] = r * q * Math.cos(th); base[i * 3 + 1] = r * u; base[i * 3 + 2] = r * q * Math.sin(th);
    } else { base[i * 3] = R() * 12 - 6; base[i * 3 + 1] = R() * 8 - 4; base[i * 3 + 2] = R() * 7 - 4; }
    rnd[i * 3] = R(); rnd[i * 3 + 1] = R(); rnd[i * 3 + 2] = R();
  }
  if (type === 'faiscas') for (let i = 0; i < n; i++) { // direção aleatória numa esfera
    const u = R() * 2 - 1, th = R() * Math.PI * 2, q = Math.sqrt(1 - u * u);
    base[i * 3] = q * Math.cos(th); base[i * 3 + 1] = Math.abs(u) * 0.8 + 0.2; base[i * 3 + 2] = q * Math.sin(th);
  }
  let obj, update;
  if (type === 'confete') {
    const geo = new THREE.PlaneGeometry(0.14, 0.07);
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, metalness: 0.1 });
    obj = new THREE.InstancedMesh(geo, mat, n);
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) obj.setColorAt(i, col.setHex(CONFETTI[Math.floor(rnd[i * 3 + 2] * CONFETTI.length)]));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    update = (t, sp, sz) => {
      for (let i = 0; i < n; i++) {
        const r0 = rnd[i * 3], r1 = rnd[i * 3 + 1];
        p.set(base[i * 3] + Math.sin(t * 1.5 * sp + r0 * 20) * 0.4, wrap(base[i * 3 + 1] - t * 1.1 * sp * (0.6 + r1), -4.5, 4.5), base[i * 3 + 2]);
        e.set(t * sp * (2 + r0 * 4) + r1 * 9, t * sp * (1 + r1 * 3) + r0 * 7, r0 * 6); q.setFromEuler(e);
        sc.setScalar(sz); m.compose(p, q, sc); obj.setMatrixAt(i, m);
      }
      obj.instanceMatrix.needsUpdate = true;
    };
    obj.frustumCulled = false;
  } else {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const add = type === 'faiscas' || type === 'estrelas';
    const mat = new THREE.PointsMaterial({ map: sprite(), transparent: true, depthWrite: false, sizeAttenuation: true, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    obj = new THREE.Points(geo, mat); obj.frustumCulled = false;
    const baseSize = { poeira: 0.06, neve: 0.09, faiscas: 0.07, estrelas: 0.16 }[type] || 0.08;
    update = (t, sp, sz) => {
      mat.size = baseSize * sz;
      for (let i = 0; i < n; i++) {
        const b = i * 3, r0 = rnd[b], r1 = rnd[b + 1], r2 = rnd[b + 2];
        if (type === 'neve') {
          pos[b] = base[b] + Math.sin(t * 0.8 * sp + r0 * 12) * 0.35;
          pos[b + 1] = wrap(base[b + 1] - t * 0.5 * sp * (0.6 + r1), -4.5, 4.5);
          pos[b + 2] = base[b + 2];
        } else if (type === 'faiscas') {
          const P = 1.6, age = wrap(t * sp + r0 * P, 0, P) / P, d = age * (2 + r1 * 2.5);
          pos[b] = base[b] * d; pos[b + 1] = base[b + 1] * d - age * age * 2.2; pos[b + 2] = base[b + 2] * d;
          if (age > 0.85 + r2 * 0.15) pos[b + 1] = -999;
        } else if (type === 'estrelas') {
          const a = t * 0.03 * sp; const x = base[b], z = base[b + 2];
          pos[b] = x * Math.cos(a) - z * Math.sin(a); pos[b + 1] = base[b + 1]; pos[b + 2] = x * Math.sin(a) + z * Math.cos(a);
        } else { // poeira
          pos[b] = base[b] + Math.sin(t * 0.3 * sp + r0 * 6.28) * 0.5;
          pos[b + 1] = wrap(base[b + 1] + t * 0.06 * sp + Math.sin(t * 0.25 * sp + r1 * 9) * 0.3, -4.5, 4.5);
          pos[b + 2] = base[b + 2] + Math.cos(t * 0.2 * sp + r2 * 7) * 0.5;
        }
      }
      geo.attributes.position.needsUpdate = true;
    };
  }
  return { obj, update, setColor: hex => { if (type !== 'confete') obj.material.color.set(hex); } };
}

// Explosão: separa a malha em triângulos e empurra cada um pra fora
function makeShards(g) {
  const geo = g.index ? g.toNonIndexed() : g.clone();
  const pos = geo.attributes.position, orig = pos.array.slice(), tri = pos.count / 3;
  const cen = new Float32Array(tri * 3), dir = new Float32Array(tri * 3), rnd = new Float32Array(tri);
  const R = rng(99), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < tri; i++) {
    a.fromArray(orig, i * 9); b.fromArray(orig, i * 9 + 3); c.fromArray(orig, i * 9 + 6);
    m.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    m.toArray(cen, i * 3);
    const d = m.clone().normalize().multiplyScalar(0.7).add(n.multiplyScalar(0.3)).normalize();
    d.toArray(dir, i * 3); rnd[i] = R();
  }
  geo.computeVertexNormals();
  return { geo, orig, cen, dir, rnd, tri };
}
function applyShards(sh, ex) {
  const p = sh.geo.attributes.position.array, k = 1 - Math.min(0.85, ex * 0.12);
  for (let i = 0; i < sh.tri; i++) {
    const r = sh.rnd[i], f = ex * (0.5 + r), drop = 0.15 * ex * ex * (0.3 + r);
    for (let v = 0; v < 3; v++) {
      const j = i * 9 + v * 3;
      for (let q = 0; q < 3; q++) p[j + q] = sh.cen[i * 3 + q] + (sh.orig[j + q] - sh.cen[i * 3 + q]) * k + sh.dir[i * 3 + q] * f;
      p[j + 1] -= drop;
    }
  }
  sh.geo.attributes.position.needsUpdate = true;
}

// Telas: superfícies que mostram um vídeo ou foto do projeto
function setCover(tex, ma, sa) {
  tex.repeat.set(1, 1); tex.offset.set(0, 0);
  if (ma > sa) { tex.repeat.x = sa / ma; tex.offset.x = (1 - sa / ma) / 2; }
  else { tex.repeat.y = ma / sa; tex.offset.y = (1 - ma / sa) / 2; }
}

// presets de luz: hemisférica, direcionais [cor, força, posição, faz sombra] e pontuais [cor, força, posição]
const LIGHTS = {
  estudio: { env: 0.75, h: [0xffffff, 0x444455, 0.55], d: [[0xffffff, 2.0, [3, 5, 4], 1], [0x9db8ff, 0.9, [-4, 2, -3], 0]] },
  por: { env: 0.55, h: [0xffd2a1, 0x40204a, 0.9], d: [[0xff9a4a, 3.2, [-4, 2.5, 3], 1], [0x7a5cff, 1.4, [4, 1, -2], 0]] },
  neon: { env: 0.2, h: [0x15152a, 0x000000, 0.3], d: [[0xffffff, 0.5, [2, 5, 3], 1]], p: [[0xff2fa8, 28, [-2.6, 1.2, 2]], [0x22d6ff, 28, [2.6, 0.8, 2]]] },
  noite: { env: 0.25, h: [0x223355, 0x050510, 0.6], d: [[0x9ab8ff, 1.8, [2, 4, -3], 1]] },
  palco: { env: 0.35, h: [0x222233, 0x000000, 0.25], d: [[0xfff1d6, 4, [0, 6, 2], 1]], p: [[0xffb347, 12, [-3, 0.5, -1]], [0x4c8dff, 12, [3, 0.5, -1]]] }
};

export function create() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const draco = new DRACOLoader();
  draco.setDecoderPath(new URL('./vendor/three/addons/libs/draco/gltf/', location.href).href);
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(draco);
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  const ttfLoader = new TTFLoader();

  const fonts = new Map(), models = new Map(), S = new Map();
  const font = url => { if (!fonts.has(url)) fonts.set(url, ttfLoader.loadAsync(url).then(j => new Font(j))); return fonts.get(url); };
  const model = url => { if (!models.has(url)) models.set(url, gltfLoader.loadAsync(url)); return models.get(url); };

  const sigOf = c => JSON.stringify([c.type,
    c.type === 'text' ? [c.text, c.fontUrl, c.depth, c.bevel] : c.type === 'shape' ? [c.shape] :
    c.type === 'screen' ? [c.surf, +(c.aspect || 1.78).toFixed(2)] : c.type === 'particles' ? [] : [c.modelUrl]]);

  const makeMat = c => new THREE.MeshPhysicalMaterial({ color: c.color, metalness: c.metal, roughness: c.rough, emissive: c.emi, emissiveIntensity: c.emiI, ior: 1.45 });
  function updMat(m, c) {
    m.color.set(c.color); m.metalness = c.metal; m.roughness = c.rough;
    m.emissive.set(c.emi); m.emissiveIntensity = c.emiI;
    if ((m.transmission > 0) !== !!c.glass) m.needsUpdate = true;
    m.transmission = c.glass ? 1 : 0; m.thickness = c.glass ? 1.2 : 0;
    m.clearcoat = c.glass ? 1 : 0.3; m.clearcoatRoughness = 0.2;
    const fs = c.type === 'shape' && c.shape === 'gema';
    if (m.flatShading !== fs) { m.flatShading = fs; m.needsUpdate = true; }
  }

  async function buildObj(c) {
    let obj, mat = null, clips = [];
    if (c.type === 'text') {
      const f = await font(c.fontUrl);
      const g = new TextGeometry(c.text && c.text.trim() ? c.text : ' ', {
        font: f, size: 1, depth: Math.max(0.001, c.depth), curveSegments: 10,
        bevelEnabled: c.bevel > 0, bevelThickness: c.bevel * 0.04, bevelSize: c.bevel * 0.025, bevelSegments: 4
      });
      g.center();
      mat = makeMat(c); obj = new THREE.Mesh(g, mat); obj.castShadow = true;
    } else if (c.type === 'shape') {
      mat = makeMat(c); obj = new THREE.Mesh((SHAPES[c.shape] || SHAPES.cubo)(), mat); obj.castShadow = true;
    } else if (c.type === 'particles') {
      return { holder: new THREE.Group(), mat: null, clips: [], model: null, half: 1 };
    } else if (c.type === 'screen') {
      const tex = new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
      const ma = c.aspect || 16 / 9, surf = c.surf || 'tela';
      const basic = () => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
      obj = new THREE.Group(); mat = makeMat(c);
      let w = 3.2, h = w / ma; if (ma < 1) { h = 3; w = h * ma; }
      if (surf === 'celular') {
        const body = new THREE.Mesh(new RoundedBoxGeometry(1.05, 2.15, 0.1, 6, 0.12), mat); body.castShadow = true; obj.add(body);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.05), basic()); scr.position.z = 0.051; obj.add(scr);
        setCover(tex, ma, 0.95 / 2.05);
      } else if (surf === 'curva') {
        const r = 3, th = w / r, g = new THREE.CylinderGeometry(r, r, h, 96, 1, true, -th / 2, th);
        const scr = new THREE.Mesh(g, basic()); scr.position.z = -r; obj.add(scr);
      } else if (surf === 'cartao') {
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide })); scr.castShadow = true; obj.add(scr);
      } else if (surf === 'cubo' || surf === 'esfera') {
        const m2 = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 });
        const g = surf === 'cubo' ? new RoundedBoxGeometry(1.8, 1.8, 1.8, 4, 0.08) : new THREE.SphereGeometry(1.2, 64, 32);
        const msh = new THREE.Mesh(g, m2); msh.castShadow = true; obj.add(msh);
        if (surf === 'cubo') setCover(tex, ma, 1);
      } else { // tela / TV
        const frame = new THREE.Mesh(new RoundedBoxGeometry(w + 0.14, h + 0.14, 0.09, 4, 0.04), mat); frame.castShadow = true; obj.add(frame);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic()); scr.position.z = 0.046; obj.add(scr);
      }
      obj.userData.tex = tex;
    } else {
      if (!c.modelUrl) return null;
      const gl = await model(c.modelUrl);
      obj = cloneSkinned(gl.scene);
      clips = gl.animations || [];
      obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    }
    const holder = new THREE.Group(), inner = new THREE.Group();
    inner.add(obj); holder.add(inner);
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const k = (c.type === 'text' ? 3.2 : c.type === 'screen' && /tela|curva|cartao/.test(c.surf || 'tela') ? 3.4 : 2.2) / (Math.max(size.x, size.y, size.z) || 1);
    obj.position.sub(ctr);
    inner.scale.setScalar(k);
    return { holder, mat, clips, model: obj, half: size.y * k / 2, mesh: obj.isMesh ? obj : null, tex: obj.userData.tex || null };
  }

  function lights(preset, shadow) {
    const P = LIGHTS[preset] || LIGHTS.estudio, g = new THREE.Group();
    g.add(new THREE.HemisphereLight(P.h[0], P.h[1], P.h[2]));
    for (const [col, it, pos, sh] of P.d) {
      const l = new THREE.DirectionalLight(col, it); l.position.set(...pos);
      if (sh && shadow) {
        l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0005; l.shadow.radius = 4;
        Object.assign(l.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 30 });
      }
      g.add(l);
    }
    for (const [col, it, pos] of P.p || []) { const l = new THREE.PointLight(col, it, 0, 2); l.position.set(...pos); g.add(l); }
    return { g, env: P.env };
  }

  // ---------- cena: cada clipe tem uma cena com vários objetos ----------
  function getS(id) {
    let s = S.get(id);
    if (!s) {
      s = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 200), slots: new Map() };
      s.scene.environment = envTex;
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.35 }));
      fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
      s.floor = fl; s.scene.add(fl);
      S.set(id, s);
    }
    return s;
  }
  function getSlot(s, key) { let sl = s.slots.get(key); if (!sl) { sl = {}; s.slots.set(key, sl); } return sl; }

  async function rebuild(s, sl, c, sig) {
    sl.building = sig;
    try {
      const b = await buildObj(c);
      if (sl.building !== sig) return;
      if (sl.obj) {
        s.scene.remove(sl.obj.holder);
        if (sl.type !== 'model') sl.obj.holder.traverse(o => o.geometry && o.geometry.dispose());
      }
      sl.obj = b; sl.type = c.type; sl.sig = sig; sl.err = ''; sl.ov = null; sl.animIdx = null; sl.action = null;
      sl.mixer = b && b.clips.length ? new THREE.AnimationMixer(b.model) : null;
      if (b) s.scene.add(b.holder);
    } catch (e) {
      console.error('3D:', e);
      if (sl.building === sig) { sl.err = e && e.message ? e.message : String(e); sl.sig = sig; }
    } finally {
      if (sl.building === sig) sl.building = false;
    }
  }

  function prepare(id, objs) {
    const s = getS(id), ps = [];
    for (const { key, cfg } of objs) {
      const sl = getSlot(s, key), sig = sigOf(cfg);
      if (sl.sig !== sig || sl.building) ps.push(sl.building === sig ? new Promise(r => { const w = () => sl.building ? setTimeout(w, 30) : r(); w(); }) : rebuild(s, sl, cfg, sig));
    }
    return Promise.all(ps);
  }

  // atualiza um objeto pro tempo atual; devolve a base dele (pra posicionar o chão)
  function updateObj(sl, c, st) {
    const o = sl.obj;
    if (o.mat) updMat(o.mat, c);
    if (o.tex) {
      // copia o quadro do vídeo/foto pra um canvas (funciona em qualquer driver de vídeo)
      const el = c.screenEl, vid = el && el.tagName === 'VIDEO';
      const ok = el && (vid ? el.readyState >= 2 : el.complete && el.naturalWidth);
      if (ok) {
        const sw = vid ? el.videoWidth : el.naturalWidth, sh = vid ? el.videoHeight : el.naturalHeight, k = Math.min(1, 1280 / Math.max(sw, sh));
        if (!o.cvs) { o.cvs = document.createElement('canvas'); o.cx = o.cvs.getContext('2d'); }
        const w = Math.max(2, Math.round(sw * k)), h = Math.max(2, Math.round(sh * k));
        if (o.cvs.width !== w || o.cvs.height !== h) { o.cvs.width = w; o.cvs.height = h; o.tex.dispose(); }
        o.cx.drawImage(el, 0, 0, w, h);
        if (o.tex.image !== o.cvs) o.tex.image = o.cvs;
        o.tex.needsUpdate = true;
      }
    }
    if (o.mesh && (st.ex > 0 || o.sh)) {
      if (!o.sh) { o.sh = makeShards(o.mesh.geometry); o.mesh.frustumCulled = false; }
      if (o.mesh.geometry !== o.sh.geo) o.mesh.geometry = o.sh.geo;
      if (o.lastEx !== st.ex) { applyShards(o.sh, st.ex || 0); o.lastEx = st.ex; }
    }
    if (sl.type === 'model') {
      if (!c.own) {
        if (!sl.ov) {
          sl.ov = makeMat(c); sl.orig = new Map();
          o.model.traverse(m => { if (m.isMesh) { sl.orig.set(m, m.material); m.material = sl.ov; } });
        }
        updMat(sl.ov, c);
      } else if (sl.ov) {
        for (const [m, mt] of sl.orig) m.material = mt;
        sl.ov = null;
      }
    }
    if (sl.mixer) {
      if (sl.animIdx !== c.anim) {
        sl.mixer.stopAllAction(); sl.action = null;
        if (c.anim >= 0 && o.clips[c.anim]) { sl.action = sl.mixer.clipAction(o.clips[c.anim]); sl.action.play(); }
        sl.animIdx = c.anim;
      }
      if (sl.action) sl.mixer.setTime(Math.max(0, st.time * c.animSpeed));
    }
    o.holder.position.set(st.px || 0, st.py || 0, st.pz || 0);
    o.holder.rotation.set(st.rx * D2R, (st.ry + st.spin * st.time) * D2R, st.rz * D2R);
    o.holder.scale.setScalar(st.os);
    o.holder.visible = c.type !== 'particles';
    return c.type === 'particles' ? Infinity : (st.py || 0) - o.half * st.os;
  }

  // sc: luz, chão, partículas e efeitos da cena; objs: [{key,cfg,st}]; cam: câmera
  function frame(id, sc, objs, cam, W, H) {
    const s = getS(id);
    const keep = new Set(objs.map(o => o.key));
    for (const [k, sl] of s.slots) if (!keep.has(k)) { if (sl.obj) s.scene.remove(sl.obj.holder); s.slots.delete(k); }
    let any = false, base = Infinity;
    for (const { key, cfg, st } of objs) {
      const sl = getSlot(s, key), sig = sigOf(cfg);
      if (sl.sig !== sig && sl.building !== sig) rebuild(s, sl, cfg, sig);
      if (!sl.obj) continue;
      any = true;
      base = Math.min(base, updateObj(sl, cfg, st));
    }
    if (!any && !(sc.pt && sc.pt !== 'none')) return null;

    const lk = sc.light + '|' + sc.floor;
    if (s.lk !== lk) {
      if (s.lg) s.scene.remove(s.lg);
      const L = lights(sc.light, sc.floor);
      s.lg = L.g; s.scene.add(L.g); s.scene.environmentIntensity = L.env; s.lk = lk;
    }
    s.floor.visible = !!sc.floor && base < Infinity;
    if (base < Infinity) s.floor.position.y = base - 0.02;

    const pk = sc.pt && sc.pt !== 'none' ? sc.pt + ':' + sc.ptN : '';
    if (s.ptk !== pk) {
      if (s.pt) { s.scene.remove(s.pt.obj); s.pt.obj.geometry.dispose(); }
      s.pt = pk ? makeParticles(sc.pt, Math.max(1, Math.round(sc.ptN))) : null; s.ptk = pk;
      if (s.pt) s.scene.add(s.pt.obj);
    }
    if (s.pt) { s.pt.setColor(sc.ptC || '#ffffff'); s.pt.update(cam.time, sc.ptS ?? 1, sc.ptZ ?? 1); }

    const camera = s.camera, yaw = cam.cy * D2R, pit = cam.cp * D2R;
    camera.fov = cam.fov; camera.aspect = W / H; camera.updateProjectionMatrix();
    camera.position.set(cam.cd * Math.sin(yaw) * Math.cos(pit), cam.cd * Math.sin(pit), cam.cd * Math.cos(yaw) * Math.cos(pit));
    camera.lookAt(0, 0, 0);

    if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false);
    if (sc.dof > 0) {
      // profundidade de campo: foco na distância da câmera até o centro, mais o ajuste
      if (!s.comp) {
        s.comp = new EffectComposer(renderer);
        s.comp.addPass(new RenderPass(s.scene, camera));
        s.bokeh = new BokehPass(s.scene, camera, { focus: 6, aperture: 0.01, maxblur: 0.02 });
        s.comp.addPass(s.bokeh);
        s.comp.addPass(new OutputPass());
      }
      if (s.cw !== W || s.ch !== H) { s.comp.setSize(W, H); s.cw = W; s.ch = H; }
      const u = s.bokeh.uniforms;
      u.focus.value = Math.max(0.2, cam.cd + (sc.dofF || 0));
      u.aperture.value = sc.dof * 0.03;
      u.maxblur.value = 0.006 + sc.dof * 0.02;
      s.comp.render();
    } else {
      renderer.render(s.scene, camera);
    }
    return canvas;
  }

  return {
    frame, prepare,
    anims: (id, key) => (S.get(id)?.slots.get(key)?.obj?.clips || []).map((a, i) => a.name || 'Animação ' + (i + 1)),
    error: id => { const s = S.get(id); if (!s) return ''; for (const sl of s.slots.values()) if (sl.err) return sl.err; return ''; },
    drop: id => S.delete(id),
    shapes: Object.keys(SHAPES),
    lights: Object.keys(LIGHTS)
  };
}
