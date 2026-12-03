// Capibara vs. Cocodrilos — Ciudad Raposa
import * as THREE from "three";
import { Sky } from "three/addons/objects/Sky.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { crearHistoria, CAPITULOS } from "./historia.js";

const $ = id => document.getElementById(id);
const esperarCuadro = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const azar = (a, b) => a + Math.random() * (b - a);
const elegir = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDif = (a, b) => { const d = a - b; return Math.atan2(Math.sin(d), Math.cos(d)); };
const esTactil = "ontouchstart" in window || navigator.maxTouchPoints > 0;
if (esTactil) document.body.classList.add("tactil");

// =====================================================================
// Perfil y guardado
// =====================================================================
const leer = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? def; } catch (e) { return def; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const borrar = k => { try { localStorage.removeItem(k); } catch (e) {} };
const movilChico = esTactil && Math.min(innerWidth, innerHeight) < 900;
const perfil = Object.assign({
  nombre: "", record: 0, oleadaMax: 0, bajas: 0, partidas: 0, robos: 0, vuelos: 0, capitulo: 0, puntosHistoria: 0, historiaTerminada: false,
  calidad: movilChico ? "media" : "alta", sens: 1, sonido: 1,
}, leer("capiPerfil", {}));
if (!perfil.id) perfil.id = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
const guardarPerfil = () => escribir("capiPerfil", perfil);
guardarPerfil();
const CALIDAD_ARRANQUE = perfil.calidad;
const Q = {
  baja:  { px: 1, sombra: 1024, trafico: 7, estacionados: 10, pasto: 1500, bloom: false, lejos: 60 },
  media: { px: Math.min(devicePixelRatio, 1.4), sombra: 1024, trafico: 12, estacionados: 16, pasto: 4000, bloom: false, lejos: 120 },
  alta:  { px: Math.min(devicePixelRatio, 2), sombra: 2048, trafico: 18, estacionados: 22, pasto: 9000, bloom: true, lejos: 200 },
}[perfil.calidad] || { px: 1, sombra: 1024, trafico: 10, estacionados: 14, pasto: 3000, bloom: false, lejos: 100 };

let pasoN = 0;
const PASOS = 10;
async function paso(txt) {
  pasoN++;
  $("carga-paso").textContent = txt;
  $("carga-relleno").style.width = Math.round(pasoN / PASOS * 100) + "%";
  if (pasoN % 3 === 0) $("carga-tip").textContent = __tips[Math.floor(Math.random() * __tips.length)];
  await esperarCuadro();
}

// =====================================================================
// Plano de la ciudad
// =====================================================================
const XS = [-200, -160, -120, -80, -40, 0, 40, 80, 120];   // columnas de la grilla base
const ZS = [-200, -160, -120, -80, -40, 0, 40, 80];        // filas de la grilla base
const CALLE = 12, MED = CALLE / 2;
const AERO_Z = 86, PISTA_Z = 158, PISTA_X0 = -190, PISTA_X1 = 112, PISTA_ANCHO = 30;
const MAPA = { x0: -430, z0: -330, tam: 700 };
const LIM = { x0: -425, x1: 268, z0: -325, z1: 330 };
const AGUA_Y = -0.35;

// ---------------- Relieve: playa curva, montaña y puerto ----------------
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function ruidoV(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm2(x, z, o = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * ruidoV(x * f, z * f); n += a; f *= 2; a *= 0.5; } return s / n; }
const orilla = z => 152 + Math.sin(z * 0.017) * 12 + Math.sin(z * 0.043 + 1) * 4;
const PUERTO = { x0: 60, x1: 200, z0: -322, z1: -224 };
const MUELLES = [{ x0: 196, x1: 266, z0: -248, z1: -236 }, { x0: 196, x1: 266, z0: -304, z1: -292 }];
const enRect = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
const enPuerto = (x, z) => enRect(PUERTO, x, z);
const enMuelle = (x, z) => MUELLES.some(m => enRect(m, x, z));
const PICO = { x: -345, z: -60 };
function montania(x, z) {
  if (x > -205) return 0;
  const t = suave(-205, -285, x) * (1 - suave(-395, -428, x)) * (1 - suave(170, 270, Math.abs(z + 50)));
  if (t <= 0) return 0;
  const n = fbm2(x * 0.011 + 3, z * 0.011 - 7, 4), pico = Math.exp(-((x - PICO.x) ** 2 + (z - PICO.z) ** 2) / 6050);
  return t * (8 + n * 40 + pico * 58);
}
function alturaSuelo(x, z) {
  if (enMuelle(x, z)) return 0.7;
  if (enPuerto(x, z)) return 0.2;
  const o = orilla(z);
  return (x > o ? -clamp((x - o) / 22, 0, 1) * 2.8 : 0) + montania(x, z);
}

// ---------------- Red de calles irregular ----------------
const NODOS = XS.map((x, i) => ZS.map((z, j) => {
  let nx = x + Math.sin(j * 1.7 + i * 0.9) * 6 + Math.sin(z * 0.012) * 9;
  let nz = z + Math.cos(i * 1.3 + j * 0.6) * 6 + Math.sin(x * 0.011) * 7;
  if (j === ZS.length - 1) nz = 80;
  if (i === XS.length - 1) nx = orilla(nz) - 31;
  return new THREE.Vector3(nx, 0, nz);
}));
const N = (i, j) => NODOS[i][j];
const mid = (p, q, t = 0.5) => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
const SEGMENTOS = [];
for (let i = 0; i < XS.length; i++) for (let j = 0; j < ZS.length; j++) { if (i + 1 < XS.length) SEGMENTOS.push([N(i, j), N(i + 1, j)]); if (j + 1 < ZS.length) SEGMENTOS.push([N(i, j), N(i, j + 1)]); }
const RUTA_PUERTO = [N(8, 0), { x: N(8, 0).x + 4, z: -228 }, { x: 128, z: -262 }, { x: 128, z: -310 }];
const RUTA_AERO = [N(4, 7), { x: -40, z: 122 }];
const RUTA_MONTE = [N(0, 3), { x: -238, z: -70 }, { x: -262, z: -38 }, { x: -288, z: -30 }, { x: -300, z: -70 }, { x: -296, z: -108 }, { x: -318, z: -122 }, { x: -342, z: -100 }, { x: PICO.x, z: PICO.z + 6 }];
const EXTRAS = [RUTA_PUERTO, RUTA_AERO];

// ---------------- Colisiones con cajas orientadas ----------------
const CEL = 20, rejilla = new Map(), cajas = [];
function agregarCajaRot(cx, cz, w, d, h, ang = 0) {
  const b = { cx, cz, hw: w / 2, hd: d / 2, h, c: Math.cos(ang), s: Math.sin(ang) }; cajas.push(b);
  const r = Math.hypot(w, d) / 2;
  for (let i = Math.floor((cx - r) / CEL); i <= Math.floor((cx + r) / CEL); i++)
    for (let j = Math.floor((cz - r) / CEL); j <= Math.floor((cz + r) / CEL); j++) { const k = i + "," + j; if (!rejilla.has(k)) rejilla.set(k, []); rejilla.get(k).push(b); }
}
function agregarCaja(x0, x1, z0, z1, h) { agregarCajaRot((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, h, 0); }
function cajasCerca(x, z) {
  const out = [], i0 = Math.floor(x / CEL), j0 = Math.floor(z / CEL);
  for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const l = rejilla.get(i + "," + j); if (l) out.push(...l); }
  return out;
}
function empujar(p, r, y = 0) {
  let n = null;
  for (const b of cajasCerca(p.x, p.z)) {
    if (y > b.h) continue;
    const dx = p.x - b.cx, dz = p.z - b.cz;
    let lx = b.c * dx - b.s * dz, lz = b.s * dx + b.c * dz;
    const qx = clamp(lx, -b.hw, b.hw), qz = clamp(lz, -b.hd, b.hd), ex = lx - qx, ez = lz - qz, d2 = ex * ex + ez * ez;
    if (d2 >= r * r) continue;
    let nlx, nlz;
    if (d2 > 1e-6) { const d = Math.sqrt(d2); nlx = ex / d; nlz = ez / d; lx = qx + nlx * r; lz = qz + nlz * r; }
    else {
      const op = [[-b.hw - r - lx, 0, -1, 0], [b.hw + r - lx, 0, 1, 0], [0, -b.hd - r - lz, 0, -1], [0, b.hd + r - lz, 0, 1]].sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1]))[0];
      lx += op[0]; lz += op[1]; nlx = op[2]; nlz = op[3];
    }
    p.x = b.cx + b.c * lx + b.s * lz; p.z = b.cz - b.s * lx + b.c * lz;
    n = { x: b.c * nlx + b.s * nlz, z: -b.s * nlx + b.c * nlz };
  }
  return n;
}
const dentroCaja = (x, y, z, m = 0) => cajasCerca(x, z).some(b => { if (y >= b.h) return false; const dx = x - b.cx, dz = z - b.cz; return Math.abs(b.c * dx - b.s * dz) < b.hw + m && Math.abs(b.s * dx + b.c * dz) < b.hd + m; });
function limitar(p) { p.x = clamp(p.x, LIM.x0, LIM.x1); p.z = clamp(p.z, LIM.z0, LIM.z1); }
const LUGARES = {
  inicio: (() => { const m = mid(N(5, 5), N(5, 6)); return { x: m.x + 2.5, z: m.z }; })(),
  puesto: { x: orilla(-30) - 15, z: -30 },
  taller: mid(N(1, 2), N(1, 3)),
  tucan: { x: -60, z: 106 },
  compuertas: [-160, -95, 22].map(z => ({ x: orilla(z) - 10, z })),
  reparto: [mid(N(2, 0), N(2, 1)), mid(N(5, 0), N(6, 0)), N(6, 4), mid(N(3, 5), N(3, 6))],
  nidos: [mid(N(4, 2), N(4, 3)), mid(N(3, 3), N(3, 4)), mid(N(5, 1), N(5, 2))],
  puerto: { x: 150, z: -262 }, muelle: { x: 228, z: -270 }, pico: PICO,
};

// =====================================================================
// Texturas procedurales
// =====================================================================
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
    for (let o = 0; o < octavas; o++) { const f = 1 << o, px = periodo * fx * f, py = periodo * fy * f; s += a * vn(x / tam * px, y / tam * py, Math.max(px, py)); n += a; a *= 0.5; }
    h[y * tam + x] = s / n;
  }
  return h;
}
function celdas(tam, n) {
  const pts = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pts.push([(i + Math.random()) / n, (j + Math.random()) / n]);
  const h = new Float32Array(tam * tam);
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    const u = x / tam, v = y / tam, ci = Math.floor(u * n), cj = Math.floor(v * n); let m = 9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = ((ci + di) % n + n) % n, jj = ((cj + dj) % n + n) % n, p = pts[jj * n + ii];
      m = Math.min(m, Math.hypot(u - (p[0] + (ci + di - ii) / n), v - (p[1] + (cj + dj - jj) / n)) * n);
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
    const nx = (H(x - 1, y) - H(x + 1, y)) * fuerza, ny = (H(x, y - 1) - H(x, y + 1)) * fuerza, l = Math.hypot(nx, ny, 1), i = (y * tam + x) * 4;
    img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.NoColorSpace;
  return t;
}
function texColor(tam, fn, rep = 1) {
  const c = document.createElement("canvas"); c.width = c.height = tam;
  const ctx = c.getContext("2d"), img = ctx.createImageData(tam, tam);
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) { const [r, g, b] = fn(x, y), i = (y * tam + x) * 4; img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// =====================================================================
// Escena
// =====================================================================
let renderer, scene, camera, compositor, sol, luzExplosion, agua, aguaBase, texAgua, mapaCanvas, miniFondo;
let capi, cuerpoCapi, patas = [], lanzadores = [], lanzadorG, marcador, aro;
const uTiempo = { value: 0 };
const MAT = {};
const autos = [], aviones = [], dianas = [];

async function construir() {
  await paso("Encendiendo el motor gráfico…");
  renderer = new THREE.WebGLRenderer({ antialias: perfil.calidad !== "baja", powerPreference: "high-performance" });
  renderer.setPixelRatio(Q.px); renderer.setSize(innerWidth, innerHeight); renderer.setClearColor(0x0a1a28);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.6;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = perfil.calidad === "baja" ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  document.body.prepend(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(esTactil ? 66 : 60, innerWidth / innerHeight, 0.1, 6000);

  await paso("Pintando el atardecer…");
  const sky = new Sky(); sky.scale.setScalar(4500);
  const u = sky.material.uniforms;
  u.turbidity.value = 9; u.rayleigh.value = 2.8; u.mieCoefficient.value = 0.007; u.mieDirectionalG.value = 0.88;
  const dirSol = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - THREE.MathUtils.degToRad(7), THREE.MathUtils.degToRad(245));
  u.sunPosition.value.copy(dirSol);
  const pmrem = new THREE.PMREMGenerator(renderer), escenaCielo = new THREE.Scene(); escenaCielo.add(sky);
  scene.environment = pmrem.fromScene(escenaCielo, 0, 0.1, 5000).texture;
  scene.add(sky);
  scene.fog = new THREE.FogExp2(0xc7a493, 0.0026);
  scene.add(new THREE.HemisphereLight(0xa9c4ff, 0x5a4a3a, 0.55));
  sol = new THREE.DirectionalLight(0xffb070, 3.4); sol.userData.dir = dirSol.clone();
  sol.castShadow = true; sol.shadow.mapSize.set(Q.sombra, Q.sombra);
  Object.assign(sol.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 400 });
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.06;
  scene.add(sol, sol.target);
  luzExplosion = new THREE.PointLight(0xff8a3d, 0, 40, 2); scene.add(luzExplosion);

  await paso("Generando texturas…");
  const T = 256;
  MAT.detNormal = texNormal(campoRepetible(T, 8, 5), T, 2, 1);
  texAgua = texNormal(campoRepetible(T, 6, 4, 1, 1, 3), T, 3.2, 60);
  MAT.pelo = texNormal(campoRepetible(128, 4, 3, 2, 12, 5), 128, 2.5, 2);
  MAT.escamas = texNormal(celdas(128, 10), 128, 6, 3);
  MAT.rocaN = texNormal(campoRepetible(128, 4, 5, 1, 1, 7), 128, 4, 2);
  MAT.corteza = texNormal(campoRepetible(128, 3, 4, 8, 1, 9), 128, 4, 1);
  MAT.sandia = texColor(128, (x, y) => { const s = Math.sin(x / 128 * Math.PI * 18 + Math.sin(y / 128 * Math.PI * 4) * 0.9) * 0.5 + 0.5; return s > 0.55 ? [30, 90, 30] : [90, 160, 60]; });
  MAT.hojas = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
    for (let i = 0; i < 260; i++) { const px = azar(10, 246), py = azar(10, 246), l = azar(12, 26), v = Math.floor(azar(150, 255)); x.save(); x.translate(px, py); x.rotate(azar(0, 6.3)); x.fillStyle = `rgb(${Math.floor(v * 0.75)},${v},${Math.floor(v * 0.55)})`; x.beginPath(); x.ellipse(0, 0, l, l * 0.38, 0, 0, Math.PI * 2); x.fill(); x.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  await paso("Asfaltando calles…"); suelo();
  await paso("Levantando rascacielos…"); edificios();
  await paso("Construyendo el aeropuerto y el puerto…"); aeropuerto(); puerto(); decorarMontania();
  await paso("Plantando palmeras y faroles…"); mobiliario();
  await paso("Llenando las calles de autos…"); vehiculos();
  await paso("Despertando a la capibara…"); crearCapibara(); crearMarcadores();
  await paso("Compilando efectos de luz…");
  if (Q.bloom) {
    compositor = new EffectComposer(renderer); compositor.setPixelRatio(Q.px);
    compositor.addPass(new RenderPass(scene, camera));
    compositor.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.28, 0.4, 0.97));
    compositor.addPass(new OutputPass());
  }
  const pre = new THREE.Group();
  ARMAS.forEach(a => pre.add(crearProyectil(a.id)));
  pre.add(crearCoco(false).g, new THREE.Mesh(geoNaranja, MAT.naranja), crearCaja());
  scene.add(pre); pre.position.set(0, -50, 0);
  camera.position.set(200, 60, 0); camera.lookAt(0, 0, 0);
  renderer.compile(scene, camera);
  scene.remove(pre);
}

const rr0 = (a, b) => a + Math.random() * (b - a);
function suelo() {
  planCiudad();
  const NC = 2048, c = document.createElement("canvas"); c.width = c.height = NC;
  const x = c.getContext("2d"), E = NC / MAPA.tam, PX = v => (v - MAPA.x0) * E, PZ = v => (v - MAPA.z0) * E;
  const rect = (x0, z0, x1, z1, col) => { x.fillStyle = col; x.fillRect(PX(x0), PZ(z0), (x1 - x0) * E, (z1 - z0) * E); };
  const poli = (pts, col) => { x.fillStyle = col; x.beginPath(); pts.forEach((p, k) => k ? x.lineTo(PX(p.x), PZ(p.z)) : x.moveTo(PX(p.x), PZ(p.z))); x.closePath(); x.fill(); };
  const linea = (pts, ancho, col, guion) => { x.strokeStyle = col; x.lineWidth = ancho * E; x.lineCap = "round"; x.lineJoin = "round"; x.setLineDash(guion ? guion.map(g => g * E) : []); x.beginPath(); pts.forEach((p, k) => k ? x.lineTo(PX(p.x), PZ(p.z)) : x.moveTo(PX(p.x), PZ(p.z))); x.stroke(); x.setLineDash([]); };
  // Campo y montaña (la montaña toma su color de los vértices)
  rect(MAPA.x0, MAPA.z0, MAPA.x0 + MAPA.tam, MAPA.z0 + MAPA.tam, "#6c8a45");
  rect(MAPA.x0, MAPA.z0, -235, MAPA.z0 + MAPA.tam, "#ffffff");
  const g1 = x.createLinearGradient(PX(-235), 0, PX(-205), 0); g1.addColorStop(0, "#ffffff"); g1.addColorStop(1, "#6c8a45"); x.fillStyle = g1; x.fillRect(PX(-235), 0, 30 * E, NC);
  // Ciudad: zona de concreto bajo la grilla
  poli([{ x: N(0, 0).x - 8, z: N(0, 0).z - 8 }, { x: N(8, 0).x + 8, z: N(8, 0).z - 8 }, { x: N(8, 7).x + 8, z: N(8, 7).z + 6 }, { x: N(0, 7).x - 8, z: N(0, 7).z + 6 }], "#a9a296");
  // Playa curva con arena mojada
  const playa = [], mojada = [];
  for (let z = MAPA.z0; z <= MAPA.z0 + MAPA.tam; z += 6) { const o = orilla(z); playa.push({ x: Math.min(o - 30, 126) + 2, z }); mojada.push({ x: o - 4, z }); }
  poli([...playa, { x: 400, z: MAPA.z0 + MAPA.tam }, { x: 400, z: MAPA.z0 }], "#e2cd98");
  poli([...mojada, { x: 400, z: MAPA.z0 + MAPA.tam }, { x: 400, z: MAPA.z0 }], "#a88f5f");
  // Puerto
  rect(PUERTO.x0, PUERTO.z0, PUERTO.x1, PUERTO.z1, "#86847f");
  for (const m of MUELLES) rect(m.x0, m.z0, m.x1, m.z1, "#7b7a76");
  x.strokeStyle = "#e8c23a"; x.lineWidth = 0.35 * E;
  for (let k = PUERTO.x0 + 10; k < PUERTO.x1; k += 22) { x.beginPath(); x.moveTo(PX(k), PZ(PUERTO.z0 + 4)); x.lineTo(PX(k), PZ(PUERTO.z1 - 4)); x.stroke(); }
  // Manzanas
  for (let i = 0; i < XS.length - 1; i++) for (let j = 0; j < ZS.length - 1; j++) {
    const b = manzana(i, j);
    poli(b.quad, "#cfc8ba");
    x.save(); x.translate(PX(b.cx), PZ(b.cz)); x.rotate(-b.ang);
    const L = (lx0, lz0, lx1, lz1, col) => { x.fillStyle = col; x.fillRect(lx0 * E, lz0 * E, (lx1 - lx0) * E, (lz1 - lz0) * E); };
    const ix0 = -b.W / 2, ix1 = b.W / 2, iz0 = -b.D / 2, iz1 = b.D / 2;
    if (b.tipo === "parque") { L(ix0, iz0, ix1, iz1, "#5b8a3a"); L(ix0, -1.2, ix1, 1.2, "#cdbf9c"); L(-1.2, iz0, 1.2, iz1, "#cdbf9c"); }
    else if (b.tipo === "plaza") {
      L(ix0, iz0, ix1, iz1, "#d6ccb9"); x.strokeStyle = "rgba(120,100,80,.25)"; x.lineWidth = 1;
      for (let k = ix0; k < ix1; k += 2) { x.beginPath(); x.moveTo(k * E, iz0 * E); x.lineTo(k * E, iz1 * E); x.stroke(); }
      for (let k = iz0; k < iz1; k += 2) { x.beginPath(); x.moveTo(ix0 * E, k * E); x.lineTo(ix1 * E, k * E); x.stroke(); }
      x.fillStyle = "#b9a98c"; x.beginPath(); x.arc(0, 0, 6 * E, 0, Math.PI * 2); x.fill();
      for (const [ax, az] of [[ix0 + 2, iz0 + 2], [ix1 - 6, iz0 + 2], [ix0 + 2, iz1 - 6], [ix1 - 6, iz1 - 6]]) L(ax, az, ax + 4, az + 4, "#5b8a3a");
    } else if (b.tipo === "parking") {
      L(ix0, iz0, ix1, iz1, "#3a3b3e"); x.fillStyle = "rgba(240,240,240,.8)";
      for (const r2 of [0, 1]) for (let k = 0; k <= 7; k++) x.fillRect((ix0 + 0.3 + k * 3) * E, (iz0 + 1 + r2 * 13) * E, 0.15 * E, 5.5 * E);
    } else if (b.tipo === "casas") {
      L(ix0, iz0, ix1, iz1, "#6f9147");
      for (let k = 0; k < 120; k++) { x.fillStyle = `rgba(40,70,20,${Math.random() * 0.2})`; x.beginPath(); x.arc(rr0(ix0, ix1) * E, rr0(iz0, iz1) * E, Math.random() * 6 + 2, 0, 7); x.fill(); }
    } else L(ix0, iz0, ix1, iz1, "#a7a194");
    x.restore();
  }
  // Calles: asfalto, bordes y línea central
  const asf = "#2c2d30";
  for (const [a, b] of SEGMENTOS) linea([a, b], CALLE, asf);
  for (const r of EXTRAS) linea(r, CALLE, asf);
  linea(RUTA_MONTE, 9, "#34353a");
  for (const [a, b] of SEGMENTOS) linea([mid(a, b, 0.12), mid(a, b, 0.88)], 0.25, "#d9b52c", [3, 3]);
  for (const r of EXTRAS) linea(r, 0.25, "#d9b52c", [3, 3]);
  linea(RUTA_MONTE, 0.25, "#f2f2f2", [3, 3]);
  // Aeropuerto
  rect(-120, 100, 40, 134, "#4d4e52");
  rect(PISTA_X0, 128, PISTA_X1, 136, "#45464a");
  rect(PISTA_X0, PISTA_Z - PISTA_ANCHO / 2, PISTA_X1, PISTA_Z + PISTA_ANCHO / 2, "#38393d");
  for (const tx of [-150, -40, 80]) rect(tx - 5, 128, tx + 5, PISTA_Z - 10, "#45464a");
  linea([{ x: PISTA_X0, z: 132 }, { x: PISTA_X1, z: 132 }], 0.4, "#e8c23a");
  linea([{ x: PISTA_X0 + 20, z: PISTA_Z }, { x: PISTA_X1 - 20, z: PISTA_Z }], 0.9, "#f2f2f2", [12, 9]);
  x.fillStyle = "#f2f2f2";
  for (const px of [PISTA_X0 + 4, PISTA_X1 - 12]) for (let k = -5; k <= 5; k++) if (k) x.fillRect(PX(px), PZ(PISTA_Z + k * 2.4 - 0.7), 8 * E, 1.4 * E);
  rect(PISTA_X0, PISTA_Z - PISTA_ANCHO / 2 + 1, PISTA_X1, PISTA_Z - PISTA_ANCHO / 2 + 1.5, "#f2f2f2");
  rect(PISTA_X0, PISTA_Z + PISTA_ANCHO / 2 - 1.5, PISTA_X1, PISTA_Z + PISTA_ANCHO / 2 - 1, "#f2f2f2");
  for (let i = 0; i < 70000; i++) { x.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.05)"; x.fillRect(Math.random() * NC, Math.random() * NC, 2, 2); }
  mapaCanvas = c;
  // copia para el minimapa con la montaña pintada de verde
  miniFondo = document.createElement("canvas"); miniFondo.width = miniFondo.height = 1024;
  { const m = miniFondo.getContext("2d"); m.drawImage(c, 0, 0, 1024, 1024); m.globalCompositeOperation = "multiply"; m.fillStyle = "#56783a"; m.fillRect(0, 0, (-215 - MAPA.x0) * 1024 / MAPA.tam, 1024); }

  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const seg = perfil.calidad === "baja" ? 150 : 210;
  const geo = new THREE.PlaneGeometry(MAPA.tam, MAPA.tam, seg, seg); geo.rotateX(-Math.PI / 2); geo.translate(MAPA.x0 + MAPA.tam / 2, 0, MAPA.z0 + MAPA.tam / 2);
  const ps = geo.attributes.position, cols = new Float32Array(ps.count * 3), col = new THREE.Color();
  const pasto = new THREE.Color(0x76a04a), bosque = new THREE.Color(0x4f7a34), roca = new THREE.Color(0xa59d8a), cima = new THREE.Color(0xc4bcaa);
  for (let i = 0; i < ps.count; i++) {
    const vx = ps.getX(i), vz = ps.getZ(i), h = alturaSuelo(vx, vz), m = montania(vx, vz);
    ps.setY(i, h);
    if (vx < -205) {
      col.copy(pasto).lerp(bosque, clamp(suave(4, 25, m) * fbm2(vx * 0.05, vz * 0.05, 2) * 1.4, 0, 1)).lerp(roca, suave(38, 70, m)).lerp(cima, suave(70, 95, m));
      col.lerp(new THREE.Color(1, 1, 1), 1 - suave(-205, -235, vx));
    } else col.setRGB(1, 1, 1);
    cols.set([col.r, col.g, col.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const uv = geo.attributes.uv, uv1 = new Float32Array(uv.count * 2); for (let i = 0; i < uv.count; i++) { uv1[i * 2] = uv.getX(i) * 150; uv1[i * 2 + 1] = uv.getY(i) * 150; }
  geo.setAttribute("uv1", new THREE.BufferAttribute(uv1, 2));
  MAT.detNormal.channel = 1;
  const piso = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, normalMap: MAT.detNormal, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.92, envMapIntensity: 0.5 }));
  piso.receiveShadow = true; scene.add(piso);
  const fuera = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: 0x55603f, roughness: 1 }));
  fuera.rotation.x = -Math.PI / 2; fuera.position.set(-2000 + 40, -0.08, 0); scene.add(fuera);
  const geoA = new THREE.PlaneGeometry(4000, 4000, 100, 100); geoA.rotateX(-Math.PI / 2);
  agua = new THREE.Mesh(geoA, new THREE.MeshPhysicalMaterial({ color: 0x0b4e60, roughness: 0.05, transparent: true, opacity: 0.88, normalMap: texAgua, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 1.3, clearcoat: 0.6, clearcoatRoughness: 0.15 }));
  agua.position.set(1800, AGUA_Y, 0); agua.receiveShadow = true; scene.add(agua);
  aguaBase = Float32Array.from(geoA.attributes.position.array);
}

