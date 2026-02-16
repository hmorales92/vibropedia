// ===== Vibropedia - Portable Static Server =====
// Zero-dependency HTTP server using only Node.js built-ins

const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PORT = 8080;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.woff': 'font/woff',
  '.woff2':'font/woff2',
  '.ttf':  'font/ttf',
};

// Resolve base directory (works both in dev and when compiled with pkg)
const BASE_DIR = process.pkg
  ? path.dirname(process.execPath)  // pkg: files are next to the .exe
  : __dirname;                       // dev: files are in the same folder

const server = http.createServer((req, res) => {
  // Parse URL, default to index.html
  let urlPath = req.url.split('?')[0];
  if (urlPath === '/') urlPath = '/index.html';

  const filePath = path.join(BASE_DIR, urlPath);

  // Security: prevent path traversal
  if (!filePath.startsWith(BASE_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404);
        res.end('Not Found');
      } else {
        res.writeHead(500);
        res.end('Internal Server Error');
      }
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
});

server.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log('');
  console.log('  ╔══════════════════════════════════════╗');
  console.log('  ║        VIBROPEDIA - Servidor          ║');
  console.log('  ╠══════════════════════════════════════╣');
  console.log(`  ║  URL: ${url}              ║`);
  console.log('  ║  Presiona Ctrl+C para detener         ║');
  console.log('  ╚══════════════════════════════════════╝');
  console.log('');

  // Auto-open browser
  const start = process.platform === 'win32' ? 'start'
    : process.platform === 'darwin' ? 'open' : 'xdg-open';
  exec(`${start} ${url}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nServidor detenido.');
  process.exit(0);
});
