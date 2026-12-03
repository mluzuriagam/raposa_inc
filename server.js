const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const pagina = fs.readFileSync(path.join(__dirname, "index.html"));

http
  .createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(pagina);
  })
  .listen(PORT, () => {
    console.log(`Servidor listo en el puerto ${PORT}`);
  });
