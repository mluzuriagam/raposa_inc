const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const PUBLICO = path.join(__dirname, "public");

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

// ---------- Ranking: Postgres si existe DATABASE_URL, si no en memoria ----------
let db = null;
let enMemoria = [];
if (process.env.DATABASE_URL) {
  try {
    const { Pool } = require("pg");
    db = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
    db.query(`CREATE TABLE IF NOT EXISTS puntajes (
      id SERIAL PRIMARY KEY,
      nombre TEXT NOT NULL,
      puntos INTEGER NOT NULL,
      oleada INTEGER NOT NULL,
      creado TIMESTAMPTZ DEFAULT now()
    )`).then(() => db.query("ALTER TABLE puntajes ADD COLUMN IF NOT EXISTS jugador TEXT"))
      .then(() => console.log("Ranking con Postgres listo"))
      .catch(e => { console.error("Postgres no disponible, uso memoria:", e.message); db = null; });
  } catch (e) {
    console.error("Paquete pg no disponible, uso memoria");
    db = null;
  }
}

async function topPuntajes() {
  if (db) {
    // Un renglón por jugador: su mejor puntaje, su nombre más reciente y cuántas partidas lleva
    const r = await db.query(
      `SELECT COALESCE(jugador, nombre) AS id,
              (ARRAY_AGG(nombre ORDER BY creado DESC))[1] AS nombre,
              MAX(puntos) AS puntos, MAX(oleada) AS oleada, COUNT(*) AS partidas
       FROM puntajes GROUP BY COALESCE(jugador, nombre)
       ORDER BY MAX(puntos) DESC LIMIT 10`);
    return r.rows.map(f => ({ id: f.id, nombre: f.nombre, puntos: +f.puntos, oleada: +f.oleada, partidas: +f.partidas }));
  }
  const mejores = {};
  for (const p of enMemoria) {
    const k = p.id || p.nombre, prev = mejores[k];
    mejores[k] = { ...(prev && prev.puntos >= p.puntos ? prev : p), nombre: p.nombre, partidas: (prev ? prev.partidas : 0) + 1 };
  }
  return Object.values(mejores).sort((a, b) => b.puntos - a.puntos).slice(0, 10);
}

async function guardarPuntaje({ id, nombre, puntos, oleada }) {
  id = String(id || "").slice(0, 64) || null;
  nombre = String(nombre || "").trim().slice(0, 16) || "Capibara";
  puntos = Math.max(0, Math.min(10000000, Math.floor(+puntos || 0)));
  oleada = Math.max(0, Math.min(1000, Math.floor(+oleada || 0)));
  if (db) await db.query("INSERT INTO puntajes (jugador, nombre, puntos, oleada) VALUES ($1, $2, $3, $4)", [id, nombre, puntos, oleada]);
  else { enMemoria.push({ id, nombre, puntos, oleada }); if (enMemoria.length > 500) enMemoria = enMemoria.slice(-500); }
}

function json(res, codigo, datos) {
  res.writeHead(codigo, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(datos));
}

async function api(req, res, ruta) {
  if (ruta === "/api/puntajes" && req.method === "GET") return json(res, 200, { puntajes: await topPuntajes(), persistente: !!db });
  if (ruta === "/api/puntajes" && req.method === "POST") {
    let cuerpo = "";
    req.on("data", c => { cuerpo += c; if (cuerpo.length > 2000) req.destroy(); });
    req.on("end", async () => {
      try { await guardarPuntaje(JSON.parse(cuerpo)); json(res, 200, { ok: true, puntajes: await topPuntajes() }); }
      catch (e) { json(res, 400, { ok: false }); }
    });
    return;
  }
  json(res, 404, { error: "no existe" });
}

// ---------- Archivos estáticos ----------
http.createServer(async (req, res) => {
  try {
    let ruta = decodeURIComponent(req.url.split("?")[0]);
    if (ruta.startsWith("/api/")) return await api(req, res, ruta);
    if (ruta === "/juego") { res.writeHead(301, { Location: "/juego/" }); return res.end(); }
    if (ruta.endsWith("/")) ruta += "index.html";
    const archivo = path.normalize(path.join(PUBLICO, ruta));
    if (!archivo.startsWith(PUBLICO)) { res.writeHead(403); return res.end(); }
    fs.readFile(archivo, (err, datos) => {
      if (err) {
        res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
        return res.end('<p style="font-family:sans-serif">No encontrado. <a href="/">Volver</a></p>');
      }
      const ext = path.extname(archivo);
      const sinCache = ext === ".html" || ext === ".webmanifest" || ruta === "/sw.js" || ext === ".js";
      res.writeHead(200, {
        "Content-Type": TIPOS[ext] || "application/octet-stream",
        "Cache-Control": sinCache ? "no-cache" : "public, max-age=604800",
      });
      res.end(datos);
    });
  } catch (e) {
    res.writeHead(500); res.end();
  }
}).listen(PORT, () => console.log(`Servidor listo en el puerto ${PORT}`));
