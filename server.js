const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const pagina = fs.readFileSync(path.join(__dirname, "index.html"));
const juego = fs.readFileSync(path.join(__dirname, "juego.html"));

http
  .createServer((req, res) => {
    const ruta = req.url.split("?")[0].replace(/\/+$/, "");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(ruta === "/juego" ? juego : pagina);
  })
  .listen(PORT, () => {
    console.log(`Servidor listo en el puerto ${PORT}`);
  });
