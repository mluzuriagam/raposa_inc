// Capibara vs. Cocodrilos — Isla Raposa
import * as THREE from "three";
import { Sky } from "three/addons/objects/Sky.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const $ = id => document.getElementById(id);
const esperarCuadro = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const azar = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const esTactil = "ontouchstart" in window || navigator.maxTouchPoints > 0;
if (esTactil) document.body.classList.add("tactil");

// =====================================================================
// Perfil y guardado (en el dispositivo)
// =====================================================================
const leer = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? def; } catch (e) { return def; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const borrar = k => { try { localStorage.removeItem(k); } catch (e) {} };
const movilChico = esTactil && Math.min(innerWidth, innerHeight) < 900;
const perfil = Object.assign({
  nombre: "", record: 0, oleadaMax: 0, bajas: 0, partidas: 0,
  calidad: movilChico ? "media" : "alta", sens: 1, sonido: 1,
}, leer("capiPerfil", {}));
if (!perfil.id) perfil.id = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const guardarPerfil = () => escribir("capiPerfil", perfil);
guardarPerfil();
const CAL = {
  baja:  { px: 1, sombra: 1024, pasto: 3500, flores: 300, arboles: 40, bloom: false, terr: 120 },
  media: { px: Math.min(devicePixelRatio, 1.4), sombra: 1024, pasto: 9000, flores: 600, arboles: 60, bloom: false, terr: 170 },
  alta:  { px: Math.min(devicePixelRatio, 2), sombra: 2048, pasto: 22000, flores: 1100, arboles: 75, bloom: true, terr: 220 },
}[perfil.calidad] || null;
const CALIDAD_ARRANQUE = perfil.calidad;
const Q = CAL || { px: 1, sombra: 1024, pasto: 9000, flores: 600, arboles: 60, bloom: false, terr: 170 };

// Paso de carga
let pasoN = 0;
const PASOS = 9;
async function paso(txt) {
  pasoN++;
  $("carga-paso").textContent = txt;
  $("carga-relleno").style.width = Math.round(pasoN / PASOS * 100) + "%";
  if (pasoN % 3 === 0) $("carga-tip").textContent = __tips[Math.floor(Math.random() * __tips.length)];
  await esperarCuadro();
}

// =====================================================================
// Ruido y terreno
// =====================================================================
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function ruidoV(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, o = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * ruidoV(x * f, z * f); n += a; f *= 2; a *= 0.5; } return s / n; }
const R = 72;
function altura(x, z) {
  const d = Math.hypot(x, z) / R;
  const isla = 1 - suave(0.55, 1.0, d + (fbm(x * 0.05, z * 0.05, 2) - 0.5) * 0.12);
  const colinas = Math.pow(fbm(x * 0.03 + 10, z * 0.03 + 10), 1.7) * 13 * (0.2 + 0.8 * suave(0.12, 0.45, d));
  return isla * (1.1 + colinas) - (1 - isla) * 6 + (ruidoV(x * 0.35, z * 0.35) - 0.5) * 0.22;
}

// Texturas procedurales que se repiten sin costuras
function campoRepetible(tam, periodo, octavas, fx = 1, fy = 1, sem = 0) {
  const h = new Float32Array(tam * tam);
  const hs = (x, y, p) => hash(((x % p) + p) % p + sem * 17.3, ((y % p) + p) % p - sem * 9.1);
  const vn = (x, y, p) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hs(xi, yi, p), b = hs(xi + 1, yi, p), c = hs(xi, yi + 1, p), d = hs(xi + 1, yi + 1, p);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    let s = 0, a = 0.5, n = 0;
    for (let o = 0; o < octavas; o++) {
      const f = 1 << o, px = periodo * fx * f, py = periodo * fy * f;
      s += a * vn(x / tam * px, y / tam * py, Math.max(px, py)); n += a; a *= 0.5;
    }
    h[y * tam + x] = s / n;
  }
  return h;
}
function celdas(tam, n) {
  const pts = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pts.push([(i + Math.random()) / n, (j + Math.random()) / n]);
  const h = new Float32Array(tam * tam);
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    const u = x / tam, v = y / tam; let m = 9;
    const ci = Math.floor(u * n), cj = Math.floor(v * n);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = ((ci + di) % n + n) % n, jj = ((cj + dj) % n + n) % n, p = pts[jj * n + ii];
      const px = p[0] + Math.floor((ci + di) / n) * 1 + (ci + di < 0 ? 0 : 0), py = p[1];
      let dx = Math.abs(u - (p[0] + (ci + di - ii) / n)), dy = Math.abs(v - (p[1] + (cj + dj - jj) / n));
      m = Math.min(m, Math.hypot(dx, dy) * n);
    }
    h[y * tam + x] = 1 - Math.min(1, m);
  }
  return h;
}
function texNormal(h, tam, fuerza, rep) {
  const c = document.createElement("canvas"); c.width = c.height = tam;
  const ctx = c.getContext("2d"), img = ctx.createImageData(tam, tam);
  const H = (x, y) => h[((y + tam) % tam) * tam + ((x + tam) % tam)];
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    let nx = (H(x - 1, y) - H(x + 1, y)) * fuerza, ny = (H(x, y - 1) - H(x, y + 1)) * fuerza, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * tam + x) * 4;
    img.data[i] = (nx * 0.5 + 0.5) * 255; img.data[i + 1] = (ny * 0.5 + 0.5) * 255; img.data[i + 2] = (nz * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.NoColorSpace;
  return t;
}
function texColor(tam, fn, rep = 1) {
  const c = document.createElement("canvas"); c.width = c.height = tam;
  const ctx = c.getContext("2d"), img = ctx.createImageData(tam, tam);
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    const [r, g, b] = fn(x, y), i = (y * tam + x) * 4;
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// =====================================================================
// Escena
// =====================================================================
let renderer, scene, camera, compositor, sol, luzExplosion, terreno, agua, aguaBase, nubes;
let capi, cuerpoCapi, patas = [], lanzadores = [], lanzadorG;
const obstaculos = [];
const uTiempo = { value: 0 };
let texAgua;
const MAT = {};

async function construir() {
  await paso("Encendiendo el motor gráfico…");
  renderer = new THREE.WebGLRenderer({ antialias: perfil.calidad !== "baja", powerPreference: "high-performance" });
  renderer.setPixelRatio(Q.px);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.62;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = perfil.calidad === "baja" ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  document.body.prepend(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(esTactil ? 66 : 60, innerWidth / innerHeight, 0.1, 6000);

  await paso("Pintando el atardecer…");
  const sky = new Sky();
  sky.scale.setScalar(4500);
  const u = sky.material.uniforms;
  u.turbidity.value = 8; u.rayleigh.value = 2.4; u.mieCoefficient.value = 0.006; u.mieDirectionalG.value = 0.86;
  const elev = THREE.MathUtils.degToRad(8), azim = THREE.MathUtils.degToRad(215);
  const dirSol = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - elev, azim);
  u.sunPosition.value.copy(dirSol);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const escenaCielo = new THREE.Scene(); escenaCielo.add(sky);
  scene.environment = pmrem.fromScene(escenaCielo, 0, 0.1, 5000).texture;
  scene.add(sky);
  scene.fog = new THREE.FogExp2(0xd2b8a6, 0.0033);

  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x5a5530, 0.5));
  sol = new THREE.DirectionalLight(0xffbf80, 3.6);
  sol.userData.dir = dirSol.clone();
  sol.castShadow = true;
  sol.shadow.mapSize.set(Q.sombra, Q.sombra);
  Object.assign(sol.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 220 });
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.05;
  scene.add(sol, sol.target);
  luzExplosion = new THREE.PointLight(0xff8a3d, 0, 30, 2);
  scene.add(luzExplosion);

  // Nubes suaves
  const matNube = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92, fog: false, emissive: 0xffb48a, emissiveIntensity: 0.25 });
  const geoNube = new THREE.IcosahedronGeometry(1, 2);
  nubes = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const n = new THREE.Group(), ang = azar(0, Math.PI * 2), dist = azar(500, 1200);
    for (let k = 0; k < 7; k++) {
      const b = new THREE.Mesh(geoNube, matNube);
      b.position.set(azar(-60, 60), azar(-8, 10), azar(-25, 25));
      b.scale.set(azar(25, 45), azar(12, 20), azar(18, 30));
      n.add(b);
    }
    n.position.set(Math.cos(ang) * dist, azar(180, 320), Math.sin(ang) * dist);
    nubes.add(n);
  }
  scene.add(nubes);

  await paso("Generando texturas…");
  const T = 256;
  const hDet = campoRepetible(T, 8, 5);
  MAT.detNormal = texNormal(hDet, T, 2.2, 60);
  const detColor = texColor(T, (x, y) => { const v = 200 + hDet[y * T + x] * 55; return [v, v, v]; }, 60);
  texAgua = texNormal(campoRepetible(T, 6, 4, 1, 1, 3), T, 3.2, 40);
  MAT.pelo = texNormal(campoRepetible(128, 4, 3, 2, 12, 5), 128, 2.5, 2);
  MAT.escamas = texNormal(celdas(128, 10), 128, 6, 3);
  const hRoca = campoRepetible(128, 4, 5, 1, 1, 7);
  MAT.rocaN = texNormal(hRoca, 128, 4, 2);
  MAT.corteza = texNormal(campoRepetible(128, 3, 4, 8, 1, 9), 128, 4, 1);
  MAT.hojas = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const x = c.getContext("2d");
    for (let i = 0; i < 260; i++) {
      const px = azar(10, 246), py = azar(10, 246), l = azar(12, 26), a = azar(0, Math.PI * 2);
      x.save(); x.translate(px, py); x.rotate(a);
      const v = Math.floor(azar(150, 255));
      x.fillStyle = `rgb(${Math.floor(v * 0.75)},${v},${Math.floor(v * 0.55)})`;
      x.beginPath(); x.ellipse(0, 0, l, l * 0.38, 0, 0, Math.PI * 2); x.fill();
      x.strokeStyle = "rgba(40,60,20,.35)"; x.lineWidth = 1; x.beginPath(); x.moveTo(-l, 0); x.lineTo(l, 0); x.stroke();
      x.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  })();
  MAT.sandia = texColor(128, (x, y) => {
    const s = Math.sin(x / 128 * Math.PI * 2 * 9 + Math.sin(y / 128 * Math.PI * 4) * 0.9) * 0.5 + 0.5;
    return s > 0.55 ? [30, 90, 30] : [90, 160, 60];
  });

  await paso("Levantando la isla…");
  const seg = Q.terr;
  const geoT = new THREE.PlaneGeometry(260, 260, seg, seg);
  geoT.rotateX(-Math.PI / 2);
  const pos = geoT.attributes.position, colores = new Float32Array(pos.count * 3);
  const c = new THREE.Color(), arena = new THREE.Color(0xd8c08a), arenaMojada = new THREE.Color(0x9a8257), fondo = new THREE.Color(0x6f6a50);
  const p1 = new THREE.Color(0x3f6e24), p2 = new THREE.Color(0x7a9b3a), seco = new THREE.Color(0x9a9550), roca = new THREE.Color(0x7d7868);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = altura(x, z);
    pos.setY(i, y);
    c.copy(p1).lerp(p2, fbm(x * 0.06, z * 0.06, 3)).lerp(seco, suave(0.6, 0.85, fbm(x * 0.02 + 5, z * 0.02, 3)) * 0.6);
    if (y < 0.9) c.lerp(arena, 1 - suave(0.35, 0.9, y));
    if (y < 0.15) c.copy(arenaMojada).lerp(arena, suave(-0.4, 0.15, y));
    if (y < -0.4) c.copy(fondo).lerp(arenaMojada, suave(-4, -0.4, y));
    if (y > 7.5) c.lerp(roca, suave(7.5, 11, y));
    colores.set([c.r, c.g, c.b], i * 3);
  }
  geoT.setAttribute("color", new THREE.BufferAttribute(colores, 3));
  geoT.computeVertexNormals();
  terreno = new THREE.Mesh(geoT, new THREE.MeshStandardMaterial({ vertexColors: true, map: detColor, normalMap: MAT.detNormal, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.96, envMapIntensity: 0.6 }));
  terreno.receiveShadow = true;
  scene.add(terreno);

  const geoA = new THREE.PlaneGeometry(1600, 1600, 90, 90);
  geoA.rotateX(-Math.PI / 2);
  agua = new THREE.Mesh(geoA, new THREE.MeshPhysicalMaterial({
    color: 0x0b4e60, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.9,
    normalMap: texAgua, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 1.3, clearcoat: 0.6, clearcoatRoughness: 0.15,
  }));
  agua.receiveShadow = true;
  scene.add(agua);
  aguaBase = Float32Array.from(geoA.attributes.position.array);

  await paso("Plantando palmeras y árboles…");
  vegetacion();
  await paso("Sembrando pasto…");
  pastoYFlores();
  await paso("Despertando a la capibara…");
  crearCapibara();
  await paso("Compilando efectos de luz…");
  if (Q.bloom) {
    compositor = new EffectComposer(renderer);
    compositor.setPixelRatio(Q.px);
    compositor.addPass(new RenderPass(scene, camera));
    compositor.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.22, 0.5, 0.97));
    compositor.addPass(new OutputPass());
  }
  // Precalentar materiales de proyectiles y enemigos para evitar tirones la primera vez
  const precalentar = new THREE.Group();
  ARMAS.forEach(a => precalentar.add(crearProyectil(a.id)));
  const cc = crearCoco(false); precalentar.add(cc.g); scene.remove(cc.g);
  precalentar.add(new THREE.Mesh(geoNaranja, MAT.naranja), crearCaja());
  scene.add(precalentar); precalentar.position.set(0, -50, 0);
  camera.position.set(40, 25, 40); camera.lookAt(0, 0, 0);
  renderer.compile(scene, camera);
  scene.remove(precalentar);
  await paso("¡Listo!");
}

