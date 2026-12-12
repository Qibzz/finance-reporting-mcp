/**
 * Startup file untuk cPanel "Setup Node.js App" (Phusion Passenger) di DomaiNesia.
 * Menjalankan Next.js (hasil `npm run build`) sebagai proses Node.js biasa.
 *
 *   NODE_ENV=production node server.js
 */
import { createServer } from "node:http";
import next from "next";

// Passenger meng-intercept listen(); PORT bisa berupa angka atau socket path.
const port = process.env.PORT || 3000;

const app = next({ dev: false, dir: import.meta.dirname ?? process.cwd() });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    createServer((req, res) => {
      handle(req, res).catch((err) => {
        console.error("Request error:", req.url, err);
        if (!res.headersSent) {
          res.statusCode = 500;
          res.end("Internal Server Error");
        }
      });
    }).listen(port, () => {
      console.log(`> Finance Reporting ready on ${port}`);
    });
  })
  .catch((err) => {
    console.error("Failed to start Next.js server:", err);
    process.exit(1);
  });
