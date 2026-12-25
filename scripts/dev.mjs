// Preview only. Exercise the same Worker fetch handler using a temporary in-memory slot.
import { createServer } from 'node:http';
import worker from '../dist/server/index.js';

import { DB } from './preview-db.mjs';
const records = new Map();
const BUCKET = {
  get(key) {
    const current = records.get(key);
    return current && { etag: current.etag, json: () => JSON.parse(current.body) };
  },
  put(key, body, { onlyIf }) {
    const current = records.get(key);
    const create = onlyIf instanceof Headers && onlyIf.get('if-none-match') === '*';
    if (create ? current : !current || current.etag !== onlyIf.etagMatches) return null;
    const etag = crypto.randomUUID();
    records.set(key, { body, etag });
    return { etag };
  }
};

const args = process.argv.slice(2);
const option = name => args.includes(name) ? args[args.indexOf(name) + 1] : args.find(arg => arg.startsWith(name + '='))?.split('=')[1];
const port = Number(option('--port') || process.env.PORT || 5173);
const host = option('--host') || '127.0.0.1';
createServer(async (req, res) => {
  const headers = new Headers(req.headers);
  headers.set('oai-authenticated-user-id', 'preview');
  const options = { headers, method: req.method };
  if (['PUT','POST'].includes(req.method)) {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    options.body = Buffer.concat(chunks);
  }
  const result = await worker.fetch(new Request('http://localhost' + req.url, options), { BUCKET, DB });
  res.writeHead(result.status, Object.fromEntries(result.headers));
  res.end(Buffer.from(await result.arrayBuffer()));
}).listen(port, host, () => console.log(`Local: http://localhost:${port}/`));