// ---------------- Vegetación ----------------
function vegetacion() {
  const lotes = {};
  const lote = (n, m, col = null) => (lotes[n] ||= []).push({ m, col });
  const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  function puntoLibre(minH, maxH, sep, radioMax = R * 0.9) {
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radioMax;
      const x = Math.cos(a) * r, z = Math.sin(a) * r, h = altura(x, z);
      if (h < minH || h > maxH || Math.hypot(x, z) < 10) continue;
      if (obstaculos.every(o => Math.hypot(o.x - x, o.z - z) > o.r + sep)) return { x, z, h };
    }
    return null;
  }
  for (let i = 0; i < Q.arboles; i++) {
    const p = puntoLibre(1.3, 11, 4); if (!p) continue;
    const s = azar(0.85, 1.5);
    lote("tronco", M(p.x, p.h + 1.6 * s, p.z, azar(-.06, .06), azar(0, 6), azar(-.06, .06), s));
    const nC = 5 + Math.floor(Math.random() * 3);
    for (let k = 0; k < nC; k++) {
      const a = k / nC * Math.PI * 2, r = k === 0 ? 0 : azar(0.8, 1.5);
      lote("copa", M(p.x + Math.cos(a) * r * s, p.h + (k === 0 ? 4.8 : azar(3.4, 4.5)) * s, p.z + Math.sin(a) * r * s, azar(0, 6), azar(0, 6), 0, s * azar(1.1, 1.6), s * azar(0.9, 1.3), s * azar(1.1, 1.6)),
        new THREE.Color().setHSL(azar(0.2, 0.27), azar(0.35, 0.55), azar(0.3, 0.42)));
    }
    obstaculos.push({ x: p.x, z: p.z, r: 0.55 * s });
    for (let k = 0; k < 2; k++) {
      const bx = p.x + azar(-2.5, 2.5), bz = p.z + azar(-2.5, 2.5);
      lote("arbusto", M(bx, altura(bx, bz) + 0.2, bz, 0, azar(0, 6), 0, azar(0.5, 0.9), azar(0.4, 0.7), azar(0.5, 0.9)), new THREE.Color().setHSL(azar(0.22, 0.3), 0.5, azar(0.17, 0.25)));
    }
  }
  for (let i = 0; i < Math.round(Q.arboles * 0.55); i++) {
    const p = puntoLibre(0.35, 2.4, 3, R * 0.95); if (!p) continue;
    const s = azar(0.9, 1.3), P = M(p.x, p.h, p.z, 0, azar(0, 6), 0, s);
    for (let k = 0; k < 8; k++) lote("palmaT", P.clone().multiply(M(0.025 * k * k, 0.3 + k * 0.6, 0, 0, 0, -0.04 * k)));
    const top = M(1.6, 4.95, 0);
    for (let k = 0; k < 9; k++) lote("hoja", P.clone().multiply(top).multiply(M(0, 0, 0, 0, k * Math.PI * 2 / 9 + azar(-.2, .2), 0)).multiply(M(0, 0, 0, azar(0.3, 0.65), 0, 0)).multiply(M(0, 0, 1.3)),
      new THREE.Color().setHSL(azar(0.22, 0.28), 0.55, azar(0.2, 0.3)));
    for (let k = 0; k < 4; k++) lote("coco", P.clone().multiply(M(1.6 + Math.cos(k * 1.6) * 0.25, 4.7, Math.sin(k * 1.6) * 0.25)));
    obstaculos.push({ x: p.x, z: p.z, r: 0.45 * s });
  }
  for (let i = 0; i < 45; i++) {
    const p = puntoLibre(-0.6, 14, 2, R * 0.98); if (!p) continue;
    const s = azar(0.5, 1.8);
    lote("roca", M(p.x, p.h + 0.1 * s, p.z, azar(0, 6), azar(0, 6), azar(0, 6), s * azar(1, 1.5), s * azar(0.55, 0.85), s * azar(0.9, 1.4)), new THREE.Color().setHSL(0.08, 0.07, azar(0.2, 0.3)));
    obstaculos.push({ x: p.x, z: p.z, r: s * 1.1 });
  }
  const bulto = (det, amp, sem) => {
    const g = new THREE.IcosahedronGeometry(1, det), ps = g.attributes.position, v = new THREE.Vector3();
    const mapa = new Map();
    for (let i = 0; i < ps.count; i++) {
      v.fromBufferAttribute(ps, i); const k = v.toArray().map(n => n.toFixed(3)).join();
      if (!mapa.has(k)) mapa.set(k, 1 + (fbm(v.x * 1.7 + sem, v.y * 1.7 + v.z * 1.3, 3) - 0.5) * amp);
      v.multiplyScalar(mapa.get(k)); ps.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); return g;
  };
  const crear = (n, geo, mat, sombra = true) => {
    const arr = lotes[n] || []; if (!arr.length) return;
    const im = new THREE.InstancedMesh(geo, mat, arr.length);
    arr.forEach((it, i) => { im.setMatrixAt(i, it.m); if (it.col) im.setColorAt(i, it.col); });
    im.castShadow = sombra; im.receiveShadow = true; scene.add(im);
  };
  crear("tronco", new THREE.CylinderGeometry(0.2, 0.36, 3.2, 9), new THREE.MeshStandardMaterial({ color: 0x5b4030, roughness: 1, normalMap: MAT.corteza }));
  const tarjetas = [];
  const nT = perfil.calidad === "baja" ? 14 : 26;
  for (let k = 0; k < nT; k++) {
    const q = new THREE.PlaneGeometry(1.15, 1.15);
    const v = new THREE.Vector3().randomDirection().multiplyScalar(Math.cbrt(Math.random()) * 0.75);
    q.lookAt(new THREE.Vector3().randomDirection());
    q.translate(v.x, v.y * 0.8, v.z);
    // normales hacia afuera para que la copa se ilumine como un volumen
    const n = q.attributes.normal, ps = q.attributes.position;
    for (let i = 0; i < n.count; i++) { const o = new THREE.Vector3().fromBufferAttribute(ps, i).normalize(); n.setXYZ(i, o.x, o.y + 0.3, o.z); }
    tarjetas.push(q);
  }
  crear("copa", mergeGeometries([...tarjetas]), new THREE.MeshStandardMaterial({ color: 0xffffff, map: MAT.hojas, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, envMapIntensity: 0.45 }));
  lotes.nucleo = lotes.copa.map(it => ({ m: it.m, col: it.col.clone().multiplyScalar(0.55) }));
  crear("nucleo", bulto(1, 0.4, 1).scale(0.6, 0.52, 0.6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, envMapIntensity: 0.3 }));
  crear("arbusto", bulto(1, 0.6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, envMapIntensity: 0.4 }));
  crear("palmaT", new THREE.CylinderGeometry(0.16, 0.21, 0.66, 9), new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 1, normalMap: MAT.corteza }));
  const gh = new THREE.BoxGeometry(0.7, 0.03, 2.7, 3, 1, 8), ph = gh.attributes.position;
  for (let i = 0; i < ph.count; i++) { const z = ph.getZ(i), x = ph.getX(i); ph.setY(i, ph.getY(i) - z * z * 0.08 - Math.abs(x) * 0.25); ph.setX(i, x * (1 - Math.abs(z) / 1.7)); }
  gh.computeVertexNormals();
  crear("hoja", gh, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide, envMapIntensity: 0.5 }));
  crear("coco", new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshStandardMaterial({ color: 0x4a3018, roughness: 0.9 }));
  crear("roca", bulto(2, 0.5, 9), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, normalMap: MAT.rocaN, envMapIntensity: 0.45 }));
}

