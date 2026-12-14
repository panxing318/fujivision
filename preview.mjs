import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/recipe.js', ['recipe.js', 'text/javascript; charset=utf-8']],
  ['/assets/kyoto.jpg', ['assets/kyoto.jpg', 'image/jpeg']],
]);

const port = Number(process.env.FUJIVISION_PORT || 4173);
const testHost = process.env.FUJIVISION_PC_TEST_MODULE;
const desktop = testHost ? await import(pathToFileURL(testHost)) : null;
createServer(async (request, response) => {
  if (desktop && request.headers.host !== '127.0.0.1:' + port) {
    response.writeHead(403).end();
    return;
  }
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (desktop && await desktop.handle(request, response, pathname, port)) return;
  if (pathname === '/favicon.ico') { response.writeHead(204).end(); return; }
  const entry = files.get(pathname);
  if (!entry) { response.writeHead(404).end(); return; }
  try {
    let body = await readFile(new URL('web/' + entry[0], import.meta.url));
    if (desktop && entry[0] === 'index.html') {
      body = body.toString('utf8').replace('<script type="module"', '<script src="/pc-test.js"></script>\n  <script type="module"');
    }
    response.writeHead(200, { 'Content-Type': entry[1], 'Cache-Control': 'no-cache' }).end(body);
  } catch { response.writeHead(500).end(); }
}).listen(port, '127.0.0.1', () => console.log('FujiVision http://127.0.0.1:' + port));
