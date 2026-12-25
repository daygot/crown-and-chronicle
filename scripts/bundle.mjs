import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const root = existsSync('web/index.html') ? 'web' : '.';
const types = { '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.html': 'text/html; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.md': 'text/plain; charset=utf-8' };
const paths = ['index.html', 'manifest.webmanifest', 'game.json'];
for (const dir of ['src', 'vendor', 'styles', 'assets']) {
  for (const name of readdirSync(join(root, dir), { recursive: true, withFileTypes: true })) {
    if (name.isFile()) paths.push(join(name.parentPath, name.name).slice(root === '.' ? 0 : root.length + 1));
  }
}
const assets = {};
for (const path of paths.sort()) {
  const file = join(root, path);
  if (!existsSync(file) || !types[extname(path)]) continue;
  if (path === 'assets/icon.png' && existsSync(join(root, 'assets/icon-192.png'))) continue;
  const type = types[extname(path)];
  assets['/' + path] = [type, readFileSync(file, type === 'image/png' ? 'base64' : 'utf8')];
}
const worker = readFileSync('worker/index.js', 'utf8');
mkdirSync('dist/server', { recursive: true });
writeFileSync('dist/server/index.js', worker.replace('/* GAME_ASSETS */ {}', () => JSON.stringify(assets)));
if (existsSync('.openai/hosting.json')) {
  mkdirSync('dist/.openai', { recursive: true });
  copyFileSync('.openai/hosting.json', 'dist/.openai/hosting.json');
}