function materialViento(opts) {
  const m = new THREE.MeshStandardMaterial(opts);
  m.onBeforeCompile = sh => {
    sh.uniforms.uTiempo = uTiempo;
    sh.vertexShader = "uniform float uTiempo;\n" + sh.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nfloat fase = instanceMatrix[3][0]*0.31 + instanceMatrix[3][2]*0.23;\nfloat ondaV = sin(uTiempo*1.9 + fase) + 0.4*sin(uTiempo*3.7 + fase*1.7);\ntransformed.x += ondaV*0.12*position.y*position.y; transformed.z += ondaV*0.06*position.y*position.y;");
  };
  return m;
}
function pastoYFlores() {
  // Mata de 4 hojas curvas con degradado de color de la base a la punta
  const hojas = [];
  for (let k = 0; k < 4; k++) {
    const g = new THREE.BufferGeometry(), w = 0.055, h = azar(0.6, 0.9), cu = azar(0.08, 0.18);
    g.setAttribute("position", new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * .6, h * .5, cu * .4, w * .6, h * .5, cu * .4, 0, h, cu], 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0.3, 0, 1, 0.3, 0, 1, 0.3, 0, 1, 0.3, 0, 1, 0.3], 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute([.35, .35, .35, .35, .35, .35, .75, .75, .75, .75, .75, .75, 1.1, 1.1, 1.0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    g.rotateY(k * Math.PI / 2 + azar(-.4, .4)); g.translate(azar(-.08, .08), 0, azar(-.08, .08));
    hojas.push(g);
  }
  const geoMata = mergeGeometries(hojas);
  const pasto = new THREE.InstancedMesh(geoMata, materialViento({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.5 }), Q.pasto);
  const geoFlor = new THREE.SphereGeometry(0.07, 6, 4); geoFlor.translate(0, 0.55, 0);
  const flores = new THREE.InstancedMesh(geoFlor, materialViento({ roughness: 0.5 }), Q.flores);
  const tonos = [0xff5c9a, 0xffffff, 0xffd23d, 0xb48cff, 0xff7a3d];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  let ip = 0, ifl = 0, n = 0;
  while ((ip < Q.pasto || ifl < Q.flores) && n++ < Q.pasto * 6) {
    const a = Math.random() * Math.PI * 2, r = Math.pow(Math.random(), 0.65) * R * 0.92;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, h = altura(x, z);
    if (h < 0.75 || h > 8) continue;
    if (fbm(x * 0.08 + 3, z * 0.08, 2) < 0.38 && Math.random() < 0.7) continue;
    if (ifl < Q.flores && Math.random() < 0.06) {
      m4.compose(v.set(x, h, z), q.identity(), s.setScalar(azar(0.8, 1.3)));
      flores.setMatrixAt(ifl, m4); flores.setColorAt(ifl++, new THREE.Color(tonos[Math.floor(Math.random() * tonos.length)]));
    } else if (ip < Q.pasto) {
      m4.compose(v.set(x, h - 0.04, z), q.setFromEuler(e.set(azar(-.2, .2), azar(0, 6), azar(-.2, .2))), s.set(azar(0.8, 1.3), azar(0.7, 1.5), azar(0.8, 1.3)));
      pasto.setMatrixAt(ip, m4);
      pasto.setColorAt(ip++, new THREE.Color().setHSL(azar(0.2, 0.27), azar(0.45, 0.6), azar(0.2, 0.32)));
    }
  }
  pasto.count = ip; flores.count = ifl;
  pasto.receiveShadow = flores.receiveShadow = true;
  scene.add(pasto, flores);
}

// ---------------- Capibara ----------------
function crearCapibara() {
  const pelo = new THREE.MeshPhysicalMaterial({ color: 0x8b5a35, roughness: 0.9, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xe0a870), normalMap: MAT.pelo, normalScale: new THREE.Vector2(0.6, 0.6) });
  const peloO = new THREE.MeshPhysicalMaterial({ color: 0x5e3b22, roughness: 0.95, sheen: 0.8, sheenColor: new THREE.Color(0xa87a50), normalMap: MAT.pelo });
  const nariz = new THREE.MeshPhysicalMaterial({ color: 0x2b1d16, roughness: 0.45, clearcoat: 0.6 });
  const ojo = new THREE.MeshPhysicalMaterial({ color: 0x0a0806, roughness: 0.05, clearcoat: 1 });
  const esf = new THREE.SphereGeometry(1, 40, 28);
  const parte = (mat, x, y, z, sx, sy, sz, rx = 0) => { const m = new THREE.Mesh(esf, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.x = rx; return m; };
  capi = new THREE.Group();
  cuerpoCapi = parte(pelo, 0, 0.92, 0, 0.6, 0.56, 0.92);
  capi.add(cuerpoCapi,
    parte(pelo, 0, 0.88, -0.45, 0.58, 0.55, 0.55),
    parte(pelo, 0, 1.08, 0.55, 0.46, 0.46, 0.5),
    parte(pelo, 0, 1.28, 0.98, 0.33, 0.35, 0.46, 0.25),
    parte(peloO, 0, 1.13, 1.33, 0.28, 0.25, 0.28),
    parte(nariz, 0, 1.2, 1.56, 0.15, 0.07, 0.07),
  );
  for (const l of [-1, 1]) {
    capi.add(parte(ojo, 0.24 * l, 1.4, 1.17, 0.065, 0.065, 0.065), parte(peloO, 0.24 * l, 1.58, 0.82, 0.11, 0.12, 0.055));
  }
  [[0.33, 0.5], [-0.33, 0.5], [0.33, -0.48], [-0.33, -0.48]].forEach(([x, z]) => {
    const piv = new THREE.Group(); piv.position.set(x, 0.62, z);
    const pata = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.38, 6, 12), peloO); pata.position.y = -0.31;
    piv.add(pata); capi.add(piv); patas.push(piv);
  });
  // Modelos de armas sobre la espalda
  lanzadorG = new THREE.Group();
  lanzadorG.position.set(0, 1.62, 0.1); lanzadorG.rotation.x = -0.1;
  const metal = (c, r = 0.35) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.75 });
  const cil = (r1, r2, l, mat, z = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l, 20), mat); m.rotation.x = Math.PI / 2; m.position.z = z; return m; };
  const soporte = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.45), new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.7 }));
  soporte.position.y = -0.18; lanzadorG.add(soporte);
  const mods = [
    () => { const g = new THREE.Group(); g.add(cil(0.15, 0.17, 1.0, metal(0x2e5b45)), cil(0.19, 0.19, 0.1, metal(0xf2c230, 0.2), 0.48)); return g; },
    () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const b = cil(0.05, 0.05, 1.1, metal(0x333338)); b.position.set(Math.cos(i * 2.1) * 0.08, Math.sin(i * 2.1) * 0.08, 0.1); g.add(b); }
            const tambor = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.2, 16), metal(0x6b4a2f, 0.6)); tambor.rotation.z = Math.PI / 2; tambor.position.set(0, -0.05, -0.25); g.add(tambor); g.userData.giro = g; return g; },
    () => { const g = new THREE.Group(); [-0.09, 0.09].forEach(x => { const b = cil(0.08, 0.08, 1.0, metal(0x55402a, 0.5)); b.position.x = x; g.add(b); }); g.add(cil(0.2, 0.2, 0.3, metal(0xd9a530, 0.3), -0.3)); return g; },
    () => { const g = new THREE.Group(); g.add(cil(0.24, 0.24, 1.3, metal(0x3d4a2a, 0.5)), cil(0.3, 0.26, 0.2, metal(0xc0392b, 0.4), 0.65), cil(0.28, 0.28, 0.15, metal(0x222222), -0.6)); return g; },
  ];
  mods.forEach((f, i) => { const g = f(); const boca = new THREE.Object3D(); boca.position.z = i === 3 ? 0.8 : 0.62; g.add(boca); g.userData.boca = boca; g.visible = i === 0; lanzadorG.add(g); lanzadores.push(g); });
  capi.add(lanzadorG);
  capi.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  scene.add(capi);
}