// ---------------- Plan urbano (determinista) ----------------
function rngSemilla(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const RNG = rngSemilla(20261203);
const rr = (a, b) => a + RNG() * (b - a), rpick = arr => arr[Math.floor(RNG() * arr.length)];
let PLAN = null;
function marcoManzana(i, j) {
  const a = N(i, j), b = N(i + 1, j), c = N(i + 1, j + 1), d = N(i, j + 1);
  const mx = (a.x + b.x + c.x + d.x) / 4, mz = (a.z + b.z + c.z + d.z) / 4;
  let ux = (b.x - a.x) + (c.x - d.x), uz = (b.z - a.z) + (c.z - d.z); const l = Math.hypot(ux, uz); ux /= l; uz /= l;
  const ang = Math.atan2(-uz, ux), co = Math.cos(ang), si = Math.sin(ang);
  const loc = p => [co * (p.x - mx) - si * (p.z - mz), si * (p.x - mx) + co * (p.z - mz)];
  const [ax, az] = loc(a), [bx, bz] = loc(b), [cx, cz] = loc(c), [dx, dz] = loc(d), m = MED + 3;
  const x0 = Math.max(ax, dx) + m, x1 = Math.min(bx, cx) - m, z0 = Math.max(az, bz) + m, z1 = Math.min(cz, dz) - m;
  const lcx = (x0 + x1) / 2, lcz = (z0 + z1) / 2;
  return { cx: mx + co * lcx + si * lcz, cz: mz - si * lcx + co * lcz, ang, c: co, s: si, W: x1 - x0, D: z1 - z0, quad: [a, b, c, d] };
}
const aMundo = (f, lx, lz) => ({ x: f.cx + f.c * lx + f.s * lz, z: f.cz - f.s * lx + f.c * lz });
function planCiudad() {
  if (PLAN) return;
  PLAN = {};
  for (let i = 0; i < XS.length - 1; i++) for (let j = 0; j < ZS.length - 1; j++) {
    const f = marcoManzana(i, j), centro = Math.hypot(f.cx + 40, f.cz + 100), fc = 1 - suave(25, 140, centro);
    const playa = i >= 7, borde = (i === 0 || j === 0 || j >= 5) && fc < 0.25;
    let tipo; const r = RNG();
    if ((i === 2 && j === 4) || (i === 6 && j === 1)) tipo = "parque";
    else if ((i === 3 && j === 1) || (i === 5 && j === 4)) tipo = "plaza";
    else if (fc > 0.55) tipo = r < 0.07 ? "plaza" : "torres";
    else if (playa) tipo = r < 0.1 ? "parque" : "hoteles";
    else if (borde) tipo = r < 0.55 ? "casas" : r < 0.72 ? "parking" : "comercial";
    else tipo = r < 0.08 ? "parking" : r < 0.13 ? "parque" : r < 0.3 ? "comercial" : "mixto";
    PLAN[i + "," + j] = Object.assign(f, { i, j, x: f.cx, z: f.cz, centro, fc, tipo, x0: -f.W / 2, x1: f.W / 2, z0: -f.D / 2, z1: f.D / 2, autos: [] });
  }
}
function manzana(i, j) { planCiudad(); const b = PLAN[i + "," + j]; b.parque = b.tipo === "parque"; return b; }

// ---------------- Fachadas: shader con varios estilos de ventana ----------------
// aEstilo: x = estilo (0 estuco, 1 muro cortina, 2 franjas de oficina, 3 macizo, 4 residencial, 5 casa), y = semilla, z = radio (cilindros)
function materialEdificio() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.0, envMapIntensity: 0.9 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aEstilo;\nvarying vec3 vWP; varying vec3 vWN; varying vec3 vEst; varying vec3 vLP; varying vec3 vON; varying vec3 vOP;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvec4 wp4 = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vWP = wp4.xyz; vWN = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal); vEst = aEstilo; vLP = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]); vOP = transformed * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vON = objectNormal;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec3 vEst; varying vec3 vLP; varying vec3 vON; varying vec3 vOP;\nfloat h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float esVent = 0.0, prendida = 0.0, brillo = 0.0;
        float est = floor(vEst.x + 0.5), sem = vEst.y;
        // suciedad cerca del suelo y variación sutil por piso
        diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(0.0, 5.0, vOP.y));
        if (abs(vON.y) > 0.6) {
          if (est != 5.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.31, 0.3), 0.75); // azotea de grava
        } else if (est != 3.0) {
          float uu = vEst.z > 0.0 ? atan(vON.z, vON.x) * vEst.z : (abs(vON.x) > 0.5 ? vOP.z : vOP.x);
          float yy = vOP.y;
          vec2 celda; vec2 marco; float pisoMin = 1.0;
          if (est == 1.0) { celda = vec2(1.5, 3.8); marco = vec2(0.04, 0.12); pisoMin = 0.6; }
          else if (est == 2.0) { celda = vec2(1.6, 3.6); marco = vec2(0.03, 0.38); }
          else if (est == 4.0) { celda = vec2(3.6, 3.0); marco = vec2(0.28, 0.2); }
          else if (est == 5.0) { celda = vec2(4.0, 2.9); marco = vec2(0.32, 0.32); }
          else { celda = vec2(3.1, 3.4); marco = vec2(0.2, 0.25); }
          vec2 g = vec2(uu, yy) / celda, f = fract(g), id = floor(g);
          float win = step(marco.x, f.x) * step(f.x, 1.0 - marco.x) * step(marco.y, f.y) * step(f.y, 0.88) * step(pisoMin, id.y);
          if (est == 5.0) win *= step(id.y, 1.5);
          // a lo lejos las ventanas se vuelven un promedio (sin parpadeo)
          vec2 fw = fwidth(g); float lejos = smoothstep(0.1, 0.38, max(fw.x, fw.y));
          float cobertura = (1.0 - 2.0 * marco.x) * (0.88 - marco.y);
          esVent = mix(win, cobertura * step(pisoMin, id.y), lejos);
          float hh = h2(id + vec2(sem * 37.0, sem * 13.0) + (abs(vON.x) > 0.5 ? vec2(71.0, 3.0) : vec2(0.0)));
          float umbral = est == 1.0 ? 0.8 : est == 2.0 ? 0.7 : 0.62;
          prendida = mix(step(umbral, hh) * win, (1.0 - umbral) * cobertura, lejos);
          vec3 tinte = est == 1.0 ? mix(vec3(0.05, 0.11, 0.15), vec3(0.12, 0.1, 0.07), step(0.6, sem)) : vec3(0.06, 0.07, 0.085);
          tinte = mix(tinte, vec3(0.03, 0.09, 0.07), step(0.85, sem) * step(0.5, est) * step(est, 1.5));
          diffuseColor.rgb = mix(diffuseColor.rgb, tinte, esVent);
          brillo = est == 1.0 ? 1.0 : 0.6;
          // planta baja con vitrinas en edificios con comercio
          float pb = (1.0 - step(3.6, yy)) * step(0.5, yy) * step(est, 0.5) ;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.04), pb * 0.8);
          prendida += pb * step(0.45, h2(floor(vec2(uu / 4.0, sem * 9.0)))) * 0.5;
          // líneas de losa en el muro cortina
          if (est == 1.0) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.6, (1.0 - step(0.1, f.y)) * (1.0 - lejos));
        }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.05, esVent);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.5 * brillo, esVent);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += prendida * mix(vec3(1.0, 0.72, 0.42), vec3(0.78, 0.88, 1.0), step(0.75, fract(vWP.y * 0.11 + sem * 3.0))) * 0.75;");
  };
  return m;
}

// ---------------- Generador de edificios por barrio ----------------
function edificios() {
  if (!PLAN) planCiudad();
  const cajasI = [], cils = [], techos = [], conos = [], letreros = [];
  const C = { concreto: [0xc9c4ba, 0xb3ada3, 0xd8d3c9, 0x9e9a92, 0xe4dfd4], ladrillo: [0x8e5a44, 0xa0674c, 0x7a4b3a, 0xb07a5a], beige: [0xd9c9a8, 0xe6d8bc, 0xc9b48e, 0xefe4cf],
    pastel: [0xf4b6c2, 0x9fd8cf, 0xf6e7c6, 0xfdfbf6, 0xf8c79f, 0xb6d6f2, 0xe5cff0, 0xf5dc8f], vidrio: [0x8aa3b5, 0x6f8797, 0x9fb3be, 0x7b8f86, 0xa89a80], casa: [0xf1e6d0, 0xe0d4be, 0xcfe0d6, 0xf3d9c4, 0xdedede, 0xd7c7e6] };
  let F = { cx: 0, cz: 0, c: 1, s: 0, ang: 0 };
  const caja = (lx, y0, lz, w, h, d, est, color, sem = RNG()) => { if (w > 0.2 && d > 0.2 && h > 0.1) { const p = aMundo(F, lx, lz); cajasI.push({ cx: p.x, y0, cz: p.z, w, h, d, est, color, sem, rot: F.ang }); } };
  const cil = (lx, y0, lz, r, h, est, color) => { const p = aMundo(F, lx, lz); cils.push({ cx: p.x, y0, cz: p.z, r, h, est, color, sem: RNG() }); };
  const cono = o => { const p = aMundo(F, o.cx, o.cz); conos.push(Object.assign(o, { cx: p.x, cz: p.z })); };
  const choque = (lx, lz, w, d, h) => { const p = aMundo(F, lx, lz); agregarCajaRot(p.x, p.z, w, d, h, F.ang); };
  const PISO = 3.4;

  function rascacielos(cx, cz, w, d, fc) {
    const altura = 55 + fc * rr(25, 95), color = rpick(C.vidrio), base = rpick(C.concreto), sem = RNG();
    caja(cx, 0, cz, w, rr(6, 9), d, 2, base); const hp = cajasI[cajasI.length - 1].h;
    if (RNG() < 0.25) { // torre cilíndrica
      const r = Math.min(w, d) * 0.4; cil(cx, hp, cz, r, altura, 1, color);
      cil(cx, hp + altura, cz, r * 0.85, 3, 3, base);
      if (RNG() < 0.6) cono({ cx, y0: hp + altura + 3, cz, r: 0.5, h: rr(10, 20), color: 0xdddddd });
      choque(cx, cz, w, d, hp + altura + 3); return;
    }
    let tw = w - rr(2, 4), td = d - rr(2, 4), y = hp, restante = altura;
    const tramos = 1 + Math.floor(RNG() * 3);
    for (let k = 0; k < tramos; k++) {
      const h = k === tramos - 1 ? restante : restante * rr(0.45, 0.65);
      caja(cx, y, cz, tw, h, td, 1, color, sem); y += h; restante -= h;
      caja(cx, y, cz, tw + 0.4, 0.6, td + 0.4, 3, base);  // cornisa entre tramos
      y += 0.6; tw *= rr(0.68, 0.84); td *= rr(0.68, 0.84);
    }
    const remate = RNG();
    if (remate < 0.35) { caja(cx, y, cz, tw, rr(3, 6), td, 3, base); cono({ cx, y0: y + 3, cz, r: Math.min(tw, td) * 0.35, h: rr(8, 18), color }); }
    else if (remate < 0.7) { caja(cx, y, cz, tw * 0.5, 0.3, td * 0.5, 3, 0x333333); caja(cx, y, cz, 0.3, rr(12, 24), 0.3, 3, 0xcccccc); }
    else caja(cx, y, cz, tw * 0.7, rr(4, 7), td * 0.7, 3, base);
    choque(cx, cz, w, d, y + 4);
  }
  function oficina(cx, cz, w, d, h) {
    const color = rpick(RNG() < 0.6 ? C.concreto : C.beige);
    if (RNG() < 0.45 && w > 12) { // dos volúmenes de distinta altura
      const w1 = w * rr(0.45, 0.6), h2v = h * rr(0.45, 0.75);
      caja(cx - (w - w1) / 2, 0, cz, w1, h, d, 2, color); caja(cx + w1 / 2, 0, cz, w - w1, h2v, d, 2, rpick(C.concreto));
    } else caja(cx, 0, cz, w, h, d, 2, color);
    caja(cx + rr(-w / 5, w / 5), h, cz + rr(-d / 5, d / 5), w * 0.3, rr(2, 3.5), d * 0.3, 3, 0x8a8c8e);
    choque(cx, cz, w, d, h + 3);
  }
  function residencial(cx, cz, w, d, h) {
    const color = rpick(RNG() < 0.5 ? C.ladrillo : C.beige.concat(C.concreto)), pisos = Math.floor(h / 3.0);
    caja(cx, 0, cz, w, h, d, 4, color);
    const lados = RNG() < 0.5 ? [0] : [0, 2], losa = rpick([0xf2f0ea, 0xcfcac0, 0x6b6b6b]);
    for (let p = 1; p < pisos; p++) for (const lado of lados) {
      const y = p * 3.0 - 0.12;
      if (lado === 0) caja(cx, y, cz + d / 2 + 0.55, w * 0.86, 0.16, 1.1, 3, losa); else caja(cx, y, cz - d / 2 - 0.55, w * 0.86, 0.16, 1.1, 3, losa);
      if (lado === 0) caja(cx, y + 0.16, cz + d / 2 + 1.05, w * 0.86, 0.9, 0.06, 3, 0x444444); else caja(cx, y + 0.16, cz - d / 2 - 1.05, w * 0.86, 0.9, 0.06, 3, 0x444444);
    }
    caja(cx, h, cz, w + 0.3, 0.8, d + 0.3, 3, color);
    if (RNG() < 0.7) { cil(cx + w * 0.25, h + 0.8, cz - d * 0.2, 1.3, 1.8, 3, 0x7d6a55); caja(cx + w * 0.25, h + 0.8, cz - d * 0.2, 0.2, 1, 0.2, 3, 0x555555); }
    for (let k = 0; k < 3; k++) caja(cx + rr(-w / 3, w / 3), h + 0.8, cz + rr(-d / 3, d / 3), 1, 0.8, 1.4, 3, 0x9a9a9a);
    choque(cx, cz, w, d + 2.4, h + 2);
  }
  const NEON = ["HOTEL FLAMINGO", "OCEAN CLUB", "PALMA ROSA", "HOTEL CAPRI", "LA PERLA", "SUNSET INN", "MARLIN", "BAHÍA AZUL", "CORAL", "MIRAMAR"];
  const COL_NEON = ["#ff3d8b", "#2de2e6", "#ffd23d", "#b48cff", "#ff8a3d"];
  function artDeco(cx, cz, w, d) {
    const color = rpick(C.pastel), acento = rpick(C.pastel.filter(c => c !== color)), h = rr(13, 30), sem = RNG();
    caja(cx, 0, cz, w, h, d, 0, color, sem);
    for (let y = PISO; y < h - 1; y += PISO) caja(cx, y + 2.6, cz, w + 0.7, 0.18, d + 0.7, 3, 0xfdfbf6); // cejas sobre las ventanas
    caja(cx, h, cz, w * 0.9, 1.4, d * 0.9, 3, acento);
    caja(cx, h + 1.4, cz, w * 0.5, 1.2, d * 0.5, 3, color);
    const ex = cx + w / 2 - 2.5, ez = cz + (RNG() < 0.5 ? -1 : 1) * (d / 2 - 2.5);
    cil(ex, 0, ez, 3, h + 4, 0, acento);
    caja(ex, h + 4, ez, 0.8, 4, 0.8, 3, 0xfdfbf6);
    // franja vertical decorativa
    caja(cx + w / 2 + 0.2, 4, cz, 0.4, h - 3, 1.2, 3, acento);
    { const p = aMundo(F, cx + w / 2 + 0.5, cz); letreros.push({ x: p.x, y: h - 2.5, z: p.z, texto: NEON[letreros.length % NEON.length], color: rpick(COL_NEON), w: Math.min(d * 0.8, 14), ry: F.ang + Math.PI / 2 }); }
    choque(cx, cz, w + 1, d + 1, h + 4);
  }
  const ANUNCIOS = [["JUGOS YAYA", "#ffd23d", "#c0392b"], ["TALLER LOLA", "#2de2e6", "#120b22"], ["AEROTUCÁN", "#1a6fd1", "#ffffff"], ["RADIO RAPOSA 98.7", "#ff3d8b", "#ffffff"], ["HELADOS MANGO", "#ff9a3c", "#ffffff"]];
  function comercial(cx, cz, w, d) {
    const h = rr(4.5, 8), color = rpick(C.beige.concat(C.pastel));
    caja(cx, 0, cz, w, h, d, 0, color);
    caja(cx, h, cz, w + 0.2, 0.7, d + 0.2, 3, color);
    const toldo = rpick([0xc0392b, 0x16a085, 0x2c3e50, 0xd35400, 0x8e44ad]);
    caja(cx, 2.9, cz + d / 2 + 0.8, w * 0.9, 0.14, 1.6, 3, toldo);
    caja(cx, 2.9, cz - d / 2 - 0.8, w * 0.9, 0.14, 1.6, 3, toldo);
    if (RNG() < 0.5) { const [t, f, c] = rpick(ANUNCIOS); { const p = aMundo(F, cx, cz); letreros.push({ x: p.x, y: h + 3.6, z: p.z, texto: t, fondo: f, color: c, w: Math.min(w * 0.9, 12), valla: true, ry: F.ang + (RNG() < 0.5 ? 0 : Math.PI / 2) }); } caja(cx, h + 0.7, cz, 0.3, 1.6, 0.3, 3, 0x555555); }
    choque(cx, cz, w, d + 3, h + 1);
  }
  function casa(cx, cz, w, d) {
    const h = RNG() < 0.35 ? 5.8 : 3.2, color = rpick(C.casa), ry = RNG() < 0.5;
    caja(cx, 0, cz, w, h, d, 5, color);
    { const p = aMundo(F, cx, cz); techos.push({ cx: p.x, y0: h, cz: p.z, w: w + 0.8, h: rr(1.6, 2.4), d: d + 0.8, color: rpick([0xa0472e, 0x8a3b28, 0x5d5d63, 0x3f4a55, 0xb05a3a]), ry: F.ang + (ry ? Math.PI / 2 : 0) }); }
    caja(cx + w / 2 - 0.6, 0, cz + d / 2 + 0.05, 1, 2.1, 0.1, 3, 0x6b4a2f);
    choque(cx, cz, w, d, h + 2);
  }

  for (const b of Object.values(PLAN)) {
    F = b;
    const { x0, x1, z0, z1, fc, tipo } = b, W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (tipo === "torres") {
      if (RNG() < 0.55) rascacielos(cx, cz, W - rr(0, 3), D - rr(0, 3), fc);
      else { rascacielos(cx - W / 4, cz, W / 2 - 1.5, D - 2, fc * 0.85); oficina(cx + W / 4, cz, W / 2 - 1.5, D - 2, 18 + fc * 30); }
    } else if (tipo === "hoteles") {
      if (RNG() < 0.5) artDeco(cx, cz, W - 2, D - 2);
      else { artDeco(cx, cz - D / 4, W - 2, D / 2 - 1.5); artDeco(cx, cz + D / 4, W - 2, D / 2 - 1.5); }
    } else if (tipo === "mixto") {
      const partes = RNG() < 0.5 ? [[cx - W / 4, cz, W / 2 - 1.2, D - 1.5], [cx + W / 4, cz, W / 2 - 1.2, D - 1.5]] : [[cx - W / 4, cz - D / 4, W / 2 - 1.5, D / 2 - 1.5], [cx + W / 4, cz - D / 4, W / 2 - 1.5, D / 2 - 1.5], [cx - W / 4, cz + D / 4, W / 2 - 1.5, D / 2 - 1.5], [cx + W / 4, cz + D / 4, W / 2 - 1.5, D / 2 - 1.5]];
      for (const [px, pz, pw, pd] of partes) {
        const r = RNG(), hh = 10 + fc * 40 + rr(0, 14);
        if (r < 0.45) residencial(px, pz, pw - rr(0, 1.5), pd - 2.6, hh); else if (r < 0.8) oficina(px, pz, pw, pd, hh); else comercial(px, pz, pw, pd - 3);
      }
    } else if (tipo === "comercial") {
      comercial(cx, cz - D / 4, W - 2, D / 2 - 4);
      for (let k = 0; k < 4; k++) b.autos.push([x0 + 3 + k * 5, cz + D / 4, Math.PI / 2 * (RNG() < 0.5 ? 1 : -1)]);
    } else if (tipo === "casas") {
      for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) if (RNG() < 0.9) casa(x0 + W * (0.25 + a * 0.5) + rr(-1, 1), z0 + D * (0.25 + c * 0.5) + rr(-1, 1), rr(6.5, 8.5), rr(6, 8));
    } else if (tipo === "parking") {
      for (let r2 = 0; r2 < 2; r2++) for (let k = 0; k < 7; k++) if (RNG() < 0.65) b.autos.push([x0 + 1.8 + k * 3, z0 + 4 + r2 * 13, r2 ? Math.PI : 0]);
    }
  }
  // Silueta de la ciudad lejana con remates escalonados
  F = { cx: 0, cz: 0, c: 1, s: 0, ang: 0 };
  for (let k = 0; k < Q.lejos; k++) {
    const a = rr(Math.PI * 0.5, Math.PI * 1.5), r = rr(240, 560), cx = Math.cos(a) * r - 40, cz = Math.sin(a) * r * 1.1;
    if (cx > 100 || cx < -200) continue;
    const w = rr(14, 30), d = rr(14, 30), h = rr(12, 70) * (r < 330 ? 1.4 : 1), est = RNG() < 0.45 ? 1 : RNG() < 0.5 ? 2 : 4, col = rpick(est === 1 ? C.vidrio : C.concreto.concat(C.beige));
    caja(cx, 0, cz, w, h, d, est, col); if (h > 45) caja(cx, h, cz, w * 0.65, h * rr(0.15, 0.35), d * 0.65, est, col);
  }

  const mat = materialEdificio();
  const instanciar = (geo, lista, fn, mt = mat) => {
    const im = new THREE.InstancedMesh(geo, mt, lista.length), est = new Float32Array(lista.length * 3), m4 = new THREE.Matrix4(), col = new THREE.Color(), q = new THREE.Quaternion(), e = new THREE.Euler();
    lista.forEach((b, i) => { fn(b, m4, q, e); im.setMatrixAt(i, m4); im.setColorAt(i, col.set(b.color)); est[i * 3] = b.est ?? 3; est[i * 3 + 1] = b.sem ?? 0; est[i * 3 + 2] = b.r && geo.userData.cil ? b.r : 0; });
    geo.setAttribute("aEstilo", new THREE.InstancedBufferAttribute(est, 3));
    im.castShadow = im.receiveShadow = true; scene.add(im); return im;
  };
  const gCaja = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  instanciar(gCaja, cajasI, (b, m4, q, e) => { m4.compose(new THREE.Vector3(b.cx, b.y0, b.cz), q.setFromEuler(e.set(0, b.rot || 0, 0)), new THREE.Vector3(b.w, b.h, b.d)); });
  const gCil = new THREE.CylinderGeometry(1, 1, 1, 28).translate(0, 0.5, 0); gCil.userData.cil = true;
  instanciar(gCil, cils, (b, m4) => { m4.makeScale(b.r, b.h, b.r); m4.setPosition(b.cx, b.y0, b.cz); });
  const gCono = new THREE.ConeGeometry(1, 1, 16).translate(0, 0.5, 0);
  instanciar(gCono, conos, (b, m4) => { m4.makeScale(b.r, b.h, b.r); m4.setPosition(b.cx, b.y0, b.cz); }, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.7, roughness: 0.25 }));
  // techo a dos aguas
  const gT = new THREE.BufferGeometry();
  gT.setAttribute("position", new THREE.Float32BufferAttribute([-.5, 0, -.5, .5, 0, -.5, 0, 1, -.5, -.5, 0, .5, 0, 1, .5, .5, 0, .5, -.5, 0, -.5, 0, 1, -.5, 0, 1, .5, -.5, 0, -.5, 0, 1, .5, -.5, 0, .5, .5, 0, -.5, .5, 0, .5, 0, 1, .5, .5, 0, -.5, 0, 1, .5, 0, 1, -.5], 3));
  gT.computeVertexNormals();
  instanciar(gT, techos, (b, m4, q, e) => { m4.compose(new THREE.Vector3(b.cx, b.y0, b.cz), q.setFromEuler(e.set(0, b.ry, 0)), new THREE.Vector3(b.w, b.h, b.d)); }, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }));
  // Letreros de neón y vallas
  for (const l of letreros) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 128; const x = c.getContext("2d");
    if (l.valla) { x.fillStyle = l.fondo; x.fillRect(0, 0, 512, 128); x.strokeStyle = "#fff"; x.lineWidth = 8; x.strokeRect(4, 4, 504, 120); }
    x.font = "bold 70px Anton, Impact, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    if (!l.valla) { x.shadowColor = l.color; x.shadowBlur = 24; }
    x.fillStyle = l.valla ? l.color : l.color; x.fillText(l.texto, 256, 68, 490);
    if (!l.valla) { x.fillText(l.texto, 256, 68, 490); x.shadowBlur = 6; x.globalAlpha = 0.6; x.fillStyle = "#ffffff"; x.fillText(l.texto, 256, 68, 490); x.globalAlpha = 1; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l.w, l.w / 4), new THREE.MeshBasicMaterial({ map: t, transparent: !l.valla, toneMapped: false, side: THREE.DoubleSide, depthWrite: !!l.valla }));
    m.position.set(l.x, l.y, l.z); m.rotation.y = l.ry; scene.add(m);
    if (l.valla) { m.material.side = THREE.FrontSide; const atras = m.clone(); atras.rotation.y += Math.PI; scene.add(atras); }
  }
}

