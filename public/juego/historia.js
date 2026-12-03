// =====================================================================
// Capibara vs. Cocodrilos — Modo Historia
// "La receta del Jugo Dorado": 10 capítulos en Ciudad Raposa
// =====================================================================

const AROS = [
  { x: 40, y: 40, z: 158 }, { x: 155, y: 55, z: 90 }, { x: 190, y: 60, z: -60 }, { x: 225, y: 60, z: -200 }, { x: 150, y: 55, z: -300 },
  { x: 20, y: 90, z: -250 }, { x: -200, y: 90, z: -230 }, { x: -300, y: 115, z: -150 }, { x: -345, y: 135, z: -60 }, { x: -280, y: 95, z: 60 }, { x: -150, y: 45, z: 140 },
];
let L = null, orillaF = z => 152;
const desdeMar = (z0, z1) => () => { const z = z0 + Math.random() * (z1 - z0); return { x: orillaF(z) + 8 + Math.random() * 8, z }; };
const desdePuerto = () => ({ x: 205 + Math.random() * 10, z: -320 + Math.random() * 12 });
const P = (k, dx = 0, dz = 0) => () => ({ x: L[k].x + dx, z: L[k].z + dz });

export const CAPITULOS = [
  {
    n: 1, titulo: "Bienvenida a Ciudad Raposa", inicio: P("inicio"), ry: 0, recompensa: 500,
    pasos: [
      { tipo: "dialogo", lineas: [
        ["narrador", "Ciudad Raposa. Sol, playa, palmeras… y un problema con muchos dientes."],
        ["yaya", "¡{nombre}, mi capibarita! ¿Ya llegaste? Ven al puesto de jugos, en la playa. ¡Te hice jugo de naranja!"],
        ["capi", "¡Voy, abuela! Sigo el marcador amarillo."],
      ] },
      { tipo: "ir", pos: P("puesto"), radio: 7, texto: "Ve al puesto de Jugos Yaya en la playa (al este)" },
      { tipo: "dialogo", lineas: [
        ["yaya", "¡Mírate qué grande estás! Siéntate, siéntate…"],
        ["yaya", "Ay, mija… desde hace meses los cocodrilos de Don Caimán vienen cada semana a cobrarme el «impuesto de la fruta»."],
        ["capi", "¿Impuesto de la fruta? ¡Eso no existe!"],
        ["yaya", "Díselo a ellos… ¡Ahí vienen! ¡Saca el lanzabananas de tu abuelo!"],
      ] },
      { tipo: "matar", n: 4, desde: desdeMar(-50, -10), cada: 2.2, texto: "Defiende el puesto de la abuela", vida: 2 },
      { tipo: "dialogo", lineas: [
        ["yaya", "¡Esa es mi nieta! Tu abuelo estaría orgulloso."],
        ["yaya", "Pero Don Caimán no se va a quedar tranquilo. Mi amiga Lola, la mecánica, sabe todo lo que pasa en esta ciudad."],
        ["yaya", "Su taller está al otro lado del centro. Es lejos para esas patitas… ¡agarra un auto!"],
      ] },
    ],
  },
  {
    n: 2, titulo: "Ruedas prestadas", inicio: P("puesto", -12, 6), ry: -Math.PI / 2, recompensa: 600,
    pasos: [
      { tipo: "robar", vehiculo: "auto", texto: "Róbate un auto: acércate a uno y toca 🚗 ROBAR (en PC, tecla E)" },
      { tipo: "dialogo", lineas: [["radio", "Radio Raposa, 98.7: tráfico pesado en el centro, y ojo, hay reportes de cocodrilos saliendo de las alcantarillas. ¡Manejen con cuidado!"]] },
      { tipo: "ir", pos: P("taller"), radio: 8, en: "auto", tiempo: 130, texto: "Llega en auto al Taller Lola antes de que cierre" },
      { tipo: "dialogo", lineas: [
        ["lola", "¡Uy, qué forma de estacionar! Tú debes ser la nieta de Yaya. Soy Lola."],
        ["lola", "Así que Don Caimán anda molestando a tu abuela… No es la única. Le cobra a toda la ciudad."],
        ["lola", "Te ayudo, pero primero un favor: tengo cuatro pedidos de jugo atrasados y mi camioneta está en el elevador."],
        ["capi", "¿Repartir jugos? ¡Dalo por hecho!"],
      ] },
    ],
  },
  {
    n: 3, titulo: "Reparto exprés", inicio: P("taller", 0, 8), ry: Math.PI, prefacio: [{ tipo: "robar", vehiculo: "auto", texto: "Súbete a un auto para repartir" }], recompensa: 800, municion: [[3, 6]],
    pasos: [
      { tipo: "checkpoints", en: "auto", tiempo: 150, radio: 7, texto: "Entrega los jugos", puntos: () => [...L.reparto, L.taller] },
      { tipo: "dialogo", lineas: [
        ["lola", "¡Cuatro de cuatro y ni una gota derramada! Ok, ahora hablemos en serio."],
        ["lola", "Mis sensores detectaron tres nidos de cocodrilo en las alcantarillas del centro. Por ahí salen los matones de Don Caimán."],
        ["lola", "Te dejo unas sandías explosivas en la mochila. Úsalas con cariño. 🍉"],
      ] },
    ],
  },
  {
    n: 4, titulo: "Nidos en el centro", inicio: P("taller", 0, 8), ry: Math.PI, recompensa: 1000, municion: [[3, 4], [1, 100]],
    pasos: [
      { tipo: "nidos", puntos: () => L.nidos, vida: 10, cada: 7, texto: "Destruye los nidos de las alcantarillas" },
      { tipo: "dialogo", lineas: [
        ["radio", "…zzzt… ¿me escuchas, capibara?"],
        ["caiman", "Soy Don Caimán. Me cuentan que andas rompiendo mis nidos… y mis negocios."],
        ["caiman", "Te propongo algo: tú te vas de mi ciudad… y yo no le hago nada a la receta secreta de tu abuelita. Ups… ¿no sabías que la tengo?"],
        ["capi", "¡¿La receta del Jugo Dorado?!"],
        ["caiman", "Mis muchachos van camino a mi guarida con ella. Buena suerte alcanzándolos. Jejeje."],
        ["lola", "¡{nombre}! ¡Un auto verde acaba de salir disparado del centro! ¡Persíguelo!"],
      ] },
    ],
  },
  {
    n: 5, titulo: "La receta robada", inicio: () => ({ x: L.nidos[1].x, z: L.nidos[1].z + 6 }), ry: 0, recompensa: 1200,
    pasos: [
      { tipo: "persecucion", tiempo: 160, vida: 55, texto: "Destruye el auto de los matones: chócalo o dispárale" },
      { tipo: "dialogo", lineas: [
        ["capi", "¡La tengo! La receta del Jugo Dorado…"],
        ["yaya", "¡Mi receta! Ay, mija, te debo la vida… Mira el reverso, ¿qué dice?"],
        ["capi", "Hay un mapa… «Base Pantano: solo visible desde el aire»."],
        ["yaya", "Desde el aire… ¡Tu Tío Tucán! Es piloto en el aeropuerto, al norte de la ciudad. Ve a verlo."],
      ] },
    ],
  },
  {
    n: 6, titulo: "Tío Tucán", inicio: () => ({ x: L.reparto[3].x, z: L.reparto[3].z + 10 }), ry: 0, recompensa: 1000,
    pasos: [
      { tipo: "ir", pos: P("tucan"), radio: 7, texto: "Busca al Tío Tucán en el aeropuerto (al norte)" },
      { tipo: "dialogo", lineas: [
        ["tucan", "¡Pero si es mi sobrina favorita! ¡Cuánto has crecido! Ya casi me llegas al pico."],
        ["capi", "Tío, necesito volar. Don Caimán tiene una base secreta que solo se ve desde el aire."],
        ["tucan", "¿Volar? ¡Eso lo llevas en la sangre! Bueno… en la sangre de tu tío."],
        ["tucan", "Escoge una de mis avionetas. Acelera por la pista y, cuando pases los 90 km/h, tira hacia arriba. ¡Y nada de estrellarse contra los edificios!"],
      ] },
      { tipo: "robar", vehiculo: "avion", texto: "Súbete a una avioneta" },
      { tipo: "despegar", texto: "Acelera y despega (pasa los 90 km/h y tira hacia arriba)" },
    ],
  },
  {
    n: 7, titulo: "Reconocimiento aéreo", inicio: () => ({ x: -60, z: 112 }), ry: Math.PI / 2, prefacio: [{ tipo: "robar", vehiculo: "avion", texto: "Súbete a una avioneta" }, { tipo: "despegar", texto: "Despega" }], recompensa: 1500,
    pasos: [
      { tipo: "dialogo", lineas: [["tucan", "(por radio) Vuela por los aros: pasan por el puerto y rodean la montaña. ¡Busca cualquier cosa rara!"]] },
      { tipo: "checkpoints", en: "avion", aire: true, tiempo: 210, radio: 14, texto: "Vuela por los aros", puntos: AROS },
      { tipo: "dialogo", lineas: [
        ["tucan", "¡Ahí! ¿Ves esa mancha verde en la punta de la playa? ¡Es la Base Pantano!"],
        ["tucan", "Está conectada a las compuertas del malecón. Si Don Caimán las abre, el mar se mete a la ciudad… ¡la convertiría en un pantano gigante!"],
        ["tucan", "Primero aterriza. Despacito, alas niveladas y sobre la pista."],
      ] },
    ],
  },
  {
    n: 8, titulo: "Aterrizaje suave", inicio: () => ({ x: -60, z: 112 }), ry: Math.PI / 2, prefacio: [{ tipo: "robar", vehiculo: "avion", texto: "Súbete a una avioneta" }, { tipo: "despegar", texto: "Despega" }], recompensa: 1500,
    pasos: [
      { tipo: "aterrizar", texto: "Aterriza en la pista: poca velocidad y alas niveladas" },
      { tipo: "dialogo", lineas: [
        ["tucan", "¡Aterrizaje de libro! Bueno… de libro para principiantes, pero cuenta."],
        ["radio", "¡Última hora! El mar está subiendo en el malecón. Vecinos reportan cocodrilos forzando las compuertas."],
        ["tucan", "¡Ya empezó! Son tres compuertas en la playa. Tienes que protegerlas mientras Lola las bloquea."],
        ["lola", "(por radio) Necesito unos 20 segundos por compuerta. ¡Tú cuídame la espalda, {nombre}!"],
      ] },
    ],
  },
  {
    n: 9, titulo: "Las compuertas", inicio: () => ({ x: L.compuertas[0].x - 14, z: L.compuertas[0].z - 25 }), ry: 0, recompensa: 2000, municion: [[3, 6], [1, 150], [2, 20]],
    pasos: [
      { tipo: "defender", idx: 0, tiempo: 20, radio: 11, cada: 2.6, texto: "Protege la compuerta 1 de 3" },
      { tipo: "defender", idx: 1, tiempo: 20, radio: 11, cada: 2.3, texto: "Protege la compuerta 2 de 3" },
      { tipo: "defender", idx: 2, tiempo: 22, radio: 11, cada: 2.0, texto: "Protege la compuerta 3 de 3" },
      { tipo: "dialogo", lineas: [
        ["lola", "¡Bloqueadas las tres! El agua ya está bajando."],
        ["caiman", "¡¡¡SUFICIENTE!!! Si quieres algo bien hecho, tienes que hacerlo tú mismo."],
        ["caiman", "Te espero en el puerto, capibara. Solo tú y yo… y mis cuatrocientos dientes."],
        ["yaya", "Ten mucho cuidado, mija. Te dejé naranjas y sandías en la mochila."],
        ["lola", "El puerto está al sur de la playa. Ve en auto, ¡es lejos!"],
      ] },
    ],
  },
  {
    n: 10, titulo: "El Gran Caimán", inicio: () => ({ x: L.puerto.x, z: L.puerto.z }), ry: Math.PI / 2, recompensa: 5000,
    pasos: [
      { tipo: "ir", pos: P("puerto"), radio: 14, texto: "Ve al puerto, al sur de la playa" },
      { tipo: "dialogo", lineas: [["caiman", "Bienvenida a MI puerto. Mira bien estos muelles… porque es lo último que vas a ver."], ["capi", "Hablas mucho para ser un bolso con dientes."]] },
      { tipo: "jefe", texto: "Derrota a Don Caimán", vida: 150 },
      { tipo: "dialogo", lineas: [
        ["caiman", "No… no puede ser… ¡Derrotado por un roedor gigante!"],
        ["capi", "Capibara, para ti. Y Ciudad Raposa no es tu pantano."],
        ["caiman", "Esto no se queda así… ¡Volveré! …cuando me crezcan los dientes."],
        ["yaya", "¡{nombre}! ¡Lo lograste! Esta noche hay Jugo Dorado gratis para toda la ciudad."],
        ["lola", "Y yo te arreglo el auto que quieras. Bueno… los que no hayas chocado."],
        ["tucan", "Y cuando quieras volar, mis avionetas son tuyas, sobrina."],
        ["narrador", "FIN… por ahora. Gracias por jugar Capibara vs. Cocodrilos."],
      ] },
    ],
  },
];