// ---------------- Cocodrilos ----------------
const geoC = {};
function crearCoco(jefe) {
  if (!geoC.cuerpo) Object.assign(geoC, {
    cuerpo: new THREE.SphereGeometry(1, 28, 16), escama: new THREE.ConeGeometry(0.08, 0.2, 5),
    cabeza: new THREE.BoxGeometry(0.72, 0.34, 0.8, 2, 2, 2), mandS: new THREE.BoxGeometry(0.5, 0.18, 1.05, 2, 1, 3), mandI: new THREE.BoxGeometry(0.46, 0.11, 1.0),
    diente: new THREE.ConeGeometry(0.03, 0.1, 5), ojo: new THREE.SphereGeometry(0.1, 14, 10), pupila: new THREE.BoxGeometry(0.02, 0.11, 0.03),
    cola: new THREE.ConeGeometry(0.36, 1.0, 12), pata: new THREE.CapsuleGeometry(0.1, 0.3, 4, 8),
  });
  const tono = jefe ? 0x2f3b1c : new THREE.Color().setHSL(azar(0.18, 0.24), 0.42, azar(0.16, 0.22)).getHex();
  const piel = new THREE.MeshStandardMaterial({ color: tono, roughness: 0.6, normalMap: MAT.escamas, normalScale: new THREE.Vector2(1.2, 1.2), emissive: 0xff2020, emissiveIntensity: 0 });
  const vientre = new THREE.MeshStandardMaterial({ color: new THREE.Color(tono).lerp(new THREE.Color(0xc9b77a), 0.45), roughness: 0.7, emissive: 0xff2020, emissiveIntensity: 0 });
  const oscura = new THREE.MeshStandardMaterial({ color: new THREE.Color(tono).multiplyScalar(0.6), roughness: 0.7, emissive: 0xff2020, emissiveIntensity: 0 });
  MAT.diente ||= new THREE.MeshStandardMaterial({ color: 0xf2ecd6, roughness: 0.4 });
  MAT.ojoC ||= new THREE.MeshPhysicalMaterial({ color: 0xe0b020, roughness: 0.1, clearcoat: 1, emissive: 0x553300, emissiveIntensity: 0.5 });
  MAT.pupila ||= new THREE.MeshStandardMaterial({ color: 0x050505 });
  const g = new THREE.Group(), cuerpo = new THREE.Group();
  const c = new THREE.Mesh(geoC.cuerpo, piel); c.scale.set(0.5, 0.27, 1.25); c.position.y = 0.4;
  const v = new THREE.Mesh(geoC.cuerpo, vientre); v.scale.set(0.46, 0.18, 1.15); v.position.y = 0.3;
  cuerpo.add(c, v);
  for (let i = 0; i < 10; i++) for (const l of [-1, 0, 1]) {
    if (l === 0 && i % 2) continue;
    const e = new THREE.Mesh(geoC.escama, oscura); e.position.set(0.16 * l, 0.63 - Math.abs(l) * 0.03, -1.0 + i * 0.22); cuerpo.add(e);
  }
  const cab = new THREE.Mesh(geoC.cabeza, piel); cab.position.set(0, 0.5, 1.35);
  const mS = new THREE.Mesh(geoC.mandS, piel); mS.position.set(0, 0.5, 2.1);
  const mandI = new THREE.Group(); mandI.position.set(0, 0.37, 1.62);
  const mI = new THREE.Mesh(geoC.mandI, vientre); mI.position.z = 0.48; mandI.add(mI);
  for (let i = 0; i < 6; i++) for (const l of [-1, 1]) {
    const d = new THREE.Mesh(geoC.diente, MAT.diente); d.rotation.x = Math.PI; d.position.set(0.22 * l, 0.37, 1.7 + i * 0.15); g.add(d);
    const d2 = new THREE.Mesh(geoC.diente, MAT.diente); d2.position.set(0.2 * l, 0.1, 0.15 + i * 0.15); mandI.add(d2);
  }
  for (const l of [-1, 1]) {
    const o = new THREE.Mesh(geoC.ojo, MAT.ojoC); o.position.set(0.23 * l, 0.72, 1.25); g.add(o);
    const pu = new THREE.Mesh(geoC.pupila, MAT.pupila); pu.position.set(0.23 * l, 0.73, 1.345); g.add(pu);
  }
  const colaSeg = []; let padre = cuerpo;
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Group(); s.position.set(0, i === 0 ? 0.4 : 0, i === 0 ? -1.15 : -0.62);
    const m = new THREE.Mesh(geoC.cola, piel); m.rotation.x = -Math.PI / 2; const k = 1 - i * 0.22; m.scale.set(k, k * 0.9, 0.5 * k); m.position.z = -0.35;
    s.add(m); padre.add(s); padre = s; colaSeg.push(s);
  }
  const patasC = [];
  [[0.48, 0.6], [-0.48, 0.6], [0.48, -0.6], [-0.48, -0.6]].forEach(([x, z]) => {
    const p = new THREE.Mesh(geoC.pata, oscura); p.position.set(x, 0.18, z); p.rotation.z = Math.sign(x) * 1.1; cuerpo.add(p); patasC.push(p);
  });
  g.add(cuerpo, cab, mS, mandI);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  const esc = jefe ? 2.1 : azar(0.85, 1.12);
  g.scale.setScalar(esc);
  scene.add(g);
  return { g, mandI, colaSeg, patasC, mats: [piel, vientre, oscura], esc, jefe };
}

// ---------------- Armas y proyectiles ----------------
const ARMAS = [
  { id: "banana", nombre: "Lanzabananas", icono: "🍌", cad: 0.2, vel: 34, grav: 9, dmg: 1, n: 1, disp: 0.01, inf: true },
  { id: "coco", nombre: "Ametralladora de cocos", icono: "🥥", cad: 0.075, vel: 50, grav: 3, dmg: 0.45, n: 1, disp: 0.035, max: 400, ini: 150 },
  { id: "pina", nombre: "Escopeta de piñas", icono: "🍍", cad: 0.75, vel: 36, grav: 6, dmg: 0.75, n: 7, disp: 0.11, max: 60, ini: 20 },
  { id: "sandia", nombre: "Bazuca de sandías", icono: "🍉", cad: 1.2, vel: 27, grav: 9, dmg: 5, n: 1, disp: 0, max: 15, ini: 5, radio: 5 },
];
const geoNaranja = new THREE.SphereGeometry(0.36, 20, 14);
MAT.naranja = new THREE.MeshPhysicalMaterial({ color: 0xff7a10, roughness: 0.5, clearcoat: 0.4 });
const geoP = {};
function crearProyectil(id) {
  if (!geoP.banana) {
    Object.assign(geoP, {
      banana: new THREE.TorusGeometry(0.3, 0.085, 10, 18, Math.PI * 0.85), punta: new THREE.SphereGeometry(0.06, 6, 4),
      coco: new THREE.SphereGeometry(0.15, 12, 8), pina: new THREE.SphereGeometry(0.13, 10, 8), copete: new THREE.ConeGeometry(0.07, 0.16, 6),
      sandia: new THREE.SphereGeometry(0.34, 20, 14),
    });
    Object.assign(MAT, {
      banana: new THREE.MeshPhysicalMaterial({ color: 0xf5cf2a, roughness: 0.45, clearcoat: 0.3 }), puntaB: new THREE.MeshStandardMaterial({ color: 0x4a3518 }),
      coco: new THREE.MeshStandardMaterial({ color: 0x4a3018, roughness: 1, normalMap: MAT.rocaN }),
      pina: new THREE.MeshStandardMaterial({ color: 0xe0a020, roughness: 0.7, normalMap: MAT.escamas }), copete: new THREE.MeshStandardMaterial({ color: 0x2f7a2a }),
      sandiaM: new THREE.MeshPhysicalMaterial({ map: MAT.sandia, roughness: 0.35, clearcoat: 0.5 }),
    });
  }
  const g = new THREE.Group();
  if (id === "banana") {
    const a = Math.PI * 0.85, p2 = new THREE.Mesh(geoP.punta, MAT.puntaB); p2.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0);
    const p1 = new THREE.Mesh(geoP.punta, MAT.puntaB); p1.position.x = 0.3;
    g.add(new THREE.Mesh(geoP.banana, MAT.banana), p1, p2);
  } else if (id === "coco") g.add(new THREE.Mesh(geoP.coco, MAT.coco));
  else if (id === "pina") { const p = new THREE.Mesh(geoP.pina, MAT.pina); p.scale.y = 1.4; const c = new THREE.Mesh(geoP.copete, MAT.copete); c.position.y = 0.22; g.add(p, c); }
  else g.add(new THREE.Mesh(geoP.sandia, MAT.sandiaM));
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function crearCaja() {
  MAT.caja ||= new THREE.MeshStandardMaterial({ color: 0xa8743f, roughness: 0.8, normalMap: MAT.corteza });
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.6), MAT.caja); b.castShadow = true;
  const f1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), MAT.naranja); f1.position.set(-0.15, 0.3, 0);
  const f2 = new THREE.Mesh(geoP.coco, MAT.coco); f2.position.set(0.18, 0.3, 0.05);
  g.add(b, f1, f2);
  return g;
}

// =====================================================================
// Partículas
// =====================================================================
const NP = 1200, pPos = new Float32Array(NP * 3).fill(-999), pCol = new Float32Array(NP * 3), pVel = new Float32Array(NP * 3), pVida = new Float32Array(NP);
let geoPart;
function iniciarParticulas() {
  geoPart = new THREE.BufferGeometry();
  geoPart.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  geoPart.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const x = c.getContext("2d"), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,.8)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(geoPart, new THREE.PointsMaterial({ size: 0.3, vertexColors: true, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  pts.frustumCulled = false; scene.add(pts);
}
let pSig = 0;
const tmpC = new THREE.Color();
function chispas(p, color, n, vel = 5, arriba = 4) {
  tmpC.set(color);
  for (let k = 0; k < n; k++) {
    const i = pSig; pSig = (pSig + 1) % NP;
    pPos.set([p.x, p.y, p.z], i * 3);
    pVel.set([azar(-vel, vel), azar(0.5, arriba + vel * 0.5), azar(-vel, vel)], i * 3);
    const v = azar(0.75, 1.2);
    pCol.set([tmpC.r * v, tmpC.g * v, tmpC.b * v], i * 3);
    pVida[i] = azar(0.4, 1.0);
  }
}
const destellos = [];
function explosion(p, radio) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.9, toneMapped: false }));
  m.position.copy(p); scene.add(m); destellos.push({ m, t: 0, radio });
  luzExplosion.position.copy(p); luzExplosion.intensity = 900;
  chispas(p, 0xff3d3d, 40, 7, 6); chispas(p, 0x2a8a2a, 30, 6, 5); chispas(p, 0xffe0a0, 20, 4, 6);
}

