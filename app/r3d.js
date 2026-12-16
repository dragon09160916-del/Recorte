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
    c.type === 'text' ? [c.text, c.fontUrl, c.depth, c.bevel] : c.type === 'shape' ? [c.shape] : [c.modelUrl]]);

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
    const k = (c.type === 'text' ? 3.2 : 2.2) / (Math.max(size.x, size.y, size.z) || 1);
    obj.position.sub(ctr);
    inner.scale.setScalar(k);
    return { holder, mat, clips, model: obj, half: size.y * k / 2 };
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

  function getS(id) {
    let s = S.get(id);
    if (!s) {
      s = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 200) };
      s.scene.environment = envTex;
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.35 }));
      fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
      s.floor = fl; s.scene.add(fl);
      S.set(id, s);
    }
    return s;
  }

  async function rebuild(s, c, sig) {
    s.building = sig;
    try {
      const b = await buildObj(c);
      if (s.building !== sig) return;
      if (s.obj) {
        s.scene.remove(s.obj.holder);
        if (s.objType !== 'model') s.obj.holder.traverse(o => o.geometry && o.geometry.dispose());
      }
      s.obj = b; s.objType = c.type; s.sig = sig; s.err = ''; s.ov = null; s.animIdx = null; s.action = null;
      s.mixer = b && b.clips.length ? new THREE.AnimationMixer(b.model) : null;
      if (b) s.scene.add(b.holder);
    } catch (e) {
      console.error('3D:', e);
      if (s.building === sig) { s.err = e && e.message ? e.message : String(e); s.sig = sig; }
    } finally {
      if (s.building === sig) s.building = false;
    }
  }

  function prepare(id, c) {
    const s = getS(id), sig = sigOf(c);
    if (s.sig === sig && !s.building) return Promise.resolve();
    return rebuild(s, c, sig);
  }

  // c: aparência do clipe; st: valores no tempo atual (rotação, câmera, tempo local)
  function frame(id, c, st, W, H) {
    const s = getS(id), sig = sigOf(c);
    if (s.sig !== sig && s.building !== sig) rebuild(s, c, sig);
    if (!s.obj) return null;
    const o = s.obj;

    if (o.mat) updMat(o.mat, c);
    if (s.objType === 'model') {
      if (!c.own) {
        if (!s.ov) {
          s.ov = makeMat(c); s.orig = new Map();
          o.model.traverse(m => { if (m.isMesh) { s.orig.set(m, m.material); m.material = s.ov; } });
        }
        updMat(s.ov, c);
      } else if (s.ov) {
        for (const [m, mt] of s.orig) m.material = mt;
        s.ov = null;
      }
    }

    const lk = c.light + '|' + c.floor;
    if (s.lk !== lk) {
      if (s.lg) s.scene.remove(s.lg);
      const L = lights(c.light, c.floor);
      s.lg = L.g; s.scene.add(L.g); s.scene.environmentIntensity = L.env; s.lk = lk;
    }
    s.floor.visible = !!c.floor;
    s.floor.position.y = -o.half * st.os - 0.02;

    if (s.mixer) {
      if (s.animIdx !== c.anim) {
        s.mixer.stopAllAction(); s.action = null;
        if (c.anim >= 0 && o.clips[c.anim]) { s.action = s.mixer.clipAction(o.clips[c.anim]); s.action.play(); }
        s.animIdx = c.anim;
      }
      if (s.action) s.mixer.setTime(Math.max(0, st.time * c.animSpeed));
    }

    o.holder.rotation.set(st.rx * D2R, (st.ry + st.spin * st.time) * D2R, st.rz * D2R);
    o.holder.scale.setScalar(st.os);

    const cam = s.camera, yaw = st.cy * D2R, pit = st.cp * D2R;
    cam.fov = st.fov; cam.aspect = W / H; cam.updateProjectionMatrix();
    cam.position.set(st.cd * Math.sin(yaw) * Math.cos(pit), st.cd * Math.sin(pit), st.cd * Math.cos(yaw) * Math.cos(pit));
    cam.lookAt(0, 0, 0);

    if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false);
    renderer.render(s.scene, cam);
    return canvas;
  }

  return {
    frame, prepare,
    anims: id => (S.get(id)?.obj?.clips || []).map((a, i) => a.name || 'Animação ' + (i + 1)),
    error: id => S.get(id)?.err || '',
    drop: id => S.delete(id),
    shapes: Object.keys(SHAPES),
    lights: Object.keys(LIGHTS)
  };
}