function cartel(texto, w, h, fondo = "#1a1030", color = "#ff9a3c") {
  const c = document.createElement("canvas"); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext("2d");
  x.fillStyle = fondo; x.fillRect(0, 0, c.width, c.height); x.fillStyle = color; x.font = `bold ${Math.round(c.height * 0.66)}px Anton, Impact, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(texto, 512, c.height * 0.54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide }));
}
function aeropuerto() {
  const std = (c, r = 0.6, m = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const term = new THREE.Mesh(new THREE.BoxGeometry(80, 12, 12).translate(0, 6, 0), new THREE.MeshPhysicalMaterial({ color: 0x6f8fa3, roughness: 0.08, metalness: 0.3, clearcoat: 1 }));
  term.position.set(-60, 0, 93); term.castShadow = term.receiveShadow = true; scene.add(term);
  const techo = new THREE.Mesh(new THREE.BoxGeometry(84, 1.2, 16), std(0xeeeeee, 0.5)); techo.position.set(-60, 12.6, 93); techo.castShadow = true; scene.add(techo);
  agregarCaja(-100, -20, 87, 99, 13);
  const c1 = cartel("AEROPUERTO RAPOSA", 40, 5); c1.position.set(-60, 9, 99.1); scene.add(c1);
  const c2 = c1.clone(); c2.position.z = 86.9; scene.add(c2);
  const torre = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3, 30, 16).translate(0, 15, 0), std(0xdedad2, 0.7)); torre.position.set(10, 0, 95); torre.castShadow = true; scene.add(torre);
  const cabina = new THREE.Mesh(new THREE.CylinderGeometry(5, 4, 4, 16), new THREE.MeshPhysicalMaterial({ color: 0x2a4a5a, roughness: 0.05, clearcoat: 1, emissive: 0x2de2e6, emissiveIntensity: 0.15 })); cabina.position.set(10, 32, 95); scene.add(cabina);
  agregarCaja(7, 13, 92, 98, 34);
  for (const hx of [62, 96]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 28, 24, 1, false, 0, Math.PI), std(0x9aa3a8, 0.4, 0.7));
    h.rotation.set(Math.PI / 2, 0, Math.PI / 2); h.position.set(hx, 0, 104); h.castShadow = h.receiveShadow = true; scene.add(h);
    agregarCaja(hx - 12, hx + 12, 90, 118, 12);
  }
  const luces = [];
  for (let px = PISTA_X0; px <= PISTA_X1; px += 12) for (const s of [-1, 1]) luces.push([px, PISTA_Z + s * (PISTA_ANCHO / 2 + 0.5)]);
  const il = new THREE.InstancedMesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a0, toneMapped: false }), luces.length);
  const m4 = new THREE.Matrix4(); luces.forEach((l, i) => { m4.makeTranslation(l[0], 0.25, l[1]); il.setMatrixAt(i, m4); }); scene.add(il);
  // Puesto de Jugos Yaya en la playa
  const puesto = new THREE.Group();
  const madera = std(0xb5814a, 0.8), lona = std(0xff6fa8, 0.7);
  const mostrador = new THREE.Mesh(new THREE.BoxGeometry(5, 1.2, 2), madera); mostrador.position.y = 0.6; puesto.add(mostrador);
  for (const [x, z] of [[-2.3, -0.9], [2.3, -0.9], [-2.3, 0.9], [2.3, 0.9]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3), madera); p.position.set(x, 1.5, z); puesto.add(p); }
  const toldo = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.15, 2.8), lona); toldo.position.y = 3.05; puesto.add(toldo);
  const ct = cartel("JUGOS YAYA", 5, 0.9, "#ffd23d", "#c0392b"); ct.position.set(0, 2.5, 1.0); puesto.add(ct);
  for (let k = 0; k < 6; k++) { const f = new THREE.Mesh(geoNaranja, MAT.naranja || std(0xff7a10)); f.scale.setScalar(0.5); f.position.set(-1.8 + k * 0.7, 1.35, 0.5); puesto.add(f); }
  puesto.traverse(m => { if (m.isMesh) m.castShadow = true; });
  const PU = LUGARES.puesto;
  puesto.position.set(PU.x, 0, PU.z); puesto.rotation.y = -Math.PI / 2; scene.add(puesto);
  agregarCaja(PU.x - 1.4, PU.x + 1.4, PU.z - 2.8, PU.z + 2.8, 3);
  // Taller Lola: letrero con postes junto a la calle
  const TL = LUGARES.taller, cartelT = cartel("TALLER LOLA", 10, 2, "#2de2e6", "#120b22");
  cartelT.position.set(TL.x - 10, 5.5, TL.z); cartelT.rotation.y = Math.PI / 2; scene.add(cartelT);
  for (const dz of [-4, 4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 5), std(0x333333)); p.position.set(TL.x - 10, 2.5, TL.z + dz); scene.add(p); }
  // Sombrillas en la playa
  const somb = new THREE.Group();
  const colS = [0xff3d8b, 0x2de2e6, 0xffd23d, 0xff8a3d, 0xffffff, 0x6b2bd9];
  for (let k = 0; k < 34; k++) {
    const z = -200 + k * 8 + azar(-2, 2); if (z > 70 || Math.abs(z - PU.z) < 8 || LUGARES.compuertas.some(c => Math.abs(c.z - z) < 8)) continue;
    const xx = orilla(z) - azar(9, 16), s2 = new THREE.Group();
    const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4), std(0xeeeeee)); palo.position.y = 1.2;
    const tela = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.6, 10), std(elegir(colS), 0.7)); tela.position.y = 2.5;
    const toalla = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 1.8), std(elegir(colS), 0.9)); toalla.position.set(1, 0.02, 0);
    s2.add(palo, tela, toalla); s2.position.set(xx, alturaSuelo(xx, z), z); s2.rotation.y = azar(0, 6); somb.add(s2);
  }
  somb.traverse(m => { if (m.isMesh) m.castShadow = true; }); scene.add(somb);
}

// ---------------- Puerto: muelles, grúas, contenedores, barco y faro ----------------
function puerto() {
  const std = (c, r = 0.6, m = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const conc = std(0x8a8884, 0.9), add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  // muro del malecón portuario y muelles
  add(new THREE.BoxGeometry(4, 3.4, PUERTO.z1 - PUERTO.z0), conc, PUERTO.x1 - 2, -1.5, (PUERTO.z0 + PUERTO.z1) / 2);
  for (const m of MUELLES) {
    add(new THREE.BoxGeometry(m.x1 - m.x0, 3.6, m.z1 - m.z0), conc, (m.x0 + m.x1) / 2, -1.1, (m.z0 + m.z1) / 2);
    for (let x = m.x0 + 6; x < m.x1; x += 10) for (const z of [m.z0 + 0.6, m.z1 - 0.6]) add(new THREE.CylinderGeometry(0.25, 0.3, 0.6, 8), std(0x222222, 0.5, 0.6), x, 0.95, z);
  }
  // contenedores corrugados
  const corr = texNormal(campoRepetible(64, 16, 1, 1, 0.01, 4), 64, 3, 1); corr.repeat.set(1, 1);
  const tonos = [0xc0392b, 0x2471a3, 0x1e8449, 0xd35400, 0x7f8c8d, 0xecf0f1, 0x884ea0, 0xf1c40f, 0x17202a];
  const lista = [];
  for (let fx = 0; fx < 5; fx++) for (let fz = 0; fz < 6; fz++) {
    if (Math.random() < 0.18) continue;
    const cx = 80 + fx * 17, cz = -310 + fz * 13; if (Math.abs(cx - 128) < 9) continue;
    const pila = 1 + Math.floor(Math.random() * 4);
    for (let k = 0; k < 2; k++) for (let h = 0; h < pila - (k && Math.random() < 0.4 ? 1 : 0); h++) lista.push([cx, 0.2 + h * 2.6, cz + k * 2.5, elegir(tonos)]);
    agregarCaja(cx - 3.1, cx + 3.1, cz - 1.3, cz + 3.8, 0.2 + pila * 2.6);
  }
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(6.1, 2.55, 2.44).translate(0, 1.28, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.4, normalMap: corr, normalScale: new THREE.Vector2(1.5, 1.5) }), lista.length);
  const m4 = new THREE.Matrix4(); lista.forEach((c, i) => { m4.makeTranslation(c[0], c[1], c[2]); im.setMatrixAt(i, m4); im.setColorAt(i, new THREE.Color(c[3])); });
  im.castShadow = im.receiveShadow = true; scene.add(im);
  // grúas pórtico
  const rojo = std(0xd9541e, 0.5, 0.5), blanco = std(0xeeeeee, 0.5, 0.4);
  for (const [gx, gz] of [[186, -242], [186, -298], [186, -270]]) {
    for (const [lx, lz] of [[-5, -6], [5, -6], [-5, 6], [5, 6]]) { add(new THREE.BoxGeometry(1, 30, 1), rojo, gx + lx, 15.2, gz + lz); }
    add(new THREE.BoxGeometry(12, 2, 14), rojo, gx, 30, gz);
    add(new THREE.BoxGeometry(60, 1.6, 2.2), rojo, gx + 18, 32, gz);
    add(new THREE.BoxGeometry(3, 3, 3), blanco, gx + 2, 29, gz + 3);
    add(new THREE.CylinderGeometry(0.05, 0.05, 20), std(0x111111), gx + 30, 22, gz);
    agregarCaja(gx - 5.5, gx + 5.5, gz - 6.5, gz + 6.5, 32);
  }
  // galpones
  for (const [wx, wz] of [[90, -236], [160, -236]]) {
    add(new THREE.BoxGeometry(36, 11, 16).translate(0, 5.5, 0), std(0x9aa0a3, 0.5, 0.5), wx, 0.2, wz);
    add(new THREE.CylinderGeometry(8.2, 8.2, 36, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(0), std(0x7f8689, 0.45, 0.6), wx, 11.2, wz).rotation.set(0, 0, Math.PI / 2);
    for (let k = -1; k <= 1; k++) add(new THREE.PlaneGeometry(5, 6), std(0x4a4f52, 0.6, 0.5), wx + k * 10, 3.2, wz + 8.05);
    agregarCaja(wx - 18, wx + 18, wz - 8, wz + 8, 18);
  }
  // barco de carga amarrado
  const barco = new THREE.Group(), L = 72, W = 13;
  const casco = new THREE.BoxGeometry(L, 8, W, 8, 1, 1), pc = casco.attributes.position;
  for (let i = 0; i < pc.count; i++) { const x = pc.getX(i), y = pc.getY(i); if (x > L / 2 - 10) pc.setZ(i, pc.getZ(i) * (1 - (x - (L / 2 - 10)) / 11)); if (y < 0) pc.setZ(i, pc.getZ(i) * 0.82); }
  casco.computeVertexNormals();
  const cm = new THREE.Mesh(casco, std(0x1f3550, 0.6, 0.3)); cm.position.y = 1; barco.add(cm);
  const fondo = new THREE.Mesh(new THREE.BoxGeometry(L - 4, 3, W * 0.8), std(0x8c2a1f, 0.7)); fondo.position.y = -3; barco.add(fondo);
  const puente = new THREE.Mesh(new THREE.BoxGeometry(9, 12, W - 2), std(0xf2f2f2, 0.5)); puente.position.set(-L / 2 + 7, 11, 0); barco.add(puente);
  const vent = new THREE.Mesh(new THREE.BoxGeometry(9.1, 1.4, W - 1.9), new THREE.MeshPhysicalMaterial({ color: 0x0b1820, roughness: 0.05, clearcoat: 1 })); vent.position.set(-L / 2 + 7, 15.5, 0); barco.add(vent);
  const chimenea = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 6, 14), std(0xc0392b, 0.5)); chimenea.position.set(-L / 2 + 5, 20, 0); barco.add(chimenea);
  for (let k = 0; k < 7; k++) for (let h = 0; h < 2; h++) for (const z of [-3, 0, 3]) { const c = new THREE.Mesh(new THREE.BoxGeometry(6, 2.5, 2.4), std(elegir(tonos), 0.55, 0.4)); c.position.set(-L / 2 + 16 + k * 7, 6.3 + h * 2.55, z); barco.add(c); }
  barco.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  barco.position.set(LUGARES.muelle.x + 4, 0, LUGARES.muelle.z); scene.add(barco);
  agregarCajaRot(LUGARES.muelle.x + 4, LUGARES.muelle.z, L, W, 18, 0);
  // faro al final del primer muelle
  const fx = MUELLES[0].x1 - 4, fz = (MUELLES[0].z0 + MUELLES[0].z1) / 2;
  for (let k = 0; k < 5; k++) add(new THREE.CylinderGeometry(1.6 - k * 0.15, 1.75 - k * 0.15, 3.2), std(k % 2 ? 0xc0392b : 0xf4f4f4, 0.5), fx, 0.7 + 1.6 + k * 3.2, fz);
  add(new THREE.CylinderGeometry(1.2, 1.2, 1.6, 12), new THREE.MeshBasicMaterial({ color: 0xfff2a0, toneMapped: false }), fx, 18.3, fz);
  add(new THREE.ConeGeometry(1.5, 1.6, 12), std(0x222222), fx, 19.9, fz);
  agregarCaja(fx - 1.8, fx + 1.8, fz - 1.8, fz + 1.8, 20);
  const letrero = cartel("PUERTO RAPOSA", 16, 2.4, "#123447", "#ffd23d"); letrero.position.set(128, 6, -226); scene.add(letrero);
  for (const dx of [-7, 7]) add(new THREE.CylinderGeometry(0.15, 0.15, 6), std(0x333333), 128 + dx, 3, -226);
}

// ---------------- Montaña: pinos, mirador, antena y letras gigantes ----------------
function decorarMontania() {
  const std = (c, r = 0.6, m = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const cerca = (x, z) => RUTA_MONTE.some((p, k) => k && distSeg2D(x, z, RUTA_MONTE[k - 1], p) < 9);
  const pinos = [], n = { baja: 350, media: 700, alta: 1300 }[perfil.calidad] || 600;
  for (let k = 0; k < n * 3 && pinos.length < n; k++) {
    const x = azar(-428, -215), z = azar(-280, 180), m = montania(x, z);
    if (m < 4 || m > 75 || cerca(x, z) || fbm2(x * 0.02, z * 0.02, 2) < 0.38) continue;
    pinos.push([x, alturaSuelo(x, z), z, azar(0.7, 1.5)]);
  }
  const tronco = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 2.4, 6).translate(0, 1.2, 0), std(0x4a3524, 1), pinos.length);
  const copa = new THREE.InstancedMesh(mergeGeometries([new THREE.ConeGeometry(1.8, 3.4, 8).translate(0, 3.6, 0), new THREE.ConeGeometry(1.4, 3, 8).translate(0, 5.3, 0), new THREE.ConeGeometry(0.9, 2.4, 8).translate(0, 6.9, 0)]), std(0xffffff, 0.85), pinos.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  pinos.forEach((p, i) => { m4.compose(v.set(p[0], p[1] - 0.2, p[2]), q.setFromEuler(e.set(0, azar(0, 6), 0)), s.setScalar(p[3])); tronco.setMatrixAt(i, m4); copa.setMatrixAt(i, m4); copa.setColorAt(i, new THREE.Color().setHSL(azar(0.28, 0.36), azar(0.35, 0.5), azar(0.14, 0.22))); });
  tronco.castShadow = copa.castShadow = true; copa.receiveShadow = true; scene.add(tronco, copa);
  // mirador y antena en la cima
  const hp = alturaSuelo(PICO.x, PICO.z);
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.5, 1.2, 24), std(0xbdb6a6, 0.8)); plat.position.set(PICO.x, hp + 0.2, PICO.z); plat.receiveShadow = true; scene.add(plat);
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; if (Math.abs(a - Math.PI * 0.4) < 0.4) continue; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1), std(0x333333, 0.5, 0.8)); b.position.set(PICO.x + Math.cos(a) * 8.8, hp + 1.3, PICO.z + Math.sin(a) * 8.8); scene.add(b); }
  const ant = new THREE.Group();
  for (let k = 0; k < 6; k++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.6 - k * 0.08, 0.7 - k * 0.08, 6, 4, 1, true), new THREE.MeshStandardMaterial({ color: k % 2 ? 0xc0392b : 0xf2f2f2, wireframe: true })); t.position.y = 3 + k * 6; ant.add(t); }
  const luzA = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false })); luzA.position.y = 37; ant.add(luzA);
  ant.position.set(PICO.x - 5, hp, PICO.z - 4); scene.add(ant);
  agregarCaja(PICO.x - 6.5, PICO.x - 3.5, PICO.z - 5.5, PICO.z - 2.5, hp + 40);
  // letras gigantes en la ladera mirando a la ciudad
  "RAPOSA".split("").forEach((l, k) => {
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
    x.fillStyle = "#fff"; x.font = "bold 240px Anton, Impact, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(l, 128, 140);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const z = -175 + k * 11, xx = -262, y = alturaSuelo(xx, z);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25 }));
    m.position.set(xx, y + 5, z); m.rotation.y = Math.PI / 2; m.rotation.x = 0; m.castShadow = true; scene.add(m);
  });
  const letrero = cartel("MIRADOR DEL PICO", 10, 1.6, "#3a5a28", "#ffffff"); letrero.position.set(RUTA_MONTE[1].x, alturaSuelo(RUTA_MONTE[1].x, RUTA_MONTE[1].z) + 4, RUTA_MONTE[1].z + 8); letrero.rotation.y = Math.PI / 2; scene.add(letrero);
}
function distSeg2D(x, z, a, b) { const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); }

function mobiliario() {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  // Faroles a lo largo de cada tramo de calle
  const faroles = [];
  const tramos = [...SEGMENTOS]; for (const r of EXTRAS) for (let k = 0; k < r.length - 1; k++) tramos.push([r[k], r[k + 1]]);
  for (const [a, b] of tramos) {
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, px = -uz, pz = ux;
    for (let t = 12, lado = 1; t < len - 10; t += 22, lado = -lado) {
      const x = a.x + ux * t + px * (MED + 0.8) * lado, z = a.z + uz * t + pz * (MED + 0.8) * lado;
      faroles.push([x, z, Math.atan2(-px * lado, -pz * lado)]);
    }
  }
  const poste = new THREE.InstancedMesh(mergeGeometries([new THREE.CylinderGeometry(0.09, 0.13, 7, 6).translate(0, 3.5, 0), new THREE.BoxGeometry(0.1, 0.1, 1.6).translate(0, 7, 0.75)]), new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5, metalness: 0.7 }), faroles.length);
  const foco = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.14, 0.7), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }), faroles.length);
  faroles.forEach((f, i) => { const ry = f[2], y = alturaSuelo(f[0], f[1]); poste.setMatrixAt(i, M(f[0], y, f[1], 0, ry, 0)); foco.setMatrixAt(i, M(f[0] + Math.sin(ry) * 1.5, y + 6.9, f[1] + Math.cos(ry) * 1.5, 0, ry, 0)); agregarCaja(f[0] - 0.15, f[0] + 0.15, f[1] - 0.15, f[1] + 0.15, 7); });
  poste.castShadow = true; scene.add(poste, foco);
  // Palmeras: malecón curvo, avenidas principales y aeropuerto
  const palmas = [];
  for (let z = -215; z < 84; z += 12) { const o = orilla(z); palmas.push([N(8, 0).x + (o - 31 - N(8, 0).x) + MED + 3, z], [o - 7 + azar(-2, 2), z + 6]); }
  for (const j of [3, 5]) for (let i = 0; i < XS.length - 1; i++) { const a = N(i, j), b = N(i + 1, j); for (const t of [0.3, 0.5, 0.7]) { const m = mid(a, b, t); palmas.push([m.x, m.z + MED + 1.6]); } }
  for (let x = -110; x < 40; x += 14) palmas.push([x, 101.5]);
  for (let x = PUERTO.x0 + 6; x < PUERTO.x1 - 40; x += 16) palmas.push([x, PUERTO.z1 - 3]);
  const lotes = {}, lote = (n, m, c = null) => (lotes[n] ||= []).push({ m, c });
  for (const [px, pz] of palmas) {
    if (Math.abs(pz - LUGARES.puesto.z) < 6 && px > 125) continue;
    if (cajasCerca(px, pz).some(b => Math.abs(b.c * (px - b.cx) - b.s * (pz - b.cz)) < b.hw + 0.5 && Math.abs(b.s * (px - b.cx) + b.c * (pz - b.cz)) < b.hd + 0.5)) continue;
    const sc = azar(1.0, 1.5), P = M(px, alturaSuelo(px, pz), pz, 0, azar(0, 6.3), 0, sc);
    for (let k = 0; k < 9; k++) lote("palmaT", P.clone().multiply(M(0.02 * k * k, 0.3 + k * 0.62, 0, 0, 0, -0.03 * k)));
    const top = M(1.62, 5.6, 0);
    for (let k = 0; k < 9; k++) lote("hoja", P.clone().multiply(top).multiply(M(0, 0, 0, 0, k * Math.PI * 2 / 9 + azar(-.2, .2), 0)).multiply(M(0, 0, 0, azar(0.3, 0.65), 0, 0)).multiply(M(0, 0, 1.3)), new THREE.Color().setHSL(azar(0.22, 0.28), 0.55, azar(0.2, 0.3)));
    agregarCaja(px - 0.3, px + 0.3, pz - 0.3, pz + 0.3, 6);
  }
  const arbol = (px, pz, sc) => {
    const y = alturaSuelo(px, pz);
    lote("tronco", M(px, y + 1.6 * sc, pz, 0, azar(0, 6), 0, sc));
    for (let c = 0; c < 5; c++) { const a = c / 5 * 6.28, r = c ? azar(0.8, 1.4) : 0; lote("copa", M(px + Math.cos(a) * r * sc, y + (c ? azar(3.4, 4.4) : 4.8) * sc, pz + Math.sin(a) * r * sc, azar(0, 6), azar(0, 6), 0, sc * azar(1.1, 1.5)), new THREE.Color().setHSL(azar(0.2, 0.27), azar(0.35, 0.55), azar(0.3, 0.42))); }
    agregarCaja(px - 0.4, px + 0.4, pz - 0.4, pz + 0.4, 5);
  };
  const parques = [];
  const piedra = new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.7 }), aguaF = new THREE.MeshPhysicalMaterial({ color: 0x2a8fb0, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 });
  for (let i = 0; i < XS.length - 1; i++) for (let j = 0; j < ZS.length - 1; j++) {
    const b = manzana(i, j), W = (lx, lz) => aMundo(b, lx, lz);
    if (b.tipo === "parque") {
      parques.push(b);
      for (let k = 0; k < 8; k++) { const lx = azar(b.x0 + 2, b.x1 - 2), lz = azar(b.z0 + 2, b.z1 - 2); if (Math.abs(lx) < 2.5 || Math.abs(lz) < 2.5) continue; const p = W(lx, lz); arbol(p.x, p.z, azar(0.9, 1.4)); }
    }
    if (b.tipo === "plaza") {
      const mx = b.cx, mz = b.cz;
      const pila = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.3, 0.8, 32), piedra); pila.position.set(mx, 0.4, mz);
      const espejo = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.1, 32), aguaF); espejo.position.set(mx, 0.75, mz);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 3.5, 12), piedra); col.position.set(mx, 2.2, mz);
      const copa = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 0.6, 0.5, 16), piedra); copa.position.set(mx, 4, mz);
      [pila, col, copa].forEach(m => { m.castShadow = m.receiveShadow = true; scene.add(m); }); scene.add(espejo);
      agregarCaja(mx - 5, mx + 5, mz - 5, mz + 5, 1);
      for (const [ax, az] of [[b.x0 + 4, b.z0 + 4], [b.x1 - 4, b.z0 + 4], [b.x0 + 4, b.z1 - 4], [b.x1 - 4, b.z1 - 4]]) { const p = W(ax, az); arbol(p.x, p.z, azar(1, 1.3)); }
    }
    if (b.tipo === "casas") for (let k = 0; k < 3; k++) { const p = W(azar(b.x0 + 2, b.x1 - 2), k % 2 ? b.z0 + 1.5 : b.z1 - 1.5); arbol(p.x, p.z, azar(0.8, 1.2)); }
    if (b.tipo === "comercial" || b.tipo === "mixto") for (const ax of [b.x0 - 1.2, b.x1 + 1.2]) if (Math.random() < 0.6) { const p = W(ax, azar(-6, 6)); arbol(p.x, p.z, azar(0.8, 1.1)); }
  }
  // Semáforos en las esquinas
  const sem = []; for (let i = 0; i < XS.length; i++) for (let j = 0; j < ZS.length - 1; j++) { const n = N(i, j); sem.push([n.x + MED + 0.6, n.z + MED + 0.6, 0], [n.x - MED - 0.6, n.z - MED - 0.6, Math.PI]); }
  const pSem = new THREE.InstancedMesh(mergeGeometries([new THREE.CylinderGeometry(0.08, 0.1, 5.2, 6).translate(0, 2.6, 0), new THREE.BoxGeometry(0.08, 0.08, 3.4).translate(0, 5.1, -1.7)]), new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5, metalness: 0.7 }), sem.length);
  const cSem = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 1.2, 0.35), new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.6 }), sem.length);
  const lSem = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), sem.length);
  sem.forEach((q2, k) => {
    pSem.setMatrixAt(k, M(q2[0], 0, q2[1], 0, q2[2], 0)); const ox = q2[0] + Math.sin(q2[2] + Math.PI) * 3.2, oz = q2[1] + Math.cos(q2[2] + Math.PI) * 3.2;
    cSem.setMatrixAt(k, M(ox, 4.5, oz, 0, q2[2], 0)); const rojo = k % 3 === 0;
    lSem.setMatrixAt(k, M(ox + Math.sin(q2[2]) * 0.19, rojo ? 4.85 : 4.15, oz + Math.cos(q2[2]) * 0.19)); lSem.setColorAt(k, new THREE.Color(rojo ? 0xff2a2a : 0x3dff7a));
  });
  pSem.castShadow = cSem.castShadow = true; scene.add(pSem, cSem, lSem);
  const crear = (n, geo, mat) => {
    const arr = lotes[n] || []; if (!arr.length) return;
    const im = new THREE.InstancedMesh(geo, mat, arr.length);
    arr.forEach((it, i) => { im.setMatrixAt(i, it.m); if (it.c) im.setColorAt(i, it.c); });
    im.castShadow = im.receiveShadow = true; scene.add(im);
  };
  crear("palmaT", new THREE.CylinderGeometry(0.16, 0.21, 0.68, 8), new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 1, normalMap: MAT.corteza }));
  const gh = new THREE.BoxGeometry(0.7, 0.03, 2.7, 3, 1, 8), ph = gh.attributes.position;
  for (let i = 0; i < ph.count; i++) { const z = ph.getZ(i), xx = ph.getX(i); ph.setY(i, ph.getY(i) - z * z * 0.08 - Math.abs(xx) * 0.25); ph.setX(i, xx * (1 - Math.abs(z) / 1.7)); }
  gh.computeVertexNormals();
  crear("hoja", gh, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide, envMapIntensity: 0.5 }));
  crear("tronco", new THREE.CylinderGeometry(0.2, 0.36, 3.2, 9), new THREE.MeshStandardMaterial({ color: 0x5b4030, roughness: 1, normalMap: MAT.corteza }));
  const tarjetas = [];
  for (let k = 0; k < 22; k++) {
    const qg = new THREE.PlaneGeometry(1.15, 1.15), d = new THREE.Vector3().randomDirection().multiplyScalar(Math.cbrt(Math.random()) * 0.75);
    qg.lookAt(new THREE.Vector3().randomDirection()); qg.translate(d.x, d.y * 0.8, d.z);
    const nn = qg.attributes.normal, pp = qg.attributes.position;
    for (let i = 0; i < nn.count; i++) { const o = new THREE.Vector3().fromBufferAttribute(pp, i).normalize(); nn.setXYZ(i, o.x, o.y + 0.3, o.z); }
    tarjetas.push(qg);
  }
  crear("copa", mergeGeometries(tarjetas), new THREE.MeshStandardMaterial({ color: 0xffffff, map: MAT.hojas, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, envMapIntensity: 0.45 }));
  const hojasP = [];
  for (let k = 0; k < 4; k++) {
    const g = new THREE.BufferGeometry(), w = 0.055, h = azar(0.5, 0.8), cu = azar(0.08, 0.18);
    g.setAttribute("position", new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * .6, h * .5, cu * .4, w * .6, h * .5, cu * .4, 0, h, cu], 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, .3, 0, 1, .3, 0, 1, .3, 0, 1, .3, 0, 1, .3], 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute([.35, .35, .35, .35, .35, .35, .75, .75, .75, .75, .75, .75, 1.1, 1.1, 1.0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); g.rotateY(k * Math.PI / 2 + azar(-.4, .4)); hojasP.push(g);
  }
  const matP = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.5 });
  matP.onBeforeCompile = sh => { sh.uniforms.uTiempo = uTiempo; sh.vertexShader = "uniform float uTiempo;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat fase = instanceMatrix[3][0]*0.31 + instanceMatrix[3][2]*0.23; transformed.x += sin(uTiempo*1.9 + fase)*0.12*position.y*position.y;"); };
  const pasto = new THREE.InstancedMesh(mergeGeometries(hojasP), matP, Q.pasto);
  const zonas = parques.map(b => [b.x0, b.x1, b.z0, b.z1, b]).concat([[PISTA_X0, PISTA_X1, 137, PISTA_Z - 16], [PISTA_X0, PISTA_X1, PISTA_Z + 16, 205]]);
  for (let i = 0; i < Q.pasto; i++) {
    const [x0, x1, z0, z1, fb] = elegir(zonas); let gx = azar(x0, x1), gz = azar(z0, z1); if (fb) { const w = aMundo(fb, gx, gz); gx = w.x; gz = w.z; }
    m4.compose(v.set(gx, 0, gz), q.setFromEuler(e.set(0, azar(0, 6), 0)), s.set(azar(0.8, 1.3), azar(0.7, 1.4), azar(0.8, 1.3)));
    pasto.setMatrixAt(i, m4); pasto.setColorAt(i, new THREE.Color().setHSL(azar(0.2, 0.27), azar(0.45, 0.6), azar(0.22, 0.34)));
  }
  pasto.receiveShadow = true; scene.add(pasto);
}

// ---------------- Marcadores de misión ----------------
function crearMarcadores() {
  marcador = new THREE.Group();
  const haz = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 120, 24, 1, true).translate(0, 60, 0), new THREE.MeshBasicMaterial({ color: 0xffd23d, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const anillo = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23d, transparent: true, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
  anillo.position.y = 0.08;
  const flecha = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.6, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffd23d, toneMapped: false }));
  flecha.position.y = 4.5;
  marcador.add(haz, anillo, flecha); marcador.userData = { anillo, flecha, haz }; marcador.visible = false; scene.add(marcador);
  aro = new THREE.Mesh(new THREE.TorusGeometry(10, 0.7, 12, 48), new THREE.MeshBasicMaterial({ color: 0x2de2e6, transparent: true, opacity: 0.85, toneMapped: false }));
  aro.visible = false; scene.add(aro);
}
const objetivoMision = { pos: null, radio: 4, aire: false };
function ponerMarcador(pos, opts = {}) {
  objetivoMision.pos = pos ? new THREE.Vector3(pos.x, pos.y || 0, pos.z) : null;
  objetivoMision.radio = opts.radio || 4; objetivoMision.aire = !!opts.aire; objetivoMision.color = opts.color || 0xffd23d;
  marcador.visible = !!pos && !opts.aire; aro.visible = !!pos && !!opts.aire;
  if (!pos) return;
  if (opts.aire) { aro.position.copy(objetivoMision.pos); aro.rotation.y = opts.yaw || 0; aro.scale.setScalar(objetivoMision.radio / 10); }
  else {
    marcador.position.set(pos.x, alturaSuelo(pos.x, pos.z), pos.z);
    const s = objetivoMision.radio / 3; marcador.userData.anillo.scale.set(s, 1, s); marcador.userData.haz.scale.set(s, 1, s);
    [marcador.userData.anillo, marcador.userData.flecha, marcador.userData.haz].forEach(m => m.material.color.set(objetivoMision.color));
  }
}

// ---------------- Autos y aviones ----------------
const geoV = {};
function crearAuto(tipo, color) {
  if (!geoV.rueda) {
    Object.assign(geoV, { rueda: new THREE.CylinderGeometry(0.36, 0.36, 0.28, 18).rotateZ(Math.PI / 2), llanta: new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10).rotateZ(Math.PI / 2), faro: new THREE.BoxGeometry(0.42, 0.14, 0.06), cubo: new THREE.BoxGeometry(1, 1, 1) });
    Object.assign(MAT, {
      goma: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }), cromo: new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.2, metalness: 1 }),
      vidrioAuto: new THREE.MeshPhysicalMaterial({ color: 0x0c1418, roughness: 0.04, metalness: 0.2, clearcoat: 1 }),
      faroD: new THREE.MeshBasicMaterial({ color: 0xfff4d6, toneMapped: false }), faroT: new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false }), negro: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 }),
    });
  }
  const dep = tipo === "deportivo", suv = tipo === "suv", L = dep ? 4.3 : 4.5, W = 1.9, H = suv ? 0.95 : dep ? 0.6 : 0.72;
  const pintura = new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06 });
  const g = new THREE.Group(), cuerpo = new THREE.Group(); g.add(cuerpo);
  const caja = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(geoV.cubo, mat); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = true; return m; };
  const base = new THREE.BoxGeometry(W, H, L, 1, 1, 4), pb = base.attributes.position;
  for (let i = 0; i < pb.count; i++) { const z = pb.getZ(i), y = pb.getY(i); if (y > 0 && z > L * 0.3) pb.setY(i, y - (dep ? 0.18 : 0.12)); }
  base.computeVertexNormals();
  const carr = new THREE.Mesh(base, pintura); carr.position.y = 0.38 + H / 2; carr.castShadow = true; cuerpo.add(carr);
  const cab = new THREE.BoxGeometry(W * 0.86, dep ? 0.45 : 0.6, L * (dep ? 0.42 : 0.5)), pc = cab.attributes.position;
  for (let i = 0; i < pc.count; i++) if (pc.getY(i) > 0) { pc.setX(i, pc.getX(i) * 0.86); pc.setZ(i, pc.getZ(i) * 0.7); }
  cab.computeVertexNormals();
  const cabina = new THREE.Mesh(cab, MAT.vidrioAuto); cabina.position.set(0, 0.38 + H + (dep ? 0.22 : 0.3), dep ? -0.3 : -0.15); cabina.castShadow = true; cuerpo.add(cabina);
  const techo = new THREE.Mesh(new THREE.BoxGeometry(W * 0.72, 0.06, L * (dep ? 0.28 : 0.33)), pintura); techo.position.set(0, cabina.position.y + (dep ? 0.23 : 0.31), cabina.position.z); cuerpo.add(techo);
  cuerpo.add(caja(W + 0.04, 0.22, 0.2, MAT.negro, 0, 0.45, L / 2), caja(W + 0.04, 0.22, 0.2, MAT.negro, 0, 0.45, -L / 2));
  for (const l of [-1, 1]) {
    const fd = new THREE.Mesh(geoV.faro, MAT.faroD); fd.position.set(l * 0.62, 0.38 + H * 0.6 - (dep ? 0.1 : 0.05), L / 2 + 0.01); cuerpo.add(fd);
    const ft = new THREE.Mesh(geoV.faro, MAT.faroT); ft.position.set(l * 0.62, 0.38 + H * 0.7, -L / 2 - 0.01); cuerpo.add(ft);
  }
  if (tipo === "taxi") cuerpo.add(caja(0.7, 0.22, 0.3, new THREE.MeshBasicMaterial({ color: 0xfff1a0, toneMapped: false }), 0, techo.position.y + 0.14, techo.position.z));
  const ruedas = [], delanteras = [];
  for (const [rx, rz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const piv = new THREE.Group(); piv.position.set(rx * (W / 2 - 0.08), 0.36, rz * L * 0.32);
    const r = new THREE.Mesh(geoV.rueda, MAT.goma), ll = new THREE.Mesh(geoV.llanta, MAT.cromo); r.castShadow = true;
    const giro = new THREE.Group(); giro.add(r, ll); piv.add(giro); g.add(piv); ruedas.push(giro); if (rz > 0) delanteras.push(piv);
  }
  scene.add(g);
  return { tipo: "auto", modelo: tipo, g, cuerpo, ruedas, delanteras, vel: 0, yaw: 0, vida: 100, trafico: false, color, pintura };
}
function crearAvion(franja) {
  const blanco = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f2, roughness: 0.25, metalness: 0.3, clearcoat: 1 });
  const color = new THREE.MeshPhysicalMaterial({ color: franja, roughness: 0.3, metalness: 0.3, clearcoat: 1 });
  const g = new THREE.Group(), m = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  m(new THREE.CapsuleGeometry(0.85, 6.5, 8, 18).rotateX(Math.PI / 2), blanco, 0, 0, 0);
  m(new THREE.CylinderGeometry(0.87, 0.87, 5.2, 18, 1, true).rotateX(Math.PI / 2), color, 0, -0.35, 0.2).scale.set(1, 0.25, 1);
  m(new THREE.SphereGeometry(0.8, 18, 12), MAT.vidrioAuto, 0, 0.45, 1.9).scale.set(0.8, 0.6, 1.4);
  m(new THREE.BoxGeometry(13, 0.16, 1.9), blanco, 0, 0.55, 0.6);
  m(new THREE.BoxGeometry(1.4, 0.18, 1.9), color, 6.0, 0.55, 0.6); m(new THREE.BoxGeometry(1.4, 0.18, 1.9), color, -6.0, 0.55, 0.6);
  m(new THREE.BoxGeometry(4.6, 0.12, 1.1), blanco, 0, 0.2, -3.8);
  m(new THREE.BoxGeometry(0.14, 2.0, 1.5), color, 0, 1.15, -3.9);
  m(new THREE.ConeGeometry(0.35, 0.6, 12).rotateX(Math.PI / 2), MAT.cromo, 0, 0, 4.35);
  const helice = new THREE.Group(); helice.position.set(0, 0, 4.6); g.add(helice);
  helice.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.2, 0.06), MAT.negro));
  for (const [x, z] of [[1.4, 0.8], [-1.4, 0.8], [0, 3.2]]) { m(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), MAT.negro, x, -0.6, z); m(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 14).rotateZ(Math.PI / 2), MAT.goma, x, -0.85, z); }
  for (const l of [-1, 1]) { const luz = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: l > 0 ? 0x22ff44 : 0xff2222, toneMapped: false })); luz.position.set(l * 6.7, 0.55, 0.6); g.add(luz); }
  g.rotation.order = "YXZ"; scene.add(g);
  return { tipo: "avion", g, helice, vel: 0, acel: 0, yaw: 0, pitch: 0, roll: 0, enAire: false, despego: false, destruido: false };
}
const ALTO_AVION = 1.15;
function vecinos(i, j) { return [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < XS.length && b < ZS.length); }
const nodoPos = (i, j) => N(i, j).clone();
const COLORES = [0xc0392b, 0x2c3e50, 0xecf0f1, 0x16a085, 0x8e44ad, 0x111111, 0xd35400, 0x2980b9, 0xbdc3c7, 0xf1c40f, 0xff3d8b];
const TIPOS = ["sedan", "sedan", "suv", "deportivo", "taxi"];
function autoTrafico(tipo, color, i, j, vel) {
  const t = tipo || elegir(TIPOS), a = crearAuto(t, color ?? (t === "taxi" ? 0xf2c230 : elegir(COLORES)));
  i ??= Math.floor(Math.random() * XS.length); j ??= Math.floor(Math.random() * ZS.length);
  Object.assign(a, { trafico: true, A: [i, j], B: elegir(vecinos(i, j)), prog: azar(0, 20), velCrucero: vel || azar(8, 12) });
  colocarTrafico(a, 0); autos.push(a); return a;
}
function vehiculos() {
  for (let k = 0; k < Q.trafico; k++) autoTrafico();
  // Estacionados junto a la vereda de tramos al azar
  for (let k = 0; k < Q.estacionados; k++) {
    const [p0, p1] = elegir(SEGMENTOS), dx = p1.x - p0.x, dz = p1.z - p0.z, len = Math.hypot(dx, dz), t = azar(12, len - 12), l = elegir([-1, 1]);
    const ux = dx / len, uz = dz / len, x = p0.x + ux * t - uz * (MED - 1.3) * l, z = p0.z + uz * t + ux * (MED - 1.3) * l;
    const tp = elegir(TIPOS), a = crearAuto(tp, tp === "taxi" ? 0xf2c230 : elegir(COLORES));
    a.yaw = Math.atan2(ux, uz) + (l > 0 ? 0 : Math.PI); a.g.position.set(x, 0, z); a.g.rotation.y = a.yaw; autos.push(a);
  }
  let nP = 0; const maxP = { baja: 6, media: 14, alta: 28 }[perfil.calidad] || 12;
  for (const b of Object.values(PLAN)) for (const [lx, lz, ry] of b.autos) {
    if (nP++ >= maxP) break;
    const t = elegir(TIPOS), a = crearAuto(t, t === "taxi" ? 0xf2c230 : elegir(COLORES)), w = aMundo(b, lx, lz);
    a.g.position.set(w.x, 0, w.z); a.yaw = ry + b.ang; a.g.rotation.y = a.yaw; autos.push(a);
  }
  // En el puerto, una camioneta y un deportivo junto a la salida
  const I = LUGARES.inicio, dep = crearAuto("deportivo", 0xff3d8b); dep.g.position.set(I.x + 2.5, 0, I.z - 8); dep.yaw = 0; dep.g.rotation.y = 0; autos.push(dep);
  const pick = crearAuto("suv", 0x2c3e50); pick.g.position.set(140, 0.2, -250); pick.yaw = Math.PI; pick.g.rotation.y = Math.PI; autos.push(pick);
  [[-95, 0xff3d8b], [-55, 0x2de2e6], [-15, 0xff9a3c]].forEach(([x, c]) => { const av = crearAvion(c); av.base = { x, z: 124, yaw: Math.PI / 2 }; reiniciarAvion(av); aviones.push(av); });
}
function reiniciarAvion(av) {
  Object.assign(av, { destruido: false, vel: 0, acel: 0, pitch: 0, roll: 0, enAire: false, despego: false, yaw: av.base.yaw });
  av.g.visible = true; av.g.position.set(av.base.x, ALTO_AVION, av.base.z); av.g.rotation.set(0, av.yaw, 0);
}
function colocarTrafico(a, dt) {
  const A = nodoPos(...a.A), B = nodoPos(...a.B), d = B.clone().sub(A), len = d.length(); d.normalize();
  a.g.position.copy(A).addScaledVector(d, a.prog).addScaledVector(new THREE.Vector3(-d.z, 0, d.x), 3);
  const y = Math.atan2(d.x, d.z); a.yaw = dt ? a.yaw + angDif(y, a.yaw) * Math.min(1, dt * 6) : y; a.g.rotation.y = a.yaw;
  return len;
}

// ---------------- Capibara ----------------
function crearCapibara() {
  const pelo = new THREE.MeshPhysicalMaterial({ color: 0x8b5a35, roughness: 0.9, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xe0a870), normalMap: MAT.pelo, normalScale: new THREE.Vector2(0.6, 0.6) });
  const peloO = new THREE.MeshPhysicalMaterial({ color: 0x5e3b22, roughness: 0.95, sheen: 0.8, sheenColor: new THREE.Color(0xa87a50), normalMap: MAT.pelo });
  const nariz = new THREE.MeshPhysicalMaterial({ color: 0x2b1d16, roughness: 0.45, clearcoat: 0.6 }), ojo = new THREE.MeshPhysicalMaterial({ color: 0x0a0806, roughness: 0.05, clearcoat: 1 });
  const esf = new THREE.SphereGeometry(1, 40, 28);
  const parte = (mat, x, y, z, sx, sy, sz, rx = 0) => { const m = new THREE.Mesh(esf, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.x = rx; return m; };
  capi = new THREE.Group();
  cuerpoCapi = parte(pelo, 0, 0.92, 0, 0.6, 0.56, 0.92);
  capi.add(cuerpoCapi, parte(pelo, 0, 0.88, -0.45, 0.58, 0.55, 0.55), parte(pelo, 0, 1.08, 0.55, 0.46, 0.46, 0.5), parte(pelo, 0, 1.28, 0.98, 0.33, 0.35, 0.46, 0.25), parte(peloO, 0, 1.13, 1.33, 0.28, 0.25, 0.28), parte(nariz, 0, 1.2, 1.56, 0.15, 0.07, 0.07));
  for (const l of [-1, 1]) capi.add(parte(ojo, 0.24 * l, 1.4, 1.17, 0.065, 0.065, 0.065), parte(peloO, 0.24 * l, 1.58, 0.82, 0.11, 0.12, 0.055));
  [[0.33, 0.5], [-0.33, 0.5], [0.33, -0.48], [-0.33, -0.48]].forEach(([x, z]) => { const piv = new THREE.Group(); piv.position.set(x, 0.62, z); const pata = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.38, 6, 12), peloO); pata.position.y = -0.31; piv.add(pata); capi.add(piv); patas.push(piv); });
  lanzadorG = new THREE.Group(); lanzadorG.position.set(0, 1.62, 0.1); lanzadorG.rotation.x = -0.1;
  const metal = (c, r = 0.35) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.75 });
  const cil = (r1, r2, l, mat, z = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l, 20), mat); m.rotation.x = Math.PI / 2; m.position.z = z; return m; };
  const soporte = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.45), new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.7 })); soporte.position.y = -0.18; lanzadorG.add(soporte);
  const mods = [
    () => { const g = new THREE.Group(); g.add(cil(0.15, 0.17, 1.0, metal(0x2e5b45)), cil(0.19, 0.19, 0.1, metal(0xf2c230, 0.2), 0.48)); return g; },
    () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const b = cil(0.05, 0.05, 1.1, metal(0x333338)); b.position.set(Math.cos(i * 2.1) * 0.08, Math.sin(i * 2.1) * 0.08, 0.1); g.add(b); } const t = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.2, 16), metal(0x6b4a2f, 0.6)); t.rotation.z = Math.PI / 2; t.position.set(0, -0.05, -0.25); g.add(t); return g; },
    () => { const g = new THREE.Group(); [-0.09, 0.09].forEach(x => { const b = cil(0.08, 0.08, 1.0, metal(0x55402a, 0.5)); b.position.x = x; g.add(b); }); g.add(cil(0.2, 0.2, 0.3, metal(0xd9a530, 0.3), -0.3)); return g; },
    () => { const g = new THREE.Group(); g.add(cil(0.24, 0.24, 1.3, metal(0x3d4a2a, 0.5)), cil(0.3, 0.26, 0.2, metal(0xc0392b, 0.4), 0.65), cil(0.28, 0.28, 0.15, metal(0x222222), -0.6)); return g; },
  ];
  mods.forEach((f, i) => { const g = f(), boca = new THREE.Object3D(); boca.position.z = i === 3 ? 0.8 : 0.62; g.add(boca); g.userData.boca = boca; g.visible = i === 0; lanzadorG.add(g); lanzadores.push(g); });
  capi.add(lanzadorG);
  capi.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  scene.add(capi);
}

// ---------------- Cocodrilos ----------------
const geoC = {};
function crearCoco(jefe, opts = {}) {
  if (!geoC.cuerpo) Object.assign(geoC, {
    cuerpo: new THREE.SphereGeometry(1, 28, 16), escama: new THREE.ConeGeometry(0.08, 0.2, 5), cabeza: new THREE.BoxGeometry(0.72, 0.34, 0.8, 2, 2, 2),
    mandS: new THREE.BoxGeometry(0.5, 0.18, 1.05, 2, 1, 3), mandI: new THREE.BoxGeometry(0.46, 0.11, 1.0), diente: new THREE.ConeGeometry(0.03, 0.1, 5),
    ojo: new THREE.SphereGeometry(0.1, 14, 10), pupila: new THREE.BoxGeometry(0.02, 0.11, 0.03), cola: new THREE.ConeGeometry(0.36, 1.0, 12), pata: new THREE.CapsuleGeometry(0.1, 0.3, 4, 8),
  });
  const tono = opts.color ?? (jefe ? 0x2f3b1c : new THREE.Color().setHSL(azar(0.18, 0.24), 0.42, azar(0.16, 0.22)).getHex());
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
  for (let i = 0; i < 10; i++) for (const l of [-1, 0, 1]) { if (l === 0 && i % 2) continue; const e = new THREE.Mesh(geoC.escama, oscura); e.position.set(0.16 * l, 0.63 - Math.abs(l) * 0.03, -1.0 + i * 0.22); cuerpo.add(e); }
  const cab = new THREE.Mesh(geoC.cabeza, piel); cab.position.set(0, 0.5, 1.35);
  const mS = new THREE.Mesh(geoC.mandS, piel); mS.position.set(0, 0.5, 2.1);
  const mandI = new THREE.Group(); mandI.position.set(0, 0.37, 1.62);
  const mI = new THREE.Mesh(geoC.mandI, vientre); mI.position.z = 0.48; mandI.add(mI);
  for (let i = 0; i < 6; i++) for (const l of [-1, 1]) {
    const d = new THREE.Mesh(geoC.diente, MAT.diente); d.rotation.x = Math.PI; d.position.set(0.22 * l, 0.37, 1.7 + i * 0.15); g.add(d);
    const d2 = new THREE.Mesh(geoC.diente, MAT.diente); d2.position.set(0.2 * l, 0.1, 0.15 + i * 0.15); mandI.add(d2);
  }
  for (const l of [-1, 1]) { const o = new THREE.Mesh(geoC.ojo, MAT.ojoC); o.position.set(0.23 * l, 0.72, 1.25); g.add(o); const pu = new THREE.Mesh(geoC.pupila, MAT.pupila); pu.position.set(0.23 * l, 0.73, 1.345); g.add(pu); }
  if (opts.corona) {
    const oro = new THREE.MeshStandardMaterial({ color: 0xffc83d, roughness: 0.2, metalness: 1, emissive: 0x553300, emissiveIntensity: 0.4 });
    const cor = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.18, 10, 1, true), oro); cor.position.set(0, 0.78, 1.3); g.add(cor);
    for (let k = 0; k < 5; k++) { const p = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 4), oro); const a = k / 5 * Math.PI * 2; p.position.set(Math.cos(a) * 0.25, 0.95, 1.3 + Math.sin(a) * 0.25); g.add(p); }
    const lentes = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.04), new THREE.MeshPhysicalMaterial({ color: 0x111111, roughness: 0.05, clearcoat: 1 })); lentes.position.set(0, 0.73, 1.37); g.add(lentes);
  }
  const colaSeg = []; let padre = cuerpo;
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Group(); s.position.set(0, i === 0 ? 0.4 : 0, i === 0 ? -1.15 : -0.62);
    const m = new THREE.Mesh(geoC.cola, piel); m.rotation.x = -Math.PI / 2; const k = 1 - i * 0.22; m.scale.set(k, k * 0.9, 0.5 * k); m.position.z = -0.35;
    s.add(m); padre.add(s); padre = s; colaSeg.push(s);
  }
  const patasC = [];
  [[0.48, 0.6], [-0.48, 0.6], [0.48, -0.6], [-0.48, -0.6]].forEach(([x, z]) => { const p = new THREE.Mesh(geoC.pata, oscura); p.position.set(x, 0.18, z); p.rotation.z = Math.sign(x) * 1.1; cuerpo.add(p); patasC.push(p); });
  g.add(cuerpo, cab, mS, mandI);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  const esc = opts.escala || (jefe ? 2.1 : azar(0.85, 1.12));
  g.scale.setScalar(esc); scene.add(g);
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
    Object.assign(geoP, { banana: new THREE.TorusGeometry(0.3, 0.085, 10, 18, Math.PI * 0.85), punta: new THREE.SphereGeometry(0.06, 6, 4), coco: new THREE.SphereGeometry(0.15, 12, 8), pina: new THREE.SphereGeometry(0.13, 10, 8), copete: new THREE.ConeGeometry(0.07, 0.16, 6), sandia: new THREE.SphereGeometry(0.34, 20, 14) });
    Object.assign(MAT, {
      banana: new THREE.MeshPhysicalMaterial({ color: 0xf5cf2a, roughness: 0.45, clearcoat: 0.3 }), puntaB: new THREE.MeshStandardMaterial({ color: 0x4a3518 }),
      coco: new THREE.MeshStandardMaterial({ color: 0x4a3018, roughness: 1, normalMap: MAT.rocaN }), pina: new THREE.MeshStandardMaterial({ color: 0xe0a020, roughness: 0.7, normalMap: MAT.escamas }),
      copete: new THREE.MeshStandardMaterial({ color: 0x2f7a2a }), sandiaM: new THREE.MeshPhysicalMaterial({ map: MAT.sandia, roughness: 0.35, clearcoat: 0.5 }),
    });
  }
  const g = new THREE.Group();
  if (id === "banana") { const a = Math.PI * 0.85, p2 = new THREE.Mesh(geoP.punta, MAT.puntaB); p2.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0); const p1 = new THREE.Mesh(geoP.punta, MAT.puntaB); p1.position.x = 0.3; g.add(new THREE.Mesh(geoP.banana, MAT.banana), p1, p2); }
  else if (id === "coco") g.add(new THREE.Mesh(geoP.coco, MAT.coco));
  else if (id === "pina") { const p = new THREE.Mesh(geoP.pina, MAT.pina); p.scale.y = 1.4; const c = new THREE.Mesh(geoP.copete, MAT.copete); c.position.y = 0.22; g.add(p, c); }
  else g.add(new THREE.Mesh(geoP.sandia, MAT.sandiaM));
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function crearCaja() {
  MAT.caja ||= new THREE.MeshStandardMaterial({ color: 0xa8743f, roughness: 0.8, normalMap: MAT.corteza });
  const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.6), MAT.caja); b.castShadow = true;
  const f1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), MAT.naranja); f1.position.set(-0.15, 0.3, 0);
  const f2 = new THREE.Mesh(geoP.coco, MAT.coco); f2.position.set(0.18, 0.3, 0.05);
  g.add(b, f1, f2); return g;
}

// =====================================================================
// Partículas y explosiones
// =====================================================================
const NP = 1500, pPos = new Float32Array(NP * 3).fill(-999), pCol = new Float32Array(NP * 3), pVel = new Float32Array(NP * 3), pVida = new Float32Array(NP), pGrav = new Float32Array(NP);
let geoPart, pSig = 0;
function iniciarParticulas() {
  geoPart = new THREE.BufferGeometry();
  geoPart.setAttribute("position", new THREE.BufferAttribute(pPos, 3)); geoPart.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
  const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d"), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,.8)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(geoPart, new THREE.PointsMaterial({ size: 0.32, vertexColors: true, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  pts.frustumCulled = false; scene.add(pts);
}
const tmpC = new THREE.Color();
function chispas(p, color, n, vel = 5, arriba = 4, grav = 13) {
  tmpC.set(color);
  for (let k = 0; k < n; k++) {
    const i = pSig; pSig = (pSig + 1) % NP;
    pPos.set([p.x, p.y, p.z], i * 3); pVel.set([azar(-vel, vel), azar(0.5, arriba + vel * 0.5), azar(-vel, vel)], i * 3);
    const v = azar(0.75, 1.2); pCol.set([tmpC.r * v, tmpC.g * v, tmpC.b * v], i * 3); pVida[i] = azar(0.4, 1.0); pGrav[i] = grav;
  }
}
const destellos = [];
function explosion(p, radio, grande = false) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.9, toneMapped: false }));
  m.position.copy(p); scene.add(m); destellos.push({ m, t: 0, radio });
  luzExplosion.position.copy(p); luzExplosion.intensity = grande ? 3000 : 900;
  chispas(p, 0xff7a1a, grande ? 90 : 40, grande ? 10 : 7, 6); chispas(p, 0x333333, grande ? 60 : 20, 4, 8, 2); chispas(p, 0xffe0a0, 20, 4, 6);
}

// =====================================================================
// Sonido sintetizado
// =====================================================================
let ac = null, ruidoBuf = null, oceano = null, maestro = null, motor = null;
function iniciarAudio() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      maestro = ac.createGain(); maestro.connect(ac.destination);
      ruidoBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource(); src.buffer = ruidoBuf; src.loop = true;
      const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 380;
      oceano = ac.createGain(); oceano.gain.value = 0.03; src.connect(f).connect(oceano).connect(maestro); src.start();
    }
    maestro.gain.value = perfil.sonido ? 1 : 0;
    if (ac.state === "suspended") ac.resume();
  } catch (e) { ac = null; }
}
function tono(f1, f2, dur, tipo = "sine", vol = 0.15, retraso = 0) {
  if (!ac) return;
  const t = ac.currentTime + retraso, o = ac.createOscillator(), g = ac.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(maestro); o.start(t); o.stop(t + dur + 0.02);
}
function ruido(dur, vol, freq, q = 1, tipo = "bandpass") {
  if (!ac) return;
  const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = ruidoBuf; f.type = tipo; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(maestro); s.start(t, Math.random()); s.stop(t + dur);
}
function motorEncender(tipo) {
  motorApagar(); if (!ac) return;
  const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
  o.type = "sawtooth"; o2.type = "square"; f.type = "lowpass"; f.frequency.value = tipo === "avion" ? 900 : 500; g.gain.value = tipo === "avion" ? 0.05 : 0.045;
  o.connect(f); o2.connect(f); f.connect(g).connect(maestro); o.start(); o2.start(); motor = { o, o2, g, tipo };
}
function motorApagar() { if (motor) { try { motor.o.stop(); motor.o2.stop(); } catch (e) {} motor = null; } }
function motorSonar(v, extra = 0) {
  if (!motor) return;
  const f = (motor.tipo === "avion" ? 55 + extra * 70 : 38) + Math.abs(v) * (motor.tipo === "avion" ? 1.2 : 3.2);
  motor.o.frequency.setTargetAtTime(f, ac.currentTime, 0.05); motor.o2.frequency.setTargetAtTime(f * 0.501, ac.currentTime, 0.05);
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
  choque: () => { ruido(0.35, 0.5, 600, 0.6); tono(90, 40, 0.25, "square", 0.1); },
  puerta: () => { ruido(0.08, 0.3, 1500, 1); tono(200, 120, 0.08, "square", 0.05, 0.05); },
  bocina: () => { tono(415, 415, 0.25, "square", 0.06); tono(330, 330, 0.25, "square", 0.05); },
  logro: () => { [523, 659, 784, 1047].forEach((f, i) => tono(f, f, 0.18, "triangle", 0.1, i * 0.09)); },
  checkpoint: () => { tono(880, 1320, 0.12, "triangle", 0.1); tono(1320, 1760, 0.12, "triangle", 0.08, 0.08); },
  falla: () => { [392, 330, 262].forEach((f, i) => tono(f, f * 0.98, 0.3, "sawtooth", 0.07, i * 0.2)); },
  dialogo: () => tono(660, 880, 0.05, "sine", 0.05),
  victoria: () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tono(f, f, 0.22, "triangle", 0.1, i * 0.13)); },
};

// =====================================================================
// Estado del juego
// =====================================================================
let estado = "carga", modoJuego = "supervivencia", historia = null;
let vida, puntos, oleada, porSalir, tSalida, tEntreOleadas, jefePendiente, armaSel, municion;
let velY = 0, enSuelo = true, pasoAnim = 0, tDisparo = 0, tInmune = 0, sacudida = 0, retroceso = 0;
let enemigos = [], proyectiles = [], premios = [];
let yaw = 0, pitch = 0.3, disparando = false, frenando = false, camYaw = 0;
let modo = "pie", vehiculo = null, cercano = null;
const teclas = {};
const hud = { vida: $("vida"), puntos: $("puntos"), oleada: $("oleada"), mira: $("mira"), banner: $("banner"), danio: $("danio"), jefe: $("jefe"), jefeVida: $("jefe-vida"), jefeNombre: $("jefe-nombre"), arma: $("arma"), armaNombre: $("arma-nombre"), velocN: $("veloc-n"), alt: $("altimetro"), aviso: $("aviso"), accion: $("b-accion"), flecha: $("flecha") };

function mostrar(id, ver = true) { $(id).classList.toggle("oculto", !ver); }
function banner(t, s = "", dur = 2.2) {
  hud.banner.querySelector(".t").textContent = t; hud.banner.querySelector(".s").textContent = s;
  hud.banner.classList.add("ver"); clearTimeout(banner.t); banner.t = setTimeout(() => hud.banner.classList.remove("ver"), dur * 1000);
}
function pintarArmas() {
  hud.arma.innerHTML = "";
  ARMAS.forEach((a, i) => {
    const d = document.createElement("div"); d.className = "ranura" + (i === armaSel ? " sel" : "") + (!a.inf && municion[i] <= 0 ? " vacia" : "");
    const b = document.createElement("b"); b.textContent = a.icono; const s = document.createElement("small"); s.textContent = a.inf ? "∞" : municion[i];
    d.append(b, s); hud.arma.append(d);
  });
}
function actualizarHud() {
  hud.vida.style.width = Math.max(0, vida) + "%"; hud.vida.classList.toggle("baja", vida < 35);
  hud.puntos.textContent = puntos.toLocaleString("es");
  if (modoJuego === "supervivencia") { const vivos = enemigos.filter(e => e.vida > 0).length + porSalir + (jefePendiente ? 1 : 0); hud.oleada.textContent = `OLEADA ${oleada} · 🐊 ${vivos}`; }
  else hud.oleada.textContent = historia && historia.capituloActual() ? `CAPÍTULO ${historia.capituloActual().n}` : "HISTORIA";
  const jefe = enemigos.find(e => e.jefe && e.vida > 0);
  hud.jefe.classList.toggle("oculto", !jefe);
  if (jefe) { hud.jefeVida.style.width = (jefe.vida / jefe.vidaMax * 100) + "%"; hud.jefeNombre.textContent = jefe.nombre || "Cocodrilo jefe"; }
}
function cambiarArma(i) {
  i = ((i % ARMAS.length) + ARMAS.length) % ARMAS.length;
  if (i === armaSel) return;
  armaSel = i; lanzadores.forEach((l, k) => l.visible = k === i);
  hud.armaNombre.textContent = ARMAS[i].nombre; hud.armaNombre.classList.add("ver");
  clearTimeout(cambiarArma.t); cambiarArma.t = setTimeout(() => hud.armaNombre.classList.remove("ver"), 1200);
  sfx.cambio(); pintarArmas();
}
function guardarIndicador() { $("guardando").classList.add("ver"); setTimeout(() => $("guardando").classList.remove("ver"), 1400); }
function guardarPartida() {
  escribir("capiPartida", { oleada, puntos, vida, municion, fecha: Date.now() });
  perfil.oleadaMax = Math.max(perfil.oleadaMax, oleada); perfil.record = Math.max(perfil.record, puntos);
  guardarPerfil(); guardarIndicador();
}
function sumar(n, titulo, sub) { puntos += n; if (titulo) banner(titulo, sub || `+${n} puntos`, 1.8); actualizarHud(); }
async function subirPuntaje() {
  try { const r = await fetch("/api/puntajes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: perfil.id, nombre: perfil.nombre || "Capibara", puntos, oleada: modoJuego === "historia" ? (historia.capituloActual()?.n || 0) : oleada }) }); return (await r.json()).puntajes; }
  catch (e) { return null; }
}

// ---------------- Diálogos ----------------
const CARAS = { capi: ["🦫", "Capi"], yaya: ["👵", "Abuela Yaya"], lola: ["🦎", "Lola"], tucan: ["🦜", "Tío Tucán"], caiman: ["🐊", "Don Caimán"], radio: ["📻", "Radio Raposa"], narrador: ["🎬", ""] };
function dialogo(lineas) {
  return new Promise(res => {
    if (!lineas || !lineas.length) return res();
    const previo = estado; estado = "dialogo"; disparando = false;
    if (document.pointerLockElement) document.exitPointerLock();
    let i = 0; const caja = $("dialogo");
    const pintar = () => {
      const [quien, texto] = lineas[i], [cara, nombre] = CARAS[quien] || ["💬", quien];
      $("dlg-cara").textContent = cara; $("dlg-quien").textContent = nombre; $("dlg-texto").textContent = texto.replace(/\{nombre\}/g, perfil.nombre || "Capi");
      caja.classList.remove("oculto"); caja.style.animation = "none"; void caja.offsetWidth; caja.style.animation = ""; sfx.dialogo();
    };
    const seguir = e => {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      if (Date.now() - (seguir.t || 0) < 250) return; seguir.t = Date.now();
      i++; if (i < lineas.length) return pintar();
      caja.classList.add("oculto"); caja.removeEventListener("click", seguir); caja.removeEventListener("touchstart", seguir); removeEventListener("keydown", tecla);
      estado = previo === "dialogo" ? "jugando" : previo; reloj.getDelta(); res();
    };
    const tecla = e => { if (["Enter", " ", "e", "E"].includes(e.key)) seguir(e); };
    seguir.t = Date.now();
    caja.addEventListener("click", seguir); caja.addEventListener("touchstart", seguir, { passive: false }); addEventListener("keydown", tecla);
    pintar();
  });
}
function objetivoHUD(cap, texto, extra = "", urgente = false) {
  mostrar("objetivo", !!texto);
  $("obj-cap").textContent = cap || ""; $("obj-txt").textContent = texto || ""; $("obj-extra").textContent = extra; $("obj-extra").classList.toggle("urgente", urgente);
}

function limpiarMundo() {
  enemigos.forEach(e => scene.remove(e.g)); proyectiles.forEach(b => scene.remove(b.m)); premios.forEach(p => scene.remove(p.m));
  enemigos = []; proyectiles = []; premios = [];
  for (const d of [...dianas]) { if (d.malla) scene.remove(d.malla); }
  dianas.length = 0;
  ponerMarcador(null); objetivoHUD();
}
function bajarse(forzado = false) {
  if (!vehiculo) return;
  const v = vehiculo;
  if (!forzado) {
    if (v.tipo === "auto" && Math.abs(v.vel) > 4) { banner("Frena primero", "", 1); return; }
    if (v.tipo === "avion" && (v.enAire || v.vel > 5)) { banner("Aterriza primero", "Baja la velocidad en tierra", 1.4); return; }
  }
  const lado = v.tipo === "avion" ? 3 : 1.8, der = new THREE.Vector3(-Math.cos(v.yaw), 0, Math.sin(v.yaw));
  capi.position.set(v.g.position.x - der.x * lado, 0, v.g.position.z - der.z * lado);
  empujar(capi.position, 0.7); limitar(capi.position);
  capi.position.y = Math.max(alturaSuelo(capi.position.x, capi.position.z), -0.5);
  capi.rotation.y = v.yaw; capi.visible = true; yaw = v.yaw; pitch = 0.3;
  if (v.tipo === "auto") v.vel = 0;
  vehiculo = null; modo = "pie"; motorApagar(); sfx.puerta(); controlesModo();
}
function subirse(v) {
  if (v.quemado) { banner("Este auto ya no sirve", "", 1); return; }
  if (v.tipo === "auto" && v.trafico) { v.trafico = false; v.vel = Math.min(v.vel, 3); }
  vehiculo = v; modo = v.tipo; capi.visible = false; disparando = false; camYaw = v.yaw;
  sfx.puerta(); iniciarAudio(); motorEncender(v.tipo);
  if (!v.robado) { v.robado = true; if (v.tipo === "auto") { perfil.robos++; sumar(50, "¡Auto robado!", "+50 puntos"); } else banner("¡Avioneta robada!", "Acelera por la pista y tira hacia arriba", 2.6); guardarPerfil(); }
  controlesModo();
}
function controlesModo() {
  const f = $("b-fuego"), s = $("b-salto");
  mostrar("b-arma", modo === "pie"); mostrar("arma", modo === "pie"); mostrar("pista", modo === "pie"); mostrar("mira", modo === "pie"); mostrar("veloc", modo !== "pie");
  if (modo === "pie") { f.innerHTML = "🔥"; s.textContent = "SALTA"; }
  if (modo === "auto") { f.innerHTML = "<span style='font-size:.85rem'>TURBO</span>"; s.textContent = "FRENO"; }
  if (modo === "avion") { f.innerHTML = "<span style='font-size:.75rem'>ACELERA</span>"; s.textContent = "FRENA"; }
  hud.alt.textContent = "";
}

function prepararJugador(g) {
  iniciarAudio(); limpiarMundo();
  if (vehiculo) bajarse(true);
  vida = g ? g.vida : 100; puntos = g ? g.puntos : 0; oleada = g ? g.oleada : 0;
  municion = (g && g.municion ? g.municion : ARMAS.map(a => a.ini)).map((m, i) => ARMAS[i].inf ? Infinity : (m ?? 0));
  armaSel = -1; cambiarArma(0); hud.armaNombre.classList.remove("ver");
  velY = 0; tInmune = 0; tEntreOleadas = 0; porSalir = 0; jefePendiente = false;
  aviones.forEach(reiniciarAvion);
  capi.position.set(LUGARES.inicio.x, 0, LUGARES.inicio.z); capi.rotation.y = 0; capi.visible = true; yaw = 0; pitch = 0.3; modo = "pie"; controlesModo();
  $("hud-nombre").textContent = (perfil.nombre || "Capibara").toUpperCase();
  mostrar("menu", false); mostrar("p-fin", false); mostrar("hud"); mostrar("tactil");
}
function iniciar(desdeGuardado) {
  modoJuego = "supervivencia";
  const g = desdeGuardado ? leer("capiPartida", null) : null;
  prepararJugador(g);
  if (!g) perfil.partidas++;
  guardarPerfil(); estado = "jugando"; siguienteOleada();
}
async function iniciarHistoria(cap) {
  modoJuego = "historia";
  prepararJugador({ vida: 100, puntos: perfil.puntosHistoria || 0, oleada: 0, municion: perfil.municionHistoria });
  perfil.partidas++; guardarPerfil();
  estado = "jugando"; actualizarHud();
  historia.empezar(cap ?? perfil.capitulo);
}
function siguienteOleada() {
  oleada++; porSalir = 3 + oleada * 2; jefePendiente = oleada % 5 === 0; tSalida = 2.5;
  sfx.oleada(); banner(`Oleada ${oleada}`, jefePendiente ? "¡Viene el cocodrilo jefe!" : "Salen del mar y de las alcantarillas…"); actualizarHud();
}
async function finJuego() {
  if (estado === "fin") return;
  estado = "fin"; disparando = false;
  if (vehiculo) bajarse(true);
  if (document.pointerLockElement) document.exitPointerLock();
  mostrar("hud", false); mostrar("tactil", false);
  if (modoJuego === "historia") { historia.fallar("Te comieron los cocodrilos"); return; }
  const nuevo = puntos > perfil.record;
  perfil.record = Math.max(perfil.record, puntos); perfil.oleadaMax = Math.max(perfil.oleadaMax, oleada);
  guardarPerfil(); borrar("capiPartida");
  $("fin-titulo").textContent = nuevo ? "¡Nuevo récord!" : "Te comieron";
  $("fin-texto").textContent = `Oleada ${oleada} · ${puntos.toLocaleString("es")} puntos. Tu récord: ${perfil.record.toLocaleString("es")}.`;
  $("fin-otra").textContent = "Otra vez"; $("fin-otra").onclick = () => iniciar(false); $("fin-rank").innerHTML = ""; mostrar("p-fin");
  const lista = await subirPuntaje(); if (lista) pintarRanking($("fin-rank"), lista.slice(0, 5));
}
function pantallaMision(titulo, texto, botonOtra, accionOtra) {
  estado = "fin"; disparando = false;
  if (vehiculo) bajarse(true);
  mostrar("hud", false); mostrar("tactil", false);
  $("fin-titulo").textContent = titulo; $("fin-texto").textContent = texto; $("fin-rank").innerHTML = "";
  $("fin-otra").textContent = botonOtra; $("fin-otra").onclick = accionOtra;
  mostrar("p-fin");
}
function pintarRanking(tbody, lista) {
  tbody.innerHTML = "";
  if (!lista.length) { const tr = tbody.insertRow(); tr.insertCell(); tr.insertCell().textContent = "Aún no hay puntajes. ¡Sé el primero!"; tr.insertCell(); return; }
  lista.forEach((p, i) => {
    const tr = tbody.insertRow();
    if (p.id ? p.id === perfil.id : p.nombre === (perfil.nombre || "Capibara")) tr.className = "yo";
    tr.insertCell().textContent = i + 1;
    tr.insertCell().textContent = `${p.nombre}${p.partidas ? " · " + p.partidas + " partidas" : ""}`;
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
function seguir() { mostrar("p-pausa", false); estado = "jugando"; iniciarAudio(); reloj.getDelta(); }
function saltar() { if (estado === "jugando" && modo === "pie" && enSuelo) { velY = 9.5; enSuelo = false; sfx.salto(); } }
function accion() { if (estado !== "jugando") return; if (vehiculo) bajarse(); else if (cercano) subirse(cercano); }

const foco = () => vehiculo ? vehiculo.g.position : capi.position;
function generarEnemigo(jefe, opts = {}) {
  let x = opts.x, z = opts.z;
  if (x === undefined) for (let i = 0; i < 30; i++) {
    if (Math.random() < 0.45) { z = azar(-200, 70); x = orilla(z) + azar(8, 16); }
    else { const [a2, b2] = elegir(SEGMENTOS), m2 = mid(a2, b2, azar(0.2, 0.8)); x = m2.x; z = m2.z; }
    if (Math.hypot(x - foco().x, z - foco().z) > 35) break;
  }
  const e = crearCoco(jefe, opts);
  e.g.position.set(x, alturaSuelo(x, z) - 0.6, z);
  e.vida = e.vidaMax = opts.vida || (jefe ? 25 + oleada * 3 : 2 + Math.floor(oleada / 3));
  e.vel = opts.vel || (jefe ? 2.6 : Math.min(2.8 + oleada * 0.22, 6) + azar(0, 0.6));
  e.danio = opts.danio || (jefe ? 25 : 12); e.nombre = opts.nombre; e.mision = opts.mision;
  e.tMordida = 0; e.tFlash = 0; e.fase = azar(0, 6); e.tMuerte = 0; e.abrir = 0;
  enemigos.push(e);
  chispas(new THREE.Vector3(x, 0.2, z), alturaSuelo(x, z) < -0.3 ? 0xdff4ff : 0x6a6a60, 18, 2.5, 4);
  if (jefe && !opts.silencioso) banner(opts.nombre || "¡Jefe!", "Usa la bazuca 🍉 o atropéllalo", 1.8);
  actualizarHud();
  return e;
}

const previo = new THREE.Vector3(), segAB = new THREE.Vector3(), segAP = new THREE.Vector3();
function distSegmento(a, b, p) { segAB.subVectors(b, a); segAP.subVectors(p, a); const l2 = segAB.lengthSq(), t = l2 > 0 ? clamp(segAP.dot(segAB) / l2, 0, 1) : 0; return segAP.addScaledVector(segAB, -t).length(); }
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), adelanteCam = new THREE.Vector3(), centroC = new THREE.Vector3(), dirC = new THREE.Vector3(), puntoC = new THREE.Vector3();
function disparar() {
  const a = ARMAS[armaSel];
  if (!a.inf && municion[armaSel] <= 0) { sfx.vacio(); const otra = ARMAS.findIndex((x, i) => i !== armaSel && (x.inf || municion[i] > 0)); cambiarArma(otra >= 0 ? otra : 0); return; }
  if (!a.inf) municion[armaSel]--;
  lanzadores[armaSel].userData.boca.getWorldPosition(tmp);
  camera.getWorldDirection(adelanteCam);
  let mejor = null, mejorP = Infinity;
  const candidatos = enemigos.filter(e => e.vida > 0).map(e => ({ p: tmp2.clone().copy(e.g.position).setY(e.g.position.y + 0.5 * e.esc) }))
    .concat(dianas.filter(d => d.vida > 0).map(d => ({ p: d.pos.clone().setY(d.pos.y + (d.alto || 1)) })));
  for (const c of candidatos) {
    tmp2.copy(c.p).sub(camera.position); if (tmp2.length() > 75) continue;
    const ang = adelanteCam.angleTo(tmp2.normalize()), dC = Math.hypot(c.p.x - capi.position.x, c.p.z - capi.position.z);
    const lim = dC < 9 ? 1.1 : (esTactil ? 0.42 : 0.28);
    if (ang < lim && ang + dC * 0.01 < mejorP) { mejorP = ang + dC * 0.01; mejor = c.p; }
  }
  let base;
  if (mejor) { const obj = mejor.clone(), t = obj.distanceTo(tmp) / a.vel; obj.y += 0.5 * a.grav * t * t; base = obj.sub(tmp).normalize(); }
  else { base = adelanteCam.clone(); base.y += 0.1; base.normalize(); }
  for (let k = 0; k < a.n; k++) {
    const d = base.clone();
    if (a.disp) { d.x += azar(-a.disp, a.disp); d.y += azar(-a.disp, a.disp) * 0.6; d.z += azar(-a.disp, a.disp); d.normalize(); }
    const m = crearProyectil(a.id); m.position.copy(tmp); m.rotation.set(azar(0, 6), azar(0, 6), 0); scene.add(m);
    proyectiles.push({ m, v: d.multiplyScalar(a.vel * azar(0.95, 1.05)), vida: 3, arma: a });
  }
  retroceso = a.id === "sandia" ? 2.5 : a.id === "pina" ? 1.8 : 1;
  if (a.id === "sandia" || a.id === "pina") sacudida = Math.max(sacudida, 0.25);
  chispas(tmp, 0xfff3b0, a.id === "coco" ? 2 : 6, 1.5, 1.5);
  sfx[a.id](); if (!a.inf) pintarArmas();
}
function soltarPremio(p, jefe) {
  if (modoJuego === "historia" && !jefe && Math.random() < 0.4) return;
  const r = Math.random();
  if (jefe || r < 0.2) { const m = new THREE.Mesh(geoNaranja, MAT.naranja); m.castShadow = true; m.position.copy(p); scene.add(m); premios.push({ m, tipo: "naranja", t: 20 }); }
  if (jefe || (r > 0.2 && r < 0.4)) { const m = crearCaja(); m.position.copy(p).add(new THREE.Vector3(jefe ? 1.2 : 0, 0, 0)); scene.add(m); premios.push({ m, tipo: "caja", t: 20 }); }
}
function herir(e, n, atropello = false) {
  if (e.vida <= 0) return;
  e.vida -= n; e.tFlash = 0.1;
  hud.mira.classList.add("golpe"); clearTimeout(herir.t); herir.t = setTimeout(() => hud.mira.classList.remove("golpe"), 110);
  if (e.vida <= 0) {
    e.tMuerte = 1.5; perfil.bajas++;
    puntos += (e.jefe ? 2000 : 100 + oleada * 10) + (atropello ? 50 : 0);
    if (atropello) banner("¡Atropellado!", "+50 extra", 0.9);
    tmp.copy(e.g.position); tmp.y += 0.6; chispas(tmp, 0x3f5a22, e.jefe ? 70 : 28, 5, 5); sfx.muerte();
    const p = e.g.position.clone(); p.y = Math.max(alturaSuelo(p.x, p.z), 0) + 0.8; soltarPremio(p, e.jefe);
    if (historia) historia.alMatar(e);
  } else sfx.golpe();
  actualizarHud();
}
function herirDiana(d, n) {
  if (d.vida <= 0) return;
  d.vida -= n; d.tFlash = 0.12; sfx.golpe();
  hud.mira.classList.add("golpe"); clearTimeout(herir.t); herir.t = setTimeout(() => hud.mira.classList.remove("golpe"), 110);
  if (d.vida <= 0) d.alMorir?.(); else d.alDanio?.(n);
}
function danioJugador(n) {
  if (tInmune > 0 || estado !== "jugando") return;
  vida -= n; tInmune = 0.5; sacudida = Math.max(sacudida, 0.55); sfx.herido();
  hud.danio.style.opacity = 1; setTimeout(() => hud.danio.style.opacity = 0, 180);
  if (navigator.vibrate) try { navigator.vibrate(60); } catch (er) {}
  actualizarHud();
  if (vida <= 0) finJuego();
}

// =====================================================================
// Controles
// =====================================================================
const joy = { x: 0, y: 0, id: null, cx: 0, cy: 0 };
function enlazarControles() {
  addEventListener("keydown", e => {
    const k = e.key.toLowerCase(); teclas[k] = true;
    if (estado === "jugando") {
      if (k === " ") { if (modo === "pie") saltar(); e.preventDefault(); }
      if (modo === "pie") { if (k >= "1" && k <= "4") cambiarArma(+k - 1); if (k === "q") cambiarArma(armaSel - 1); }
      if (k === "e" || k === "f") accion();
      if (k === "h" && modo === "auto") sfx.bocina();
      if (k === "escape" || k === "p") pausar();
    } else if (estado === "pausa" && (k === "escape" || k === "p")) seguir();
  });
  addEventListener("keyup", e => { teclas[e.key.toLowerCase()] = false; });
  const cv = renderer.domElement;
  cv.addEventListener("click", () => { if (estado === "jugando" && !esTactil && cv.requestPointerLock) { try { cv.requestPointerLock(); } catch (e) {} } });
  cv.addEventListener("mousedown", e => { if (e.button === 0 && estado === "jugando") disparando = true; });
  addEventListener("mouseup", () => { disparando = false; });
  addEventListener("wheel", e => { if (estado === "jugando" && modo === "pie") cambiarArma(armaSel + Math.sign(e.deltaY)); }, { passive: true });
  addEventListener("mousemove", e => {
    if (estado !== "jugando" || Math.abs(e.movementX) > 150 || Math.abs(e.movementY) > 150) return;
    if (document.pointerLockElement === cv || e.buttons & 1) { yaw -= e.movementX * 0.0024 * perfil.sens; pitch = clamp(pitch + e.movementY * 0.002 * perfil.sens, -0.1, 0.95); }
  });
  const cam = { id: null, x: 0, y: 0 }, base = $("joy-base"), pal = $("joy-palanca");
  const esBoton = t => t.target && t.target.closest && t.target.closest("button, input, .panel, #dialogo");
  addEventListener("touchstart", e => {
    if (estado !== "jugando") return;
    for (const t of e.changedTouches) {
      if (esBoton(t)) continue;
      if (t.clientX < innerWidth * 0.45 && joy.id === null) { joy.id = t.identifier; joy.cx = t.clientX; joy.cy = t.clientY; joy.x = joy.y = 0; base.style.left = t.clientX + "px"; base.style.top = t.clientY + "px"; base.style.display = "block"; pal.style.transform = ""; }
      else if (cam.id === null) { cam.id = t.identifier; cam.x = t.clientX; cam.y = t.clientY; }
    }
    if (e.cancelable && !esBoton(e.changedTouches[0])) e.preventDefault();
  }, { passive: false });
  addEventListener("touchmove", e => {
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) { let dx = t.clientX - joy.cx, dy = t.clientY - joy.cy; const d = Math.hypot(dx, dy), max = 56; if (d > max) { dx *= max / d; dy *= max / d; } joy.x = dx / max; joy.y = dy / max; pal.style.transform = `translate(${dx}px,${dy}px)`; }
      else if (t.identifier === cam.id) { yaw -= (t.clientX - cam.x) * 0.0055 * perfil.sens; pitch = clamp(pitch + (t.clientY - cam.y) * 0.004 * perfil.sens, -0.1, 0.95); cam.x = t.clientX; cam.y = t.clientY; }
    }
    if (estado === "jugando" && e.cancelable) e.preventDefault();
  }, { passive: false });
  const fin = e => { for (const t of e.changedTouches) { if (t.identifier === joy.id) { joy.id = null; joy.x = joy.y = 0; base.style.display = "none"; } if (t.identifier === cam.id) cam.id = null; } };
  addEventListener("touchend", fin); addEventListener("touchcancel", fin);
  const bF = $("b-fuego"), bS = $("b-salto");
  bF.addEventListener("touchstart", e => { disparando = true; bF.classList.add("activo"); e.preventDefault(); }, { passive: false });
  const suelta = e => { disparando = false; bF.classList.remove("activo"); e.preventDefault(); };
  bF.addEventListener("touchend", suelta); bF.addEventListener("touchcancel", suelta);
  bS.addEventListener("touchstart", e => { frenando = true; saltar(); e.preventDefault(); }, { passive: false });
  const sueltaS = e => { frenando = false; e.preventDefault(); };
  bS.addEventListener("touchend", sueltaS); bS.addEventListener("touchcancel", sueltaS);
  $("b-arma").addEventListener("touchstart", e => { cambiarArma(armaSel + 1); e.preventDefault(); }, { passive: false });
  hud.accion.addEventListener("touchstart", e => { accion(); e.preventDefault(); }, { passive: false });
  hud.accion.addEventListener("click", accion);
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
  $("stats").textContent = perfil.partidas ? `Récord ${perfil.record.toLocaleString("es")} · ${perfil.bajas} 🐊 · ${perfil.robos} 🚗 · ${perfil.vuelos} ✈️` : "Escribe tu nombre para el ranking";
  const cap = CAPITULOS[Math.min(perfil.capitulo, CAPITULOS.length - 1)];
  $("m-historia-info").textContent = perfil.historiaTerminada ? "Completada ⭐ · repetir" : `Cap. ${cap.n}: ${cap.titulo}`;
  const g = leer("capiPartida", null);
  mostrar("m-continuar", !!g);
  if (g) $("m-continuar-info").textContent = `Oleada ${g.oleada + 1} · ${g.puntos.toLocaleString("es")} pts`;
  fetch("/api/puntajes").then(r => r.json()).then(d => {
    const top = d.puntajes.slice(0, 3);
    $("podio").textContent = top.length ? top.map((p, i) => `${["🥇", "🥈", "🥉"][i]} ${p.nombre} ${p.puntos.toLocaleString("es")}`).join("   ") : "¡Estrénalo tú!";
  }).catch(() => { $("podio").textContent = ""; });
  $("m-calidad").textContent = { baja: "Gráficos: Baja", media: "Gráficos: Media", alta: "Gráficos: Ultra" }[perfil.calidad];
}
function enlazarMenus() {
  $("nombre").addEventListener("input", e => { perfil.nombre = e.target.value.trim().slice(0, 16); guardarPerfil(); });
  $("nombre").addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") e.target.blur(); });
  $("m-historia").onclick = () => { if (perfil.historiaTerminada) { perfil.capitulo = 0; perfil.puntosHistoria = 0; perfil.municionHistoria = null; perfil.historiaTerminada = false; guardarPerfil(); } iniciarHistoria(); };
  $("m-jugar").onclick = () => { borrar("capiPartida"); iniciar(false); };
  $("m-continuar").onclick = () => iniciar(true);
  $("m-ranking").onclick = async () => {
    mostrar("p-ranking");
    try { const d = await (await fetch("/api/puntajes")).json(); pintarRanking($("rank-filas"), d.puntajes); $("rank-nota").textContent = d.persistente ? "" : "Ranking temporal: se reinicia cuando el servidor se reinicia."; }
    catch (e) { $("rank-filas").innerHTML = ""; $("rank-nota").textContent = `Sin conexión. Tu récord: ${perfil.record.toLocaleString("es")}`; }
  };
  const abrirAjustes = () => {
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
    mostrar("inst-ios", ios || !/android/i.test(navigator.userAgent)); mostrar("inst-android", !ios); mostrar("p-instalar");
  };
  $("b-instalar-ya").onclick = async () => { if (instalarEvento) { instalarEvento.prompt(); await instalarEvento.userChoice; instalarEvento = null; $("b-instalar-ya").classList.add("oculto"); } };
  document.querySelectorAll("[data-cerrar]").forEach(b => b.onclick = () => {
    const panel = b.closest(".panel"); panel.classList.add("oculto");
    if (panel.id === "p-ajustes" && perfil.calidad !== CALIDAD_ARRANQUE) { if (estado === "menu") { location.reload(); return; } banner("Gráficos", "Se aplican al volver al menú", 1.8); }
    if (estado === "menu") pintarMenu();
  });
  $("pa-seguir").onclick = seguir;
  $("pa-salir").onclick = () => {
    if (modoJuego === "supervivencia" && oleada > 0) { escribir("capiPartida", { oleada: oleada - 1, puntos, vida: Math.max(vida, 30), municion, fecha: Date.now() }); perfil.record = Math.max(perfil.record, puntos); guardarPerfil(); }
    if (modoJuego === "historia") historia.abandonar();
    mostrar("p-pausa", false); irAlMenu();
  };
  $("fin-otra").onclick = () => iniciar(false);
  $("fin-menu").onclick = irAlMenu;
}
function irAlMenu() {
  if (perfil.calidad !== CALIDAD_ARRANQUE) { location.reload(); return; }
  if (vehiculo) bajarse(true);
  limpiarMundo(); estado = "menu";
  mostrar("hud", false); mostrar("tactil", false); mostrar("p-fin", false); mostrar("dialogo", false);
  $("fin-otra").onclick = () => iniciar(false);
  if (ac) ac.resume(); motorApagar();
  pintarMenu(); mostrar("menu");
}

// =====================================================================
// Simulación
// =====================================================================
function entrada() {
  let ix = 0, iz = 0;
  if (teclas.w || teclas.arrowup) iz += 1;
  if (teclas.s || teclas.arrowdown) iz -= 1;
  if (teclas.a || teclas.arrowleft) ix -= 1;
  if (teclas.d || teclas.arrowright) ix += 1;
  return { ix: clamp(ix + joy.x, -1, 1), iz: clamp(iz - joy.y, -1, 1) };
}
function moverAPie(dt, t) {
  const p = capi.position, fx = Math.sin(yaw), fz = Math.cos(yaw), { ix, iz } = entrada();
  const mag = Math.min(1, Math.hypot(ix, iz)), corre = teclas.shift ? 1.4 : 1;
  if (mag > 0.08) {
    const dx = fx * iz - fz * ix, dz = fz * iz + fx * ix, dl = Math.hypot(dx, dz) || 1;
    const vel = 7.5 * mag * corre * (alturaSuelo(p.x, p.z) < -0.3 ? 0.55 : 1);
    p.x += dx / dl * vel * dt; p.z += dz / dl * vel * dt;
    empujar(p, 0.7, p.y + 0.1);
    if (alturaSuelo(p.x, p.z) < -1.4) { p.x -= dx / dl * vel * dt; p.z -= dz / dl * vel * dt; }
    for (const a of autos) { const d = Math.hypot(p.x - a.g.position.x, p.z - a.g.position.z), r = 2.4; if (d < r && d > 0) { p.x = a.g.position.x + (p.x - a.g.position.x) / d * r; p.z = a.g.position.z + (p.z - a.g.position.z) / d * r; } }
    limitar(p);
    if (!disparando) capi.rotation.y += angDif(Math.atan2(dx, dz), capi.rotation.y) * Math.min(1, dt * 12);
    pasoAnim += dt * 13 * mag * corre;
    patas.forEach((pt, i) => pt.rotation.x = Math.sin(pasoAnim + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.7);
  } else patas.forEach(pt => pt.rotation.x *= 0.85);
  if (disparando) capi.rotation.y += angDif(yaw, capi.rotation.y) * Math.min(1, dt * 16);
  const s = Math.max(alturaSuelo(p.x, p.z), -0.5);
  velY -= 26 * dt; p.y += velY * dt;
  if (p.y <= s) { if (!enSuelo && velY < -6) chispas(p, s < 0 ? 0xdff4ff : 0xb9b2a5, 10, 2, 1.5); p.y = s; velY = 0; enSuelo = true; }
  cuerpoCapi.scale.y = 0.56 * (1 + Math.sin(t * 3) * 0.015);
  retroceso = Math.max(0, retroceso - dt * 8); lanzadorG.position.z = 0.1 - retroceso * 0.1;
  if (armaSel === 1 && disparando) lanzadores[1].rotation.z += dt * 25;
  tDisparo -= dt;
  if (disparando && tDisparo <= 0) { disparar(); tDisparo = ARMAS[armaSel].cad; }
  cercano = null; let mejor = 1e9;
  for (const a of autos) { if (a.noRobable) continue; const d = a.g.position.distanceTo(p); if (d < 3.6 && d < mejor) { mejor = d; cercano = a; } }
  for (const a of aviones) { if (a.destruido || a.enAire) continue; const d = a.g.position.distanceTo(tmp.copy(p).setY(ALTO_AVION)); if (d < 6.5 && d < mejor) { mejor = d; cercano = a; } }
}
function moverAuto(a, dt) {
  const { ix, iz } = entrada();
  const turbo = teclas.shift || (esTactil && disparando), freno = teclas[" "] || frenando, maxV = turbo ? 56 : 40;
  if (iz > 0) a.vel += iz * (turbo ? 26 : 15) * dt; else if (iz < 0) a.vel += iz * (a.vel > 0.5 ? 30 : 9) * dt;
  a.vel -= a.vel * (freno ? 1.9 : 0.32) * dt;
  if (iz === 0 && Math.abs(a.vel) < 0.3) a.vel = 0;
  a.vel = clamp(a.vel, -12, maxV);
  const giro = ix * clamp(Math.abs(a.vel) / 7, 0, 1) * (freno ? 2.5 : 1.7) / (1 + Math.abs(a.vel) * 0.015);
  a.yaw -= giro * Math.sign(a.vel) * dt;
  const p = a.g.position;
  p.x += Math.sin(a.yaw) * a.vel * dt; p.z += Math.cos(a.yaw) * a.vel * dt;
  const n = empujar(p, 1.9, 0.5);
  if (n) { const imp = Math.abs(a.vel); if (imp > 6) { sfx.choque(); sacudida = Math.min(1, imp / 30); chispas(tmp.copy(p).setY(0.8), 0xffd080, 10, 4, 3); if (imp > 18) dañarAuto(a, imp * 1.2); } a.vel *= -0.25; }
  for (const o of autos) {
    if (o === a) continue;
    const d = Math.hypot(p.x - o.g.position.x, p.z - o.g.position.z), r = 4;
    if (d < r && d > 0) {
      const ux = (p.x - o.g.position.x) / d, uz = (p.z - o.g.position.z) / d; p.x = o.g.position.x + ux * r; p.z = o.g.position.z + uz * r;
      const imp = Math.abs(a.vel) + (o.vel || 0) * 0.5;
      if (imp > 5) {
        sfx.choque(); sacudida = Math.min(1, imp / 30);
        if (o.diana) herirDiana(o.diana, imp * 1.6);
        else if (o.trafico) { o.trafico = false; o.vel = 0; }
        if (!o.diana) { o.g.position.x -= ux * imp * 0.04; o.g.position.z -= uz * imp * 0.04; }
        if (imp > 18) dañarAuto(a, imp * 0.8);
      }
      a.vel *= 0.5;
    }
  }
  for (const av of aviones) { if (av.destruido) continue; const d = Math.hypot(p.x - av.g.position.x, p.z - av.g.position.z); if (d < 5 && d > 0 && av.g.position.y < 4) { p.x = av.g.position.x + (p.x - av.g.position.x) / d * 5; p.z = av.g.position.z + (p.z - av.g.position.z) / d * 5; a.vel *= -0.3; } }
  if (alturaSuelo(p.x, p.z) < -0.45) { p.x -= Math.sin(a.yaw) * a.vel * dt * 1.5; p.z -= Math.cos(a.yaw) * a.vel * dt * 1.5; a.vel *= -0.2; }
  limitar(p);
  const fx2 = Math.sin(a.yaw) * 1.8, fz2 = Math.cos(a.yaw) * 1.8, hF = alturaSuelo(p.x + fx2, p.z + fz2), hB = alturaSuelo(p.x - fx2, p.z - fz2);
  p.y = Math.max(0, (hF + hB) / 2) * (enPuerto(p.x, p.z) || enMuelle(p.x, p.z) ? 1 : 1);
  a.g.rotation.order = "YXZ"; a.g.rotation.x = -Math.atan2(hF - hB, 3.6);
  if (hF - hB > 0.4 * Math.abs(a.vel) * dt + 0.25 && a.vel > 0) a.vel *= 1 - dt * 0.35;
  a.g.rotation.y = a.yaw;
  a.cuerpo.rotation.z = clamp(-giro * a.vel * 0.004, -0.08, 0.08); a.cuerpo.rotation.x = clamp(-iz * 0.03, -0.04, 0.04);
  a.ruedas.forEach(r => r.rotation.x += a.vel * dt / 0.36);
  a.delanteras.forEach(d => d.rotation.y = -ix * 0.45);
  if (freno && Math.abs(a.vel) > 12 && Math.abs(ix) > 0.3) chispas(tmp.copy(p).setY(0.2), 0x9a9a9a, 1, 1, 1, 1);
  if (turbo && iz > 0) chispas(tmp.set(p.x - Math.sin(a.yaw) * 2.4, 0.4, p.z - Math.cos(a.yaw) * 2.4), 0x6ab7ff, 2, 0.6, 0.6, 0);
  if (a.vida < 35 && Math.random() < dt * 15) chispas(tmp.set(p.x + Math.sin(a.yaw) * 1.8, 1.2, p.z + Math.cos(a.yaw) * 1.8), 0x555555, 1, 0.5, 2.5, -1);
  motorSonar(a.vel); hud.velocN.textContent = Math.round(Math.abs(a.vel) * 3.6);
  for (const e of enemigos) if (e.vida > 0 && Math.abs(a.vel) > 6 && Math.hypot(e.g.position.x - p.x, e.g.position.z - p.z) < 2.2 + e.esc * 0.6) {
    herir(e, e.jefe ? Math.abs(a.vel) * 0.25 : 99, true); a.vel *= e.jefe ? 0.3 : 0.85; sacudida = 0.4; chispas(tmp.copy(e.g.position).setY(0.6), 0x3f5a22, 15, 4, 3);
  }
}
function dañarAuto(a, n) {
  if (a.quemado) return;
  a.vida -= n;
  if (a.vida <= 0) {
    explosion(tmp.copy(a.g.position).setY(1), 6, true); sfx.boom(); sacudida = 1;
    const quemado = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 1 }); a.g.traverse(m => { if (m.isMesh) m.material = quemado; });
    a.vel = 0; a.quemado = true; a.trafico = false;
    if (vehiculo === a) { bajarse(true); danioJugador(20); }
  }
}
function moverAvion(a, dt) {
  let th = 0; if (teclas.w) th += 1; if (teclas.s) th -= 1;
  if (esTactil) { if (disparando) th += 1; if (frenando) th -= 1; }
  let pitchIn, rollIn;
  if (esTactil) { pitchIn = -joy.y; rollIn = joy.x; }
  else { pitchIn = (teclas.arrowup ? 1 : 0) - (teclas.arrowdown ? 1 : 0); rollIn = (teclas.d || teclas.arrowright ? 1 : 0) - (teclas.a || teclas.arrowleft ? 1 : 0); }
  const freno = teclas[" "] || (esTactil && frenando);
  a.acel = clamp(a.acel + th * dt * 0.7, 0, 1);
  a.vel += (a.acel * 72 - a.vel) * dt * 0.32;
  if (freno && !a.enAire) a.vel = Math.max(0, a.vel - 18 * dt);
  const p = a.g.position, sueloY = alturaSuelo(p.x, p.z) + ALTO_AVION;
  if (a.enAire) {
    a.roll += (rollIn * 0.85 - a.roll) * Math.min(1, dt * 2.2);
    a.yaw -= a.roll * 0.75 * dt;
    a.pitch += pitchIn * 0.85 * dt - (a.vel < 26 ? (26 - a.vel) * 0.035 * dt : 0);
    a.pitch = clamp(a.pitch, -0.75, 0.75);
  } else {
    a.roll *= 0.85; a.yaw -= rollIn * 0.7 * dt * clamp(a.vel / 8, 0, 1);
    if (a.vel > 25 && pitchIn > 0) a.pitch += pitchIn * 0.5 * dt; else a.pitch = Math.max(0, a.pitch - dt * 0.6);
    a.pitch = clamp(a.pitch, 0, 0.32);
  }
  const cp = Math.cos(a.pitch);
  let vy = Math.sin(a.pitch) * a.vel; if (a.vel < 24) vy -= (24 - a.vel) * 0.7; if (!a.enAire && vy < 0) vy = 0;
  p.x += Math.sin(a.yaw) * cp * a.vel * dt; p.z += Math.cos(a.yaw) * cp * a.vel * dt; p.y += vy * dt;
  if (p.y <= sueloY) {
    if (a.enAire) {
      if (vy < -9 || Math.abs(a.roll) > 0.5 || a.pitch < -0.3) return estrellar(a);
      a.enAire = false;
      if (enPista(p)) { sumar(1000, "¡Aterrizaje perfecto!", "+1000 puntos"); sfx.logro(); historia?.alAterrizar(true); }
      else { sumar(300, "Aterrizaje de emergencia", "+300 puntos"); historia?.alAterrizar(false); }
    }
    p.y = sueloY;
  } else if (p.y > sueloY + 0.4 && !a.enAire) {
    a.enAire = true;
    if (!a.despego) { a.despego = true; perfil.vuelos++; guardarPerfil(); sumar(500, "¡Despegaste!", "+500 puntos · tira hacia arriba para subir"); sfx.logro(); historia?.alDespegar(); }
  }
  if (!a.enAire) { const n = empujar(p, 4, 1); if (n && a.vel > 12) return estrellar(a); if (n) a.vel *= 0.3; limitar(p); if (alturaSuelo(p.x, p.z) < -0.6) { a.vel *= 0.2; } }
  if (a.enAire && dentroCaja(p.x, p.y - 1, p.z, 1.5)) return estrellar(a);
  if (Math.hypot(p.x + 40, p.z) > 900) { a.yaw += Math.PI * dt * 0.5; if (!a.aviso) { a.aviso = true; banner("Fuera de la zona", "Regresa a la ciudad", 1.5); setTimeout(() => a.aviso = false, 4000); } }
  p.y = Math.min(p.y, 450);
  a.g.rotation.set(-a.pitch, a.yaw, a.roll);
  a.helice.rotation.z += dt * (8 + a.acel * 60);
  motorSonar(a.vel, a.acel); hud.velocN.textContent = Math.round(a.vel * 3.6);
  hud.alt.textContent = a.enAire ? `ALT ${Math.round(p.y - ALTO_AVION)} m` : (a.vel < 2 ? (esTactil ? "Mantén ACELERA" : "W para acelerar") : a.vel < 25 ? "Más velocidad…" : (esTactil ? "¡Arrastra hacia arriba!" : "¡Flecha ↑ para subir!"));
  if (!a.enAire && a.vel > 6) for (const e of enemigos) if (e.vida > 0 && e.g.position.distanceTo(p) < 4) herir(e, 99, true);
}
const enPista = p => p.x > PISTA_X0 && p.x < PISTA_X1 && Math.abs(p.z - PISTA_Z) < PISTA_ANCHO / 2 + 6;
function estrellar(a) {
  explosion(tmp.copy(a.g.position), 9, true); sfx.boom(); sacudida = 1.2;
  for (const e of enemigos) if (e.vida > 0 && e.g.position.distanceTo(a.g.position) < 14) herir(e, 99);
  a.destruido = true; a.g.visible = false;
  let x = clamp(a.g.position.x, LIM.x0, LIM.x1), z = clamp(a.g.position.z, LIM.z0, LIM.z1); if (alturaSuelo(x, z) < -1) x = orilla(z) - 4;
  bajarse(true); capi.position.set(x, alturaSuelo(x, z) + 1, z); empujar(capi.position, 0.7); velY = 6;
  banner("¡Te estrellaste!", "La avioneta reaparece en el aeropuerto", 2.2);
  danioJugador(35); historia?.alEstrellar();
  setTimeout(() => reiniciarAvion(a), 15000);
}
function moverTrafico(dt) {
  const f = foco();
  for (const a of autos) {
    if (!a.trafico || a === vehiculo) continue;
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw); let libre = true;
    if (!a.ignoraTodo) {
      const obst = [f, ...autos.filter(o => o !== a).map(o => o.g.position), ...enemigos.filter(e => e.vida > 0).map(e => e.g.position)];
      for (const o of obst) { const dx = o.x - a.g.position.x, dz = o.z - a.g.position.z, adel = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx); if (adel > 0 && adel < 9 && lat < 2.4) { libre = false; break; } }
    }
    a.vel += ((libre ? a.velCrucero : 0) - a.vel) * Math.min(1, dt * (libre ? 1 : 4));
    a.prog += a.vel * dt;
    const len = colocarTrafico(a, dt);
    if (a.prog >= len) { const ops = vecinos(...a.B).filter(([i, j]) => !(i === a.A[0] && j === a.A[1])); a.A = a.B; a.B = (a.elegirRuta ? a.elegirRuta(ops) : null) || elegir(ops.length ? ops : [a.A]); a.prog = 0; }
    a.ruedas.forEach(r => r.rotation.x += a.vel * dt / 0.36);
    if (a.ignoraTodo) for (const o of autos) { if (o === a || o === vehiculo) continue; const d = o.g.position.distanceTo(a.g.position); if (d < 3.6 && o.trafico) { o.trafico = false; o.vel = 0; o.g.position.addScaledVector(tmp.subVectors(o.g.position, a.g.position).normalize(), 2); } }
  }
}

function actualizar(dt, t) {
  if (modo === "pie") moverAPie(dt, t);
  else if (modo === "auto") moverAuto(vehiculo, dt);
  else if (modo === "avion") moverAvion(vehiculo, dt);
  if (estado !== "jugando") return;
  moverTrafico(dt);
  const objetivo = modo === "pie" ? cercano : vehiculo;
  if (objetivo) {
    const subir = modo === "pie", icono = objetivo.tipo === "avion" ? "✈️" : "🚗";
    hud.accion.innerHTML = `${icono}<small>${subir ? "ROBAR" : "BAJAR"}</small>`;
    hud.aviso.textContent = esTactil ? (subir ? `Toca ${icono} para robar` : "") : (subir ? `E — robar ${objetivo.tipo === "avion" ? "avioneta" : "auto"}` : `E — bajarse · ${objetivo.tipo === "avion" ? "W/S motor · A/D girar · ↑/↓ subir/bajar" : "Shift turbo · Espacio freno · H bocina"}`);
    mostrar("aviso", !!hud.aviso.textContent); mostrar("b-accion", true);
  } else { mostrar("aviso", false); mostrar("b-accion", false); }

  if (modoJuego === "supervivencia") {
    if (porSalir > 0 || jefePendiente) {
      tSalida -= dt;
      if (tSalida <= 0) {
        if (jefePendiente && (porSalir <= Math.floor((3 + oleada * 2) / 2) || porSalir === 0)) { generarEnemigo(true); jefePendiente = false; }
        else if (porSalir > 0) { generarEnemigo(false); porSalir--; }
        tSalida = Math.max(0.45, 1.8 - oleada * 0.1); actualizarHud();
      }
    } else if (enemigos.every(e => e.vida <= 0) && tEntreOleadas <= 0) {
      tEntreOleadas = 3.4; puntos += 250 * oleada;
      banner("¡Oleada superada!", `+${250 * oleada} puntos`, 2.4); actualizarHud(); guardarPartida();
    }
    if (tEntreOleadas > 0) { tEntreOleadas -= dt; if (tEntreOleadas <= 0) siguienteOleada(); }
  } else if (historia) historia.actualizar(dt, t);
  if (estado !== "jugando") return;

  tInmune -= dt;
  const objetivoP = foco(), alto = modo === "avion" && vehiculo.enAire;
  for (let i = enemigos.length - 1; i >= 0; i--) {
    const e = enemigos[i], g = e.g;
    if (e.vida <= 0) {
      e.tMuerte -= dt; g.rotation.z = Math.min(Math.PI, g.rotation.z + dt * 6);
      if (e.tMuerte < 0.9) g.position.y -= dt * 1.4;
      e.mats.forEach(m => m.emissiveIntensity = 0);
      if (e.tMuerte <= 0) { scene.remove(g); enemigos.splice(i, 1); }
      continue;
    }
    const meta = e.meta || objetivoP;
    const dx = meta.x - g.position.x, dz = meta.z - g.position.z, dist = Math.hypot(dx, dz) || 0.001;
    const dJ = Math.hypot(objetivoP.x - g.position.x, objetivoP.z - g.position.z);
    const alcance = 1.7 * e.esc + (vehiculo ? 2 : 0.5);
    let mx = dx / dist, mz = dz / dist;
    if (alto && !e.meta) { mx = Math.sin(t * 0.3 + e.fase); mz = Math.cos(t * 0.3 + e.fase); }
    for (const o of enemigos) {
      if (o === e || o.vida <= 0) continue;
      const ox = g.position.x - o.g.position.x, oz = g.position.z - o.g.position.z, od = Math.hypot(ox, oz), sep = e.esc + o.esc;
      if (od < sep && od > 0) { mx += ox / od * (sep - od); mz += oz / od * (sep - od); }
    }
    const hS = alturaSuelo(g.position.x, g.position.z), nadando = hS < -0.6;
    if (dist > (e.meta ? 2 : alcance * 0.85)) {
      const ml = Math.hypot(mx, mz) || 1, vel = e.vel * (nadando ? 2 : 1) * (alto && !e.meta ? 0.3 : 1);
      g.position.x += mx / ml * vel * dt; g.position.z += mz / ml * vel * dt;
      empujar(g.position, 0.9 * e.esc, 0.3);
      for (const a of autos) { const d = Math.hypot(g.position.x - a.g.position.x, g.position.z - a.g.position.z), r = 2.2 + e.esc * 0.5; if (d < r && d > 0 && a !== vehiculo) { g.position.x = a.g.position.x + (g.position.x - a.g.position.x) / d * r; g.position.z = a.g.position.z + (g.position.z - a.g.position.z) / d * r; } }
      if (nadando && Math.random() < dt * 6) chispas(tmp.set(g.position.x, AGUA_Y + 0.1, g.position.z), 0xe8f6ff, 1, 0.8, 0.8);
    } else if (e.meta) e.alLlegar?.(e);
    g.position.y += ((nadando ? AGUA_Y - 0.25 * e.esc : hS) - g.position.y) * Math.min(1, dt * 8);
    g.rotation.y += angDif(Math.atan2(mx, mz), g.rotation.y) * Math.min(1, dt * 5);
    const w = t * (6 + e.vel) + e.fase;
    e.colaSeg.forEach((s, k) => s.rotation.y = Math.sin(w - k * 0.8) * (nadando ? 0.45 : 0.3));
    e.patasC.forEach((pc, k) => pc.rotation.x = Math.sin(w + k * Math.PI / 2) * 0.6);
    e.tMordida -= dt;
    e.abrir += ((dJ < alcance + 3 ? 1 : 0.12) * (0.5 + 0.5 * Math.sin(t * 9 + e.fase)) - e.abrir) * Math.min(1, dt * 10);
    if (!alto && dJ < alcance && e.tMordida <= 0 && objetivoP.y - g.position.y < 2) {
      e.tMordida = e.jefe ? 0.8 : 1.0; e.abrir = 1.4; sfx.mordida();
      if (modo === "auto") { dañarAuto(vehiculo, e.jefe ? 15 : 6); danioJugador(Math.round(e.danio / 3)); }
      else danioJugador(e.danio);
      if (estado !== "jugando") return;
    }
    e.mandI.rotation.x = e.abrir * 0.45;
    e.tFlash -= dt; const fl = e.tFlash > 0 ? 0.8 : 0; e.mats.forEach(m => m.emissiveIntensity = fl);
    if (modo === "pie" && velY < -2 && dJ < 1.4 * e.esc && capi.position.y - g.position.y < 1.3 * e.esc && capi.position.y - g.position.y > 0.3) { velY = 10; enSuelo = false; herir(e, 2); sfx.salto(); }
  }
  for (const d of dianas) if (d.malla && d.tFlash !== undefined) { d.tFlash -= dt; d.malla.traverse(m => { if (m.material && m.material.emissive) m.material.emissiveIntensity = d.tFlash > 0 ? 0.9 : (m.material.userData.em || 0); }); }

  for (let i = proyectiles.length - 1; i >= 0; i--) {
    const b = proyectiles[i], m = b.m, a = b.arma;
    previo.copy(m.position); b.v.y -= a.grav * dt; m.position.addScaledVector(b.v, dt);
    m.rotation.z += dt * 16; m.rotation.x += dt * 5; b.vida -= dt;
    let fin = b.vida <= 0, impacto = false;
    for (const e of enemigos) {
      if (e.vida <= 0) continue;
      centroC.copy(e.g.position); centroC.y += 0.45 * e.esc; dirC.set(Math.sin(e.g.rotation.y), 0, Math.cos(e.g.rotation.y));
      let golpe = false;
      for (let s = -1; s <= 1.6; s += 0.5) if (distSegmento(previo, m.position, puntoC.copy(centroC).addScaledVector(dirC, s * e.esc)) < 0.75 * e.esc) { golpe = true; break; }
      if (golpe) { if (!a.radio) { chispas(m.position, a.id === "coco" ? 0xf0e6d0 : 0xf5cf2a, a.id === "coco" ? 5 : 12, 3, 3); herir(e, a.dmg); } fin = impacto = true; break; }
    }
    if (!fin) for (const d of dianas) {
      if (d.vida <= 0) continue;
      if (distSegmento(previo, m.position, puntoC.copy(d.pos).setY(d.pos.y + (d.alto || 1))) < d.radio) { if (!a.radio) { chispas(m.position, 0xf5cf2a, 10, 3, 3); herirDiana(d, a.dmg); } fin = impacto = true; break; }
    }
    const hS = Math.max(alturaSuelo(m.position.x, m.position.z), AGUA_Y);
    if (!fin && (m.position.y < hS || dentroCaja(m.position.x, m.position.y, m.position.z))) { fin = impacto = true; if (!a.radio) chispas(m.position, hS < 0 ? 0xdff4ff : 0xf5cf2a, 6, 2, 2); else if (hS < 0) sfx.splash(); }
    if (fin) {
      if (a.radio && impacto) {
        explosion(m.position, a.radio); sfx.boom(); sacudida = Math.max(sacudida, 0.8 * clamp(1 - m.position.distanceTo(foco()) / 30, 0.2, 1));
        for (const e of enemigos) { const d = e.g.position.distanceTo(m.position); if (d < a.radio * (1 + e.esc * 0.2)) herir(e, a.dmg * (1 - d / (a.radio * 1.6))); }
        for (const d of dianas) if (d.vida > 0 && d.pos.distanceTo(m.position) < a.radio + d.radio) herirDiana(d, a.dmg * 1.4);
        for (const au of autos) if (!au.quemado && !au.diana && au !== vehiculo && au.g.position.distanceTo(m.position) < a.radio) dañarAuto(au, 40);
      }
      scene.remove(m); proyectiles.splice(i, 1);
    }
  }

  const pj = foco();
  for (let i = premios.length - 1; i >= 0; i--) {
    const pr = premios[i];
    pr.t -= dt; pr.m.rotation.y += dt * 2.2; pr.m.position.y += Math.sin(t * 3 + i) * dt * 0.4;
    if (pr.m.position.distanceTo(tmp.copy(pj).setY(pj.y + 0.8)) < (vehiculo ? 3 : 1.7)) {
      if (pr.tipo === "naranja") { vida = Math.min(100, vida + 25); banner("+25 vida", "🍊", 1); }
      else if (pr.tipo === "caja") { const k = 1 + Math.floor(Math.random() * 3), a = ARMAS[k], cant = Math.ceil(a.max * 0.3); municion[k] = Math.min(a.max, municion[k] + cant); banner(`+${cant} ${a.icono}`, a.nombre, 1.3); pintarArmas(); }
      else pr.alRecoger?.();
      chispas(pr.m.position, pr.tipo === "naranja" ? 0xff8a1a : 0xffd23d, 20, 3, 3); sfx.recoger(); scene.remove(pr.m); premios.splice(i, 1); actualizarHud();
    } else if (pr.t <= 0 && !pr.fijo) { scene.remove(pr.m); premios.splice(i, 1); }
    else if (pr.t < 3 && !pr.fijo) pr.m.visible = Math.floor(t * 8) % 2 === 0;
  }
  // Indicador del objetivo de misión
  if (objetivoMision.pos) {
    const op = objetivoMision.pos, d = Math.hypot(op.x - pj.x, op.z - pj.z, objetivoMision.aire ? op.y - pj.y : 0);
    marcador.userData.flecha.position.y = 4.5 + Math.sin(t * 3) * 0.4; marcador.userData.flecha.rotation.y += dt * 2;
    if (aro.visible) aro.material.opacity = 0.6 + Math.sin(t * 5) * 0.25;
    tmp.copy(op); if (!objetivoMision.aire) tmp.y = 2; tmp.project(camera);
    const fuera = tmp.z > 1 || Math.abs(tmp.x) > 0.92 || Math.abs(tmp.y) > 0.88;
    if (fuera && d > 15) {
      let sx = tmp.x, sy = tmp.y; if (tmp.z > 1) { sx = -sx; sy = -sy; }
      const ang = Math.atan2(-sy, sx), r = Math.min(innerWidth, innerHeight) * 0.38;
      hud.flecha.style.transform = `translate(${Math.cos(ang) * r}px, ${Math.sin(ang) * r}px) rotate(${ang}rad)`; mostrar("flecha", true);
    } else mostrar("flecha", false);
  } else mostrar("flecha", false);
  if (oceano) oceano.gain.value = 0.015 + 0.06 * suave(60, 150, pj.x);
}

// ---------------- Minimapa ----------------
const mini = $("minimapa"), mctx = mini.getContext("2d");
function dibujarMinimapa() {
  const W = mini.width, R = W / 2, f = foco(), esc = 2.2, E = 2048 / 420;
  mctx.save(); mctx.clearRect(0, 0, W, W);
  mctx.beginPath(); mctx.arc(R, R, R, 0, Math.PI * 2); mctx.clip();
  mctx.fillStyle = "#123447"; mctx.fillRect(0, 0, W, W);
  mctx.translate(R, R); mctx.rotate(Math.PI + camYaw); mctx.scale(-1, 1);
  mctx.drawImage(miniFondo, -(f.x - MAPA.x0) * esc, -(f.z - MAPA.z0) * esc, MAPA.tam * esc, MAPA.tam * esc);
  const punto = (x, z, c, r) => { mctx.fillStyle = c; mctx.beginPath(); mctx.arc((x - f.x) * esc, (z - f.z) * esc, r, 0, Math.PI * 2); mctx.fill(); };
  for (const av of aviones) if (!av.destruido) punto(av.g.position.x, av.g.position.z, "#2de2e6", 5);
  for (const e of enemigos) if (e.vida > 0) punto(e.g.position.x, e.g.position.z, e.jefe ? "#ff2a6a" : "#ff4040", e.jefe ? 6 : 3.5);
  for (const d of dianas) if (d.vida > 0) punto(d.pos.x, d.pos.z, "#ff8a1a", 5);
  for (const p of premios) punto(p.m.position.x, p.m.position.z, "#ffd23d", 3);
  mctx.restore();
  if (objetivoMision.pos) {
    // Punto del objetivo, pegado al borde si está lejos
    const op = objetivoMision.pos; let dx = (op.x - f.x) * esc, dz = (op.z - f.z) * esc;
    const a = Math.PI + camYaw, rx = -(dx * Math.cos(a) - dz * Math.sin(a)), ry = dx * Math.sin(a) + dz * Math.cos(a);
    let px = rx, py = ry; const l = Math.hypot(px, py); if (l > R - 8) { px *= (R - 8) / l; py *= (R - 8) / l; }
    mctx.fillStyle = "#ffd23d"; mctx.strokeStyle = "#000"; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(R + px, R + py, 7, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
  }
  const dir = (vehiculo ? vehiculo.yaw : capi.rotation.y) - camYaw;
  mctx.save(); mctx.translate(R, R); mctx.rotate(-dir);
  mctx.fillStyle = "#fff"; mctx.strokeStyle = "#000"; mctx.lineWidth = 2;
  mctx.beginPath(); mctx.moveTo(0, -11); mctx.lineTo(8, 9); mctx.lineTo(0, 4); mctx.lineTo(-8, 9); mctx.closePath(); mctx.fill(); mctx.stroke();
  mctx.restore();
}

// =====================================================================
// Bucle principal
// =====================================================================
const reloj = new THREE.Clock();
const camPos = new THREE.Vector3(260, 80, 0), mirarA = new THREE.Vector3();
let cuadro = 0;
function bucle() {
  requestAnimationFrame(bucle);
  const dt = Math.min(reloj.getDelta(), 0.05), t = reloj.elapsedTime;
  uTiempo.value = t; cuadro++;
  if (cuadro % 2 === 0) {
    const ap = agua.geometry.attributes.position;
    for (let i = 0; i < ap.count; i++) { const x = aguaBase[i * 3] + 1800, z = aguaBase[i * 3 + 2]; ap.setY(i, Math.sin(x * 0.07 + t * 1.0) * 0.18 + Math.cos(z * 0.06 + t * 0.8) * 0.18); }
    ap.needsUpdate = true; agua.geometry.computeVertexNormals();
  }
  texAgua.offset.set(t * 0.01, t * 0.006);
  if (estado === "pausa" || estado === "dialogo") { renderizar(); return; }
  if (estado === "jugando") actualizar(dt, t);
  else if (estado === "menu") moverTrafico(dt);
  for (let i = 0; i < NP; i++) {
    if (pVida[i] <= 0) continue;
    pVida[i] -= dt; pVel[i * 3 + 1] -= pGrav[i] * dt;
    pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    if (pVida[i] <= 0) pPos[i * 3 + 1] = -999;
  }
  geoPart.attributes.position.needsUpdate = true; geoPart.attributes.color.needsUpdate = true;
  for (let i = destellos.length - 1; i >= 0; i--) {
    const d = destellos[i]; d.t += dt; d.m.scale.setScalar(0.5 + d.t * d.radio * 3); d.m.material.opacity = Math.max(0, 0.9 - d.t * 2.5);
    if (d.t > 0.4) { scene.remove(d.m); d.m.geometry.dispose(); d.m.material.dispose(); destellos.splice(i, 1); }
  }
  luzExplosion.intensity *= Math.pow(0.02, dt);
  if (estado === "jugando" || estado === "fin") {
    if (modo === "pie") {
      camYaw = yaw;
      const p = capi.position, d = innerHeight > innerWidth ? 9 : 7, cp = Math.cos(pitch), fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx, lado = esTactil ? 0.6 : 0.9;
      const obj = tmp.set(p.x - fx * d * cp + rx * lado, p.y + 1.9 + d * Math.sin(pitch), p.z - fz * d * cp + rz * lado);
      if (obj.y < alturaSuelo(obj.x, obj.z) + 0.8) obj.y = alturaSuelo(obj.x, obj.z) + 0.8;
      camPos.lerp(obj, Math.min(1, dt * 10));
      mirarA.set(p.x + fx * 6 + rx * lado, p.y + 2.8 - Math.sin(pitch) * 2.5, p.z + fz * 6 + rz * lado);
      camera.fov += ((esTactil ? 66 : 60) - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
    } else {
      const v = vehiculo, p = v.g.position, avion = v.tipo === "avion";
      const desvio = angDif(yaw, camYaw);
      camYaw += angDif(v.yaw, camYaw) * Math.min(1, dt * (avion ? 2.5 : 3.5));
      yaw = camYaw + desvio * Math.pow(0.1, dt);
      const cy = camYaw + angDif(yaw, camYaw), d = avion ? 20 : 9.5, h = avion ? 5.5 : 3.6, pv = avion ? Math.sin(v.pitch) * d * 0.6 : 0;
      const obj = tmp.set(p.x - Math.sin(cy) * d, p.y + h - pv, p.z - Math.cos(cy) * d);
      if (obj.y < alturaSuelo(obj.x, obj.z) + 1) obj.y = alturaSuelo(obj.x, obj.z) + 1;
      camPos.lerp(obj, Math.min(1, dt * (avion ? 4 : 8)));
      mirarA.set(p.x + Math.sin(cy) * (avion ? 14 : 6), p.y + (avion ? 2 + pv * 0.5 : 1.2), p.z + Math.cos(cy) * (avion ? 14 : 6));
      camera.fov += ((esTactil ? 66 : 60) + Math.min(14, Math.abs(v.vel) * 0.2) - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
    }
  } else {
    const a = t * 0.035 + 0.3;
    camPos.lerp(tmp.set(-60 + Math.cos(a) * 280, 125 + Math.sin(t * 0.07) * 15, -40 + Math.sin(a) * 230), Math.min(1, dt * 1.2));
    mirarA.set(-40, 15, -60);
  }
  sacudida = Math.max(0, sacudida - dt * 1.6);
  camera.position.copy(camPos);
  if (sacudida > 0) camera.position.add(tmp2.set(azar(-1, 1), azar(-1, 1), azar(-1, 1)).multiplyScalar(sacudida * 0.3));
  camera.lookAt(mirarA);
  const fc = estado === "jugando" ? foco() : mirarA;
  sol.position.copy(fc).addScaledVector(sol.userData.dir, 200); sol.target.position.copy(fc);
  if (estado === "jugando" && cuadro % 3 === 0) dibujarMinimapa();
  renderizar();
}
function renderizar() { if (compositor) compositor.render(); else renderer.render(scene, camera); }

// =====================================================================
// Puente con la historia
// =====================================================================
function crearPuente() {
  return {
    THREE, scene, perfil, guardarPerfil, ARMAS,
    get vida() { return vida; }, set vida(v) { vida = v; actualizarHud(); },
    get puntos() { return puntos; }, set puntos(v) { puntos = v; actualizarHud(); },
    get municion() { return municion; },
    get modo() { return modo; }, get vehiculo() { return vehiculo; }, get enemigos() { return enemigos; }, get estado() { return estado; },
    capi, autos, aviones, dianas, premios: () => premios, foco, alturaSuelo, empujar, enPista, XS, ZS, N, LUGARES, orilla, PISTA_Z, PISTA_X0, PISTA_X1,
    banner, sumar, chispas, explosion, sfx, dialogo, objetivoHUD, ponerMarcador, generarEnemigo, autoTrafico, crearAuto, crearCoco, crearCaja, geoNaranja, MAT,
    herirDiana, pintarArmas, actualizarHud, subirPuntaje, pantallaMision, irAlMenu, bajarse, limpiarMundo, reiniciarAvion,
    darMunicion(k, n) { municion[k] = Math.min(ARMAS[k].max, municion[k] + n); pintarArmas(); },
    ponerJugador(x, z, ry = 0) { if (vehiculo) bajarse(true); capi.position.set(x, 0, z); capi.rotation.y = ry; yaw = ry; camYaw = ry; },
    reanudar() { mostrar("p-fin", false); mostrar("hud"); mostrar("tactil"); estado = "jugando"; reloj.getDelta(); },
    iniciarSupervivencia: () => { borrar("capiPartida"); iniciar(false); },
    vecinos, nodoPos, angDif, azar, elegir, clamp,
  };
}

// =====================================================================
// Arranque
// =====================================================================
(async () => {
  try {
    await construir();
    iniciarParticulas(); enlazarControles(); enlazarMenus();
    historia = crearHistoria(crearPuente());
    capi.position.set(LUGARES.inicio.x, 0, LUGARES.inicio.z);
    window.__listo = true;
    if (location.search.includes("prueba")) window.__p = { get estado() { return estado; }, get modo() { return modo; }, get vida() { return vida; }, get puntos() { return puntos; }, capi, autos, aviones, get vehiculo() { return vehiculo; }, get enemigos() { return enemigos; }, subirse, historia: () => historia, teclas, set yaw(v) { yaw = v; } };
    estado = "menu"; pintarMenu(); bucle(); mostrar("menu");
    $("carga").classList.add("fuera"); setTimeout(() => $("carga").remove(), 700);
    addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); if (compositor) compositor.setSize(innerWidth, innerHeight); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) pausar(); });
  } catch (e) {
    console.error(e);
    $("carga-paso").textContent = "Algo falló al preparar la ciudad: " + e.message + ". Prueba bajar los gráficos o recargar.";
    perfil.calidad = "baja"; guardarPerfil();
  }
})();