// =====================================================================
// Sonido sintetizado
// =====================================================================
let ac = null, ruidoBuf = null, oceano = null, maestro = null;
function iniciarAudio() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      maestro = ac.createGain(); maestro.connect(ac.destination);
      ruidoBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource(); src.buffer = ruidoBuf; src.loop = true;
      const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 380;
      oceano = ac.createGain(); oceano.gain.value = 0.05;
      src.connect(f).connect(oceano).connect(maestro); src.start();
    }
    maestro.gain.value = perfil.sonido ? 1 : 0;
    if (ac.state === "suspended") ac.resume();
  } catch (e) { ac = null; }
}
function tono(f1, f2, dur, tipo = "sine", vol = 0.15, retraso = 0) {
  if (!ac) return;
  const t = ac.currentTime + retraso, o = ac.createOscillator(), g = ac.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(maestro); o.start(t); o.stop(t + dur + 0.02);
}
function ruido(dur, vol, freq, q = 1, tipo = "bandpass") {
  if (!ac) return;
  const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = ruidoBuf; f.type = tipo; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f).connect(g).connect(maestro); s.start(t, Math.random()); s.stop(t + dur);
}
const sfx = {
  banana: () => { tono(520, 180, 0.12, "square", 0.04); ruido(0.08, 0.12, 1800, 0.8); },
  coco: () => { ruido(0.05, 0.18, 2600, 1.5); tono(180, 90, 0.05, "square", 0.03); },
  pina: () => { ruido(0.25, 0.4, 700, 0.6); tono(120, 50, 0.2, "sawtooth", 0.08); },
  sandia: () => { ruido(0.35, 0.3, 300, 0.5); tono(90, 40, 0.35, "sine", 0.25); },
  boom: () => { ruido(0.9, 0.7, 160, 0.4, "lowpass"); tono(70, 25, 0.8, "sine", 0.35); },
  golpe: () => { ruido(0.12, 0.25, 900, 1.2); tono(260, 90, 0.1, "triangle", 0.1); },
  muerte: () => { tono(300, 50, 0.5, "sawtooth", 0.07); ruido(0.4, 0.25, 400, 0.7); },
  herido: () => { tono(160, 60, 0.3, "sawtooth", 0.12); ruido(0.2, 0.3, 300, 1); },
  recoger: () => { [660, 880, 1320].forEach((f, i) => tono(f, f, 0.12, "sine", 0.1, i * 0.07)); },
  oleada: () => { [392, 523, 659, 784].forEach((f, i) => tono(f, f * 1.01, 0.25, "triangle", 0.1, i * 0.13)); },
  salto: () => tono(300, 600, 0.15, "sine", 0.07),
  mordida: () => { ruido(0.1, 0.4, 2500, 2); tono(120, 70, 0.1, "square", 0.07); },
  cambio: () => { tono(900, 1200, 0.06, "square", 0.04); tono(600, 600, 0.05, "square", 0.03, 0.06); },
  vacio: () => tono(200, 180, 0.06, "square", 0.04),
  splash: () => ruido(0.5, 0.15, 1200, 0.5, "highpass"),
  pajaro: () => { const f = azar(2200, 3200); tono(f, f * 1.3, 0.08, "sine", 0.025); tono(f * 1.2, f, 0.1, "sine", 0.02, 0.12); },
};

// =====================================================================
// Estado del juego
// =====================================================================
let estado = "carga"; // carga | menu | jugando | pausa | fin
let vida, puntos, oleada, porSalir, tSalida, tEntreOleadas, jefePendiente, armaSel, municion;
let velY = 0, enSuelo = true, pasoAnim = 0, tDisparo = 0, tInmune = 0, sacudida = 0, retroceso = 0, tPajaro = 3;
let enemigos = [], proyectiles = [], premios = [];
let yaw = 0, pitch = 0.3, disparando = false;
const teclas = {};
const hud = { vida: $("vida"), puntos: $("puntos"), oleada: $("oleada"), mira: $("mira"), banner: $("banner"), danio: $("danio"), jefe: $("jefe"), jefeVida: $("jefe-vida"), arma: $("arma"), armaNombre: $("arma-nombre") };

function mostrar(id, ver = true) { $(id).classList.toggle("oculto", !ver); }
function banner(t, s = "", dur = 2.2) {
  hud.banner.querySelector(".t").textContent = t; hud.banner.querySelector(".s").textContent = s;
  hud.banner.classList.add("ver"); clearTimeout(banner.t); banner.t = setTimeout(() => hud.banner.classList.remove("ver"), dur * 1000);
}
function pintarArmas() {
  hud.arma.innerHTML = "";
  ARMAS.forEach((a, i) => {
    const d = document.createElement("div");
    d.className = "ranura" + (i === armaSel ? " sel" : "") + (!a.inf && municion[i] <= 0 ? " vacia" : "");
    const b = document.createElement("b"); b.textContent = a.icono;
    const s = document.createElement("small"); s.textContent = a.inf ? "∞" : municion[i];
    d.append(b, s); hud.arma.append(d);
  });
}
function actualizarHud() {
  hud.vida.style.width = Math.max(0, vida) + "%";
  hud.vida.classList.toggle("baja", vida < 35);
  hud.puntos.textContent = puntos.toLocaleString("es");
  const vivos = enemigos.filter(e => e.vida > 0).length + porSalir + (jefePendiente ? 1 : 0);
  hud.oleada.textContent = `OLEADA ${oleada} · 🐊 ${vivos}`;
  const jefe = enemigos.find(e => e.jefe && e.vida > 0);
  hud.jefe.classList.toggle("oculto", !jefe);
  if (jefe) hud.jefeVida.style.width = (jefe.vida / jefe.vidaMax * 100) + "%";
}
function cambiarArma(i) {
  i = ((i % ARMAS.length) + ARMAS.length) % ARMAS.length;
  if (i === armaSel) return;
  armaSel = i;
  lanzadores.forEach((l, k) => l.visible = k === i);
  hud.armaNombre.textContent = ARMAS[i].nombre; hud.armaNombre.classList.add("ver");
  clearTimeout(cambiarArma.t); cambiarArma.t = setTimeout(() => hud.armaNombre.classList.remove("ver"), 1200);
  sfx.cambio(); pintarArmas();
}
function guardarIndicador() { $("guardando").classList.add("ver"); setTimeout(() => $("guardando").classList.remove("ver"), 1400); }
function guardarPartida() {
  escribir("capiPartida", { oleada, puntos, vida, municion, fecha: Date.now() });
  perfil.oleadaMax = Math.max(perfil.oleadaMax, oleada);
  perfil.record = Math.max(perfil.record, puntos);
  guardarPerfil(); guardarIndicador();
}

function limpiarMundo() {
  enemigos.forEach(e => scene.remove(e.g)); proyectiles.forEach(b => scene.remove(b.m)); premios.forEach(p => scene.remove(p.m));
  enemigos = []; proyectiles = []; premios = [];
}
function iniciar(desdeGuardado) {
  iniciarAudio();
  limpiarMundo();
  const g = desdeGuardado ? leer("capiPartida", null) : null;
  vida = g ? g.vida : 100; puntos = g ? g.puntos : 0; oleada = g ? g.oleada : 0;
  municion = g ? g.municion : ARMAS.map(a => a.inf ? Infinity : a.ini);
  municion = municion.map((m, i) => ARMAS[i].inf ? Infinity : (m ?? 0));
  armaSel = -1; cambiarArma(0); hud.armaNombre.classList.remove("ver");
  velY = 0; tInmune = 0; tEntreOleadas = 0; porSalir = 0; jefePendiente = false;
  capi.position.set(0, altura(0, 0), 0); capi.rotation.y = 0; yaw = 0; pitch = 0.3;
  if (!g) perfil.partidas++;
  guardarPerfil();
  $("hud-nombre").textContent = (perfil.nombre || "Capibara").toUpperCase();
  mostrar("menu", false); mostrar("p-fin", false); mostrar("hud"); mostrar("tactil");
  estado = "jugando";
  siguienteOleada();
}
function siguienteOleada() {
  oleada++;
  porSalir = 3 + oleada * 2;
  jefePendiente = oleada % 5 === 0;
  tSalida = 1.5;
  sfx.oleada();
  banner(`Oleada ${oleada}`, jefePendiente ? "¡Viene el cocodrilo jefe!" : "Salen del mar…");
  actualizarHud();
}
async function finJuego() {
  estado = "fin"; disparando = false;
  if (document.pointerLockElement) document.exitPointerLock();
  const nuevo = puntos > perfil.record;
  perfil.record = Math.max(perfil.record, puntos); perfil.oleadaMax = Math.max(perfil.oleadaMax, oleada);
  guardarPerfil(); borrar("capiPartida");
  mostrar("hud", false); mostrar("tactil", false);
  $("fin-titulo").textContent = nuevo ? "¡Nuevo récord!" : "Te comieron";
  $("fin-texto").textContent = `Oleada ${oleada} · ${puntos.toLocaleString("es")} puntos. Tu récord: ${perfil.record.toLocaleString("es")}.`;
  $("fin-rank").innerHTML = "";
  mostrar("p-fin");
  try {
    const r = await fetch("/api/puntajes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: perfil.id, nombre: perfil.nombre || "Capibara", puntos, oleada }) });
    const d = await r.json();
    pintarRanking($("fin-rank"), d.puntajes.slice(0, 5));
  } catch (e) {}
}
function pintarRanking(tbody, lista) {
  tbody.innerHTML = "";
  if (!lista.length) { const tr = tbody.insertRow(); tr.insertCell(); tr.insertCell().textContent = "Aún no hay puntajes. ¡Sé el primero!"; tr.insertCell(); return; }
  lista.forEach((p, i) => {
    const tr = tbody.insertRow();
    if (p.id ? p.id === perfil.id : p.nombre === (perfil.nombre || "Capibara")) tr.className = "yo";
    tr.insertCell().textContent = i + 1;
    tr.insertCell().textContent = `${p.nombre} · oleada ${p.oleada}${p.partidas ? " · " + p.partidas + " partidas" : ""}`;
    tr.insertCell().textContent = p.puntos.toLocaleString("es");
  });
}
function pausar() {
  if (estado !== "jugando") return;
  estado = "pausa"; disparando = false;
  if (document.pointerLockElement) document.exitPointerLock();
  if (ac) ac.suspend();
  mostrar("p-pausa");
}
function seguir() {
  mostrar("p-pausa", false); estado = "jugando"; iniciarAudio(); reloj.getDelta();
}
function saltar() { if (estado === "jugando" && enSuelo) { velY = 9.5; enSuelo = false; sfx.salto(); } }

function generarEnemigo(jefe) {
  let x = 0, z = 0;
  for (let i = 0; i < 25; i++) {
    const a = azar(0, Math.PI * 2), r = R * azar(0.93, 1.0);
    x = Math.cos(a) * r; z = Math.sin(a) * r;
    if (Math.hypot(x - capi.position.x, z - capi.position.z) > 28 && altura(x, z) < -0.3) break;
  }
  const e = crearCoco(jefe);
  e.g.position.set(x, -0.6, z);
  e.vida = e.vidaMax = jefe ? 25 + oleada * 3 : 2 + Math.floor(oleada / 3);
  e.vel = jefe ? 2.4 : Math.min(2.6 + oleada * 0.22, 5.8) + azar(0, 0.6);
  e.tMordida = 0; e.tFlash = 0; e.fase = azar(0, 6); e.tMuerte = 0; e.abrir = 0;
  enemigos.push(e);
  chispas(new THREE.Vector3(x, 0.1, z), 0xdff4ff, 18, 2.5, 4);
  if (jefe) banner("¡Jefe!", "Usa la bazuca 🍉", 1.6);
}

const previo = new THREE.Vector3(), segAB = new THREE.Vector3(), segAP = new THREE.Vector3();
// Distancia de un punto al tramo recorrido por el proyectil en este cuadro (evita que atraviese al enemigo)
function distSegmento(a, b, p) {
  segAB.subVectors(b, a); segAP.subVectors(p, a);
  const l2 = segAB.lengthSq(), t = l2 > 0 ? clamp(segAP.dot(segAB) / l2, 0, 1) : 0;
  return segAP.addScaledVector(segAB, -t).length();
}
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), adelanteCam = new THREE.Vector3(), centroC = new THREE.Vector3(), dirC = new THREE.Vector3(), puntoC = new THREE.Vector3();
function disparar() {
  const a = ARMAS[armaSel];
  if (!a.inf && municion[armaSel] <= 0) {
    sfx.vacio();
    const otra = ARMAS.findIndex((x, i) => i !== armaSel && (x.inf || municion[i] > 0));
    cambiarArma(otra >= 0 ? otra : 0); return;
  }
  if (!a.inf) municion[armaSel]--;
  lanzadores[armaSel].userData.boca.getWorldPosition(tmp);
  camera.getWorldDirection(adelanteCam);
  let mejor = null, mejorPuntaje = Infinity;
  for (const e of enemigos) {
    if (e.vida <= 0) continue;
    tmp2.copy(e.g.position); tmp2.y += 0.5 * e.esc; tmp2.sub(camera.position);
    if (tmp2.length() > 70) continue;
    const ang = adelanteCam.angleTo(tmp2.normalize());
    // Cocodrilos muy cerca: se apunta solo si están más o menos al frente
    const dCapi = Math.hypot(e.g.position.x - capi.position.x, e.g.position.z - capi.position.z);
    const limite = dCapi < 9 ? 1.1 : (esTactil ? 0.42 : 0.28);
    if (ang < limite && ang + dCapi * 0.01 < mejorPuntaje) { mejorPuntaje = ang + dCapi * 0.01; mejor = e; }
  }
  let base;
  if (mejor) {
    const obj = mejor.g.position.clone(); obj.y += 0.5 * mejor.esc;
    const t = obj.distanceTo(tmp) / a.vel; obj.y += 0.5 * a.grav * t * t;
    base = obj.sub(tmp).normalize();
  } else { base = adelanteCam.clone(); base.y += 0.1; base.normalize(); }
  for (let k = 0; k < a.n; k++) {
    const d = base.clone();
    if (a.disp) { d.x += azar(-a.disp, a.disp); d.y += azar(-a.disp, a.disp) * 0.6; d.z += azar(-a.disp, a.disp); d.normalize(); }
    const m = crearProyectil(a.id); m.position.copy(tmp); m.rotation.set(azar(0, 6), azar(0, 6), 0);
    scene.add(m);
    proyectiles.push({ m, v: d.multiplyScalar(a.vel * azar(0.95, 1.05)), vida: 3, arma: a });
  }
  retroceso = a.id === "sandia" ? 2.5 : a.id === "pina" ? 1.8 : 1;
  if (a.id === "sandia" || a.id === "pina") sacudida = Math.max(sacudida, 0.25);
  chispas(tmp, 0xfff3b0, a.id === "coco" ? 2 : 6, 1.5, 1.5);
  sfx[a.id]();
  if (!a.inf) pintarArmas();
}