export function crearHistoria(api) {
  const { THREE, scene } = api;
  L = api.LUGARES; orillaF = api.orilla;
  const val = v => typeof v === "function" ? v() : v;
  let capIdx = 0, pasos = [], i = 0, activo = false, paso = null, st = {}, creados = [], autosCreados = [], tCambio = 0;
  const fmt = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const cap = () => CAPITULOS[capIdx];
  const etiqueta = () => `Capítulo ${cap().n} · ${cap().titulo}`;
  const esTactil = document.body.classList.contains("tactil");

  function limpiar() {
    creados.forEach(o => scene.remove(o)); creados = [];
    for (const a of autosCreados) { scene.remove(a.g); const k = api.autos.indexOf(a); if (k >= 0) api.autos.splice(k, 1); }
    autosCreados = [];
    api.dianas.length = 0;
    api.ponerMarcador(null); api.objetivoHUD();
  }

  // ---------- Escenografía de cada capítulo ----------
  function decorado() {
    if (cap().n === 9) for (const c of L.compuertas) creados.push(compuerta(c));
    if (cap().n >= 7 && cap().n <= 10) creados.push(basePantano());
  }
  function compuerta(c) {
    const g = new THREE.Group();
    const conc = new THREE.MeshStandardMaterial({ color: 0x9a968c, roughness: 0.9 });
    const franja = (() => { const cv = document.createElement("canvas"); cv.width = 128; cv.height = 32; const x = cv.getContext("2d"); for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? "#111" : "#f2c230"; x.beginPath(); x.moveTo(k * 16, 32); x.lineTo(k * 16 + 16, 0); x.lineTo(k * 16 + 32, 0); x.lineTo(k * 16 + 16, 32); x.fill(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(2, 1); return t; })();
    const base = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 6), conc); base.position.y = 1.2;
    const cinta = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.4, 6.05), new THREE.MeshStandardMaterial({ map: franja, roughness: 0.6 })); cinta.position.y = 2.2;
    const rueda = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.1, 8, 20), new THREE.MeshStandardMaterial({ color: 0xc0392b, metalness: 0.6, roughness: 0.4 })); rueda.position.set(0, 3.2, 0); rueda.rotation.y = Math.PI / 2;
    const eje = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1), conc); eje.position.y = 2.8;
    g.add(base, cinta, rueda, eje); g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    g.position.set(c.x + 6, 0, c.z); scene.add(g); g.userData.rueda = rueda;
    return g;
  }
  function basePantano() {
    const g = new THREE.Group();
    const lodo = new THREE.Mesh(new THREE.CylinderGeometry(22, 26, 1.2, 28), new THREE.MeshStandardMaterial({ color: 0x3d4a22, roughness: 1 })); lodo.position.y = -0.3;
    const choza = new THREE.Mesh(new THREE.ConeGeometry(6, 7, 8), new THREE.MeshStandardMaterial({ color: 0x5a4a2a, roughness: 1 })); choza.position.y = 3.5;
    const bandera = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshBasicMaterial({ color: 0x2f7a2a, side: THREE.DoubleSide })); bandera.position.set(1.5, 9, 0);
    const mastil = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6), new THREE.MeshStandardMaterial({ color: 0x333333 })); mastil.position.y = 7;
    g.add(lodo, choza, bandera, mastil); g.position.set(185, -1.4, 200);
    scene.add(g); return g;
  }
  function nido(p) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x4a3a20, roughness: 1, emissive: 0x7aff3d, emissiveIntensity: 0.25 }); mat.userData.em = 0.25;
    const mont = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat);
    const tapa = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 20), new THREE.MeshStandardMaterial({ color: 0x333336, metalness: 0.8, roughness: 0.4 })); tapa.position.set(1.8, 0.06, 0.8); tapa.rotation.z = 0.5;
    const huevoM = new THREE.MeshStandardMaterial({ color: 0xe8e2c8, roughness: 0.5, emissive: 0x7aff3d, emissiveIntensity: 0.15 }); huevoM.userData.em = 0.15;
    for (let k = 0; k < 5; k++) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), huevoM); h.scale.y = 1.3; const a = k / 5 * Math.PI * 2; h.position.set(Math.cos(a) * 0.7, 1.2, Math.sin(a) * 0.7); g.add(h); }
    g.add(mont, tapa); g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    g.position.set(p.x, 0, p.z); scene.add(g); creados.push(g);
    return g;
  }

  // ---------- Motor de pasos ----------
  function empezar(idx, desdeMenu = true) {
    limpiar();
    capIdx = Math.min(idx, CAPITULOS.length - 1);
    const c = cap();
    api.perfil.capitulo = capIdx; api.guardarPerfil();
    if (desdeMenu) { const ini = val(c.inicio); api.ponerJugador(ini.x, ini.z, c.ry || 0); api.aviones.forEach(api.reiniciarAvion); }
    pasos = (desdeMenu && c.prefacio ? c.prefacio : []).concat(c.pasos);
    i = -1; activo = true; decorado();
    api.banner(`Capítulo ${c.n}`, c.titulo, 2.6); api.sfx.oleada(); api.actualizarHud();
    siguiente();
  }
  async function siguiente() {
    api.ponerMarcador(null); api.dianas.length = 0;
    i++; st = {};
    if (i >= pasos.length) return completarCapitulo();
    paso = pasos[i];
    const p = paso;
    if (p.tipo === "dialogo") { api.objetivoHUD(); await esperarJugable(); await api.dialogo(p.lineas); if (activo && paso === p) siguiente(); return; }
    if (p.tipo === "ir") { st.pos = val(p.pos); api.ponerMarcador(st.pos, { radio: p.radio }); st.t = p.tiempo; }
    if (p.tipo === "robar") {
      if (api.modo === p.vehiculo) return siguiente();
      if (p.vehiculo === "avion") { const av = api.aviones.find(a => !a.destruido); if (av) api.ponerMarcador({ x: av.g.position.x, z: av.g.position.z }, { radio: 5, color: 0x2de2e6 }); }
    }
    if (p.tipo === "matar") { st.vivos = 0; st.muertos = 0; st.salidos = 0; st.tS = 0.5; }
    if (p.tipo === "checkpoints") { st.k = 0; st.t = p.tiempo; st.puntos = val(p.puntos); marcarCheckpoint(); }
    if (p.tipo === "nidos") {
      st.nidos = val(p.puntos).map(pt => {
        const malla = nido(pt);
        const d = { pos: new THREE.Vector3(pt.x, 0, pt.z), radio: 1.9, alto: 0.8, vida: p.vida, vidaMax: p.vida, malla, tFlash: 0, tS: 2 + Math.random() * 3 };
        d.alMorir = () => { api.explosion(d.pos.clone().setY(1), 5, true); api.sfx.boom(); scene.remove(malla); api.sumar(300, "¡Nido destruido!", "+300 puntos"); };
        api.dianas.push(d); return d;
      });
    }
    if (p.tipo === "persecucion") iniciarPersecucion(p);
    if (p.tipo === "despegar") { if (api.vehiculo && api.vehiculo.enAire) return siguiente(); api.ponerMarcador({ x: -165, z: api.PISTA_Z }, { radio: 10, color: 0x2de2e6 }); }
    if (p.tipo === "aterrizar") { api.ponerMarcador({ x: -40, z: api.PISTA_Z }, { radio: 14, color: 0x2de2e6 }); st.listo = false; }
    if (p.tipo === "defender") { const c = L.compuertas[p.idx]; api.ponerMarcador(c, { radio: p.radio }); st.t = p.tiempo; st.tS = 1; st.dentro = false; }
    if (p.tipo === "jefe") iniciarJefe(p);
    textoPaso();
  }
  const esperarJugable = () => new Promise(r => { const f = () => (api.estado === "jugando" || api.estado === "dialogo") ? r() : setTimeout(f, 200); f(); });
  function marcarCheckpoint() {
    const p = paso, pt = st.puntos[st.k], sig = st.puntos[st.k + 1] || pt;
    api.ponerMarcador(pt, { radio: p.radio, aire: !!p.aire, yaw: Math.atan2(sig.x - pt.x, sig.z - pt.z) });
  }
  function textoPaso() {
    const p = paso; if (!p || p.tipo === "dialogo") return;
    let txt = p.texto, extra = "", urg = false;
    if (p.tipo === "matar") extra = `🐊 ${st.muertos}/${p.n}`;
    if (p.tipo === "checkpoints") extra = `${p.aire ? "⭕" : "🍊"} ${st.k}/${st.puntos.length}`;
    if (p.tipo === "nidos") extra = `💥 ${st.nidos.filter(n => n.vida <= 0).length}/${st.nidos.length}`;
    if (p.tipo === "persecucion") { if (st.receta) txt = "¡Recoge la receta!"; else { extra = `Daño al auto: ${Math.round((1 - Math.max(0, st.diana.vida) / st.diana.vidaMax) * 100)}%`; } }
    if (p.tipo === "defender") { extra = st.dentro ? `🛡️ ${fmt(st.t)}` : "¡Entra a la zona amarilla!"; urg = !st.dentro; }
    if (p.tipo === "jefe") txt = p.texto;
    if (p.tipo === "robar" && p.vehiculo === "auto" && !esTactil) txt = "Róbate un auto: acércate a uno y pulsa E";
    if (st.t !== undefined && p.tipo !== "defender") { extra += (extra ? " · " : "") + `⏱ ${fmt(st.t)}`; urg = st.t < 15; }
    api.objetivoHUD(etiqueta(), txt, extra, urg);
  }

  function iniciarPersecucion(p) {
    const f = api.foco();
    // aparece en la esquina más cercana, a dos cuadras
    let bi = 0, bj = 0, bd = 1e9;
    api.XS.forEach((_, ii) => api.ZS.forEach((__, jj) => { const n = api.N(ii, jj), d = Math.abs(Math.hypot(n.x - f.x, n.z - f.z) - 60); if (d < bd) { bd = d; bi = ii; bj = jj; } }));
    const a = api.autoTrafico("deportivo", 0x24461f, bi, bj, 19);
    a.ignoraTodo = true; a.noRobable = true; a.prog = 0;
    const chofer = api.crearCoco(false, { escala: 0.5 }); scene.remove(chofer.g); chofer.g.position.set(0, 1.1, -0.3); a.g.add(chofer.g);
    a.elegirRuta = ops => {
      if (!ops.length || Math.random() < 0.3) return null;
      const fo = api.foco(); return ops.slice().sort((u, v) => Math.hypot(api.N(...v).x - fo.x, api.N(...v).z - fo.z) - Math.hypot(api.N(...u).x - fo.x, api.N(...u).z - fo.z))[0];
    };
    autosCreados.push(a);
    const d = { pos: a.g.position, radio: 2.6, alto: 0.8, vida: p.vida, vidaMax: p.vida };
    d.alDanio = () => { api.chispas(a.g.position.clone().setY(1.2), 0xffd080, 8, 3, 3); textoPaso(); };
    d.alMorir = () => {
      api.explosion(a.g.position.clone().setY(1), 7, true); api.sfx.boom();
      const negro = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 1 }); a.g.traverse(m => { if (m.isMesh) m.material = negro; });
      a.trafico = false; a.vel = 0; a.quemado = true; a.diana = null;
      // la receta sale volando
      const receta = new THREE.Group();
      const hoja = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.9), new THREE.MeshStandardMaterial({ color: 0xf5e6b8, emissive: 0xffd23d, emissiveIntensity: 0.6 }));
      const cinta = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 12), new THREE.MeshStandardMaterial({ color: 0xc0392b })); cinta.rotation.x = Math.PI / 2; cinta.position.y = 0.05;
      receta.add(hoja, cinta);
      const pos = a.g.position.clone(); pos.x += 3; pos.y = 1; api.empujar(pos, 1); receta.position.copy(pos); scene.add(receta);
      api.premios().push({ m: receta, tipo: "receta", t: 999, fijo: true, alRecoger: () => { st.tieneReceta = true; } });
      st.receta = receta; api.ponerMarcador({ x: pos.x, z: pos.z }, { radio: 3 }); api.banner("¡Auto destruido!", "Recoge la receta", 2);
      textoPaso();
    };
    a.diana = d; api.dianas.push(d); st.diana = d; st.auto = a; st.t = p.tiempo;
    api.banner("¡Persíguelo!", "Chócalo o dispárale", 2);
  }
  function iniciarJefe(p) {
    st.jefe = api.generarEnemigo(true, { x: 214, z: -318, vida: p.vida, escala: 3.2, nombre: "DON CAIMÁN", corona: true, vel: 3.3, danio: 28, color: 0x2a3a18, mision: true, silencioso: true });
    st.tS = 4; st.tN = 18;
    api.banner("DON CAIMÁN", "¡El jefe final!", 2.5);
  }

  function actualizar(dt, t) {
    if (!activo || !paso || api.estado !== "jugando") return;
    const p = paso, f = api.foco();
    if (st.t !== undefined && p.tipo !== "defender") {
      st.t -= dt;
      if (st.t <= 0) return fallar(p.tipo === "persecucion" ? "Se escaparon con la receta" : "Se acabó el tiempo");
    }
    switch (p.tipo) {
      case "ir":
        if (dist2D(f, st.pos) < p.radio && (!p.en || api.modo === p.en)) { api.sfx.checkpoint(); return siguiente(); }
        if (p.en && api.modo !== p.en && dist2D(f, st.pos) < p.radio) api.objetivoHUD(etiqueta(), "¡Tiene que ser en auto!", "", true);
        break;
      case "robar":
        if (api.modo === p.vehiculo) { api.sfx.checkpoint(); return siguiente(); }
        break;
      case "matar":
        st.tS -= dt;
        if (st.salidos < p.n && st.tS <= 0) { const o = p.desde(); api.generarEnemigo(false, { x: o.x, z: o.z, vida: p.vida || 2, vel: 3, mision: true }); st.salidos++; st.tS = p.cada; }
        break;
      case "checkpoints": {
        const pt = st.puntos[st.k];
        const d = p.aire ? Math.hypot(f.x - pt.x, f.y - pt.y, f.z - pt.z) : dist2D(f, pt);
        if (d < p.radio && (!p.en || api.modo === p.en)) {
          st.k++; api.sfx.checkpoint(); api.sumar(p.aire ? 150 : 100); api.chispas(f.clone ? f.clone().setY(f.y + 1) : f, 0xffd23d, 20, 3, 3);
          if (st.k >= st.puntos.length) return siguiente();
          if (!p.aire) st.t += 8;
          marcarCheckpoint();
        }
        if (p.en && api.modo !== p.en && !st.avisoVeh) { st.avisoVeh = true; api.banner(p.en === "auto" ? "Necesitas un auto" : "Necesitas una avioneta", "", 1.5); setTimeout(() => st.avisoVeh = false, 6000); }
        break;
      }
      case "nidos":
        for (const n of st.nidos) {
          if (n.vida <= 0) continue;
          n.malla.rotation.y += dt * 0.3; n.tS -= dt;
          const vivos = api.enemigos.filter(e => e.vida > 0).length;
          if (n.tS <= 0 && vivos < 7 && dist2D(f, n.pos) < 90) { api.generarEnemigo(false, { x: n.pos.x + 2, z: n.pos.z + 1, vida: 2, vel: 3.2 }); n.tS = p.cada; }
        }
        if (st.nidos.every(n => n.vida <= 0)) return siguiente();
        break;
      case "persecucion":
        if (st.tieneReceta) return siguiente();
        if (!st.receta) {
          if (dist2D(f, st.auto.g.position) > 230) return fallar("Le perdiste el rastro al auto");
          api.ponerMarcador({ x: st.auto.g.position.x, z: st.auto.g.position.z }, { radio: 3, color: 0xff4f4f });
        }
        break;
      case "despegar":
        if (api.vehiculo && api.vehiculo.tipo === "avion" && api.vehiculo.enAire) return siguiente();
        break;
      case "aterrizar":
        if (st.listo) return siguiente();
        if (api.modo !== "avion") { if (!st.avisoVeh) { st.avisoVeh = true; api.banner("Necesitas una avioneta", "Ve al aeropuerto", 1.6); setTimeout(() => st.avisoVeh = false, 6000); } }
        break;
      case "defender": {
        const c = L.compuertas[p.idx];
        st.dentro = dist2D(f, c) < p.radio && api.modo === "pie";
        if (st.dentro) st.t -= dt;
        const deco = creados[p.idx]; if (deco && deco.userData.rueda) deco.userData.rueda.rotation.x += dt * (st.dentro ? 3 : 0.5);
        st.tS -= dt;
        if (st.tS <= 0 && api.enemigos.filter(e => e.vida > 0).length < 9) { { const zz = c.z + (Math.random() - 0.5) * 30; api.generarEnemigo(false, { x: orillaF(zz) + 8 + Math.random() * 8, z: zz, vida: 2, vel: 3.4 }); } st.tS = p.cada; }
        if (st.t <= 0) { api.sfx.logro(); api.sumar(400, "¡Compuerta bloqueada!", "+400 puntos"); return siguiente(); }
        break;
      }
      case "jefe":
        st.tS -= dt; st.tN -= dt;
        if (st.tS <= 0 && api.enemigos.filter(e => e.vida > 0).length < 6) { { const o = desdePuerto(); api.generarEnemigo(false, { x: o.x, z: o.z, vida: 2, vel: 3.4 }); } st.tS = 6; }
        if (st.tN <= 0) { // la abuela lanza naranjas
          st.tN = 22; const m = new THREE.Mesh(api.geoNaranja, api.MAT.naranja); m.position.set(f.x + (Math.random() - 0.5) * 10, 1, f.z + (Math.random() - 0.5) * 10); api.empujar(m.position, 1); scene.add(m); api.premios().push({ m, tipo: "naranja", t: 15 });
          api.banner("¡Naranjas de la abuela!", "🍊", 1.2);
        }
        if (st.jefe && st.jefe.vida <= 0) { api.enemigos.forEach(e => { if (e.vida > 0) { e.vida = 0; e.tMuerte = 1.5; } }); return siguiente(); }
        break;
    }
    if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) textoPaso();
  }

  function alMatar(e) {
    if (!activo || !paso) return;
    if (paso.tipo === "matar" && e.mision) { st.muertos++; textoPaso(); if (st.muertos >= paso.n) setTimeout(() => { if (paso && paso.tipo === "matar") siguiente(); }, 900); }
  }
  function alAterrizar(enPista) { if (activo && paso && paso.tipo === "aterrizar" && enPista) st.listo = true; }
  function alDespegar() {}
  function alEstrellar() {
    if (!activo || !paso) return;
    if ((paso.tipo === "checkpoints" && paso.aire) || paso.tipo === "aterrizar") setTimeout(() => fallar("Te estrellaste con la avioneta"), 1500);
  }

  async function completarCapitulo() {
    const c = cap();
    activo = false; api.objetivoHUD(); api.ponerMarcador(null);
    api.puntos = api.puntos + c.recompensa;
    (c.municion || []).forEach(([k, n]) => api.darMunicion(k, n));
    api.banner("¡Capítulo completado!", `${c.titulo} · +${c.recompensa} puntos`, 3); api.sfx.victoria();
    const sig = capIdx + 1;
    api.perfil.capitulo = Math.min(sig, CAPITULOS.length - 1);
    api.perfil.puntosHistoria = api.puntos; api.perfil.municionHistoria = api.municion.map(m => (Number.isFinite(m) ? m : null));
    api.perfil.record = Math.max(api.perfil.record, api.puntos);
    if (sig >= CAPITULOS.length) api.perfil.historiaTerminada = true;
    api.guardarPerfil(); api.subirPuntaje();
    const g = document.getElementById("guardando"); g.classList.add("ver"); setTimeout(() => g.classList.remove("ver"), 1500);
    if (sig >= CAPITULOS.length) {
      setTimeout(() => { limpiar(); api.pantallaMision("¡Historia completada! ⭐", `Salvaste Ciudad Raposa con ${api.puntos.toLocaleString("es")} puntos. Tu puntaje ya está en el ranking familiar. ¿Te animas al modo supervivencia?`, "Modo supervivencia", () => api.iniciarSupervivencia()); }, 3200);
      return;
    }
    setTimeout(() => { if (api.estado === "jugando") { limpiar(); capIdx = sig; empezar(sig, false); } }, 3500);
  }
  function fallar(motivo) {
    if (!activo && api.estado !== "fin") return;
    activo = false; paso = null; api.sfx.falla();
    setTimeout(() => {
      limpiar();
      api.pantallaMision("Misión fallida", `${motivo}. Capítulo ${cap().n}: ${cap().titulo}.`, "Reintentar", () => reintentar());
    }, 400);
  }
  function reintentar() {
    api.limpiarMundo();
    api.puntos = api.perfil.puntosHistoria || 0; api.vida = 100;
    if (api.vehiculo) api.bajarse(true);
    api.reanudar();
    empezar(capIdx, true);
  }
  function abandonar() { activo = false; paso = null; limpiar(); }
  return { empezar, actualizar, alMatar, alAterrizar, alDespegar, alEstrellar, fallar, abandonar, capituloActual: () => (activo || paso ? cap() : cap()) };
}
