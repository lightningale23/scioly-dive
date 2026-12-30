import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import handler from './api/dive.js';
import party from './api/party.js';

const pages = new Set(['/', '/unlimited/classic', '/archive', '/packs', '/party', '/buffer-party', '/dev']);
const assets = new Map([['/style.css', 'text/css'], ['/game.js', 'text/javascript'], ['/party-solo.js', 'text/javascript'], ['/vt323.woff2','font/woff2'], ['/vt323.ttf','font/ttf'], ['/VT323-LICENSE.txt','text/plain'], ['/icon.svg','image/svg+xml'], ['/apple-touch-icon.png','image/png']]);
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname.replace(/\/$/, '') || '/';
  if (path === '/api/dive' || path === '/api/party') {
    let size = 0;
    const chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 16384) {
        res.writeHead(413).end();
        return;
      }
      chunks.push(chunk);
    }
    req.body = Buffer.concat(chunks).toString();
    return (path === '/api/party' ? party : handler)(req, res);
  }
  try {
    const page = pages.has(path);
    const bank = /^\/banks\/[\da-f]{16}\.json$/.test(path);
    if (!page && !bank && !assets.has(path)) throw new Error('Unknown path');
    const file = page ? (path === '/' ? '' : path) + '/index.html' : path;
    const contents = await readFile(new URL('./dist' + file, import.meta.url));
    res.writeHead(200, { 'Content-Type': page ? 'text/html; charset=utf-8' : (bank ? 'application/json' : assets.get(path)) + (/\.(ttf|woff2|png)$/.test(path) ? '' : '; charset=utf-8') }).end(contents);
  } catch {
    res.writeHead(404).end();
  }
}).listen(Number(process.env.PORT || 4173));