function soltarPremio(p, jefe) {
  const r = Math.random();
  if (jefe || r < 0.2) {
    const m = new THREE.Mesh(geoNaranja, MAT.naranja); m.castShadow = true; m.position.copy(p); scene.add(m);
    premios.push({ m, tipo: "naranja", t: 18 });
  }
  if (jefe || (r > 0.2 && r < 0.38)) {
    const m = crearCaja(); m.position.copy(p).add(new THREE.Vector3(jefe ? 1.2 : 0, 0, 0)); scene.add(m);
    premios.push({ m, tipo: "caja", t: 18 });
  }
}
function herir(e, n) {
  if (e.vida <= 0) return;
  e.vida -= n; e.tFlash = 0.1;
  hud.mira.classList.add("golpe"); clearTimeout(herir.t); herir.t = setTimeout(() => hud.mira.classList.remove("golpe"), 110);
  if (e.vida <= 0) {
    e.tMuerte = 1.5;
    puntos += e.jefe ? 2000 : 100 + oleada * 10;
    perfil.bajas++;
    tmp.copy(e.g.position); tmp.y += 0.6;
    chispas(tmp, 0x3f5a22, e.jefe ? 70 : 28, 5, 5);
    sfx.muerte();
    const p = e.g.position.clone(); p.y = Math.max(altura(p.x, p.z), 0) + 0.8;
    soltarPremio(p, e.jefe);
  } else sfx.golpe();
  actualizarHud();
}

// =====================================================================
// Controles
// =====================================================================
function enlazarControles() {
  addEventListener("keydown", e => {
    const k = e.key.toLowerCase(); teclas[k] = true;
    if (estado === "jugando") {
      if (k === " ") { saltar(); e.preventDefault(); }
      if (k >= "1" && k <= "4") cambiarArma(+k - 1);
      if (k === "q") cambiarArma(armaSel - 1);
      if (k === "e") cambiarArma(armaSel + 1);
      if (k === "escape" || k === "p") pausar();
    } else if (estado === "pausa" && (k === "escape" || k === "p")) seguir();
  });
  addEventListener("keyup", e => { teclas[e.key.toLowerCase()] = false; });
  const cv = renderer.domElement;
  cv.addEventListener("click", () => { if (estado === "jugando" && !esTactil && cv.requestPointerLock) { try { cv.requestPointerLock(); } catch (e) {} } });
  cv.addEventListener("mousedown", e => { if (e.button === 0 && estado === "jugando") disparando = true; });
  addEventListener("mouseup", () => { disparando = false; });
  addEventListener("wheel", e => { if (estado === "jugando") cambiarArma(armaSel + Math.sign(e.deltaY)); }, { passive: true });
  document.addEventListener("pointerlockchange", () => { if (!document.pointerLockElement && estado === "jugando" && !esTactil) {/* sigue jugando con arrastre */} });
  addEventListener("mousemove", e => {
    if (estado !== "jugando") return;
    if (Math.abs(e.movementX) > 150 || Math.abs(e.movementY) > 150) return;
    if (document.pointerLockElement === cv || e.buttons & 1) {
      yaw -= e.movementX * 0.0024 * perfil.sens; pitch = clamp(pitch + e.movementY * 0.002 * perfil.sens, -0.1, 0.95);
    }
  });
  const joy = { x: 0, y: 0, id: null, cx: 0, cy: 0 }, cam = { id: null, x: 0, y: 0 };
  enlazarControles.joy = joy;
  const base = $("joy-base"), pal = $("joy-palanca");
  const esBoton = t => t.target && t.target.closest && t.target.closest("button, input, .panel");
  addEventListener("touchstart", e => {
    if (estado !== "jugando") return;
    for (const t of e.changedTouches) {
      if (esBoton(t)) continue;
      if (t.clientX < innerWidth * 0.45 && joy.id === null) {
        joy.id = t.identifier; joy.cx = t.clientX; joy.cy = t.clientY; joy.x = joy.y = 0;
        base.style.left = t.clientX + "px"; base.style.top = t.clientY + "px"; base.style.display = "block"; pal.style.transform = "";
      } else if (cam.id === null) { cam.id = t.identifier; cam.x = t.clientX; cam.y = t.clientY; }
    }
    if (e.cancelable && !esBoton(e.changedTouches[0])) e.preventDefault();
  }, { passive: false });
  addEventListener("touchmove", e => {
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) {
        let dx = t.clientX - joy.cx, dy = t.clientY - joy.cy; const d = Math.hypot(dx, dy), max = 56;
        if (d > max) { dx *= max / d; dy *= max / d; }
        joy.x = dx / max; joy.y = dy / max; pal.style.transform = `translate(${dx}px,${dy}px)`;
      } else if (t.identifier === cam.id) {
        yaw -= (t.clientX - cam.x) * 0.0055 * perfil.sens; pitch = clamp(pitch + (t.clientY - cam.y) * 0.004 * perfil.sens, -0.1, 0.95);
        cam.x = t.clientX; cam.y = t.clientY;
      }
    }
    if (estado === "jugando" && e.cancelable) e.preventDefault();
  }, { passive: false });
  const fin = e => {
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) { joy.id = null; joy.x = joy.y = 0; base.style.display = "none"; }
      if (t.identifier === cam.id) cam.id = null;
    }
  };
  addEventListener("touchend", fin); addEventListener("touchcancel", fin);
  const bF = $("b-fuego");
  bF.addEventListener("touchstart", e => { disparando = true; bF.classList.add("activo"); e.preventDefault(); }, { passive: false });
  const suelta = e => { disparando = false; bF.classList.remove("activo"); e.preventDefault(); };
  bF.addEventListener("touchend", suelta); bF.addEventListener("touchcancel", suelta);
  $("b-salto").addEventListener("touchstart", e => { saltar(); e.preventDefault(); }, { passive: false });
  $("b-arma").addEventListener("touchstart", e => { cambiarArma(armaSel + 1); e.preventDefault(); }, { passive: false });
  $("b-pausa").addEventListener("click", pausar);
  $("b-pausa").addEventListener("touchstart", e => { pausar(); e.preventDefault(); }, { passive: false });
}

// =====================================================================
// Menús
// =====================================================================
let instalarEvento = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); instalarEvento = e; $("b-instalar-ya").classList.remove("oculto"); });
function pintarMenu() {
  $("nombre").value = perfil.nombre;
  $("stats").textContent = perfil.partidas
    ? `Récord ${perfil.record.toLocaleString("es")} · Oleada máx. ${perfil.oleadaMax} · ${perfil.bajas} cocodrilos`
    : "Escribe tu nombre para el ranking";
  const g = leer("capiPartida", null);
  mostrar("m-continuar", !!g);
  if (g) $("m-continuar-info").textContent = `Oleada ${g.oleada + 1} · ${g.puntos.toLocaleString("es")} pts`;
  fetch("/api/puntajes").then(r => r.json()).then(d => {
    const top = d.puntajes.slice(0, 3);
    if (!top.length) { $("podio").textContent = "¡Estrénalo tú!"; return; }
    $("podio").textContent = top.map((p, i) => `${["🥇", "🥈", "🥉"][i]} ${p.nombre} ${p.puntos.toLocaleString("es")}`).join("   ");
  }).catch(() => { $("podio").textContent = ""; });
  $("m-calidad").textContent = { baja: "Gráficos: Baja", media: "Gráficos: Media", alta: "Gráficos: Ultra" }[perfil.calidad];
}
function enlazarMenus() {
  $("nombre").addEventListener("input", e => { perfil.nombre = e.target.value.trim().slice(0, 16); guardarPerfil(); });
  $("nombre").addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") e.target.blur(); });
  $("m-jugar").onclick = () => { borrar("capiPartida"); iniciar(false); };
  $("m-continuar").onclick = () => iniciar(true);
  $("m-ranking").onclick = async () => {
    mostrar("p-ranking");
    try {
      const d = await (await fetch("/api/puntajes")).json();
      pintarRanking($("rank-filas"), d.puntajes);
      $("rank-nota").textContent = d.persistente ? "" : "Ranking temporal: se reinicia cuando el servidor se reinicia.";
    } catch (e) { $("rank-filas").innerHTML = ""; $("rank-nota").textContent = `Sin conexión. Tu récord: ${perfil.record.toLocaleString("es")}`; }
  };
  let calidadInicial = perfil.calidad;
  const abrirAjustes = () => {
    calidadInicial = perfil.calidad;
    document.querySelectorAll("#aj-calidad button").forEach(b => b.classList.toggle("sel", b.dataset.v === perfil.calidad));
    document.querySelectorAll("#aj-sonido button").forEach(b => b.classList.toggle("sel", +b.dataset.v === perfil.sonido));
    $("aj-sens").value = perfil.sens; mostrar("p-ajustes");
  };
  $("m-ajustes").onclick = abrirAjustes; $("pa-ajustes").onclick = abrirAjustes;
  document.querySelectorAll("#aj-calidad button").forEach(b => b.onclick = () => { perfil.calidad = b.dataset.v; guardarPerfil(); abrirAjustes(); });
  document.querySelectorAll("#aj-sonido button").forEach(b => b.onclick = () => { perfil.sonido = +b.dataset.v; guardarPerfil(); if (maestro) maestro.gain.value = perfil.sonido; abrirAjustes(); });
  $("aj-sens").oninput = e => { perfil.sens = +e.target.value; guardarPerfil(); };
  $("m-instalar").onclick = () => {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    mostrar("inst-ios", ios || !/android/i.test(navigator.userAgent));
    mostrar("inst-android", !ios);
    mostrar("p-instalar");
  };
  $("b-instalar-ya").onclick = async () => { if (instalarEvento) { instalarEvento.prompt(); await instalarEvento.userChoice; instalarEvento = null; $("b-instalar-ya").classList.add("oculto"); } };
  document.querySelectorAll("[data-cerrar]").forEach(b => b.onclick = () => {
    const panel = b.closest(".panel"); panel.classList.add("oculto");
    if (panel.id === "p-ajustes" && perfil.calidad !== calidadInicial) {
      if (estado === "menu") { location.reload(); }
      else banner("Gráficos", "Se aplican al volver al menú", 1.8);
    }
    if (estado === "menu") pintarMenu();
  });
  $("pa-seguir").onclick = seguir;
  $("pa-salir").onclick = () => {
    if (oleada > 0) {
      // Guarda al inicio de la oleada actual para poder continuar
      escribir("capiPartida", { oleada: oleada - 1, puntos, vida: Math.max(vida, 30), municion, fecha: Date.now() });
      perfil.record = Math.max(perfil.record, puntos); guardarPerfil();
    }
    mostrar("p-pausa", false); irAlMenu();
  };
  $("fin-otra").onclick = () => iniciar(false);
  $("fin-menu").onclick = irAlMenu;
}
function irAlMenu() {
  if (perfil.calidad !== CALIDAD_ARRANQUE) { location.reload(); return; }
  limpiarMundo();
  estado = "menu";
  mostrar("hud", false); mostrar("tactil", false); mostrar("p-fin", false);
  if (ac) ac.resume();
  pintarMenu(); mostrar("menu");
}

// =====================================================================
// Bucle
// =====================================================================
const reloj = new THREE.Clock();
const camPos = new THREE.Vector3(40, 25, 40), mirarA = new THREE.Vector3();
let cuadro = 0;
function actualizar(dt, t) {
  const p = capi.position, fx = Math.sin(yaw), fz = Math.cos(yaw);
  let ix = 0, iz = 0;
  if (teclas.w || teclas.arrowup) iz += 1;
  if (teclas.s || teclas.arrowdown) iz -= 1;
  if (teclas.a || teclas.arrowleft) ix -= 1;
  if (teclas.d || teclas.arrowright) ix += 1;
  const joy = enlazarControles.joy; ix += joy.x; iz -= joy.y;
  const mag = Math.min(1, Math.hypot(ix, iz));
  const corriendo = teclas.shift ? 1.35 : 1;
  if (mag > 0.08) {
    const dx = fx * iz - fz * ix, dz = fz * iz + fx * ix, dl = Math.hypot(dx, dz) || 1;
    const vel = 7.5 * mag * corriendo * (altura(p.x, p.z) < -0.1 ? 0.6 : 1);
    let nx = p.x + dx / dl * vel * dt, nz = p.z + dz / dl * vel * dt;
    for (const o of obstaculos) {
      const d = Math.hypot(nx - o.x, nz - o.z), min = o.r + 0.7;
      if (d < min && d > 0) { nx = o.x + (nx - o.x) / d * min; nz = o.z + (nz - o.z) / d * min; }
    }
    if (altura(nx, nz) > -0.7) { p.x = nx; p.z = nz; }
    if (!disparando) { let dif = Math.atan2(dx, dz) - capi.rotation.y; dif = Math.atan2(Math.sin(dif), Math.cos(dif)); capi.rotation.y += dif * Math.min(1, dt * 12); }
    pasoAnim += dt * 13 * mag * corriendo;
    patas.forEach((pt, i) => pt.rotation.x = Math.sin(pasoAnim + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.7);
    capi.children[0].position.y = 0.92 + Math.abs(Math.sin(pasoAnim)) * 0.03;
  } else patas.forEach(pt => pt.rotation.x *= 0.85);
  if (disparando) { let dif = yaw - capi.rotation.y; dif = Math.atan2(Math.sin(dif), Math.cos(dif)); capi.rotation.y += dif * Math.min(1, dt * 16); }
  const suelo = Math.max(altura(p.x, p.z), -0.5);
  velY -= 26 * dt; p.y += velY * dt;
  if (p.y <= suelo) { if (!enSuelo && velY < -6) chispas(p, suelo < 0 ? 0xdff4ff : 0xc9b48a, 10, 2, 1.5); p.y = suelo; velY = 0; enSuelo = true; }
  cuerpoCapi.scale.y = 0.56 * (1 + Math.sin(t * 3) * 0.015);
  retroceso = Math.max(0, retroceso - dt * 8);
  lanzadorG.position.z = 0.1 - retroceso * 0.1;
  if (armaSel === 1 && disparando) lanzadores[1].rotation.z += dt * 25;

  tDisparo -= dt;
  if (disparando && tDisparo <= 0) { disparar(); tDisparo = ARMAS[armaSel].cad; }

  // Oleadas
  if (porSalir > 0 || jefePendiente) {
    tSalida -= dt;
    if (tSalida <= 0) {
      if (jefePendiente && (porSalir <= Math.floor((3 + oleada * 2) / 2) || porSalir === 0)) { generarEnemigo(true); jefePendiente = false; }
      else if (porSalir > 0) { generarEnemigo(false); porSalir--; }
      tSalida = Math.max(0.45, 1.7 - oleada * 0.1);
      actualizarHud();
    }
  } else if (enemigos.every(e => e.vida <= 0) && tEntreOleadas <= 0) {
    tEntreOleadas = 3.4;
    puntos += 250 * oleada;
    banner("¡Oleada superada!", `+${250 * oleada} puntos`, 2.4);
    actualizarHud(); guardarPartida();
  }
  if (tEntreOleadas > 0) { tEntreOleadas -= dt; if (tEntreOleadas <= 0) siguienteOleada(); }

  // Enemigos
  tInmune -= dt;
  for (let i = enemigos.length - 1; i >= 0; i--) {
    const e = enemigos[i], g = e.g;
    if (e.vida <= 0) {
      e.tMuerte -= dt;
      g.rotation.z = Math.min(Math.PI, g.rotation.z + dt * 6);
      if (e.tMuerte < 0.9) g.position.y -= dt * 1.4;
      e.mats.forEach(m => m.emissiveIntensity = 0);
      if (e.tMuerte <= 0) { scene.remove(g); enemigos.splice(i, 1); }
      continue;
    }
    const dx = p.x - g.position.x, dz = p.z - g.position.z, dist = Math.hypot(dx, dz) || 0.001;
    const alcance = 1.7 * e.esc + 0.5;
    let mx = dx / dist, mz = dz / dist;
    for (const o of enemigos) {
      if (o === e || o.vida <= 0) continue;
      const ox = g.position.x - o.g.position.x, oz = g.position.z - o.g.position.z, od = Math.hypot(ox, oz), sep = (e.esc + o.esc) * 1.0;
      if (od < sep && od > 0) { mx += ox / od * (sep - od); mz += oz / od * (sep - od); }
    }
    const hAct = altura(g.position.x, g.position.z), nadando = hAct < -0.25;
    if (dist > alcance * 0.85) {
      const ml = Math.hypot(mx, mz) || 1, vel = e.vel * (nadando ? 2.1 : 1);
      let nx = g.position.x + mx / ml * vel * dt, nz = g.position.z + mz / ml * vel * dt;
      for (const o of obstaculos) {
        const d = Math.hypot(nx - o.x, nz - o.z), min = o.r + 0.9 * e.esc;
        if (d < min && d > 0) { nx = o.x + (nx - o.x) / d * min; nz = o.z + (nz - o.z) / d * min; }
      }
      g.position.x = nx; g.position.z = nz;
      if (nadando && Math.random() < dt * 6) chispas(tmp.set(g.position.x, 0.05, g.position.z), 0xe8f6ff, 1, 0.8, 0.8);
    }
    g.position.y += ((nadando ? -0.3 * e.esc : hAct) - g.position.y) * Math.min(1, dt * 8);
    let dif = Math.atan2(dx, dz) - g.rotation.y; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
    g.rotation.y += dif * Math.min(1, dt * 5);
    const w = t * (6 + e.vel) + e.fase;
    e.colaSeg.forEach((s, k) => s.rotation.y = Math.sin(w - k * 0.8) * (nadando ? 0.45 : 0.3));
    e.patasC.forEach((pc, k) => pc.rotation.x = Math.sin(w + k * Math.PI / 2) * 0.6);
    e.tMordida -= dt;
    e.abrir += ((dist < alcance + 3 ? 1 : 0.12) * (0.5 + 0.5 * Math.sin(t * 9 + e.fase)) - e.abrir) * Math.min(1, dt * 10);
    if (dist < alcance && e.tMordida <= 0 && p.y - g.position.y < 1.4) {
      e.tMordida = 1.0; e.abrir = 1.4; sfx.mordida();
      if (tInmune <= 0) {
        vida -= e.jefe ? 25 : 12; tInmune = 0.5; sacudida = 0.55; sfx.herido();
        hud.danio.style.opacity = 1; setTimeout(() => hud.danio.style.opacity = 0, 180);
        if (navigator.vibrate) try { navigator.vibrate(60); } catch (er) {}
        actualizarHud();
        if (vida <= 0) { finJuego(); return; }
      }
    }
    e.mandI.rotation.x = e.abrir * 0.45;
    e.tFlash -= dt;
    const fl = e.tFlash > 0 ? 0.8 : 0; e.mats.forEach(m => m.emissiveIntensity = fl);
    if (velY < -2 && dist < 1.4 * e.esc && p.y - g.position.y < 1.3 * e.esc && p.y - g.position.y > 0.3) { velY = 10; enSuelo = false; herir(e, 2); sfx.salto(); }
  }

  // Proyectiles
  for (let i = proyectiles.length - 1; i >= 0; i--) {
    const b = proyectiles[i], m = b.m, a = b.arma;
    previo.copy(m.position);
    b.v.y -= a.grav * dt; m.position.addScaledVector(b.v, dt);
    m.rotation.z += dt * 16; m.rotation.x += dt * 5;
    b.vida -= dt;
    let fin = b.vida <= 0, impacto = false;
    for (const e of enemigos) {
      if (e.vida <= 0) continue;
      centroC.copy(e.g.position); centroC.y += 0.45 * e.esc;
      dirC.set(Math.sin(e.g.rotation.y), 0, Math.cos(e.g.rotation.y));
      let golpe = false;
      for (let s = -1; s <= 1.6; s += 0.5) if (distSegmento(previo, m.position, puntoC.copy(centroC).addScaledVector(dirC, s * e.esc)) < 0.75 * e.esc) { golpe = true; break; }
      if (golpe) {
        if (!a.radio) { chispas(m.position, a.id === "coco" ? 0xf0e6d0 : 0xf5cf2a, a.id === "coco" ? 5 : 12, 3, 3); herir(e, a.dmg); }
        fin = impacto = true; break;
      }
    }
    const hS = Math.max(altura(m.position.x, m.position.z), 0);
    if (!fin && m.position.y < hS) { fin = impacto = true; if (!a.radio) chispas(m.position, hS > 0.05 ? 0xc9b48a : 0xdff4ff, 6, 2, 2); else if (hS <= 0.05) sfx.splash(); }
    if (fin) {
      if (a.radio && impacto) {
        explosion(m.position, a.radio); sfx.boom(); sacudida = Math.max(sacudida, 0.8 * clamp(1 - m.position.distanceTo(p) / 30, 0.2, 1));
        for (const e of enemigos) { const d = e.g.position.distanceTo(m.position); if (d < a.radio * (1 + e.esc * 0.2)) herir(e, a.dmg * (1 - d / (a.radio * 1.6))); }
      }
      scene.remove(m); proyectiles.splice(i, 1);
    }
  }

  // Premios
  for (let i = premios.length - 1; i >= 0; i--) {
    const pr = premios[i];
    pr.t -= dt; pr.m.rotation.y += dt * 2.2; pr.m.position.y += Math.sin(t * 3 + i) * dt * 0.4;
    if (pr.m.position.distanceTo(tmp.copy(p).setY(p.y + 0.8)) < 1.7) {
      if (pr.tipo === "naranja") { vida = Math.min(100, vida + 25); banner("+25 vida", "🍊", 1); }
      else {
        const k = 1 + Math.floor(Math.random() * 3), a = ARMAS[k], cant = Math.ceil(a.max * 0.3);
        municion[k] = Math.min(a.max, municion[k] + cant); banner(`+${cant} ${a.icono}`, a.nombre, 1.3); pintarArmas();
      }
      chispas(pr.m.position, pr.tipo === "naranja" ? 0xff8a1a : 0xffd23d, 20, 3, 3);
      sfx.recoger(); scene.remove(pr.m); premios.splice(i, 1); actualizarHud();
    } else if (pr.t <= 0) { scene.remove(pr.m); premios.splice(i, 1); }
    else if (pr.t < 3) pr.m.visible = Math.floor(t * 8) % 2 === 0;
  }
  if (oceano) oceano.gain.value = 0.025 + 0.05 * suave(R * 0.55, R, Math.hypot(p.x, p.z));
  tPajaro -= dt; if (tPajaro <= 0) { sfx.pajaro(); tPajaro = azar(4, 12); }
}

function bucle() {
  requestAnimationFrame(bucle);
  const dt = Math.min(reloj.getDelta(), 0.05), t = reloj.elapsedTime;
  uTiempo.value = t; cuadro++;
  // Olas y agua
  if (cuadro % 2 === 0) {
    const ap = agua.geometry.attributes.position;
    for (let i = 0; i < ap.count; i++) {
      const x = aguaBase[i * 3], z = aguaBase[i * 3 + 2];
      ap.setY(i, Math.sin(x * 0.09 + t * 1.0) * 0.16 + Math.cos(z * 0.08 + t * 0.8) * 0.16 + Math.sin((x + z) * 0.2 + t * 1.7) * 0.05);
    }
    ap.needsUpdate = true; agua.geometry.computeVertexNormals();
  }
  texAgua.offset.set(t * 0.012, t * 0.007);
  nubes.rotation.y += dt * 0.003;

  if (estado === "jugando") actualizar(dt, t);
  if (estado === "pausa") { renderizar(); return; }

  // Partículas
  for (let i = 0; i < NP; i++) {
    if (pVida[i] <= 0) continue;
    pVida[i] -= dt; pVel[i * 3 + 1] -= 13 * dt;
    pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    if (pVida[i] <= 0) pPos[i * 3 + 1] = -999;
  }
  geoPart.attributes.position.needsUpdate = true; geoPart.attributes.color.needsUpdate = true;
  for (let i = destellos.length - 1; i >= 0; i--) {
    const d = destellos[i]; d.t += dt;
    d.m.scale.setScalar(0.5 + d.t * d.radio * 3); d.m.material.opacity = Math.max(0, 0.9 - d.t * 2.5);
    if (d.t > 0.4) { scene.remove(d.m); d.m.geometry.dispose(); d.m.material.dispose(); destellos.splice(i, 1); }
  }
  luzExplosion.intensity *= Math.pow(0.02, dt);

  // Cámara
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  if (estado === "jugando" || estado === "fin") {
    const p = capi.position, d = innerHeight > innerWidth ? 9 : 7, cp = Math.cos(pitch), rx = -fz, rz = fx, lado = esTactil ? 0.6 : 0.9;
    const obj = tmp.set(p.x - fx * d * cp + rx * lado, p.y + 1.9 + d * Math.sin(pitch), p.z - fz * d * cp + rz * lado);
    const hc = Math.max(altura(obj.x, obj.z), 0.2) + 0.6; if (obj.y < hc) obj.y = hc;
    camPos.lerp(obj, Math.min(1, dt * 10));
    mirarA.set(p.x + fx * 6 + rx * lado, p.y + 2.8 - Math.sin(pitch) * 2.5, p.z + fz * 6 + rz * lado);
  } else {
    camPos.lerp(tmp.set(Math.sin(t * 0.04 + 2) * 95, 26 + Math.sin(t * 0.1) * 3, Math.cos(t * 0.04 + 2) * 95), Math.min(1, dt * 1.2));
    mirarA.set(0, 2, 0);
  }
  sacudida = Math.max(0, sacudida - dt * 1.6);
  camera.position.copy(camPos);
  if (sacudida > 0) camera.position.add(tmp2.set(azar(-1, 1), azar(-1, 1), azar(-1, 1)).multiplyScalar(sacudida * 0.3));
  camera.lookAt(mirarA);
  const foco = estado === "jugando" ? capi.position : mirarA;
  sol.position.copy(foco).addScaledVector(sol.userData.dir, 90);
  sol.target.position.copy(foco);
  renderizar();
}
function renderizar() { if (compositor) compositor.render(); else renderer.render(scene, camera); }

// =====================================================================
// Arranque
// =====================================================================
(async () => {
  try {
    await construir();
    iniciarParticulas();
    enlazarControles();
    enlazarMenus();
    capi.position.set(0, altura(0, 0), 0);
    window.__listo = true;
    estado = "menu";
    pintarMenu();
    bucle();
    mostrar("menu");
    $("carga").classList.add("fuera");
    setTimeout(() => $("carga").remove(), 700);
    addEventListener("resize", () => {
      camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
      renderer.setSize(innerWidth, innerHeight); if (compositor) compositor.setSize(innerWidth, innerHeight);
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) pausar(); });
  } catch (e) {
    console.error(e);
    $("carga-paso").textContent = "Algo falló al preparar la isla: " + e.message + ". Prueba bajar los gráficos o recargar.";
    perfil.calidad = "baja"; guardarPerfil();
  }
})();
